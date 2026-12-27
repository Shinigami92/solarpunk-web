import { CHUNK_CELLS, CHUNK_COUNT, chunkIndex, chunkOrigin } from './chunks.ts';
import { buildBuilding } from './architecture/building.ts';
import { forEachDeck } from './greybox.ts';
import type { CityPlan } from './plan/plan.ts';
import { CELL } from './plan/raster.ts';
import { buildLamp } from './street/lamps.ts';
import { SurfaceBuilder, type SurfaceMesh, type Vec3 } from './surface.ts';
import { buildLandmark } from './towers/landmark.ts';
import { buildSkybridge } from './towers/skybridge.ts';
import { buildTower } from './towers/tower.ts';
import { packPlants } from './vegetation/packing.ts';
import { scatterChunk } from './vegetation/scatter.ts';

export interface TerrainMesh {
  position: Float32Array;
  normal: Float32Array;
  index: Uint32Array;
}

/** All static geometry of one chunk at one level of detail. */
export interface ChunkData {
  terrain: TerrainMesh;
  structures: SurfaceMesh;
  /** See `packPlants`. */
  plants: Float32Array;
}

export function buildChunk(plan: CityPlan, key: number, lod: number): ChunkData {
  const cx = key % CHUNK_COUNT;
  const cz = Math.floor(key / CHUNK_COUNT);
  const level = lod as 0 | 1 | 2 | 3;
  const out = new SurfaceBuilder();
  const here = ({ x, z }: { x: number; z: number }): boolean =>
    chunkIndex(x) === cx && chunkIndex(z) === cz;
  const ground = (x: number, z: number): number => plan.height.sample(x, z);
  for (const lot of plan.lots) {
    if (lot.floors === 0 || !here(lot)) continue;
    if (lot.roof === 'tower') buildTower(out, lot, level, ground);
    else buildBuilding(out, lot, level, ground);
  }
  for (const bridge of plan.skybridges) if (here(bridge.from)) buildSkybridge(out, bridge, level);
  for (const lamp of plan.lamps) if (here(lamp)) buildLamp(out, lamp, level);
  if (here({ x: 0, z: 0 })) buildLandmark(out, level, ground(0, 0));
  forEachDeck(plan, cx, cz, (deck) => {
    out.use('timber', { color: [1, 1, 1], occlusion: 1, seed: 0 });
    box(out, deck.x, deck.z, deck.angle, deck.width, deck.length, deck.y - 0.5, deck.y);
  });
  return {
    terrain: buildTerrain(plan, cx, cz, 1 << lod),
    structures: out.build(),
    plants: packPlants(scatterChunk(plan, cx, cz, lod > 1)),
  };
}

/** Box with its depth along the angle. */
function box(
  out: SurfaceBuilder,
  x: number,
  z: number,
  angle: number,
  width: number,
  depth: number,
  bottom: number,
  top: number,
): void {
  const fx = Math.cos(angle);
  const fz = Math.sin(angle);
  const at = (d: number, w: number, y: number): Vec3 => [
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
    const [ad, aw] = ring[i]!;
    const [bd, bw] = ring[(i + 1) % 4]!;
    out.quad(at(ad, aw, bottom), at(bd, bw, bottom), at(bd, bw, top), at(ad, aw, top));
  }
  out.quad(at(1, 1, top), at(1, -1, top), at(-1, -1, top), at(-1, 1, top));
}

function buildTerrain({ height }: CityPlan, cx: number, cz: number, step: number): TerrainMesh {
  const x0 = chunkOrigin(cx);
  const z0 = chunkOrigin(cz);
  const count = CHUNK_CELLS / step;
  const side = count + 1;
  const size = step * CELL;
  // Skirts hide the cracks between chunks with different levels of detail.
  const skirt = 1.5 * step;
  const total = side * side + count * 8;
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const index = new Uint32Array(count * count * 6 + count * 4 * 6);
  let vertices = 0;
  let indices = 0;
  const add = (ix: number, iz: number, drop: number): number => {
    const x = x0 + ix * size;
    const z = z0 + iz * size;
    const nx = height.sample(x - CELL, z) - height.sample(x + CELL, z);
    const nz = height.sample(x, z - CELL) - height.sample(x, z + CELL);
    const length = Math.hypot(nx, 2 * CELL, nz);
    position.set([x, height.sample(x, z) - drop, z], vertices * 3);
    normal.set([nx / length, (2 * CELL) / length, nz / length], vertices * 3);
    return vertices++;
  };
  const triangle = (a: number, b: number, c: number): void => {
    index[indices++] = a;
    index[indices++] = b;
    index[indices++] = c;
  };
  for (let iz = 0; iz < side; iz++) for (let ix = 0; ix < side; ix++) add(ix, iz, 0);
  const at = (ix: number, iz: number): number => iz * side + ix;
  for (let iz = 0; iz < count; iz++) {
    for (let ix = 0; ix < count; ix++) {
      triangle(at(ix, iz), at(ix, iz + 1), at(ix + 1, iz));
      triangle(at(ix + 1, iz), at(ix, iz + 1), at(ix + 1, iz + 1));
    }
  }
  const edge = (ax: number, az: number, bx: number, bz: number): void => {
    const a = at(ax, az);
    const b = at(bx, bz);
    const c = add(ax, az, skirt);
    const d = add(bx, bz, skirt);
    triangle(a, b, c);
    triangle(b, d, c);
  };
  for (let i = 0; i < count; i++) {
    edge(i, 0, i + 1, 0);
    edge(i + 1, count, i, count);
    edge(0, i + 1, 0, i);
    edge(count, i, count, i + 1);
  }
  return { position, normal, index };
}
