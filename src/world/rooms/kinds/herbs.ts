import { paint } from '../../architecture/elements.ts';
import { hangingPlant, houseplant, rug, sconce, shelves } from '../furniture.ts';
import { houseNumber } from '../houses.ts';
import type { Furnish, Person, Piece, Room, RoomPlan } from '../room.ts';
import { bankThings, basin, crock, jarShelf, netOfLeaves, weeds } from './herbs-bank.ts';
import { drawerWall, HONEY, logCounter, stillTable, thicket, writingDesk } from './herbs-canal.ts';
import type { Dry } from './herbs-plants.ts';
import { pickerHooks, scentOrgan, stillPlace, windowBottles } from './herbs-scent.ts';
import { armchair, teacup, teaTable } from './herbs-seats.ts';
import { GLASS } from './herbs-stills.ts';
import {
  apothecary,
  dryingRack,
  LILAC,
  SAGE,
  smellingCounter,
  sortingTable,
  terraces,
} from './herbs-terrace.ts';
import { row } from './herbs-things.ts';
import { braided, charts, notebooks, pressedWall, weaving } from './herbs-walls.ts';
import { stool } from './pottery-things.ts';
import { shine } from './seeds-nursery.ts';
import { stove } from './study-gear.ts';

const HALF_PI = Math.PI / 2;

/** The room of somebody who knows plants, and who listens. */
export const herbs: Furnish = (room) => (houseNumber(room.lot) === 1 ? canal(room) : terrace(room));

/** The middle of each beam, in the frame of the room. */
function beamsOf({ z0, z1 }: Room): number[] {
  const count = Math.max(2, Math.round((z1 - z0) / 1.7));
  return Array.from({ length: count }, (_, k) => z0 + ((k + 0.5) / count) * (z1 - z0));
}

/**
 * On the terraces. The door, the counter and the wall of drawers share one axis. Everything on the
 * left smells of lavender, and everything on the right of mint.
 */
function terrace(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const windows = room.windows.toSorted((a, b) => a.z - b.z);
  const [right, middle, left] = [windows[0]!, windows[1]!, windows.at(-1)!];
  const axis = door.z;

  // Drawers and counter
  add(apothecary(x0, axis, 2.55));
  add(smellingCounter(x0 + 2.35, axis, 1.5));
  add(rug(x0 + 4.7, axis, 1.45, 0.75, [0.5, 0.42, 0.66], 0));
  add(shine(x0 + 2.6, 2.2, axis, 1.5), shine(x1 - 1.8, 2.3, axis, 1.2));

  // Lavender on the left, mint on the right
  const beams = beamsOf(room);
  const sides: readonly (readonly [readonly Dry[], (z: number) => boolean])[] = [
    [['lavender', 'lavender', 'lavender', 'lavender', 'rose'], (z) => z > axis + 1.2],
    [['mint', 'mint', 'balm', 'sage', 'mint', 'yarrow'], (z) => z < axis - 1.2],
  ];
  for (const [kinds, here] of sides)
    for (const z of beams.filter(here))
      if (z > z0 + 1 && z < z1 - 1)
        add({
          x: 0,
          z,
          draw: (d, rng) => row(d, rng, height - 0.19, x0 + 0.75, x1 - 0.7, kinds, { pitch: 0.36 }),
        });

  // Left: the still, the organ of scents and two chairs
  add(stillPlace(x0, axis + 4.35, 1.05));
  add(sconce(x0 + 0.02, 2.05, axis + 3.1, 0, 1.2), sconce(x0 + 0.02, 2.05, axis + 5.7, 0, 1.2));
  add(scentOrgan(x0 + 3.1, z1 - 1.24, -HALF_PI));
  add(weaving(x0 + 3.1, 2.02, z1, -HALF_PI, 1.5, 1.05));
  add(sconce(x0 + 1.2, 2, z1, -HALF_PI, 1.1), sconce(x0 + 5, 2, z1, -HALF_PI, 1.1));
  add({
    x: x0 + 3.1,
    z: z1 - 1.24,
    solid: { hx: 0.17, hz: 0.17, top: 0.46, walkable: true },
    draw: (d) => stool(d, 0, 0, 0.46),
  });
  const [cx, cz] = [x1 - 1.35, left.z - 0.1];
  add(rug(cx, cz, 1.15, 1.25, [0.5, 0.42, 0.66], 0));
  add(armchair(cx, cz + 0.88, -HALF_PI, [0.52, 0.42, 0.7], [0.9, 0.84, 0.66]));
  add(armchair(cx, cz - 0.88, HALF_PI, [0.5, 0.6, 0.46], [0.62, 0.5, 0.78]));
  add(teaTable(cx + 0.28, cz, { glaze: SAGE, cups: [0.93, 0.92, 0.88] }));
  add(shine(cx, 1.9, cz, 1.3));
  add(
    windowBottles(
      x1 - 0.2,
      middle.z,
      1.12,
      [1.18, 1.62, 2.06],
      [GLASS[3]!, GLASS[0]!, LILAC, GLASS[5]!, GLASS[4]!, GLASS[1]!],
    ),
  );
  add(pickerHooks(x1, axis + 1.72, Math.PI, 0.42));

  // Right: the terraces, the trays and the table for sorting
  add(terraces(x0 + 4.1, z0, HALF_PI, 2.85));
  add(shine(x0 + 2.6, 2.1, z0 + 1.4, 1), shine(x0 + 5.6, 2.1, z0 + 1.4, 1));
  add(charts(x0 + 4.1, 2.12, z0, HALF_PI, [4, 9, 6, 13, 16]));
  add(
    dryingRack(x0, axis - 4.05, 1.1, [
      'lavender',
      'marigold',
      'rose',
      'mint',
      'yarrow',
      'balm',
      'lavender',
      'sage',
    ]),
  );
  add(sconce(x0 + 0.02, 2.05, axis - 2.72, 0, 1.2));
  add(sortingTable(x0 + 4.6, right.z + 0.5, HALF_PI, 1.25));
  add(shine(x0 + 4.6, 2, right.z + 0.5, 1.2));
  add(houseplant(x1 - 0.42, right.z - 1.75, 1.1, SAGE));

  const people: Person[] = [
    { x: x0 + 1.35, z: axis + 0.05, turn: 0, does: 'stand', host: true },
    { x: cx, z: cz + 0.88, turn: -HALF_PI, does: 'sit' },
    { x: cx, z: cz - 0.88, turn: HALF_PI, does: 'sit' },
    { x: x0 + 3.1, z: z1 - 1.24, turn: HALF_PI, does: 'sit' },
    { x: x0 + 4.4, z: right.z + 1.32, turn: -HALF_PI, does: 'stand' },
  ];

  return {
    finish: {
      wall: paint('plaster', [1.12, 1.06, 0.98], 0.06),
      dado: { paint: paint('plaster', [0.36, 0.48, 0.36], 0.08), height: 0.92 },
      floor: paint('timber', [1.22, 1.42, 1.5], 0.06),
      ceiling: paint('plaster', [1.12, 1.12, 1.1], 0.05),
      beams: true,
      trim: paint('beam', [1.36, 1.5, 1.5], 0.1),
    },
    pieces,
    people,
  };
}

/**
 * At the canals. Bundles hang wherever there was a hook, drawers of all sizes cover the back wall,
 * and the canal itself seems to go on in a basin below the pressed plants.
 */
function canal(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const windows = room.windows.toSorted((a, b) => a.z - b.z);
  const [right, left] = [windows[0]!, windows.at(-1)!];
  const axis = door.z - 0.35;

  add(drawerWall(x0, axis, 2.5, 2.46));
  add(logCounter(x0 + 2.2, axis, 1.3));
  add(shine(x0 + 2.4, 2, axis, 1.4), shine(x1 - 1.6, 2.1, door.z, 1.2));
  const beams = beamsOf(room);
  add(thicket(room, beams.slice(1, -1), x0 + 1, x1 - 0.7, [x1, door.z]));
  add(netOfLeaves(room, x0 + 5.3, z0 + 1.65, 1.2, 0.72));

  // Right: the basin, and above it what she has pressed and written down
  add(basin(x0 + 2.75, z0, HALF_PI, 2.3));
  add(pressedWall(x0 + 2.75, z0, HALF_PI, 2.2, [1.3, 2.62]));
  add(shine(x0 + 1.6, 2, z0 + 1.1, 1.1), shine(x0 + 4, 2, z0 + 1.1, 1.1));
  add(crock(x0 + 0.42, z0 + 1.6, 0.95));
  add(notebooks(x0, z0 + 2.95, 0, 0.85, [1.05, 1.42, 1.79]));
  add(sconce(x0 + 0.02, 2.35, z0 + 2.95, 0, 1.1));
  add(
    braided(x1 - 3.1, door.z - 0.5, 1.15, [
      [0.14, 0.34, 0.36],
      [0.24, 0.42, 0.36],
      [0.12, 0.3, 0.34],
      [0.42, 0.5, 0.36],
    ]),
  );
  add(writingDesk(x1, right.z - 0.1, Math.PI, 0.98));
  add({
    x: x1 - 1.02,
    z: right.z - 0.18,
    solid: { hx: 0.17, hz: 0.17, top: 0.46, walkable: true },
    draw: (d) => stool(d, 0, 0, 0.46),
  });
  add(weeds(x1, right.z + 2.05, Math.PI));

  // Left: tea against sadness, and the still
  const warm = z1 - 0.95;
  add(stove(x0 + 0.52, warm, 0, room.height));
  add(
    shelves(x0 + 1.95, z1 - 0.16, -HALF_PI, {
      half: 0.72,
      deep: 0.3,
      tall: 2.35,
      levels: [0.06, 0.6, 0.98, 1.34, 1.7, 2.04],
      fill: jarShelf,
    }),
  );
  add(stillTable(x0 + 3.85, z1, -HALF_PI, 0.95));
  add(sconce(x0 + 3.1, 1.7, z1, -HALF_PI, 1.2), sconce(x0 + 4.9, 1.7, z1, -HALF_PI, 1.2));
  add(pressedWall(x0 + 4, z1, -HALF_PI, 0.6, [1.35, 2.5]));
  const [cx, cz] = [x1 - 1.45, left.z - 0.15];
  add(rug(cx, cz, 1.1, 1.2, [0.16, 0.38, 0.4], 0));
  add(armchair(cx, cz + 0.88, -HALF_PI, [0.12, 0.34, 0.36], HONEY));
  add(armchair(cx, cz - 0.88, HALF_PI, [0.6, 0.34, 0.16], [0.2, 0.44, 0.42]));
  add(
    teaTable(cx + 0.28, cz, { glaze: [0.1, 0.32, 0.4], cups: [0.86, 0.66, 0.3] }, (d, _rng, y) =>
      teacup(d.at(-0.2, y, 0.16, 2), [0.3, 0.5, 0.46]),
    ),
  );
  add(shine(cx, 1.8, cz, 1.3));
  add(
    windowBottles(
      x1 - 0.2,
      left.z,
      1.3,
      [1.02, 1.5, 1.98],
      [GLASS[1]!, GLASS[2]!, GLASS[6]!, GLASS[4]!, GLASS[0]!, GLASS[5]!],
    ),
  );
  add(bankThings(x1, door.z + 1.75, Math.PI));
  add(hangingPlant(room, x1 - 0.5, right.z - 1.1, 2, [0.1, 0.34, 0.4]));

  const people: Person[] = [
    { x: x0 + 1.15, z: axis - 0.1, turn: 0, does: 'stand', host: true },
    { x: cx, z: cz + 0.88, turn: -HALF_PI, does: 'sit' },
    { x: cx, z: cz - 0.88, turn: HALF_PI, does: 'sit' },
    { x: x1 - 1.02, z: right.z - 0.18, turn: 0, does: 'sit' },
    { x: x0 + 3.2, z: z0 + 1.5, turn: -HALF_PI, does: 'tend' },
  ];

  return {
    finish: {
      wall: paint('plaster', [0.26, 0.5, 0.48], 0.12),
      dado: { paint: paint('plaster', [0.08, 0.22, 0.24], 0.1), height: 0.9 },
      floor: paint('timber', [0.58, 0.64, 0.66], 0.15),
      ceiling: paint('plaster', [0.86, 0.9, 0.82], 0.1),
      beams: true,
      trim: paint('beam', [0.62, 0.58, 0.52], 0.2),
    },
    pieces,
    people,
  };
}
