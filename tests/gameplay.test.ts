import { beforeAll, describe, expect, it } from 'vitest';
import {
  createGoals,
  HEARTS_PER_DISTRICT,
  ladderTest,
  SEEDS_PER_DISTRICT,
  VINE_LENGTH,
  type Goals,
} from '../src/gameplay/goals.ts';
import { createTowerLifts } from '../src/gameplay/towers.ts';
import { LightChain, Basins, Shunting, VineTrail, WindRings } from '../src/gameplay/puzzles.ts';
import { FIRST_CITY, follow, pointsOf } from '../src/gameplay/moved.ts';
import { Progress, type Storage } from '../src/gameplay/state.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { DISTRICTS, SITES } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

const IDLE = {
  moveX: 0,
  moveZ: 0,
  sprint: false,
  jumpHeld: false,
  jump: false,
  interact: false,
  bicycle: false,
  sense: false,
  hint: false,
};
let plan: CityPlan;
let goals: Goals;
beforeAll(() => {
  plan = createPlan();
  goals = createGoals(plan);
});

function memory(): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

/** Tries every combination of a puzzle with a few controls. */
function solutions(
  controls: number,
  positions: number,
  solved: (state: number[]) => boolean,
): number {
  let count = 0;
  for (let code = 0; code < positions ** controls; code++) {
    const state = Array.from(
      { length: controls },
      (_, i) => Math.floor(code / positions ** i) % positions,
    );
    if (solved(state)) count++;
  }
  return count;
}

describe('goals', () => {
  it('stand beside the lamps of the street, never around one', () => {
    for (const { x, z } of goals.hearts) {
      const lamp = Math.min(...plan.lamps.map((l) => Math.hypot(l.x - x, l.z - z)));
      expect(lamp).toBeGreaterThan(2.7);
    }
  });

  it('gives every district its seeds and hearts, with seeds to spare', () => {
    for (const { id } of DISTRICTS) {
      expect(goals.seeds.filter((seed) => seed.district === id)).toHaveLength(SEEDS_PER_DISTRICT);
      expect(goals.hearts.filter((heart) => heart.district === id)).toHaveLength(
        HEARTS_PER_DISTRICT,
      );
    }
    expect(goals.seeds.length).toBeGreaterThan(goals.hearts.length);
  });

  it('keeps goals above water and hearts off the street', () => {
    for (const { x, y, z } of [...goals.seeds, ...goals.hearts]) {
      expect(y).toBeGreaterThan(0.5);
      expect(plan.water.edge.sample(x, z)).toBeGreaterThan(0);
    }
    for (const { x, z } of goals.hearts) expect(plan.streetEdge.sample(x, z)).toBeGreaterThan(0);
  });
});

describe('roofs', () => {
  it('keeps a seed in the sky garden above the end of the first flight', () => {
    const lift = createTowerLifts(plan).reduce((a, b) =>
      Math.hypot(a.foot.x - 151, a.foot.z + 309) < Math.hypot(b.foot.x - 151, b.foot.z + 309)
        ? a
        : b,
    );
    const { x, y, z } = lift.roof;
    expect(goals.seeds.filter((s) => Math.hypot(s.x - x, s.y - y, s.z - z) < 3)).toHaveLength(1);
  });

  it('gives every roof seed and the vine a trellis', () => {
    expect(goals.vine).toHaveLength(VINE_LENGTH);
    const tops = goals.trellises.map(({ top }) => top);
    for (const { y } of goals.seeds.filter(({ place }) => place === 'roof')) {
      expect(tops).toContain(y);
    }
    expect(tops).toContain(goals.vine[0]!.y);
  });

  it('can be climbed on a trellis', async () => {
    const physics = await Physics.create(plan);
    const stuck: string[] = [];
    for (const { x, z, bottom, top, facing } of goals.trellises.slice(0, 40)) {
      const player = new Player(physics);
      const fx = Math.cos(facing);
      const fz = Math.sin(facing);
      player.ladder = ladderTest(goals.trellises);
      player.teleport(x + fx * 0.9, bottom + 0.1, z + fz * 0.9);
      const yaw = Math.atan2(fx, fz);
      for (let i = 0; i < 700 && player.position.y < top - 0.1; i++) {
        player.step(1 / 60, { ...IDLE, moveZ: 1 }, yaw, 0);
      }
      if (player.position.y < top - 0.2) stuck.push(`${x}, ${z}: ${player.position.y} of ${top}`);
    }
    expect(stuck).toEqual([]);
  });

  it('leaves people alone who only walk past a trellis', () => {
    const ladder = ladderTest(goals.trellises);
    for (const { x, z, bottom, facing } of goals.trellises) {
      const at = [x + Math.cos(facing) * 0.6, bottom + 0.1, z + Math.sin(facing) * 0.6] as const;
      const yaw = Math.atan2(Math.cos(facing), Math.sin(facing));
      expect(ladder(...at, yaw)).toBe(true);
      expect(ladder(...at, yaw + 0.9)).toBe(true);
      expect(ladder(...at, yaw + Math.PI / 2)).toBe(false);
      expect(ladder(...at, yaw - Math.PI / 2)).toBe(false);
    }
  });
});

describe('puzzles', () => {
  it('can be solved, but not without doing anything', () => {
    const chain = (state: number[]): boolean => {
      const puzzle = new LightChain();
      state.forEach((turn, i) => (puzzle.mirrors[i]!.turn = turn));
      return puzzle.trace().solved;
    };
    expect(solutions(4, 8, chain)).toBeGreaterThan(0);
    expect(new LightChain().trace().solved).toBe(false);
    expect(new Basins().solved).toBe(false);
    expect(new Shunting().solved).toBe(false);
  });

  it('needs a plan for the rings of the wind turbine, and nobody can get lost', () => {
    const { STEPS, START, PAIRS } = WindRings;
    const wind = new WindRings();
    const code = (rings: readonly number[]): number =>
      rings.reduce((sum, turn) => sum * STEPS + turn, 0);
    const reach = (from: readonly number[]): Map<number, number> => {
      const steps = new Map([[code(from), 0]]);
      const queue = [[...from]];
      for (const rings of queue) {
        for (const pair of PAIRS) {
          const next = rings.map((turn, i) =>
            pair.some((r) => r === i) ? (turn + 1) % STEPS : turn,
          );
          if (steps.has(code(next))) continue;
          steps.set(code(next), steps.get(code(rings))! + 1);
          queue.push(next);
        }
      }
      return steps;
    };
    const goal = [wind.wind, wind.wind, wind.wind];
    const all = reach(START);
    expect(all.get(code(goal))).toBe(6);
    // The steps can be turned back, so everything that can be reached can also be solved.
    expect(reach(goal).size).toBe(all.size);
    expect(reach(goal).has(code(START))).toBe(true);
    for (const winch of [0, 0, 1, 1, 1, 2]) {
      expect(wind.solved).toBe(false);
      wind.pull(winch);
    }
    expect(wind.solved).toBe(true);
    const { pulls } = wind;
    wind.pull(1);
    wind.pull(1, true);
    expect(wind.solved).toBe(true);
    // Whoever starts over has still tried as often, so help must not move away again.
    wind.restart();
    expect(wind.rings).toEqual([...START]);
    expect(wind.missing).toEqual([3, 5, 4]);
    expect(wind.pulls).toBe(pulls + 2);
  });

  it('grows the vine only in order', () => {
    const vine = new VineTrail(3);
    expect(vine.touch(1)).toBe(false);
    expect([0, 1, 2].map((i) => vine.touch(i))).toEqual([true, true, true]);
    expect(vine.solved).toBe(true);
  });
});

describe('progress', () => {
  it('needs a seed for every heart', () => {
    const progress = new Progress(goals);
    expect(progress.plant(0)).toBe(false);
    expect(progress.collect(3)).toBe(true);
    expect(progress.collect(3)).toBe(false);
    expect(progress.plant(0)).toBe(true);
    expect(progress.plant(1)).toBe(false);
    expect(progress.carried).toBe(0);
  });

  it('unlocks abilities and the finale', () => {
    const progress = new Progress(goals);
    expect(progress.has('sense')).toBe(false);
    progress.restore('solar');
    expect(progress.has('sense')).toBe(true);
    for (const { id } of SITES) progress.restore(id);
    expect(progress.finaleReady).toBe(true);
    progress.finale = true;
    expect(progress.finaleReady).toBe(false);
  });

  it('survives saving and loading', () => {
    const storage = memory();
    const progress = new Progress(goals);
    [1, 2, 3].forEach((seed) => progress.collect(seed));
    progress.plant(7);
    progress.restore('water');
    progress.position = [1, 2, 3, 0.5];
    expect(progress.save(storage)).toBe(true);
    const next = new Progress(goals);
    expect(next.load(storage)).toBe(true);
    expect([...next.seeds]).toEqual([1, 2, 3]);
    expect(next.hearts.has(7)).toBe(true);
    expect(next.has('lifts')).toBe(true);
    expect(next.position).toEqual([1, 2, 3, 0.5]);
  });

  it('carries a save of the first city over', () => {
    const storage = memory();
    const seeds = [0, 5, 9, 20, 41, 65];
    const hearts = [0, 3, 17, 59];
    const old = {
      version: 1,
      seeds,
      hearts,
      sites: ['wind'],
      finale: false,
      position: [1, 2, 3, 0],
    };
    storage.data.set('solarpunk-city', JSON.stringify(old));
    const progress = new Progress(goals);
    expect(progress.load(storage)).toBe(true);
    expect([progress.seeds.size, progress.hearts.size, progress.sites.size]).toEqual([6, 4, 1]);
    // Whoever has played before keeps bicycle and glider. A house may stand at the old position.
    expect([...progress.gear]).toEqual(['bicycle', 'glider']);
    expect(progress.position).toBeNull();
    const [x, z] = FIRST_CITY.hearts.slice(17 * 2, 17 * 2 + 2) as [number, number];
    const near = [...progress.hearts].map((id) => goals.hearts[id]!);
    expect(Math.min(...near.map((heart) => Math.hypot(heart.x - x, heart.z - z)))).toBeLessThan(90);
    // From now on the places are stored.
    progress.save(storage);
    const next = new Progress(goals);
    next.load(storage);
    expect(next.seeds).toEqual(progress.seeds);
    expect(next.hearts).toEqual(progress.hearts);
  });

  it('gives every old place exactly one new one', () => {
    for (const kind of ['seeds', 'hearts'] as const) {
      const ids = follow(pointsOf(FIRST_CITY[kind]), goals[kind]);
      expect(new Set(ids).size).toBe(Math.min(FIRST_CITY[kind].length / 2, goals[kind].length));
    }
  });

  it('ignores broken saves', () => {
    const storage = memory();
    for (const broken of [
      '{',
      '[]',
      '{"version":99}',
      '{"version":1,"seeds":"x","hearts":[-1,1e9]}',
      '{"version":2,"places":{"seeds":[1],"hearts":[null,3]}}',
      '{"version":1,"puzzles":{"solar":[9,0,0,0],"clamps":"x","vine":-1}}',
    ]) {
      storage.data.set('solarpunk-city', broken);
      const progress = new Progress(goals);
      progress.load(storage);
      expect(progress.seeds.size + progress.hearts.size + progress.sites.size).toBe(0);
      expect(progress.puzzles).toBe(undefined);
    }
  });
});
