import type { CityPlan } from '../world/plan/plan.ts';
import type { Heart } from './goals.ts';

/** Metres between the middle of a stone flower and the player who arrives there. */
const DISTANCE = 3.4;

/** The same for a site, measured from its edge. */
const BEFORE_SITE = 4;

/** Where the player stands after travelling to a stone flower or a site, with it in view. */
export function arrivalAt(
  plan: CityPlan,
  { x, z, radius }: Pick<Heart, 'x' | 'z'> & { radius?: number },
): { x: number; y: number; z: number; yaw: number } {
  const distance = radius === undefined ? DISTANCE : radius + BEFORE_SITE;
  let best = { x, z, yaw: 0 };
  let bestScore = Infinity;
  const level = plan.height.sample(x, z);
  for (let i = 0; i < 16; i++) {
    const yaw = (i / 16) * Math.PI * 2;
    const px = x + Math.sin(yaw) * distance;
    const pz = z + Math.cos(yaw) * distance;
    // Closest to the street, where neither trees nor houses are in the way, and on even ground.
    if (plan.water.edge.sample(px, pz) < 1.5) continue;
    const score = plan.streetEdge.sample(px, pz) + Math.abs(plan.height.sample(px, pz) - level) * 3;
    if (score >= bestScore) continue;
    bestScore = score;
    best = { x: px, z: pz, yaw };
  }
  return { ...best, y: plan.height.sample(best.x, best.z) + 0.1 };
}
