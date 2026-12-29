import { beforeAll, describe, expect, it } from 'vitest';
import { DEAD_LINE, Ride } from '../src/gameplay/ride.ts';
import type { Intent } from '../src/player/input.ts';
import { Movers, type Moving } from '../src/player/movers.ts';
import { BODY, Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import {
  CABIN,
  cabinPose,
  doorOf,
  isFree,
  openSide,
  passengersOf,
  seatsOf,
  toSection,
  toWorld,
  walkInside,
} from '../src/world/life/cabin.ts';
import { doorPlace } from '../src/world/life/station-model.ts';
import { along, planStations, toStation, type Station } from '../src/world/life/stations.ts';
import {
  CLOSING,
  SECTION,
  sectionPose,
  SECTIONS,
  TRAM_WIDTH,
  Trams,
  type SectionPose,
} from '../src/world/life/tram.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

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
const FORWARD = { ...IDLE, moveZ: 1 };
let plan: CityPlan;
let physics: Physics;
let stations: Station[];

beforeAll(async () => {
  plan = createPlan();
  physics = await Physics.create(plan);
  stations = planStations(plan);
});

/** The part of the game that belongs to a ride, without a picture. */
class World {
  readonly sim = new Trams(plan);
  readonly player = new Player(physics);
  readonly heard: string[] = [];
  readonly named: string[] = [];
  readonly ride: Ride;
  yaw = 0;
  private readonly movers: Movers;
  private readonly vehicles: Moving[];
  private readonly pose: SectionPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };

  constructor() {
    this.vehicles = this.sim.trams.flatMap(() =>
      Array.from({ length: SECTIONS }, () => ({
        kind: 'tram',
        x: 0,
        y: 0,
        z: 0,
        angle: 0,
        length: SECTION,
        width: TRAM_WIDTH,
      })),
    );
    this.follow();
    this.movers = new Movers(physics, this.vehicles);
    this.ride = new Ride(this.sim, stations, this.player, (x, z) => physics.surround(x, z), {
      tram: (event) => this.heard.push(event),
      next: (name, arrived) => this.named.push(`${arrived ? 'at' : 'to'} ${name}`),
    });
    this.player.cabin = this.ride;
  }

  private follow(): void {
    this.sim.trams.forEach((tram, t) => {
      for (let i = 0; i < SECTIONS; i++) {
        const { x, y, z, yaw } = sectionPose(tram, i, this.pose);
        const angle = tram.direction > 0 ? yaw : yaw + Math.PI;
        Object.assign(this.vehicles[t * SECTIONS + i]!, { x, y, z, angle, body: yaw });
      }
    });
  }

  /** One picture and one step, in the order of the engine. */
  step(intent: Intent, power = 1): void {
    this.sim.update(STEP * power, this.player.position);
    this.follow();
    this.yaw += this.movers.update(this.player);
    this.yaw += this.ride.update(STEP, power > 0);
    this.player.step(STEP, intent, this.yaw, 0);
  }

  /** Lets the tram that serves a platform stand there with open doors. */
  bring(station: Station) {
    const track = this.sim.tracks[station.track]!;
    const tram = this.sim.trams.find((t) => t.track === track)!;
    const ends = [track.stops[0], track.stops.at(-1)];
    Object.assign(tram, {
      at: station.stop,
      target: station.stop,
      // At an end the tram arrives in the other direction.
      direction: ends.includes(station.stop) ? -station.direction : station.direction,
      side: -station.direction,
      speed: 0,
      wait: 11,
      doors: 1,
    });
    return tram;
  }

  /** Puts the player on a platform. */
  stand(station: Station, a: number, b: number): void {
    const c = Math.cos(station.angle);
    const s = Math.sin(station.angle);
    this.player.teleport(
      station.x + a * c - b * s,
      station.y + along(station.top, b) + 0.05,
      station.z + a * s + b * c,
    );
  }

  /** Looks at the track, or away from it. */
  face(station: Station, away = false): void {
    const c = Math.cos(station.angle) * (away ? -1 : 1);
    const s = Math.sin(station.angle) * (away ? -1 : 1);
    this.yaw = Math.atan2(-c, -s);
  }
}

/** Whether the body of the player overlaps the outside of a tram, although they are not in it. */
function isInWall({ sim, player, ride }: World): boolean {
  if (ride.inside) return false;
  const pose: SectionPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  const local = { x: 0, y: 0, z: 0 };
  const { x, y, z } = player.position;
  return sim.trams.some((tram) =>
    Array.from({ length: SECTIONS }).some((_, i) => {
      toSection(cabinPose(tram, i, pose), x, y, z, local);
      return (
        Math.abs(local.x) < TRAM_WIDTH / 2 + BODY.radius - 0.08 &&
        Math.abs(local.z) < SECTION / 2 - 0.1 &&
        Math.abs(local.y) < 2
      );
    }),
  );
}

describe('stations', () => {
  it('drives past somebody who waits at the edge of the platform', () => {
    const late: string[] = [];
    // At the ends, trams arrive from the other side.
    const middle = stations.filter(({ index, line }) => index > 0 && index < line.length - 1);
    for (const station of middle.slice(0, 8)) {
      const world = new World();
      for (const b of [-13, 0, 13]) {
        const tram = world.bring(station);
        tram.at = station.stop + (station.direction > 0 ? -50 : 50);
        Object.assign(tram, {
          direction: station.direction,
          wait: 0,
          doors: 0,
          target: station.stop,
        });
        world.stand(station, along(station.edge, b) - 0.35, b);
        // Another tram may stand at the stop, but nobody on the platform is in the way.
        let stopped = false;
        for (let i = 0; i < 60 * 15 && tram.wait === 0; i++) {
          world.step(IDLE);
          stopped ||= i > 180 && tram.blocked === true && tram.speed < 0.3;
        }
        if (stopped) late.push(`${station.name} ${b}`);
      }
    }
    expect(late).toEqual([]);
  });

  it('are at every place where a tram halts, on both sides of the way', () => {
    const { tracks } = new Trams(plan);
    const stops = tracks.reduce((sum, track) => sum + track.stops.length, 0);
    expect(stops).toBe(15);
    expect(stations).toHaveLength(stops * 2 - tracks.length * 2);
    expect(new Set(stations.map(({ name }) => name)).size).toBe(stops);
    expect(stations.every(({ name, towards }) => name !== '' && towards !== '')).toBe(true);
  });

  it('are part of the city plan and keep their ground free', () => {
    expect(plan.furniture.filter(({ kind }) => kind === 'station')).toHaveLength(stations.length);
    for (const station of stations) {
      for (const item of plan.furniture) {
        if (['station', 'floor', 'garland'].includes(item.kind)) continue;
        const [a, b] = toStation(station, item.x, item.z);
        const blocks = Math.abs(b) < 15 && Math.abs(a) < 1.9;
        expect([`${item.kind} at ${station.name}`, blocks]).toEqual([
          `${item.kind} at ${station.name}`,
          false,
        ]);
      }
    }
  });

  it('lie above the ground and level with the floor of the tram that stands there', () => {
    const pose: SectionPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
    const sill = { x: 0, y: 0, z: 0 };
    const world = new World();
    for (const station of stations) {
      const c = Math.cos(station.angle);
      const s = Math.sin(station.angle);
      for (let b = -17; b <= 17; b++) {
        for (const depth of [0.05, 1.8, 3.6]) {
          const a = along(station.edge, b) - depth;
          const ground = plan.height.sample(station.x + a * c - b * s, station.z + a * s + b * c);
          expect(station.y + along(station.top, b)).toBeGreaterThan(ground - 0.01);
        }
      }
      const tram = world.bring(station);
      for (let i = 0; i < SECTIONS; i++) {
        cabinPose(tram, i, pose);
        toWorld(pose, openSide(tram, i) * (TRAM_WIDTH / 2), doorOf(i), 0, sill);
        const [a, b] = toStation(station, sill.x, sill.z);
        expect(b).toBeCloseTo(doorPlace(station.direction > 0 ? i : SECTIONS - 1 - i), 0);
        const gap = along(station.edge, b) - a;
        expect(Math.abs(gap)).toBeLessThan(0.22);
        expect(Math.abs(station.y + along(station.top, b) - sill.y)).toBeLessThan(0.09);
      }
    }
  });
});

describe('the inside of a tram', () => {
  it('has a way from every door to every free seat and through all joints', () => {
    for (let index = 0; index < SECTIONS; index++) {
      // Fills everything that can be reached from the door.
      const seen = new Set<string>();
      const open: [number, number][] = [[0, doorOf(index)]];
      while (open.length > 0) {
        const [x, z] = open.pop()!;
        const key = `${x.toFixed(2)} ${z.toFixed(2)}`;
        if (seen.has(key) || Math.abs(z) > SECTION / 2 || !isFree(index, x, z, 0)) continue;
        seen.add(key);
        for (const [dx, dz] of [
          [0.06, 0],
          [-0.06, 0],
          [0, 0.06],
          [0, -0.06],
        ] as const)
          open.push([x + dx, z + dz]);
      }
      const places = [...seen].map((key) => key.split(' ').map(Number) as [number, number]);
      for (const seat of seatsOf(index)) {
        const near = Math.min(...places.map(([x, z]) => Math.hypot(x - seat.x, z - seat.z)));
        expect(near).toBeLessThan(1.2);
      }
      expect(Math.min(...places.map(([, z]) => z))).toBeLessThan(-SECTION / 2 + 0.1);
    }
  });

  it('never lets anybody walk into a wall or a seat', () => {
    for (let index = 0; index < SECTIONS; index++) {
      for (const open of [-1, 0, 1]) {
        let place = { x: 0, z: doorOf(index) };
        for (let i = 0; i < 4000; i++) {
          const a = i * 2.399;
          place = walkInside(index, place, Math.cos(a) * 0.4, Math.sin(a) * 0.4, open);
          if (Math.abs(place.z) > SECTION / 2) place = { x: 0, z: doorOf(index) };
          expect(isFree(index, place.x, place.z, open)).toBe(true);
          const wall = open === 0 ? CABIN.half : 3;
          expect(Math.abs(place.x)).toBeLessThanOrEqual(wall);
        }
      }
    }
  });

  it('leaves seats free for the player', () => {
    const total = [0, 1, 2].reduce((sum, i) => sum + seatsOf(i).length, 0);
    for (let t = 0; t < 8; t++) expect(passengersOf(t).length).toBeLessThan(total * 0.55);
  });
});

describe('a ride', () => {
  it('lets the player on and off at every platform and through every door', () => {
    const world = new World();
    for (const station of stations) {
      for (let door = 0; door < SECTIONS; door++) {
        world.bring(station);
        const from = `${station.name} to ${station.towards}, door ${door}`;
        world.stand(station, 0.2, doorPlace(door));
        world.face(station);
        for (let i = 0; i < 100 && !world.ride.inside; i++) world.step(FORWARD);
        expect([from, world.ride.inside]).toEqual([from, true]);
        for (let i = 0; i < 40; i++) world.step(FORWARD);
        const level = station.y + along(station.top, doorPlace(door));
        expect(Math.abs(world.player.position.y - level)).toBeLessThan(0.15);
        world.face(station, true);
        for (let i = 0; i < 150 && world.ride.inside; i++) world.step(FORWARD);
        expect([from, world.ride.inside]).toEqual([from, false]);
        for (let i = 0; i < 20; i++) world.step(IDLE);
        const { x, y, z } = world.player.position;
        const [a, b] = toStation(station, x, z);
        expect(Math.abs(a)).toBeLessThan(2.2);
        expect(Math.abs(y - station.y - along(station.top, b))).toBeLessThan(0.12);
        expect([from, isInWall(world)]).toEqual([from, false]);
      }
    }
  });

  it('carries the player from stop to stop along a whole line', () => {
    const world = new World();
    const first = stations.find(({ track, index }) => track === 1 && index === 0)!;
    const tram = world.bring(first);
    world.stand(first, 0.2, doorPlace(1));
    world.face(first);
    for (let i = 0; i < 60; i++) world.step(FORWARD);
    expect(world.ride.inside).toBe(true);
    let fastest = 0;
    let farthest = 0;
    let before = { ...world.player.position };
    // Walks around all the time, in a direction that keeps changing.
    for (let i = 0; i < 60 * 60 * 6 && world.named.length < 12; i++) {
      const turn = i * 0.011;
      const moveX = Math.sin(turn * 3);
      const moveZ = Math.cos(turn);
      // Stands still while the doors are open, or this would lead outside.
      world.step(tram.doors > 0 ? IDLE : { ...IDLE, moveX, moveZ, jump: i % 400 === 0 });
      const { x, y, z } = world.player.position;
      fastest = Math.max(fastest, tram.speed);
      // Nobody is thrown around: the way of one step is that of the tram and of the feet.
      const way = Math.hypot(x - before.x, z - before.z);
      farthest = Math.max(farthest, way - (tram.speed + 4.2) * STEP);
      before = { x, y, z };
      expect(world.ride.inside).toBe(true);
    }
    expect(fastest).toBeGreaterThan(9);
    expect(farthest).toBeLessThan(0.06);
    expect(world.named.length).toBe(12);
  });

  it('keeps a passenger who does nothing in the same place of the tram, also at the end', () => {
    const world = new World();
    for (const track of [0, 1]) {
      const { stops } = world.sim.tracks[track]!;
      const station = stations.find(
        (s) => s.track === track && s.index === stops.length - 2 && s.direction === 1,
      )!;
      const tram = world.bring(station);
      world.stand(station, 0.2, doorPlace(0));
      world.face(station);
      for (let i = 0; i < 55; i++) world.step(FORWARD);
      const pose: SectionPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
      const local = { x: 0, y: 0, z: 0 };
      const where = () => {
        const { x, y, z } = world.player.position;
        toSection(cabinPose(tram, 0, pose), x, y, z, local);
        return { ...local, look: world.yaw - pose.yaw };
      };
      for (let i = 0; i < 20; i++) world.step(IDLE);
      const start = where();
      world.named.length = 0;
      // Past the end, where the tram changes its direction, and to the next stop.
      for (let i = 0; i < 60 * 240 && world.named.length < 4; i++) {
        world.step(IDLE);
        const now = where();
        expect(Math.hypot(now.x - start.x, now.z - start.z)).toBeLessThan(0.02);
        expect(Math.abs(now.y)).toBeLessThan(0.02);
        expect(Math.cos(now.look - start.look)).toBeGreaterThan(0.9999);
      }
      expect(world.named).toHaveLength(4);
      expect(world.named[1]).toBe(`at ${stations.find((s) => s.track === track)!.line.at(-1)}`);
      expect(tram.direction).toBe(-1);
    }
  });

  it('holds the doors for somebody between them, who then steps inside', () => {
    const world = new World();
    const station = stations.find(({ index, track }) => index === 3 && track === 0)!;
    const tram = world.bring(station);
    tram.wait = CLOSING + 1;
    world.stand(station, 0.2, doorPlace(1));
    world.face(station);
    for (let i = 0; i < 200 && !world.ride.inside; i++) world.step(FORWARD);
    for (let i = 0; i < 60 * 2; i++) world.step(IDLE);
    expect(tram.doors).toBeGreaterThan(0.9);
    // Nobody can stop the tram for good.
    for (let i = 0; i < 60 * 12; i++) world.step(IDLE);
    expect(tram.speed).toBeGreaterThan(1);
    expect(world.ride.inside).toBe(true);
    expect(world.heard).toEqual(expect.arrayContaining(['close', 'depart']));
  });

  it('lets the player sit down and stand up again', () => {
    const world = new World();
    const station = stations[4]!;
    world.bring(station);
    world.stand(station, 0.2, doorPlace(1));
    world.face(station);
    for (let i = 0; i < 70; i++) world.step(FORWARD);
    // Goes to the rows of seats and turns around until there is a free one to look at.
    world.yaw = station.angle - Math.PI;
    for (let i = 0; i < 25; i++) world.step(FORWARD);
    for (let i = 0; i < 300 && world.ride.prompt !== 'Sit down'; i++) {
      world.yaw += 0.03;
      world.step(IDLE);
    }
    expect(world.ride.prompt).toBe('Sit down');
    const { y } = world.player.position;
    world.step({ ...IDLE, interact: true });
    for (let i = 0; i < 60; i++) world.step(IDLE);
    expect(world.ride.prompt).toBe('Stand up');
    expect(world.player.position.y).toBeLessThan(y - 0.3);
    for (let i = 0; i < 60; i++) world.step(i < 5 ? FORWARD : IDLE);
    expect(world.player.position.y).toBeGreaterThan(y - 0.3);
    expect(world.ride.inside).toBe(true);
  });

  it('ends when the player travels somewhere else with the map', () => {
    const world = new World();
    const station = stations[2]!;
    world.bring(station);
    world.stand(station, 0.2, doorPlace(1));
    world.face(station);
    for (let i = 0; i < 60; i++) world.step(FORWARD);
    expect(world.ride.inside).toBe(true);
    world.player.teleport(470, plan.height.sample(470, 290) + 0.1, 290);
    for (let i = 0; i < 30; i++) world.step(IDLE);
    expect(world.ride.inside).toBe(false);
    expect(Math.hypot(world.player.position.x - 470, world.player.position.z - 290)).toBeLessThan(
      1,
    );
  });
});

describe('waiting for a tram', () => {
  it('says why no tram runs before the line has power', () => {
    const world = new World();
    world.stand(stations[6]!, 0.2, 3);
    world.step(IDLE, 0);
    world.step(IDLE, 0);
    expect(world.ride.prompt).toBe(DEAD_LINE);
    expect(world.sim.trams.every(({ speed }) => speed === 0)).toBe(true);
  });

  it('takes less than a minute at most platforms', () => {
    let sum = 0;
    for (const station of stations) {
      const world = new World();
      // Trams are anywhere when the player arrives.
      for (let i = 0; i < 60 * 100; i++) world.sim.update(STEP, { x: 5000, y: 0, z: 5000 });
      world.stand(station, 0.2, 3);
      const track = world.sim.tracks[station.track]!;
      let seconds = 0;
      const call = { track, stop: station.stop, direction: station.direction };
      while (seconds < 120 && !((world.sim.nextAt(call)?.metres ?? 9) < 1)) {
        world.sim.call = call;
        world.sim.update(STEP, world.player.position);
        seconds += STEP;
      }
      expect(seconds).toBeLessThan(95);
      sum += seconds;
    }
    expect(sum / stations.length).toBeLessThan(50);
  });

  it('never lets two trams run into each other', () => {
    const sim = new Trams(plan);
    const pose: SectionPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
    const stopped = sim.trams.map(() => new Set<string>());
    for (let i = 0; i < 30 * 60 * 15; i++) {
      // Somebody calls trams to different places all the time.
      const station = stations[Math.floor(i / 1500) % stations.length]!;
      const { x, y, z } = station;
      const track = sim.tracks[station.track]!;
      sim.call = { track, stop: station.stop, direction: station.direction };
      sim.update(1 / 30, { x, y, z });
      sim.trams.forEach((tram, t) => {
        if (tram.wait > 0) stopped[t]!.add(`${tram.at} ${tram.direction}`);
      });
      if (i % 10 > 0) continue;
      const places = sim.trams.flatMap((tram, t) =>
        Array.from({ length: SECTIONS }, (_, k) => ({ t, ...sectionPose(tram, k, pose) })),
      );
      const gaps = places.flatMap((a) =>
        places.filter(({ t }) => t > a.t).map((b) => Math.hypot(a.x - b.x, a.z - b.z)),
      );
      expect(Math.min(...gaps)).toBeGreaterThan(3.4);
    }
    // Every tram gets around.
    for (const places of stopped) expect(places.size).toBeGreaterThan(6);
  });
});

describe('somebody in the way of a tram', () => {
  it('is pushed aside at the edge of a platform and never ends up inside of it', () => {
    const world = new World();
    const station = stations.find(({ index, direction }) => index === 4 && direction === 1)!;
    const tram = world.bring(station);
    tram.at -= 60;
    tram.wait = 0;
    tram.doors = 0;
    const b = 6;
    world.stand(station, along(station.edge, b) - 0.02, b);
    for (let i = 0; i < 60 * 20; i++) {
      world.step(IDLE);
      expect(isInWall(world)).toBe(false);
    }
  });
});
