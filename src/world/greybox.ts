import { CHUNK_CELLS, CHUNK_COUNT, chunkIndex, chunkOrigin } from './chunks.ts';
import { MeshBuilder } from './mesh-builder.ts';
import type { DistrictId } from './plan/layout.ts';
import type { CityPlan } from './plan/plan.ts';
import { CELL } from './plan/raster.ts';
import type { MeshData } from './protocol.ts';

type Rgb = readonly [number, number, number];

const FLOOR_HEIGHT = 3.4;
const GRASS: Rgb = [0.2, 0.32, 0.11];
const PAVING: Rgb = [0.62, 0.52, 0.37];
const BED: Rgb = [0.16, 0.19, 0.14];
const DECK: Rgb = [0.5, 0.33, 0.19];
const ROOF: Rgb = [0.3, 0.42, 0.18];
const WALLS: Record<DistrictId, Rgb> = {
  centre: [0.72, 0.55, 0.38],
  canals: [0.74, 0.64, 0.5],
  terraces: [0.76, 0.68, 0.52],
  market: [0.7, 0.5, 0.3],
  energy: [0.62, 0.62, 0.56],
  wetlands: [0.55, 0.42, 0.27],
};

export const lotHeight = (floors: number): number => floors * FLOOR_HEIGHT + 0.6;

/** Simple stand-in geometry for one chunk: terrain, bridges and building volumes. */
export function buildGreyboxChunk(plan: CityPlan, key: number, lod: number): MeshData {
  const cx = key % CHUNK_COUNT;
  const cz = Math.floor(key / CHUNK_COUNT);
  const x0 = chunkOrigin(cx);
  const z0 = chunkOrigin(cz);
  const mesh = new MeshBuilder();
  terrain(mesh, plan, x0, z0, 1 << lod);
  for (const lot of plan.lots) {
    if (chunkIndex(lot.x) !== cx || chunkIndex(lot.z) !== cz || lot.floors === 0) continue;
    const top = lot.y + lotHeight(lot.floors);
    mesh.box(
      lot.x,
      lot.z,
      lot.facing,
      lot.width,
      lot.depth,
      lot.y - 6,
      top,
      WALLS[lot.district],
      ROOF,
    );
  }
  forEachDeck(plan, cx, cz, (deck) => {
    mesh.box(deck.x, deck.z, deck.angle, deck.width, deck.length, deck.y - 0.5, deck.y, DECK, DECK);
  });
  return mesh.build();
}

export interface Deck {
  x: number;
  y: number;
  z: number;
  angle: number;
  /** Rise over run along the angle. */
  slope: number;
  width: number;
  length: number;
}

export function forEachDeck(
  plan: CityPlan,
  cx: number,
  cz: number,
  visit: (deck: Deck) => void,
): void {
  for (const { line, bridge, y, width } of plan.streets) {
    for (let i = 0; i < line.x.length - 1; i++) {
      if (!bridge[i] && !bridge[i + 1]) continue;
      const x = (line.x[i]! + line.x[i + 1]!) / 2;
      const z = (line.z[i]! + line.z[i + 1]!) / 2;
      if (chunkIndex(x) !== cx || chunkIndex(z) !== cz) continue;
      const dx = line.x[i + 1]! - line.x[i]!;
      const dz = line.z[i + 1]! - line.z[i]!;
      const length = Math.hypot(dx, dz);
      if (length < 0.1) continue;
      visit({
        x,
        z,
        y: (y[i]! + y[i + 1]!) / 2 + 0.06,
        angle: Math.atan2(dz, dx),
        slope: (y[i + 1]! - y[i]!) / length,
        width,
        length: length + 0.3,
      });
    }
  }
}

function terrain(mesh: MeshBuilder, plan: CityPlan, x0: number, z0: number, step: number): void {
  const count = CHUNK_CELLS / step;
  const size = step * CELL;
  const { height, streetEdge } = plan;
  const color: [number, number, number] = [0, 0, 0];
  const skirt = 1.5 * step;
  const add = (ix: number, iz: number, drop: number): number => {
    const x = x0 + ix * size;
    const z = z0 + iz * size;
    const h = height.sample(x, z);
    const nx = height.sample(x - CELL, z) - height.sample(x + CELL, z);
    const nz = height.sample(x, z - CELL) - height.sample(x, z + CELL);
    const length = Math.hypot(nx, 2 * CELL, nz);
    const paved = h < 0 ? 0 : Math.min(1, Math.max(0, 0.5 - streetEdge.sample(x, z) / 1.5));
    const base = h < 0 ? BED : GRASS;
    for (let i = 0; i < 3; i++) color[i] = base[i]! + (PAVING[i]! - base[i]!) * paved;
    return mesh.vertex(x, h - drop, z, nx / length, (2 * CELL) / length, nz / length, color);
  };
  const first = mesh.vertices;
  for (let iz = 0; iz <= count; iz++) for (let ix = 0; ix <= count; ix++) add(ix, iz, 0);
  const at = (ix: number, iz: number): number => first + iz * (count + 1) + ix;
  for (let iz = 0; iz < count; iz++) {
    for (let ix = 0; ix < count; ix++) {
      mesh.triangle(at(ix, iz), at(ix, iz + 1), at(ix + 1, iz));
      mesh.triangle(at(ix + 1, iz), at(ix, iz + 1), at(ix + 1, iz + 1));
    }
  }
  // Skirts hide the cracks between chunks with different levels of detail.
  const edge = (from: [number, number], to: [number, number]): void => {
    const a = at(...from);
    const b = at(...to);
    const c = add(...from, skirt);
    const d = add(...to, skirt);
    mesh.triangle(a, b, c);
    mesh.triangle(b, d, c);
  };
  for (let i = 0; i < count; i++) {
    edge([i, 0], [i + 1, 0]);
    edge([i + 1, count], [i, count]);
    edge([0, i + 1], [0, i]);
    edge([count, i], [count, i + 1]);
  }
}
