import { paint } from '../../architecture/elements.ts';
import type { Vec3 } from '../../surface.ts';
import { houseplant, rug, sconce, wallBench } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import { washingLine } from './home-cloth.ts';
import { bench, longTable, seat, sitting } from './home-seats.ts';
import { CORAL, CREAM, SKY, SUN } from './home-things.ts';
import { quarterMap } from './print-map.ts';
import { BLACK, bundle, newspaper } from './print-paper.ts';
import { rollerRail, starPress, tin } from './print-press.ts';
import {
  dryingLoft,
  ducks,
  ferryCart,
  mouldWall,
  packing,
  paperCupboard,
  printRack,
  reedStack,
  screwPress,
  shirtBasket,
  vat,
  wordChest,
} from './print-reed.ts';
import {
  carvedBoard,
  carvedCanal,
  carvingBench,
  colourTable,
  heronOnWall,
  heronSteps,
  INDIGO,
  newBoards,
  REED,
} from './print-wood.ts';
import { lying } from './study-paper.ts';
import { lamp, mug, stool } from './workshop-things.ts';

/** Mateo prints at the canals: pictures from old floorboards, on paper of reeds and shirts. */
export function mateo(room: Room): RoomPlan {
  const { x0, x1, z0, z1 } = room;
  const [near, far] = room.windows.map(({ z }) => z).toSorted((a, b) => b - a) as [number, number];
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);
  const OCHRE: Vec3 = [0.92, 0.58, 0.12];
  const TEAL: Vec3 = [0.07, 0.32, 0.36];

  // One board for each colour, one after the other
  const [tx, tz] = [x0 + 4.55, -0.55];
  add(
    colourTable(tx, tz, 2.15, 0.56),
    ...[-1.45, 0, 1.45].map((b) => lamp(room, tx, tz + b, 2.12, OCHRE, 2.1, 0.23)),
    stool(tx + 0.95, tz - 1.35, 0.5),
    rug(tx, tz, 1.3, 2.75, [0.74, 0.6, 0.34]),
    carvingBench(tx + 1.75, z0 + 3.55, 0.35),
    packing(x1 - 2.75, near - 1.45, 0.16),
    newBoards(
      tx + 2.35,
      -1.0,
      [
        [0.12, 0.9],
        [-0.2, 1],
        [0.05, 0.86],
        [0.3, 1.05],
        [-0.12, 0.7],
      ],
      1.05,
    ),
  );

  // Old floorboards: the canal, when it still had waves
  add(
    carvedCanal(x0, 1.62, tz, 0),
    carvedBoard(x0, 1.5, tz + 2.2, 0, 'heron'),
    carvedBoard(x0, 1.5, tz - 2.2, 0, 'tower'),
    carvedBoard(x0, 1.46, tz - 2.68, 0, 'reeds', 1.8),
    sconce(x0, 2.62, tz + 0.95, 0, 1.4),
    sconce(x0, 2.62, tz - 0.95, 0, 1.4),
    {
      ...bench(x0 + 0.26, tz, 0, 1.6, [0.3, 0.24, 0.2]),
    },
    {
      x: x0 + 0.26,
      y: 0.455,
      z: tz,
      draw(d) {
        for (const [k, b] of [-1.2, -1.02, -0.86, 0.5].entries())
          tin(d, 0, 0, b, 0.06, 0.09 + (k % 2) * 0.03, [INDIGO, OCHRE, CORAL, TEAL][k]!, k === 1);
        mug(d, 0.04, 0, 1.1, CREAM);
      },
    },
  );

  // The whole quarter, with everything that lives in the water
  add(
    quarterMap(tx + 0.35, 1.68, z0, Math.PI / 2),
    sconce(tx - 0.55, 2.72, z0, Math.PI / 2, 1.3),
    sconce(tx + 1.25, 2.72, z0, Math.PI / 2, 1.3),
    wordChest(tx + 0.95, z0 + 0.46, Math.PI / 2, [INDIGO, CORAL, OCHRE, BLACK, TEAL]),
    wordChest(tx - 0.65, z0 + 0.46, Math.PI / 2, [TEAL, BLACK, CORAL, INDIGO]),
    paperCupboard(x0, z0 + 0.86, 0, INDIGO),
    starPress(x0 + 2.05, z0 + 2.2, 0.35, [0.09, 0.3, 0.34]),
    lamp(room, x0 + 1.9, z0 + 2.1, 2.3, TEAL, 1.9),
    printRack(tx + 2.35, z0 + 2.15, -0.3),
  );

  // The heron, and the one with two beaks. The second one is the favourite of all guests.
  add(
    heronOnWall(x1, 1.62, far - 2.35, Math.PI, 2.0, false),
    heronOnWall(x1, 1.68, (far + 1.6 + room.door.z - 0.9) / 2, Math.PI, 1.55, true),
  );

  // Reeds and shirts become paper.
  const [vx, vz] = [x0 + 2.75, z1 - 2.05];
  add(
    vat(vx, vz, Math.PI / 2 - 0.12),
    screwPress(x0 + 0.62, vz - 0.35, 0),
    rug(x0 + 1.35, vz - 0.3, 0.32, 0.62, [0.42, 0.52, 0.56]),
    reedStack(x0 + 0.02, z1 - 0.72, 0, 0.6),
    shirtBasket(x0 + 1.15, z1 - 0.42, [SKY, CREAM, CORAL, [0.5, 0.62, 0.7]]),
    shirtBasket(x0 + 1.85, z1 - 0.4, [CREAM, SUN, SKY]),
    mouldWall(x0 + 4.25, 1.55, z1, -Math.PI / 2),
    {
      x: 0,
      z: 0,
      draw(d, rng) {
        washingLine(
          d,
          rng,
          [x0 + 0.95, 2.2, z1 - 0.16],
          [x0 + 3.45, 2.2, z1 - 0.16],
          [
            { kind: 'shirt', tint: SKY, striped: true },
            { kind: 'shirt', tint: CREAM, size: 0.8 },
            { kind: 'shirt', tint: CORAL, size: 0.95 },
          ],
        );
      },
    },
    sconce(x0 + 2.2, 2.5, z1, -Math.PI / 2, 1.5),
    dryingLoft(room, vx + 0.35, vz - 0.35, 5, 1.55, [
      REED,
      [0.9, 0.86, 0.74],
      [0.74, 0.8, 0.76],
      REED,
      [0.92, 0.74, 0.56],
    ]),
    lamp(room, x0 + 1.15, vz - 1.55, 2.2, TEAL, 1.9),
  );

  // Ducks are good listeners.
  add(
    wallBench(x1 - 0.27, near + 0.05, Math.PI, 1.3, TEAL),
    ducks(x1 - 0.3, 0.47, near + 0.3, Math.PI),
    heronSteps(x1 - 2.35, 1.62, z1, -Math.PI / 2, 0.92),
    sconce(x1 - 2.35, 2.62, z1, -Math.PI / 2, 1.3),
    seat(x1 - 1.55, near + 0.3, 0, 'ladder', OCHRE, INDIGO),
    longTable(
      x1 - 1.0,
      near + 1.15,
      0,
      [0.28, 0.24],
      { tint: [0.5, 0.4, 0.3], tall: 0.5 },
      (d, rng) => {
        newspaper(d, lying(0, 0.002, 0, 0.3), rng, 0.32, 'heron', { step: 0.045 });
      },
    ),
    lamp(room, x1 - 1.3, near + 0.1, 2.1, OCHRE, 1.9),
    houseplant(x1 - 0.42, z1 - 0.42, 1.15, INDIGO),
  );

  // Two bundles at seven
  add(
    ferryCart(x1 - 1.0, room.door.z - 1.75, Math.PI / 2 + 0.1),
    {
      x: x1 - 0.42,
      z: far - 1.72,
      solid: { hx: 0.3, hz: 0.24, top: 0.42 },
      draw(d, rng) {
        bundle(d, rng, [0, 0, 0], Math.PI + 0.2, 0.26, 'text', 0.38);
        bundle(d, rng, [0.01, 0.272, 0.01], Math.PI - 0.12, 0.18, 'heron', 0.38);
      },
    },
    rollerRail(x1, 1.72, room.door.z + room.door.half + 0.62, Math.PI, 0.32),
  );

  return {
    finish: {
      wall: paint('plaster', [0.6, 0.9, 0.98], 0.06),
      dado: { paint: paint('timber', [0.34, 0.92, 1.35], 0.1), height: 0.62 },
      floor: paint('timber', [1.55, 1.75, 1.9], 0.12),
      ceiling: paint('timber', [3, 4.8, 7.6], 0.03),
      beams: true,
      trim: paint('beam', [1.15, 1.6, 2.1], 0.1),
    },
    pieces,
    people: [
      { x: tx - 0.95, z: tz + 0.35, turn: 0, does: 'stand', host: true },
      { x: vx - 0.1, z: vz - 0.98, turn: Math.PI / 2, does: 'stand' },
      sitting(x1 - 1.55, near + 0.3, 0),
      { x: tx + 1.0, z: z0 + 1.5, turn: -Math.PI / 2 - 0.2, does: 'talk' },
      { x: tx + 0.2, z: z0 + 1.65, turn: -Math.PI / 2 + 0.7, does: 'talk' },
    ],
  };
}
