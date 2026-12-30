import { PerspectiveCamera } from 'three/webgpu';
import { beforeEach, describe, expect, it } from 'vitest';
import { FixedStepper } from '../src/core/loop.ts';
import { NO_ROOTS, Roots, rootSeeds, rootsState, type RootsEvents } from '../src/gameplay/roots.ts';
import type { Intent } from '../src/player/input.ts';
import { CameraRig } from '../src/player/camera.ts';
import type { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import {
  GROUNDS,
  ISLAND,
  LAKE,
  LANDING,
  PILLARS,
  RIDE_LENGTH,
  rideAt,
  ROOT,
  SHORE,
  shoreAt,
  STONE,
  TOP,
  wayHeight,
} from '../src/world/roots/layout.ts';
import { ROOT_LEVELS } from '../src/world/roots/levels.ts';
import { solve } from '../src/world/roots/riddle.ts';
import { alongWay, OBSTACLES, Paths } from '../src/world/roots/walk.ts';
import { LIFT_PLATE, TABLE } from '../src/world/towers/hall.ts';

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
const RUN = { ...IDLE, moveZ: 1, sprint: true };
const GROUND = 5;

let player: Player;
let roots: Roots;
let told: string[];
let opened: boolean;

/** Nothing down there needs the walls of the city. */
const physics = new Proxy({}, { get: () => () => undefined }) as Physics;

beforeEach(() => {
  told = [];
  opened = true;
  player = new Player(physics);
  const note =
    (name: keyof RootsEvents) =>
    (...values: unknown[]): void => {
      told.push([name, ...values].join(' '));
    };
  roots = new Roots(
    GROUND,
    player,
    () => opened,
    () => undefined,
    {
      lift: note('lift'),
      arrive: note('arrive'),
      take: note('take'),
      rest: note('rest'),
      cross: note('cross'),
      stuck: note('stuck'),
      solved: note('solved'),
      rise: note('rise'),
      carry: note('carry'),
    },
  );
});

const tick = (intent: Intent = IDLE, yaw = 0): void => {
  roots.step(STEP, intent, yaw);
  roots.update();
};
const wait = (seconds: number): void => {
  for (let t = 0; t < seconds; t += STEP) tick();
};
/** Walks straight to a place. Returns false if something is in the way. */
const go = (x: number, z: number): boolean => {
  for (let i = 0; i < 1500; i++) {
    const { feet } = roots;
    const [dx, dz] = [x - feet.x, z - feet.z];
    if (Math.hypot(dx, dz) < 0.25) {
      wait(0.3);
      return true;
    }
    tick(RUN, Math.atan2(-dx, -dz));
  }
  return false;
};
/** Around the bud in the middle of an island, then over a root to the next one. */
const cross = (from: number, to: number): boolean => {
  const { islands } = roots.paths.ground;
  const [a, b] = [islands[from]!, islands[to]!];
  const [dx, dz] = [(b.x - a.x) / 9, (b.z - a.z) / 9];
  const near = (spot: { x: number; z: number }, sign: number): [number, number] => [
    spot.x + sign * dx * 1.2,
    spot.z + sign * dz * 1.2,
  ];
  // Beside the bud first, if it stands on the way
  const { feet } = roots;
  const side = (feet.x - a.x) * -dz + (feet.z - a.z) * dx >= 0 ? 1 : -1;
  go(a.x - dz * side * 1.1, a.z + dx * side * 1.1);
  return go(...near(a, 1)) && go(...near(b, -1));
};
const play = (): void => {
  const { walk } = roots;
  const { start } = solve(walk)!;
  const spot = roots.paths.ground.islands[start]!;
  roots.visit(spot.x + 1, spot.z);
  tick();
  tick(PRESS);
  while (!walk.solved) {
    const root = walk.level.roots[solve(walk)!.way[0]!]!;
    const { at, way } = walk;
    const before = way.length;
    cross(at!, root.a === at ? root.b : root.a);
    expect(way.length).toBe(before + 1);
  }
};

describe('the root hall', () => {
  it('lies deep below the lily, and its lift stands free in the hall above', () => {
    expect(TOP).toBeGreaterThan(45);
    expect(LIFT_PLATE.r - LIFT_PLATE.radius).toBeGreaterThan(TABLE.r + 0.2);
    const [x, y, z] = rideAt(0);
    expect(Math.hypot(x - LIFT_PLATE.x, y - TOP, z - LIFT_PLATE.z)).toBeLessThan(0.05);
    const end = rideAt(RIDE_LENGTH);
    expect(Math.hypot(end[0] - LANDING.x, end[2] - LANDING.z)).toBeLessThan(0.05);
    // Nothing of the riddle comes close to the plate, not even an arch.
    for (let m = 0; m < RIDE_LENGTH; m += 0.5) {
      const [px, py, pz] = rideAt(m);
      const over = Math.hypot(px, pz) < LAKE - 3;
      expect(over ? py : Infinity).toBeGreaterThan(ROOT.rise + 3.2);
    }
  });

  it('has two jetties in every level, away from the great roots', () => {
    for (const { ways, islands } of GROUNDS) {
      const jetties = ways.filter(({ kind }) => kind === 'jetty');
      expect(jetties).toHaveLength(2);
      expect(new Set(jetties.map(({ a }) => a)).size).toBe(2);
      for (const { a, bx, bz, length } of jetties) {
        expect(length).toBeLessThan(20);
        expect(Math.hypot(bx, bz)).toBeGreaterThan(SHORE.inner);
        for (const { x, z, r } of OBSTACLES)
          expect(Math.hypot(bx - x, bz - z)).toBeGreaterThan(r + 0.5);
        const others = islands.filter((_, i) => i !== a);
        expect(Math.min(...others.map(({ x, z }) => Math.hypot(bx - x, bz - z)))).toBeGreaterThan(
          4,
        );
      }
    }
    expect(PILLARS).toHaveLength(3);
    expect(Math.hypot(STONE.x - LANDING.x, STONE.z - LANDING.z)).toBeGreaterThan(2);
  });

  it('never lets anybody leave the ways', () => {
    GROUNDS.forEach((ground, level) => {
      const paths = new Paths(ground);
      let spot = { x: LANDING.x, z: LANDING.z };
      let turn = level;
      for (let i = 0; i < 4000; i++) {
        turn += Math.sin(i * 0.37 + level) * 0.5;
        spot = paths.walk(spot, Math.cos(turn) * 0.16, Math.sin(turn) * 0.16);
        const { island, way, shore } = paths.where(spot);
        // A little tolerance at the seams between two ways
        const gap = Math.min(
          Math.abs(Math.hypot(spot.x, spot.z) - SHORE.inner),
          ...ground.ways.map((one) => {
            const { s, side } = alongWay(one, spot);
            return Math.max(Math.abs(side) - ROOT.half, -s, s - one.length, 0);
          }),
        );
        expect(island >= 0 || way >= 0 || shore ? 0 : gap).toBeLessThan(0.01);
        expect(Number.isFinite(paths.standAt(spot.x, spot.z))).toBe(true);
      }
    });
  });

  it('has no step on the way that feet can feel', () => {
    for (const ground of GROUNDS) {
      const paths = new Paths(ground);
      for (const way of ground.ways) {
        const heights = Array.from({ length: Math.floor(way.length * 10) }, (_, i) => {
          const t = i / 10 / way.length;
          return paths.standAt(way.ax + (way.bx - way.ax) * t, way.az + (way.bz - way.az) * t);
        });
        const steps = heights.slice(1).map((y, i) => Math.abs(y - heights[i]!));
        expect(Math.max(...steps)).toBeLessThan(0.22);
        expect(wayHeight(way, way.length / 2)).toBeGreaterThan(ISLAND.y);
      }
    }
    expect(shoreAt(LANDING.x, LANDING.z)).toBeGreaterThan(0.3);
  });

  it('lets the player reach every island while the light sleeps', () => {
    for (const ground of GROUNDS) {
      const reached = new Set<number>();
      const { ways, islands } = ground;
      const queue = ways.filter(({ kind }) => kind === 'jetty').map(({ a }) => a);
      while (queue.length > 0) {
        const at = queue.pop()!;
        if (reached.has(at)) continue;
        reached.add(at);
        for (const { a, b, kind } of ways)
          if (kind === 'root' && (a === at || b === at)) queue.push(a + b - at);
      }
      expect(reached.size).toBe(islands.length);
    }
    roots.visit();
    const jetty = roots.paths.ground.ways.find(({ kind }) => kind === 'jetty');
    const angle = Math.atan2(jetty!.bz, jetty!.bx);
    expect(go(Math.cos(angle) * 28, Math.sin(angle) * 28)).toBe(true);
    const island = roots.paths.ground.islands[jetty!.a]!;
    const share = 1.2 / jetty!.length;
    expect(
      go(island.x + (jetty!.bx - island.x) * share, island.z + (jetty!.bz - island.z) * share),
    ).toBe(true);
    expect(roots.prompt).toBe('Take the light here');
  });
});

describe('the lift of the root hall', () => {
  it('waits for the garden on the roofs, goes down and comes back', () => {
    player.teleport(LIFT_PLATE.x, roots.origin.y + TOP, LIFT_PLATE.z);
    opened = false;
    roots.update();
    expect([roots.usable, roots.wanted, roots.prompt === '']).toEqual([false, false, false]);
    expect(roots.step(STEP, PRESS, 0)).toBe(false);
    opened = true;
    roots.update();
    expect([roots.usable, roots.wanted]).toEqual([false, true]);
    roots.ready = true;
    roots.update();
    expect(roots.usable).toBe(true);
    let bright = 1;
    tick(PRESS);
    for (let i = 0; i < 20 * 60 && roots.place !== 'below'; i++) {
      const { deep } = roots;
      tick();
      // The picture changes in the dark.
      expect(deep === roots.deep ? 0 : roots.exposure + bright).toBeLessThan(0.05);
      bright = roots.exposure;
    }
    expect(told).toEqual(['lift true', 'arrive true']);
    expect(player.safe.y).toBeGreaterThan(GROUND - 1);
    wait(0.2);
    expect(roots.usable).toBe(true);
    tick(PRESS);
    wait(16);
    expect(roots.inside).toBe(false);
    expect(told.at(-1)).toBe('arrive false');
    expect(
      Math.hypot(player.position.x - LIFT_PLATE.x, player.position.z - LIFT_PLATE.z),
    ).toBeLessThan(0.1);
  });

  it('moves the plate as softly as the eyes, however long a frame takes', () => {
    roots.visit();
    tick();
    tick(PRESS);
    expect(roots.place).toBe('up');
    player.cabin = roots;
    const camera = new PerspectiveCamera();
    const rig = new CameraRig(camera);
    const stepper = new FixedStepper(STEP, 5);
    const eyes: number[] = [];
    for (let i = 0; roots.place === 'up'; i++) {
      const delta = [1 / 120, 1 / 60, 1 / 40, 1 / 120][i % 4]!;
      const { steps, alpha } = stepper.advance(delta);
      for (let n = 0; n < steps; n++) player.step(STEP, IDLE, 0, 0);
      rig.update(player, alpha, 0, 0, delta);
      roots.behind = (1 - alpha) * STEP;
      const plate = roots.origin.y + rideAt(roots.metres)[1];
      if (roots.time > 3 && roots.time < 12) eyes.push(camera.position.y - plate);
    }
    expect(eyes.length).toBeGreaterThan(400);
    expect(Math.max(...eyes) - Math.min(...eyes)).toBeLessThan(0.01);
  });

  it('forgets nothing when a journey with the map ends the visit', () => {
    const { walk } = roots;
    const { start, way } = solve(walk)!;
    const spot = roots.paths.ground.islands[start]!;
    roots.visit(spot.x + 1, spot.z);
    tick();
    tick(PRESS);
    const root = walk.level.roots[way[0]!]!;
    cross(start, root.a === start ? root.b : root.a);
    expect(walk.way).toEqual([way[0]]);
    player.teleport(100, 10, 100);
    roots.update();
    expect([roots.inside, player.riding]).toEqual([false, false]);
    const save = JSON.parse(JSON.stringify(roots.save()));
    expect(save).toEqual({ solved: 0, start, way: [way[0]] });
    roots.load(save);
    // The light waits on its island and fetches the player from the shore.
    const jetty = roots.paths.ground.ways.find(
      ({ kind, a }) => kind === 'jetty' && a !== roots.walk.at,
    )!;
    const angle = Math.atan2(jetty.bz, jetty.bx);
    roots.visit(Math.cos(angle) * 28, Math.sin(angle) * 28);
    tick();
    expect([roots.held, roots.usable]).toEqual([false, true]);
    tick(PRESS);
    wait(7);
    expect([roots.held, roots.phase]).toEqual([true, 'play']);
    expect(roots.paths.where(roots.feet).island).toBe(roots.walk.at);
  });
});

describe('the light in the roots', () => {
  it('goes through all levels on foot, and everything stays awake after the last', () => {
    for (let level = 0; level < ROOT_LEVELS.length; level++) {
      expect(roots.level).toBe(level);
      play();
      expect(roots.solved).toBe(level + 1);
      expect(roots.phase).toBe('joy');
      wait(5.7);
      expect(roots.phase).toBe('carry');
      wait(6.5);
      expect(roots.paths.where(roots.feet).shore).toBe(true);
      const last = level === ROOT_LEVELS.length - 1;
      expect(roots.phase).toBe(last ? 'play' : 'rise');
      wait(4.4);
      expect([roots.phase, roots.sunk, roots.walk.asleep]).toEqual(['play', 0, !last]);
    }
    expect(told.filter((line) => line.startsWith('solved'))).toEqual(
      ROOT_LEVELS.map((_, level) => `solved ${level} true`),
    );
    expect(roots.objective?.title).toBe('The roots remember');
  });

  it('counts a root only when its other island is reached, and closes it then', () => {
    const { walk } = roots;
    const { start, way } = solve(walk)!;
    const { a, b } = walk.level.roots[way[0]!]!;
    const other = a === start ? b : a;
    const [from, to] = [roots.paths.ground.islands[start]!, roots.paths.ground.islands[other]!];
    const at = (t: number): [number, number] => [
      from.x + (to.x - from.x) * t,
      from.z + (to.z - from.z) * t,
    ];
    roots.visit(...at(0.14));
    tick();
    tick(PRESS);
    expect(told).toEqual([`take ${start}`]);
    go(...at(0.6));
    expect(roots.drink!.share).toBeGreaterThan(0.4);
    go(...at(0.14));
    expect([walk.way.length, roots.drink]).toEqual([0, undefined]);
    go(...at(0.86));
    expect(walk.way).toEqual([way[0]]);
    // There is no way back over the arch.
    expect(go(...at(0.5))).toBe(false);
    expect(roots.paths.where(roots.feet).island).toBe(other);
    expect(roots.prompt).toContain('drunk');
    expect(roots.usable).toBe(false);
  });

  it('can be let go with one key, and then all roots sleep', () => {
    const spot = roots.paths.ground.islands[0]!;
    roots.visit(spot.x + 1, spot.z);
    tick();
    tick(PRESS);
    tick();
    expect([roots.held, roots.prompt]).toEqual([true, 'Let the light go']);
    tick(PRESS);
    expect([roots.held, roots.walk.asleep]).toEqual([false, true]);
    expect(told).toEqual(['take 0', 'rest']);
  });

  it('gets help in steps: a thought, the beginning, the next root', () => {
    roots.visit();
    const texts = new Set([roots.objective!.text]);
    roots.help();
    texts.add(roots.objective!.text);
    expect(roots.hint).toEqual({});
    roots.help();
    texts.add(roots.objective!.text);
    const { start, way } = solve(roots.walk)!;
    expect(roots.hint).toEqual({ island: start });
    const spot = roots.paths.ground.islands[start]!;
    roots.visit(spot.x + 1, spot.z);
    tick();
    tick(PRESS);
    expect(roots.hint).toEqual({});
    roots.help();
    texts.add(roots.objective!.text);
    expect(roots.hint).toEqual({ root: way[0] });
    expect(texts.size).toBe(4);
    for (const text of texts) expect(text.length).toBeLessThan(190);
  });

  it('says when it can not reach all roots any more', () => {
    roots.load({ solved: 1, start: 0, way: [] });
    const { walk } = roots;
    // Tries wrong ways until the light is stuck.
    walk.begin(0);
    while (!walk.stuck && !walk.solved)
      walk.cross(walk.level.roots.findIndex((_, i) => !walk.refuses(i)));
    expect(walk.stuck).toBe(true);
    const spot = roots.paths.ground.islands[walk.at!]!;
    roots.held = true;
    roots.visit(spot.x + 1, spot.z);
    tick();
    expect(roots.prompt).toContain('No root is open');
    expect(roots.usable).toBe(true);
  });

  it('rests after the last level, until somebody wants to play again', () => {
    roots.load({ solved: ROOT_LEVELS.length, start: 0, way: [] });
    expect(roots.walk.solved).toBe(true);
    const far = Math.hypot(STONE.x, STONE.z);
    roots.visit((STONE.x / far) * 29.4, (STONE.z / far) * 29.4);
    tick(IDLE, Math.atan2(STONE.x, STONE.z));
    expect(roots.usable).toBe(true);
    tick(PRESS, Math.atan2(STONE.x, STONE.z));
    wait(5);
    expect([roots.level, roots.walk.asleep, roots.phase]).toEqual([0, true, 'play']);
    expect(roots.save()).toEqual({ solved: ROOT_LEVELS.length, start: 0, way: [] });
  });
});

describe('a save of the root hall', () => {
  it('survives nonsense and old versions', () => {
    for (const value of [
      undefined,
      null,
      7,
      'x',
      {},
      { solved: -1 },
      { solved: 1.5 },
      { solved: 99 },
    ])
      expect(rootsState(value)).toEqual(NO_ROOTS);
    for (const way of [undefined, [99], ['a'], [0, 0, 0], 3])
      expect(rootsState({ solved: 2, start: 0, way })).toEqual({ solved: 2, start: 0, way: [] });
    expect(rootsState({ solved: 2, start: 40, way: [0] })).toEqual({
      solved: 2,
      start: 0,
      way: [],
    });
    expect([0, 4, 5, 8].map((solved) => rootSeeds({ ...NO_ROOTS, solved }))).toEqual([0, 0, 1, 4]);
  });
});
