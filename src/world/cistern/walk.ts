import { clamp } from '../random.ts';
import { TRUNKS } from './growth.ts';
import { CAGE } from './heart.ts';
import {
  BAY,
  BUD,
  COLUMNS,
  DOME,
  domeHeight,
  floorAt,
  HALF,
  LIFT,
  PLINTH,
  SPRING,
  STONE_FOOT,
  STONE_SPOTS,
  type Round,
} from './layout.ts';

/** Radius of the player. */
export const BODY = 0.28;
/** Highest edge that a foot gets over without a jump. */
export const STEP = 0.75;
const WALL = HALF - 0.42;

/** Everything round that stops the player. */
export const OBSTACLES: readonly Round[] = [
  ...COLUMNS.map(({ x, z }) => ({ x, z, r: PLINTH + 0.03 })),
  ...STONE_SPOTS.map(({ x, z }) => ({ x, z, r: STONE_FOOT })),
  { x: 0, z: 0, r: BUD },
  ...TRUNKS,
  ...CAGE.map(({ x, z, r }) => ({ x: LIFT.x + x, z: LIFT.z + z, r })),
];

const CELL = 4;
const cells = new Map<number, Round[]>();
const keyOf = (i: number, k: number): number => (i + 50) * 100 + k + 50;
for (const one of OBSTACLES) {
  const reach = one.r + BODY;
  for (let i = Math.floor((one.x - reach) / CELL); i <= Math.floor((one.x + reach) / CELL); i++)
    for (let k = Math.floor((one.z - reach) / CELL); k <= Math.floor((one.z + reach) / CELL); k++) {
      const key = keyOf(i, k);
      const list = cells.get(key);
      if (list) list.push(one);
      else cells.set(key, [one]);
    }
}

/** Highest floor below a pair of feet. */
export function standAt(x: number, z: number): number {
  let high = floorAt(x, z);
  for (const [dx, dz] of [
    [0.2, 0],
    [-0.2, 0],
    [0, 0.2],
    [0, -0.2],
  ] as const)
    high = Math.max(high, floorAt(x + dx, z + dz));
  return high;
}

/** Moves a place out of everything that is in the way. */
export function pushOut(spot: { x: number; z: number }): void {
  for (let pass = 0; pass < 3; pass++) {
    let free = true;
    for (const { x, z, r } of cells.get(
      keyOf(Math.floor(spot.x / CELL), Math.floor(spot.z / CELL)),
    ) ?? []) {
      const dx = spot.x - x;
      const dz = spot.z - z;
      const d = Math.hypot(dx, dz);
      const room = r + BODY;
      if (d >= room - 1e-6) continue;
      free = false;
      const away = d > 1e-4 ? room / d : 0;
      spot.x = away ? x + dx * away : x + room;
      spot.z = away ? z + dz * away : z;
    }
    spot.x = clamp(spot.x, -WALL, WALL);
    spot.z = clamp(spot.z, -WALL, WALL);
    if (free) break;
  }
}

/**
 * One step over the floor of the hall. `y` is the height of the feet. Edges that are too high stop
 * the player, but let them slide along.
 */
export function walk(
  from: { x: number; y: number; z: number },
  dx: number,
  dz: number,
): { x: number; z: number } {
  // Never further than the radius of the body at once, so that nobody gets through a thin post.
  const parts = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15));
  const spot = { x: from.x, z: from.z };
  for (let i = 0; i < parts; i++) {
    const { x, z } = spot;
    const fits = (nx: number, nz: number): boolean => {
      spot.x = nx;
      spot.z = nz;
      pushOut(spot);
      return standAt(spot.x, spot.z) <= from.y + STEP;
    };
    if (fits(x + dx / parts, z + dz / parts)) continue;
    if (fits(x + dx / parts, z) || fits(x, z + dz / parts)) continue;
    spot.x = x;
    spot.z = z;
    break;
  }
  return spot;
}

/** Height of the vaults above a place, a little too low, so that a camera keeps some room. */
export function ceilingAt(x: number, z: number): number {
  if (Math.max(Math.abs(x), Math.abs(z)) < DOME.half - 0.6)
    return domeHeight(Math.hypot(x, z)) - 0.3;
  const local = (v: number): number => v - Math.round(v / BAY) * BAY;
  const half = BAY / 2;
  const barrel = (v: number): number => Math.sqrt(Math.max(0, half * half - local(v) ** 2));
  return SPRING + Math.max(barrel(x), barrel(z)) - 0.35;
}

/** Distance to the first wall, column or vault, for the free camera of photo mode. */
export function hallRay(
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number },
  max: number,
): number | null {
  const STRIDE = 0.12;
  for (let far = STRIDE; far <= max; far += STRIDE) {
    const x = from.x + to.x * far;
    const y = from.y + to.y * far;
    const z = from.z + to.z * far;
    if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 0.3 || y > ceilingAt(x, z)) return far;
    const near = cells.get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];
    if (y < SPRING && near.some((one) => Math.hypot(one.x - x, one.z - z) < one.r)) return far;
  }
  return null;
}
