import type { Lot } from '../plan/buildings.ts';
import type { CityPlan } from '../plan/plan.ts';
import { SpatialHash } from '../plan/raster.ts';
import { footprint } from '../street/kinds.ts';

/** Answers whether somebody can stand somewhere. */
export class FreeSpace {
  private readonly plan: CityPlan;
  private readonly lots = new SpatialHash<Lot>(32);
  private readonly lamps = new SpatialHash<{ x: number; z: number }>(16);
  private readonly taken = new SpatialHash<{ x: number; z: number; radius: number }>(16);

  constructor(plan: CityPlan) {
    this.plan = plan;
    for (const lot of plan.lots) if (lot.floors > 0) this.lots.add(lot.x, lot.z, lot);
    for (const lamp of plan.lamps) this.lamps.add(lamp.x, lamp.z, lamp);
    for (const { kind, x, z, size } of plan.furniture) {
      const { hx, hz } = footprint(kind, size);
      if (hx > 0) this.take(x, z, Math.hypot(hx, hz) * 0.9);
    }
  }

  /** Keeps others away from a place. */
  take(x: number, z: number, radius: number): void {
    this.taken.add(x, z, { x, z, radius });
  }

  isFree(x: number, z: number, radius: number): boolean {
    if (this.plan.water.edge.sample(x, z) < radius + 0.8) return false;
    // The foot of the landmark.
    if (Math.hypot(x, z) < 19 + radius) return false;
    if (this.lamps.some(x, z, 3, (lamp) => Math.hypot(lamp.x - x, lamp.z - z) < radius + 0.35)) {
      return false;
    }
    if (this.taken.some(x, z, 14, (t) => Math.hypot(t.x - x, t.z - z) < radius + t.radius)) {
      return false;
    }
    return !this.lots.some(x, z, 32, (lot) => {
      const c = Math.cos(lot.facing);
      const s = Math.sin(lot.facing);
      const dx = x - lot.x;
      const dz = z - lot.z;
      return (
        Math.abs(dx * c + dz * s) < lot.depth / 2 + radius + 0.4 &&
        Math.abs(dz * c - dx * s) < lot.width / 2 + radius + 0.4
      );
    });
  }

  /** Steepness of the ground, as rise over run. */
  slope(x: number, z: number): number {
    const { height } = this.plan;
    return (
      Math.hypot(
        height.sample(x + 1, z) - height.sample(x - 1, z),
        height.sample(x, z + 1) - height.sample(x, z - 1),
      ) / 2
    );
  }
}
