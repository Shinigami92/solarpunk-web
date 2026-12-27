import { distanceToSegment } from '../polyline.ts';
import { TERRAIN_HALF } from './layout.ts';

export const CELL = 2;
export const SIDE = (2 * TERRAIN_HALF) / CELL + 1;

const FAR = 1e6;

/** Converts a world coordinate to a fractional cell index. */
const toIndex = (value: number): number => (value + TERRAIN_HALF) / CELL;

export function nearestCell(x: number, z: number): number {
  const ix = Math.min(SIDE - 1, Math.max(0, Math.round((x + TERRAIN_HALF) / CELL)));
  const iz = Math.min(SIDE - 1, Math.max(0, Math.round((z + TERRAIN_HALF) / CELL)));
  return iz * SIDE + ix;
}

/** A square grid of values over the whole terrain, sampled with bilinear filtering. */
export class Raster {
  readonly data: Float32Array;

  constructor(data?: Float32Array) {
    this.data = data ?? new Float32Array(SIDE * SIDE);
  }

  static far(): Raster {
    const raster = new Raster();
    raster.data.fill(FAR);
    return raster;
  }

  sample(x: number, z: number): number {
    const gx = Math.min(SIDE - 1.001, Math.max(0, (x + TERRAIN_HALF) / CELL));
    const gz = Math.min(SIDE - 1.001, Math.max(0, (z + TERRAIN_HALF) / CELL));
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const i = iz * SIDE + ix;
    const d = this.data;
    return (
      (d[i]! * (1 - fx) + d[i + 1]! * fx) * (1 - fz) +
      (d[i + SIDE]! * (1 - fx) + d[i + SIDE + 1]! * fx) * fz
    );
  }
}

/** Calls back for every cell within the radius of a segment, with the exact distance to it. */
export function stampSegment(
  line: { readonly x: ArrayLike<number>; readonly z: ArrayLike<number> },
  segment: number,
  radius: number,
  visit: (cell: number, distance: number) => void,
): void {
  const ax = line.x[segment]!;
  const az = line.z[segment]!;
  const bx = line.x[segment + 1]!;
  const bz = line.z[segment + 1]!;
  const x0 = Math.max(0, Math.ceil(toIndex(Math.min(ax, bx) - radius)));
  const x1 = Math.min(SIDE - 1, Math.floor(toIndex(Math.max(ax, bx) + radius)));
  const z0 = Math.max(0, Math.ceil(toIndex(Math.min(az, bz) - radius)));
  const z1 = Math.min(SIDE - 1, Math.floor(toIndex(Math.max(az, bz) + radius)));
  for (let iz = z0; iz <= z1; iz++) {
    const z = iz * CELL - TERRAIN_HALF;
    for (let ix = x0; ix <= x1; ix++) {
      const x = ix * CELL - TERRAIN_HALF;
      const distance = distanceToSegment(x, z, ax, az, bx, bz);
      if (distance <= radius) visit(iz * SIDE + ix, distance);
    }
  }
}

/** Buckets items by position for fast neighbour queries. */
export class SpatialHash<T> {
  private readonly cells = new Map<number, T[]>();
  private readonly size: number;

  constructor(size: number) {
    this.size = size;
  }

  private key(ix: number, iz: number): number {
    return (ix + 4096) * 8192 + iz + 4096;
  }

  add(x: number, z: number, item: T): void {
    const key = this.key(Math.floor(x / this.size), Math.floor(z / this.size));
    const cell = this.cells.get(key);
    if (cell) cell.push(item);
    else this.cells.set(key, [item]);
  }

  /** Visits all items in the cells around a point. Stops when the callback returns true. */
  some(x: number, z: number, radius: number, test: (item: T) => boolean): boolean {
    const x1 = Math.floor((x + radius) / this.size);
    const z1 = Math.floor((z + radius) / this.size);
    for (let ix = Math.floor((x - radius) / this.size); ix <= x1; ix++) {
      for (let iz = Math.floor((z - radius) / this.size); iz <= z1; iz++) {
        const cell = this.cells.get(this.key(ix, iz));
        if (cell?.some(test)) return true;
      }
    }
    return false;
  }
}
