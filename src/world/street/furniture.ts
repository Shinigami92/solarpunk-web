import type { Volume } from '../towers/volumes.ts';
import type { CityPlan } from '../plan/plan.ts';
import type { SurfaceBuilder } from '../surface.ts';

/** One object that stands in a street, square or park. */
export interface Furniture {
  kind: string;
  x: number;
  y: number;
  z: number;
  /** Direction in which the front looks, like `Lot.facing`. */
  angle: number;
  seed: number;
}

/** Places all furniture of the city. */
export function planFurniture(_plan: Omit<CityPlan, 'furniture'>): Furniture[] {
  return [];
}

export function buildFurniture(_out: SurfaceBuilder, _item: Furniture, _lod: 0 | 1 | 2 | 3): void {}

/** Boxes that stop the player. Flat ones can be stood on. */
export function furnitureVolumes(_item: Furniture): Volume[] {
  return [];
}
