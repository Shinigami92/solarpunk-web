import { FLOOR, GATE, type Airship, type ShipPose } from './airline.ts';
import type { Place } from './skyport.ts';

/**
 * The open deck below an airship, as numbers for the model, the passengers and the player. Places
 * are in the frame of the ship: z runs to the nose, x to its left side, and heights count from the
 * floor.
 */
export const GONDOLA = { half: 2.7, length: 25, front: 15.5, rail: 1.06 } as const;
/** Half of the opening in the railing. */
export const OPENING = 0.8;
/** The gangway is on this side. */
export const SIDE = -1;
/** How far out the gangway reaches, from the middle of the ship. */
export const GANGWAY = 4;
/** The floor of open brass work, through which the city can be seen. */
export const EYE = { z: -4.7, r: 1.05 } as const;
export const HELM = { z: 13, pilot: 12.25 } as const;
/** Radius of the player on board. */
const SLENDER = 0.27;
/** From the middle of the railing to the side of the player. */
const RAILING = 0.12;

/** Half of the width of the floor. */
export function halfAt(z: number): number {
  const t = Math.min(0.999, Math.max(0.001, (GONDOLA.front - z) / GONDOLA.length));
  return GONDOLA.half * Math.sin(Math.PI * t) ** 0.42;
}

/** Seats look over the railing. */
export interface Bench {
  from: number;
  to: number;
}
/** Two benches along the middle, on which people sit back to back. */
export const SEATING: readonly Bench[] = [
  { from: 1.9, to: 5.1 },
  { from: 6.9, to: 10.1 },
];
/** From the middle of the ship to the front edge of a bench. */
export const BENCH_DEEP = 0.6;
export interface Seat {
  x: number;
  z: number;
  /** Direction to which people look: 1 is +x. */
  way: number;
}
export const SEATS: readonly Seat[] = SEATING.flatMap(({ from, to }) =>
  [0, 1, 2].flatMap((i) =>
    [-1, 1].map((way) => ({ x: way * 0.34, z: from + ((to - from) * (i + 0.5)) / 3, way })),
  ),
);

/** On every ship somebody stands here and looks back over the railing. */
export const GAZER = { x: 1.3, z: -7.1, way: 1 } as const;

/** Everything in the way: x0, x1, z0, z1. */
const SOLIDS = [
  ...SEATING.map(({ from, to }) => [-BENCH_DEEP, BENCH_DEEP, from, to] as const),
  [-0.34, 0.34, HELM.pilot - 0.3, HELM.z + 0.3] as const,
  [GAZER.x - 0.16, GAZER.x + 0.5, GAZER.z - 0.2, GAZER.z + 0.2] as const,
];

/** True where the player can stand. `open` tells whether the gangway is out. */
export function isAboard(x: number, z: number, open: boolean): boolean {
  if (z > GONDOLA.front - 0.4 || z < GONDOLA.front - GONDOLA.length + 0.5) return false;
  const wall = halfAt(z) - RAILING - SLENDER;
  if (Math.abs(x) > wall) {
    const pass = open && x * SIDE > 0 && Math.abs(z - GATE) <= OPENING - SLENDER + 1e-6;
    if (!pass || x * SIDE > GANGWAY + 0.6) return false;
  }
  return !SOLIDS.some(
    ([x0, x1, z0, z1]) =>
      x > x0 - SLENDER && x < x1 + SLENDER && z > z0 - SLENDER && z < z1 + SLENDER,
  );
}

/** Walks in small steps, one axis after the other, so that railings and benches let one slide. */
export function walkAboard(
  from: { x: number; z: number },
  dx: number,
  dz: number,
  open: boolean,
): { x: number; z: number } {
  let { x, z } = from;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.05));
  for (let i = 0; i < steps; i++) {
    const nx = x + dx / steps;
    const nz = z + dz / steps;
    if (isAboard(nx, z, open)) x = nx;
    if (isAboard(x, nz, open)) z = nz;
    else if (dz !== 0) {
      // The hull narrows towards both ends, so the railing pushes inwards.
      const inward = x - Math.sign(x) * 0.05;
      if (isAboard(inward, nz, open)) {
        x = inward;
        z = nz;
      }
    }
  }
  return { x, z };
}

/** The closest place to stand, for whoever arrives with a glider or stands where a gate closes. */
export function closestAboard(x: number, z: number): { x: number; z: number } {
  if (isAboard(x, z, false)) return { x, z };
  let best = { x: 0, z: GATE };
  let least = Infinity;
  for (let pz = -9; pz <= 15; pz += 0.25) {
    for (let px = -2.6; px <= 2.6; px += 0.1) {
      const d = Math.hypot(px - x, pz - z);
      if (d >= least || !isAboard(px, pz, false)) continue;
      least = d;
      best = { x: px, z: pz };
    }
  }
  return best;
}

/** On the gangway or in the opening of the railing. */
export const onGangway = (x: number, z: number): boolean =>
  Math.abs(z - GATE) < OPENING && x * SIDE > halfAt(z) - RAILING - SLENDER + 0.03;

/** The gangway carries people from here on. */
export const isOut = ({ gate }: Airship): boolean => gate > 0.9;

/** From a place on board to the world. `up` is the height above the floor. */
export function fromShip(pose: ShipPose, x: number, up: number, z: number, out: Place): Place {
  const c = Math.cos(pose.yaw);
  const s = Math.sin(pose.yaw);
  out.x = pose.x + x * c + z * s;
  out.y = pose.y + FLOOR + up;
  out.z = pose.z - x * s + z * c;
  return out;
}

/** The way back. The height of the result counts from the floor. */
export function toShip(pose: ShipPose, x: number, y: number, z: number, out: Place): Place {
  const c = Math.cos(pose.yaw);
  const s = Math.sin(pose.yaw);
  const dx = x - pose.x;
  const dz = z - pose.z;
  out.x = dx * c - dz * s;
  out.y = y - pose.y - FLOOR;
  out.z = dx * s + dz * c;
  return out;
}

/** Places on the benches that residents take. More than half of them stay free. */
export const takenSeats = (ship: number): readonly number[] =>
  [
    [0, 7, 10],
    [3, 4, 11],
    [1, 6, 9],
    [2, 5, 8],
    [0, 5, 11],
  ][((ship % 5) + 5) % 5]!;
