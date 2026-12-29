import type { CityPlan, PlannedStreet } from '../plan/plan.ts';
import { DISTRICTS, SITES } from '../plan/layout.ts';
import { distanceToSegment } from '../polyline.ts';
import { clamp, lerp, smoothstep } from '../random.ts';

/** Decks of bridges lie a little above the planned line of the street. */
export const DECK = 0.06;
/** Length of one of the three sections of a tram, from joint to joint. */
export const SECTION = 9.2;
export const SECTIONS = 3;
export const TRAM_WIDTH = 2.5;
export const LENGTH = SECTION * SECTIONS;
/** Distance of each track to the middle of the street. */
export const TRACK = 2.15;
/** Distance of each rail to the middle of its track. */
export const GAUGE = 0.72;
/** From here to the end of a line, trams change to the other track. */
export const TURNOUT = LENGTH + 52;
const STEP = 3;
const CRUISE = 11.5;
const ACCELERATE = 1;
const BRAKE = 1.15;
/** Sideways push in bends that standing passengers accept, in metres per second squared. */
const COMFORT = 1.05;
/** Seconds at a stop, and how long before the departure the doors begin to close. */
const DWELL = 13;
export const CLOSING = 2.8;
const DOOR_TIME = 1.1;
/** Metres of a round trip for each tram of a line. */
const HEADWAY = 820;
/** Free way that a tram keeps to the one in front of it. */
const GAP = 14;
/** Out of sight, trams hurry while the player waits at a stop of their line. */
const HURRY = { from: 140, speed: 26, dwell: 4.5 } as const;

/** Middle line of a tram route with points at an even spacing. */
export interface Track {
  id: string;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  length: number;
  /** Distances along the track where trams stop. */
  stops: number[];
  /** Names of the stops, for lines that have their own. */
  names?: readonly string[];
}

export interface TramPose {
  x: number;
  y: number;
  z: number;
  /** Direction of travel. */
  dx: number;
  dz: number;
}

export interface Tram {
  track: Track;
  /** 1 or -1. Trams have a cab at both ends and never turn around. */
  direction: number;
  /** Middle of the tram along the track. */
  at: number;
  speed: number;
  /** Seconds until the departure, or 0 on the way. */
  wait: number;
  target: number;
  /** The player stands in the way. */
  blocked?: boolean;
  /** How far the doors are open, from 0 to 1. */
  doors: number;
  /** Which doors: 1 on the side of +x of the sections, or -1. */
  side: number;
  /** Somebody stands between the doors, so they stay open. */
  held: boolean;
}

/** Place of one rigid section. It looks along the track, whatever way the tram runs. */
export interface SectionPose {
  x: number;
  y: number;
  z: number;
  /** 0 is +z and grows towards +x. */
  yaw: number;
  /** Nose down is positive. */
  pitch: number;
}

/** Places that a track goes around. */
const POSTS = DISTRICTS.map(({ x, z, square }) => ({ x: x + square * 0.6, z: z + 4, radius: 5.8 }));
const LANDMARK = 29;

/** What the tracks need to know about the city. */
export type TrackGround = Pick<CityPlan, 'streets' | 'height' | 'streetEdge' | 'water'>;

/** The tracks of a city, which several parts of the game ask for. */
const known = new WeakMap<readonly PlannedStreet[], Track[]>();

export function buildTracks(plan: TrackGround): Track[] {
  const before = known.get(plan.streets);
  if (before) return before;
  const tracks = plan.streets
    .filter(({ tram }) => tram)
    .map((street) => buildTrack(plan, street))
    .filter(({ length }) => length > 4 * LENGTH);
  known.set(plan.streets, tracks);
  return tracks;
}

function buildTrack(plan: TrackGround, street: PlannedStreet): Track {
  const { line, y, bridge, id } = street;
  let points: [x: number, z: number, deck: number][] = Array.from(line.x, (x, i) => {
    const carried = bridge[i] || bridge[i - 1] || bridge[i + 1];
    return [x, line.z[i]!, carried ? y[i]! + DECK : -100];
  });
  points = aroundLandmark(points);
  for (let pass = 0; pass < 60; pass++) {
    for (const p of points) {
      for (const post of POSTS) {
        const dx = p[0] - post.x;
        const dz = p[1] - post.z;
        const d = Math.hypot(dx, dz);
        if (d >= post.radius || d < 0.01) continue;
        p[0] = post.x + (dx / d) * post.radius;
        p[1] = post.z + (dz / d) * post.radius;
      }
    }
    if (pass > 50) continue;
    for (let i = 1; i < points.length - 1; i++) {
      const near = POSTS.some((q) => Math.hypot(q.x - points[i]![0], q.z - points[i]![1]) < 26);
      const round = Math.hypot(points[i]![0], points[i]![1]) < LANDMARK + 18;
      if (!near && !round) continue;
      for (const k of [0, 1] as const) {
        points[i]![k] = points[i]![k] * 0.5 + (points[i - 1]![k] + points[i + 1]![k]) * 0.25;
      }
      const d = Math.hypot(points[i]![0], points[i]![1]);
      if (d < LANDMARK) {
        points[i]![0] *= LANDMARK / d;
        points[i]![1] *= LANDMARK / d;
      }
    }
  }
  const track = resample(plan, points, id);
  const stops = findStops(track);
  stops.forEach((stop, i) => (stops[i] = settle(plan, track, stop, i, stops)));
  track.stops = stops;
  return track;
}

/** Tracks don't run through the tower in the middle of the city, but around its northern side. */
function aroundLandmark(points: [number, number, number][]): [number, number, number][] {
  const inside = (p: readonly number[]): boolean => Math.hypot(p[0]!, p[1]!) < LANDMARK;
  const first = points.findIndex(inside);
  if (first < 0) return points;
  const last = points.findLastIndex(inside);
  if (first === 0) return points.slice(last + 2);
  if (last === points.length - 1) return points.slice(0, first - 1);
  const a = points[first - 1]!;
  const b = points[last + 1]!;
  const from = Math.atan2(a[1], a[0]);
  const to = Math.atan2(b[1], b[0]);
  const north = -Math.PI / 2;
  const wrap = (angle: number): number => angle - Math.round(angle / (Math.PI * 2)) * Math.PI * 2;
  const total = wrap(north - from) + wrap(to - north);
  const count = Math.ceil((Math.abs(total) * LANDMARK) / STEP);
  const arc = Array.from({ length: count - 1 }, (_, i): [number, number, number] => {
    const angle = from + (total * (i + 1)) / count;
    return [Math.cos(angle) * LANDMARK, Math.sin(angle) * LANDMARK, -100];
  });
  return [...points.slice(0, first), ...arc, ...points.slice(last + 1)];
}

function resample(
  plan: TrackGround,
  points: readonly (readonly [number, number, number])[],
  id: string,
): Track {
  const at = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    at.push(at[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = at.at(-1)!;
  const count = Math.floor(total / STEP) + 1;
  const track: Track = {
    id,
    x: new Float32Array(count),
    y: new Float32Array(count),
    z: new Float32Array(count),
    length: (count - 1) * STEP,
    stops: [],
  };
  const level = new Float32Array(count);
  let segment = 1;
  for (let i = 0; i < count; i++) {
    const target = i * STEP;
    while (segment < points.length - 1 && at[segment]! < target) segment++;
    const a = points[segment - 1]!;
    const b = points[segment]!;
    const f = clamp((target - at[segment - 1]!) / (at[segment]! - at[segment - 1]! || 1), 0, 1);
    track.x[i] = lerp(a[0], b[0], f);
    track.z[i] = lerp(a[1], b[1], f);
    const deck = a[2] > -50 && b[2] > -50 ? lerp(a[2], b[2], f) : -100;
    level[i] = Math.max(deck, plan.height.sample(track.x[i]!, track.z[i]!));
  }
  // Rails even out small bumps, but they never lie below the ground.
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += level[clamp(i + k, 0, count - 1)]!;
    track.y[i] = Math.max(sum / 9, level[i]! - 0.03);
  }
  return track;
}

/** Stops at the squares and sites, at both ends and wherever the way would be too long. */
function findStops({ x, z, length }: Track): number[] {
  const margin = LENGTH / 2 + 4;
  const stops: number[] = [margin, length - margin];
  for (const place of [...DISTRICTS, ...SITES]) {
    let best = Infinity;
    let at = 0;
    for (let i = 0; i < x.length; i++) {
      const d = Math.hypot(x[i]! - place.x, z[i]! - place.z);
      if (d < best) {
        best = d;
        at = i * STEP;
      }
    }
    if (best > 48) continue;
    at = clamp(at, margin, length - margin);
    if (stops.every((stop) => Math.abs(stop - at) > 70)) stops.push(at);
  }
  for (let added = true; added;) {
    added = false;
    stops.sort((a, b) => a - b);
    for (let i = 1; i < stops.length; i++) {
      if (stops[i]! - stops[i - 1]! < 460) continue;
      stops.push((stops[i]! + stops[i - 1]!) / 2);
      added = true;
      break;
    }
  }
  return stops;
}

/** How far a stop may move along the track to a better place. */
const SEARCH = 60;
/** Half of the length that a platform with its ramps takes. */
export const REACH = LENGTH / 2 + 3.6;
/** From the middle of the street to the middle of a platform. */
export const PLATFORM = 5.36;

/** Moves a stop to a straight and even piece of street without crossings and bridges. */
function settle(
  plan: TrackGround,
  track: Track,
  stop: number,
  index: number,
  all: readonly number[],
): number {
  const { x, y, z, length, id } = track;
  const last = index === all.length - 1;
  // The ends of a line are fixed, because the trams change tracks right before them.
  if (index === 0 || last) return stop;
  const middle = Math.round(stop / STEP);
  const span = Math.ceil((SEARCH + REACH) / STEP) + 1;
  const near = (px: number, pz: number): boolean =>
    Math.abs(px - x[middle]!) < 110 && Math.abs(pz - z[middle]!) < 110;
  const crossing: [number, number, number, number, number][] = [];
  for (const street of plan.streets) {
    if (street.id === id) continue;
    const { line } = street;
    for (let i = 1; i < line.x.length; i++) {
      if (!near(line.x[i]!, line.z[i]!)) continue;
      crossing.push([
        line.x[i - 1]!,
        line.z[i - 1]!,
        line.x[i]!,
        line.z[i]!,
        street.width / 2 + 0.4,
      ]);
    }
  }
  // What a platform would cost at each point of the track.
  const cost = new Map<number, number>();
  for (let i = middle - span; i <= middle + span; i++) {
    if (i < 1 || i > x.length - 2) {
      cost.set(i, 9);
      continue;
    }
    const ax = x[i]! - x[i - 1]!;
    const az = z[i]! - z[i - 1]!;
    const bx = x[i + 1]! - x[i]!;
    const bz = z[i + 1]! - z[i]!;
    let sum = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) * 26;
    sum += Math.max(0, Math.abs(y[i + 1]! - y[i - 1]!) / (2 * STEP) - 0.02) * 6;
    const l = Math.hypot(ax + bx, az + bz) || 1;
    for (const side of [-PLATFORM, PLATFORM]) {
      const px = x[i]! - ((az + bz) / l) * side;
      const pz = z[i]! + ((ax + bx) / l) * side;
      if (plan.water.edge.sample(px, pz) < 5) sum += 3;
      if (Math.abs(plan.height.sample(px, pz) - y[i]!) > 0.3) sum += 0.4;
      if (plan.streetEdge.sample(px, pz) > -0.8) sum += 1.5;
      if (
        crossing.some(([cx, cz, dx, dz, wide]) => distanceToSegment(px, pz, cx, cz, dx, dz) < wide)
      )
        sum += 1;
    }
    cost.set(i, sum);
  }
  const half = Math.ceil(REACH / STEP);
  let best = stop;
  let least = Infinity;
  for (let k = -SEARCH / STEP; k <= SEARCH / STEP; k++) {
    const at = (middle + k) * STEP;
    if (at < TURNOUT + REACH || at > length - TURNOUT - REACH) continue;
    if (all.some((other, i) => i !== index && Math.abs(other - at) < 2 * REACH + 12)) continue;
    let sum = Math.abs(k) * STEP * 0.02;
    for (let i = middle + k - half; i <= middle + k + half; i++) sum += cost.get(i) ?? 9;
    if (sum >= least) continue;
    least = sum;
    best = at;
  }
  return best;
}

/** Sideways place of the track. Before the ends both tracks cross over, so trams change sides. */
export function trackShift(track: Track, at: number, direction: number): number {
  const toEnd = direction > 0 ? track.length - at : at;
  return lerp(-TRACK, TRACK, smoothstep(LENGTH + 10, TURNOUT, toEnd));
}

/** Place on the track of one direction. The direction of `out` is the direction of travel. */
export function sampleTrack(track: Track, at: number, direction: number, out: TramPose): TramPose {
  const { x, y, z } = track;
  const last = x.length - 1;
  const t = clamp(at / STEP, 0, last - 0.001);
  const i = Math.floor(t);
  const f = t - i;
  const h = Math.max(0, i - 1);
  const k = Math.min(last, i + 2);
  const dx = (x[i + 1]! - x[h]!) * (1 - f) + (x[k]! - x[i]!) * f;
  const dz = (z[i + 1]! - z[h]!) * (1 - f) + (z[k]! - z[i]!) * f;
  const l = (Math.hypot(dx, dz) || 1) * direction;
  out.dx = dx / l;
  out.dz = dz / l;
  const shift = trackShift(track, at, direction);
  out.x = lerp(x[i]!, x[i + 1]!, f) - out.dz * shift;
  out.y = lerp(y[i]!, y[i + 1]!, f);
  out.z = lerp(z[i]!, z[i + 1]!, f) + out.dx * shift;
  return out;
}

/** Something on rails that others wait for. */
export interface Hazard {
  x: number;
  z: number;
  angle: number;
  length: number;
  width: number;
  speed: number;
}

/** Whether somebody who moves in a direction is about to step in front of a vehicle. */
export function mustWait(
  hazards: readonly Hazard[],
  x: number,
  z: number,
  fx: number,
  fz: number,
): boolean {
  for (const { x: hx, z: hz, angle, length, width, speed } of hazards) {
    const dx = x - hx;
    const dz = z - hz;
    if (dx > 40 || dx < -40 || dz > 40 || dz < -40) continue;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const ahead = dx * s + dz * c;
    if (ahead < -length / 2 - 1 || ahead > length / 2 + 2 + speed * 3.2) continue;
    const beside = dx * c - dz * s;
    const gap = Math.abs(beside) - width / 2;
    // Whoever stands on the track already had better go on.
    if (gap < 0.25 || gap > 1.5) continue;
    if ((fx * c - fz * s) * Math.sign(beside) < -0.2) return true;
  }
  return false;
}

/** The side of the sections on which a tram that stands at a stop has its platform. */
export function platformSide(track: Track, stop: number, direction: number): number {
  // Both ends have one platform for arrival and departure.
  if (stop === track.stops[0]) return -1;
  if (stop === track.stops.at(-1)) return 1;
  return -direction;
}

/** Fastest comfortable speed at each point, for trams that run in one direction. */
function speedLimits({ x, z }: Track, direction: number): Float32Array {
  const count = x.length;
  const bend = Float32Array.from(x, (_, i) => {
    const a = clamp(i - 2, 0, count - 1);
    const b = clamp(i + 2, 0, count - 1);
    const ax = x[i]! - x[a]!;
    const az = z[i]! - z[a]!;
    const bx = x[b]! - x[i]!;
    const bz = z[b]! - z[i]!;
    const turn = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
    const curve = turn / (2 * STEP);
    return clamp(Math.sqrt(COMFORT / Math.max(curve, 1e-4)), 4.5, CRUISE);
  });
  // The whole tram has to be out of a bend before it gets faster.
  const reach = Math.ceil(LENGTH / 2 / STEP);
  const limit = Float32Array.from(bend, (_, i) => {
    let least = CRUISE;
    for (let k = -reach; k <= reach; k++)
      least = Math.min(least, bend[clamp(i + k, 0, count - 1)]!);
    return least;
  });
  // And it slows down before the next one.
  for (let k = 1; k < count; k++) {
    const i = direction > 0 ? count - 1 - k : k;
    limit[i] = Math.min(limit[i]!, Math.sqrt(limit[i + direction]! ** 2 + 2 * BRAKE * 0.7 * STEP));
  }
  return limit;
}

const front: TramPose = { x: 0, y: 0, z: 0, dx: 1, dz: 0 };
const back: TramPose = { x: 0, y: 0, z: 0, dx: 1, dz: 0 };

/** Where a section of a tram is. Section 0 is the first one in the direction +1 of the track. */
export function sectionPose(
  { track, at, direction }: Pick<Tram, 'track' | 'at' | 'direction'>,
  index: number,
  out: SectionPose,
): SectionPose {
  const ahead = at + (SECTIONS / 2 - index) * SECTION;
  sampleTrack(track, ahead, direction, front);
  sampleTrack(track, ahead - SECTION, direction, back);
  const dx = front.x - back.x;
  const dy = front.y - back.y;
  const dz = front.z - back.z;
  out.x = (front.x + back.x) / 2;
  out.y = (front.y + back.y) / 2;
  out.z = (front.z + back.z) / 2;
  out.yaw = Math.atan2(dx, dz);
  out.pitch = -Math.atan2(dy, Math.hypot(dx, dz));
  return out;
}

/** What a tram does at a stop, for sounds. */
export type TramEvent = 'open' | 'close' | 'depart' | 'arrive';

/** Somebody who waits for a tram: which way it has to run, and where it has to stop. */
export interface Call {
  track: Track;
  stop: number;
  direction: number;
}

/** The trams of the city. They stop for passengers and for everybody who stands on the track. */
export class Trams {
  readonly tracks: Track[];
  readonly trams: Tram[] = [];
  /** The tram that carries the player. It must not brake for its own passenger. */
  rider: Tram | undefined;
  /** The player waits for a tram, so those out of sight don't take their time. */
  call: Call | undefined;
  onEvent: (event: TramEvent, tram: Tram) => void = () => {};
  private readonly probe: TramPose = { x: 0, y: 0, z: 0, dx: 1, dz: 0 };
  private readonly limits = new Map<Track, Record<1 | -1, Float32Array>>();

  constructor(plan: TrackGround) {
    this.tracks = buildTracks(plan);
    for (const track of this.tracks) {
      this.limits.set(track, { 1: speedLimits(track, 1), [-1]: speedLimits(track, -1) });
      const { stops, length } = track;
      // They start at stops, with open doors, spread over the way there and back.
      const taken = new Set<string>();
      const count = Math.max(1, Math.round((2 * length) / HEADWAY));
      for (let i = 0; i < count; i++) {
        const way = ((i + 0.55) / count) * 2 * length;
        const direction = way < length ? 1 : -1;
        const place = direction > 0 ? way : 2 * length - way;
        // Not at the ends, where only one of them has room.
        const at = stops
          .slice(1, -1)
          .filter((stop) => !taken.has(`${stop} ${direction}`))
          .reduce((a, b) => (Math.abs(b - place) < Math.abs(a - place) ? b : a), Infinity);
        if (!Number.isFinite(at)) continue;
        taken.add(`${at} ${direction}`);
        this.trams.push({
          track,
          direction,
          at,
          speed: 0,
          wait: DWELL - 2 - (i % 3) * 1.7,
          target: at,
          doors: 1,
          side: platformSide(track, at, direction),
          held: false,
        });
      }
    }
  }

  private nextStop({ track, at, direction }: Tram): number {
    const { stops } = track;
    if (direction > 0) return stops.find((stop) => stop > at + 1) ?? stops.at(-1)!;
    return stops.findLast((stop) => stop < at - 1) ?? stops[0]!;
  }

  /** The stop after the present one, or the one that the tram runs to. */
  heading(tram: Tram): number {
    if (tram.wait <= 0) return tram.target;
    const { stops } = tram.track;
    const end = tram.direction > 0 ? stops.at(-1)! : stops[0]!;
    const turns = Math.abs(tram.at - end) < 1;
    return this.nextStop(turns ? { ...tram, direction: -tram.direction } : tram);
  }

  /** The direction in which a tram leaves. At the end of its line it is not the present one. */
  leaves(tram: Tram): number {
    return Math.sign(this.heading(tram) - tram.at) || tram.direction;
  }

  /** The tram that comes to a stop first, and the metres that it still has to go. */
  nextAt({ track, stop, direction }: Call): { tram: Tram; metres: number } | undefined {
    const loop = 2 * track.length;
    const along = (at: number, way: number): number => (way > 0 ? at : loop - at);
    // Both ends are served by whoever comes.
    const isEnd = stop === track.stops[0] || stop === track.stops.at(-1);
    const goals = isEnd
      ? [along(stop, stop === track.stops[0] ? -1 : 1)]
      : [along(stop, direction)];
    let best: { tram: Tram; metres: number } | undefined;
    for (const tram of this.trams) {
      if (tram.track !== track) continue;
      const here = Math.abs(tram.at - stop) < 1 && (isEnd || tram.direction === direction);
      for (const goal of goals) {
        const metres = here ? 0 : (((goal - along(tram.at, tram.direction)) % loop) + loop) % loop;
        if (!best || metres < best.metres) best = { tram, metres };
      }
    }
    return best;
  }

  /** Free way in front of the tram for somebody at this place, or Infinity. */
  private clearTo(tram: Tram, x: number, y: number, z: number, width: number): number {
    const nose = sampleTrack(
      tram.track,
      tram.at + tram.direction * (LENGTH / 2 - 2),
      tram.direction,
      this.probe,
    );
    const dx = x - nose.x;
    const dz = z - nose.z;
    const ahead = dx * nose.dx + dz * nose.dz;
    if (ahead < -1 || ahead > 45 || Math.abs(y - nose.y) > 3.5) return Infinity;
    // Follow the bend of the track up to the place.
    const there = sampleTrack(
      tram.track,
      tram.at + tram.direction * (LENGTH / 2 - 2 + ahead),
      tram.direction,
      this.probe,
    );
    const aside = Math.abs((x - there.x) * there.dz - (z - there.z) * there.dx);
    // Whoever waits at the edge of a platform is not in the way.
    const room = y - there.y > 0.12 ? Math.min(width, 0.3) : width;
    return aside < TRAM_WIDTH / 2 + room ? ahead - 2 : Infinity;
  }

  /** Free way up to the next tram, or to the turnout at the end while another one is there. */
  private clearOf(tram: Tram): number {
    const { track, direction, at } = tram;
    const loop = 2 * track.length;
    const along = (t: Tram): number => (t.direction > 0 ? t.at : loop - t.at);
    // Beyond this place both directions share one track.
    const zone = TURNOUT + 6;
    const left = direction > 0 ? track.length - at : at;
    let space = Infinity;
    for (const other of this.trams) {
      if (other === tram || other.track !== track) continue;
      const gap = (((along(other) - along(tram)) % loop) + loop) % loop;
      space = Math.min(space, gap - LENGTH - GAP);
      const its = direction > 0 ? track.length - other.at : other.at;
      const inside = its < zone + LENGTH / 2;
      const outside = left > zone + LENGTH / 2;
      // Of two that wait there, the one that is on its way out goes first.
      if (inside && outside) space = Math.min(space, left - zone - LENGTH / 2 - 1);
    }
    return Math.max(0, space);
  }

  private distance({ track, at, direction }: Tram, x: number, z: number): number {
    const place = sampleTrack(track, at, direction, this.probe);
    return Math.hypot(place.x - x, place.z - z);
  }

  update(delta: number, player: { x: number; y: number; z: number }): void {
    if (delta <= 0) return;
    for (const tram of this.trams) {
      const distance = this.distance(tram, player.x, player.z);
      // All of a line hurry, because a slow one would hold up the others.
      const hurries = tram.track === this.call?.track && distance > HURRY.from;
      if (tram.wait > 0) this.stand(tram, delta, hurries);
      else this.run(tram, delta, player, hurries);
      tram.held = false;
    }
  }

  private stand(tram: Tram, delta: number, hurries: boolean): void {
    const before = tram.wait;
    if (hurries) tram.wait = Math.min(tram.wait, HURRY.dwell);
    tram.wait -= delta;
    if (tram.held && tram.wait < CLOSING + 0.9) tram.wait = CLOSING + 0.9;
    const open = tram.wait > CLOSING && tram.wait < DWELL - 0.5;
    if (open && tram.doors === 0) this.onEvent('open', tram);
    if (before > CLOSING && tram.wait <= CLOSING) this.onEvent('close', tram);
    tram.doors = clamp(tram.doors + ((open ? 1 : -1) * delta) / DOOR_TIME, 0, 1);
    if (tram.wait > 0) return;
    tram.wait = 0;
    const { stops } = tram.track;
    const end = tram.direction > 0 ? stops.at(-1)! : stops[0]!;
    if (Math.abs(tram.at - end) < 1) tram.direction = -tram.direction;
    tram.target = this.nextStop(tram);
    tram.doors = 0;
    this.onEvent('depart', tram);
  }

  /** Out of sight, a tram in a hurry passes the stops at which the player doesn't wait. */
  private skip(tram: Tram, player: { x: number; z: number }): void {
    const { track, target, direction } = tram;
    if (target === track.stops[0] || target === track.stops.at(-1)) return;
    const place = sampleTrack(track, target, direction, this.probe);
    if (Math.hypot(place.x - player.x, place.z - player.z) < HURRY.from) return;
    tram.target = this.nextStop({ ...tram, at: target });
  }

  private run(
    tram: Tram,
    delta: number,
    player: { x: number; y: number; z: number },
    hurries: boolean,
  ): void {
    const { track, direction } = tram;
    if (hurries) this.skip(tram, player);
    const left = Math.abs(tram.target - tram.at);
    let space = Math.min(left, this.clearOf(tram));
    const free =
      tram === this.rider ? Infinity : this.clearTo(tram, player.x, player.y, player.z, 0.9);
    const blocked = free < Infinity;
    tram.blocked = blocked;
    if (blocked) space = Math.min(space, free - 3.5);
    space = Math.max(0, space);
    // The last metre is soft, so that nobody falls over.
    const firm = hurries ? BRAKE * 2.5 : BRAKE;
    const allowed = Math.min(Math.sqrt(2 * firm * space), space * 1.1 + 0.12);
    const limits = this.limits.get(track)![direction > 0 ? 1 : -1];
    const at = clamp(tram.at / STEP, 0, limits.length - 1.001);
    const i = Math.floor(at);
    const limit = hurries ? HURRY.speed : lerp(limits[i]!, limits[i + 1]!, at - i);
    const goal = Math.min(limit, space > 0.02 ? allowed : 0);
    // In an emergency it brakes harder than for a stop.
    const strength = blocked && free < 12 ? BRAKE * 3 : BRAKE * 1.4;
    const push = hurries ? ACCELERATE * 3 : ACCELERATE * clamp(0.35 + tram.speed * 0.4, 0.35, 1);
    const brake = hurries || tram.speed > CRUISE ? BRAKE * 6 : strength;
    tram.speed = clamp(goal, tram.speed - brake * delta, tram.speed + push * delta);
    tram.speed = Math.max(0, tram.speed);
    tram.at += direction * Math.min(tram.speed * delta, left);
    if (left < 0.02 || (left < 0.25 && tram.speed < 0.2)) {
      tram.speed = 0;
      tram.at = tram.target;
      tram.wait = DWELL;
      tram.doors = 0;
      tram.side = platformSide(track, tram.target, direction);
      this.onEvent('arrive', tram);
    }
  }
}
