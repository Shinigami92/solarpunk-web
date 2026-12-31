import type { Random } from '../../random.ts';
import { fine, rod, slab, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { CORAL, CREAM, matt, mix, onWallRound, openBook, panel, shade } from './home-things.ts';
import { hanging, INK, scribble } from './study-paper.ts';
import { UP } from './workshop-things.ts';
import { GOLD, NIGHT } from './home-sun.ts';

/** How Emil tells the time: by the sun on the wall, by a clock that agrees with it, and in a book. */

/**
 * Sundial that is painted on the wall. The light comes from a mirror at the window and walks from
 * hour to hour. At four it stands where the star is.
 */
export function wallDial(x: number, z: number, r: number, low: number): Piece {
  return {
    x,
    z,
    large: true,
    draw(d) {
      const on = (a: number, q: number, out: number): Vec3 => [
        out,
        low + Math.sin(a) * q,
        Math.cos(a) * q,
      ];
      const arc = (
        from: number,
        to: number,
        q0: number,
        q1: number,
        tint: Vec3,
        out: number,
      ): void => {
        matt(d, tint);
        const n = Math.max(2, Math.round(((to - from) / Math.PI) * 36));
        d.grid(n, 1, false, (i, j, p) => {
          const a = to + ((from - to) * i) / n;
          p.set(on(Math.PI - a, j ? q1 : q0, out));
          p[3] = i * 0.1;
          p[4] = j * 0.2;
        });
      };
      // Dawn in the east, noon above and dusk in the west
      const hours = 12;
      for (let k = 0; k < hours; k++) {
        const noon = 1 - Math.abs(k - 5.5) / 6;
        const tint = mix(
          k < 6 ? [0.86, 0.52, 0.42] : [0.52, 0.36, 0.52],
          [0.96, 0.82, 0.42],
          noon ** 0.8,
        );
        const [a0, a1] = [(k / hours) * Math.PI, ((k + 1) / hours) * Math.PI];
        arc(a0, a1, r * 0.42, r * 0.8, shade(tint, k % 2 ? 1 : 0.94), 0.003);
      }
      arc(0, Math.PI, r * 0.8, r, NIGHT, 0.0035);
      arc(0, Math.PI, r * 0.985, r * 1.01, GOLD, 0.0045);
      arc(0, Math.PI, r * 0.79, r * 0.805, GOLD, 0.0045);
      arc(0, Math.PI, 0.001, r * 0.42, [0.93, 0.74, 0.24], 0.004);
      const plane = { o: [0.0055, low, 0] as Vec3, right: [0, 0, -1] as Vec3, up: UP };
      const spot = (a: number, q: number): Vec2 => [-Math.cos(a) * q, Math.sin(a) * q];
      fine(d, () => {
        matt(d, CREAM);
        for (let k = 0; k <= hours; k++) {
          const inside = 0.03 + 0.94 * (k / hours);
          strokes(
            d,
            plane,
            [[spot(inside * Math.PI, r * 0.83), spot(inside * Math.PI, r * 0.87)]],
            0.006,
          );
          // Roman numbers, from six to six
          const hour = ((k + 5) % 12) + 1;
          const text = ROMAN[hour - 1]!;
          const w = 0.042;
          const c = Math.PI * inside;
          const [ex, ey] = [Math.sin(c), Math.cos(c)];
          const start = -((text.length - 1) * w) / 2;
          for (const [i, letter] of [...text].entries())
            for (const line of LETTERS[letter]!) {
              const [px, py] = spot(c, r * 0.925);
              const place = line.map(([u, v]): Vec2 => {
                const s = start + i * w + u * w * 0.8;
                return [px + ex * s - ey * v * 0.036, py + ey * s + ex * v * 0.036];
              });
              strokes(d, plane, [place], 0.0036);
            }
        }
        // Rays between sun and hours
        matt(d, [0.98, 0.9, 0.62]);
        for (let k = 1; k < 24; k++)
          strokes(
            d,
            plane,
            [
              [
                spot((k / 24) * Math.PI, r * 0.46),
                spot((k / 24) * Math.PI, r * (k % 2 ? 0.58 : 0.72)),
              ],
            ],
            0.004,
          );
        // Face of the sun
        matt(d, [0.66, 0.4, 0.1]);
        strokes(
          d,
          plane,
          [
            [
              [-0.2, 0.2],
              [-0.15, 0.225],
              [-0.1, 0.2],
            ],
            [
              [0.1, 0.2],
              [0.15, 0.225],
              [0.2, 0.2],
            ],
            Array.from({ length: 9 }, (_, i): Vec2 => [
              Math.cos(Math.PI * (1.18 + (i / 8) * 0.64)) * 0.17,
              0.2 + Math.sin(Math.PI * (1.18 + (i / 8) * 0.64)) * 0.12,
            ]),
          ],
          0.007,
        );
        // The star at four
        const four = (0.03 + 0.94 * (10 / 12)) * Math.PI;
        const [sx, sy] = spot(four, r * 0.72);
        matt(d, CORAL);
        const star = Array.from({ length: 10 }, (_, i): Vec3 => {
          const q = i % 2 ? 0.022 : 0.052;
          const a = (i / 10) * TAU + Math.PI / 2;
          return [0.0062, low + sy + Math.sin(a) * q, -(sx + Math.cos(a) * q)];
        });
        face(d, star, 1, 0, 0);
      });
      // The spot of light, a little before four
      const now = (0.03 + 0.94 * (9.45 / 12)) * Math.PI;
      const [lx, ly] = spot(now, r * 0.64);
      for (const [k, [q, tint, power]] of (
        [
          [0.17, [1, 0.84, 0.5], 0.05],
          [0.135, [1, 0.9, 0.62], 0.1],
          [0.1, [1, 0.95, 0.76], 0.16],
        ] as const
      ).entries()) {
        d.use('emissive', tint, 0, power);
        face(
          d,
          Array.from({ length: 22 }, (_, i): Vec3 => [
            0.007 + k * 0.0008,
            low + ly + Math.sin((i / 22) * TAU) * q * 1.12,
            -lx + Math.cos((i / 22) * TAU) * q,
          ]),
          1,
          0,
          0,
        );
      }
    },
  };
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const LETTERS: Record<string, readonly (readonly Vec2[])[]> = {
  I: [
    [
      [0, -1],
      [0, 1],
    ],
  ],
  V: [
    [
      [-0.4, 1],
      [0, -1],
      [0.4, 1],
    ],
  ],
  X: [
    [
      [-0.4, 1],
      [0.4, -1],
    ],
    [
      [-0.4, -1],
      [0.4, 1],
    ],
  ],
};

/** Case clock that has stood here longer than the field. */
export function longClock(x: number, z: number, turn: number, [hour, minute]: Vec2): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: 0.15, z: 0, hx: 0.15, hz: 0.25, top: 2.1 }],
    draw(d) {
      wood(d, 0.35);
      slab(d, 0.15, 0, 0, 0.15, 0.36, 0.25, 0, { bevel: 0.012 });
      slab(d, 0.13, 0.36, 0, 0.11, 1.5, 0.18, 0, { bevel: 0.006 });
      wood(d, 0.7);
      slab(d, 0.15, 1.5, 0, 0.14, 2.02, 0.24, 0, { bevel: 0.012 });
      slab(d, 0.15, 2.02, 0, 0.16, 2.07, 0.27, 0, { bevel: 0.01 });
      for (const [k, w] of [0.2, 0.12].entries())
        slab(d, 0.13, 2.07 + k * 0.04, 0, 0.12, 2.11 + k * 0.04, w, 0, { bevel: 0.01 });
      matt(d, [0.09, 0.1, 0.12]);
      panel(d, 0.2415, 0.5, 1.4, 0.12, -0.12);
      brass(d);
      rod(d, [0.247, 0.74, 0.012], [0.247, 1.4, 0], 0.005, 5);
      onWallRound(
        d,
        0.244,
        0.7,
        0.014,
        [
          [0.062, 0],
          [0.056, 0.01],
          [0, 0.014],
        ],
        18,
      );
      for (const b of [-0.07, 0.075]) rod(d, [0.25, 0.92 + b, b], [0.25, 1.08 + b, b], 0.017, 8);
      onWallRound(
        d,
        0.29,
        1.76,
        0,
        [
          [0.19, 0],
          [0.19, 0.01],
          [0.176, 0.012],
        ],
        24,
      );
      matt(d, CREAM);
      onWallRound(
        d,
        0.29,
        1.76,
        0,
        [
          [0.177, 0.009],
          [0, 0.009],
        ],
        24,
      );
      matt(d, INK);
      const board = hanging(0.3, 1.76, 0);
      const hand = (a: number, from: number, to: number, half: number): void =>
        strokes(
          d,
          board,
          [
            [
              [Math.sin(a) * from, Math.cos(a) * from],
              [Math.sin(a) * to, Math.cos(a) * to],
            ],
          ],
          half,
        );
      for (let k = 0; k < 12; k++) hand((k / 12) * TAU, 0.13, 0.16, 0.004);
      hand(((hour + minute / 60) / 12) * TAU, -0.02, 0.085, 0.006);
      hand((minute / 60) * TAU, -0.025, 0.13, 0.004);
    },
  };
}

/** Notes about the light, one line for each day. */
export function lightDiary(d: Draft, rng: Random): void {
  openBook(d, 0, 0, 0, 0, [0.24, 0.34, 0.46]);
  const board = { o: [0, 0.024, 0] as Vec3, right: [0, 0, -1] as Vec3, up: [-1, 0, 0] as Vec3 };
  matt(d, INK);
  for (const s of [-1, 1])
    for (let k = 0; k < 7; k++)
      strokes(
        d,
        board,
        scribble(rng, s > 0 ? 0.015 : -0.125, 0.06 - k * 0.022, 0.1, 0.009),
        0.0014,
      );
}
