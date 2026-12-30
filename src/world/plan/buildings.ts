import { hash, Random } from '../random.ts';
import type { RoomKind } from '../rooms/houses.ts';
import { SITES, START, type DistrictId } from './layout.ts';
import { SpatialHash, type Raster } from './raster.ts';
import { CLEARINGS, districtAt, type Street, type WaterField } from './streets.ts';

const SEED = 9091;

/** Terraces are flat and can be walked on. Only they carry goals. Towers are skyscrapers. */
export type RoofKind = 'terrace' | 'gable' | 'dome' | 'vault' | 'tower';

export interface Lot {
  /** Centre of the footprint. */
  x: number;
  z: number;
  /** Ground height at the front door. */
  y: number;
  /** Direction from the building to its street. */
  facing: number;
  width: number;
  depth: number;
  /** Zero marks a garden. */
  floors: number;
  district: DistrictId;
  roof: RoofKind;
  seed: number;
  /** Everybody can enter this house. See `src/world/rooms/`. */
  room?: RoomKind;
}

export interface GroundFields {
  height: Raster;
  /** Distance to the nearest street edge. Negative values are on the street. */
  street: Raster;
  water: WaterField;
}

function corners(lot: Lot, grow: number): [number, number][] {
  const fx = Math.cos(lot.facing);
  const fz = Math.sin(lot.facing);
  const d = lot.depth / 2 + grow;
  const w = lot.width / 2 + grow;
  return [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([a, b]) => [lot.x + fx * d * a! - fz * w * b!, lot.z + fz * d * a! + fx * w * b!]);
}

/** Separating axis test for two rotated rectangles. */
export function lotsOverlap(a: Lot, b: Lot, gap: number): boolean {
  const ca = corners(a, gap / 2);
  const cb = corners(b, gap / 2);
  for (const angle of [a.facing, a.facing + Math.PI / 2, b.facing, b.facing + Math.PI / 2]) {
    const ax = Math.cos(angle);
    const az = Math.sin(angle);
    let minA = Infinity;
    let maxA = -Infinity;
    let minB = Infinity;
    let maxB = -Infinity;
    for (const [x, z] of ca) {
      const p = x * ax + z * az;
      minA = Math.min(minA, p);
      maxA = Math.max(maxA, p);
    }
    for (const [x, z] of cb) {
      const p = x * ax + z * az;
      minB = Math.min(minB, p);
      maxB = Math.max(maxB, p);
    }
    if (maxA <= minB || maxB <= minA) return false;
  }
  return true;
}

const GARDEN = SITES.find(({ id }) => id === 'garden')!;

function pickRoof(chance: number, width: number, depth: number, x: number, z: number): RoofKind {
  // The vine of the garden site needs a chain of flat roofs.
  if (chance < 0.68 || Math.hypot(x - GARDEN.x, z - GARDEN.z) < 150) return 'terrace';
  if (chance < 0.88) return 'gable';
  const square = Math.min(width, depth) / Math.max(width, depth);
  return square > 0.75 ? 'dome' : 'vault';
}

const VIEW_REACH = 300;

/** The game starts with a view over the whole skyline. Nothing nearby may stand in its way. */
function blocksFirstView(lot: Lot, height: Raster): boolean {
  const dx = lot.x - START.x;
  const dz = lot.z - START.z;
  const distance = Math.hypot(dx, dz);
  if (distance > VIEW_REACH || distance < 1) return false;
  const ahead = (-Math.sin(START.yaw) * dx - Math.cos(START.yaw) * dz) / distance;
  if (ahead < 0.7) return false;
  const eye = height.sample(START.x, START.z) + 1.7;
  return lot.y + lot.floors * 3.4 + 4 > eye - distance * 0.05;
}

/** Two groups of skyscrapers. They are highest in the middle, so that the skyline has a shape. */
const SKYLINES = [
  { x: 0, z: 0, radius: 330, floors: [30, 74], apart: 62 },
  { x: 430, z: 270, radius: 260, floors: [16, 46], apart: 92 },
] as const;

function placeTowers(
  streets: readonly Street[],
  ground: GroundFields,
  fits: (lot: Lot) => boolean,
  place: (lot: Lot) => void,
): void {
  const rng = new Random(SEED + 7);
  const towers: Lot[] = [];
  for (const { line, width, kind } of streets) {
    for (const side of [-1, 1]) {
      for (let i = 1; i < line.at.length - 1; i++) {
        const at = line.at[i]!;
        if (at < 14 || at > line.length - 14) continue;
        const x = line.x[i]!;
        const z = line.z[i]!;
        const skyline = SKYLINES.find((s) => Math.hypot(s.x - x, s.z - z) < s.radius);
        if (!skyline || Math.hypot(x - GARDEN.x, z - GARDEN.z) < 150) continue;
        const dx = line.x[i + 1]! - line.x[i - 1]!;
        const dz = line.z[i + 1]! - line.z[i - 1]!;
        const length = Math.hypot(dx, dz) || 1;
        const nx = (-dz / length) * side;
        const nz = (dx / length) * side;
        const setback = width / 2 + (kind === 'avenue' ? 2.4 : 1.2);
        const share = 1 - Math.hypot(skyline.x - x, skyline.z - z) / skyline.radius;
        const [low, high] = skyline.floors;
        const floors = Math.round((low + (high - low) * share ** 1.3) * rng.range(0.72, 1.12));
        for (const size of [rng.range(27, 35), 23]) {
          const depth = size * rng.range(0.85, 1);
          const lot: Lot = {
            x: x + nx * (setback + depth / 2),
            z: z + nz * (setback + depth / 2),
            y: ground.height.sample(x + nx * setback, z + nz * setback),
            facing: Math.atan2(-nz, -nx),
            width: size,
            depth,
            floors,
            district: districtAt(x, z).id,
            roof: 'tower',
            seed: hash(SEED + 7, towers.length),
          };
          // Distance between towers lets light and views reach the streets.
          if (towers.some((t) => Math.hypot(t.x - lot.x, t.z - lot.z) < skyline.apart)) break;
          if (!fits(lot)) continue;
          place(lot);
          towers.push(lot);
          break;
        }
      }
    }
  }
}

export function buildLots(streets: readonly Street[], ground: GroundFields): Lot[] {
  const rng = new Random(SEED);
  const lots: Lot[] = [];
  const taken = new SpatialHash<Lot>(32);

  const fits = (lot: Lot): boolean => {
    const fx = Math.cos(lot.facing);
    const fz = Math.sin(lot.facing);
    let low = Infinity;
    let high = -Infinity;
    const across = Math.ceil(lot.width / 3);
    const deep = Math.ceil(lot.depth / 3);
    for (let i = 0; i <= across; i++) {
      for (let j = 0; j <= deep; j++) {
        const w = (i / across - 0.5) * lot.width;
        const d = (j / deep - 0.5) * lot.depth;
        const x = lot.x + fx * d - fz * w;
        const z = lot.z + fz * d + fx * w;
        if (ground.street.sample(x, z) < 0.35 || ground.water.edge.sample(x, z) < 3) return false;
        if (CLEARINGS.some((c) => Math.hypot(c.x - x, c.z - z) < c.radius + 2)) return false;
        const h = ground.height.sample(x, z);
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
    }
    if (high - low > 6 || blocksFirstView(lot, ground.height)) return false;
    return !taken.some(lot.x, lot.z, 48, (other) => lotsOverlap(lot, other, 0.1));
  };

  const order = streets.toSorted((a, b) => b.width - a.width);
  placeTowers(order, ground, fits, (lot) => {
    lots.push(lot);
    taken.add(lot.x, lot.z, lot);
  });
  for (const { line, width, kind } of order) {
    for (const side of [-1, 1]) {
      let s = 3;
      let i = 1;
      while (s < line.length - 6) {
        while (i < line.at.length - 1 && line.at[i]! < s) i++;
        const district = districtAt(line.x[i]!, line.z[i]!);
        const { lot: size, floors, density } = district;
        const w = rng.range(...size.width);
        const middle = Math.min(line.length, s + w / 2);
        let j = i;
        while (j < line.at.length - 1 && line.at[j]! < middle) j++;
        let k = j;
        while (k < line.at.length - 1 && line.at[k]! < s + w) k++;
        const from = Math.max(0, i - 1);
        const dx = line.x[k]! - line.x[from]!;
        const dz = line.z[k]! - line.z[from]!;
        const length = Math.hypot(dx, dz) || 1;
        const nx = (-dz / length) * side;
        const nz = (dx / length) * side;
        const t = (middle - line.at[j - 1]!) / (line.at[j]! - line.at[j - 1]! || 1);
        const px = line.x[j - 1]! + (line.x[j]! - line.x[j - 1]!) * t;
        const pz = line.z[j - 1]! + (line.z[j]! - line.z[j - 1]!) * t;
        const setback = width / 2 + (kind === 'avenue' ? 1.6 : kind === 'lane' ? 0.5 : 0.9);
        const y = ground.height.sample(px + nx * setback, pz + nz * setback);
        const fullDepth = rng.range(...size.depth);
        const built = rng.chance(density);
        const levels = built ? rng.int(...floors) : 0;
        let placed = false;
        for (const scale of [1, 0.75]) {
          const depth = fullDepth * scale;
          const lot: Lot = {
            x: px + nx * (setback + depth / 2),
            z: pz + nz * (setback + depth / 2),
            y,
            facing: Math.atan2(-nz, -nx),
            width: w,
            depth,
            floors: levels,
            district: district.id,
            roof: pickRoof(hash(SEED + 1, lots.length) / 4294967296, w, depth, px, pz),
            seed: hash(SEED, lots.length),
          };
          if (!fits(lot)) continue;
          lots.push(lot);
          taken.add(lot.x, lot.z, lot);
          placed = true;
          break;
        }
        s += placed ? w + rng.range(...size.gap) : 3;
      }
    }
  }
  return lots;
}

/**
 * Sets the floors of a chain of houses next to a place, so that one can walk and jump from roof to
 * roof. The first one is close to the place, and no step up is higher than one floor.
 */
export function alignRoofs(
  lots: readonly Lot[],
  place: { x: number; z: number },
  length: number,
): void {
  const distance = (lot: Lot): number => Math.hypot(lot.x - place.x, lot.z - place.z);
  const close = lots
    .filter((lot) => lot.roof === 'terrace' && lot.floors > 0 && distance(lot) < 110)
    .toSorted((a, b) => distance(a) - distance(b));
  const roof = (lot: Lot): number => lot.y + lot.floors * 3.4;
  const extend = (chain: readonly Lot[]): readonly Lot[] | undefined => {
    if (chain.length === length) return chain;
    const last = chain.at(-1)!;
    for (const lot of close) {
      if (chain.includes(lot) || !lotsOverlap(last, lot, 2.4)) continue;
      const result = extend([...chain, lot]);
      if (result) return result;
    }
    return undefined;
  };
  for (const start of close) {
    const chain = extend([start]);
    if (!chain) continue;
    start.floors = 4;
    for (let i = 1; i < chain.length; i++) {
      const lot = chain[i]!;
      const before = roof(chain[i - 1]!);
      const wish = [5, 5, 6, 4, 5][(i - 1) % 5]!;
      lot.floors = Math.min(wish, Math.max(3, Math.floor((before + 3.2 - lot.y) / 3.4)));
    }
    return;
  }
}
