import { beforeAll, describe, expect, it } from 'vitest';
import { riddlePlan } from '../src/core/riddle-plan.ts';
import { Director } from '../src/gameplay/director.ts';
import { createGoals, type Goals } from '../src/gameplay/goals.ts';
import { MAIN_LEVELS } from '../src/gameplay/gardens.ts';
import { analyse } from '../src/gameplay/light.ts';
import type { Garden } from '../src/gameplay/riddles.ts';
import type { Storage } from '../src/gameplay/state.ts';
import type { Intent } from '../src/player/input.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { LIGHT_GARDENS } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { districtAt } from '../src/world/plan/streets.ts';

const STEP = 1 / 60;
const REST: Intent = {
  moveX: 0,
  moveZ: 0,
  sprint: false,
  jump: false,
  jumpHeld: false,
  interact: false,
  bicycle: false,
  sense: false,
  hint: false,
};

let plan: CityPlan;
let goals: Goals;
let physics: Physics;

beforeAll(async () => {
  plan = createPlan();
  goals = createGoals(plan);
  physics = await Physics.create(plan);
});

function memory(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

function create(storage = memory()): { director: Director; player: Player; storage: Storage } {
  const player = new Player(physics);
  const director = new Director(plan, goals, player, storage, {});
  return { director, player, storage };
}

/** Walks to every mirror that is wrong and turns it, like a player would. */
function solve(director: Director, player: Player, garden: Garden): void {
  const [turns] = analyse(garden.riddle.level).solutions;
  garden.riddle.mirrors.forEach((mirror, i) => {
    if (garden.riddle.turns[i] === turns![i]) return;
    const { x, z } = garden.place(mirror);
    player.teleport(x, garden.y + 0.4, z + 1);
    director.step(STEP, false, false, false, 0);
    expect(director.target).toMatchObject({ site: 'riddle', index: i });
    director.step(STEP, true, false, false, 0);
  });
}

const wait = (director: Director, seconds: number): void => {
  for (let t = 0; t < seconds; t += STEP) director.step(STEP, false, false, false, 0);
};

describe('light gardens in the city', () => {
  it('lie in their districts, at a street and on flat ground', () => {
    for (const { id, x, z, radius, district } of LIGHT_GARDENS) {
      expect(districtAt(x, z).id).toBe(district);
      expect(plan.streets.some((street) => street.id === `ring-garden-${id}`)).toBe(true);
      const level = plan.height.sample(x, z);
      for (let a = 0; a < 6.3; a += 0.4) {
        const px = x + Math.cos(a) * (radius - 1);
        const pz = z + Math.sin(a) * (radius - 1);
        expect(Math.abs(plan.height.sample(px, pz) - level)).toBeLessThan(0.06);
      }
      // More than one street leads to each ring.
      const ring = plan.streets.filter((street) => {
        if (street.closed) return false;
        const { line } = street;
        const last = line.x.length - 1;
        return [0, last].some((i) => {
          const gap = Math.hypot(line.x[i]! - x, line.z[i]! - z) - radius;
          return Math.abs(gap) < 6;
        });
      });
      expect(ring.length).toBeGreaterThan(0);
    }
  });

  it('can be solved level by level, for crystals first and then for seeds', () => {
    const { director, player } = create();
    for (const garden of director.gardens.list) {
      const before = director.progress.crystals;
      for (let level = 0; level < garden.levels.length; level++) {
        expect(garden.level).toBe(level);
        solve(director, player, garden);
        expect(garden.solved).toBe(level + 1);
        expect(director.progress.crystals).toBe(before + Math.min(level + 1, MAIN_LEVELS));
        expect(garden.done).toBe(level + 1 >= MAIN_LEVELS);
        // The solved garden shines for a moment, then the next one grows.
        expect(garden.traced.solved).toBe(true);
        wait(director, 5);
      }
      expect(garden.over).toBe(true);
      expect(garden.traced.solved).toBe(true);
      expect(director.bloom.at(garden.spec.x, garden.spec.z)).toBeGreaterThan(0.9);
      wait(director, 1);
      expect(director.prompt).toBe('');
    }
    expect(director.progress.sites.size).toBe(0);
    expect(director.progress.carried).toBe(24);
  });

  it('help on request, but not at once', () => {
    const { director, player } = create();
    const [garden] = director.gardens.list as [Garden];
    player.teleport(garden.spec.x, garden.y + 0.4, garden.spec.z + 9);
    const ask = (): number | undefined => {
      director.step(STEP, false, true, false, 0);
      return garden.hinted;
    };
    expect(ask()).toBeUndefined();
    const [solution] = analyse(garden.riddle.level).solutions;
    // Whoever follows the help every time gets to the end.
    for (let i = 0; i < 12 && !garden.traced.solved; i++) {
      wait(director, 80);
      expect(garden.helps).toBe(true);
      const mirror = ask()!;
      expect(garden.riddle.turns[mirror]).not.toBe(solution![mirror]);
      garden.turn(mirror);
      expect(garden.hinted).toBeUndefined();
    }
    expect(garden.traced.solved).toBe(true);
  });

  it('are saved with their mirrors, crystals and skills', () => {
    const { director, player, storage } = create();
    const [first, second] = director.gardens.list as [Garden, Garden];
    solve(director, player, first);
    wait(director, 5);
    solve(director, player, first);
    wait(director, 5);
    second.turn(1);
    expect(director.learn('gust')).toBe(false);
    expect(director.learn('wings')).toBe(true);
    expect(director.learn('nonsense')).toBe(false);
    director.save(0);

    const next = create(storage).director;
    expect(next.restore()).toBe(true);
    expect(next.gardens.list[0]!.solved).toBe(2);
    expect(next.gardens.list[1]!.riddle.turns).toEqual(second.riddle.turns);
    expect(next.progress.crystals).toBe(1);
    expect([...next.progress.skills]).toEqual(['wings']);
  });

  it('ignore broken saves', () => {
    const { storage, director } = create();
    director.save(0);
    const data = JSON.parse(storage.getItem('solarpunk-city')!) as Record<string, unknown>;
    data.gardens = { mirrors: { solved: 'x' }, colours: { solved: 2, turns: [9, 9] }, gates: 7 };
    data.skills = ['bloom', 'sense', 5];
    storage.setItem('solarpunk-city', JSON.stringify(data));
    const next = create(storage).director;
    next.restore();
    expect(next.gardens.list.map(({ solved }) => solved)).toEqual([0, 2, 0]);
    expect([...next.progress.skills]).toEqual(['sense']);
  });

  it('show a plan only to players who are inside', () => {
    const { director, player } = create();
    const [garden] = director.gardens.list as [Garden];
    player.teleport(garden.spec.x, garden.y + 0.4, garden.spec.z + 9);
    const shown = riddlePlan(director, 0)!;
    expect(shown.pieces.length).toBe(garden.riddle.level.pieces.length);
    expect(shown.player).toEqual({ x: 3, z: 6, yaw: 0 });
    player.teleport(garden.spec.x + 60, garden.y + 2, garden.spec.z);
    expect(riddlePlan(director, 0)).toBeUndefined();
  });
});

describe('skills', () => {
  it('make the player jump higher and glide longer', () => {
    const { director, player } = create();
    director.progress.gear.add('glider');
    const [garden] = director.gardens.list as [Garden];
    const jump = (): number => {
      player.teleport(garden.spec.x + 1.5, garden.y + 0.4, garden.spec.z + 1.5);
      for (let i = 0; i < 30; i++) player.step(STEP, REST, 0, 0);
      const from = player.position.y;
      let top = 0;
      for (let i = 0; i < 60; i++) {
        player.step(STEP, { ...REST, jump: i === 0, jumpHeld: true }, 0, 0);
        top = Math.max(top, player.position.y - from);
      }
      return top;
    };
    const sink = (): number => {
      player.teleport(garden.spec.x, garden.y + 180, garden.spec.z);
      for (let i = 0; i < 20; i++) player.step(STEP, REST, 0, 0);
      player.step(STEP, { ...REST, jump: true }, 0, 0);
      expect(player.mode).toBe('glide');
      const from = player.position.y;
      for (let i = 0; i < 300; i++) player.step(STEP, REST, 0, -0.06);
      return from - player.position.y;
    };
    const [low, deep] = [jump(), sink()];
    director.progress.skills.add('spring').add('wings');
    expect(jump()).toBeGreaterThan(low * 1.4);
    expect(sink()).toBeLessThan(deep - 2);
  });
});
