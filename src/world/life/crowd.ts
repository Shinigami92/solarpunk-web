import { hostOf, type Host } from '../../gameplay/hosts.ts';
import { halfAt, wayAt } from '../crossings/shape.ts';
import { toCity, type Crossing } from '../plan/crossings.ts';
import type { CityPlan, PlannedStreet } from '../plan/plan.ts';
import { houseNumber, type RoomKind } from '../rooms/houses.ts';
import { roomPeople } from '../rooms/index.ts';
import { lobbyPeople } from '../towers/lobby-build.ts';
import { lobbyOf, type LobbyKind } from '../towers/lobby-list.ts';
import { DISTRICTS, SITES, START } from '../plan/layout.ts';
import { beforePaths } from '../plan/paths.ts';
import type { Furniture } from '../street/furniture.ts';
import { footprint } from '../street/kinds.ts';
import { shoreAt } from '../plan/beach.ts';
import { districtAt } from '../plan/streets.ts';
import { clamp, hash, Random, smoothstep } from '../random.ts';
import type { Actors, Look } from './actors.ts';
import { createLook, has, wearing, type Role } from './people.ts';
import { planNeighbours, type Neighbour } from './neighbours.ts';
import { FreeSpace } from './places.ts';
import { CHAIR_STRIDE, clip, STRIDE } from './poses.ts';
import { emptySample, RoutePlanner, sampleRoute, type Route } from './routes.ts';
import { type Hazard, mustWait } from './tram.ts';

/** People closer than this are animated. */
const ACTIVE = 188;
const KEEP = 200;
/** Share of the people who are out before their block blooms. */
const DORMANT = 0.27;
/** No flower wakes the beach, so most of its people are always there. */
const AT_SEA = 0.34;

export interface Resident {
  role: Role;
  look: Look;
  /** Stands behind the counter of a market stall. */
  sells: boolean;
  /** People with a low rank are out even while the city sleeps. */
  rank: number;
  route: Route | undefined;
  reverse: boolean;
  speed: number;
  /** Distance to the side of the route that this person keeps. */
  lane: number;
  /** Position along the route, valid at `seen`. */
  at: number;
  seen: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  slot: number;
  /** Phase of the steps, so that the feet fit to the way. */
  step: number;
  /** 0 walking, 1 standing. */
  still: number;
  aside: number;
  head: number;
  wave: number;
  waved: number;
  /** Seconds of joy that are left. More than `JOY_TIME` while the wave of light is on its way. */
  joy: number;
  /** Where the joy comes from. */
  joyX: number;
  joyZ: number;
  /** Seconds for which this person still talks to the player. */
  talk: number;
  /** How far somebody who stands has turned towards it. */
  turn: number;
  pause: number;
  /** Grows from 0 to 1 when somebody appears. */
  shown: number;
  seed: number;
  /** Id of somebody with a name. */
  neighbour?: string;
  /** At home in an open house: which kind, and which one of that kind. */
  host?: { kind: RoomKind | LobbyKind; index: number };
}

export interface Point {
  x: number;
  y: number;
  z: number;
}

const turnTo = (from: number, to: number): number => {
  const turn = to - from;
  return turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
};

/** The first one from the crowd who could have this name and age. */
function lookOf({ look, old }: Host, seed: number): Look {
  const rng = new Random(seed ^ 0x4057);
  for (;;) {
    const one = createLook(rng, 'stand');
    // The first three bodies have the proportions of women.
    if (one.body < 3 === (look === 'woman') && one.stoop > 0 === (old ?? false)) return one;
  }
}

/** Somebody who has a name. */
const isKnown = (r?: Resident): boolean => r?.neighbour !== undefined || r?.host !== undefined;

const WAVE_TIME = 2.6;
/** Seconds and metres for a talk with the player. */
const TALK_TIME = 5;
const TALK_REACH = 2.9;
const JOY_TIME = 4.6;
/** True while somebody turns to a reason for joy or to the player. */
const isAttentive = ({ joy, talk }: Resident): boolean => talk > 0 || (joy > 0 && joy < JOY_TIME);
/** Distance between a chair and the middle of the table. */
const CHAIR = 0.7;
/** Steepest way for a wheelchair. */
const RAMP = 0.065;

/** Children, old people and those with a cane or a wheelchair take their time. */
const pace = (look: Look): number =>
  has(look, 'cane')
    ? 0.68
    : has(look, 'chair')
      ? 0.86
      : look.stoop > 0
        ? 0.84
        : look.scale < 0.85
          ? 0.92
          : 1;
/** One hand of these people is always busy, so they wave with the left one and never jump. */
const isHeld = (look: Look): boolean => has(look, 'cane') || has(look, 'chair');

/** Slope of the steepest place of a way. */
function steepest({ y, step }: Route): number {
  let most = 0;
  for (let i = 0; i < y.length; i++) {
    most = Math.max(most, Math.abs(y[(i + 2) % y.length]! - y[i]!) / (step * 2));
  }
  return most;
}

/** Where people live, walk and rest. Only those near the player are simulated in detail. */
export class Crowd {
  readonly residents: Resident[] = [];
  /** Those with a name and a wish. */
  readonly neighbours: readonly Neighbour[];
  /** Children who play hide and seek. They only exist while somebody plays with them. */
  private readonly children: Resident[] = [];
  /** Trams that people wait for. */
  hazards: readonly Hazard[] = [];
  /** How much many people hurry, from 0 to 1, for example in the rain. */
  hurry = 0;
  private readonly active: Resident[] = [];
  private readonly actors: Actors;
  private readonly plan: CityPlan;
  private readonly sample = emptySample();
  private time = 0;
  private next = 0;
  /** The latest reason for joy, for those who come out of their houses because of it. */
  private feast = { x: 0, z: 0, reach: 0, until: -1 };

  constructor(
    plan: CityPlan,
    actors: Actors,
    amount: number,
    free = new FreeSpace(plan),
    planner = new RoutePlanner(plan),
  ) {
    this.plan = plan;
    this.actors = actors;
    this.neighbours = planNeighbours(plan, free);
    for (const { stage } of this.neighbours) if (stage) planner.stages.push(stage);
    const rng = new Random(8808);
    const streets = pickStreets(plan, rng);
    this.addWalkers(rng, streets, planner, Math.round(1900 * amount));
    this.addGroups(rng, streets, free, Math.round(210 * amount));
    const benches = plan.paths.flatMap((path) => path.benches);
    const seats = plan.furniture.filter((item) => !benches.includes(item));
    this.addSitting(rng, seats, amount);
    this.addGardeners(rng, streets, free, Math.round(150 * amount));
    // Last and with numbers of their own, so that nobody else moves because of them.
    this.addSellers(new Random(5151), amount);
    this.addBeach(new Random(6262), amount);
    this.addBridges(new Random(7373), amount);
    this.addNeighbours(new Random(8484));
    this.addIndoors(amount);
    this.addSitting(new Random(3737), benches, amount);
  }

  /** Those who live and work in the open houses, and their guests. */
  private addIndoors(amount: number): void {
    for (const lot of this.plan.lots) {
      const kind = lot.room ?? lobbyOf(lot);
      if (!kind) continue;
      const index = lot.room ? houseNumber(lot) : 0;
      // Every house has its own numbers, so that a change in one of them moves nobody in the others.
      const rng = new Random(lot.seed ^ 0x9595);
      const together = rng.next();
      let guests = 0;
      (lot.room ? roomPeople(lot) : lobbyPeople(lot)).forEach(({ does, host, ...place }, i) => {
        // The first guest always comes, so that no host is alone.
        if (!host && !rng.chance(amount) && guests > 0) return;
        if (!host) guests++;
        const person = this.add(rng, does, {
          ...place,
          rank: host ? 0 : rng.next() * 0.55,
          // Those who talk take turns.
          step: i / 2,
          ...(does === 'talk' && { seed: together }),
          ...(host && { host: { kind, index }, look: lookOf(hostOf(kind, index), lot.seed) }),
        });
        // Nobody needs a hat or a parasol below a roof, and wheels don't fit between the tables.
        person.look.wears &= ~wearing('chair', 'cane', 'parasol', 'basket', 'straw', 'pack');
      });
    }
  }

  private addNeighbours(rng: Random): void {
    for (const { id, name, x, y, z, yaw, look } of this.neighbours) {
      this.add(rng, 'stand', { x, y, z, yaw, look, rank: 0, seed: 0.3, neighbour: id });
      if (name !== 'Tilda') continue;
      while (this.children.length < 3) {
        const child = createLook(rng, 'walk');
        if (child.scale >= 0.8) continue;
        child.wears &= ~wearing('chair', 'parasol', 'basket');
        // Nobody is out with a rank above 1.
        this.children.push(this.add(rng, 'tend', { look: child, rank: 2, seed: 0.1 }));
      }
    }
  }

  /** Children crouch at these places. Without any places they go home. */
  hide(places: readonly Point[], from: { x: number; z: number } = { x: 0, z: 0 }): void {
    this.children.forEach((child, i) => {
      const place = places[i];
      child.rank = place ? -1 : 2;
      child.role = 'tend';
      if (place)
        Object.assign(child, place, {
          // They peep in the direction of the one who counts.
          yaw: Math.atan2(from.x - place.x, from.z - place.z),
          turn: 0,
          head: 0,
        });
    });
  }

  /** A child was found, jumps up and is happy. */
  discover(index: number, { x, z }: { x: number; z: number }): void {
    const child = this.children[index];
    if (!child) return;
    child.role = 'stand';
    this.rejoice(child, x, z, 0);
    child.joy = JOY_TIME;
  }

  private add(rng: Random, role: Role, place: Partial<Resident>): Resident {
    const resident: Resident = {
      role,
      look: createLook(rng, role),
      sells: false,
      rank: rng.next(),
      route: undefined,
      reverse: false,
      speed: 0,
      lane: 0,
      at: 0,
      seen: 0,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      slot: -1,
      step: rng.next(),
      still: role === 'walk' ? 0 : 1,
      aside: 0,
      head: 0,
      wave: 0,
      waved: -100,
      joy: 0,
      joyX: 0,
      joyZ: 0,
      talk: 0,
      turn: 0,
      pause: 0,
      shown: 1,
      seed: rng.next(),
      ...place,
    };
    this.residents.push(resident);
    return resident;
  }

  private addWalkers(
    rng: Random,
    streets: readonly StreetPlace[],
    planner: RoutePlanner,
    count: number,
  ): void {
    const perRoute = 5;
    for (let made = 0, tries = 0; made < count && tries < count; tries++) {
      const { street, at } = rng.pick(streets);
      // Avenues have pavements next to the tracks, narrow lanes are shared.
      const spread = rng.range(0, 1);
      const route = planner.loop(rng, street, at, rng.range(150, 330), (half) =>
        half > 6 ? 4.7 + spread * 1.5 : half > 3 ? 1.2 + spread * 1.3 : 0.6 + spread * 0.5,
      );
      if (!route) continue;
      const flat = steepest(route) < RAMP;
      for (let i = 0; i < perRoute; i++, made++) {
        const walker = this.add(rng, 'walk', {
          route,
          reverse: rng.chance(0.4),
          lane: rng.range(-0.35, 0.35),
          at: ((i + rng.range(0, 0.7)) / perRoute) * route.length,
        });
        if (!flat) walker.look.wears &= ~wearing('chair');
        const { seed } = walker.look;
        walker.speed = rng.range(1.05, 1.42) * pace(walker.look);
        this.locate(walker);
        // Friends walk side by side.
        if (seed < 0.17 && i < perRoute - 1) {
          const friend = this.add(rng, 'walk', {
            route,
            reverse: walker.reverse,
            speed: walker.speed,
            lane: walker.lane + (walker.lane > 0 ? -0.72 : 0.72),
            at: walker.at,
            rank: walker.rank,
          });
          if (!flat) friend.look.wears &= ~wearing('chair');
          // Nobody walks ahead of a friend.
          walker.speed = friend.speed = Math.min(walker.speed, 1.3 * pace(friend.look));
          this.locate(friend);
          made++;
        }
      }
    }
  }

  private addGroups(
    rng: Random,
    streets: readonly StreetPlace[],
    free: FreeSpace,
    count: number,
  ): void {
    const { height, streetEdge } = this.plan;
    for (let made = 0, tries = 0; made < count && tries < count * 40; tries++) {
      const inSquare = rng.chance(0.42);
      let x: number;
      let z: number;
      if (inSquare) {
        const { x: cx, z: cz, square } = rng.pick(DISTRICTS);
        const angle = rng.range(0, Math.PI * 2);
        const r = Math.sqrt(rng.range(0.02, 1)) * (square - 5.5);
        x = cx + Math.cos(angle) * r;
        z = cz + Math.sin(angle) * r;
      } else {
        const place = rng.pick(streets);
        const { width } = this.plan.streets[place.street]!;
        const shift = (width / 2 - 1) * (rng.chance(0.5) ? 1 : -1);
        x = place.x - place.dz * shift;
        z = place.z + place.dx * shift;
      }
      const size = rng.int(1, 4);
      const radius = size === 1 ? 0 : 0.42 + size * 0.09;
      if (!free.isFree(x, z, radius + 0.35) || free.slope(x, z) > 0.16) continue;
      if (inSquare && streetEdge.sample(x, z) < 1 && streetEdge.sample(x, z) > -2) continue;
      free.take(x, z, radius + 1.1);
      made++;
      const turn = rng.range(0, Math.PI * 2);
      const rank = rng.next();
      for (let i = 0; i < size; i++) {
        const angle = turn + (i / size) * Math.PI * 2 + rng.range(-0.2, 0.2);
        const px = x + Math.cos(angle) * radius;
        const pz = z + Math.sin(angle) * radius;
        const talker = this.add(rng, size === 1 ? 'stand' : 'talk', {
          x: px,
          z: pz,
          y: height.sample(px, pz),
          yaw: size === 1 ? turn : Math.atan2(x - px, z - pz) + rng.range(-0.15, 0.15),
          rank: rank * 0.8 + rng.next() * 0.2,
          // The members of a group take turns in talking.
          step: i / size,
          seed: rank,
        });
        if (free.slope(px, pz) > RAMP) talker.look.wears &= ~wearing('chair');
      }
    }
  }

  /** People sit on benches and at the tables of cafes. */
  private addSitting(rng: Random, seats: readonly Furniture[], amount: number): void {
    for (const { kind, x, y, z, angle, seed } of seats) {
      if (kind !== 'bench' && kind !== 'cafe') continue;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const rank = rng.next();
      const people = rng.pick(kind === 'cafe' ? [0, 1, 2, 2] : [0, 1, 1, 2, 2]);
      const swap = rng.chance(0.5);
      for (let i = 0; i < people; i++) {
        // `front` and `along` are the axes of the furniture.
        const other = (i === 0) === swap ? 1 : -1;
        const front = kind === 'cafe' ? 0 : 0.06;
        const along =
          kind === 'cafe' ? other * CHAIR : people === 1 ? rng.range(-0.5, 0.5) : other * 0.42;
        const yaw = kind === 'cafe' ? Math.atan2(s * other, -c * other) : Math.atan2(c, s);
        const turn = people === 2 && kind === 'bench' ? other * 0.22 : rng.range(-0.1, 0.1);
        if (!rng.chance(amount)) continue;
        this.add(rng, 'sit', {
          x: x + c * front - s * along,
          z: z + s * front + c * along,
          y,
          yaw: yaw + turn,
          rank: rank * 0.9 + 0.1 * rng.next(),
          seed,
        });
      }
    }
  }

  private addGardeners(
    rng: Random,
    streets: readonly StreetPlace[],
    free: FreeSpace,
    count: number,
  ): void {
    const { height, streetEdge, streets: all } = this.plan;
    const before = beforePaths(this.plan);
    for (let made = 0, tries = 0; made < count && tries < count * 40; tries++) {
      const place = rng.pick(streets);
      const side = rng.chance(0.5) ? 1 : -1;
      const shift = (all[place.street]!.width / 2 + 0.5) * side;
      let x = place.x - place.dz * shift;
      let z = place.z + place.dx * shift;
      const edge = before.streetEdge.sample(x, z);
      if (edge < 0.2 || !free.isFree(x, z, 0.6) || free.slope(x, z) > 0.2) continue;
      free.take(x, z, 1.4);
      made++;
      // Whoever worked where a footpath begins now steps aside, so that nobody else moves.
      for (let i = 0; i < 16 && streetEdge.sample(x, z) < 0.2; i++) {
        x += place.dx * 0.5;
        z += place.dz * 0.5;
      }
      this.add(rng, 'tend', {
        x,
        z,
        y: height.sample(x, z),
        // Away from the street, towards the plants.
        yaw: Math.atan2(-place.dz * side, place.dx * side) + rng.range(-0.5, 0.5),
      });
    }
  }

  /** Every stall has somebody behind the counter, and many have a customer. */
  private addSellers(rng: Random, amount: number): void {
    const { furniture, height } = this.plan;
    for (const { kind, x, y, z, angle } of furniture) {
      if (kind !== 'stall') continue;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const at = (front: number, along: number): { x: number; z: number } => ({
        x: x + c * front - s * along,
        z: z + s * front + c * along,
      });
      const seed = rng.next();
      const visited = rng.chance(0.6);
      const along = rng.range(-0.45, 0.45);
      // Goods need somebody who looks after them, even while the city sleeps.
      const rank = rng.next() * DORMANT;
      const look = createLook(rng, 'tend');
      if (rng.chance(0.5)) look.wears &= ~wearing('straw');
      this.add(rng, visited ? 'talk' : 'stand', {
        ...at(-0.2, along),
        y,
        yaw: Math.atan2(c, s) + rng.range(-0.12, 0.12),
        look,
        rank,
        step: 0,
        seed,
        sells: true,
      });
      const shift = along + rng.range(-0.25, 0.25);
      if (!visited || !rng.chance(amount)) continue;
      const place = at(rng.range(1.4, 1.6), shift);
      const customer = this.add(rng, 'talk', {
        ...place,
        y: height.sample(place.x, place.z),
        yaw: Math.atan2(-c, -s) + rng.range(-0.2, 0.2),
        rank: 0.2 + rng.next() * 0.6,
        // The two take turns in talking.
        step: 0.5,
        seed,
      });
      customer.look.wears &= ~wearing('chair');
    }
  }

  /** Children at the city of sand, friends at the fire, and strollers along the surf. */
  private addBeach(rng: Random, amount: number): void {
    const { furniture, height } = this.plan;
    const child = (): Look => {
      for (;;) {
        const look = createLook(rng, 'walk');
        if (look.scale < 0.8) return look;
      }
    };
    const around = (kind: string, count: number, reach: number, young: number): void => {
      const middle = furniture.find((item) => item.kind === kind);
      if (!middle) return;
      const seed = rng.next();
      for (let i = 0; i < count; i++) {
        const a = ((i + rng.range(-0.2, 0.2)) / count) * Math.PI * 2 + 0.6;
        const x = middle.x + Math.cos(a) * reach;
        const z = middle.z + Math.sin(a) * reach;
        const look = i < young ? child() : createLook(rng, 'talk');
        look.wears &= ~wearing('chair', 'cane');
        this.add(rng, 'talk', {
          x,
          z,
          y: height.sample(x, z),
          yaw: Math.atan2(middle.x - x, middle.z - z),
          look,
          rank: rng.next() * AT_SEA,
          step: i / count,
          seed,
        });
      }
    };
    around('sandcity', 4, 2.7, 3);
    around('beachfire', 5, 2.5, 1);
    for (const [from, to, count] of [
      [236, 424, 13],
      [452, 610, 6],
      [150, 226, 4],
    ] as const) {
      const route = this.strand(from, to);
      for (let i = 0; i < count; i++) {
        if (!rng.chance(amount)) continue;
        const walker = this.add(rng, 'walk', {
          route,
          reverse: rng.chance(0.5),
          lane: rng.range(-0.5, 0.5),
          at: ((i + rng.range(0, 0.7)) / count) * route.length,
          rank: rng.next() * AT_SEA,
        });
        walker.look.wears &= ~wearing('chair', 'cane');
        walker.speed = rng.range(0.8, 1.15) * pace(walker.look);
        this.locate(walker);
      }
    }
  }

  /** People who cross the footbridges, and some who stop at the railing to look at the water. */
  private addBridges(rng: Random, amount: number): void {
    for (const crossing of this.plan.crossings) {
      // Nobody hops over the pads, and the island has narrow ways around its seats.
      if (crossing.kind === 'pads' || crossing.kind === 'isle') continue;
      const { start, end } = crossing;
      const long = end - start;
      const route = this.overBridge(crossing);
      const count = Math.round(2 + long / 9);
      for (let i = 0; i < count; i++) {
        if (!rng.chance(amount)) continue;
        const walker = this.add(rng, 'walk', {
          route,
          lane: rng.range(-0.06, 0.06),
          at: ((i + rng.range(0, 0.6)) / count) * route.length,
          rank: rng.next() * 0.6,
        });
        walker.look.wears &= ~wearing('chair');
        // All at one pace, because nobody can overtake here.
        walker.speed = 0.95;
        this.locate(walker);
      }
      for (const side of [1, -1] as const) {
        if (!rng.chance(0.75 * amount)) continue;
        const px = (rng.chance(0.5) ? 1 : -1) * rng.range(0.16, 0.24) * long;
        const [x, z] = toCity(crossing, px, side * (halfAt(crossing, px) - 0.42));
        const [ax, az] = toCity(crossing, px, side * 9);
        const watcher = this.add(rng, 'stand', {
          x,
          z,
          y: wayAt(crossing, px),
          yaw: Math.atan2(ax - x, az - z) + rng.range(-0.3, 0.3),
          rank: rng.next() * 0.6,
        });
        watcher.look.wears &= ~wearing('chair');
      }
    }
  }

  /** A narrow loop over a bridge that turns on both banks. */
  private overBridge(crossing: Crossing): Route {
    const turn = 0.34;
    const from = crossing.start - 0.7;
    const to = crossing.end + 0.7;
    const way = to - from;
    const arc = Math.PI * turn;
    const length = 2 * (way + arc);
    const count = Math.round(length * 2);
    const x = new Float32Array(count);
    const y = new Float32Array(count);
    const z = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const at = (i / count) * length;
      const back = at >= way + arc;
      const along = back ? at - way - arc : at;
      const a = Math.max(0, along - way) / turn;
      const ahead = Math.min(along, way) + Math.sin(a) * turn;
      const px = back ? to - ahead : from + ahead;
      const [cx, cz] = toCity(crossing, px, Math.cos(a) * turn * (back ? 1 : -1));
      x[i] = cx;
      z[i] = cz;
      const ashore = px < crossing.start || px > crossing.end;
      y[i] = ashore ? this.plan.height.sample(cx, cz) : wayAt(crossing, px);
    }
    return { x, y, z, step: length / count, length };
  }

  /** A long loop over the sand: there close to the surf, and back a few steps higher. */
  private strand(from: number, to: number): Route {
    const turn = 1.6;
    const way = to - from;
    const arc = Math.PI * turn;
    const length = 2 * (way + arc);
    const count = Math.round(length);
    const x = new Float32Array(count);
    const y = new Float32Array(count);
    const z = new Float32Array(count);
    const things = this.plan.furniture.filter((item) => item.z > 900);
    for (let i = 0; i < count; i++) {
      const at = (i / count) * length;
      // Two straight ways and two half circles, `up` counts from the middle towards the land.
      const back = at >= way + arc;
      const along = back ? at - way - arc : at;
      const a = Math.max(0, along - way) / turn;
      const ahead = Math.min(along, way) + Math.sin(a) * turn;
      const px = back ? to - ahead : from + ahead;
      const up = Math.cos(a) * turn * (back ? 1 : -1);
      let pz = shoreAt(px) - 4.7 - up;
      // Around driftwood and boats on the side of the sea
      for (const thing of things) {
        const { hx, hz } = footprint(thing.kind, thing.size);
        const reach = Math.hypot(hx, hz) + 0.7;
        const dx = Math.abs(px - thing.x);
        if (dx < reach && Math.abs(pz - thing.z) < reach)
          pz = Math.max(pz, thing.z + Math.sqrt(reach ** 2 - dx ** 2));
      }
      x[i] = px;
      z[i] = pz;
      y[i] = this.plan.height.sample(px, pz);
    }
    return { x, y, z, step: length / count, length };
  }

  /** Moves a person along the route to where they are now. */
  private locate(r: Resident): void {
    if (!r.route) return;
    r.at += (this.time - r.seen) * r.speed * (r.reverse ? -1 : 1);
    r.at -= Math.floor(r.at / r.route.length) * r.route.length;
    r.seen = this.time;
    const s = sampleRoute(r.route, r.at, this.sample);
    r.x = s.x;
    r.y = s.y;
    r.z = s.z;
    r.yaw = r.reverse ? Math.atan2(-s.dx, -s.dz) : Math.atan2(s.dx, s.dz);
  }

  /** People that are animated now. */
  get near(): readonly Resident[] {
    return this.active;
  }

  update(
    camera: Point,
    player: Point,
    delta: number,
    bloomAt: (x: number, z: number) => number,
  ): void {
    this.time += delta;
    const { residents, active } = this;
    // Everybody else is looked at a few times per second.
    const share = Math.ceil(residents.length / (this.time < 1 ? 1 : 14));
    for (let i = 0; i < share; i++) {
      this.next = (this.next + 1) % residents.length;
      const r = residents[this.next]!;
      if (r.slot >= 0) continue;
      this.locate(r);
      const distance = Math.hypot(r.x - camera.x, r.z - camera.z);
      if (distance > ACTIVE || this.actors.available < 90) continue;
      const bloom = bloomAt(r.x, r.z);
      if (r.rank > DORMANT + (1 - DORMANT) * smoothstep(0.1, 0.75, bloom)) continue;
      r.slot = this.actors.add(r.look);
      if (r.slot < 0) continue;
      // Nobody pops up right in front of the player.
      r.shown = distance < 110 && this.time > 2 ? 0 : 1;
      r.aside = 0;
      r.pause = 0;
      r.still = r.role === 'walk' ? 0 : 1;
      active.push(r);
      const { x, z, reach, until } = this.feast;
      if (this.time < until && Math.hypot(r.x - x, r.z - z) < reach) this.rejoice(r, x, z, 0.5);
    }
    for (let i = active.length - 1; i >= 0; i--) {
      const r = active[i]!;
      const distance = Math.hypot(r.x - camera.x, r.z - camera.z);
      if (distance > KEEP || (r.rank > 1 && distance > 12)) {
        this.actors.remove(r.slot);
        r.slot = -1;
        r.seen = this.time;
        active[i] = active.at(-1)!;
        active.pop();
        continue;
      }
      this.move(r, distance, player, delta, bloomAt);
    }
  }

  /** Somebody right in front of the player, who looks along `yaw`. */
  inFront({ x, y, z }: Point, yaw: number): Resident | undefined {
    let best: Resident | undefined;
    let nearest = TALK_REACH;
    for (const r of this.active) {
      // Nobody else comes first when somebody with a name stands there as well.
      if (isKnown(best) && !isKnown(r)) continue;
      const dx = r.x - x;
      const dz = r.z - z;
      const gap = Math.hypot(dx, dz);
      const first = isKnown(r) && !isKnown(best) && gap < TALK_REACH;
      if ((gap >= nearest && !first) || Math.abs(r.y - y) > 1.6 || r.shown < 1) continue;
      if (-Math.sin(yaw) * dx - Math.cos(yaw) * dz < gap * 0.8) continue;
      nearest = gap;
      best = r;
    }
    return best;
  }

  /** Lets somebody stop, turn to the player and wave. */
  greet(r: Resident, { x, z }: Point): void {
    r.talk = TALK_TIME;
    r.joyX = x;
    r.joyZ = z;
    r.waved = this.time;
    if (r.role !== 'tend' && !has(r.look, 'parasol')) r.wave = WAVE_TIME;
  }

  /** Everybody within `reach` turns to a place and is happy, as soon as the light gets there. */
  celebrate(x: number, z: number, reach: number, speed: number): void {
    for (const r of this.active) {
      const distance = Math.hypot(r.x - x, r.z - z);
      if (distance < reach && r.joy === 0) this.rejoice(r, x, z, distance / speed);
    }
    this.feast = { x, z, reach, until: this.time + 7 };
  }

  private rejoice(r: Resident, x: number, z: number, delay: number): void {
    r.joy = JOY_TIME + delay + r.seed * 0.5;
    r.joyX = x;
    r.joyZ = z;
  }

  private move(
    r: Resident,
    distance: number,
    player: Point,
    delta: number,
    bloomAt: (x: number, z: number) => number,
  ): void {
    const { actors } = this;
    if (r.shown < 1) {
      r.shown = Math.min(1, r.shown + delta * 1.4);
      const t = 1 - r.shown;
      actors.scale(r.slot, r.look.scale * (1 - t * t * t));
    }
    const dx = player.x - r.x;
    const dz = player.z - r.z;
    const gap = distance < 40 && Math.abs(player.y - r.y) < 3 ? Math.hypot(dx, dz) : 100;
    const fx = Math.sin(r.yaw);
    const fz = Math.cos(r.yaw);
    const ahead = dx * fx + dz * fz;
    const across = dx * fz - dz * fx;

    let speed = 0;
    if (r.role === 'walk' && r.route) speed = this.walk(r, gap, ahead, across, distance, delta);

    // Look at the player who passes by, as far as the neck allows.
    let look = 0;
    if (gap < 6 && r.role !== 'tend') {
      // The body of somebody who talks has turned already.
      const angle = turnTo(r.yaw + r.turn, Math.atan2(dx, dz));
      if (Math.abs(angle) < 1.9) look = clamp(angle, -1.05, 1.05);
    }
    r.head += (look - r.head) * Math.min(1, delta * 4.5);

    r.joy = Math.max(0, r.joy - delta);
    r.talk = Math.max(0, r.talk - delta);
    const turn =
      isAttentive(r) && (r.role === 'talk' || r.role === 'stand')
        ? turnTo(r.yaw, Math.atan2(r.joyX - r.x, r.joyZ - r.z))
        : 0;
    r.turn += (turn - r.turn) * Math.min(1, delta * 5);

    if (r.wave > 0) r.wave -= delta;
    else if (
      gap > 2 &&
      gap < 13 &&
      ahead > gap * 0.25 &&
      this.time - r.waved > 24 &&
      r.role !== 'tend' &&
      !has(r.look, 'parasol')
    ) {
      r.waved = this.time - (hash(r.seed * 1e6, this.time) / 4294967296) * 10;
      if (r.seed < 0.5 && bloomAt(r.x, r.z) > 0.45) r.wave = WAVE_TIME;
    }
    this.pose(r, speed);
  }

  /** Walks on, avoids others and stops when somebody is in the way. Returns the speed. */
  private walk(
    r: Resident,
    gap: number,
    ahead: number,
    across: number,
    distance: number,
    delta: number,
  ): number {
    const route = r.route!;
    let aside = 0;
    let stop = false;
    if (gap < 3.4 && ahead > -0.3) {
      const away = across > 0 ? -1 : 1;
      aside = away * clamp(1.25 - Math.abs(across), 0, 1.1);
      if (gap < 1.35 && ahead > 0.15) stop = true;
    }
    if (distance < 45) {
      const fx = Math.sin(r.yaw);
      const fz = Math.cos(r.yaw);
      for (const other of this.active) {
        if (other === r) continue;
        const ox = other.x - r.x;
        const oz = other.z - r.z;
        if (ox > 1.9 || ox < -1.9 || oz > 1.9 || oz < -1.9) continue;
        const front = ox * fx + oz * fz;
        if (front < 0.1) continue;
        const beside = ox * fz - oz * fx;
        const room = 0.62 - Math.abs(beside);
        if (room <= 0) continue;
        aside += (beside > 0.02 ? -1 : 1) * room;
      }
    }
    // Look for a moment, then find a way around.
    if (stop && r.pause < 2.6) r.pause += delta;
    else if (!stop) r.pause = Math.max(0, r.pause - delta * 0.5);
    const happy = isAttentive(r);
    const halt =
      happy ||
      (stop && r.pause < 2.6) ||
      (distance < 70 && mustWait(this.hazards, r.x, r.z, Math.sin(r.yaw), Math.cos(r.yaw)));
    r.still += ((halt ? 1 : 0) - r.still) * Math.min(1, delta * 6);
    r.aside += (clamp(aside, -1.3, 1.3) - r.aside) * Math.min(1, delta * (aside === 0 ? 1.1 : 3));

    const haste = r.seed < 0.65 ? 1 + 0.3 * this.hurry : 1;
    const speed = r.speed * haste * (1 - r.still);
    const sign = r.reverse ? -1 : 1;
    r.at += speed * delta * sign;
    r.at -= Math.floor(r.at / route.length) * route.length;
    r.seen = this.time;
    const s = sampleRoute(route, r.at, this.sample);
    const lane = r.lane + r.aside * sign;
    const beforeX = r.x;
    const beforeZ = r.z;
    r.x = s.x + s.dz * lane;
    r.z = s.z - s.dx * lane;
    r.y =
      Math.abs(lane) > 0.5 && s.y - this.plan.height.sample(s.x, s.z) < 0.03
        ? this.plan.height.sample(r.x, r.z)
        : s.y;
    const way = r.reverse ? Math.atan2(-s.dx, -s.dz) : Math.atan2(s.dx, s.dz);
    const real = Math.hypot(r.x - beforeX, r.z - beforeZ);
    // Turn into the real direction of the way when stepping aside.
    const goal =
      real > 0.002 && real < 0.5
        ? way + clamp(turnTo(way, Math.atan2(r.x - beforeX, r.z - beforeZ)), -0.6, 0.6)
        : way;
    if (happy) {
      const there = Math.atan2(r.joyX - r.x, r.joyZ - r.z);
      r.yaw += turnTo(r.yaw, there) * Math.min(1, delta * 5);
    } else r.yaw += turnTo(r.yaw, goal) * Math.min(1, delta * 7);
    r.step +=
      (real < 0.5 ? real : speed * delta) /
      ((has(r.look, 'chair') ? CHAIR_STRIDE : STRIDE) * r.look.scale);
    return speed;
  }

  private pose(r: Resident, speed: number): void {
    const { actors, time } = this;
    const joy =
      r.joy < JOY_TIME && r.role !== 'tend'
        ? smoothstep(0, 0.6, r.joy) * smoothstep(JOY_TIME, JOY_TIME - 0.6, r.joy)
        : 0;
    const cheers = r.seed < 0.55;
    // Children and some others jump for joy.
    const held = isHeld(r.look);
    const jumps = r.role !== 'sit' && !held && cheers && (r.seed < 0.2 || r.look.scale < 0.8);
    const hop = jumps ? joy * 0.13 * Math.abs(Math.sin((time * 1.7 + r.seed * 9) * Math.PI)) : 0;
    actors.place(r.slot, r.x, r.y + hop, r.z, r.yaw + r.turn);
    const slow = time * 0.115 + r.seed * 7;
    if (held) {
      const chair = has(r.look, 'chair');
      const still = speed > 0 ? r.still : 1;
      if (chair) actors.animate(r.slot, ROLL, r.step, ROLL_REST, r.step, still);
      else actors.animate(r.slot, CANE, r.step, CANE_REST, slow, still);
    } else if (r.role === 'walk') {
      actors.animate(r.slot, WALK, r.step, IDLE, slow, speed > 0 ? r.still : 1);
    } else if (r.role === 'talk') {
      // Everybody in the group has a turn in talking.
      const turn = (time * 0.09 + r.seed * 11 + r.step) % 1;
      const speaking = smoothstep(0.02, 0.07, turn) * smoothstep(0.5, 0.42, turn);
      actors.animate(r.slot, LISTEN, slow, TALK, time * 0.16 + r.seed * 3, speaking);
    } else if (r.role === 'sit') {
      actors.animate(r.slot, SIT, slow, SIT, slow, 0);
    } else if (r.role === 'tend') {
      actors.animate(r.slot, TEND, time * 0.19 + r.seed * 9, TEND, slow, 0);
    } else {
      actors.animate(r.slot, r.seed < 0.5 ? LOOK : IDLE, slow, IDLE, slow, 0);
    }
    const t = r.wave > 0 ? r.wave / WAVE_TIME : 0;
    const waving = smoothstep(0, 0.16, t) * smoothstep(1, 0.84, t);
    if (held) {
      // The other hand stays on the cane or the wheel.
      const most = Math.max(joy, waving);
      actors.gesture(r.slot, r.head, WAVE_LEFT, 0, most > 0 ? 1 + most : 0);
      return;
    }
    const parasol = has(r.look, 'parasol');
    const basket = has(r.look, 'basket');
    if (joy > 0 && !parasol) {
      // A hand that is busy lets the other one wave.
      const hands = basket ? WAVE : cheers ? CHEER : CLAP;
      actors.gesture(r.slot, r.head, hands, Math.max(joy, waving), basket ? 1 : 1 + joy);
      return;
    }
    actors.gesture(r.slot, r.head, parasol ? PARASOL : WAVE, parasol ? 1 : waving, basket ? 1 : 0);
  }
}

const WALK = clip('walk');
const IDLE = clip('idle');
const TALK = clip('talk');
const LISTEN = clip('listen');
const SIT = clip('sit');
const TEND = clip('tend');
const LOOK = clip('look');
const WAVE = clip('wave');
const WAVE_LEFT = clip('waveLeft');
const CANE = clip('cane');
const CANE_REST = clip('caneRest');
const ROLL = clip('roll');
const ROLL_REST = clip('rollRest');
const PARASOL = clip('parasol');
const CHEER = clip('cheer');
const CLAP = clip('clap');

/** A place on the middle line of a street. */
export interface StreetPlace {
  street: number;
  at: number;
  x: number;
  z: number;
  dx: number;
  dz: number;
}

/** Many places on streets. Lively quarters, squares and the banks of the canals get most of them. */
export function pickStreets(plan: CityPlan, rng: Random): StreetPlace[] {
  const centres = [
    ...DISTRICTS.map(({ x, z }) => ({ x, z, weight: 2.6 })),
    ...SITES.map(({ x, z }) => ({ x, z, weight: 1.4 })),
    { x: START.x, z: START.z, weight: 2.4 },
  ];
  const result: StreetPlace[] = [];
  plan.streets.forEach((street: PlannedStreet, index) => {
    const { line, bridge, kind } = street;
    for (let i = 2; i < line.x.length - 2; i++) {
      if (bridge[i] || bridge[i - 1] || bridge[i + 1]) continue;
      const x = line.x[i]!;
      const z = line.z[i]!;
      let weight =
        districtAt(x, z).density * (kind === 'promenade' ? 1.5 : kind === 'avenue' ? 1.7 : 1);
      for (const c of centres) {
        weight += c.weight * Math.exp(-((x - c.x) ** 2 + (z - c.z) ** 2) / 11000);
      }
      if (rng.next() * 3.4 > weight) continue;
      const dx = line.x[i + 1]! - line.x[i - 1]!;
      const dz = line.z[i + 1]! - line.z[i - 1]!;
      const l = Math.hypot(dx, dz) || 1;
      result.push({ street: index, at: line.at[i]!, x, z, dx: dx / l, dz: dz / l });
    }
  });
  return result;
}
