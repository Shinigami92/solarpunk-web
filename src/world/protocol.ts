import type { Bridge } from './architecture/bridge.ts';
import type { Quay } from './architecture/quay.ts';
import type { ChunkData } from './chunk-builder.ts';
import type { Lot } from './plan/buildings.ts';
import type { Crossing } from './plan/crossings.ts';
import type { Path } from './plan/paths.ts';
import type { CityPlan, PlannedStreet } from './plan/plan.ts';
import { Raster } from './plan/raster.ts';
import type { Water } from './plan/streets.ts';
import type { Furniture } from './street/furniture.ts';
import type { Lamp } from './street/lamps.ts';
import type { Skybridge } from './towers/skybridge.ts';

/** The city plan as plain data, because class instances don't survive a worker message. */
export interface PackedPlan {
  height: Float32Array;
  streetEdge: Float32Array;
  waterEdge: Float32Array;
  waterIndex: Int8Array;
  waterAngle: Float32Array;
  waters: Water[];
  streets: PlannedStreet[];
  lots: Lot[];
  skybridges: Skybridge[];
  lamps: Lamp[];
  bridges: Bridge[];
  quays: Quay[];
  furniture: Furniture[];
  crossings: Crossing[];
  paths: Path[];
}

export type WorkerRequest = { type: 'plan' } | { type: 'chunk'; key: number; lod: number };

export type WorkerResponse =
  | { type: 'plan'; plan: PackedPlan }
  | { type: 'chunk'; key: number; lod: number; data: ChunkData }
  | { type: 'error'; message: string };

export const packPlan = ({ height, streetEdge, water, ...rest }: CityPlan): PackedPlan => ({
  ...rest,
  height: height.data,
  streetEdge: streetEdge.data,
  waterEdge: water.edge.data,
  waterIndex: water.index,
  waterAngle: water.angle,
});

export const unpackPlan = (packed: PackedPlan): CityPlan => ({
  height: new Raster(packed.height),
  streetEdge: new Raster(packed.streetEdge),
  water: {
    edge: new Raster(packed.waterEdge),
    index: packed.waterIndex,
    angle: packed.waterAngle,
  },
  waters: packed.waters,
  streets: packed.streets,
  lots: packed.lots,
  skybridges: packed.skybridges,
  lamps: packed.lamps,
  bridges: packed.bridges,
  quays: packed.quays,
  furniture: packed.furniture,
  crossings: packed.crossings,
  paths: packed.paths,
});
