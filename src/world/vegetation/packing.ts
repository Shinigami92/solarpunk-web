import { MOST_LEAN, PLANT_KINDS, type PlantPlacement } from './kinds.ts';

const STRIDE = 8;

/** Species and lean in one number: the index of the kind, and a fraction from 0.02 to 0.92. */
export const LEAN_CODE = { zero: 0.02, scale: 0.9 / MOST_LEAN } as const;

export const kindCode = ({ kind, lean = 0 }: Pick<PlantPlacement, 'kind' | 'lean'>): number =>
  PLANT_KINDS.indexOf(kind) +
  LEAN_CODE.zero +
  Math.min(MOST_LEAN, Math.max(0, lean)) * LEAN_CODE.scale;

/** Plants as plain numbers, because thousands of objects are slow to send from a worker. */
export function packPlants(plants: readonly PlantPlacement[]): Float32Array {
  const data = new Float32Array(plants.length * STRIDE);
  plants.forEach((plant, i) => {
    const { x, y, z, yaw, scale, stretch, seed } = plant;
    data.set([kindCode(plant), x, y, z, yaw, scale, stretch, seed], i * STRIDE);
  });
  return data;
}

export function unpackPlants(data: Float32Array): PlantPlacement[] {
  return Array.from({ length: data.length / STRIDE }, (_, i) => {
    const at = i * STRIDE;
    const index = Math.floor(data[at]!);
    const lean = (data[at]! - index - LEAN_CODE.zero) / LEAN_CODE.scale;
    return {
      kind: PLANT_KINDS[index]!,
      x: data[at + 1]!,
      y: data[at + 2]!,
      z: data[at + 3]!,
      yaw: data[at + 4]!,
      scale: data[at + 5]!,
      stretch: data[at + 6]!,
      seed: data[at + 7]!,
      ...(lean > 0.01 && { lean }),
    };
  });
}
