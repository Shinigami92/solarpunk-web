import type { SurfaceBuilder, SurfaceMesh } from '../surface.ts';
import { STEP, STOREY, type Room } from './room.ts';

/** A lamp in the frame of a room. */
export interface Glow {
  x: number;
  y: number;
  z: number;
  power: number;
}

/** Vertices with a higher occlusion are inside of a room, see `surface-material.ts`. */
export const INDOORS = 2;
/** Longest edge, so that the light changes softly along walls and floors. */
const EDGE = 0.75;
/** Furniture is smaller and busier, so nobody sees the light change in coarser steps there. */
export const COARSE = 1.4;

/**
 * Lights a finished room and adds it to the city: daylight from the windows as occlusion, and the
 * light of its lamps as wear, which nothing indoors needs. Nothing of it costs time while playing,
 * and no light gets through a wall.
 */
export function bakeRoom(
  room: Room,
  mesh: SurfaceMesh,
  glows: readonly Glow[],
  out: SurfaceBuilder,
  edge = EDGE,
): void {
  const { lot, x0, x1, z0, z1, height } = room;
  const panes = [
    ...room.windows,
    { z: room.door.z, half: room.door.half - 0.1, low: 0, high: 2.6 },
  ].flatMap(({ z, half, low, high }) => {
    // Two halves each, so that the light of a wide window doesn't come from a single point.
    const area = half * (high - low);
    const y = (low + high) / 2;
    const lights = [z - half / 2, z + half / 2].map((side) => ({ z: side, y, area }));
    if (room.storeys === 2)
      for (const side of [z - half / 2, z + half / 2])
        lights.push({ z: side, y: y + STOREY, area: area * 0.75 });
    return lights;
  });

  const shine: Shine = (x, y, z, nx, ny, nz) => {
    let day = 0;
    for (const pane of panes) {
      const [dx, dy, dz] = [x1 - x, pane.y - y, pane.z - z];
      const r2 = dx * dx + dy * dy + dz * dz;
      const r = Math.sqrt(r2) || 1;
      const from = Math.max(0, dx / r);
      const to = Math.max(0, (dx * nx + dy * ny + dz * nz) / r + 0.12) / 1.12;
      day += (pane.area * from * to) / (Math.PI * r2 + pane.area);
    }
    // Light that comes back from floor and walls gets weaker towards the back.
    const deep = (x1 - x) / Math.max(1, x1 - x0);
    // What looks down sees a bright floor here, not the dark ground outside that the sky light knows.
    const bounce = (0.36 - 0.1 * deep) * (1 + 1.35 * Math.max(0, -ny));
    let lamp = 0;
    for (const glow of glows) {
      const [dx, dy, dz] = [glow.x - x, glow.y - y, glow.z - z];
      const r2 = dx * dx + dy * dy + dz * dz;
      const r = Math.sqrt(r2) || 1;
      const to = Math.max(0, (dx * nx + dy * ny + dz * nz) / r + 0.3) / 1.3;
      lamp += (glow.power * to) / (0.5 + r2);
    }
    // Walls, floor and ceiling are a little darker where they meet.
    const dim = (away: number): number => 1 - 0.32 * Math.exp(-Math.max(0, away) / 0.35);
    const wall = Math.min(x - x0, x1 - x, z - z0, z1 - z);
    const level = Math.min(y, height - y);
    const corner = level < 0.02 ? dim(wall) : wall < 0.02 ? dim(level) : 1;
    return {
      day: Math.min(0.95, (bounce + day * 1.45) * corner),
      lamp: Math.min(4, lamp * corner),
    };
  };
  relight(mesh, { x: lot.x, y: lot.y + STEP, z: lot.z, facing: lot.facing }, shine, out, edge);
}

/** Daylight and lamp light at a place, for a surface that looks in a direction. */
export type Shine = (
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
) => { day: number; lamp: number };

/** Adds a mesh to the city with the light that `shine` finds in the frame of `place`. */
export function relight(
  mesh: SurfaceMesh,
  place: { x: number; y: number; z: number; facing: number },
  shine: Shine,
  out: SurfaceBuilder,
  edge = EDGE,
): void {
  const { position, normal, uv, color, surface } = mesh;
  const c = Math.cos(place.facing);
  const s = Math.sin(place.facing);
  // Everything of a vertex in one row: position, normal, uv, colour, surface.
  const rows: number[][] = [];
  for (let i = 0; i < position.length / 3; i++) {
    rows.push([
      ...position.subarray(i * 3, i * 3 + 3),
      ...normal.subarray(i * 3, i * 3 + 3),
      ...uv.subarray(i * 2, i * 2 + 2),
      ...color.subarray(i * 3, i * 3 + 3),
      ...surface.subarray(i * 4, i * 4 + 4),
    ]);
  }
  const added = new Map<number, number>();
  const { brush } = out;
  const add = (i: number): number => {
    const known = added.get(i);
    if (known !== undefined) return known;
    const v = rows[i]!;
    // Halfway between two directions, a normal is too short.
    const long = Math.hypot(v[3]!, v[4]!, v[5]!) || 1;
    for (let k = 3; k < 6; k++) v[k]! /= long;
    const [dx, dz] = [v[0]! - place.x, v[2]! - place.z];
    const { day, lamp } = shine(
      dx * c + dz * s,
      v[1]! - place.y,
      dz * c - dx * s,
      v[3]! * c + v[5]! * s,
      v[4]!,
      v[5]! * c - v[3]! * s,
    );
    const own = v[12]!;
    brush.surface = v[11]!;
    // The light from below is the brown of the ground outside. Ceilings get the white of a room back.
    const under = Math.max(0, -v[4]!);
    brush.color = [v[8]! * (1 - 0.08 * under), v[9]!, v[10]! * (1 + 0.5 * under)];
    brush.wear = lamp * (0.35 + 0.65 * own);
    brush.seed = v[14]!;
    const index = out.vertex(
      v[0]!,
      v[1]!,
      v[2]!,
      v[3]!,
      v[4]!,
      v[5]!,
      v[6]!,
      v[7]!,
      INDOORS + own * day,
    );
    added.set(i, index);
    return index;
  };
  const length = (a: number, b: number): number => {
    const [p, q] = [rows[a]!, rows[b]!];
    return Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!);
  };
  const middles = new Map<number, number>();
  const middle = (a: number, b: number): number => {
    const key = Math.min(a, b) * 0x200000 + Math.max(a, b);
    const known = middles.get(key);
    if (known !== undefined) return known;
    const [p, q] = [rows[a]!, rows[b]!];
    const half = p.map((value, k) => (value + q[k]!) / 2);
    const long = Math.hypot(half[3]!, half[4]!, half[5]!) || 1;
    for (let k = 3; k < 6; k++) half[k]! /= long;
    rows.push(half);
    middles.set(key, rows.length - 1);
    return rows.length - 1;
  };
  // The longest edge is halved until all are short. Whether an edge gets divided depends on nothing
  // but its length, so no gaps open between triangles.
  const split = (a: number, b: number, e: number): void => {
    const [ab, be, ea] = [length(a, b), length(b, e), length(e, a)];
    const most = Math.max(ab, be, ea);
    if (most <= edge) out.triangle(add(a), add(b), add(e));
    else if (most === ab) {
      const p = middle(a, b);
      split(a, p, e);
      split(p, b, e);
    } else if (most === be) split(b, e, a);
    else split(e, a, b);
  };
  const { index, fine } = mesh;
  const before = out.fine;
  for (let t = 0; t < index.length / 3; t++) {
    out.fine = fine?.[t] === 1;
    const [a, b, e] = [index[t * 3]!, index[t * 3 + 1]!, index[t * 3 + 2]!];
    split(a, b, e);
  }
  out.fine = before;
}
