import type { SurfaceBuilder, SurfaceName, Vec3 } from '../surface.ts';
import type { PlantKind } from '../vegetation/kinds.ts';
import { columns, locate, spot, type Plan } from './shape.ts';

export type Tint = Vec3;

/** Angle in the frame of the draft, the rest as in `PlantPlacement`. */
export interface PlantLook {
  angle: number;
  scale: number;
  stretch: number;
  seed: number;
}

const scratch = spot();

/**
 * Draws in the frame of a tower: x points to the street, z along it and y is the height above the
 * ground floor. All shapes compute their own normals, so that light flows over curves.
 */
export class Draft {
  readonly out: SurfaceBuilder;
  readonly lod: number;
  private readonly x: number;
  private readonly y: number;
  private readonly z: number;
  private readonly cos: number;
  private readonly sin: number;
  private point = new Float64Array(6 * 1024);

  constructor(out: SurfaceBuilder, lod: number, x: number, y: number, z: number, angle: number) {
    this.out = out;
    this.lod = lod;
    this.x = x;
    this.y = y;
    this.z = z;
    this.cos = Math.cos(angle);
    this.sin = Math.sin(angle);
  }

  /** A draft with its own origin and turn inside of this one. */
  at(x: number, y: number, z: number, turn: number): Draft {
    const { cos, sin } = this;
    return new Draft(
      this.out,
      this.lod,
      this.x + x * cos - z * sin,
      this.y + y,
      this.z + x * sin + z * cos,
      Math.atan2(sin, cos) + turn,
    );
  }

  /**
   * Marks a box that the player cannot walk through: its middle, its turn, half its size and its
   * lower and upper end. A drawing ignores it, see `GhostDraft`.
   */
  barrier(
    _x: number,
    _z: number,
    _turn: number,
    _hx: number,
    _hz: number,
    _bottom: number,
    _top: number,
    _walkable: boolean,
  ): void {}

  /** Puts a real plant here. Returns false when the caller wants a modelled one. */
  plant(kind: PlantKind, x: number, y: number, z: number, look: PlantLook): boolean {
    const { plants } = this.out;
    if (!plants) return false;
    const { cos, sin } = this;
    plants.push({
      kind,
      x: this.x + x * cos - z * sin,
      y: this.y + y,
      z: this.z + x * sin + z * cos,
      yaw: look.angle + Math.atan2(sin, cos),
      scale: look.scale,
      stretch: look.stretch,
      seed: look.seed,
    });
    return true;
  }

  /** Picks a value by level of detail. */
  by<T>(...values: readonly [T, T, T, T]): T {
    return values[this.lod]!;
  }

  use(name: SurfaceName, color: Tint, wear = 0.15, seed = 0, occlusion = 1): this {
    const { brush } = this.out;
    this.out.use(name);
    brush.color = color;
    brush.wear = wear;
    brush.seed = seed;
    brush.occlusion = occlusion;
    return this;
  }

  vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    occlusion = this.out.brush.occlusion,
  ): number {
    const { cos, sin } = this;
    return this.out.vertex(
      this.x + x * cos - z * sin,
      this.y + y,
      this.z + x * sin + z * cos,
      nx * cos - nz * sin,
      ny,
      nx * sin + nz * cos,
      u,
      v,
      occlusion,
    );
  }

  /**
   * Smooth surface over a grid. `at` writes x, y, z, u, v and occlusion. The front faces the side
   * of (direction of i) x (direction of j). `flip` splits the cells along their other diagonal.
   */
  grid(
    across: number,
    rows: number,
    closed: boolean,
    at: (i: number, j: number, p: Float64Array) => void,
    tint?: (i: number, j: number) => Tint,
    flip = false,
  ): void {
    const stride = across + 1;
    const total = stride * (rows + 1) * 6;
    if (this.point.length < total) this.point = new Float64Array(total * 2);
    const all = this.point;
    const p = new Float64Array(6);
    const { brush } = this.out;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= across; i++) {
        p[3] = 0;
        p[4] = 0;
        p[5] = brush.occlusion;
        at(i, j, p);
        all.set(p, (j * stride + i) * 6);
      }
    }
    const first = this.out.vertices;
    const cell = (i: number, j: number): number => (j * stride + i) * 6;
    const base = brush.color;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= across; i++) {
        const here = cell(i, j);
        let ux = 0;
        let uy = 0;
        let uz = 0;
        // Where a row shrinks to a point, its neighbour tells the direction.
        for (let step = 0; step <= 1; step++) {
          const row = step === 0 ? j : j === 0 ? 1 : j - 1;
          const next = cell(i < across ? i + 1 : closed ? 1 : i, row);
          const last = cell(i > 0 ? i - 1 : closed ? across - 1 : i, row);
          ux = all[next]! - all[last]!;
          uy = all[next + 1]! - all[last + 1]!;
          uz = all[next + 2]! - all[last + 2]!;
          if (ux * ux + uy * uy + uz * uz > 1e-8) break;
        }
        const up = cell(i, j < rows ? j + 1 : j);
        const down = cell(i, j > 0 ? j - 1 : j);
        const vx = all[up]! - all[down]!;
        const vy = all[up + 1]! - all[down + 1]!;
        const vz = all[up + 2]! - all[down + 2]!;
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (l > 1e-12) {
          nx /= l;
          ny /= l;
          nz /= l;
        } else ny = 1;
        if (tint) brush.color = tint(i, j);
        this.vertex(
          all[here]!,
          all[here + 1]!,
          all[here + 2]!,
          nx,
          ny,
          nz,
          all[here + 3]!,
          all[here + 4]!,
          all[here + 5]!,
        );
      }
    }
    brush.color = base;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < across; i++) {
        const a = first + j * stride + i;
        const b = a + 1;
        const c = b + stride;
        const d = a + stride;
        if (flip) {
          if (this.solid(cell(i, j), cell(i + 1, j), cell(i, j + 1))) this.out.triangle(a, b, d);
          if (this.solid(cell(i + 1, j), cell(i + 1, j + 1), cell(i, j + 1)))
            this.out.triangle(b, c, d);
          continue;
        }
        if (this.solid(cell(i, j), cell(i + 1, j), cell(i + 1, j + 1))) this.out.triangle(a, b, c);
        if (this.solid(cell(i, j), cell(i + 1, j + 1), cell(i, j + 1))) this.out.triangle(a, c, d);
      }
    }
  }

  /** Whether three scratch points span a triangle. */
  private solid(a: number, b: number, c: number): boolean {
    const p = this.point;
    const ux = p[b]! - p[a]!;
    const uy = p[b + 1]! - p[a + 1]!;
    const uz = p[b + 2]! - p[a + 2]!;
    const vx = p[c]! - p[a]!;
    const vy = p[c + 1]! - p[a + 1]!;
    const vz = p[c + 2]! - p[a + 2]!;
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    return x * x + y * y + z * z > 1e-9;
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, u0 = 0, v0 = 0): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const wx = d[0] - a[0];
    const wy = d[1] - a[1];
    const wz = d[2] - a[2];
    const nx = uy * wz - uz * wy;
    const ny = uz * wx - ux * wz;
    const nz = ux * wy - uy * wx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (l < 1e-9) return;
    const width = Math.sqrt(ux * ux + uy * uy + uz * uz);
    const height = Math.sqrt(wx * wx + wy * wy + wz * wz);
    const add = (p: Vec3, u: number, v: number): number =>
      this.vertex(p[0], p[1], p[2], nx / l, ny / l, nz / l, u0 + u, v0 + v);
    const i = add(a, 0, 0);
    add(b, width, 0);
    add(c, width, height);
    add(d, 0, height);
    this.out.triangle(i, i + 1, i + 2);
    this.out.triangle(i, i + 2, i + 3);
  }

  /** Wall between two outlines. Points are taken at the same places around both. */
  band(
    lower: Plan,
    y0: number,
    upper: Plan,
    y1: number,
    around: readonly number[],
    out0 = 0,
    out1 = out0,
  ): void {
    const n = around.length;
    this.grid(n, 1, true, (i, j, p) => {
      const s = locate(j ? upper : lower, around[i % n]!, j ? out1 : out0, scratch);
      p[0] = s.x;
      p[1] = j ? y1 : y0;
      p[2] = s.z;
      p[3] = i * 1.2;
      p[4] = p[1]!;
    });
  }

  /** Flat floor or ceiling inside an outline. */
  cap(shape: Plan, y: number, around: readonly number[], up: boolean, out = 0): void {
    const n = around.length;
    const ny = up ? 1 : -1;
    const centre = this.vertex(shape.x, y, shape.z, 0, ny, 0, shape.x, shape.z);
    for (const q of around) {
      const s = locate(shape, q, out, scratch);
      this.vertex(s.x, y, s.z, 0, ny, 0, s.x, s.z);
    }
    for (let i = 0; i < n; i++) {
      const a = centre + 1 + i;
      const b = centre + 1 + ((i + 1) % n);
      if (up) this.out.triangle(centre, a, b);
      else this.out.triangle(centre, b, a);
    }
  }

  /** Flat ring between two offsets of an outline. */
  ledge(
    shape: Plan,
    y: number,
    around: readonly number[],
    up: boolean,
    inner: number,
    outer: number | ((q: number) => number),
  ): void {
    const n = around.length;
    const ny = up ? 1 : -1;
    const first = this.out.vertices;
    for (let i = 0; i < n; i++) {
      const q = around[i]!;
      const a = locate(shape, q, inner, scratch);
      this.vertex(a.x, y, a.z, 0, ny, 0, a.x, a.z);
      const b = locate(shape, q, typeof outer === 'number' ? outer : outer(q), scratch);
      this.vertex(b.x, y, b.z, 0, ny, 0, b.x, b.z);
    }
    for (let i = 0; i < n; i++) {
      const a = first + i * 2;
      const c = first + ((i + 1) % n) * 2;
      if (up) {
        this.out.triangle(a, a + 1, c + 1);
        this.out.triangle(a, c + 1, c);
      } else {
        this.out.triangle(a, c + 1, a + 1);
        this.out.triangle(a, c, c + 1);
      }
    }
  }

  /** Round bar along a line of points. The radius may change on the way. */
  tube(
    points: readonly Vec3[],
    radius: number | ((t: number) => number),
    sides = this.by(6, 4, 3, 3),
    flat = 1,
  ): void {
    const rows = points.length - 1;
    // A steady side direction keeps the bar from twisting.
    const a = points[0]!;
    const e = points[rows]!;
    let dx = e[0] - a[0];
    let dy = e[1] - a[1];
    let dz = e[2] - a[2];
    if (dx * dx + dy * dy + dz * dz < 1e-6) {
      const m = points[rows >> 1]!;
      dx = m[0] - a[0];
      dy = m[1] - a[1];
      dz = m[2] - a[2];
    }
    const loop = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]) < 1e-4;
    const upright = Math.abs(dy) > 0.9 * Math.sqrt(dx * dx + dy * dy + dz * dz);
    let v = 0;
    let row = -1;
    const frame = new Float64Array(6);
    let r = 0;
    this.grid(sides, rows, true, (i, j, p) => {
      const c = points[j]!;
      if (row !== j) {
        const before = points[j > 0 ? j - 1 : loop ? rows - 1 : 0]!;
        const after = points[j < rows ? j + 1 : loop ? 1 : rows]!;
        let tx = after[0] - before[0];
        let ty = after[1] - before[1];
        let tz = after[2] - before[2];
        const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
        tx /= l;
        ty /= l;
        tz /= l;
        // side = tangent x reference, top = side x tangent
        const hx = upright ? 1 : 0;
        const hy = upright ? 0 : 1;
        let sx = -tz * hy;
        let sy = tz * hx;
        let sz = tx * hy - ty * hx;
        const m = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1;
        sx /= m;
        sy /= m;
        sz /= m;
        frame[0] = sx;
        frame[1] = sy;
        frame[2] = sz;
        frame[3] = sy * tz - sz * ty;
        frame[4] = sz * tx - sx * tz;
        frame[5] = sx * ty - sy * tx;
        if (j > 0) v += Math.hypot(c[0] - before[0], c[1] - before[1], c[2] - before[2]);
        r = typeof radius === 'number' ? radius : radius(j / rows);
        row = j;
      }
      const angle = (-i / sides) * Math.PI * 2;
      const cs = Math.cos(angle) * r;
      const sn = Math.sin(angle) * r * flat;
      p[0] = c[0] + frame[0]! * cs + frame[3]! * sn;
      p[1] = c[1] + frame[1]! * cs + frame[4]! * sn;
      p[2] = c[2] + frame[2]! * cs + frame[5]! * sn;
      p[3] = (i / sides) * r * 6.28;
      p[4] = v;
    });
  }

  /**
   * Thin curved sheet that is visible from both sides. Its edge stays open, gets a `rim`, or runs
   * out to nothing where it is `sharp`.
   */
  sheet(
    across: number,
    rows: number,
    thickness: number,
    at: (i: number, j: number, p: Float64Array) => void,
    front: () => void,
    back: () => void,
    border: 'open' | 'rim' | 'sharp' = 'open',
  ): void {
    front();
    this.grid(across, rows, false, at);
    back();
    const q = new Float64Array(6);
    const near = this.lod === 0;
    const behind = (i: number, j: number, p: Float64Array): void => {
      at(across - i, j, p);
      if (near && border === 'sharp' && (i % across === 0 || j % rows === 0)) return;
      // Moves the back away from the front along the local normal.
      const e = 0.5;
      at(across - i + (i === across ? e : -e), j, q);
      const ux = (q[0]! - p[0]!) * (i === across ? 1 : -1);
      const uy = (q[1]! - p[1]!) * (i === across ? 1 : -1);
      const uz = (q[2]! - p[2]!) * (i === across ? 1 : -1);
      at(across - i, j + (j === 0 ? e : -e), q);
      const vx = (q[0]! - p[0]!) * (j === 0 ? 1 : -1);
      const vy = (q[1]! - p[1]!) * (j === 0 ? 1 : -1);
      const vz = (q[2]! - p[2]!) * (j === 0 ? 1 : -1);
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (l < 1e-9) return;
      p[0] = p[0]! - (nx / l) * thickness;
      p[1] = p[1]! - (ny / l) * thickness;
      p[2] = p[2]! - (nz / l) * thickness;
    };
    // Both sides need the same diagonals, or they would cut through each other where they twist.
    this.grid(across, rows, false, behind, undefined, true);
    if (!near || border !== 'rim') return;
    const edge = (steps: number, place: (k: number) => readonly [i: number, j: number]): void =>
      this.grid(steps, 1, false, (k, side, p) => {
        const [i, j] = place(k);
        if (side) at(i, j, p);
        else behind(across - i, j, p);
      });
    edge(across, (k) => [k, 0]);
    edge(across, (k) => [across - k, rows]);
    edge(rows, (k) => [0, rows - k]);
    edge(rows, (k) => [across, k]);
  }

  /** Upright box with an optional turn. */
  block(
    x: number,
    y0: number,
    z: number,
    hx: number,
    y1: number,
    hz: number,
    turn = 0,
    bottom = false,
  ): void {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const p = (a: number, y: number, b: number): Vec3 => [x + a * c - b * s, y, z + a * s + b * c];
    this.quad(p(hx, y0, hz), p(hx, y0, -hz), p(hx, y1, -hz), p(hx, y1, hz));
    this.quad(p(-hx, y0, -hz), p(-hx, y0, hz), p(-hx, y1, hz), p(-hx, y1, -hz));
    this.quad(p(hx, y0, -hz), p(-hx, y0, -hz), p(-hx, y1, -hz), p(hx, y1, -hz));
    this.quad(p(-hx, y0, hz), p(hx, y0, hz), p(hx, y1, hz), p(-hx, y1, hz));
    this.quad(p(hx, y1, hz), p(hx, y1, -hz), p(-hx, y1, -hz), p(-hx, y1, hz));
    if (bottom) this.quad(p(hx, y0, -hz), p(hx, y0, hz), p(-hx, y0, hz), p(-hx, y0, -hz));
  }

  /** Steps around an outline that suit the level of detail. */
  around(round: boolean): number[] {
    return round
      ? columns(this.by(2, 1, 1, 1), this.by(6, 3, 2, 1))
      : columns(this.by(4, 2, 1, 1), this.by(4, 2, 1, 1));
  }
}
