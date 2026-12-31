import type { Random } from '../../random.ts';
import { orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { cloth, matt, panel, turned } from './home-things.ts';
import { pinRail } from './sails-things.ts';
import { FOAM, PORT } from './sails-ship.ts';
import { posed } from './workshop-things.ts';

/** Two hundred knots on a board, and the ropes that Joost plaits to keep his fingers warm. */

const HEMP: Vec3 = [0.8, 0.64, 0.42];

type Strand = readonly (readonly [u: number, v: number, out?: number])[];

const loop = (
  u: number,
  v: number,
  a: number,
  b: number,
  from: number,
  to: number,
  n: number,
): [number, number, number][] =>
  Array.from({ length: n + 1 }, (_, k) => {
    const t = from + ((to - from) * k) / n;
    return [u + Math.cos(t) * a, v + Math.sin(t) * b, 0.12 * Math.sin(t * 2)];
  });

/** Ways of tying, each about 1 wide. A knot may need more than one rope. */
const KNOTS: readonly (readonly Strand[])[] = [
  // A plain one
  [
    [
      [-0.5, 0.05],
      [-0.1, 0.1],
      [0.2, 0.28, 0.1],
      [0.12, 0.42],
      [-0.12, 0.38, 0.1],
      [-0.12, 0.05, 0.2],
      [0.1, -0.12, 0.1],
      [0.5, -0.05],
    ],
  ],
  // An eight
  [
    Array.from({ length: 13 }, (_, k): [number, number, number] => {
      const t = (k / 12) * TAU * 0.94 - 1.2;
      return [Math.sin(t * 2) * 0.24, Math.sin(t) * 0.44, 0.1 * Math.cos(t * 2)];
    }),
  ],
  // A loop for a bollard
  [
    [
      [0, -0.5],
      [0.02, -0.12, 0.15],
      ...loop(0, 0.18, 0.26, 0.3, -1.7, 4.4, 8),
      [0.1, -0.16, 0.1],
      [-0.12, -0.14, 0.2],
    ],
  ],
  // Two ropes that hold each other
  [
    [
      [-0.5, 0.14],
      [-0.05, 0.16, 0.12],
      [0.2, 0.08],
      [0.2, -0.08],
      [-0.05, -0.16, 0.12],
      [-0.5, -0.14],
    ],
    [
      [0.5, 0.14, 0.1],
      [0.05, 0.13],
      [-0.2, 0.06, 0.12],
      [-0.2, -0.06, 0.12],
      [0.05, -0.13],
      [0.5, -0.14, 0.1],
    ],
  ],
  // Many turns
  [
    [
      [-0.02, 0.5],
      ...Array.from({ length: 11 }, (_, k): [number, number, number] => [
        k % 2 ? 0.15 : -0.15,
        0.3 - k * 0.05,
        k % 2 ? 0.14 : 0.02,
      ]),
      [0.02, -0.5],
    ],
  ],
  // A clover
  [
    Array.from({ length: 15 }, (_, k): [number, number, number] => {
      const t = (k / 14) * TAU;
      const r = 0.27 + 0.2 * Math.cos(t * 3);
      return [Math.cos(t) * r, Math.sin(t) * r, 0.1 * Math.sin(t * 3)];
    }),
  ],
  // A plait
  [0, 1].map((s): Strand =>
    Array.from({ length: 8 }, (_, k): [number, number, number] => [
      k / 7 - 0.5,
      0.13 * Math.sin((k / 7) * TAU * 1.5 + s * Math.PI),
      0.1 * Math.cos((k / 7) * TAU * 1.5 + s * Math.PI),
    ]),
  ),
  // Around a ring
  [
    loop(0, 0.2, 0.2, 0.2, 0, TAU, 8),
    [
      [-0.05, -0.5],
      [-0.12, -0.1, 0.12],
      [0.02, 0.06, 0.16],
      [0.14, -0.08, 0.1],
      [0.05, -0.5],
    ],
  ],
];

/** The one that is wrong: somebody has tied a shoe. */
const BOW: readonly Strand[] = [
  [[-0.4, -0.42], [0, 0, 0.1], ...loop(0.27, 0.16, 0.2, 0.13, -2.2, 3.4, 7)],
  [[0.4, -0.42], [0, 0, 0.16], ...loop(-0.27, 0.16, 0.2, 0.13, 5.3, -0.3, 7)],
];

/** Board with 200 knots, 20 in every row. It hangs on a wall behind x = 0. */
export function knotBoard(x: number, y: number, z: number, turn: number): Piece {
  const [columns, rows, step, high] = [20, 10, 0.083, 0.118];
  const [hz, hy] = [(columns * step) / 2 + 0.05, (rows * high) / 2 + 0.05];
  return {
    x,
    y,
    z,
    turn,
    glow: { x: 0.55, y: 0.75, power: 1.2 },
    draw(d, rng) {
      cloth(d, [0.09, 0.2, 0.36]);
      panel(d, 0.03, -hy, hy, -hz, hz);
      wood(d, 0.3);
      for (const s of [-1, 1]) {
        slab(d, 0.025, s * hy - 0.028, 0, 0.025, s * hy + 0.028, hz + 0.028, 0, { bevel: 0.006 });
        slab(d, 0.025, -hy + 0.028, s * hz, 0.025, hy - 0.028, 0.028, 0, { bevel: 0.006 });
      }
      // Low enough for those who know which one it is
      const wrong = 20 * 7 + 13;
      for (let k = 0; k < columns * rows; k++) {
        const [i, j] = [k % columns, Math.floor(k / columns)];
        const b = ((columns - 1) / 2 - i) * step;
        const h = ((rows - 1) / 2 - j) * high;
        const kind = (i * 3 + j * 5 + rng.int(0, 1)) % KNOTS.length;
        const tint = rng.chance(0.1)
          ? PORT
          : rng.chance(0.12)
            ? [0.42, 0.6, 0.68]
            : rng.chance(0.4)
              ? FOAM
              : HEMP;
        tie(d, k === wrong ? BOW : KNOTS[kind]!, 0.034, h, b, 0.07, tint as Vec3);
      }
      matt(d, FOAM);
      for (let j = 1; j < rows; j++)
        panel(
          d,
          0.0312,
          (rows / 2 - j) * high - 0.0012,
          (rows / 2 - j) * high + 0.0012,
          -hz + 0.05,
          hz - 0.05,
        );
    },
  };
}

function tie(
  d: Draft,
  strands: readonly Strand[],
  x: number,
  y: number,
  z: number,
  size: number,
  tint: Vec3,
): void {
  d.use('plaster', tint, 0.15, 0.4);
  for (const strand of strands)
    d.tube(
      strand.map(([u, v, out = 0]): Vec3 => [x + 0.004 + out * size, y + v * size, z - u * size]),
      0.0052,
      3,
    );
}

/** Three strands that turn around each other, from one place to the next. */
function laid(
  d: Draft,
  a: Vec3,
  b: Vec3,
  r: number,
  sag: number,
  tints: readonly Vec3[],
  turns: number,
  steps = 40,
): void {
  tints.forEach((tint, k) => {
    d.use('plaster', tint, 0.15, 0.4);
    d.tube(
      Array.from({ length: steps + 1 }, (_, i): Vec3 => {
        const t = i / steps;
        const w = t * turns * TAU + (k / tints.length) * TAU;
        return [
          a[0] + (b[0] - a[0]) * t + Math.cos(w) * r,
          a[1] + (b[1] - a[1]) * t + Math.sin(w) * r - sag * 4 * t * (1 - t),
          a[2] + (b[2] - a[2]) * t,
        ];
      }),
      r * 0.95,
      4,
    );
  });
}

/** Rope walk: three strands come from a wheel, and behind the block of wood they are one rope. */
export function ropeWalk(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.2, hz: half + 0.12, top: 1.02 },
    draw(d) {
      const strands: readonly Vec3[] = [HEMP, FOAM, PORT];
      const y = 0.94;
      // The stand with the crank turns three hooks at once.
      wood(d, 0.3);
      for (const s of [-1, 1]) {
        slab(d, 0, 0, s * half, 0.2, 0.05, 0.07, 0, { bevel: 0.006 });
        slab(d, 0, 0.05, s * half, 0.045, s > 0 ? 0.76 : 0.84, 0.045, 0, { bevel: 0.006 });
      }
      posed(d, [0, y, half], [1, 0, 0], [0, 0, 1], (own) => {
        wood(own, 0.6);
        turned(
          own,
          0,
          -0.025,
          0,
          [
            [0.2, 0],
            [0.205, 0.01],
            [0.205, 0.04],
            [0.2, 0.05],
            [0, 0.05],
          ],
          18,
        );
        turned(
          own,
          0,
          -0.025,
          0,
          [
            [0, 0],
            [0.2, 0],
          ],
          18,
        );
        brass(own);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * TAU + 0.5;
          turned(
            own,
            Math.cos(a) * 0.12,
            0.025,
            Math.sin(a) * 0.12,
            [
              [0.03, 0],
              [0.028, 0.012],
              [0, 0.014],
            ],
            9,
          );
        }
        rod(own, [0, 0.02, 0], [0, 0.09, 0], 0.014, 7);
        rod(own, [0, 0.08, 0], [0.15, 0.085, 0.02], 0.009, 6);
        wood(own, 0.2);
        rod(own, [0.15, 0.08, 0.02], [0.15, 0.19, 0.02], 0.017, 8);
      });
      const block = -0.12 * half;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.5;
        const from: Vec3 = [Math.cos(a) * 0.12, y - Math.sin(a) * 0.12, half - 0.03];
        d.use('plaster', strands[k]!, 0.15, 0.4);
        d.tube(
          curve(
            [
              from,
              [from[0] * 0.75, (from[1] + y) / 2 - 0.045, half * 0.45],
              [Math.cos(a) * 0.045, y - Math.sin(a) * 0.045, block + 0.06],
            ],
            10,
          ),
          0.0125,
          5,
        );
      }
      // Without this block the strands would turn into one great knot.
      posed(d, [0, y, block], [1, 0, 0], [0, 0, -1], (own) => {
        own.use('beam', [1.15, 0.86, 0.56], 0.1, 0.6);
        turned(
          own,
          0,
          -0.08,
          0,
          [
            [0.02, 0],
            [0.075, 0.015],
            [0.078, 0.05],
            [0.03, 0.15],
            [0.018, 0.16],
          ],
          14,
        );
      });
      laid(d, [0, y, block - 0.06], [0, y - 0.02, -half + 0.06], 0.014, 0.03, strands, 13, 74);
      brass(d);
      rod(d, [0, y - 0.02, -half + 0.08], [0, y - 0.02, -half - 0.1], 0.016, 7);
      turned(
        d,
        0,
        0.82,
        -half,
        [
          [0.05, 0],
          [0.05, 0.07],
          [0.02, 0.1],
          [0, 0.1],
        ],
        10,
      );
      // The finished end lies on the floor between the feet.
      for (const [q, h] of [
        [0.15, 0.02],
        [0.118, 0.032],
        [0.15, 0.052],
      ] as const)
        strands.forEach((tint, k) => {
          d.use('plaster', tint, 0.15, 0.4);
          d.tube(
            Array.from({ length: 33 }, (_, i): Vec3 => {
              const t = (i / 32) * TAU;
              const w = i * 1.25 + (k / 3) * TAU;
              const r = q + Math.cos(w) * 0.012;
              return [Math.cos(t) * r, h + Math.sin(w) * 0.012, -half * 0.45 + Math.sin(t) * r];
            }),
            0.0115,
            4,
          );
        });
    },
  };
}

/** Coils of every rope he has made, above the rope walk. */
export function ropeWall(x: number, y: number, z: number, turn: number, half: number): Piece {
  const tints: readonly Vec3[] = [
    HEMP,
    FOAM,
    [0.62, 0.46, 0.28],
    PORT,
    HEMP,
    [0.3, 0.46, 0.56],
    FOAM,
    [0.7, 0.54, 0.34],
  ];
  return {
    x,
    y,
    z,
    turn,
    draw: (d) => pinRail(d, half, tints),
  };
}

/** Mat of plaited rope for wet shoes. */
export function ropeMat(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    draw(d) {
      for (let k = 0; k < 5; k++) {
        const q = k * 0.062;
        d.use('plaster', k === 1 ? PORT : k === 3 ? FOAM : HEMP, 0.2, 0.4);
        d.tube(
          Array.from({ length: 41 }, (_, i): Vec3 => {
            const t = (i / 40) * TAU;
            const wave = 1 + 0.05 * Math.sin(t * 14 + k);
            return [
              Math.cos(t) * (0.36 - q) * wave,
              0.013 + 0.008 * Math.cos(t * 14 + k * 2),
              Math.sin(t) * (0.6 - q) * wave,
            ];
          }),
          0.021,
          5,
          0.6,
        );
      }
      d.use('plaster', [0.62, 0.48, 0.3], 0.2, 0.4);
      d.tube(
        Array.from({ length: 12 }, (_, i): Vec3 => [
          0.03 * Math.sin(i * 2.2),
          0.014,
          -0.3 + (i / 11) * 0.6,
        ]),
        0.026,
        5,
        0.6,
      );
    },
  };
}

/** Spikes, cones of twine and half a plait on the lid of a barrel. */
export function halfPlait(d: Draft, rng: Random, y: number): void {
  for (let s = 0; s < 3; s++) {
    d.use('plaster', [HEMP, PORT, FOAM][s]!, 0.15, 0.4);
    d.tube(
      Array.from({ length: 22 }, (_, k): Vec3 => {
        const t = k / 21;
        const loose = Math.max(0, t - 0.6) * 0.55;
        const w = t * 16 + (s / 3) * TAU;
        return [
          Math.sin(w) * 0.022 * (1 - loose) + (s - 1) * loose,
          y + 0.014 + 0.01 * Math.cos(w * 2),
          -0.2 + t * 0.4,
        ];
      }),
      0.011,
      5,
    );
  }
  brass(d);
  orb(d, -0.12, y + 0.02, 0.1 + rng.range(-0.02, 0.02), 0.02, { sides: 7, rows: 4 });
}
