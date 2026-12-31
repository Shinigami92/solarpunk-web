import { chalk, orb, rod, slab, slate, steel, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU, curve, hoop } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { balance } from './herbs-stills.ts';
import { CREAM, candle, cloth, flat, glaze, lie, matt, mix } from './home-things.ts';
import { tag } from './workshop-goods.ts';
import { teapot } from './workshop-machines.ts';
import { UP, cut, onWall, shift } from './workshop-things.ts';
import { toolWall } from './workshop-tools.ts';
import { swan } from './glass-fire.ts';
import { dye } from './swap-clothes.ts';
import { hat } from './swap-fitting.ts';
import { navy } from './swap-goods.ts';
import { shoe } from './swap-small.ts';

/** Tools to lend, the counter, and the trades of this morning. */

/** Outline of an electric drill whose bit points to the right. */
const DRILL: readonly Vec2[] = (
  [
    [-0.115, 0.02],
    [-0.1, 0.075],
    [0.075, 0.08],
    [0.1, 0.066],
    [0.1, 0.018],
    [0.03, 0.012],
    [0.0, -0.06],
    [-0.012, -0.13],
    [-0.075, -0.13],
    [-0.066, -0.05],
    [-0.1, 0.0],
  ] as Vec2[]
).toReversed();

const BIT: readonly Vec2[] = [
  [0.1, 0.03],
  [0.135, 0.034],
  [0.145, 0.043],
  [0.235, 0.045],
  [0.235, 0.053],
  [0.145, 0.055],
  [0.135, 0.064],
  [0.1, 0.068],
];

/** Wall with tools for everybody. Each one has its shadow, so that it comes back. */
export function lendWall(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: 0.24, z: 0, hx: 0.24, hz: 2.45, top: 0.74 }],
    glow: { x: 1.1, y: 2.3, power: 1.3 },
    draw(d, rng) {
      toolWall(d.at(0, 0, 0.45, 0), rng, [1, 0, 2], 1.02, 2.36);
      // The drill has a board for itself.
      const b = -2.42;
      d.use('plaster', [0.86, 0.3, 0.1], 0.05, 0.3);
      slab(d, 0.012, 1.02, b, 0.012, 2.36, 0.4, 0, flat);
      wood(d, 0.4);
      for (const y of [1.02, 2.36]) slab(d, 0.018, y - 0.022, b, 0.018, y + 0.022, 0.42);
      for (const s of [-1, 1]) slab(d, 0.018, 1.04, b + s * 0.4, 0.018, 2.34, 0.017);
      const board = onWall(0.024, 1.78, b + 0.06);
      const big = (line: readonly Vec2[], by: number): Vec2[] =>
        line.map(([u, v]) => [u * by, v * by]);
      matt(d, [0.98, 0.9, 0.7]);
      cut(d, shift(board, 0, 0), big(DRILL, 1.42), 0.003);
      cut(d, shift(board, 0, 0), big(BIT, 1.42), 0.003);
      glaze(d, [0.06, 0.36, 0.42]);
      cut(d, shift(board, 0, 0, 0.004), big(DRILL, 1.25), 0.075, { bevel: 0.016 });
      steel(d);
      cut(d, shift(board, 0, 0, 0.03), big(BIT, 1.25), 0.024, { bevel: 0.005 });
      matt(d, [0.05, 0.05, 0.06]);
      cut(
        d,
        shift(board, -0.052, -0.165, 0.002),
        [
          [-0.06, -0.03],
          [0.06, -0.03],
          [0.06, 0.03],
          [-0.06, 0.03],
        ],
        0.085,
        { bevel: 0.01 },
      );
      // One hole, and an arrow: out, and back
      cut(
        d,
        shift(board, 0.05, 0.36),
        Array.from({ length: 12 }, (_, k): Vec2 => [
          Math.cos((k / 12) * TAU) * 0.02,
          Math.sin((k / 12) * TAU) * 0.02,
        ]),
        0.002,
      );
      matt(d, [0.98, 0.9, 0.7]);
      strokes(
        d,
        shift(board, 0.05, -0.46, 0.002),
        [
          [
            [-0.2, 0.05],
            [0.2, 0.05],
            [0.14, 0.09],
          ],
          [
            [0.2, 0.05],
            [0.14, 0.01],
          ],
          [
            [0.2, -0.06],
            [-0.2, -0.06],
            [-0.14, -0.02],
          ],
          [
            [-0.2, -0.06],
            [-0.14, -0.1],
          ],
        ],
        0.009,
      );
      // Low cupboard with boxes for screws, nails and what is left
      for (let k = -2; k <= 2; k++) {
        navy(d);
        slab(d, 0.23, 0.06, k * 0.98, 0.23, 0.7, 0.49, 0, flat);
        d.use('beam', [1.15, 1.1, 1], 0.1, 0.4);
        slab(d, 0.24, 0.7, k * 0.98, 0.25, 0.74, 0.49, 0, flat);
      }
      for (let k = 0; k < 18; k++) {
        const [col, row] = [k % 9, Math.floor(k / 9)];
        const c = 2.18 - col * 0.545;
        matt(d, dye((col + row * 0.5) / 9.5));
        slab(d, 0.465, 0.1 + row * 0.3, c, 0.012, 0.37 + row * 0.3, 0.25, 0, { bevel: 0.006 });
        brass(d);
        orb(d, 0.487, 0.235 + row * 0.3, c, 0.018, { sides: 7, rows: 4 });
      }
      for (let k = 0; k < 7; k++) {
        const c = 2.05 - k * 0.62;
        if (k === 3) continue;
        wood(d, k * 0.2);
        slab(d, 0.24, 0.74, c, 0.13, 0.76, 0.2, 0, flat);
        for (const s of [-1, 1]) {
          slab(d, 0.24 + s * 0.125, 0.76, c, 0.006, 0.84, 0.2, 0, flat);
          slab(d, 0.24, 0.76, c + s * 0.195, 0.125, 0.84, 0.006, 0, flat);
        }
        for (let i = 0; i < 7; i++) {
          glaze(d, k % 2 ? [0.5, 0.52, 0.54] : dye(rng.next()));
          orb(
            d,
            0.24 + rng.range(-0.08, 0.08),
            0.775,
            c + rng.range(-0.15, 0.15),
            rng.range(0.018, 0.032),
            { sides: 6, rows: 4 },
          );
        }
      }
    },
  };
}

/** Counter of the shop. A candle stands where a lamp was, and the scales weigh nothing at all. */
export function tradeCounter(x: number, z: number, turn: number): Piece {
  const half = 1.05;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.34, hz: half, top: 0.98 },
    glow: { x: 0, y: 1.6, power: 1.3 },
    draw(d, rng) {
      navy(d);
      slab(d, 0, 0, 0, 0.3, 0.93, half - 0.03, 0, flat);
      for (let k = 0; k < 5; k++) {
        const b = (k - 2) * 0.4;
        matt(d, dye((4 - k) / 4.6));
        for (const s of [-1, 1]) slab(d, s * 0.3, 0.12, b, 0.014, 0.82, 0.175, 0, { bevel: 0.008 });
      }
      d.use('beam', [1.15, 1.1, 1], 0.1, 0.4);
      slab(d, 0, 0.93, 0, 0.36, 0.98, half + 0.02, 0, { bevel: 0.012 });
      const y = 0.98;
      // The ring that the lamp has left, and in it the candle
      matt(d, [0.6, 0.5, 0.36]);
      lie(d, 0.02, y + 0.0015, 0.56, 0.12, 0.12, 0.4);
      candle(d, 0.02, y + 0.002, 0.56, 0.2, [0.95, 0.9, 0.76]);
      balance(d.at(0, y, -0.1, 0), 1);
      // The book in which everybody writes who has what
      matt(d, [0.5, 0.12, 0.1]);
      slab(d, 0.04, y, -0.72, 0.13, y + 0.012, 0.19, 0.1, flat);
      const page = d.at(0.04, y + 0.013, -0.72, 0.1);
      matt(page, [0.95, 0.91, 0.8]);
      lie(page, 0, 0.001, 0, 0.12, 0.18);
      matt(page, [0.2, 0.22, 0.34]);
      for (let k = 0; k < 8; k++)
        for (const s of [-1, 1])
          lie(
            page,
            -0.09 + k * 0.025,
            0.0025,
            s * 0.09 + rng.range(-0.01, 0.01),
            0.0035,
            rng.range(0.04, 0.07),
          );
      hat(d.at(-0.06, y, 0.9, 0), 'straw', [0.9, 0.7, 0.32], dye(0.55));
    },
  };
}

/** Teapot and skates of this morning on a small table, in the middle of their journey. */
export function skatesAndPot(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0, z: 0, hx: 0.34, hz: 0.52, top: 0.56 }],
    glow: { x: 0.5, y: 1.5, power: 1 },
    draw(d) {
      const y = 0.56;
      d.use('beam', [1.1, 0.8, 0.5], 0.1, 0.5);
      slab(d, 0, y - 0.04, 0, 0.34, y, 0.52, 0, { bevel: 0.012 });
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          rod(d, [a * 0.29, 0, b * 0.46], [a * 0.24, y - 0.03, b * 0.4], 0.018, 6);
      cloth(d, [0.2, 0.42, 0.56], true);
      lie(d, 0, y + 0.002, 0.24, 0.19, 0.2, 0.1);
      teapot(d.at(0, y + 0.003, 0.24, 1.9), 0, 0, 0, [0.9, 0.5, 0.1], 1.75);
      for (const s of [-1, 1]) skate(d.at(s * 0.07 - 0.02, y, -0.25 + s * 0.03, 0.25 * s + 0.2));
      tag(d, [0.13, y + 0.2, 0.17], 0.4);
    },
  };
}

/** High shoe on a blade that ends in a curl. It looks along x. */
function skate(d: Draft): void {
  const lift = 0.075;
  shoe(d.at(0, lift, 0, 0), [0.93, 0.9, 0.84], 1);
  cloth(d, [0.93, 0.9, 0.84]);
  d.tube(
    [
      [-0.056, lift + 0.12, 0],
      [-0.06, lift + 0.2, 0],
      [-0.062, lift + 0.26, 0],
    ],
    (t) => 0.043 + 0.008 * t,
    8,
    0.9,
  );
  matt(d, [0.72, 0.12, 0.12]);
  for (let k = 0; k < 5; k++)
    rod(
      d,
      [-0.012 - k * 0.002, lift + 0.12 + k * 0.03, -0.022],
      [-0.012 - k * 0.002, lift + 0.13 + k * 0.03, 0.022],
      0.0035,
      3,
    );
  steel(d);
  d.tube(
    curve(
      [
        [-0.13, 0.012, 0],
        [0.12, 0.012, 0],
        [0.18, 0.03, 0],
        [0.19, 0.07, 0],
        [0.165, 0.08, 0],
      ],
      10,
    ),
    0.007,
    5,
  );
  for (const a of [-0.07, 0.07]) rod(d, [a, 0.012, 0], [a, lift + 0.004, 0], 0.009, 5);
}

/** Slate on which the trades of the day are written, with pictures instead of words. */
export function exchangeBoard(x: number, y: number, z: number, turn: number): Piece {
  const [w, h] = [1.25, 0.72];
  const arrow = (u: number, v: number): Vec2[][] => [
    [
      [u - 0.1, v],
      [u + 0.1, v],
      [u + 0.05, v + 0.04],
    ],
    [
      [u + 0.1, v],
      [u + 0.05, v - 0.04],
    ],
  ];
  const ring = (u: number, v: number, a: number, b = a, from = 0, to = TAU): Vec2[] =>
    Array.from({ length: 13 }, (_, k): Vec2 => {
      const t = from + ((to - from) * k) / 12;
      return [u + Math.cos(t) * a, v + Math.sin(t) * b];
    });
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      slate(d);
      slab(d, 0.015, -h, 0, 0.015, h, w, 0, flat);
      navy(d, 1.1);
      for (const s of [-1, 1]) {
        slab(d, 0.025, s * h - 0.035, 0, 0.025, s * h + 0.035, w + 0.035, 0, { bevel: 0.008 });
        slab(d, 0.025, -h, s * w, 0.025, h, 0.035, 0, { bevel: 0.008 });
      }
      const b = onWall(0.031, 0, 0);
      const draw = (tint: Vec3, lines: readonly (readonly Vec2[])[]): void => {
        chalk(d);
        d.out.brush.color = tint;
        strokes(d, b, lines, 0.0075);
      };
      // Tent, teapot, skate, story
      const v = 0.32;
      draw(
        [0.96, 0.6, 0.4],
        [
          [
            [-1.12, v - 0.14],
            [-0.93, v + 0.17],
            [-0.74, v - 0.14],
            [-1.12, v - 0.14],
          ],
          [
            [-0.98, v - 0.14],
            [-0.93, v + 0.02],
            [-0.88, v - 0.14],
          ],
        ],
      );
      draw([0.95, 0.9, 0.8], [...arrow(-0.56, v), ...arrow(0.12, v), ...arrow(0.66, v)]);
      draw(
        [0.96, 0.82, 0.36],
        [
          ring(-0.22, v - 0.02, 0.13, 0.12),
          [
            [-0.1, v],
            [-0.02, v + 0.09],
          ],
          ring(-0.36, v, 0.06, 0.07, 1.2, 5),
          [
            [-0.3, v + 0.09],
            [-0.14, v + 0.09],
          ],
          ring(-0.22, v + 0.12, 0.02),
        ],
      );
      draw(
        [0.6, 0.84, 0.96],
        [
          [
            [0.3, v + 0.15],
            [0.3, v - 0.05],
            [0.47, v - 0.05],
            [0.46, v + 0.0],
            [0.38, v + 0.04],
            [0.37, v + 0.15],
            [0.3, v + 0.15],
          ],
          [
            [0.28, v - 0.12],
            [0.5, v - 0.12],
            [0.53, v - 0.08],
          ],
          [
            [0.33, v - 0.05],
            [0.33, v - 0.12],
          ],
          [
            [0.44, v - 0.05],
            [0.44, v - 0.12],
          ],
        ],
      );
      draw(
        [0.7, 0.93, 0.6],
        [
          ring(0.98, v + 0.02, 0.17, 0.13, -1.9, 4),
          [
            [0.93, v - 0.11],
            [0.86, v - 0.2],
            [0.87, v - 0.07],
          ],
          [
            [0.9, v + 0.05],
            [1.07, v + 0.05],
          ],
          [
            [0.9, v - 0.01],
            [1.03, v - 0.01],
          ],
        ],
      );
      // Lamp for candle, piano for a ride
      const o = -0.12;
      draw(
        [0.96, 0.82, 0.36],
        [
          [
            [-1.05, o],
            [-0.99, o + 0.15],
            [-0.87, o + 0.15],
            [-0.81, o],
            [-1.05, o],
          ],
          [
            [-0.93, o],
            [-0.93, o - 0.12],
          ],
          [
            [-1, o - 0.12],
            [-0.86, o - 0.12],
          ],
        ],
      );
      draw(
        [0.95, 0.9, 0.8],
        [
          ...arrow(-0.56, o),
          ...arrow(0.62, o),
          [
            [-0.26, o - 0.12],
            [-0.26, o + 0.06],
            [-0.18, o + 0.06],
            [-0.18, o - 0.12],
            [-0.26, o - 0.12],
          ],
          [
            [-0.22, o + 0.06],
            [-0.22, o + 0.09],
          ],
        ],
      );
      draw([0.98, 0.66, 0.3], [ring(-0.22, o + 0.13, 0.022, 0.042)]);
      draw(
        [0.96, 0.6, 0.72],
        [
          [
            [0.22, o - 0.12],
            [0.22, o + 0.14],
            [0.44, o + 0.14],
            [0.44, o - 0.12],
          ],
          [
            [0.18, o],
            [0.48, o],
          ],
          [
            [0.18, o - 0.04],
            [0.48, o - 0.04],
          ],
          [
            [0.28, o],
            [0.28, o - 0.04],
          ],
          [
            [0.34, o],
            [0.34, o - 0.04],
          ],
          [
            [0.4, o],
            [0.4, o - 0.04],
          ],
        ],
      );
      draw(
        [0.7, 0.93, 0.6],
        [
          ring(0.9, o - 0.05, 0.07),
          ring(1.12, o - 0.05, 0.07),
          [
            [0.9, o - 0.05],
            [0.97, o + 0.06],
            [1.08, o + 0.06],
            [1.02, o - 0.05],
            [0.9, o - 0.05],
          ],
          [
            [1.12, o - 0.05],
            [1.07, o + 0.11],
            [1.13, o + 0.12],
          ],
          [
            [0.94, o + 0.09],
            [0.99, o + 0.09],
          ],
        ],
      );
      // Something with a question mark is for everything that is left over.
      const q = -0.5;
      draw(
        [0.95, 0.9, 0.8],
        [
          [
            [-1.1, q - 0.08],
            [-0.76, q - 0.08],
            [-0.76, q + 0.1],
            [-1.1, q + 0.1],
            [-1.1, q - 0.08],
          ],
          ...arrow(-0.56, q),
        ],
      );
      draw(
        [0.96, 0.6, 0.4],
        [
          ring(-0.22, q + 0.07, 0.06, 0.06, 2.9, -0.9),
          [
            [-0.18, q + 0.02],
            [-0.22, q - 0.02],
            [-0.22, q - 0.06],
          ],
          ring(-0.22, q - 0.1, 0.008),
        ],
      );
      for (let k = 0; k < 14; k++)
        draw(k % 5 === 4 ? [0.96, 0.82, 0.36] : [0.95, 0.9, 0.8], [
          k % 5 === 4
            ? [
                [0.2 + (k - 4.4) * 0.06, q - 0.08],
                [0.2 + k * 0.06 - 0.03, q + 0.09],
              ]
            : [
                [0.2 + k * 0.06, q - 0.08],
                [0.2 + k * 0.06, q + 0.09],
              ],
        ]);
      // Ledge with chalk
      navy(d, 1.1);
      slab(d, 0.06, -h - 0.05, 0, 0.06, -h - 0.02, w * 0.6, 0, { bevel: 0.005 });
      for (let k = 0; k < 5; k++) {
        matt(d, mix(dye(k / 5), CREAM, 0.5));
        rod(
          d,
          [0.07 + (k % 2) * 0.02, -h - 0.01, -0.4 + k * 0.17],
          [0.075, -h - 0.01, -0.32 + k * 0.17],
          0.009,
          6,
        );
      }
    },
  };
}

/** Steps with shoes in a window. All of them have been around the bay. `turn` faces the room. */
export function shoeSteps(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.3, hz: half - 0.05, top: 0.72 },
    draw(d) {
      const steps = [
        [0.18, 0.22],
        [0.0, 0.42],
        [-0.18, 0.62],
      ] as const;
      for (const [k, [a, y]] of steps.entries()) {
        navy(d, 1 + k * 0.1);
        slab(d, a - 0.01, 0, 0, 0.1, y - 0.03, half - 0.07, 0, flat);
        d.use('beam', [1.15, 1.1, 1], 0.1, 0.4);
        slab(d, a, y - 0.03, 0, 0.105, y, half - 0.05, 0, { bevel: 0.006 });
        const count = 8;
        for (let i = 0; i < count; i++) {
          const b = half - 0.18 - (i / (count - 1)) * (half * 2 - 0.36);
          const tint = dye((i + k * 0.33) / count);
          // They look out of the window, as if they wanted to go again.
          for (const s of [-1, 1])
            shoe(d.at(a, y, b + s * 0.05, Math.PI + s * 0.08), tint, (i + k) % 3);
        }
      }
      tag(d, [0.29, 0.62, half - 0.5], 0);
      tag(d, [0.29, 0.62, -half + 0.6], 0);
    },
  };
}

/** The one thing too many. It was there in the evening, and nobody knows whose it is. */
export function leftOver(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0, z: 0, hx: 0.24, hz: 0.24, top: 0.92 }],
    draw(d) {
      navy(d);
      slab(d, 0, 0, 0, 0.21, 0.88, 0.21, 0, { bevel: 0.01 });
      d.use('beam', [1.15, 1.1, 1], 0.1, 0.4);
      slab(d, 0, 0.88, 0, 0.24, 0.92, 0.24, 0, { bevel: 0.01 });
      cloth(d, [0.62, 0.1, 0.16]);
      orb(d, 0, 0.94, 0, 0.17, { tall: 0.4, sides: 14, rows: 6 });
      swan(d.at(-0.02, 0.985, 0, 0.5), 1.1, 0.12, [0.86, 0.56, 0.1]);
      // A crown that does not fit, and a card with a question mark
      brass(d);
      d.tube(hoop(0.12, 1.168, 0.05, 0.026, 10), 0.005, 4);
      matt(d, [0.96, 0.92, 0.8]);
      slab(d, 0.222, 0.42, 0, 0.006, 0.76, 0.13, 0, flat);
      matt(d, [0.7, 0.12, 0.1]);
      strokes(
        d,
        { o: [0.2295, 0.59, 0], right: [0, 0, -1], up: UP },
        [
          Array.from({ length: 12 }, (_, k): Vec2 => {
            const a = 2.9 - (k / 11) * 3.9;
            return [Math.cos(a) * 0.055, 0.055 + Math.sin(a) * 0.055];
          }),
          [
            [0.03, 0.01],
            [0, -0.03],
            [0, -0.06],
          ],
          [
            [-0.006, -0.1],
            [0.006, -0.1],
          ],
        ],
        0.011,
      );
    },
  };
}
