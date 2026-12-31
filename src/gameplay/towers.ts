import type { Lot } from '../world/plan/buildings.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { describeTower, PLINTH } from '../world/towers/design.ts';
import { measureHall } from '../world/towers/lobby.ts';
import { towerVolumes, type Volume } from '../world/towers/volumes.ts';

export interface Place {
  x: number;
  y: number;
  z: number;
}

/** A glass lift on the front of a skyscraper. It runs once its block is awake. */
export interface TowerLift {
  /** Where the player calls the lift: in front of the entrance, or inside of an open hall. */
  foot: Place;
  /** Highest terrace, where the ride ends. */
  roof: Place;
  /** Corners of the way: foot, top of the facade, roof. */
  path: Place[];
}

const contains = (volume: Volume, x: number, z: number, margin: number): boolean => {
  const c = Math.cos(volume.angle);
  const s = Math.sin(volume.angle);
  const dx = x - volume.x;
  const dz = z - volume.z;
  return (
    Math.abs(dx * c + dz * s) < volume.depth / 2 + margin &&
    Math.abs(dz * c - dx * s) < volume.width / 2 + margin
  );
};

/** One free place to stand on each terrace of a tower, from low to high. */
export function terracePlaces(lot: Lot): Place[] {
  const volumes = towerVolumes(lot);
  const result: Place[] = [];
  for (const terrace of volumes) {
    if (!terrace.walkable || terrace.top < lot.y + 12) continue;
    const above = volumes.filter(
      ({ bottom, top }) => top > terrace.top + 0.2 && bottom < terrace.top + 3,
    );
    let best: Place | undefined;
    let bestRoom = 0;
    const c = Math.cos(terrace.angle);
    const s = Math.sin(terrace.angle);
    for (let i = -4; i <= 4; i++) {
      for (let j = -4; j <= 4; j++) {
        const d = (i / 9) * terrace.depth;
        const w = (j / 9) * terrace.width;
        const x = terrace.x + d * c - w * s;
        const z = terrace.z + d * s + w * c;
        const edge = Math.min(terrace.depth / 2 - Math.abs(d), terrace.width / 2 - Math.abs(w));
        let room = edge;
        while (room > 0.6 && above.some((other) => contains(other, x, z, room))) room -= 0.3;
        if (room <= Math.max(bestRoom, 0.9)) continue;
        bestRoom = room;
        best = { x, y: terrace.top, z };
      }
    }
    if (best && !result.some(({ y }) => Math.abs(y - best.y) < 3)) result.push(best);
  }
  return result.toSorted((a, b) => a.y - b.y);
}

export function createTowerLifts(plan: CityPlan): TowerLift[] {
  const lifts: TowerLift[] = [];
  for (const lot of plan.lots) {
    if (lot.roof !== 'tower') continue;
    const roof = terracePlaces(lot).at(-1);
    if (!roof) continue;
    const fx = Math.cos(lot.facing);
    const fz = Math.sin(lot.facing);
    // The shaft stays in front of everything that sticks out of the tower.
    let reach = lot.depth / 2;
    for (const { x, z, angle, width, depth } of towerVolumes(lot)) {
      const along = Math.abs(Math.cos(angle - lot.facing)) * depth;
      const across = Math.abs(Math.sin(angle - lot.facing)) * width;
      reach = Math.max(reach, (x - lot.x) * fx + (z - lot.z) * fz + (along + across) / 2);
    }
    const front = lot.depth / 2 + 1.15;
    const x = lot.x + fx * front;
    const z = lot.z + fz * front;
    const shaft = { x: lot.x + fx * (reach + 1.4), z: lot.z + fz * (reach + 1.4) };
    const design = describeTower(lot);
    if (design.open) {
      // It glides out of the hall through the open gate, and only then climbs the facade.
      const { lift } = measureHall(design);
      const y = lot.y + PLINTH;
      const inside = { x: lot.x + fx * lift, y, z: lot.z + fz * lift };
      lifts.push({
        foot: inside,
        roof,
        path: [
          inside,
          { x: shaft.x, y: Math.max(y, plan.height.sample(shaft.x, shaft.z)) + 0.12, z: shaft.z },
          { x: shaft.x, y: roof.y + 2.5, z: shaft.z },
          { x: roof.x, y: roof.y + 0.1, z: roof.z },
        ],
      });
      continue;
    }
    const foot = { x, y: plan.height.sample(x, z), z };
    lifts.push({
      foot,
      roof,
      path: [
        foot,
        { x: shaft.x, y: foot.y + 9, z: shaft.z },
        { x: shaft.x, y: roof.y + 2.5, z: shaft.z },
        { x: roof.x, y: roof.y + 0.1, z: roof.z },
      ],
    });
  }
  return lifts;
}
