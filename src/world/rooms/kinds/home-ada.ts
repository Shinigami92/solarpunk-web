import { paint } from '../../architecture/elements.ts';
import type { Vec3 } from '../../surface.ts';
import { hangingPlant, houseplant, rug, sconce, shelves } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import { COATS, curledCat, restingCat } from './home-cat.ts';
import {
  armchair,
  coatRack,
  couch,
  floorCushion,
  patches,
  patchwork,
  washingLine,
} from './home-cloth.ts';
import { bunting, drawingLine, drawn } from './home-drawings.ts';
import {
  coldBox,
  dishRack,
  dresser,
  kitchenRow,
  larder,
  paperLamp,
  utensils,
  wallShelf,
  hangingCup,
} from './home-kitchen.ts';
import { childStool, heights, highChair, paintedTree, swing, tent } from './home-family.ts';
import { arcLamp, bench, longTable, roundRug, roundTable, seat, sitting } from './home-seats.ts';
import { crateOf, finds, household, toyBall, train } from './home-shelf.ts';
import {
  blocks,
  CORAL,
  crayons,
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
import { tiles } from './pottery-things.ts';
import { herb } from './seeds-crops.ts';
import { clay } from './seeds-plants.ts';
import { hanging, lying } from './study-paper.ts';
import { guitar } from './music-plucked.ts';
import { mug, posed, UP } from './workshop-things.ts';

const SAGE: Vec3 = [0.4, 0.52, 0.36];
const BUTTER: Vec3 = [0.92, 0.72, 0.36];

/** Ada lives here with her children, who have drawn on everything and built a tent. */
export function ada(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const [near, far] = [
    Math.max(...room.windows.map(({ z }) => z)),
    Math.min(...room.windows.map(({ z }) => z)),
  ];
  const sill = room.windows[0]!.low + 0.036;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);

  // The kitchen reaches up to the window, from which you see the mirrors.
  const cook = x1 - 0.14 - 1.55;
  add(
    kitchenRow(
      cook,
      z1,
      -Math.PI / 2,
      ['drawers', 'sink', 'door', 'oven', 'curtain'],
      { front: SAGE, other: BUTTER, top: 'wood', curtain: CORAL, oven: CREAM },
      (d, rng) => {
        kettle(d, 0.44, 0.008, -0.48, 2.4, CORAL);
        casserole(d, 0.2, 0.008, -0.76, 0.1, 0.12, TEAL);
        breadBoard(d, rng, 0.33, 0, -1.22, 0.2);
        dishRack(d, rng, 0.27, 0, 1.24);
        jug(d, 0.2, 0, 0.05, 1, SUN);
      },
    ),
    tiles(cook, z1, -Math.PI / 2, 1.56, [0.92, 1.42], 0.125, (i, j, rng) =>
      (i + j) % 7 === 0 ? rng.pick([CORAL, SUN, TEAL, SKY]) : [0.9, 0.88, 0.78],
    ),
    wallShelf(
      cook + 0.35,
      1.72,
      z1,
      -Math.PI / 2,
      1.15,
      0.24,
      larder(1.15, [
        [0.86, 0.62, 0.2],
        [0.62, 0.2, 0.1],
        [0.4, 0.46, 0.18],
        [0.8, 0.7, 0.5],
      ]),
      (o, _b, k, rng) =>
        hangingCup(o, rng.pick([CORAL, SUN, TEAL, SKY, PLUM]), k % 2 ? CREAM : undefined),
    ),
    utensils(cook - 1.2, 1.72, z1, -Math.PI / 2, 0.32, CORAL),
    coldBox(cook - 1.55 - 0.36, z1, -Math.PI / 2, [0.5, 0.68, 0.64], (d, rng) => {
      for (const [motif, y, b, wide] of [
        ['duck', 0.86, -0.02, 0.24],
        ['rainbow', 0.62, 0.08, 0.26],
        ['cat', 1.32, -0.04, 0.24],
        ['flowers', 0.34, -0.06, 0.25],
      ] as const)
        drawn(d, hanging(0.004, y, b, rng.range(-0.09, 0.09)), motif, wide);
    }),
    dresser(x0, z1 - 1.0, 0, 0.72, SAGE, BUTTER, [CORAL, SUN, TEAL, SKY, CREAM]),
  );

  // Everybody meets at the table. Its lamp shines again.
  const [tx, tz] = [x1 - 3.45, door.z + 1.35];
  add(
    longTable(tx, tz, 0, [1.05, 0.46], { legs: [0.5, 0.62, 0.44] }, (d, rng) => {
      fruitBowl(d, rng, -0.1, 0, 0.02, 0.17, TEAL, 'apple', 11);
      setting(d, -0.72, 0, -0.24, Math.PI / 2, {
        plate: CREAM,
        bowl: CORAL,
        food: [0.86, 0.5, 0.14],
        cup: SUN,
      });
      setting(d, -0.02, 0, -0.26, Math.PI / 2, { plate: SKY, cup: TEAL });
      setting(d, -0.62, 0, 0.25, -Math.PI / 2, { plate: SUN, bowl: CREAM, cup: PLUM });
      jug(d, 0.22, 0, 0.06, 0.6, CREAM);
      // Somebody draws while the others still eat.
      drawn(d, lying(0.68, 0.002, -0.08, 1.8), 'house', 0.34);
      drawn(d, lying(0.8, 0.003, 0.24, 1.3), 'tree', 0.3);
      crayons(d, rng, 0.6, 0, 0.16, 8, 0.17);
    }),
    paperLamp(height, tx, tz, 1.72, 0.3, [1, 0.8, 0.5], 2.6),
    seat(tx - 0.72, tz - 0.66, Math.PI / 2, 'spindle', TEAL),
    seat(tx - 0.02, tz - 0.68, Math.PI / 2, 'ladder', undefined, CORAL),
    seat(tx + 0.7, tz - 0.66, Math.PI / 2 + 0.25, 'cross', SUN),
    seat(tx - 0.62, tz + 0.68, -Math.PI / 2, 'panel', CORAL),
    bench(tx + 0.42, tz + 0.66, Math.PI / 2, 0.52, undefined, [SKY, SUN]),
    {
      x: tx - 1.35,
      z: tz + 0.02,
      turn: 0,
      solid: { hx: 0.19, hz: 0.19, top: 0.95 },
      draw: highChair,
    },
  );

  // The corner for resting, with a jigsaw that takes them all winter
  const [sx, sz] = [x1 - 2.15, z0 + 1.95];
  add(
    roundRug(sx, sz, 1.45, [[0.7, 0.3, 0.2], CREAM, [0.8, 0.5, 0.2], CREAM, [0.22, 0.42, 0.42]]),
    couch(sx - 0.15, z0 + 0.46, Math.PI / 2, 0.98, {
      tint: [0.2, 0.42, 0.44],
      cushions: [SUN, CORAL, LINEN],
      extra(d) {
        patchwork(
          d,
          [
            [0.4, 0.24],
            [0.39, 0.45],
            [0.1, 0.475],
            [-0.2, 0.5],
            [-0.27, 0.82],
            [-0.39, 0.86],
            [-0.42, 0.55],
          ],
          0.34,
          [4, 10],
          patches(),
        );
      },
    }),
    roundTable(sx, sz + 0.02, 0.5, { tall: 0.4 }, (d, rng) => {
      jigsaw(d, rng, 0, 0, 0, Math.PI / 2, [12, 9]);
      mug(d, 0.36, 0, 0.2, CORAL);
    }),
    // This chair is for whoever comes by.
    armchair(x1 - 0.72, far + 0.86, Math.PI - 0.5, {
      tint: [0.86, 0.56, 0.2],
      striped: true,
      extra: (d) => {
        floorCushion(d, 0.06, 0.44, 0, 0.2, CORAL, 0.3, false, 0.04);
        openBook(d, 0.12, 0.525, 0, Math.PI, TEAL);
      },
    }),
    arcLamp(x1 - 0.42, far - 0.3, 2.5, CORAL, 1.9, 0.7),
    houseplant(x1 - 0.42, z0 + 0.42, 1.25, SUN),
    {
      x: 0,
      z: 0,
      draw: (d, rng) =>
        washingLine(
          d,
          rng,
          [x0 + 2.35, 2.6, z0 + 0.34],
          [x1 - 0.5, 2.6, z0 + 0.34],
          [
            { kind: 'shirt', size: 0.9, tint: CREAM, striped: true },
            { kind: 'sock', tint: CORAL },
            { kind: 'sock', tint: TEAL },
            { kind: 'dress', size: 0.7, tint: SUN },
            { kind: 'trousers', size: 0.6, tint: SKY },
            { kind: 'cloth', tint: LINEN },
            { kind: 'shirt', size: 0.55, tint: CORAL },
            { kind: 'sock', size: 0.8, tint: PLUM },
            { kind: 'sock', size: 0.8, tint: PLUM },
            { kind: 'towel', tint: TEAL, striped: true },
          ],
        ),
    },
    sconce(sx - 1.55, 1.75, z0, Math.PI / 2, 1),
  );

  // The tent of the children, for the dark evenings
  add(tent(x0 + 1.12, z0 + 1.12, 0.32));
  add({
    x: x0 + 2.75,
    z: z0 + 2.75,
    draw(d, rng) {
      train(d, 0, 0, 0, 2.4, 1.5);
      blocks(d, rng, -0.75, 0, 0.5, 13);
      toyBall(d, 0.3, 0, 0.75, 0.11);
    },
  });

  // Books, toys and pictures along the back
  const shelf = z0 + 3.35;
  add(
    shelves(x0 + 0.17, shelf, 0, {
      half: 0.72,
      deep: 0.32,
      tall: 1.72,
      levels: [0.06, 0.42, 0.78, 1.12, 1.43],
      fill: household(
        [
          'toys',
          'boxes',
          'books',
          'mixed',
          'photos',
          'baskets',
          'books',
          'plant',
          'mixed',
          'books',
        ],
        0.32,
      ),
    }),
    {
      x: x0 + 0.2,
      y: 1.73,
      z: shelf,
      draw(d, rng) {
        restingCat(d, 0, 0, 0.36, 0.5, COATS.tabby, { awake: true });
        for (const b of [-0.5, -0.32]) {
          const o = d.at(0, 0, b, 0);
          clay(o, 0.06, 0.09, rng.pick([CORAL, SKY]));
          herb(o.at(0, 0.09, 0, 0), rng, 0.2, [0.2, 0.44, 0.16], 5);
        }
      },
    },
    paintedTree(x0, door.z - 0.1),
    {
      x: 0,
      z: 0,
      draw: (d) => bunting(d, [x0 + 0.08, 2.72, shelf + 0.4], [x0 + 0.08, 2.72, z1 - 0.3], 17),
    },
    longTable(
      x0 + 0.42,
      door.z - 0.1,
      Math.PI / 2,
      [0.95, 0.3],
      { tall: 0.5, tint: [0.78, 0.7, 0.5] },
      (d, rng) => {
        drawn(d, lying(-0.3, 0.002, 0.02, 1.7), 'beetle', 0.3);
        drawn(d, lying(0.22, 0.002, -0.04, 1.4), 'flowers', 0.3);
        crayons(d, rng, 0, 0, 0, 12, 0.2);
        mug(d, 0.56, 0, 0.1, SKY);
        finds(d, rng, -0.58, 0, 0);
      },
    ),
    childStool(x0 + 1.02, door.z + 0.24, CORAL),
    childStool(x0 + 1.05, door.z - 0.42, TEAL),
    sconce(x0, 2.32, door.z - 0.1, 0, 1.2),
  );

  // Rugs, and a swing for rainy days
  add(
    rug(tx, tz, 1.75, 1.3, [0.62, 0.7, 0.56]),
    swing(x0 + 4.05, z0 + 3.35, height),
    roundRug(x0 + 2.6, z0 + 2.7, 1.15, [TEAL, SUN, TEAL, CREAM]),
  );

  // Beside the door: how tall everybody was, and the coats
  add(
    heights(x1, door.z - door.half - 0.2),
    coatRack(x1, door.z + 1.38, Math.PI, {
      half: 0.36,
      high: 1.36,
      coats: [
        [0.2, 0.72, SUN],
        [-0.16, 0.6, CORAL],
      ],
      boots: [
        [0.2, 0.75, CORAL],
        [-0.02, 0.66, SUN],
        [-0.23, 1, [0.14, 0.24, 0.2]],
      ],
    }),
    {
      x: x1,
      y: sill,
      z: near,
      draw(d, rng) {
        for (const [k, b] of [0.75, 0.45, 0.12].entries()) {
          const o = d.at(-0.02, 0, b, 0);
          clay(o, 0.068, 0.11, [CORAL, SUN, CREAM][k]);
          herb(o.at(0, 0.1, 0, 0), rng, [0.2, 0.26, 0.17][k]!, [0.2, 0.46, 0.15], 6);
        }
      },
    },
    {
      x: x1 - 0.42,
      z: z1 - 0.95,
      solid: { hx: 0.2, hz: 0.27, top: 0.25 },
      draw: (d, rng) => crateOf(d, rng, 0, 0, 0, 0, 'apple'),
    },
    {
      x: x1 - 0.03,
      y: sill - 0.03,
      z: far - 0.45,
      draw: (d) => curledCat(d, 0, 0, 0, 1.2, COATS.ginger, 0.78),
    },
    hangingPlant(room, x1 - 0.34, near - 0.95, 2.08, CORAL),
    {
      x: x0,
      y: 1.98,
      z: z1 - 1.98,
      draw: (d) =>
        posed(
          d,
          [0.03, -0.72, 0],
          [1, 0, 0],
          UP,
          (own) => guitar(own, { top: [0.82, 0.5, 0.22], sides: [0.42, 0.2, 0.1], strings: 4 }),
          0.5,
        ),
    },
    {
      x: 0,
      z: 0,
      draw: (d, rng) =>
        drawingLine(
          d,
          rng,
          [cook - 2.4, 2.42, z1 - 0.06],
          [x1 - 0.2, 2.42, z1 - 0.06],
          ['tree', 'cat', 'rainbow', 'house', 'boat', 'duck', 'flowers'],
          0.27,
        ),
    },
  );

  return {
    finish: {
      wall: paint('plaster', [1.16, 0.94, 0.58], 0.1),
      dado: { paint: paint('timber', [1.3, 1.95, 1.75], 0.1), height: 0.95 },
      floor: paint('timber', [1.55, 1.42, 1.08], 0.1),
      ceiling: paint('plaster', [1.08, 1.05, 0.98], 0.1),
      beams: true,
      trim: paint('beam', [0.98, 0.84, 0.66], 0.12),
    },
    pieces,
    people: [
      { x: tx + 0.75, z: tz + 1.42, turn: -Math.PI / 2 + 0.7, does: 'stand', host: true },
      sitting(tx - 0.02, tz - 0.68, Math.PI / 2),
      sitting(sx + 0.42, z0 + 0.55, Math.PI / 2),
      { x: x0 + 2.55, z: z0 + 1.55, turn: Math.PI + 0.3, does: 'tend' },
    ],
  };
}
