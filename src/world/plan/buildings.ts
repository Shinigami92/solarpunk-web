import { hash, Random } from '../random.ts';
import type { DistrictId } from './layout.ts';
import { SpatialHash, type Raster } from './raster.ts';
import { CLEARINGS, districtAt, type Street, type WaterField } from './streets.ts';

const SEED = 9091;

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
  seed: number;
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
    if (high - low > 6) return false;
    return !taken.some(lot.x, lot.z, 32, (other) => lotsOverlap(lot, other, 0.1));
  };

  const order = streets.toSorted((a, b) => b.width - a.width);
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
