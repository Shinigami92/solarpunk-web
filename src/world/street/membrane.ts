import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { cross, unit } from './craft.ts';

/** Large leaves and petals whose colour runs from the root to the edge, and the veins on them. */

export type Sheet = (s: number, t: number) => Vec3;

export const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const add = (p: Vec3, n: Vec3, by: number): Vec3 => [
  p[0] + n[0] * by,
  p[1] + n[1] * by,
  p[2] + n[2] * by,
];

/** Smooth waxy skin. All points share one spot of the surface, which has seams elsewhere. */
export const skin = (d: Draft, tint: Vec3, seed = 0.3): void =>
  void d.use('ceramic', tint, 0, seed);

/** Direction in which the front of a sheet looks. */
function normal(at: Sheet, s: number, t: number, limit = false): Vec3 {
  const e = 0.02;
  const [a, b] = [at(s - e, t), at(s + e, t)];
  const [u, v] = limit
    ? [at(s, Math.max(0, t - e)), at(s, Math.min(1, t + e))]
    : [at(s, t - e), at(s, t + e)];
  return unit(
    cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [v[0] - u[0], v[1] - u[1], v[2] - u[2]]),
  );
}

/** Two skins that meet in a sharp edge, thickest along the middle. s runs from -1 to 1. */
export function membrane(
  d: Draft,
  at: Sheet,
  across: number,
  rows: number,
  thick: number,
  front: Sheet,
  back: Sheet,
): void {
  const behind = (s: number, t: number): Vec3 => {
    const p = at(s, t);
    if (d.lod === 0 && Math.abs(s) > 0.99) return p;
    return add(p, normal(at, s, t, true), -thick * (1 - 0.6 * t));
  };
  const put = (p: Float64Array, q: Vec3, s: number, t: number): void => {
    p.set(q);
    p[3] = 0.55 + s * 0.03;
    p[4] = 1.5 + t * 0.05;
    p[5] = 0.72 + 0.28 * Math.min(1, t * 1.8);
  };
  const side = (i: number): number => (i / across) * 2 - 1;
  d.grid(
    across,
    rows,
    false,
    (i, j, p) => put(p, at(side(i), j / rows), side(i), j / rows),
    (i, j) => front(side(i), j / rows),
  );
  d.grid(
    across,
    rows,
    false,
    (i, j, p) => put(p, behind(-side(i), j / rows), side(i), j / rows),
    (i, j) => back(-side(i), j / rows),
    true,
  );
}

/**
 * Middle rib and side veins of a leaf or petal, as strips that lie on it. `lift` is their height
 * above the front, `under` their depth below it on the other side.
 */
export function veins(
  d: Draft,
  at: Sheet,
  { pairs, wide, lift, under }: { pairs: number; wide: number; lift?: number; under?: number },
): void {
  const strip = (way: readonly (readonly [s: number, t: number])[], half: number): void => {
    const rows = way.length - 1;
    const points = way.map(([s, t]) => [at(s, t), normal(at, s, t)] as const);
    for (const [by, side] of [
      [lift, 1],
      [under === undefined ? undefined : -under, -1],
    ] as const) {
      if (by === undefined) continue;
      d.grid(1, rows, false, (i, j, p) => {
        const [c, n] = points[j]!;
        const a = points[Math.max(0, j - 1)]![0];
        const b = points[Math.min(rows, j + 1)]![0];
        const across = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], n));
        const w = (i * 2 - 1) * half * (1 - (0.85 * j) / rows) * side;
        const [s, t] = way[j]!;
        const up = by > 0 ? by : by * (1 - 0.6 * t) * (1 - Math.abs(s)) - 0.004;
        p[0] = c[0] + across[0] * w + n[0] * up;
        p[1] = c[1] + across[1] * w + n[1] * up;
        p[2] = c[2] + across[2] * w + n[2] * up;
        p[3] = 0.55;
        p[4] = 1.5;
      });
    }
  };
  strip(
    Array.from({ length: 8 }, (_, i) => [0, 0.03 + (i / 7) * 0.92] as const),
    wide,
  );
  for (let k = 0; k < pairs; k++) {
    const t = 0.14 + (k / pairs) * 0.66;
    for (const s of [-1, 1])
      strip(
        [0, 0.42, 0.86].map((u) => [s * u, t + 0.13 * u ** 1.3] as const),
        wide * 0.5,
      );
  }
}
