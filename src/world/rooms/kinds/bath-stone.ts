import { orb, rod, slab, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, disc, face, lathe, pole, TAU } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { BLUE, GOLD, pattern, SEA, STONE, WHITE } from './bath-hall.ts';
import {
  around,
  circle,
  foam,
  LEVEL,
  RIM,
  rounded,
  roundPool,
  tileBand,
  water,
} from './bath-pools.ts';
import { basinBowl, copper, lantern, LINEN, times } from './bath-things.ts';
import { clay } from './seeds-plants.ts';
import { reedmace } from './study-marsh.ts';

/** Around the great pool at the canals: loungers, basins, pipes, reeds and a place for tea. */

/** Three loungers of warm stone, covered with tiles. Whoever lies there looks to the pool. */
export function loungers(x: number, z: number, turn: number, count: number): Piece {
  const pitch = 0.92;
  const half = 0.36;
  // Line of a body that rests: heels, knees, seat, shoulders, head
  const line: readonly Vec2[] = [
    [1.86, 0.03],
    [1.84, 0.34],
    [1.78, 0.38],
    [1.45, 0.45],
    [1.18, 0.5],
    [0.98, 0.44],
    [0.8, 0.37],
    [0.62, 0.39],
    [0.44, 0.56],
    [0.28, 0.76],
    [0.16, 0.92],
    [0.08, 0.96],
    [0.02, 0.95],
  ];
  const at = (k: number): number => (k - (count - 1) / 2) * pitch;
  return {
    x,
    z,
    turn,
    large: true,
    more: Array.from({ length: count }, (_, k) => at(k)).flatMap((b) => [
      { x: 1.1, z: b, hx: 0.76, hz: half, top: 0.45, walkable: true },
      { x: 0.18, z: b, hx: 0.18, hz: half, top: 0.9 },
    ]),
    draw(d, rng) {
      for (let k = 0; k < count; k++) {
        const b = at(k);
        const lane = 6;
        for (let j = 0; j < line.length - 1; j++) {
          const [p, q] = [line[j]!, line[j + 1]!];
          const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const parts = Math.max(1, Math.round(long / 0.13));
          for (let i = 0; i < parts; i++)
            for (let s = 0; s < lane; s++) {
              const [t0, t1] = [(i + 0.03) / parts, (i + 0.97) / parts];
              const [s0, s1] = [
                half - ((s + 0.035) / lane) * half * 2,
                half - ((s + 0.965) / lane) * half * 2,
              ];
              const side = s === 0 || s === lane - 1;
              d.use(
                'ceramic',
                times(
                  side ? SEA : (i + j + s) % 7 === 0 ? [0.86, 0.72, 0.42] : [0.9, 0.86, 0.76],
                  rng.range(0.9, 1.08),
                ),
                0.05,
                0.3,
              );
              const on = (t: number): Vec2 => [
                p[0] + (q[0] - p[0]) * t,
                p[1] + (q[1] - p[1]) * t + 0.003,
              ];
              const [u, v] = [on(t0), on(t1)];
              d.quad(
                [u[0], u[1], b + s0],
                [u[0], u[1], b + s1],
                [v[0], v[1], b + s1],
                [v[0], v[1], b + s0],
                0.5,
                1.5,
              );
            }
        }
        d.use('plaster', [0.6, 0.57, 0.5], 0.1, 0.4);
        for (let j = 0; j < line.length - 1; j++) {
          const [p, q] = [line[j]!, line[j + 1]!];
          d.quad(
            [p[0], p[1], b + half],
            [p[0], p[1], b - half],
            [q[0], q[1], b - half],
            [q[0], q[1], b + half],
          );
        }
        d.use('limestone', STONE, 0.1, 0.3);
        for (const side of [-1, 1])
          face(
            d,
            [...line, [0.02, 0], [1.86, 0]].map(([a, y]): Vec3 => [a!, y!, b + side * half]),
            0,
            0,
            side,
          );
        // A roll for the neck
        d.use('fabric', k % 2 ? [0.3, 0.5, 0.62] : LINEN, 0.1, k % 2 ? 0.1 : 0.05);
        d.tube(
          [
            [0.3, 0.8, b - 0.26],
            [0.3, 0.8, b - 0.22],
            [0.3, 0.8, b + 0.22],
            [0.3, 0.8, b + 0.26],
          ],
          (t) => (t === 0 || t === 1 ? 0.03 : 0.062),
          9,
        );
      }
    },
  };
}

/** Basin of stone at a wall with a tap, a stool and bowls to pour the water over the hands. */
export function washPlace(x: number, z: number, turn: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.24, hz: 0.3, top: 0.74 },
    more: [{ x: 0.5, z: 0.52, hx: 0.16, hz: 0.16, top: 0.34, walkable: true }],
    draw(outer, rng) {
      const d = outer.at(-0.24, 0, 0, 0);
      d.use('limestone', STONE, 0.1, 0.3);
      slab(d, 0.22, 0, 0, 0.16, 0.5, 0.17, 0, { bevel: 0.03 });
      lathe(
        d,
        0.25,
        0,
        [
          [0.16, 0.48],
          [0.26, 0.56],
          [0.29, 0.7],
          [0.3, 0.74],
          [0.26, 0.74],
          [0.235, 0.66],
        ],
        20,
      );
      d.use('window', [0.86, 1, 0.98], 0, 8 + 1.2, 0.5);
      disc(d, 0.25, 0.69, 0, 0.245, 20);
      // Fan of tiles behind the tap
      for (let r = 0; r < 4; r++)
        for (let k = 0; k < 8; k++) {
          const p = (a: number, q: number): Vec3 => [0.036, 0.8 + Math.sin(a) * q, Math.cos(a) * q];
          const [a0, a1] = [((k + 0.04) / 8) * Math.PI, ((k + 0.96) / 8) * Math.PI];
          const [q0, q1] = [r * 0.135 + 0.012, (r + 1) * 0.135];
          d.use(
            'ceramic',
            times([tint, WHITE, SEA, BLUE][(r + (k % 2)) % 4]!, rng.range(0.9, 1.08)),
            0.05,
            0.3,
          );
          d.quad(p(a1, q0), p(a1, q1), p(a0, q1), p(a0, q0), 0.5, 1.5);
        }
      brass(d);
      d.tube(
        curve(
          [
            [0, 0.98, 0],
            [0.14, 1, 0],
            [0.2, 0.95, 0],
            [0.2, 0.9, 0],
          ],
          6,
        ),
        0.016,
        8,
      );
      for (const b of [-0.1, 0.1]) {
        rod(d, [0, 0.98, b], [0.05, 0.98, b], 0.012, 6);
        for (const a of [0, Math.PI / 2])
          rod(
            d,
            [0.05, 0.98 + Math.cos(a) * 0.035, b + Math.sin(a) * 0.035],
            [0.05, 0.98 - Math.cos(a) * 0.035, b - Math.sin(a) * 0.035],
            0.006,
            5,
          );
      }
      d.use('ceramic', [0.72, 0.88, 0.9], 0, 0.3);
      d.tube(
        [
          [0.2, 0.9, 0],
          [0.202, 0.8, 0],
          [0.204, 0.69, 0],
        ],
        (t) => 0.009 - 0.003 * t,
        5,
      );
      copper(d);
      basinBowl(d, 0.48, 0.74, -0.16, 0.085);
      // Stool with a bowl on it
      wood(d, 0.5);
      slab(d, 0.74, 0.3, 0.52, 0.16, 0.335, 0.13, 0.2, { bevel: 0.01 });
      for (const s of [-1, 1])
        slab(d, 0.74 + s * 0.11, 0, 0.52 + s * 0.022, 0.014, 0.3, 0.11, 0.2, { bevel: 0 });
      copper(d);
      basinBowl(d, 0.74, 0.335, 0.52, 0.12);
    },
  };
}

/** Copper pipes from the bakeries and workshops of the street, with a wheel to turn them on. */
export function warmPipes(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.14, hz: half, top: 2.3 },
    draw(outer, _rng) {
      const d = outer.at(-0.14, 0, 0, 0);
      const levels = [1.52, 1.72, 1.92];
      levels.forEach((y, k) => {
        copper(d);
        const o = 0.09;
        const down = half - 0.12 - k * 0.13;
        pole(
          d,
          curve(
            [
              [o, y, -half],
              [o, y, 0],
              [o, y, down - 0.12],
              [o, y - 0.05, down - 0.02],
              [o, y - 0.2, down],
              [o, 0.6, down],
              [o, 0, down],
            ],
            16,
          ),
          0.03,
          8,
        );
        brass(d);
        for (const b of [-half * 0.55, half * 0.25]) {
          for (const s of [-1, 1]) lathe2(d, o, y, b + s * 0.035, 0.042, 0.016);
          slab(d, o / 2, y - 0.012, b, o / 2, y + 0.012, 0.012, 0, { bevel: 0 });
        }
      });
      // Wheels that turn the warmth on, painted like the shops it comes from
      const paints: readonly Vec3[] = [[0.86, 0.32, 0.2], GOLD, SEA];
      levels.forEach((y, k) => {
        const b = -half * 0.18 + (k - 1) * 0.02;
        brass(d);
        rod(d, [0.1, y, b], [0.17, y, b], 0.01, 6);
        d.use('iron', times(paints[k]!, 1.6), 0.15, 0.4);
        const rim = Array.from({ length: 13 }, (_, i): Vec3 => {
          const a = ((i % 12) / 12) * TAU;
          return [0.17, y + Math.sin(a) * 0.066, b + Math.cos(a) * 0.066];
        });
        d.tube(rim, 0.009, 5);
        for (const a of [0.3, 0.3 + TAU / 3, 0.3 + (TAU * 2) / 3])
          rod(d, [0.17, y, b], [0.17, y + Math.sin(a) * 0.062, b + Math.cos(a) * 0.062], 0.006, 4);
      });
      // Enamel signs: a loaf, a gear and a cup
      const signs: readonly (readonly (readonly Vec2[])[])[] = [
        [
          [
            [-0.05, -0.02],
            [-0.05, 0.012],
            [-0.03, 0.034],
            [0.03, 0.034],
            [0.05, 0.012],
            [0.05, -0.02],
            [-0.05, -0.02],
          ],
          [
            [-0.02, 0.005],
            [-0.01, 0.03],
          ],
          [
            [0.01, 0.005],
            [0.02, 0.03],
          ],
        ],
        [
          Array.from({ length: 25 }, (_, i): Vec2 => {
            const a = (i / 24) * TAU;
            const q = i % 4 < 2 ? 0.044 : 0.032;
            return [Math.cos(a) * q, Math.sin(a) * q];
          }),
          Array.from({ length: 9 }, (_, i): Vec2 => [
            Math.cos((i / 8) * TAU) * 0.013,
            Math.sin((i / 8) * TAU) * 0.013,
          ]),
        ],
        [
          [
            [-0.035, 0.025],
            [-0.028, -0.03],
            [0.02, -0.03],
            [0.027, 0.025],
            [-0.035, 0.025],
          ],
          [
            [0.026, 0.012],
            [0.048, 0.008],
            [0.044, -0.014],
            [0.023, -0.014],
          ],
        ],
      ];
      levels.forEach((y, k) => {
        const b = half * 0.55 - k * 0.13 - 0.22;
        const high = y + 0.01;
        d.use('ceramic', WHITE, 0.05, 0.3);
        slab(d, 0.128, high - 0.055, b, 0.006, high + 0.055, 0.075, 0, { bevel: 0.004 });
        d.use('plaster', times(paints[k]!, 0.7), 0, 0.4);
        strokes(d, { o: [0.1345, high, b], right: [0, 0, -1], up: [0, 1, 0] }, signs[k]!, 0.0035);
      });
    },
  };
}

/** Short ring around a pipe that runs along z. */
function lathe2(d: Draft, x: number, y: number, z: number, r: number, long: number): void {
  d.tube(
    [
      [x, y, z - long / 2],
      [x, y, z - long / 2 + 0.001],
      [x, y, z + long / 2 - 0.001],
      [x, y, z + long / 2],
    ],
    (t) => (t === 0 || t === 1 ? r * 0.6 : r),
    10,
  );
}

/** Trough with reeds at the window. They clean the water before it goes back into the canal. */
export function reedTrough(x: number, z: number, turn: number, half: number): Piece {
  const [hx, top] = [0.34, 0.42];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz: half, top: 0.9 },
    draw(d, rng) {
      const ring = rounded(hx, half, 0.12, 3);
      d.use('plaster', [0.62, 0.6, 0.54], 0.1, 0.4);
      around(d, ring, [
        [-0.012, 0],
        [-0.012, top - 0.04],
      ]);
      tileBand(d, ring, -0.012, [0.01, top - 0.045], 0.125, pattern);
      d.use('limestone', STONE, 0.1, 0.3);
      around(d, ring, [
        [-0.01, top - 0.045],
        [0.02, top - 0.04],
        [0.02, top - 0.008],
        [0.01, top],
        [-0.07, top],
        [-0.075, top - 0.08],
      ]);
      water(d, ring, 0.075, top - 0.07, { r: 6, x: 2, tint: [0.5, 0.72, 0.5], rows: 2 });
      const count = Math.round(half * 4.4);
      for (let k = 0; k < count; k++) {
        const b = -half + 0.16 + ((k + 0.5) / count) * (half * 2 - 0.32);
        const tall = rng.range(0.9, 1.5);
        reedmace(d, rng, rng.range(-0.1, 0.08), top - 0.1, b, tall, {
          blades: 9,
          cobs: k % 3 === 0 ? 2 : k % 3 === 1 ? 1 : 0,
          spread: 0.1,
        });
      }
      for (let k = 0; k < half * 8; k++) {
        const tone = rng.range(0.75, 1.15);
        d.use('plaster', [0.5 * tone, 0.5 * tone, 0.46 * tone], 0.1, 0.4);
        orb(
          d,
          rng.range(-0.18, 0.18),
          top - 0.075,
          rng.range(-half + 0.2, half - 0.2),
          rng.range(0.03, 0.065),
          { tall: 0.6, sides: 7, rows: 4 },
        );
      }
    },
  };
}

/** When who comes here: the sun rises with a cane, at noon there is one cup, at night a heart. */
export const hours = (): (readonly Vec2[])[] => {
  const ring = (x: number, y: number, r: number, from = 0, to = TAU, n = 16): Vec2[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / n;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r];
    });
  const rays = (x: number, y: number, from: number, to: number, n: number): Vec2[][] =>
    Array.from({ length: n }, (_, k) => {
      const a = from + ((to - from) * (k + 0.5)) / n;
      return [
        [x + Math.cos(a) * 0.07, y + Math.sin(a) * 0.07],
        [x + Math.cos(a) * 0.1, y + Math.sin(a) * 0.1],
      ];
    });
  const row = 0.2;
  return [
    ring(-0.16, row - 0.035, 0.05, 0, Math.PI, 9),
    [
      [-0.27, row - 0.035],
      [-0.05, row - 0.035],
    ],
    ...rays(-0.16, row - 0.035, 0.1, Math.PI - 0.1, 5),
    [
      [0.12, row - 0.07],
      [0.12, row + 0.06],
      [0.135, row + 0.085],
      [0.165, row + 0.085],
      [0.18, row + 0.06],
    ],
    ring(-0.16, 0, 0.045),
    ...rays(-0.16, 0, 0, TAU, 8),
    [
      [0.09, 0.03],
      [0.1, -0.045],
      [0.17, -0.045],
      [0.18, 0.03],
      [0.09, 0.03],
    ],
    [
      [0.178, 0.015],
      [0.21, 0.01],
      [0.205, -0.02],
      [0.173, -0.022],
    ],
    [
      ...ring(-0.16, -row, 0.06, 0.9, TAU - 0.9, 12),
      ...ring(-0.115, -row, 0.052, TAU - 1.9, 1.9, 10),
    ],
    [
      [0.135, -row - 0.055],
      [0.075, -row + 0.01],
      [0.085, -row + 0.045],
      [0.115, -row + 0.05],
      [0.135, -row + 0.025],
      [0.155, -row + 0.05],
      [0.185, -row + 0.045],
      [0.195, -row + 0.01],
      [0.135, -row - 0.055],
    ],
  ];
};

/** Small round pool in which the water bubbles, with a step on one side. */
export function bubblePool(x: number, z: number, r: number, way: number): Piece {
  const wide = 0.3;
  const [sx, sz] = [Math.cos(way) * (r + 0.19), Math.sin(way) * (r + 0.19)];
  return {
    x,
    z,
    large: true,
    more: [
      ...roundPool(r, wide),
      { x: sx, z: sz, turn: way, hx: 0.19, hz: 0.5, top: 0.215, walkable: true },
    ],
    steam: { y: LEVEL, over: r * 0.7, wide: 0.9, tall: 1.1 },
    draw(d, rng) {
      const ring = circle(r, 36);
      d.use('plaster', [0.62, 0.6, 0.54], 0.1, 0.4);
      around(d, ring, [
        [-0.012, 0],
        [-0.012, RIM - 0.06],
      ]);
      tileBand(d, ring, -0.012, [0.012, RIM - 0.065], 0.125, (i, j) => {
        const k = (i + j) % 4;
        return k === 0 ? GOLD : k === 2 ? SEA : WHITE;
      });
      d.use('limestone', STONE, 0.1, 0.3);
      around(d, ring, [
        [-0.012, RIM - 0.065],
        [0.03, RIM - 0.055],
        [0.035, RIM - 0.015],
        [0.018, RIM],
        [-wide + 0.015, RIM],
        [-wide, RIM - 0.015],
        [-wide, LEVEL - 0.02],
      ]);
      water(d, ring, wide - 0.004, LEVEL, { r: r - wide, tint: [0.9, 1.02, 0.9] });
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4;
        const q = (r - wide - 0.16) * Math.sqrt((k + 0.4) / 9);
        foam(d, rng, LEVEL, 4, (t) => [Math.cos(a) * q + t * 0.05, Math.sin(a) * q], 0.032);
      }
      d.use('limestone', STONE, 0.1, 0.3);
      slab(d, sx, 0, sz, 0.19, 0.215, 0.5, way, { bevel: 0.02 });
    },
  };
}

/** Star of tiles in the floor, on the way from the door to the water. */
export function floorStar(x: number, z: number, r: number): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      const rings = 9;
      const w = r / rings;
      for (let j = 0; j < rings; j++) {
        const count = j === 0 ? 8 : Math.max(16, Math.round((j * TAU) / 16) * 16);
        for (let k = 0; k < count; k++) {
          const [a0, a1] = [((k + 0.05) / count) * TAU, ((k + 0.95) / count) * TAU];
          const [q0, q1] = [j * w + 0.006, (j + 1) * w];
          // Eight points, the longer ones between shorter ones
          const beam = ((((k + 0.5) / count) * 8) % 1) - 0.5;
          const odd = Math.floor(((k + 0.5) / count) * 8) % 2;
          const reach = (1 - Math.abs(beam) * 2) * (odd ? 6.6 : 8.4);
          const tint =
            j === rings - 1
              ? k % 2
                ? BLUE
                : WHITE
              : j < reach
                ? odd
                  ? SEA
                  : beam > 0
                    ? BLUE
                    : [0.1, 0.3, 0.56]
                : j < 2
                  ? GOLD
                  : [0.86, 0.82, 0.72];
          d.use('ceramic', times(tint as Vec3, rng.range(0.88, 1.1)), 0.08, 0.3);
          const p = (a: number, q: number): Vec3 => [Math.cos(a) * q, 0.005, Math.sin(a) * q];
          d.quad(p(a1, q0), p(a1, q1), p(a0, q1), p(a0, q0), 0.5, 1.5);
        }
      }
    },
  };
}

/** Lanterns of coloured glass that hang close together. Their places count from the middle. */
export function lanterns(
  x: number,
  z: number,
  top: number,
  hung: readonly (readonly [x: number, z: number, y: number, size: number, tint: Vec3])[],
  power = 2,
): Piece {
  const low = Math.min(...hung.map(([, , y]) => y));
  return {
    x,
    z,
    glow: { y: low - 0.05, power },
    draw(d) {
      for (const [a, b, y, size, tint] of hung)
        lantern(d, a, y, b, size, tint, top - y - 0.315 * size);
    },
  };
}

/** Plant in a glazed pot on the floor. */
export function planted(
  x: number,
  z: number,
  r: number,
  tall: number,
  glaze: Vec3,
  grow: (d: Draft, rng: Random) => void,
): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: r * 0.95, hz: r * 0.95, top: 0.9 },
    draw(d, rng) {
      clay(d, r, tall, glaze);
      grow(d.at(0, tall * 0.88, 0, 0), rng);
    },
  };
}

/** Low table with a round tray of copper, a pot of mint tea and small glasses. */
export function teaTray(x: number, z: number, tint: Vec3): Piece {
  return {
    x,
    z,
    solid: { hx: 0.3, hz: 0.3, top: 0.42 },
    draw(d) {
      wood(d, 0.4);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        rod(
          d,
          [Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27],
          [Math.cos(a + 0.7) * 0.25, 0.385, Math.sin(a + 0.7) * 0.25],
          0.014,
          5,
        );
      }
      copper(d);
      lathe(
        d,
        0,
        0,
        [
          [0.3, 0.38],
          [0.36, 0.395],
          [0.365, 0.42],
          [0.355, 0.42],
          [0.34, 0.4],
          [0, 0.4],
        ],
        26,
        { plain: true },
      );
      brass(d);
      const own = d.at(-0.06, 0.4, 0.05, 0.7);
      lathe(
        own,
        0,
        0,
        [
          [0.05, 0],
          [0.085, 0.045],
          [0.075, 0.1],
          [0.04, 0.13],
          [0.045, 0.14],
          [0.02, 0.18],
          [0.008, 0.2],
          [0, 0.215],
        ],
        12,
        { plain: true },
      );
      own.tube(
        [
          [0.07, 0.05, 0],
          [0.13, 0.09, 0],
          [0.15, 0.15, 0],
        ],
        (t) => 0.015 - 0.007 * t,
        6,
      );
      own.tube(
        curve(
          [
            [-0.055, 0.12, 0],
            [-0.13, 0.13, 0],
            [-0.13, 0.05, 0],
            [-0.08, 0.035, 0],
          ],
          6,
        ),
        0.007,
        5,
      );
      for (const [a, b] of [
        [0.15, 0.1],
        [0.19, -0.05],
        [0.04, -0.18],
        [-0.16, -0.14],
      ] as const) {
        d.use('ceramic', tint, 0.05, 0.3);
        lathe(
          d,
          a,
          b,
          [
            [0.022, 0.4],
            [0.02, 0.43],
            [0.03, 0.48],
            [0.026, 0.48],
            [0, 0.462],
          ],
          9,
          { plain: true },
        );
      }
      d.use('fabric', LINEN, 0.1, 0.05);
      slab(d, -0.2, 0.4, -0.02, 0.05, 0.415, 0.07, 0.4, { bevel: 0.006 });
    },
  };
}
