import { beforeAll, describe, expect, it } from 'vitest';
import { Director } from '../src/gameplay/director.ts';
import { createGoals, type Goals } from '../src/gameplay/goals.ts';
import type { Storage } from '../src/gameplay/state.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { SITES } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

let plan: CityPlan;
let goals: Goals;
let physics: Physics;

beforeAll(async () => {
  plan = createPlan();
  goals = createGoals(plan);
  physics = await Physics.create(plan);
});

/** Everything that a game changes. The other parts are the city itself. */
const CITY = new Set(['plan', 'goals', 'player', 'storage', 'events']);
const stateOf = (director: Director): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(director).filter(
      ([key, value]) => !CITY.has(key) && !key.endsWith('Cells') && typeof value !== 'function',
    ),
  );

describe('start over', () => {
  it('leaves nothing of the old game behind', () => {
    const data = new Map<string, string>();
    const storage: Storage = {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
      removeItem: (key) => void data.delete(key),
    };
    const used = new Director(plan, goals, new Player(physics), storage, {});
    const { progress } = used;
    used.skipLessons();
    for (const { id, x, y, z } of goals.seeds.slice(0, 9)) {
      used.player.teleport(x, y + 0.1, z);
      used.step(0.2, false, false, false, 0.4);
      expect(progress.seeds.has(id)).toBe(true);
    }
    for (const { x, y, z } of goals.hearts.slice(0, 5)) {
      used.player.teleport(x + 1, y + 0.1, z);
      used.step(0.2, true, true, false, 0.4);
    }
    for (const { id } of SITES) used.finish(id);
    for (const garden of used.gardens.list) garden.open(garden.levels.length);
    progress.gardens = used.gardens.save();
    expect(used.learn('wings')).toBe(true);
    for (let i = 0; i < 90; i++) progress.drops.add(i);
    progress.rings.add(3);
    progress.best.set(1, 20);
    for (let i = 0; i < 40; i++) used.step(0.25, i % 2 === 0, i % 7 === 0, false, i);
    used.save(1);
    expect(progress.hearts.size).toBeGreaterThan(3);
    expect(data.size).toBe(1);

    used.reset();
    const fresh = new Director(plan, goals, new Player(physics), undefined, {});
    const [before, after] = [stateOf(fresh), stateOf(used)];
    // The renderer needs a new number to see the change.
    fresh.bloom.version = used.bloom.version;
    for (const [i, garden] of used.gardens.list.entries()) {
      fresh.gardens.list[i]!.version = garden.version;
    }
    expect(Object.keys(after).length).toBeGreaterThan(15);
    expect(after).toEqual(before);
    expect(data.size).toBe(0);
    expect(used.player.gear).toBe(progress.gear);
    expect(used.player.gear.size + used.player.skills.size).toBe(0);
  });
});
