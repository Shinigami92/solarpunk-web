import type { Lot } from '../plan/buildings.ts';
import { DISTRICTS, TERRAIN_HALF } from '../plan/layout.ts';
import { CELL, SIDE, SpatialHash, type Raster } from '../plan/raster.ts';
import type { PlannedStreet } from '../plan/plan.ts';
import type { WaterField } from '../plan/streets.ts';
import type { SurfaceBuilder, Vec3 } from '../surface.ts';
import { Draft } from '../towers/draft.ts';

export interface Lamp {
  x: number;
  y: number;
  z: number;
  /** Direction in which the lamp leans over the street. */
  angle: number;
  height: number;
}

interface Surroundings {
  height: Raster;
  streetEdge: Raster;
  water: WaterField;
  lots: readonly Lot[];
}

/** Distance between two lamps on the same side of a street. */
const SPACING: Record<PlannedStreet['kind'], number> = {
  avenue: 32,
  promenade: 24,
  street: 26,
  lane: 22,
};

/** Around the tram stop of a square, in metres. */
const STOP_RADIUS = 14;

/** Lamps along all streets. Wide streets have them on both sides, narrow ones alternate. */
export function placeLamps(
  streets: readonly PlannedStreet[],
  { height, streetEdge, water, lots }: Surroundings,
): Lamp[] {
  const lamps: Lamp[] = [];
  const taken = new SpatialHash<Lamp>(16);
  const buildings = new SpatialHash<Lot>(32);
  for (const lot of lots) if (lot.floors > 0) buildings.add(lot.x, lot.z, lot);
  const blocked = (x: number, z: number): boolean =>
    buildings.some(x, z, 40, (lot) => {
      const c = Math.cos(lot.facing);
      const s = Math.sin(lot.facing);
      const dx = x - lot.x;
      const dz = z - lot.z;
      return (
        Math.abs(dx * c + dz * s) < lot.depth / 2 + 0.7 &&
        Math.abs(dz * c - dx * s) < lot.width / 2 + 0.7
      );
    });
  for (const { line, width, kind, bridge } of streets) {
    const spacing = SPACING[kind];
    const both = width > 10;
    let next = spacing * 0.4;
    let walked = 0;
    let side = 1;
    for (let i = 1; i < line.x.length; i++) {
      const ax = line.x[i - 1]!;
      const az = line.z[i - 1]!;
      const dx = line.x[i]! - ax;
      const dz = line.z[i]! - az;
      const length = Math.hypot(dx, dz) || 1;
      while (next <= walked + length) {
        const t = (next - walked) / length;
        const step = both ? spacing / 2 : spacing;
        next += step;
        side = -side;
        if (bridge[i - 1] || bridge[i]) continue;
        const offset = (width / 2 + 0.45) * side;
        const x = ax + dx * t - (dz / length) * offset;
        const z = az + dz * t + (dx / length) * offset;
        if (streetEdge.sample(x, z) < 0.1 || water.edge.sample(x, z) < 0.6 || blocked(x, z)) {
          continue;
        }
        // The squares keep the place of their tram stop free.
        const stop = DISTRICTS.some(
          (d) => Math.hypot(x - d.x - d.square * 0.6, z - d.z - 4) < STOP_RADIUS,
        );
        if (stop) continue;
        if (taken.some(x, z, 14, (other) => Math.hypot(other.x - x, other.z - z) < 14)) continue;
        const lamp: Lamp = {
          x,
          y: height.sample(x, z),
          z,
          angle: Math.atan2(-(dx / length) * side, (dz / length) * side),
          height: kind === 'avenue' ? 6.4 : kind === 'street' ? 5.2 : 4.2,
        };
        lamps.push(lamp);
        taken.add(x, z, lamp);
      }
      walked += length;
    }
  }
  return lamps;
}

const STEM: Vec3 = [0.86, 0.87, 0.84];
const GLOW: Vec3 = [1, 0.74, 0.42];

/** A slender stem that bends over the street and ends in a leaf with a glowing underside. */
export function buildLamp(out: SurfaceBuilder, lamp: Lamp, lod: 0 | 1 | 2 | 3): void {
  const d = new Draft(out, lod, lamp.x, lamp.y, lamp.z, lamp.angle);
  const h = lamp.height;
  const reach = h * 0.34;
  if (lod === 3) {
    // From far away only the light counts.
    d.use('emissive', GLOW, 0, 0.7);
    d.block(reach, h - 0.12, 0, 0.3, h + 0.08, 0.16, 0, true);
    return;
  }
  const rows = d.by(12, 7, 3, 1);
  const curve = (t: number): Vec3 => {
    const bend = Math.max(0, t - 0.45) / 0.55;
    return [bend ** 2.2 * reach, h * (1 - (1 - t) ** 1.35), 0];
  };
  const stem = Array.from({ length: rows + 1 }, (_, i) => curve(i / rows));
  stem[0] = [0, -0.4, 0];
  d.use('ceramic', STEM, 0.1);
  d.tube(stem, (t) => 0.085 - 0.055 * t, d.by(10, 6, 3, 3));
  if (lod < 2) {
    d.use('brass', [1, 0.86, 0.66], 0.2);
    d.tube(
      [
        [0, -0.3, 0],
        [0, 0.34, 0],
      ],
      (t) => 0.17 - 0.065 * t,
      d.by(14, 8, 3, 3),
    );
  }
  // Leaf along x, pointed at both ends.
  const length = h * 0.2;
  const across = d.by(8, 4, 2, 1);
  const along = d.by(10, 6, 3, 1);
  const leaf = (lift: number, bulge: number, wide: number, down: boolean): void =>
    d.grid(across, along, false, (i, j, p) => {
      const t = j / along;
      const s = (i / across) * 2 - 1;
      const half = Math.sin(Math.PI * t) ** 0.7 * h * 0.045 * wide;
      const arch = (1 - s * s) * Math.sin(Math.PI * t);
      p[0] = reach - length * 0.45 + t * length * 1.15;
      p[1] = h + lift + arch * bulge - 0.16 * (t - 0.4) ** 2 * h * 0.35;
      p[2] = s * half * (down ? 1 : -1);
      p[3] = p[2]!;
      p[4] = t * length;
    });
  d.use('ceramic', STEM, 0.1);
  leaf(0.03, 0.09, 1.14, true);
  // The shade is wider than the light, so its underside shows around it.
  if (lod === 0) leaf(0.02, 0.08, 1.14, false);
  d.use('emissive', GLOW, 0, 0.75);
  leaf(0.005, -0.05, 1, false);
}

/**
 * Light that reaches the ground from all lamps and from the windows of the houses, one value per
 * terrain cell from 0 to 1.
 */
export function bakeLampLight(
  lamps: readonly Lamp[],
  lots: readonly Lot[] = [],
  garlands: readonly { x: number; z: number }[] = [],
): Uint8Array {
  const light = new Float32Array(SIDE * SIDE);
  const add = (cx: number, cz: number, radius: number, height: number, power: number): void => {
    const x0 = Math.max(0, Math.ceil((cx - radius + TERRAIN_HALF) / CELL));
    const x1 = Math.min(SIDE - 1, Math.floor((cx + radius + TERRAIN_HALF) / CELL));
    const z0 = Math.max(0, Math.ceil((cz - radius + TERRAIN_HALF) / CELL));
    const z1 = Math.min(SIDE - 1, Math.floor((cz + radius + TERRAIN_HALF) / CELL));
    for (let iz = z0; iz <= z1; iz++) {
      for (let ix = x0; ix <= x1; ix++) {
        const dx = ix * CELL - TERRAIN_HALF - cx;
        const dz = iz * CELL - TERRAIN_HALF - cz;
        const square = dx * dx + dz * dz;
        const edge = Math.max(0, 1 - square / (radius * radius));
        light[iz * SIDE + ix]! += (power * edge * edge) / (1 + square / (height * height));
      }
    }
  };
  for (const { x, z, angle, height } of lamps) {
    const reach = height * 0.34;
    add(x + Math.cos(angle) * reach, z + Math.sin(angle) * reach, 7 + height, height * 0.8, 1);
  }
  for (const { x, z } of garlands) add(x, z, 8.5, 5, 0.42);
  // Warm light falls out of the ground floor. Some rooms are dark.
  for (const { x, z, facing, width, depth, floors, seed } of lots) {
    if (floors === 0) continue;
    const c = Math.cos(facing);
    const s = Math.sin(facing);
    const rooms = Math.max(1, Math.round(width / 4.6));
    for (let i = 0; i < rooms; i++) {
      const life = Math.abs(Math.sin((seed % 9973) * 12.9898 + i * 78.233) * 43758.5453) % 1;
      if (life < 0.3) continue;
      const side = ((i + 0.5) / rooms - 0.5) * width;
      const out = depth / 2 + 1;
      add(x + c * out - s * side, z + s * out + c * side, 8, 4, 0.5 + life * 0.45);
    }
  }
  // Many lights in one place add up more and more slowly, so that nothing burns out.
  return Uint8Array.from(light, (value) =>
    Math.round(Math.min(1, (value * 1.5) / (1 + value * 1.2)) * 255),
  );
}
