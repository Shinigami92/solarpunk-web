import { iron, orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU, hoop } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { shade } from './home-things.ts';
import { FLAT, matt, turned } from './kitchen-things.ts';
import { KINDS } from './glass-market.ts';
import { HUES, lantern, lit } from './glass-things.ts';

/** Lanterns for the square: a cart full of them, and the great one that is not finished. */

/** Cart with lanterns for the square. It is loaded every evening. The handles point along x. */
export function lanternCart(x: number, z: number, turn: number): Piece {
  const [half, side, bed] = [0.78, 0.42, 0.52];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: half + 0.05, hz: side + 0.08, top: 1.95 },
    more: [{ x: 1.15, z: 0, hx: 0.32, hz: 0.32, top: 0.85 }],
    glow: { y: 1.3, power: 1.2 },
    draw(d) {
      const green: Vec3 = [0.1, 0.3, 0.3];
      matt(d, green);
      slab(d, 0, bed - 0.04, 0, half, bed, side, 0, FLAT);
      for (const s of [-1, 1]) {
        slab(d, 0, bed, s * side, half, bed + 0.16, 0.014, 0, { bevel: 0.004 });
        slab(d, s * half, bed, 0, 0.014, bed + 0.16, side, 0, { bevel: 0.004 });
      }
      wood(d, 0.35);
      for (const s of [-1, 1]) {
        slab(d, 0, bed + 0.16, s * side, half + 0.02, bed + 0.185, 0.024, 0, { bevel: 0.005 });
        rod(d, [half - 0.1, bed - 0.02, s * 0.32], [1.46, 0.84, s * 0.29], 0.02, 7);
        rod(d, [half - 0.12, bed, s * 0.34], [half - 0.06, 0, s * 0.34], 0.02, 6);
        for (const a of [-1, 1])
          rod(
            d,
            [a * (half - 0.04), bed, s * (side - 0.04)],
            [a * (half - 0.04), 1.92, s * (side - 0.04)],
            0.018,
            6,
          );
        rod(d, [-half, 1.92, s * (side - 0.04)], [half, 1.92, s * (side - 0.04)], 0.018, 6);
        const w: Vec3 = [-0.12, 0.36, s * (side + 0.07)];
        d.tube(hoop(...w, 0.335, 24, [1, 0, 0], [0, 1, 0]), 0.021, 6);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * TAU;
          rod(d, w, [w[0] + Math.cos(a) * 0.33, w[1] + Math.sin(a) * 0.33, w[2]], 0.01, 5);
        }
      }
      rod(d, [1.46, 0.84, -0.33], [1.46, 0.84, 0.33], 0.02, 7);
      for (const a of [-1, 0, 1])
        rod(d, [a * (half - 0.04), 1.92, -side], [a * (half - 0.04), 1.92, side], 0.015, 6);
      iron(d);
      rod(d, [-0.12, 0.36, -side - 0.11], [-0.12, 0.36, side + 0.11], 0.024, 8);
      for (let k = 0; k < 8; k++) {
        const [i, s] = [k % 4, k < 4 ? -1 : 1];
        const what = KINDS[(k * 5 + 2) % 6]!;
        const low = 1.3 + (k % 3) * 0.08;
        lantern(
          d.at(-0.57 + i * 0.38, low, s * 0.2, k),
          what,
          0.34,
          1.92 - low,
          HUES[(k * 3 + 1) % 10]!,
          { sides: what === 'star' ? 8 : 10 },
        );
      }
      // Those below lie in straw.
      matt(d, [0.8, 0.66, 0.34]);
      orb(d, 0, bed + 0.03, 0, 0.36, { tall: 0.3, sides: 12, rows: 5 });
      for (let k = 0; k < 6; k++)
        lantern(
          d.at(-0.5 + (k % 3) * 0.5, bed + 0.05, k < 3 ? -0.2 : 0.2, k),
          KINDS[(k * 5) % 5]!,
          0.32,
          0.36,
          HUES[(k * 3 + 5) % 10]!,
          { sides: 10 },
        );
    },
  };
}

/** Rings of the great lantern: radius and height. */
const GREAT: readonly Vec2[] = [
  [0.2, 0.34],
  [0.62, 0.62],
  [0.74, 1.06],
  [0.56, 1.5],
  [0.2, 1.78],
];

/**
 * The lantern for the middle of the square. It is taller than he is, and some of its panes are still
 * missing, so one can look inside.
 */
export function greatLantern(x: number, z: number, turn: number): Piece {
  const n = 10;
  const missing = new Set([11, 12, 21, 3, 34, 26]);
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.66, hz: 0.66, top: 1.95 },
    glow: { y: 1.1, power: 1.5 },
    draw(d) {
      const at = (i: number, j: number, inside = 0): Vec3 => {
        const [r, y] = GREAT[j]!;
        const a = (i / n) * TAU;
        return [Math.cos(a) * (r - inside), y, Math.sin(a) * (r - inside)];
      };
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < n; i++) {
          if (missing.has(j * n + i)) continue;
          const hue = HUES[(i + j * 3) % 10]!;
          for (const inside of [0, 0.012]) {
            lit(d, shade(hue, inside ? 0.7 : 1), 0.05);
            const [a, b, c, e] = [
              at(i, j, inside),
              at(i + 1, j, inside),
              at(i + 1, j + 1, inside),
              at(i, j + 1, inside),
            ];
            if (inside) d.quad(a, b, c, e);
            else d.quad(b, a, e, c);
          }
        }
      brass(d);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 4; j++) rod(d, at(i, j, -0.004), at(i, j + 1, -0.004), 0.014, 6);
      for (let j = 0; j < 5; j++) {
        d.tube(hoop(0, GREAT[j]![1], 0, GREAT[j]![0] + 0.004, n), 0.015, 6);
        for (let i = 0; i < n; i++) orb(d, ...at(i, j, -0.006), 0.024, { sides: 6, rows: 4 });
      }
      turned(
        d,
        [0, 1.78, 0],
        [
          [0.21, 0],
          [0.19, 0.05],
          [0.07, 0.1],
          [0.04, 0.17],
          [0, 0.175],
        ],
        14,
      );
      d.tube(hoop(0, 2.0, 0, 0.06, 14, [1, 0, 0], [0, 1, 0]), 0.012, 6);
      // The lamp inside, and the trestle that holds all of it
      lit(d, [1, 0.8, 0.5], 0.3);
      orb(d, 0, 1.06, 0, 0.13, { sides: 12, rows: 8 });
      iron(d);
      rod(d, [0, 0.34, 0], [0, 0.95, 0], 0.016, 7);
      wood(d, 0.4);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.3;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        rod(d, [c * 0.6, 0, s * 0.6], [c * 0.22, 0.34, s * 0.22], 0.032, 7);
        rod(d, [c * 0.44, 0.15, s * 0.44], [-s * 0.44, 0.15, c * 0.44], 0.018, 6);
      }
      turned(
        d,
        [0, 0.29, 0],
        [
          [0.27, 0],
          [0.28, 0.02],
          [0.27, 0.05],
          [0, 0.05],
        ],
        16,
      );
    },
  };
}
