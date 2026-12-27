import { beforeAll, describe, expect, it } from 'vitest';
import { Director } from '../src/gameplay/director.ts';
import { DROPS_PER_SEED } from '../src/gameplay/drops.ts';
import { createGoals } from '../src/gameplay/goals.ts';
import type { Storage } from '../src/gameplay/state.ts';
import type { Intent } from '../src/player/input.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { lotHeight } from '../src/world/greybox.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { distanceToLot } from '../src/world/vegetation/scatter.ts';

const STEP = 1 / 60;
const IDLE: Intent = {
  moveX: 0,
  moveZ: 0,
  sprint: false,
  jumpHeld: false,
  jump: false,
  interact: false,
  bicycle: false,
  sense: false,
};
let plan: CityPlan;
let physics: Physics;
beforeAll(async () => {
  plan = createPlan();
  physics = await Physics.create(plan);
});

function setup(storage?: Storage) {
  const player = new Player(physics);
  const log: string[] = [];
  const director = new Director(plan, createGoals(plan), player, storage, {
    drop: (_, streak) => log.push(`drop ${streak}`),
    grown: () => log.push('grown'),
  });
  return { player, director, log };
}

describe('sun drops', () => {
  it('lie all over the city and never inside of a house', () => {
    const { director } = setup();
    expect(director.drops.length).toBeGreaterThan(3000);
    const houses = plan.lots.filter(({ floors, roof }) => floors > 0 && roof !== 'tower');
    const inside = director.drops.filter(({ x, y, z }) =>
      houses.some(
        (lot) =>
          Math.abs(lot.x - x) < 20 &&
          Math.abs(lot.z - z) < 20 &&
          y < lot.y + lotHeight(lot.floors) &&
          distanceToLot(lot, x, z) < 0,
      ),
    );
    expect(inside).toEqual([]);
  });

  it('are collected in a run along a street', () => {
    const { player, director, log } = setup();
    const [first, second, third] = director.drops;
    player.teleport(first!.x, plan.height.sample(first!.x, first!.z) + 0.1, first!.z);
    for (const goal of [first!, second!, third!]) {
      for (let i = 0; i < 90 && !director.progress.drops.has(goal.id); i++) {
        const { x, z } = player.position;
        const yaw = Math.atan2(x - goal.x, z - goal.z);
        player.step(STEP, { ...IDLE, moveZ: 1 }, yaw, 0);
        director.step(STEP, false, false, yaw);
      }
    }
    expect(log.slice(0, 3)).toEqual(['drop 0', 'drop 1', 'drop 2']);
  });

  it('grow into seeds and survive a reload', () => {
    const saved = new Map<string, string>();
    const storage: Storage = {
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => void saved.set(key, value),
      removeItem: (key) => void saved.delete(key),
    };
    const { player, director, log } = setup(storage);
    for (const { x, y, z } of director.drops.slice(0, DROPS_PER_SEED + 3)) {
      player.teleport(x, y - 1, z);
      director.step(STEP, false, false, 0);
    }
    expect(log.filter((entry) => entry === 'grown')).toHaveLength(1);
    expect(director.progress.carried).toBe(1);
    director.save(0);
    const { director: next } = setup(storage);
    expect(next.restore()).toBe(true);
    expect(next.progress.carried).toBe(1);
    expect(next.progress.drops.size).toBe(director.progress.drops.size);
  });
});
