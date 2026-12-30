import { cross, fine, leather, rod, rubber, slab, steel } from '../../street/craft.ts';
import { TAU, curve, hoop, pole } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import { Draft } from '../../towers/draft.ts';
import { UP } from './workshop-things.ts';

/** Bicycle that can miss any of its parts. */

export const add = (o: Vec3, u: Vec3, a: number, v: Vec3, b: number, n: Vec3, c: number): Vec3 => [
  o[0] + u[0] * a + v[0] * b + n[0] * c,
  o[1] + u[1] * a + v[1] * b + n[1] * c,
  o[2] + u[2] * a + v[2] * b + n[2] * c,
];

/** Tyre without a wheel. `u` and `v` span its plane. */
export function tyre(d: Draft, o: Vec3, u: Vec3, v: Vec3, r = 0.33, thick = 0.018): void {
  pole(d, hoop(...o, r - thick, 24, u, v), thick, 5, cross(u, v));
}

/** Wheel of a bicycle in any plane, with or without its tyre. */
export function wheel(d: Draft, o: Vec3, u: Vec3, v: Vec3, r = 0.33, bare = false): void {
  const n = cross(u, v);
  if (!bare) {
    rubber(d);
    tyre(d, o, u, v, r);
  }
  steel(d);
  pole(d, hoop(...o, r - 0.041, 24, u, v), 0.0095, 4, n);
  rod(d, add(o, u, 0, v, 0, n, -0.045), add(o, u, 0, v, 0, n, 0.045), 0.02, 6);
  fine(d, () => {
    const spokes = 14;
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * TAU;
      // They leave the hub sideways and cross each other.
      const b = a + (k % 4 < 2 ? 0.6 : -0.6);
      const side = k % 2 ? 0.026 : -0.026;
      const rim = r - 0.05;
      d.tube(
        [
          add(o, u, Math.cos(b) * 0.02, v, Math.sin(b) * 0.02, n, side),
          add(o, u, Math.cos(a) * rim, v, Math.sin(a) * rim, n, 0),
        ],
        0.0017,
        3,
      );
    }
  });
}

export interface CycleLook {
  tint: Vec3;
  /** Low bar that everybody can step over. */
  low?: boolean;
  /** Bent bar of a racing bicycle. */
  drop?: boolean;
  /** What is still or again in its place. */
  front?: boolean;
  rear?: boolean;
  saddle?: boolean;
}

/** Bicycle that stands along x. It has fewer triangles than those in the streets. */
export function cycle(
  d: Draft,
  { tint, low = false, drop = false, front = true, rear = true, saddle = true }: CycleLook,
): void {
  const flat: [Vec3, Vec3] = [[1, 0, 0], UP];
  const [hx, ax, w] = [-0.5, 0.53, 0.33];
  if (rear) wheel(d, [hx, w, 0], ...flat);
  if (front) wheel(d, [ax, w, 0], ...flat);
  const bars = (points: readonly Vec3[], r: number, sides = 6): void =>
    pole(d, points, r, sides, [0, 0, 1]);
  d.use('ceramic', tint, 0.1, 0.3);
  const [cx, cy] = [-0.07, 0.285];
  const crank: Vec3 = [cx, cy, 0];
  const seat: Vec3 = [-0.215, 0.77, 0];
  const head: Vec3 = [0.35, 0.85, 0];
  bars([crank, seat], 0.0165);
  bars([[0.39, 0.68, 0], head], 0.021);
  if (low) bars(curve([crank, [0.08, 0.34, 0], [0.28, 0.53, 0], [0.375, 0.74, 0]], 6), 0.021);
  else {
    bars([crank, [0.383, 0.71, 0]], 0.0185);
    bars(
      [
        [-0.205, 0.74, 0],
        [0.358, 0.815, 0],
      ],
      0.0155,
    );
  }
  for (const side of [-1, 1]) {
    const hub: Vec3 = [hx, w, side * 0.05];
    bars([hub, [-0.09, cy, side * 0.03]], 0.0085, 4);
    bars([hub, [-0.205, 0.735, side * 0.014]], 0.0075, 4);
    bars(
      [
        [0.392, 0.67, side * 0.02],
        [0.425, 0.56, side * 0.045],
        [ax, w, side * 0.05],
      ],
      0.0105,
      5,
    );
  }
  steel(d);
  if (saddle) bars([seat, [-0.243, 0.87, 0]], 0.0125, 5);
  bars([head, [0.332, 0.95, 0]], 0.0125, 5);
  handlebar(d, drop);
  if (saddle) saddleAt(d);
  // Chain wheel, chain, cranks and pedals
  steel(d);
  rod(d, [cx, cy, -0.06], [cx, cy, 0.07], 0.018, 6);
  pole(d, hoop(cx, cy, 0.05, 0.085, 12, ...flat), 0.007, 3, [0, 0, 1]);
  if (rear)
    for (const y of [0.08, -0.08])
      d.tube(
        [
          [cx, cy + y, 0.05],
          [hx, w + y * 0.4, 0.05],
        ],
        0.004,
        3,
      );
  for (const side of [-1, 1]) {
    const [px, py] = [cx + side * 0.12, cy - side * 0.105];
    steel(d);
    bars(
      [
        [cx, cy, side * 0.066],
        [px, py, side * 0.078],
      ],
      0.009,
      4,
    );
    rubber(d);
    slab(d, px, py - 0.011, side * 0.125, 0.04, py + 0.011, 0.04, 0, { bevel: 0 });
  }
}

/** The bar lies across the bicycle and bends in its own plane. */
function handlebar(d: Draft, drop: boolean): void {
  const half: readonly Vec3[] = drop
    ? [
        [0.4, 0.95, 0.06],
        [0.43, 0.95, 0.19],
        [0.5, 0.92, 0.215],
        [0.485, 0.82, 0.215],
        [0.4, 0.81, 0.215],
      ]
    : [
        [0.36, 0.965, 0.08],
        [0.35, 0.985, 0.18],
        [0.25, 0.98, 0.27],
        [0.13, 0.965, 0.285],
      ];
  const left = half.toReversed().map(([a, y, b]): Vec3 => [a, y, -b]);
  d.tube(curve([...left, [drop ? 0.4 : 0.34, 0.95, 0], ...half], 14), 0.0105, 5);
  leather(d);
  const [p, q] = [half.at(-1)!, half.at(-2)!];
  for (const side of [-1, 1])
    d.tube(
      [
        [p[0], p[1], side * p[2]],
        [
          p[0] + (q[0] - p[0]) * 0.85,
          p[1] + (q[1] - p[1]) * 0.85,
          side * (p[2] + (q[2] - p[2]) * 0.85),
        ],
      ],
      0.015,
      5,
    );
}

function saddleAt(d: Draft): void {
  d.sheet(
    4,
    4,
    0.02,
    (i, j, p) => {
      const [t, s] = [j / 4, i / 2 - 1];
      const wide = 0.018 + 0.066 * Math.max(0, (t - 0.25) / 0.75) ** 0.9;
      p[0] = -0.11 - t * 0.25;
      p[1] = 0.905 - 0.03 * s * s * (0.4 + t);
      p[2] = -s * wide;
      p[3] = 0.5 + s * wide;
      p[4] = 0.5 + t * 0.25;
    },
    () => leather(d),
    () => leather(d),
    'rim',
  );
}
