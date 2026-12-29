import { BERTH, CABIN, CLIMBER, DECK, ELEVATOR, ISLAND, MAST, SKY } from './layout.ts';

/** Radius of the player. */
export const BODY = 0.28;
/** Highest edge that a foot gets over without a jump. */
export const STEP = 0.62;

export interface Round {
  x: number;
  z: number;
  r: number;
}

export interface Spot {
  x: number;
  z: number;
}

/** A place to walk on without physics: heights of its floor, and round things that are in the way. */
export interface Ground {
  /** Height of the floor, or nothing where nobody can stand. */
  floorAt(x: number, z: number): number | undefined;
  near(x: number, z: number): readonly Round[];
}

const CELL = 5;
const keyOf = (i: number, k: number): number => (i + 64) * 128 + k + 64;

export function createGround(floorAt: Ground['floorAt'], rounds: readonly Round[] = []): Ground {
  const cells = new Map<number, Round[]>();
  for (const one of rounds) {
    const reach = one.r + BODY;
    for (let i = Math.floor((one.x - reach) / CELL); i <= Math.floor((one.x + reach) / CELL); i++)
      for (
        let k = Math.floor((one.z - reach) / CELL);
        k <= Math.floor((one.z + reach) / CELL);
        k++
      ) {
        const list = cells.get(keyOf(i, k));
        if (list) list.push(one);
        else cells.set(keyOf(i, k), [one]);
      }
  }
  const none: readonly Round[] = [];
  return {
    floorAt,
    near: (x, z) => cells.get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL))) ?? none,
  };
}

function pushOut(ground: Ground, spot: Spot): void {
  for (let pass = 0; pass < 3; pass++) {
    let free = true;
    for (const { x, z, r } of ground.near(spot.x, spot.z)) {
      const dx = spot.x - x;
      const dz = spot.z - z;
      const d = Math.hypot(dx, dz);
      const room = r + BODY;
      if (d >= room - 1e-6) continue;
      free = false;
      spot.x = d > 1e-4 ? x + (dx * room) / d : x + room;
      spot.z = d > 1e-4 ? z + (dz * room) / d : z;
    }
    if (free) break;
  }
}

/** One step over a floor. Edges that are too high stop the player, but let them slide along. */
export function walkOn(
  ground: Ground,
  from: { x: number; y: number; z: number },
  dx: number,
  dz: number,
): Spot {
  // Never further than the radius of the body at once, so that nobody gets through a thin post.
  const parts = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15));
  const spot = { x: from.x, z: from.z };
  for (let i = 0; i < parts; i++) {
    const { x, z } = spot;
    const sx = dx / parts;
    const sz = dz / parts;
    const fits = (nx: number, nz: number): boolean => {
      spot.x = nx;
      spot.z = nz;
      pushOut(ground, spot);
      const floor = ground.floorAt(spot.x, spot.z);
      return floor !== undefined && floor <= from.y + STEP;
    };
    if (fits(x + sx, z + sz)) continue;
    // Round edges: turns the step a little to both sides, so that nobody sticks to a railing.
    let slid = false;
    for (const angle of [0.5, -0.5, 1, -1, 1.4, -1.4]) {
      const c = Math.cos(angle) * Math.cos(angle);
      const s = Math.sin(angle) * Math.cos(angle);
      if (!fits(x + sx * c - sz * s, z + sx * s + sz * c)) continue;
      slid = true;
      break;
    }
    if (slid) continue;
    spot.x = x;
    spot.z = z;
    break;
  }
  return spot;
}

/** Outer edge of the low wall around the climber. */
const COLLAR = CLIMBER.radius + 0.84;

/** Distance to the climber when it stands in its cradle. Its wall is open only to the north. */
function cabinFloor(x: number, z: number, base: number): number | undefined | 'outside' {
  const dx = x - CLIMBER.x;
  const dz = z - CLIMBER.z;
  const d = Math.hypot(dx, dz);
  if (d > COLLAR + BODY) return 'outside';
  if (d <= CABIN.room) return base + 0.1;
  if (dz > 0 || Math.abs(dx) > CABIN.door - BODY) return undefined;
  return d > CLIMBER.radius + BODY ? 'outside' : base + 0.1;
}

/** Width of the wall at the canal, with room for the player. */
const RIM = 0.75 + BODY;
/** Steps up to the stage in the middle. */
const STAIRS = 3;
const STAIR = 0.42;

/**
 * Floor of the island. `docked` is false while the climber is away, so that nobody falls into its
 * place.
 */
export function islandFloor(x: number, z: number, docked = true): number | undefined {
  const { quay, garden, gardenHigh, canal, plaza, stage, stageHigh, way, bridge } = ISLAND;
  const r = Math.hypot(x, z);
  if (r < MAST + BODY) return undefined;
  const berth = x > BERTH.x + BODY && x < -80 && Math.abs(z - BERTH.z) < BERTH.half - BODY;
  // A rail stands around the quay, and low walls on both sides of the canal.
  if (r > quay - 1.45) return berth ? DECK : undefined;
  // Distance to the axis of the closest way
  const off = Math.min(Math.abs(x), Math.abs(z));
  if (r > garden + 0.35) {
    const slope = (r - garden) / 11;
    if (slope < 1) {
      if (off < way - BODY) return gardenHigh + (DECK - gardenHigh) * slope;
      if (off < way + 0.35 + BODY) return undefined;
    }
    return DECK;
  }
  if (r > garden - 0.55 && off > way - BODY) return undefined;
  if (r > canal + RIM) return gardenHigh;
  if (r > plaza - RIM) {
    if (off > bridge - BODY - 0.12) return undefined;
    if (r > canal || r < plaza) return gardenHigh;
    return gardenHigh + Math.sin(((r - plaza) / (canal - plaza)) * Math.PI) * 0.42;
  }
  if (r > stage + STAIRS * STAIR) return gardenHigh;
  const base =
    r > stage
      ? stageHigh - (Math.ceil((r - stage) / STAIR) / (STAIRS + 1)) * (stageHigh - gardenHigh)
      : stageHigh;
  const cabin = cabinFloor(x, z, stageHigh);
  if (cabin === 'outside') return base;
  return docked ? cabin : undefined;
}

/** Floor of the climber during the ride, seen from its middle. */
export const cabinGround = createGround((x, z) => (Math.hypot(x, z) < CABIN.room ? 0 : undefined));

/** Floor of the garden in the sky. */
export function skyFloor(x: number, z: number): number | undefined {
  const { hub, inner, outer, bridge, bridges, lookout } = SKY;
  const r = Math.hypot(x, z);
  if (r < MAST + BODY) return undefined;
  if (Math.hypot(x - lookout.x, z - lookout.z) < lookout.r - 0.6) return 0;
  if (r > outer - 0.7) return undefined;
  if (r > inner + 0.55) return 0;
  for (const angle of bridges) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const along = x * c + z * s;
    if (along < 0 || Math.abs(z * c - x * s) > bridge - BODY - 0.1) continue;
    if (r > hub - 1)
      return Math.sin(Math.min(1, Math.max(0, (r - hub) / (inner - hub))) * Math.PI) * 0.3;
  }
  if (r > hub - 0.6) return undefined;
  const cabin = cabinFloor(x, z, 0);
  return cabin === 'outside' ? 0 : cabin;
}

/** From the world to the frame of the island. */
export const toIsland = (x: number, z: number): Spot => ({
  x: x - ELEVATOR.x,
  z: z - ELEVATOR.z,
});
