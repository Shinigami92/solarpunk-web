import { CHUNK_CELLS, CHUNK_COUNT, CHUNK_SIZE, chunkIndex, chunkOrigin } from './chunks.ts';
import { buildBridge } from './architecture/bridge.ts';
import { buildBuilding, type PlantAnchor } from './architecture/building.ts';
import { buildQuay } from './architecture/quay.ts';
import { buildCrossing, givesWay } from './crossings/index.ts';
import type { CityPlan } from './plan/plan.ts';
import { CELL } from './plan/raster.ts';
import { SPLIT, splitMesh } from './split.ts';
import { buildFurniture } from './street/furniture.ts';
import { buildLamp } from './street/lamps.ts';
import { SurfaceBuilder, type SurfaceMesh } from './surface.ts';
import { buildLandmark } from './towers/landmark.ts';
import { buildSkybridge } from './towers/skybridge.ts';
import { type Place, terracePlaces } from '../gameplay/towers.ts';
import { buildTower } from './towers/tower.ts';
import { growOnHouses } from './vegetation/houses.ts';
import type { PlantPlacement } from './vegetation/kinds.ts';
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
  structures: Omit<SurfaceMesh, 'fine'>;
  /** Parts of the structures that can be drawn on their own, see `splitMesh`. */
  parts: Float32Array;
  /** Coarser shape of the most detailed level, for shadows in the distance. */
  shade: { position: Float32Array; index: Uint32Array } | undefined;
  /** See `packPlants`. */
  plants: Float32Array;
}

type Level = 0 | 1 | 2 | 3;

interface Structures {
  mesh: SurfaceMesh;
  anchors: PlantAnchor[];
  gardens: PlantPlacement[];
}

function buildStructures(plan: CityPlan, cx: number, cz: number, level: Level): Structures {
  const out = new SurfaceBuilder();
  const here = ({ x, z }: { x: number; z: number }): boolean =>
    chunkIndex(x) === cx && chunkIndex(z) === cz;
  const anchors: PlantAnchor[] = [];
  let gardens: PlantPlacement[] = [];
  const landings: Place[] = [];
  // Far towers keep their modelled plants, which cost less than thousands of real ones.
  if (level < 2) out.plants = gardens;
  const ground = (x: number, z: number): number => plan.height.sample(x, z);
  for (const lot of plan.lots) {
    if (lot.floors === 0 || !here(lot)) continue;
    if (lot.roof !== 'tower') {
      buildBuilding(out, lot, level, ground, anchors);
      continue;
    }
    buildTower(out, lot, level, ground);
    if (level < 2) landings.push(...terracePlaces(lot).slice(-1));
  }
  // Nobody should step out of a lift into a tree.
  gardens = gardens.filter(({ x, y, z }) =>
    landings.every((l) => Math.abs(l.y - y) > 3 || Math.hypot(l.x - x, l.z - z) > 1.7),
  );
  // Planters and flower beds of the streets come after this and need the new list.
  if (level < 2) out.plants = gardens;
  for (const bridge of plan.skybridges) if (here(bridge.from)) buildSkybridge(out, bridge, level);
  for (const lamp of plan.lamps) if (here(lamp)) buildLamp(out, lamp, level);
  for (const item of plan.furniture) if (here(item)) buildFurniture(out, item, level);
  if (here({ x: 0, z: 0 })) buildLandmark(out, level, ground(0, 0));
  for (const bridge of plan.bridges) if (here(bridge)) buildBridge(out, bridge, level);
  for (const quay of plan.quays) if (here(quay)) buildQuay(out, quay, level);
  for (const crossing of plan.crossings) if (here(crossing)) buildCrossing(out, crossing, level);
  return { mesh: out.build(), anchors, gardens };
}

export function buildChunk(plan: CityPlan, key: number, lod: number): ChunkData {
  const cx = key % CHUNK_COUNT;
  const cz = Math.floor(key / CHUNK_COUNT);
  const level = lod as Level;
  const { mesh, anchors, gardens } = buildStructures(plan, cx, cz, level);
  // The marks are only needed to sort the triangles.
  const { fine, ...structures } = mesh;
  const coarse = level === 0 ? buildStructures(plan, cx, cz, 1).mesh : undefined;
  return {
    terrain: buildTerrain(plan, cx, cz, 1 << lod),
    structures,
    parts: splitMesh(
      structures.position,
      structures.index,
      chunkOrigin(cx),
      chunkOrigin(cz),
      CHUNK_SIZE,
      SPLIT[level],
      fine,
    ),
    shade: coarse && { position: coarse.position, index: coarse.index },
    plants: packPlants([
      ...scatterChunk(plan, cx, cz, lod > 1).filter((plant) => !givesWay(plan.crossings, plant)),
      ...growOnHouses(anchors, key),
      ...gardens,
    ]),
  };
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
