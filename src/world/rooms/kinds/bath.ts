import { paint } from '../../architecture/elements.ts';
import type { Vec3 } from '../../surface.ts';
import { board, houseplant, rug, sconce, wallBench } from '../furniture.ts';
import { houseNumber } from '../houses.ts';
import type { Furnish, Person, Piece, Room, RoomPlan } from '../room.ts';
import { BLUE, canalNiche, canopy, GREAT, greatPool, nicheWall, SEA, runnel } from './bath-hall.ts';
import { canalMosaic } from './bath-mosaic.ts';
import { circleOfRest, flags, marsh, posts, reedLamp, storyTiles, wallMat } from './bath-marsh.ts';
import { boots, footBaths, hammock, mixing, screen, tiers } from './bath-rest.ts';
import { lemonBed, peatTub, reedBed, spring } from './bath-spring.ts';
import {
  bubblePool,
  floorStar,
  hours,
  lanterns,
  loungers,
  planted,
  reedTrough,
  teaTray,
  warmPipes,
  washPlace,
} from './bath-stone.ts';
import { hooks, hungTowel, LINEN, robe, sandals, strawHat, watch } from './bath-things.ts';
import { shine } from './seeds-nursery.ts';
import { banana, citrus, fern, monstera } from './seeds-plants.ts';

const QUARTER = Math.PI / 2;

/** Two baths: a hall of tiles at the canals, and a warm spring between reeds in the wetlands. */
export const bath: Furnish = (room) => (houseNumber(room.lot) === 0 ? canal(room) : wetland(room));

/** Lior's bath. The door looks at the great pool and at the mosaic behind it. */
function canal(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const pieces: Piece[] = [];
  const middle = 0.3;
  const pool = x0 + GREAT.hx + 0.52;
  const [cx, cz] = [GREAT.hx + 0.26, GREAT.hz + 0.26];
  pieces.push(greatPool(pool, middle));
  pieces.push(canopy(room, pool, middle, cx, cz));
  pieces.push(canalMosaic(x0, middle, cz - 0.08, [1.02, 2.99]));
  for (const b of [-1.7, 0, 1.7]) pieces.push(shine(x0 + 1.3, 2.5, middle + b, 1.5));
  for (const b of [-1.5, 1.5]) pieces.push(shine(pool + 1.1, 2.5, middle + b, 1.3));

  // Warm stone on one side of the pool, niches on the other
  pieces.push(loungers(x0 + 2.55, z0, QUARTER, 3));
  pieces.push(nicheWall(x0 + 2.9, z1 - 0.4, -QUARTER, 2.4, 5, [0.12, 0.3, 0.42], canalNiche));
  for (const k of [-0.96, 0, 0.96]) pieces.push(shine(x0 + 2.9 + k, 1.5, z1 - 0.7, 0.9));
  pieces.push(washPlace(x0 + 0.24, z1 - 1.62, 0, [0.9, 0.62, 0.18]));
  pieces.push(warmPipes(x0 + 0.14, z0 + 1.32, 0, 1.25));
  for (const k of [0.75, 2.55, 4.35]) pieces.push(sconce(x0 + k, 1.95, z0, QUARTER, 1.1));

  // The way from the door
  pieces.push(floorStar(pool + GREAT.hx + 2.35, door.z - 0.3, 1.15));
  const glass: readonly Vec3[] = [
    [1, 0.72, 0.36],
    [0.5, 0.95, 0.9],
    [1, 0.5, 0.36],
    [0.5, 0.7, 1],
  ];
  pieces.push(
    lanterns(pool + GREAT.hx + 2.35, door.z - 0.3, height, [
      [0, 0, 2.18, 1.35, glass[0]!],
      [0.3, 0.22, 2.42, 1, glass[1]!],
      [-0.26, 0.26, 2.5, 0.9, glass[2]!],
      [0.16, -0.34, 2.34, 1.05, glass[3]!],
      [-0.3, -0.16, 2.62, 0.8, glass[0]!],
    ]),
  );
  for (const side of [-1, 1])
    pieces.push(
      planted(
        pool + cx + 0.48,
        middle + side * (cz + 0.02),
        0.27,
        0.42,
        side > 0 ? BLUE : SEA,
        (d, own) => (side > 0 ? banana(d, own, 1.45) : monstera(d, own, 1.25)),
      ),
    );

  // At the windows: bubbles on one side, reeds and a place for tea on the other
  const [right, left] = room.windows.toSorted((a, b) => a.z - b.z) as [
    Room['windows'][number],
    Room['windows'][number],
  ];
  pieces.push(bubblePool(x1 - 2.55, z1 - 2.2, 1.08, -QUARTER - 0.5));
  pieces.push(
    lanterns(
      x1 - 2.55,
      z1 - 2.2,
      height,
      [
        [0, 0.1, 2.3, 1.2, glass[1]!],
        [-0.2, -0.16, 2.5, 0.9, glass[0]!],
      ],
      1.7,
    ),
  );
  pieces.push(reedTrough(x1 - 0.42, right.z, Math.PI, 1.25));
  pieces.push(runnel(pool + GREAT.hx - 0.02, x1 - 0.7, middle - 2.2));
  pieces.push(houseplant(x1 - 0.62, z1 - 0.62, 1, SEA));
  pieces.push(wallBench(x0 + 7, z0 + 0.26, QUARTER, 1.35, [0.2, 0.4, 0.52]));
  pieces.push(teaTray(x0 + 6.8, z0 + 1.05, [0.4, 0.66, 0.6]));
  pieces.push(rug(x0 + 7, z0 + 1.15, 1.5, 0.6, [0.62, 0.7, 0.68]));
  for (const k of [6.1, 7.9]) pieces.push(sconce(x0 + k, 1.75, z0, QUARTER, 1));

  const wall = (right.z + right.half + door.z - 0.75) / 2;
  const blues: readonly Vec3[] = [LINEN, [0.24, 0.44, 0.58], [0.72, 0.86, 0.8]];
  pieces.push(
    hooks(x1 - 0.13, wall + 0.06, Math.PI, 0.56, [
      (d, _r, y, z) => robe(d, y, z, blues[0]!, 1),
      (d, _r, y, z) => robe(d, y, z, blues[1]!, 2),
      // The hook for everybody's hurry
      (d, _r, y, z) => {
        watch(d, y, z + 0.03, 0.2, 9.6);
        watch(d, y, z - 0.02, 0.3, 4.2);
        watch(d, y, z - 0.06, 0.24, 1.9);
      },
    ]),
  );
  pieces.push(
    hooks(x0 + 6, z1 - 0.13, -QUARTER, 0.62, [
      (d, _r, y, z) => hungTowel(d, y, z, LINEN, blues[1]!),
      (d, _r, y, z) => robe(d, y, z, blues[2]!, 3),
      (d, _r, y, z) => hungTowel(d, y, z, blues[1]!, LINEN),
    ]),
  );
  pieces.push(sconce(x0 + 6, 2.2, z1, -QUARTER, 1.1));
  pieces.push({
    x: x1 - 0.2,
    z: wall,
    draw(d) {
      sandals(d, 0, 0, -0.32, Math.PI, [0.24, 0.44, 0.58]);
      sandals(d, 0.02, 0, 0.02, Math.PI + 0.1, [0.72, 0.3, 0.2]);
      sandals(d, 0, 0, 0.36, Math.PI - 0.06, [0.9, 0.66, 0.2]);
    },
  });
  pieces.push(board(x1, 1.6, (left.z - left.half + door.z + 0.85) / 2, Math.PI, 0.7, 0.8, hours));

  const people: Person[] = [
    { x: pool + GREAT.hx + 0.85, z: middle + 2.1, turn: 0.2, does: 'stand', host: true },
    { x: pool + GREAT.hx - 0.2, z: middle - 1.6, turn: Math.PI, does: 'sit' },
    { x: x0 + 3.2, z: z1 - 0.62, turn: -QUARTER, does: 'sit' },
    { x: x0 + 7.35, z: z0 + 0.32, turn: QUARTER, does: 'sit' },
    { x: x0 + 6.6, z: z0 + 0.32, turn: QUARTER, does: 'sit' },
  ];
  return {
    finish: {
      wall: paint('plaster', [0.98, 0.97, 0.9], 0.08),
      dado: { paint: paint('terracotta', [0.34, 1.5, 2.7], 0.05), height: 1.05 },
      floor: paint('paving', [1.12, 1.08, 0.98], 0.05),
      ceiling: paint('plaster', [0.96, 1.08, 1.12], 0.05),
      beams: false,
      trim: paint('ceramic', BLUE, 0.05),
    },
    pieces,
    people,
  };
}

/** Marta's bath. The spring stands opposite of the door, and everything smells of lemons. */
function wetland(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const pieces: Piece[] = [];
  const [px, pz] = [x0 + 3.35, door.z + 0.35];
  pieces.push(spring(px, pz, x0));
  pieces.push(reedBed(x0 + 0.29, pz - 2.35, 0, 0.95, 1.75));
  pieces.push(reedBed(x0 + 0.29, pz + 2.35, 0, 0.95, 1.6));
  pieces.push(shine(px + 0.6, 2.2, pz, 1.6));

  // Moor water, and a screen for those who change
  const tub = [x0 + 2.9, z0 + 2.15] as const;
  pieces.push(peatTub(tub[0], tub[1], 1.28, 0.35));
  pieces.push(lemonBed(room, tub[0], tub[1] - 0.05, 0, 1.0));
  pieces.push(lemonBed(room, px + 0.35, pz + 0.1, 0, 1.25));
  pieces.push(screen(x0 + 5.6, z0 + 1.15, 0));
  const green: readonly Vec3[] = [LINEN, [0.62, 0.52, 0.3], [0.44, 0.52, 0.36]];
  pieces.push(
    hooks(x0 + 6.75, z0 + 0.13, QUARTER, 0.95, [
      (d, _r, y, z) => robe(d, y, z, green[0]!, 1),
      (d, _r, y, z) => robe(d, y, z, green[1]!, 2),
      (d, _r, y, z) => strawHat(d, y, z, [0.5, 0.16, 0.1]),
      (d, _r, y, z) => robe(d, y, z, green[2]!, 4),
      (d, _r, y, z) => strawHat(d, y, z, [0.14, 0.3, 0.3]),
    ]),
  );
  pieces.push({
    x: x0 + 6.75,
    z: z0 + 0.28,
    turn: QUARTER,
    draw(d) {
      boots(d, 0, 0.62, 0.06, [0.2, 0.34, 0.16]);
      boots(d, 0.02, 0.2, -0.05, [0.6, 0.36, 0.08]);
      sandals(d, 0, 0, -0.25, 0.1, [0.5, 0.16, 0.1]);
      boots(d, 0, -0.66, 0.04, [0.14, 0.22, 0.32]);
    },
  });
  pieces.push(sconce(x0 + 6.75, 2.2, z0, QUARTER, 1.3));
  pieces.push(hammock(room, x1 - 1.25, z0 + 0.88, z0 + 4.39, [0.72, 0.4, 0.2]));

  // Where the baths are mixed, and warm wood to rest on
  pieces.push(mixing(room, x0 + 2.4, z1 - 3.75, 0));
  pieces.push(tiers(x0 + 3, z1, -QUARTER, 2.1));
  pieces.push(footBaths(x1 - 0.42, room.windows[1]!.z, Math.PI, 1.4));

  pieces.push(
    planted(x1 - 0.6, z1 - 0.65, 0.3, 0.46, [0.62, 0.3, 0.16], (d, own) => citrus(d, own, 1.3)),
  );
  pieces.push(
    planted(x1 - 0.55, door.z - 1.55, 0.24, 0.36, [0.3, 0.4, 0.3], (d, own) => fern(d, own, 1.2)),
  );

  pieces.push(reedLamp(room, x0 + 3.1, z1 - 1.6, 2.2, 0.26));
  pieces.push(shine(x0 + 5.6, 2.3, z0 + 3.4, 1.4));

  // The heron looks at everybody who comes in.
  pieces.push(marsh(x0 + 6.6, z0 + 3.55, 0.85, 0.75));
  pieces.push(circleOfRest(x0 + 7.4, z1 - 2.35, 1.3));
  pieces.push(reedLamp(room, x0 + 7.4, z1 - 2.35, 1.95, 0.32));
  pieces.push(reedLamp(room, x0 + 7.3, door.z + 0.3, 2.35, 0.24));
  pieces.push(storyTiles(x0, 1.42, z1 - 3.39, 0));
  // They stand where the posts of the glass on the back of the house are.
  const bay = (z1 * 2) / 7;
  const lines = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k) => k * bay);
  pieces.push(posts(room, lines, [0, 1, 4, 5]));
  for (const side of [-1, 1]) pieces.push(wallMat(x0, side * bay, bay / 2 - 0.09, 0.12, 2.24));
  pieces.push(
    flags([
      [px + 2.45, pz - 0.35, 0.34],
      [px + 3.05, pz + 0.25, 0.3],
      [px + 3.6, pz - 0.4, 0.33],
      [px + 4.3, pz + 0.1, 0.32],
      [px + 5, pz - 0.35, 0.36],
      [px + 2.3, pz + 0.55, 0.3],
      [px + 1.95, pz + 1.3, 0.28],
      [px + 2.1, pz - 1.2, 0.3],
      [px + 1.35, pz + 2, 0.31],
      [px + 1.4, pz - 2.0, 0.29],
    ]),
  );
  for (const side of [-1, 1])
    pieces.push(
      planted(
        px + 1.15,
        pz + side * 2.85,
        0.27,
        0.42,
        side > 0 ? [0.62, 0.3, 0.16] : [0.32, 0.42, 0.34],
        (d, own) => citrus(d, own, 1.15),
      ),
    );

  const people: Person[] = [
    { x: x0 + 1.7, z: z1 - 3.65, turn: 0, does: 'stand', host: true },
    {
      x: px + 1.75 * Math.cos(-0.75),
      z: pz + 1.75 * Math.sin(-0.75),
      turn: -0.75 + Math.PI,
      does: 'sit',
    },
    { x: x1 - 0.42, z: room.windows[1]!.z + 0.35, turn: Math.PI, does: 'sit' },
    { x: x0 + 2.2, z: z1 - 0.95, turn: -QUARTER, does: 'sit' },
  ];
  return {
    finish: {
      wall: paint('plaster', [1.18, 0.98, 0.7], 0.12),
      dado: { paint: paint('timber', [1.05, 1.02, 0.8], 0.1), height: 1.2 },
      floor: paint('timber', [1.55, 1.24, 0.92], 0.1),
      ceiling: paint('plaster', [1.12, 1.06, 0.92], 0.1),
      beams: true,
      trim: paint('beam', [0.86, 0.7, 0.54], 0.12),
    },
    pieces,
    people,
  };
}
