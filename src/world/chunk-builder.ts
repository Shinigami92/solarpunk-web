import { CHUNK_CELLS, CHUNK_COUNT, CHUNK_SIZE, chunkIndex, chunkOrigin } from './chunks.ts';
import { buildBridge } from './architecture/bridge.ts';
import { buildBuilding, type PlantAnchor } from './architecture/building.ts';
import { buildQuay } from './architecture/quay.ts';
import { buildCrossing, givesWay } from './crossings/index.ts';
import type { CityPlan } from './plan/plan.ts';
import { CELL } from './plan/raster.ts';
import { gatherGroups, PART, SPLIT, splitMesh } from './split.ts';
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
  /** Houses and things on the street of the most detailed level in two shapes. */
  swaps: Swaps | undefined;
  /** Coarse shape of the two detailed levels, for shadows in the distance. */
  shade: { position: Float32Array; index: Uint32Array } | undefined;
  /** See `packPlants`. */
  plants: Float32Array;
}

/** For each cell one part with the full shapes and one with the simple ones. Only one is drawn. */
export interface Swaps {
  full: Float32Array;
  simple: Float32Array;
  /** Area that the full shapes cover: smallest x and z, largest x and z. */
  areas: Float32Array;
}

type Level = 0 | 1 | 2 | 3;

interface Structures {
  mesh: SurfaceMesh;
  anchors: PlantAnchor[];
  gardens: PlantPlacement[];
  /** Cell of each triangle that has a simple shape for the distance, otherwise -1. */
  group: Int8Array;
}

/** `only` leaves out everything big enough to be seen from far away, like towers and bridges. */
function buildStructures(
  plan: CityPlan,
  cx: number,
  cz: number,
  level: Level,
  only = false,
): Structures {
  const out = new SurfaceBuilder();
  const here = ({ x, z }: { x: number; z: number }): boolean =>
    chunkIndex(x) === cx && chunkIndex(z) === cz;
  const anchors: PlantAnchor[] = [];
  let gardens: PlantPlacement[] = [];
  const landings: Place[] = [];
  // Far towers keep their modelled plants, which cost less than thousands of real ones.
  if (level < 2) out.plants = gardens;
  const ground = (x: number, z: number): number => plan.height.sample(x, z);
  const ranges: { from: number; to: number; cell: number }[] = [];
  const small = (place: { x: number; z: number }, draw: () => void): void => {
    const from = out.indices / 3;
    draw();
    ranges.push({ from, to: out.indices / 3, cell: cellOf(place, cx, cz) });
  };
  for (const lot of plan.lots) {
    if (lot.floors === 0 || !here(lot)) continue;
    if (lot.roof !== 'tower') {
      small(lot, () => buildBuilding(out, lot, level, ground, anchors));
      continue;
    }
    if (only) continue;
    buildTower(out, lot, level, ground);
    if (level < 2) landings.push(...terracePlaces(lot).slice(-1));
  }
  // Nobody should step out of a lift into a tree.
  gardens = gardens.filter(({ x, y, z }) =>
    landings.every((l) => Math.abs(l.y - y) > 3 || Math.hypot(l.x - x, l.z - z) > 1.7),
  );
  // Planters and flower beds of the streets come after this and need the new list.
  if (level < 2) out.plants = gardens;
  if (!only) {
    for (const bridge of plan.skybridges) {
      if (here(bridge.from)) buildSkybridge(out, bridge, level);
    }
  }
  for (const lamp of plan.lamps) {
    if (here(lamp)) small(lamp, () => buildLamp(out, lamp, level));
  }
  for (const item of plan.furniture) {
    if (here(item)) small(item, () => buildFurniture(out, item, level));
  }
  if (!only) buildLarge(out, plan, here, level, ground(0, 0));
  const group = new Int8Array(out.indices / 3).fill(-1);
  for (const { from, to, cell } of ranges) group.fill(cell, from, to);
  return { mesh: out.build(), anchors, gardens, group };
}

/** What stays in full detail in the closest blocks, because people see it from far away or enter it. */
function buildLarge(
  out: SurfaceBuilder,
  plan: CityPlan,
  here: (place: { x: number; z: number }) => boolean,
  level: Level,
  floor: number,
): void {
  if (here({ x: 0, z: 0 })) buildLandmark(out, level, floor);
  for (const bridge of plan.bridges) if (here(bridge)) buildBridge(out, bridge, level);
  for (const quay of plan.quays) if (here(quay)) buildQuay(out, quay, level);
  for (const crossing of plan.crossings) if (here(crossing)) buildCrossing(out, crossing, level);
}

/** Cells of the most detailed level. */
const CELLS = SPLIT[0];

function cellOf({ x, z }: { x: number; z: number }, cx: number, cz: number): number {
  const at = (value: number): number => Math.floor((value / CHUNK_SIZE) * CELLS);
  return at(z - chunkOrigin(cz)) * CELLS + at(x - chunkOrigin(cx));
}

const join = (a: Float32Array, b: Float32Array): Float32Array<ArrayBuffer> => {
  const all = new Float32Array(a.length + b.length);
  all.set(a);
  all.set(b, a.length);
  return all;
};

/**
 * A block is as large as 128 m, so most houses of the closest blocks are far away. Each cell gets
 * both shapes of its houses, and the city shows the one that fits the distance. The small details
 * stay with the parts of the block, because they have their own distance.
 */
function addSimpleShapes(
  { mesh, group }: Structures,
  simple: Structures,
  x0: number,
  z0: number,
): Pick<ChunkData, 'structures' | 'parts' | 'swaps'> {
  const { fine, index, ...near } = mesh;
  const vertices = near.position.length / 3;
  const position = join(near.position, simple.mesh.position);
  // What is neither fine nor part of a cell stays as it is, together with all details.
  const rest: number[] = [];
  const marks: number[] = [];
  const full = group.slice();
  for (let t = 0; t < group.length; t++) {
    const mark = fine?.[t] ?? 0;
    if (mark === 0 && group[t]! >= 0) continue;
    full[t] = -1;
    rest.push(index[t * 3]!, index[t * 3 + 1]!, index[t * 3 + 2]!);
    marks.push(mark);
  }
  const always = Uint32Array.from(rest);
  const parts = splitMesh(position, always, x0, z0, CHUNK_SIZE, CELLS, Uint8Array.from(marks));
  const groups = CELLS * CELLS;
  const a = gatherGroups(position, { index, group: full }, groups);
  // Details of the simple shape would only show where the full one stands.
  const b = gatherGroups(
    position,
    {
      index: simple.mesh.index.map((i) => i + vertices),
      group: simple.group.map((g, t) => (simple.mesh.fine?.[t] ? -1 : g)),
    },
    groups,
  );
  const all = new Uint32Array(always.length + a.index.length + b.index.length);
  all.set(always);
  all.set(a.index, always.length);
  all.set(b.index, always.length + a.index.length);
  for (let g = 0; g < groups; g++) {
    a.parts[g * PART]! += always.length;
    b.parts[g * PART]! += always.length + a.index.length;
  }
  return {
    structures: {
      position,
      normal: join(near.normal, simple.mesh.normal),
      uv: join(near.uv, simple.mesh.uv),
      color: join(near.color, simple.mesh.color),
      surface: join(near.surface, simple.mesh.surface),
      index: all,
    },
    parts,
    swaps: { full: a.parts, simple: b.parts, areas: areasOf(position, all, a.parts, b.parts) },
  };
}

/** Smallest rectangle on the map around both shapes of each cell. */
function areasOf(
  position: Float32Array,
  index: Uint32Array,
  ...shapes: Float32Array[]
): Float32Array {
  const groups = CELLS * CELLS;
  const areas = new Float32Array(groups * 4);
  for (let g = 0; g < groups; g++) {
    const area = [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number];
    for (const parts of shapes) {
      const start = parts[g * PART]!;
      for (let i = start; i < start + parts[g * PART + 1]!; i++) {
        const x = position[index[i]! * 3]!;
        const z = position[index[i]! * 3 + 2]!;
        area[0] = Math.min(area[0], x);
        area[1] = Math.min(area[1], z);
        area[2] = Math.max(area[2], x);
        area[3] = Math.max(area[3], z);
      }
    }
    areas.set(area, g * 4);
  }
  return areas;
}
export function buildChunk(plan: CityPlan, key: number, lod: number): ChunkData {
  const cx = key % CHUNK_COUNT;
  const cz = Math.floor(key / CHUNK_COUNT);
  const level = lod as Level;
  const built = buildStructures(plan, cx, cz, level);
  const { anchors, gardens } = built;
  // One texel of those shadows covers 40 cm, so they can't show more than this level has.
  const coarse = level < 2 ? buildStructures(plan, cx, cz, 2).mesh : undefined;
  const x0 = chunkOrigin(cx);
  const z0 = chunkOrigin(cz);
  return {
    terrain: buildTerrain(plan, cx, cz, 1 << lod),
    ...(level === 0
      ? addSimpleShapes(built, buildStructures(plan, cx, cz, 1, true), x0, z0)
      : splitWhole(built.mesh, x0, z0, SPLIT[level])),
    shade: coarse && { position: coarse.position, index: coarse.index },
    plants: packPlants([
      ...scatterChunk(plan, cx, cz, lod > 1).filter((plant) => !givesWay(plan.crossings, plant)),
      ...growOnHouses(anchors, key),
      ...gardens,
    ]),
  };
}

function splitWhole(
  { fine, ...structures }: SurfaceMesh,
  x0: number,
  z0: number,
  cells: number,
): Pick<ChunkData, 'structures' | 'parts' | 'swaps'> {
  const { position, index } = structures;
  // The marks are only needed to sort the triangles.
  const parts = splitMesh(position, index, x0, z0, CHUNK_SIZE, cells, fine);
  return { structures, parts, swaps: undefined };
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
