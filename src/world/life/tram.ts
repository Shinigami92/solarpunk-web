import type { CityPlan, PlannedStreet } from '../plan/plan.ts';
import { DISTRICTS, SITES } from '../plan/layout.ts';
import { clamp, lerp, smoothstep } from '../random.ts';
import { DECK } from './routes.ts';

/** Length of one of the three sections of a tram, from joint to joint. */
export const SECTION = 9.2;
export const SECTIONS = 3;
export const TRAM_WIDTH = 2.5;
const LENGTH = SECTION * SECTIONS;
/** Distance of each track to the middle of the street. */
export const TRACK = 2.15;
/** Distance of each rail to the middle of its track. */
export const GAUGE = 0.72;
/** From here to the end of a line, trams change to the other track. */
export const TURNOUT = LENGTH + 52;
const STEP = 3;
const CRUISE = 8.5;
const ACCELERATE = 0.9;
const BRAKE = 1.25;
const DWELL = 9;

/** Middle line of a tram route with points at an even spacing. */
export interface Track {
  id: string;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  length: number;
  /** Distances along the track where trams stop. */
  stops: number[];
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
  wait: number;
  target: number;
}

/** Places that a track goes around. */
const POSTS = DISTRICTS.map(({ x, z, square }) => ({ x: x + square * 0.6, z: z + 4, radius: 5.8 }));
const LANDMARK = 29;

export function buildTracks(plan: CityPlan): Track[] {
  return plan.streets
    .filter(({ tram }) => tram)
    .map((street) => buildTrack(plan, street))
    .filter(({ length }) => length > 4 * LENGTH);
}

function buildTrack(plan: CityPlan, street: PlannedStreet): Track {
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
  track.stops = findStops(track);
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
  plan: CityPlan,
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

/** The trams of the city. They stop for passengers and for everybody who stands on the track. */
export class Trams {
  readonly tracks: Track[];
  readonly trams: Tram[] = [];
  private readonly probe: TramPose = { x: 0, y: 0, z: 0, dx: 1, dz: 0 };

  constructor(plan: CityPlan) {
    this.tracks = buildTracks(plan);
    for (const track of this.tracks) {
      const margin = LENGTH / 2 + 4;
      const starts = track.length > 1700 ? [0.52, 0.24] : [0.42];
      starts.forEach((share, i) => {
        this.trams.push({
          track,
          direction: i % 2 === 0 ? 1 : -1,
          at: clamp(share * track.length, margin, track.length - margin),
          speed: 0,
          wait: 0,
          target: -1,
        });
      });
    }
    for (const tram of this.trams) tram.target = this.nextStop(tram);
  }

  private nextStop({ track, at, direction }: Tram): number {
    const { stops } = track;
    if (direction > 0) return stops.find((stop) => stop > at + 1) ?? stops.at(-1)!;
    return stops.findLast((stop) => stop < at - 1) ?? stops[0]!;
  }

  /** Free way in front of the tram for somebody at this place, or Infinity. */
  private clearTo(tram: Tram, x: number, y: number, z: number, width: number): number {
    const front = sampleTrack(
      tram.track,
      tram.at + tram.direction * (LENGTH / 2 - 2),
      tram.direction,
      this.probe,
    );
    const dx = x - front.x;
    const dz = z - front.z;
    const ahead = dx * front.dx + dz * front.dz;
    if (ahead < -1 || ahead > 45 || Math.abs(y - front.y) > 3.5) return Infinity;
    // Follow the bend of the track up to the place.
    const there = sampleTrack(
      tram.track,
      tram.at + tram.direction * (LENGTH / 2 - 2 + ahead),
      tram.direction,
      this.probe,
    );
    const aside = Math.abs((x - there.x) * there.dz - (z - there.z) * there.dx);
    return aside < TRAM_WIDTH / 2 + width ? ahead - 2 : Infinity;
  }

  update(delta: number, player: { x: number; y: number; z: number }): void {
    for (const tram of this.trams) {
      if (tram.wait > 0) {
        tram.wait -= delta;
        if (tram.wait <= 0) {
          const { stops } = tram.track;
          const end = tram.direction > 0 ? stops.at(-1)! : stops[0]!;
          if (Math.abs(tram.at - end) < 1) tram.direction = -tram.direction;
          tram.target = this.nextStop(tram);
        }
        continue;
      }
      const left = Math.abs(tram.target - tram.at);
      let space = left;
      const free = this.clearTo(tram, player.x, player.y, player.z, 0.9);
      const blocked = free < Infinity;
      if (blocked) space = Math.min(space, free - 3.5);
      const allowed = Math.sqrt(Math.max(0, 2 * BRAKE * space));
      const goal = Math.min(CRUISE, allowed);
      // In an emergency it brakes harder than for a stop.
      const strength = blocked && free < 12 ? BRAKE * 3 : BRAKE * 1.3;
      tram.speed = clamp(goal, tram.speed - strength * delta, tram.speed + ACCELERATE * delta);
      tram.speed = Math.max(0, tram.speed);
      tram.at += tram.direction * Math.min(tram.speed * delta, left);
      if (left < 0.06 || (left < 0.6 && tram.speed < 0.25)) {
        tram.speed = 0;
        tram.wait = DWELL;
      }
    }
  }
}
