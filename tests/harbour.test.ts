import { PerspectiveCamera } from 'three/webgpu';
import { beforeAll, describe, expect, it } from 'vitest';
import { Harbour } from '../src/gameplay/harbour.ts';
import { createGoals } from '../src/gameplay/goals.ts';
import { Progress, type Storage } from '../src/gameplay/state.ts';
import type { Intent } from '../src/player/input.ts';
import { CameraRig } from '../src/player/camera.ts';
import { FixedStepper } from '../src/core/loop.ts';
import { Physics } from '../src/player/physics.ts';
import { addPier } from '../src/player/pier.ts';
import { Player } from '../src/player/player.ts';
import { createData } from '../src/world/harbour/data.ts';
import { BENCHES, FOLK, SEATS } from '../src/world/harbour/folk.ts';
import { ISLAND_PLANTS, ISLAND_TRUNKS, SKY_PLANTS } from '../src/world/harbour/gardens.ts';
import { islandGround, skyGround } from '../src/world/harbour/grounds.ts';
import type { SurfaceMesh } from '../src/world/surface.ts';
import {
  BERTH,
  boardwalkAt,
  climbAt,
  CLIMBER,
  CORE,
  DECK,
  dockAt,
  DRUMS,
  ELEVATOR,
  ISLAND,
  LINE,
  ORBIT,
  orbitAt,
  PIER,
  ribAt,
  RIDE,
  SKY,
  SKY_HIGH,
} from '../src/world/harbour/layout.ts';
import { SeaLine } from '../src/world/harbour/line.ts';
import { pierSolids, PIER_EDGE } from '../src/world/harbour/pier.ts';
import { STEP as FOOT, walkOn, type Ground } from '../src/world/harbour/walk.ts';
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
const FORWARD: Intent = { ...IDLE, moveZ: 1 };
const PRESS: Intent = { ...IDLE, interact: true };
/** Yaw of somebody who looks from one place to another. */
const yawTo = (x: number, z: number, tx: number, tz: number): number => Math.atan2(x - tx, z - tz);

/** All places that can be reached on foot, on a grid of half a metre. */
function reach(
  ground: Ground,
  x: number,
  z: number,
): (tx: number, tz: number, near: number) => boolean {
  const GRID = 0.5;
  const seen = new Map<string, { x: number; y: number; z: number }>();
  const key = (px: number, pz: number): string =>
    `${Math.round(px / GRID)},${Math.round(pz / GRID)}`;
  const first = { x, y: ground.floorAt(x, z)!, z };
  const open = [first];
  seen.set(key(x, z), first);
  while (open.length > 0) {
    const at = open.pop()!;
    for (const [dx, dz] of [
      [GRID, 0],
      [-GRID, 0],
      [0, GRID],
      [0, -GRID],
    ] as const) {
      const next = walkOn(ground, at, dx, dz);
      const id = key(next.x, next.z);
      if (seen.has(id)) continue;
      const spot = { ...next, y: ground.floorAt(next.x, next.z)! };
      seen.set(id, spot);
      open.push(spot);
    }
  }
  const all = [...seen.values()];
  return (tx, tz, near) => all.some((spot) => Math.hypot(spot.x - tx, spot.z - tz) < near);
}

describe('the sea line', () => {
  const ride = (skipAt = Infinity): { seconds: number; line: SeaLine; fastest: number } => {
    let skip = skipAt;
    const line = new SeaLine();
    line.awake = true;
    line.near = 3;
    line.rest(0);
    for (let i = 0; i < 120; i++) line.update(STEP);
    expect(line.tram.doors).toBe(1);
    line.rider = line.tram;
    let seconds = 0;
    let fastest = 0;
    let last = line.tram.at;
    while (!line.runs && seconds < 20) {
      line.update(STEP);
      seconds += STEP;
    }
    expect(line.tram.doors).toBe(0);
    seconds = 0;
    while (line.runs && seconds < 200) {
      if (seconds >= skip) {
        line.skip();
        skip = Infinity;
      }
      line.update(STEP);
      seconds += STEP;
      fastest = Math.max(fastest, line.tram.speed);
      expect(line.tram.at).toBeGreaterThanOrEqual(last - 1e-3);
      last = line.tram.at;
    }
    return { seconds, line, fastest };
  };

  it('takes between half a minute and a minute, and brings the player to the island', () => {
    const { seconds, line, fastest } = ride();
    expect(seconds).toBeGreaterThan(30);
    expect(seconds).toBeLessThan(60);
    expect(fastest).toBeLessThan(100);
    expect(line.tram.at).toBe(line.tracks[0]!.stops[1]);
    expect(line.tram.direction).toBe(-1);
    // It stays with open doors until the player has left.
    for (let i = 0; i < 900; i++) line.update(STEP);
    expect(line.tram.doors).toBe(1);
    expect(line.runs).toBe(false);
  });

  it('can be skipped', () => {
    const { seconds, line } = ride(12);
    expect(seconds).toBeLessThan(26);
    expect(line.tram.at).toBe(line.tracks[0]!.stops[1]);
  });

  it('keeps its doors closed while the city sleeps', () => {
    const line = new SeaLine();
    line.near = 3;
    for (let i = 0; i < 600; i++) line.update(STEP);
    expect(line.tram.doors).toBe(0);
  });
});

type Reach = (tx: number, tz: number, near: number) => boolean;

/** Benches and people of a place that nobody can walk to. */
const lonely = (where: 'island' | 'sky', can: Reach): unknown[] => [
  ...SEATS.filter(({ place, x, z }) => place === where && !can(x, z, 1.6)),
  ...FOLK.filter(({ place, x, z, lines }) => place === where && lines && !can(x, z, 2)),
];

describe('the places of the journey', () => {
  it('lead on foot from the train to the climber, to every bench and to everybody', () => {
    const can = reach(islandGround, BERTH.x + 1.5, 0);
    expect(can(CLIMBER.x, CLIMBER.z, 0.6)).toBe(true);
    expect(can(0, -90, 1)).toBe(true);
    expect(can(90, 0, 1)).toBe(true);
    expect(can(55, 40, 1.5)).toBe(true);
    expect(lonely('island', can)).toEqual([]);
    // Nobody walks into the sea, into the canal or into the tether.
    expect(can(0, -97, 0.6)).toBe(false);
    expect(can(-99.5, 24, 1)).toBe(false);
    expect(can(23.2, 23.2, 0.8)).toBe(false);
    expect(can(0, 0, 2.5)).toBe(false);
  });

  it('lead from the climber through the garden to the empty bed', () => {
    const can = reach(skyGround, CLIMBER.x, CLIMBER.z);
    expect(can(SKY.bed.x, SKY.bed.z, SKY.bed.r + 1)).toBe(true);
    expect(can(29.5, 0, 1)).toBe(true);
    expect(can(0, 29.5, 1)).toBe(true);
    expect(lonely('sky', can)).toEqual([]);
    expect(can(18, 0, 1)).toBe(false);
    expect(can(37, 0, 1)).toBe(false);
    expect(can(-50, 0, 1)).toBe(false);
  });

  it('have floors without steps that are too high', () => {
    let highest = 0;
    for (const [ground, far] of [
      [islandGround, 99],
      [skyGround, 50],
    ] as const)
      for (let x = -far - 2; x < far; x += 0.37)
        for (let z = -far; z < far; z += 0.41) {
          const here = ground.floorAt(x, z);
          const next = ground.floorAt(x + 0.1, z);
          if (here !== undefined && next !== undefined)
            highest = Math.max(highest, Math.abs(next - here));
        }
    expect(highest).toBeLessThan(FOOT);
  });

  it('keep trees and flowers off the ways', () => {
    const blocked = ISLAND_TRUNKS.filter(({ x, z, r }) => {
      const away = Math.hypot(x, z);
      const free = Math.min(Math.abs(x), Math.abs(z)) - r > ISLAND.way - 0.4;
      return away > ISLAND.canal && away < ISLAND.garden && !free;
    });
    expect(blocked).toEqual([]);
    const path = SKY_PLANTS.filter(
      ({ x, z, y }) => y === 0 && Math.abs(Math.hypot(x, z) - 29.5) < 2,
    );
    expect(path).toEqual([]);
    expect(ISLAND_PLANTS.length).toBeLessThan(2500);
    expect(SKY_PLANTS.length).toBeLessThan(2000);
  });

  it('leave room for the climber inside the tower', () => {
    for (const [low, high] of DRUMS) {
      expect(ribAt(high)).toBeGreaterThan(CORE);
      expect(low).toBeGreaterThan(100);
    }
    expect(Math.hypot(CLIMBER.x, CLIMBER.z) + CLIMBER.radius).toBeLessThan(CORE);
    expect(ribAt(ISLAND.stageHigh)).toBeGreaterThan(ISLAND.quay * 2);
  });

  it('continue the boardwalk from the sand to the platform without a gap', () => {
    const solids = pierSolids().filter(({ hx, hy }) => hx > 1.8 && hy < 0.26);
    for (let z = PIER.start + 0.5; z < PIER.z - 21; z += 0.5)
      expect(solids.some((one) => Math.abs(one.z - z) <= one.hz + 0.06)).toBe(true);
    expect(boardwalkAt(PIER.z)).toBe(DECK);
    expect(PIER_EDGE).toBeLessThan(LINE.x - 2.15);
  });
});

describe('the ride with the climber', () => {
  it('rises without a jump, first above the sea and then to the garden', () => {
    let low = -1;
    for (let t = 0; t <= RIDE.clouds; t += 0.1) {
      expect(climbAt(t)).toBeGreaterThan(low);
      expect(climbAt(t) - Math.max(0, low)).toBeLessThan(7);
      low = climbAt(t);
    }
    expect(orbitAt(RIDE.clouds)).toBeCloseTo(climbAt(RIDE.clouds));
    let high = 0;
    let far = Infinity;
    for (let t = RIDE.clouds; t <= RIDE.up; t += 0.1) {
      expect(orbitAt(t)).toBeGreaterThan(high);
      expect(dockAt(t)).toBeLessThanOrEqual(far);
      high = orbitAt(t);
      far = dockAt(t);
    }
    expect(orbitAt(RIDE.up)).toBeCloseTo(ORBIT);
    expect(dockAt(RIDE.up)).toBe(0);
  });
});

describe('the journey', () => {
  let physics: Physics;
  let ground: (x: number, z: number) => number;

  beforeAll(async () => {
    const plan = createPlan();
    ground = (x, z) => plan.height.sample(x, z);
    physics = await Physics.create(plan);
    addPier(physics);
  }, 60_000);

  class World {
    readonly player = new Player(physics);
    readonly heard: string[] = [];
    awake = 5;
    finale = true;
    yaw = 0;
    readonly harbour = new Harbour(
      this.player,
      () => ({ awake: this.awake, finale: this.finale }),
      (x, z) => physics.surround(x, z),
      {
        climb: (up) => this.heard.push(up ? 'up' : 'down'),
        arrive: (place, first) => this.heard.push(first ? `${place}!` : place),
        planted: () => this.heard.push('planted'),
        answered: () => this.heard.push('answered'),
        say: (name) => this.heard.push(name),
        far: () => this.heard.push('far'),
      },
    );

    constructor() {
      const { harbour } = this;
      harbour.ready = true;
      this.player.cabin = {
        get inside() {
          return harbour.inside;
        },
        step: (delta, intent, yaw) => harbour.step(delta, intent, yaw),
      };
    }

    run(seconds: number, intent: Intent = IDLE): void {
      for (let i = Math.max(1, Math.round(seconds / STEP)); i > 0; i--) {
        this.harbour.update(STEP);
        this.player.step(STEP, intent, this.yaw, 0);
      }
    }

    /** Walks towards a place in the world, until it is close or something happens. */
    walk(x: number, z: number, near = 0.7, stop: () => boolean = () => false): void {
      for (let i = 0; i < 60 * 60; i++) {
        const { position } = this.player;
        if (Math.hypot(position.x - x, position.z - z) < near || stop()) return;
        this.yaw = yawTo(position.x, position.z, x, z);
        this.run(STEP, FORWARD);
      }
      const { x: px, y: py, z: pz } = this.player.position;
      throw new Error(`no way to ${x}, ${z}, stuck at ${px}, ${py}, ${pz}`);
    }

    /** Walks along places in the frame of the tether. */
    follow(places: readonly (readonly [x: number, z: number])[], near = 0.9): void {
      for (const [x, z] of places) this.walk(ELEVATOR.x + x, ELEVATOR.z + z, near);
    }

    board(): void {
      this.player.teleport(221.5, DECK + 0.05, PIER.z);
      this.run(3);
      const { x, z } = this.harbour.bodies[1]!;
      this.walk(221.5, z, 0.3);
      this.walk(x, z, 0.2, () => this.harbour.place === 'line');
      if (this.harbour.place !== 'line') throw new Error('not aboard');
    }
  }

  it('tells at the pier why the train sleeps', () => {
    const world = new World();
    world.awake = 3;
    world.finale = false;
    world.player.teleport(221.8, DECK + 0.05, PIER.z);
    world.run(2);
    expect(world.harbour.prompt).toMatch(/3 of 5/);
    expect(world.harbour.usable).toBe(false);
    expect(world.harbour.place).toBe('city');
    expect(world.harbour.invitation).toBeUndefined();
  });

  it('carries the player on the pier, from the sand to the platform', () => {
    const world = new World();
    const z = PIER.start - 6;
    world.player.teleport(PIER.x, ground(PIER.x, z) + 0.1, z);
    world.run(0.5);
    world.walk(PIER.x, PIER.z - 10, 1);
    expect(world.player.position.y).toBeCloseTo(DECK, 1);
    expect(world.player.mode).toBe('walk');
    expect(world.harbour.invitation?.title).toBeTruthy();
  });

  it('gives advice to whoever swims out', () => {
    const world = new World();
    world.player.teleport(150, 0, 1056);
    world.run(3);
    expect(world.heard).toContain('far');
    world.run(3);
    expect(world.heard.filter((one) => one === 'far')).toHaveLength(1);
  });

  it('goes from the pier to the garden in the sky and home again', () => {
    const world = new World();
    const { harbour, player, heard } = world;
    world.board();
    expect(player.safe.z).toBeCloseTo(PIER.z);
    world.run(75);
    expect(harbour.line.tram.at).toBeGreaterThan(3000);
    expect(harbour.prompt).toBe('Space Elevator. Walk out through the open doors.');
    const berth = harbour.bodies[1]!.z;
    world.walk(ELEVATOR.x + BERTH.x + 2, berth, 0.6);
    expect(harbour.place).toBe('island');
    expect(heard).toContain('island!');
    world.follow([
      [-60, 0],
      [-25, 0],
      [-6, -16],
      [0, -14],
    ]);
    world.walk(ELEVATOR.x, ELEVATOR.z + CLIMBER.z, 0.5);
    expect(harbour.prompt).toMatch(/Ride up/);
    world.run(STEP, PRESS);
    expect(harbour.place).toBe('climber');
    world.run(RIDE.up / 2);
    expect(harbour.above).toBe(true);
    world.run(RIDE.up / 2 + 1);
    expect(harbour.place).toBe('sky');
    expect(harbour.save).toEqual({ seen: true, planted: false });
    expect(player.position.y).toBeCloseTo(SKY_HIGH + 0.1, 1);
    // A reload anywhere on the way leads to the pier.
    expect(player.safe).toMatchObject({ x: PIER.x, z: PIER.z });
    world.follow([
      [0, -13],
      [0, -25],
      [-15, -25.5],
      [-26, -14],
      [-31, -3],
      [-40, 0],
    ]);
    world.yaw = yawTo(harbour.feet.x, harbour.feet.z, SKY.bed.x, SKY.bed.z);
    world.run(0.1);
    expect(harbour.prompt).toMatch(/last seed/);
    world.run(STEP, PRESS);
    expect(harbour.save.planted).toBe(true);
    expect(heard).toContain('planted');
    expect(heard).not.toContain('answered');
    world.run(0.2);
    expect(harbour.prompt).not.toMatch(/last seed/);
    world.follow([
      [-31, -3],
      [-26, -14],
      [-15, -25.5],
      [0, -25],
      [0, -13],
      [0, -8.6],
    ]);
    expect(harbour.prompt).toMatch(/Ride down/);
    world.run(17);
    expect(heard.filter((one) => one === 'answered')).toHaveLength(1);
    world.run(STEP, PRESS);
    // The way down can be skipped after some seconds.
    world.run(8);
    expect(harbour.usable).toBe(true);
    world.run(STEP, PRESS);
    world.run(10);
    expect(harbour.place).toBe('island');
    world.follow([
      [0, -14],
      [-8, -15],
      [-25, 0],
      [-97, 0],
    ]);
    world.run(3);
    world.walk(ELEVATOR.x - 97, berth, 0.4);
    world.walk(LINE.x, berth, 0.3, () => harbour.place === 'line');
    world.run(0.2);
    expect(harbour.prompt).not.toMatch(/Walk out/);
    world.run(75);
    expect(harbour.line.tram.at).toBeLessThan(100);
    expect(harbour.prompt).toBe('Southern Pier. Walk out through the open doors.');
    world.walk(221.5, harbour.bodies[1]!.z, 0.5);
    expect(harbour.place).toBe('city');
    expect(player.riding).toBe(false);
    world.walk(PIER.x, PIER.z - 25, 1);
    expect(heard).toContain('pier');
  }, 60_000);

  it('keeps the eyes still in the climber, however long a frame takes', () => {
    const { harbour, player } = new World();
    harbour.visit('climber');
    const camera = new PerspectiveCamera();
    const rig = new CameraRig(camera);
    const stepper = new FixedStepper(STEP, 5);
    const eyes: number[] = [];
    for (let i = 0; harbour.lift < 1500; i++) {
      const delta = [1 / 120, 1 / 60, 1 / 40, 1 / 120][i % 4]!;
      harbour.update(delta);
      const { steps, alpha } = stepper.advance(delta);
      for (let n = 0; n < steps; n++) player.step(STEP, IDLE, 0, 0);
      rig.update(player, alpha, 0, 0, delta);
      eyes.push(camera.position.y - harbour.lift);
    }
    expect(Math.max(...eyes) - Math.min(...eyes)).toBeLessThan(0.002);
  });

  it('ends when the map takes the player away', () => {
    const world = new World();
    world.harbour.visit('island', -60, 0);
    world.run(0.2);
    expect(world.harbour.place).toBe('island');
    world.player.teleport(0, ground(0, 0) + 0.1, 0);
    world.run(0.2);
    expect(world.harbour.place).toBe('city');
    expect(world.player.riding).toBe(false);
    expect(world.harbour.line.tram.at).toBeLessThan(100);
  });

  it('takes the jump of the player along when the climber leaves', () => {
    const world = new World();
    const { harbour, player } = world;
    harbour.visit('island', CLIMBER.x, CLIMBER.z);
    world.run(0.2);
    const floor = player.position.y;
    world.run(STEP, { ...IDLE, jump: true, jumpHeld: true });
    world.run(0.2, { ...IDLE, jumpHeld: true });
    const { y } = player.position;
    expect(y - floor).toBeGreaterThan(0.5);
    world.run(STEP, PRESS);
    expect(harbour.place).toBe('climber');
    expect(Math.abs(player.position.y - y)).toBeLessThan(0.15);
    world.run(2);
    expect(harbour.feet.y).toBe(0);
    // The same at the other end
    harbour.time = RIDE.up - 0.25;
    world.run(STEP, { ...IDLE, jump: true, jumpHeld: true });
    let last = player.position.y;
    while (harbour.place === 'climber') {
      last = player.position.y;
      world.run(STEP, { ...IDLE, jumpHeld: true });
    }
    expect(last).toBeGreaterThan(SKY_HIGH + 0.5);
    expect(Math.abs(player.position.y - last)).toBeLessThan(0.15);
    world.run(2);
    expect(player.position.y).toBeCloseTo(SKY_HIGH + 0.1);
  });

  it('does not darken the city when the map takes the player away in the middle of a fade', () => {
    const world = new World();
    const { harbour } = world;
    harbour.visit('climber');
    world.run(8);
    expect(harbour.usable).toBe(true);
    world.run(STEP, PRESS);
    world.run(0.1);
    world.player.teleport(0, ground(0, 0) + 0.1, 0);
    let dark = 1;
    for (let i = 0; i < 120; i++) {
      world.run(STEP);
      dark = Math.min(dark, harbour.exposure);
    }
    expect(harbour.place).toBe('city');
    expect(dark).toBeGreaterThan(0.6);
    // The same on board of the train
    world.board();
    world.run(30);
    expect(harbour.usable).toBe(true);
    world.run(STEP, PRESS);
    world.run(0.1);
    world.player.teleport(0, ground(0, 0) + 0.1, 0);
    dark = 1;
    for (let i = 0; i < 120; i++) {
      world.run(STEP);
      dark = Math.min(dark, harbour.exposure);
    }
    expect(dark).toBeGreaterThan(0.6);
  });

  it('points to the train once the last seed is planted', () => {
    const world = new World();
    const { harbour } = world;
    harbour.visit('island', 0, -14);
    world.run(0.1);
    expect(harbour.goal!.z).toBeCloseTo(ELEVATOR.z + CLIMBER.z);
    harbour.load({ seen: true, planted: true });
    // Somebody who comes once more by train wants to go up.
    world.run(0.1);
    expect(harbour.goal!.z).toBeCloseTo(ELEVATOR.z + CLIMBER.z);
    harbour.visit('sky', CLIMBER.x, CLIMBER.z);
    world.run(0.1);
    world.run(STEP, PRESS);
    harbour.time = 0.2;
    world.run(1);
    expect(harbour.place).toBe('island');
    expect(harbour.goal!.x).toBeCloseTo(ELEVATOR.x + BERTH.x);
    world.board();
    expect(harbour.place).toBe('line');
    harbour.visit('island', 0, -14);
    world.run(0.1);
    expect(harbour.goal!.z).toBeCloseTo(ELEVATOR.z + CLIMBER.z);
  });

  it('lets the player rest and talk', () => {
    const world = new World();
    const { harbour } = world;
    const { x, z } = SKY.bench;
    const [ahead, side] = [Math.sin(SKY.bench.turn), Math.cos(SKY.bench.turn)];
    harbour.visit('sky', x - ahead * 1.4 - side * 0.6, z - side * 1.4 + ahead * 0.6);
    const seat = SEATS.find((one) => one.place === 'sky')!;
    world.yaw = yawTo(harbour.feet.x, harbour.feet.z, seat.x, seat.z);
    world.run(0.1);
    expect(harbour.prompt).toBe('Sit down');
    world.run(STEP, PRESS);
    world.run(1);
    expect(harbour.resting).toBeDefined();
    world.run(1, FORWARD);
    expect(harbour.resting).toBeUndefined();
    const juna = FOLK.find(({ name }) => name === 'Juna')!;
    harbour.visit('sky', juna.x - ahead * 1.9, juna.z - side * 1.9);
    world.yaw = yawTo(harbour.feet.x, harbour.feet.z, juna.x, juna.z);
    world.run(0.1);
    expect(harbour.prompt).toBe('Say hello');
    world.run(STEP, PRESS);
    expect(world.heard).toContain('Juna');
    expect(BENCHES).toHaveLength(SEATS.length);
  });

  it('starts anew with a new game', () => {
    const world = new World();
    world.harbour.visit('sky');
    world.harbour.load({ seen: true, planted: true });
    world.harbour.reset();
    expect(world.harbour.save).toEqual({ seen: false, planted: false });
    expect(world.harbour.place).toBe('city');
  });
});

describe('the save of the journey', () => {
  it('is kept, and older saves load without it', () => {
    const goals = createGoals(createPlan());
    let text: string | null = null;
    const storage: Storage = {
      getItem: () => text,
      setItem: (_: string, value: string) => {
        text = value;
      },
      removeItem: () => {
        text = null;
      },
    };
    const reloaded = (): Progress => {
      const progress = new Progress(goals);
      progress.load(storage);
      return progress;
    };
    const progress = new Progress(goals);
    progress.save(storage);
    expect(text).not.toMatch(/elevator/);
    expect(reloaded().elevator).toEqual({ seen: false, planted: false });
    progress.elevator = { seen: true, planted: true };
    progress.save(storage);
    expect(reloaded().elevator).toEqual({ seen: true, planted: true });
    text = text!.replace('"seen":true', '"seen":7');
    expect(reloaded().elevator).toEqual({ seen: false, planted: false });
  });
});

type Seen = { y: number; back: boolean } | undefined;

/** What somebody sees who looks straight down: the height, and whether it is the back of a surface. */
function createBelow({ position, index }: SurfaceMesh): (x: number, y: number, z: number) => Seen {
  // Triangles by squares of the ground, or this would take minutes.
  const cells = new Map<string, number[]>();
  const at = (value: number): number => Math.floor(value / 2);
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
    const xs = corners.map((k) => position[k]!);
    const zs = corners.map((k) => position[k + 2]!);
    for (let cx = at(Math.min(...xs)); cx <= at(Math.max(...xs)); cx++)
      for (let cz = at(Math.min(...zs)); cz <= at(Math.max(...zs)); cz++) {
        const key = `${cx},${cz}`;
        const list = cells.get(key);
        if (list) list.push(i);
        else cells.set(key, [i]);
      }
  }
  return (x, y, z) => find(position, index, cells.get(`${at(x)},${at(z)}`) ?? [], x, y, z);
}

function find(
  position: Float32Array,
  index: SurfaceMesh['index'],
  triangles: readonly number[],
  x: number,
  y: number,
  z: number,
): Seen {
  let found: Seen;
  for (const i of triangles) {
    const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
    const [ux, uz] = [position[b]! - position[a]!, position[b + 2]! - position[a + 2]!];
    const [vx, vz] = [position[c]! - position[a]!, position[c + 2]! - position[a + 2]!];
    const area = uz * vx - ux * vz;
    if (Math.abs(area) < 1e-9) continue;
    const [tx, tz] = [x - position[a]!, z - position[a + 2]!];
    const u = (tz * vx - tx * vz) / area;
    const v = (uz * tx - ux * tz) / area;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const [ya, yb, yc] = [position[a + 1]!, position[b + 1]!, position[c + 1]!];
    const high = ya + (yb - ya) * u + (yc - ya) * v;
    if (high < y && (!found || high > found.y)) found = { y: high, back: area < 0 };
  }
  return found;
}

describe('the models of the journey', () => {
  it('are complete and not too heavy', () => {
    for (const [part, most] of [
      ['pier', 80_000],
      ['sea', 420_000],
      ['sky', 220_000],
    ] as const) {
      let triangles = 0;
      for (const mesh of Object.values(createData(part)).flat()) {
        triangles += mesh.index.length / 3;
        expect(mesh.index.length).toBeGreaterThan(0);
        expect(mesh.position.every(Number.isFinite)).toBe(true);
        expect(mesh.normal.every(Number.isFinite)).toBe(true);
      }
      expect(triangles).toBeLessThan(most);
    }
  });

  it('leave every way free, so that nobody walks through a wall', () => {
    const garden = createBelow(createData('sky').garden);
    const island = createBelow(createData('sea').island);
    const wrong: string[] = [];
    const go = (
      below: ReturnType<typeof createBelow>,
      ground: typeof skyGround,
      [ax, az]: readonly [number, number],
      [bx, bz]: readonly [number, number],
    ): void => {
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.18);
      for (let i = 0; i <= steps; i++) {
        const x = ax + ((bx - ax) * i) / steps;
        const z = az + ((bz - az) * i) / steps;
        const floor = ground.floorAt(x, z);
        const seen = floor === undefined ? undefined : below(x, floor + 1.6, z);
        if (floor === undefined || !seen || Math.abs(seen.y - floor) > 0.27)
          wrong.push(`${x.toFixed(1)} ${z.toFixed(1)}: ${seen?.y.toFixed(2)} for ${floor}`);
      }
    };
    for (const angle of SKY.bridges) {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const from = angle < 0 ? 13 : 5;
      for (const side of [-1.1, 0.13, 1.1])
        go(
          garden,
          skyGround,
          [c * from - s * side, s * from + c * side],
          [c * 31 - s * side, s * 31 + c * side],
        );
    }
    for (const side of [-2.6, 0.13, 1.2]) go(garden, skyGround, [-29, side], [-36, side]);
    for (const [c, s] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const)
      go(island, islandGround, [c * 14 - s * 1.9, s * 14 + c * 1.9], [c * 93, s * 93]);
    expect(wrong).toEqual([]);
  }, 30_000);

  it('show the upper side of every floor', () => {
    const garden = createBelow(createData('sky').garden);
    const island = createBelow(createData('sea').island);
    for (const [below, ground, wide, step] of [
      [island, islandGround, 98, 12.3],
      [garden, skyGround, 48, 5.1],
    ] as const) {
      const wrong: string[] = [];
      let floors = 0;
      for (let x = -wide; x <= wide; x += step)
        for (let z = -wide; z <= wide; z += step) {
          const y = ground.floorAt(x, z);
          // The outer part of the lookout is glass.
          const glass = Math.hypot(x - SKY.lookout.x, z - SKY.lookout.z) < 9.5;
          if (y === undefined || (glass && below === garden)) continue;
          floors++;
          const first = below(x, y + 1.6, z);
          // Pots and benches are higher than the floor.
          if (!first || first.back || first.y < y - 0.3 || first.y > y + 1.2)
            wrong.push(
              `${x.toFixed(1)} ${z.toFixed(1)}: ${first?.y.toFixed(2)} for ${y.toFixed(2)}`,
            );
        }
      expect(floors).toBeGreaterThan(50);
      expect(wrong).toEqual([]);
    }
  });
});
