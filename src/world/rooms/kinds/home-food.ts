import type { Random } from '../../random.ts';
import { iron, orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { bowl, bread, spotAt } from './bakery-things.ts';
import { LEAF, flat, shade, glaze, matt, turned, cutlery } from './home-things.ts';

/** What stands on a stove or lies in a bowl. */

export const FRUITS = {
  apple: [
    [0.72, 0.09, 0.05],
    [0.8, 0.3, 0.08],
    [0.5, 0.56, 0.12],
  ],
  tomato: [
    [0.82, 0.1, 0.04],
    [0.86, 0.2, 0.05],
    [0.88, 0.42, 0.06],
  ],
  pear: [
    [0.66, 0.68, 0.16],
    [0.78, 0.7, 0.2],
    [0.7, 0.5, 0.16],
  ],
  lemon: [
    [0.95, 0.74, 0.1],
    [0.98, 0.8, 0.18],
  ],
  plum: [
    [0.2, 0.08, 0.26],
    [0.28, 0.1, 0.3],
    [0.24, 0.14, 0.34],
  ],
  orange: [
    [0.92, 0.42, 0.05],
    [0.94, 0.5, 0.08],
    [0.9, 0.38, 0.04],
  ],
} satisfies Record<string, Vec3[]>;
export type Fruit = keyof typeof FRUITS;

export function fruit(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  r: number,
  kind: Fruit,
  /** In a heap nobody sees the stalks. */
  heaped = false,
): void {
  glaze(d, shade(rng.pick<Vec3>(FRUITS[kind]), rng.range(0.85, 1.12)));
  if (heaped) return orb(d, x, y + r * 0.88, z, r, { tall: 0.9, sides: 6, rows: 4 });
  orb(d, x, y + r * 0.88, z, r, { tall: 0.9, sides: 7, rows: 5, dent: kind === 'plum' ? 0 : 0.2 });
  matt(d, kind === 'tomato' ? LEAF : [0.2, 0.13, 0.06]);
  const lean = rng.range(-0.01, 0.01);
  d.tube(
    [
      [x, y + r * 1.4, z],
      [x + lean, y + r * 2.05, z + lean],
    ],
    0.0025,
    3,
  );
}

/** Bowl with a heap of fruit. */
export function fruitBowl(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  r: number,
  tint: Vec3,
  kind: Fruit,
  count = 9,
): void {
  bowl(d, x, y, z, r, tint);
  const size = r * 0.29;
  for (let k = 0; k < count; k++) {
    const a = k * 2.4;
    const q = Math.sqrt((k + 0.2) / count) * r * 0.66;
    const heap = r * 0.2 + (1 - (q / r) ** 2) * r * 0.5;
    fruit(d, rng, x + Math.cos(a) * q, y + heap, z + Math.sin(a) * q, size, kind);
  }
}

/** Loaf on a board, already cut, with a knife. The board lies along z. */
export function breadBoard(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  turn: number,
): void {
  const o = d.at(x, y, z, turn);
  wood(o, 0.8);
  slab(o, 0, 0, 0, 0.13, 0.02, 0.22, 0, { bevel: 0.006 });
  bread(o, spotAt(0, 0.02, 0.06, Math.PI / 2), 0.26, 0.13, 0.11, 3, 1);
  matt(o, [0.88, 0.68, 0.42]);
  for (let k = 0; k < 3; k++)
    slab(
      o,
      rng.range(-0.02, 0.02),
      0.02 + k * 0.012,
      -0.13,
      0.045,
      0.031 + k * 0.012,
      0.04,
      k * 0.4,
      flat,
    );
  cutlery(o, 0.02, 0.02, -0.2, 0.3, 'knife', 1.5);
}

/** Cooking pot with two handles. Without a lid it shows what is in it. */
export function casserole(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  tall: number,
  tint: Vec3,
  soup?: Vec3,
): void {
  glaze(d, tint);
  turned(
    d,
    x,
    y,
    z,
    [
      [r * 0.92, 0],
      [r, 0.02],
      [r, tall - 0.01],
      [r * 1.05, tall],
      [r * 0.95, tall],
      [r * 0.94, tall * 0.8],
    ],
    16,
  );
  if (soup) {
    matt(d, soup);
    turned(
      d,
      x,
      y,
      z,
      [
        [r * 0.95, tall * 0.8],
        [0, tall * 0.82],
      ],
      16,
    );
    // What swims in it
    for (let k = 0; k < 9; k++) {
      const [a, q] = [k * 2.4, r * 0.8 * Math.sqrt((k + 0.5) / 9)];
      matt(
        d,
        [
          [0.86, 0.36, 0.06],
          [0.3, 0.5, 0.14],
          [0.86, 0.74, 0.44],
        ][k % 3] as unknown as Vec3,
      );
      orb(d, x + Math.cos(a) * q, y + tall * 0.815, z + Math.sin(a) * q, r * 0.09, {
        tall: 0.5,
        sides: 5,
        rows: 3,
      });
    }
  } else {
    glaze(d, shade(tint, 0.9));
    turned(
      d,
      x,
      y,
      z,
      [
        [r * 1.05, tall],
        [r * 1.03, tall + 0.012],
        [r * 0.5, tall + 0.035],
        [0, tall + 0.04],
      ],
      16,
    );
    brass(d);
    orb(d, x, y + tall + 0.055, z, 0.018, { sides: 7, rows: 4 });
  }
  glaze(d, shade(tint, 0.8));
  for (const s of [-1, 1])
    d.tube(
      [
        [x - 0.04, y + tall * 0.78, z + s * r * 0.98],
        [x - 0.03, y + tall * 0.8, z + s * (r + 0.035)],
        [x + 0.03, y + tall * 0.8, z + s * (r + 0.035)],
        [x + 0.04, y + tall * 0.78, z + s * r * 0.98],
      ],
      0.008,
      5,
    );
}

/** Pan whose handle points to `turn`. */
export function pan(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  turn: number,
  tint: Vec3,
): void {
  glaze(d, tint);
  turned(
    d,
    x,
    y,
    z,
    [
      [r * 0.8, 0],
      [r, 0.045],
      [r * 0.96, 0.046],
      [r * 0.78, 0.008],
      [0, 0.008],
    ],
    14,
  );
  wood(d, 0.2);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  rod(
    d,
    [x + c * r * 0.95, y + 0.036, z + s * r * 0.95],
    [x + c * (r + 0.19), y + 0.06, z + s * (r + 0.19)],
    0.011,
    6,
  );
}

/** Kettle with a bow. */
export function kettle(d: Draft, x: number, y: number, z: number, turn: number, tint: Vec3): void {
  const o = d.at(x, y, z, turn);
  glaze(o, tint);
  turned(
    o,
    0,
    0,
    0,
    [
      [0.088, 0],
      [0.105, 0.015],
      [0.1, 0.085],
      [0.062, 0.13],
      [0.03, 0.135],
      [0.012, 0.16],
      [0, 0.162],
    ],
    14,
  );
  o.tube(
    [
      [0.075, 0.05, 0],
      [0.14, 0.09, 0],
      [0.165, 0.135, 0],
    ],
    (t) => 0.018 - 0.008 * t,
    6,
  );
  iron(o);
  o.tube(
    curve(
      [
        [-0.062, 0.115, 0],
        [-0.055, 0.215, 0],
        [0.055, 0.215, 0],
        [0.062, 0.115, 0],
      ],
      8,
    ),
    0.006,
    5,
  );
}
