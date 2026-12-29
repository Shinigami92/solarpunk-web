import type { CityPlan } from '../plan/plan.ts';
import { START } from '../plan/layout.ts';
import { SpatialHash } from '../plan/raster.ts';
import { clamp, lerp, Random, smoothstep } from '../random.ts';
import type { FreeSpace } from './places.ts';

/** Metres between two drones that wait for somebody. */
const APART = 165;
/** How high they fly above the ground. */
const HIGH = 1.95;
const GREET = 3.8;
/** Way to a seed as the crow flies, and along the ground. */
const NEAREST = 38;
const FARTHEST = 300;
const LONGEST = 460;
/** The drone flies this far ahead, and waits when the player falls back. */
const AHEAD = 7.5;
const FAST = 13;
/** Whoever stays this far behind for some seconds doesn't want to be led any more. */
const LOST = 65;
const PATIENCE = 14;
/** A drone that was whistled for starts at most this far away, and needs these seconds. */
const COME = 34;
const VISIT = 2.1;
const CELL = 4;

interface Point {
  x: number;
  y: number;
  z: number;
}

export interface Goal extends Point {
  id: number;
}

export interface Courier extends Point {
  yaw: number;
  pitch: number;
  roll: number;
  /** 1 with open eyes, 0 while they blink. */
  eyes: number;
  /** Glows brighter while it leads somebody. */
  glow: number;
  state: 'waits' | 'leads' | 'shows' | 'cheers' | 'comes';
}

/** The way of a drone to somebody who has whistled. */
interface Visit {
  from: Point;
  to: Point;
  goals: readonly Goal[];
  time: number;
}

interface Trip {
  goal: Goal;
  path: Point[];
  /** Metres along the path up to each of its points. */
  run: number[];
  at: number;
  speed: number;
  lost: number;
}

interface Mind {
  drone: Courier;
  post: Point;
  trip: Trip | undefined;
  visit: Visit | undefined;
  phase: number;
  blink: number;
  cheer: number;
}

/** Height of streets and bridges, and of the land everywhere else. */
class Surface {
  private readonly plan: CityPlan;
  private readonly decks = new SpatialHash<Point>(16);

  constructor(plan: CityPlan) {
    this.plan = plan;
    for (const { line, y, bridge } of plan.streets) {
      for (let i = 0; i < line.x.length; i++) {
        if (bridge[i])
          this.decks.add(line.x[i]!, line.z[i]!, { x: line.x[i]!, y: y[i]!, z: line.z[i]! });
      }
    }
  }

  at(x: number, z: number): number {
    const land = Math.max(0, this.plan.height.sample(x, z));
    let best = 12;
    let deck = land;
    this.decks.some(x, z, best, (point) => {
      const far = Math.hypot(point.x - x, point.z - z);
      if (far < best) {
        best = far;
        deck = point.y;
      }
      return false;
    });
    return this.plan.streetEdge.sample(x, z) < 1 ? Math.max(land, deck) : land;
  }
}

/** Shortest way over streets, bridges and open ground, on a grid. */
class Finder {
  private readonly plan: CityPlan;
  private readonly free: FreeSpace;

  constructor(plan: CityPlan, free: FreeSpace) {
    this.plan = plan;
    this.free = free;
  }

  /** Seconds per metre, or infinity where nobody can walk. */
  private cost(x: number, z: number): number {
    if (Math.max(Math.abs(x), Math.abs(z)) > 985) return Infinity;
    if (this.plan.streetEdge.sample(x, z) < -0.9) return 1;
    return this.free.isFree(x, z, 1.1) && this.free.slope(x, z) < 0.55 ? 1.35 : Infinity;
  }

  find(from: Point, to: Point): { x: number; z: number }[] | undefined {
    const size = Math.ceil((FARTHEST * 2) / CELL);
    const left = Math.min(from.x, to.x) - (size * CELL - Math.abs(from.x - to.x)) / 2;
    const top = Math.min(from.z, to.z) - (size * CELL - Math.abs(from.z - to.z)) / 2;
    const cell = (p: Point): number =>
      Math.round((p.z - top) / CELL) * size + Math.round((p.x - left) / CELL);
    const place = (i: number) => ({
      x: left + (i % size) * CELL,
      z: top + Math.floor(i / size) * CELL,
    });
    const start = cell(from);
    const end = cell(to);
    const costs = new Map<number, number>();
    const costAt = (i: number): number => {
      let value = costs.get(i);
      if (value === undefined) {
        const { x, z } = place(i);
        // The ends are fine, wherever they are.
        value = i === start || i === end ? 1 : this.cost(x, z);
        costs.set(i, value);
      }
      return value;
    };
    const best = new Map([[start, 0]]);
    const before = new Map<number, number>();
    const goal = place(end);
    const heap: [number, number][] = [[0, start]];
    const push = (item: [number, number]): void => {
      let i = heap.push(item) - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (heap[up]![0] <= heap[i]![0]) break;
        [heap[up], heap[i]] = [heap[i]!, heap[up]!];
        i = up;
      }
    };
    const pop = (): [number, number] => {
      const first = heap[0]!;
      const last = heap.pop()!;
      if (heap.length > 0) {
        heap[0] = last;
        for (let i = 0; ;) {
          let next = i;
          for (const child of [i * 2 + 1, i * 2 + 2])
            if (child < heap.length && heap[child]![0] < heap[next]![0]) next = child;
          if (next === i) break;
          [heap[next], heap[i]] = [heap[i]!, heap[next]!];
          i = next;
        }
      }
      return first;
    };
    while (heap.length > 0) {
      const [, at] = pop();
      if (at === end) {
        const way = [end];
        while (way.at(-1) !== start) way.push(before.get(way.at(-1)!)!);
        return way.toReversed().map(place);
      }
      const spent = best.get(at)!;
      if (spent > LONGEST * 1.4) return undefined;
      const column = at % size;
      const row = Math.floor(at / size);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx === 0 && dz === 0) || column + dx < 0 || column + dx >= size) continue;
          if (row + dz < 0 || row + dz >= size) continue;
          const next = at + dz * size + dx;
          const cost = costAt(next);
          if (cost === Infinity) continue;
          // No short cuts past the corners of houses.
          if (dx && dz && (costAt(at + dx) === Infinity || costAt(at + dz * size) === Infinity)) {
            continue;
          }
          const total = spent + cost * CELL * Math.hypot(dx, dz);
          if (total >= (best.get(next) ?? Infinity)) continue;
          best.set(next, total);
          before.set(next, at);
          const p = place(next);
          push([total + Math.hypot(goal.x - p.x, goal.z - p.z), next]);
        }
      }
    }
    return undefined;
  }
}

/** Messenger drones that wait at the side of the streets and lead whoever asks to a hidden seed. */
export class Couriers {
  readonly drones: readonly Courier[];
  /** Jun's drone, which flies races. Whoever holds the race moves it. */
  readonly racer: Courier;
  private readonly minds: Mind[];
  private readonly surface: Surface;
  private readonly finder: Finder;

  constructor(plan: CityPlan, free: FreeSpace, racer: Point = { x: 0, y: -100, z: 0 }) {
    this.surface = new Surface(plan);
    this.finder = new Finder(plan, free);
    const rng = new Random(6113);
    this.minds = this.posts(plan, free).map((post) => ({
      post,
      drone: {
        ...post,
        yaw: rng.range(0, 6.28),
        pitch: 0,
        roll: 0,
        eyes: 1,
        glow: 0,
        state: 'waits' as const,
      },
      trip: undefined,
      visit: undefined,
      phase: rng.range(0, 30),
      blink: rng.range(1, 5),
      cheer: 0,
    }));
    this.racer = {
      ...racer,
      yaw: 0,
      pitch: 0,
      roll: 0,
      eyes: 1,
      glow: 1,
      state: 'leads',
    };
    this.drones = [...this.minds.map(({ drone }) => drone), this.racer];
  }

  /** Free places beside the streets, all over the city. */
  private posts(plan: CityPlan, free: FreeSpace): Point[] {
    const found: Point[] = [];
    const add = (x: number, z: number, apart: number): void => {
      if (found.some((p) => Math.hypot(p.x - x, p.z - z) < apart)) return;
      if (Math.max(Math.abs(x), Math.abs(z)) > 930 || !free.isFree(x, z, 1.3)) return;
      found.push({ x, y: this.surface.at(x, z) + HIGH, z });
    };
    // The first one waits where everybody comes by at the beginning.
    const sides = plan.streets.flatMap(({ line, width }) =>
      Array.from({ length: Math.floor(line.x.length / 3) }, (_, k) => {
        const i = k * 3;
        const j = Math.min(line.x.length - 1, i + 1);
        const h = Math.max(0, i - 1);
        const dx = line.x[j]! - line.x[h]!;
        const dz = line.z[j]! - line.z[h]!;
        const l = Math.hypot(dx, dz) || 1;
        const out = width / 2 + 1.4;
        return [1, -1].map((side) => ({
          x: line.x[i]! - (dz / l) * out * side,
          z: line.z[i]! + (dx / l) * out * side,
        }));
      }).flat(),
    );
    const from = ({ x, z }: { x: number; z: number }): number =>
      Math.abs(Math.hypot(x - START.x, z - START.z) - 48);
    for (const { x, z } of sides.toSorted((a, b) => from(a) - from(b))) add(x, z, APART);
    return found;
  }

  /** The drone that the player could ask now. */
  inFront({ x, y, z }: Point, yaw: number): Courier | undefined {
    return this.drones.find((drone) => {
      if (drone.state !== 'waits') return false;
      const dx = drone.x - x;
      const dz = drone.z - z;
      const far = Math.hypot(dx, dz);
      if (far > GREET || Math.abs(drone.y - HIGH - y) > 2.5) return false;
      return far < 1 || (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / far > 0.6;
    });
  }

  /** Called when a drone that was whistled for has arrived. `leads` is false if it knows nothing. */
  onVisit: (leads: boolean, place: Point) => void = () => {};

  /**
   * The nearest drone flies to somebody who whistles and leads on from there. Returns false if none
   * is free, or if one is already on its way.
   */
  call({ x, y, z }: Point, yaw: number, goals: readonly Goal[]): boolean {
    const away = ({ drone }: Mind): number => Math.hypot(drone.x - x, drone.z - z);
    const busy = this.minds.some((mind) => mind.visit || (mind.trip && away(mind) < LOST));
    const free = this.minds.filter(({ drone }) => drone.state === 'waits');
    if (busy || free.length === 0) return false;
    const mind = free.reduce((a, b) => (away(a) < away(b) ? a : b));
    const { drone } = mind;
    // It comes down from the sky, in the view of the player.
    const from =
      away(mind) < COME
        ? { x: drone.x, y: drone.y, z: drone.z }
        : {
            x: x - Math.sin(yaw - 0.5) * COME,
            y: y + COME * 0.55,
            z: z - Math.cos(yaw - 0.5) * COME,
          };
    const ahead = { x: x - Math.sin(yaw) * 4.6, z: z - Math.cos(yaw) * 4.6 };
    const ground = this.surface.at(ahead.x, ahead.z);
    const to = { ...ahead, y: Math.max(ground, y) + HIGH - 0.1 };
    mind.visit = { from, to, goals, time: 0 };
    drone.state = 'comes';
    return true;
  }

  private comes(mind: Mind, visit: Visit, delta: number): void {
    const { drone, post } = mind;
    const { from, to } = visit;
    visit.time += delta;
    const t = clamp(visit.time / VISIT, 0, 1);
    // Fast at first, then it brakes with its nose up.
    const share = 1 - (1 - t) ** 3;
    drone.x = lerp(from.x, to.x, share);
    drone.y = lerp(from.y, to.y, 1 - (1 - t) ** 2.2);
    drone.z = lerp(from.z, to.z, share);
    drone.yaw = Math.atan2(to.x - from.x, to.z - from.z);
    drone.pitch = lerp(0.42, -0.3, smoothstep(0.1, 0.75, t)) * smoothstep(1, 0.85, t);
    drone.roll = Math.sin(t * Math.PI * 2) * 0.2 * (1 - t);
    drone.glow = 1;
    if (t < 1) return;
    mind.visit = undefined;
    Object.assign(post, to);
    drone.state = 'waits';
    this.onVisit(this.ask(drone, visit.goals), to);
  }

  /** Starts to lead the player to one of the goals. Returns false when none is near. */
  ask(drone: Courier, goals: readonly Goal[]): boolean {
    const mind = this.minds.find((one) => one.drone === drone);
    if (!mind) return false;
    const near = goals
      .map((goal) => ({ goal, far: Math.hypot(goal.x - drone.x, goal.z - drone.z) }))
      .filter(({ far }) => far > NEAREST && far < FARTHEST)
      .toSorted((a, b) => a.far - b.far)
      .slice(0, 6);
    for (const { goal } of near) {
      const way = this.wayTo(drone, goal);
      if (!way || way.run.at(-1)! > LONGEST) continue;
      mind.trip = { goal, ...way, at: 0, speed: 0, lost: 0 };
      drone.state = 'leads';
      return true;
    }
    return false;
  }

  /** Shortest way through the streets, with the metres up to each of its points. */
  wayTo(from: Point, to: Point): { path: Point[]; run: number[] } | undefined {
    const way = this.finder.find(from, to);
    if (!way) return undefined;
    const path = this.smooth(from, way, to);
    const run = [0];
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1]!, path[i]!];
      run.push(run[i - 1]! + Math.hypot(b.x - a.x, b.z - a.z));
    }
    return { path, run };
  }

  private smooth(drone: Point, way: { x: number; z: number }[], goal: Point): Point[] {
    let line = [{ x: drone.x, z: drone.z }, ...way.slice(1, -1), { x: goal.x, z: goal.z }];
    for (let pass = 0; pass < 3; pass++) {
      line = line.map((p, i) => {
        const a = line[i - 1];
        const b = line[i + 1];
        return a && b ? { x: (a.x + p.x * 2 + b.x) / 4, z: (a.z + p.z * 2 + b.z) / 4 } : p;
      });
    }
    return line.map(({ x, z }, i) => ({
      x,
      y:
        i === 0
          ? drone.y
          : Math.max(this.surface.at(x, z), i === line.length - 1 ? goal.y : 0) + HIGH,
      z,
    }));
  }

  /** `has` tells whether a goal has been found in the meantime. */
  update(player: Point, delta: number, has: (id: number) => boolean): void {
    if (delta <= 0) return;
    for (const mind of this.minds) {
      const { drone, post } = mind;
      if (mind.visit) {
        this.comes(mind, mind.visit, delta);
        continue;
      }
      const away = Math.hypot(drone.x - player.x, drone.z - player.z);
      if (away > 220 && !mind.trip) continue;
      mind.phase += delta;
      mind.blink -= delta;
      if (mind.blink < 0) mind.blink = 1.6 + ((mind.phase * 7.3) % 3.4);
      drone.eyes = mind.blink < 0.14 ? 0.1 : 1;
      let towards = Math.atan2(player.x - drone.x, player.z - drone.z);
      let speed = 0;
      if (mind.trip) speed = this.lead(mind, mind.trip, away, delta);
      if (drone.state === 'waits' && away > 16) towards = Math.sin(mind.phase * 0.21) * 2 + post.x;
      if (speed > 1.2) towards = this.heading(mind.trip!);
      if (drone.state === 'cheers') {
        mind.cheer -= delta;
        towards = drone.yaw + 1.4;
        if (mind.cheer <= 0) drone.state = 'waits';
      }
      const turn = Math.atan2(Math.sin(towards - drone.yaw), Math.cos(towards - drone.yaw));
      const step = turn * (1 - Math.exp(-(drone.state === 'cheers' ? 8 : 4) * delta));
      drone.yaw += step;
      drone.roll = lerp(drone.roll, clamp((-step / delta) * 0.12, -0.35, 0.35), 0.1);
      drone.pitch = lerp(drone.pitch, clamp(speed * 0.035, 0, 0.4), 1 - Math.exp(-5 * delta));
      drone.glow = lerp(drone.glow, drone.state === 'waits' ? 0 : 1, 1 - Math.exp(-3 * delta));
      const at = mind.trip ? this.along(mind.trip) : post;
      const bob = Math.sin(mind.phase * 1.7) * 0.07 + Math.sin(mind.phase * 0.9) * 0.05;
      const jump = drone.state === 'cheers' ? Math.abs(Math.sin(mind.cheer * 5)) * 0.35 : 0;
      drone.x = at.x;
      drone.z = at.z;
      drone.y = at.y + bob + jump;
      if (mind.trip && has(mind.trip.goal.id)) {
        Object.assign(post, at);
        mind.trip = undefined;
        mind.cheer = 1.9;
        drone.state = 'cheers';
      }
    }
  }

  private lead({ drone, post }: Mind, trip: Trip, away: number, delta: number): number {
    const length = trip.run.at(-1)!;
    const wish = clamp((AHEAD + 4 - away) / 4, 0, 1) * FAST;
    trip.speed += clamp(wish - trip.speed, -16 * delta, 9 * delta);
    trip.at = Math.min(length, trip.at + trip.speed * delta);
    if (trip.at >= length) {
      drone.state = 'shows';
      trip.speed = 0;
    }
    trip.lost = away > LOST ? trip.lost + delta : 0;
    if (trip.lost > PATIENCE) {
      Object.assign(post, this.along(trip));
      this.minds.find((mind) => mind.drone === drone)!.trip = undefined;
      drone.state = 'waits';
    }
    return trip.speed;
  }

  private segment({ run, at }: Trip): number {
    let i = 1;
    while (i < run.length - 1 && run[i]! < at) i++;
    return i;
  }

  private along(trip: Trip): Point {
    const i = this.segment(trip);
    const [a, b] = [trip.path[i - 1]!, trip.path[i]!];
    const t = clamp((trip.at - trip.run[i - 1]!) / (trip.run[i]! - trip.run[i - 1]! || 1), 0, 1);
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) };
  }

  private heading(trip: Trip): number {
    const i = this.segment(trip);
    const [a, b] = [trip.path[i - 1]!, trip.path[i]!];
    return Math.atan2(b.x - a.x, b.z - a.z);
  }
}
