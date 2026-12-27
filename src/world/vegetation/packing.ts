import { PLANT_KINDS, type PlantPlacement } from './kinds.ts';

const STRIDE = 8;

/** Plants as plain numbers, because thousands of objects are slow to send from a worker. */
export function packPlants(plants: readonly PlantPlacement[]): Float32Array {
  const data = new Float32Array(plants.length * STRIDE);
  plants.forEach(({ kind, x, y, z, yaw, scale, stretch, seed }, i) => {
    data.set([PLANT_KINDS.indexOf(kind), x, y, z, yaw, scale, stretch, seed], i * STRIDE);
  });
  return data;
}

export function unpackPlants(data: Float32Array): PlantPlacement[] {
  return Array.from({ length: data.length / STRIDE }, (_, i) => {
    const at = i * STRIDE;
    return {
      kind: PLANT_KINDS[data[at]!]!,
      x: data[at + 1]!,
      y: data[at + 2]!,
      z: data[at + 3]!,
      yaw: data[at + 4]!,
      scale: data[at + 5]!,
      stretch: data[at + 6]!,
      seed: data[at + 7]!,
    };
  });
}
