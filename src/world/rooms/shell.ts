import {
  drawBars,
  flare,
  FRAME,
  HEAVY_FRAME,
  shrink,
  use,
  type WindowStyle,
} from '../architecture/elements.ts';
import { drawDoorSet, drawFanlight } from '../architecture/doors.ts';
import { ALL, BACK, FRONT, Path, Pen, TOP, type PlacedHole } from '../architecture/pen.ts';
import type { Design } from '../architecture/styles.ts';
import { lotHeight } from '../greybox.ts';
import type { SurfaceBuilder } from '../surface.ts';
import { slab } from '../street/craft.ts';
import type { Draft } from '../towers/draft.ts';
import { DOOR, STEP, toWorld, WALL, type Finish, type Room } from './room.ts';

/** An opening in the front of an open house, as it is seen from the street. */
export interface Opening {
  placed: PlacedHole;
  style: WindowStyle;
}

/** The frame of a window stands this deep behind the front. */
const FRAME_AT = 0.3;
const REVEAL = WALL - FRAME_AT;
/** How far the leaf of the door is open, beyond a right angle. */
const AJAR = 0.16;
const DOORS = ['sun', 'porthole', 'boards'] as const;

type Spot = readonly [x: number, z: number];

/** Wall between two spots of the room. Its front looks to the right of the way, as seen from above. */
function between(room: Room, a: Spot, b: Spot): Path {
  const [ax, , az] = toWorld(room, [a[0], 0, a[1]]);
  const [bx, , bz] = toWorld(room, [b[0], 0, b[1]]);
  const l = Math.hypot(bx - ax, bz - az);
  const [nx, nz] = [-(bz - az) / l, (bx - ax) / l];
  return new Path([
    [ax, az, nx, nz],
    [bx, bz, nx, nz],
  ]);
}

/** Walls, floor, ceiling and the open door of a room, all of it as seen from inside. */
export function drawShell(
  out: SurfaceBuilder,
  d: Draft,
  room: Room,
  design: Design,
  finish: Finish,
  openings: readonly Opening[],
  front0: number,
): void {
  const { x0, x1, z0, z1, height, lot } = room;
  const floor = lot.y + STEP;
  const top = floor + height;
  const [wide, deep] = [z1 - z0, x1 - x0];
  const pen = new Pen(out, between(room, [x1, z0], [x1, z1]));

  // From the distance along the front to the same place on its inner side.
  const inner = openings.map(({ placed, style }) => {
    const across = -design.hw + design.corners[0] + (placed.s - front0);
    const hole = shrink(placed, style.flare - 0.03);
    return { style, hole: { ...hole, s: -across - z0 } };
  });
  const holes = inner.map(({ hole }) => hole).toSorted((a, b) => a.s - b.s);
  for (const storey of room.storeys === 2 ? [0, 1] : [0]) {
    const low = storey === 0 ? lot.y : lot.y + 3.4;
    const high = storey === room.storeys - 1 ? top : lot.y + 3.4;
    use(pen, finish.wall, 0.95, 0.4);
    pen.pierced(
      0,
      wide,
      low,
      high,
      holes.filter(({ y }) => y >= low && y < high),
    );
  }
  for (const { hole, style } of inner) drawInside(pen, hole, style, design.seed);

  const gap = room.door.z - z0;
  const skirting = (from: number, to: number): void => {
    use(pen, finish.trim, 0.8, 0.3);
    pen.block(from, to, floor, floor + 0.13, 0, 0.022, FRONT | TOP, 0.005);
  };
  skirting(0, gap - DOOR.width / 2 + 0.06);
  skirting(gap + DOOR.width / 2 - 0.06, wide);

  for (const [a, b, length] of [
    [[x0, z1], [x0, z0], wide],
    [[x1, z1], [x0, z1], deep],
    [[x0, z0], [x1, z0], deep],
  ] as const) {
    pen.path = between(room, a, b);
    const split = finish.dado ? floor + finish.dado.height : floor;
    if (finish.dado) {
      use(pen, finish.dado.paint, 0.95, 0.4);
      pen.wall(0, length, floor, split);
      use(pen, finish.trim, 0.9, 0.3);
      pen.block(0, length, split - 0.025, split + 0.025, 0, 0.03, FRONT | TOP | 32, 0.006);
    }
    use(pen, finish.wall, 0.95, 0.4);
    pen.wall(0, length, split, top);
    skirting(0, length);
  }

  const { floor: ground, ceiling, trim, beams } = finish;
  d.use(ground.name, ground.color, ground.wear, 0.35);
  d.quad([x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0]);
  d.use(ceiling.name, ceiling.color, ceiling.wear, 0.5);
  d.quad([x0, height, z0], [x1, height, z0], [x1, height, z1], [x0, height, z1]);
  if (beams) {
    const count = Math.max(2, Math.round(wide / 1.7));
    for (let i = 0; i < count; i++) {
      const z = z0 + (wide * (i + 0.5)) / count;
      d.use(trim.name, trim.color, trim.wear, (i * 0.37) % 1, 0.9);
      slab(d, (x0 + x1) / 2, height - 0.17, z, deep / 2, height + 0.01, 0.065, 0, { shift: i });
    }
  }

  // The doorstep goes on to the floor of the room.
  const { z } = room.door;
  const half = DOOR.width / 2;
  d.use('limestone', [1, 0.97, 0.9], 0.3, 0.4, 0.8);
  slab(d, x1 + WALL / 2 - 0.02, -0.12, z, WALL / 2 + 0.03, 0.006, half);
  drawLeaf(pen, room, design);
}

/**
 * A second shell behind the walls and the ceiling keeps the sun out of the corners. It lies well above
 * the beams, because shadows begin only a little behind what casts them. Nobody sees it.
 */
export function drawBlinds(d: Draft, room: Room, design: Design): void {
  const { x0, x1, z0, z1, height } = room;
  const roof = Math.min(height + 0.5, lotHeight(design.lot.floors) - STEP - 0.12);
  const [bx, by, bz, cz] = [x0 - 0.14, roof, z0 - 0.14, z1 + 0.14];
  const front = x1 + WALL - 0.04;
  d.use('plaster', [0.3, 0.3, 0.3], 0, 0.5);
  d.quad([bx, by, bz], [front, by, bz], [front, by, cz], [bx, by, cz]);
  d.quad([bx, -0.2, cz], [bx, -0.2, bz], [bx, by, bz], [bx, by, cz]);
  d.quad([bx, -0.2, bz], [front, -0.2, bz], [front, by, bz], [bx, by, bz]);
  d.quad([front, -0.2, cz], [bx, -0.2, cz], [bx, by, cz], [front, by, cz]);
}

/** The reveal, the frame and the bars of an opening. The outer side has its own. */
function drawInside(pen: Pen, hole: PlacedHole, style: WindowStyle, seed: number): void {
  const door = style.real === 'door';
  use(pen, style.reveal, 0.95, seed);
  pen.ribbon(hole.hole.outline, hole.s, hole.y, flare(REVEAL, 0.03, false, true), 0);
  const glass = shrink(hole, 0.03);
  const { s, y } = glass;
  const r = glass.hole.width / 2;
  use(pen, style.frame, 0.9, seed);
  const { face, edge } = style.heavy ? HEAVY_FRAME : FRAME;
  // It is thinner than outside, so that both share the glass between them.
  pen.ribbon(glass.hole.outline, s, y, face, -REVEAL);
  if (edge) pen.ribbon(glass.hole.outline, s, y, edge, -REVEAL);
  if (door) {
    const chord = Math.sqrt(Math.max(0.01, r * r - Math.max(0, 2.19 - glass.hole.spring) ** 2));
    use(pen, style.frame, 0.9, seed);
    for (const o of [-REVEAL, -REVEAL + 0.045])
      pen.block(s - r, s + r, y + 2.12, y + 2.24, o - 0.05, o + 0.05, ALL, 0.006);
    drawFanlight(
      pen,
      s,
      y + 2.24,
      chord,
      glass.hole.height - 2.24,
      -REVEAL + 0.012,
      style.frame,
      seed,
    );
    return;
  }
  drawBars(pen, glass, style.glazing, -REVEAL + 0.01);
  if (hole.hole.round) return;
  // A board to put things on
  use(pen, style.frame, 0.95, seed);
  pen.block(s - r - 0.09, s + r + 0.09, y - 0.035, y + 0.005, -REVEAL, 0.09, ALL & ~BACK, 0.008);
}

/** The door stands open and shows both of its sides. */
function drawLeaf(pen: Pen, room: Room, { craft, frame, seed }: Design): void {
  const { hand } = room.door;
  const kind = DOORS[Math.floor(seed * 97) % DOORS.length]!;
  const half = DOOR.leaf / 2;
  const [dx, dz] = [-Math.cos(AJAR), hand * Math.sin(AJAR)];
  const hinge: Spot = [room.x1 + 0.06, room.door.z + hand * (DOOR.width / 2 - 0.19)];
  const end: Spot = [hinge[0] + dx * DOOR.leaf, hinge[1] + dz * DOOR.leaf];
  for (const [a, b] of [
    [hinge, end],
    [end, hinge],
  ] as const) {
    pen.path = between(room, a, b);
    drawDoorSet(
      pen,
      {
        s: half,
        y: room.lot.y + STEP + 0.006,
        half,
        height: DOOR.height,
        back: 0,
        front: 0.028,
      },
      { ...craft, door: kind },
      frame,
    );
  }
}

/** Where the open leaf stands, for the collision. */
export function leafBox(room: Room): { x: number; z: number; turn: number; hx: number } {
  const { hand } = room.door;
  const half = DOOR.leaf / 2;
  return {
    x: room.x1 + 0.06 - Math.cos(AJAR) * half,
    z: room.door.z + hand * (DOOR.width / 2 - 0.19) + hand * Math.sin(AJAR) * half,
    turn: -hand * AJAR,
    hx: half,
  };
}
