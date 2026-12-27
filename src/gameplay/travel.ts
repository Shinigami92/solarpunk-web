import type { CityPlan } from '../world/plan/plan.ts';
import type { Heart } from './goals.ts';

/** Metres between the middle of a stone flower and the player who arrives there. */
const DISTANCE = 3.4;

/** Where the player stands after travelling to a stone flower, with the flower in view. */
export function arrivalAt(
  plan: CityPlan,
  { x, z }: Pick<Heart, 'x' | 'z'>,
): { x: number; y: number; z: number; yaw: number } {
  let best = { x, z, yaw: 0 };
  let bestScore = Infinity;
  const level = plan.height.sample(x, z);
  for (let i = 0; i < 16; i++) {
    const yaw = (i / 16) * Math.PI * 2;
    const px = x + Math.sin(yaw) * DISTANCE;
    const pz = z + Math.cos(yaw) * DISTANCE;
    // Closest to the street, where neither trees nor houses are in the way, and on even ground.
    const score = plan.streetEdge.sample(px, pz) + Math.abs(plan.height.sample(px, pz) - level) * 3;
    if (score >= bestScore) continue;
    bestScore = score;
    best = { x: px, z: pz, yaw };
  }
  return { ...best, y: plan.height.sample(best.x, best.z) + 0.1 };
}
