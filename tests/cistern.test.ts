import { beforeAll, describe, expect, it } from 'vitest';
import { Cistern } from '../src/gameplay/cistern.ts';
import { createGoals } from '../src/gameplay/goals.ts';
import { Progress, type Storage } from '../src/gameplay/state.ts';
import { LETTERS } from '../src/gameplay/story.ts';
import type { Intent } from '../src/player/input.ts';
import { addLiftHead } from '../src/player/lift-head.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { createHallData } from '../src/world/cistern/data.ts';
import { buildHead } from '../src/world/cistern/head.ts';
import { buildCollars, buildStones, ringHeights } from '../src/world/cistern/heart.ts';
import {
  BAY,
  COLUMNS,
  DEPTH,
  floorAt,
  HALF,
  hallOrigin,
  LIFT,
  LIFT_HEAD,
  PLINTH,
  STEPS,
  STONE_SPOTS,
  TOP,
} from '../src/world/cistern/layout.ts';
import { CHANNELS, Choir, STONES } from '../src/world/cistern/stones.ts';
import { BODY, ceilingAt, hallRay, OBSTACLES, standAt, walk } from '../src/world/cistern/walk.ts';
import { SITES } from '../src/world/plan/layout.ts';
import { createPlan } from '../src/world/plan/plan.ts';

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
  hint: false,
};
const PRESS = { ...IDLE, interact: true };
const FORWARD = { ...IDLE, moveZ: 1 };
/** Looks along +x, from the lift to the pictures. */
const EAST = -Math.PI / 2;

const names = (path: readonly number[]): string => path.map((i) => STONES[i]!.name).join(' ');
const choirOf = (state: string): Choir => {
  const choir = new Choir();
  if (state) {
    const [last, ...left] = state.split(',').map(Number);
    choir.last = last;
    left.forEach((n, i) => (choir.left[i] = n));
  }
  return choir;
};

/** Every state that can be reached, what follows from it, and all solutions of the least length. */
function explore(): { next: Map<string, Set<string>>; best: string[] } {
  const next = new Map<string, Set<string>>();
  let best: string[] = [];
  let level = new Map<string, number[][]>([['', [[]]]]);
  while (level.size > 0) {
    // A state of this level keeps all ways that lead to it, so no second solution is lost.
    const later = new Map<string, number[][]>();
    const won: string[] = [];
    for (const [state, paths] of level) {
      const after = new Set<string>();
      next.set(state, after);
      for (let i = 0; i < STONES.length; i++) {
        const choir = choirOf(state);
        if (choir.touch(i) !== 'sings') continue;
        const longer = paths.map((path) => path.concat(i));
        const key = choir.solved ? 'solved' : choir.save().join();
        after.add(key);
        if (choir.solved) won.push(...longer.map(names));
        else later.set(key, [...(later.get(key) ?? []), ...longer]);
      }
    }
    if (best.length === 0) best = won;
    for (const key of later.keys()) if (next.has(key)) later.delete(key);
    level = later;
  }
  return { next, best };
}

describe('the singing stones', () => {
  const { next, best } = explore();

  it('need ten touches at least, and only one order is that short', () => {
    expect(best).toEqual(['blue green white rose white green violet green white turquoise']);
    expect(best[0]!.split(' ')).toHaveLength(10);
  });

  it('can be solved from every state, without the bud', () => {
    const good = new Set(['solved']);
    for (let grown = true; grown;) {
      grown = false;
      for (const [state, after] of next)
        if (!good.has(state) && [...after].some((one) => good.has(one))) {
          good.add(state);
          grown = true;
        }
    }
    expect(next.size).toBeGreaterThan(300);
    expect([...next.keys()].filter((state) => !good.has(state))).toEqual([]);
  });

  it('are not solved by going around', () => {
    for (const order of [
      [0, 1, 2, 3, 4, 5],
      [1, 0, 2, 3, 4, 5],
      [1, 2, 0, 2, 3, 4, 5],
    ]) {
      const choir = new Choir();
      for (const i of order) choir.touch(i);
      expect(choir.solved).toBe(false);
    }
  });

  it('only hear their neighbours, and nothing changes after a mute touch', () => {
    const choir = new Choir();
    expect(choir.touch(1)).toBe('sings');
    const before = choir.save();
    expect(choir.touch(4)).toBe('mute');
    expect(choir.touch(1)).toBe('mute');
    expect(choir.save()).toEqual(before);
    expect(choir.touch(2)).toBe('sings');
    expect(choir.left[1]).toBe(9);
    expect(choir.tries).toBe(2);
    for (const [a, b] of CHANNELS) {
      expect(Choir.neighbours(a)).toContain(b);
      expect(Choir.neighbours(b)).toContain(a);
    }
  });

  it('fall silent at the bud and may begin anywhere again', () => {
    const choir = new Choir();
    choir.touch(1);
    choir.touch(2);
    choir.hush();
    expect(choir.silent).toBe(true);
    expect(STONES.every((_, i) => choir.answers(i))).toBe(true);
    expect(choir.tries).toBe(2);
  });

  it('are saved, and nonsense is not loaded', () => {
    const choir = new Choir();
    for (const i of [1, 2, 3, 4]) choir.touch(i);
    const copy = new Choir();
    copy.load(JSON.parse(JSON.stringify(choir.save())));
    expect(copy.save()).toEqual(choir.save());
    for (const nonsense of [
      undefined,
      'x',
      [],
      [1, 2],
      [9, 0, 0, 0, 0, 0, 0],
      [1, 0, 99, 0, 0, 0, 0],
      [1, 0, 3, 0, 0, 0, 0],
      [1, 0, 10, 0.5, 0, 0, 0],
    ]) {
      const other = new Choir();
      other.load(nonsense);
      expect(other.silent).toBe(true);
      expect(other.last).toBeUndefined();
    }
  });
});

describe('the stones as one sees them', () => {
  const stones = buildStones();
  const collars = buildCollars();
  /** Vertices that belong to a stone, as distance from its middle and height. */
  const around = (mesh: typeof stones, k: number): { far: number; y: number; i: number }[] => {
    const { x, z } = STONE_SPOTS[k]!;
    return Array.from({ length: mesh.position.length / 3 }, (_, i) => ({
      far: Math.hypot(mesh.position[i * 3]! - x, mesh.position[i * 3 + 2]! - z),
      y: mesh.position[i * 3 + 1]!,
      i,
    })).filter(({ far }) => far < 1);
  };

  it('have as many gold rings and parts of light as touches that they ring for', () => {
    STONES.forEach(({ rings }, k) => {
      const heights = ringHeights(rings);
      expect(heights).toHaveLength(rings);
      const gold = around(collars, k);
      const widest = Math.max(...gold.map(({ far }) => far));
      const bands = new Set(
        gold
          .filter(({ far }) => far > widest - 0.005)
          .map(({ y }) => heights.findIndex((height) => Math.abs(height - y) < 0.03)),
      );
      expect([...bands].toSorted((a, b) => a - b)).toEqual(heights.map((_, j) => j));

      const glass = around(stones, k).filter(({ i }) => stones.surface[i * 4 + 2]! < 0.5);
      const parts = new Set(glass.map(({ i }) => stones.surface[i * 4 + 1]!));
      expect(parts.size).toBe(rings);
      // Glass above the last ring would be counted as one more part.
      expect(Math.max(...glass.map(({ y }) => y))).toBeLessThan(heights.at(-1)! + 0.03);
    });
  });

  it('are not hidden by the small crystals at their feet', () => {
    STONES.forEach(({ rings }, k) => {
      const small = around(stones, k).filter(({ i }) => stones.surface[i * 4 + 2]! > 0.5);
      expect(small.length).toBeGreaterThan(0);
      expect(Math.max(...small.map(({ y }) => y))).toBeLessThan(ringHeights(rings)[0]!);
    });
  });
});

describe('the hall', () => {
  /** Walks through the hall like a player and tells how far they get. */
  const go = (x: number, z: number, dx: number, dz: number, steps = 600) => {
    const feet = { x, y: standAt(x, z), z };
    for (let i = 0; i < steps; i++) {
      const spot = walk(feet, dx, dz);
      feet.x = spot.x;
      feet.z = spot.z;
      feet.y = standAt(feet.x, feet.z);
    }
    return feet;
  };

  it('lets nobody into a column, a stone or a wall', () => {
    let out = 0;
    let gap = Infinity;
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      const feet = { x: LIFT.x + 3, y: 0, z: 0 };
      for (let i = 0; i < 900; i++) {
        // Turns slowly, so that the way leads along many edges.
        const turn = a + i * 0.004;
        const spot = walk(feet, Math.cos(turn) * 0.12, Math.sin(turn) * 0.12);
        feet.x = spot.x;
        feet.z = spot.z;
        feet.y = standAt(feet.x, feet.z);
        out = Math.max(out, Math.abs(feet.x), Math.abs(feet.z));
        for (const { x, z, r } of OBSTACLES)
          gap = Math.min(gap, Math.hypot(x - feet.x, z - feet.z) - r);
      }
    }
    expect(out).toBeLessThan(HALF - BODY);
    expect(gap).toBeGreaterThan(BODY - 0.06);
  });

  it('has a free way from the lift to every stone and to the pictures', () => {
    const cell = 0.25;
    const seen = new Set<string>();
    const queue = [[Math.round(LIFT.x / cell), 0]] as [number, number][];
    seen.add(queue[0]!.join());
    while (queue.length > 0) {
      const [i, k] = queue.pop()!;
      const y = standAt(i * cell, k * cell);
      for (const [di, dk] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const key = `${i + di},${k + dk}`;
        if (seen.has(key)) continue;
        const goal = { x: (i + di) * cell, z: (k + dk) * cell };
        const spot = walk({ x: i * cell, y, z: k * cell }, di * cell, dk * cell);
        if (Math.hypot(spot.x - goal.x, spot.z - goal.z) > 0.01) continue;
        seen.add(key);
        queue.push([i + di, k + dk]);
      }
    }
    const reached = (x: number, z: number, r: number): boolean =>
      [...seen].some((key) => {
        const [i, k] = key.split(',').map(Number) as [number, number];
        return Math.hypot(i * cell - x, k * cell - z) < r;
      });
    for (const { x, z } of STONE_SPOTS) expect(reached(x, z, 1.4)).toBe(true);
    for (const { x, z, r } of STEPS) expect(reached(x, z, r)).toBe(true);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) expect(reached(x * (HALF - 1.5), z * (HALF - 1.5), 0.5)).toBe(true);
    expect(reached(HALF - 1.5, 0, 0.5)).toBe(true);
  });

  it('is entered through the door of the lift only', () => {
    expect(go(LIFT.x, 0, 0.05, 0, 60).x).toBeGreaterThan(LIFT.x + 2.5);
    expect(go(LIFT.x, 0, -0.05, 0).x).toBeGreaterThan(LIFT.x - LIFT.radius);
    expect(Math.abs(go(LIFT.x, 0, 0, 0.05).z)).toBeLessThan(LIFT.radius);
  });

  it('has the steps, the stones and the stepping stones at a height one can climb', () => {
    expect(floorAt(8.8, 0)).toBeCloseTo(TOP / 2);
    for (const { x, z } of STONE_SPOTS) expect(floorAt(x, z)).toBe(TOP);
    for (const { x, z, r } of STEPS)
      for (const column of COLUMNS)
        expect(Math.hypot(column.x - x, column.z - z)).toBeGreaterThan(PLINTH + r * 0.5);
  });

  it('keeps the free camera inside', () => {
    const from = { x: LIFT.x + 3, y: 1.6, z: 0 };
    expect(hallRay(from, { x: -1, y: 0, z: 0 }, 60)).toBeLessThan(7);
    expect(hallRay(from, { x: 0, y: 1, z: 0 }, 60)!).toBeLessThan(ceilingAt(from.x, 0));
    const column = COLUMNS.find(({ x, z }) => x < -BAY * 2 && z > BAY)!;
    const beside = { x: column.x - 2, y: 2, z: column.z };
    expect(hallRay(beside, { x: 1, y: 0, z: 0 }, 20)).toBeLessThan(2);
  });

  it('is a solid mesh without broken numbers', () => {
    const { parts } = createHallData();
    let triangles = 0;
    for (const mesh of [...Object.values(parts), buildHead(true), buildHead(false)]) {
      expect(mesh.index.length).toBeGreaterThan(0);
      expect(mesh.position.every(Number.isFinite)).toBe(true);
      expect(mesh.normal.every(Number.isFinite)).toBe(true);
      expect(Math.max(...sample(mesh.index))).toBeLessThan(mesh.position.length / 3);
      triangles += mesh.index.length / 3;
    }
    expect(triangles).toBeLessThan(1_500_000);
  });
});

const sample = (list: ArrayLike<number>): number[] =>
  Array.from({ length: 4000 }, (_, i) => list[Math.floor((i / 4000) * list.length)]!);

describe('a visit to the cistern', () => {
  let physics: Physics;
  let ground = 0;

  beforeAll(async () => {
    const plan = createPlan();
    const site = SITES.find(({ id }) => id === 'water')!;
    ground = plan.height.sample(site.x, site.z);
    physics = await Physics.create(plan);
    addLiftHead(physics, ground);
  });

  /** The part of the game that belongs to a visit, without a picture. */
  class World {
    readonly player = new Player(physics);
    readonly heard: string[] = [];
    readonly cistern: Cistern;
    open = true;
    yaw = EAST;

    constructor() {
      this.cistern = new Cistern(
        ground,
        this.player,
        () => this.open,
        (x, z) => physics.surround(x, z),
        {
          lift: (down) => this.heard.push(down ? 'down' : 'up'),
          arrive: (down) => this.heard.push(down ? 'below' : 'above'),
          touch: (_, result) => this.heard.push(result),
          solved: () => this.heard.push('solved'),
          splash: () => this.heard.push('splash'),
        },
      );
      const { cistern } = this;
      cistern.ready = true;
      this.player.cabin = {
        get inside() {
          return cistern.inside;
        },
        step: (delta, intent, yaw) => cistern.step(delta, intent, yaw),
      };
      this.at(1.9);
    }

    /** Stands at a distance in front of the door in the city. */
    at(out: number): void {
      this.player.teleport(LIFT_HEAD.x + out, hallOrigin(ground).y + DEPTH + 0.06, LIFT_HEAD.z);
      this.run(0.3);
    }

    run(seconds: number, intent: Intent = IDLE): void {
      const steps = Math.max(1, Math.round(seconds / STEP));
      for (let i = 0; i < steps; i++) {
        this.cistern.update();
        this.player.step(STEP, intent, this.yaw, 0);
      }
      this.cistern.update();
    }

    press(): void {
      this.run(STEP, PRESS);
    }

    /** Walks up to a stone and touches it. */
    touch(stone: number): void {
      const { x, z } = STONE_SPOTS[stone]!;
      const l = Math.hypot(x, z);
      this.cistern.visit(x * (1 + 1.3 / l), z * (1 + 1.3 / l));
      this.yaw = Math.atan2(x, z);
      this.run(0.1);
      this.press();
    }
  }

  it('tells what the lift needs before the channel runs', () => {
    const world = new World();
    world.open = false;
    world.run(0.1);
    expect(world.cistern.prompt).toMatch(/channel/);
    expect(world.cistern.usable).toBe(false);
    world.press();
    expect(world.cistern.place).toBe('above');
    expect(world.cistern.wanted).toBe(false);
    world.open = true;
    world.cistern.ready = false;
    world.run(0.1);
    expect(world.cistern.wanted).toBe(true);
    expect(world.cistern.usable).toBe(false);
    world.at(9);
    expect(world.cistern.prompt).toBe('');
  });

  it('rides down and up again, and stands on both floors', () => {
    const world = new World();
    const { cistern, player } = world;
    expect(cistern.usable).toBe(true);
    world.press();
    expect(cistern.place).toBe('down');
    let lowest = Infinity;
    let brightest = 0;
    for (let i = 0; i < 14 * 60; i++) {
      world.run(STEP);
      const { y } = player.position;
      expect(y).toBeLessThan(Math.min(lowest, 1e9) + 1e-6);
      lowest = y;
      // The city is dark before the eyes are below the ground.
      if (!cistern.deep && DEPTH - cistern.lift > 1.5)
        brightest = Math.max(brightest, cistern.exposure);
    }
    expect(brightest).toBeLessThan(0.01);
    expect(cistern.place).toBe('below');
    expect(player.position.y).toBeCloseTo(cistern.origin.y);
    expect(player.safe.y).toBeGreaterThan(ground);
    world.run(1.5, FORWARD);
    expect(cistern.feet.x).toBeGreaterThan(LIFT.x + 4);
    world.yaw = -EAST;
    world.run(4, FORWARD);
    expect(cistern.feet.x).toBeGreaterThan(LIFT.x - LIFT.radius);
    expect(cistern.prompt).toMatch(/up/);
    world.press();
    world.run(14);
    expect(cistern.place).toBe('above');
    expect(player.riding).toBe(false);
    expect(player.position.y).toBeCloseTo(cistern.origin.y + DEPTH, 1);
    // The door of the pavilion is free, and its back is not.
    world.yaw = EAST;
    world.run(0.8, FORWARD);
    expect(player.position.x).toBeGreaterThan(LIFT_HEAD.x + 2);
    expect(world.heard).toEqual(['down', 'below', 'up', 'above']);
  });

  it('lets the feet of a player down who calls it in the middle of a jump', () => {
    const world = new World();
    const { cistern, player } = world;
    for (const place of ['down', 'up'] as const) {
      world.run(STEP, { ...IDLE, jump: true, jumpHeld: true });
      world.run(0.1, { ...IDLE, jumpHeld: true });
      let last = player.position.y;
      world.press();
      expect(cistern.place).toBe(place);
      for (let i = 0; i < 60; i++) {
        expect(Math.abs(player.position.y - last)).toBeLessThan(0.12);
        last = player.position.y;
        world.run(STEP);
      }
      world.run(14);
    }
    expect(cistern.place).toBe('above');
  });

  it('has walls around the lift in the city', () => {
    const world = new World();
    for (const [x, z, yaw] of [
      [-4, 0, EAST],
      [0, 4, 0],
      [0, -4, Math.PI],
    ] as const) {
      world.at(1.9);
      const y = hallOrigin(ground).y + DEPTH + 0.06;
      world.player.teleport(LIFT_HEAD.x + x, y, LIFT_HEAD.z + z);
      world.yaw = yaw;
      world.run(0.75, FORWARD);
      const { position } = world.player;
      const far = Math.hypot(position.x - LIFT_HEAD.x, position.z - LIFT_HEAD.z);
      expect(far).toBeGreaterThan(1.7);
      expect(far).toBeLessThan(3.4);
      expect(world.cistern.usable).toBe(false);
    }
  });

  it('is played with the feet, solved and kept', () => {
    const world = new World();
    const { cistern } = world;
    for (const i of [1, 2, 3, 4, 3, 2, 0, 2, 3]) world.touch(i);
    expect(cistern.choir.solved).toBe(false);
    const middle = cistern.save();
    expect(cistern.objective?.stays).toBe(true);
    world.touch(5);
    expect(cistern.choir.solved).toBe(true);
    expect(world.heard.filter((one) => one === 'solved')).toHaveLength(1);
    expect(cistern.save().solved).toBe(true);
    // Nothing can be broken afterwards.
    world.touch(1);
    expect(cistern.prompt).toBe('');
    expect(cistern.choir.solved).toBe(true);

    const again = new World();
    again.cistern.load(middle);
    expect(again.cistern.place).toBe('above');
    again.touch(5);
    expect(again.cistern.choir.solved).toBe(true);
  });

  it('reaches a stone from three metres, and takes the one in view', () => {
    const world = new World();
    const { cistern } = world;
    STONE_SPOTS.forEach(({ x, z }, k) => {
      const l = Math.hypot(x, z);
      for (const far of [1.1, 2.1, 2.9]) {
        cistern.visit(x * (1 + far / l), z * (1 + far / l));
        world.yaw = Math.atan2(x, z);
        world.run(0.05);
        expect(cistern.prompt).toBe(`Touch the ${STONES[k]!.name} stone`);
        world.yaw += Math.PI;
        world.run(0.05);
        expect(cistern.prompt).toBe('');
      }
      cistern.visit(x * (1 + 3.3 / l), z * (1 + 3.3 / l));
      world.yaw = Math.atan2(x, z);
      world.run(0.05);
      expect(cistern.prompt).toBe('');
    });
    // Between two stones the view decides.
    const [a, b] = [STONE_SPOTS[1]!, STONE_SPOTS[2]!];
    const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    for (const [k, { x, z }] of [[1, a] as const, [2, b] as const]) {
      cistern.visit(middle.x, middle.z);
      world.yaw = Math.atan2(middle.x - x, middle.z - z);
      world.run(0.05);
      expect(cistern.prompt).toBe(`Touch the ${STONES[k]!.name} stone`);
    }
  });

  it('tells the goal at once and the rules after the first touch', () => {
    const world = new World();
    const { cistern } = world;
    cistern.visit(-12, 0);
    const help = (): string => `${cistern.objective!.title}. ${cistern.objective!.text}`;
    expect(help()).toMatch(/opens when all six glow at once/);
    world.touch(1);
    expect(cistern.prompt).toMatch(/can sing again/);
    const seen: string[] = [];
    for (let tries = 1; tries <= 120; tries++) {
      cistern.choir.tries = tries;
      // Goal and both rules never leave, and the screen cuts off what is longer.
      expect(help()).toMatch(/All six must glow at once.*costs all others.*channel/);
      expect(cistern.objective!.text.length).toBeLessThan(176);
      const hint = cistern.objective!.text.split('answer next.')[1]!.trim();
      if (hint !== (seen.at(-1)?.split(': ')[1] ?? '')) seen.push(`${tries}: ${hint}`);
    }
    expect(seen.map((line) => Number(line.split(':')[0]))).toEqual([15, 25, 35, 45, 60, 90]);
    expect(seen[0]).toMatch(/more than once/);
  });

  it('spells out a last hint that is right', () => {
    const world = new World();
    world.touch(1);
    world.cistern.choir.tries = 90;
    const order = world.cistern
      .objective!.text.split('answer next. ')[1]!
      .toLowerCase()
      .match(/[a-z]+/g)!
      .map((name) => STONES.findIndex((stone) => stone.name === name));
    const choir = new Choir();
    expect(order.map((i) => choir.touch(i)).every((result) => result === 'sings')).toBe(true);
    expect(choir.solved).toBe(true);
  });

  it('jumps and wades without falling out of the world', () => {
    const world = new World();
    const { cistern } = world;
    cistern.visit(-12, 4);
    expect(cistern.feet.y).toBeLessThan(-0.5);
    world.run(STEP, { ...IDLE, jump: true, jumpHeld: true });
    world.run(0.2, { ...IDLE, jumpHeld: true });
    expect(cistern.feet.y).toBeGreaterThan(-0.2);
    world.run(1.5);
    expect(cistern.feet.y).toBeCloseTo(floorAt(-12, 4));
    expect(world.player.mode).toBe('walk');
    expect(world.heard).toContain('splash');
  });

  it('ends when somebody travels with the map or starts over', () => {
    const world = new World();
    const { cistern, player } = world;
    cistern.visit(3, 12);
    world.run(0.2);
    player.teleport(10, 30, 10);
    cistern.update();
    expect(cistern.inside).toBe(false);
    expect(cistern.exposure).toBe(1);
    expect(player.riding).toBe(false);

    world.touch(1);
    expect(cistern.choir.silent).toBe(false);
    cistern.reset();
    expect(cistern.inside).toBe(false);
    expect(cistern.save()).toEqual({ solved: false, stones: [] });
  });
});

describe('the reward', () => {
  const goals = createGoals(createPlan());
  const box = (): Storage & { data: Map<string, string> } => {
    const data = new Map<string, string>();
    return {
      data,
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
      removeItem: (key) => void data.delete(key),
    };
  };

  it('is three seeds and a letter of Juna', () => {
    const progress = new Progress(goals);
    const before = progress.carried;
    progress.cistern = { solved: true, stones: [] };
    expect(progress.carried).toBe(before + 3);
    expect(LETTERS.filter(({ id }) => id === 'cistern')).toHaveLength(1);
  });

  it('is saved, and older saves still work', () => {
    const storage = box();
    const progress = new Progress(goals);
    progress.cistern = { solved: true, stones: [] };
    expect(progress.save(storage)).toBe(true);
    const later = new Progress(goals);
    expect(later.load(storage)).toBe(true);
    expect(later.cistern.solved).toBe(true);
    const [key, text] = [...storage.data][0]!;
    for (const value of [undefined, null, 7, { solved: 'yes', stones: 'x' }]) {
      storage.data.set(key, JSON.stringify({ ...JSON.parse(text), cistern: value }));
      const old = new Progress(goals);
      expect(old.load(storage)).toBe(true);
      expect(old.cistern).toEqual({ solved: false, stones: [] });
    }
  });
});
