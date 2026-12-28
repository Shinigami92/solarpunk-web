import { beforeAll, describe, expect, it } from 'vitest';
import { Butterflies, Ducks } from '../src/world/life/critters.ts';
import { FreeSpace } from '../src/world/life/places.ts';
import { START } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

let plan: CityPlan;
let free: FreeSpace;
beforeAll(() => {
  plan = createPlan();
  free = new FreeSpace(plan);
});
const at = (x: number, z: number) => ({ x, y: plan.height.sample(x, z), z });

describe('butterflies', () => {
  it('come only to places that are awake, and leave with them', () => {
    const swarm = new Butterflies(plan, free, 1);
    const player = at(START.x, START.z);
    const shown = (): number => swarm.critters.filter(({ scale }) => scale > 0).length;
    for (let i = 0; i < 300; i++) swarm.update(player, 1 / 60, () => 0.3);
    expect(shown()).toBe(0);
    for (let i = 0; i < 600; i++) swarm.update(player, 1 / 60, () => 1);
    expect(shown()).toBeGreaterThan(12);
    for (const { x, y, z, scale } of swarm.critters) {
      if (scale === 0) continue;
      const high = y - plan.height.sample(x, z);
      expect(high).toBeGreaterThan(0.3);
      expect(high).toBeLessThan(2);
    }
    for (let i = 0; i < 90; i++) swarm.update(player, 1 / 60, () => 0);
    expect(shown()).toBe(0);
  });
});

describe('ducks', () => {
  it('keep out of the way of canoes', () => {
    const ducks = new Ducks(plan, 1);
    const canal = plan.waters.find(({ kind }) => kind === 'canal')!;
    const middle = Math.floor(canal.line.x.length / 2);
    const player = at(canal.line.x[middle]! + 14, canal.line.z[middle]!);
    let closest = Infinity;
    for (let i = 0; i < 60 * 40; i++) {
      ducks.update(player, 1 / 60);
      for (const { x, z, scale } of ducks.critters) {
        const bank = -plan.water.edge.sample(x, z);
        // The river is far wider. There they swim along the banks.
        if (scale > 0 && bank < 5) closest = Math.min(closest, bank);
      }
    }
    // The bank is 3.5 to 4.5 m from the middle, and canoes pass at 42 % of that.
    expect(closest).toBeGreaterThan(2.4);
  });

  it('swim on the water and never on land', () => {
    const ducks = new Ducks(plan, 1);
    const { line } = plan.waters.find(({ kind }) => kind === 'canal')!;
    const middle = Math.floor(line.x.length / 2);
    const player = at(line.x[middle]! + 14, line.z[middle]!);
    let seen = 0;
    let highest = -Infinity;
    let fastest = 0;
    let before = ducks.critters.map(({ x, z }) => ({ x, z }));
    for (let i = 0; i < 60 * 60; i++) {
      ducks.update(player, 1 / 60);
      ducks.critters.forEach(({ x, z, scale }, k) => {
        if (scale === 0) return;
        if (i % 30 === 0) {
          seen++;
          highest = Math.max(highest, plan.water.edge.sample(x, z));
        }
        if (i > 5) fastest = Math.max(fastest, Math.hypot(x - before[k]!.x, z - before[k]!.z) * 60);
      });
      before = ducks.critters.map(({ x, z }) => ({ x, z }));
    }
    expect(seen).toBeGreaterThan(200);
    expect(highest).toBeLessThan(-0.6);
    expect(fastest).toBeLessThan(2.5);
  });
});
