import { DISTRICTS, SITES } from '../plan/layout.ts';
import { clamp, lerp, smoothstep } from '../random.ts';
import type { Furniture } from '../street/furniture.ts';
import { CABIN } from './cabin.ts';
import {
  buildTracks,
  PLATFORM,
  REACH,
  sampleTrack,
  SECTION,
  SECTIONS,
  TRACK,
  TRAM_WIDTH,
  type Track,
  type TrackGround,
  type TramPose,
} from './tram.ts';

/** Between the edge of a platform and a tram. */
const GAP = 0.07;
/** From the edge at the track to the back of a platform. */
export const DEPTH = 3.72;
/** Length of the ramp at both ends. */
const RAMP = 3;
/** Distance between two values of the profile. */
const STEP = 1;
const COUNT = Math.floor((2 * REACH) / STEP) + 1;
const START = (-(COUNT - 1) / 2) * STEP;

/**
 * One platform. It is a piece of furniture whose front looks at the track. In its own frame x
 * points to the track and z in the direction in which trams leave.
 */
export interface Station extends Furniture {
  kind: 'station';
  name: string;
  /** Name of the last stop of the trams that leave here. */
  towards: string;
  /** Index of the track, the place along it, and the direction in which trams leave. */
  track: number;
  stop: number;
  direction: number;
  /** Names of all stops of the line in the order of the track, and which of them this is. */
  line: string[];
  index: number;
  /** Along z in even steps: x of the edge, height of the surface and of the ground. */
  edge: number[];
  top: number[];
  ground: number[];
}

/** Places that give a stop its name, besides the districts and sites. */
const PLACES: readonly (readonly [name: string, x: number, z: number])[] = [
  ['Western Gate', -942, 21],
  ['West Ring', -739, 13],
  ['Canal Gate', -475, 26],
  ['River Bridge', -273, 7],
  ['Spire Gardens', 138, 37],
  ['Sunfield', 680, 335],
  ['Eastern Gate', 941, 328],
  ['East Ring', -54, 501],
  ['Mill Meadow', -476, 845],
  ['Reed Shore', -742, 881],
];

/** Every stop takes the closest name that is still free. */
export function nameStops(tracks: readonly Track[]): string[][] {
  const names = tracks.map(({ stops, names: own }) => (own ? [...own] : stops.map(() => '')));
  const places = [
    // A stop called "Tram Stop" would not tell anybody where they are.
    ...[...SITES, ...DISTRICTS].map(
      ({ id, name, x, z }) => [id === 'tram' ? 'Tram Yard' : name, x, z] as const,
    ),
    ...PLACES,
  ];
  const pose: TramPose = { x: 0, y: 0, z: 0, dx: 1, dz: 0 };
  const pairs = tracks.flatMap((track, t) =>
    track.stops.flatMap((stop, s) => {
      const { x, z } = sampleTrack(track, stop, 1, pose);
      return places.map(([name, px, pz]) => ({ t, s, name, d: Math.hypot(px - x, pz - z) }));
    }),
  );
  const used = new Set<string>();
  for (const { t, s, name } of pairs.toSorted((a, b) => a.d - b.d)) {
    if (names[t]![s] || used.has(name)) continue;
    names[t]![s] = name;
    used.add(name);
  }
  return names;
}

const known = new WeakMap<object, Station[]>();

/** All platforms of the city: one on each side of the street, and a single one at every end. */
export function planStations(plan: TrackGround): Station[] {
  const before = known.get(plan.streets);
  if (before) return before;
  const tracks = buildTracks(plan);
  const names = nameStops(tracks);
  const stations = tracks.flatMap((track, t) =>
    track.stops.flatMap((_, index) => {
      const ways = index === 0 ? [1] : index === track.stops.length - 1 ? [-1] : [1, -1];
      return ways.map((direction) => planStation(plan, track, t, names[t]!, index, direction));
    }),
  );
  known.set(plan.streets, stations);
  return stations;
}

export function planStation(
  plan: TrackGround,
  track: Track,
  number: number,
  line: string[],
  index: number,
  direction: number,
): Station {
  const stop = track.stops[index]!;
  const pose: TramPose = { x: 0, y: 0, z: 0, dx: 1, dz: 0 };
  sampleTrack(track, stop, direction, pose);
  const { dx, dz } = pose;
  const out = PLATFORM - TRACK;
  // Trams run on the right, so the platform lies to the right of their way.
  const x = pose.x - dz * out;
  const y = pose.y;
  const z = pose.z + dx * out;
  const angle = Math.atan2(-dx, dz);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const local = (px: number, pz: number): [a: number, b: number] => [
    (px - x) * cos + (pz - z) * sin,
    (pz - z) * cos - (px - x) * sin,
  ];
  const side = TRAM_WIDTH / 2 + GAP;
  // The way of the side of a passing tram, and the straight sides of the one that stands here.
  const passing: [number, number][] = [];
  for (let k = -REACH - 2; k <= REACH + 2; k++) {
    const p = sampleTrack(track, stop + k * direction, direction, pose);
    passing.push(local(p.x - p.dz * side, p.z + p.dx * side));
  }
  const standing: [number, number][] = [];
  for (let i = 0; i < SECTIONS; i++) {
    const ends = [i, i + 1].map((k) => {
      const p = sampleTrack(
        track,
        stop + (k - SECTIONS / 2) * SECTION * direction,
        direction,
        pose,
      );
      return [p.x, p.z] as const;
    });
    const [[ax, az], [bx, bz]] = ends as [[number, number], [number, number]];
    const l = Math.hypot(bx - ax, bz - az) || 1;
    for (const [px, pz] of ends) {
      standing.push(local(px - ((bz - az) / l) * side, pz + ((bx - ax) / l) * side));
    }
  }
  const at = (points: readonly [number, number][], b: number): number => {
    let i = 1;
    while (i < points.length - 1 && points[i]![1] < b) i++;
    const [a0, b0] = points[i - 1]!;
    const [a1, b1] = points[i]!;
    return lerp(a0, a1, clamp((b - b0) / (b1 - b0 || 1), 0, 1));
  };
  const edge: number[] = [];
  const top: number[] = [];
  const ground: number[] = [];
  for (let k = 0; k < COUNT; k++) {
    const b = START + k * STEP;
    const inner = Math.abs(b) < (SECTION * SECTIONS) / 2;
    const a = Math.min(at(passing, b), inner ? at(standing, b) : Infinity);
    edge.push(a);
    const p = sampleTrack(track, stop + b * direction, direction, pose);
    // Below the middle of the platform.
    const middle = a - DEPTH / 2;
    const foot = plan.height.sample(x + middle * cos - b * sin, z + middle * sin + b * cos) - y;
    const rail = p.y - y;
    const share = clamp((REACH - Math.abs(b)) / RAMP, 0, 1);
    top.push(lerp(foot + 0.02, rail + CABIN.floor, share));
    ground.push(Math.min(foot, rail));
  }
  return {
    kind: 'station',
    x,
    y,
    z,
    angle,
    seed: ((number * 7 + index * 3 + (direction > 0 ? 1 : 0)) % 17) / 17,
    size: REACH,
    name: line[index]!,
    towards: direction > 0 ? line.at(-1)! : line[0]!,
    track: number,
    stop,
    direction,
    line,
    index,
    edge,
    top,
    ground,
  };
}

export const isStation = (item: Furniture): item is Station => item.kind === 'station';

/** Value of a profile at a place along the platform. */
export function along(values: readonly number[], b: number): number {
  const t = clamp((b - START) / STEP, 0, values.length - 1.001);
  const i = Math.floor(t);
  return lerp(values[i]!, values[i + 1]!, t - i);
}

/** Place in the frame of a platform. */
export function toStation(
  { x, z, angle }: Pick<Station, 'x' | 'z' | 'angle'>,
  px: number,
  pz: number,
): [a: number, b: number] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [(px - x) * cos + (pz - z) * sin, (pz - z) * cos - (px - x) * sin];
}

/** Height of the surface of a platform at a place, or nothing beside it. */
export function platformHeight(
  stations: readonly Station[],
  x: number,
  z: number,
): number | undefined {
  for (const station of stations) {
    if (Math.abs(station.x - x) > 20 || Math.abs(station.z - z) > 20) continue;
    const [a, b] = toStation(station, x, z);
    if (Math.abs(b) > REACH) continue;
    const edge = along(station.edge, b);
    if (a > edge + GAP || a < edge - DEPTH) continue;
    return station.y + along(station.top, b);
  }
  return undefined;
}

/**
 * Leads a way around the bench and the pots of a stop, and past the doors of the trams at a distance of
 * `doors`. Returns how far a place has to move, or nothing where the way is free.
 */
export function beside(
  stations: readonly Station[],
  x: number,
  z: number,
  doors = 0,
): readonly [dx: number, dz: number] | undefined {
  for (const station of stations) {
    if (Math.abs(station.x - x) > 12 || Math.abs(station.z - z) > 12) continue;
    const [a, b] = toStation(station, x, z);
    const back = a - along(station.edge, b) + DEPTH;
    // Widest at the bench, then past the pots and the sign. Whoever walks behind the stop stays there.
    const free = lerp(1.55, 1.25, smoothstep(1.8, 5, Math.abs(b)));
    if (Math.abs(b) > 10 || back < 0 || back > DEPTH) continue;
    const push = Math.max(0, free - back) - Math.max(0, back - (DEPTH - doors));
    if (push === 0) continue;
    return [Math.cos(station.angle) * push, Math.sin(station.angle) * push];
  }
  return undefined;
}

/** Whether a place lies on a platform or closer to it than the margin. Plants keep away from there. */
export function nearPlatform(
  stations: readonly Station[],
  x: number,
  z: number,
  margin: number,
): boolean {
  return stations.some((station) => {
    if (Math.abs(station.x - x) > 28 || Math.abs(station.z - z) > 28) return false;
    const [a, b] = toStation(station, x, z);
    const out = Math.abs(b) - REACH;
    if (out > margin) return false;
    const edge = along(station.edge, b);
    return a < edge + GAP + margin && a > edge - DEPTH - margin;
  });
}

/** The surface of a platform as sloped slabs, for the physics. */
export function platformSlabs(station: Station): {
  x: number;
  y: number;
  z: number;
  angle: number;
  slope: number;
  width: number;
  length: number;
}[] {
  const { edge, top } = station;
  const cos = Math.cos(station.angle);
  const sin = Math.sin(station.angle);
  return edge.slice(1).map((_, i) => {
    const a = (edge[i]! + edge[i + 1]!) / 2 - DEPTH / 2;
    const b = START + (i + 0.5) * STEP;
    return {
      x: station.x + a * cos - b * sin,
      y: station.y + (top[i]! + top[i + 1]!) / 2,
      z: station.z + a * sin + b * cos,
      angle: station.angle + Math.PI / 2,
      slope: (top[i + 1]! - top[i]!) / STEP,
      width: DEPTH,
      length: STEP + 0.04,
    };
  });
}
