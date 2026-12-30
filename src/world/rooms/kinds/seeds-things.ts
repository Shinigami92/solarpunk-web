import { rod, rope, rubber, slab, steel } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, disc, lathe, TAU } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { CREAM, PLAIN } from './seeds-store.ts';

/** Furniture that carries plants: boxes, steps, stands and a wheelbarrow. */

/** Long box of soil at a wall, with strings up to a rail. Its back stands at x = 0. */
export function trough(
  x: number,
  z: number,
  turn: number,
  half: number,
  rail: number,
  count: number,
  grow: (d: Draft, rng: Random, k: number) => void,
): Piece {
  const [deep, tall] = [0.44, 0.44];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2 + 0.02, z: 0, hx: deep / 2, hz: half, top: 0.6 }],
    draw(d, rng) {
      const middle = deep / 2 + 0.02;
      wood(d, 0.3);
      for (let k = 0; k < 3; k++)
        slab(d, deep + 0.005, 0.05 + k * 0.13, 0, 0.014, 0.172 + k * 0.13, half - 0.02, 0, {
          bevel: 0,
          shift: k,
        });
      for (const way of [-1, 1]) slab(d, middle, 0.04, way * (half - 0.02), deep / 2, tall, 0.02);
      slab(d, 0.035, 0.05, 0, 0.012, tall, half - 0.02, 0, PLAIN);
      wood(d, 0.7);
      slab(d, deep + 0.005, tall, 0, 0.035, tall + 0.025, half + 0.01);
      d.use('plaster', [0.16, 0.11, 0.07], 0.4, 0.3);
      d.quad(
        [0.04, tall - 0.05, -half + 0.03],
        [0.04, tall - 0.05, half - 0.03],
        [deep, tall - 0.05, half - 0.03],
        [deep, tall - 0.05, -half + 0.03],
      );
      brass(d);
      rod(d, [middle, rail, -half + 0.05], [middle, rail, half - 0.05], 0.011, 6);
      for (const b of [-half + 0.2, 0, half - 0.2])
        d.tube(
          [
            [0.005, rail - 0.12, b],
            [middle * 0.5, rail - 0.05, b],
            [middle, rail, b],
          ],
          0.008,
          5,
        );
      for (let k = 0; k < count; k++) {
        const b = -half + ((k + 0.5) / count) * half * 2;
        rope(d);
        d.tube(
          [
            [middle, tall - 0.05, b],
            [middle, rail, b],
          ],
          0.0022,
          3,
        );
        grow(d.at(middle, tall - 0.05, b, 0), rng, k);
        if (k % 2) continue;
        // Its name on a stick
        d.use('plaster', CREAM, 0.05, 0.3);
        slab(d, deep - 0.05, tall - 0.06, b + 0.13, 0.003, tall + 0.07, 0.018, 0, PLAIN);
      }
    },
  };
}

/** Steps for pots. The highest one stands at the wall behind x = 0. */
export function stairs(
  x: number,
  z: number,
  turn: number,
  half: number,
  fill: (d: Draft, rng: Random, step: number) => void,
): Piece {
  const [run, rise] = [0.23, 0.185];
  return {
    x,
    z,
    turn,
    large: true,
    more: [2, 1, 0].map((k) => ({
      x: run * (2.5 - k),
      z: 0,
      hx: run / 2,
      hz: half,
      top: rise * (k + 1),
    })),
    draw(d, rng) {
      for (let k = 0; k < 3; k++) {
        const [a, y] = [run * (2.5 - k), rise * (k + 1)];
        wood(d, k * 0.3 + 0.1);
        slab(d, a, y - 0.026, 0, run / 2 + 0.008, y, half, 0, { bevel: 0.007 });
        for (const way of [-1, 1])
          slab(d, a, 0, way * (half - 0.05), run / 2 - 0.01, y - 0.026, 0.014);
        fill(d.at(a, y, 0, 0), rng, k);
      }
    },
  };
}

/** Old ladder that hangs flat below the ceiling and carries herbs. */
export function dryingLadder(
  x: number,
  z: number,
  half: number,
  y: number,
  ceiling: number,
  hang: (d: Draft, rng: Random, k: number) => void,
): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      wood(d, 0.2);
      for (const a of [-0.2, 0.2])
        d.tube(
          [
            [a, y, -half],
            [a, y, half],
          ],
          0.019,
          6,
        );
      const rungs = 7;
      for (let k = 0; k < rungs; k++) {
        const b = -half + 0.12 + (k / (rungs - 1)) * (half * 2 - 0.24);
        wood(d, 0.5);
        d.tube(
          [
            [-0.2, y, b],
            [0.2, y, b],
          ],
          0.012,
          5,
        );
      }
      rope(d);
      for (const b of [-half + 0.2, half - 0.2])
        for (const a of [-0.2, 0.2])
          d.tube(
            [
              [a, y, b],
              [a * 0.8, ceiling, b],
            ],
            0.005,
            4,
          );
      for (let k = 0; k < rungs * 2; k++) {
        const row = k >> 1;
        const b = -half + 0.12 + (row / (rungs - 1)) * (half * 2 - 0.24);
        hang(d.at((k % 2 ? 0.1 : -0.1) + rng.range(-0.03, 0.03), y, b, rng.range(0, 6)), rng, k);
      }
    },
  };
}

/** Round stand with three floors of plants that people may take home. */
export function plantStand(
  x: number,
  z: number,
  grow: (d: Draft, rng: Random, floor: number, k: number) => void,
): Piece {
  const floors = [
    { y: 0.3, r: 0.66, on: 0.52, count: 9 },
    { y: 0.62, r: 0.43, on: 0.3, count: 6 },
    { y: 0.96, r: 0.2, on: 0, count: 1 },
  ];
  return {
    x,
    z,
    large: true,
    more: [0, 1, 2, 3]
      .map((k) => ({ x: 0, z: 0, turn: (k / 8) * TAU, hx: 0.66, hz: 0.28, top: 0.5 }))
      .concat([{ x: 0, z: 0, turn: 0, hx: 0.36, hz: 0.36, top: 1.1 }]),
    draw(d, rng) {
      brass(d);
      d.tube(
        [
          [0, 0, 0],
          [0, 0.94, 0],
        ],
        0.024,
        8,
      );
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        d.tube(
          curve(
            [
              [c * 0.6, 0, s * 0.6],
              [c * 0.56, 0.16, s * 0.56],
              [c * 0.38, 0.27, s * 0.38],
              [c * 0.02, 0.2, s * 0.02],
            ],
            7,
          ),
          0.012,
          5,
        );
      }
      floors.forEach(({ y, r, on, count }, floor) => {
        wood(d, floor * 0.3 + 0.2);
        lathe(
          d,
          0,
          0,
          [
            [0.02, y - 0.03],
            [r - 0.01, y - 0.028],
            [r, y - 0.02],
            [r, y + 0.012],
            [r - 0.014, y + 0.014],
            [r - 0.016, y],
          ],
          26,
          { plain: true },
        );
        disc(d, 0, y, 0, r - 0.014, 26);
        for (let k = 0; k < count; k++) {
          const a = (k / count) * TAU + floor * 0.3;
          grow(d.at(Math.cos(a) * on, y, Math.sin(a) * on, a), rng, floor, k);
        }
      });
    },
  };
}

/** Wheelbarrow with soil and a spade in it. Its wheel is in front. */
export function wheelbarrow(
  x: number,
  z: number,
  turn: number,
  grow: (d: Draft, rng: Random) => void,
): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.62, hz: 0.32, top: 0.6 },
    draw(d, rng) {
      const ring = (y: number, x0: number, x1: number, hz: number): Vec3[] => [
        [x1, y, hz],
        [x1, y, -hz],
        [x0, y, -hz],
        [x0, y, hz],
      ];
      const [low, high] = [ring(0.32, -0.26, 0.24, 0.19), ring(0.57, -0.4, 0.46, 0.3)];
      d.use('ceramic', [0.24, 0.42, 0.36], 0.2, 0.3);
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4;
        d.quad(low[k]!, low[next]!, high[next]!, high[k]!);
        d.quad(low[next]!, low[k]!, high[k]!, high[next]!);
      }
      d.tube([...high, high[0]!], 0.011, 5);
      steel(d);
      const [hub, r] = [[0.56, 0.19] as const, 0.17];
      for (const way of [-1, 1]) {
        // One bar runs from the hub below the tub to the grip.
        const bar: Vec3[] = [
          [hub[0], hub[1], way * 0.055],
          [0.2, 0.3, way * 0.17],
          [-0.35, 0.42, way * 0.22],
          [-0.62, 0.56, way * 0.24],
          [-0.76, 0.57, way * 0.24],
        ];
        d.tube(bar, 0.014, 6);
        d.tube(
          [
            [-0.22, 0.39, way * 0.21],
            [-0.3, 0.012, way * 0.23],
            [-0.18, 0.012, way * 0.23],
            [-0.05, 0.35, way * 0.19],
          ],
          0.011,
          5,
        );
      }
      wood(d, 0.2);
      for (const way of [-1, 1])
        rod(d, [-0.64, 0.56, way * 0.24], [-0.78, 0.571, way * 0.24], 0.02, 7);
      rubber(d);
      d.tube(
        Array.from({ length: 17 }, (_, k): Vec3 => {
          const a = ((k % 16) / 16) * TAU;
          return [hub[0] + Math.cos(a) * r, hub[1] + Math.sin(a) * r, 0];
        }),
        0.024,
        6,
      );
      steel(d);
      rod(d, [hub[0], hub[1], -0.06], [hub[0], hub[1], 0.06], 0.02, 7);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI + 0.3;
        const [c, up] = [Math.cos(a) * r, Math.sin(a) * r];
        d.tube(
          [
            [hub[0] - c, hub[1] - up, 0],
            [hub[0] + c, hub[1] + up, 0],
          ],
          0.007,
          4,
        );
      }
      d.use('plaster', [0.14, 0.1, 0.07], 0.4, 0.3);
      d.quad([-0.35, 0.5, -0.265], [-0.35, 0.5, 0.265], [0.41, 0.5, 0.265], [0.41, 0.5, -0.265]);
      lathe(
        d,
        0.12,
        0,
        [
          [0.25, 0.501],
          [0.17, 0.56],
          [0.07, 0.605],
          [0, 0.61],
        ],
        12,
        { plain: true, shape: (a) => 1 + 0.08 * Math.sin(a * 3) },
      );
      wood(d, 0.8);
      rod(d, [0.2, 0.52, 0.08], [-0.12, 1.18, 0.2], 0.015, 7);
      rod(d, [-0.12, 1.18, 0.13], [-0.12, 1.18, 0.27], 0.015, 7);
      grow(d.at(-0.2, 0.5, 0, 0), rng);
    },
  };
}
