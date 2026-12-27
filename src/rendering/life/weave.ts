/** Builds smooth meshes from grids of points. Every vertex carries the same few attributes. */
export type P3 = [number, number, number];

export interface WeaveMesh {
  position: Float32Array;
  normal: Float32Array;
  /** Meaning depends on the material that draws the mesh. */
  extra: Record<string, { data: Float32Array; size: number }>;
  index: Uint32Array;
}

const TAU = Math.PI * 2;

/** Smooth curve through rows of numbers. `t` runs from 0 to 1 over all rows. */
export function spline(keys: readonly (readonly number[])[], t: number): number[] {
  const last = keys.length - 1;
  const at = Math.min(Math.max(t, 0), 1) * last;
  const i = Math.min(Math.floor(at), last - 1);
  const f = at - i;
  const p1 = keys[i]!;
  const p2 = keys[i + 1]!;
  const p0 = keys[i - 1] ?? p1;
  const p3 = keys[i + 2] ?? p2;
  return p1.map((b, k) => {
    const a = p0[k]!;
    const c = p2[k]!;
    const d = p3[k]!;
    return (
      0.5 *
      (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
    );
  });
}

/** Growing list of vertices with a position, a normal and named extra attributes. */
export class Weave {
  private readonly points: number[] = [];
  private readonly normals: number[] = [];
  private readonly indices: number[] = [];
  private readonly extras: number[][];
  private readonly layout: readonly (readonly [name: string, size: number])[];

  constructor(layout: readonly (readonly [name: string, size: number])[]) {
    this.layout = layout;
    this.extras = layout.map(() => []);
  }

  get vertices(): number {
    return this.points.length / 3;
  }

  /**
   * Adds a grid of (rows + 1) x (columns + 1) points. `place` gets values from 0 to 1 for both
   * directions, `extra` returns all extra attributes in the order of the layout. The outside is
   * where rows x columns points to, or the other side with `flip`.
   */
  grid(
    rows: number,
    columns: number,
    place: (row: number, column: number) => P3,
    extra: (point: P3, row: number, column: number) => readonly number[],
    { flip = false, closed = false }: { flip?: boolean; closed?: boolean } = {},
  ): void {
    const first = this.vertices;
    const side = columns + 1;
    const p: P3[] = [];
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= columns; j++) {
        const c = closed && j === columns ? 0 : j / columns;
        p.push(place(i / rows, c));
      }
    }
    const at = (i: number, j: number): P3 => p[i * side + j]!;
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= columns; j++) {
        const left = closed ? at(i, j === 0 ? columns - 1 : j - 1) : at(i, Math.max(0, j - 1));
        const right = closed ? at(i, j === columns ? 1 : j + 1) : at(i, Math.min(columns, j + 1));
        const up = at(Math.max(0, i - 1), j);
        const down = at(Math.min(rows, i + 1), j);
        const ax = right[0] - left[0];
        const ay = right[1] - left[1];
        const az = right[2] - left[2];
        const bx = down[0] - up[0];
        const by = down[1] - up[1];
        const bz = down[2] - up[2];
        let nx = ay * bz - az * by;
        let ny = az * bx - ax * bz;
        let nz = ax * by - ay * bx;
        if (Math.hypot(ax, ay, az) < 1e-5) {
          // All points of a pole are the same. Its normal points away from the next row.
          const [x, y, z] = at(i, j);
          const row = i === 0 ? 1 : rows - 1;
          nx = x;
          ny = y;
          nz = z;
          for (let k = 0; k < columns; k++) {
            const other = at(row, k);
            nx -= other[0] / columns;
            ny -= other[1] / columns;
            nz -= other[2] / columns;
          }
        }
        const l = (Math.hypot(nx, ny, nz) || 1) * (flip ? -1 : 1);
        nx /= l;
        ny /= l;
        nz /= l;
        if (nx * nx + ny * ny + nz * nz < 0.5 && i > 0) {
          // Rows that lie on top of each other have no direction. They continue the row before.
          const last = this.normals.length - side * 3;
          nx = this.normals[last]!;
          ny = this.normals[last + 1]!;
          nz = this.normals[last + 2]!;
        }
        const point = at(i, j);
        this.points.push(...point);
        this.normals.push(nx, ny, nz);
        const values = extra(point, i / rows, j / columns);
        let k = 0;
        this.layout.forEach(([, size], n) => {
          for (let s = 0; s < size; s++) this.extras[n]!.push(values[k++] ?? 0);
        });
      }
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < columns; j++) {
        const a = first + i * side + j;
        const b = a + 1;
        const c = a + side;
        const d = c + 1;
        if (flip) this.indices.push(a, c, b, b, c, d);
        else this.indices.push(a, b, c, b, d, c);
      }
    }
  }

  /** Tube around a path. `at` returns centre, two half axes and may narrow to a point. */
  tube(
    rows: number,
    sides: number,
    at: (t: number) => { c: P3; u: P3; w: P3 },
    extra: (point: P3, row: number, column: number) => readonly number[],
    square = 1,
  ): void {
    this.grid(
      rows,
      sides,
      (t, s) => {
        const { c, u, w } = at(t);
        const x = Math.cos(s * TAU);
        const z = Math.sin(s * TAU);
        const px = Math.sign(x) * Math.abs(x) ** square;
        const pz = Math.sign(z) * Math.abs(z) ** square;
        return [
          c[0] + u[0] * px + w[0] * pz,
          c[1] + u[1] * px + w[1] * pz,
          c[2] + u[2] * px + w[2] * pz,
        ];
      },
      extra,
      { closed: true },
    );
  }

  /** Rounded box, bent by nothing. Good for bags, seats and small technology. */
  block(
    c: P3,
    half: P3,
    extra: (point: P3, row: number, column: number) => readonly number[],
    detail = 4,
    square = 0.45,
  ): void {
    this.grid(
      detail * 2,
      detail * 4,
      (t, s) => {
        const a = t * Math.PI;
        const pow = (v: number): number => Math.sign(v) * Math.abs(v) ** square;
        const ring = pow(Math.sin(a));
        return [
          c[0] + half[0] * ring * pow(Math.cos(s * TAU)),
          c[1] + half[1] * pow(Math.cos(a)),
          c[2] + half[2] * ring * pow(Math.sin(s * TAU)),
        ];
      },
      extra,
      { closed: true },
    );
  }

  build(): WeaveMesh {
    return {
      position: new Float32Array(this.points),
      normal: new Float32Array(this.normals),
      extra: Object.fromEntries(
        this.layout.map(([name, size], n) => [
          name,
          { data: new Float32Array(this.extras[n]!), size },
        ]),
      ),
      index: new Uint32Array(this.indices),
    };
  }
}
