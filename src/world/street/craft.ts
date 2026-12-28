import { surfaceId, type Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { TAU } from './shapes.ts';

/** Parts from which joiners and smiths build things: planks, brackets, bolts and rope. */

const TIMBER = surfaceId('timber');

export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export const unit = ([x, y, z]: Vec3): Vec3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

interface PieceLook {
  /** Width of the rounded edges. */
  bevel?: number;
  /** Moves the grain, so that neighbours come from different trees. */
  shift?: number;
}

/**
 * Box in any direction. Its narrow bevels share their corners with the faces, so that light flows
 * around the edges. The grain follows `u`, and `v` stands at a right angle to it.
 */
export function piece(
  d: Draft,
  centre: Vec3,
  u: Vec3,
  v: Vec3,
  half: Vec3,
  { bevel = 0.005, shift = 0 }: PieceLook = {},
): void {
  const axes = [u, v, cross(u, v)] as const;
  const b = d.lod === 0 ? Math.min(bevel, half[0] * 0.45, half[1] * 0.45, half[2] * 0.45) : 0;
  const turned = d.out.brush.surface === TIMBER;
  const first = d.out.vertices;
  const [su, sv] = [(shift * 3.71) % 5, (shift * 1.93) % 5];
  for (let a = 0; a < 3; a++) {
    const next = (a + 1) % 3;
    const last = (a + 2) % 3;
    for (const sign of [-1, 1])
      for (const sb of [-1, 1])
        for (const sc of [-1, 1]) {
          const at = [0, 0, 0];
          at[a] = sign * half[a]!;
          at[next] = sb * (half[next]! - b);
          at[last] = sc * (half[last]! - b);
          const p = [0, 1, 2].map(
            (k) => centre[k]! + axes[0][k]! * at[0]! + axes[1][k]! * at[1]! + axes[2][k]! * at[2]!,
          );
          const n = axes[a]!;
          const along = (a === 0 ? at[1]! : at[0]!) + su;
          const wide = (a === 2 ? at[1]! : at[2]!) + sv;
          d.vertex(
            p[0]!,
            p[1]!,
            p[2]!,
            n[0] * sign,
            n[1] * sign,
            n[2] * sign,
            turned ? wide : along,
            turned ? along : wide,
          );
        }
  }
  const id = (a: number, sign: number, sb: number, sc: number): number =>
    first + a * 8 + (sign > 0 ? 4 : 0) + (sb > 0 ? 2 : 0) + (sc > 0 ? 1 : 0);
  const quad = (p: number, q: number, r: number, s: number, front: boolean): void => {
    if (front) {
      d.out.triangle(p, q, r);
      d.out.triangle(p, r, s);
    } else {
      d.out.triangle(p, r, q);
      d.out.triangle(p, s, r);
    }
  };
  for (let a = 0; a < 3; a++) {
    for (const s of [-1, 1]) {
      quad(id(a, s, -1, -1), id(a, s, 1, -1), id(a, s, 1, 1), id(a, s, -1, 1), s > 0);
      if (b === 0) continue;
      const o = (a + 1) % 3;
      for (const t of [-1, 1])
        quad(id(a, s, t, -1), id(o, t, -1, s), id(o, t, 1, s), id(a, s, t, 1), s * t > 0);
    }
  }
  if (b === 0) return;
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      for (const r of [-1, 1]) {
        const [p, q, o] = [id(0, s, t, r), id(1, t, r, s), id(2, r, s, t)];
        if (s * t * r > 0) d.out.triangle(p, q, o);
        else d.out.triangle(p, o, q);
      }
}

/** Plank between two points. `up` is the direction in which its wide side looks. */
export function plank(
  d: Draft,
  a: Vec3,
  b: Vec3,
  wide: number,
  thick: number,
  up: Vec3 = [0, 1, 0],
  look?: PieceLook,
): void {
  const along: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const u = unit(along);
  const v = unit(cross(up, u));
  piece(
    d,
    [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    u,
    v,
    [Math.hypot(...along) / 2, wide / 2, thick / 2],
    look,
  );
}

/** Like `Draft.block`, with soft edges, an underside and grain along its longest side. */
export function slab(
  d: Draft,
  x: number,
  y0: number,
  z: number,
  hx: number,
  y1: number,
  hz: number,
  turn = 0,
  look?: PieceLook,
): void {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const hy = (y1 - y0) / 2;
  const centre: Vec3 = [x, y0 + hy, z];
  if (hy > hx && hy > hz) piece(d, centre, [0, 1, 0], [c, 0, s], [hy, hx, hz], look);
  else if (hx >= hz) piece(d, centre, [c, 0, s], [0, 1, 0], [hx, hy, hz], look);
  else piece(d, centre, [-s, 0, c], [0, 1, 0], [hz, hy, hx], look);
}

/** Round bar whose ends are closed. */
export function rod(d: Draft, a: Vec3, b: Vec3, r: number, sides = 6): void {
  const near = (from: Vec3, to: Vec3): Vec3 => {
    const l = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) || 1;
    const t = 0.002 / l;
    return [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      from[2] + (to[2] - from[2]) * t,
    ];
  };
  d.tube([a, near(a, b), near(b, a), b], (t) => (t === 0 || t === 1 ? 0 : r), sides);
}

/** Draws parts that are only shown nearby, see `SurfaceBuilder.detail`. */
export const fine = (d: Draft, draw: () => void): void => d.out.detail(draw);

/** Two directions that span the plane below a normal, with a x b = n. */
function plane(n: Vec3): readonly [a: Vec3, b: Vec3] {
  const a = unit(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n));
  return [a, cross(n, a)];
}

/** Round head of a bolt or rivet. */
export function bolt(d: Draft, p: Vec3, normal: Vec3, r = 0.009, high = r * 0.55): void {
  const n = unit(normal);
  const [a, b] = plane(n);
  const top = d.vertex(
    p[0] + n[0] * high,
    p[1] + n[1] * high,
    p[2] + n[2] * high,
    ...n,
    0.55,
    0.55,
  );
  const sides = 6;
  for (let i = 0; i < sides; i++) {
    const c = Math.cos((i / sides) * TAU);
    const s = Math.sin((i / sides) * TAU);
    const out: Vec3 = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
    d.vertex(
      p[0] + out[0] * r,
      p[1] + out[1] * r,
      p[2] + out[2] * r,
      ...unit([n[0] * 0.6 + out[0], n[1] * 0.6 + out[1], n[2] * 0.6 + out[2]]),
      0.55 + c * r,
      0.55 + s * r,
    );
  }
  fine(d, () => {
    for (let i = 0; i < sides; i++) d.out.triangle(top, top + 1 + i, top + 1 + ((i + 1) % sides));
  });
}

/** Nut with six flat sides. */
export function nut(d: Draft, p: Vec3, normal: Vec3, r = 0.016, high = r * 0.9): void {
  const n = unit(normal);
  const [a, b] = plane(n);
  const at = (i: number, up: number): Vec3 => {
    const c = Math.cos((i / 6) * TAU) * r;
    const s = Math.sin((i / 6) * TAU) * r;
    return [0, 1, 2].map((k) => p[k]! + a[k]! * c + b[k]! * s + n[k]! * up) as unknown as Vec3;
  };
  fine(d, () => {
    for (let i = 0; i < 6; i++) d.quad(at(i, 0), at(i + 1, 0), at(i + 1, high), at(i, high));
    d.quad(at(0, high), at(1, high), at(2, high), at(3, high));
    d.quad(at(3, high), at(4, high), at(5, high), at(0, high));
  });
}

/** Bolts in a circle on a lying plate. */
export function boltRing(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  count: number,
  size = 0.014,
  turn = 0,
): void {
  for (let k = 0; k < count; k++) {
    const a = turn + (k / count) * TAU;
    nut(d, [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [0, 1, 0], size, size * 0.8);
  }
}

interface OrbShape {
  tall?: number;
  sides?: number;
  rows?: number;
  /** How far the top sinks in, as a share of the radius. */
  dent?: number;
  /** Radius by height, from 0 at the bottom to 1 at the top. */
  shape?: (t: number) => number;
}

/** Small smooth body such as a fruit. It shows one clean spot of its surface, without seams. */
export function orb(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  { tall = 1, sides = 7, rows = 4, dent = 0, shape }: OrbShape = {},
): void {
  const spot = (a: number, t: number): readonly [number, number] => [
    0.55 + a * 0.02,
    1.5 + t * 0.1,
  ];
  const low = d.vertex(x, y - r * tall, z, 0, -1, 0, ...spot(0, 0));
  for (let j = 1; j < rows; j++) {
    const t = j / rows;
    const b = (t - 0.5) * Math.PI;
    const wide = Math.cos(b) * (shape?.(t) ?? 1);
    const high = Math.sin(b);
    for (let i = 0; i < sides; i++) {
      const a = ((i + (j % 2) / 2) / sides) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const n = unit([c * wide, high / tall, s * wide]);
      d.vertex(x + c * wide * r, y + high * r * tall, z + s * wide * r, ...n, ...spot(a, t));
    }
  }
  const top = d.vertex(x, y + r * tall * (1 - dent), z, 0, 1, 0, ...spot(0, 1));
  const ring = (j: number, i: number): number => low + 1 + (j - 1) * sides + (i % sides);
  for (let i = 0; i < sides; i++) {
    d.out.triangle(low, ring(1, i), ring(1, i + 1));
    d.out.triangle(top, ring(rows - 1, i + 1), ring(rows - 1, i));
    for (let j = 1; j < rows - 1; j++) {
      // Every second row starts half a step later.
      const odd = j % 2;
      const [a, b, c, e] = [ring(j, i), ring(j, i + 1), ring(j + 1, i), ring(j + 1, i + 1)];
      if (odd) {
        d.out.triangle(a, e, b);
        d.out.triangle(a, c, e);
      } else {
        d.out.triangle(a, c, b);
        d.out.triangle(b, c, e);
      }
    }
  }
}

/** Woven wall: willow runs over and under the stakes. Inside and outside, with a rim of rope. */
export function basket(
  d: Draft,
  x: number,
  y: number,
  z: number,
  low: number,
  high: number,
  tall: number,
  { sides = 18, rows = 6 }: { sides?: number; rows?: number } = {},
): void {
  d.use('plaster', [0.72, 0.5, 0.26], 0.2, 0.3);
  // What lies behind the next stake is darker, so that the weave shows from some distance.
  const weave = (i: number, j: number): Vec3 =>
    ((i % sides) + j) % 2 ? [0.82, 0.58, 0.3] : [0.4, 0.26, 0.12];
  const wall = (inner: boolean): void =>
    d.grid(
      sides,
      rows,
      true,
      (i, j, p) => {
        const t = j / rows;
        const k = i % sides;
        const a = ((inner ? k : -k) / sides) * TAU;
        const bump = ((k + j) % 2 ? 1 : -1) * 0.022 * high;
        const r = low + (high - low) * t ** 0.7 + bump - (inner ? 0.03 * high + 0.006 : 0);
        p[0] = x + Math.cos(a) * r;
        p[1] = y + t * tall;
        p[2] = z + Math.sin(a) * r;
        p[3] = (i / sides) * TAU * high;
        p[4] = t * tall;
        p[5] = inner ? 0.35 + 0.5 * t : 0.7 + 0.3 * t;
      },
      weave,
    );
  wall(false);
  wall(true);
  d.use('plaster', [0.5, 0.33, 0.17], 0.2, 0.6);
  d.tube(
    Array.from({ length: sides + 1 }, (_, i): Vec3 => {
      const a = ((i % sides) / sides) * TAU;
      const lift = i % 2 ? 0.004 : -0.003;
      return [x + Math.cos(a) * high, y + tall + lift, z + Math.sin(a) * high];
    }),
    high * 0.055 + 0.004,
    4,
  );
}

/** Dark rubber, leather and painted steel. */
export const rubber = (d: Draft): void => void d.use('iron', [0.32, 0.32, 0.34], 0.1, 0.3);
export const steel = (d: Draft): void => void d.use('iron', [1.5, 1.55, 1.6], 0.15, 0.4);
export const iron = (d: Draft): void => void d.use('iron', [0.62, 0.68, 0.66], 0.35, 0.4);
export const leather = (d: Draft): void => void d.use('plaster', [0.4, 0.2, 0.1], 0.2, 0.3);
export const rope = (d: Draft): void => void d.use('plaster', [0.72, 0.56, 0.36], 0.2, 0.4);
export const chalk = (d: Draft, tint: Vec3 = [1, 1, 0.96]): void =>
  void d.use('plaster', tint, 0, 0.4);
export const slate = (d: Draft): void => void d.use('plaster', [0.075, 0.095, 0.09], 0, 0.4);

/** A flat place to draw on: its middle and the directions to the right, up and to the viewer. */
export interface Board {
  o: Vec3;
  right: Vec3;
  up: Vec3;
}

/** Hand-drawn lines, for example of chalk. Points count to the right and up from the middle. */
export function strokes(
  d: Draft,
  { o, right, up }: Board,
  lines: readonly (readonly (readonly [number, number])[])[],
  half = 0.004,
  scale = 1,
): void {
  const n = cross(right, up);
  const put = (x: number, y: number): Vec3 => [
    o[0] + right[0] * x + up[0] * y + n[0] * 0.001,
    o[1] + right[1] * x + up[1] * y + n[1] * 0.001,
    o[2] + right[2] * x + up[2] * y + n[2] * 0.001,
  ];
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1]!.map((v) => v * scale) as [number, number];
      const [bx, by] = line[i]!.map((v) => v * scale) as [number, number];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const [tx, ty] = [((bx - ax) / l) * half, ((by - ay) / l) * half];
      fine(d, () =>
        d.quad(
          put(ax - tx + ty, ay - ty - tx),
          put(bx + tx + ty, by + ty - tx),
          put(bx + tx - ty, by + ty + tx),
          put(ax - tx - ty, ay - ty + tx),
        ),
      );
    }
  }
}

/** Points of an arc for `strokes`. */
export const bow = (
  x: number,
  y: number,
  r: number,
  from: number,
  to: number,
  steps = 8,
  tall = 1,
): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r * tall];
  });
