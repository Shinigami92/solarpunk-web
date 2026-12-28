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
/** Trails between the towers. One more belongs to the first flight. */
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

/** Leads the very first flight from its roof between the skyscrapers of the centre. */
function firstTrail(air: Air, { roof }: TowerLift): Path | undefined {
  let best: Path | undefined;
  let bestScore = Infinity;
  for (let i = 0; i < 72; i++) {
    for (const bend of [-0.2, -0.12, -0.05, 0, 0.05, 0.12, 0.2]) {
      const path = trailFrom(air, roof, (i / 72) * Math.PI * 2, bend, 0.24);
      if (!path) continue;
      const { x, z } = path.at(-1)!;
      const score = Math.hypot(x, z) + Math.abs(bend) * 200;
      if (score >= bestScore) continue;
      bestScore = score;
      best = path;
    }
  }
  return best;
}

/** Five rings that sink from a roof, or nothing if a tower is in the way. */
function trailFrom(
  air: Air,
  roof: Spot,
  way: number,
  bend: number,
  drop: number,
): Path | undefined {
  let yaw = way;
  let { x, y, z } = roof;
  const path: Path = [];
  for (let i = 0; i < RINGS_PER_TRAIL; i++) {
    yaw += i === 0 ? 0 : bend;
    const length = i === 0 ? 34 : GAP;
    for (let t = 2; t <= length; t += 2) {
      const px = x - Math.sin(yaw) * t;
      const pz = z - Math.cos(yaw) * t;
      const py = y + 2 - t * (i === 0 ? 0.1 : drop);
      // The first metres lead over the edge of the roof. Crowns and domes leave only some ways.
      const clear =
        i > 0 || t > 14 ? air.free(px, py, pz, RING_RADIUS + 1.2) : air.open(px, y + 1.4, pz, 0.7);
      if (!clear) return undefined;
    }
    x -= Math.sin(yaw) * length;
    z -= Math.cos(yaw) * length;
    y -= length * (i === 0 ? 0.1 : drop) - (i === 0 ? 2 : 0);
    path.push({ x, y, z, yaw: yaw + bend / 2, pitch: -drop });
  }
  return path;
}

/**
 * Trails of rings that start at tall roofs and wind down between the towers.
 * The last trail belongs to the first flight and starts at `school`.
 */
export function createRings(
  plan: CityPlan,
  lifts: readonly TowerLift[],
  school: TowerLift,
): Ring[] {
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
      const yaw = (attempt / 48) * Math.PI * 2;
      const bend = rng.range(-0.4, 0.4);
      const path = trailFrom(air, lift.roof, yaw, bend, DROP);
      if (!path) continue;
      const { x, z } = path.at(-1)!;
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
  const welcome = firstTrail(air, school);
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
