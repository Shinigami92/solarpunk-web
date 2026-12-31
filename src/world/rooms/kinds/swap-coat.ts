import { iron, orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU, curve, hoop } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { CREAM, cloth, flat, glaze, matt, mix, shade, turned } from './home-things.ts';
import { round } from './pottery-things.ts';
import { envelope } from './school-letters.ts';
import { tag } from './workshop-goods.ts';
import { dye } from './swap-clothes.ts';

/** The coat of seven owners and the dress of three weddings. */

/** Radius of the coat of seven owners: half the width and the depth at a height. */
const COAT: readonly (readonly [number, number, number])[] = [
  [0.3, 0.33, 0.27],
  [0.55, 0.285, 0.23],
  [0.8, 0.235, 0.18],
  [1.0, 0.205, 0.145],
  [1.2, 0.225, 0.155],
  [1.36, 0.235, 0.14],
  [1.46, 0.17, 0.105],
  [1.52, 0.075, 0.07],
];

/** Coat that every one of its seven owners has mended with a piece of his own. It looks along x. */
export function coatOfSeven(x: number, z: number, turn: number): Piece {
  const lift = 0.16;
  return {
    x,
    z,
    turn,
    large: true,
    more: [...round(0.56, lift), ...round(0.34, 1.75)],
    glow: { x: 1.1, y: 1.9, power: 1.9 },
    draw(outer, rng) {
      wood(outer, 0.2);
      turned(
        outer,
        0,
        0,
        0,
        [
          [0.6, 0],
          [0.6, lift - 0.02],
          [0.58, lift],
          [0, lift],
        ],
        28,
      );
      brass(outer);
      outer.tube(hoop(0, lift - 0.05, 0, 0.602, 28), 0.007, 4);
      const d = outer.at(0, lift - 0.06, 0, 0);
      const on = (a: number, y: number, out = 0): Vec3 => {
        const k = Math.max(0, COAT.findIndex(([h], i) => i > 0 && h >= y) - 1);
        const [h0, w0, e0] = COAT[k]!;
        const [h1, w1, e1] = COAT[k + 1]!;
        const t = (y - h0) / (h1 - h0);
        const fold = 1 + 0.07 * Math.max(0, 1 - y) * Math.cos(a * 9);
        const [w, e] = [(w0 + (w1 - w0) * t) * fold + out, (e0 + (e1 - e0) * t) * fold + out];
        return [Math.cos(a) * e, y, Math.sin(a) * w];
      };
      // Seven pieces of cloth. The angle runs from the front opening once around.
      const pieces: readonly (readonly [number, number, number, number, Vec3, boolean])[] = [
        [0.04, 2.1, 0.3, 0.8, [0.08, 0.46, 0.66], false],
        [2.1, 4.3, 0.3, 1.0, [0.86, 0.2, 0.12], false],
        [4.3, TAU - 0.04, 0.3, 0.62, [1.2, 0.8, 0.12], false],
        [0.04, 1.5, 0.8, 1.52, [0.2, 0.62, 0.24], false],
        [1.5, 4.3, 1.0, 1.52, [0.56, 0.2, 0.62], false],
        [4.3, TAU - 0.04, 0.62, 1.12, [1.15, 0.4, 0.1], false],
        [4.3, TAU - 0.04, 1.12, 1.52, [0.86, 0.16, 0.3], false],
      ];
      for (const [a0, a1, y0, y1, tint, striped] of [
        ...pieces,
        [1.5, 2.1, 0.8, 1.0, [0.56, 0.2, 0.62], false] as const,
      ]) {
        const across = Math.max(2, Math.round((a1 - a0) * 4));
        const rows = Math.max(1, Math.round((y1 - y0) / 0.12));
        cloth(d, tint, striped);
        d.grid(across, rows, false, (i, j, p) => {
          const a = a1 + ((a0 - a1) * i) / across;
          p.set([...on(a, y0 + ((y1 - y0) * j) / rows), a * 0.3, y0 + ((y1 - y0) * j) / rows]);
        });
      }
      // The inside is dark, and shows at the front and at the hem.
      cloth(d, [0.24, 0.1, 0.08]);
      d.grid(16, 1, true, (i, j, p) => {
        const a = ((i % 16) / 16) * TAU;
        p.set([...on(a, j ? 1.0 : 0.301, -0.012), a, j]);
      });
      // Large stitches along the seams, each in another colour
      const seams: readonly (readonly [Vec2, Vec2])[] = [
        [
          [0.1, 0.8],
          [2.1, 0.8],
        ],
        [
          [2.1, 0.32],
          [2.1, 1.0],
        ],
        [
          [1.5, 0.82],
          [1.5, 1.46],
        ],
        [
          [2.1, 1.0],
          [4.3, 1.0],
        ],
        [
          [4.3, 0.32],
          [4.3, 1.46],
        ],
        [
          [4.3, 0.62],
          [6.2, 0.62],
        ],
        [
          [4.3, 1.12],
          [6.2, 1.12],
        ],
      ];
      for (const [k, [[a0, y0], [a1, y1]]] of seams.entries()) {
        cloth(d, k % 2 ? CREAM : [0.94, 0.78, 0.3]);
        const count = Math.round(Math.hypot((a1 - a0) * 0.22, y1 - y0) / 0.034);
        for (let i = 0; i < count; i++) {
          const [a, y] = [
            a0 + (a1 - a0) * ((i + 0.5) / count),
            y0 + (y1 - y0) * ((i + 0.5) / count),
          ];
          const across = a0 === a1;
          rod(
            d,
            on(a - (across ? 0.07 : 0.012), y - (across ? 0 : 0.014), 0.003),
            on(a + (across ? 0.07 : 0.012), y + (across ? 0 : 0.014), 0.003),
            0.0028,
            3,
          );
        }
      }
      // Sleeves of two different coats
      for (const [s, tint, cuff] of [
        [1, [0.72, 0.5, 0.16], [0.1, 0.34, 0.46]],
        [-1, [0.1, 0.36, 0.36], [0.72, 0.16, 0.24]],
      ] as const) {
        const line = curve(
          [
            [0, 1.4, s * 0.19],
            [0.03, 1.2, s * 0.3],
            [0.07, 0.95, s * 0.335],
            [0.13, 0.74, s * 0.32],
          ],
          8,
        );
        cloth(d, tint);
        d.tube(line, (t) => 0.077 - 0.018 * t, 9);
        cloth(d, cuff, true);
        rod(d, [0.112, 0.8, s * 0.325], [0.136, 0.72, s * 0.319], 0.067, 9);
        // Patch at the elbow
        cloth(d, cuff);
        orb(d, 0.01, 1.07, s * 0.355, 0.05, { tall: 1.3, sides: 8, rows: 5 });
      }
      // Wide collar and seven buttons, none like the other
      cloth(d, [0.62, 0.18, 0.12]);
      for (const s of [-1, 1])
        d.tube(
          curve(
            [
              [-0.07, 1.54, s * 0.02],
              [0, 1.54, s * 0.085],
              [0.11, 1.45, s * 0.08],
              [0.165, 1.28, s * 0.035],
            ],
            6,
          ),
          (t) => 0.036 - 0.012 * t,
          6,
          0.6,
        );
      for (let k = 0; k < 7; k++) {
        const y = 0.46 + k * 0.12;
        const [ox, , oz] = on(0.12, y, 0.006);
        glaze(d, dye((k * 0.37) % 1));
        orb(d, ox, y, oz, 0.017 + (k % 3) * 0.003, { tall: 1, sides: 8, rows: 4 });
      }
      // Seven tags with seven names hang from the pocket, next to a letter.
      const [px, , pz] = on(-0.75, 0.72, 0.006);
      cloth(d, [0.72, 0.16, 0.24]);
      const pocket = d.at(px, 0.72, pz, -0.75);
      slab(pocket, 0.004, -0.15, 0, 0.007, 0, 0.075, 0, flat);
      envelope(
        pocket,
        { o: [0.0, 0.03, 0], right: [0, 0.12, -0.99], up: [0, 0.99, 0.12] },
        rng,
        [0.94, 0.88, 0.72],
        0.8,
      );
      for (let k = 0; k < 7; k++) {
        const a = 0.5 + k * 0.05;
        const [tx, , tz] = on(a, 1.0 - k * 0.075, 0.012);
        tag(d, [tx, 1.0 - k * 0.075, tz], a, mix(dye(k / 7), CREAM, 0.55));
      }
      wood(d, 0.4);
      orb(d, 0, 1.6, 0, 0.055, { tall: 1.3, sides: 10, rows: 7 });
      iron(d);
      rod(d, [0, 0.06, 0], [0, 0.5, 0], 0.02, 7);
    },
  };
}

/** Dress that has danced at three weddings. Each one has left a ribbon. */
export function weddingDress(x: number, z: number, turn: number): Piece {
  const line: readonly (readonly [number, number, number])[] = [
    [0.03, 0.44, 0.44],
    [0.3, 0.38, 0.38],
    [0.62, 0.27, 0.26],
    [0.88, 0.155, 0.13],
    [0.96, 0.13, 0.1],
    [1.1, 0.155, 0.12],
    [1.24, 0.17, 0.115],
    [1.33, 0.13, 0.07],
  ];
  return {
    x,
    z,
    turn,
    large: true,
    more: round(0.42, 1.5),
    draw(d) {
      const n = 32;
      const tint: Vec3 = [1.6, 1.5, 1.36];
      for (const [low, high, by] of [
        [0, 4, 1],
        [4, line.length - 1, 0.94],
      ] as const) {
        cloth(d, shade(tint, by));
        d.grid(
          n,
          high - low,
          true,
          (i, j, p) => {
            const [y, w, e] = line[low + j]!;
            const a = (-(i % n) / n) * TAU;
            const fold = 1 + (low ? 0 : 0.075 * Math.max(0, 1 - y)) * Math.cos(a * 8);
            p.set([Math.cos(a) * e * fold, y, Math.sin(a) * w * fold, i * 0.08, y]);
          },
          (i) => shade(tint, by * (low ? 1 : 0.9 + 0.12 * Math.cos((i / n) * TAU * 8))),
        );
      }
      for (const s of [-1, 1]) {
        cloth(d, tint);
        orb(d, 0, 1.3, s * 0.165, 0.075, { tall: 0.9, sides: 9, rows: 6 });
      }
      // Three ribbons around the waist, and their ends
      for (const [k, hue] of [0.95, 0.55, 0.2].entries()) {
        const y = 0.93 + k * 0.028;
        cloth(d, dye(hue));
        turned(
          d,
          0,
          y,
          0,
          [
            [0.139 + k * 0.004, 0],
            [0.142 + k * 0.004, 0.012],
            [0.139 + k * 0.004, 0.024],
          ],
          18,
        );
        const o = -0.05 + k * 0.05;
        for (const s of [-1, 1]) {
          orb(d, 0.145, y + 0.012, o + s * 0.03, 0.024, { tall: 0.7, sides: 7, rows: 4 });
          d.tube(
            curve(
              [
                [0.15, y, o],
                [0.215, 0.72, o + s * 0.03],
                [0.34, 0.42 + k * 0.05, o + s * 0.055],
              ],
              4,
            ),
            0.012,
            4,
            0.35,
          );
        }
      }
      // Embroidered flowers along the hem
      for (let k = 0; k < 16; k++) {
        const a = ((k + 0.5) / 16) * TAU;
        glaze(d, dye((k * 0.13) % 1));
        orb(d, Math.cos(a) * 0.425, 0.13 + (k % 2) * 0.05, Math.sin(a) * 0.425, 0.016, {
          sides: 6,
          rows: 3,
        });
      }
      wood(d, 0.4);
      rod(d, [0, 1.3, 0], [0, 1.44, 0], 0.03, 8);
      orb(d, 0, 1.46, 0, 0.045, { sides: 9, rows: 5 });
      // A wreath of flowers from the last one
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        matt(d, k % 3 ? dye((k * 0.21) % 1) : [0.2, 0.42, 0.16]);
        orb(d, Math.cos(a) * 0.085, 1.42, Math.sin(a) * 0.085, 0.022, { sides: 6, rows: 4 });
      }
    },
  };
}
