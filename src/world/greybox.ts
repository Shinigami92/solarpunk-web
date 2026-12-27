import { chunkIndex } from './chunks.ts';
import type { CityPlan } from './plan/plan.ts';

export const FLOOR_HEIGHT = 3.4;

/** Height of a building above its front door. */
export const lotHeight = (floors: number): number => floors * FLOOR_HEIGHT + 0.6;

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
