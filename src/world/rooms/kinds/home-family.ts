import { orb, rod, rope, slab, strokes } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { curve, face } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { floorCushion } from './home-cloth.ts';
import { drawn } from './home-drawings.ts';
import { fairyLights } from './home-shelf.ts';
import {
  cloth,
  CORAL,
  CREAM,
  LEAF,
  matt,
  openBook,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
} from './home-things.ts';
import { hanging, INK, scribble, sheet } from './study-paper.ts';
import { teddy } from './workshop-goods.ts';
import { mug, UP } from './workshop-things.ts';

/** Low seat, as children need it. */
export const childStool = (x: number, z: number, tint: Vec3): Piece => ({
  x,
  z,
  solid: { hx: 0.13, hz: 0.13, top: 0.31, walkable: true },
  draw(d) {
    matt(d, tint);
    slab(d, 0, 0.28, 0, 0.14, 0.31, 0.14, 0, { bevel: 0.012 });
    wood(d, 0.4);
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        rod(d, [a * 0.13, 0, b * 0.13], [a * 0.095, 0.285, b * 0.095], 0.013, 5);
  },
});

/** Chair for the smallest one, with a tray. */
export function highChair(d: Draft): void {
  matt(d, SUN);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      rod(d, [a * 0.18, 0, b * 0.18], [a * 0.13, 0.95 - (a > 0 ? 0.2 : 0), b * 0.14], 0.014, 5);
  slab(d, 0, 0.5, 0, 0.14, 0.525, 0.14, 0, { bevel: 0.006 });
  for (const h of [0.66, 0.78, 0.9]) rod(d, [-0.14, h, -0.14], [-0.14, h, 0.14], 0.01, 5);
  for (const b of [-1, 1]) rod(d, [-0.13, 0.735, b * 0.15], [0.2, 0.735, b * 0.15], 0.011, 5);
  slab(d, 0.2, 0.735, 0, 0.09, 0.75, 0.17, 0, { bevel: 0.006 });
  mug(d, 0.21, 0.75, 0.08, CORAL);
  cloth(d, SKY);
  slab(d, 0, 0.525, 0, 0.12, 0.55, 0.12, 0, { bevel: 0.01 });
}

/** Blankets over a broomstick and two poles. Light shines through the gap in front. */
export function tent(x: number, z: number, turn: number): Piece {
  const [long, wide, tall] = [0.92, 0.84, 1.42];
  const dyes: readonly (readonly Vec3[])[] = [
    [CORAL, [0.88, 0.76, 0.52], TEAL],
    [SKY, SUN, PLUM],
  ];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: long, hz: wide - 0.06, top: 1.2 },
    glow: { x: 0.55, y: 0.6, power: 1.9 },
    draw(d, rng) {
      wood(d, 0.3);
      rod(d, [-long - 0.03, tall, 0], [long + 0.06, tall, 0], 0.016, 6);
      for (const a of [-long + 0.04, long - 0.04])
        for (const s of [-1, 1])
          rod(d, [a, 0, s * wide * 0.97], [a, tall + 0.09, -s * 0.05], 0.016, 6);
      for (const [n, s] of [-1, 1].entries())
        for (let k = 0; k < 3; k++) {
          const [a0, a1] = [-long + k * 0.6 - 0.03, -long + (k + 1) * 0.6 + 0.07];
          const tint = dyes[n]![k]!;
          const hem = rng.range(0, 0.07);
          const lift = 0.012 + (k % 2) * 0.012;
          const striped = (k + n) % 2 === 0;
          d.sheet(
            5,
            6,
            0.012,
            (i, j, p) => {
              const u = i / 5;
              const t = j / 6;
              const a = s > 0 ? a0 + (a1 - a0) * u : a1 + (a0 - a1) * u;
              const slack = 0.05 * Math.sin(Math.PI * t) * (0.6 + 0.4 * Math.sin(u * 6 + k));
              p[0] = a + 0.02 * Math.sin(t * 5 + k);
              p[1] = Math.max(0.012, tall + 0.014 - (tall - hem) * t - slack * 0.6);
              p[2] = s * ((wide + 0.03) * t + lift - slack);
              p[3] = u * 0.7;
              p[4] = t * 1.5;
            },
            () => cloth(d, tint, striped),
            () => cloth(d, shade(tint, 0.75), striped),
          );
        }
      // One flap hangs half closed, and the other one is thrown back.
      d.sheet(
        4,
        5,
        0.01,
        (i, j, p) => {
          const [u, t] = [i / 4, j / 5];
          p[0] = long + 0.02 + 0.03 * Math.sin(u * 7 + t * 2);
          p[1] = Math.max(0.012, tall - 0.02 - (tall - 0.03) * t);
          p[2] = -t * wide * (0.32 + 0.66 * u) + 0.01;
          p[3] = u * 0.5;
          p[4] = t * 1.4;
        },
        () => cloth(d, [0.86, 0.72, 0.5]),
        () => cloth(d, [0.62, 0.5, 0.34]),
      );
      cloth(d, [0.6, 0.28, 0.2]);
      slab(d, 0, 0, 0, long, 0.03, wide - 0.06, 0, { bevel: 0.012 });
      floorCushion(d, 0.45, 0.03, 0.4, 0.2, SUN, 0.4);
      floorCushion(d, 0.15, 0.03, 0.1, 0.22, TEAL, 1, true);
      floorCushion(d, -0.35, 0.03, -0.2, 0.24, CORAL, 2);
      teddy(d, 0.4, 0.16, 0.38, 0.2);
      openBook(d, 0.62, 0.032, 0.12, 2.6, PLUM);
      fairyLights(
        d,
        [
          [long + 0.02, 0.62, 0.5],
          [long + 0.04, tall - 0.06, 0.02],
          [long + 0.04, 0.5, -0.6],
        ],
        0.13,
        0.04,
      );
      // Nobody gets in without the password.
      const sign = hanging(long + 0.075, 1.06, -0.24, 0.12);
      sheet(d, sign, 0.24, 0.19, [0.93, 0.88, 0.72]);
      matt(d, INK);
      strokes(
        d,
        sign,
        [
          ...scribble(rng, -0.09, 0.03, 0.18, 0.03),
          [
            [-0.02, -0.02],
            [0.01, 0],
            [0.03, -0.02],
            [0.005, -0.045],
            [0.005, -0.06],
          ],
          [
            [0.005, -0.072],
            [0.007, -0.078],
          ],
        ],
        0.0035,
      );
    },
  };
}

/** Marks with dates on a board by the door, for each birthday of each child, and of Ada long ago. */
export function heights(x: number, z: number): Piece {
  return {
    x,
    z,
    turn: Math.PI,
    draw(d, rng) {
      matt(d, [0.9, 0.84, 0.68]);
      slab(d, 0.008, 0.14, 0, 0.008, 1.92, 0.085, 0, { bevel: 0.003 });
      const board = { o: [0.017, 0, 0] as Vec3, right: [0, 0, -1] as Vec3, up: UP };
      const marks = (
        tint: Vec3,
        first: number,
        last: number,
        count: number,
        side: number,
      ): void => {
        matt(d, tint);
        for (let k = 0; k < count; k++) {
          // Children grow more slowly as they get older.
          const y = first + (last - first) * (k / (count - 1)) ** 0.8;
          strokes(
            d,
            board,
            [
              [
                [side * 0.012, y],
                [side * 0.062, y + 0.002],
              ],
              ...scribble(rng, side > 0 ? 0.02 : -0.07, y + 0.008, 0.05, 0.012),
            ],
            0.0022,
          );
        }
      };
      marks(CORAL, 0.76, 1.24, 6, 1);
      marks(TEAL, 0.78, 1.02, 4, -1);
      marks([0.36, 0.3, 0.26], 1.1, 1.66, 9, -1);
      matt(d, LEAF);
      orb(d, 0.02, 1.84, 0, 0.016, { sides: 6, rows: 4 });
    },
  };
}

/**
 * A tree that the family has painted on the wall above the bench. Every drawing hangs from one of
 * its branches, and each birthday adds a few leaves.
 */
export function paintedTree(x: number, z: number): Piece {
  const limbs: readonly (readonly [points: readonly Vec2[], w0: number, w1: number])[] = [
    [
      [
        [0.05, 0.96],
        [-0.02, 1.3],
        [0.05, 1.7],
        [0, 2.1],
        [0.08, 2.6],
      ],
      0.13,
      0.03,
    ],
    [
      [
        [0, 1.45],
        [-0.45, 1.7],
        [-0.95, 1.78],
        [-1.55, 2.02],
      ],
      0.06,
      0.015,
    ],
    [
      [
        [0.03, 1.62],
        [0.5, 1.84],
        [1.05, 1.86],
        [1.6, 2.08],
      ],
      0.055,
      0.015,
    ],
    [
      [
        [0, 2.05],
        [-0.35, 2.36],
        [-0.9, 2.5],
      ],
      0.04,
      0.012,
    ],
    [
      [
        [0.03, 2.1],
        [0.4, 2.42],
        [0.95, 2.56],
      ],
      0.04,
      0.012,
    ],
    [
      [
        [-0.95, 1.78],
        [-1.3, 1.6],
        [-1.62, 1.6],
      ],
      0.025,
      0.01,
    ],
    [
      [
        [1.05, 1.86],
        [1.35, 1.66],
        [1.7, 1.66],
      ],
      0.025,
      0.01,
    ],
  ];
  return {
    x,
    z,
    draw(d, rng) {
      const greens: readonly Vec3[] = [LEAF, [0.42, 0.56, 0.18], [0.16, 0.36, 0.26], SUN, CORAL];
      const paintedLeaf = (a: number, b: number, size: number, lean: number): void => {
        matt(d, shade(rng.pick(greens), rng.range(0.85, 1.15)));
        const [c, s] = [Math.cos(lean), Math.sin(lean)];
        const out = rng.range(0.006, 0.009);
        const outline = [
          [0, 0],
          [0.4, 0.3],
          [0.75, 0.24],
          [1, 0],
          [0.75, -0.24],
          [0.4, -0.3],
        ] as const;
        face(
          d,
          outline.map(([u, v]): Vec3 => [
            out,
            b + (u * s + v * c) * size,
            -a - (u * c - v * s) * size,
          ]),
          1,
          0,
          0,
        );
      };
      for (const [n, [points, w0, w1]] of limbs.entries()) {
        const line = curve(
          points.map(([a, b]): Vec3 => [0, b, -a]),
          12,
        );
        const last = line.length - 1;
        matt(d, [0.4, 0.25, 0.15]);
        d.grid(1, last, false, (i, j, p) => {
          const [q, r] = [line[Math.max(0, j - 1)]!, line[Math.min(last, j + 1)]!];
          const l = Math.hypot(r[1] - q[1], r[2] - q[2]) || 1;
          const w = (w0 + ((w1 - w0) * j) / last) * (i ? 1 : -1);
          p.set([
            0.004 + n * 0.0002,
            line[j]![1] + ((r[2] - q[2]) / l) * w,
            line[j]![2] - ((r[1] - q[1]) / l) * w,
          ]);
          p[3] = i;
          p[4] = j * 0.1;
        });
        for (let k = n === 0 ? 24 : 6; k < 34; k++) {
          const at = line[Math.min(last, Math.round((k / 34) * last))]!;
          paintedLeaf(
            -at[2] + rng.range(-0.16, 0.16),
            at[1] + rng.range(-0.13, 0.16),
            rng.range(0.09, 0.15),
            rng.range(0, 6.3),
          );
        }
      }
      for (const [motif, a, b, wide] of [
        ['hero', -0.62, 1.42, 0.46],
        ['tram', -1.32, 1.3, 0.42],
        ['family', 0.6, 1.5, 0.5],
        ['kite', 1.26, 1.34, 0.42],
        ['lily', -0.45, 2.04, 0.4],
        ['boat', 0.5, 2.14, 0.38],
        ['cat', 1.2, 2.3, 0.34],
        ['rainbow', -1.2, 2.28, 0.36],
      ] as const) {
        drawn(
          d,
          hanging(0.013, b, -a, rng.range(-0.07, 0.07)),
          motif,
          wide,
          rng.pick<Vec3>([CREAM, CREAM, [0.86, 0.8, 0.62]]),
        );
        matt(d, rng.pick([CORAL, SUN, TEAL]));
        orb(d, 0.02, b + wide * 0.34, -a, 0.011, { sides: 6, rows: 4 });
      }
    },
  };
}

/** Board on two ropes from a beam. Nobody is too old for it. */
export function swing(x: number, z: number, height: number): Piece {
  return {
    x,
    z,
    turn: 0.25,
    solid: { hx: 0.1, hz: 0.25, bottom: 0.4, top: 0.46, walkable: true },
    draw(d) {
      const top = height - 0.05;
      wood(d, 0.4);
      slab(d, 0, 0.42, 0, 0.1, 0.45, 0.25, 0, { bevel: 0.008 });
      rope(d);
      for (const s of [-1, 1]) {
        d.tube(
          [
            [0, 0.42, s * 0.2],
            [0.004, 1.6, s * 0.2],
            [0, top, s * 0.2],
          ],
          0.011,
          5,
        );
        orb(d, 0, 0.405, s * 0.2, 0.022, { sides: 6, rows: 4 });
      }
    },
  };
}
