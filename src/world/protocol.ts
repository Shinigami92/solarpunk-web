import type { Lot } from './plan/buildings.ts';
import type { CityPlan, PlannedStreet } from './plan/plan.ts';
import { Raster } from './plan/raster.ts';
import type { Water } from './plan/streets.ts';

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
}

export interface MeshData {
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
  index: Uint32Array;
}

export type WorkerRequest = { type: 'plan' } | { type: 'chunk'; key: number; lod: number };

export type WorkerResponse =
  | { type: 'plan'; plan: PackedPlan }
  | { type: 'chunk'; key: number; lod: number; mesh: MeshData }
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
});
