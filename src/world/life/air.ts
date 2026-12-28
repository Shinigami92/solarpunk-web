import { lotHeight } from '../greybox.ts';
import type { CityPlan } from '../plan/plan.ts';
import { clamp, Random } from '../random.ts';
import { buildAirway } from './airline.ts';
import type { Route } from './routes.ts';

/** Something high that flying things keep away from. */
interface Peak {
  x: number;
  z: number;
  radius: number;
  top: number;
}

/** The tower in the middle of the city, with its garden rings. */
const LANDMARK: Peak = { x: 0, z: 0, radius: 27, top: 335 };

function findPeaks({ lots }: CityPlan): Peak[] {
  const towers = lots
    .filter(({ roof, floors }) => roof === 'tower' && floors > 0)
    .map(({ x, y, z, width, depth, floors }) => ({
      x,
      z,
      radius: Math.hypot(width, depth) / 2 + 3,
      // Crowns and masts reach above the last floor.
      top: y + floors * 3.4 + 26,
    }));
  return [LANDMARK, ...towers];
}

/** Ways that were found by trying many ellipses: wide curves close to many towers. */
const LOOPS = [
  { x: 48, z: -70, rx: 346, rz: 207, y: 212 },
  { x: 178, z: -378, rx: 210, rz: 159, y: 159 },
  { x: 267, z: 450, rx: 257, rz: 169, y: 131 },
  { x: 415, z: 127, rx: 319, rz: 262, y: 180 },
] as const;
/** Half of the space that an airship needs to its sides, with some reserve. */
const WIDE = 24;

const POINTS = 120;

/** Closed ways for airships that bend around all towers. */
export function buildAirLoops(plan: CityPlan): Route[] {
  const peaks = findPeaks(plan);
  return LOOPS.map(({ x, z, rx, rz, y }) => {
    const high = peaks.filter(({ top }) => top > y - 16);
    const best = bendLoop(high, x, z, rx, rz);
    return toRoute(best.px, best.pz, (i) => y + Math.sin((i / POINTS) * Math.PI * 4) * 7, 8);
  });
}

/** An ellipse that gives way to towers. */
function bendLoop(
  high: readonly Peak[],
  x: number,
  z: number,
  rx: number,
  rz: number,
): { px: Float32Array; pz: Float32Array } {
  const px = new Float32Array(POINTS);
  const pz = new Float32Array(POINTS);
  for (let i = 0; i < POINTS; i++) {
    const angle = (i / POINTS) * Math.PI * 2;
    px[i] = x + Math.cos(angle) * rx;
    pz[i] = z + Math.sin(angle) * rz;
  }
  const passes = 150;
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < POINTS; i++) {
      const a = (i + POINTS - 1) % POINTS;
      const b = (i + 1) % POINTS;
      const angle = (i / POINTS) * Math.PI * 2;
      const sx = px[i]! * 0.6 + (px[a]! + px[b]!) * 0.2;
      const sz = pz[i]! * 0.6 + (pz[a]! + pz[b]!) * 0.2;
      // Smoothing shrinks a ring. This keeps its size.
      px[i] = sx + (x + Math.cos(angle) * rx - sx) * 0.012;
      pz[i] = sz + (z + Math.sin(angle) * rz - sz) * 0.012;
    }
    for (const peak of high) {
      const need = peak.radius + WIDE;
      for (let i = 0; i < POINTS; i++) {
        const dx = px[i]! - peak.x;
        const dz = pz[i]! - peak.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d >= need) continue;
        px[i] = peak.x + (dx / d) * need;
        pz[i] = peak.z + (dz / d) * need;
      }
    }
  }
  return { px, pz };
}

function toRoute(
  px: Float32Array,
  pz: Float32Array,
  height: (index: number) => number,
  spacing: number,
): Route {
  const count = px.length;
  const at = [0];
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    at.push(at[i]! + Math.hypot(px[j]! - px[i]!, pz[j]! - pz[i]!));
  }
  const total = at.at(-1)!;
  const points = Math.round(total / spacing);
  const step = total / points;
  const route: Route = {
    x: new Float32Array(points),
    y: new Float32Array(points),
    z: new Float32Array(points),
    step,
    length: total,
  };
  let segment = 0;
  for (let i = 0; i < points; i++) {
    while (at[segment + 1]! < i * step) segment++;
    const f = (i * step - at[segment]!) / (at[segment + 1]! - at[segment]! || 1);
    const j = (segment + 1) % count;
    route.x[i] = px[segment]! + (px[j]! - px[segment]!) * f;
    route.z[i] = pz[segment]! + (pz[j]! - pz[segment]!) * f;
    route.y[i] = height(segment) + (height(segment + 1) - height(segment)) * f;
  }
  return route;
}

/** A delivery drone flies between two pads and rests a little at each of them. */
export interface DroneLane {
  from: readonly [number, number, number];
  to: readonly [number, number, number];
  /** Height of the arch between both ends. */
  arch: number;
  /** Seconds for the way there and back. */
  period: number;
  phase: number;
}

export function buildDroneLanes(plan: CityPlan, count: number): DroneLane[] {
  const rng = new Random(5150);
  const peaks = findPeaks(plan);
  const pads: [number, number, number][] = [];
  for (const { x, y, z, floors, roof, seed, width, depth } of plan.lots) {
    if (floors === 0) continue;
    if (roof === 'tower') {
      // Balconies at several heights.
      for (let i = 0; i < 4; i++) {
        const angle = ((seed % 997) / 997 + i / 4) * Math.PI * 2;
        const r = Math.hypot(width, depth) / 2 + 3.4;
        pads.push([
          x + Math.cos(angle) * r,
          y + floors * 3.4 * (0.25 + 0.2 * i),
          z + Math.sin(angle) * r,
        ]);
      }
    } else if (roof === 'terrace' && seed % 5 === 0) {
      pads.push([x, y + lotHeight(floors) + 1.5, z]);
    }
  }
  const way = buildAirway(plan);
  /** Whether an airship of the line could meet a drone here. */
  const crowded = (x: number, y: number, z: number): boolean => {
    for (let i = 0; i < way.x.length; i += 3) {
      if (Math.hypot(way.x[i]! - x, way.z[i]! - z) < 21 && Math.abs(way.y[i]! - y) < 14)
        return true;
    }
    return false;
  };
  const lanes: DroneLane[] = [];
  for (let tries = 0; lanes.length < count && tries < count * 60; tries++) {
    const from = rng.pick(pads);
    // Most of them work where the towers stand.
    if (Math.hypot(from[0], from[2]) > rng.range(200, 900)) continue;
    const to = rng.pick(pads);
    const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
    if (length < 55 || length > 330) continue;
    const arch = rng.range(6, 16) + length * 0.05;
    let free = true;
    for (let i = 1; i < 24 && free; i++) {
      const t = i / 24;
      const x = from[0] + (to[0] - from[0]) * t;
      const y = from[1] + (to[1] - from[1]) * t + arch * 4 * t * (1 - t);
      const z = from[2] + (to[2] - from[2]) * t;
      free = peaks.every((p) => y > p.top || Math.hypot(p.x - x, p.z - z) > p.radius);
      // Stay above the houses.
      free &&= y > plan.height.sample(x, z) + 9 && !crowded(x, y, z);
    }
    if (!free) continue;
    lanes.push({
      from,
      to,
      arch,
      period: (length / rng.range(7, 11)) * 2 + 14,
      phase: rng.next(),
    });
  }
  return lanes;
}

/** Birds of one flock circle around a home. */
export interface Flock {
  x: number;
  y: number;
  z: number;
  radius: number;
  /** Angle at the start, and direction with speed in radians per second. */
  phase: number;
  turn: number;
}

/** Finds open sky for flocks: above the river, the squares and gardens. */
/** The gulls circle over the surf, in front of the liveliest part of the beach. */
export const GULLS = { x: 318, z: 1004, up: 15, radius: 46 } as const;

export function buildFlocks(plan: CityPlan, count: number): Flock[] {
  const rng = new Random(771);
  const peaks = findPeaks(plan);
  const wishes: [number, number][] = [
    [-150, -40],
    [372, -500],
    [-200, 420],
    [430, 270],
    [-470, 270],
    [-300, 770],
    [-440, -560],
  ];
  return wishes.slice(0, count).map(([wx, wz]) => {
    let best: Flock | undefined;
    let room = -Infinity;
    for (let i = 0; i < 40; i++) {
      const x = wx + rng.range(-90, 90);
      const z = wz + rng.range(-90, 90);
      const radius = rng.range(42, 70);
      const y = plan.height.sample(x, z) + rng.range(32, 58);
      const space = Math.min(
        ...peaks
          .filter(({ top }) => top > y - 18)
          .map((p) => Math.hypot(p.x - x, p.z - z) - p.radius - radius - 16),
        60,
      );
      if (space <= room) continue;
      room = space;
      best = {
        x,
        y,
        z,
        radius: clamp(radius + Math.min(space, 0), 20, radius),
        phase: rng.range(0, Math.PI * 2),
        turn: (rng.chance(0.5) ? 1 : -1) * (8.5 / radius),
      };
    }
    return best!;
  });
}
