import type { P3 } from './weave.ts';

/**
 * Everything that people are made of, cut into small tiles of the same size. All tiles share one
 * index buffer, so one draw call can show any mix of parts for any number of people.
 */

/** Bones and weights of a vertex: three bones, weights of the second and third, looseness. */
export type Skin = readonly [number, number, number, number, number, number];

export interface Vertex {
  skin: Skin;
  region: number;
  /** Place on the cloth in metres, or something else for eyes, faces, lids and fingers. */
  u?: number;
  v?: number;
  /** Distance to the hem in metres. */
  edge?: number;
  /** 0 is a deep corner that gets little light, 1 is open. */
  shade?: number;
  /** How much the cloth is wrinkled here, from 0 to 1. */
  fold?: number;
}

export type Paint = (point: P3, row: number, column: number) => Vertex;
export type Place = (row: number, column: number) => P3;

/** Numbers per vertex: place, normal | bones, two weights, looseness | u, v, edge, the rest. */
export const VERTEX_FLOATS = 12;
/** Quads along each side of a tile. */
export type Tile = 4 | 8;
export const tileVertices = (tile: Tile): number => (tile + 1) ** 2;

const TAU = Math.PI * 2;

/** Two numbers from 0 to 4095 in one float. */
function packNormal(x: number, y: number, z: number): number {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / sum;
  let v = z / sum;
  if (y < 0) {
    const a = (1 - Math.abs(v)) * (u < 0 ? -1 : 1);
    v = (1 - Math.abs(u)) * (v < 0 ? -1 : 1);
    u = a;
  }
  const pack = (value: number): number =>
    Math.min(4095, Math.max(0, Math.round((value * 0.5 + 0.5) * 4095)));
  return pack(u) * 4096 + pack(v);
}

/** Volume of a closed grid, negative if its triangles look inwards. Open ends don't matter. */
function volume(p: readonly P3[], rows: number, side: number): number {
  const c: P3 = [0, 0, 0];
  for (const [x, y, z] of p) {
    c[0] += x / p.length;
    c[1] += y / p.length;
    c[2] += z / p.length;
  }
  let sum = 0;
  const add = (a: P3, b: P3, d: P3): void => {
    const [ax, ay, az] = [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
    const [bx, by, bz] = [b[0] - c[0], b[1] - c[1], b[2] - c[2]];
    const [dx, dy, dz] = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    sum += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx);
  };
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < side - 1; j++) {
      const at = i * side + j;
      add(p[at]!, p[at + 1]!, p[at + side]!);
      add(p[at + 1]!, p[at + side + 1]!, p[at + side]!);
    }
  }
  return sum;
}

const steps = (value: number): number => Math.round(Math.min(1, Math.max(0, value)) * 31);

export class Pieces {
  readonly tile: Tile;
  /** Swaps left and right for the parts that are built while it is on. */
  mirror = false;
  private readonly swap: (bone: number) => number;
  private readonly out: number[] = [];

  constructor(tile: Tile, swap: (bone: number) => number) {
    this.tile = tile;
    this.swap = swap;
  }

  /**
   * Grid of rows x columns, rounded up to whole tiles. The outside is where the direction of the
   * columns x the direction of the rows points to, or the other side with `flip`. Closed grids
   * find out on their own where the outside is.
   */
  grid(
    rowsWanted: number,
    columnsWanted: number,
    place: Place,
    paint: Paint,
    { flip: turned = false, closed = false }: { flip?: boolean; closed?: boolean } = {},
  ): void {
    const { tile, out, mirror } = this;
    const rows = Math.max(1, Math.ceil(rowsWanted / tile)) * tile;
    const columns = Math.max(1, Math.ceil(columnsWanted / tile)) * tile;
    const side = columns + 1;
    const p: P3[] = [];
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= columns; j++) {
        p.push(place(i / rows, closed && j === columns ? 0 : j / columns));
      }
    }
    const values = new Float32Array(rows * side * VERTEX_FLOATS + side * VERTEX_FLOATS);
    const at = (i: number, j: number): P3 => p[i * side + j]!;
    const flip = closed ? volume(p, rows, side) < 0 : turned;
    const last: P3[] = [];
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
        const point = at(i, j);
        if (Math.hypot(ax, ay, az) < 1e-5) {
          // All points of a pole are the same. Its normal points away from the next row.
          [nx, ny, nz] = point;
          const row = i === 0 ? 1 : rows - 1;
          for (let k = 0; k < columns; k++) {
            const other = at(row, k);
            nx -= other[0] / columns;
            ny -= other[1] / columns;
            nz -= other[2] / columns;
          }
          if (flip) [nx, ny, nz] = [-nx, -ny, -nz];
        }
        const l = Math.hypot(nx, ny, nz);
        if (l > 1e-12) last[j] = [nx / l, ny / l, nz / l];
        // Rows that lie on top of each other have no direction. They continue the row before.
        const n = last[j] ?? [0, 1, 0];
        const {
          skin,
          region,
          u = 0,
          v = 0,
          edge = 1,
          shade = 1,
          fold = 0,
        } = paint(point, i / rows, j / columns);
        const s = flip ? -1 : 1;
        const m = mirror ? -1 : 1;
        const o = (i * side + j) * VERTEX_FLOATS;
        const bones = mirror ? skin.slice(0, 3).map((b) => this.swap(b)) : skin;
        values[o] = point[0] * m;
        values[o + 1] = point[1];
        values[o + 2] = point[2];
        values[o + 3] = packNormal(n[0] * s * m, n[1] * s, n[2] * s);
        values[o + 4] = bones[0]! + bones[1]! * 32 + bones[2]! * 1024;
        values[o + 5] = skin[3];
        values[o + 6] = skin[4];
        values[o + 7] = skin[5];
        values[o + 8] = u;
        values[o + 9] = v;
        values[o + 10] = edge;
        values[o + 11] = region * 1024 + steps(shade) * 32 + steps(fold);
      }
    }
    // The triangles of a tile always have the same direction, so the columns turn around instead.
    const reversed = flip !== mirror;
    for (let ti = 0; ti < rows; ti += tile) {
      for (let tj = 0; tj < columns; tj += tile) {
        for (let i = 0; i <= tile; i++) {
          for (let j = 0; j <= tile; j++) {
            const column = tj + (reversed ? tile - j : j);
            const o = ((ti + i) * side + column) * VERTEX_FLOATS;
            for (let k = 0; k < VERTEX_FLOATS; k++) out.push(values[o + k]!);
          }
        }
      }
    }
  }

  /** Tube around a path. `at` returns centre and two half axes, and may narrow to a point. */
  tube(
    rows: number,
    sides: number,
    at: (t: number) => { c: P3; u: P3; w: P3 },
    paint: Paint,
    square = 1,
    /** Moves a point after everything else, given the centre of its ring. */
    move: (p: P3, centre: P3, t: number) => P3 = (p) => p,
  ): void {
    const pow = (v: number): number => (square === 1 ? v : Math.sign(v) * Math.abs(v) ** square);
    this.grid(
      rows,
      sides,
      (t, s) => {
        const { c, u, w } = at(t);
        const x = pow(Math.cos(s * TAU));
        const z = pow(Math.sin(s * TAU));
        const p: P3 = [
          c[0] + u[0] * x + w[0] * z,
          c[1] + u[1] * x + w[1] * z,
          c[2] + u[2] * x + w[2] * z,
        ];
        return move(p, c, t);
      },
      paint,
      { closed: true },
    );
  }

  /** Rounded box. A small `square` has sharp edges, 1 is an egg. */
  block(c: P3, half: P3, paint: Paint, rows = 8, sides = 8, square = 0.45): void {
    const pow = (v: number): number => Math.sign(v) * Math.abs(v) ** square;
    this.grid(
      rows,
      sides,
      (t, s) => {
        const ring = pow(Math.sin(t * Math.PI));
        return [
          c[0] + half[0] * ring * pow(Math.cos(s * TAU)),
          c[1] + half[1] * pow(Math.cos(t * Math.PI)),
          c[2] + half[2] * ring * pow(Math.sin(s * TAU)),
        ];
      },
      paint,
      { closed: true },
    );
  }

  /** Builds something on the left side of the body and once more, mirrored, on the right side. */
  both(build: (side: 1 | -1) => void): void {
    build(1);
    this.mirror = true;
    build(-1);
    this.mirror = false;
  }

  get tiles(): number {
    return this.out.length / VERTEX_FLOATS / tileVertices(this.tile);
  }

  build(): Float32Array {
    return new Float32Array(this.out);
  }
}

/** Triangles of one tile. */
export function tileIndex(tile: Tile): Uint16Array {
  const index: number[] = [];
  const side = tile + 1;
  for (let i = 0; i < tile; i++) {
    for (let j = 0; j < tile; j++) {
      const a = i * side + j;
      const c = a + side;
      index.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  return new Uint16Array(index);
}
