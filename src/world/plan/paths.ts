import { smoothLine, type Polyline } from '../polyline.ts';
import { clamp, hash, lerp, smoothstep } from '../random.ts';
import type { Furniture } from '../street/furniture.ts';
import { footprint } from '../street/kinds.ts';
import type { Lamp } from '../street/lamps.ts';
import {
  EVEN_LANES,
  PATHS,
  SITES,
  STREET_WIDTH,
  TERRAIN_HALF,
  type PathSpec,
  type SiteSpec,
} from './layout.ts';
import type { CityPlan, PlannedStreet } from './plan.ts';
import { CELL, Raster, SIDE, stampSegment } from './raster.ts';

/** Steepest rise of a footpath. Bicycles and wheelchairs get up here as well. */
export const STEEPEST_PATH = 0.09;
const WIDTH = 3.8;
const STEP = 1;
/** Level grass beside the paving, where lamps and benches stand. */
const VERGE = 1.3;
/** Rise over run of the banks where the land is lower or higher than the path. */
const BANK = 0.55;
/** Height over which a bank fades into the land. */
const SOFT = 0.5;
/** So far from a path the ground may change. */
const REACH = 16;
/** Lowest value of the street edge on a path. */
const DEEPEST = -1.35;
/** Half the length of a level place with a bench. */
const REST = 1.6;
const LAMP_SPACING = 13;
const LAMP_HEIGHT = 2.7;

/** A footpath up to a place on a hill. It has the shape of a street, but nothing else is on it. */
export interface Path extends PlannedStreet {
  /** Ground that the path has changed, and what was there before. */
  before: { cells: Int32Array; height: Float32Array; edge: Float32Array };
  benches: Furniture[];
}

type Ground = Pick<CityPlan, 'height' | 'streetEdge'>;
type LaneGround = Pick<CityPlan, 'height' | 'streets'>;

/**
 * Height of a path that follows the land, but never rises faster than `limit` allows. Points that
 * lie on a street are fixed. The result is the middle between the highest gentle line below the
 * land and the lowest one above it, so cuts and banks have about the same size.
 */
function follow(
  land: Float32Array,
  at: Float64Array,
  fixed: readonly boolean[],
  limit: (i: number) => number,
): Float32Array {
  const last = land.length - 1;
  /** Lets no value be further from its neighbours than the limit. A sign of 1 lowers, -1 raises. */
  const settle = (values: Float32Array, sign: number): Float32Array => {
    for (let i = 1; i <= last; i++)
      values[i] =
        sign *
        Math.min(sign * values[i]!, sign * values[i - 1]! + limit(i) * (at[i]! - at[i - 1]!));
    for (let i = last; i > 0; i--)
      values[i - 1] =
        sign *
        Math.min(sign * values[i - 1]!, sign * values[i]! + limit(i) * (at[i]! - at[i - 1]!));
    return values;
  };
  // What both ends allow comes first, because the streets keep their height.
  const top = settle(
    land.map((y, i) => (fixed[i] ? y : Infinity)),
    1,
  );
  const bottom = settle(
    land.map((y, i) => (fixed[i] ? y : -Infinity)),
    -1,
  );
  const within = land.map((y, i) => clamp(y, bottom[i]!, Math.max(bottom[i]!, top[i]!)));
  const low = settle(within.slice(), 1);
  const high = settle(within.slice(), -1);
  return low.map((y, i) => (y + high[i]!) / 2);
}

/** The smaller value, with a soft change from one to the other. */
function softMin(a: number, b: number): number {
  const near = Math.max(0, SOFT - Math.abs(a - b)) / SOFT;
  return Math.min(a, b) - (near * near * SOFT) / 4;
}

/** What a path asks of one cell of the ground. */
interface Around {
  distance: number;
  /** Height of the closest point, and the metres along the path up to there. */
  level: number;
  along: number;
  /** The banks of all parts of the path leave the space between these heights to the land. */
  low: number;
  high: number;
}

/** What a path asks of all cells around it. */
function around({ x, z, at }: Polyline, y: Float32Array, width: number): Map<number, Around> {
  const cells = new Map<number, Around>();
  for (let s = 0; s < x.length - 1; s++) {
    const dx = x[s + 1]! - x[s]!;
    const dz = z[s + 1]! - z[s]!;
    stampSegment({ x, z }, s, width / 2 + REACH, (cell, distance) => {
      const px = (cell % SIDE) * CELL - TERRAIN_HALF;
      const pz = Math.floor(cell / SIDE) * CELL - TERRAIN_HALF;
      const t = clamp(((px - x[s]!) * dx + (pz - z[s]!) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const level = lerp(y[s]!, y[s + 1]!, t);
      const out = Math.max(0, distance - width / 2 - VERGE);
      // Banks begin with a curve.
      const bank = (BANK * out * out) / (out + 1);
      const old = cells.get(cell);
      const closest =
        old && old.distance <= distance
          ? old
          : { distance, level, along: lerp(at[s]!, at[s + 1]!, t) };
      cells.set(cell, {
        distance: closest.distance,
        level: closest.level,
        along: closest.along,
        low: Math.max(old?.low ?? -Infinity, level - bank),
        high: Math.min(old?.high ?? Infinity, level + bank),
      });
    });
  }
  return cells;
}

/** The land keeps its height where it lies between the banks. */
function reshape(land: number, width: number, { distance, level, low, high }: Around): number {
  if (distance <= width / 2 + VERGE) return level;
  // Between two bends at different heights
  if (low > high) return (low + high) / 2;
  return softMin(-softMin(-land, -low), high);
}

function layPath({ id, control, rests }: PathSpec, { height, streetEdge }: Ground): Path {
  const line = smoothLine(control, STEP);
  const { x, z, at } = line;
  const land = Float32Array.from(x, (px, i) => height.sample(px, z[i]!));
  const fixed = Array.from(x, (px, i) => streetEdge.sample(px, z[i]!) < 0.3);
  const level = (i: number): boolean => rests.some((rest) => Math.abs(rest - at[i]!) <= REST + 0.5);
  const y = follow(land, at, fixed, (i) => (level(i) ? 0.004 : STEEPEST_PATH));
  const changed = around(line, y, WIDTH);
  const cells = Int32Array.from(changed.keys());
  const before = {
    cells,
    height: Float32Array.from(cells, (cell) => height.data[cell]!),
    edge: Float32Array.from(cells, (cell) => streetEdge.data[cell]!),
  };
  for (const [cell, place] of changed) {
    const street = streetEdge.data[cell]!;
    const old = height.data[cell]!;
    // The paving of the streets at both ends stays even.
    height.data[cell] = lerp(old, reshape(old, WIDTH, place), smoothstep(-0.5, 1.5, street));
    // Less deep than it is, because the tracks for wheels need the width of a street.
    streetEdge.data[cell] = Math.min(street, Math.max(DEEPEST, place.distance - WIDTH / 2));
  }
  return {
    id,
    kind: 'lane',
    tram: false,
    closed: false,
    width: WIDTH,
    line,
    y,
    bridge: new Uint8Array(x.length),
    before,
    benches: [],
  };
}

/** Gives the lane between a road and a site one even rise. Only the ground changes. */
function evenLane({ x, z, radius }: SiteSpec, { streets, height }: LaneGround): void {
  const lane = streets.find(
    ({ closed, line }) =>
      !closed && Math.abs(Math.hypot(line.x.at(-1)! - x, line.z.at(-1)! - z) - radius) < 2,
  );
  if (!lane) return;
  const { line, width } = lane;
  // It starts at the side of the road and ends in the middle of the lane around the site.
  const [from, to] = [STREET_WIDTH.avenue / 2 - 2, line.length - 1];
  const sample = (along: number): number => {
    const { x: px, z: pz } = beside(line, along, 0);
    return height.sample(px, pz);
  };
  const [low, high] = [sample(from), sample(to)];
  const y = Float32Array.from(line.at, (along) =>
    lerp(low, high, clamp((along - from) / (to - from), 0, 1)),
  );
  for (const [cell, place] of around(line, y, width)) {
    const old = height.data[cell]!;
    const share =
      smoothstep(from - 2, from + 1, place.along) * smoothstep(line.length, to - 1, place.along);
    height.data[cell] = lerp(old, reshape(old, width, place), share);
  }
}

/** A place beside a path. Positive sides lie to the right of its direction. */
function beside({ x, z, at }: Polyline, along: number, side: number) {
  let i = 1;
  while (i < at.length - 1 && at[i]! < along) i++;
  const t = (along - at[i - 1]!) / (at[i]! - at[i - 1]! || 1);
  const l = at[i]! - at[i - 1]! || 1;
  const nx = -(z[i]! - z[i - 1]!) / l;
  const nz = (x[i]! - x[i - 1]!) / l;
  return {
    x: lerp(x[i - 1]!, x[i]!, t) + nx * side,
    z: lerp(z[i - 1]!, z[i]!, t) + nz * side,
    /** Towards the path */
    angle: Math.atan2(-nz * Math.sign(side), -nx * Math.sign(side)),
  };
}

/** Benches stand on the highest ground below them, like all furniture. */
function highest(height: Raster, x: number, z: number, angle: number): number {
  const { hx, hz } = footprint('bench', 1);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  let y = -Infinity;
  for (const a of [-hx, 0, hx]) {
    for (const b of [-hz, 0, hz])
      y = Math.max(y, height.sample(x + a * c - b * s, z + a * s + b * c));
  }
  return y;
}

/**
 * Adds the footpaths. This runs after everything else has found its place, so that nothing in the
 * city moves because of a new path. It changes the ground around the paths.
 */
export function layPaths(ground: Ground & LaneGround & Pick<CityPlan, 'lots' | 'lamps'>): {
  paths: Path[];
  lamps: Lamp[];
} {
  for (const site of SITES) if (EVEN_LANES.includes(site.id)) evenLane(site, ground);
  const paths = PATHS.map((spec) => layPath(spec, ground));
  const lamps: Lamp[] = [];
  const { height, streetEdge, lots } = ground;
  // The streets have their own lamps, and a gap between two houses has no room for any.
  const mayStand = (x: number, z: number): boolean =>
    streetEdge.sample(x, z) > 0.3 &&
    lots.every((lot) => lot.floors === 0 || Math.hypot(lot.x - x, lot.z - z) > 12) &&
    ground.lamps.every((lamp) => Math.hypot(lamp.x - x, lamp.z - z) > 9);
  for (const [index, { line, benches }] of paths.entries()) {
    const { rests, seats } = PATHS[index]!;
    let side = -seats;
    for (let at = 7; at < line.length - 5; at += LAMP_SPACING) {
      const { x, z, angle } = beside(line, at, (WIDTH / 2 + 0.45) * side);
      side = -side;
      if (!mayStand(x, z)) continue;
      lamps.push({ x, y: height.sample(x, z), z, angle, height: LAMP_HEIGHT });
    }
    for (const [i, at] of rests.entries()) {
      const { x, z, angle } = beside(line, at, (WIDTH / 2 + 0.62) * seats);
      const seed = hash(7103, index, i) / 4294967296;
      benches.push({ kind: 'bench', x, y: highest(height, x, z, angle), z, angle, seed, size: 1 });
    }
  }
  return { paths, lamps };
}

/**
 * The ground as it was before the footpaths. Whatever picks places at random looks here, because
 * otherwise a new path would move seeds in the whole district.
 */
export function beforePaths({
  height,
  streetEdge,
  paths,
}: Pick<CityPlan, 'height' | 'streetEdge' | 'paths'>): Ground {
  if (paths.length === 0) return { height, streetEdge };
  const old = {
    height: new Raster(height.data.slice()),
    streetEdge: new Raster(streetEdge.data.slice()),
  };
  for (const { before } of paths.toReversed()) {
    before.cells.forEach((cell, i) => {
      old.height.data[cell] = before.height[i]!;
      old.streetEdge.data[cell] = before.edge[i]!;
    });
  }
  return old;
}
