import type { Vec3 } from '../surface.ts';

/** Geometry of living wood. `vein` tells its shader where the light flows. */
export interface VeinMesh {
  position: Float32Array;
  normal: Float32Array;
  /** Metres around and along. */
  uv: Float32Array;
  /**
   * x: metres to the lily, or whatever the light runs along
   * y: how much light shines through here, from 0 to 1
   * z: 0 is gold and 1 is blue
   * w: random number of the root, from 0 to 1
   */
  vein: Float32Array;
  index: Uint32Array;
}

export interface Tube {
  points: readonly Vec3[];
  /** Radius at a share of the way. */
  radius: (t: number) => number;
  sides: number;
  /** Values of `vein` at a share of the way, and at an angle around the tube. */
  vein: (t: number, metres: number, angle: number) => readonly [number, number, number, number];
  /** Changes the radius around the tube, for furrows. */
  shape?: (angle: number, t: number, metres: number) => number;
}

/** Collects tubes in growing arrays. */
export class VeinBuilder {
  private position = new Float32Array(3 * 32768);
  private normal = new Float32Array(3 * 32768);
  private uv = new Float32Array(2 * 32768);
  private vein = new Float32Array(4 * 32768);
  private index = new Uint32Array(6 * 32768);
  vertices = 0;
  private indices = 0;

  private room(vertices: number, indices: number): void {
    const grow = <T extends Float32Array | Uint32Array>(from: T, size: number): T => {
      if (from.length >= size) return from;
      const Kind = from.constructor as new (length: number) => T;
      const to = new Kind(Math.max(size, from.length * 2));
      to.set(from as never);
      return to;
    };
    const n = this.vertices + vertices;
    this.position = grow(this.position, n * 3);
    this.normal = grow(this.normal, n * 3);
    this.uv = grow(this.uv, n * 2);
    this.vein = grow(this.vein, n * 4);
    this.index = grow(this.index, this.indices + indices);
  }

  /** A surface over a grid, with smooth normals. The front is the side of (i) x (j). */
  grid(
    across: number,
    rows: number,
    closed: boolean,
    at: (
      i: number,
      j: number,
    ) => {
      place: Vec3;
      uv: readonly [number, number];
      vein: readonly [number, number, number, number];
    },
  ): void {
    const stride = across + 1;
    this.room(stride * (rows + 1), across * rows * 6);
    const first = this.vertices;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= across; i++) {
        const { place, uv, vein } = at(i, j);
        const n = first + j * stride + i;
        this.position.set(place, n * 3);
        this.uv.set(uv, n * 2);
        this.vein.set(vein, n * 4);
      }
    const { position } = this;
    const cell = (i: number, j: number): number => (first + j * stride + i) * 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= across; i++) {
        const right = cell(i < across ? i + 1 : closed ? 1 : i, j);
        const left = cell(i > 0 ? i - 1 : closed ? across - 1 : i, j);
        const up = cell(i, Math.min(rows, j + 1));
        const down = cell(i, Math.max(0, j - 1));
        const [ux, uy, uz] = [0, 1, 2].map((q) => position[right + q]! - position[left + q]!);
        const [vx, vy, vz] = [0, 1, 2].map((q) => position[up + q]! - position[down + q]!);
        const [x, y, z] = [uy! * vz! - uz! * vy!, uz! * vx! - ux! * vz!, ux! * vy! - uy! * vx!];
        const l = Math.hypot(x, y, z) || 1;
        this.normal.set([x / l, y / l, z / l], cell(i, j));
      }
    let k = this.indices;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < across; i++) {
        const a = first + j * stride + i;
        const c = a + stride;
        this.index[k++] = a;
        this.index[k++] = a + 1;
        this.index[k++] = c;
        this.index[k++] = c;
        this.index[k++] = a + 1;
        this.index[k++] = c + 1;
      }
    this.indices = k;
    this.vertices += stride * (rows + 1);
  }

  /** A round root along a line. Its frame turns with the line and never flips. */
  tube({ points, radius, sides, vein, shape }: Tube): void {
    const rows = points.length - 1;
    if (rows < 1) return;
    const stride = sides + 1;
    this.room(stride * (rows + 1), sides * rows * 6);
    const first = this.vertices;
    // Any side that is not parallel to the beginning
    let [sx, sy, sz] = [1, 0, 0];
    let metres = 0;
    for (let j = 0; j <= rows; j++) {
      const p = points[j]!;
      const [a, b] = [points[Math.max(0, j - 1)]!, points[Math.min(rows, j + 1)]!];
      let [tx, ty, tz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(tx, ty, tz) || 1;
      [tx, ty, tz] = [tx / l, ty / l, tz / l];
      if (j === 0 && Math.abs(tx) > 0.8) [sx, sy, sz] = [0, 1, 0];
      const along = sx * tx + sy * ty + sz * tz;
      [sx, sy, sz] = [sx - tx * along, sy - ty * along, sz - tz * along];
      const m = Math.hypot(sx, sy, sz) || 1;
      [sx, sy, sz] = [sx / m, sy / m, sz / m];
      const [ox, oy, oz] = [ty * sz - tz * sy, tz * sx - tx * sz, tx * sy - ty * sx];
      if (j > 0) {
        const q = points[j - 1]!;
        metres += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      }
      const t = j / rows;
      const r = radius(t);
      for (let i = 0; i <= sides; i++) {
        const angle = (i / sides) * Math.PI * 2;
        const own = shape ? r * shape(angle, t, metres) : r;
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        const [nx, ny, nz] = [sx * c + ox * s, sy * c + oy * s, sz * c + oz * s];
        const n = first + j * stride + i;
        this.position.set([p[0] + nx * own, p[1] + ny * own, p[2] + nz * own], n * 3);
        this.normal.set([nx, ny, nz], n * 3);
        this.uv.set([(i / sides) * Math.max(0.2, 6.3 * radius(0)), metres], n * 2);
        this.vein.set(vein(t, metres, angle), n * 4);
      }
    }
    if (shape) this.smooth(first, stride, rows, sides);
    let k = this.indices;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < sides; i++) {
        const a = first + j * stride + i;
        const c = a + stride;
        this.index[k++] = a;
        this.index[k++] = a + 1;
        this.index[k++] = c;
        this.index[k++] = c;
        this.index[k++] = a + 1;
        this.index[k++] = c + 1;
      }
    this.indices = k;
    this.vertices += stride * (rows + 1);
  }

  /** Normals of a tube with furrows. */
  private smooth(first: number, stride: number, rows: number, sides: number): void {
    const { position, normal } = this;
    const cell = (i: number, j: number): number =>
      (first + Math.min(rows, Math.max(0, j)) * stride + ((i + sides) % sides)) * 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= sides; i++) {
        const [right, left] = [cell(i + 1, j), cell(i - 1, j)];
        const [up, down] = [cell(i, j + 1), cell(i, j - 1)];
        const u = [0, 1, 2].map((q) => position[right + q]! - position[left + q]!);
        const v = [0, 1, 2].map((q) => position[up + q]! - position[down + q]!);
        const x = u[1]! * v[2]! - u[2]! * v[1]!;
        const y = u[2]! * v[0]! - u[0]! * v[2]!;
        const z = u[0]! * v[1]! - u[1]! * v[0]!;
        const n = (first + j * stride + i) * 3;
        // Away from the middle, whatever way the line runs
        const side = x * normal[n]! + y * normal[n + 1]! + z * normal[n + 2]! < 0 ? -1 : 1;
        const l = (Math.hypot(x, y, z) || 1) * side;
        normal.set([x / l, y / l, z / l], n);
      }
  }

  build(): VeinMesh {
    const { vertices, indices } = this;
    return {
      position: this.position.slice(0, vertices * 3),
      normal: this.normal.slice(0, vertices * 3),
      uv: this.uv.slice(0, vertices * 2),
      vein: this.vein.slice(0, vertices * 4),
      index: this.index.slice(0, indices),
    };
  }
}

/** Catmull-Rom line through a few places. */
export function smoothLine(places: readonly Vec3[], steps: number): Vec3[] {
  const result: Vec3[] = [];
  const at = (i: number): Vec3 => places[Math.min(places.length - 1, Math.max(0, i))]!;
  for (let i = 0; i < places.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const mix = (q: 0 | 1 | 2): number =>
        0.5 *
        (2 * b[q] +
          (c[q] - a[q]) * t +
          (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
          (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
      result.push([mix(0), mix(1), mix(2)]);
    }
  }
  result.push(places.at(-1)!);
  return result;
}
