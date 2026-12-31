import type { Random } from '../../random.ts';
import { fine, rod, slab, strokes } from '../../street/craft.ts';
import type { Board } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { cloth, CORAL, CREAM, flat, matt, SKY, SUN } from './home-things.ts';
import { hanging, lying } from './study-paper.ts';

/** Slates, and chalk that can count. */

/** Large slate in a frame, low enough for everybody. `write` gets a board whose middle is at its centre. */
export function slate(
  x: number,
  z: number,
  turn: number,
  [half, low, high]: Vec3,
  write: (d: Draft, b: Board, rng: Random) => void,
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0.014, low, 0, 0.014, high, half, 0, { bevel: 0.006 });
      matt(d, [0.09, 0.17, 0.15]);
      slab(d, 0.016, low + 0.04, 0, 0.0145, high - 0.04, half - 0.04, 0, flat);
      wood(d, 0.6);
      slab(d, 0.05, low - 0.015, 0, 0.05, low + 0.008, half * 0.96, 0, { bevel: 0.004 });
      fine(d, () => {
        for (let k = 0; k < 7; k++) {
          matt(d, rng.pick([CREAM, CREAM, SUN, CORAL, SKY]));
          const b = rng.range(-0.8, 0.8) * half;
          rod(d, [0.06, low + 0.015, b], [0.066, low + 0.015, b + rng.range(0.03, 0.07)], 0.007, 6);
        }
        cloth(d, SUN);
        slab(d, 0.055, low + 0.008, half * 0.88, 0.035, low + 0.045, 0.07, 0.1, { bevel: 0.012 });
        write(d, hanging(0.031, (low + high) / 2, 0), rng);
      });
    },
  };
}

export const chalkTint = (d: Draft, tint: Vec3 = CREAM): void => matt(d, tint);

/** Circle for a sketch, as a line. */
export const ring = (x: number, y: number, r: number, from = 0, to = TAU, steps = 20): Vec2[] =>
  Array.from({ length: steps + 1 }, (_, k): Vec2 => {
    const a = from + ((to - from) * k) / steps;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

const DIGITS: readonly (readonly (readonly Vec2[])[])[] = [
  [ring(0.3, 0.5, 0.42, 0, TAU, 10).map(([a, b]): Vec2 => [0.3 + (a - 0.3) * 0.7, b])],
  [
    [
      [0.1, 0.75],
      [0.35, 1],
      [0.35, 0],
    ],
  ],
  [
    [
      [0.05, 0.8],
      [0.25, 1],
      [0.5, 0.85],
      [0.5, 0.6],
      [0.05, 0],
      [0.6, 0],
    ],
  ],
  [
    [
      [0.05, 0.95],
      [0.5, 0.95],
      [0.25, 0.55],
      [0.55, 0.35],
      [0.45, 0.05],
      [0.05, 0.05],
    ],
  ],
  [
    [
      [0.45, 0],
      [0.45, 1],
      [0.02, 0.35],
      [0.62, 0.35],
    ],
  ],
  [
    [
      [0.55, 1],
      [0.12, 1],
      [0.08, 0.55],
      [0.45, 0.6],
      [0.55, 0.25],
      [0.35, 0],
      [0.05, 0.08],
    ],
  ],
  [
    [
      [0.5, 0.95],
      [0.15, 0.6],
      [0.08, 0.2],
      [0.3, 0],
      [0.55, 0.2],
      [0.4, 0.5],
      [0.12, 0.38],
    ],
  ],
  [
    [
      [0.05, 1],
      [0.58, 1],
      [0.22, 0],
    ],
  ],
  [
    [
      [0.3, 0.52],
      [0.08, 0.75],
      [0.3, 1],
      [0.52, 0.75],
      [0.3, 0.52],
      [0.05, 0.25],
      [0.3, 0],
      [0.56, 0.25],
      [0.3, 0.52],
    ],
  ],
  [
    [
      [0.5, 0.6],
      [0.2, 0.5],
      [0.08, 0.78],
      [0.3, 1],
      [0.52, 0.8],
      [0.45, 0.3],
      [0.2, 0],
    ],
  ],
];

/** Numbers and signs in chalk. Knows 0 to 9 and + - = ? / and spaces. */
export function sum(text: string, x: number, y: number, size: number): Vec2[][] {
  const lines: Vec2[][] = [];
  let at = x;
  for (const c of text) {
    const glyph: readonly (readonly Vec2[])[] =
      c === '+'
        ? [
            [
              [0.05, 0.45],
              [0.55, 0.45],
            ],
            [
              [0.3, 0.2],
              [0.3, 0.7],
            ],
          ]
        : c === '-'
          ? [
              [
                [0.05, 0.45],
                [0.55, 0.45],
              ],
            ]
          : c === '='
            ? [
                [
                  [0.05, 0.58],
                  [0.55, 0.58],
                ],
                [
                  [0.05, 0.34],
                  [0.55, 0.34],
                ],
              ]
            : c === '/'
              ? [
                  [
                    [0.05, -0.1],
                    [0.5, 1.1],
                  ],
                ]
              : c === '?'
                ? [
                    [
                      [0.08, 0.78],
                      [0.2, 1],
                      [0.48, 0.95],
                      [0.52, 0.7],
                      [0.3, 0.48],
                      [0.28, 0.25],
                    ],
                    [
                      [0.28, 0.06],
                      [0.29, 0],
                    ],
                  ]
                : c === ' '
                  ? []
                  : DIGITS[Number(c)]!;
    for (const line of glyph) lines.push(line.map(([a, b]): Vec2 => [at + a * size, y + b * size]));
    at += size * (c === ' ' ? 0.5 : 0.78);
  }
  return lines;
}

/** Small slate for one pair of hands, with a sum on it. */
export function handSlate(d: Draft, x: number, z: number, turn: number, lines: Vec2[][]): void {
  const o = d.at(x, 0, z, turn);
  wood(o, 0.4);
  slab(o, 0, 0, 0, 0.115, 0.012, 0.155, 0, { bevel: 0.003 });
  matt(o, [0.1, 0.13, 0.14]);
  slab(o, 0, 0.005, 0, 0.095, 0.0135, 0.135, 0, flat);
  matt(o, CREAM);
  strokes(o, lying(0, 0.0145, 0, -Math.PI / 2), lines, 0.0025);
}
