import { orb, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { lathe } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { candle } from './bath-things.ts';
import { sheetOn, wolfHead } from './theatre-flat.ts';
import { CREAM, INK, times } from './theatre-heads.ts';

/** Shadows on a wall, twice as good as the puppets, and the hands that move them. */

/** Table with a candle, small figures on sticks, and their large shadows on the wall behind it. */
export function shadowPlay(x: number, z: number, turn: number, wall: Vec3): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: 1.0, z: 0, hx: 0.24, hz: 0.62, top: 0.6 }],
    glow: { x: 0.6, y: 1.6, power: 1.7 },
    draw(d) {
      // Light of the candle on the wall, and the shadows in it
      const p = sheetOn(d, 0.004, 0.42, 0, 1, { step: 0.0008 });
      const at = (by: number): Vec3 => [wall[0] * by, wall[1] * by * 0.86, wall[2] * by * 0.72];
      p.oval(at(1.9), 0, 1.55, 1.7, 0.93, 0, 40);
      p.oval(at(2.5), 0, 1.55, 1.5, 0.8, 0, 40);
      const DARK = at(0.42);
      p.area(DARK, wolfHead(-0.74, 1.5, 0.98));
      // A bird of two hands
      p.area(DARK, [
        [0.42, 1.86],
        [0.56, 1.92],
        [0.62, 2.02],
        [0.7, 1.98],
        [0.68, 1.9],
        [0.86, 1.96],
        [1.02, 2.14],
        [1.18, 2.2],
        [1.1, 1.98],
        [0.9, 1.78],
        [0.7, 1.74],
        [0.5, 1.78],
        [0.3, 1.74],
        [0.08, 1.8],
        [-0.02, 2.02],
        [0.06, 2.22],
        [0.16, 2.02],
        [0.28, 1.9],
      ]);
      // King with his crown of leaves
      p.oval(DARK, 0.62, 1.2, 0.27, 0.23, 0, 20);
      for (const a of [0.8, 1.2, 1.57, 1.95, 2.35])
        p.area(DARK, [
          [0.62 + Math.cos(a - 0.12) * 0.2, 1.24 + Math.sin(a - 0.12) * 0.16],
          [0.62 + Math.cos(a + 0.12) * 0.2, 1.24 + Math.sin(a + 0.12) * 0.16],
          [0.62 + Math.cos(a) * 0.5, 1.22 + Math.sin(a) * 0.42],
        ]);
      p.area(DARK, [
        [0.42, 1.03],
        [0.82, 1.03],
        [0.96, 0.72],
        [0.28, 0.72],
      ]);

      const m = d.at(1.0, 0, 0, 0);
      wood(m, 0.4);
      slab(m, 0, 0.56, 0, 0.24, 0.6, 0.62, 0, { bevel: 0.01 });
      for (const a of [-0.18, 0.18])
        for (const b of [-0.54, 0.54]) slab(m, a, 0, b, 0.022, 0.56, 0.022, 0, { bevel: 0 });
      brass(m);
      lathe(
        m,
        0.08,
        0,
        [
          [0.075, 0.6],
          [0.075, 0.61],
          [0.02, 0.625],
          [0.02, 0.66],
          [0.035, 0.67],
        ],
        12,
        { plain: true },
      );
      candle(m, 0.08, 0.67, 0, 0.13, 0.024);
      // The same figures, half as large
      const stand = (
        b: number,
        high: number,
        draw: (q: ReturnType<typeof sheetOn>) => void,
      ): void => {
        wood(m, 0.7);
        slab(m, -0.1, 0.6, b, 0.05, 0.625, 0.05, 0, { bevel: 0.006 });
        m.use('iron', [0.4, 0.4, 0.42], 0.2, 0.4);
        m.tube(
          [
            [-0.1, 0.62, b],
            [-0.1, high, b],
          ],
          0.004,
          4,
        );
        for (const way of [0, Math.PI]) {
          const own = m.at(-0.1, 0, b, way);
          draw(sheetOn(own, 0.004, high, 0, way ? 1 : 1, { step: 0.0004 }));
        }
      };
      stand(0.4, 0.86, (q) => q.area([0.1, 0.08, 0.09], wolfHead(0, 0, 0.34)));
      stand(-0.12, 1.04, (q) =>
        q.area(
          [0.1, 0.08, 0.09],
          [
            [-0.2, 0.1],
            [-0.1, 0.02],
            [0, 0.0],
            [0.1, 0.02],
            [0.2, 0.1],
            [0.12, -0.05],
            [0, -0.07],
            [-0.12, -0.05],
          ],
        ),
      );
      stand(-0.42, 0.88, (q) => {
        q.oval([0.1, 0.08, 0.09], 0, 0, 0.1, 0.085, 0, 14);
        q.area(
          [0.1, 0.08, 0.09],
          [
            [-0.07, 0.05],
            [0.07, 0.05],
            [0.1, 0.18],
            [0.03, 0.12],
            [0, 0.2],
            [-0.03, 0.12],
            [-0.1, 0.18],
          ],
        );
        q.area(
          [0.1, 0.08, 0.09],
          [
            [-0.07, -0.06],
            [0.07, -0.06],
            [0.13, -0.2],
            [-0.13, -0.2],
          ],
        );
      });
    },
  };
}

/** Board with the hands of the neighbours, carved from wood. A name stands below each pair. */
export function hands(x: number, y: number, z: number, turn: number): Piece {
  const tones: readonly Vec3[] = [
    [0.5, 0.3, 0.18],
    [0.82, 0.6, 0.42],
    [0.34, 0.2, 0.13],
    [0.9, 0.72, 0.56],
    [0.62, 0.4, 0.25],
    [0.86, 0.64, 0.46],
    [0.42, 0.25, 0.16],
    [0.72, 0.5, 0.34],
  ];
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.5);
      slab(d, 0.012, -0.36, 0, 0.012, 0.36, 0.72, 0, { bevel: 0.006 });
      tones.forEach((tint, k) => {
        const [col, row] = [k % 4, Math.floor(k / 4)];
        const [b, v] = [0.525 - col * 0.35, 0.14 - row * 0.34];
        for (const s of [-1, 1]) {
          const own = d.at(0.03, 0, b + s * 0.055, 0);
          own.use('plaster', tint, 0.1, 0.4);
          const long = 0.9 + 0.25 * rng.next();
          orb(own, 0.01, v, 0, 0.03, { tall: 1.15, sides: 8, rows: 5 });
          for (let f = 0; f < 4; f++) {
            const e = (f - 1.5) * 0.0145;
            const l = (0.058 + 0.012 * Math.sin((f + 0.7) * 1.2)) * long;
            own.tube(
              [
                [0.012, v + 0.02, e],
                [0.018, v + 0.03 + l * 0.6, e * 1.25],
                [0.024, v + 0.026 + l, e * 1.3],
              ],
              0.0068,
              5,
            );
          }
          own.tube(
            [
              [0.014, v - 0.005, -s * 0.022],
              [0.022, v + 0.018, -s * 0.044],
              [0.026, v + 0.04, -s * 0.05],
            ],
            0.008,
            5,
          );
          own.use('fabric', times(tones[(k + 3) % 8]!, 1.1), 0.1, 0.05);
          lathe(
            own,
            0.01,
            0,
            [
              [0.03, v - 0.06],
              [0.026, v - 0.03],
              [0.018, v - 0.022],
            ],
            8,
            { plain: true },
          );
        }
        const p = sheetOn(d, 0.026, v - 0.115, b);
        p.area(CREAM, [
          [-0.09, -0.02],
          [0.09, -0.02],
          [0.09, 0.02],
          [-0.09, 0.02],
        ]);
        p.line(
          INK,
          Array.from({ length: 9 }, (_, i): Vec2 => [
            -0.065 + i * 0.016,
            0.007 * Math.sin(i * 2.3 + k * 1.7),
          ]),
          0.0022,
        );
      });
    },
  };
}
