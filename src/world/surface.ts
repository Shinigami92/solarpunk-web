import type { PlantPlacement } from './vegetation/kinds.ts';

/**
 * The contract between everything that generates static geometry and the material that draws it.
 * All city geometry shares one material. Each vertex says which surface it belongs to.
 */
export const SURFACES = [
  'limestone', // large pale ashlar blocks with fine joints
  'plaster', // smooth lime plaster, tinted per building
  'brick', // warm handmade brick
  'terracotta', // glazed and plain clay tiles as wall decoration
  'timber', // vertical boards, oiled wood
  'beam', // structural glulam with visible layers
  'copper', // copper sheet with green patina that grows with wear
  'brass', // polished metal for railings, handles and lamps
  'iron', // dark painted cast iron
  'rooftile', // clay roof tiles in rows
  'slate', // thin dark roof slates
  'planter', // soil with moss and small ground cover, for green roofs and beds
  'solar', // solar glass with fine cell lines and clear coat
  'window', // glass with a generated room behind it
  'glass', // clear greenhouse glass
  'fabric', // woven cloth for awnings, flags and laundry
  'cobble', // rounded cobblestones
  'paving', // sawn stone slabs
  'gravel', // fine gravel paths
  'grass', // short lawn seen from a distance
  'earth', // bare soil
  'rock', // natural rock for cliffs and river banks
  'mosaic', // small colourful ceramic pieces
  'emissive', // glowing glass of lamps, strength from the seed
  'ceramic', // smooth white composite panels with fine seams, for futuristic shells
  'curtain', // glass facade of towers: floors of 3.4 m, panes and generated rooms from uv in metres
  'lightline', // thin lines of light in facades and railings, coloured by the vertex colour
] as const;

export type SurfaceName = (typeof SURFACES)[number];
export type SurfaceId = number;

export const surfaceId = (name: SurfaceName): SurfaceId => SURFACES.indexOf(name);

export interface SurfaceMesh {
  position: Float32Array;
  normal: Float32Array;
  /** Texture coordinates in metres, so that the scale is the same everywhere. */
  uv: Float32Array;
  /** Colour factor in linear space. 1 keeps the colour of the surface. */
  color: Float32Array;
  /**
   * x: surface id
   * y: baked ambient occlusion, 1 is open sky
   * z: wear, 0 is new and 1 is old: patina, moss, stains, rounded edges
   * w: random value per element, 0 to 1. For windows it selects room and lamp, for emissive
   *    surfaces it is the brightness.
   */
  surface: Float32Array;
  index: Uint32Array;
  /** 1 for each triangle that is only drawn nearby, see `SurfaceBuilder.detail`. */
  fine: Uint8Array | undefined;
}

export type Vec3 = readonly [x: number, y: number, z: number];
export type Vec2 = readonly [u: number, v: number];

export interface Brush {
  surface: SurfaceId;
  color: Vec3;
  occlusion: number;
  wear: number;
  seed: number;
}

/** Collects triangles in growing typed arrays. Winding is counter-clockwise from the outside. */
export class SurfaceBuilder {
  /** Takes real plants instead of modelled ones, where the caller can draw them. */
  plants: PlantPlacement[] | undefined;
  /** Applies to all vertices that are added next. */
  readonly brush: Brush = { surface: 0, color: [1, 1, 1], occlusion: 1, wear: 0.3, seed: 0 };
  vertices = 0;
  indices = 0;
  /** Triangles that are added while this is true are only drawn within about 45 m. */
  fine = false;
  private fineCount = 0;
  private position = new Float32Array(3 * 8192);
  private normal = new Float32Array(3 * 8192);
  private uv = new Float32Array(2 * 8192);
  private color = new Float32Array(3 * 8192);
  private surface = new Float32Array(4 * 8192);
  private index = new Uint32Array(3 * 16384);
  private marks = new Uint8Array(16384);

  use(name: SurfaceName, changes: Partial<Omit<Brush, 'surface'>> = {}): this {
    this.brush.surface = surfaceId(name);
    Object.assign(this.brush, changes);
    return this;
  }

  /**
   * Everything that is drawn here disappears beyond about 45 m. For parts that are smaller than a
   * few pixels there: hinges, screws, seams, slats. Whatever forms an outline has to stay outside.
   */
  detail(draw: () => void): void {
    const before = this.fine;
    this.fine = true;
    draw();
    this.fine = before;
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
    occlusion = this.brush.occlusion,
  ): number {
    const i = this.vertices;
    if ((i + 1) * 3 > this.position.length) {
      this.position = double(this.position);
      this.normal = double(this.normal);
      this.uv = double(this.uv);
      this.color = double(this.color);
      this.surface = double(this.surface);
    }
    const { brush } = this;
    this.position.set([x, y, z], i * 3);
    this.normal.set([nx, ny, nz], i * 3);
    this.uv.set([u, v], i * 2);
    this.color.set(brush.color, i * 3);
    this.surface.set([brush.surface, occlusion, brush.wear, brush.seed], i * 4);
    return this.vertices++;
  }

  triangle(a: number, b: number, c: number): void {
    if (this.indices + 3 > this.index.length) {
      const next = new Uint32Array(this.index.length * 2);
      next.set(this.index);
      this.index = next;
      const marks = new Uint8Array(this.marks.length * 2);
      marks.set(this.marks);
      this.marks = marks;
    }
    if (this.fine) {
      this.marks[this.indices / 3] = 1;
      this.fineCount++;
    }
    this.index[this.indices++] = a;
    this.index[this.indices++] = b;
    this.index[this.indices++] = c;
  }

  /** Flat quad. Texture coordinates are measured along its first edge and across it. */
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
    const l = Math.hypot(nx, ny, nz) || 1;
    const width = Math.hypot(ux, uy, uz) || 1;
    const along = (p: Vec3): number =>
      ((p[0] - a[0]) * ux + (p[1] - a[1]) * uy + (p[2] - a[2]) * uz) / width;
    const across = (p: Vec3): number => {
      const t = along(p);
      return Math.hypot(
        p[0] - a[0] - (ux / width) * t,
        p[1] - a[1] - (uy / width) * t,
        p[2] - a[2] - (uz / width) * t,
      );
    };
    const add = (p: Vec3): number =>
      this.vertex(p[0], p[1], p[2], nx / l, ny / l, nz / l, u0 + along(p), v0 + across(p));
    const i = add(a);
    add(b);
    add(c);
    add(d);
    this.triangle(i, i + 1, i + 2);
    this.triangle(i, i + 2, i + 3);
  }

  build(): SurfaceMesh {
    return {
      position: this.position.slice(0, this.vertices * 3),
      normal: this.normal.slice(0, this.vertices * 3),
      uv: this.uv.slice(0, this.vertices * 2),
      color: this.color.slice(0, this.vertices * 3),
      surface: this.surface.slice(0, this.vertices * 4),
      index: this.index.slice(0, this.indices),
      fine: this.fineCount > 0 ? this.marks.slice(0, this.indices / 3) : undefined,
    };
  }
}

function double(array: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> {
  const next = new Float32Array(array.length * 2);
  next.set(array);
  return next;
}
