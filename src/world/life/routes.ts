import { GLASS } from '../towers/hall.ts';
import { landmarkFeet } from '../towers/landmark.ts';
import type { CityPlan, PlannedStreet } from '../plan/plan.ts';
import { SpatialHash } from '../plan/raster.ts';
import { findCrossings } from '../plan/streets.ts';
import { clamp, type Random } from '../random.ts';
import type { Furniture } from '../street/furniture.ts';
import { footprint } from '../street/kinds.ts';
import { beside, isStation, platformHeight, type Station } from './stations.ts';
import { DECK } from './tram.ts';

/** A closed way through the city with points at an even spacing. */
export interface Route {
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  /** Distance between two points. */
  step: number;
  length: number;
}

export interface RouteSample {
  x: number;
  y: number;
  z: number;
  /** Direction of travel. */
  dx: number;
  dz: number;
}

/** Position after a distance on a closed route. Writes to `out`, so that nothing is allocated. */
export function sampleRoute(route: Route, distance: number, out: RouteSample): RouteSample {
  const { x, y, z, step } = route;
  const count = x.length;
  let at = (distance / step) % count;
  if (at < 0) at += count;
  const i = Math.min(Math.floor(at), count - 1);
  const f = at - i;
  const j = i + 1 === count ? 0 : i + 1;
  const k = j + 1 === count ? 0 : j + 1;
  const h = i === 0 ? count - 1 : i - 1;
  out.x = x[i]! + (x[j]! - x[i]!) * f;
  out.y = y[i]! + (y[j]! - y[i]!) * f;
  out.z = z[i]! + (z[j]! - z[i]!) * f;
  // The direction changes smoothly from point to point.
  const dx = (x[j]! - x[h]!) * (1 - f) + (x[k]! - x[i]!) * f;
  const dz = (z[j]! - z[h]!) * (1 - f) + (z[k]! - z[i]!) * f;
  const length = Math.hypot(dx, dz) || 1;
  out.dx = dx / length;
  out.dz = dz / length;
  return out;
}

export const emptySample = (): RouteSample => ({ x: 0, y: 0, z: 0, dx: 1, dz: 0 });

/** One point of a way: place, height of a bridge deck or -100, distance to the edge of the street. */
type Mark = [x: number, z: number, deck: number, half: number];

interface Junction {
  at: number;
  other: number;
  otherAt: number;
}

/** Metres from the middle of the lily to people who walk around it. */
const AROUND = GLASS + 2.1;

/** The streets cross where the lily stands. Everybody walks around its hall. */
function aroundHall(mark: Mark): void {
  const away = Math.hypot(mark[0], mark[1]);
  if (away >= AROUND || mark[2] > -50) return;
  // Exactly in the middle there is no direction, any will do.
  const a = away < 0.01 ? 0 : Math.atan2(mark[1], mark[0]);
  mark[0] = Math.cos(a) * AROUND;
  mark[1] = Math.sin(a) * AROUND;
}

/** Moves a mark out of something with four sides, through the nearest one. */
function leave(
  mark: Mark,
  { x, z, angle, hx, hz }: { x: number; z: number; angle: number; hx: number; hz: number },
): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = mark[0] - x;
  const dz = mark[1] - z;
  const front = dx * c + dz * s;
  const along = dz * c - dx * s;
  const a = hx + 0.45 - Math.abs(front);
  const b = hz + 0.45 - Math.abs(along);
  if (a <= 0 || b <= 0) return;
  if (a < b) {
    const move = a * (front < 0 ? -1 : 1);
    mark[0] += c * move;
    mark[1] += s * move;
  } else {
    const move = b * (along < 0 ? -1 : 1);
    mark[0] -= s * move;
    mark[1] += c * move;
  }
}

/** Finds ways through the street network. */
export class RoutePlanner {
  private readonly plan: CityPlan;
  private readonly junctions: Junction[][];
  private readonly furniture = new SpatialHash<Furniture>(16);
  private readonly stations: readonly Station[];
  private readonly feet = landmarkFeet();
  /** Round places that everybody walks around. */
  readonly stages: { x: number; z: number; r: number }[] = [];

  constructor(plan: CityPlan) {
    this.plan = plan;
    this.stations = plan.furniture.filter(isStation);
    for (const item of plan.furniture) {
      if (item.kind !== 'floor' && item.kind !== 'garland')
        this.furniture.add(item.x, item.z, item);
    }
    this.junctions = plan.streets.map(() => []);
    for (const { a, b, atA, atB } of findCrossings(plan.streets)) {
      this.junctions[a]!.push({ at: atA, other: b, otherAt: atB });
      this.junctions[b]!.push({ at: atB, other: a, otherAt: atA });
    }
    for (const list of this.junctions) list.sort((m, n) => m.at - n.at);
  }

  /**
   * A closed way that starts on a street, follows the network and returns on the other side of
   * the streets. `offset` is the distance to the middle for a street of a given half width.
   */
  loop(
    rng: Random,
    street: number,
    at: number,
    length: number,
    offset: (half: number) => number,
    step = 1.2,
    /** Distance to the edge of platforms, where the doors of the trams open. */
    doors = 0,
  ): Route | undefined {
    const way = this.wander(rng, street, at, length);
    if (way.length < 8) return undefined;
    for (let pass = 0; pass < 3; pass++) relax(way, false);
    const there = side(way, offset);
    const back = side(way.toReversed(), offset);
    let ring = [...round(there, back), ...round(back, there)];
    // Evened out after every push, or people would jump across the hall.
    for (let pass = 0; pass < 4; pass++) {
      for (const mark of ring) this.around(mark);
      ring = spread(ring, step);
    }
    for (let pass = 0; pass < 6; pass++) relax(ring, true);
    for (const mark of ring) this.keepOnStreet(mark);
    for (let pass = 0; pass < 3; pass++) {
      relax(ring, true);
      for (const mark of ring) this.passFurniture(mark, doors);
    }
    relax(ring, true);
    return this.finish(ring, step);
  }

  /** Marks along the middle of streets, with turns at crossings. */
  private wander(rng: Random, first: number, start: number, length: number): Mark[] {
    const { streets } = this.plan;
    const way: Mark[] = [];
    let index = first;
    let at = start;
    let direction = rng.chance(0.5) ? 1 : -1;
    let walked = 0;
    let previous = -1;
    for (let turns = 0; turns < 24 && walked < length; turns++) {
      const street = streets[index]!;
      const end = direction > 0 ? street.line.length : 0;
      let exit: Junction | undefined;
      const list = this.junctions[index]!;
      for (let k = 0; k < list.length; k++) {
        const junction = list[direction > 0 ? k : list.length - 1 - k]!;
        const ahead = (junction.at - at) * direction;
        if (ahead < 12 || junction.other === previous) continue;
        const isLast = (end - junction.at) * direction < 12;
        if (!isLast && !rng.chance(0.32)) continue;
        exit = junction;
        break;
      }
      const stop = exit
        ? exit.at
        : clamp(at + direction * (length - walked), 0, street.line.length);
      collect(street, at, stop, way);
      walked += Math.abs(stop - at);
      if (!exit) break;
      const next = streets[exit.other]!;
      previous = index;
      index = exit.other;
      at = exit.otherAt;
      const room = next.line.length - at;
      direction = room < 20 ? -1 : at < 20 ? 1 : rng.chance(0.5) ? 1 : -1;
    }
    return way;
  }

  private keepOnStreet(mark: Mark): void {
    if (mark[2] > -50) return;
    const { streetEdge, water } = this.plan;
    for (let pass = 0; pass < 6; pass++) {
      const [x, z] = mark;
      const edge = streetEdge.sample(x, z);
      const wet = 1.1 - water.edge.sample(x, z);
      const raster = wet > 0 ? water.edge : streetEdge;
      const miss = wet > 0 ? wet : edge + 0.55;
      if (miss <= 0) return;
      const gx = raster.sample(x + 1.5, z) - raster.sample(x - 1.5, z);
      const gz = raster.sample(x, z + 1.5) - raster.sample(x, z - 1.5);
      const l = Math.hypot(gx, gz) || 1;
      const move = (Math.min(miss, 1) + 0.05) * (wet > 0 ? 1 : -1);
      mark[0] += (gx / l) * move;
      mark[1] += (gz / l) * move;
    }
  }

  private around(mark: Mark): void {
    aroundHall(mark);
    for (const { x, z, r } of this.stages) {
      const away = Math.hypot(mark[0] - x, mark[1] - z);
      if (away >= r) continue;
      const share = r / Math.max(away, 0.01);
      mark[0] = x + (mark[0] - x) * share;
      mark[1] = z + (mark[1] - z) * share;
    }
  }

  /** Leads around benches, stalls and planters. */
  private passFurniture(mark: Mark, doors: number): void {
    this.around(mark);
    if (Math.hypot(mark[0], mark[1]) < 30) for (const foot of this.feet) leave(mark, foot);
    this.furniture.some(mark[0], mark[1], 8, (item) => {
      leave(mark, { ...item, ...footprint(item.kind, item.size) });
      return false;
    });
    const move = beside(this.stations, mark[0], mark[1], doors);
    if (move) {
      mark[0] += move[0];
      mark[1] += move[1];
    }
  }

  private finish(ring: readonly Mark[], step: number): Route {
    const count = ring.length;
    const route: Route = {
      x: new Float32Array(count),
      y: new Float32Array(count),
      z: new Float32Array(count),
      step,
      length: count * step,
    };
    ring.forEach(([x, z, deck], i) => {
      route.x[i] = x;
      route.z[i] = z;
      route.y[i] = Math.max(
        this.plan.height.sample(x, z),
        deck > -50 ? deck : -100,
        platformHeight(this.stations, x, z) ?? -100,
      );
    });
    return route;
  }
}

function collect(street: PlannedStreet, from: number, to: number, way: Mark[]): void {
  const { line, y, bridge, width } = street;
  const direction = Math.sign(to - from);
  const count = line.x.length;
  for (let k = 0; k < count; k++) {
    const i = direction > 0 ? k : count - 1 - k;
    const at = line.at[i]!;
    // Close to a crossing the corner is left out, so that the way can cut it in a curve.
    if ((at - from) * direction < 4 || (to - at) * direction < 4) continue;
    const carried = bridge[i] || bridge[i - 1] || bridge[i + 1];
    way.push([line.x[i]!, line.z[i]!, carried ? y[i]! + DECK : -100, width / 2]);
  }
}

/** Moves every point towards the middle of its neighbours. */
function relax(marks: Mark[], closed: boolean): void {
  const count = marks.length;
  let [px, pz] = marks[closed ? count - 1 : 0]!;
  for (let i = closed ? 0 : 1; i < count - (closed ? 0 : 1); i++) {
    const mark = marks[i]!;
    const next = marks[(i + 1) % count]!;
    const [x, z] = mark;
    mark[0] = x * 0.5 + (px + next[0]) * 0.25;
    mark[1] = z * 0.5 + (pz + next[1]) * 0.25;
    px = x;
    pz = z;
  }
}

/** The same way moved to its right side. */
function side(way: readonly Mark[], offset: (half: number) => number): Mark[] {
  let shift = offset(way[0]![3]);
  return way.map(([x, z, deck, half], i) => {
    const a = way[Math.max(0, i - 1)]!;
    const b = way[Math.min(way.length - 1, i + 1)]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    shift += (offset(half) - shift) * 0.4;
    return [x - (dz / l) * shift, z + (dx / l) * shift, deck, half];
  });
}

/** Adds a half circle that leads from the end of a line to the start of the next one. */
function round(line: readonly Mark[], next: readonly Mark[]): Mark[] {
  const a = line.at(-1)!;
  const b = next[0]!;
  const cx = (a[0] + b[0]) / 2;
  const cz = (a[1] + b[1]) / 2;
  const rx = a[0] - cx;
  const rz = a[1] - cz;
  const result = [...line];
  for (let i = 1; i < 6; i++) {
    const t = (i / 6) * Math.PI;
    // From the right side to the left side, so the curve turns to the left.
    const c = Math.cos(t);
    const s = -Math.sin(t);
    result.push([cx + rx * c - rz * s, cz + rz * c + rx * s, a[2], a[3]]);
  }
  return result;
}

/** Points at an even spacing along a closed line. */
function spread(marks: readonly Mark[], step: number): Mark[] {
  const at = [0];
  for (let i = 1; i <= marks.length; i++) {
    const a = marks[i - 1]!;
    const b = marks[i % marks.length]!;
    at.push(at[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = at.at(-1)!;
  const count = Math.max(4, Math.round(total / step));
  const result: Mark[] = [];
  let segment = 1;
  for (let i = 0; i < count; i++) {
    const target = (total * i) / count;
    while (segment < marks.length && at[segment]! < target) segment++;
    const a = marks[segment - 1]!;
    const b = marks[segment % marks.length]!;
    const f = clamp((target - at[segment - 1]!) / (at[segment]! - at[segment - 1]! || 1), 0, 1);
    const both = a[2] > -50 && b[2] > -50;
    result.push([
      a[0] + (b[0] - a[0]) * f,
      a[1] + (b[1] - a[1]) * f,
      both ? a[2] + (b[2] - a[2]) * f : -100,
      a[3],
    ]);
  }
  return result;
}
