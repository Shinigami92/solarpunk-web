import { beforeAll, describe, expect, it } from 'vitest';
import { Director } from '../src/gameplay/director.ts';
import { createGoals, type Goals } from '../src/gameplay/goals.ts';
import { LightChain } from '../src/gameplay/puzzles.ts';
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

function setup(storage?: Storage) {
  const log: string[] = [];
  const player = new Player(physics);
  const director = new Director(plan, goals, player, storage, {
    seed: ({ id }) => log.push(`seed ${id}`),
    heart: ({ id }) => log.push(`heart ${id}`),
    solved: (site, ability) => log.push(`solved ${site} ${ability}`),
    needSeed: () => log.push('need seed'),
    finale: () => log.push('finale'),
  });
  const at = (place: { x: number; y: number; z: number }, use = false): void => {
    player.position.x = place.x;
    player.position.y = place.y;
    player.position.z = place.z;
    director.step(1 / 60, use, false, false, 0);
  };
  return { log, player, director, at };
}

/** Uses the controls of a site like a player who knows the solution. */
/** The seven pours that share the water evenly, from basin to basin. */
const POURS = [
  [0, 1],
  [1, 2],
  [2, 0],
  [1, 2],
  [0, 1],
  [1, 2],
  [2, 0],
] as const;

function solveSites({ director, at }: ReturnType<typeof setup>): void {
  const press = (id: string): void =>
    at(
      director.controls.find((c) => c.id === id)!,
      true,
    );
  outer: for (let code = 0; code < 8 ** 4; code++) {
    const puzzle = new LightChain();
    const turns = [0, 1, 2, 3].map((i) => Math.floor(code / 8 ** i) % 8);
    turns.forEach((turn, i) => (puzzle.mirrors[i]!.turn = turn));
    if (!puzzle.trace().solved) continue;
    // Each mirror also turns the one before it, so the last one comes first.
    for (const [i, turn] of [...turns.entries()].toReversed()) {
      while (director.solar.mirrors[i]!.turn !== turn) {
        press(`solar-${i}`);
        if (director.progress.sites.has('solar')) break outer;
      }
    }
    break;
  }
  for (const winch of [0, 0, 1, 1, 1, 2]) press(`wind-${winch}`);
  for (const pour of POURS) for (const basin of pour) press(`water-${basin}`);
  for (const track of [0, 3, 0, 1, 3, 0, 3, 0, 1, 3, 2, 3, 0, 3, 0, 3]) press(`tram-${track}`);
  for (const blossom of goals.vine) at(blossom);
}

describe('director', () => {
  it('lets the wind at the turbine carry the glider up, before any site is restored', () => {
    const { x, z } = SITES.find(({ id }) => id === 'wind')!;
    const ground = plan.height.sample(x, z);
    /** Highest point of a flight along the wind, `aside` metres away from the mast. */
    const flight = (aside: number): number => {
      const { player, director } = setup();
      const [c, s] = [0.86, 0.51];
      const from = { x: x - c * 33 - s * aside, z: z - s * 33 + c * aside };
      const yaw = Math.atan2(-c, -s);
      director.progress.gear.add('glider');
      player.teleport(from.x, plan.height.sample(from.x, from.z) + 0.1, from.z);
      let top = -Infinity;
      for (let i = 0; i < 60 * 6; i++) {
        const jump = i === 30 || i === 50;
        const intent = {
          moveX: 0,
          moveZ: 1,
          sprint: false,
          jumpHeld: true,
          jump,
          interact: false,
          bicycle: false,
          sense: false,
          hint: false,
        };
        player.step(1 / 60, intent, yaw, 0.05);
        director.step(1 / 60, false, false, false, yaw);
        top = Math.max(top, player.position.y - ground);
      }
      return top;
    };
    expect(flight(5)).toBeGreaterThan(14);
    expect(flight(40)).toBeLessThan(8);
  });

  it('collects a seed by touch and plants it with a wave', () => {
    const game = setup();
    const heart = goals.hearts[0]!;
    game.at(heart, true);
    expect(game.log).toContain('need seed');
    game.at(goals.seeds[0]!);
    game.at(heart, true);
    expect(game.log).toEqual(expect.arrayContaining(['seed 0', 'heart 0']));
    expect(game.director.bloom.at(heart.x, heart.z)).toBeLessThan(0.9);
    for (let i = 0; i < 300; i++) game.director.bloom.update(1 / 60);
    expect(game.director.bloom.at(heart.x, heart.z)).toBeGreaterThan(0.95);
    expect(game.director.bloom.at(heart.x + 200, heart.z)).toBe(0);
  });

  it('can be played to the finale', () => {
    const game = setup();
    solveSites(game);
    expect([...game.director.progress.sites].toSorted()).toEqual(
      SITES.map(({ id }) => id).toSorted(),
    );
    expect(game.log.at(-1)).toBe('finale');
    expect(game.log.filter((entry) => entry === 'finale')).toHaveLength(1);
  });

  it('restores solved sites after a reload', () => {
    const data = new Map<string, string>();
    const storage: Storage = {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
      removeItem: (key) => void data.delete(key),
    };
    solveSites(setup(storage));
    const { director } = setup(storage);
    expect(director.restore()).toBe(true);
    expect(director.progress.finale).toBe(true);
    expect(director.solar.trace().solved).toBe(true);
    expect(director.wind.solved).toBe(true);
    expect(director.water.solved).toBe(true);
    expect(director.tram.solved).toBe(true);
    expect(director.vine.solved).toBe(true);
    expect(director.bloom.at(700, 700)).toBeGreaterThan(0.9);
  });

  it('offers the wheel that the player looks at, not the nearest one', () => {
    const { director, player } = setup();
    const wheels = director.controls.filter(({ site }) => site === 'water');
    const middle = {
      x: wheels.reduce((sum, { x }) => sum + x, 0) / 3,
      z: wheels.reduce((sum, { z }) => sum + z, 0) / 3,
    };
    for (const wheel of wheels) {
      const other = wheels[(wheel.index + 1) % 3]!;
      // A bit closer to another wheel
      player.position.x = middle.x + (other.x - middle.x) * 0.2;
      player.position.z = middle.z + (other.z - middle.z) * 0.2;
      player.position.y = wheel.y;
      const { x, z } = player.position;
      director.step(1 / 60, false, false, false, Math.atan2(x - wheel.x, z - wheel.z));
      expect(director.target).toBe(wheel);
    }
  });

  it('resumes puzzles that were begun', () => {
    const data = new Map<string, string>();
    const storage: Storage = {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
      removeItem: (key) => void data.delete(key),
    };
    const { director, at } = setup(storage);
    for (const id of ['wind-0', 'wind-2', 'solar-1', 'water-0', 'water-1', 'tram-0']) {
      at(
        director.controls.find((c) => c.id === id)!,
        true,
      );
    }
    for (const blossom of goals.vine.slice(0, 4)) at(blossom);
    const next = setup(storage);
    next.director.restore();
    expect(next.director.wind.rings).toEqual([4, 1, 2]);
    expect(next.director.solar.mirrors[1]!.turn).toBe(director.solar.mirrors[1]!.turn);
    expect(next.director.water.levels).toEqual([3, 5, 0]);
    // The blossom wagon stands on the turntable.
    expect(next.director.tram.tracks).toEqual([[0], [], [1], [2]]);
    expect(next.director.tram.table).toBe(3);
    expect(next.director.vine.reached).toBe(4);
    for (const blossom of goals.vine.slice(4)) next.at(blossom);
    expect(next.log).toContain('solved garden vines');
  });

  it('leads from blossom to blossom while the vine grows', () => {
    const { director, at } = setup();
    for (const [i, blossom] of goals.vine.slice(0, -1).entries()) {
      at(blossom);
      const next = goals.vine[i + 1]!;
      const hint = director.hints().find(({ kind }) => kind === 'garden')!;
      expect([hint.x, hint.z]).toEqual([next.x, next.z]);
    }
  });

  it('always has a goal for the compass', () => {
    const { director } = setup();
    const kinds = (): string[] => director.hints().map(({ kind }) => kind);
    const sites = new Set(['solar', 'wind', 'garden', 'water', 'tram']);
    expect(kinds()).toContain('seed');
    // Two at first, and all that are left for somebody who knows them.
    expect(kinds().filter((kind) => sites.has(kind))).toHaveLength(2);
    director.progress.sites.add('tram');
    expect(kinds()).toEqual(expect.arrayContaining(['solar', 'wind', 'garden', 'water']));
  });

  it('lets the player climb blooming walls after the garden is restored', () => {
    const { player, director } = setup();
    const lot = plan.lots.find(
      ({ floors, roof, x, z }) =>
        roof !== 'tower' && floors === 3 && Math.hypot(x, z) > 150 && Math.hypot(x, z) < 700,
    )!;
    const cos = Math.cos(lot.facing);
    const sin = Math.sin(lot.facing);
    const x = lot.x + cos * (lot.depth / 2 + 0.6);
    const z = lot.z + sin * (lot.depth / 2 + 0.6);
    const yaw = Math.atan2(cos, sin);
    const climb = (): number => {
      player.teleport(x, plan.height.sample(x, z) + 0.1, z);
      const intent = {
        moveX: 0,
        moveZ: 1,
        sprint: false,
        jump: false,
        jumpHeld: false,
        bicycle: false,
        interact: false,
        sense: false,
        hint: false,
      };
      for (let i = 0; i < 300; i++) player.step(1 / 60, intent, yaw, 0);
      return player.position.y;
    };
    expect(climb()).toBeLessThan(lot.y + 3);
    director.progress.sites.add('garden');
    expect(climb()).toBeLessThan(lot.y + 3);
    director.bloom.add(x, z, 60, 0);
    expect(climb()).toBeGreaterThan(lot.y + lot.floors * 3.4 - 0.2);
  });
});
