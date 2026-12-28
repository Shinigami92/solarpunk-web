import { Random } from '../random.ts';
import type { Actors, Look } from './actors.ts';
import { cabinPose, passengersOf, seatsOf, toWorld, type Point } from './cabin.ts';
import { createLook } from './people.ts';
import { clip } from './poses.ts';
import { onStation } from './station-model.ts';
import type { Station } from './stations.ts';
import { SECTIONS, type SectionPose, type Trams } from './tram.ts';

const SIT = clip('sit');
const WAVE = clip('wave');
/** Distance within which people sit in a tram, and beyond which they are gone. */
const NEAR = 36;
const GONE = 44;
/** Where the driver sits, in the frame of a section with a cab. */
const DRIVER = { x: 0, z: 2.9, up: 0.08 } as const;

interface Passenger {
  tram: number;
  section: number;
  x: number;
  z: number;
  up: number;
  yaw: number;
  look: Look;
  slot: number;
  /** Drivers sit in both cabs, but only the front one is needed. */
  driver: boolean;
  phase: number;
}

/** Residents who sit in the trams, and the drivers. */
export class Passengers {
  private readonly all: Passenger[] = [];
  private readonly sim: Trams;
  private readonly actors: Actors;
  private readonly pose: SectionPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  private readonly spot: Point = { x: 0, y: 0, z: 0 };
  private time = 0;

  constructor(sim: Trams, actors: Actors) {
    this.sim = sim;
    this.actors = actors;
    const rng = new Random(8812);
    sim.trams.forEach((_, tram) => {
      const add = (
        section: number,
        place: Omit<Passenger, 'tram' | 'section' | 'look' | 'slot' | 'phase'>,
      ): void => {
        this.all.push({
          ...place,
          tram,
          section,
          look: createLook(rng, 'sit'),
          slot: -1,
          phase: rng.next(),
        });
      };
      for (const { section, seat } of passengersOf(tram)) {
        const { x, z, way } = seatsOf(section)[seat]!;
        add(section, { x, z, up: 0, yaw: way > 0 ? 0 : Math.PI, driver: false });
      }
      for (const section of [0, SECTIONS - 1]) add(section, { ...DRIVER, yaw: 0, driver: true });
    });
  }

  update(delta: number, player: { x: number; z: number }): void {
    this.time += delta;
    const { actors, pose, spot } = this;
    for (const person of this.all) {
      const tram = this.sim.trams[person.tram]!;
      cabinPose(tram, person.section, pose);
      const distance = Math.hypot(pose.x - player.x, pose.z - player.z);
      const front = this.sim.leaves(tram) > 0 ? 0 : SECTIONS - 1;
      const wanted = !person.driver || person.section === front;
      if (wanted && distance < NEAR && person.slot < 0) person.slot = actors.add(person.look);
      else if ((!wanted || distance > GONE) && person.slot >= 0) {
        actors.remove(person.slot);
        person.slot = -1;
      }
      const { slot } = person;
      if (slot < 0) continue;
      toWorld(pose, person.x, person.z - 0.03 * Math.cos(person.yaw), person.up, spot);
      actors.place(slot, spot.x, spot.y, spot.z, pose.yaw + person.yaw);
      const phase = this.time * 0.1 + person.phase;
      actors.animate(slot, SIT, phase, SIT, phase, 0);
      // Some look out of the window, and now and then somebody turns to the other side.
      const turn = Math.sin(this.time * 0.13 + person.phase * 40);
      const way = Math.sign(person.x * Math.cos(person.yaw)) || 1;
      const head = person.driver ? turn * 0.15 : way * (0.35 + 0.55 * Math.max(0, turn));
      actors.gesture(slot, head, WAVE, 0, 0);
    }
  }
}

interface Guest {
  x: number;
  y: number;
  z: number;
  yaw: number;
  clip: number;
  look: Look;
  phase: number;
  slot: number;
}

/** Residents who wait at the stops, on the bench and beside it. */
export class Waiting {
  private readonly groups: { x: number; z: number; guests: Guest[] }[];
  private readonly actors: Actors;
  private time = 0;

  constructor(stations: readonly Station[], actors: Actors) {
    this.actors = actors;
    const rng = new Random(3307);
    this.groups = stations.map((station) => {
      const c = Math.cos(station.angle);
      const s = Math.sin(station.angle);
      const guests: Guest[] = [];
      /** Somebody at a place of the platform, who turns away from the track by `turn`. */
      const add = (x: number, b: number, turn: number, name: 'sit' | 'idle' | 'look'): void => {
        const [a, y, z] = onStation(station, x, 0, b);
        guests.push({
          x: station.x + a * c - z * s,
          y: station.y + y,
          z: station.z + a * s + z * c,
          yaw: Math.atan2(c, s) + turn,
          clip: clip(name),
          look: createLook(rng, name === 'sit' ? 'sit' : 'stand'),
          phase: rng.next(),
          slot: -1,
        });
      };
      // The doors open at 0 and at 9 m to both sides, so nobody stands in front of them.
      if (rng.chance(0.75)) add(0.78, -0.95, rng.range(-0.15, 0.15), 'sit');
      if (rng.chance(0.55)) add(0.78, rng.range(0.5, 0.95), rng.range(-0.3, 0), 'sit');
      if (rng.chance(0.6)) add(0.88, rng.range(2.3, 4.6), rng.range(-0.5, 0.9), 'look');
      if (rng.chance(0.45)) add(0.8, rng.range(-6.1, -5.8), rng.range(-0.6, 0.6), 'idle');
      return { x: station.x, z: station.z, guests };
    });
  }

  update(delta: number, player: { x: number; z: number }): void {
    this.time += delta;
    const { actors, time } = this;
    for (const { x, z, guests } of this.groups) {
      const distance = Math.hypot(x - player.x, z - player.z);
      if (distance > GONE * 2 + 40) continue;
      for (const guest of guests) {
        if (distance < NEAR * 1.5 && guest.slot < 0) guest.slot = actors.add(guest.look);
        else if (distance > GONE * 1.6 && guest.slot >= 0) {
          actors.remove(guest.slot);
          guest.slot = -1;
        }
        const { slot } = guest;
        if (slot < 0) continue;
        actors.place(slot, guest.x, guest.y, guest.z, guest.yaw);
        const phase = time * 0.09 + guest.phase;
        actors.animate(slot, guest.clip, phase, guest.clip, phase, 0);
        actors.gesture(slot, Math.sin(time * 0.21 + guest.phase * 30) * 0.45, WAVE, 0, 0);
      }
    }
  }
}
