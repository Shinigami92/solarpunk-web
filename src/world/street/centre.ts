import { hash, Random } from '../random.ts';
import type { SurfaceName, Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { bush, tree, vine } from '../towers/foliage.ts';
import { grow, mixture, row, wreath } from './green.ts';
import {
  boards,
  brass,
  cells,
  coolLine,
  glow,
  GREAT,
  shell,
  soil,
  warmLine,
  wood,
} from './kinds.ts';
import {
  arc,
  ball,
  bar,
  bead,
  bulb,
  curve,
  disc,
  drawLeaf,
  face,
  hoop,
  lathe,
  line,
  onLeaf,
  pillow,
  pole,
  sweep,
  TAU,
  type Leaf,
  type Path,
  type Profile,
} from './shapes.ts';
import { ACCENTS, backrest, parasol, slats } from './small.ts';

/** Part of a circle whose outer side points to the centre, for benches that embrace a place. */
export const cove =
  (x: number, z: number, r: number, from: number, to: number): Path =>
  (t) => {
    const a = from + (to - from) * t;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  };

type Point = readonly [x: number, z: number];

/** The parts of a convex shape that lie outside of a band around a line. */
function outside(
  shape: readonly Point[],
  x: number,
  z: number,
  nx: number,
  nz: number,
  half: number,
): Point[][] {
  const result: Point[][] = [];
  for (const side of [1, -1]) {
    const part: Point[] = [];
    const depth = ([px, pz]: Point): number => ((px - x) * nx + (pz - z) * nz) * side - half;
    for (let i = 0; i < shape.length; i++) {
      const a = shape[i]!;
      const b = shape[(i + 1) % shape.length]!;
      const da = depth(a);
      const db = depth(b);
      if (da >= 0) part.push(a);
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        part.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    if (part.length > 2) result.push(part);
  }
  return result;
}

interface Weave {
  arms: number;
  /** Turn of the arms from the middle to the rim. */
  swirl: number;
  base: Finish;
  petal: Finish;
  heart: Finish;
  edge: Finish;
  cool: boolean;
}
type Finish = readonly [name: SurfaceName, color: Vec3];

const PALE: Finish = ['limestone', [1.05, 1.03, 0.98]];

/** Each square has its own paving. */
const WEAVES: readonly Weave[] = [
  {
    arms: 12,
    swirl: 0.55,
    base: ['paving', [0.92, 0.94, 0.95]],
    petal: ['mosaic', [0.9, 1, 1]],
    heart: ['mosaic', [1.08, 0.94, 0.7]],
    edge: PALE,
    cool: false,
  },
  {
    arms: 9,
    swirl: 0.8,
    base: ['paving', [1.04, 1, 0.92]],
    petal: ['mosaic', [0.72, 0.98, 1.05]],
    heart: ['mosaic', [0.5, 0.72, 0.9]],
    edge: PALE,
    cool: true,
  },
  {
    arms: 7,
    swirl: 0.9,
    base: ['paving', [1.08, 1, 0.88]],
    petal: ['mosaic', [1.05, 0.9, 0.72]],
    heart: ['terracotta', [0.98, 0.8, 0.66]],
    edge: PALE,
    cool: false,
  },
  {
    arms: 11,
    swirl: 0.75,
    base: ['paving', [1.06, 0.98, 0.88]],
    petal: ['terracotta', [0.95, 0.72, 0.58]],
    heart: ['mosaic', [1.02, 0.86, 0.68]],
    edge: PALE,
    cool: false,
  },
  {
    arms: 9,
    swirl: 1.1,
    base: ['paving', [0.94, 0.97, 0.98]],
    petal: ['solar', [1, 1.05, 1.1]],
    heart: ['mosaic', [0.66, 0.92, 1]],
    edge: PALE,
    cool: true,
  },
  {
    arms: 8,
    swirl: 0.7,
    base: ['paving', [1.02, 0.97, 0.86]],
    petal: ['timber', [1.05, 0.9, 0.74]],
    heart: ['mosaic', [0.78, 1.02, 0.84]],
    edge: PALE,
    cool: true,
  },
];

/**
 * Paving of a square: long petals that turn around the middle like a flower, with thin lines of
 * light between them. `cuts` holds the streets that run through: half the width that stays free,
 * then the points of the street.
 */
export function floor(
  d: Draft,
  style: number,
  inner: number,
  outer: number,
  cuts: readonly (readonly number[])[],
): void {
  const { arms, swirl, base, petal, heart, edge, cool } = WEAVES[style % WEAVES.length]!;
  // The terrain below gets coarser with the distance, so the paving has to rise.
  const y = d.by(0.016, 0.045, 0.14, 0.3);
  const from = Math.max(inner, 0.4);
  const rim = d.by(0.7, 0.7, 0, 0);
  const put = (shape: readonly Point[], lift = 0): void => {
    let parts: Point[][] = [[...shape]];
    const x = shape.reduce((sum, p) => sum + p[0], 0) / shape.length;
    const z = shape.reduce((sum, p) => sum + p[1], 0) / shape.length;
    for (const cut of cuts) {
      // The closest piece of the street stands for all of it.
      let best = Infinity;
      let at = 0;
      for (let k = 1; k + 3 < cut.length; k += 2) {
        const distance = Math.hypot(
          (cut[k]! + cut[k + 2]!) / 2 - x,
          (cut[k + 1]! + cut[k + 3]!) / 2 - z,
        );
        if (distance < best) {
          best = distance;
          at = k;
        }
      }
      const half = cut[0]!;
      if (best > half + 16) continue;
      const dx = cut[at + 2]! - cut[at]!;
      const dz = cut[at + 3]! - cut[at + 1]!;
      const l = Math.hypot(dx, dz) || 1;
      // A street that ends in the square doesn't cut the floor behind its end.
      const along = ((x - cut[at]!) * dx + (z - cut[at + 1]!) * dz) / l;
      if ((at === 1 && along < -half) || (at === cut.length - 4 && along > l + half)) continue;
      parts = parts.flatMap((part) => outside(part, cut[at]!, cut[at + 1]!, -dz / l, dx / l, half));
    }
    for (const part of parts)
      face(
        d,
        part.map(([px, pz]): Vec3 => [px, y + lift, pz]),
        0,
        1,
        0,
      );
  };
  const lay = ([name, color]: Finish, k: number): void => {
    // Neighbours differ a little, as if they came from different quarries.
    const tone = 0.95 + (hash(style, k) % 100) / 900;
    d.use(name, [color[0] * tone, color[1] * tone, color[2] * tone], 0.12, (hash(k) % 97) / 97);
  };
  const light = (): void => (cool ? coolLine : warmLine)(d, 0.3);
  const at = (r: number, a: number): Point => [Math.cos(a) * r, Math.sin(a) * r];
  const period = TAU / arms;
  if (d.lod > 1) {
    for (let k = 0; k < 9; k++) {
      lay(base, k);
      const a = (k / 9) * TAU;
      put([at(from, a), at(from, a + TAU / 9), at(outer, a + TAU / 9), at(outer, a)]);
    }
    return;
  }
  const rows = d.by(inner > 0 ? 9 : 16, 4, 1, 1);
  // The petals end below the border, which has other corners.
  const reach = outer - rim + 0.12;
  const radius = (j: number): number => from + (reach - from) * (j / rows) ** 1.12;
  const wave = (t: number, start: number, end: number): number =>
    t <= start || t >= end ? 0 : Math.sin((Math.PI * (t - start)) / (end - start)) ** 0.8;
  // Borders of the stripes of one arm, as angles from its middle line
  const stripes = (j: number): number[] => {
    const t = j / rows;
    const r = radius(j);
    const thin = d.lod ? 0 : Math.min(0.026 / r, period * 0.1);
    const small = Math.max(thin, period * 0.17 * wave(t, 0.34, 1.02));
    const big = period * 0.31 * wave(t, 0.05, 0.97);
    const seam = Math.min(big, d.lod ? 0 : 0.14 / r);
    const half = period / 2;
    return [
      -thin,
      thin,
      small,
      Math.max(small, half - big),
      Math.max(small, half - big + seam),
      half + big - seam,
      half + big,
      Math.max(half + big, period - small),
      period - thin,
    ];
  };
  const finishes: readonly (Finish | null)[] = [null, heart, base, edge, petal, edge, base, heart];
  for (let k = 0; k < arms; k++) {
    for (let j = 0; j < rows; j++) {
      const a = k * period + swirl * (j / rows);
      const b = k * period + swirl * ((j + 1) / rows);
      const r0 = radius(j);
      const low = stripes(j);
      const high = stripes(j + 1);
      // The straight edges of the last row would miss the round border, so it reaches further.
      const wide = Math.max(...high.slice(1).map((v, i) => v - high[i]!));
      const r1 = j + 1 < rows ? radius(j + 1) : Math.min(reach / Math.cos(wide / 2), outer - 0.05);
      for (const [i, finish] of finishes.entries()) {
        if ((low[i + 1]! - low[i]!) * r0 + (high[i + 1]! - high[i]!) * r1 < 0.03) continue;
        if (finish) lay(finish, k * 8 + i);
        else light();
        put([
          at(r0, a + low[i]!),
          at(r0, a + low[i + 1]!),
          at(r1, b + high[i + 1]!),
          at(r1, b + high[i]!),
        ]);
      }
    }
  }
  const ring = (r0: number, r1: number, count: number): void => {
    for (let k = 0; k < count; k++) {
      const a = (k / count) * TAU;
      const b = ((k + 1) / count) * TAU;
      put([at(r0, a), at(r0, b), at(r1, b), at(r1, a)], 0.004);
    }
  };
  const around = d.by(arms * 6, arms * 2, 1, 1);
  lay(edge, 5);
  if (d.lod > 0) {
    ring(outer - rim, outer, around);
    return;
  }
  ring(outer - rim + 0.05, outer - 0.42, around);
  ring(outer - 0.18, outer, around);
  lay(heart, 6);
  ring(outer - 0.42, outer - 0.18, around);
  light();
  ring(outer - rim, outer - rim + 0.05, around);
}

/** Twisted white strands that open into a crown of solar leaves. */
export function solarTree(d: Draft, rng: Random, seed: number, h: number): void {
  const great = h >= GREAT;
  const crown = h * (great ? 0.5 : 0.44);
  const fork = h * 0.6;
  const s = h / 8;
  const base = great ? 2.6 : 1.7;
  if (d.lod > 1) {
    shell(d);
    d.tube(
      [
        [0, 0, 0],
        [0, fork, 0],
      ],
      (t) => 0.42 * s * (1 - t * 0.5),
      3,
    );
    cells(d, seed);
    const n = d.lod === 2 ? 9 : 5;
    lathe(
      d,
      0,
      0,
      [
        [crown, h * 0.82],
        [crown * 0.5, h * 0.93],
        [0, h * 0.95],
      ],
      n,
    );
    wood(d, seed);
    lathe(
      d,
      0,
      0,
      [
        [0.1, fork],
        [crown, h * 0.81],
      ],
      n,
    );
    return;
  }
  // Two or three rings of leaves, each turned against the one below
  const rings = great
    ? ([
        [12, 0.3, 0.76, 0.72, 0.05],
        [8, 0.14, 0.86, 0.56, 0.16],
        [5, 0.04, 0.93, 0.36, 0.3],
      ] as const)
    : ([
        [7, 0.27, 0.78, 0.76, 0.06],
        [4, 0.05, 0.9, 0.52, 0.2],
      ] as const);
  const leaves: Leaf[] = [];
  for (const [ring, [count, from, high, reach, rise]] of rings.entries()) {
    for (let k = 0; k < count; k++) {
      const angle = ((k + ring * 0.5) / count) * TAU + seed * 6;
      const length = crown * reach * (k % 2 ? 0.93 : 1.04);
      leaves.push({
        x: Math.cos(angle) * crown * from,
        y: h * high + (k % 2) * 0.1 * s,
        z: Math.sin(angle) * crown * from,
        angle,
        length,
        width: Math.min(length * 0.62, (TAU * crown * (from + reach * 0.5)) / count) * 1.05,
        rise: rise * crown + 0.12 * length,
        tip: rise * crown * 1.1,
        cup: 0.1,
      });
    }
  }
  const strands = great ? 7 : 5;
  const rows = d.by(great ? 16 : 11, great ? 6 : 4, 1, 1);
  const twist = (rng.chance(0.5) ? 1 : -1) * 2.1;
  const spin = (k: number, t: number): number => (k / strands) * TAU + twist * t + seed * 6;
  const strand = (k: number, t: number, push = 0): Vec3 => {
    const r = s * (0.24 + 0.42 * (1 - t) ** 2.6 + 0.95 * Math.max(0, t - 0.45) ** 1.7) + push;
    const a = spin(k, t);
    return [Math.cos(a) * r, -0.3 + (fork + 0.3) * t, Math.sin(a) * r];
  };
  shell(d);
  for (let k = 0; k < strands; k++) {
    d.tube(
      Array.from({ length: rows + 1 }, (_, i) => strand(k, i / rows)),
      (t) => s * (0.15 - 0.075 * t),
      d.by(great ? 8 : 6, great ? 4 : 3, 3, 3),
    );
  }
  if (d.lod === 0) {
    warmLine(d, seed);
    for (let k = 0; k < strands; k++) {
      d.tube(
        Array.from({ length: 9 }, (_, i) => {
          const t = 0.12 + (i / 8) * 0.8;
          return strand(k, t, s * (0.147 - 0.075 * t));
        }),
        0.012 * s,
        3,
      );
    }
  }
  // Branches run on below their leaf.
  shell(d);
  for (const leaf of leaves) {
    let best = 0;
    let gap = Infinity;
    for (let k = 0; k < strands; k++) {
      const miss = Math.abs(Math.sin((spin(k, 1) - leaf.angle) / 2));
      if (miss < gap) {
        gap = miss;
        best = k;
      }
    }
    const root = strand(best, 0.97);
    const stem = onLeaf(leaf, 0, 0.02);
    const far = onLeaf(leaf, 0, 0.55);
    const drop = 0.05 * s;
    const middle: Vec3 = [
      (root[0] + stem[0]) / 2,
      root[1] + (stem[1] - root[1]) * 0.62,
      (root[2] + stem[2]) / 2,
    ];
    d.tube(
      d.lod
        ? [root, [stem[0], stem[1] - drop, stem[2]]]
        : [root, middle, [stem[0], stem[1] - drop, stem[2]], [far[0], far[1] - drop, far[2]]],
      (t) => s * (0.075 - 0.055 * t),
      d.by(4, 3, 3, 3),
    );
  }
  for (const leaf of leaves) {
    drawLeaf(
      d,
      leaf,
      d.by(4, 2, 1, 1),
      d.by(great ? 8 : 5, 2, 1, 1),
      0.035,
      () => cells(d, seed),
      () => wood(d, seed),
    );
  }
  if (d.lod === 0) {
    warmLine(d, seed);
    for (const leaf of leaves) {
      const at = (t: number): Vec3 => {
        const [x, y, z] = onLeaf(leaf, 0, t);
        return [x, y - 0.055, z];
      };
      d.tube([at(0.5), at(0.72), at(0.95)], 0.014, 3);
    }
  }
  // Planted foot with a bench around it
  shell(d);
  const n = d.by(great ? 40 : 26, great ? 14 : 8, 4, 4);
  lathe(
    d,
    0,
    0,
    d.lod
      ? bar(base - 1, base - 0.12, -0.3, 0.4)
      : pillow(base - 0.74, base - 0.1, -0.4, 0.42, 0.03),
    n,
  );
  slats(d, arc(0, 0, base - 0.36, 0, TAU), n, -0.3, 0.34, 0.46, seed);
  soil(d);
  disc(d, 0, 0.38, 0, base - 0.72, d.by(16, 6, 4, 4));
  const mix = mixture(rng);
  const size = great ? 0.5 : 0.34;
  wreath(
    d,
    rng,
    mix,
    0,
    0.36,
    0,
    base - 0.86 - size * 0.75,
    d.by(great ? 14 : 7, great ? 7 : 3, 1, 1),
    size,
  );
}

/** Still water: a dark glossy surface with soft rings. */
function water(d: Draft, r: number, y: number, n: number): void {
  d.use('ceramic', [0.05, 0.24, 0.25], 0, 0.3);
  const rows = d.by(16, 4, 1, 1);
  d.grid(n, rows, true, (i, j, p) => {
    const a = -((i % n) / n) * TAU;
    const q = r * (1 - j / rows);
    p[0] = Math.cos(a) * q;
    p[1] = y + (d.lod ? 0 : Math.sin(q * 5.2) * 0.008 * Math.min(1, j));
    p[2] = Math.sin(a) * q;
    // All points share one place in the texture, because water has no seams.
    p[3] = 0.55 + Math.cos(a) * q * 1e-3;
    p[4] = 1.5 + Math.sin(a) * q * 1e-3;
  });
}

/** Stones that lead through the basin, past the flower in its middle. */
export function basinStones(r: number): readonly (readonly [x: number, z: number, r: number])[] {
  const count = Math.round(((r - 1) * 2) / 1.02);
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    return [
      (r - 0.75) * (1 - 2 * t),
      1.95 * Math.sin(t * Math.PI) ** 0.8,
      0.42 - (i % 2) * 0.04,
    ] as const;
  });
}

/** Round water with a lotus that sends out thin arcs of light. */
export function basin(d: Draft, rng: Random, seed: number, r: number): void {
  if (d.lod > 1) {
    if (d.lod === 3) return;
    shell(d);
    lathe(
      d,
      0,
      0,
      [
        [r, 0],
        [r, 0.42],
        [r - 0.6, 0.42],
      ],
      10,
      { sharp: true },
    );
    d.use('ceramic', [0.05, 0.24, 0.25], 0, 0.3);
    disc(d, 0, 0.3, 0, r - 0.5, 10);
    return;
  }
  const n = d.by(64, 20, 8, 8);
  shell(d, seed);
  lathe(
    d,
    0,
    0,
    d.lod
      ? bar(r - 0.6, r, -0.3, 0.4)
      : [
          [r - 0.16, -0.4],
          [r - 0.16, 0.1],
          [r - 0.12, 0.2],
          [r - 0.01, 0.31],
          [r, 0.36],
          [r - 0.03, 0.4],
          [r - 0.58, 0.4],
          [r - 0.62, 0.37],
          [r - 0.62, 0.1],
        ],
    n,
  );
  for (let k = 0; k < 3; k++) {
    const from = (k / 3) * TAU + 0.35;
    slats(d, arc(0, 0, r - 0.31, from, from + 1.4), d.by(16, 5, 1, 1), -0.25, 0.27, 0.455, seed);
  }
  if (d.lod === 0) {
    coolLine(d, seed);
    lathe(
      d,
      0,
      0,
      [
        [r - 0.15, 0.13],
        [r - 0.135, 0.145],
        [r - 0.115, 0.185],
      ],
      n,
    );
  }
  water(d, r - 0.61, 0.3, d.by(40, 16, 8, 8));
  for (const [x, z, size] of basinStones(r)) {
    d.use('limestone', [0.98, 0.96, 0.92], 0.2, rng.next());
    const sides = d.by(14, 6, 4, 4);
    lathe(
      d,
      x,
      z,
      [
        [size * 0.8, 0.26],
        [size, 0.36],
        [size * 0.96, 0.41],
        [0, 0.425],
      ],
      sides,
    );
  }
  // Lotus of two rings of petals around a glowing heart
  const petals = d.by(8, 5, 3, 3);
  for (let ring = 0; ring < 2; ring++) {
    for (let k = 0; k < petals; k++) {
      drawLeaf(
        d,
        {
          x: 0,
          y: 0.32,
          z: 0,
          angle: ((k + ring / 2) / petals) * TAU,
          length: ring ? 0.75 : 1.25,
          width: ring ? 0.6 : 0.82,
          rise: ring ? 0.62 : 0.2,
          tip: ring ? 1.35 : 0.72,
          cup: 0.3,
        },
        d.by(4, 2, 1, 1),
        d.by(6, 2, 1, 1),
        0.03,
        () => d.use('ceramic', ring ? [1, 0.9, 0.86] : [1, 1, 0.98], 0.05),
        () => d.use('ceramic', [1, 0.94, 0.9], 0.05),
      );
    }
  }
  brass(d);
  ball(d, 0, 0.85, 0, 0.3, d.by(14, 6, 4, 4), 1.1);
  if (d.lod > 0) return;
  glow(d);
  ball(d, 0, 1.24, 0, 0.12, 8);
  coolLine(d, seed);
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * TAU;
    const far = k % 2 ? 0.44 : 0.62;
    const high = k % 2 ? 1.15 : 1.9;
    d.tube(
      Array.from({ length: 12 }, (_, i): Vec3 => {
        const t = i / 11;
        const q = 0.15 + t * (r - 1) * far;
        const y = 1.2 + (4 * high - 0.9 - 4 * high * t) * t;
        return [Math.cos(a) * q, Math.max(0.3, y), Math.sin(a) * q];
      }),
      (t) => 0.007 + 0.009 * t,
      3,
    );
  }
  // Water lilies and reeds gather in two quiet corners.
  for (let k = 0; k < 10; k++) {
    const a = (k % 2 ? -1.35 : 1.75) + rng.range(-0.55, 0.55);
    const q = r * rng.range(0.42, 0.72);
    const x = Math.cos(a) * q;
    const z = Math.sin(a) * q;
    const scale = rng.range(0.3, 0.5);
    if (basinStones(r).some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 0.5 + scale * 1.3)) continue;
    grow(d, rng, 'lily', x, 0.35, z, scale);
  }
  for (const a of [-1.75, -1.5, -1.05, 1.4, 1.95])
    grow(
      d,
      rng,
      'reed',
      Math.cos(a) * (r - 1.05),
      0.2,
      Math.sin(a) * (r - 1.05),
      rng.range(0.4, 0.62),
    );
}

const TIERS = 3;
const TIER = 0.4;
/** Half the angle that the seats of the theatre take. */
const OPEN = 1.85;

/** Seats around a small round stage, in the shade of three leaves. */
export function amphitheatre(d: Draft, rng: Random, seed: number, r: number): void {
  const first = r - TIERS * 0.95 - 0.55;
  if (d.lod > 1) {
    if (d.lod === 3) return;
    shell(d);
    sweep(d, arc(0, 0, r, Math.PI - OPEN, Math.PI + OPEN), 6, [
      [0, -0.3],
      [0, TIERS * TIER + 0.4],
      [first - r, TIER],
      [first - r, 0],
    ]);
    return;
  }
  const n = d.by(30, 9, 5, 5);
  shell(d, seed);
  for (let k = 0; k < TIERS; k++) {
    const inner = first + k * 0.95;
    const path = arc(0, 0, inner, Math.PI - OPEN, Math.PI + OPEN);
    sweep(d, path, n, [
      [0.95, -0.4],
      [0.95, (k + 1) * TIER],
      [0.03, (k + 1) * TIER],
      [0, (k + 1) * TIER - 0.03],
      [0.06, -0.4],
    ]);
  }
  for (let k = 0; k < TIERS; k++) {
    const inner = first + k * 0.95;
    for (let part = 0; part < 3; part++) {
      const span = (OPEN * 2) / 3;
      const gap = 0.42 / inner;
      const from = Math.PI - OPEN + part * span + gap;
      const path = cove(0, 0, inner + 0.3, from, from + span - gap * 2);
      slats(d, path, d.by(9, 3, 1, 1), -0.2, 0.3, (k + 1) * TIER + 0.05, seed + k * 0.1);
      if (d.lod === 0) {
        warmLine(d, seed);
        sweep(d, path, 9, bar(0.262, 0.285, (k + 1) * TIER - 0.045, (k + 1) * TIER - 0.028), {
          caps: false,
        });
      }
    }
  }
  // Planted wall behind the last row
  shell(d);
  sweep(
    d,
    arc(0, 0, r - 0.28, Math.PI - OPEN, Math.PI + OPEN),
    n,
    pillow(-0.28, 0.28, -0.4, TIERS * TIER + 0.42, 0.06),
    { sharp: false },
  );
  const hedge = d.by(17, 8, 1, 1);
  const mix = mixture(rng);
  for (let k = 0; k < hedge; k++) {
    const a = Math.PI - OPEN + 0.08 + (k / Math.max(1, hedge - 1)) * (OPEN * 2 - 0.16);
    const kind = k % 3 === 1 ? mix.low : mix.high;
    grow(
      d,
      rng,
      kind,
      Math.cos(a) * (r - 0.28),
      TIERS * TIER + 0.36,
      Math.sin(a) * (r - 0.28),
      rng.range(0.38, 0.5),
    );
  }
  // Stage
  const stage = Math.min(first - 0.75, 2.1);
  shell(d);
  lathe(
    d,
    0.35,
    0,
    [
      [stage, -0.3],
      [stage, 0.14],
      [stage - 0.05, 0.17],
      [stage - 0.24, 0.17],
    ],
    d.by(36, 12, 4, 4),
  );
  d.use('mosaic', [0.95, 1, 0.98], 0.1, seed);
  disc(d, 0.35, 0.168, 0, stage - 0.23, d.by(36, 12, 4, 4));
  if (d.lod === 0) {
    warmLine(d, seed);
    d.tube(hoop(0.35, 0.172, 0, stage - 0.24, 36), 0.016, 4);
  }
  for (const [k, turn] of [-0.95, 0, 0.95].entries()) {
    const a = Math.PI + turn;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const high = k === 1 ? 5.3 : 4.7;
    const foot = r - 0.28;
    shell(d);
    d.tube(
      curve(
        [
          [c * foot, 0.4, s * foot],
          [c * (foot + 0.25), 2.4, s * (foot + 0.25)],
          [c * (foot - 0.15), high - 0.6, s * (foot - 0.15)],
          [c * (foot - 1.3), high + 0.02, s * (foot - 1.3)],
          [c * (foot - 2.4), high + 0.2, s * (foot - 2.4)],
        ],
        d.by(12, 5, 3, 3),
      ),
      (t) => 0.11 - 0.08 * t,
      d.by(8, 3, 3, 3),
    );
    const leaf: Leaf = {
      x: c * (foot + 0.1),
      y: high - 0.25,
      z: s * (foot + 0.1),
      angle: a + Math.PI,
      length: r * 0.72,
      width: r * 0.52,
      rise: 0.5,
      tip: 0.35,
      cup: -0.07,
    };
    drawLeaf(
      d,
      leaf,
      d.by(6, 3, 1, 1),
      d.by(10, 3, 1, 1),
      0.04,
      () => cells(d, seed),
      () => wood(d, seed),
    );
    if (d.lod > 0) continue;
    warmLine(d, seed);
    for (const side of [-1, 1])
      d.tube(
        Array.from({ length: 9 }, (_, i) => {
          const [x, y, z] = onLeaf(leaf, side, 0.06 + (i / 8) * 0.9);
          return [x, y - 0.02, z] as const;
        }),
        0.012,
        3,
      );
  }
}

/** Glass house in the shape of a drop, with a crown of solar petals. */
export function pavilion(d: Draft, rng: Random, seed: number, r: number): void {
  const wide = r - 0.75;
  const skin: Profile = [
    [wide * 0.93, 0.22],
    [wide, 1.2],
    [wide * 0.985, 2.1],
    [wide * 0.86, 3.05],
    [wide * 0.6, 3.85],
    [wide * 0.3, 4.3],
  ];
  if (d.lod > 1) {
    d.use('glass', [1, 1, 1], 0.1, seed);
    lathe(d, 0, 0, [skin[0]!, skin[2]!, [0, 4.6]], d.by(12, 12, 9, 5));
    return;
  }
  const ribs = 12;
  const n = d.by(36, 12, 8, 8);
  shell(d);
  lathe(
    d,
    0,
    0,
    d.lod ? bar(wide * 0.8, r - 0.1, -0.3, 0.2) : pillow(wide * 0.8, r - 0.1, -0.4, 0.2, 0.05),
    n,
  );
  d.use('glass', [1, 1, 1], 0.1, seed);
  lathe(d, 0, 0, skin, n);
  const at = (a: number, [q, y]: readonly [number, number], push: number): Vec3 => [
    Math.cos(a) * (q + push),
    y,
    Math.sin(a) * (q + push),
  ];
  wood(d, seed);
  const count = d.by(ribs, ribs / 2, 1, 1);
  for (let k = 0; k < count; k++) {
    const a = ((k + 0.5) / count) * TAU;
    pole(
      d,
      d.lod
        ? [0, 2, 4, 5].map((j) => at(a, skin[j]!, 0.02))
        : curve(
            skin.map((p) => at(a, p, 0.03)),
            12,
          ),
      0.06,
      d.by(6, 3, 3, 3),
      [-Math.sin(a), 0, Math.cos(a)],
    );
  }
  shell(d);
  for (const j of [1, 3])
    d.tube(hoop(0, skin[j]![1], 0, skin[j]![0] + 0.03, n), 0.035, d.by(5, 3, 3, 3));
  // Crown
  brass(d);
  d.tube(hoop(0, 4.3, 0, wide * 0.31, d.by(24, 8, 4, 4)), 0.06, d.by(6, 3, 3, 3));
  const petals = d.by(9, 5, 3, 3);
  for (let k = 0; k < petals; k++) {
    drawLeaf(
      d,
      {
        x: Math.cos((k / petals) * TAU) * wide * 0.12,
        y: 4.25,
        z: Math.sin((k / petals) * TAU) * wide * 0.12,
        angle: (k / petals) * TAU,
        length: wide * 0.72,
        width: wide * 0.36,
        rise: 0.42,
        tip: 1.05,
        cup: 0.16,
      },
      d.by(4, 2, 1, 1),
      d.by(6, 2, 1, 1),
      0.03,
      () => cells(d, seed),
      () => shell(d),
    );
  }
  // Portal at the front
  shell(d);
  const bend = d.by(14, 6, 2, 2);
  const arch = Array.from({ length: bend + 1 }, (_, i): Vec3 => {
    const a = (i / bend) * Math.PI;
    return [wide + 0.2, 0.1 + Math.sin(a) ** 0.7 * 2.35, Math.cos(a) * 0.95];
  });
  d.tube(arch, 0.09, d.by(8, 3, 3, 3));
  wood(d, seed);
  face(
    d,
    arch.map(([, y, z]): Vec3 => [wide + 0.12, y, z]),
    1,
    0,
    0,
  );
  d.use('window', [1, 1, 1], 0.1, seed);
  for (const side of [-1, 1])
    d.quad(
      [wide + 0.14, 0.3, side * 0.42 + 0.33],
      [wide + 0.14, 0.3, side * 0.42 - 0.33],
      [wide + 0.14, 1.95, side * 0.42 - 0.33],
      [wide + 0.14, 1.95, side * 0.42 + 0.33],
    );
  if (d.lod === 0) {
    warmLine(d, seed);
    d.tube(
      arch.map(([x, y, z]): Vec3 => [x + 0.09, y, z]),
      0.014,
      4,
    );
    // Every second rib glows, so that the dome reads as a lantern at dusk.
    for (let k = 1; k < ribs; k += 2) {
      const a = ((k + 0.5) / ribs) * TAU;
      d.tube(
        curve(
          skin.map((p) => at(a, p, 0.095)),
          12,
        ),
        0.012,
        3,
      );
    }
    d.tube(hoop(0, 4.3, 0, wide * 0.31 + 0.065, 24), 0.014, 3);
    coolLine(d, seed);
    d.tube(hoop(0, 0.212, 0, wide * 0.93 + 0.1, 48), 0.014, 4);
  }
  const plants = d.by(18, 8, 1, 1);
  const mix = mixture(rng);
  for (let k = 0; k < plants; k++) {
    const a = 0.5 + ((TAU - 1) * k) / Math.max(1, plants - 1);
    const kind = k % 2 ? mix.low : mix.high;
    grow(
      d,
      rng,
      kind,
      Math.cos(a) * (r - 0.42),
      0.12,
      Math.sin(a) * (r - 0.42),
      rng.range(0.36, 0.5),
    );
  }
}

/** Three great rings that carry the sun and its planets. */
export function orrery(d: Draft, rng: Random, seed: number, r: number): void {
  const high = 4.9;
  const tilt = (k: number): readonly [Vec3, Vec3] => {
    const a = 0.5 + k * 1.15;
    const b = 0.42 + k * 0.38;
    return [
      [Math.cos(a), 0, Math.sin(a)],
      [-Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)],
    ];
  };
  if (d.lod > 1) {
    shell(d);
    d.tube(hoop(0, high, 0, 2.9, 6, ...tilt(1)), 0.12, 3);
    if (d.lod === 2)
      d.tube(
        [
          [0, 0, 0],
          [0, high - 2.9, 0],
        ],
        0.2,
        3,
      );
    return;
  }
  shell(d);
  lathe(
    d,
    0,
    0,
    d.lod ? bar(r - 0.7, r - 0.04, -0.3, 0.4) : pillow(r - 0.7, r - 0.04, -0.4, 0.4, 0.05),
    d.by(48, 16, 6, 6),
  );
  for (let k = 0; k < 3; k++) {
    const from = (k / 3) * TAU + 0.28;
    slats(d, arc(0, 0, r - 0.37, from, from + 1.53), d.by(14, 4, 1, 1), -0.27, 0.31, 0.455, seed);
  }
  d.use('mosaic', [0.85, 1, 1.1], 0.1, seed);
  disc(d, 0, 0.3, 0, r - 0.69, d.by(48, 16, 6, 6));
  shell(d);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.1;
    const leg = (q: number, y: number, turn: number): Vec3 => [
      Math.cos(a + turn) * q,
      y,
      Math.sin(a + turn) * q,
    ];
    d.tube(
      curve(
        [
          leg(r - 1, 0.2, 0),
          leg(1.35, 0.95, 0.35),
          leg(0.45, 1.75, 0.8),
          leg(0.2, high - 0.8, 1.2),
        ],
        d.by(16, 6, 3, 3),
      ),
      (t) => 0.17 - 0.12 * t,
      d.by(8, 4, 3, 3),
    );
  }
  for (let k = 0; k < 3; k++) {
    const q = 3 - k * 0.62;
    const [u, v] = tilt(k);
    if (k === 1) brass(d);
    else shell(d);
    d.tube(hoop(0, high, 0, q, d.by(60, 18, 6, 6), u, v), 0.075 - k * 0.012, d.by(8, 4, 3, 3), 0.7);
    if (d.lod === 0) {
      (k === 1 ? warmLine : coolLine)(d, seed);
      d.tube(hoop(0, high, 0, q - 0.066 + k * 0.012, 60, u, v), 0.014, 3);
    }
    const a = seed * 6 + k * 2.2;
    const at = (n0: 0 | 1 | 2): number => (u[n0] * Math.cos(a) + v[n0] * Math.sin(a)) * q;
    d.use('ceramic', ACCENTS[(k * 2) % ACCENTS.length]!, 0.05, seed);
    ball(d, at(0), high + at(1), at(2), 0.27 - k * 0.04, d.by(14, 6, 4, 4));
  }
  cells(d, seed);
  ball(d, 0, high, 0, 0.78, d.by(22, 10, 4, 4));
  if (d.lod === 0) {
    glow(d);
    d.tube(hoop(0, high, 0, 0.79, 28, ...tilt(0)), 0.03, 4);
    d.tube(hoop(0, high, 0, 0.79, 28, ...tilt(2)), 0.03, 4);
  }
  wreath(d, rng, mixture(rng), 0, 0.28, 0, r - 1.08, d.by(12, 6, 1, 1), 0.36);
}

/** Island with a tree and a bench all around. */
export function ringBench(d: Draft, rng: Random, seed: number, r: number): void {
  const inner = r - 0.72;
  if (d.lod > 1) {
    if (d.lod === 3) return;
    shell(d);
    lathe(
      d,
      0,
      0,
      [
        [r, 0],
        [r, 0.45],
        [0, 0.6],
      ],
      8,
      { sharp: true },
    );
    tree(d, rng, 0, 0.5, 0, r * 1.7);
    return;
  }
  const n = d.by(32, 12, 6, 6);
  shell(d, seed);
  lathe(
    d,
    0,
    0,
    d.lod ? bar(inner - 0.16, inner, -0.3, 0.62) : pillow(inner - 0.2, inner, -0.4, 0.66, 0.05),
    n,
  );
  lathe(
    d,
    0,
    0,
    [
      [r - 0.34, -0.4],
      [r - 0.3, 0.12],
      [r - 0.08, 0.39],
      [inner, 0.39],
    ],
    n,
  );
  slats(d, arc(0, 0, inner, 0, TAU), n, 0.06, 0.72, 0.45, seed);
  if (d.lod === 0) {
    warmLine(d, seed);
    lathe(
      d,
      0,
      0,
      [
        [r - 0.29, 0.14],
        [r - 0.262, 0.16],
      ],
      n,
    );
  }
  soil(d);
  disc(d, 0, 0.58, 0, inner - 0.12, d.by(16, 6, 6, 6));
  const kind = rng.pick(['cherry', 'jacaranda', 'olive', 'citrus'] as const);
  const wanted = { cherry: 0.72, jacaranda: 0.52, olive: 0.8, citrus: 1.05 }[kind];
  grow(d, rng, kind, 0, 0.56, 0, wanted * (r / 2.3) * rng.range(0.92, 1.08));
  wreath(d, rng, mixture(rng), 0, 0.56, 0, inner - 0.5, d.by(9, 4, 1, 1), 0.36);
}

/** Curved bench in front of a long bed of flowers. */
export function arcBench(d: Draft, rng: Random, seed: number): void {
  if (d.lod === 2) {
    shell(d);
    d.block(-0.4, -0.2, 0, 0.45, 0.55, 2.3);
    bush(d, rng, -0.6, 0.55, 0, 0.45, 0.5, 2.2, 0);
    return;
  }
  const n = d.by(18, 6, 1, 1);
  const half = 0.53;
  const path = (off: number, trim = 0): Path =>
    cove(4.55, 0, 4.7 + off, Math.PI - half + trim, Math.PI + half - trim);
  shell(d, seed);
  sweep(
    d,
    path(0.75),
    n,
    d.lod ? bar(-0.33, 0.33, -0.3, 0.6) : pillow(-0.33, 0.33, -0.4, 0.62, 0.05),
    { sharp: false },
  );
  sweep(
    d,
    path(0.2, 0.03),
    n,
    [
      [0.02, -0.4],
      [0.05, 0.1],
      [0.24, 0.39],
      [-0.25, 0.39],
      [-0.25, -0.4],
    ],
    { sharp: false },
  );
  slats(d, path(0.12), n, -0.28, 0.26, 0.45, seed);
  backrest(d, path(0.12), n, -0.24, 0.47, seed);
  if (d.lod === 0) {
    coolLine(d, seed);
    sweep(d, path(0.2, 0.035), n, bar(0.225, 0.245, 0.35, 0.366), { caps: false });
  }
  soil(d);
  sweep(
    d,
    path(0.75, 0.05),
    n,
    [
      [0.23, 0.6],
      [0.2, 0.65],
      [-0.2, 0.65],
      [-0.23, 0.6],
    ],
    { sharp: false },
  );
  const count = d.by(10, 5, 1, 1);
  const mix = mixture(rng);
  for (let k = 0; k < count; k++) {
    const a = Math.PI - half + ((k + 0.5) / count) * half * 2;
    const kind = k % 3 === 1 ? mix.low : mix.high;
    grow(d, rng, kind, 4.55 + Math.cos(a) * 5.45, 0.57, Math.sin(a) * 5.45, rng.range(0.36, 0.5));
  }
}

/** Tram stop: one leaf as a roof on two stems, a bench and a line of light. */
export function canopy(d: Draft, rng: Random, seed: number): void {
  const leaf: Leaf = {
    x: 0.12,
    y: 2.85,
    z: -3.9,
    angle: Math.PI / 2,
    length: 7.8,
    width: 3.7,
    rise: 0.42,
    tip: 0.25,
    cup: 0.05,
  };
  if (d.lod > 1) {
    drawLeaf(
      d,
      leaf,
      2,
      3,
      0.05,
      () => cells(d, seed),
      () => wood(d, seed),
    );
    if (d.lod === 2) {
      shell(d);
      for (const z of [-1.8, 1.8])
        d.tube(
          [
            [-0.95, 0, z],
            [-0.5, 3, z],
          ],
          0.09,
          3,
        );
    }
    return;
  }
  for (const side of [-1, 1]) {
    shell(d);
    const end = onLeaf(leaf, 0.1, 0.5 + side * 0.13);
    d.tube(
      curve(
        [
          [-0.85, -0.4, side * 1.95],
          [-1.05, 0.9, side * 2.05],
          [-1, 2.1, side * 1.9],
          [-0.45, 2.95, side * 1.45],
          [end[0], end[1] - 0.09, end[2]],
        ],
        d.by(13, 6, 3, 3),
      ),
      (t) => 0.13 - 0.085 * t,
      d.by(8, 4, 3, 3),
    );
    const arm = onLeaf(leaf, 0.1, 0.5 + side * 0.34);
    d.tube(
      curve(
        [
          [-0.98, 2.1, side * 1.88],
          [-0.75, 2.62, side * 2.25],
          [arm[0], arm[1] - 0.09, arm[2]],
        ],
        d.by(9, 3, 3, 3),
      ),
      (t) => 0.075 - 0.05 * t,
      d.by(6, 3, 3, 3),
    );
    if (d.lod > 0) continue;
    brass(d);
    lathe(
      d,
      -0.87,
      side * 1.97,
      [
        [0.21, 0],
        [0.19, 0.05],
        [0.13, 0.13],
      ],
      14,
    );
  }
  drawLeaf(
    d,
    leaf,
    d.by(6, 3, 1, 1),
    d.by(15, 5, 1, 1),
    0.06,
    () => cells(d, seed),
    () => wood(d, seed),
  );
  if (d.lod === 0) {
    shell(d);
    d.tube(
      Array.from({ length: 35 }, (_, i) => {
        const k = i % 34;
        return onLeaf(leaf, k < 17 ? -1 : 1, (k < 17 ? k : 33 - k) / 16);
      }),
      0.045,
      4,
    );
    warmLine(d, seed);
    d.tube(
      Array.from({ length: 21 }, (_, i) => {
        const [x, y, z] = onLeaf(leaf, -0.93, 0.03 + (i / 20) * 0.94);
        return [x, y - 0.1, z] as const;
      }),
      0.018,
      4,
    );
  }
  const path = line(-0.55, 1.6, -0.55, -1.6);
  shell(d);
  sweep(d, line(-0.55, 1.35, -0.55, -1.35), 1, bar(-0.09, 0.09, -0.3, 0.4));
  slats(d, path, d.by(6, 2, 1, 1), -0.26, 0.28, 0.46, seed);
  backrest(d, path, d.by(8, 2, 1, 1), -0.24, 0.46, seed);
  // An island of pale stone with a line of light around it
  const corners = d.by(28, 14, 4, 4);
  const island = Array.from({ length: corners }, (_, i): Vec3 => {
    const a = (i / corners) * TAU;
    const soft = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.6;
    return [-0.2 + soft(Math.cos(a)) * 1.35, 0.03, soft(Math.sin(a)) * 3.5];
  });
  d.use('limestone', [1.05, 1.03, 0.98], 0.12, seed);
  face(d, island, 0, 1, 0);
  if (d.lod === 0) {
    warmLine(d, seed);
    d.tube([...island, island[0]!], 0.02, 3);
  }
  // Slim board with the next trams
  shell(d);
  d.block(-0.5, -0.3, 2.95, 0.05, 2.1, 0.2);
  if (d.lod === 0) {
    for (const side of [1, -1]) {
      const plate = (off: number, y0: number, z: number, y1: number, half: number): void =>
        d.block(-0.5 + side * off, y0, z, 0.003, y1, half);
      d.use('solar', [0.5, 0.55, 0.6], 0.05);
      plate(0.05, 1.05, 2.95, 1.97, 0.17);
      warmLine(d, seed);
      plate(0.054, 1.86, 2.95, 1.89, 0.14);
      coolLine(d, seed);
      for (let k = 0; k < 4; k++) {
        const short = (k % 2) * 0.035;
        plate(0.054, 1.72 - k * 0.15, 2.95 + short * side, 1.738 - k * 0.15, 0.14 - short);
      }
    }
  }
  shell(d);
  lathe(
    d,
    -0.55,
    -2.7,
    [
      [0.3, -0.3],
      [0.44, 0.35],
      [0.46, 0.55],
      [0.38, 0.55],
    ],
    d.by(24, 8, 4, 4),
  );
  soil(d);
  disc(d, -0.55, 0.5, -2.7, 0.4, d.by(12, 6, 4, 4));
  wreath(d, rng, mixture(rng), -0.55, 0.5, -2.7, 0.2, 4, 0.32);
}

/** Market stall under a cloth canopy, with crates, light bulbs and one of four trades. */
export function stall(d: Draft, rng: Random, seed: number): void {
  const tint = rng.pick(ACCENTS);
  const trade = rng.int(0, 3);
  if (d.lod === 2) {
    boards(d);
    d.block(0.55, -0.2, 0, 0.35, 0.92, 1.2);
    d.use('fabric', tint, 0.15, seed);
    d.block(0.1, 2.35, 0, 1.15, 2.65, 1.45, 0, true);
    return;
  }
  // Posts lean out like the masts of a boat.
  wood(d, seed);
  for (const side of [-1, 1]) {
    pole(
      d,
      [
        [0.72, -0.3, side * 1.22],
        [0.86, 1.2, side * 1.27],
        [1.02, 2.36, side * 1.4],
      ],
      0.04,
      d.by(7, 3, 3, 3),
    );
    pole(
      d,
      [
        [-0.85, -0.3, side * 1.22],
        [-0.9, 1.2, side * 1.27],
        [-0.92, 2.62, side * 1.4],
      ],
      0.04,
      d.by(7, 3, 3, 3),
    );
  }
  // Cloth that sags between the posts, with a scalloped edge
  const across = d.by(8, 3, 1, 1);
  const rows = d.by(20, 4, 1, 1);
  const cloth = (): void => void d.use('fabric', tint, 0.12, seed);
  const height = (u: number, v: number): number =>
    2.62 -
    0.27 * u +
    0.36 * Math.sin(Math.PI * (0.12 + 0.76 * u)) -
    0.2 * Math.sin(Math.PI * v) * (1 - u * 0.4);
  d.sheet(
    across,
    rows,
    0.012,
    (i, j, p) => {
      const u = i / across;
      const v = j / rows;
      p[0] = -1.05 + u * 2.35;
      p[1] = height(u, v);
      p[2] = 1.52 - v * 3.04;
      p[3] = p[2]!;
      p[4] = u * 2.4;
    },
    cloth,
    cloth,
    'rim',
  );
  d.sheet(
    d.by(40, 8, 1, 1),
    1,
    0.012,
    (i, j, p) => {
      const v = i / d.by(40, 8, 1, 1);
      const drop = 0.16 + 0.09 * Math.abs(Math.sin(v * Math.PI * 8));
      p[0] = 1.3 + (1 - j) * 0.04;
      p[1] = height(1, v) - (1 - j) * drop;
      p[2] = 1.52 - v * 3.04;
      p[3] = p[2]!;
      p[4] = j * 0.2;
    },
    cloth,
    cloth,
    'rim',
  );
  // Counter that swings forward in the middle
  const steps = d.by(10, 3, 1, 1);
  const path =
    (half: number): Path =>
    (t) => [0.5 + 0.12 * Math.sin(Math.PI * t), half - 2 * half * t];
  if (rng.chance(0.5)) shell(d, seed);
  else boards(d, seed);
  sweep(d, path(1.18), steps, [
    [0.22, -0.3],
    [0.32, 0.86],
    [-0.26, 0.86],
    [-0.26, -0.3],
  ]);
  wood(d, seed);
  sweep(d, path(1.26), steps, bar(-0.32, 0.4, 0.86, 0.91));
  if (d.lod === 0) {
    warmLine(d, seed);
    sweep(d, path(1.24), steps, bar(0.36, 0.385, 0.836, 0.852), { caps: false });
  }
  const fruit: readonly Vec3[] = [
    [0.85, 0.2, 0.1],
    [0.95, 0.5, 0.08],
    [0.95, 0.78, 0.2],
    [0.42, 0.6, 0.16],
    [0.36, 0.12, 0.26],
  ];
  const crate = (x: number, y: number, z: number, lean: number): void => {
    boards(d, rng.next());
    const hx = 0.21;
    const hz = 0.27;
    const p = (a: number, up: number, b: number): Vec3 => [x + a, y + up + (hx - a) * lean, z + b];
    d.quad(p(hx, 0, hz), p(hx, 0, -hz), p(hx, 0.15, -hz), p(hx, 0.15, hz));
    d.quad(p(-hx, 0, hz), p(hx, 0, hz), p(hx, 0.15, hz), p(-hx, 0.15, hz));
    d.quad(p(hx, 0, -hz), p(-hx, 0, -hz), p(-hx, 0.15, -hz), p(hx, 0.15, -hz));
    d.quad(p(-hx, 0, -hz), p(-hx, 0, hz), p(-hx, 0.15, hz), p(-hx, 0.15, -hz));
    if (d.lod === 0) {
      // The bottom shows behind the leaning crate, and the inside of its walls above the goods.
      d.quad(p(hx, 0, -hz), p(hx, 0, hz), p(-hx, 0, hz), p(-hx, 0, -hz));
      const [ix, iz] = [hx - 0.012, hz - 0.012];
      d.quad(p(ix, 0.06, -iz), p(ix, 0.06, iz), p(hx, 0.15, hz), p(hx, 0.15, -hz));
      d.quad(p(ix, 0.06, iz), p(-ix, 0.06, iz), p(-hx, 0.15, hz), p(hx, 0.15, hz));
      d.quad(p(-ix, 0.06, -iz), p(ix, 0.06, -iz), p(hx, 0.15, -hz), p(-hx, 0.15, -hz));
      d.quad(p(-ix, 0.06, iz), p(-ix, 0.06, -iz), p(-hx, 0.15, -hz), p(-hx, 0.15, hz));
    }
    const goods =
      trade === 0 ? rng.pick(fruit) : trade === 2 ? ([0.8, 0.5, 0.26] as const) : rng.pick(fruit);
    d.use('ceramic', goods, 0.1, rng.next());
    if (d.lod > 0) {
      d.quad(p(-hx, 0.13, hz), p(hx, 0.13, hz), p(hx, 0.13, -hz), p(-hx, 0.13, -hz));
      return;
    }
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 4; k++) {
        const tone = rng.range(0.78, 1.15);
        d.use('ceramic', [goods[0] * tone, goods[1] * tone, goods[2] * tone], 0.1);
        const [px, py, pz] = p(
          -0.135 + i * 0.135 + rng.range(-0.02, 0.02),
          0.13 + rng.range(0, 0.03),
          -0.2 + k * 0.133,
        );
        bead(d, px, py, pz, 0.068, trade === 2 ? 0.7 : 1);
      }
  };
  if (trade === 0 || trade === 2) {
    for (const z of [-0.88, -0.29, 0.29, 0.88]) crate(0.68, 0.92, z, 0.35);
    for (const z of [-0.6, 0.6]) crate(0.28, 1.12, z, 0.35);
  } else if (trade === 1) {
    // Flowers in glazed pots
    for (let k = 0; k < d.by(6, 3, 1, 1); k++) {
      const z = -1 + (k * 2) / d.by(5, 2, 1, 1);
      const x = k % 2 ? 0.42 : 0.72;
      d.use('ceramic', rng.pick(ACCENTS), 0.05);
      lathe(
        d,
        x,
        z,
        [
          [0.08, 0.91],
          [0.13, 1.1],
          [0.12, 1.14],
        ],
        d.by(9, 5, 4, 4),
      );
      const kind = rng.pick(['daisy', 'poppy', 'lavender', 'hydrangea', 'broom'] as const);
      grow(d, rng, kind, x, 1.1, z, rng.range(0.26, 0.34), 1.1);
    }
  } else {
    // Bales of cloth and lamps
    for (let k = 0; k < d.by(7, 3, 1, 1); k++) {
      const z = -0.95 + k * d.by(0.31, 0.9, 1, 1);
      d.use('fabric', rng.pick(ACCENTS), 0.1, rng.next());
      const r = rng.range(0.07, 0.11);
      d.tube(
        [
          [0.35, 0.92 + r, z],
          [0.93, 0.92 + r, z],
        ],
        r,
        d.by(7, 3, 3, 3),
      );
      if (d.lod > 0) continue;
      for (const [x, side] of [
        [0.35, -1],
        [0.93, 1],
      ] as const) {
        const end = Array.from({ length: 7 }, (_, i): Vec3 => {
          const a = (i / 7) * TAU;
          return [x, 0.92 + r + Math.sin(a) * r, z + Math.cos(a) * r];
        });
        face(d, end, side, 0, 0);
      }
    }
  }
  // Goods in stock behind the counter
  boards(d, seed);
  d.block(-0.72, -0.2, -0.62, 0.24, 0.42, 0.42, 0.12);
  d.block(-0.74, -0.2, 0.5, 0.22, 0.34, 0.34, -0.2);
  grow(d, rng, 'lettuce', -0.72, 0.4, -0.62, 0.27, 1.2);
  if (d.lod > 0) return;
  // String of bulbs
  brass(d);
  const wire = (t: number): Vec3 => [1.0, 2.3 - 0.34 * Math.sin(Math.PI * t), 1.36 - 2.72 * t];
  d.tube(
    Array.from({ length: 9 }, (_, i) => wire(i / 8)),
    0.007,
    3,
  );
  glow(d);
  for (let k = 0; k < 6; k++) {
    const [x, y, z] = wire((k + 0.5) / 6);
    bulb(d, x, y - 0.075, z, 0.045, 1.35);
  }
}

/** Glass tunnel for seedlings. The door looks along x. */
export function greenhouse(d: Draft, rng: Random, seed: number): void {
  const hx = 3.3;
  const wide = 1.85;
  const high = 2.9;
  const at = (a: number, push = 0): readonly [y: number, z: number] => [
    0.35 + Math.sin(a) ** 0.9 * (high - 0.35 + push),
    -Math.cos(a) * (wide + push),
  ];
  const n = d.by(14, 8, 5, 3);
  d.use('glass', [1, 1, 1], 0.12, seed);
  d.grid(n, d.by(6, 2, 1, 1), false, (i, j, p) => {
    const a = (i / n) * Math.PI;
    const [y, z] = at(a);
    p[0] = -hx + (2 * hx * j) / d.by(6, 2, 1, 1);
    p[1] = y;
    p[2] = z;
    p[3] = p[0]!;
    p[4] = a * 2.2;
  });
  for (const side of [-1, 1])
    face(
      d,
      Array.from({ length: n + 1 }, (_, i): Vec3 => {
        const [y, z] = at((i / n) * Math.PI);
        return [side * hx, y, z];
      }),
      side,
      0,
      0,
    );
  if (d.lod > 1) return;
  shell(d, seed);
  for (const side of [-1, 1]) d.block(0, -0.6, side * wide, hx + 0.06, 0.38, 0.09);
  d.block(-hx, -0.6, 0, 0.09, 0.38, wide);
  d.block(hx, -0.6, 1.2, 0.09, 0.38, 0.65);
  d.block(hx, -0.6, -1.2, 0.09, 0.38, 0.65);
  wood(d, seed);
  const ribs = d.by(6, 3, 1, 1);
  const bend = d.by(14, 6, 3, 3);
  for (let k = 0; k <= ribs; k++) {
    const x = -hx + (2 * hx * k) / ribs;
    pole(
      d,
      Array.from({ length: bend + 1 }, (_, i): Vec3 => {
        const [y, z] = at((i / bend) * Math.PI, 0.03);
        return [x, y, z];
      }),
      0.05,
      d.by(6, 3, 3, 3),
    );
  }
  for (const a of d.lod ? [Math.PI / 2] : [0.6, 1.1, Math.PI / 2, 2.04, 2.54]) {
    const [y, z] = at(a, 0.03);
    pole(
      d,
      [
        [-hx, y, z],
        [hx, y, z],
      ],
      0.028,
      d.by(5, 3, 3, 3),
      [0, 0, 1],
    );
  }
  // Solar strips on the southern side
  cells(d, seed);
  for (let k = 0; k < d.by(6, 2, 1, 1); k++) {
    const count = d.by(6, 2, 1, 1);
    const x0 = -hx + 0.1 + (k * (2 * hx - 0.2)) / count;
    const x1 = x0 + (2 * hx - 0.2) / count - 0.08;
    const [y0, z0] = at(1.18, 0.09);
    const [y1, z1] = at(1.5, 0.09);
    d.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z1], [x1, y1, z1]);
  }
  // Door
  wood(d, seed);
  for (const side of [-1, 1])
    pole(
      d,
      [
        [hx + 0.04, -0.2, side * 0.52],
        [hx + 0.04, 2.1, side * 0.52],
      ],
      0.05,
      d.by(6, 3, 3, 3),
    );
  pole(
    d,
    [
      [hx + 0.04, 2.1, 0.55],
      [hx + 0.04, 2.1, -0.55],
    ],
    0.05,
    d.by(6, 3, 3, 3),
  );
  if (d.lod === 0) {
    warmLine(d, seed);
    d.tube(
      [
        [hx + 0.1, 2.1, 0.5],
        [hx + 0.1, 2.1, -0.5],
      ],
      0.012,
      4,
    );
  }
  const mix = mixture(rng);
  const count = d.by(7, 4, 1, 1);
  for (const side of [-1, 1]) {
    for (let k = 0; k < count; k++) {
      const x = -hx + 0.4 + (k * (hx * 2 - 0.8)) / Math.max(1, count - 1);
      grow(d, rng, k % 2 ? mix.low : mix.high, x, 0, side * (wide + 0.4), rng.range(0.4, 0.58));
    }
  }
}

/** Row of hives in soft colours on a bench, among flowers. */
export function beehives(d: Draft, rng: Random, seed: number): void {
  if (d.lod === 2) {
    boards(d);
    d.block(0, 0, 0, 0.25, 1.1, 1.4);
    return;
  }
  wood(d, seed);
  d.block(0, 0.28, 0, 0.3, 0.36, 1.6, 0, true);
  for (const z of [-1.3, 0, 1.3]) d.block(0, -0.4, z, 0.22, 0.28, 0.06);
  const pastel: readonly Vec3[] = [
    [0.95, 0.8, 0.44],
    [0.62, 0.8, 0.74],
    [0.92, 0.66, 0.54],
    [0.9, 0.9, 0.86],
    [0.6, 0.72, 0.84],
  ];
  for (let k = 0; k < 4; k++) {
    if (!rng.chance(0.9)) continue;
    const z = -1.2 + k * 0.8;
    let y = 0.36;
    const boxes = rng.int(2, 3);
    for (let j = 0; j < boxes; j++) {
      d.use('timber', rng.pick(pastel), 0.15, rng.next());
      // A hexagon, as bees would like it
      lathe(
        d,
        0,
        z,
        [
          [0.27, y],
          [0.27, y + 0.24],
          [0.25, y + 0.25],
        ],
        6,
        { sharp: d.lod === 0 },
      );
      y += 0.255;
    }
    d.use('copper', [1, 0.9, 0.8], 0.3, seed);
    lathe(
      d,
      0,
      z,
      [
        [0.31, y - 0.02],
        [0.31, y + 0.03],
        [0, y + 0.17],
      ],
      6,
      { sharp: d.lod === 0 },
    );
    if (d.lod > 0) continue;
    d.use('iron', [0.25, 0.24, 0.22], 0.1);
    d.block(0.236, 0.4, z, 0.004, 0.43, 0.08);
    wood(d, seed);
    d.block(0.29, 0.37, z, 0.07, 0.385, 0.12, 0, true);
  }
  row(d, rng, { high: 'lavender', low: 'poppy' }, -0.55, 0, 1.6, d.by(7, 4, 1, 1), 0.42);
}

/** Curved timber frames under a roof of leaves, with a bench and hanging lights. */
export function pergola(d: Draft, rng: Random, seed: number): void {
  const wide = 1.25;
  const high = 2.75;
  const half = 2.7;
  if (d.lod === 2) {
    wood(d);
    for (const z of [-2.4, 2.4]) d.block(0, 0, z, wide, high - 0.2, 0.06);
    bush(d, rng, 0, high - 0.2, 0, wide, 0.4, half, 0);
    return;
  }
  const frames = d.by(5, 3, 1, 1);
  wood(d, seed);
  for (let k = 0; k < frames; k++) {
    const z = -half + 0.2 + (k * (half * 2 - 0.4)) / (frames - 1);
    pole(
      d,
      curve(
        [
          [wide, -0.5, z],
          [wide + 0.06, 1.4, z],
          [wide - 0.3, 2.45, z],
          [0, high, z],
          [-wide + 0.3, 2.45, z],
          [-wide - 0.06, 1.4, z],
          [-wide, -0.5, z],
        ],
        d.by(18, 6, 3, 3),
      ),
      0.055,
      d.by(6, 3, 3, 3),
      [0, 0, 1],
    );
  }
  for (const [x, y] of d.lod
    ? ([[0, high]] as const)
    : ([
        [0.9, 2.5],
        [0.45, 2.7],
        [0, 2.79],
        [-0.45, 2.7],
        [-0.9, 2.5],
      ] as const))
    pole(
      d,
      [
        [x, y, -half],
        [x, y, half],
      ],
      0.03,
      d.by(5, 3, 3, 3),
    );
  if (d.out.plants) {
    // Blossom climbs at the corners and hangs from the roof.
    for (const [x, z] of [
      [-wide - 0.12, -half + 0.45],
      [wide + 0.12, half - 0.45],
    ] as const)
      grow(d, rng, 'bougainvillea', x, 0, z, 0.52, rng.range(0.95, 1.1), x > 0 ? 0 : Math.PI);
    const count = d.by(6, 4, 1, 1);
    for (let k = 0; k < count; k++) {
      const z = -half + 0.5 + (k * (half * 2 - 1)) / (count - 1);
      grow(d, rng, 'fern', rng.range(-0.5, 0.5), high - 0.06, z, rng.range(0.7, 0.9));
    }
  } else {
    for (let k = 0; k < 4; k++)
      bush(
        d,
        rng,
        rng.range(-0.5, 0.5),
        high - 0.06,
        -half + 0.6 + k * 1.4,
        0.62,
        0.3,
        0.6,
        1,
        true,
      );
  }
  for (const side of [-1, 1]) vine(d, rng, side * (wide - 0.2), 2.5, 0, side, 0, half * 1.8, 1.3);
  const path = line(-0.75, 1.7, -0.75, -1.7);
  shell(d);
  sweep(d, line(-0.75, 1.4, -0.75, -1.4), 1, bar(-0.09, 0.09, -0.4, 0.4));
  slats(d, path, d.by(4, 1, 1, 1), -0.24, 0.26, 0.45, seed);
  if (d.lod > 0) return;
  for (const z of [-1.6, -0.2, 1.3]) {
    const y = 2.1 + (z === -0.2 ? 0.14 : 0);
    brass(d);
    d.tube(
      [
        [0.1, high, z],
        [0.1, y + 0.08, z],
      ],
      0.006,
      3,
    );
    glow(d);
    ball(d, 0.1, y, z, 0.085, 8);
  }
}

/** Timber deck with two loungers under a parasol. */
export function deck(d: Draft, rng: Random, seed: number): void {
  const hx = 1.8;
  const hz = 2.2;
  const h = 0.26;
  if (d.lod === 2) {
    boards(d);
    d.block(0, -0.4, 0, hx, h, hz);
    d.use('fabric', ACCENTS[2]!, 0.1, seed);
    lathe(
      d,
      -0.6,
      0,
      [
        [1.3, 2.45],
        [0, 2.95],
      ],
      6,
    );
    return;
  }
  wood(d, seed);
  d.block(0, -0.6, 0, hx - 0.08, h - 0.05, hz - 0.08);
  boards(d, seed);
  const count = d.by(14, 4, 1, 1);
  for (let k = 0; k < count; k++) {
    const x = -hx + ((k + 0.5) * hx * 2) / count;
    d.block(x, h - 0.05, 0, hx / count - (d.lod ? 0 : 0.006), h, hz);
  }
  if (d.lod === 0) {
    warmLine(d, seed);
    for (const side of [-1, 1]) {
      d.block(side * (hx - 0.07), h - 0.085, 0, 0.012, h - 0.065, hz - 0.1);
      d.block(0, h - 0.085, side * (hz - 0.07), hx - 0.1, h - 0.065, 0.012);
    }
  }
  const tint = rng.pick(ACCENTS);
  for (const side of [-1, 1]) {
    const z = side * 0.95;
    const rows = d.by(14, 4, 1, 1);
    // From the feet over the knees up to the head
    const at = (t: number): readonly [x: number, y: number] => [
      1.25 - t * 1.95,
      h + 0.3 + 0.13 * Math.sin(t * 5.2 + 0.2) * (1 - t) + Math.max(0, t - 0.55) ** 1.4 * 1.75,
    ];
    d.sheet(
      d.by(2, 1, 1, 1),
      rows,
      0.03,
      (i, j, p) => {
        const [x, y] = at(j / rows);
        p[0] = x;
        p[1] = y;
        p[2] = z + 0.3 - (i / d.by(2, 1, 1, 1)) * 0.6;
        p[3] = p[2]!;
        p[4] = (j / rows) * 2;
      },
      () => shell(d),
      () => shell(d),
      'rim',
    );
    d.use('fabric', tint, 0.1, 0.3 + side * 0.1);
    d.sheet(
      1,
      rows,
      0.02,
      (i, j, p) => {
        const [x, y] = at(0.04 + (j / rows) * 0.92);
        p[0] = x + 0.02;
        p[1] = y + 0.045;
        p[2] = z + 0.24 - i * 0.48;
        p[3] = p[2]!;
        p[4] = (j / rows) * 2;
      },
      () => d.use('fabric', tint, 0.1, 0.3 + side * 0.1),
      () => d.use('fabric', tint, 0.1, 0.3 + side * 0.1),
      'rim',
    );
    shell(d);
    d.block(0.75, h, z, 0.05, h + 0.36, 0.2);
    d.block(-0.15, h, z, 0.05, h + 0.24, 0.2);
  }
  brass(d);
  d.tube(
    [
      [-0.75, h, 0],
      [-0.75, h + 2.6, 0],
    ],
    0.025,
    d.by(6, 3, 3, 3),
  );
  parasol(d, -0.75, 0, h + 2.27, 1.6, tint, seed);
  shell(d);
  lathe(
    d,
    0.5,
    0,
    [
      [0.05, h],
      [0.05, h + 0.4],
      [0.22, h + 0.42],
    ],
    d.by(12, 5, 4, 4),
  );
  wood(d);
  disc(d, 0.5, h + 0.42, 0, 0.22, d.by(12, 5, 4, 4));
}
