import { paint } from '../../architecture/elements.ts';
import { orb, rod, slab } from '../../street/craft.ts';
import { sack } from '../../street/goods.ts';
import { wood } from '../../street/kinds.ts';
import type { Vec3 } from '../../surface.ts';
import { hangingPlant, houseplant, sconce, shelves } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import { bunches } from './bakery-things.ts';
import { COATS, curledCat, restingCat } from './home-cat.ts';
import { coatRack, couch, laundryBasket, patches, patchwork } from './home-cloth.ts';
import { dresser, hangingCup, kitchenRow, larder, wallShelf } from './home-kitchen.ts';
import {
  basketHeap,
  begun,
  floodWall,
  hearth,
  matFrame,
  nest,
  reedLamp,
  reeds,
  roots,
  soaking,
  swallow,
} from './home-marsh.ts';
import { bench, longTable, roundRug, seat, sitting } from './home-seats.ts';
import { household } from './home-shelf.ts';
import { candle, CORAL, CREAM, jug, LINEN, setting, SKY, SUN, TEAL } from './home-things.ts';
import { breadBoard, casserole } from './home-food.ts';
import { frog } from './study-animals.ts';
import { reedmace } from './study-marsh.ts';
import { vessel } from './pottery-things.ts';
import { stoolAt } from './workshop-things.ts';
import { wovenPlates } from './home-walls.ts';

const MOSS: Vec3 = [0.3, 0.42, 0.26];
const CLAY: Vec3 = [0.72, 0.4, 0.24];

/** Wanda lives among the reeds, with a soup for everybody and swallows below the ceiling. */
export function wanda(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const near = Math.max(...room.windows.map(({ z }) => z));
  const far = Math.min(...room.windows.map(({ z }) => z));
  const sill = room.windows[0]!.low + 0.036;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);

  // The soup is what you smell and see first.
  add(
    hearth(x0, door.z, height),
    kitchenRow(
      x0,
      door.z + 2.35,
      0,
      ['drawers', 'sink', 'curtain', 'open'],
      { front: MOSS, other: [0.36, 0.48, 0.3], top: 'wood', curtain: CREAM },
      (d, rng) => {
        breadBoard(d, rng, 0.34, 0, -0.95, 0.2);
        vessel(d, 'jar', [0.24, 0, 0.72], 0.8, { clay: CLAY, glaze: CLAY });
        vessel(d, 'bowl', [0.3, 0, 0.98], 0.9, { clay: CLAY, glaze: TEAL });
        jug(d, 0.18, 0, 0.42, 1, CREAM, 1.1);
      },
    ),
    wallShelf(
      x0,
      1.6,
      door.z + 2.4,
      0,
      1.1,
      0.25,
      larder(1.1, [
        [0.78, 0.24, 0.12],
        [0.86, 0.66, 0.2],
        [0.4, 0.46, 0.2],
      ]),
      (o, _b, k) => hangingCup(o, [CLAY, CREAM, TEAL][k % 3]!),
    ),
    sconce(x0, 2.15, door.z + 2.4, 0, 1.4),
    dresser(x0, door.z + 4.5, 0, 0.78, [0.5, 0.36, 0.22], MOSS, [CREAM, CLAY, TEAL, LINEN]),
    {
      x: x0 + 0.42,
      z: door.z - 1.42,
      solid: { hx: 0.26, hz: 0.2, top: 0.4 },
      draw: (d, rng) => roots(d, rng, 0, 0, Math.PI / 2),
    },
  );

  // One plate too many, on purpose
  const [tx, tz] = [x0 + 3.75, door.z + 2.55];
  add(
    longTable(tx, tz, 0, [1.15, 0.47], { trestle: true, tint: [0.92, 0.78, 0.58] }, (d, rng) => {
      casserole(d, 0, 0, 0, 0.15, 0.13, CORAL, [0.84, 0.46, 0.12]);
      const soup: Vec3 = [0.84, 0.46, 0.12];
      setting(d, -0.72, 0, -0.26, Math.PI / 2, { plate: CLAY, bowl: CREAM, food: soup, cup: TEAL });
      setting(d, 0, 0, -0.28, Math.PI / 2, { plate: CREAM, bowl: TEAL, food: soup, cup: CLAY });
      setting(d, 0.74, 0, -0.26, Math.PI / 2, { plate: MOSS, bowl: CREAM, food: soup, cup: SUN });
      setting(d, -0.4, 0, 0.27, -Math.PI / 2, { plate: CREAM, bowl: CLAY, food: soup, cup: SKY });
      setting(d, 0.42, 0, 0.27, -Math.PI / 2, {
        plate: TEAL,
        bowl: CREAM,
        cup: CORAL,
        napkin: SUN,
      });
      breadBoard(d, rng, 0.42, 0, -0.02, 1.5);
      candle(d, -0.36, 0, -0.02, 0.16);
      jug(d, -0.6, 0, 0.02, 2, CLAY);
    }),
    reedLamp(height, tx - 0.5, tz, 1.66, 0.28, 2.3),
    reedLamp(height, tx + 0.6, tz, 1.66, 0.28, 2.3),
    seat(tx - 0.72, tz - 0.7, Math.PI / 2, 'ladder', undefined, MOSS),
    seat(tx, tz - 0.72, Math.PI / 2, 'ladder', [0.42, 0.28, 0.18], CLAY),
    seat(tx + 0.74, tz - 0.74, Math.PI / 2 - 0.3, 'spindle', undefined, SUN),
    bench(tx, tz + 0.72, Math.PI / 2, 0.95, [0.92, 0.78, 0.58], [MOSS, CLAY, LINEN]),
  );

  // Baskets for half the city, made in the light of the window
  const [bx, bz] = [x1 - 1.35, far + 0.1];
  add(
    roundRug(bx - 0.1, bz, 1.35, [
      [0.62, 0.5, 0.3],
      [0.76, 0.64, 0.42],
      [0.62, 0.5, 0.3],
      [0.76, 0.64, 0.42],
    ]),
    {
      x: bx - 0.1,
      z: bz,
      solid: { hx: 0.24, hz: 0.24, top: 0.8 },
      draw(d, rng) {
        wood(d, 0.35);
        for (let k = 0; k < 3; k++) {
          const a = k * 2.1;
          rod(
            d,
            [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2],
            [Math.cos(a) * 0.12, 0.27, Math.sin(a) * 0.12],
            0.018,
            6,
          );
        }
        rod(d, [0, 0.27, 0], [0, 0.31, 0], 0.22, 14);
        begun(d, rng, 0, 0.31, 0, 0.24);
      },
    },
    {
      x: x1 - 0.42,
      z: far - 1.05,
      solid: { hx: 0.24, hz: 0.24, top: 0.8 },
      draw: (d, rng) => soaking(d, rng, 0, 0),
    },
    basketHeap(x1 - 0.36, far + 0.35, Math.PI),
    {
      x: bx - 0.75,
      z: bz - 0.72,
      turn: 0.8,
      solid: { hx: 0.16, hz: 0.16, top: 0.45, walkable: true },
      draw: (d) => stoolAt(d, 0, 0, 0.45, MOSS),
    },
    reedLamp(height, bx - 0.1, bz - 0.1, 2.0, 0.22, 1.8),
    {
      x: bx + 0.1,
      z: z0 + 0.32,
      turn: Math.PI / 2,
      solid: { hx: 0.18, hz: 0.75, top: 1.1 },
      draw(d, rng) {
        // Reeds stand in bundles along the wall.
        for (let k = 0; k < 5; k++)
          reedmace(d, rng, -0.1 + (k % 2) * 0.1, 0, -0.6 + k * 0.3, rng.range(1.5, 1.95), {
            blades: 7,
            cobs: 4,
            spread: 0.07,
          });
      },
    },
  );

  // A mat of reeds, which keeps the wind out one day
  add(matFrame(x0 + 3.7, door.z - 2.05, 0.25), {
    x: x0 + 4.45,
    z: door.z - 2.0,
    turn: 0.25,
    solid: { hx: 0.16, hz: 0.16, top: 0.42, walkable: true },
    draw: (d) => stoolAt(d, 0, 0, 0.42, CLAY),
  });

  // The wall that remembers the water
  add(
    floodWall(x0 + 3.55, z0, Math.PI / 2, 1.15, [
      ['ladder', undefined],
      ['spindle', TEAL],
      ['panel', undefined],
      ['ladder', CLAY],
    ]),
    couch(x0 + 3.5, z0 + 0.48, Math.PI / 2, 0.92, {
      tint: [0.5, 0.52, 0.36],
      cushions: [CLAY, LINEN, TEAL],
      extra: (d) =>
        patchwork(
          d,
          [
            [0.42, 0.2],
            [0.4, 0.46],
            [0.1, 0.475],
            [-0.2, 0.5],
            [-0.27, 0.82],
            [-0.38, 0.86],
            [-0.42, 0.55],
          ],
          0.36,
          [4, 10],
          patches([MOSS, CLAY, LINEN, TEAL, [0.8, 0.6, 0.26]]),
        ),
    }),
    sconce(x0 + 1.95, 1.75, z0, Math.PI / 2, 1.3),
    {
      x: x0 + 3.5,
      z: z0 + 1.42,
      solid: { hx: 0.44, hz: 0.24, top: 0.34 },
      draw(d) {
        wood(d, 0.3);
        // Half a trunk with its bark still on
        d.use('beam', [0.62, 0.48, 0.34], 0.5, 0.3);
        rod(d, [-0.45, 0.2, 0], [0.45, 0.2, 0], 0.16, 12);
        wood(d, 0.1);
        slab(d, 0, 0.3, 0, 0.52, 0.345, 0.23, 0, { bevel: 0.012 });
        jug(d, -0.18, 0.345, 0, 1.2, TEAL, 0.8);
        candle(d, 0.12, 0.345, 0.02, 0.1);
      },
    },
    shelves(x0 + 0.17, z0 + 2.05, 0, {
      half: 0.85,
      deep: 0.34,
      tall: 1.9,
      levels: [0.06, 0.46, 0.84, 1.2, 1.54],
      fill: household(
        [
          'baskets',
          'cloth',
          'books',
          'baskets',
          'jugs',
          'cloth',
          'baskets',
          'mixed',
          'plant',
          'baskets',
        ],
        0.34,
      ),
    }),
    laundryBasket(x0 + 0.42, z0 + 0.55, [CREAM, MOSS, LINEN, SKY], (d) =>
      curledCat(d, 0, 0, 0, 0.6, COATS.cream, 0.8),
    ),
  );

  // Beams with reeds and herbs. Whoever is up there may stay.
  const wide = z1 - z0;
  const count = Math.max(2, Math.round(wide / 1.7));
  const gap = (i: number): number => z0 + (wide * i) / count;
  add(
    {
      x: 0,
      z: 0,
      draw(d, rng) {
        for (const [x, i, long] of [
          [x0 + 2.1, 1, 1.5],
          [x0 + 2.75, 1, 1.3],
          [x0 + 5.6, 2, 1.45],
          [x0 + 6.2, 2, 1.3],
          [x0 + 2.4, 4, 1.4],
          [x0 + 6.4, 6, 1.4],
          [x0 + 5.8, 6, 1.5],
        ] as const)
          reeds(d, rng, x, 2.62, gap(i) + rng.range(-0.1, 0.1), long, height - 0.03);
      },
    },
    {
      x: x0 + 1.05,
      y: 2.42,
      z: door.z + 2.4,
      turn: Math.PI / 2,
      draw: (d, rng) => bunches(d, rng, 1.0, 0, ['lavender', 'sage', 'rose', 'lavender', 'wheat']),
    },
    nest(x1, 2.98, door.z + 1.45, Math.PI),
    swallow(x1 - 1.6, 2.35, door.z + 0.35, 0.35, 0.18, 0.35, 0.35),
    swallow(x1 - 3.1, 2.55, door.z - 0.75, Math.PI - 0.5, -0.05, -0.4, -0.15),
    swallow(x1 - 0.95, 2.78, door.z + 1.2, 0.7, 0.3, -0.1, 0.5),
  );

  add(
    coatRack(x1, door.z + 1.45, Math.PI, {
      half: 0.42,
      high: 1.7,
      coats: [
        [0.2, 1, [0.42, 0.46, 0.2]],
        [-0.2, 1, [0.9, 0.66, 0.14]],
      ],
      boots: [
        [0.24, 1, [0.16, 0.3, 0.2]],
        [0, 1, [0.16, 0.3, 0.2]],
        [-0.24, 0.92, [0.9, 0.66, 0.14]],
      ],
    }),
    { x: x1 - 0.02, y: sill, z: near - 0.5, turn: 0.4, draw: (d) => frog(d, 0.9) },
    {
      x: x1,
      y: sill,
      z: near,
      draw(d, rng) {
        vessel(d, 'jar', [-0.04, 0, 0.55], 0.62, { clay: CLAY, glaze: TEAL });
        reedmace(d, rng, -0.04, 0.05, 0.55, 0.62, { blades: 5, cobs: 3, spread: 0.02 });
        vessel(d, 'bowl', [-0.05, 0, 0.9], 0.7, { clay: CLAY, glaze: CLAY });
        d.use('plaster', [0.86, 0.84, 0.76], 0.05, 0.4);
        for (let k = 0; k < 4; k++)
          orb(d, -0.06 + (k % 2) * 0.05, 0.07, 0.87 + (k >> 1) * 0.05, 0.022, {
            sides: 7,
            rows: 5,
            tall: 1.25,
          });
      },
    },
    houseplant(x1 - 0.5, z1 - 0.5, 1.4, CLAY),
    wovenPlates(tx + 0.4, z1, -Math.PI / 2, [
      [-0.1, 1.82, 0.36, [0.4, 0.2, 0.1]],
      [0.62, 1.98, 0.25, [0.24, 0.36, 0.26]],
      [0.56, 1.46, 0.2, [0.62, 0.26, 0.14]],
      [-0.78, 1.98, 0.24, [0.62, 0.26, 0.14]],
      [-0.72, 1.48, 0.21, [0.24, 0.36, 0.26]],
      [-1.32, 1.74, 0.27, [0.4, 0.2, 0.1]],
      [1.16, 1.7, 0.26, [0.4, 0.2, 0.1]],
    ]),
    {
      x: x0 + 0.36,
      z: z1 - 0.38,
      draw: (d, rng) => sack(d, rng, 0, 0, 0, 0.22, 0.6, [0.9, 0.8, 0.6]),
    },
    hangingPlant(room, x1 - 0.36, near + 1.1, 2.1, MOSS),
    bench(x1 - 0.32, near - 0.1, Math.PI, 0.62, [0.92, 0.78, 0.58], [MOSS, LINEN]),
    {
      x: x1 - 0.3,
      y: 0.5,
      z: near + 0.22,
      turn: Math.PI,
      draw: (d) => restingCat(d, 0, 0, 0, 0, COATS.grey),
    },
  );

  return {
    finish: {
      wall: paint('plaster', [1.12, 1.1, 0.98], 0.14),
      dado: { paint: paint('ceramic', [0.42, 0.62, 0.46], 0.12), height: 0.78 },
      floor: paint('paving', [0.96, 0.92, 0.8], 0.14),
      ceiling: paint('timber', [1.7, 1.8, 1.7], 0.14),
      beams: true,
      trim: paint('beam', [0.78, 0.7, 0.58], 0.2),
    },
    pieces,
    people: [
      { x: x0 + 1.55, z: door.z + 0.35, turn: 0.1, does: 'stand', host: true },
      sitting(tx, tz - 0.72, Math.PI / 2),
      sitting(tx - 0.42, tz + 0.72, -Math.PI / 2),
      { x: bx - 0.85, z: bz + 0.3, turn: -0.3, does: 'tend' },
    ],
  };
}
