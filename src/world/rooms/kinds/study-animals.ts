import { orb } from '../../street/craft.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';

/** Animals of the wetlands, carved from wood and painted. All of them look along x. */

export type Flat = readonly [x: number, y: number];

export const GREY: Vec3 = [0.36, 0.42, 0.48];

export const DARK: Vec3 = [0.045, 0.05, 0.065];

export const WHITE: Vec3 = [0.95, 0.94, 0.88];

export const OCHRE: Vec3 = [0.85, 0.46, 0.08];

/**
 * A draft that leans and has its own scale. Small animals are drawn ten times as large, because
 * `Draft.grid` leaves out triangles of a few millimetres. Don't call `at` on it.
 */
export function tilted(d: Draft, size: number, pitch = 0, roll = 0): Draft {
  const own = d.at(0, 0, 0, 0);
  const put = own.vertex.bind(own);
  const [cp, sp, cr, sr] = [Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const lean = (x: number, y: number, z: number): Vec3 => {
    const h = y * cr - z * sr;
    return [x * cp - h * sp, x * sp + h * cp, y * sr + z * cr];
  };
  own.vertex = (x, y, z, nx, ny, nz, u, v, occlusion) => {
    const p = lean(x, y, z);
    const n = lean(nx, ny, nz);
    return put(p[0] * size, p[1] * size, p[2] * size, n[0], n[1], n[2], u, v, occlusion);
  };
  return own;
}

/** Value on the way through a row of equal steps. */
function along(values: readonly number[], t: number): number {
  const at = Math.min(1, Math.max(0, t)) * (values.length - 1);
  const k = Math.min(values.length - 2, Math.floor(at));
  const f = at - k;
  return values[k]! + (values[k + 1]! - values[k]!) * f * f * (3 - 2 * f);
}

export const blend = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export interface Body {
  /** Line from the tail to the head. */
  line: readonly Flat[];
  /** Half its height and half its width at each point of the line. */
  high: readonly number[];
  wide: readonly number[];
  sides?: number;
  rows?: number;
  /** Place beside the middle. */
  z?: number;
}

/** Smooth body around a line. The paint depends on the height, -1 to 1, and the way along it. */
export function loft(
  d: Draft,
  { line, high, wide, sides = 10, rows = 14, z = 0 }: Body,
  paint: (up: number, t: number) => Vec3,
): void {
  const points = curve(
    line.map(([x, y]): Vec3 => [x, y, 0]),
    rows,
  );
  d.use('plaster', [1, 1, 1], 0.05, 0.4);
  d.grid(
    sides,
    rows,
    true,
    (i, j, p) => {
      const t = j / rows;
      const [cx, cy] = points[j]!;
      const a = points[Math.max(0, j - 1)]!;
      const b = points[Math.min(rows, j + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [ux, uy] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      const angle = (-(i % sides) / sides) * TAU;
      const h = Math.sin(angle) * along(high, t);
      p[0] = cx + ux * h;
      p[1] = cy + uy * h;
      p[2] = z + Math.cos(angle) * along(wide, t);
      p[3] = 0.55 + 0.02 * Math.cos(angle);
      p[4] = 1.5 + t * 0.1;
    },
    (i, j) => paint(Math.sin((-(i % sides) / sides) * TAU), j / rows),
  );
}

export const matt = (d: Draft, tint: Vec3): void => void d.use('plaster', tint, 0.05, 0.4);

export const glaze = (d: Draft, tint: Vec3): void => void d.use('ceramic', tint, 0.03, 0.3);

/** Eyes on both sides of a head, each with a dark pupil that shines. */
function eyes(d: Draft, x: number, y: number, z: number, r: number, iris: Vec3): void {
  for (const side of [-1, 1]) {
    glaze(d, iris);
    orb(d, x, y, side * z, r, { sides: 6, rows: 4 });
    glaze(d, [0.01, 0.01, 0.012]);
    orb(d, x + r * 0.25, y + r * 0.1, side * (z + r * 0.52), r * 0.62, { sides: 5, rows: 3 });
  }
}

/** Triangle that is seen from both sides. */
export function flap(d: Draft, a: Vec3, b: Vec3, c: Vec3): void {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const l = Math.hypot(...n) || 1;
  for (const side of [1, -1]) {
    const m = n.map((v) => (v / l) * side) as unknown as Vec3;
    const i = d.vertex(...a, ...m, 0.55, 1.5);
    d.vertex(...b, ...m, 0.57, 1.5);
    d.vertex(...c, ...m, 0.57, 1.55);
    if (side > 0) d.out.triangle(i, i + 1, i + 2);
    else d.out.triangle(i, i + 2, i + 1);
  }
}

/** Grey heron, about a metre tall, on the lookout for fish. */
export function heron(d: Draft): void {
  loft(
    d,
    {
      line: [
        [-0.3, 0.43],
        [-0.2, 0.475],
        [-0.08, 0.53],
        [0.04, 0.59],
        [0.12, 0.655],
        [0.155, 0.73],
        [0.12, 0.8],
        [0.075, 0.865],
        [0.075, 0.94],
        [0.115, 0.995],
        [0.175, 1.01],
        [0.225, 1.005],
      ],
      high: [0.008, 0.045, 0.08, 0.086, 0.064, 0.041, 0.031, 0.026, 0.023, 0.026, 0.029, 0.013],
      wide: [0.02, 0.048, 0.07, 0.074, 0.056, 0.034, 0.026, 0.022, 0.02, 0.023, 0.025, 0.011],
      sides: 10,
      rows: 28,
    },
    (up, t) => {
      if (t > 0.84) return up > 0.25 && up < 0.95 ? DARK : WHITE;
      if (t > 0.4) return up < -0.8 ? [0.2, 0.22, 0.25] : [0.78, 0.79, 0.77];
      return up > -0.2 ? GREY : [0.8, 0.81, 0.8];
    },
  );
  for (const side of [-1, 1])
    loft(
      d,
      {
        line: [
          [0.1, 0.615],
          [0.02, 0.575],
          [-0.12, 0.5],
          [-0.24, 0.44],
          [-0.34, 0.385],
        ],
        high: [0.012, 0.062, 0.072, 0.045, 0.004],
        wide: [0.012, 0.03, 0.03, 0.02, 0.004],
        z: side * 0.052,
        rows: 12,
      },
      (up, t) =>
        t < 0.12 || t > 0.82 ? DARK : up > 0.55 ? [0.12, 0.14, 0.17] : up < -0.6 ? WHITE : GREY,
    );
  // Long loose feathers on the chest and on the back of the head
  matt(d, WHITE);
  for (const [x, z] of [
    [0.15, 0.012],
    [0.14, -0.014],
    [0.12, 0.028],
  ] as const)
    d.tube(
      [
        [x, 0.68, z],
        [x - 0.005, 0.6, z],
        [x - 0.045, 0.5, z],
      ],
      (t) => 0.012 * (1 - t) + 0.001,
      4,
    );
  matt(d, DARK);
  for (const z of [-0.008, 0.008])
    d.tube(
      [
        [0.15, 1.028, z],
        [0.05, 1.005, z * 1.6],
        [-0.06, 0.935, z * 2.5],
      ],
      (t) => 0.0085 * (1 - t) + 0.001,
      5,
    );
  glaze(d, OCHRE);
  d.tube(
    [
      [0.205, 1.006, 0],
      [0.3, 0.998, 0],
      [0.405, 0.983, 0],
    ],
    (t) => 0.0145 * (1 - t) + 0.001,
    7,
  );
  eyes(d, 0.186, 1.018, 0.02, 0.0075, [0.95, 0.72, 0.1]);
  // One leg is about to take a step.
  matt(d, [0.4, 0.3, 0.16]);
  const legs: readonly (readonly Vec3[])[] = [
    [
      [-0.03, 0.48, 0.035],
      [-0.045, 0.27, 0.036],
      [-0.015, 0, 0.036],
    ],
    [
      [0, 0.5, -0.035],
      [0.055, 0.33, -0.036],
      [0.015, 0.13, -0.036],
    ],
  ];
  for (const [k, leg] of legs.entries()) {
    d.tube([leg[0]!, leg[1]!], (t) => 0.016 - 0.007 * t, 6);
    d.tube([leg[1]!, leg[2]!], 0.0075, 6);
    orb(d, ...leg[1]!, 0.0115, { sides: 6, rows: 4 });
    const [x, y, z] = leg[2]!;
    const drop = k === 0 ? 0 : 0.035;
    for (const a of [-0.45, 0, 0.45, Math.PI])
      d.tube(
        [
          [x, y + 0.004, z],
          [x + Math.cos(a) * 0.075, y + 0.003 - drop, z + Math.sin(a) * 0.075],
        ],
        (t) => 0.0055 - 0.003 * t,
        4,
      );
  }
}

/** Kingfisher on its perch, drawn ten times its size. */
export function kingfisher(d: Draft, size = 1): void {
  const own = tilted(d, 0.1 * size);
  const BLUE: Vec3 = [0.02, 0.34, 0.6];
  const ORANGE: Vec3 = [0.86, 0.3, 0.05];
  loft(
    own,
    {
      line: [
        [-0.95, -0.5],
        [-0.6, -0.05],
        [-0.15, 0.42],
        [0.15, 0.85],
        [0.4, 1.18],
        [0.75, 1.24],
      ],
      high: [0.04, 0.18, 0.4, 0.36, 0.36, 0.1],
      wide: [0.09, 0.18, 0.34, 0.33, 0.32, 0.1],
      sides: 10,
      rows: 15,
    },
    (up, t) => {
      if (t > 0.6 && t < 0.74) return up > 0.7 ? BLUE : up > 0 ? WHITE : [0.95, 0.9, 0.78];
      if (t >= 0.74) return up > 0.45 ? BLUE : up > -0.4 ? ORANGE : WHITE;
      if (up > 0.95) return [0.1, 0.62, 0.85];
      return up > 0.15 ? BLUE : ORANGE;
    },
  );
  for (const side of [-1, 1])
    loft(
      own,
      {
        line: [
          [0.12, 0.75],
          [-0.12, 0.5],
          [-0.45, 0.12],
          [-0.75, -0.22],
        ],
        high: [0.04, 0.24, 0.2, 0.02],
        wide: [0.03, 0.09, 0.08, 0.02],
        z: side * 0.27,
        sides: 8,
        rows: 8,
      },
      (up) => (up > 0 ? BLUE : [0.02, 0.22, 0.4]),
    );
  glaze(own, [0.05, 0.05, 0.06]);
  own.tube(
    [
      [0.68, 1.24, 0],
      [1.05, 1.21, 0],
      [1.5, 1.17, 0],
    ],
    (t) => 0.115 * (1 - t) + 0.01,
    7,
  );
  eyes(own, 0.6, 1.3, 0.21, 0.065, [0.06, 0.04, 0.03]);
  matt(own, [0.8, 0.16, 0.08]);
  for (const z of [-0.13, 0.13])
    own.tube(
      [
        [0.02, 0.2, z],
        [0.06, -0.04, z],
        [0.24, -0.06, z],
      ],
      0.045,
      5,
    );
}

/** Frog that sits, drawn ten times its size. */
export function frog(d: Draft, size = 1, tone: Vec3 = [0.2, 0.46, 0.09]): void {
  const own = tilted(d, 0.1 * size);
  const deep = blend(tone, [0.04, 0.1, 0.02], 0.6);
  loft(
    own,
    {
      line: [
        [-0.62, 0.16],
        [-0.35, 0.36],
        [0.08, 0.52],
        [0.42, 0.6],
        [0.74, 0.55],
      ],
      high: [0.04, 0.24, 0.28, 0.2, 0.05],
      wide: [0.08, 0.36, 0.44, 0.4, 0.14],
      sides: 12,
      rows: 12,
    },
    (up, t) => {
      if (up < -0.3) return [0.86, 0.84, 0.6];
      return up > 0.3 && Math.sin(t * 23) * Math.sin(up * 9 + t * 5) > 0.45 ? deep : tone;
    },
  );
  // The mouth goes around the head like a smile.
  matt(own, [0.03, 0.05, 0.02]);
  own.tube(
    curve(
      [
        [0.4, 0.5, 0.4],
        [0.62, 0.5, 0.27],
        [0.76, 0.52, 0],
        [0.62, 0.5, -0.27],
        [0.4, 0.5, -0.4],
      ],
      10,
    ),
    0.016,
    4,
  );
  for (const side of [-1, 1]) {
    matt(own, tone);
    orb(own, 0.4, 0.76, side * 0.25, 0.15, { sides: 8, rows: 5 });
    const thigh = curve(
      [
        [-0.42, 0.28, side * 0.32],
        [-0.12, 0.34, side * 0.56],
        [0.12, 0.26, side * 0.6],
        [-0.2, 0.12, side * 0.58],
        [-0.46, 0.09, side * 0.5],
      ],
      12,
    );
    own.tube(thigh, (t) => 0.17 - 0.12 * t, 7);
    own.tube(
      [
        [0.24, 0.42, side * 0.34],
        [0.26, 0.2, side * 0.5],
        [0.4, 0.05, side * 0.46],
      ],
      (t) => 0.1 - 0.05 * t,
      6,
    );
    for (const [x, z, reach] of [
      [-0.46, 0.5, 0.5],
      [0.4, 0.46, 0.24],
    ] as const)
      for (const a of [-0.5, 0, 0.5])
        own.tube(
          [
            [x, 0.06, side * z],
            [x + Math.cos(a) * reach, 0.03, side * z + Math.sin(a + side * 0.4) * reach],
          ],
          (t) => 0.035 + 0.015 * t,
          4,
        );
    glaze(own, [0.92, 0.66, 0.12]);
    orb(own, 0.45, 0.79, side * 0.31, 0.115, { sides: 9, rows: 5 });
    glaze(own, [0.01, 0.01, 0.01]);
    orb(own, 0.49, 0.8, side * 0.37, 0.075, { tall: 0.6, sides: 7, rows: 4 });
  }
}

/** Dragonfly with open wings and a span of 1, seen best from above or below. */
export function dragonfly(d: Draft, size: number, tint: Vec3 = [0.03, 0.42, 0.56]): void {
  const own = tilted(d, size);
  loft(
    own,
    {
      line: [
        [-0.66, 0],
        [-0.4, 0.015],
        [-0.08, 0.02],
      ],
      high: [0.018, 0.016, 0.014, 0.014, 0.03],
      wide: [0.022, 0.018, 0.015, 0.015, 0.032],
      sides: size > 0.3 ? 7 : 5,
      rows: 20,
    },
    (up, t) => {
      if (Math.floor(t * 20) % 3 === 0) return DARK;
      return up > 0 ? tint : blend(tint, WHITE, 0.4);
    },
  );
  loft(
    own,
    {
      line: [
        [-0.12, 0.02],
        [0, 0.035],
        [0.1, 0.02],
      ],
      high: [0.03, 0.062, 0.022],
      wide: [0.028, 0.05, 0.02],
      sides: 9,
      rows: 7,
    },
    (_, t) => (Math.floor(t * 7) % 2 ? tint : blend(tint, DARK, 0.7)),
  );
  glaze(own, [0.1, 0.5, 0.36]);
  for (const side of [-1, 1]) orb(own, 0.13, 0.03, side * 0.034, 0.042, { sides: 8, rows: 5 });
  for (const side of [-1, 1])
    for (const [root, tip, chord] of [
      [0.045, 0.1, 0.1],
      [-0.03, -0.14, 0.13],
    ] as const) {
      const at = (u: number, v: number): Vec3 => {
        const body = Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88) ** 1.2) ** 0.5 || 0;
        return [
          root + (tip - root) * u - v * chord * body + 0.01,
          0.055 + 0.07 * u,
          side * (0.03 + 0.47 * u),
        ];
      };
      const n = 9;
      for (const under of [false, true]) {
        const back = side > 0 !== under;
        glaze(own, under ? [0.6, 0.78, 0.8] : [0.72, 0.9, 0.9]);
        own.grid(n, 1, false, (i, j, p) => {
          const spot = at(back ? 1 - i / n : i / n, j);
          p.set(spot);
          if (under) p[1] = spot[1] - 0.003;
          p[3] = 0.55;
          p[4] = 1.5;
        });
      }
      matt(own, [0.06, 0.09, 0.11]);
      const vein = (v: number, steps: number): Vec3[] =>
        Array.from({ length: steps + 1 }, (_, i) => at(i / steps, v));
      own.tube(vein(0, 7), (t) => 0.007 - 0.004 * t, 4);
      if (size < 0.3) continue;
      own.tube(vein(0.45, 5), 0.0025, 3);
      for (let k = 1; k < 6; k++) own.tube([at(k / 6, 0), at(k / 6 + 0.03, 1)], 0.002, 3);
      own.tube([at(0.82, 0.05), at(0.92, 0.05)], 0.011, 4);
    }
  matt(own, DARK);
  for (const side of [-1, 1])
    for (const x of [0.02, 0.05, 0.08])
      own.tube(
        [
          [x, -0.01, side * 0.02],
          [x + 0.03, -0.05, side * 0.07],
          [x + 0.05, -0.1, side * 0.05],
        ],
        0.004,
        3,
      );
}

/** Duck decoy of the kind that floats on ponds, half a metre long at size 1. */
export function decoy(d: Draft, drake: boolean, size = 1): void {
  const own = tilted(d, size);
  const HEAD: Vec3 = drake ? [0.02, 0.2, 0.1] : [0.42, 0.28, 0.15];
  const FLANK: Vec3 = drake ? [0.62, 0.62, 0.58] : [0.5, 0.34, 0.18];
  loft(
    own,
    {
      line: [
        [-0.27, 0.13],
        [-0.17, 0.085],
        [0, 0.075],
        [0.13, 0.085],
        [0.17, 0.15],
        [0.165, 0.215],
        [0.2, 0.25],
        [0.245, 0.235],
      ],
      high: [0.012, 0.06, 0.082, 0.078, 0.05, 0.036, 0.042, 0.016],
      wide: [0.02, 0.075, 0.1, 0.086, 0.045, 0.034, 0.036, 0.018],
      sides: 10,
      rows: 17,
    },
    (up, t) => {
      if (t > 0.66) return HEAD;
      if (t > 0.6) return drake ? WHITE : HEAD;
      if (t > 0.42) return drake ? [0.26, 0.1, 0.05] : [0.46, 0.3, 0.15];
      if (t < 0.14) return drake ? DARK : [0.6, 0.46, 0.3];
      return up > 0.6 ? [0.3, 0.22, 0.15] : FLANK;
    },
  );
  loft(
    own,
    {
      line: [
        [0.232, 0.236],
        [0.275, 0.222],
        [0.325, 0.216],
      ],
      high: [0.017, 0.01, 0.004],
      wide: [0.018, 0.02, 0.016],
      sides: 8,
      rows: 4,
    },
    () => (drake ? [0.8, 0.62, 0.1] : [0.72, 0.34, 0.06]),
  );
  eyes(own, 0.214, 0.262, 0.03, 0.0065, [0.1, 0.05, 0.02]);
}

/** Small fish, 1 long. */
export function fish(d: Draft, size: number, back: Vec3, side: Vec3, fin: Vec3): void {
  const own = tilted(d, size);
  loft(
    own,
    {
      line: [
        [-0.36, 0],
        [-0.1, 0.01],
        [0.2, 0.005],
        [0.5, 0],
      ],
      high: [0.035, 0.13, 0.17, 0.03],
      wide: [0.012, 0.06, 0.08, 0.02],
      sides: 7,
      rows: 7,
    },
    (up, t) => (up > 0.45 || (t > 0.15 && t < 0.7 && Math.floor(t * 7) % 2) ? back : side),
  );
  matt(own, fin);
  for (const s of [-1, 1]) flap(own, [-0.32, 0, 0], [-0.56, s * 0.17, 0.02], [-0.45, 0, 0]);
  flap(own, [0.15, 0.13, 0], [-0.12, 0.12, 0], [-0.08, 0.24, 0]);
  flap(own, [0.05, -0.12, 0], [-0.16, -0.1, 0], [-0.1, -0.2, 0]);
}
