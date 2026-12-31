import { orb, rope, slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { curve, face, lathe, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { circle, water } from './bath-pools.ts';
import { boulder, EVEN, LEMON, noise } from './bath-spring.ts';
import { basinBowl, candle, times } from './bath-things.ts';
import { shade } from './seeds-plants.ts';
import { dragonfly, frog, heron } from './study-animals.ts';
import { reedmace } from './study-marsh.ts';

/** The marsh comes into the house: a heron in the reeds, flat stones, mats and painted tiles. */

/** Heron among reeds in a small pool with a rim of stones. */
export function marsh(x: number, z: number, r: number, way: number): Piece {
  const level = 0.2;
  return {
    x,
    z,
    large: true,
    more: [
      { x: 0, z: 0, hx: r * 0.8, hz: r * 0.8, top: 1.2 },
      { x: 0, z: 0, turn: Math.PI / 4, hx: r * 0.8, hz: r * 0.8, top: 1.2 },
    ],
    glow: { y: 0.75, power: 0.9 },
    draw(d, rng) {
      const count = Math.round(r * 15);
      for (let k = 0; k < count; k++) {
        const a = (k / count) * TAU;
        const size = 0.13 + 0.07 * noise(k, 11);
        boulder(
          d,
          [Math.cos(a) * (r - 0.12), 0.1 + size * 0.3, Math.sin(a) * (r - 0.12)],
          [size * 1.05, size * 0.95, size * 1.15],
          k + 3,
          times([0.86, 0.82, 0.74], 0.8 + 0.4 * noise(k, 7)),
          9,
        );
      }
      const ring = circle(r - 0.1, 24);
      water(d, ring, 0, level, { ...EVEN, tint: [0.8, 1, 0.7] });
      heron(d.at(0.05, level - 0.02, 0.05, way));
      for (const [a, q, tall] of [
        [2.2, 0.62, 1.7],
        [2.9, 0.7, 1.45],
        [3.6, 0.55, 1.85],
        [4.3, 0.68, 1.5],
        [1.4, 0.72, 1.25],
      ] as const)
        reedmace(
          d,
          rng,
          Math.cos(way + a) * (r - 0.2) * q,
          level - 0.02,
          Math.sin(way + a) * (r - 0.2) * q,
          tall,
          { blades: 9, cobs: 2, spread: 0.12 },
        );
      const on = (a: number, y: number, turn = 0): Draft =>
        d.at(Math.cos(way + a) * (r - 0.12), y, Math.sin(way + a) * (r - 0.12), way + a + turn);
      frog(on(0.75, 0.24, 2.6), 1);
      frog(on(-0.6, 0.22, -2.4), 0.8, [0.34, 0.5, 0.12]);
      dragonfly(d.at(Math.cos(way + 1.1) * 0.35, 1.05, Math.sin(way + 1.1) * 0.35, 1), 0.12);
      for (const [a, tall] of [
        [0.1, 0.12],
        [0.22, 0.07],
        [-1.3, 0.1],
        [1.75, 0.13],
        [1.9, 0.08],
        [3.3, 0.12],
      ] as const)
        candle(d, Math.cos(way + a) * (r - 0.1), 0.21, Math.sin(way + a) * (r - 0.1), tall);
      // Leaves of water lilies
      for (const [a, q, size] of [
        [0.35, 0.55, 0.11],
        [-0.2, 0.62, 0.085],
        [-0.85, 0.5, 0.1],
      ] as const) {
        d.use('ceramic', [0.2, 0.44, 0.14], 0.1, 0.4);
        const [cx, cz] = [Math.cos(way + a) * r * q, Math.sin(way + a) * r * q];
        face(
          d,
          Array.from({ length: 13 }, (_, k): Vec3 => {
            const t = a - 0.25 - (k / 12) * (TAU - 0.5);
            return k === 12
              ? [cx, level + 0.006, cz]
              : [cx + Math.cos(t) * size, level + 0.006, cz + Math.sin(t) * size];
          }),
          0,
          1,
          0,
        );
      }
    },
  };
}

/** Flat stones in the floor, so that wet feet find their way. */
export function flags(spots: readonly (readonly [x: number, z: number, r: number])[]): Piece {
  return {
    x: 0,
    z: 0,
    draw(d, rng) {
      spots.forEach(([x, z, r], k) => {
        const n = 9;
        const tone = rng.range(0.85, 1.12);
        const edge = Array.from({ length: n }, (_, i): Vec2 => {
          const a = (-i / n) * TAU + rng.range(-0.12, 0.12);
          const q = r * rng.range(0.86, 1.08);
          return [x + Math.cos(a) * q, z + Math.sin(a) * q];
        });
        d.use('limestone', [0.94 * tone, 0.9 * tone, 0.8 * tone], 0.15, noise(k, 2));
        face(
          d,
          edge.map(([a, b]): Vec3 => [x + (a - x) * 0.96, 0.014, z + (b - z) * 0.96]),
          0,
          1,
          0,
        );
        for (let i = 0; i < n; i++) {
          const [a, b] = [edge[i]!, edge[(i + 1) % n]!];
          d.quad(
            [b[0], 0, b[1]],
            [a[0], 0, a[1]],
            [x + (a[0] - x) * 0.96, 0.014, z + (a[1] - z) * 0.96],
            [x + (b[0] - x) * 0.96, 0.014, z + (b[1] - z) * 0.96],
          );
        }
      });
    },
  };
}

/** Round mat of reeds with cushions around a slice of a trunk. Tea and lemons stand on it. */
export function circleOfRest(x: number, z: number, r: number): Piece {
  const seats = [0.5, 1.75, 3.0, 4.25, 5.5];
  return {
    x,
    z,
    solid: { hx: 0.27, hz: 0.27, top: 0.34 },
    more: seats.map((a) => ({
      x: Math.cos(a) * (r - 0.35),
      z: Math.sin(a) * (r - 0.35),
      turn: a,
      hx: 0.22,
      hz: 0.25,
      top: 0.17,
      walkable: true,
    })),
    draw(d, rng) {
      // The mat is wound from the middle, ring by ring.
      const rings = 9;
      for (let k = 0; k < rings; k++) {
        const tone = k % 3 === 1 ? 0.62 : rng.range(0.92, 1.08);
        d.use('fabric', [0.74 * tone, 0.6 * tone, 0.36 * tone], 0.15, 0.05);
        const [q0, q1] = [(k / rings) * r, ((k + 1) / rings) * r];
        lathe(
          d,
          0,
          0,
          [
            [q1, 0.002],
            [q1 - 0.008, 0.013],
            [q0 + 0.008, 0.013],
            [q0, 0.006],
          ],
          32,
          { plain: true },
        );
      }
      const tints: readonly Vec3[] = [
        [0.64, 0.5, 0.2],
        [0.4, 0.5, 0.34],
        [0.62, 0.3, 0.15],
        [0.84, 0.8, 0.68],
        [0.3, 0.42, 0.4],
      ];
      seats.forEach((a, k) => {
        const [cx, cz] = [Math.cos(a) * (r - 0.35), Math.sin(a) * (r - 0.35)];
        d.use('fabric', tints[k]!, 0.1, k % 2 ? 0.1 : 0.05);
        lathe(
          d,
          cx,
          cz,
          [
            [0.19, 0.014],
            [0.25, 0.05],
            [0.25, 0.11],
            [0.19, 0.155],
            [0.03, 0.165],
            [0, 0.15],
          ],
          16,
          { plain: true },
        );
      });
      d.use('beam', [0.62, 0.5, 0.38], 0.35, 0.3);
      const shape = (a: number): number => 1 + 0.04 * Math.sin(a * 3) + 0.03 * Math.sin(a * 5 + 1);
      lathe(
        d,
        0,
        0,
        [
          [0.3, 0.012],
          [0.27, 0.12],
          [0.28, 0.325],
        ],
        20,
        { shape },
      );
      d.use('beam', [1.1, 0.88, 0.64], 0.15, 0.5);
      lathe(
        d,
        0,
        0,
        [
          [0.28, 0.325],
          [0.272, 0.335],
          [0, 0.336],
        ],
        20,
        { shape },
      );
      const top = 0.336;
      d.use('ceramic', [0.3, 0.42, 0.36], 0.05, 0.3);
      const jug = d.at(-0.05, top, -0.06, 0.6);
      lathe(
        jug,
        0,
        0,
        [
          [0.055, 0],
          [0.085, 0.05],
          [0.075, 0.1],
          [0.04, 0.125],
          [0.012, 0.135],
          [0.014, 0.15],
          [0, 0.158],
        ],
        12,
        { plain: true },
      );
      jug.tube(
        [
          [0.07, 0.05, 0],
          [0.12, 0.08, 0],
          [0.14, 0.12, 0],
        ],
        (t) => 0.014 - 0.006 * t,
        6,
      );
      rope(d);
      jug.tube(
        curve(
          [
            [0, 0.12, -0.05],
            [0, 0.21, 0],
            [0, 0.12, 0.05],
          ],
          6,
        ),
        0.006,
        5,
      );
      for (const [a, b, tint] of [
        [0.14, 0.1, [0.62, 0.66, 0.5]],
        [0.16, -0.08, [0.5, 0.3, 0.18]],
        [-0.16, 0.12, [0.8, 0.76, 0.62]],
      ] as const) {
        d.use('ceramic', tint, 0.05, 0.3);
        basinBowl(d, a, top, b, 0.042, [0.42, 0.24, 0.08]);
      }
      candle(d, 0.02, top, 0.17, 0.08, 0.035);
      for (const [a, b] of [
        [0.03, -0.2],
        [0.1, -0.21],
        [0.07, -0.15],
      ] as const) {
        d.use('ceramic', shade(rng, LEMON, 0.1), 0.05, 0.3);
        orb(d, a, top + 0.032, b, 0.033, { tall: 1, sides: 8, rows: 5 });
      }
    },
  };
}

/** Lamp shade that is woven from reeds. */
export function reedLamp(room: Room, x: number, z: number, low: number, r: number): Piece {
  return {
    x,
    z,
    glow: { y: low - 0.1, power: 2 },
    draw(d) {
      const n = 18;
      const tall = r * 1.15;
      const at = (k: number, t: number, q = 1): Vec3 => {
        const a = (k / n) * TAU;
        const w = r * q * (0.2 + 0.8 * Math.sin((0.16 + (1 - t) * 0.74) * Math.PI) ** 0.7);
        return [Math.cos(a) * w, low + t * tall, Math.sin(a) * w];
      };
      d.use('plaster', [0.76, 0.58, 0.3], 0.1, 0.4);
      for (let k = 0; k < n; k++)
        d.tube(
          Array.from({ length: 6 }, (_, j) => at(k, j / 5)),
          0.006,
          4,
        );
      for (const t of [0, 0.22, 0.45, 0.68, 0.9, 1])
        d.tube(
          Array.from({ length: n + 1 }, (_, k) => at(k % n, t, 1.015)),
          t === 0 || t === 1 ? 0.01 : 0.006,
          4,
        );
      d.use('emissive', [1, 0.72, 0.38], 0, 1);
      orb(d, 0, low + tall * 0.55, 0, r * 0.3, { sides: 10, rows: 7 });
      d.use('fabric', [0.14, 0.12, 0.1], 0.1, 0.05);
      d.tube(
        [
          [0, low + tall * 0.7, 0],
          [0, room.height - 0.01, 0],
        ],
        0.006,
        5,
      );
    },
  };
}

/** Row of large glazed tiles: a lemon, chamomile, a frog in the reeds, and the heron at the window. */
export function storyTiles(x: number, y: number, z: number, turn: number): Piece {
  const size = 0.46;
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d, rng) {
      wood(d, 0.3);
      for (const b of [-0.02, size + 0.035])
        slab(d, 0.014, b - 0.014, 0, 0.014, b + 0.014, size * 2 + 0.07, 0, { bevel: 0.004 });
      for (const s of [-1, 1])
        slab(d, 0.014, -0.034, s * (size * 2 + 0.056), 0.014, size + 0.05, 0.014, 0, {
          bevel: 0.004,
        });
      const grounds: readonly Vec3[] = [
        [0.24, 0.44, 0.46],
        [0.16, 0.34, 0.24],
        [0.72, 0.72, 0.56],
        [0.8, 0.52, 0.26],
      ];
      grounds.forEach((ground, k) => {
        // u to the right and v up, both from the middle of the tile
        const middle = (k - 1.5) * (size + 0.012);
        const spot = (u: number, v: number, out: number): Vec3 => [
          0.012 + out * 0.001,
          size / 2 + v * size,
          -(middle + u * size),
        ];
        let layer = 1;
        const paint = (tint: Vec3, points: readonly Vec2[]): void => {
          d.use('ceramic', tint, 0.06, 0.3);
          face(
            d,
            points.map(([u, v]) => spot(u, v, layer)),
            1,
            0,
            0,
          );
          layer += 0.6;
        };
        const oval = (u: number, v: number, a: number, b: number, lean = 0, n = 14): Vec2[] =>
          Array.from({ length: n }, (_, i): Vec2 => {
            const t = (i / n) * TAU;
            const [p, q] = [Math.cos(t) * a, Math.sin(t) * b];
            return [
              u + p * Math.cos(lean) - q * Math.sin(lean),
              v + p * Math.sin(lean) + q * Math.cos(lean),
            ];
          });
        const leafOf = (u: number, v: number, long: number, wide: number, lean: number): Vec2[] => {
          const [c, s] = [Math.cos(lean), Math.sin(lean)];
          const on = (p: number, q: number): Vec2 => [u + p * c - q * s, v + p * s + q * c];
          return [
            on(0, 0),
            on(long * 0.25, -wide * 0.8),
            on(long * 0.55, -wide),
            on(long, 0),
            on(long * 0.55, wide),
            on(long * 0.25, wide * 0.8),
          ];
        };
        const blade = (u: number, v: number, tall: number, lean: number, tint: Vec3): void =>
          paint(tint, [
            [u - 0.012, v],
            [u + 0.012, v],
            [u + 0.01 + lean * 0.4, v + tall * 0.6],
            [u + lean, v + tall],
            [u - 0.01 + lean * 0.4, v + tall * 0.6],
          ]);
        paint(ground, [
          [-0.49, -0.49],
          [0.49, -0.49],
          [0.49, 0.49],
          [-0.49, 0.49],
        ]);
        const GREEN: Vec3 = [0.14, 0.36, 0.12];
        if (k === 0) {
          // Lemon on a twig, and one that is cut open
          for (const [u, v, a] of [
            [-0.1, 0.3, 2.6],
            [0, 0.32, 0.5],
            [0.1, 0.27, -0.3],
            [-0.2, 0.24, 3.5],
          ] as const)
            paint(shade(rng, GREEN, 0.2), leafOf(u, v, 0.27, 0.06, a));
          paint([0.78, 0.52, 0.06], oval(-0.08, 0.02, 0.17, 0.215, 0.2));
          paint(LEMON, oval(-0.09, 0.03, 0.15, 0.195, 0.2));
          paint([1, 0.9, 0.5], oval(-0.14, 0.1, 0.03, 0.06, 0.2, 8));
          paint(LEMON, oval(0.2, -0.24, 0.17, 0.17));
          paint([0.98, 0.95, 0.8], oval(0.2, -0.24, 0.15, 0.15));
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU;
            const at = (q: number, s: number): Vec2 => [
              0.2 + Math.cos(a + s) * q,
              -0.24 + Math.sin(a + s) * q,
            ];
            paint([0.97, 0.8, 0.26], [at(0.02, 0), at(0.13, -0.3), at(0.135, 0), at(0.13, 0.3)]);
          }
        } else if (k === 1) {
          for (const [u, v, r] of [
            [-0.18, 0.16, 0.16],
            [0.2, 0.25, 0.13],
            [0.12, -0.1, 0.17],
            [-0.24, -0.2, 0.11],
          ] as const) {
            blade(u * 0.9, -0.48, v + 0.48, u * 0.1, [0.42, 0.58, 0.24]);
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * TAU;
              paint(
                [0.97, 0.96, 0.9],
                leafOf(
                  u + Math.cos(a) * r * 0.25,
                  v + Math.sin(a) * r * 0.25,
                  r * 0.8,
                  r * 0.17,
                  a,
                ),
              );
            }
            paint([0.94, 0.66, 0.1], oval(u, v, r * 0.36, r * 0.36, 0, 10));
          }
        } else if (k === 2) {
          for (let i = 0; i < 9; i++)
            blade(
              -0.42 + i * 0.105,
              -0.3,
              rng.range(0.45, 0.74),
              rng.range(-0.08, 0.08),
              shade(rng, GREEN, 0.35),
            );
          for (const [u, v] of [
            [-0.3, 0.2],
            [0.08, 0.3],
            [0.33, 0.14],
          ] as const) {
            blade(u, -0.3, v + 0.34, 0, [0.4, 0.46, 0.18]);
            paint([0.34, 0.16, 0.06], oval(u, v, 0.03, 0.1, 0, 10));
          }
          paint(
            [0.16, 0.42, 0.46],
            [
              [-0.49, -0.49],
              [0.49, -0.49],
              [0.49, -0.25],
              [0.2, -0.27],
              [-0.1, -0.24],
              [-0.49, -0.27],
            ],
          );
          paint([0.2, 0.5, 0.12], oval(0, -0.2, 0.17, 0.115));
          paint([0.62, 0.74, 0.32], oval(0, -0.235, 0.1, 0.066));
          for (const s of [-1, 1]) {
            paint([0.16, 0.42, 0.1], oval(s * 0.17, -0.27, 0.085, 0.045, s * 0.5));
            paint([0.2, 0.5, 0.12], oval(s * 0.075, -0.1, 0.045, 0.045, 0, 10));
            paint([0.95, 0.8, 0.3], oval(s * 0.075, -0.095, 0.028, 0.028, 0, 10));
            paint([0.02, 0.02, 0.02], oval(s * 0.075, -0.095, 0.018, 0.01, 0, 8));
          }
        } else {
          // Outside in the cold: the heron and the moon
          paint([0.98, 0.9, 0.66], oval(0.24, 0.26, 0.12, 0.12));
          const grey: Vec3 = [0.36, 0.44, 0.5];
          for (const u of [-0.08, 0.02]) blade(u, -0.48, 0.4, 0.01, [0.2, 0.14, 0.08]);
          paint(grey, oval(-0.05, -0.02, 0.2, 0.105, 0.45));
          paint([0.2, 0.26, 0.32], leafOf(0.06, 0.05, -0.36, 0.07, 0.5));
          paint(
            [0.86, 0.86, 0.82],
            [
              [0.05, 0.02],
              [0.12, 0.0],
              [0.17, 0.12],
              [0.08, 0.2],
              [0.1, 0.27],
              [0.03, 0.28],
              [0.015, 0.19],
              [0.09, 0.11],
            ],
          );
          paint([0.86, 0.86, 0.82], oval(0.07, 0.29, 0.065, 0.042));
          paint(
            [0.9, 0.5, 0.1],
            [
              [0.12, 0.265],
              [0.34, 0.245],
              [0.13, 0.31],
            ],
          );
          paint([0.05, 0.07, 0.1], leafOf(0.06, 0.32, -0.2, 0.014, 0.05));
          paint([0.02, 0.02, 0.02], oval(0.09, 0.295, 0.011, 0.011, 0, 7));
        }
      });
    },
  };
}

/** Posts and braces of the house, which stand in front of the plaster of the back wall. */
export function posts(room: Room, spots: readonly number[], braced: readonly number[]): Piece {
  return {
    x: room.x0,
    z: 0,
    large: true,
    draw(d) {
      const top = room.height;
      spots.forEach((b, k) => {
        d.use('beam', [0.86, 0.7, 0.54], 0.15, (k * 0.31) % 1);
        slab(d, 0.025, 0, b, 0.03, top, 0.085, 0, { bevel: 0.008 });
        if (!braced.includes(k)) return;
        for (const s of [-1, 1])
          d.quad(
            [0.045, top - 0.7, b + (s > 0 ? 0.08 : -0.08)],
            [0.045, top - 0.55, b + (s > 0 ? 0.08 : -0.08)],
            [0.045, top - 0.02, b + s * 0.6],
            [0.045, top - 0.02, b + s * 0.76],
          );
      });
    },
  };
}

/** Mat of reeds on the wall, between two posts. */
export function wallMat(x: number, z: number, half: number, low: number, high: number): Piece {
  return {
    x,
    z,
    large: true,
    draw(d, rng) {
      const count = Math.round(half * 2 * 26);
      for (let k = 0; k < count; k++) {
        const b = half - ((k + 0.5) / count) * half * 2;
        const tone = rng.range(0.78, 1.12);
        const w = half / count;
        const end = high + rng.range(-0.025, 0.02);
        d.use('plaster', [0.7 * tone, 0.57 * tone, 0.33 * tone], 0.1, 0.4);
        // Every reed is a roof with two sides, as nobody sees it from behind.
        d.quad([0.036, low, b + w], [0.052, low, b], [0.052, end, b], [0.036, end, b + w]);
        d.quad([0.052, low, b], [0.036, low, b - w], [0.036, end, b - w], [0.052, end, b]);
      }
      rope(d);
      for (const y of [0.12, 0.42, 0.72, 0.94]) {
        const v = low + (high - low) * y;
        d.tube(
          [
            [0.054, v, half],
            [0.054, v, -half],
          ],
          0.007,
          4,
        );
      }
    },
  };
}
