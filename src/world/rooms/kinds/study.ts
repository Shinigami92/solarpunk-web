import { paint } from '../../architecture/elements.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import {
  board,
  houseplant,
  pendant,
  rug,
  sconce,
  shelves,
  sofa,
  table,
  wallBench,
} from '../furniture.ts';
import type { Furnish, Person, Piece, Room } from '../room.ts';
import { tilted, dragonfly, decoy } from './study-animals.ts';
import { CRANE, HERON, TERN, flying, cords, type Flyer } from './study-flight.ts';
import { tally } from './study-paper.ts';
import { pond, tank } from './study-marsh.ts';
import { relief } from './study-delta.ts';
import { feathersAndPlants, showcase, shellsAndEggs } from './study-finds.ts';
import { collection, papyrus, vase, cuttings, tracks } from './study-things.ts';
import { plate, telescope, stool, binoculars, easel, pinboard, chest } from './study-watch.ts';
import { desk, mapBin } from './study-desk.ts';
import { stove, logs, wardrobe, canoe, gear } from './study-gear.ts';

const TEAL: Vec3 = [0.12, 0.42, 0.4];
const SUN: Vec3 = [0.95, 0.62, 0.16];
const CORAL: Vec3 = [0.86, 0.32, 0.2];

/**
 * The room of the people who watch over the wetlands. A piece of the marsh stands in its middle,
 * the river delta hangs behind it, and below the ceiling the cranes fly towards the windows.
 */
export const study: Furnish = (room, rng) => {
  const { x0, x1, z0, z1, door } = room;
  const pieces: Piece[] = [];
  const windows = room.windows.map(({ z }) => z).toSorted((a, b) => a - b);
  /** One window lies on the side of the stove, two on the side of the desk. */
  const [right, near, far] = [windows[0]!, windows[1]!, windows.at(-1)!];
  const axis = door.z;

  // What everybody sees first: the heron in its reeds, and the delta behind it.
  pieces.push(pond(x1 - 4.85, axis));
  pieces.push(pendant(room, x1 - 4.75, axis + 0.05, 2.32, TEAL, 2));
  pieces.push(relief(x0, 1.78, axis, 3.3, 1.6));
  pieces.push(sconce(x0, 1.95, axis - 2.02, 0, 1.1));
  pieces.push(sconce(x0, 1.95, axis + 2.02, 0, 1.1));
  pieces.push(chest(x0 + 0.26, axis, 0, 1.45));
  pieces.push({
    x: x0 + 0.27,
    y: 0.8,
    z: axis,
    draw(d, own) {
      decoy(d.at(0.02, 0, 0.92, 0.5), true, 0.95);
      decoy(d.at(-0.03, 0, 0.42, 0.25), false, 0.85);
      decoy(d.at(0.05, 0, 0.02, 0.6), false, 0.5);
      vase(d, own, 0, 0, -1.18, SUN);
    },
  });

  // The tank and the shelves fill the corner behind the desk.
  const shelf = {
    deep: 0.32,
    tall: 2.3,
    levels: [0.06, 0.46, 0.83, 1.19, 1.55, 1.91],
    fill: collection,
  };
  const water = axis + 3.35;
  pieces.push(tank(x0 + 0.3, water, 0, 0.86));
  const from = water + 0.94;
  pieces.push(shelves(x0 + 0.185, (from + z1) / 2, 0, { ...shelf, half: (z1 - from) / 2 - 0.02 }));
  const to = x1 - 4.7;
  const start = x0 + 0.36;
  pieces.push(
    shelves((start + to) / 2, z1 - 0.185, -Math.PI / 2, { ...shelf, half: (to - start) / 2 }),
  );

  for (const [k, z] of [near - 0.35, near + 2.25].entries()) {
    pieces.push(showcase(x0 + 3.6, z, 0, k ? feathersAndPlants : shellsAndEggs));
    pieces.push(pendant(room, x0 + 3.6, z, 2.0, k ? SUN : CORAL, 1.7));
  }

  // The desk gets its light from the last window.
  const work = { x: x1 - 2.45, z: far - 0.12 };
  pieces.push(rug(work.x, work.z + 0.35, 1.5, 1.15, [0.3, 0.44, 0.42]));
  pieces.push(desk(work.x, work.z, -Math.PI / 2, SUN));
  pieces.push(pinboard(x1 - 2.45, 1.66, z1, -Math.PI / 2, 2.3, 1.1));
  pieces.push(mapBin(x1 - 4.1, z1 - 0.3));
  pieces.push(pendant(room, work.x, work.z, 2.05, TEAL, 1.8));

  pieces.push(telescope(x1 - 0.95, near + 0.1, 0.06));
  pieces.push(stool(x1 - 1.85, near + 0.62, 0.62, CORAL));
  pieces.push({
    x: x1 - 0.02,
    y: room.windows[0]!.low + 0.036,
    z: near - 0.75,
    turn: 0.4,
    draw: binoculars,
  });
  pieces.push(wardrobe(x1 - 0.17, axis + 1.52, Math.PI, 0.56));

  // On the other side: a warm corner, the easel by the window, and the boat.
  const warm = x0 + 3.2;
  pieces.push(stove(warm, z0 + 0.5, Math.PI / 2, room.height));
  pieces.push(logs(warm - 0.98, z0 + 0.18, Math.PI / 2));
  pieces.push(wallBench(warm + 1.62, z0 + 0.27, Math.PI / 2, 0.95, TEAL));
  pieces.push(rug(warm + 0.75, z0 + 1.75, 1.35, 1.05, [0.62, 0.36, 0.24]));
  pieces.push(sofa(warm + 0.1, z0 + 2.45, -Math.PI / 2 + 0.25, 0.32, CORAL));
  pieces.push(pendant(room, warm + 0.9, z0 + 1.6, 2.0, SUN, 1.6));

  const boat = (z0 + 0.45 + axis - 2.35) / 2;
  pieces.push(canoe(x0, 2.05, boat, 0, 2.0));
  pieces.push(gear(x0 + 0.23, boat - 0.05, 0, 1.15));

  pieces.push(easel(x1 - 1.45, right + 0.1, 2.35));
  pieces.push(stool(x1 - 2.05, right + 0.85, 0.5, TEAL));
  for (const [k, sketch] of (['frog', 'dragonfly', 'kingfisher'] as const).entries())
    pieces.push(plate(warm + 1.02 + k * 0.6, 1.72, z0, Math.PI / 2, sketch, 0.5, 0.62));
  pieces.push(board(x1 - 1.65, 1.66, z0, Math.PI / 2, 1.7, 1.05, tally));
  pieces.push(table(x1 - 1.5, z0 + 1.35, 2, 0.35, [0.62, 0.42, 0.26]));
  pieces.push(sconce(x1 - 2.8, 1.85, z0, Math.PI / 2, 0.9));

  pieces.push(papyrus(x1 - 0.42, z0 + 0.42, 1.9, TEAL));
  pieces.push(papyrus(x1 - 0.42, z1 - 0.42, 2.05, SUN));
  pieces.push(houseplant(x1 - 0.42, (near + far) / 2, 1.1, CORAL));
  for (const [z, count] of [
    [right + 0.75, 5],
    [far - 0.6, 4],
  ] as const)
    pieces.push({
      x: x1 + 0.0,
      y: room.windows[0]!.low + 0.036,
      z,
      draw: (d, own) => cuttings(d, own, count),
    });

  // Painted footprints lead through the room.
  const middle = x1 - 4.85;
  pieces.push(
    tracks(
      [
        [x1 - 0.5, axis + 0.1],
        [x1 - 1.9, axis - 0.15],
        [middle + 1.05, axis + 0.1],
      ],
      'heron',
    ),
  );
  pieces.push(
    tracks(
      [
        [middle - 0.8, axis + 0.65],
        [x0 + 1.7, axis + 0.75],
        [x0 + 0.65, axis + 0.35],
      ],
      'duck',
    ),
  );
  pieces.push(
    tracks(
      [
        [middle - 0.1, axis - 1.0],
        [middle - 0.65, axis - 2.3],
        [warm + 0.45, z0 + 2.95],
      ],
      'otter',
    ),
  );

  pieces.push(...flock(room, near, rng));
  pieces.push(model(room, HERON, x0 + 1.75, axis - 3.4, 2.45, 0.35, 1, 0.12, { roll: -0.12 }));
  pieces.push(
    model(room, TERN, x1 - 3.6, axis - 1.55, 2.5, 0.9, 0.62, 0.34, { pitch: -0.3, roll: 0.3 }),
  );
  pieces.push(model(room, TERN, x1 - 5.6, axis - 1.0, 2.62, 0.4, 0.62, 0.18, { roll: -0.35 }));
  pieces.push({
    x: x1 - 1.3,
    z: right - 0.3,
    draw(d) {
      const y = 2.42;
      dragonfly(d.at(0, y, 0, 0.7), 0.95);
      cords(d.at(0, 0, 0, 0.7), 0, y + 0.05, room.height);
    },
  });

  const people: Person[] = [
    { x: x0 + 1.05, z: axis - 1.75, turn: 0.28, does: 'stand', host: true },
    { x: x1 - 1.72, z: near + 0.05, turn: 0.06, does: 'stand' },
    { x: warm + 1.35, z: z0 + 0.3, turn: Math.PI / 2, does: 'sit' },
  ];

  return {
    finish: {
      wall: paint('plaster', [1.08, 1.08, 0.94], 0.1),
      dado: { paint: paint('timber', [0.62, 1.3, 1.5], 0.1), height: 0.95 },
      floor: paint('timber', [1.2, 1.04, 0.84], 0.1),
      // Pale blue, like the sky above the marsh
      ceiling: paint('plaster', [0.92, 1.3, 1.6], 0.05),
      beams: true,
      trim: paint('beam', [0.95, 0.74, 0.54], 0.12),
    },
    pieces,
    people,
  };
};

/** Model of a bird that hangs from the ceiling on two cords. */
function model(
  room: Room,
  bird: Flyer,
  x: number,
  z: number,
  y: number,
  turn: number,
  size: number,
  up: number,
  { pitch = 0, roll = 0 } = {},
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d) {
      flying(tilted(d.at(0, y, 0, 0), size, pitch, roll), bird, up);
      cords(d, 0, y + 0.07 * size, room.height);
    },
  };
}

/** Cranes on their way to the windows, one behind the other in a wedge. */
function flock(room: Room, z: number, rng: Random): Piece[] {
  const lead = room.x1 - 1.9;
  return (
    [
      [0, 0],
      [0.95, -1.05],
      [0.95, 1.05],
      [1.95, 2.15],
      [2.9, 3.25],
    ] as const
  ).map(([behind, side], k) =>
    model(
      room,
      CRANE,
      lead - behind,
      z + 0.55 + side,
      2.5 + (k % 2) * 0.12 + rng.range(-0.03, 0.03),
      rng.range(-0.08, 0.08),
      0.86,
      [0.42, 0.05, 0.3, -0.1, 0.22][k]!,
      { pitch: 0.03 },
    ),
  );
}
