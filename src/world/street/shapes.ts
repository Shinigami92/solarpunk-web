import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import type { Volume } from '../towers/volumes.ts';

export const TAU = Math.PI * 2;

/** Outline of a cross-section: distance to the outer side and height, from bottom to top. */
export type Profile = readonly (readonly [out: number, y: number])[];
/** A line on the ground. The outer side is on the right when z points up. */
export type Path = (t: number) => readonly [x: number, z: number];

/** Part of a circle whose outer side points away from the centre. */
export const arc =
  (x: number, z: number, r: number, from: number, to: number): Path =>
  (t) => {
    const a = Math.max(from, to) + (Math.min(from, to) - Math.max(from, to)) * t;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  };

/** Straight line whose outer side is (-dz, dx). */
export const line =
  (ax: number, az: number, bx: number, bz: number): Path =>
  (t) => [ax + (bx - ax) * t, az + (bz - az) * t];

/** Flat polygon that faces the given direction. Its outline may have dents. */
export function face(d: Draft, points: readonly Vec3[], nx: number, ny: number, nz: number): void {
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    x += (a[1] - b[1]) * (a[2] + b[2]);
    y += (a[2] - b[2]) * (a[0] + b[0]);
    z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const front = x * nx + y * ny + z * nz > 0;
  const lying = Math.abs(ny) > 0.5;
  const first = d.out.vertices;
  for (const [px, py, pz] of points) {
    d.vertex(px, py, pz, nx, ny, nz, lying ? px : px * nz - pz * nx, lying ? pz : py);
  }
  // Counter-clockwise as seen from the front
  const rest = points.map((_, i) => (front ? i : points.length - 1 - i));
  const turn = (a: Vec3, b: Vec3, c: Vec3): number => {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const wx = c[0] - a[0];
    const wy = c[1] - a[1];
    const wz = c[2] - a[2];
    return (uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz;
  };
  while (rest.length > 2) {
    // Cuts off a corner that no other point lies in.
    const at = (k: number): Vec3 => points[rest[k % rest.length]!]!;
    let k = 1;
    for (let i = 1; i <= rest.length; i++) {
      const [a, b, c] = [at(i - 1), at(i), at(i + 1)];
      if (turn(a, b, c) < 1e-9) continue;
      const inside = (p: Vec3): boolean =>
        turn(a, b, p) > 1e-9 && turn(b, c, p) > 1e-9 && turn(c, a, p) > 1e-9;
      if (rest.some((n) => inside(points[n]!))) continue;
      k = i % rest.length;
      break;
    }
    const near = (step: number): number => first + rest[(k + step + rest.length) % rest.length]!;
    d.out.triangle(near(-1), near(0), near(1));
    rest.splice(k, 1);
  }
}

/** Moves a cross-section along a path. Sharp edges stay edges, others are rounded. */
export function sweep(
  d: Draft,
  path: Path,
  steps: number,
  profile: Profile,
  { sharp = true, caps = true }: { sharp?: boolean; caps?: boolean } = {},
): void {
  const frames: [x: number, z: number, ox: number, oz: number, at: number][] = [];
  let at = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, z] = path(t);
    const [ax, az] = path(t - 1e-3);
    const [bx, bz] = path(t + 1e-3);
    const l = Math.hypot(bx - ax, bz - az) || 1;
    const last = frames.at(-1);
    if (last) at += Math.hypot(x - last[0], z - last[1]);
    frames.push([x, z, (az - bz) / l, (bx - ax) / l, at]);
  }
  const draw = (part: Profile, from: number): void => {
    const run = [from];
    for (let j = 1; j < part.length; j++) {
      run.push(
        run[j - 1]! + Math.hypot(part[j]![0] - part[j - 1]![0], part[j]![1] - part[j - 1]![1]),
      );
    }
    d.grid(steps, part.length - 1, false, (i, j, p) => {
      const f = frames[i]!;
      const [o, y] = part[j]!;
      p[0] = f[0] + f[2] * o;
      p[1] = y;
      p[2] = f[1] + f[3] * o;
      p[3] = f[4];
      p[4] = run[j]!;
    });
  };
  if (sharp) {
    let from = 0;
    for (let k = 0; k < profile.length - 1; k++) {
      const a = profile[k]!;
      const b = profile[k + 1]!;
      draw([a, b], from);
      from += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
  } else draw(profile, 0);
  if (!caps) return;
  for (const [f, sign] of [
    [frames[0]!, -1],
    [frames[steps]!, 1],
  ] as const) {
    face(
      d,
      profile.map(([o, y]): Vec3 => [f[0] + f[2] * o, y, f[1] + f[3] * o]),
      f[3] * sign,
      0,
      -f[2] * sign,
    );
  }
}

/** Cross-section of a bar with a flat top. */
export const bar = (inner: number, outer: number, y0: number, y1: number): Profile => [
  [outer, y0],
  [outer, y1],
  [inner, y1],
  [inner, y0],
];

/** Cross-section with rounded shoulders. */
export function pillow(inner: number, outer: number, y0: number, y1: number, r: number): Profile {
  return [
    [outer, y0],
    [outer, y1 - r],
    [outer - r * 0.3, y1 - r * 0.3],
    [outer - r, y1],
    [inner + r, y1],
    [inner + r * 0.3, y1 - r * 0.3],
    [inner, y1 - r],
    [inner, y0],
  ];
}

/** Turned shape around an upright axis. The profile runs up on the outside. */
export function lathe(
  d: Draft,
  x: number,
  z: number,
  profile: Profile,
  sides: number,
  {
    sharp = false,
    plain = false,
    flip = false,
    shape = () => 1,
  }: {
    sharp?: boolean;
    /** Small pieces are cast in one, so they show no joints between panels. */
    plain?: boolean;
    /** Splits the cells along their other diagonal. */
    flip?: boolean;
    shape?: (angle: number, t: number) => number;
  } = {},
): void {
  const wide = Math.max(...profile.map(([r]) => r));
  const draw = (part: Profile, from: number): void => {
    const run = [from];
    for (let j = 1; j < part.length; j++) {
      run.push(
        run[j - 1]! + Math.hypot(part[j]![0] - part[j - 1]![0], part[j]![1] - part[j - 1]![1]),
      );
    }
    const at = (i: number, j: number, p: Float64Array): void => {
      const a = -((i % sides) / sides) * TAU;
      const r = part[j]![0] * shape(a, part.length > 1 ? j / (part.length - 1) : 0);
      p[0] = x + Math.cos(a) * r;
      p[1] = part[j]![1];
      p[2] = z + Math.sin(a) * r;
      p[3] = plain ? 0.15 + (i / sides) * 0.9 : (i / sides) * TAU * wide;
      p[4] = run[j]!;
    };
    d.grid(sides, part.length - 1, true, at, undefined, flip);
  };
  if (!sharp) return draw(profile, 0);
  let from = 0;
  for (let k = 0; k < profile.length - 1; k++) {
    const a = profile[k]!;
    const b = profile[k + 1]!;
    draw([a, b], from);
    from += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
}

/**
 * Round bar like `Draft.tube`, but with the grain along its length. All its bends lie in one plane
 * with the given normal, which keeps loops from twisting.
 */
export function pole(
  d: Draft,
  points: readonly Vec3[],
  radius: number | ((t: number) => number),
  sides: number,
  normal: Vec3 = [1, 0, 0],
): void {
  const rows = points.length - 1;
  const [head, tail] = [points[0]!, points[rows]!];
  const loop = Math.hypot(head[0] - tail[0], head[1] - tail[1], head[2] - tail[2]) < 1e-4;
  const run = [0];
  for (let j = 1; j <= rows; j++) {
    const a = points[j - 1]!;
    const b = points[j]!;
    run.push(run[j - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  d.grid(sides, rows, true, (i, j, p) => {
    const c = points[j]!;
    const a = points[j > 0 ? j - 1 : loop ? rows - 1 : 0]!;
    const b = points[j < rows ? j + 1 : loop ? 1 : rows]!;
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const tz = b[2] - a[2];
    // other = tangent x normal, side = other x tangent
    let ox = ty * normal[2] - tz * normal[1];
    let oy = tz * normal[0] - tx * normal[2];
    let oz = tx * normal[1] - ty * normal[0];
    const l = Math.hypot(ox, oy, oz) || 1;
    ox /= l;
    oy /= l;
    oz /= l;
    const m = Math.hypot(tx, ty, tz) || 1;
    const sx = (oy * tz - oz * ty) / m;
    const sy = (oz * tx - ox * tz) / m;
    const sz = (ox * ty - oy * tx) / m;
    const r = typeof radius === 'number' ? radius : radius(j / rows);
    const angle = ((i % sides) / sides) * TAU;
    const cs = Math.cos(angle) * r;
    const sn = Math.sin(angle) * r;
    p[0] = c[0] + sx * cs + ox * sn;
    p[1] = c[1] + sy * cs + oy * sn;
    p[2] = c[2] + sz * cs + oz * sn;
    p[3] = run[j]!;
    p[4] = (i / sides) * r * TAU;
  });
}

/** Points and radius of a bar whose ends are closed, for `pole` and `Draft.tube`. */
export function shut(
  points: readonly Vec3[],
  radius: number | ((t: number) => number),
): [points: Vec3[], radius: (t: number) => number] {
  const last = points.length - 1;
  return [
    [points[0]!, ...points, points[last]!],
    (t) => {
      const at = Math.round(t * (last + 2)) - 1;
      if (at < 0 || at > last) return 0;
      return typeof radius === 'number' ? radius : radius(at / last);
    },
  ];
}

/** Flat round plate, seen from above. */
export function disc(d: Draft, x: number, y: number, z: number, r: number, sides: number): void {
  const points: Vec3[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU;
    points.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
  }
  face(d, points, 0, 1, 0);
}

/** Small round thing with eight sides, such as a fruit or a bulb. */
export function bead(d: Draft, x: number, y: number, z: number, r: number, tall = 1): void {
  const top = d.vertex(x, y + r * tall, z, 0, 1, 0, 0, 0);
  const low = d.vertex(x, y - r * tall, z, 0, -1, 0, 0, r * 2);
  const first = d.out.vertices;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.6;
    const c = Math.cos(a);
    const s = Math.sin(a);
    d.vertex(x + c * r, y, z + s * r, c, 0, s, i * r * 1.57, r);
  }
  for (let i = 0; i < 4; i++) {
    const a = first + i;
    const b = first + ((i + 1) % 4);
    d.out.triangle(top, b, a);
    d.out.triangle(low, a, b);
  }
}

/** Bulb with six sides and soft shoulders. */
export function bulb(d: Draft, x: number, y: number, z: number, r: number, tall = 1): void {
  const top = d.vertex(x, y + r * tall, z, 0, 1, 0, 0, 0);
  const low = d.vertex(x, y - r * tall, z, 0, -1, 0, 0, r * 2);
  const first = d.out.vertices;
  for (const side of [1, -1]) {
    for (let i = 0; i < 6; i++) {
      const c = Math.cos((i / 6) * TAU);
      const s = Math.sin((i / 6) * TAU);
      const v = r * (1 - side * 0.45);
      d.vertex(
        x + c * r * 0.88,
        y + side * r * tall * 0.45,
        z + s * r * 0.88,
        c * 0.88,
        side * 0.47,
        s * 0.88,
        i * r,
        v,
      );
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = first + i;
    const b = first + ((i + 1) % 6);
    d.out.triangle(top, b, a);
    d.out.triangle(a, b, b + 6);
    d.out.triangle(a, b + 6, a + 6);
    d.out.triangle(low, a + 6, b + 6);
  }
}

/** Smooth ball. */
export function ball(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  n: number,
  tall = 1,
): void {
  const rows = Math.max(2, n >> 1);
  lathe(
    d,
    x,
    z,
    Array.from({ length: rows + 1 }, (_, j) => {
      const a = (j / rows - 0.5) * Math.PI;
      return [Math.cos(a) * r, y + Math.sin(a) * r * tall] as const;
    }),
    n,
  );
}

/** Points along a circle that may be tilted, closed at the end. */
export function hoop(
  x: number,
  y: number,
  z: number,
  r: number,
  steps: number,
  /** Two directions that span the plane of the circle. */
  u: Vec3 = [1, 0, 0],
  v: Vec3 = [0, 0, 1],
): Vec3[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((i % steps) / steps) * TAU;
    const c = Math.cos(a) * r;
    const s = Math.sin(a) * r;
    return [x + u[0] * c + v[0] * s, y + u[1] * c + v[1] * s, z + u[2] * c + v[2] * s];
  });
}

/** Points on a smooth curve through the given ones. */
export function curve(points: readonly Vec3[], steps: number): Vec3[] {
  const last = points.length - 1;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const at = (i / steps) * last;
    const k = Math.min(last - 1, Math.floor(at));
    const t = at - k;
    const p = (n: number): Vec3 => points[Math.min(last, Math.max(0, n))]!;
    const [a, b, c, e] = [p(k - 1), p(k), p(k + 1), p(k + 2)];
    const mix = (n: 0 | 1 | 2): number =>
      0.5 *
      (2 * b[n] +
        (c[n] - a[n]) * t +
        (2 * a[n] - 5 * b[n] + 4 * c[n] - e[n]) * t * t +
        (3 * b[n] - a[n] - 3 * c[n] + e[n]) * t * t * t);
    return [mix(0), mix(1), mix(2)];
  });
}

export interface Leaf {
  x: number;
  y: number;
  z: number;
  /** Direction from the stem to the tip. */
  angle: number;
  length: number;
  width: number;
  /** Height that the leaf gains until its middle and until its tip. */
  rise: number;
  tip: number;
  /** How far the sides bend up. */
  cup?: number;
}

/** Point on a leaf. t runs from the stem to the tip and s from side to side, -1 to 1. */
export function onLeaf(leaf: Leaf, s: number, t: number): Vec3 {
  const { x, y, z, angle, length, width, rise, tip, cup = 0.12 } = leaf;
  const body = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, t)) ** 0.82)) ** 0.72;
  const half = (width / 2) * (body * 0.97 + 0.03);
  const c = Math.cos(angle);
  const n = Math.sin(angle);
  const out = t * length;
  // A parabola through the stem, the middle and the tip
  const lift = t * (4 * rise - tip) + t * t * (2 * tip - 4 * rise);
  return [
    x + c * out - n * s * half,
    y + lift + cup * width * s * s * body,
    z + n * out + c * s * half,
  ];
}

/** Leaf that is visible from both sides. */
export function drawLeaf(
  d: Draft,
  leaf: Leaf,
  across: number,
  rows: number,
  thickness: number,
  front: () => void,
  back: () => void,
): void {
  d.sheet(
    across,
    rows,
    thickness,
    (i, j, p) => {
      const s = (i / across) * 2 - 1;
      const t = j / rows;
      const [x, y, z] = onLeaf(leaf, s, t);
      p[0] = x;
      p[1] = y;
      p[2] = z;
      p[3] = (s * leaf.width) / 2;
      p[4] = t * leaf.length;
    },
    front,
    back,
    'sharp',
  );
}

/** Collects boxes in the frame of an object. */
export class Boxes {
  readonly list: Volume[] = [];
  private readonly x: number;
  private readonly y: number;
  private readonly z: number;
  private readonly angle: number;

  constructor(x: number, y: number, z: number, angle: number) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.angle = angle;
  }

  /** `hx` and `hz` are half sizes along the own axes of the box. */
  add(
    x: number,
    z: number,
    hx: number,
    hz: number,
    bottom: number,
    top: number,
    walkable = false,
    turn = 0,
  ): this {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    this.list.push({
      x: this.x + x * c - z * s,
      z: this.z + x * s + z * c,
      angle: this.angle + turn,
      width: hz * 2,
      depth: hx * 2,
      bottom: this.y + bottom,
      top: this.y + top,
      walkable,
    });
    return this;
  }

  /** Boxes along a part of a circle. */
  ring(
    x: number,
    z: number,
    r: number,
    half: number,
    from: number,
    to: number,
    count: number,
    bottom: number,
    top: number,
    walkable = false,
  ): this {
    const step = (to - from) / count;
    const hz = Math.tan(Math.abs(step) / 2) * (r + half * 0.6);
    for (let i = 0; i < count; i++) {
      const a = from + step * (i + 0.5);
      this.add(x + Math.cos(a) * r, z + Math.sin(a) * r, half, hz, bottom, top, walkable, a);
    }
    return this;
  }
}
