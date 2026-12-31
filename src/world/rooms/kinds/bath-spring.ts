import { orb, rope, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, lathe, TAU } from '../../street/shapes.ts';
import { hash, type Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import {
  around,
  circle,
  floating,
  foam,
  LEVEL,
  overflow,
  RIM,
  ripple,
  roundPool,
  water,
  type Ring,
} from './bath-pools.ts';
import { basinBowl, candle, times } from './bath-things.ts';
import { chip, fern, shade } from './seeds-plants.ts';
import { frog } from './study-animals.ts';
import { reedmace } from './study-marsh.ts';
import { posed } from './workshop-things.ts';

/** The bath in the wetlands: a warm spring between rocks and reeds, a tub of peat, and lemons. */

const ROCK: Vec3 = [0.8, 0.78, 0.72];
export const LEMON: Vec3 = [0.95, 0.74, 0.12];
/** A floor of even tiles without the springs of the squares, for any outline. */
export const EVEN = { r: 30, x: -10.8 } as const;
/** Moor water: dark and clear like tea. */
export const PEAT: Vec3 = [1.9, 0.3, 0.1];

/** Always the same number between 0 and 1. */
export const noise = (a: number, b: number): number => hash(a, b) / 2 ** 32;

/** Boulder with dents. No two of them have the same shape. */
export function boulder(
  d: Draft,
  [x, y, z]: Vec3,
  [rx, ry, rz]: Vec3,
  seed: number,
  tint: Vec3 = ROCK,
  sides = 12,
): void {
  const rows = Math.max(4, Math.round(sides * 0.6));
  const turn = seed * 2.1;
  d.use('rock', tint, 0.35, noise(seed, 3), 0.95);
  d.grid(sides, rows, true, (i, j, p) => {
    const a = (-(i % sides) / sides) * TAU;
    const b = (j / rows - 0.5) * Math.PI;
    const n: Vec3 = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
    // Waves in three directions give it faces instead of a round belly.
    const q =
      0.93 +
      0.09 * Math.sin(n[0] * 3.1 + turn) +
      0.08 * Math.sin(n[2] * 3.7 + turn * 1.7) +
      0.06 * Math.sin(n[1] * 4.3 + n[0] * 2 + turn * 0.6) +
      0.03 * Math.sin(n[0] * 9 + n[2] * 7 + turn);
    p[0] = x + n[0] * rx * q;
    p[1] = y + n[1] * ry * q;
    p[2] = z + n[2] * rz * q;
    p[3] = (i / sides) * TAU * Math.max(rx, rz);
    p[4] = (j / rows) * Math.PI * ry;
    p[5] = 0.62 + 0.38 * Math.max(0, n[1] * 0.7 + 0.5);
  });
}

/** Rim of flat stones, each a little different, on a wall of round ones. */
function stoneRim(d: Draft, rng: Random, ring: Ring, wide: number): void {
  const n = ring.length;
  d.use('plaster', [0.2, 0.19, 0.16], 0.1, 0.4);
  around(d, ring, [
    [-0.05, 0],
    [-0.05, RIM - 0.05],
  ]);
  for (let row = 0; row < 3; row++) {
    const count = Math.round(n * 0.92);
    for (let k = 0; k < count; k++) {
      const at = ((k + (row % 2) / 2 + rng.range(-0.12, 0.12)) / count) * n;
      const e = ring[Math.floor(at + n) % n]!;
      const f = ring[(Math.floor(at + n) + 1) % n]!;
      const t = at - Math.floor(at);
      const tone = rng.range(0.72, 1.12);
      const pitch = Math.hypot(e.x - f.x, e.z - f.z) * (n / count);
      const own = d.at(e.x + (f.x - e.x) * t, 0, e.z + (f.z - e.z) * t, Math.atan2(e.nz, e.nx));
      own.use('rock', [0.86 * tone, 0.82 * tone, 0.74 * tone], 0.3, rng.next(), 0.9);
      const [hz, hy] = [pitch * rng.range(0.44, 0.53), rng.range(0.066, 0.078)];
      posed(
        own,
        [-0.05, 0.068 + row * 0.128, 0],
        [1, 0, 0],
        [0, 1, 0],
        (stone) => {
          stone.use('rock', [0.86 * tone, 0.82 * tone, 0.74 * tone], 0.3, k * 0.13, 0.9);
          stone.grid(8, 4, true, (i, j, p) => {
            const a = (-(i % 8) / 8) * TAU;
            const b = (j / 4 - 0.5) * Math.PI;
            p.set([
              Math.cos(b) * Math.cos(a) * 0.8,
              Math.sin(b) * hy * 10,
              Math.cos(b) * Math.sin(a) * hz * 10,
              i * 0.05,
              j * 0.05,
            ]);
          });
        },
        0.1,
      );
    }
  }
  // Slabs on top, two steps of the outline long
  for (let k = 0; k < n; k += 2) {
    const [a, m, b] = [ring[k]!, ring[(k + 1) % n]!, ring[(k + 2) % n]!];
    const tone = rng.range(0.85, 1.1);
    d.use('limestone', [1 * tone, 0.94 * tone, 0.82 * tone], 0.15, rng.next());
    const top = RIM + rng.range(-0.012, 0);
    const out = rng.range(0.03, 0.065);
    const inner = -wide + rng.range(-0.02, 0.02);
    const spot = (e: typeof a, o: number, y: number, s = 0): Vec3 => [
      e.x + e.nx * o + e.nz * s,
      y,
      e.z + e.nz * o - e.nx * s,
    ];
    const gap = 0.012;
    const line = (o: number, y: number): [Vec3, Vec3, Vec3] => [
      spot(a, o, y, gap),
      spot(m, o, y),
      spot(b, o, y, -gap),
    ];
    const low = top - 0.07;
    const rows = [
      line(out - 0.012, low),
      line(out, low + 0.02),
      line(out, top - 0.012),
      line(out - 0.014, top),
      line(inner + 0.014, top),
      line(inner, top - 0.012),
      line(inner, low - 0.06),
    ];
    for (let j = 0; j < rows.length - 1; j++)
      for (let i = 0; i < 2; i++)
        d.quad(rows[j]![i]!, rows[j]![i + 1]!, rows[j + 1]![i + 1]!, rows[j + 1]![i]!);
    for (const [end, turn] of [
      [0, false],
      [2, true],
    ] as const) {
      const side = [rows[0]![end]!, rows[2]![end]!, rows[3]![end]!, rows[4]![end]!, rows[6]![end]!];
      const e = end ? b : a;
      face(d, turn ? side : side.toReversed(), e.nz * (end ? 1 : -1), 0, -e.nx * (end ? 1 : -1));
    }
  }
}

/** Bowl of rock that is full of water, on its way down. */
function pan(d: Draft, [x, y, z]: Vec3, r: number, seed: number): void {
  boulder(d, [x, y - 0.25, z], [r * 1.12, 0.22, r * 1.18], seed, times(ROCK, 0.95), 14);
  d.use('rock', times(ROCK, 1.05), 0.3, 0.4);
  const shape = (a: number): number => 1 + 0.06 * Math.sin(a * 3 + seed) + 0.04 * Math.sin(a * 5);
  lathe(
    d,
    x,
    z,
    [
      [r * 1.02, y - 0.06],
      [r * 1.06, y + 0.01],
      [r * 0.98, y + 0.045],
      [r * 0.86, y + 0.035],
      [r * 0.82, y - 0.01],
    ],
    18,
    { shape },
  );
  water(d.at(x, 0, z, 0), circle(r * 0.86, 18, shape), 0, y + 0.018, {
    ...EVEN,
    tint: [0.8, 1, 0.8],
    rows: 2,
  });
}

/** The spring: it comes out between the rocks at the wall and runs over two bowls into the pool. */
export function spring(x: number, z: number, wall: number): Piece {
  const r = 1.92;
  const wide = 0.36;
  const back = wall - x;
  const ring = circle(r, 40, (a) => 1 + 0.035 * Math.sin(a * 2 + 1) + 0.025 * Math.sin(a * 3 + 2));
  return {
    x,
    z,
    large: true,
    more: [
      ...roundPool(r - 0.02, wide),
      { x: back + 0.55, z: 0, hx: 0.55, hz: 1.12, top: 1.7 },
      { x: back + 1.15, z: 0.05, hx: 0.42, hz: 0.75, top: 1.0 },
    ],
    glow: { x: back + 1.5, y: 2.1, power: 1.5 },
    steam: { y: LEVEL, over: 1.4, wide: 1.4, tall: 1.7 },
    draw(d, rng) {
      stoneRim(d, rng, ring, wide);
      water(d, ring, wide - 0.03, LEVEL, { r: 1.75, tint: [0.72, 0.98, 0.76] });
      for (const [k, [a, y, b, rx, ry, rz]] of (
        [
          [0.42, 0.35, -0.72, 0.52, 0.5, 0.5],
          [0.36, 0.4, 0.74, 0.46, 0.56, 0.48],
          [0.3, 0.95, -0.38, 0.42, 0.5, 0.46],
          [0.28, 1.1, 0.42, 0.38, 0.52, 0.42],
          [0.24, 1.5, -0.02, 0.3, 0.3, 0.42],
          [0.62, 0.42, 0, 0.55, 0.5, 0.6],
          [1.05, 0.24, -0.6, 0.34, 0.3, 0.32],
          [1.1, 0.2, 0.68, 0.3, 0.26, 0.3],
          [0.2, 0.3, 1.2, 0.3, 0.32, 0.3],
          [0.2, 0.25, -1.22, 0.28, 0.3, 0.32],
        ] as const
      ).entries())
        boulder(
          d,
          [back + a, y, b],
          [rx, ry, rz],
          k + 1,
          times(ROCK, 0.85 + 0.3 * noise(k, 5)),
          14,
        );
      const [upper, lower] = [[back + 0.72, 1.22, 0.02] as Vec3, [back + 1.18, 0.82, 0.06] as Vec3];
      pan(d, upper, 0.3, 21);
      pan(d, lower, 0.42, 34);
      // Out of the dark between two rocks
      overflow(d, rng, [back + 0.52, 1.5, 0.01], 0.085, 1.24, { reach: 0.13, strands: 7 });
      foam(d, rng, 1.238, 7, (t) => [back + 0.67, -0.07 + t * 0.16], 0.035);
      overflow(d, rng, [upper[0] + 0.25, 1.243, 0.03], 0.17, 0.84, { reach: 0.12, strands: 13 });
      foam(d, rng, 0.838, 10, (t) => [upper[0] + 0.39, -0.14 + t * 0.34], 0.04);
      overflow(d, rng, [lower[0] + 0.36, 0.843, 0.07], 0.24, LEVEL, { reach: 0.13, strands: 17 });
      foam(d, rng, LEVEL, 20, (t) => [lower[0] + 0.52, -0.2 + t * 0.54], 0.05);
      for (const q of [0.3, 0.46, 0.66])
        ripple(d, lower[0] + 0.56, LEVEL, 0.07, q, [0.42, 0.66, 0.56]);

      // Ferns in the gaps, and candles on every ledge
      for (const [a, y, b, size] of [
        [0.7, 0.86, -0.62, 0.59],
        [0.62, 0.95, 0.72, 0.62],
        [0.36, 1.72, 0.16, 0.62],
        [0.95, 0.45, 0.98, 0.59],
        [0.4, 1.4, -0.62, 0.59],
        [0.9, 0.42, -1.0, 0.59],
      ] as const)
        fern(d.at(back + a, y, b, 0), rng, size);
      for (const [a, y, b, tall] of [
        [0.52, 1.4, 0.55, 0.1],
        [0.55, 1.34, -0.42, 0.08],
        [1.12, 0.52, -0.62, 0.12],
        [1.18, 0.44, 0.72, 0.09],
        [1.25, 0.46, 0.55, 0.06],
        [0.3, 0.6, 1.24, 0.12],
        [0.28, 0.53, -1.26, 0.1],
      ] as const)
        candle(d, back + a, y, b, tall);
      for (const [a, b] of [
        [0.35, 0.13],
        [0.42, 0.07],
        [2.6, 0.1],
        [4.45, 0.12],
        [4.52, 0.07],
        [5.3, 0.1],
      ] as const)
        candle(d, Math.cos(a) * (r - 0.1), RIM - 0.01, Math.sin(a) * (r - 0.1), b);
      frog(d.at(Math.cos(1.1) * (r - 0.2), RIM, Math.sin(1.1) * (r - 0.2), 1.1 + Math.PI), 0.85);
      frog(d.at(lower[0] + 0.1, 0.875, 0.42, 0.6), 0.7, [0.34, 0.5, 0.12]);
      // Slices of lemon and flowers of chamomile on the water
      floating(
        d,
        rng,
        LEVEL,
        22,
        () => {
          const a = rng.range(-1.7, 1.7);
          const q = rng.range(0.5, r - wide - 0.12);
          return [Math.cos(a) * q, Math.sin(a) * q];
        },
        0.028,
        [0.96, 0.95, 0.9],
        [0.95, 0.68, 0.1],
      );
    },
  };
}

/** Round tub of staves with moor water, and a low step in front of it. */
export function peatTub(x: number, z: number, r: number, way: number): Piece {
  const wide = 0.26;
  const [sx, sz] = [Math.cos(way) * (r + 0.2), Math.sin(way) * (r + 0.2)];
  return {
    x,
    z,
    large: true,
    more: [
      ...roundPool(r, wide),
      { x: sx, z: sz, turn: way, hx: 0.2, hz: 0.5, top: 0.215, walkable: true },
    ],
    steam: { y: LEVEL, over: r * 0.7, wide: 0.9, tall: 1.1 },
    draw(d, rng) {
      const n = 32;
      const ring = circle(r, n);
      wood(d, 0.35);
      lathe(
        d,
        0,
        0,
        [
          [r - 0.07, 0],
          [r - 0.03, 0.16],
          [r - 0.02, RIM - 0.045],
        ],
        n * 2,
        { shape: (a) => 1 + (Math.round((a / TAU) * n * 2) % 2 ? 0.004 : -0.004) },
      );
      around(d, ring, [
        [-0.02, RIM - 0.05],
        [0.012, RIM - 0.045],
        [0.014, RIM - 0.012],
        [0, RIM],
        [-wide + 0.012, RIM],
        [-wide, RIM - 0.012],
        [-wide, LEVEL - 0.02],
      ]);
      brass(d);
      for (const [y, q] of [
        [0.09, r - 0.036],
        [0.32, r - 0.016],
      ] as const)
        lathe(
          d,
          0,
          0,
          [
            [q, y],
            [q + 0.008, y + 0.004],
            [q + 0.012, y + 0.036],
            [q + 0.004, y + 0.04],
          ],
          n,
          { plain: true },
        );
      water(d, ring, wide - 0.004, LEVEL, { ...EVEN, tint: PEAT });
      floating(
        d,
        rng,
        LEVEL,
        46,
        () => {
          const a = rng.range(0, TAU);
          const q = Math.sqrt(rng.next()) * (r - wide - 0.06);
          return [Math.cos(a) * q, Math.sin(a) * q];
        },
        0.03,
        [0.96, 0.95, 0.9],
        [0.95, 0.68, 0.1],
      );
      wood(d, 0.6);
      slab(d, sx, 0.17, sz, 0.2, 0.215, 0.5, way, { bevel: 0.008 });
      const [c, s] = [Math.cos(way), Math.sin(way)];
      for (const b of [-0.4, 0.4])
        slab(d, sx - s * b, 0, sz + c * b, 0.17, 0.17, 0.02, way, { bevel: 0 });
      // A bowl of peat, a scoop and candles stand ready on the rim.
      const at = (a: number): readonly [number, number] => [
        Math.cos(way + a) * (r - 0.12),
        Math.sin(way + a) * (r - 0.12),
      ];
      wood(d, 0.2);
      const [bx, bz] = at(0.95);
      basinBowl(d, bx, RIM, bz, 0.11, [0.1, 0.06, 0.035]);
      for (const [a, tall] of [
        [-1.0, 0.12],
        [-1.09, 0.07],
        [2.2, 0.1],
        [3.1, 0.13],
        [3.2, 0.08],
      ] as const) {
        const [cx, cz] = at(a);
        candle(d, cx, RIM, cz, tall);
      }
    },
  };
}

/** Bed of reeds in a hollow log, with candles between the blades. */
export function reedBed(x: number, z: number, turn: number, half: number, tall: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.27, hz: half, top: 1.1 },
    glow: { x: 0.2, y: 0.95, power: 0.9 },
    draw(d, rng) {
      const n = 12;
      const r = 0.27;
      d.use('beam', [0.62, 0.5, 0.38], 0.35, 0.3);
      // The lower half of a trunk
      const at = (i: number, b: number, q = r): Vec3 => {
        const a = Math.PI + (i / n) * Math.PI;
        return [-Math.cos(a) * q, r * 1.25 + Math.sin(a) * q * 1.25, b];
      };
      d.grid(n, 4, false, (i, j, p) => {
        const b = half - (j / 4) * half * 2;
        const [a, y] = at(i, b, r * (1 + 0.03 * Math.sin(j * 2 + i)));
        p.set([-a, y, -b, i * 0.07, j * 0.4]);
      });
      d.use('beam', [1, 0.8, 0.58], 0.2, 0.5);
      for (const side of [-1, 1])
        face(
          d,
          Array.from({ length: n + 1 }, (_, i) => at(i, side * half)),
          0,
          0,
          side,
        );
      const top = r * 1.25;
      d.use('planter', [0.5, 0.5, 0.36], 0.4, 0.3);
      d.quad([-r, top, -half], [-r, top, half], [r, top, half], [r, top, -half]);
      const count = Math.round(half * 5);
      for (let k = 0; k < count; k++) {
        const b = -half + 0.16 + ((k + 0.5) / count) * (half * 2 - 0.32);
        reedmace(d, rng, -0.1 + rng.range(-0.04, 0.05), top - 0.02, b, tall * rng.range(0.72, 1), {
          blades: 9,
          cobs: (k * 2) % 3,
          spread: 0.1,
        });
      }
      for (let k = 0; k < count + 1; k++)
        candle(
          d,
          0.14 + 0.05 * (k % 2),
          top - 0.01,
          -half + 0.12 + (k / count) * (half * 2 - 0.24),
          0.1 + 0.09 * noise(k, 9),
          0.024,
        );
    },
  };
}

/** Bed under the roof with lemons. The warm steam from the pools rises into its leaves. */
export function lemonBed(
  room: Room,
  x: number,
  z: number,
  turn: number,
  half: number,
  y = 2.36,
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      const hx = 0.2;
      wood(d, 0.3);
      for (const s of [-1, 1]) {
        slab(d, s * hx, y, 0, 0.012, y + 0.19, half, 0, { bevel: 0.004, shift: s });
        slab(d, 0, y, s * half, hx + 0.012, y + 0.19, 0.012, 0, { bevel: 0.004 });
      }
      slab(d, 0, y - 0.004, 0, hx, y + 0.02, half, 0, { bevel: 0 });
      d.use('planter', [0.5, 0.5, 0.36], 0.4, 0.3);
      d.quad(
        [-hx, y + 0.17, -half],
        [-hx, y + 0.17, half],
        [hx, y + 0.17, half],
        [hx, y + 0.17, -half],
      );
      rope(d);
      for (const b of [-half * 0.82, half * 0.82])
        for (const s of [-1, 1])
          d.tube(
            [
              [s * (hx + 0.014), y + 0.02, b],
              [s * (hx + 0.016), y + 0.2, b],
              [0, room.height - 0.12, b],
            ],
            0.008,
            4,
          );
      const roof = room.height - 0.05;
      const trees = Math.max(2, Math.round(half * 2.2));
      for (let k = 0; k < trees; k++) {
        const b = -half + ((k + 0.5) / trees) * half * 2;
        for (let i = 0; i < 6; i++) {
          const a = i * 2.4 + k;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          const droop = i % 2 === 0;
          const end: Vec3 = droop
            ? [c * rng.range(0.34, 0.46), y + rng.range(-0.16, 0.12), b + s * 0.42]
            : [c * 0.26, Math.min(roof, y + rng.range(0.5, 0.66)), b + s * 0.3];
          const line = curve([[0, y + 0.16, b], [c * 0.2, y + 0.42, b + s * 0.18], end], 4);
          d.use('plaster', [0.42, 0.36, 0.24], 0.3, 0.3);
          d.tube(line, (t) => 0.011 * (1 - t) + 0.003, 4);
          for (let q = 0; q < 15; q++) {
            const t = 0.25 + (q / 15) * 0.8;
            const f = Math.min(3.999, t * 4);
            const [p, w] = [line[Math.floor(f)]!, line[Math.min(4, Math.floor(f) + 1)]!];
            const u = f - Math.floor(f);
            const spot: Vec3 = [
              p[0] + (w[0] - p[0]) * u,
              Math.min(roof, p[1] + (w[1] - p[1]) * u),
              p[2] + (w[2] - p[2]) * u,
            ];
            chip(d, shade(rng, [0.17, 0.42, 0.1], 0.3), {
              at: spot,
              angle: a + rng.range(-1.6, 1.6),
              long: rng.range(0.11, 0.16),
              wide: rng.range(0.05, 0.07),
              lift: rng.range(-0.7, 0.25),
              bend: 0.9,
            });
          }
          if (i % 2 && k % 2) continue;
          const [ex, ey, ez] = line[droop ? 4 : 2]!;
          d.use('ceramic', shade(rng, LEMON, 0.1), 0.05, 0.3);
          orb(d, ex, ey - 0.07, ez, 0.036, {
            tall: 1.3,
            sides: 8,
            rows: 6,
            shape: (t) => (t > 0.12 && t < 0.88 ? 1 : 0.75),
          });
        }
      }
    },
  };
}
