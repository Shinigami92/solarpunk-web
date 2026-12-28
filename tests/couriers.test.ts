import { beforeAll, describe, expect, it } from 'vitest';
import { createGoals } from '../src/gameplay/goals.ts';
import { Couriers, type Goal } from '../src/world/life/couriers.ts';
import { FreeSpace } from '../src/world/life/places.ts';
import { START } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

let plan: CityPlan;
let free: FreeSpace;
let seeds: Goal[];
beforeAll(() => {
  plan = createPlan();
  free = new FreeSpace(plan);
  seeds = createGoals(plan).seeds.filter((s) => s.y - plan.height.sample(s.x, s.z) < 1.6);
});

describe('messenger drones', () => {
  it('wait all over the city, the first one near the start', () => {
    const { drones } = new Couriers(plan, free);
    expect(drones.length).toBeGreaterThan(20);
    const near = Math.min(...drones.map(({ x, z }) => Math.hypot(x - START.x, z - START.z)));
    expect(near).toBeGreaterThan(20);
    expect(near).toBeLessThan(75);
  });

  it('know a way to a seed nearly everywhere, and find it quickly', () => {
    const couriers = new Couriers(plan, free);
    const times: number[] = [];
    const helpful = couriers.drones.filter((drone) => {
      const start = performance.now();
      const found = couriers.ask(drone, seeds);
      times.push(performance.now() - start);
      return found;
    });
    expect(helpful.length / couriers.drones.length).toBeGreaterThan(0.85);
    // Far below that on a normal computer. The ones that deploy the page are slow.
    expect(times.toSorted((a, b) => a - b)[Math.floor(times.length / 2)]).toBeLessThan(200);
  });

  it('lead over ground that can be walked, wait for the player and cheer at the end', () => {
    const couriers = new Couriers(plan, free);
    const drone = couriers.drones[0]!;
    expect(couriers.ask(drone, seeds)).toBe(true);
    const player = { x: drone.x, y: drone.y - 2, z: drone.z };
    let found = false;
    for (let i = 0; i < 300; i++) couriers.update(player, 1 / 60, () => false);
    // Nobody follows, so it stays near.
    expect(Math.hypot(drone.x - player.x, drone.z - player.z)).toBeLessThan(13);
    let worst = 0;
    for (let i = 0; i < 60 * 200 && !found; i++) {
      const dx = drone.x - player.x;
      const dz = drone.z - player.z;
      const far = Math.hypot(dx, dz) || 1;
      const step = Math.min(6 / 60, far);
      player.x += (dx / far) * step;
      player.z += (dz / far) * step;
      player.y = plan.height.sample(player.x, player.z);
      couriers.update(player, 1 / 60, () => found);
      const wet = plan.water.edge.sample(drone.x, drone.z) < 0;
      const onStreet = plan.streetEdge.sample(drone.x, drone.z) < 1;
      if (wet && !onStreet) worst++;
      found = drone.state === 'shows' && far < 1.5;
    }
    expect(found).toBe(true);
    expect(worst).toBe(0);
    couriers.update(player, 1 / 60, () => true);
    expect(drone.state).toBe('cheers');
    for (let i = 0; i < 150; i++) couriers.update(player, 1 / 60, () => true);
    expect(drone.state).toBe('waits');
  });
});
