import { slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { flap } from './study-animals.ts';
import { posed } from './workshop-things.ts';

import { GOLD, painted, cloth } from './theatre-heads.ts';
import type { Pose, Puppet } from './theatre-heads.ts';

/** How puppets hang: on strings from a cross of wood. */

/** Cloak of the moon: dark blue, with stars of gold. It hangs from `top`. */
export function cloak(d: Draft, top: number, wide: number): void {
  const n = 18;
  const rows = 5;
  const spot = (i: number, j: number, out = 0): Vec3 => {
    const a = (-(i % n) / n) * TAU;
    const t = 1 - j / rows;
    const q = (0.05 + (wide * 0.42 - 0.05) * t ** 0.7) * (1 + 0.1 * t * Math.sin(a * 6)) + out;
    return [Math.cos(a) * q * 0.7, top * (1 - t * 0.98), Math.sin(a) * q];
  };
  cloth(d, [0.07, 0.11, 0.33]);
  d.grid(
    n,
    rows,
    true,
    (i, j, p) => {
      p.set(spot(i, j));
      p[3] = i * 0.05;
      p[4] = j * 0.1;
    },
    (_, j) => (j === 0 ? GOLD : [0.07, 0.11, 0.33]),
  );
  painted(d, GOLD);
  for (let k = 0; k < 13; k++) {
    const [i, j] = [(k * 5) % n, 1 + (k % 3)];
    const [a, b, e] = [spot(i, j, 0.004), spot(i + 1, j, 0.004), spot(i, j + 1, 0.004)];
    const mix = (u: number, v: number): Vec3 =>
      [0, 1, 2].map((q) => a[q]! + (b[q]! - a[q]!) * u + (e[q]! - a[q]!) * v) as never;
    flap(d, mix(0.2, 0.1), mix(0.8, 0.1), mix(0.5, 0.5));
    flap(d, mix(0.2, 0.36), mix(0.5, -0.04), mix(0.8, 0.36));
  }
}

/** Hands and head of a puppet, at which its strings end. */
const KNOTS: readonly Vec3[] = [
  [0, 0.95, 0.09],
  [0, 0.95, -0.09],
];

export interface Hung {
  puppet: Puppet;
  pose?: Pose;
  size?: number;
  /** Height of the cross of wood that carries the strings, above the feet. */
  cross?: number;
  /** Direction in which it looks, against the x axis of the draft. */
  turn?: number;
  lean?: number;
  /** Four legs, so its strings end elsewhere. */
  low?: boolean;
}

/** A puppet that hangs on its strings, with its feet at `o`. */
export function strung(
  d: Draft,
  o: Vec3,
  { puppet, pose = {}, size = 0.5, cross = 0.8, turn = 0, lean = 0, low = false }: Hung,
): void {
  const own = d.at(o[0], o[1], o[2], turn);
  posed(
    own,
    [0, 0, 0],
    [Math.cos(lean), Math.sin(lean), 0],
    [-Math.sin(lean), Math.cos(lean), 0],
    (p) => puppet(p, pose),
    size,
  );
  const { left = [0.1, -0.2, 0.1], right = [0.14, -0.14, 0.08] } = pose;
  const ends: Vec3[] = low
    ? [
        [-0.2, 0.46, 0],
        [0.18, 0.48, 0],
        [0.28, 0.72, 0.05],
        [0.28, 0.72, -0.05],
      ]
    : [
        ...KNOTS,
        [left[0], 0.64 + left[1], 0.085 + left[2]],
        [right[0], 0.64 + right[1], -0.085 - right[2]],
      ];
  const bars: Vec3[] = low
    ? [
        [-0.11, cross, 0],
        [0.09, cross, 0],
        [0.09, cross, 0.09],
        [0.09, cross, -0.09],
      ]
    : [
        [0.01, cross, 0.05],
        [0.01, cross, -0.05],
        [0.09, cross, 0.12],
        [0.09, cross, -0.12],
      ];
  own.use('plaster', [0.82, 0.8, 0.74], 0, 0.4);
  const [c, s] = [Math.cos(lean) * size, Math.sin(lean) * size];
  ends.forEach(([x, y, z], k) =>
    own.tube([[x * c - y * s, x * s + y * c, z * size], bars[k]!], 0.0016, 3),
  );
  wood(own, 0.4);
  slab(own, 0, cross, 0, 0.13, cross + 0.016, 0.012, 0, { bevel: 0 });
  slab(own, 0.09, cross + 0.016, 0, 0.011, cross + 0.03, 0.135, 0, { bevel: 0 });
  slab(own, 0.01, cross + 0.016, 0, 0.01, cross + 0.03, 0.065, 0, { bevel: 0 });
}
