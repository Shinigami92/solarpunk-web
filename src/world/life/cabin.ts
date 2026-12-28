import { clamp, hash } from '../random.ts';
import { SECTION, SECTIONS, sectionPose, type SectionPose, type Tram } from './tram.ts';

/**
 * The inside of a tram, as numbers for the model, for the passengers and for the player.
 * All places are in the frame of a section: x across, z along it and y above the rails. The first
 * and the last section have a cab at their +z end, so the last one stands the other way round.
 */
export const CABIN = {
  /** Height of the floor, and of the platforms. */
  floor: 0.34,
  ceiling: 2.72,
  /** Half of the free width between the walls. */
  half: 1.13,
  /** Half of the opening of a door. */
  door: 0.74,
  doorTop: 2.42,
  /** Wall between the passengers and the driver. */
  partition: 2.32,
  /** Half of the way through the joints. */
  neck: 0.68,
  seat: 0.45,
} as const;

/** Where the doors are, along the first and last section and along the middle one. */
export const doorOf = (index: number): number => (hasCab(index) ? -0.42 : 0);
export const hasCab = (index: number): boolean => index === 0 || index === SECTIONS - 1;

export interface Seat {
  x: number;
  z: number;
  /** 1 looks to +z, -1 to -z. */
  way: number;
}

/** Pairs on the left, single seats on the right, with a way of 0.9 m between them. */
const row = (z: number, way: number): Seat[] => [
  { x: 0.88, z, way },
  { x: 0.42, z, way },
  { x: -0.86, z, way },
];
const SEATS: Record<'cab' | 'middle', readonly Seat[]> = {
  cab: [
    ...row(-3.78, 1),
    ...row(-2.92, 1),
    ...row(-2.06, 1),
    { x: 0.86, z: 1.72, way: -1 },
    { x: -0.86, z: 1.72, way: -1 },
  ],
  middle: [
    ...row(-3.5, 1),
    ...row(-2.64, 1),
    ...row(-1.78, 1),
    ...row(1.78, -1),
    ...row(2.64, -1),
    ...row(3.5, -1),
  ],
};
export const seatsOf = (index: number): readonly Seat[] => SEATS[hasCab(index) ? 'cab' : 'middle'];

/** Half of the space that a seat with its passenger takes. */
const SEAT = { x: 0.24, z: 0.36 } as const;
/** Radius of the player among the seats. */
export const SLENDER = 0.23;

interface Box {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** Everything that is in the way, already wider by the radius of the player. */
const solids = (index: number): Box[] => {
  const cab = hasCab(index);
  const end = SECTION / 2;
  const boxes: Box[] = seatsOf(index).map(({ x, z, way }) => ({
    x0: x - SEAT.x,
    x1: x + SEAT.x,
    z0: z - SEAT.z - (way > 0 ? 0.08 : 0),
    z1: z + SEAT.z + (way > 0 ? 0 : 0.08),
  }));
  for (const z of cab ? [-end] : [-end, end]) {
    for (const x of [-1, 1]) {
      const a = x * CABIN.neck;
      const b = x * 3;
      boxes.push({ x0: Math.min(a, b), x1: Math.max(a, b), z0: z - 0.3, z1: z + 0.3 });
    }
  }
  if (cab) boxes.push({ x0: -3, x1: 3, z0: CABIN.partition, z1: end + 2 });
  return boxes.map(({ x0, x1, z0, z1 }) => ({
    x0: x0 - SLENDER,
    x1: x1 + SLENDER,
    z0: z0 - SLENDER,
    z1: z1 + SLENDER,
  }));
};
const SOLIDS = Array.from({ length: SECTIONS }, (_, i) => solids(i));

/** How far out somebody may step through an open door, until the platform takes over. */
export const OUTSIDE = 1.72;

const inBox = (b: Box, x: number, z: number): boolean =>
  x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;

/** True between the leaves of a door. */
export const inDoorway = (index: number, x: number, z: number): boolean =>
  Math.abs(z - doorOf(index)) < CABIN.door && Math.abs(x) > CABIN.half - SLENDER + 0.03;

/** True where the player can stand. `open` is the side of the open doors, or 0. */
export function isFree(index: number, x: number, z: number, open: number): boolean {
  const wall = CABIN.half - SLENDER;
  const passage =
    open !== 0 && x * open > 0 && Math.abs(z - doorOf(index)) <= CABIN.door - SLENDER + 1e-6;
  if (Math.abs(x) > (passage ? OUTSIDE + 0.5 : wall) + 1e-6) return false;
  return !SOLIDS[index]!.some((box) => inBox(box, x, z));
}

/**
 * Walks from a free place in small steps, one axis after the other, so that walls and seats let
 * the player slide along. The result is always free.
 */
export function walkInside(
  index: number,
  from: { x: number; z: number },
  dx: number,
  dz: number,
  open: number,
): { x: number; z: number } {
  let { x, z } = from;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.05));
  for (let i = 0; i < steps; i++) {
    if (isFree(index, x + dx / steps, z, open)) x += dx / steps;
    if (isFree(index, x, z + dz / steps, open)) z += dz / steps;
  }
  return { x, z };
}

/** The closest free place inside with closed doors. For whoever stands where a wall appears. */
export function closestFree(index: number, x: number, z: number): { x: number; z: number } {
  const wall = CABIN.half - SLENDER;
  const px = clamp(x, -wall, wall);
  if (isFree(index, px, z, 0)) return { x: px, z };
  for (let r = 0.05; r < 3; r += 0.05) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const qx = px + Math.cos(a) * r;
      const qz = z + Math.sin(a) * r;
      if (Math.abs(qz) < SECTION / 2 && isFree(index, qx, qz, 0)) return { x: qx, z: qz };
    }
  }
  return { x: 0, z: doorOf(index) };
}

/** Where a seat is: section and index in the list of its seats. */
export interface Place {
  section: number;
  seat: number;
}

/** Seats that residents take in a tram. More than half of all seats stay free. */
export function passengersOf(tram: number): Place[] {
  const places: Place[] = [];
  for (let section = 0; section < SECTIONS; section++) {
    seatsOf(section).forEach((_, seat) => {
      if (hash(5521 + tram * 97, section, seat) % 100 < 20) places.push({ section, seat });
    });
  }
  return places;
}

/** Frame in which the numbers of this file are valid. The last section stands the other way. */
export function cabinPose(tram: Tram, index: number, out: SectionPose): SectionPose {
  sectionPose(tram, index, out);
  if (index !== SECTIONS - 1) return out;
  out.yaw += Math.PI;
  out.pitch = -out.pitch;
  return out;
}

/** The side of the open doors in the frame of a section, or 0 while they are closed. */
export function openSide({ doors, side }: Tram, index: number): number {
  if (doors < 0.55) return 0;
  return index === SECTIONS - 1 ? -side : side;
}

export interface Point {
  x: number;
  y: number;
  z: number;
}

/** From a place on the floor of a section to the world. `up` is the height above the floor. */
export function toWorld(pose: SectionPose, x: number, z: number, up: number, out: Point): Point {
  const cy = Math.cos(pose.yaw);
  const sy = Math.sin(pose.yaw);
  const cp = Math.cos(pose.pitch);
  const sp = Math.sin(pose.pitch);
  const y = CABIN.floor + up;
  out.x = pose.x + x * cy + (y * sp + z * cp) * sy;
  out.y = pose.y + y * cp - z * sp;
  out.z = pose.z - x * sy + (y * sp + z * cp) * cy;
  return out;
}

/** The way back, for feet at floor height. */
export function toSection(pose: SectionPose, x: number, y: number, z: number, out: Point): Point {
  const cy = Math.cos(pose.yaw);
  const sy = Math.sin(pose.yaw);
  const cp = Math.cos(pose.pitch);
  const sp = Math.sin(pose.pitch);
  const dx = x - pose.x;
  const dy = y - pose.y;
  const dz = z - pose.z;
  const ahead = dx * sy + dz * cy;
  out.x = dx * cy - dz * sy;
  out.y = dy * cp + ahead * sp - CABIN.floor;
  out.z = ahead * cp - dy * sp;
  return out;
}
