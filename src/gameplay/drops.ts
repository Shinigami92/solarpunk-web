import type { CityPlan } from '../world/plan/plan.ts';
import { hash, Random } from '../world/random.ts';
import { bridgeHeight, bridgeLength } from '../world/towers/skybridge.ts';
import type { Goals } from './goals.ts';
import type { TowerLift } from './towers.ts';

/** A drop of sunlight. Many of them lie on the way and show where one can go. */
export interface Drop {
  id: number;
  x: number;
  y: number;
  z: number;
}

/** Drops that grow into a new seed. */
export const DROPS_PER_SEED = 40;
const PER_CHAIN = 7;
const GAP = 2.4;
const ABOVE = 1.05;

/** Chains along streets and quays, up the trellises, over the skybridges and around the lifts. */
export function createDrops(plan: CityPlan, goals: Goals, lifts: readonly TowerLift[]): Drop[] {
  const drops: Drop[] = [];
  const add = (x: number, y: number, z: number): void => {
    drops.push({ id: drops.length, x, y, z });
  };
  const ground = (x: number, z: number): number => plan.height.sample(x, z) + ABOVE;

  for (const [index, { line, width, bridge }] of plan.streets.entries()) {
    const rng = new Random(hash(9107, index, 3));
    const length = line.at.at(-1) ?? 0;
    const reach = Math.min(2.6, width * 0.24);
    for (let start = rng.range(16, 50); start < length - 24; start += rng.range(88, 145)) {
      const wave = rng.range(0, Math.PI * 2);
      const aside = rng.range(-0.5, 0.5) * reach;
      // Some chains bend up, so that they ask for a jump.
      const leap = rng.chance(0.3) ? 1.5 : 0;
      let i = 1;
      for (let n = 0; n < PER_CHAIN; n++) {
        const at = start + n * GAP;
        while (i < line.at.length - 1 && line.at[i]! < at) i++;
        if (bridge[i] || bridge[i - 1]) continue;
        const ax = line.x[i - 1]!;
        const az = line.z[i - 1]!;
        const dx = line.x[i]! - ax;
        const dz = line.z[i]! - az;
        const run = Math.hypot(dx, dz) || 1;
        const t = (at - line.at[i - 1]!) / run;
        const side = aside + Math.sin(wave + n * 0.8) * reach * 0.5;
        const x = ax + dx * t - (dz / run) * side;
        const z = az + dz * t + (dx / run) * side;
        if (plan.water.edge.sample(x, z) < 1) continue;
        const share = (n - (PER_CHAIN - 1) / 2) / (PER_CHAIN / 2);
        add(x, ground(x, z) + leap * (1 - share * share), z);
      }
    }
  }

  for (const [index, { samples }] of plan.quays.entries()) {
    if (index % 7 !== 0) continue;
    for (const [i, [x, z, nx, nz, top, shelf]] of samples.entries()) {
      if (i < 1 || i > PER_CHAIN) continue;
      add(x - nx * shelf * 0.5, top + ABOVE, z - nz * shelf * 0.5);
    }
  }

  // Up the wall and a few steps onto the roof.
  for (const [index, { x, z, bottom, top, facing }] of goals.trellises.entries()) {
    if (index % 3 !== 0) continue;
    const c = Math.cos(facing);
    const s = Math.sin(facing);
    for (let y = bottom + 1.4; y < top; y += 1.7) add(x + c * 0.6, y, z + s * 0.6);
    for (const inside of [1.4, 2.8, 4.2]) add(x - c * inside, top + ABOVE, z - s * inside);
  }

  for (const bridge of plan.skybridges) {
    const { from, to } = bridge;
    const count = Math.floor(bridgeLength(bridge) / 3.4);
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const x = from.x + (to.x - from.x) * t;
      const z = from.z + (to.z - from.z) * t;
      add(x, bridgeHeight(bridge, t) + ABOVE, z);
    }
  }

  for (const { roof } of lifts) {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      add(roof.x + Math.cos(angle) * 1.9, roof.y + ABOVE, roof.z + Math.sin(angle) * 1.9);
    }
  }
  return drops;
}
