import type { CityPlan } from '../plan/plan.ts';
import type { Water } from '../plan/streets.ts';
import { clamp, Random } from '../random.ts';
import type { Actors, Look } from './actors.ts';
import { pickStreets, type Resident } from './crowd.ts';
import { createLook, wearing } from './people.ts';
import { clip } from './poses.ts';
import { emptySample, sampleRoute, type Route, RoutePlanner } from './routes.ts';
import { type Hazard, mustWait } from './tram.ts';

interface Point {
  x: number;
  y: number;
  z: number;
}

/** Distance within which people sit on bicycles and in boats. */
const PEOPLE_NEAR = 170;
const PEOPLE_GONE = 185;

const turnTo = (from: number, to: number): number => {
  const turn = to - from;
  return turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
};

export interface Bike {
  route: Route;
  at: number;
  cruise: number;
  speed: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  lean: number;
  aside: number;
  /** Way of the wheels in metres. */
  rolled: number;
  hue: number;
  look: Look;
  slot: number;
  /** Whether the bike is close enough to be drawn. */
  near: boolean;
}

/** Metres per turn of the pedals. */
export const GEAR = 5.2;
const NOBODY: readonly Resident[] = [];
const CYCLE = clip('cycle');
const WAVE = clip('wave');

/** People on bicycles. They use the middle of streets without tracks. */
export class Bikes {
  readonly bikes: Bike[] = [];
  hazards: readonly Hazard[] = [];
  private readonly actors: Actors;
  private readonly sample = emptySample();
  private limit = 0;
  private aside = 0;

  constructor(plan: CityPlan, actors: Actors, count: number, planner = new RoutePlanner(plan)) {
    this.actors = actors;
    const rng = new Random(3307);
    const places = pickStreets(plan, rng).filter(({ street }) => {
      const { tram, kind } = plan.streets[street]!;
      return !tram && kind !== 'lane';
    });
    for (let tries = 0; this.bikes.length < count && tries < count * 6; tries++) {
      const { street, at } = rng.pick(places);
      // Between the tracks and the pavement on avenues, near the middle elsewhere.
      const route = planner.loop(
        rng,
        street,
        at,
        rng.range(380, 760),
        (half) => (half > 6 ? 4.15 : half > 3 ? 0.62 : 0.5),
        1.2,
        1.15,
      );
      if (!route) continue;
      for (let i = 0; i < 2 && this.bikes.length < count; i++) {
        this.bikes.push({
          route,
          at: route.length * (i * 0.5 + rng.range(0, 0.4)),
          cruise: rng.range(3.9, 5.2),
          speed: 4,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          pitch: 0,
          lean: 0,
          aside: 0,
          rolled: rng.range(0, 9),
          hue: rng.next(),
          look: createLook(rng, 'ride'),
          slot: -1,
          near: false,
        });
      }
    }
    for (const bike of this.bikes) this.move(bike, 0, undefined, NOBODY);
  }

  update(camera: Point, player: Point, delta: number, people: readonly Resident[]): void {
    const { actors } = this;
    for (const bike of this.bikes) {
      const distance = Math.hypot(bike.x - camera.x, bike.z - camera.z);
      this.move(bike, delta, distance < 60 ? player : undefined, distance < 45 ? people : NOBODY);
      bike.near = distance < 170;
      if (distance < PEOPLE_NEAR && bike.slot < 0) bike.slot = actors.add(bike.look);
      else if (distance > PEOPLE_GONE && bike.slot >= 0) {
        actors.remove(bike.slot);
        bike.slot = -1;
      }
      if (bike.slot < 0) continue;
      actors.place(bike.slot, bike.x, bike.y, bike.z, bike.yaw);
      actors.animate(bike.slot, CYCLE, bike.rolled / GEAR, CYCLE, 0, 0);
      actors.gesture(bike.slot, clamp(-bike.lean * 2, -0.5, 0.5), WAVE, 0, 0);
    }
  }

  /** Rings the bell, brakes and goes around somebody. */
  private avoid(bike: Bike, x: number, z: number, fx: number, fz: number): void {
    const dx = x - bike.x;
    const dz = z - bike.z;
    if (dx > 8 || dx < -8 || dz > 8 || dz < -8) return;
    const ahead = dx * fx + dz * fz;
    if (ahead < 0.2 || ahead > 8) return;
    const beside = dx * fz - dz * fx;
    const room = 0.95 - Math.abs(beside);
    if (room <= 0) return;
    this.limit = Math.min(this.limit, Math.max(ahead < 1.6 ? 0 : 0.9, (ahead - 1.4) * 0.9));
    this.aside += (beside > 0 ? -1 : 1) * room;
  }

  private move(
    bike: Bike,
    delta: number,
    player: Point | undefined,
    people: readonly Resident[],
  ): void {
    const { sample } = this;
    const { route } = bike;
    const fx = Math.sin(bike.yaw);
    const fz = Math.cos(bike.yaw);
    this.limit = bike.cruise;
    this.aside = 0;
    if (player && Math.abs(player.y - bike.y) < 3) this.avoid(bike, player.x, player.z, fx, fz);
    for (const { x, z } of people) this.avoid(bike, x, z, fx, fz);
    let { limit } = this;
    if (player && mustWait(this.hazards, bike.x, bike.z, fx, fz)) limit = 0;
    // Slow down in bends.
    const later = sampleRoute(route, bike.at + 5, sample);
    const bend = turnTo(bike.yaw, Math.atan2(later.dx, later.dz));
    limit = Math.min(limit, 5.4 - clamp(Math.abs(bend) * 2.6, 0, 3.2));
    bike.speed += clamp(limit - bike.speed, -4.5 * delta, 1.1 * delta);
    bike.at = (bike.at + bike.speed * delta) % route.length;
    bike.rolled += bike.speed * delta;
    bike.aside += (clamp(this.aside, -1.1, 1.1) - bike.aside) * Math.min(1, delta * 1.6);
    const { x, y, z, dx, dz } = sampleRoute(route, bike.at, sample);
    bike.x = x + dz * bike.aside;
    bike.y = y;
    bike.z = z - dx * bike.aside;
    const goal = Math.atan2(dx, dz);
    const turn = turnTo(bike.yaw, goal);
    bike.yaw = delta === 0 ? goal : bike.yaw + turn * Math.min(1, delta * 8);
    const lean = clamp(bend * bike.speed * 0.05, -0.24, 0.24);
    bike.lean += (lean - bike.lean) * Math.min(1, delta * 4);
    bike.pitch = -Math.atan2(sampleRoute(route, bike.at + 0.6, sample).y - y, 0.6);
  }
}

/** Where somebody sits or stands in a boat: right, up, forward and direction. */
interface Place {
  x: number;
  y: number;
  z: number;
  yaw: number;
  clip: number;
}

const ROW = clip('paddle');
const SIT = clip('sit');
const STAND = clip('idle');
/** Both paddle in the same rhythm. */
export const CANOE_PLACES: readonly Place[] = [
  { x: 0, y: 0.02, z: -1.45, yaw: 0, clip: ROW },
  { x: 0, y: 0.02, z: 0.5, yaw: 0, clip: ROW },
];
export const FERRY_PLACES: readonly Place[] = [
  { x: 0, y: 0.06, z: -3.05, yaw: 0, clip: STAND },
  { x: -0.68, y: 0.06, z: -1.3, yaw: Math.PI / 2, clip: SIT },
  { x: -0.68, y: 0.06, z: 0.1, yaw: Math.PI / 2 + 0.2, clip: SIT },
  { x: 0.68, y: 0.06, z: -0.5, yaw: -Math.PI / 2 - 0.2, clip: SIT },
  { x: 0.68, y: 0.06, z: 1.3, yaw: -Math.PI / 2 + 0.3, clip: SIT },
];

export interface Boat {
  kind: 'canoe' | 'ferry';
  route: Route;
  at: number;
  speed: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  hue: number;
  phase: number;
  crew: { place: Place; look: Look; slot: number }[];
  near: boolean;
}

/** Strokes of the paddle per second. */
export const STROKE = 0.46;
const SEEN_WATER = 960;

/** A closed way on the right side of a river or canal, and back on the other side. */
export function waterRoute({ line, halfWidth }: Water, offset: number): Route | undefined {
  const points: [number, number][] = [];
  const count = line.x.length;
  const inside: number[] = [];
  for (let i = 0; i < count; i++) {
    if (Math.max(Math.abs(line.x[i]!), Math.abs(line.z[i]!)) < SEEN_WATER) inside.push(i);
  }
  // Keep away from the ends, where the water meets other water.
  const spare = Math.ceil((halfWidth + 6) / (line.length / count));
  const way = inside.slice(spare, -spare);
  if (way.length < 6) return undefined;
  const add = (i: number, side: number): void => {
    const a = Math.max(0, i - 1);
    const b = Math.min(count - 1, i + 1);
    const dx = line.x[b]! - line.x[a]!;
    const dz = line.z[b]! - line.z[a]!;
    const l = Math.hypot(dx, dz) || 1;
    points.push([line.x[i]! - (dz / l) * offset * side, line.z[i]! + (dx / l) * offset * side]);
  };
  for (const i of way) add(i, 1);
  for (const i of way.toReversed()) add(i, -1);
  // Even spacing, then round the turns at both ends.
  const step = 1.5;
  const at = [0];
  for (let i = 1; i <= points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i % points.length]!;
    at.push(at[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = at.at(-1)!;
  const size = Math.round(total / step);
  const x = new Float32Array(size);
  const z = new Float32Array(size);
  let segment = 1;
  for (let i = 0; i < size; i++) {
    const target = (total * i) / size;
    while (segment < points.length && at[segment]! < target) segment++;
    const a = points[segment - 1]!;
    const b = points[segment % points.length]!;
    const f = (target - at[segment - 1]!) / (at[segment]! - at[segment - 1]! || 1);
    x[i] = a[0] + (b[0] - a[0]) * f;
    z[i] = a[1] + (b[1] - a[1]) * f;
  }
  for (let pass = 0; pass < 16; pass++) {
    for (const values of [x, z]) {
      let last = values[size - 1]!;
      for (let i = 0; i < size; i++) {
        const here = values[i]!;
        values[i] = here * 0.5 + (last + values[(i + 1) % size]!) * 0.25;
        last = here;
      }
    }
  }
  return { x, y: new Float32Array(size), z, step: total / size, length: total };
}

/** Canoes with solar wings on all waters, and boats with awnings on the river. */
export class Boats {
  readonly boats: Boat[] = [];
  private readonly actors: Actors;
  private readonly sample = emptySample();
  private time = 0;

  constructor(plan: CityPlan, actors: Actors, amount: number) {
    this.actors = actors;
    const rng = new Random(6120);
    for (const water of plan.waters) {
      const lanes: { kind: Boat['kind']; offset: number; every: number; speed: number }[] =
        water.kind === 'river'
          ? [
              { kind: 'ferry', offset: 9.2, every: 520, speed: 2.5 },
              { kind: 'canoe', offset: 4.6, every: 560, speed: 1.7 },
            ]
          : [{ kind: 'canoe', offset: water.halfWidth * 0.42, every: 270, speed: 1.35 }];
      for (const { kind, offset, every, speed } of lanes) {
        const route = waterRoute(water, offset);
        if (!route) continue;
        // All boats of a lane have the same speed, so that nobody has to overtake.
        const count = Math.max(1, Math.round((route.length / every) * amount));
        for (let i = 0; i < count; i++) {
          const places = kind === 'canoe' ? CANOE_PLACES : FERRY_PLACES;
          this.boats.push({
            kind,
            route,
            speed,
            at: ((i + rng.range(0, 0.5)) / count) * route.length,
            x: 0,
            y: 0,
            z: 0,
            yaw: 0,
            pitch: 0,
            roll: 0,
            hue: rng.next(),
            phase: rng.next(),
            near: false,
            crew: places
              .filter((_, k) => k === 0 || rng.chance(0.75))
              .map((place) => ({ place, look: crewLook(rng), slot: -1 })),
          });
        }
      }
    }
  }

  update(camera: Point, delta: number): void {
    this.time += delta;
    const { actors, time, sample } = this;
    for (const boat of this.boats) {
      boat.at = (boat.at + boat.speed * delta) % boat.route.length;
      const { x, z, dx, dz } = sampleRoute(boat.route, boat.at, sample);
      const p = boat.phase * 20;
      const big = boat.kind === 'ferry' ? 0.6 : 1;
      boat.x = x;
      boat.z = z;
      boat.yaw = Math.atan2(dx, dz);
      boat.y = (Math.sin(time * 1.1 + p) * 0.022 + Math.sin(time * 1.9 + p * 2) * 0.012) * big;
      boat.pitch = Math.sin(time * 0.9 + p) * 0.013 * big;
      boat.roll = Math.sin(time * 1.3 + p * 3) * 0.026 * big;
      const distance = Math.hypot(x - camera.x, z - camera.z);
      boat.near = distance < 420;
      const wanted = distance < PEOPLE_NEAR ? 1 : distance > PEOPLE_GONE ? -1 : 0;
      for (const mate of boat.crew) {
        if (wanted > 0 && mate.slot < 0) mate.slot = actors.add(mate.look);
        else if (wanted < 0 && mate.slot >= 0) {
          actors.remove(mate.slot);
          mate.slot = -1;
        }
        if (mate.slot < 0) continue;
        const { place, slot } = mate;
        actors.place(
          slot,
          x + dz * place.x + dx * place.z,
          boat.y + place.y - boat.pitch * place.z + boat.roll * place.x,
          z - dx * place.x + dz * place.z,
          boat.yaw + place.yaw,
        );
        const phase = place.clip === ROW ? time * STROKE + boat.phase : time * 0.11 + slot * 0.37;
        actors.animate(slot, place.clip, phase, place.clip, phase, 0);
        actors.gesture(slot, 0, WAVE, 0, 0);
      }
    }
  }
}

/** Sun hats are popular on the water. */
function crewLook(rng: Random): Look {
  const look = createLook(rng, 'row');
  return { ...look, wears: rng.chance(0.6) ? wearing('short', 'straw') : look.wears };
}
