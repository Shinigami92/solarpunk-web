import { paint } from '../../architecture/elements.ts';
import type { Vec3 } from '../../surface.ts';
import { hangingPlant, houseplant, rug, sconce, shelves } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import { COATS, curledCat } from './home-cat.ts';
import { armchair, coatRack, foldedPile, pouf } from './home-cloth.ts';
import {
  dishRack,
  hangingCup,
  kitchenRow,
  larder,
  paperLamp,
  utensils,
  wallShelf,
} from './home-kitchen.ts';
import { arcLamp, longTable, roundRug, roundTable, seat, sitting } from './home-seats.ts';
import { globe, household, frames } from './home-shelf.ts';
import {
  CORAL,
  CREAM,
  jigsaw,
  jug,
  LINEN,
  openBook,
  PLUM,
  setting,
  SKY,
  SUN,
  TEAL,
} from './home-things.ts';
import { breadBoard, casserole, fruitBowl, kettle } from './home-food.ts';
import {
  bar,
  barStool,
  layeredWall,
  lendingList,
  longSofa,
  SEAT,
  speakingTubes,
  thenAndNow,
  greenDivider,
} from './home-towers.ts';
import { tiles } from './pottery-things.ts';
import { clay, monstera, trailing } from './seeds-plants.ts';
import { radio } from './workshop-goods.ts';
import { mug } from './workshop-things.ts';
import { wallPots } from './home-walls.ts';

const NIGHT: Vec3 = [0.12, 0.26, 0.34];
const OCHRE: Vec3 = [0.86, 0.56, 0.16];

/** Kaya lives on the ground floor of a tower. In the evening all the upper floors come down to her. */
export function kaya(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const zs = room.windows.map(({ z }) => z).toSorted((a, b) => b - a) as [number, number, number];
  const [corner, middle, kitchen] = zs;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);

  // Every colour that the family ever liked
  add(
    layeredWall(x0, door.z, 1.25),
    longTable(
      x0 + 0.24,
      door.z - 0.1,
      Math.PI / 2,
      [1.1, 0.22],
      { tall: 0.56, tint: [0.9, 0.76, 0.58], legs: NIGHT },
      (d, rng) => {
        radio(d, 0.62, 0, 0, -Math.PI / 2, CORAL);
        clay(d.at(-0.8, 0, 0, 0), 0.1, 0.15, TEAL);
        trailing(d.at(-0.8, 0.13, 0, 0), rng, 0.09, 0.3, undefined, 6);
        globe(d, -0.3, 0, 0, 0.13);
        mug(d, 0.18, 0, 0.05, SUN);
      },
    ),
    sconce(x0, 2.7, door.z - 1.0, 0, 1.2),
    sconce(x0, 2.7, door.z + 1.75, 0, 1.2),
  );

  // Eleven people on one sofa, that is the record.
  const [first, second] = [5, 4];
  const [rx, rz] = [x0 + 2.55, z1 - 2.55];
  add(
    longSofa(
      x0 + 0.02,
      z1 - 0.02,
      [first, second],
      [0.18, 0.42, 0.46],
      [SUN, CORAL, CREAM, PLUM, SKY, OCHRE, LINEN, CORAL, SUN],
    ),
    roundRug(rx, rz, 1.75, [[0.72, 0.36, 0.24], CREAM, OCHRE, CREAM, NIGHT, [0.72, 0.36, 0.24]]),
    roundTable(rx - 0.15, rz + 0.15, 0.62, { tall: 0.38 }, (d, rng) => {
      fruitBowl(d, rng, 0.05, 0, 0.05, 0.16, CREAM, 'pear', 8);
      for (let k = 0; k < 7; k++)
        mug(
          d,
          Math.cos(k * 0.9 + 0.3) * 0.45,
          0,
          Math.sin(k * 0.9 + 0.3) * 0.45,
          [CORAL, SUN, TEAL, PLUM, SKY, CREAM, OCHRE][k] as Vec3,
        );
      jug(d, -0.18, 0, -0.12, 0.8, TEAL);
    }),
    paperLamp(height, rx - 0.55, rz + 0.55, 1.95, 0.34, [1, 0.82, 0.58], 2.4),
    paperLamp(height, rx + 0.35, rz + 0.25, 2.25, 0.22, [1, 0.74, 0.44], 1.1),
    paperLamp(height, rx - 0.1, rz - 0.45, 2.12, 0.17, [1, 0.86, 0.66], 0.9),
    pouf(rx + 1.35, rz - 0.75, SUN),
    pouf(rx + 0.6, rz - 1.45, CORAL),
    // Blankets for guests who miss the last lift
    {
      x: x0 + 0.36,
      z: z1 - 0.95 - first * SEAT - 0.65,
      solid: { hx: 0.3, hz: 0.38, top: 0.5 },
      draw(d) {
        foldedPile(d, 0, 0, 0, [0.27, 0.35], [NIGHT, CORAL, CREAM, SUN, TEAL, PLUM, LINEN, SKY]);
      },
    },
  );

  // A wall of plants, and a table for whoever has not found a place on the sofa
  const [tx, tz] = [x0 + 4.3, door.z + 2.35];
  add(
    greenDivider(x0 + 2.4, door.z - 2.75, Math.PI / 2, 1.5),
    rug(tx - 0.3, tz, 1.7, 1.2, [0.3, 0.46, 0.46]),
    longTable(tx - 0.3, tz, 0, [1.05, 0.46], { tint: [1.0, 0.84, 0.64], legs: NIGHT }, (d, rng) => {
      jigsaw(d, rng, -0.45, 0, 0, 0.1, [12, 9]);
      fruitBowl(d, rng, 0.35, 0, 0.12, 0.14, SUN, 'plum', 9);
      mug(d, 0.05, 0, -0.28, CORAL);
      mug(d, -0.85, 0, 0.26, TEAL);
      openBook(d, 0.74, 0.004, -0.16, 0.4, PLUM);
    }),
    paperLamp(height, tx - 0.3, tz, 1.72, 0.3, [1, 0.82, 0.58], 2.2),
    seat(tx - 0.95, tz - 0.7, Math.PI / 2, 'panel', SUN),
    seat(tx - 0.1, tz - 0.72, Math.PI / 2 - 0.2, 'panel', CORAL),
    seat(tx - 0.8, tz + 0.7, -Math.PI / 2, 'panel', TEAL),
    seat(tx + 0.05, tz + 0.72, -Math.PI / 2 + 0.15, 'panel', CREAM),
    ...frames(x0, z1 - 3.0, 0, [
      [-0.9, 1.72, 0.5, 0.38],
      [-0.3, 1.9, 0.36, 0.46],
      [-0.28, 1.4, 0.3, 0.24],
      [0.22, 1.66, 0.42, 0.32],
      [0.78, 1.86, 0.34, 0.44],
      [0.8, 1.36, 0.4, 0.26],
      [1.36, 1.68, 0.5, 0.36],
    ]),
    ...frames(x0 + 2.4, z1, -Math.PI / 2, [
      [-0.9, 1.7, 0.42, 0.52],
      [-0.34, 1.86, 0.44, 0.32],
      [-0.32, 1.46, 0.3, 0.22],
      [0.2, 1.68, 0.4, 0.5],
      [0.74, 1.8, 0.44, 0.34],
    ]),
  );

  // The plants get the reading lamp, and the book is read in the dark.
  add(
    houseplant(x1 - 0.55, z1 - 0.5, 1.6, CORAL),
    houseplant(x1 - 1.35, z1 - 0.42, 1.1, SUN),
    wallPots(x1 - 2.75, z1, -Math.PI / 2, [
      [-0.62, 1.9, 0.75, CREAM],
      [-0.2, 1.45, 0.6, TEAL],
      [0.22, 2.05, 0.95, CORAL],
      [0.64, 1.6, 0.55, SUN],
    ]),
    {
      x: x1 - 0.5,
      z: corner + 0.1,
      solid: { hx: 0.2, hz: 0.2, top: 0.9 },
      draw(d, rng) {
        clay(d, 0.19, 0.3, CREAM);
        monstera(d.at(0, 0.27, 0, 0), rng, 1.05);
      },
    },
    {
      x: x1 - 0.34,
      z: corner - 0.62,
      solid: { hx: 0.15, hz: 0.15, top: 0.6 },
      draw(d, rng) {
        clay(d, 0.14, 0.22, TEAL);
        trailing(d.at(0, 0.2, 0, 0), rng, 0.13, 0.2, undefined, 8);
      },
    },
    arcLamp(x1 - 1.15, corner - 0.55, 0.75, CORAL, 2.5, 0.75),
    armchair(x1 - 1.85, corner - 0.9, 0.5 + Math.PI, {
      tint: [0.72, 0.36, 0.22],
      cushions: [CREAM],
      extra: (d) => openBook(d, 0.16, 0.46, 0.02, Math.PI, NIGHT),
    }),
    hangingPlant(room, x1 - 0.5, corner - 1.1, 2.1, SUN),
    hangingPlant(room, x1 - 0.42, corner + 0.95, 2.2, TEAL),
    speakingTubes(x1, (corner + middle) / 2, Math.PI, height),
  );

  // The list, and what the neighbours lend each other
  add(
    lendingList(x1, middle - 1.27 - 0.62, Math.PI),
    sconce(x1, 2.35, middle - 1.89, Math.PI, 1.3),
  );
  add(
    coatRack(x1, door.z - 1.42, Math.PI, {
      half: 0.4,
      high: 1.7,
      coats: [
        [0.2, 1, OCHRE],
        [-0.18, 0.95, TEAL],
      ],
      boots: [
        [0.2, 1, [0.3, 0.16, 0.1]],
        [-0.1, 0.9, CORAL],
      ],
    }),
  );

  // Kitchen with a bar, along the side wall
  const cook = x0 + 2.75;
  add(
    kitchenRow(
      cook,
      z0,
      Math.PI / 2,
      ['door', 'drawers', 'oven', 'door', 'sink', 'drawers', 'curtain'],
      { front: NIGHT, other: [0.16, 0.32, 0.4], top: 'wood', curtain: OCHRE, oven: CREAM },
      (d, rng) => {
        kettle(d, 0.22, 0.008, 0.76, 2.4, SUN);
        casserole(d, 0.44, 0.008, 0.48, 0.13, 0.16, CORAL);
        breadBoard(d, rng, 0.34, 0, 1.3, 0.1);
        dishRack(d, rng, 0.28, 0, -1.35);
        jug(d, 0.2, 0, -0.2, 1, CREAM, 1.1);
      },
    ),
    tiles(
      cook,
      z0,
      Math.PI / 2,
      2.17,
      [0.92, 1.42],
      0.125,
      (i, j) => ([CREAM, [0.9, 0.7, 0.36], CREAM, [0.4, 0.62, 0.62]] as const)[(i + j * 2) % 4]!,
    ),
    wallShelf(
      cook + 0.5,
      1.74,
      z0,
      Math.PI / 2,
      1.4,
      0.25,
      larder(1.4, [
        [0.86, 0.62, 0.2],
        [0.62, 0.2, 0.1],
        [0.4, 0.46, 0.18],
        [0.36, 0.2, 0.12],
      ]),
      (o, _b, k) => hangingCup(o, [CORAL, SUN, TEAL, CREAM, PLUM][k % 5]!),
    ),
    utensils(cook - 1.35, 1.74, z0, Math.PI / 2, 0.36, CORAL),
    bar(cook + 0.25, z0 + 2.15, Math.PI / 2, 1.35, [0.2, 0.42, 0.46], (d, rng) => {
      setting(d, 0.02, 0, 0.72, Math.PI, {
        plate: CREAM,
        bowl: CORAL,
        food: [0.4, 0.56, 0.2],
        cup: SUN,
      });
      setting(d, 0.02, 0, 0.05, Math.PI, { plate: SUN, cup: TEAL });
      fruitBowl(d, rng, -0.04, 0, -0.75, 0.15, TEAL, 'orange', 9);
      mug(d, 0.1, 0, -0.4, PLUM);
    }),
    barStool(cook - 0.5, z0 + 2.72, CORAL),
    barStool(cook + 0.2, z0 + 2.74, SUN),
    barStool(cook + 0.9, z0 + 2.72, TEAL),
    paperLamp(height, cook - 0.45, z0 + 2.15, 1.95, 0.2, [1, 0.8, 0.52], 1.6),
    paperLamp(height, cook + 0.95, z0 + 2.15, 1.95, 0.2, [1, 0.8, 0.52], 1.6),
  );

  // What it looked like here once, and what grows here now
  add(
    thenAndNow(x0, 1.62, z0 + 2.3, 0),
    shelves(x1 - 0.75, z0 + 0.18, Math.PI / 2, {
      half: 0.55,
      deep: 0.32,
      tall: 1.95,
      levels: [0.06, 0.46, 0.84, 1.2, 1.56],
      fill: household(['baskets', 'books', 'mixed', 'jugs', 'plant'], 0.32),
    }),
    rug(x1 - 1.6, kitchen + 0.1, 1.05, 1.35, [0.62, 0.3, 0.22]),
    roundTable(x1 - 1.0, kitchen + 0.05, 0.45, {}, (d, rng) => {
      setting(d, 0, 0, 0.24, -Math.PI / 2, { plate: SKY, bowl: CREAM, cup: CORAL });
      fruitBowl(d, rng, 0, 0, -0.1, 0.11, SUN, 'lemon', 5);
    }),
    {
      x: x1 - 0.2,
      z: kitchen - 0.7,
      y: 0.336,
      draw: (d) => curledCat(d, 0, 0, 0, 0.8, COATS.grey),
    },
  );

  return {
    finish: {
      wall: paint('plaster', [1.12, 0.88, 0.56], 0.1),
      floor: paint('beam', [1.12, 1.2, 1.2], 0.1),
      ceiling: paint('ceramic', [1.35, 1.35, 1.3], 0.03),
      beams: false,
      trim: paint('beam', [1.0, 0.86, 0.68], 0.1),
    },
    pieces,
    people: [
      { x: x1 - 1.55, z: middle - 0.95, turn: -0.2, does: 'stand', host: true },
      sitting(x0 + 0.55, z1 - 0.92 - 1.5 * SEAT, 0),
      sitting(x0 + 0.55, z1 - 0.92 - 2.6 * SEAT, 0),
      sitting(x0 + 0.92 + 1.4 * SEAT, z1 - 0.55, -Math.PI / 2),
      { x: x0 + 5.0, z: z0 + 2.6, turn: 0.62, does: 'talk' },
      { x: x0 + 5.75, z: z0 + 3.13, turn: 0.62 + Math.PI, does: 'talk' },
    ],
  };
}
