import type { Random } from '../../random.ts';
import { cross, orb, rod, rope, slab } from '../../street/craft.ts';
import type { Board } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { flat, matt, shade } from './home-things.ts';
import { lying, onBoard, sheet } from './study-paper.ts';
import { bow2, starOf, type Sheet } from './theatre-flat.ts';

/** Everything of paper: newspapers, posters, piles, bundles, and the lines on which sheets dry. */

export const PAGE: Vec3 = [0.93, 0.89, 0.78];
/** The ink is made of walnuts, so it is brown where it is thin. */
export const WALNUT: Vec3 = [0.17, 0.09, 0.045];
export const BLACK: Vec3 = [0.03, 0.03, 0.035];
export const RED: Vec3 = [0.74, 0.17, 0.08];

export type Box = readonly [u0: number, v0: number, u1: number, v1: number];

/** Ink on any board. Every colour lies a little in front of the last one. */
export interface Ink extends Sheet {
  /** Many rectangles of one colour, for letters and lines of text. */
  boxes(tint: Vec3, list: readonly Box[]): void;
  /** Areas of one colour that don't cover each other lie at the same height. */
  together(draw: () => void): void;
}

export function inkOn(d: Draft, b: Board, size = 1, step = 0.0007): Ink {
  const n = cross(b.right, b.up);
  const at = onBoard(b);
  let out = 0.0006;
  let grouped = false;
  const rise = (tint: Vec3): void => {
    if (!grouped) out += step;
    matt(d, tint);
  };
  const area: Sheet['area'] = (tint, points) => {
    rise(tint);
    face(
      d,
      points.map(([u, v]) => at(u * size, v * size, out)),
      ...n,
    );
  };
  const boxes: Ink['boxes'] = (tint, list) => {
    rise(tint);
    for (const [u0, v0, u1, v1] of list)
      d.quad(
        at(u0 * size, v0 * size, out),
        at(u1 * size, v0 * size, out),
        at(u1 * size, v1 * size, out),
        at(u0 * size, v1 * size, out),
      );
  };
  return {
    area,
    boxes,
    oval: (tint, u, v, a, c, lean = 0, count = 16) => area(tint, ellipse(u, v, a, c, lean, count)),
    together(draw) {
      out += step;
      grouped = true;
      draw();
      grouped = false;
    },
    line(tint, points, half) {
      rise(tint);
      for (let i = 1; i < points.length; i++) {
        const [p, q] = [points[i - 1]!, points[i]!];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const [tu, tv] = [((q[0] - p[0]) / l) * half, ((q[1] - p[1]) / l) * half];
        const e = 0.45;
        const put = (u: number, v: number): Vec3 => at(u * size, v * size, out);
        d.quad(
          put(p[0] - tu * e + tv, p[1] - tv * e - tu),
          put(q[0] + tu * e + tv, q[1] + tv * e - tu),
          put(q[0] + tu * e - tv, q[1] + tv * e + tu),
          put(p[0] - tu * e - tv, p[1] - tv * e + tu),
        );
      }
    },
  };
}

export const ellipse = (u: number, v: number, a: number, b: number, lean = 0, n = 16): Vec2[] => {
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  return Array.from({ length: n }, (_, i): Vec2 => {
    const t = (i / n) * TAU;
    const [p, q] = [Math.cos(t) * a, Math.sin(t) * b];
    return [u + p * c - q * s, v + p * s + q * c];
  });
};

/** Bars that stand for the letters of a headline. */
export function headline(
  p: Ink,
  tint: Vec3,
  [from, to]: Vec2,
  v: number,
  tall: number,
  seed = 1,
): void {
  const list: Box[] = [];
  let u = from;
  for (let k = 0; u < to - tall * 0.5; k++) {
    const w = tall * (0.42 + ((k * 7 + seed * 5) % 4) * 0.13);
    if ((k + seed) % 6 !== 5) {
      const high = tall * (0.82 + ((k + seed) % 3) * 0.13);
      const stem = tall * 0.17;
      const what = (k * 5 + seed * 3) % 4;
      // Two stems and a bar make most letters.
      list.push([u, v, u + stem, v + high]);
      if (what !== 3) list.push([u + w - stem, v, u + w, v + high]);
      const y = v + high * [0.42, 0.84, 0, 0.42][what]!;
      list.push([u + stem, y, u + w - (what === 3 ? 0 : stem), y + tall * 0.16]);
    }
    u += w + tall * 0.18;
  }
  p.boxes(tint, list);
}

/** Lines of text between two heights, in one column. */
export const column = (
  rng: Random,
  u0: number,
  u1: number,
  low: number,
  high: number,
  step: number,
): Box[] => {
  const list: Box[] = [];
  let row = 0;
  for (let v = high; v > low; v -= step) {
    row++;
    if (row % 9 === 0) continue;
    const end = row % 9 === 8 ? u0 + (u1 - u0) * rng.range(0.35, 0.8) : u1;
    list.push([u0, v - step * 0.36, end, v]);
  }
  return list;
};

export type News = 'gap' | 'flower' | 'heron' | 'text';

/** How high a newspaper is, in its widths. */
export const TALL = 1.42;

/** Page of a newspaper. The space for something nice may still be empty. */
export function newspaper(
  d: Draft,
  b: Board,
  rng: Random,
  wide: number,
  what: News,
  { step = 0.036, paper = PAGE }: { step?: number; paper?: Vec3 } = {},
): void {
  const p = inkOn(d, b, wide);
  const h = TALL / 2;
  p.boxes(paper, [[-0.5, -h, 0.5, h]]);
  headline(p, BLACK, [-0.41, 0.42], 0.575, 0.078, 3);
  p.boxes(BLACK, [
    [-0.46, 0.552, 0.46, 0.558],
    [-0.46, 0.535, 0.46, 0.538],
  ]);
  const plain = what === 'text';
  const news = what === 'flower' || what === 'heron';
  if (news) headline(p, RED, [-0.44, 0.46], 0.395, 0.1, 7);
  const top = news ? 0.35 : 0.49;
  const box: Box = [-0.225, -0.22, 0.232, plain ? -0.22 : 0.33];
  const lines: Box[] = [];
  for (let k = 0; k < 4; k++) {
    const u = -0.46 + k * 0.236;
    if (plain || k === 0 || k === 3) lines.push(...column(rng, u, u + 0.212, -0.66, top, step));
    else {
      lines.push(...column(rng, u, u + 0.212, -0.66, box[1] - 0.04, step));
      if (!news) lines.push(...column(rng, u, u + 0.212, box[3] + 0.03, top, step));
    }
  }
  p.boxes(shade(BLACK, 2.6), lines);
  if (plain) return;
  const [u0, v0, u1, v1] = box;
  p.boxes(shade(BLACK, 2), [[u0, v0, u1, v1]]);
  p.boxes(what === 'gap' ? [0.985, 0.965, 0.9] : [0.95, 0.86, 0.6], [
    [u0 + 0.006, v0 + 0.006, u1 - 0.006, v1 - 0.006],
  ]);
  if (what === 'flower') bloom(p, 0.003, 0.09, 0.17, RED, WALNUT, v0 + 0.01);
  if (what === 'heron') {
    p.oval(RED, 0.1, 0.2, 0.075, 0.075);
    p.area(WALNUT, [
      [-0.2, -0.2],
      [0.2, -0.2],
      [0.2, -0.13],
      [0, -0.1],
      [-0.2, -0.14],
    ]);
    p.area(BLACK, [
      [-0.15, 0.0],
      [-0.03, 0.08],
      [-0.02, 0.2],
      [0.06, 0.24],
      [0.0, 0.19],
      [0.03, 0.05],
      [-0.03, -0.03],
    ]);
  }
}

/** A flower with a stem and leaves, as it is cut into a block of wood. */
export function bloom(
  p: Ink,
  u: number,
  v: number,
  r: number,
  tint: Vec3,
  green: Vec3,
  foot: number,
): void {
  p.line(
    green,
    [
      [u, v],
      [u + r * 0.12, (v + foot) / 2],
      [u, foot],
    ],
    r * 0.055,
  );
  p.together(() => {
    for (const side of [-1, 1])
      p.area(green, [
        [u + r * 0.08, foot + (v - foot) * 0.2],
        [u + side * r * 0.5, foot + (v - foot) * 0.48],
        [u + side * r * 0.95, foot + (v - foot) * 0.5],
        [u + side * r * 0.55, foot + (v - foot) * 0.24],
      ]);
  });
  const petals = (count: number, long: number, dye: Vec3): void =>
    p.together(() => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + Math.PI / 2;
        const m = long * 0.6;
        p.area(
          dye,
          ellipse(
            u + Math.cos(a) * m,
            v + Math.sin(a) * m,
            long * 0.42,
            long * (1.3 / count),
            a,
            9,
          ),
        );
      }
    });
  petals(11, r, tint);
  petals(8, r * 0.62, shade(tint, 1.35));
  p.oval(green, u, v, r * 0.2, r * 0.2, 0, 10);
}

/** Posters for the feast, 0.6 wide and 0.86 high. */
export const POSTERS = 6;
const TINTS: readonly (readonly [paper: Vec3, second: Vec3])[] = [
  [PAGE, RED],
  [
    [0.94, 0.78, 0.4],
    [0.62, 0.16, 0.1],
  ],
  [
    [0.92, 0.9, 0.84],
    [0.16, 0.42, 0.42],
  ],
  [
    [0.9, 0.66, 0.56],
    [0.94, 0.88, 0.74],
  ],
  [PAGE, [0.9, 0.58, 0.14]],
  [
    [0.66, 0.78, 0.74],
    [0.95, 0.9, 0.78],
  ],
];
export function feastPoster(p: Ink, k: number): void {
  const [paper, second] = TINTS[k % POSTERS]!;
  p.boxes(paper, [[-0.3, -0.43, 0.3, 0.43]]);
  const edge = 0.012;
  const [a, b] = [0.274, 0.404];
  p.boxes(WALNUT, [
    [-a, -b, a, -b + edge],
    [-a, b - edge, a, b],
    [-a, -b, -a + edge, b],
    [a - edge, -b, a, b],
  ]);
  const what = k % POSTERS;
  headline(p, what % 2 ? WALNUT : second, [-0.235, 0.245], -0.27, 0.088, k + 1);
  headline(p, WALNUT, [-0.16, 0.17], -0.35, 0.045, k + 4);
  if (what === 0) bloom(p, 0, 0.14, 0.2, second, WALNUT, -0.17);
  else if (what === 1) {
    // Lanterns on a cord
    p.line(WALNUT, bow2(0, 0.78, 0.46, Math.PI * 1.33, Math.PI * 1.67, 10), 0.005);
    for (const [u, v, r] of [
      [-0.16, 0.2, 0.075],
      [0.015, 0.08, 0.105],
      [0.175, 0.21, 0.065],
    ] as const) {
      p.line(
        WALNUT,
        [
          [u, v + r],
          [u, 0.34],
        ],
        0.004,
      );
      p.oval(second, u, v, r, r * 1.12, 0, 18);
      p.boxes(
        WALNUT,
        [-0.62, -0.2, 0.24, 0.66].map((h): Box => {
          const w = r * Math.sqrt(1 - h * h) * 0.98;
          return [u - w, v + h * r - 0.004, u + w, v + h * r + 0.004];
        }),
      );
      p.boxes(WALNUT, [
        [u - r * 0.35, v + r * 1.05, u + r * 0.35, v + r * 1.25],
        [u - r * 0.3, v - r * 1.25, u + r * 0.3, v - r * 1.08],
      ]);
    }
    p.together(() => {
      for (const [u, v] of [
        [-0.21, 0.0],
        [-0.12, -0.12],
        [0.2, 0.03],
        [0.16, -0.12],
      ] as const)
        p.area(WALNUT, starOf(u, v, 0.022));
    });
  } else if (what === 2) {
    // The sun rises behind the towers.
    p.together(() => {
      for (let i = 0; i < 9; i++) {
        const t = Math.PI * ((i + 0.5) / 9);
        const [c, s] = [Math.cos(t), Math.sin(t)];
        p.area(second, [
          [c * 0.17 - s * 0.012, -0.06 + s * 0.17 + c * 0.012],
          [c * 0.17 + s * 0.012, -0.06 + s * 0.17 - c * 0.012],
          [c * 0.29 * (i % 2 ? 0.8 : 0.88), -0.06 + s * (i % 2 ? 0.34 : 0.4)],
        ]);
      }
    });
    p.area(second, bow2(0, -0.06, 0.15, 0, Math.PI, 14));
    p.together(() => {
      for (const [u, w, h] of [
        [-0.2, 0.034, 0.19],
        [-0.115, 0.03, 0.29],
        [-0.03, 0.036, 0.15],
        [0.06, 0.03, 0.24],
        [0.14, 0.036, 0.33],
        [0.215, 0.028, 0.2],
      ] as const)
        p.area(WALNUT, [
          [u - w, -0.15],
          [u + w, -0.15],
          [u + w * 0.9, -0.15 + h * 0.8],
          ...bow2(u, -0.15 + h * 0.8, w * 0.9, 0.2, Math.PI - 0.2, 5),
          [u - w * 0.9, -0.15 + h * 0.8],
        ]);
    });
  } else if (what === 3) {
    // Drum and sticks
    p.area(WALNUT, [
      [-0.17, -0.1],
      [0.17, -0.1],
      [0.19, 0.12],
      [-0.19, 0.12],
    ]);
    p.oval(WALNUT, 0, -0.1, 0.17, 0.045);
    p.line(
      second,
      Array.from({ length: 9 }, (_, i): Vec2 => [-0.17 + i * 0.0425, i % 2 ? 0.08 : -0.1]),
      0.007,
    );
    p.oval(second, 0, 0.12, 0.19, 0.055, 0, 20);
    p.oval(paper, 0, 0.12, 0.165, 0.042, 0, 20);
    for (const s of [-1, 1]) {
      p.line(
        WALNUT,
        [
          [s * 0.05, 0.13],
          [s * 0.2, 0.31],
        ],
        0.009,
      );
      p.oval(WALNUT, s * 0.05, 0.13, 0.02, 0.016, 0, 9);
      p.area(second, starOf(s * 0.08, 0.3, 0.035, s * 0.3));
    }
    p.area(second, starOf(0, 0.24, 0.045));
  } else if (what === 4) {
    // A boat with flags
    p.area(WALNUT, [
      [-0.21, 0],
      [0.22, 0.02],
      [0.14, -0.09],
      [-0.13, -0.09],
    ]);
    p.boxes(WALNUT, [[-0.006, 0, 0.006, 0.35]]);
    p.area(second, [
      [0.02, 0.03],
      [0.2, 0.05],
      [0.02, 0.33],
    ]);
    p.area(shade(second, 0.72), [
      [-0.02, 0.03],
      [-0.15, 0.05],
      [-0.02, 0.27],
    ]);
    for (let row = 0; row < 2; row++)
      p.line(
        WALNUT,
        Array.from({ length: 13 }, (_, i): Vec2 => [
          -0.24 + i * 0.04,
          -0.115 - row * 0.04 + (i % 2 ? 0.014 : 0),
        ]),
        0.005,
      );
  } else {
    // A bird that carries the news
    p.area(second, [
      [-0.2, 0.04],
      [-0.08, 0.1],
      [0.03, 0.12],
      [0.1, 0.19],
      [0.16, 0.19],
      [0.22, 0.155],
      [0.15, 0.14],
      [0.12, 0.05],
      [0.03, -0.02],
      [-0.08, 0.01],
    ]);
    p.area(WALNUT, [
      [-0.03, 0.09],
      [-0.13, 0.33],
      [0.0, 0.26],
      [0.06, 0.1],
    ]);
    p.oval(WALNUT, 0.135, 0.165, 0.008, 0.008, 0, 7);
    p.area(PAGE, [
      [0.17, 0.02],
      [0.25, 0.05],
      [0.23, 0.13],
      [0.15, 0.1],
    ]);
    p.line(
      WALNUT,
      [
        [0.215, 0.155],
        [0.2, 0.1],
      ],
      0.004,
    );
    p.together(() => {
      for (const [u, v] of [
        [-0.2, 0.24],
        [0.02, 0.34],
        [0.2, 0.3],
        [-0.2, -0.1],
        [0.16, -0.09],
      ] as const)
        p.area(second, starOf(u, v, 0.02));
    });
  }
}

export interface Hanging {
  wide: number;
  tall: number;
  back?: Vec3;
  paint(b: Board): void;
}

/** Sheets that dry on a cord between two places. Their front looks along (-dz, dx) of the cord. */
export function dryingLine(
  d: Draft,
  rng: Random,
  a: Vec3,
  b: Vec3,
  sheets: readonly Hanging[],
  sag = 0.012,
): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const at = (t: number): Vec3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - long * sag * 4 * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ];
  rope(d);
  d.tube(
    Array.from({ length: 13 }, (_, k) => at(k / 12)),
    0.004,
    4,
  );
  const [dx, dz] = [(b[0] - a[0]) / long, (b[2] - a[2]) / long];
  sheets.forEach(({ wide, tall, back = shade(PAGE, 0.86), paint }, k) => {
    const [x, y, z] = at((k + 0.5) / sheets.length + rng.range(-0.008, 0.008));
    const yaw = rng.range(-0.09, 0.09);
    const lean = rng.range(-0.022, 0.022);
    const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
    const [rx, rz] = [dx * cy - dz * sy, dx * sy + dz * cy];
    const [c, s] = [Math.cos(lean), Math.sin(lean)];
    const o: Vec3 = [x, y - tall / 2 + 0.012, z];
    const up: Vec3 = [-rx * s, c, -rz * s];
    paint({ o, right: [rx * c, s, rz * c], up });
    sheet(d, { o, right: [-rx * c, -s, -rz * c], up }, wide, tall, back, [0, 0, 0.0004]);
    wood(d, 0.4);
    for (const side of [-1, 1])
      slab(
        d,
        x + rx * side * wide * 0.37,
        y - 0.035,
        z + rz * side * wide * 0.37,
        0.007,
        y + 0.022,
        0.009,
        Math.atan2(rz, rx),
        flat,
      );
  });
}

export const posterSheet = (d: Draft, k: number, size = 1): Hanging => ({
  wide: 0.6 * size,
  tall: 0.86 * size,
  back: shade(TINTS[k % POSTERS]![0], 0.86),
  paint: (b) => feastPoster(inkOn(d, b, size), k),
});

export const newsSheet = (d: Draft, rng: Random, what: News, wide = 0.46): Hanging => ({
  wide,
  tall: wide * TALL,
  paint: (b) => newspaper(d, b, rng, wide, what, { step: 0.05 }),
});

/** Pile of paper whose edges nobody has knocked together yet. */
export function stack(
  d: Draft,
  rng: Random,
  [x, y, z]: Vec3,
  [hx, hz]: Vec2,
  tall: number,
  turn = 0,
  tint: Vec3 = PAGE,
): void {
  const layers = Math.max(1, Math.round(tall / 0.046));
  for (let k = 0; k < layers; k++) {
    matt(d, shade(tint, k % 2 ? 0.88 : 0.97));
    slab(
      d,
      x + rng.range(-0.004, 0.004),
      y + (k / layers) * tall,
      z + rng.range(-0.004, 0.004),
      hx,
      y + ((k + 1) / layers) * tall,
      hz,
      turn + rng.range(-0.03, 0.03),
      flat,
    );
  }
}

/** Newspapers in a pile. The upper end of the page points along `turn`. */
export function newsPile(
  d: Draft,
  rng: Random,
  at: Vec3,
  turn: number,
  tall: number,
  what: News,
  wide = 0.32,
): void {
  stack(d, rng, at, [(wide * TALL) / 2, wide / 2], tall, turn);
  newspaper(d, lying(at[0], at[1] + tall + 0.0008, at[2], turn), rng, wide, what);
}

/** The same pile, held by string, for the ferry. */
export function bundle(
  d: Draft,
  rng: Random,
  at: Vec3,
  turn: number,
  tall: number,
  what: News,
  wide = 0.32,
): void {
  newsPile(d, rng, at, turn, tall, what, wide);
  const o = d.at(...at, turn);
  const [hx, hz, top] = [(wide * TALL) / 2 + 0.006, wide / 2 + 0.006, tall + 0.011];
  matt(o, [0.62, 0.42, 0.22]);
  const loop = (points: Vec3[]): void => {
    for (let k = 1; k < points.length; k++) rod(o, points[k - 1]!, points[k]!, 0.0045, 4);
  };
  loop([
    [-hx, 0, 0],
    [-hx, top, 0],
    [hx, top, 0],
    [hx, 0, 0],
  ]);
  loop([
    [0, 0, -hz],
    [0, top, -hz],
    [0, top, hz],
    [0, 0, hz],
  ]);
  for (const s of [-1, 1])
    o.tube(
      [
        [0, top, 0],
        [0.035, top + 0.03, s * 0.035],
        [0.012, top + 0.016, s * 0.075],
        [-0.02, top + 0.004, s * 0.05],
        [0, top, 0],
      ],
      0.004,
      4,
    );
  orb(o, 0, top + 0.004, 0, 0.01, { sides: 6, rows: 3 });
}
