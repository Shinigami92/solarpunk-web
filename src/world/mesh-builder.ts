import type { MeshData } from './protocol.ts';

type Vec3 = readonly [number, number, number];

/** Collects triangles in growing typed arrays. */
export class MeshBuilder {
  private position = new Float32Array(3 * 4096);
  private normal = new Float32Array(3 * 4096);
  private color = new Float32Array(3 * 4096);
  private index = new Uint32Array(3 * 8192);
  vertices = 0;
  private indices = 0;

  vertex(px: number, py: number, pz: number, nx: number, ny: number, nz: number, c: Vec3): number {
    const at = this.vertices * 3;
    if (at + 3 > this.position.length) {
      this.position = grow(this.position);
      this.normal = grow(this.normal);
      this.color = grow(this.color);
    }
    this.position[at] = px;
    this.position[at + 1] = py;
    this.position[at + 2] = pz;
    this.normal[at] = nx;
    this.normal[at + 1] = ny;
    this.normal[at + 2] = nz;
    this.color[at] = c[0];
    this.color[at + 1] = c[1];
    this.color[at + 2] = c[2];
    return this.vertices++;
  }

  triangle(a: number, b: number, c: number): void {
    if (this.indices + 3 > this.index.length) {
      const next = new Uint32Array(this.index.length * 2);
      next.set(this.index);
      this.index = next;
    }
    this.index[this.indices++] = a;
    this.index[this.indices++] = b;
    this.index[this.indices++] = c;
  }

  /** Flat quad with counter-clockwise corners. */
  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: Vec3): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = d[0] - a[0];
    const vy = d[1] - a[1];
    const vz = d[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    const i = this.vertex(a[0], a[1], a[2], nx / l, ny / l, nz / l, color);
    this.vertex(b[0], b[1], b[2], nx / l, ny / l, nz / l, color);
    this.vertex(c[0], c[1], c[2], nx / l, ny / l, nz / l, color);
    this.vertex(d[0], d[1], d[2], nx / l, ny / l, nz / l, color);
    this.triangle(i, i + 1, i + 2);
    this.triangle(i, i + 2, i + 3);
  }

  /** Upright box around a centre line, turned so that its depth runs along the angle. */
  box(
    x: number,
    z: number,
    angle: number,
    width: number,
    depth: number,
    bottom: number,
    top: number,
    wall: Vec3,
    roof: Vec3,
  ): void {
    const fx = Math.cos(angle);
    const fz = Math.sin(angle);
    const corner = (d: number, w: number, y: number): Vec3 => [
      x + (fx * d * depth) / 2 - (fz * w * width) / 2,
      y,
      z + (fz * d * depth) / 2 + (fx * w * width) / 2,
    ];
    const ring = [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ] as const;
    for (let i = 0; i < 4; i++) {
      const [d0, w0] = ring[i]!;
      const [d1, w1] = ring[(i + 1) % 4]!;
      this.quad(
        corner(d0, w0, bottom),
        corner(d1, w1, bottom),
        corner(d1, w1, top),
        corner(d0, w0, top),
        wall,
      );
    }
    this.quad(corner(1, 1, top), corner(1, -1, top), corner(-1, -1, top), corner(-1, 1, top), roof);
  }

  build(): MeshData {
    return {
      position: this.position.slice(0, this.vertices * 3),
      normal: this.normal.slice(0, this.vertices * 3),
      color: this.color.slice(0, this.vertices * 3),
      index: this.index.slice(0, this.indices),
    };
  }
}

function grow(array: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> {
  const next = new Float32Array(array.length * 2);
  next.set(array);
  return next;
}
