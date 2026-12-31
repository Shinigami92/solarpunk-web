import { paint } from '../../architecture/elements.ts';
import { houseplant, shelves } from '../furniture.ts';
import { houseNumber } from '../houses.ts';
import type { Furnish, Person, Piece, Room, RoomPlan } from '../room.ts';
import { foldedPile, pouf } from './home-cloth.ts';
import { paperLamp } from './home-kitchen.ts';
import { arcLamp, bench, roundRug, roundTable, sitting } from './home-seats.ts';
import { mix, shade } from './home-things.ts';
import { shine } from './seeds-nursery.ts';
import { armchair } from './herbs-seats.ts';
import { tent } from './home-family.ts';
import { sewing } from './workshop-places.ts';
import { stool } from './workshop-things.ts';
import { dye, roundRail, scarfFan, scarfLadder, scarfLine } from './swap-clothes.ts';
import { coatOfSeven, weddingDress } from './swap-coat.ts';
import { hatTree, tallMirror } from './swap-fitting.ts';
import { chequers, colourShelf } from './swap-goods.ts';
import { bikePair, bikePiano, bookBath, umbrellas } from './swap-ride.ts';
import { bagHooks, cabin, giftTable, pocketWall, shoeShelf } from './swap-small.ts';
import {
  exchangeBoard,
  leftOver,
  lendWall,
  shoeSteps,
  skatesAndPot,
  tradeCounter,
} from './swap-trade.ts';

const HALF_PI = Math.PI / 2;

/** Where things change their owners. */
export const swap: Furnish = (room) => (houseNumber(room.lot) === 1 ? things(room) : clothes(room));

/**
 * At the towers: clothes. Round rails stand like flowers on a pale floor, and behind them the
 * coat with seven owners stands in front of a fan of scarves.
 */
function clothes(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const windows = room.windows.toSorted((a, b) => a.z - b.z);
  const [right, middle, left] = [windows[0]!, windows[1]!, windows.at(-1)!];

  // What you see first
  const [cx, cz] = [x0 + 1.05, door.z + 0.1];
  add(scarfFan(x0, 1.18, cz, 0), coatOfSeven(cx, cz, 0.12));
  add(
    roundRug(cx + 0.5, cz, 1.75, [
      dye(0.02),
      [0.95, 0.84, 0.66],
      dye(0.2),
      [0.95, 0.84, 0.66],
      dye(0.58),
    ]),
  );

  // Lines of scarves from wall to wall, for those who look up
  for (const [k, x] of [2.6, 4.9, 7.2].entries())
    add(scarfLine(x0 + x, room.height - 0.12, z0 + 0.02, z1 - 0.02, 34 - k));
  add(
    roundRail(x0 + 5.6, -4.35, 5.1),
    roundRail(x0 + 4.9, 0.6, 0.3),
    roundRail(x0 + 3.1, 2.85, 2.1, 20, 0.1),
    roundRail(x0 + 5.7, 3.7, 4.2),
  );
  add(paperLamp(room.height, x0 + 4.9, 0.6, 2.3, 0.26, [1, 0.7, 0.42], 2.2));
  add(paperLamp(room.height, x0 + 3.1, 2.85, 2.36, 0.22, [0.96, 0.46, 0.56], 1.9));
  add(paperLamp(room.height, x0 + 5.7, 3.7, 2.24, 0.3, [0.5, 0.86, 0.9], 2));

  // Right: the mirror, the hats, and the dress that wants to dance again
  add(weddingDress(x0 + 3.6, z0 + 1.0, HALF_PI - 0.3));
  add(tallMirror(x0 + 4.9, z0 + 0.42, HALF_PI));
  add(hatTree(x0 + 7.3, z0 + 0.75, 0.4));
  add(scarfLadder(x0 + 1.4, z0, HALF_PI));
  add(paperLamp(room.height, x0 + 5.6, -4.35, 2.26, 0.26, [1, 0.86, 0.5], 2.1));
  add(bench(x1 - 0.42, right.z, 0, 0.95, [0.7, 0.42, 0.3], [dye(0.9), dye(0.3), dye(0.6)]));

  // Back: blankets, and the cabin in the corner
  add(
    shelves(x0 + 0.21, 2.75, 0, {
      half: 1.75,
      deep: 0.4,
      tall: 2.1,
      levels: [0.1, 0.5, 0.88, 1.26, 1.64],
      fill(d, rng, level, from, to) {
        // Each board has its own part of the rainbow.
        const row = [0.8, 0.6, 0.4, 0.2, 0][[0.1, 0.5, 0.88, 1.26, 1.64].indexOf(level)]!;
        for (const s of [0.27, 0.74]) {
          const count = rng.int(4, 6);
          foldedPile(
            d,
            0.2,
            level,
            from + (to - from) * s,
            [0.16, 0.19],
            Array.from({ length: count }, (_, k) =>
              shade(dye(row + 0.04 * k + (1 - s) * 0.06), 1.3),
            ),
            0.047,
          );
        }
      },
    }),
  );
  add(shine(x0 + 1.5, 2.0, 2.75, 1.5));
  add(cabin(x0, z1, 0));
  add(shine(x0 + 2.4, 2.0, z1 - 1.4, 0.9));

  // Left: letters in pockets, and she mends by the window
  add(pocketWall(x0 + 4.3, 1.55, z1, -HALF_PI));
  add(bench(x0 + 4.3, z1 - 0.26, HALF_PI, 0.95, [0.32, 0.5, 0.5], [dye(0.12), dye(0.72)]));
  add(shine(x0 + 4.3, 2.3, z1 - 1.2, 1.4));
  add(sewing(x1 - 0.42, left.z + 0.25, 1, [0.86, 0.3, 0.3]), stool(x1 - 1.15, left.z + 0.2));
  add(bagHooks(x0 + 7.1, z1, -HALF_PI, 1.1, 0.1), bagHooks(x0 + 6.1, z0, HALF_PI, 0.6, 0.55));
  add(shoeShelf(x1 - 0.2, middle.z, middle.half - 0.05));
  add(roundTable(x0 + 5.5, -1.45, 0.5, { tint: [0.9, 0.8, 0.66] }, giftTable));
  add(roundRug(x0 + 5.5, -1.45, 1.0, [dye(0.5), [0.95, 0.84, 0.66], dye(0.93)]));
  add(pouf(x0 + 3.0, 0.35, dye(0.72)), houseplant(x1 - 0.55, z1 - 0.6, 1.3, [0.86, 0.44, 0.3]));
  add(houseplant(x0 + 0.5, z0 + 0.55, 1.5, [0.2, 0.46, 0.5]));
  add(shine(x1 - 1.5, 2.3, door.z, 1.2));

  const people: Person[] = [
    { x: x0 + 2.55, z: door.z - 0.75, turn: 0.25, does: 'stand', host: true },
    sitting(x1 - 1.15, left.z + 0.2, 0),
    { x: x0 + 4.9, z: z0 + 1.6, turn: -HALF_PI, does: 'stand' },
    { x: x0 + 6.35, z: 2.35, turn: 2.6, does: 'stand' },
    sitting(x1 - 0.42, right.z - 0.45, Math.PI),
  ];

  return {
    finish: {
      wall: paint('plaster', [1.2, 0.8, 0.76], 0.02),
      dado: { paint: paint('plaster', [0.66, 0.2, 0.3], 0.03), height: 0.62 },
      floor: paint('timber', [2.2, 3.2, 3.8], 0.06),
      ceiling: paint('plaster', [1.4, 1.34, 1.24], 0.02),
      beams: false,
      trim: paint('beam', [1.1, 0.92, 0.76], 0.08),
    },
    pieces,
    people,
  };
}

/**
 * At the market: everything else. The whole back wall is a shelf that runs from red to violet, and in
 * front of it stands the piano, still on the bicycle that brought it.
 */
function things(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const windows = room.windows.toSorted((a, b) => a.z - b.z);
  const [right, middle, left] = [windows[0]!, windows[1]!, windows.at(-1)!];

  add(chequers(x0, x1, z0, z1));
  add(colourShelf(x0, 0, 0, 6.6));
  for (const z of [-5.2, -1.9, 1.7, 5]) add(shine(x0 + 1.5, 2.1, z, 1.7));
  add(bikePiano(x0 + 3.3, 0.55, 0));
  add(umbrellas(room, x0 + 3.4, 0.2, 9));

  // Right: tools for everybody
  add(lendWall(x0 + 4.4, z0, HALF_PI));
  add(shine(x0 + 3.2, 2.3, z0 + 1.3, 1.5), shine(x0 + 6.3, 2.3, z0 + 1.3, 1.5));
  add(tradeCounter(x1 - 2.2, right.z + 0.55, 0));

  // Left: the trade of this morning
  add(tent(x0 + 2.4, z1 - 1.25, -0.5));
  add(skatesAndPot(x0 + 4.2, z1 - 0.95, -0.7));
  add(exchangeBoard(x0 + 5.6, 1.55, z1, -HALF_PI));
  add(shine(x0 + 5.6, 2.3, z1 - 1.2, 1.5));
  add(shoeSteps(x1 - 0.32, middle.z, Math.PI, middle.half));
  add(leftOver(x1 - 1.2, 2.5, 0.4));
  add(shine(x1 - 1.5, 2.3, 2.6, 1.2));
  const corner = [dye(0.75), [0.95, 0.88, 0.7], dye(0.02), [0.95, 0.88, 0.7], dye(0.2)] as const;
  add(roundRug(x1 - 1.7, left.z + 1.35, 1.15, corner));
  add(arcLamp(x1 - 2.5, left.z + 2.2, -0.9, [0.93, 0.6, 0.14], 1.8));
  // In front of the piano: a bath full of books, and two bicycles that have never carried one
  add(bookBath(x0 + 3.9, -3.7, 0.35), shine(x0 + 4.2, 2.2, -3.4, 1.2));
  add(bikePair(x0 + 6.6, 1.35, -0.5));
  add(
    armchair(
      x1 - 0.95,
      left.z + 0.7,
      Math.PI - 0.5,
      [0.5, 0.16, 0.12],
      mix(dye(0.3), [1, 1, 1], 0.1),
    ),
  );
  add(armchair(x1 - 1.15, left.z + 2.0, Math.PI + 0.5, [0.1, 0.32, 0.36], dye(0.15)));
  add(houseplant(x1 - 0.45, z1 - 0.5, 1.4, [0.88, 0.62, 0.16]));
  add(shine(x1 - 1.6, 2.3, door.z, 1.2));

  const people: Person[] = [
    { x: x1 - 3.1, z: right.z + 1.1, turn: 0.55, does: 'stand', host: true },
    sitting(x0 + 4.3, 0.55, Math.PI, 0.34),
    { x: x0 + 1.15, z: -3.2, turn: Math.PI, does: 'stand' },
    sitting(x1 - 0.95, left.z + 0.7, Math.PI - 0.5),
  ];

  return {
    finish: {
      wall: paint('plaster', [0.94, 0.76, 0.34], 0.05),
      dado: { paint: paint('plaster', [0.12, 0.26, 0.56], 0.05), height: 1.0 },
      floor: paint('plaster', [0.96, 0.93, 0.84], 0.12),
      ceiling: paint('plaster', [1.2, 1.2, 1.16], 0.03),
      beams: true,
      trim: paint('beam', [0.3, 0.56, 1.15], 0.06),
    },
    pieces,
    people,
  };
}
