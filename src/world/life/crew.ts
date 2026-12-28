import { Random } from '../random.ts';
import type { Actors, Look } from './actors.ts';
import type { Airline, ShipPose } from './airline.ts';
import { fromShip, GAZER, HELM, SEATS, takenSeats } from './gondola.ts';
import { createLook } from './people.ts';
import { clip, type ClipName } from './poses.ts';
import { BENCHES, HIGH, onPort, PORT, type Place } from './skyport.ts';

const WAVE = clip('wave');
const CYCLE = clip('cycle');
/** Distance within which people are there, and beyond which they are gone. */
const NEAR = 48;
const GONE = 58;

interface Person {
  /** The ship that carries them. People at the port have none. */
  ship: number | undefined;
  x: number;
  z: number;
  up: number;
  /** Direction of view in the frame of the ship or the port, 0 is +z. */
  yaw: number;
  clip: number;
  /** Pilots hold the wheel, and the host of the port waves to ships. */
  role: 'pilot' | 'guest' | 'host';
  look: Look;
  phase: number;
  slot: number;
}

/** Pilots and guests on the airships, and whoever waits at the sky port. */
export class Crew {
  private readonly all: Person[] = [];
  private readonly sim: Airline;
  private readonly actors: Actors;
  private readonly ground: number;
  private readonly pose: ShipPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly spot: Place = { x: 0, y: 0, z: 0 };
  private time = 0;
  private greeting = 0;

  constructor(sim: Airline, actors: Actors, ground: number) {
    this.sim = sim;
    this.actors = actors;
    this.ground = ground;
    const rng = new Random(5150);
    const add = (
      ship: number | undefined,
      name: ClipName,
      x: number,
      z: number,
      yaw: number,
      role: Person['role'] = 'guest',
      up = 0,
    ): void => {
      const look = createLook(rng, name === 'sit' ? 'sit' : 'stand');
      const phase = rng.next();
      this.all.push({ ship, x, z, up, yaw, clip: clip(name), role, look, phase, slot: -1 });
    };
    sim.ships.forEach((_, ship) => {
      add(ship, 'idle', 0, HELM.pilot, 0, 'pilot');
      for (const seat of takenSeats(ship)) {
        const { x, z, way } = SEATS[seat]!;
        add(ship, 'sit', x, z, (way * Math.PI) / 2);
      }
      add(ship, 'look', GAZER.x, GAZER.z, (GAZER.way * Math.PI) / 2);
    });
    // At the port, x points to the ships, which is a quarter turn from +z.
    const [first, second, third] = BENCHES;
    add(undefined, 'sit', second.x + 0.05, second.z + 0.6, Math.PI / 2, 'guest', HIGH);
    add(undefined, 'sit', third.x + 0.05, third.z - 0.5, Math.PI / 2, 'guest', HIGH);
    add(undefined, 'sit', first.x - 0.05, first.z + 0.9, -Math.PI / 2, 'guest', HIGH);
    add(undefined, 'look', 8.1, 6.4, Math.PI / 2, 'guest', HIGH);
    add(undefined, 'talk', 8.0, 7.3, Math.PI * 0.8, 'guest', HIGH);
    add(undefined, 'idle', 7.7, -2.35, Math.PI / 2, 'host', HIGH);
  }

  update(delta: number, player: { x: number; y: number; z: number }): void {
    this.time += delta;
    const { actors, sim, pose, spot, time } = this;
    const { metres, ship: next } = sim.next();
    const comes = metres < 75 && next.wait <= 0;
    const goes = sim.ships.some(({ at, wait }) => wait <= 0 && at < 60);
    this.greeting += ((comes || goes ? 1 : 0) - this.greeting) * (1 - Math.exp(-3 * delta));
    for (const person of this.all) {
      let turn = 0;
      if (person.ship === undefined) {
        const p = onPort(this.ground, person.x, person.up, person.z);
        spot.x = p.x;
        spot.y = p.y;
        spot.z = p.z;
        // The frame of the port turns the other way around than a direction of view.
        turn = -PORT.angle;
      } else {
        fromShip(sim.pose(sim.ships[person.ship]!, pose), person.x, 0, person.z, spot);
        turn = pose.yaw;
      }
      const distance = Math.hypot(spot.x - player.x, spot.y - player.y, spot.z - player.z);
      if (distance < NEAR && person.slot < 0) person.slot = actors.add(person.look);
      else if (distance > GONE && person.slot >= 0) {
        actors.remove(person.slot);
        person.slot = -1;
      }
      const { slot } = person;
      if (slot < 0) continue;
      actors.place(slot, spot.x, spot.y, spot.z, turn + person.yaw);
      const phase = time * 0.09 + person.phase;
      actors.animate(slot, person.clip, phase, person.clip, phase, 0);
      const glance = Math.sin(time * 0.17 + person.phase * 40);
      if (person.role === 'pilot') actors.gesture(slot, glance * 0.3, CYCLE, 1, 2);
      else if (person.role === 'host') actors.gesture(slot, glance * 0.2, WAVE, this.greeting, 0);
      else actors.gesture(slot, glance * 0.5, WAVE, 0, 0);
    }
  }
}
