import { paint } from '../../architecture/elements.ts';
import { slab } from '../../street/craft.ts';
import type { Vec3 } from '../../surface.ts';
import { hangingPlant, houseplant, sconce } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import { COATS, restingCat } from './home-cat.ts';
import { armchair, coatRack, couch } from './home-cloth.ts';
import {
  coldBox,
  dishRack,
  dresser,
  hangingCup,
  kitchenRow,
  larder,
  utensils,
  wallShelf,
} from './home-kitchen.ts';
import {
  accordion,
  menu,
  oilCan,
  pastaRack,
  plaits,
  quilt,
  sewingBasket,
  tramShelf,
  workBlock,
  handCart,
} from './home-market.ts';
import { arcLamp, longTable, roundRug, seat, sitting } from './home-seats.ts';
import type { Chair } from './home-seats.ts';
import { crateOf, frames } from './home-shelf.ts';
import { bowl, rollingPin } from './bakery-things.ts';
import {
  candle,
  cloth,
  CORAL,
  CREAM,
  flat,
  cutlery,
  matt,
  turned,
  jug,
  PLUM,
  setting,
  SKY,
  SUN,
  TEAL,
  wallClock,
} from './home-things.ts';
import { breadBoard, casserole, fruit, fruitBowl } from './home-food.ts';
import { djembe, noteStand, tambourine } from './music-things.ts';
import { guitar } from './music-plucked.ts';
import { tiles } from './pottery-things.ts';
import { herb, tomato } from './seeds-crops.ts';
import { clay } from './seeds-plants.ts';
import { lamp, posed, stoolAt, UP } from './workshop-things.ts';

const WINE: Vec3 = [0.5, 0.14, 0.13];
const OLIVE: Vec3 = [0.44, 0.48, 0.22];

/** Rosa cooks for fourteen, twenty steps from the best tomatoes of the city. */
export function rosa(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door } = room;
  const [corner, middle, far] = room.windows.map(({ z }) => z).toSorted((a, b) => b - a) as [
    number,
    number,
    number,
  ];
  const sill = room.windows[0]!.low + 0.036;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);

  // The table is always laid. Two tables, to be exact, which nobody has ever pulled apart.
  const [tx, tz] = [x1 - 3.05, 3.2];
  const chairs: readonly (readonly [Chair, Vec3 | undefined, Vec3 | undefined])[] = [
    ['spindle', CORAL, undefined],
    ['ladder', undefined, SUN],
    ['panel', TEAL, undefined],
    ['cross', undefined, SKY],
    ['spindle', undefined, CORAL],
    ['ladder', CREAM, TEAL],
    ['panel', SUN, undefined],
    ['spindle', SKY, undefined],
    ['cross', WINE, undefined],
    ['ladder', undefined, PLUM],
    ['panel', undefined, CREAM],
    ['spindle', OLIVE, SUN],
  ];
  const plates: readonly Vec3[] = [CREAM, SUN, SKY, CORAL, TEAL, CREAM, PLUM, SUN];
  const foods: readonly (Vec3 | undefined)[] = [
    [0.72, 0.16, 0.06],
    [0.84, 0.62, 0.2],
    undefined,
    [0.36, 0.5, 0.16],
  ];
  for (const [n, s] of [-1, 1].entries())
    add(
      longTable(
        tx,
        tz + s * 1.36,
        Math.PI / 2,
        [1.35, 0.48],
        { trestle: n === 0, tint: n ? [1.02, 0.8, 0.58] : undefined, legs: n ? WINE : undefined },
        (d, rng) => {
          // Runner along the middle of both tables
          cloth(d, [0.88, 0.8, 0.62], true);
          slab(d, 0, 0, 0, 1.35, 0.004, 0.13, 0, flat);
          for (let k = 0; k < 3; k++)
            for (const [m, way] of [-1, 1].entries()) {
              const i = n * 6 + k * 2 + m;
              setting(d, (k - 1) * 0.9, 0, way * 0.29, (-way * Math.PI) / 2, {
                plate: plates[i % 8]!,
                bowl: i % 3 ? undefined : plates[(i + 3) % 8]!,
                food: foods[i % 4],
                cup: plates[(i * 3 + 1) % 8]!,
                napkin: i % 2 ? CORAL : OLIVE,
              });
            }
          if (n) {
            casserole(d, -0.42, 0.004, 0, 0.17, 0.14, WINE, [0.76, 0.2, 0.07]);
            candle(d, 0.08, 0.004, 0, 0.17);
            fruitBowl(d, rng, 0.62, 0.004, 0, 0.16, TEAL, 'orange', 10);
            jug(d, 1.02, 0.004, 0.02, 1, SKY, 1.1);
          } else {
            breadBoard(d, rng, 0.42, 0.004, 0.02, 1.5);
            candle(d, -0.02, 0.004, 0, 0.12);
            fruitBowl(d, rng, -0.5, 0.004, 0, 0.17, CREAM, 'tomato', 12);
            jug(d, -0.98, 0.004, 0.0, 2, CORAL, 1.1);
          }
        },
      ),
    );
  for (let k = 0; k < 6; k++)
    for (const [m, way] of [-1, 1].entries()) {
      const [kind, tint, cushion] = chairs[k * 2 + m]!;
      const b = tz + (k < 3 ? -1.36 : 1.36) + ((k % 3) - 1) * 0.9;
      add(
        seat(
          tx + way * (0.68 + ((k * 7 + m * 3) % 5) * 0.02),
          b,
          way > 0 ? Math.PI : 0,
          kind,
          tint,
          cushion,
        ),
      );
    }
  add(
    seat(tx, tz - 3.0, Math.PI / 2, 'spindle', undefined, WINE),
    seat(tx, tz + 3.0, -Math.PI / 2, 'ladder', WINE, SUN),
    lamp(room, tx, tz - 1.85, 1.95, WINE, 2.2, 0.25),
    lamp(room, tx, tz, 1.95, WINE, 2.2, 0.25),
    lamp(room, tx, tz + 1.85, 1.95, WINE, 2.2, 0.25),
  );

  // Two stoves, because fourteen is the least
  const cook = 2.65;
  add(
    kitchenRow(
      x0,
      cook,
      0,
      ['drawers', 'door', 'oven', 'drawers', 'sink', 'curtain', 'oven', 'door', 'drawers'],
      { front: OLIVE, other: [0.5, 0.54, 0.28], top: 'wood', curtain: CORAL, oven: CREAM },
      (d, rng) => {
        casserole(d, 0.38, 0.008, 1.24, 0.21, 0.32, [0.62, 0.64, 0.66], [0.76, 0.2, 0.07]);
        casserole(d, 0.36, 0.008, -1.18, 0.17, 0.2, CORAL, [0.84, 0.62, 0.2]);
        casserole(d, 0.4, 0.008, -1.42, 0.08, 0.1, SUN);
        dishRack(d, rng, 0.27, 0, 0.42);
        breadBoard(d, rng, 0.36, 0, 2.1, 0.2);
        fruitBowl(d, rng, 0.3, 0, -2.3, 0.17, TEAL, 'lemon', 9);
        pastaRack(d, rng, 0.32, 0, -1.85, 0.4);
        jug(d, 0.18, 0, 1.72, 1, CREAM, 1.2);
      },
    ),
    tiles(x0, cook, 0, 2.79, [0.92, 1.42], 0.125, (i, j) =>
      (i + j) % 2 ? CREAM : (i * 3 + j) % 5 === 0 ? SUN : [0.74, 0.34, 0.2],
    ),
    wallShelf(
      x0,
      1.76,
      cook + 1.45,
      0,
      1.2,
      0.26,
      larder(1.2, [
        [0.76, 0.16, 0.06],
        [0.8, 0.3, 0.1],
        [0.4, 0.46, 0.18],
        [0.86, 0.66, 0.2],
      ]),
      (o, _b, k) => hangingCup(o, plates[k % 8]!),
      0.26,
    ),
    wallShelf(
      x0,
      1.76,
      cook - 1.75,
      0,
      0.95,
      0.26,
      larder(0.95, [
        [0.86, 0.66, 0.2],
        [0.76, 0.16, 0.06],
        [0.36, 0.2, 0.12],
      ]),
    ),
    utensils(x0, 1.8, cook - 0.32, 0, 0.4, WINE),
    lamp(room, x0 + 0.95, cook + 1.2, 2.15, OLIVE, 2),
    lamp(room, x0 + 0.95, cook - 1.25, 2.15, OLIVE, 2),
    { x: x0, y: 2.22, z: cook - 1.75, draw: (d, rng) => plaits(d, rng, 0, 0.8, 5) },
    { x: x0, y: 2.22, z: cook + 1.45, draw: (d, rng) => plaits(d, rng, 0, 0.9, 5) },
    coldBox(x0, cook + 2.79 + 0.36, 0, SUN),
    dresser(x0, z1 - 0.76, 0, 0.72, WINE, CREAM, [SUN, CORAL, TEAL, CREAM, SKY]),
    menu(x0 + 0.95, 1.7, z1, -Math.PI / 2),
    crates(x0 + 2.0, z1 - 0.32),
  );

  add(
    workBlock(x0 + 2.15, cook + 0.1, 0, 0.95, WINE, (d, rng) => {
      crateOf(d, rng, 0.02, 0, 0.62, 0.05, 'tomato', [0.17, 0.24]);
      matt(d, [0.93, 0.82, 0.6]);
      turned(
        d,
        -0.02,
        0,
        -0.08,
        [
          [0.13, 0],
          [0.14, 0.03],
          [0.1, 0.07],
          [0, 0.085],
        ],
        14,
      );
      rollingPin(d, 0.2, 0, -0.1, Math.PI / 2 + 0.2);
      bowl(d, 0.02, 0, -0.55, 0.16, SUN);
      for (let k = 0; k < 6; k++)
        fruit(
          d,
          rng,
          0.02 + Math.cos(k * 2.4) * 0.07,
          0.055,
          -0.55 + Math.sin(k * 2.4) * 0.07,
          0.036,
          'tomato',
        );
      cutlery(d, 0.2, 0, 0.26, 1.2, 'knife', 1.3);
    }),
    handCart(x0 + 0.95, z0 + 3.35, -0.5),
    ...frames(x0, z0 + 2.5, 0, [
      [-1.1, 1.62, 0.5, 0.38],
      [-0.5, 1.86, 0.36, 0.44],
      [-0.5, 1.36, 0.36, 0.26],
      [0.04, 1.62, 0.44, 0.56],
      [0.62, 1.82, 0.46, 0.34],
      [0.6, 1.4, 0.32, 0.26],
      [1.12, 1.66, 0.34, 0.42],
    ]),
    ...frames(x0 + 3.4, z1, -Math.PI / 2, [
      [-1.0, 1.7, 0.6, 0.44],
      [-0.36, 1.86, 0.36, 0.44],
      [-0.36, 1.38, 0.4, 0.28],
      [0.22, 1.62, 0.5, 0.6],
      [0.88, 1.74, 0.5, 0.36],
      [1.5, 1.66, 0.4, 0.5],
    ]),
    sconce(x0 + 3.5, 2.35, z1, -Math.PI / 2, 1.3),
  );

  // Your square is still missing.
  add(
    quilt(x0, door.z - 0.85, 0, 1.12, [0.72, 2.24], [6, 4], [3, 1]),
    sconce(x0, 2.0, door.z - 2.35, 0, 1.4),
    sewingBasket(x0 + 0.36, door.z - 1.55),
    wallClock(x0 + 0.004, 2.72, cook, 0, 0.17, WINE, [6, 0]),
    tramShelf(room, 2.52, [door.z + 0.5, x1 - 0.4]),
  );

  // When the light goes, everybody sings here.
  const [sx, sz] = [x0 + 3.4, z0 + 2.1];
  add(
    roundRug(sx, sz + 0.05, 1.5, [WINE, CREAM, SUN, WINE, [0.86, 0.6, 0.36]]),
    couch(sx, z0 + 0.48, Math.PI / 2, 1.12, {
      tint: [0.72, 0.34, 0.2],
      cushions: [SUN, CREAM, OLIVE, SKY],
    }),
    armchair(sx - 1.75, sz - 0.35, 0.35, { tint: OLIVE, cushions: [CORAL] }),
    arcLamp(sx - 1.55, z0 + 0.5, 0.65, SUN, 2.5, 0.85),
    {
      x: sx + 1.45,
      z: sz + 0.35,
      turn: Math.PI + 0.3,
      solid: { hx: 0.17, hz: 0.17, top: 0.46, walkable: true },
      draw: (d) => stoolAt(d, 0, 0, 0.46, CORAL),
    },
    {
      x: sx + 0.35,
      z: sz + 1.3,
      solid: { hx: 0.17, hz: 0.17, top: 0.46, walkable: true },
      draw: (d) => stoolAt(d, 0, 0, 0.46, TEAL),
    },
    {
      x: sx + 1.05,
      z: sz - 0.45,
      solid: { hx: 0.18, hz: 0.18, top: 0.6 },
      draw: (d) => djembe(d, 0, 0, 0.92, CORAL),
    },
    {
      x: sx - 0.65,
      z: sz + 1.35,
      turn: -Math.PI / 2 + 0.2,
      solid: { hx: 0.2, hz: 0.24, top: 1.2 },
      draw: (d) => noteStand(d, WINE),
    },
    {
      x: sx + 1.72,
      z: z0 + 0.4,
      turn: Math.PI / 2,
      solid: { hx: 0.1, hz: 0.22, top: 0.35 },
      draw: (d) => accordion(d, CORAL),
    },
    {
      x: sx,
      y: 0,
      z: z0,
      turn: Math.PI / 2,
      draw(d) {
        tambourine(d, 1.92, 0.95, 0.14, SUN);
        tambourine(d, 1.72, 0.66, 0.11, TEAL);
      },
    },
    {
      x: sx - 0.5,
      y: 1.98,
      z: z0,
      turn: Math.PI / 2,
      draw: (d) =>
        posed(
          d,
          [0.03, -0.72, 0],
          [1, 0, 0],
          UP,
          (own) => guitar(own, { top: [0.86, 0.6, 0.3], sides: [0.5, 0.22, 0.1], strings: 6 }),
          0.5,
        ),
    },
  );

  // Windows to the market
  const pots = (z: number, count: number): Piece => ({
    x: x1,
    y: sill,
    z,
    draw(d, rng) {
      for (let k = 0; k < count; k++) {
        const o = d.at(-0.03, 0, (k - (count - 1) / 2) * 0.33, 0);
        clay(o, 0.075, 0.12, [undefined, SUN, CORAL][k % 3]);
        herb(
          o.at(0, 0.11, 0, 0),
          rng,
          rng.range(0.18, 0.3),
          k % 2 ? [0.2, 0.46, 0.15] : [0.32, 0.46, 0.24],
          7,
        );
      }
    },
  });
  const vine = (x: number, z: number, tall: number): Piece => ({
    x,
    z,
    solid: { hx: 0.16, hz: 0.16, top: 0.5 },
    draw(d, rng) {
      clay(d, 0.16, 0.26);
      tomato(d.at(0, 0.24, 0, 0), rng, tall);
    },
  });
  add(
    pots(middle, 5),
    vine(x1 - 0.34, corner - 0.75, 1.25),
    vine(x1 - 0.3, corner - 0.2, 1.05),
    vine(x1 - 0.36, corner + 0.4, 1.3),
    houseplant(x1 - 0.5, z0 + 0.5, 1.4, WINE),
    {
      x: x1 - 0.02,
      y: sill,
      z: far + 0.35,
      turn: Math.PI / 2,
      draw: (d) => restingCat(d, 0, 0, 0, 0, COATS.ginger),
    },
    hangingPlant(room, x1 - 0.4, middle - 1.55, 2.15, SUN),
    coatRack(x1, door.z - 1.42, Math.PI, {
      half: 0.4,
      high: 1.7,
      coats: [
        [0.2, 1, WINE],
        [-0.18, 0.95, SUN],
      ],
      boots: [
        [0.2, 0.95, [0.3, 0.16, 0.1]],
        [-0.12, 0.95, WINE],
      ],
    }),
    { x: x1, y: 1.36, z: door.z + 1.05, turn: Math.PI, draw: oilCan },
  );

  return {
    finish: {
      wall: paint('plaster', [1.18, 0.9, 0.66], 0.12),
      dado: { paint: paint('plaster', [0.62, 0.2, 0.14], 0.12), height: 0.72 },
      floor: paint('terracotta', [1.1, 0.96, 0.72], 0.1),
      ceiling: paint('plaster', [1.5, 1.46, 1.36], 0.02),
      beams: true,
      trim: paint('beam', [0.8, 0.62, 0.46], 0.14),
    },
    pieces,
    people: [
      { x: x0 + 1.5, z: door.z + 1.6, turn: -0.35, does: 'stand', host: true },
      sitting(tx - 0.72, tz - 1.36, 0),
      sitting(tx + 0.72, tz - 0.46, Math.PI),
      sitting(tx - 0.72, tz + 1.36, 0),
      sitting(sx + 0.35, z0 + 0.56, Math.PI / 2),
      sitting(sx + 1.45, sz + 0.35, Math.PI + 0.3),
    ],
  };
}

/** What the market gave this morning */
const crates = (x: number, z: number): Piece => ({
  x,
  z,
  solid: { hx: 0.92, hz: 0.24, top: 0.36 },
  draw(d, rng) {
    crateOf(d, rng, -0.62, 0, 0, Math.PI / 2, 'tomato', [0.2, 0.27]);
    crateOf(d, rng, -0.02, 0, 0.01, Math.PI / 2, 'tomato', [0.2, 0.27]);
    crateOf(d, rng, 0.6, 0, 0, Math.PI / 2 + 0.1, 'plum', [0.2, 0.27]);
  },
});
