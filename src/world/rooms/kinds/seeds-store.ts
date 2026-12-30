import { chalk, fine, orb, rod, slab, slate, strokes } from '../../street/craft.ts';
import { brass, warmLine, wood } from '../../street/kinds.ts';
import { bead, curve, face, lathe, TAU } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { writing } from '../furniture.ts';
import type { Piece } from '../room.ts';
import { shade } from './seeds-plants.ts';

/** Where the seeds are kept, weighed and packed. */

export const CREAM: Vec3 = [0.94, 0.9, 0.78];
const KRAFT: Vec3 = [0.66, 0.47, 0.29];
/** What the drawers and jars hold: beans, peas, maize, lentils, poppy, sunflower and so on. */
const SEEDS: readonly Vec3[] = [
  [0.86, 0.8, 0.64],
  [0.4, 0.5, 0.2],
  [0.88, 0.6, 0.16],
  [0.72, 0.32, 0.14],
  [0.13, 0.13, 0.18],
  [0.34, 0.09, 0.07],
  [0.46, 0.32, 0.18],
  [0.62, 0.55, 0.4],
];

/** Painted wood. It keeps its grain, so this is a multiple of the colour of the boards. */
export const sage = (d: Draft, tone = 1, seed = 0.3): void =>
  void d.use('beam', [0.62 * tone, 1.12 * tone, 1.2 * tone], 0.1, seed);

/** Upright rectangle that looks along x. */
export const panel = (d: Draft, x: number, y0: number, y1: number, z0: number, z1: number): void =>
  d.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]);

/** For what lies in the shade of other things. */
export const PLAIN = { bevel: 0 } as const;

const DEEP = 0.42;
const TALL = 2.34;

/** Front of a drawer with a label and a round pull of brass. */
function drawer(d: Draft, rng: Random, x: number, y: number, z: number, hy: number, hz: number) {
  const [o, i] = [x + 0.013, 0.008];
  sage(d, rng.range(0.86, 1.14), rng.next());
  const [y0, y1, z0, z1] = [y - hy, y + hy, z - hz, z + hz];
  panel(d, o, y0 + i, y1 - i, z0, z1);
  d.quad([o, y1 - i, z1], [o, y1 - i, z0], [x, y1, z0], [x, y1, z1]);
  d.quad([x, y0, z1], [x, y0, z0], [o, y0 + i, z0], [o, y0 + i, z1]);
  fine(d, () => {
    const up = y + hy * 0.36;
    d.use('plaster', CREAM, 0.05, 0.3);
    panel(d, o + 0.0015, up - 0.017, up + 0.017, z - 0.05, z + 0.05);
    d.use('plaster', rng.pick(SEEDS), 0.05, 0.3);
    panel(d, o + 0.0025, up - 0.01, up + 0.01, z + 0.028, z + 0.043);
    d.use('plaster', [0.25, 0.24, 0.2], 0.05, 0.3);
    panel(d, o + 0.0025, up - 0.003, up + 0.002, z - 0.04, z + 0.018 - rng.range(0, 0.03));
    brass(d);
    bead(d, o + 0.012, y - hy * 0.34, z, 0.014, 0.9);
  });
}

/** A drawer that somebody left open, full of small bags. */
function openDrawer(d: Draft, rng: Random, y: number, z: number, hy: number, hz: number): void {
  const out = rng.range(0.14, 0.22);
  const x = DEEP + out;
  wood(d, 0.7);
  for (const way of [-1, 1])
    slab(d, DEEP + out / 2, y - hy + 0.006, z + way * (hz - 0.012), out / 2, y + hy - 0.03, 0.006);
  slab(d, x - 0.007, y - hy, z, 0.007, y + hy, hz);
  d.quad(
    [DEEP, y - hy + 0.01, z - hz],
    [DEEP, y - hy + 0.01, z + hz],
    [x, y - hy + 0.01, z + hz],
    [x, y - hy + 0.01, z - hz],
  );
  for (let k = 0; k < 4; k++)
    packet(
      d.at(DEEP + 0.03 + (out - 0.05) * (k / 4), y - hy * 0.72, z + rng.range(-0.02, 0.02), 0),
      rng,
      hz * 0.72,
      hy * 1.75,
      0.03,
    );
  drawer(d, rng, x, y, z, hy, hz);
}

/** Flat bag of paper with a picture of what grows from it. It leans back a little. */
export function packet(d: Draft, rng: Random, hz: number, tall: number, lean: number): void {
  const at = (v: number, w: number, o = 0): Vec3 => [o - lean * v, v * tall, w * hz];
  const tint = rng.pick([CREAM, CREAM, [0.84, 0.74, 0.52], [0.76, 0.84, 0.7]] as const);
  d.use('plaster', tint, 0.05, 0.3);
  d.quad(at(0, 1), at(0, -1), at(1, -1), at(1, 1));
  d.quad(at(0, -1, -0.004), at(0, 1, -0.004), at(1, 1, -0.004), at(1, -1, -0.004));
  const color = rng.pick([
    [0.78, 0.2, 0.12],
    [0.9, 0.56, 0.12],
    [0.5, 0.26, 0.5],
    [0.2, 0.42, 0.52],
    [0.86, 0.42, 0.46],
  ] as const);
  d.use('plaster', [0.2, 0.36, 0.16], 0.05, 0.3);
  const e = 0.0015;
  d.quad(at(0.8, 1, e), at(0.8, -1, e), at(1, -1, e), at(1, 1, e));
  // Two leaves and a flower or fruit
  d.quad(at(0.16, 0, e), at(0.34, -0.62, e), at(0.42, -0.5, e), at(0.3, 0, e));
  d.quad(at(0.16, 0, e), at(0.3, 0, e), at(0.42, 0.5, e), at(0.34, 0.62, e));
  d.use('plaster', color, 0.05, 0.3);
  d.quad(at(0.34, 0, e * 2), at(0.52, -0.42, e * 2), at(0.7, 0, e * 2), at(0.52, 0.42, e * 2));
}

/** Jar full of seeds, with a lid of cork and a label. */
function jar(d: Draft, rng: Random, r: number, tall: number): void {
  d.use('ceramic', shade(rng, rng.pick(SEEDS)), 0.02, 0.3);
  lathe(
    d,
    0,
    0,
    [
      [r, 0.004],
      [r, tall * 0.8],
      [r * 0.76, tall],
    ],
    9,
    { plain: true },
  );
  d.use('plaster', [0.64, 0.44, 0.26], 0.2, 0.4);
  lathe(
    d,
    0,
    0,
    [
      [r * 0.8, tall],
      [r * 0.84, tall + 0.022],
      [0, tall + 0.024],
    ],
    7,
    { plain: true },
  );
  d.use('plaster', CREAM, 0.05, 0.3);
  panel(d, r + 0.001, tall * 0.28, tall * 0.55, -r * 0.42, r * 0.42);
}

/** Wall of drawers with every seed of the city. Jars stand in the light of a niche. */
export function seedCabinet(x: number, z: number, half: number): Piece {
  const bay = 0.86;
  return {
    x: x + DEEP / 2,
    z,
    large: true,
    solid: { hx: DEEP / 2 + 0.01, hz: half + 0.02, top: TALL },
    glow: { x: 0.12, y: 1.62, power: 1.1 },
    draw(outer, rng) {
      const d = outer.at(-DEEP / 2, 0, 0, 0);
      sage(d, 0.7);
      slab(d, DEEP / 2 - 0.02, 0, 0, DEEP / 2 - 0.02, 0.1, half - 0.02);
      for (const at of [-half, -bay, bay, half])
        slab(d, DEEP / 2 + 0.01, 0, at, DEEP / 2 + 0.012, TALL, 0.02);
      sage(d, 0.9, 0.8);
      slab(d, DEEP / 2 + 0.02, TALL, 0, DEEP / 2 + 0.04, TALL + 0.05, half + 0.05, 0, {
        bevel: 0.014,
      });
      slab(d, DEEP / 2 + 0.015, 0.96, 0, DEEP / 2 + 0.02, 1, bay - 0.01, 0, { bevel: 0.008 });
      // Darkness between the drawers
      d.use('beam', [0.16, 0.24, 0.22], 0.1, 0.3, 0.6);
      for (const way of [-1, 1])
        panel(
          d,
          DEEP - 0.004,
          0.1,
          TALL,
          Math.min(way * bay, way * half),
          Math.max(way * bay, way * half),
        );
      panel(d, DEEP - 0.004, 0.1, 0.96, -bay, bay);

      const fill = (from: number, to: number, count: number, rows: readonly number[]): void => {
        const wide = (to - from) / count;
        const open = new Set([rng.int(0, count * 7), rng.int(count * 2, count * 6)]);
        let y = 0.115;
        rows.forEach((tall, row) => {
          for (let k = 0; k < count; k++) {
            const at = from + (k + 0.5) * wide;
            const [hy, hz] = [tall / 2 - 0.005, wide / 2 - 0.005];
            if (open.has(row * count + k)) openDrawer(d, rng, y + tall / 2, at, hy, hz);
            else drawer(d, rng, DEEP, y + tall / 2, at, hy, hz);
          }
          y += tall;
        });
      };
      const wings = [0.28, 0.26, 0.24, 0.22, 0.2, 0.19, 0.18, 0.17, 0.165, 0.155, 0.145];
      fill(-half + 0.025, -bay - 0.025, 7, wings);
      fill(bay + 0.025, half - 0.025, 7, wings);
      fill(-bay + 0.025, bay - 0.025, 6, [0.29, 0.28, 0.265]);
      niche(d, rng, bay - 0.02);
      sprout(d);
    },
  };
}

function niche(d: Draft, rng: Random, half: number): void {
  d.use('plaster', [0.98, 0.9, 0.7], 0.05, 0.3);
  panel(d, 0.03, 1, TALL, -half, half);
  sage(d, 0.8);
  d.quad([0.03, 1, -half], [DEEP, 1, -half], [DEEP, TALL, -half], [0.03, TALL, -half]);
  d.quad([DEEP, 1, half], [0.03, 1, half], [0.03, TALL, half], [DEEP, TALL, half]);
  const boards = [1, 1.39, 1.76];
  for (const y of boards) {
    if (y > 1) {
      wood(d, y);
      slab(d, 0.2, y - 0.024, 0, 0.16, y, half);
    }
    warmLine(d);
    const lamp = y + 0.352;
    if (y < 1.7) slab(d, 0.34, lamp - 0.006, 0, 0.007, lamp, half - 0.04, 0, PLAIN);
    for (let at = -half + 0.09; at < half - 0.06; at += 0.142) {
      if (rng.chance(0.08)) continue;
      const own = d.at(0.21 + rng.range(-0.02, 0.05), y, at + rng.range(-0.01, 0.01), 0);
      jar(own, rng, rng.range(0.044, 0.06), rng.range(0.14, 0.24));
    }
  }
  // The arch in front of it
  const arch = (w: number): number => 1.98 + 0.27 * Math.sqrt(Math.max(0, 1 - (w / half) ** 2));
  const steps = 16;
  sage(d, 0.95, 0.6);
  for (let k = 0; k < steps; k++) {
    const [a, b] = [-half + (k / steps) * half * 2, -half + ((k + 1) / steps) * half * 2];
    const x = DEEP + 0.006;
    d.quad([x, arch(b), b], [x, arch(a), a], [x, TALL, a], [x, TALL, b]);
    d.quad([x, arch(a), a], [x, arch(b), b], [x - 0.05, arch(b), b], [x - 0.05, arch(a), a]);
  }
  brass(d);
  d.tube(
    Array.from({ length: steps + 1 }, (_, k): Vec3 => {
      const w = -half + (k / steps) * half * 2;
      return [DEEP + 0.008, arch(w), w];
    }),
    0.008,
    4,
  );
}

/** Sign of the house above the cabinet: two leaves in front of a rising sun. */
function sprout(d: Draft): void {
  const [y, x] = [TALL + 0.05, 0.3];
  const rim = (r: number, k: number, count: number): Vec3 => {
    const a = (k / count) * Math.PI;
    return [x, y + Math.sin(a) * r * 0.86, -Math.cos(a) * r];
  };
  sage(d, 0.95, 0.5);
  const n = 20;
  face(
    d,
    Array.from({ length: n + 1 }, (_, k) => rim(0.56, k, n)),
    1,
    0,
    0,
  );
  d.tube(
    Array.from({ length: n + 1 }, (_, k) => rim(0.56, k, n)),
    0.022,
    6,
  );
  brass(d);
  for (let k = 1; k < 12; k++) {
    const [a, b] = [rim(0.36, k, 12), rim(k % 2 ? 0.48 : 0.44, k, 12)];
    d.tube(
      [
        [a[0] + 0.008, a[1], a[2]],
        [b[0] + 0.008, b[1], b[2]],
      ],
      0.007,
      4,
    );
  }
  d.tube(
    curve(
      [
        [x + 0.012, y, 0],
        [x + 0.012, y + 0.09, 0.012],
        [x + 0.012, y + 0.16, 0],
      ],
      4,
    ),
    0.011,
    5,
  );
  for (const way of [-1, 1])
    d.sheet(
      2,
      5,
      0.004,
      (i, j, p) => {
        const t = j / 5;
        const w = 0.062 * Math.sin(Math.PI * t ** 0.8) * (i - 1);
        p[0] = x + 0.014 + 0.02 * Math.abs(i - 1) * Math.sin(Math.PI * t);
        p[1] = y + 0.15 + t * 0.12 + Math.sin(t * 3) * 0.03 + w * 0.8;
        p[2] = way * (t * 0.2 - w * 0.6 * way * way);
      },
      () => brass(d),
      () => brass(d),
    );
}

/** Ladder that leans on a rail of brass along the drawers. */
export function ladder(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.2, hz: 0.24, top: 2.2 },
    draw(d) {
      const at = (y: number, side: number): Vec3 => [0.24 - y * 0.17, y, side * 0.21];
      wood(d, 0.15);
      for (const side of [-1, 1]) d.tube([at(0.03, side), at(2.3, side)], 0.021, 6);
      for (let k = 1; k < 8; k++) {
        const [px, py] = at(k * 0.27, 0);
        slab(d, px, py - 0.012, 0, 0.042, py + 0.012, 0.2, 0, { shift: k });
      }
      brass(d);
      for (const side of [-1, 1]) orb(d, 0.235, 0.03, side * 0.21, 0.03, { sides: 8, rows: 4 });
    },
  };
}

/** Table for weighing and packing, with all that lies on it. */
export function seedTable(x: number, z: number): Piece {
  const [hx, hz, top] = [0.38, 1, 0.86];
  return {
    x,
    z,
    solid: { hx, hz, top },
    draw(d, rng) {
      wood(d, 0.35);
      slab(d, 0, top - 0.045, 0, hx, top, hz, 0, { bevel: 0.012 });
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          slab(d, a * (hx - 0.06), 0, b * (hz - 0.07), 0.032, top - 0.045, 0.032);
      wood(d, 0.6);
      slab(d, 0, top - 0.15, 0, hx - 0.05, top - 0.045, hz - 0.06);
      slab(d, 0, 0.2, 0, hx - 0.07, 0.23, hz - 0.06);
      for (const b of [-0.6, 0, 0.6]) drawer(d, rng, hx - 0.05, top - 0.098, b, 0.042, 0.26);
      // Open sacks of paper on the shelf below
      for (let k = 0; k < 6; k++)
        paperBag(
          d.at(rng.range(-0.08, 0.1), 0.23, -0.78 + k * 0.31, rng.range(-0.3, 0.3)),
          rng,
          0.1,
          0.3,
        );

      const on = (a: number, b: number, turn = 0): Draft => d.at(a, top, b, turn);
      scales(on(0.02, 0.1, 0.12), rng);
      for (const [a, b, size] of [
        [0.16, -0.78, 0.085],
        [-0.04, -0.86, 0.075],
        [0.2, -0.58, 0.065],
        [-0.2, 0.86, 0.08],
      ] as const)
        paperBag(on(a, b, rng.range(-0.3, 0.3)), rng, size, size * 2.6);
      // Seeds in bowls, waiting to be counted
      for (const [a, b, r] of [
        [0.18, -0.3, 0.085],
        [-0.02, -0.42, 0.07],
        [0.24, 0.5, 0.08],
        [0.08, 0.66, 0.065],
      ] as const)
        bowl(on(a, b), rng, r);
      box(on(0.16, 0.84, -0.12), rng);
      ledger(on(-0.2, -0.4, Math.PI + 0.1));
      twine(on(-0.24, 0.55), [0.66, 0.5, 0.3]);
    },
  };
}

/** Balance with two pans. One of them hangs a little lower. */
function scales(d: Draft, rng: Random): void {
  wood(d, 0.2);
  slab(d, 0, 0, 0, 0.07, 0.03, 0.17, 0, { bevel: 0.008 });
  brass(d);
  lathe(
    d,
    0,
    0,
    [
      [0.034, 0.03],
      [0.012, 0.05],
      [0.009, 0.1],
      [0.014, 0.2],
      [0.008, 0.24],
      [0.007, 0.36],
      [0.016, 0.375],
      [0, 0.395],
    ],
    9,
    { plain: true },
  );
  const tilt = 0.022;
  d.tube(
    curve(
      [
        [0, 0.345 + tilt, -0.2],
        [0, 0.368 + tilt * 0.5, -0.1],
        [0, 0.36, 0],
        [0, 0.368 - tilt * 0.5, 0.1],
        [0, 0.345 - tilt, 0.2],
      ],
      8,
    ),
    0.006,
    5,
  );
  for (const way of [-1, 1]) {
    const y = 0.345 - way * tilt;
    const low = y - 0.23;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.5;
      d.tube(
        [
          [0, y, way * 0.2],
          [Math.cos(a) * 0.078, low + 0.018, way * 0.2 + Math.sin(a) * 0.078],
        ],
        0.0014,
        3,
      );
    }
    lathe(
      d,
      0,
      way * 0.2,
      [
        [0, low],
        [0.055, low + 0.004],
        [0.084, low + 0.02],
        [0.08, low + 0.021],
        [0.05, low + 0.008],
        [0, low + 0.006],
      ],
      14,
      { plain: true },
    );
    if (way > 0) {
      heap(d, rng, [0, low + 0.006, 0.2], 0.056, [0.86, 0.8, 0.64]);
    } else
      for (const [b, r] of [
        [-0.03, 0.02],
        [0.025, 0.014],
      ] as const)
        weight(d, 0, low + 0.008, way * 0.2 + b, r);
  }
  for (let k = 0; k < 4; k++) weight(d, 0.12, 0, -0.1 + k * 0.05, 0.022 - k * 0.004);
}

function weight(d: Draft, x: number, y: number, z: number, r: number): void {
  brass(d);
  lathe(
    d,
    x,
    z,
    [
      [r, y],
      [r, y + r * 1.6],
      [r * 0.35, y + r * 1.8],
      [r * 0.5, y + r * 2.3],
      [0, y + r * 2.5],
    ],
    8,
    { plain: true },
  );
}

/** Seeds in a small hill, with some single ones on it. */
function heap(d: Draft, rng: Random, [x, y, z]: Vec3, r: number, tint: Vec3): void {
  d.use('plaster', shade(rng, tint, 0.05), 0.1, 0.3);
  orb(d, x, y, z, r, { tall: 0.42, sides: 9, rows: 4 });
  fine(d, () => {
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4;
      const q = r * 0.85 * Math.sqrt(k / 9);
      d.use('plaster', shade(rng, tint, 0.3), 0.1, 0.3);
      bead(
        d,
        x + Math.cos(a) * q,
        y + r * 0.42 * Math.cos((q / r) * 1.4),
        z + Math.sin(a) * q,
        r * 0.13,
        0.7,
      );
    }
  });
}

function bowl(d: Draft, rng: Random, r: number): void {
  if (rng.chance(0.5)) wood(d, rng.next());
  else d.use('ceramic', CREAM, 0.05, 0.3);
  lathe(
    d,
    0,
    0,
    [
      [r * 0.5, 0],
      [r * 0.86, r * 0.35],
      [r, r * 0.68],
      [r * 0.92, r * 0.68],
      [r * 0.8, r * 0.42],
    ],
    12,
    { plain: true },
  );
  heap(d, rng, [0, r * 0.4, 0], r * 0.82, rng.pick(SEEDS));
}

/** Bag of brown paper with a folded top. */
function paperBag(d: Draft, rng: Random, r: number, tall: number): void {
  const [a, b] = [r * 0.62, r];
  const fold = tall * 0.86;
  d.use('plaster', shade(rng, KRAFT, 0.12), 0.15, 0.3);
  const low = tall * 0.6;
  for (const way of [1, -1]) {
    // Wide sides that meet at the top
    d.quad(
      [way * a, 0, way * b],
      [way * a, 0, -way * b],
      [way * a, low, -way * b],
      [way * a, low, way * b],
    );
    d.quad(
      [way * a, low, way * b],
      [way * a, low, -way * b],
      [way * 0.006, fold, -way * b],
      [way * 0.006, fold, way * b],
    );
    d.quad(
      [-way * a, 0, way * b],
      [way * a, 0, way * b],
      [way * a, low, way * b],
      [-way * a, low, way * b],
    );
    d.quad(
      [-way * a, low, way * b],
      [way * a, low, way * b],
      [way * 0.006, fold, way * b],
      [-way * 0.006, fold, way * b],
    );
  }
  slab(d, 0, fold, 0, 0.007, tall, b, 0, PLAIN);
  d.use('plaster', CREAM, 0.05, 0.3);
  panel(d, a + 0.0015, low * 0.3, low * 0.85, -b * 0.55, b * 0.55);
  d.use('plaster', [0.24, 0.42, 0.18], 0.05, 0.3);
  const e = a + 0.003;
  d.quad(
    [e, low * 0.4, 0],
    [e, low * 0.62, -b * 0.3],
    [e, low * 0.78, 0],
    [e, low * 0.62, b * 0.3],
  );
}

/** Box with small bags in a row, sorted by name. */
function box(d: Draft, rng: Random): void {
  wood(d, 0.8);
  const [hx, hz, tall] = [0.13, 0.075, 0.075];
  for (const way of [-1, 1]) {
    slab(d, way * hx, 0, 0, 0.005, tall, hz);
    slab(d, 0, 0, way * hz, hx, tall, 0.005);
  }
  for (let k = 0; k < 8; k++)
    packet(d.at(-hx + 0.025 + k * 0.03, 0.008, 0, 0), rng, 0.055, rng.range(0.1, 0.12), 0.02);
}

/** Open book with lines and a pencil. */
function ledger(d: Draft): void {
  d.use('plaster', [0.2, 0.32, 0.24], 0.15, 0.3);
  slab(d, 0, 0, 0, 0.13, 0.006, 0.2, 0, PLAIN);
  d.use('plaster', [0.95, 0.91, 0.8], 0.1, 0.5);
  d.grid(8, 1, false, (i, j, p) => {
    const t = (i / 8) * 2 - 1;
    p[0] = (j ? -1 : 1) * 0.12;
    p[1] = 0.008 + 0.02 * Math.sqrt(Math.abs(t)) * (1.15 - Math.abs(t));
    p[2] = -t * 0.19;
    p[3] = i * 0.04;
    p[4] = j * 0.24;
  });
  fine(d, () => {
    d.use('plaster', [0.3, 0.3, 0.32], 0.1, 0.5);
    for (const side of [-1, 1])
      for (let k = 0; k < 8; k++) {
        const [a, w] = [0.09 - k * 0.024, k === 7 ? 0.03 : 0.06];
        const b = side * 0.1;
        d.quad(
          [a, 0.0295, b - w],
          [a, 0.0295, b + w],
          [a + 0.005, 0.0295, b + w],
          [a + 0.005, 0.0295, b - w],
        );
      }
  });
  d.use('ceramic', [0.86, 0.32, 0.2], 0.05, 0.3);
  rod(d, [-0.05, 0.034, 0.02], [0.07, 0.034, 0.13], 0.004, 5);
}

/** Ball of string on its side. */
export function twine(d: Draft, tint: Vec3): void {
  d.use('plaster', tint, 0.2, 0.3);
  lathe(
    d,
    0,
    0,
    [
      [0.026, 0],
      [0.045, 0.012],
      [0.04, 0.03],
      [0.046, 0.05],
      [0.041, 0.07],
      [0.045, 0.088],
      [0.024, 0.1],
      [0.01, 0.094],
    ],
    10,
    { plain: true },
  );
}

/** Bags of seeds for everybody on narrow boards. They hang on the wall behind x = 0. */
export function packetWall(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.3);
      for (const way of [-1, 1]) slab(d, 0.055, 0.72, way * half, 0.055, 2.02, 0.013);
      d.use('beam', [0.9, 0.78, 0.6], 0.1, 0.4);
      panel(d, 0.008, 0.72, 1.86, -half, half);
      const rows = 5;
      for (let k = 0; k < rows; k++) {
        const y = 0.76 + k * 0.215;
        wood(d, k * 0.2);
        slab(d, 0.055, y - 0.016, 0, 0.05, y, half - 0.013);
        brass(d);
        d.tube(
          [
            [0.1, y + 0.045, -half + 0.012],
            [0.1, y + 0.045, half - 0.012],
          ],
          0.003,
          4,
        );
        const count = Math.floor((half * 2) / 0.125);
        for (let i = 0; i < count; i++) {
          if (rng.chance(0.1)) continue;
          const b = -half + ((i + 0.5) / count) * half * 2;
          packet(d.at(0.078, y, b, rng.range(-0.06, 0.06)), rng, 0.048, 0.15, 0.045);
        }
      }
      wood(d, 0.4);
      slab(d, 0.012, 1.87, 0, 0.012, 2.16, half + 0.02, 0, { bevel: 0.004 });
      slate(d);
      panel(d, 0.0255, 1.89, 2.14, -half, half);
      chalk(d);
      const lines = [
        ...writing(rng, -half + 0.1, 0.02, half * 1.5, 0.06),
        ...writing(rng, -half + 0.22, -0.08, half * 1.1, 0.04),
      ];
      strokes(d, { o: [0.0255, 2.015, 0], right: [0, 0, -1], up: [0, 1, 0] }, lines, 0.0045);
    },
  };
}
