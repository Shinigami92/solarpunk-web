import { paint, tint } from '../../architecture/elements.ts';
import { rope, slab } from '../../street/craft.ts';
import { sack } from '../../street/goods.ts';
import { wood } from '../../street/kinds.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import {
  board,
  hangingPlant,
  houseplant,
  pendant,
  sconce,
  shelves,
  wallBench,
  writing,
} from '../furniture.ts';
import { houseNumber } from '../houses.ts';
import type { Furnish, Person, Piece, Room, RoomPlan } from '../room.ts';
import { CORAL, PLUM, SKY, SUN, TEAL } from './bakery-things.ts';
import {
  crockery,
  foldedChairs,
  landing,
  peeling,
  roofHerbs,
  shoal,
  stoneTable,
  waterPlace,
  windowLight,
  woodStore,
} from './kitchen-canal.ts';
import { braid, harvest, herbPot, type Herb, type Veg } from './kitchen-harvest.ts';
import { BLUE, CHALK, hearth, PALE, waveTiles } from './kitchen-hearth.ts';
import { boatBench, boatShelf, jettyTable, oarLamp, tileWater } from './kitchen-jetty.ts';
import { aprons, pantry, plateWall, washUp, worktop } from './kitchen-market.ts';
import { stoveIsland } from './kitchen-stove.ts';
import {
  awning,
  bench,
  bulbs,
  longTable,
  marketCart,
  prepTable,
  rota,
  spoonSun,
} from './kitchen-tables.ts';
import { FLAT, WARM } from './kitchen-things.ts';
import { guitarStand } from './music-places.ts';
import { stool, tiles } from './pottery-things.ts';
import { shine } from './seeds-nursery.ts';

const HALF_PI = Math.PI / 2;

/** A shared kitchen, where the quarter cooks and eats together. */
export const kitchen: Furnish = (room) =>
  houseNumber(room.lot) === 1 ? canal(room) : market(room);

/**
 * At the market. A large stove below a hood of copper faces the door. On one side people prepare
 * what the stalls didn't sell, on the other one they eat below striped cloths, and wash up.
 */
function market(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const axis = door.z - 0.25;
  const stove = x0 + 3.15;

  // Fire, pots and everything the cook needs behind them
  add(stoveIsland(room, stove, axis));
  add(shine(stove + 1.05, 0.45, axis - 0.9, 1.1), shine(stove + 2, 2.3, axis, 1.5));
  add(worktop(x0, axis - 0.05, 2.55));
  add(
    tiles(x0 + 0.002, axis - 0.05, 0, 2.55, [0.9, 1.5], 0.15, (i, j) =>
      (i + j) % 2 ? WARM : j === 1 && i % 4 === 1 ? CORAL : j === 2 ? SUN : [0.36, 0.62, 0.58],
    ),
  );
  add(sconce(x0 + 0.02, 1.62, axis + 2.75, 0, 1.2), sconce(x0 + 0.02, 1.62, axis - 2.85, 0, 1.2));
  add(shine(x0 + 1.1, 2.3, axis, 1));

  // The pantry in the corner
  const store = (z0 + axis - 2.9) / 2 + 0.05;
  add(
    shelves(x0 + 0.165, store, 0, {
      half: 1.2,
      deep: 0.32,
      tall: 2.2,
      levels: [0.06, 0.58, 1.02, 1.45, 1.86],
      fill: pantry,
    }),
  );
  for (const [k, [dx, dz, content]] of (
    [
      [0.7, 0.42, [0.7, 0.5, 0.3]],
      [1.2, 0.36, [0.86, 0.62, 0.3]],
    ] as const
  ).entries())
    add({
      x: x0 + dx,
      z: z0 + dz,
      solid: { hx: 0.2, hz: 0.2, top: 0.5 },
      draw: (d, own) => sack(d, own, 0, 0, 0, 0.21, 0.52 - k * 0.05, content),
    });

  // What the stalls gave, and the table on which it gets small
  const right = room.windows.toSorted((a, b) => a.z - b.z)[0]!;
  add(stands(x1, right.z, Math.PI, 1.42));
  add(
    windowHerbs(room, x1 - 0.3, right.z, 1.15, ['thyme', 'basil', 'chives', 'rosemary', 'thyme']),
  );
  const table = x1 - 3;
  const bend = right.z - 0.02;
  add(prepTable(table, bend, 0, 1.42));
  add(pendant(room, table, bend + 0.35, 1.98, TEAL, 2.4), shine(table, 1.9, bend - 0.7, 1.4));
  // What the market didn't sell comes on the cart that sold it.
  add(marketCart(x1 - 2.5, z0 + 4.55, 0.08));
  add(rota(x0 + 3.4, 1.66, z0, HALF_PI));
  for (const k of [-1.6, 1.6]) add(sconce(x0 + 3.4 + k, 1.75, z0, HALF_PI, 1.1));
  add(aprons(x0 + 6.6, z0, HALF_PI, 1.3, [CORAL, SUN, TEAL, WARM, PLUM, SKY, SUN]));
  add(sconce(x0 + 6.6, 2.2, z0, HALF_PI, 1));
  for (const [k, kind] of (['garlic', 'chilli', 'onion'] as const).entries())
    add({
      x: x1 - 0.06,
      y: 2.3,
      z: right.z + 1.75 + k * 0.17,
      turn: Math.PI,
      draw: (d, own) => braid(d, own, kind, 0.62),
    });

  // Two tables, below cloths like those of the market
  const [first, second] = [door.z + 3.35, door.z + 5.75];
  const along = x1 - 3.35;
  for (const [z, hues] of [
    [first, [CORAL, TEAL]],
    [second, [SUN, PLUM]],
  ] as const) {
    add(longTable(along, z, HALF_PI, 2.05, hues[0]));
    for (const way of [-1, 1])
      add(bench(along, z + way * 0.66, HALF_PI, 1.9, hues[way > 0 ? 0 : 1]));
    for (const k of [-1.05, 0.95]) add(pendant(room, along + k, z, 1.78, hues[1], 1.7));
  }
  const beam = (z1 - z0) / 8;
  const cloths = [CORAL, SUN, TEAL, SUN];
  for (let k = 0; k < 3; k++)
    add(awning(along, z0 + beam * (5 + k), room.height - 0.21, 4.6, beam - 0.16, cloths[k]!));
  // Bulbs on a wire, like on the evenings when the market stays open
  for (const k of [0, 1]) add(bulbs(along, z0 + beam * (5.5 + k), room.height - 0.2, 2.5));

  // Who can't cook washes up, and who can't wash up sings.
  add(plateWall(x0, axis + 4.7, 1.72));
  add(shine(x0 + 1.2, 2.1, axis + 4.7, 1.3));
  add(washUp(x0 + 2.75, z1, -HALF_PI, 1.35));
  add(
    tiles(x0 + 2.75, z1, -HALF_PI, 1.35, [0.9, 1.5], 0.15, (i, j) =>
      j === 3 ? SUN : (i * 3 + j) % 5 === 0 ? TEAL : WARM,
    ),
  );
  add(sconce(x0 + 2.75, 2.2, z1, -HALF_PI, 1.3));
  add(guitarStand(x0 + 4.75, z1 - 0.42, -HALF_PI - 0.4, [0.86, 0.5, 0.16]));

  // Soup of the day
  add(
    board(x1 - 0.005, 1.62, door.z + 1.72, Math.PI, 1.05, 0.95, (own) => [
      ...writing(own, -0.42, 0.28, 0.85, 0.1),
      ...[0, 1, 2, 3].flatMap((k) =>
        writing(own, -0.4 + (k % 2) * 0.05, 0.06 - k * 0.12, 0.78, 0.05),
      ),
    ]),
  );
  add(spoonSun(along + 0.35, 1.85, z1, -HALF_PI));
  for (const way of [-1, 1]) add(sconce(along + 0.35 + way * 1.25, 1.95, z1, -HALF_PI, 1.2));

  const people: Person[] = [
    { x: stove - 1.12, z: axis - 0.35, turn: 0, does: 'stand', host: true },
    { x: table - 0.86, z: bend + 0.6, turn: 0, does: 'talk' },
    { x: table + 0.86, z: bend + 0.35, turn: Math.PI, does: 'talk' },
    { x: x0 + 2.4, z: z1 - 0.98, turn: HALF_PI, does: 'stand' },
    { x: along - 0.55, z: first - 0.66, turn: HALF_PI, does: 'sit' },
    { x: along + 0.35, z: first + 0.66, turn: -HALF_PI, does: 'sit' },
  ];

  return {
    finish: {
      wall: paint('plaster', tint('#ffe9bd'), 0.1),
      dado: { paint: paint('plaster', [0.13, 0.4, 0.4], 0.1), height: 0.95 },
      floor: paint('terracotta', [0.86, 0.96, 0.9], 0.1),
      ceiling: paint('plaster', [1.2, 1.14, 1.02], 0.1),
      beams: true,
      trim: paint('beam', [0.88, 0.72, 0.56], 0.12),
    },
    pieces,
    people,
  };
}

/** Two steps of crates below the window. Their backs stand at x = 0. */
export function stands(x: number, z: number, turn: number, half: number): Piece {
  const kinds: readonly (readonly Veg[])[] = [
    ['tomato'],
    ['leek'],
    ['pumpkin'],
    ['courgette', 'potato'],
    ['cabbage'],
    ['carrot', 'aubergine'],
  ];
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: 0.24, z: 0, hx: 0.22, hz: half, top: 0.68 },
      { x: 0.66, z: 0, hx: 0.22, hz: half, top: 0.38 },
    ],
    draw(d, rng) {
      for (const [a, y] of [
        [0.24, 0.42],
        [0.66, 0.12],
      ] as const) {
        wood(d, y);
        slab(d, a, y - 0.03, 0, 0.21, y, half, 0, FLAT);
        for (const b of [-half + 0.05, 0, half - 0.05])
          slab(d, a, 0, b, 0.19, y - 0.03, 0.018, 0, FLAT);
      }
      kinds.forEach((sorts, k) => {
        const back = k < 3;
        const b = -half + (((k % 3) + 0.5) / 3) * half * 2;
        harvest(
          d.at(back ? 0.24 : 0.66, back ? 0.42 : 0.12, b, 0),
          rng,
          0.2,
          half / 3 - 0.012,
          sorts,
          0.2,
        );
      });
    },
  };
}

/** Board on two ropes in front of a window, with herbs that somebody cuts all day. */
function windowHerbs(
  room: Room,
  x: number,
  z: number,
  half: number,
  kinds: readonly Herb[],
): Piece {
  const y = 1.62;
  return {
    x,
    z,
    solid: { hx: 0.1, hz: half, bottom: y - 0.02, top: y + 0.3 },
    draw(d: Draft, rng) {
      wood(d, 0.3);
      slab(d, 0, y - 0.025, 0, 0.1, y, half, 0, { bevel: 0.005 });
      rope(d);
      for (const b of [-half + 0.08, half - 0.08]) {
        for (const a of [-0.08, 0.08])
          d.tube(
            [
              [a, y - 0.02, b],
              [0, y + 0.62, b],
            ],
            0.005,
            4,
          );
        d.tube(
          [
            [0, y + 0.6, b],
            [0, room.height, b],
          ],
          0.006,
          4,
        );
      }
      const glazes: readonly (Vec3 | undefined)[] = [
        undefined,
        SUN,
        undefined,
        TEAL,
        undefined,
        CORAL,
      ];
      kinds.forEach((kind, k) =>
        herbPot(
          d.at(0, y, -half + ((k + 0.5) / kinds.length) * half * 2, k),
          rng,
          kind,
          glazes[k % 6],
          0.078,
        ),
      );
    },
  };
}

/**
 * At the canals. The hearth stands at the back wall like in an old ferry house, and in front of it
 * one long table takes the whole room, with the piles that once held the boats.
 */
export function canal(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const [right, left] = room.windows.toSorted((a, b) => a.z - b.z) as [Window, Window];

  // Hearth, and the stone table where Pilar arranges the lentils
  const fire = -0.45;
  add(hearth(room, x0, fire, 2.05));
  add(shine(x0 + 1.3, 0.5, fire + 0.1, 0.8));
  add(stoneTable(x0 + 2.2, fire + 0.1, 1.15));
  add(roofHerbs(room, x0 + 2.2, fire + 0.1, 1.3));
  add(shine(x0 + 2.4, 2.1, fire, 1.3));
  add(woodStore(x0, z0 + 2.35, 0.95));
  add(sconce(x0 + 0.02, 1.95, z0 + 2.35, 0, 1.2));
  add(boatShelf(x0 + 1.15, z0, HALF_PI, BLUE));

  // The table on its water of tiles
  const [table, middle, half] = [x1 - 4.1, -0.75, 3.55];
  const rows = [0, 1, 2, 3, 4].map((k) => middle - half + 0.16 + (k / 4) * (half * 2 - 0.32));
  add(
    tileWater(
      table,
      middle,
      1.55,
      half + 0.55,
      rows.flatMap((b) => [-0.49, 0.49].map((a) => [a, b - middle] as const)),
    ),
  );
  add(jettyTable(table, middle, half));
  const paints: readonly (readonly [Vec3, Vec3])[] = [
    [[0.5, 0.62, 0.62], BLUE],
    [CORAL, [0.62, 0.62, 0.56]],
    [[0.62, 0.62, 0.56], TEAL],
  ];
  for (const way of [-1, 1])
    for (let k = 0; k < 3; k++)
      add(
        boatBench(
          table + way * 0.84,
          middle + (k - 1) * 2.2,
          0.98,
          paints[(k + (way > 0 ? 1 : 0)) % 3]!,
        ),
      );
  add(
    oarLamp(room, table, middle - 1.75, 2.1, Math.PI),
    oarLamp(room, table, middle + 1.75, 2.1, 0),
  );
  add(shine(x1 - 1.6, 2, door.z, 1.2));

  // Who cooks when, as a shoal of fish
  add(shoal(x0 + 4.1, 1.5, z0, HALF_PI, 1.15));
  for (const way of [-1, 1]) add(sconce(x0 + 4.1 + way * 1.5, 1.85, z0, HALF_PI, 1.1));
  add(wallBench(x0 + 4.1, z0 + 0.27, HALF_PI, 1.3, [0.36, 0.56, 0.66]));
  add(foldedChairs(x1 - 1.5, z0, HALF_PI, [CORAL, SUN, TEAL]));
  add(landing(x1 - 0.02, right.z, 1.2));
  add(hangingPlant(room, x1 - 0.55, right.z - 0.9, 1.9, BLUE));
  add(hangingPlant(room, x1 - 0.5, right.z + 0.95, 2.15, CHALK));

  // Water, and the blue shelf above the basins
  add(waterPlace(x0, z1 - 1.95, 1.1));
  add(sconce(x0 + 0.02, 2.15, z1 - 1.95, 0, 1.1));
  add(washUp(x0 + 3.2, z1, -HALF_PI, 1.35, COOL));
  add({
    x: x0 + 3.2,
    z: z1,
    turn: -HALF_PI,
    draw: (d, rng) => waveTiles(d, rng, 0.004, [-1.35, 1.35], [0.9, 1.5]),
  });
  add(sconce(x0 + 3.2, 2.25, z1, -HALF_PI, 1.2));
  add(
    shelves(x0 + 5.75, z1 - 0.17, -HALF_PI, {
      half: 0.98,
      deep: 0.34,
      tall: 2.3,
      levels: [0.06, 0.46, 0.82, 1.18, 1.54, 1.9],
      fill: crockery,
    }),
  );

  // Peel or stir?
  add(windowLight(x1 - 0.16, left.z, 1.05));
  add(peeling(x1 - 1.35, left.z + 0.1));
  for (const [dx, dz] of [
    [-0.62, -0.32],
    [-0.62, 0.5],
  ] as const)
    add({
      x: x1 + dx,
      z: left.z + dz,
      solid: { hx: 0.17, hz: 0.17, top: 0.46, walkable: true },
      draw: (d) => stool(d, 0, 0, 0.46),
    });
  add(houseplant(x1 - 0.42, z1 - 0.42, 1.1, BLUE));

  const people: Person[] = [
    // Between two of the fires, whose doors stand open
    { x: x0 + 1.32, z: fire - 0.46, turn: 0, does: 'stand', host: true },
    { x: x1 - 0.62, z: left.z - 0.32, turn: Math.PI, does: 'sit' },
    { x: table + 0.84, z: middle - 1.6, turn: Math.PI, does: 'sit' },
    { x: table - 0.84, z: middle - 1.95, turn: 0, does: 'sit' },
    { x: table - 0.84, z: middle + 1.7, turn: 0, does: 'sit' },
    { x: x0 + 2.85, z: z1 - 1, turn: HALF_PI, does: 'stand' },
  ];

  return {
    finish: {
      wall: paint('plaster', [1.06, 1.12, 1.14], 0.06),
      dado: { paint: paint('plaster', [0.12, 0.32, 0.54], 0.08), height: 0.95 },
      floor: paint('paving', [0.92, 0.94, 0.94], 0.15),
      ceiling: paint('plaster', [1.02, 1.16, 1.32], 0.05),
      beams: true,
      trim: paint('beam', [1, 1.18, 1.3], 0.2),
    },
    pieces,
    people,
  };
}

/** How the place for washing up looks here. */
const COOL = { base: [0.6, 0.86, 1.05], stone: [0.84, 0.88, 0.9], cloth: PALE } as const;
type Window = Room['windows'][number];
