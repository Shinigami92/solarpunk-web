import { surfaceId, type SurfaceBuilder, type Vec3 } from '../surface.ts';

const TIMBER = surfaceId('timber');

/**
 * Drawing tools for architecture. All shapes are drawn in wall space: `s` runs to the right along
 * a wall as seen from outside, `y` is the world height and `o` points out of the wall. The wall is
 * a path that may bend, and everything drawn on it bends with it.
 */

export type Pair = readonly [number, number];
/** A point in wall space: s, y, o. */
export type Spot = readonly [s: number, y: number, o: number];

export class Path {
  /** Distance along the path at each sample. */
  readonly at: number[] = [];
  readonly length: number;
  /** Result of the last call of locate: position and outward normal. */
  px = 0;
  pz = 0;
  ax = 0;
  az = 0;
  private readonly x: number[] = [];
  private readonly z: number[] = [];
  private readonly nx: number[] = [];
  private readonly nz: number[] = [];
  private segment = 0;

  /** Samples are x, z and the outward normal. Neighbouring samples may not coincide. */
  constructor(samples: readonly (readonly [number, number, number, number])[], start = 0) {
    let s = start;
    for (const [x, z, nx, nz] of samples) {
      const i = this.x.length - 1;
      if (i >= 0) {
        const step = Math.hypot(x - this.x[i]!, z - this.z[i]!);
        if (step < 1e-4) continue;
        s += step;
      }
      this.at.push(s);
      this.x.push(x);
      this.z.push(z);
      this.nx.push(nx);
      this.nz.push(nz);
    }
    this.length = s - start;
  }

  locate(s: number): void {
    const { at } = this;
    const last = at.length - 2;
    let i = this.segment;
    while (i < last && s > at[i + 1]!) i++;
    while (i > 0 && s < at[i]!) i--;
    this.segment = i;
    const t = (s - at[i]!) / (at[i + 1]! - at[i]!);
    this.px = this.x[i]! + (this.x[i + 1]! - this.x[i]!) * t;
    this.pz = this.z[i]! + (this.z[i + 1]! - this.z[i]!) * t;
    const n = t < 0 ? 0 : t > 1 ? 1 : t;
    const nx = this.nx[i]! + (this.nx[i + 1]! - this.nx[i]!) * n;
    const nz = this.nz[i]! + (this.nz[i + 1]! - this.nz[i]!) * n;
    const l = Math.sqrt(nx * nx + nz * nz) || 1;
    this.ax = nx / l;
    this.az = nz / l;
  }

  /** The two ends and all bends in between. */
  breaks(s0: number, s1: number): number[] {
    const result = [s0];
    for (const s of this.at) if (s > s0 + 0.02 && s < s1 - 0.02) result.push(s);
    result.push(s1);
    return result;
  }
}

/** A line of points with shaded normals to its right. Soft bends are smoothed, hard ones stay. */
export interface Profile {
  /** For each segment: a0, b0, na0, nb0, a1, b1, na1, nb1, v0, v1. */
  readonly parts: readonly (readonly number[])[];
  readonly points: readonly Pair[];
}

export function profile(points: readonly Pair[], smoothAngle = 0.75): Profile {
  const normals: Pair[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const da = points[i + 1]![0] - points[i]![0];
    const db = points[i + 1]![1] - points[i]![1];
    const l = Math.hypot(da, db) || 1;
    normals.push([db / l, -da / l]);
  }
  const limit = Math.cos(smoothAngle);
  const blend = (a: Pair, b: Pair | undefined): Pair => {
    if (!b || a[0] * b[0] + a[1] * b[1] < limit) return a;
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
    return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
  };
  let v = 0;
  const parts = normals.map((n, i) => {
    const p = points[i]!;
    const q = points[i + 1]!;
    const from = blend(n, normals[i - 1]);
    const to = blend(n, normals[i + 1]);
    const v0 = v;
    v += Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [p[0], p[1], from[0], from[1], q[0], q[1], to[0], to[1], v0, v];
  });
  return { parts, points };
}

/** A line in the plane of the wall. Normals point to the left of its direction. */
export interface Outline {
  s: number[];
  y: number[];
  ns: number[];
  ny: number[];
  /** Longer offsets at corners, so that a frame keeps its width. */
  miter: number[];
  closed: boolean;
}

export function outline(points: readonly Pair[], closed = false): Outline {
  const n = points.length;
  const result: Outline = { s: [], y: [], ns: [], ny: [], miter: [], closed };
  const side = (i: number): Pair | undefined => {
    if (!closed && (i < 0 || i >= n - 1)) return undefined;
    const p = points[(i + n) % n]!;
    const q = points[(i + 1 + n) % n]!;
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
  };
  for (let i = 0; i < n; i++) {
    const a = side(i - 1) ?? side(i)!;
    const b = side(i) ?? a;
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
    const ns = (a[0] + b[0]) / l;
    const ny = (a[1] + b[1]) / l;
    result.s.push(points[i]![0]);
    result.y.push(points[i]![1]);
    result.ns.push(ns);
    result.ny.push(ny);
    result.miter.push(1 / Math.max(0.45, ns * a[0] + ny * a[1]));
  }
  return result;
}

/** An opening in a wall, relative to the middle of its bottom edge. */
export interface Hole {
  width: number;
  height: number;
  /** Height at which the arch starts. */
  spring: number;
  xs: number[];
  top: number[];
  bottom: number[];
  outline: Outline;
  round: boolean;
}

export type ArchKind = 'round' | 'basket' | 'segment' | 'parabola' | 'disc' | 'cell';

export function makeHole(width: number, height: number, kind: ArchKind, segments: number): Hole {
  const r = width / 2;
  const xs: number[] = [];
  const top: number[] = [];
  const bottom: number[] = [];
  if (kind === 'disc') {
    const points: Pair[] = [];
    const lower: Pair[] = [];
    const h = height / 2;
    for (let i = 0; i <= segments; i++) {
      const angle = (Math.PI * i) / segments;
      const x = -r * Math.cos(angle);
      const y = h * Math.sin(angle);
      xs.push(x);
      top.push(h + y);
      bottom.push(h - y);
      points.push([x, h + y]);
      if (i > 0 && i < segments) lower.unshift([x, h - y]);
    }
    const line = outline([...points, ...lower], true);
    return { width, height, spring: h, xs, top, bottom, outline: line, round: true };
  }
  if (kind === 'cell') {
    // A rectangle with four large round corners.
    const radius = Math.min(r * 0.8, height * 0.4, 0.62);
    const n = Math.max(1, Math.round(segments / 2));
    for (let i = 0; i <= n; i++) {
      const angle = (Math.PI / 2) * (i / n);
      xs.push(-r + radius * (1 - Math.cos(angle)));
      top.push(height - radius * (1 - Math.sin(angle)));
    }
    for (let i = n; i >= 0; i--) {
      xs.push(-xs[i]!);
      top.push(top[i]!);
    }
    for (const y of top) bottom.push(height - y);
    const points = xs.map((x, i): Pair => [x, top[i]!]);
    const lower = xs.map((x, i): Pair => [x, bottom[i]!]).toReversed();
    const line = outline([...points, ...lower], true);
    return { width, height, spring: height - radius, xs, top, bottom, outline: line, round: true };
  }
  const rise =
    kind === 'round'
      ? r
      : kind === 'basket'
        ? r * 0.56
        : kind === 'segment'
          ? r * 0.3
          : Math.min(height * 0.62, r * 1.7);
  const spring = height - rise;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = Math.PI * t;
    let x = -Math.cos(angle);
    let y = Math.sin(angle);
    if (kind === 'segment') {
      x = 2 * t - 1;
      y = 1 - x * x;
    } else if (kind === 'parabola') {
      y = 1 - Math.abs(x) ** 2.5;
    }
    xs.push(x * r);
    top.push(spring + Math.max(0, y) * rise);
    bottom.push(0);
  }
  const points: Pair[] = [[-r, 0], ...xs.map((x, i): Pair => [x, top[i]!]), [r, 0]];
  return {
    width,
    height,
    spring,
    xs,
    top,
    bottom,
    outline: outline(points),
    round: false,
  };
}

/** Height of the arch at a distance from the middle. */
export function archAt(hole: Hole, x: number): number {
  const { xs, top } = hole;
  for (let i = 0; i < xs.length - 1; i++) {
    if (x > xs[i + 1]!) continue;
    const t = (x - xs[i]!) / (xs[i + 1]! - xs[i]! || 1);
    return top[i]! + (top[i + 1]! - top[i]!) * Math.min(1, Math.max(0, t));
  }
  return top.at(-1)!;
}

export interface PlacedHole {
  hole: Hole;
  s: number;
  y: number;
}

export const FRONT = 1;
export const BACK = 2;
export const LEFT = 4;
export const RIGHT = 8;
export const TOP = 16;
export const BOTTOM = 32;
export const ALL = 63;

export class Pen {
  readonly out: SurfaceBuilder;
  path: Path;
  /** Extra darkness on walls, by position. */
  shade: ((s: number, y: number) => number) | undefined;
  /** Shifts the boards of swept timber, so that no joint runs along a narrow piece. */
  grain = 0;

  constructor(out: SurfaceBuilder, path: Path) {
    this.out = out;
    this.path = path;
  }

  /** Small parts that nobody sees from afar, see `SurfaceBuilder.detail`. */
  detail(draw: () => void): void {
    this.out.detail(draw);
  }

  /** Draws on another path for a while. */
  on(path: Path, draw: () => void): void {
    const before = this.path;
    const { shade } = this;
    this.path = path;
    this.shade = undefined;
    draw();
    this.path = before;
    this.shade = shade;
  }

  /**
   * Straight things like doors and awnings on a wall that may bend. The line keeps clear of the
   * wall, which it touches at the depth `o`. The callback gets the width of the gap at its ends.
   */
  straight(s0: number, s1: number, o: number, draw: (gap: number) => void): void {
    const { path } = this;
    const at = (s: number): Pair => {
      path.locate(s);
      return [path.px + path.ax * o, path.pz + path.az * o];
    };
    const [x0, z0] = at(s0);
    const [x1, z1] = at(s1);
    const l = Math.hypot(x1 - x0, z1 - z0);
    const [nx, nz] = [(z0 - z1) / l, (x1 - x0) / l];
    let bulge = 0;
    let bent = false;
    for (let i = 1; i < 8; i++) {
      const [x, z] = at(s0 + ((s1 - s0) * i) / 8);
      const off = (x - x0) * nx + (z - z0) * nz;
      bent ||= Math.abs(off) > 0.004;
      bulge = Math.max(bulge, off);
    }
    if (!bent) return draw(0);
    const d = bulge - o;
    const line = new Path(
      [
        [x0 + nx * d, z0 + nz * d, nx, nz],
        [x1 + nx * d, z1 + nz * d, nx, nz],
      ],
      s0,
    );
    // The chord is a little shorter than the wall.
    line.at[1] = s1;
    this.on(line, () => draw(bulge));
  }

  v(
    s: number,
    y: number,
    o: number,
    ns: number,
    ny: number,
    no: number,
    u: number,
    v: number,
    ao = this.out.brush.occlusion,
  ): number {
    const { path } = this;
    path.locate(s);
    const { ax, az } = path;
    return this.out.vertex(
      path.px + ax * o,
      y,
      path.pz + az * o,
      az * ns + ax * no,
      ny,
      -ax * ns + az * no,
      u,
      v,
      ao,
    );
  }

  face(a: number, b: number, c: number, d: number): void {
    this.out.triangle(a, b, c);
    this.out.triangle(a, c, d);
  }

  /** Flat quad, counter-clockwise as seen from its front. */
  quad(a: Spot, b: Spot, c: Spot, d: Spot, aoAB?: number, aoCD?: number): void {
    const us = b[0] - a[0];
    const uy = b[1] - a[1];
    const uo = b[2] - a[2];
    const ws = d[0] - a[0];
    const wy = d[1] - a[1];
    const wo = d[2] - a[2];
    let ns = uy * wo - uo * wy;
    let ny = uo * ws - us * wo;
    let no = us * wy - uy * ws;
    const l = Math.sqrt(ns * ns + ny * ny + no * no) || 1;
    ns /= l;
    ny /= l;
    no /= l;
    const width = Math.sqrt(us * us + uy * uy + uo * uo) || 1;
    const height = l / width;
    const shift = (ws * us + wy * uy + wo * uo) / width;
    const cx = ((c[0] - a[0]) * us + (c[1] - a[1]) * uy + (c[2] - a[2]) * uo) / width;
    // Keep the texture aligned with the world where possible.
    const u0 = Math.abs(us) > 0.7 * width ? a[0] : a[2];
    const v0 = Math.abs(wy) > 0.7 * height ? a[1] : 0;
    // The grain of a slim bar runs along it.
    const swap = this.out.brush.surface === TIMBER && height < 0.35 && width > 2.2 * height;
    const put = (p: Spot, u: number, v: number, ao?: number): number =>
      this.v(p[0], p[1], p[2], ns, ny, no, swap ? v + this.grain : u, swap ? u : v, ao);
    const i = put(a, u0, v0, aoAB);
    put(b, u0 + width, v0, aoAB);
    put(c, u0 + cx, v0 + height, aoCD);
    put(d, u0 + shift, v0 + height, aoCD);
    this.face(i, i + 1, i + 2, i + 3);
  }

  /** Part of a wall surface that follows the bends. */
  wall(s0: number, s1: number, y0: number, y1: number, o = 0, ao0?: number, ao1?: number): void {
    const { shade } = this;
    const base = this.out.brush.occlusion;
    let previous = -1;
    for (const s of this.path.breaks(s0, s1)) {
      const low = (ao0 ?? base) * (shade ? shade(s, y0) : 1);
      const high = (ao1 ?? base) * (shade ? shade(s, y1) : 1);
      const i = this.v(s, y0, o, 0, 0, 1, s, y0, low);
      this.v(s, y1, o, 0, 0, 1, s, y1, high);
      if (previous >= 0) this.face(previous, i, i + 1, previous + 1);
      previous = i;
    }
  }

  /** A strip of wall with openings. The upper edge may be a curve. */
  pierced(
    s0: number,
    s1: number,
    y0: number,
    y1: number | ((s: number) => number),
    holes: readonly PlacedHole[],
    step = 0,
  ): void {
    const upper = typeof y1 === 'number' ? undefined : y1;
    const plain = (from: number, to: number): void => {
      if (to - from < 0.01) return;
      if (!upper) {
        this.wall(from, to, y0, y1 as number);
        return;
      }
      const count = Math.max(1, Math.ceil((to - from) / (step || to - from)));
      for (let i = 0; i < count; i++) {
        const a = from + ((to - from) * i) / count;
        const b = from + ((to - from) * (i + 1)) / count;
        this.column(a, b, y0, y0, upper(a), upper(b));
      }
    };
    let cursor = s0;
    for (const { hole, s, y } of holes) {
      const { xs, top, bottom } = hole;
      plain(cursor, s + xs[0]!);
      const last = xs.length - 1;
      if (!hole.round && y > y0 + 0.01) this.wall(s + xs[0]!, s + xs[last]!, y0, y);
      for (let i = 0; i < last; i++) {
        const a = s + xs[i]!;
        const b = s + xs[i + 1]!;
        if (hole.round) this.column(a, b, y0, y0, y + bottom[i]!, y + bottom[i + 1]!);
        this.column(
          a,
          b,
          y + top[i]!,
          y + top[i + 1]!,
          upper ? upper(a) : (y1 as number),
          upper ? upper(b) : (y1 as number),
        );
      }
      cursor = s + xs[last]!;
    }
    plain(cursor, s1);
  }

  private column(a: number, b: number, a0: number, b0: number, a1: number, b1: number): void {
    const base = this.out.brush.occlusion;
    const { shade } = this;
    const ao = (s: number, y: number): number => (shade ? base * shade(s, y) : base);
    const i = this.v(a, a0, 0, 0, 0, 1, a, a0, ao(a, a0));
    this.v(b, b0, 0, 0, 0, 1, b, b0, ao(b, b0));
    this.v(b, b1, 0, 0, 0, 1, b, b1, ao(b, b1));
    this.v(a, a1, 0, 0, 0, 1, a, a1, ao(a, a1));
    this.face(i, i + 1, i + 2, i + 3);
  }

  /** Fills an opening, for panes and flat panels. Texture coordinates start at its corner. */
  pane(placed: PlacedHole, o: number, from = 0, to = Infinity): void {
    const { hole, s, y } = placed;
    const ao = this.out.brush.occlusion;
    const { path } = this;
    // Panes are flat. With the normals of a bent wall they would stretch the room like a lens.
    path.locate(s);
    const nx = path.ax;
    const nz = path.az;
    const put = (at: number, h: number, v: number): number => {
      path.locate(s + at);
      return this.out.vertex(
        path.px + path.ax * o,
        y + h,
        path.pz + path.az * o,
        nx,
        0,
        nz,
        at + hole.width / 2,
        v,
        ao,
      );
    };
    let previous = -1;
    let open = false;
    for (let i = 0; i < hole.xs.length; i++) {
      const x = hole.xs[i]!;
      const low = Math.max(from, hole.bottom[i]!);
      const high = Math.max(low, Math.min(to, hole.top[i]!));
      const j = put(x, low, low - from);
      put(x, high, high - from);
      if (previous >= 0 && (open || high > low)) this.face(previous, j, j + 1, previous + 1);
      open = high > low;
      previous = j;
    }
  }

  /** Sweeps a profile of [out, up] points along the wall, from bottom to top. */
  moulding(
    shape: Profile,
    s0: number,
    s1: number,
    y: number,
    options: { o?: number; scale?: number; caps?: boolean; ao?: number } = {},
  ): void {
    const { o = 0, scale = 1, caps = true, ao } = options;
    const breaks = this.path.breaks(s0, s1);
    const base = ao ?? this.out.brush.occlusion;
    // Boards run along the shape instead of across it.
    const swap = this.out.brush.surface === TIMBER;
    for (const [a0, b0, na0, nb0, a1, b1, na1, nb1, v0, v1] of shape.parts as readonly (readonly [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ])[]) {
      let previous = -1;
      const low = base * (nb0 < -0.5 ? 0.62 : 1);
      const high = base * (nb1 < -0.5 ? 0.62 : 1);
      for (const s of breaks) {
        const c0 = v0 * scale + (swap ? this.grain : 0);
        const c1 = v1 * scale + (swap ? this.grain : 0);
        const i = this.v(
          s,
          y + b0 * scale,
          o + a0 * scale,
          0,
          nb0,
          na0,
          swap ? c0 : s,
          swap ? s : c0,
          low,
        );
        this.v(s, y + b1 * scale, o + a1 * scale, 0, nb1, na1, swap ? c1 : s, swap ? s : c1, high);
        if (previous >= 0) this.face(previous, i, i + 1, previous + 1);
        previous = i;
      }
    }
    if (!caps) return;
    const { points } = shape;
    const first = points[0]!;
    const final = points.at(-1)!;
    const ma = Math.min(first[0], final[0]) * scale + o;
    const mb = ((first[1] + final[1]) / 2) * scale + y;
    for (const [s, n] of [
      [s0, -1],
      [s1, 1],
    ] as const) {
      const centre = this.v(s, mb, ma, n, 0, 0, ma, mb, base);
      let previous = -1;
      for (const [a, b] of points) {
        const i = this.v(
          s,
          y + b * scale,
          o + a * scale,
          n,
          0,
          0,
          o + a * scale,
          y + b * scale,
          base,
        );
        if (previous >= 0) {
          if (n > 0) this.out.triangle(centre, i, previous);
          else this.out.triangle(centre, previous, i);
        }
        previous = i;
      }
    }
  }

  /** Sweeps a profile of [away from the opening, out] points along a line on the wall. */
  ribbon(
    line: Outline,
    s: number,
    y: number,
    shape: Profile,
    o = 0,
    ao0?: number,
    ao1?: number,
    /** Darkness at the start of the profile, for recesses. */
    deep = 1,
  ): void {
    const base = this.out.brush.occlusion;
    const span = shape.parts.at(-1)![9]!;
    const swap = this.out.brush.surface === TIMBER;
    const count = line.s.length;
    const total = line.closed ? count + 1 : count;
    for (const part of shape.parts) {
      const [a0, b0, na0, nb0, a1, b1, na1, nb1, v0, v1] = part as unknown as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      let previous = -1;
      let along = 0;
      const low = (ao0 ?? base) * (deep + ((1 - deep) * v0) / span);
      const high = (ao1 ?? base) * (deep + ((1 - deep) * v1) / span);
      for (let j = 0; j < total; j++) {
        const i = j % count;
        const ps = line.s[i]!;
        const py = line.y[i]!;
        if (j > 0) {
          const before = (j - 1) % count;
          along += Math.hypot(ps - line.s[before]!, py - line.y[before]!);
        }
        const ns = line.ns[i]!;
        const ny = line.ny[i]!;
        const m = line.miter[i]!;
        const k = this.v(
          s + ps + ns * a0 * m,
          y + py + ny * a0 * m,
          o + b0,
          -ns * na0,
          -ny * na0,
          -nb0,
          swap ? v0 + this.grain : along,
          swap ? along : v0,
          low,
        );
        this.v(
          s + ps + ns * a1 * m,
          y + py + ny * a1 * m,
          o + b1,
          -ns * na1,
          -ny * na1,
          -nb1,
          swap ? v1 + this.grain : along,
          swap ? along : v1,
          high,
        );
        if (previous >= 0) this.face(previous, k, k + 1, previous + 1);
        previous = k;
      }
    }
  }

  /** Box with optional chamfers around its front face. */
  block(
    s0: number,
    s1: number,
    y0: number,
    y1: number,
    o0: number,
    o1: number,
    faces = ALL & ~BACK,
    bevel = 0,
  ): void {
    const b = bevel;
    const e = o1 - b;
    if (faces & FRONT) {
      this.quad(
        [s0 + b, y0 + b, o1],
        [s1 - b, y0 + b, o1],
        [s1 - b, y1 - b, o1],
        [s0 + b, y1 - b, o1],
      );
      if (b > 0) {
        this.quad([s0, y1, e], [s0 + b, y1 - b, o1], [s1 - b, y1 - b, o1], [s1, y1, e]);
        this.quad([s0, y0, e], [s1, y0, e], [s1 - b, y0 + b, o1], [s0 + b, y0 + b, o1]);
        this.quad([s0, y0, e], [s0 + b, y0 + b, o1], [s0 + b, y1 - b, o1], [s0, y1, e]);
        this.quad([s1 - b, y0 + b, o1], [s1, y0, e], [s1, y1, e], [s1 - b, y1 - b, o1]);
      }
    }
    if (faces & BACK) this.quad([s1, y0, o0], [s0, y0, o0], [s0, y1, o0], [s1, y1, o0]);
    if (faces & RIGHT) this.quad([s1, y0, e], [s1, y0, o0], [s1, y1, o0], [s1, y1, e]);
    if (faces & LEFT) this.quad([s0, y0, o0], [s0, y0, e], [s0, y1, e], [s0, y1, o0]);
    if (faces & TOP) this.quad([s0, y1, e], [s1, y1, e], [s1, y1, o0], [s0, y1, o0]);
    if (faces & BOTTOM) {
      const ao = this.out.brush.occlusion * 0.6;
      this.quad([s0, y0, o0], [s1, y0, o0], [s1, y0, e], [s0, y0, e], ao, ao);
    }
  }

  /** Turns a profile of [radius, up] points around a vertical axis. */
  lathe(
    s: number,
    y: number,
    o: number,
    shape: Profile,
    segments: number,
    from = -Math.PI,
    to = Math.PI,
    scale = 1,
    squash = 1,
  ): void {
    const base = this.out.brush.occlusion;
    const circumference = Math.max(...shape.points.map(([r]) => r)) * scale * (to - from);
    for (const part of shape.parts) {
      const [r0, h0, nr0, nh0, r1, h1, nr1, nh1, v0, v1] = part as unknown as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      const low = base * (nh0 < -0.6 ? 0.65 : 1);
      const high = base * (nh1 < -0.6 ? 0.65 : 1);
      let previous = -1;
      for (let i = 0; i <= segments; i++) {
        const angle = from + ((to - from) * i) / segments;
        const sin = Math.sin(angle);
        const cos = Math.cos(angle) * squash;
        const u = (circumference * i) / segments;
        const j = this.v(
          s + sin * r0 * scale,
          y + h0 * scale,
          o + cos * r0 * scale,
          sin * nr0,
          nh0,
          cos * nr0,
          u,
          v0 * scale,
          low,
        );
        this.v(
          s + sin * r1 * scale,
          y + h1 * scale,
          o + cos * r1 * scale,
          sin * nr1,
          nh1,
          cos * nr1,
          u,
          v1 * scale,
          high,
        );
        if (previous >= 0) {
          if (r0 > 1e-4) this.out.triangle(previous, j, j + 1);
          if (r1 > 1e-4) this.out.triangle(previous, j + 1, previous + 1);
        }
        previous = j;
      }
    }
  }

  /**
   * Smooth surface through a grid of points. Columns run to the right and rows upwards as seen
   * from the outside. `flip` splits the cells along their other diagonal.
   */
  grid(
    rows: number,
    columns: number,
    point: (row: number, column: number) => Spot,
    ao?: (row: number, column: number) => number,
    flip = false,
  ): void {
    const p: Spot[] = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) p.push(point(i, j));
    const w = columns + 1;
    const get = (i: number, j: number): Spot => p[i * w + j]!;
    const first = this.out.vertices;
    const vs = Array.from({ length: w }, () => 0);
    for (let i = 0; i <= rows; i++) {
      let u = 0;
      for (let j = 0; j <= columns; j++) {
        const a = get(i, Math.max(0, j - 1));
        const b = get(i, Math.min(columns, j + 1));
        const c = get(Math.max(0, i - 1), j);
        const d = get(Math.min(rows, i + 1), j);
        let us = b[0] - a[0];
        let uy = b[1] - a[1];
        let uo = b[2] - a[2];
        if (us * us + uy * uy + uo * uo < 1e-10) {
          // A pole: take the direction from the neighbouring row.
          const r = i === 0 ? 1 : i - 1;
          const e = get(r, Math.max(0, j - 1));
          const f = get(r, Math.min(columns, j + 1));
          us = f[0] - e[0];
          uy = f[1] - e[1];
          uo = f[2] - e[2];
        }
        const ws = d[0] - c[0];
        const wy = d[1] - c[1];
        const wo = d[2] - c[2];
        let ns = uy * wo - uo * wy;
        let ny = uo * ws - us * wo;
        let no = us * wy - uy * ws;
        const l = Math.sqrt(ns * ns + ny * ny + no * no);
        if (l < 1e-9) {
          ns = 0;
          ny = 1;
          no = 0;
        } else {
          ns /= l;
          ny /= l;
          no /= l;
        }
        const q = get(i, j);
        if (j > 0) {
          const e = get(i, j - 1);
          u += Math.hypot(q[0] - e[0], q[1] - e[1], q[2] - e[2]);
        }
        if (i > 0) {
          const e = get(i - 1, j);
          vs[j]! += Math.hypot(q[0] - e[0], q[1] - e[1], q[2] - e[2]);
        }
        this.v(q[0], q[1], q[2], ns, ny, no, u, vs[j]!, ao?.(i, j));
      }
    }
    const same = (a: Spot, b: Spot): boolean =>
      Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-5;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < columns; j++) {
        const a = first + i * w + j;
        if (!same(get(i, j), get(i, j + 1))) this.out.triangle(a, a + 1, flip ? a + w : a + w + 1);
        if (!same(get(i + 1, j), get(i + 1, j + 1)))
          this.out.triangle(flip ? a + 1 : a, a + w + 1, a + w);
      }
    }
  }

  /** Round bar through points in wall space. */
  tube(points: readonly Spot[], thickness: number | Pair, sides = 4): void {
    const n = points.length;
    let previous = -1;
    let along = 0;
    let side: Vec3 | undefined;
    const swap = this.out.brush.surface === TIMBER;
    for (let i = 0; i < n; i++) {
      const p = points[i]!;
      const a = points[Math.max(0, i - 1)]!;
      const b = points[Math.min(n - 1, i + 1)]!;
      const t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      // The ring turns with the line without twisting.
      side ??= cross(t, Math.abs(t[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]);
      const dot = side[0] * t[0] + side[1] * t[1] + side[2] * t[2];
      side = unit([side[0] - t[0] * dot, side[1] - t[1] * dot, side[2] - t[2] * dot]);
      const up = cross(side, t);
      if (i > 0) along += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
      const first = this.out.vertices;
      const radius =
        typeof thickness === 'number'
          ? thickness
          : thickness[0] + ((thickness[1] - thickness[0]) * i) / (n - 1);
      for (let k = 0; k <= sides; k++) {
        const angle = (Math.PI * 2 * (k + 0.5)) / sides;
        const c = Math.cos(angle);
        const d = Math.sin(angle);
        const ns = side[0] * c + up[0] * d;
        const ny = side[1] * c + up[1] * d;
        const no = side[2] * c + up[2] * d;
        this.v(
          p[0] + ns * radius,
          p[1] + ny * radius,
          p[2] + no * radius,
          ns,
          ny,
          no,
          swap ? k * radius : along,
          swap ? along : k * radius,
        );
      }
      if (previous >= 0) {
        for (let k = 0; k < sides; k++) {
          this.face(previous + k, first + k, first + k + 1, previous + k + 1);
        }
      }
      previous = first;
    }
  }
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
