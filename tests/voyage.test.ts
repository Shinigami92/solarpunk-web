import { beforeAll, describe, expect, it } from 'vitest';
import { SIGHTS, Voyage } from '../src/gameplay/voyage.ts';
import type { Intent } from '../src/player/input.ts';
import { Movers, type Moving } from '../src/player/movers.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { PortSolids } from '../src/player/port.ts';
import { Airline, type Airship, GATE } from '../src/world/life/airline.ts';
import {
  closestAboard,
  fromShip,
  GANGWAY,
  halfAt,
  isAboard,
  SEATS,
  SIDE,
  takenSeats,
  toShip,
  walkAboard,
} from '../src/world/life/gondola.ts';
import {
  EDGE,
  FOOT,
  HIGH,
  JETTY,
  LIFT_DECK,
  LIFT_FOOT,
  onPort,
  PORT,
  portGround,
  toPort,
} from '../src/world/life/skyport.ts';
import { START } from '../src/world/plan/layout.ts';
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
/** Directions of view in the frame of the port. */
const TO_SHIP = 0;
const TO_CITY = Math.PI;
let plan: CityPlan;
let physics: Physics;
let ground = 0;
let port: PortSolids;

beforeAll(async () => {
  plan = createPlan();
  ground = portGround(plan);
  physics = await Physics.create(plan);
  port = new PortSolids(physics, ground);
}, 60_000);

/** The part of the game that belongs to a flight, without a picture. */
class World {
  readonly sim = new Airline(plan);
  readonly player = new Player(physics);
  readonly heard: string[] = [];
  readonly told: string[] = [];
  readonly voyage: Voyage;
  yaw = 0;
  private readonly movers: Movers;
  private readonly vehicles: Moving[];
  private readonly pose = { x: 0, y: 0, z: 0, yaw: 0 };

  constructor() {
    this.vehicles = this.sim.ships.map(() => ({
      kind: 'airship',
      x: 0,
      y: 0,
      z: 0,
      angle: 0,
      length: 54,
      width: 16,
    }));
    this.follow();
    this.movers = new Movers(physics, this.vehicles);
    this.voyage = new Voyage(this.sim, ground, this.player, (x, z) => physics.surround(x, z), {
      ship: (event, _, inside) => this.heard.push(`${event}${inside ? ' inside' : ''}`),
      sight: ({ title }) => this.told.push(title),
    });
    this.player.cabin = this.voyage;
  }

  private follow(): void {
    this.sim.ships.forEach((ship, i) => {
      const { x, y, z, yaw } = this.sim.pose(ship, this.pose);
      Object.assign(this.vehicles[i]!, { x, y, z, angle: yaw });
    });
  }

  /** One picture and one step, in the order of the engine. */
  step(intent: Intent): void {
    this.sim.update(STEP);
    this.follow();
    port.setOpen(
      this.sim.ships.some(({ gate }) => gate > 0.9),
      this.player.position,
    );
    this.yaw += this.movers.update(this.player);
    this.yaw += this.voyage.update(STEP);
    this.player.step(STEP, intent, this.yaw, 0);
  }

  run(seconds: number, intent: Intent = IDLE): void {
    for (let t = 0; t < seconds; t += STEP) this.step(intent);
  }

  until(test: () => boolean, seconds: number, intent: Intent = IDLE): number {
    let t = 0;
    for (; t < seconds && !test(); t += STEP) this.step(intent);
    return t;
  }

  /** Lets a ship stand at the berth with its gangway out. */
  bring(): Airship {
    const [ship] = this.sim.ships;
    Object.assign(ship!, { at: 0, speed: 0, wait: 17, gate: 1 });
    return ship!;
  }

  /** Puts the player on the deck. */
  stand(x: number, z: number, y = HIGH): void {
    const p = onPort(ground, x, y + 0.05, z);
    this.player.teleport(p.x, p.y, p.z);
  }

  /** Looks along a direction in the frame of the port. 0 is towards the ship. */
  face(way: number): void {
    const a = PORT.angle + way;
    this.yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
  }

  /** Where the player is, in the frame of the port. */
  get place(): { x: number; y: number; z: number } {
    const { x, y, z } = this.player.position;
    const [px, pz] = toPort(x, z);
    return { x: px, y: y - ground, z: pz };
  }

  /** Takes the player on board. */
  board(): Airship {
    const ship = this.bring();
    this.stand(EDGE - 1.4, 0);
    this.face(TO_SHIP);
    this.run(0.3);
    this.until(() => this.voyage.inside && Math.abs(this.local(ship).x) < 1.4, 5, FORWARD);
    if (this.voyage.ship !== ship) throw new Error('The player is not on board.');
    return ship;
  }

  local(ship: Airship): { x: number; y: number; z: number } {
    const { x, y, z } = this.player.position;
    return toShip(this.sim.pose(ship, this.pose), x, y, z, { x: 0, y: 0, z: 0 });
  }

  /** Looks to one side of the ship. */
  faceSide(ship: Airship, side: number): void {
    this.yaw = this.sim.pose(ship, this.pose).yaw - (Math.PI / 2) * side;
  }
}

describe('the gondola', () => {
  it('has free space around the benches, and seats that can be reached', () => {
    for (const { x, z, way } of SEATS) {
      expect(isAboard(x, z, false)).toBe(false);
      expect(isAboard(x + way * 0.75, z, false)).toBe(true);
    }
    // All of it is one room.
    const at = closestAboard(0, GATE);
    expect(walkAboard(at, 0, -6, false).z).toBeLessThan(-6);
    const bow = walkAboard({ x: 1.3, z: GATE }, 0, 15, false);
    expect(bow.z).toBeGreaterThan(13.5);
  });

  it('keeps everybody inside while the gangway is folded', () => {
    let at = closestAboard(0, 0);
    for (let i = 0; i < 4000; i++) {
      const a = i * 2.399;
      at = walkAboard(at, Math.cos(a) * 1.7, Math.sin(a) * 1.7, false);
      expect(isAboard(at.x, at.z, false)).toBe(true);
      expect(Math.abs(at.x)).toBeLessThan(halfAt(at.z));
    }
    expect(walkAboard({ x: 0, z: GATE }, SIDE * 8, 0, true).x * SIDE).toBeGreaterThan(GANGWAY);
    expect(walkAboard({ x: 0, z: GATE }, SIDE * 8, 0, false).x * SIDE).toBeLessThan(2.4);
  });

  it('converts places back and forth', () => {
    const pose = { x: 40, y: 90, z: -7, yaw: 1.1 };
    const world = fromShip(pose, 1.2, 0.3, -4, { x: 0, y: 0, z: 0 });
    const back = toShip(pose, world.x, world.y, world.z, { x: 0, y: 0, z: 0 });
    expect(back.x).toBeCloseTo(1.2);
    expect(back.y).toBeCloseTo(0.3);
    expect(back.z).toBeCloseTo(-4);
  });

  it('leaves most seats free', () => {
    for (let ship = 0; ship < 5; ship++) {
      expect(takenSeats(ship).length).toBeLessThan(SEATS.length / 2);
      for (const seat of takenSeats(ship)) expect(SEATS[seat]).toBeDefined();
    }
  });
});

describe('the sky port', () => {
  it('can be reached on foot, and its lift goes up and down', () => {
    const world = new World();
    world.stand(-14, 0, 0.6);
    world.face(0);
    world.until(() => world.voyage.usable, 12, FORWARD);
    expect(world.voyage.prompt).toContain('lift up');
    expect(world.place.y).toBeCloseTo(FOOT, 1);
    world.step({ ...IDLE, interact: true });
    expect(world.player.mode).toBe('lift');
    world.until(() => world.player.mode === 'walk', 12);
    world.run(0.5);
    expect(world.player.grounded).toBe(true);
    expect(world.place.x).toBeCloseTo(LIFT_DECK.x, 1);
    expect(world.place.y).toBeCloseTo(HIGH, 1);
    // Back again
    world.run(0.2);
    expect(world.voyage.usable).toBe(true);
    world.step({ ...IDLE, interact: true });
    world.until(() => world.player.mode === 'walk', 12);
    world.run(0.5);
    expect(world.player.grounded).toBe(true);
    expect(world.place.y).toBeCloseTo(FOOT, 1);
  });

  it('takes people down while a ship is moored, and tells whoever comes up about it', () => {
    const world = new World();
    world.stand(LIFT_FOOT.x, 0, FOOT);
    world.run(0.3);
    world.run(STEP, { ...IDLE, interact: true });
    world.until(() => world.player.mode === 'walk' && world.place.y > HIGH - 1, 20);
    world.bring();
    world.run(0.1);
    expect(world.voyage.prompt).toContain('The airship is here');
    // Away from the lift and back again, like somebody who got off
    world.stand(EDGE - 2, 0);
    world.run(0.1);
    expect(world.voyage.prompt).toContain('The airship is here');
    world.stand(LIFT_DECK.x + 0.5, 0);
    world.run(0.1);
    expect(world.voyage.prompt).toBe('Take the lift down');
    world.run(STEP, { ...IDLE, interact: true });
    world.until(() => world.player.mode === 'walk' && world.place.y < HIGH - 20, 20);
    expect(world.place.y).toBeCloseTo(FOOT, 0);
  });

  it('has a railing that stops whoever walks, and a barrier at the empty berth', () => {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const world = new World();
      for (const ship of world.sim.ships) ship.at = 1500;
      world.stand(Math.cos(a) * 4, Math.sin(a) * 6);
      world.face(a);
      world.run(5, { ...FORWARD, sprint: true });
      const { x, y, z } = world.place;
      // The springboard is the only way down.
      if (x < JETTY.from && z > 4) continue;
      expect(y, `at ${a}`).toBeGreaterThan(HIGH - 0.3);
    }
  });

  it('lets people jump from the springboard', () => {
    const world = new World();
    world.stand(JETTY.from + 1, JETTY.z);
    world.face(TO_CITY);
    world.until(() => world.place.x < JETTY.to - 0.6, 5, { ...FORWARD, sprint: true });
    world.step({ ...FORWARD, jump: true });
    world.run(0.3, FORWARD);
    world.step({ ...FORWARD, jump: true });
    expect(world.player.mode).toBe('glide');
    world.run(3);
    expect(world.player.mode).toBe('glide');
    expect(world.place.x).toBeLessThan(JETTY.to - 15);
  });
});

describe('a flight', () => {
  it('takes the player around the city and back to the port', () => {
    const world = new World();
    world.stand(5, 1);
    world.face(TO_SHIP);
    world.run(0.5);
    // Somebody waits, so a ship comes soon.
    const waited = world.until(() => world.voyage.prompt.includes('Walk over'), 70);
    expect(waited).toBeLessThan(60);
    world.stand(EDGE - 1.5, 0);
    world.until(() => world.voyage.inside, 6, FORWARD);
    const { ship } = world.voyage;
    expect(ship).toBeDefined();
    world.until(() => Math.abs(world.local(ship!).x) < 1.2, 4, FORWARD);
    const home = { ...world.player.safe };
    expect(world.voyage.prompt).toContain('All aboard');
    world.until(() => ship!.wait === 0, 30);
    let jump = 0;
    let before = { ...world.player.position };
    let speed = 0;
    let first = true;
    const start = world.local(ship!);
    world.until(() => {
      const { position } = world.player;
      const now = Math.hypot(position.x - before.x, position.y - before.y, position.z - before.z);
      if (!first) jump = Math.max(jump, Math.abs(now - speed));
      first = false;
      speed = now;
      before = { ...position };
      return ship!.wait > 0;
    }, 420);
    expect(ship!.wait).toBeGreaterThan(0);
    expect(world.voyage.inside).toBe(true);
    // Steady, and always at the same place on board
    expect(jump).toBeLessThan(0.004);
    const end = world.local(ship!);
    expect(Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z)).toBeLessThan(0.03);
    expect(world.told).toEqual(SIGHTS.map(({ title }) => title));
    // Whoever closes the game on the way starts again at the port.
    expect(world.player.safe).toEqual(home);
    world.until(() => ship!.gate > 0.95, 5);
    expect(world.voyage.prompt).toContain('Back at the Sky Port');
    world.faceSide(ship!, SIDE);
    world.until(() => world.local(ship!).z < GATE + 0.3, 0.1);
    world.until(() => !world.voyage.inside, 6, FORWARD);
    world.run(0.6);
    expect(world.voyage.inside).toBe(false);
    expect(world.player.grounded).toBe(true);
    expect(world.place.y).toBeCloseTo(HIGH, 1);
    expect(world.heard).toContain('arrive inside');
  });

  it('lets a player with a wing jump off on both sides', () => {
    for (const side of [-1, 1]) {
      const world = new World();
      const ship = world.board();
      world.until(() => ship.at > 500, 90);
      world.faceSide(ship, side);
      world.run(2, FORWARD);
      expect(world.voyage.prompt).toContain('fly');
      const { x, z } = world.player.velocity;
      expect(Math.hypot(x, z)).toBeLessThan(3);
      world.step({ ...IDLE, jump: true });
      world.run(1);
      expect(world.voyage.inside).toBe(false);
      expect(world.player.grounded).toBe(false);
      expect(world.voyage.prompt).toContain('wing');
      expect(world.local(ship).x * side).toBeGreaterThan(halfAt(0) + 0.8);
      world.step({ ...IDLE, jump: true });
      world.run(0.3);
      expect(world.player.mode).toBe('glide');
      world.run(4);
      expect(world.player.mode).toBe('glide');
    }
  });

  it('keeps everybody without a wing on board', () => {
    const world = new World();
    world.player.gear = new Set();
    const ship = world.board();
    world.until(() => ship.at > 500, 90);
    for (const side of [-1, 1]) {
      world.faceSide(ship, side);
      world.run(2, FORWARD);
      expect(world.voyage.prompt).toBe('');
      world.step({ ...FORWARD, jump: true });
      world.run(1, FORWARD);
      expect(world.voyage.ship).toBe(ship);
      expect(world.local(ship).y).toBeCloseTo(0, 1);
    }
  });

  it('waits for whoever stands on the gangway, and pushes nobody off the deck', () => {
    const world = new World();
    const ship = world.board();
    // Back onto the gangway, and no step further
    world.faceSide(ship, SIDE);
    world.until(() => world.local(ship).x * SIDE > 3, 4, FORWARD);
    world.run(1);
    expect(ship.wait).toBeGreaterThan(0);
    world.until(() => ship.wait === 0, 60);
    expect(world.voyage.ship).toBe(ship);
    expect(isAboard(world.local(ship).x, world.local(ship).z, false)).toBe(true);
    // Somebody else dreams in the gap of the railing until the ship leaves.
    const other = new World();
    const next = other.bring();
    other.stand(EDGE - 0.25, 0.1);
    other.until(() => next.at > 20, 90);
    expect(other.voyage.inside).toBe(false);
    expect(other.player.grounded).toBe(true);
    expect(other.place.y).toBeCloseTo(HIGH, 1);
    expect(other.place.x).toBeLessThan(EDGE - 0.4);
    other.face(TO_SHIP);
    other.run(2, FORWARD);
    expect(other.place.y).toBeCloseTo(HIGH, 1);
  });

  it('lets a glider land on board', () => {
    const world = new World();
    const ship = world.sim.ships[2]!;
    ship.at = 900;
    world.sim.update(STEP);
    const pose = world.sim.pose(ship, { x: 0, y: 0, z: 0, yaw: 0 });
    const p = fromShip(pose, 1.1, 1.4, -5, { x: 0, y: 0, z: 0 });
    world.player.teleport(p.x, p.y, p.z);
    world.player.grounded = false;
    world.run(1);
    expect(world.voyage.ship).toBe(ship);
    expect(world.local(ship).y).toBeCloseTo(0, 1);
    // A saved game begins here, so it has to be the deck of the port.
    const { x, y, z } = world.player.safe;
    const [px, pz] = toPort(x, z);
    expect(y - ground).toBeCloseTo(HIGH, 0);
    expect(Math.hypot(px, pz)).toBeLessThan(EDGE - 1);
  });

  it('ends when the player goes elsewhere with the map or starts over', () => {
    const world = new World();
    const ship = world.board();
    world.until(() => ship.at > 60, 60);
    world.player.teleport(START.x, plan.height.sample(START.x, START.z) + 0.1, START.z);
    world.run(1);
    expect(world.voyage.inside).toBe(false);
    expect(world.sim.rider).toBeUndefined();
    expect(world.player.riding).toBe(false);
    expect(world.player.grounded).toBe(true);
    expect(world.voyage.prompt).toBe('');
    expect(
      Math.hypot(world.player.position.x - START.x, world.player.position.z - START.z),
    ).toBeLessThan(0.5);
  });

  it('offers a seat, and stands up again', () => {
    const world = new World();
    const ship = world.board();
    const pose = { x: 0, y: 0, z: 0, yaw: 0 };
    world.until(() => ship.wait === 0, 30);
    const seat = SEATS.findIndex(({ way }, i) => way === SIDE && !takenSeats(0).includes(i));
    const { x, z } = SEATS[seat]!;
    // Walks in front of the bench and looks at it.
    world.yaw = world.sim.pose(ship, pose).yaw + Math.PI;
    world.until(() => world.local(ship).z > z - 0.1, 8, FORWARD);
    world.faceSide(ship, -SIDE);
    world.run(0.8, FORWARD);
    expect(world.voyage.prompt).toBe('Sit down');
    world.step({ ...IDLE, interact: true });
    world.run(1);
    expect(world.local(ship).x).toBeCloseTo(x, 1);
    expect(world.local(ship).y).toBeCloseTo(-0.5, 1);
    world.run(0.6, FORWARD);
    world.run(0.5);
    expect(world.voyage.seat).toBeUndefined();
    expect(world.local(ship).y).toBeCloseTo(0, 1);
    expect(isAboard(world.local(ship).x, world.local(ship).z, false)).toBe(true);
  });
});
