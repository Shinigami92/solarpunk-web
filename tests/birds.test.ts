import { beforeAll, describe, expect, it } from 'vitest';
import { Birds } from '../src/world/life/birds.ts';
import { FreeSpace } from '../src/world/life/places.ts';
import { DISTRICTS, START } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

let plan: CityPlan;
let free: FreeSpace;
beforeAll(() => {
  plan = createPlan();
  free = new FreeSpace(plan);
});
const at = (x: number, z: number) => ({ x, y: plan.height.sample(x, z), z });

describe('birds', () => {
  it('sit near the player in every district, on paving or lamps', () => {
    const birds = new Birds(plan, free, 1);
    for (const { x, z } of [START, ...DISTRICTS]) {
      const player = at(x, z);
      for (let i = 0; i < 240; i++) birds.update(player, 1 / 60, []);
      const here = birds.birds.filter((b) => Math.hypot(b.x - x, b.z - z) < 80);
      expect(here.length).toBeGreaterThan(birds.birds.length * 0.7);
      const low = here.filter((b) => b.y - plan.height.sample(b.x, b.z) < 0.2);
      expect(low.length).toBeGreaterThan(10);
      expect(low.filter((b) => plan.streetEdge.sample(b.x, b.z) > 0)).toEqual([]);
    }
  });

  it('fly off when somebody comes close and sit down somewhere else', () => {
    const birds = new Birds(plan, free, 1);
    const scared: number[] = [];
    birds.onScare = (_, count) => scared.push(count);
    const player = at(START.x, START.z);
    for (let i = 0; i < 60; i++) birds.update(player, 1 / 60, []);
    const bird = birds.birds.find((b) => b.y - plan.height.sample(b.x, b.z) < 0.1)!;
    const from = { x: bird.x, z: bird.z };
    let highest = 0;
    let fastest = 0;
    let before = { ...bird };
    // The player walks there and then stays.
    const goal = at(bird.x + 1, bird.z);
    const steps = 60 * 40;
    for (let i = 0; i < steps; i++) {
      const t = Math.min(1, i / (60 * 25));
      const x = player.x + (goal.x - player.x) * t;
      const z = player.z + (goal.z - player.z) * t;
      birds.update(at(x, z), 1 / 60, []);
      if (scared.length === 0) continue;
      highest = Math.max(highest, bird.y - plan.height.sample(bird.x, bird.z));
      if (i > 0 && !bird.jumped) {
        fastest = Math.max(fastest, Math.hypot(bird.x - before.x, bird.z - before.z) * 60);
      }
      before = { ...bird };
    }
    expect(scared.length).toBeGreaterThan(0);
    expect(highest).toBeGreaterThan(1.5);
    expect(Math.hypot(bird.x - from.x, bird.z - from.z)).toBeGreaterThan(8);
    expect(fastest).toBeLessThan(26);
    expect(bird.fold).toBe(1);
  });

  it('make room for people who walk by', () => {
    const birds = new Birds(plan, free, 1);
    const player = at(START.x, START.z);
    for (let i = 0; i < 60; i++) birds.update(player, 1 / 60, []);
    let scared = 0;
    birds.onScare = () => scared++;
    const people = birds.birds.map(({ x, z }) => ({ x, z }));
    birds.update(player, 1 / 60, people);
    expect(scared).toBeGreaterThan(2);
  });
});
