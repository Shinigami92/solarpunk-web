import { orb, rod, slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { curve, lathe, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { robe } from './bath-things.ts';
import { brushes } from './pottery-things.ts';
import { blend } from './study-animals.ts';
import { moon } from './theatre-beasts.ts';
import { sheetOn, starOf } from './theatre-flat.ts';
import { CREAM, GOLD, times } from './theatre-heads.ts';
import { posed, UP } from './workshop-things.ts';

import { paints, roll, TINTS } from './theatre-work.ts';

/** Cloth, costumes and painted boards, and the moon, who waits for her cloak. */

/** The moon waits on a stand for her cloak, which has worn through at the elbows. */
export function moonStand(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.28, hz: 0.34, top: 1.55 },
    draw(d) {
      wood(d, 0.4);
      lathe(
        d,
        0,
        0,
        [
          [0.2, 0],
          [0.19, 0.03],
          [0.05, 0.06],
          [0.028, 0.12],
          [0.026, 0.62],
        ],
        14,
        { plain: true },
      );
      posed(d, [0, 0.5, 0], [1, 0, 0], UP, (own) => moon(own, {}), 1.02);
      // Patches: one is sewn on, the other only held by pins.
      for (const s of [-1, 1]) {
        const p = sheetOn(d.at(0, 0, 0, s * 0.62), 0.166, 0.8, 0, 1, { step: 0.0012 });
        p.area(times([0.07, 0.11, 0.33], 0.35), starOf(0, 0, 0.056, 0.2, 7));
        if (s > 0) {
          p.area(
            [0.8, 0.3, 0.16],
            [
              [-0.04, -0.045],
              [0.042, -0.04],
              [0.04, 0.044],
              [-0.044, 0.038],
            ],
          );
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * TAU;
            const [u, v] = [Math.cos(a) * 0.042, Math.sin(a) * 0.042];
            p.line(
              CREAM,
              [
                [u * 0.85, v * 0.85],
                [u * 1.2, v * 1.2],
              ],
              0.002,
            );
          }
        } else {
          p.area(
            [0.86, 0.66, 0.2],
            [
              [-0.03, -0.05],
              [0.05, -0.02],
              [0.03, 0.05],
              [-0.045, 0.03],
            ],
          );
          p.oval(CREAM, 0.03, 0.02, 0.006, 0.006, 0, 6);
          p.oval(CREAM, -0.02, -0.02, 0.006, 0.006, 0, 6);
        }
      }
      // Tape measure around her neck
      d.use('plaster', [0.94, 0.8, 0.3], 0.05, 0.4);
      d.tube(
        curve(
          [
            [0.1, 0.72, 0.13],
            [0.09, 0.93, 0.09],
            [-0.02, 1.0, 0],
            [0.09, 0.93, -0.09],
            [0.13, 0.64, -0.13],
          ],
          14,
        ),
        0.007,
        4,
      );
    },
  };
}

/** Rail on wheels with costumes for people, as somebody has to play the forest. */
export function costumes(x: number, z: number, turn: number, half: number): Piece {
  const high = 1.62;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.24, hz: half, top: high },
    draw(d) {
      d.use('plaster', [0.2, 0.42, 0.44], 0.15, 0.4);
      for (const s of [-1, 1]) {
        rod(d, [0, 0.07, s * half * 0.96], [0, high, s * half * 0.96], 0.016, 7);
        rod(d, [-0.22, 0.07, s * half * 0.96], [0.22, 0.07, s * half * 0.96], 0.016, 7);
        for (const a of [-0.2, 0.2])
          orb(d, a, 0.035, s * half * 0.96, 0.034, { sides: 8, rows: 5 });
      }
      rod(d, [0, high, -half * 0.98], [0, high, half * 0.98], 0.014, 7);
      const count = Math.floor((half * 2 - 0.2) / 0.27);
      const wears: readonly Vec3[] = [
        [0.7, 0.16, 0.12],
        [0.16, 0.34, 0.2],
        [0.92, 0.7, 0.24],
        [0.16, 0.22, 0.46],
        [0.86, 0.82, 0.7],
        [0.5, 0.24, 0.44],
      ];
      for (let k = 0; k < count; k++) {
        const b = -half + 0.24 + (k / Math.max(1, count - 1)) * (half * 2 - 0.48);
        const own = d.at(0, 0, b, Math.PI / 2 - 0.35);
        own.use('beam', [1, 0.8, 0.56], 0.1, 0.4);
        own.tube(
          [
            [0.02, high - 0.13, -0.19],
            [0.02, high - 0.05, 0],
            [0.02, high - 0.13, 0.19],
          ],
          0.01,
          5,
        );
        robe(own, high - 0.06, 0, wears[k % 6]!, k + 1);
        // The forest wears leaves, the night wears stars.
        if (k % 6 === 1 || k % 6 === 3)
          for (let i = 0; i < 12; i++) {
            const p = sheetOn(
              own,
              0.125 + 0.012 * (i % 2),
              high - 0.35 - Math.floor(i / 3) * 0.17,
              -0.12 + (i % 3) * 0.11 + 0.03 * (i % 2),
            );
            if (k % 6 === 1)
              p.oval(
                blend([0.3, 0.5, 0.16], [0.6, 0.5, 0.14], (i % 4) / 4),
                0,
                0,
                0.032,
                0.05,
                i,
                7,
              );
            else p.area(GOLD, starOf(0, 0, 0.032, i));
          }
      }
    },
  };
}

/** Rolls of cloth on a rack at the wall. */
export function clothRack(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.2, hz: half, top: 1.5 },
    draw(d) {
      wood(d, 0.2);
      for (const s of [-1, 1])
        for (const a of [-0.17, 0.17])
          slab(d, a, 0, s * (half - 0.02), 0.02, 1.5, 0.02, 0, { bevel: 0.003 });
      const wears: readonly Vec3[] = [
        ...TINTS,
        [0.78, 0.42, 0.5],
        [0.42, 0.58, 0.56],
        [0.86, 0.5, 0.2],
      ];
      [0.1, 0.55, 1.0].forEach((y, row) => {
        wood(d, row * 0.3);
        slab(d, 0, y - 0.022, 0, 0.19, y, half - 0.005, 0, { bevel: 0 });
        for (let k = 0; k < 5; k++) {
          const upper = k > 2;
          roll(
            d,
            upper ? -0.055 + (k - 3) * 0.115 : -0.115 + k * 0.115,
            y + (upper ? 0.098 : 0),
            0.01 * k,
            0.056,
            half - 0.09 - 0.03 * (k % 2),
            wears[(row * 4 + k) % 9]!,
            (row + k) % 4 === 0,
          );
        }
      });
    },
  };
}

/** Large board with half a picture on it. The other half is still charcoal. */
export function backdrop(x: number, z: number, turn: number): Piece {
  const [half, low, high] = [0.95, 0.42, 1.92];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.3, hz: half, top: 1.9 },
    draw(d, rng) {
      const lean = 0.11;
      const own = d.at(0.06, 0, 0, 0);
      wood(d, 0.4);
      for (const s of [-1, 1]) {
        d.tube(
          [
            [0.16, 0, s * 0.7],
            [-0.11, high + 0.06, s * 0.6],
          ],
          0.02,
          5,
        );
        d.tube(
          [
            [-0.28, 0, s * 0.6],
            [-0.12, high - 0.1, s * 0.58],
          ],
          0.016,
          5,
        );
      }
      slab(d, 0.2, low - 0.035, 0, 0.055, low - 0.01, half, 0, { bevel: 0.004 });
      posed(
        own,
        [0.12, low, 0],
        [Math.cos(lean), Math.sin(lean), 0],
        [-Math.sin(lean), Math.cos(lean), 0],
        (b) => {
          b.use('beam', [1, 0.82, 0.6], 0.1, 0.4);
          b.block(-0.012, 0, 0, 0.012, high - low, half);
          const p = sheetOn(b, 0.001, 0, 0, 1, { step: 0.0007 });
          const tall = high - low;
          p.area(
            [0.93, 0.89, 0.78],
            [
              [-half + 0.02, 0.02],
              [half - 0.02, 0.02],
              [half - 0.02, tall - 0.02],
              [-half + 0.02, tall - 0.02],
            ],
          );
          // Painted from the left: sky, hills, a field of flowers
          p.area(
            [0.52, 0.76, 0.82],
            [
              [-0.92, 0.5],
              [0.12, 0.5],
              [0.22, 0.8],
              [0.08, 1.05],
              [0.2, 1.26],
              [0.02, 1.47],
              [-0.92, 1.47],
            ],
          );
          p.oval([0.98, 0.8, 0.36], -0.56, 1.12, 0.15, 0.15, 0, 18);
          p.area(
            [0.42, 0.6, 0.4],
            [
              [-0.92, 0.44],
              [0.2, 0.44],
              [0.08, 0.72],
              [-0.2, 0.82],
              [-0.5, 0.68],
              [-0.92, 0.84],
            ],
          );
          p.area(
            [0.26, 0.48, 0.2],
            [
              [-0.92, 0.03],
              [-0.02, 0.03],
              [0.14, 0.2],
              [0.04, 0.42],
              [-0.3, 0.56],
              [-0.92, 0.46],
            ],
          );
          for (let k = 0; k < 13; k++)
            p.oval(
              TINTS[(k * 2 + 1) % 6]!,
              rng.range(-0.86, -0.06),
              rng.range(0.08, 0.4),
              0.026,
              0.026,
              0,
              7,
            );
          const line: Vec3 = [0.34, 0.3, 0.28];
          const lines: readonly (readonly Vec2[])[] = [
            [
              [0.08, 0.72],
              [0.36, 0.6],
              [0.62, 0.78],
              [0.92, 0.66],
            ],
            [
              [0.04, 0.42],
              [0.4, 0.48],
              [0.92, 0.34],
            ],
            [
              [0.44, 0.47],
              [0.44, 0.86],
              [0.56, 1.02],
              [0.68, 0.86],
              [0.68, 0.44],
            ],
            [
              [0.4, 0.86],
              [0.72, 0.86],
            ],
            [
              [0.51, 0.45],
              [0.51, 0.6],
              [0.61, 0.6],
              [0.61, 0.45],
            ],
            [
              [0.3, 1.18],
              [0.38, 1.26],
              [0.48, 1.24],
              [0.56, 1.32],
              [0.68, 1.26],
              [0.78, 1.18],
              [0.3, 1.18],
            ],
          ];
          for (const own2 of lines) p.line(line, own2, 0.006);
        },
      );
      // Pots of paint on the ledge and on the floor
      paints(d, 0.18, low - 0.01, -0.62, TINTS.slice(0, 4));
      brushes(d, rng, 0.2, low - 0.01, 0.5);
    },
  };
}

/** Lines of the chalk board: is the wolf nice? The children have voted. */
export const vote = (): (readonly Vec2[])[] => {
  const head = (u: number, v: number, nice: boolean): Vec2[][] => [
    [
      [u - 0.09, v - 0.02],
      [u - 0.08, v + 0.1],
      [u - 0.035, v + 0.055],
      [u + 0.035, v + 0.055],
      [u + 0.08, v + 0.1],
      [u + 0.09, v - 0.02],
      [u, v - 0.09],
      [u - 0.09, v - 0.02],
    ],
    [
      [u - 0.045, v + 0.015],
      [u - 0.03, v + 0.02],
    ],
    [
      [u + 0.03, v + 0.02],
      [u + 0.045, v + 0.015],
    ],
    nice
      ? [
          [u - 0.04, v - 0.03],
          [u, v - 0.052],
          [u + 0.04, v - 0.03],
        ]
      : [
          [u - 0.04, v - 0.052],
          [u, v - 0.03],
          [u + 0.04, v - 0.052],
        ],
  ];
  const tally = (u: number, v: number, count: number): Vec2[][] =>
    Array.from({ length: count }, (_, k): Vec2[] => {
      const group = Math.floor(k / 5);
      const at = u + (group % 2) * 0.13;
      const y = v - Math.floor(group / 2) * 0.1;
      return k % 5 === 4
        ? [
            [at - 0.012, y - 0.005],
            [at + 0.088, y + 0.065],
          ]
        : [
            [at + (k % 5) * 0.025, y],
            [at + (k % 5) * 0.025 + 0.004, y + 0.06],
          ];
    });
  return [
    ...head(-0.24, 0.17, true),
    ...tally(-0.06, 0.17, 19),
    [
      [-0.36, -0.03],
      [0.36, -0.035],
    ],
    ...head(-0.24, -0.17, false),
    ...tally(-0.06, -0.19, 1),
  ];
};
