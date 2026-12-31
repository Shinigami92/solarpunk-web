import { paint } from '../../architecture/elements.ts';
import { houseplant } from '../furniture.ts';
import { houseNumber } from '../houses.ts';
import type { Furnish, Person, Piece, Room, RoomPlan } from '../room.ts';
import { hooks, hungTowel, strawHat } from './bath-things.ts';
import { armchair } from './herbs-seats.ts';
import { bench, roundRug, roundTable, sitting } from './home-seats.ts';
import { shine } from './seeds-nursery.ts';
import {
  broom,
  canalWindow,
  glassSconce,
  greatLamp,
  jarsToWindows,
  lightShelf,
  mistake,
  paletteTable,
  rondels,
  sandCorner,
  shardTubs,
  wallGlasses,
  weekTable,
} from './glass-canal.ts';
import { furnaceWall, perfectPlace, swanTable } from './glass-fire.ts';
import { coolingOven, furnace, marver, pipes, safeRing, workBench } from './glass-furnace.ts';
import {
  capBench,
  drawingDesk,
  lampWall,
  lanternRow,
  lanternWindow,
  lightTable,
  rodPots,
  sheetBins,
} from './glass-market.ts';
import { canalStreet, marketWindow } from './glass-picture.ts';
import { greatLantern, lanternCart } from './glass-square.ts';
import { CLEAR, HUES } from './glass-things.ts';

const HALF_PI = Math.PI / 2;

/** Where glass is blown. */
export const glass: Furnish = (room) => (houseNumber(room.lot) === 1 ? market(room) : canal(room));

/**
 * At the canals. The round furnace stands in the middle of a cool room, and everything else keeps a
 * respectful distance: shards on the right, bottles in the window on the left.
 */
function canal(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const windows = room.windows.toSorted((a, b) => a.z - b.z);
  const [right, middle, left] = [windows[0]!, windows[1]!, windows.at(-1)!];

  // The fire, and what belongs to it
  const [fx, fz] = [x0 + 3.75, 1.05];
  add(furnace(room, fx, fz, -0.42), safeRing(fx, fz, 1.36));
  add(workBench(fx + 2.55, fz + 2.25, -HALF_PI - 0.35, HUES[5]!, 1));
  add(marver(x0 + 3.55, -2.05, 0.3));
  add(mistake(room, x1 - 2.35, door.z + 1.45, 2.3));

  // Back wall: a shelf that shines, the pipes and the oven for the night
  add(lightShelf(x0 + 0.16, -2.75, 0, 1.55, [0.82, 1.2, 1.6, 1.98], 2.4));
  add(pipes(x0, 2.05, 0, 0.62, 8));
  add(coolingOven(x0, 3.95, 0, [0.09, 0.26, 0.3]));
  add(glassSconce(x0, 1.95, 3.35, 0, HUES[5]!), glassSconce(x0, 1.95, 4.55, 0, HUES[6]!));
  add(sandCorner(x0 + 0.6, z1 - 0.62, 0));

  // Right: the palette of shards, and how a jar becomes a window
  add(paletteTable(x1 - 1.75, right.z + 0.1, 0));
  add(shardTubs(x1 - 2.1, right.z + 0.1, 2.3, 3.5, 1.75));
  add(jarsToWindows(x0 + 2.9, z0, HALF_PI));
  add(canalStreet(x0 + 2.7, 1.95, z0, HALF_PI));
  add(glassSconce(x0 + 4.75, 2.05, z0, HALF_PI, HUES[5]!, 1.2));
  const leather = [0.42, 0.26, 0.16] as const;
  add(
    hooks(x1 - 2.6, z0 + 0.13, HALF_PI, 0.62, [
      (d, _rng, y, z) => hungTowel(d, y, z, leather, [0.3, 0.18, 0.11]),
      (d, _rng, y, z) => strawHat(d, y, z, HUES[6]!),
      (d, _rng, y, z) => hungTowel(d, y, z, [0.3, 0.44, 0.5], [0.8, 0.84, 0.8]),
    ]),
  );
  add(broom(x0, z0 + 0.42, 0));

  // Left: the window of bottles, and the best of the week below the great lamp
  add(canalWindow(x1 - 0.2, left.z, left.half - 0.12));
  add(rondels(room, x1 - 0.16, middle.z, middle.half - 0.1));
  add(roundTable(x1 - 1.85, left.z - 0.05, 0.6, { tint: [0.86, 0.88, 0.84] }, weekTable));
  add(greatLamp(room, x1 - 1.85, left.z - 0.05, 1.72));
  add(
    wallGlasses(
      x0 + 5.1,
      z1,
      -HALF_PI,
      1.35,
      [1.12, 1.52, 1.92],
      [CLEAR, HUES[5]!, HUES[6]!, CLEAR, HUES[4]!, HUES[2]!],
    ),
  );
  add(
    glassSconce(x0 + 3.2, 1.9, z1, -HALF_PI, HUES[6]!),
    glassSconce(x0 + 7, 1.9, z1, -HALF_PI, HUES[5]!),
  );
  add(
    bench(
      x0 + 5.1,
      z1 - 0.24,
      HALF_PI,
      1.15,
      [0.24, 0.44, 0.48],
      [HUES[5]!, [0.86, 0.84, 0.74], HUES[6]!],
    ),
  );
  add(bench(x1 - 0.34, middle.z, 0, 0.8, [0.24, 0.44, 0.48], [[0.86, 0.84, 0.74], HUES[6]!]));
  add(shine(x1 - 1.6, 2.3, door.z, 1.3));

  const people: Person[] = [
    { x: fx + 1.7, z: fz - 1.75, turn: 0.1, does: 'stand', host: true },
    sitting(fx + 2.55, fz + 2.25, -HALF_PI - 0.35),
    sitting(x1 - 0.34, middle.z - 0.4, Math.PI),
    { x: x1 - 2.9, z: left.z - 0.35, turn: 0.3, does: 'stand' },
  ];

  return {
    finish: {
      wall: paint('plaster', [0.62, 0.92, 0.98], 0.05),
      dado: { paint: paint('terracotta', [0.42, 1.5, 1.75], 0.05), height: 0.98 },
      floor: paint('paving', [0.72, 0.98, 1.14], 0.08),
      ceiling: paint('plaster', [1.02, 1.3, 1.4], 0.03),
      beams: true,
      trim: paint('beam', [0.98, 1.24, 1.36], 0.1),
    },
    pieces,
    people,
  };
}

/**
 * At the market. The coloured window faces the door, the fire burns to the left of it, and to the
 * right is a wall full of lamps that are only drawn so far.
 */
function market(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const windows = room.windows.toSorted((a, b) => a.z - b.z);
  const [right, middle, left] = [windows[0]!, windows[1]!, windows.at(-1)!];

  add(marketWindow(x0, 0.66, door.z, 0));
  add(bench(x0 + 2.9, door.z, 0, 0.95, [0.3, 0.13, 0.1], [HUES[2]!, HUES[7]!, HUES[0]!]));

  // The fire, with two chairs at the right distance
  const fire = 3.35;
  add(furnaceWall(room, x0, fire, 0));
  add(shine(x0 + 1.9, 1.3, fire + 0.9, 1.3), shine(x0 + 1.7, 1.2, fire + 2.1, 0.9));
  add(
    roundRug(x0 + 4.1, 2.3, 1.15, [
      [0.5, 0.13, 0.09],
      [0.86, 0.6, 0.24],
      [0.4, 0.1, 0.09],
      [0.82, 0.52, 0.2],
      [0.44, 0.12, 0.1],
    ]),
  );
  add(armchair(x0 + 4.45, 1.7, Math.PI - 0.12, [0.36, 0.14, 0.1], [0.84, 0.6, 0.22]));
  add(armchair(x0 + 4.45, 2.95, Math.PI + 0.16, [0.14, 0.22, 0.4], [0.72, 0.3, 0.14]));
  add(perfectPlace(x0 + 3.15, 2.0));
  add(workBench(x0 + 3.1, 5.35, HALF_PI, HUES[2]!, 1));
  add(roundTable(x1 - 2.9, -0.25, 0.56, { tint: [0.34, 0.2, 0.15] }, swanTable));
  add(shine(x1 - 2.9, 2.2, -0.25, 1.5));

  // Lanterns below the ceiling. They leave the view of the coloured window free.
  const beam = (k: number): number => z0 + ((k + 0.5) / 10) * (z1 - z0);
  add(lanternRow(room, x0 + 2.3, [0, 0.5, 1, 6.5, 7, 7.5, 8, 8.5, 9].map(beam), 1));
  add(lanternRow(room, x0 + 4.4, [0, 0.5, 1, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map(beam), 4));
  add(lanternRow(room, x0 + 6.9, [0, 1, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map(beam), 2));
  add(lanternCart(x1 - 2.9, 3.7, -HALF_PI - 0.2));
  for (const [x, z] of [
    [x0 + 4.4, -7],
    [x0 + 6.9, 1.2],
    [x0 + 4.4, 5.6],
    [x0 + 7, 6.6],
  ] as const)
    add(shine(x, 2.25, z, 1.5));

  // Right: he draws lamps for the day when there is light for them.
  add(lampWall(x0 + 4.9, z0, HALF_PI, 4.6, 0.86, 2.74));
  add(drawingDesk(x1 - 0.72, right.z, 1.0));
  add(lightTable(x0 + 3.3, right.z + 0.35, 0));
  add(shine(x0 + 1.6, 2, z0 + 1.2, 1.2), shine(x0 + 7.4, 2, z0 + 1.2, 1.1));
  add(greatLantern(x0 + 6.3, -5.2, 0.2));
  add(rodPots(x0 + 0.3, -7.3, 0, 4));

  // Left: sheets sorted by colour, and the bench for the caps
  add(sheetBins(x0 + 5.9, z1, -HALF_PI, 7));
  add(wallGlasses(x0 + 5.9, z1, -HALF_PI, 1.7, [1.5, 1.92], HUES));
  add(capBench(x0 + 2.5, z1, -HALF_PI, 1.15));
  add(lanternWindow(x1 - 0.22, middle.z, middle.half - 0.15, 2.62));
  add(lanternWindow(x1 - 0.22, left.z, left.half - 0.15, 2.62));
  add(houseplant(x1 - 0.5, 3.15, 1.15, [0.16, 0.26, 0.5]));
  add(shine(x1 - 1.7, 2.3, door.z, 1.2));

  const people: Person[] = [
    { x: x0 + 2.5, z: 0.75, turn: -0.25, does: 'stand', host: true },
    sitting(x0 + 4.45, 2.95, Math.PI + 0.16),
    sitting(x0 + 3.1, 5.35, HALF_PI),
    sitting(x1 - 1.4, right.z, 0),
    { x: x0 + 1.6, z: door.z - 0.7, turn: Math.PI, does: 'stand' },
  ];

  return {
    finish: {
      wall: paint('plaster', [0.74, 0.36, 0.2], 0.12),
      dado: { paint: paint('brick', [0.72, 0.6, 0.54], 0.2), height: 0.72 },
      floor: paint('brick', [0.84, 0.68, 0.62], 0.2),
      ceiling: paint('plaster', [0.17, 0.28, 0.62], 0.05),
      beams: true,
      trim: paint('beam', [0.42, 0.32, 0.26], 0.2),
    },
    pieces,
    people,
  };
}
