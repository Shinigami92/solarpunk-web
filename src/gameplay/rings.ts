import type { CityPlan } from '../world/plan/plan.ts';
import { SpatialHash } from '../world/plan/raster.ts';
import { Random } from '../world/random.ts';
import { towerVolumes, type Volume } from '../world/towers/volumes.ts';
import type { TowerLift } from './towers.ts';

interface Spot {
  x: number;
  y: number;
  z: number;
}

/** A ring of light in the sky. Flying through it gives speed and wakes the streets below. */
export interface Ring {
  id: number;
  /** Rings with the same trail lead from a roof down into the city. */
  trail: number;
  /** Place within the trail, starting with 0. */
  index: number;
  x: number;
  y: number;
  z: number;
  /** Direction of flight, as a yaw. */
  yaw: number;
  pitch: number;
}

export const RING_RADIUS = 5.2;
export const RINGS_PER_TRAIL = 5;
/** Trails between the towers. One more leads from the first heart into the city. */
const TRAILS = 11;
const GAP = 46;
const DROP = 0.3;

/** Clear space around a flight path, measured against towers and the ground. */
class Air {
  private readonly cells = new SpatialHash<Volume>(48);
  private readonly plan: CityPlan;
  private readonly low = new SpatialHash<{ x: number; z: number; top: number; reach: number }>(48);

  constructor(plan: CityPlan) {
    this.plan = plan;
    for (const lot of plan.lots) {
      if (lot.roof === 'tower') for (const v of towerVolumes(lot)) this.cells.add(v.x, v.z, v);
      else if (lot.floors > 0) {
        this.low.add(lot.x, lot.z, {
          x: lot.x,
          z: lot.z,
          top: lot.y + lot.floors * 3.4 + 7,
          reach: Math.hypot(lot.width, lot.depth) / 2,
        });
      }
    }
  }

  free(x: number, y: number, z: number, margin: number): boolean {
    const { plan } = this;
    if (y < plan.height.sample(x, z) + 14) return false;
    // The landmark stands in the middle of the city.
    if (Math.hypot(x, z) < 34 + margin) return false;
    if (this.low.some(x, z, 40, (l) => y < l.top && Math.hypot(l.x - x, l.z - z) < l.reach + 4)) {
      return false;
    }
    for (const { from, to } of plan.skybridges) {
      const dx = to.x - from.x;
      const dz = to.z - from.z;
      const t = Math.min(
        1,
        Math.max(0, ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz)),
      );
      const height = from.y + (to.y - from.y) * t;
      if (
        Math.abs(height - y) < margin + 3 &&
        Math.hypot(from.x + dx * t - x, from.z + dz * t - z) < margin + 3
      ) {
        return false;
      }
    }
    return this.open(x, y, z, margin);
  }

  /** Whether no part of a tower is in the way. */
  open(x: number, y: number, z: number, margin: number): boolean {
    return !this.cells.some(x, z, 60, (v) => {
      if (y < v.bottom - margin || y > v.top + margin) return false;
      const c = Math.cos(v.angle);
      const s = Math.sin(v.angle);
      const dx = x - v.x;
      const dz = z - v.z;
      return (
        Math.abs(dx * c + dz * s) < v.depth / 2 + margin &&
        Math.abs(dz * c - dx * s) < v.width / 2 + margin
      );
    });
  }
}

type Path = Omit<Ring, 'id' | 'trail' | 'index'>[];

/** Leads the very first flight from the meadow towards the nearest skyscraper. */
function firstTrail(air: Air, from: Spot, lifts: readonly TowerLift[]): Path | undefined {
  let best: Path | undefined;
  let bestScore = Infinity;
  const centre = Math.atan2(from.x, from.z);
  for (let i = -14; i <= 14; i++) {
    for (const bend of [-0.1, -0.05, 0, 0.05, 0.1]) {
      for (const drop of [0.02, 0.05, 0.08, 0.11]) {
        let yaw = centre + i * 0.05;
        let { x, z } = from;
        let y = from.y + 14;
        const path: Path = [];
        let clear = true;
        for (let index = 0; index < RINGS_PER_TRAIL && clear; index++) {
          const length = index === 0 ? 50 : 60;
          yaw += index === 0 ? 0 : bend;
          for (let t = 0; t < length && clear; t += 4) {
            x -= Math.sin(yaw) * 4;
            z -= Math.cos(yaw) * 4;
            if (index > 0) y -= drop * 4;
            if (index > 0 || t > 24) clear = air.free(x, y, z, RING_RADIUS + 1.5);
          }
          path.push({ x, y, z, yaw: yaw + bend / 2, pitch: index === 0 ? 0 : -drop });
        }
        if (!clear) continue;
        const end = Math.min(...lifts.map(({ foot }) => Math.hypot(foot.x - x, foot.z - z)));
        const score = end - drop * 200;
        if (score < bestScore) {
          bestScore = score;
          best = path;
        }
      }
    }
  }
  return best;
}

/**
 * Trails of rings that start at tall roofs and wind down between the towers.
 * The last trail starts at the first heart.
 */
export function createRings(plan: CityPlan, lifts: readonly TowerLift[], first: Spot): Ring[] {
  const air = new Air(plan);
  const rng = new Random(771);
  const rings: Ring[] = [];
  const starts: TowerLift[] = [];
  const add = (path: Path): void => {
    const trail = rings.length / RINGS_PER_TRAIL;
    for (const [index, ring] of path.entries()) {
      rings.push({ id: rings.length, trail, index, ...ring });
    }
  };
  const tall = lifts
    .filter(({ roof, foot }) => roof.y - foot.y > 78)
    .toSorted((a, b) => b.roof.y - b.foot.y - (a.roof.y - a.foot.y));
  for (const lift of tall) {
    if (rings.length >= TRAILS * RINGS_PER_TRAIL) break;
    if (starts.some(({ roof }) => Math.hypot(roof.x - lift.roof.x, roof.z - lift.roof.z) < 90))
      continue;
    let best: Path | undefined;
    let bestScore = -Infinity;
    for (let attempt = 0; attempt < 48; attempt++) {
      let yaw = (attempt / 48) * Math.PI * 2;
      const bend = rng.range(-0.4, 0.4);
      let { x, y, z } = lift.roof;
      const path: Path = [];
      let clear = true;
      for (let i = 0; i < RINGS_PER_TRAIL && clear; i++) {
        yaw += i === 0 ? 0 : bend;
        const length = i === 0 ? 34 : GAP;
        for (let t = 2; t <= length && clear; t += 2) {
          const px = x - Math.sin(yaw) * t;
          const pz = z - Math.cos(yaw) * t;
          const py = y + 2 - t * (i === 0 ? 0.1 : DROP);
          // The first metres lead over the edge of the roof.
          if (i > 0 || t > 14) clear = air.free(px, py, pz, RING_RADIUS + 1.2);
          // Crowns and domes leave only some ways to the edge.
          else clear = air.open(px, y + 1.4, pz, 0.7);
        }
        x -= Math.sin(yaw) * length;
        z -= Math.cos(yaw) * length;
        y -= length * (i === 0 ? 0.1 : DROP) - (i === 0 ? 2 : 0);
        path.push({ x, y, z, yaw: yaw + bend / 2, pitch: -DROP });
      }
      if (!clear) continue;
      // Curves between the towers are more exciting than a straight way out of the city.
      const score = Math.abs(bend) * 2 - Math.hypot(x, z) / 900;
      if (score > bestScore) {
        bestScore = score;
        best = path;
      }
    }
    if (!best) continue;
    starts.push(lift);
    add(best);
  }
  const welcome = firstTrail(air, first, lifts);
  if (welcome) add(welcome);
  return rings;
}

/** Whether a movement of one step goes through a ring. */
export function passes(
  ring: Ring,
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number },
): boolean {
  const nx = -Math.sin(ring.yaw);
  const nz = -Math.cos(ring.yaw);
  const a = (from.x - ring.x) * nx + (from.z - ring.z) * nz;
  const b = (to.x - ring.x) * nx + (to.z - ring.z) * nz;
  if (a * b > 0 || a === b) return false;
  const t = a / (a - b);
  return (
    Math.hypot(
      from.x + (to.x - from.x) * t - ring.x,
      from.y + (to.y - from.y) * t - ring.y,
      from.z + (to.z - from.z) * t - ring.z,
    ) <
    RING_RADIUS + 0.6
  );
}
