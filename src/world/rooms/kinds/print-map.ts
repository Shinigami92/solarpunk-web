import { rod } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { BLACK, ellipse, inkOn, type Box, type Ink } from './print-paper.ts';
import { INDIGO, REED } from './print-wood.ts';
import { hanging, INK, sheet } from './study-paper.ts';
import { bow2 } from './theatre-flat.ts';

/** Map of the quarter by Mateo. The sea monster in the canal is by his daughter. */
export function quarterMap(x: number, y: number, z: number, turn: number): Piece {
  const [wide, high] = [3.0, 1.72];
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      const wall = hanging(0.012, 0, 0);
      sheet(d, wall, wide, high, REED);
      wood(d, 0.3);
      for (const s of [-1, 1])
        rod(
          d,
          [0.018, (s * high) / 2, -wide / 2 - 0.07],
          [0.018, (s * high) / 2, wide / 2 + 0.07],
          0.02,
          8,
        );
      const p = inkOn(d, wall, 1, 0.0006);
      const bend = (points: readonly Vec2[], steps: number): Vec2[] =>
        curve(
          points.map(([u, v]): Vec3 => [u, v, 0]),
          steps,
        ).map(([u, v]): Vec2 => [u, v]);
      const main = bend(
        [
          [-1.42, -0.3],
          [-0.9, -0.12],
          [-0.35, -0.3],
          [0.2, 0.02],
          [0.75, -0.08],
          [1.42, 0.27],
        ],
        30,
      );
      const north = bend(
        [
          [0.1, -0.02],
          [-0.15, 0.3],
          [-0.6, 0.45],
          [-0.74, 0.78],
        ],
        14,
      );
      const south = bend(
        [
          [0.7, -0.06],
          [0.85, -0.4],
          [0.62, -0.78],
        ],
        10,
      );
      p.line(INDIGO, main, 0.135);
      p.line(INDIGO, north, 0.066);
      p.line(INDIGO, south, 0.076);
      p.line([0.42, 0.68, 0.72], main, 0.122);
      p.line([0.42, 0.68, 0.72], north, 0.054);
      p.line([0.42, 0.68, 0.72], south, 0.064);
      // The water ends at the margin.
      p.boxes(REED, [
        [-1.5, -0.86, -1.44, 0.86],
        [1.44, -0.86, 1.5, 0.86],
        [-1.44, 0.8, 1.44, 0.86],
        [-1.44, -0.86, 1.44, -0.8],
      ]);
      // Houses in rows, wherever there is no water
      const ways = [
        ...main.map((q) => [q, 0.22] as const),
        ...[...north, ...south].map((q) => [q, 0.14] as const),
      ];
      const roofs: Box[] = [];
      const shades: Box[] = [];
      const trees: Vec2[] = [];
      for (let i = 0; i < 21; i++)
        for (let k = 0; k < 11; k++) {
          const [u, v] = [-1.36 + i * 0.136 + ((k * 3) % 5) * 0.008, -0.72 + k * 0.142];
          if (ways.some(([[a, b], r]) => Math.hypot(a - u, b - v) < r)) continue;
          if (u > 0.92 && v < -0.36) continue;
          const pick = (i * 7 + k * 11) % 9;
          if (pick < 2) {
            trees.push([u, v]);
            continue;
          }
          const [a, b] = [0.026 + (pick % 3) * 0.009, 0.024 + (pick % 4) * 0.007];
          roofs.push([u - a, v - b, u + a, v + b]);
          shades.push([u - a, v - b, u + a, v]);
        }
      p.boxes([0.76, 0.36, 0.2], roofs);
      p.boxes([0.56, 0.23, 0.13], shades);
      p.together(() => {
        for (const [u, v] of trees) p.area([0.34, 0.5, 0.24], ellipse(u, v, 0.036, 0.034, 0, 9));
      });
      // Bridges
      for (const [tint, half] of [
        [INK, 0.03],
        [REED, 0.022],
      ] as const)
        p.together(() => {
          for (const [k, a] of [
            [5, 1.5],
            [13, 2.1],
            [21, 1.6],
            [26, 2.0],
          ] as const) {
            const [u, v] = main[k]!;
            const [c, s] = [Math.cos(a) * 0.2, Math.sin(a) * 0.2];
            p.line(
              tint,
              [
                [u - c, v - s],
                [u + c, v + s],
              ],
              half,
            );
          }
        });
      // Rose of the winds
      for (const odd of [1, 0])
        p.together(() => {
          for (let k = odd; k < 8; k += 2) {
            const a = (k / 8) * TAU;
            const r = odd ? 0.1 : 0.2;
            const [c, s] = [Math.cos(a), Math.sin(a)];
            p.area(odd ? INDIGO : [0.76, 0.2, 0.1], [
              [1.2 + c * r, -0.6 + s * r],
              [1.2 - s * 0.028, -0.6 + c * 0.028],
              [1.2 + s * 0.028, -0.6 - c * 0.028],
            ]);
          }
        });
      monster(p);
      for (const [a, b] of [
        [-1.44, -0.8],
        [-1.44, 0.8],
      ] as const) {
        p.line(
          INK,
          [
            [a, b],
            [1.44, b],
          ],
          0.004,
        );
        p.line(
          INK,
          [
            [b * 1.8, -0.8],
            [b * 1.8, 0.8],
          ],
          0.004,
        );
      }
    },
  };
}

/** Much too large, in crayon, and in a very good mood. */
function monster(p: Ink): void {
  const green: Vec3 = [0.2, 0.6, 0.16];
  const pink: Vec3 = [0.93, 0.36, 0.52];
  for (const [u, v, r] of [
    [-1.12, -0.2, 0.09],
    [-0.88, -0.14, 0.12],
    [-0.6, -0.2, 0.135],
  ] as const) {
    p.area(green, bow2(u, v - 0.05, r, 0, Math.PI, 12));
    p.area([0.42, 0.68, 0.72], bow2(u, v - 0.052, r * 0.45, 0, Math.PI, 9));
    p.area(pink, ellipse(u - r * 0.3, v + r * 0.32, r * 0.13, r * 0.13, 0, 8));
    p.area(pink, ellipse(u + r * 0.34, v + r * 0.26, r * 0.11, r * 0.11, 0, 8));
    for (const a of [1.1, 1.57, 2.05])
      p.area(pink, [
        [u + Math.cos(a - 0.17) * r * 0.97, v - 0.05 + Math.sin(a - 0.17) * r * 0.97],
        [u + Math.cos(a + 0.17) * r * 0.97, v - 0.05 + Math.sin(a + 0.17) * r * 0.97],
        [u + Math.cos(a) * r * 1.33, v - 0.05 + Math.sin(a) * r * 1.33],
      ]);
  }
  p.line(
    green,
    [
      [-0.4, -0.3],
      [-0.33, -0.12],
      [-0.27, 0.06],
    ],
    0.055,
  );
  p.area(green, ellipse(-0.2, 0.1, 0.15, 0.095, 0.1, 16));
  p.area([0.97, 0.95, 0.88], ellipse(-0.24, 0.155, 0.04, 0.045, 0, 12));
  p.area(BLACK, ellipse(-0.23, 0.155, 0.018, 0.022, 0, 9));
  p.line(BLACK, bow2(-0.15, 0.1, 0.075, Math.PI * 1.1, Math.PI * 1.95, 8), 0.007);
  for (const u of [-0.19, -0.13])
    p.area(
      [0.97, 0.95, 0.88],
      [
        [u - 0.013, 0.036],
        [u + 0.013, 0.036],
        [u, 0.008],
      ],
    );
  // It wears a hat.
  p.area(
    [0.95, 0.66, 0.1],
    [
      [-0.28, 0.2],
      [-0.12, 0.2],
      [-0.19, 0.36],
    ],
  );
  p.area(pink, ellipse(-0.19, 0.365, 0.022, 0.022, 0, 9));
  // Heart that follows it
  p.area(pink, ellipse(0.02, 0.24, 0.022, 0.022, 0, 9));
  p.area(pink, ellipse(0.055, 0.24, 0.022, 0.022, 0, 9));
  p.area(pink, [
    [-0.002, 0.234],
    [0.077, 0.234],
    [0.037, 0.18],
  ]);
}
