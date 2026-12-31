import { orb } from '../../street/craft.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { flap, tilted } from './study-animals.ts';

/** Every home has a cat somewhere. They are drawn ten times as large, see `tilted`. */

/** Fur: back, belly and the stripes across it. */
export interface Coat {
  back: Vec3;
  belly: Vec3;
  stripe?: Vec3;
}

export const COATS = {
  ginger: { back: [0.74, 0.36, 0.1], belly: [0.92, 0.72, 0.46], stripe: [0.56, 0.22, 0.05] },
  grey: { back: [0.34, 0.35, 0.37], belly: [0.62, 0.62, 0.6], stripe: [0.2, 0.21, 0.23] },
  black: { back: [0.045, 0.042, 0.045], belly: [0.9, 0.88, 0.82] },
  tabby: { back: [0.42, 0.32, 0.2], belly: [0.78, 0.66, 0.48], stripe: [0.18, 0.12, 0.07] },
  cream: { back: [0.86, 0.72, 0.5], belly: [0.95, 0.9, 0.8] },
} as const satisfies Record<string, Coat>;

/** Soft round body along a line in space. `r` holds its radius at equal steps along the line. */
function fur(
  d: Draft,
  line: readonly Vec3[],
  r: readonly number[],
  { back, belly, stripe }: Coat,
  sides = 9,
  rows = 16,
): void {
  const points = curve(line, rows);
  const wide = (t: number): number => {
    const at = t * (r.length - 1);
    const k = Math.min(r.length - 2, Math.floor(at));
    const f = at - k;
    return r[k]! + (r[k + 1]! - r[k]!) * f * f * (3 - 2 * f);
  };
  d.use('plaster', back, 0.05, 0.4);
  d.grid(
    sides,
    rows,
    true,
    (i, j, p) => {
      const c = points[j]!;
      const a = points[Math.max(0, j - 1)]!;
      const b = points[Math.min(rows, j + 1)]!;
      const [tx, ty, tz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const flat = Math.hypot(tx, tz) || 1;
      const long = Math.hypot(tx, ty, tz) || 1;
      const [sx, sz] = [-tz / flat, tx / flat];
      const top: Vec3 = [(-sz * ty) / long, (sz * tx - sx * tz) / long, (sx * ty) / long];
      const angle = (-(i % sides) / sides) * TAU;
      const q = wide(j / rows);
      const [u, v] = [Math.cos(angle) * q, Math.sin(angle) * q];
      p[0] = c[0] + sx * u + top[0] * v;
      p[1] = c[1] + top[1] * v;
      p[2] = c[2] + sz * u + top[2] * v;
      p[3] = 0.55;
      p[4] = 1.5 + j * 0.004;
    },
    (i, j) => {
      const up = Math.sin((-(i % sides) / sides) * TAU);
      if (up < -0.45) return belly;
      return stripe && j % 3 === 1 && up > -0.1 ? stripe : back;
    },
  );
}

/** Head with ears and closed or open eyes. Its nose points along x. */
function head(d: Draft, [x, y, z]: Vec3, turn: number, coat: Coat, awake: boolean): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (a: number, h: number, b: number): Vec3 => [
    x + a * c - b * s,
    y + h,
    z + a * s + b * c,
  ];
  d.use('plaster', coat.back, 0.05, 0.4);
  orb(d, x, y, z, 0.52, { tall: 0.86, sides: 10, rows: 6 });
  d.use('plaster', coat.belly, 0.05, 0.4);
  const muzzle = at(0.4, -0.12, 0);
  orb(d, ...muzzle, 0.2, { tall: 0.7, sides: 7, rows: 4 });
  d.use('plaster', [0.72, 0.34, 0.3], 0.05, 0.4);
  orb(d, ...at(0.58, -0.05, 0), 0.05, { sides: 5, rows: 3 });
  for (const side of [-1, 1]) {
    d.use('plaster', coat.stripe ?? coat.back, 0.05, 0.4);
    const tip = at(-0.06, 0.78, side * 0.36);
    flap(d, at(0.12, 0.34, side * 0.14), at(0.02, 0.24, side * 0.48), tip);
    flap(d, at(0.02, 0.24, side * 0.48), at(-0.16, 0.36, side * 0.2), tip);
    if (awake) {
      d.use('ceramic', [0.62, 0.66, 0.12], 0.03, 0.3);
      orb(d, ...at(0.42, 0.08, side * 0.2), 0.085, { sides: 6, rows: 4 });
      d.use('ceramic', [0.01, 0.01, 0.01], 0.03, 0.3);
      orb(d, ...at(0.485, 0.08, side * 0.215), 0.045, { tall: 1.5, sides: 5, rows: 3 });
    } else {
      // Two short lines, as it sleeps
      d.use('plaster', [0.05, 0.04, 0.035], 0.05, 0.4);
      d.tube(
        [at(0.47, 0.07, side * 0.11), at(0.475, 0.02, side * 0.19), at(0.42, 0.06, side * 0.27)],
        0.016,
        3,
      );
    }
  }
}

/** Curled up, with its tail around its nose. It takes a circle of about 0.36 m. */
export function curledCat(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  coat: Coat,
  size = 1,
): void {
  const o = tilted(d.at(x, y, z, turn), 0.1 * size);
  const ring = (a: number, r: number, h: number): Vec3 => [Math.cos(a) * r, h, Math.sin(a) * r];
  fur(
    o,
    [
      ring(2.6, 0.75, 0.62),
      ring(1.7, 0.95, 0.76),
      ring(0.7, 0.98, 0.84),
      ring(-0.4, 0.95, 0.82),
      ring(-1.4, 0.92, 0.74),
      ring(-2.2, 0.86, 0.66),
    ],
    [0.42, 0.68, 0.8, 0.78, 0.66, 0.4],
    coat,
  );
  head(o, ring(-2.75, 0.92, 0.55), 2.1, coat, false);
  // Tail and a paw
  fur(
    o,
    [ring(2.75, 0.8, 0.45), ring(3.1, 1.3, 0.26), ring(-2.5, 1.55, 0.22), ring(-1.8, 1.62, 0.2)],
    [0.2, 0.2, 0.18, 0.1],
    coat,
    6,
    9,
  );
  o.use('plaster', coat.belly, 0.05, 0.4);
  orb(o, ...ring(-2.25, 1.32, 0.2), 0.2, { tall: 0.7, sides: 6, rows: 4 });
}

/** Lies on its belly and watches. Its tail may hang down from where it lies. */
export function restingCat(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  coat: Coat,
  { awake = true, drop = 0, size = 1 } = {},
): void {
  const o = tilted(d.at(x, y, z, turn), 0.1 * size);
  fur(
    o,
    [
      [-1.7, 0.5, 0],
      [-1.2, 0.68, 0],
      [-0.4, 0.72, 0],
      [0.4, 0.74, 0],
      [1, 0.86, 0],
      [1.35, 1.1, 0],
    ],
    [0.25, 0.68, 0.74, 0.7, 0.56, 0.36],
    coat,
  );
  head(o, [1.55, 1.32, 0], 0.15, coat, awake);
  for (const side of [-1, 1])
    fur(
      o,
      [
        [0.7, 0.24, side * 0.34],
        [1.3, 0.18, side * 0.36],
        [1.75, 0.16, side * 0.3],
      ],
      [0.24, 0.19, 0.14],
      { back: coat.belly, belly: coat.belly },
      6,
      4,
    );
  fur(
    o,
    drop > 0
      ? [
          [-1.6, 0.4, 0.1],
          [-1.75, 0.2, 0.7],
          [-1.7, -drop * 5, 0.95],
          [-1.5, -drop * 10, 0.9],
        ]
      : [
          [-1.6, 0.35, 0.1],
          [-2.05, 0.2, 0.5],
          [-1.6, 0.17, 1.05],
          [-0.8, 0.16, 1.15],
        ],
    [0.2, 0.18, 0.17, 0.1],
    coat,
    6,
    9,
  );
}
