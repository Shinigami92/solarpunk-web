import type { Random } from '../../random.ts';
import { iron, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { arc, bar, curve, hoop, sweep, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { CORAL, CREAM, flat, glaze, matt, shade, SKY, SUN, TEAL, turned } from './home-things.ts';
import { inkOn, type Box } from './print-paper.ts';
import { INK, lying, sheet } from './study-paper.ts';
import { bow2 } from './theatre-flat.ts';
import { onWall, posed } from './workshop-things.ts';

/** What a voice needs: microphones, telephones, and desks with everything in reach. */

export const DARK: Vec3 = [0.075, 0.072, 0.075];
export const chrome = (d: Draft): void => void d.use('iron', [1.65, 1.67, 1.7], 0.08, 0.4);

/** Head of a microphone with a grille, as tall as a hand. Its foot is at the origin of the draft. */
export function capsule(d: Draft, tint: Vec3, size = 1): void {
  const s = size;
  chrome(d);
  turned(
    d,
    0,
    0,
    0,
    [
      [0.012 * s, 0],
      [0.022 * s, 0.01 * s],
      [0.026 * s, 0.03 * s],
    ],
    12,
  );
  d.use('brass', shade(tint, 1), 0.1, 0.3);
  const rows = 9;
  // The slits of the grille are rings, a little deeper than the bars between them.
  turned(
    d,
    0,
    0.03 * s,
    0,
    Array.from({ length: rows * 2 + 1 }, (_, k) => {
      const t = k / (rows * 2);
      const r =
        0.046 *
        Math.min(1, Math.sin(Math.min(1, t * 2.4) * 1.57)) *
        (t > 0.72 ? Math.sqrt(1 - ((t - 0.72) / 0.28) ** 2 * 0.98) : 1);
      return [Math.max(0.004, r * (k % 2 ? 1 : 0.9)) * s, t * 0.135 * s] as const;
    }),
    14,
  );
  chrome(d);
  d.tube(hoop(0, 0.085 * s, 0, 0.0485 * s, 14), 0.0045 * s, 5);
}

/** Microphone that hangs in a ring of springs. */
export function studioMicrophone(d: Draft, tint: Vec3, size = 1): void {
  const s = size;
  capsule(d.at(0, -0.09 * s, 0, 0), tint, s);
  chrome(d);
  for (const y of [-0.03, 0.045]) d.tube(hoop(0, y * s, 0, 0.088 * s, 18), 0.0045 * s, 5);
  matt(d, DARK);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const b = a + (k % 2 ? 0.5 : -0.5);
    rod(
      d,
      [Math.cos(a) * 0.088 * s, 0.045 * s, Math.sin(a) * 0.088 * s],
      [Math.cos(b) * 0.044 * s, 0.0, Math.sin(b) * 0.044 * s],
      0.002 * s,
      3,
    );
    rod(
      d,
      [Math.cos(a) * 0.088 * s, -0.03 * s, Math.sin(a) * 0.088 * s],
      [Math.cos(b) * 0.044 * s, 0.012 * s, Math.sin(b) * 0.044 * s],
      0.002 * s,
      3,
    );
  }
}

/** Arm with two joints that holds a microphone at (reach, high). It stands at the origin. */
export function boom(d: Draft, reach: number, high: number, tint: Vec3, size = 1.15): void {
  chrome(d);
  turned(
    d,
    0,
    0,
    0,
    [
      [0.05, 0],
      [0.05, 0.02],
      [0.018, 0.03],
      [0.014, 0.12],
    ],
    12,
  );
  const elbow: Vec3 = [-0.14, high + 0.24, 0];
  for (const b of [-0.012, 0.012]) {
    rod(d, [0, 0.11, b], [elbow[0], elbow[1], b], 0.006, 5);
    rod(d, [elbow[0], elbow[1], b], [reach, high + 0.13, b], 0.006, 5);
  }
  matt(d, tint);
  rod(d, [elbow[0], elbow[1], -0.03], [elbow[0], elbow[1], 0.03], 0.02, 9);
  rod(d, [reach, high + 0.13, -0.022], [reach, high + 0.13, 0.022], 0.015, 8);
  chrome(d);
  rod(d, [reach, high + 0.13, 0], [reach, high + 0.045, 0], 0.006, 5);
  studioMicrophone(d.at(reach, high, 0, 0), [1, 0.84, 0.58], size);
}

/** Microphone on a tall stand for singers. */
export function standMicrophone(
  x: number,
  z: number,
  turn: number,
  high: number,
  tint: Vec3,
): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.12, hz: 0.12, top: 1.3 },
    draw(d) {
      iron(d);
      turned(
        d,
        0,
        0,
        0,
        [
          [0.15, 0],
          [0.148, 0.018],
          [0.03, 0.03],
          [0.012, 0.05],
        ],
        18,
      );
      chrome(d);
      rod(d, [0, 0.04, 0], [0, high, 0], 0.01, 7);
      matt(d, tint);
      rod(d, [0, high * 0.62, 0], [0, high * 0.62 + 0.07, 0], 0.018, 8);
      posed(d, [0, high, 0], [0.94, 0.34, 0], [-0.34, 0.94, 0], (own) =>
        capsule(own, [1, 0.86, 0.62], 1.25),
      );
      // Its cable lies on the floor.
      matt(d, DARK);
      d.tube(
        curve(
          [
            [-0.02, high * 0.5, 0],
            [-0.05, 0.3, 0.02],
            [-0.16, 0.012, 0.06],
            [-0.36, 0.01, -0.05],
            [-0.5, 0.01, 0.14],
          ],
          14,
        ),
        0.0055,
        4,
      );
    },
  };
}

/** Headphones that lie on a table, open to the front. */
export function headphones(d: Draft, tint: Vec3): void {
  matt(d, DARK);
  d.tube(
    curve(
      [
        [0, 0.035, -0.082],
        [-0.06, 0.02, -0.088],
        [-0.13, 0.012, -0.05],
        [-0.145, 0.012, 0],
        [-0.13, 0.012, 0.05],
        [-0.06, 0.02, 0.088],
        [0, 0.035, 0.082],
      ],
      14,
    ),
    0.009,
    6,
  );
  for (const s of [-1, 1]) {
    matt(d, tint);
    rod(d, [0.01, 0.04, s * 0.098], [0.01, 0.04, s * 0.07], 0.04, 12);
    matt(d, DARK);
    rod(d, [0.01, 0.04, s * 0.07], [0.01, 0.04, s * 0.048], 0.034, 12);
  }
}

/** Telephone with a dial. Somebody in the wetlands calls and says what the sky does. */
export function telephone(d: Draft, tint: Vec3): void {
  glaze(d, tint);
  slab(d, 0, 0.008, 0, 0.1, 0.03, 0.105, 0, { bevel: 0.01 });
  slab(d, -0.02, 0.03, 0, 0.065, 0.085, 0.08, 0, { bevel: 0.02 });
  slab(d, -0.03, 0.085, 0, 0.035, 0.1, 0.05, 0, { bevel: 0.008 });
  posed(d, [0.052, 0.055, 0], [0.62, -0.785, 0], [0.785, 0.62, 0], (own) => {
    matt(own, CREAM);
    turned(
      own,
      0,
      0,
      0,
      [
        [0.052, 0],
        [0.052, 0.008],
        [0, 0.009],
      ],
      18,
    );
    glaze(own, shade(tint, 0.7));
    turned(
      own,
      0,
      0.009,
      0,
      [
        [0.046, 0],
        [0.044, 0.004],
        [0.016, 0.004],
      ],
      18,
    );
    matt(own, CREAM);
    turned(
      own,
      0,
      0.013,
      0,
      [
        [0.016, 0],
        [0, 0.001],
      ],
      10,
    );
    for (let k = 0; k < 10; k++) {
      const a = 0.6 + (k / 10) * (TAU - 1);
      turned(
        own,
        Math.cos(a) * 0.033,
        0.0132,
        Math.sin(a) * 0.033,
        [
          [0.0062, 0],
          [0, 0.0006],
        ],
        7,
      );
    }
  });
  glaze(d, tint);
  d.tube(
    curve(
      [
        [-0.03, 0.125, -0.115],
        [-0.03, 0.145, -0.07],
        [-0.03, 0.15, 0],
        [-0.03, 0.145, 0.07],
        [-0.03, 0.125, 0.115],
      ],
      12,
    ),
    0.0125,
    8,
  );
  for (const s of [-1, 1]) rod(d, [-0.03, 0.135, s * 0.105], [-0.026, 0.098, s * 0.108], 0.026, 10);
  matt(d, DARK);
  d.tube(
    Array.from({ length: 30 }, (_, k): Vec3 => [
      -0.03 - 0.09 * Math.sin((k / 29) * Math.PI) + 0.008 * Math.cos(k * 2.1),
      0.03 + 0.06 * (1 - k / 29) + 0.008 * Math.sin(k * 2.1),
      0.11 - k * 0.0035,
    ]),
    0.0028,
    3,
  );
}

/** How the desk opens: it leaves a gap for the host, on the side away from the door. */
const OPEN = 2.15;
const [INNER, OUTER, TOP] = [0.98, 1.62, 0.78];

/** Desk that runs around its host in an arc. Its front looks along x. `lay` puts things on it. */
export function roundDesk(
  x: number,
  z: number,
  turn: number,
  tint: Vec3,
  lay: (place: (angle: number, r?: number) => Draft, d: Draft, rng: Random) => void,
): Piece {
  const parts = 9;
  const mid = (INNER + OUTER) / 2;
  return {
    x,
    z,
    turn,
    large: true,
    more: Array.from({ length: parts }, (_, k) => {
      const a = -OPEN + ((k + 0.5) / parts) * OPEN * 2;
      return {
        x: Math.cos(a) * mid,
        z: Math.sin(a) * mid,
        turn: a,
        hx: (OUTER - INNER) / 2 - 0.02,
        hz: (OPEN / parts) * mid * 1.02,
        top: TOP,
      };
    }),
    draw(d, rng) {
      const path = arc(0, 0, INNER, -OPEN, OPEN);
      // Cross-sections are measured from the inner edge.
      const ring = (from: number, to: number, y0: number, y1: number) =>
        bar(from - INNER, to - INNER, y0, y1);
      d.use('beam', [0.62, 0.42, 0.29], 0.12, 0.3);
      sweep(d, path, 40, ring(INNER, OUTER, TOP - 0.045, TOP));
      sweep(d, path, 40, [
        [0, TOP - 0.045],
        [OUTER - INNER, TOP - 0.045],
      ]);
      brass(d);
      sweep(
        d,
        path,
        40,
        [
          [OUTER - INNER + 0.001, TOP - 0.035],
          [OUTER - INNER + 0.006, TOP - 0.03],
          [OUTER - INNER + 0.006, TOP - 0.018],
          [OUTER - INNER + 0.001, TOP - 0.012],
        ],
        { caps: false },
      );
      // The front is upholstered between slats of wood.
      d.use('fabric', tint, 0.1, 0.05);
      sweep(d, path, 40, ring(OUTER - 0.14, OUTER - 0.08, 0.1, TOP - 0.045), { caps: true });
      matt(d, DARK);
      sweep(d, path, 40, ring(OUTER - 0.2, OUTER - 0.12, 0, 0.1));
      const slats = 27;
      for (let k = 0; k <= slats; k++) {
        const a = -OPEN + (k / slats) * OPEN * 2;
        const o = d.at(Math.cos(a) * (OUTER - 0.07), 0, Math.sin(a) * (OUTER - 0.07), a);
        d.use('beam', [0.5, 0.33, 0.22], 0.12, (k * 0.37) % 1);
        slab(o, 0, 0.09, 0, 0.016, TOP - 0.045, 0.03, 0, { bevel: 0.006 });
      }
      for (const a of [-OPEN + 0.03, 0, OPEN - 0.03]) {
        const o = d.at(Math.cos(a) * (mid - 0.02), 0, Math.sin(a) * (mid - 0.02), a);
        d.use('beam', [0.5, 0.33, 0.22], 0.12, 0.7);
        slab(o, 0, 0, 0, 0.27, TOP - 0.045, 0.018, 0, flat);
      }
      d.out.detail(() =>
        // Things on the desk look at the host in the middle.
        lay((a, r = mid) => d.at(Math.cos(a) * r, TOP, Math.sin(a) * r, a + Math.PI), d, rng),
      );
    },
  };
}

/** Small panel with sliders, knobs and lights that stands on a desk and looks along x. */
export function mixer(d: Draft, half: number, tint: Vec3): void {
  posed(d, [0, 0, 0], [0.985, -0.17, 0], [0.17, 0.985, 0], (own) => {
    matt(own, tint);
    slab(own, 0, 0.018, 0, 0.17, 0.075, half, 0, { bevel: 0.008 });
    panelRows(own, 0.0755, half - 0.03, 0.15, Math.round((half * 2) / 0.062));
  });
  wood(d, 0.2);
  for (const s of [-1, 1]) slab(d, 0, 0, s * (half + 0.012), 0.18, 0.1, 0.012, 0, { bevel: 0.006 });
}

/** Sliders in rows with knobs behind them. Who works here stands at +x. */
function panelRows(d: Draft, y: number, half: number, deep: number, count: number): void {
  const dots: Vec3[] = [];
  for (let k = 0; k < count; k++) {
    const b = half - ((k + 0.5) / count) * half * 2;
    matt(d, [0.02, 0.02, 0.022]);
    const slot = 0.42 * deep;
    d.quad(
      [deep * 0.86 - slot * 2, y + 0.0006, b - 0.0035],
      [deep * 0.86 - slot * 2, y + 0.0006, b + 0.0035],
      [deep * 0.86, y + 0.0006, b + 0.0035],
      [deep * 0.86, y + 0.0006, b - 0.0035],
    );
    const at = deep * 0.86 - slot * (0.5 + 0.85 * Math.abs(Math.sin(k * 1.7)));
    matt(d, k % 6 === 5 ? CORAL : CREAM);
    slab(d, at, y, b, 0.014, y + 0.016, 0.0095, 0, flat);
    matt(d, DARK);
    slab(d, at, y + 0.016, b, 0.0016, y + 0.0168, 0.0095, 0, flat);
    for (let row = 0; row < 3; row++) {
      const a = -deep * 0.24 - row * deep * 0.27;
      matt(d, [SUN, TEAL, CORAL, SKY][(row + Math.floor(k / 4)) % 4]!);
      rod(d, [a, y, b], [a, y + 0.013, b], 0.0085, 6);
      matt(d, CREAM);
      const t = k * 1.3 + row;
      slab(
        d,
        a + Math.cos(t) * 0.004,
        y + 0.013,
        b + Math.sin(t) * 0.004,
        0.004,
        y + 0.0138,
        0.0012,
        t,
        flat,
      );
    }
    dots.push([deep * 0.95, y + 0.001, b]);
  }
  dots.forEach(([a, h, b], k) => {
    d.use(
      'lightline',
      k % 5 === 2 ? [1, 0.12, 0.05] : k % 3 ? [0.25, 1.3, 0.6] : [1, 0.62, 0.2],
      0,
      0.5,
    );
    d.quad(
      [a - 0.004, h, b - 0.004],
      [a - 0.004, h, b + 0.004],
      [a + 0.004, h, b + 0.004],
      [a + 0.004, h, b - 0.004],
    );
  });
}

/** Lit dial with a needle, on a panel that looks along x. */
export function meter(
  d: Draft,
  x: number,
  y: number,
  z: number,
  wide: number,
  value: number,
): void {
  const high = wide * 0.62;
  matt(d, [0.03, 0.03, 0.032]);
  slab(
    d,
    x + 0.005,
    y - high / 2 - 0.008,
    z,
    0.007,
    y + high / 2 + 0.008,
    wide / 2 + 0.008,
    0,
    flat,
  );
  d.use('emissive', [1, 0.86, 0.58], 0, 0.16);
  const o = x + 0.0128;
  d.quad(
    [o, y - high / 2, z + wide / 2],
    [o, y - high / 2, z - wide / 2],
    [o, y + high / 2, z - wide / 2],
    [o, y + high / 2, z + wide / 2],
  );
  const p = inkOn(d, onWall(o, y - high * 0.42, z), wide, 0.0005);
  p.line(INK, bow2(0, 0, 0.4, 0.9, Math.PI - 0.9, 8), 0.007);
  p.line([0.8, 0.1, 0.05], bow2(0, 0, 0.44, 0.75, 1.2, 4), 0.014);
  const a = Math.PI - 0.8 - value * (Math.PI - 1.6);
  p.line(
    INK,
    [
      [0, 0],
      [Math.cos(a) * 0.46, Math.sin(a) * 0.46],
    ],
    0.009,
  );
}

const LIGHTS: readonly Vec3[] = [
  [0.25, 1.3, 0.6],
  [0.25, 1.3, 0.6],
  [1, 0.62, 0.2],
  [1, 0.12, 0.05],
];

/** Desk with many sliders, four dials and one very large knob: louder, or much louder. */
export function console(x: number, z: number, turn: number, half: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.45, hz: half + 0.04, top: 1.0 },
    draw(d) {
      const cheek: Vec2[] = [
        [0.45, 0.62],
        [0.46, 0.7],
        [-0.12, 0.86],
        [-0.2, 1.1],
        [-0.42, 1.1],
        [-0.44, 0.62],
      ];
      for (const s of [-1, 1]) {
        d.use('beam', [0.86, 0.62, 0.42], 0.12, 0.4);
        const w = s * (half + 0.02);
        d.out.fine = false;
        for (const side of [-1, 1]) {
          const points = cheek.map(([a, y]): Vec3 => [a, y, w + side * 0.02]);
          const list = side > 0 ? points.toReversed() : points;
          for (let k = 1; k < list.length - 1; k++) {
            const [p, q, r] = [list[0]!, list[k]!, list[k + 1]!];
            const i = d.vertex(...p, 0, 0, side, p[0], p[1]);
            d.vertex(...q, 0, 0, side, q[0], q[1]);
            d.vertex(...r, 0, 0, side, r[0], r[1]);
            d.out.triangle(i, i + 1, i + 2);
          }
        }
        cheek.forEach((p, k) => {
          const q = cheek[(k + 1) % cheek.length]!;
          d.quad(
            [p[0], p[1], w + 0.02],
            [p[0], p[1], w - 0.02],
            [q[0], q[1], w - 0.02],
            [q[0], q[1], w + 0.02],
          );
        });
        slab(d, 0.05, 0, s * (half - 0.28), 0.3, 0.05, 0.035, 0, { bevel: 0.01 });
        slab(d, 0.02, 0.05, s * (half - 0.28), 0.1, 0.64, 0.028, 0, { bevel: 0.008 });
      }
      matt(d, tint);
      slab(d, 0, 0.62, 0, 0.42, 0.68, half, 0, flat);
      slab(d, -0.4, 0.66, 0, 0.015, 1.08, half, 0, flat);
      // The field with the sliders leans to whoever stands here.
      const [c, s] = [Math.cos(0.27), Math.sin(0.27)];
      posed(d, [0.165, 0.772, 0], [c, -s, 0], [s, c, 0], (own) => {
        matt(own, shade(tint, 0.82));
        slab(own, 0, -0.02, 0, 0.3, 0, half, 0, flat);
        for (const part of [-1, 1]) {
          const o = own.at(0, 0, part * (half / 2 + 0.09), 0);
          panelRows(o, 0.0008, half / 2 - 0.12, 0.27, 13);
        }
        // Louder!
        matt(own, DARK);
        turned(
          own,
          0.02,
          0,
          0,
          [
            [0.105, 0],
            [0.105, 0.006],
            [0, 0.007],
          ],
          26,
        );
        brass(own);
        turned(
          own,
          0.02,
          0.006,
          0,
          [
            [0.082, 0],
            [0.078, 0.045],
            [0.066, 0.055],
            [0, 0.056],
          ],
          26,
        );
        matt(own, CORAL);
        slab(own, -0.022, 0.0625, 0.03, 0.03, 0.064, 0.005, 0.6, flat);
        const p = inkOn(own, { o: [0.02, 0.0072, 0], right: [0, 0, -1], up: [-1, 0, 0] });
        p.boxes(CREAM, []);
        for (let k = 0; k < 11; k++) {
          const a = -0.6 + (k / 10) * (Math.PI + 1.2);
          p.line(
            k < 3 ? CORAL : CREAM,
            [
              [Math.cos(a) * 0.087, Math.sin(a) * 0.087],
              [Math.cos(a) * 0.1, Math.sin(a) * 0.1],
            ],
            0.0022,
          );
        }
      });
      // Bridge with dials
      const [e, f] = [Math.cos(0.34), Math.sin(0.34)];
      posed(d, [-0.155, 0.86, 0], [e, f, 0], [-f, e, 0], (own) => {
        matt(own, shade(tint, 0.9));
        slab(own, -0.02, 0, 0, 0.02, 0.23, half, 0, flat);
        for (const [k, b] of [-0.78, -0.26, 0.26, 0.78].entries())
          meter(own, 0, 0.13, b * half * 0.92, 0.2, [0.35, 0.7, 0.55, 0.2][k]!);
        for (let k = 0; k < 24; k++) {
          const b = half * 0.95 - (k / 23) * half * 1.9;
          d.use('lightline', LIGHTS[k % LIGHTS.length]!, 0, 0.5);
          own.quad(
            [0.0012, 0.018, b + 0.008],
            [0.0012, 0.018, b - 0.008],
            [0.0012, 0.026, b - 0.008],
            [0.0012, 0.026, b + 0.008],
          );
        }
      });
      matt(d, shade(tint, 0.9));
      slab(d, -0.33, 1.06, 0, 0.09, 1.085, half, 0, flat);
    },
  };
}

/** Typed pages that lie around, for who has to read them aloud. */
export function script(d: Draft, rng: Random, x: number, z: number, turn: number, y = 0.001): void {
  const b = lying(x, y, z, turn);
  sheet(d, b, 0.2, 0.28, [0.94, 0.92, 0.85]);
  const lines: Box[] = [];
  for (let k = 0; k < 9; k++)
    lines.push([-0.08, 0.1 - k * 0.025, -0.08 + rng.range(0.09, 0.16), 0.106 - k * 0.025]);
  inkOn(d, { ...b, o: [x, y + 0.001, z] }).boxes([0.25, 0.24, 0.25], lines);
}
