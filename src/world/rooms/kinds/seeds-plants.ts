import { orb } from '../../street/craft.ts';
import { bead, bulb, curve, disc, lathe, TAU } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';

/**
 * Plants of the seed house. Each of them grows out of the origin of its draft. A leaf has few
 * triangles, but it bends, it has a pale rib, and it shows a paler side from below.
 */

export type Plant = (d: Draft, rng: Random, size: number) => void;

/** Breadth of a leaf at some places between its stem and its tip. */
type Cut = readonly (readonly [t: number, wide: number])[];
const OVAL: Cut = [
  [0.28, 0.9],
  [0.62, 0.88],
];
export const LANCE: Cut = [[0.38, 1]];
export const ROUND: Cut = [
  [0.2, 0.8],
  [0.6, 0.95],
];
const IVY: Cut = [
  [0.1, 0.82],
  [0.42, 0.96],
];
export const SPOON: Cut = [[0.68, 1]];
const SAIL: Cut = [
  [0.07, 0.62],
  [0.24, 1],
  [0.45, 0.98],
  [0.66, 0.78],
  [0.85, 0.42],
];

export interface Blade {
  at: Vec3;
  angle: number;
  long: number;
  wide: number;
  /** Slope at the stem, and how much of it is lost until the tip, both as angles. */
  lift?: number;
  bend?: number;
  /** How far the sides fold up around the rib. */
  fold?: number;
  /** Turn around the rib. */
  roll?: number;
  cut?: Cut;
  /** Colour of the tip, if it is another one. */
  tip?: Vec3;
}

export const scaled = ([r, g, b]: Vec3, by: number): Vec3 => [r * by, g * by, b * by];

/** The same green is never seen twice. */
export const shade = (rng: Random, tint: Vec3, spread = 0.2): Vec3 =>
  scaled(tint, 1 + rng.range(-spread, spread));

/** Places on a leaf: t runs along the rib, w to its sides. */
export function shapeOf({ at, angle, long, lift = 0.4, bend = 0.9, fold = 0.25, roll = 0 }: Blade) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
  const turn = Math.abs(bend) < 1e-3 ? 1e-3 : bend;
  const axes = (t: number): [side: Vec3, up: Vec3] => {
    const pitch = lift - turn * t;
    const up: Vec3 = [-c * Math.sin(pitch), Math.cos(pitch), -s * Math.sin(pitch)];
    return [
      [-s * cr + up[0] * sr, up[1] * sr, c * cr + up[2] * sr],
      [up[0] * cr + s * sr, up[1] * cr, up[2] * cr - c * sr],
    ];
  };
  const place = (t: number, w: number): Vec3 => {
    const out = ((Math.sin(lift) - Math.sin(lift - turn * t)) / turn) * long;
    const high = ((Math.cos(lift - turn * t) - Math.cos(lift)) / turn) * long;
    const [side, up] = axes(t);
    const [a, b] = [w * Math.cos(fold), Math.abs(w) * Math.sin(fold)];
    return [
      at[0] + c * out + side[0] * a + up[0] * b,
      at[1] + high + side[1] * a + up[1] * b,
      at[2] + s * out + side[2] * a + up[2] * b,
    ];
  };
  const normal = (t: number, way: number): Vec3 => {
    const [side, up] = axes(t);
    const [a, b] = [-way * Math.sin(fold), Math.cos(fold)];
    return [side[0] * a + up[0] * b, side[1] * a + up[1] * b, side[2] * a + up[2] * b];
  };
  return { place, normal };
}

/** Leaf that is folded along its rib, with both of its sides. */
export function leaf(d: Draft, tint: Vec3, blade: Blade): void {
  const { wide, cut = OVAL, tip = tint } = blade;
  const { place, normal } = shapeOf(blade);
  const rib: Vec3 = [tint[0] * 1.35 + 0.05, tint[1] * 1.2 + 0.05, tint[2] * 1.2 + 0.02];
  d.use('ceramic', tint, 0.05, 0.3);
  const { brush, triangle } = { brush: d.out.brush, triangle: d.out.triangle.bind(d.out) };
  for (const face of [1, -1]) {
    const pale = face > 0 ? 1 : 1.3;
    const put = (t: number, w: number, way: number, color: Vec3): number => {
      const [nx, ny, nz] = normal(t, way);
      brush.color = scaled(color, pale);
      return d.vertex(
        ...place(t, w),
        nx * face,
        ny * face,
        nz * face,
        0.55 + w * 0.1,
        1.5 + t * 0.05,
      );
    };
    const tri = (a: number, b: number, c: number): void =>
      void (face > 0 ? triangle(a, b, c) : triangle(a, c, b));
    const root = put(0, 0, 0, rib);
    let last: [number, number, number] | undefined;
    for (const [t, w] of cut) {
      const half = (w * wide) / 2;
      const row: [number, number, number] = [
        put(t, -half, -1, tint),
        put(t, 0, 0, rib),
        put(t, half, 1, tint),
      ];
      if (last) {
        tri(last[1], last[2], row[2]);
        tri(last[1], row[2], row[1]);
        tri(last[0], last[1], row[1]);
        tri(last[0], row[1], row[0]);
      } else {
        tri(root, row[2], row[1]);
        tri(root, row[1], row[0]);
      }
      last = row;
    }
    const end = put(1, 0, 0, tip);
    tri(last![1], last![2], end);
    tri(last![0], last![1], end);
  }
}

/** Leaf of a few flat triangles around a fold, for plants with hundreds of them. */
export function chip(d: Draft, tint: Vec3, blade: Blade): void {
  const { wide, bend = 0.9, cut = LANCE } = blade;
  const { place, normal } = shapeOf({ ...blade, bend: bend * 0.5 });
  const { brush } = d.out;
  const rib: Vec3 = [tint[0] * 1.25 + 0.03, tint[1] * 1.15 + 0.03, tint[2] * 1.15];
  d.use('ceramic', tint, 0.05, 0.3);
  for (const face of [1, -1]) {
    const pale = face > 0 ? 1 : 1.3;
    for (const way of [1, -1]) {
      const [nx, ny, nz] = normal(0.5, way);
      const put = (t: number, w: number, color: Vec3): number => {
        brush.color = scaled(color, pale);
        return d.vertex(...place(t, w), nx * face, ny * face, nz * face, 0.55, 1.5);
      };
      const root = put(0, 0, rib);
      let last = -1;
      const next = (v: number): void => {
        if (last >= 0) d.out.triangle(root, way * face > 0 ? last : v, way * face > 0 ? v : last);
        last = v;
      };
      for (const [t, w] of cut) next(put(t, (w * wide * way) / 2, tint));
      next(put(1, 0, rib));
    }
  }
}

/** Leaf with deep slits, as those of a Monstera. */
function slitLeaf(d: Draft, tint: Vec3, blade: Blade): void {
  const { place } = shapeOf(blade);
  const wide = [0.74, 1, 1.02, 0.86, 0.5];
  const count = wide.length;
  for (const face of [1, -1]) {
    d.use('ceramic', scaled(tint, face > 0 ? 1 : 1.3), 0.05, 0.3);
    for (const way of [-1, 1])
      wide.forEach((w, k) => {
        const [from, to] = [k / count, (k + 1) / count];
        const half = (w * blade.wide * way) / 2;
        const last = k === count - 1;
        const outer = place(from + 0.03 + k * 0.012, half);
        const tip = place(last ? 1 : to - 0.01 + k * 0.012, last ? 0 : half * 0.94);
        const [a, b] = [place(from, 0), place(to, 0)];
        const front = way * face > 0;
        if (front) d.quad(a, outer, tip, b, 0.55, 1.5);
        else d.quad(b, tip, outer, a, 0.55, 1.5);
      });
  }
}

const STEM: Vec3 = [0.3, 0.44, 0.17];

export function stalk(
  d: Draft,
  points: readonly Vec3[],
  r: number | ((t: number) => number),
  tint = STEM,
): void {
  d.use('ceramic', tint, 0.05, 0.3);
  d.tube(points, r, 3);
}

/** Small pot. Those of the street have more sides than a full shelf can afford. */
export function clay(d: Draft, r: number, tall: number, glaze?: Vec3): void {
  d.use(glaze ? 'ceramic' : 'plaster', glaze ?? [0.72, 0.36, 0.22], 0.2, 0.3);
  lathe(
    d,
    0,
    0,
    [
      [r * 0.7, 0],
      [r * 0.93, tall * 0.74],
      [r * 1.06, tall * 0.78],
      [r * 1.07, tall],
      [r * 0.9, tall * 0.98],
    ],
    r > 0.1 ? 14 : 9,
    { plain: true },
  );
  d.use('plaster', [0.16, 0.11, 0.07], 0.3, 0.3);
  disc(d, 0, tall * 0.9, 0, r * 0.96, 8);
}

/** Large leaves with slits on long stems. */
export const monstera: Plant = (d, rng, size) => {
  const count = 11;
  for (let k = 0; k < count; k++) {
    const t = k / count;
    const angle = k * 2.4 + rng.range(-0.25, 0.25);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const reach = (0.14 + 0.34 * t) * size;
    const high = (1 - 0.66 * t) * size * rng.range(0.92, 1.08);
    const end: Vec3 = [c * reach, high, s * reach];
    stalk(
      d,
      curve([[0, 0, 0], [c * reach * 0.35, high * 0.6, s * reach * 0.35], end], 4),
      0.009 * size,
    );
    slitLeaf(d, shade(rng, [0.1, 0.32, 0.1]), {
      at: end,
      angle: angle + rng.range(-0.3, 0.3),
      long: rng.range(0.34, 0.44) * size,
      wide: rng.range(0.32, 0.4) * size,
      lift: rng.range(-0.1, 0.35),
      bend: 1,
      fold: 0.16,
    });
  }
};

/** Leaves like sails, taller than a person. */
export const banana: Plant = (d, rng, size) => {
  stalk(
    d,
    [
      [0, 0, 0],
      [0.01, 0.3 * size, 0],
      [0, 0.62 * size, 0.01],
    ],
    (t) => (0.055 - 0.03 * t) * size,
    [0.42, 0.46, 0.2],
  );
  for (let k = 0; k < 8; k++) {
    const angle = k * 2.4 + rng.range(-0.2, 0.2);
    const t = k / 8;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const from: Vec3 = [c * 0.02, (0.56 - 0.2 * t) * size, s * 0.02];
    const out = (0.08 + 0.16 * t) * size;
    const end: Vec3 = [c * out, (0.98 - 0.35 * t) * size, s * out];
    stalk(d, [from, [c * out * 0.4, (from[1] + end[1]) / 2, s * out * 0.4], end], 0.013 * size);
    leaf(d, shade(rng, [0.2, 0.42, 0.11]), {
      at: end,
      angle,
      long: rng.range(0.72, 0.9) * size,
      wide: rng.range(0.24, 0.29) * size,
      lift: 1.25 - 0.55 * t,
      bend: 1.5 + 0.5 * t,
      fold: 0.35,
      cut: SAIL,
    });
  }
};

/** Fronds that arch to all sides. */
export const fern: Plant = (d, rng, size) => {
  // Nobody counts the parts of a small one.
  const fronds = size < 0.6 ? 8 : 12;
  const pairs = size < 0.6 ? 6 : 8;
  for (let k = 0; k < fronds; k++) {
    const angle = k * 2.4 + rng.range(-0.2, 0.2);
    const t = k / fronds;
    const long = rng.range(0.42, 0.55) * size;
    const frond: Blade = {
      at: [Math.cos(angle) * 0.015, 0, Math.sin(angle) * 0.015],
      angle,
      long,
      wide: 0,
      lift: 1.35 - 0.6 * t,
      bend: 1.7 + rng.range(-0.2, 0.3),
    };
    const { place } = shapeOf(frond);
    const tint = shade(rng, [0.22, 0.48, 0.13]);
    stalk(
      d,
      [0, 0.33, 0.67, 1].map((q) => place(q, 0)),
      (q) => 0.0035 * (1 - q) * size + 0.001,
    );
    for (let i = 0; i < pairs; i++) {
      const q = 0.14 + (0.84 * i) / pairs;
      const reach = long * 0.27 * Math.sin(Math.PI * (0.14 + 0.82 * q)) ** 0.8;
      for (const way of [-1, 1])
        chip(d, tint, {
          at: place(q, 0),
          angle: angle + way * (1.25 - 0.35 * q),
          long: reach,
          wide: (long * 0.68) / pairs,
          lift: -0.12,
          bend: 0.5,
        });
    }
    chip(d, tint, { at: place(0.95, 0), angle, long: long * 0.1, wide: long * 0.05, lift: -0.8 });
  }
};

/** Shoots with heart-shaped leaves that hang over the rim of a pot of this radius. */
export function trailing(
  d: Draft,
  rng: Random,
  rim: number,
  long: number,
  tint: Vec3 = [0.17, 0.43, 0.13],
  count = 11,
): void {
  for (let k = 0; k < count; k++) {
    const a = k * 2.4 + rng.range(-0.2, 0.2);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const drop = long * rng.range(0.25, 1);
    const out = rim + rng.range(0.02, 0.07);
    const line = curve(
      [
        [c * rim * 0.3, 0, s * rim * 0.3],
        [c * rim * 0.9, 0.06, s * rim * 0.9],
        [c * out, -0.05, s * out],
        [c * (out + 0.02), -drop, s * (out + 0.02)],
      ],
      4,
    );
    stalk(d, line, 0.003);
    vineLeaves(d, rng, line, Math.round(3 + drop * 8), tint, a, 0.07);
  }
}

/** Leaves on both sides of a shoot. They look away from what the shoot hangs on. */
function vineLeaves(
  d: Draft,
  rng: Random,
  line: readonly Vec3[],
  count: number,
  tint: Vec3,
  away: number,
  size: number,
): void {
  for (let i = 0; i < count; i++) {
    const at = ((i + rng.range(0.2, 0.8)) / count) * (line.length - 1);
    const k = Math.min(line.length - 2, Math.floor(at));
    const [p, q, t] = [line[k]!, line[k + 1]!, at - k];
    const long = size * rng.range(0.8, 1.3);
    chip(d, shade(rng, tint, 0.25), {
      at: [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t],
      angle: away + (i % 2 ? 1 : -1) * rng.range(0.4, 1.3),
      long,
      wide: long * 0.82,
      lift: rng.range(-0.3, 0.35),
      bend: 1.4,
      cut: i % 2 ? LANCE : IVY,
    });
  }
}

/** A climber along a line, for example up a string and along a beam. */
export function climber(
  d: Draft,
  rng: Random,
  path: readonly Vec3[],
  /** Leaves per metre. */
  dense: number,
  tint: Vec3,
  size = 0.12,
): void {
  const long = path.reduce(
    (sum, p, i) => (i ? sum + Math.hypot(...p.map((v, k) => v - path[i - 1]![k]!)) : sum),
    0,
  );
  const steps = Math.max(4, Math.round(long * 4));
  const line = curve(path, steps).map(([x, y, z], i): Vec3 => [
    x + Math.sin(i * 1.9) * 0.02,
    y + Math.sin(i * 1.3) * 0.015,
    z + Math.cos(i * 1.7) * 0.025,
  ]);
  stalk(d, line, (t) => 0.009 * (1 - t) + 0.003, [0.36, 0.36, 0.18]);
  const leaves = Math.round(long * dense);
  for (let i = 0; i < leaves; i++) {
    const [x, y, z] = line[Math.min(steps, Math.round(((i + 0.5) / leaves) * steps))]!;
    const angle = rng.range(0, TAU);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const wide = size * rng.range(0.75, 1.35);
    chip(d, shade(rng, tint, 0.28), {
      at: [x + c * 0.03, y + rng.range(-0.06, 0.05), z + s * 0.03],
      angle,
      long: wide * 1.1,
      wide,
      lift: rng.range(-0.7, 0.4),
      cut: i % 3 ? LANCE : IVY,
    });
  }
}

/** Thick leaves in the shape of a flower. */
export function rosette(d: Draft, rng: Random, r: number, tint: Vec3, tip: Vec3): void {
  const count = 19;
  for (let k = 0; k < count; k++) {
    const t = k / count;
    const long = r * (1.05 - 0.62 * t);
    leaf(d, shade(rng, tint, 0.08), {
      at: [0, r * 0.12 + t * r * 0.1, 0],
      angle: k * 2.4,
      long,
      wide: long * 0.62,
      lift: 0.15 + 1.15 * t,
      bend: -0.45,
      fold: 0.32,
      cut: SPOON,
      tip,
    });
  }
}

/** Pointed leaves with three edges. */
export const aloe: Plant = (d, rng, size) => {
  for (let k = 0; k < 13; k++) {
    const t = k / 13;
    const angle = k * 2.4 + rng.range(-0.15, 0.15);
    const { place } = shapeOf({
      at: [0, 0, 0],
      angle,
      long: rng.range(0.85, 1.05) * size,
      wide: 0,
      lift: 1.45 - 0.75 * t,
      bend: -0.35,
    });
    stalk(
      d,
      [0, 0.3, 0.65, 1].map((q) => place(q, 0)),
      (q) => size * 0.1 * (1 - q) + 0.0008,
      shade(rng, [0.3, 0.5, 0.33], 0.12),
    );
  }
};

/** Column with ribs and a flower on its head. */
export function cactus(d: Draft, rng: Random, r: number, tall: number, bloom?: Vec3): void {
  d.use('ceramic', shade(rng, [0.2, 0.42, 0.22]), 0.05, 0.3);
  const ribs = 8;
  lathe(
    d,
    0,
    0,
    [
      [r * 0.7, 0],
      [r, tall * 0.25],
      [r * 1.02, tall * 0.6],
      [r * 0.75, tall * 0.88],
      [r * 0.3, tall * 0.99],
      [0, tall],
    ],
    ribs * 2,
    { plain: true, shape: (a) => 1 + 0.13 * Math.cos(a * ribs) },
  );
  if (!bloom) return;
  for (let k = 0; k < 7; k++)
    chip(d, bloom, {
      at: [0, tall * 0.98, 0],
      angle: (k / 7) * TAU,
      long: r * 0.75,
      wide: r * 0.4,
      lift: 0.9,
      bend: 0.8,
    });
}

/** Green pearls on threads. */
export function pearls(d: Draft, rng: Random, rim: number, long: number): void {
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const drop = long * rng.range(0.3, 1);
    const out = rim + rng.range(0.012, 0.03);
    stalk(
      d,
      [
        [c * rim * 0.4, 0, s * rim * 0.4],
        [c * out, 0.012, s * out],
        [c * out, -drop, s * out],
      ],
      0.0015,
    );
    d.use('ceramic', shade(rng, [0.34, 0.56, 0.26]), 0.05, 0.3);
    const count = Math.round(2 + drop * 19);
    for (let i = 0; i < count; i++)
      bead(
        d,
        c * out + rng.range(-0.008, 0.008),
        0.01 - (drop * (i + 0.6)) / count,
        s * out + rng.range(-0.008, 0.008),
        0.01,
      );
  }
}

/** Small tree with a round crown, full of lemons. */
export const citrus: Plant = (d, rng, size) => {
  const crown: Vec3 = [0.02 * size, 1.02 * size, 0];
  const r = 0.4 * size;
  d.use('plaster', [0.46, 0.36, 0.26], 0.3, 0.3);
  d.tube(
    curve([[0, 0, 0], [0.03 * size, 0.35 * size, 0.015], [-0.01, 0.68 * size, 0], crown], 6),
    (t) => (0.03 - 0.014 * t) * size,
    7,
  );
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4;
    const up = k % 2 ? 0.55 : -0.1;
    d.tube(
      [
        [0, (0.68 + k * 0.03) * size, 0],
        [Math.cos(a) * r * 0.75, crown[1] + up * r, Math.sin(a) * r * 0.75],
      ],
      0.008 * size,
      4,
    );
  }
  // The heart of the crown, of which only gaps between the leaves show something
  d.use('ceramic', [0.09, 0.22, 0.07], 0.05, 0.3, 0.6);
  orb(d, ...crown, r * 0.76, { sides: 9, rows: 6 });
  const count = 260;
  for (let k = 0; k < count; k++) {
    const y = 1 - ((k + 0.5) / count) * 1.8;
    const a = k * 2.4;
    const q = Math.sqrt(1 - y * y);
    const out = r * rng.range(0.72, 1);
    const long = rng.range(0.14, 0.2) * size;
    chip(d, shade(rng, [0.2, 0.46, 0.11], 0.32), {
      at: [
        crown[0] + Math.cos(a) * q * out,
        crown[1] + y * out * 0.95 + 0.05 * size,
        crown[2] + Math.sin(a) * q * out,
      ],
      angle: a + rng.range(-0.9, 0.9),
      long,
      wide: long * 0.5,
      lift: -0.75 + y * 0.8 + rng.range(-0.3, 0.5),
    });
  }
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4 + 0.9;
    const y = 0.45 - (k / 11) * 1.25;
    const q = Math.sqrt(1 - Math.min(1, y * y)) * r * 1.03;
    d.use('ceramic', shade(rng, [0.93, 0.74, 0.1], 0.08), 0.05, 0.3);
    bulb(
      d,
      crown[0] + Math.cos(a) * q,
      crown[1] + y * r - 0.02,
      crown[2] + Math.sin(a) * q,
      0.036 * size,
      1.3,
    );
  }
};
