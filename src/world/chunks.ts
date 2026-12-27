import { TERRAIN_HALF } from './plan/layout.ts';
import { CELL } from './plan/raster.ts';

export const CHUNK_CELLS = 64;
export const CHUNK_SIZE = CHUNK_CELLS * CELL;
/** Chunks per side of the whole terrain. */
export const CHUNK_COUNT = (2 * TERRAIN_HALF) / CHUNK_SIZE;

export const chunkIndex = (value: number): number =>
  Math.floor((value + TERRAIN_HALF) / CHUNK_SIZE);
export const chunkOrigin = (index: number): number => index * CHUNK_SIZE - TERRAIN_HALF;
export const chunkKey = (cx: number, cz: number): number => cz * CHUNK_COUNT + cx;

/** Distance from a point to the closest point of a chunk. */
export function chunkDistance(cx: number, cz: number, x: number, z: number): number {
  const dx = Math.max(chunkOrigin(cx) - x, 0, x - chunkOrigin(cx + 1));
  const dz = Math.max(chunkOrigin(cz) - z, 0, z - chunkOrigin(cz + 1));
  return Math.hypot(dx, dz);
}

/** Outer radius of each level of detail. Everything farther away uses the last level. */
const LOD_DISTANCES = [150, 340, 700] as const;
export const LOD_COUNT = LOD_DISTANCES.length + 1;

/** Picks a level of detail. The current level gets some tolerance, so that it doesn't flicker. */
export function chunkLod(distance: number, current = -1): number {
  let lod = 0;
  for (const limit of LOD_DISTANCES) {
    const tolerance = current >= 0 && current <= lod ? 24 : 0;
    if (distance <= limit + tolerance) break;
    lod++;
  }
  return lod;
}
