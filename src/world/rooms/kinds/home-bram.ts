import { paint } from '../../architecture/elements.ts';
import { iron, rod, slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import type { Vec3 } from '../../surface.ts';
import { hangingPlant, picture, sconce, wallBench } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import {
  coatRack,
  couch,
  curtain,
  curtainRail,
  laundryBasket,
  patches,
  patchwork,
} from './home-cloth.ts';
import { drawn } from './home-drawings.ts';
import { kitchenRow, larder, utensils, wallShelf } from './home-kitchen.ts';
import { roundRug, arcLamp, chairAt, longTable, roundTable, seat, sitting } from './home-seats.ts';
import { CORAL, CREAM, flat, jug, matt, PLUM, setting, SKY, SUN, TEAL } from './home-things.ts';
import { breadBoard, casserole, fruitBowl, kettle } from './home-food.ts';
import { tiles } from './pottery-things.ts';
import { decoy } from './study-animals.ts';
import { logs, stove } from './study-gear.ts';
import { hanging, INK, lying, sheet } from './study-paper.ts';
import { lamp, mug, posed } from './workshop-things.ts';
import {
  bell,
  boatSeat,
  boatShelf,
  crookedPicture,
  crossedOars,
  cupWall,
  gluePot,
  hammock,
  hoist,
  knottedRug,
  lifebuoy,
  ropeOnHook,
  seaChest,
  ship,
} from './home-boats.ts';
import { canalChart, ropeBaskets } from './home-walls.ts';

const NAVY: Vec3 = [0.07, 0.17, 0.3];
const FOAM: Vec3 = [0.86, 0.9, 0.88];

/** Bram has lived at the canal all his life. Half of his furniture was a boat before. */
export function bram(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const near = Math.max(...room.windows.map(({ z }) => z));
  const far = Math.min(...room.windows.map(({ z }) => z));
  const sill = room.windows[0]!.low + 0.036;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);

  // What everybody sees first: a rowing boat that has become a shelf.
  add(
    boatShelf(x0, door.z),
    sconce(x0, 2.0, door.z - 0.95, 0, 1.1),
    sconce(x0, 2.0, door.z + 0.95, 0, 1.1),
  );

  // The kitchen takes the back wall on the side of the water.
  const cook = door.z + 1.3 + 1.86;
  add(
    kitchenRow(
      x0,
      cook,
      0,
      ['curtain', 'drawers', 'sink', 'door', 'oven', 'door'],
      {
        front: [0.3, 0.46, 0.52],
        other: [0.36, 0.52, 0.56],
        top: 'wood',
        curtain: SKY,
        oven: NAVY,
      },
      (d, rng) => {
        kettle(d, 0.2, 0.008, -0.78, 2.6, CORAL);
        casserole(d, 0.44, 0.008, -1.06, 0.1, 0.12, SUN);
        breadBoard(d, rng, 0.34, 0, 0.98, 0.15);
        jug(d, 0.2, 0, -0.05, 1, CREAM, 1.1);
        fruitBowl(d, rng, 0.32, 0, 1.55, 0.13, FOAM, 'orange', 8);
      },
    ),
    tiles(x0, cook, 0, 1.86, [0.92, 1.42], 0.125, (i, j) =>
      (i + j) % 2 ? [0.84, 0.88, 0.88] : [0.24, 0.42, 0.56],
    ),
    wallShelf(
      x0,
      1.74,
      cook + 0.3,
      0,
      1.3,
      0.25,
      larder(1.3, [
        [0.86, 0.62, 0.2],
        [0.6, 0.24, 0.12],
        [0.36, 0.42, 0.2],
      ]),
    ),
    utensils(x0, 1.74, cook - 1.45, 0, 0.36, TEAL),
    lamp(room, x0 + 0.85, cook - 0.9, 2.1, NAVY, 2),
    lamp(room, x0 + 0.85, cook + 0.95, 2.1, NAVY, 2),
    // A drawer that somebody has repaired, with a duck on its back
    {
      x: x0 + 0.82,
      z: cook - 2.02,
      turn: 0.25,
      draw(d) {
        posed(d, [0, 0.01, 0], [0.94, 0.34, 0], [-0.34, 0.94, 0], (o) => {
          matt(o, [0.62, 0.46, 0.3]);
          slab(o, 0, 0, 0, 0.012, 0.32, 0.25, 0, flat);
          drawn(o, hanging(0.0125, 0.16, 0), 'duck', 0.36, [0.66, 0.5, 0.33]);
        });
      },
    },
  );

  // Whoever sits at this table once gets a cup of their own.
  const [tx, tz] = [x1 - 2.35, z1 - 1.0];
  add(
    wallBench(tx, z1 - 0.27, -Math.PI / 2, 1.15, [0.16, 0.34, 0.42]),
    longTable(tx, tz, 0, [1.05, 0.4], { trestle: true }, (d, rng) => {
      setting(d, -0.62, 0, -0.2, Math.PI / 2, {
        plate: FOAM,
        bowl: SKY,
        food: [0.88, 0.5, 0.2],
        cup: CORAL,
      });
      setting(d, 0.55, 0, 0.2, -Math.PI / 2, {
        plate: CREAM,
        bowl: TEAL,
        food: [0.88, 0.5, 0.2],
        cup: SUN,
      });
      setting(d, 0.05, 0, -0.2, Math.PI / 2, { plate: SKY, cup: PLUM });
      jug(d, 0.12, 0, 0.12, 2, NAVY);
      breadBoard(d, rng, -0.25, 0, 0.12, 1.4);
    }),
    cupWall(tx, z1, -Math.PI / 2),
    canalChart(x0 + 2.75, 1.72, z1, -Math.PI / 2),
    ropeBaskets(x0 + 2.4, z1 - 0.32),
    sconce(x0 + 2.75, 2.5, z1, -Math.PI / 2, 1.1),
    lamp(room, tx - 0.45, tz, 1.86, CORAL, 2, 0.21),
    lamp(room, tx + 0.5, tz, 1.86, CORAL, 2, 0.21),
    seat(tx - 0.62, tz - 0.62, Math.PI / 2, 'ladder', FOAM, SKY),
    seat(tx + 0.05, tz - 0.62, Math.PI / 2, 'spindle', undefined, CORAL),
    seat(tx + 0.72, tz - 0.64, Math.PI / 2 - 0.2, 'panel', TEAL),
  );

  // The shopping comes in through this window. Below it a chair waits for glue, and for a duck.
  add(
    hoist(x1, near + 0.62),
    longTable(x1 - 0.42, near - 0.42, Math.PI / 2, [0.74, 0.3], { tall: 0.82 }, (d) => {
      const chair = d.at(-0.28, 0, 0.02, 1.9);
      posed(chair, [0, 0.468, 0], [1, 0, 0], [0, -1, 0], (own) =>
        chairAt(own, 'spindle', [0.8, 0.44, 0.2]),
      );
      drawn(chair, lying(0, 0.05, 0, 0.6), 'duck', 0.24, [0.84, 0.5, 0.26]);
      gluePot(d, 0.24, 0.1);
      iron(d);
      rod(d, [0.42, 0.012, -0.12], [0.52, 0.012, 0.14], 0.011, 5);
      wood(d, 0.4);
      rod(d, [0.38, 0.016, -0.22], [0.42, 0.012, -0.12], 0.016, 6);
      jug(d, 0.6, 0, 0.12, 1, SKY, 0.8);
    }),
    {
      x: x1 - 0.03,
      y: sill,
      z: near + 0.02,
      draw: (d) => decoy(d.at(0, 0, 0, Math.PI / 2 + 0.3), true, 0.42),
    },
  );

  // Half of the furniture was a boat before. This one still is.
  add(
    roundRug(x0 + 2.5, door.z + 1.95, 1.5, [NAVY, SKY, NAVY, FOAM]),
    boatSeat(x0 + 2.45, door.z + 1.95, 0.22),
  );

  // The warm corner: one stove, one blanket, one good lamp
  const [wx, wz] = [x0 + 4.45, z0 + 1.72];
  add(
    stove(wx - 0.35, z0 + 0.5, Math.PI / 2, height),
    logs(wx - 1.3, z0 + 0.19, Math.PI / 2),
    knottedRug(wx, wz + 0.05, 1.5, 0.82),
    couch(wx, wz + 1.18, -Math.PI / 2, 0.98, {
      tint: [0.62, 0.68, 0.66],
      striped: true,
      cushions: [NAVY, SUN],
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
            [-0.43, 0.4],
          ],
          0.5,
          [5, 9],
          patches([CORAL, [0.62, 0.2, 0.16], CREAM, SUN, NAVY]),
        ),
    }),
    arcLamp(wx + 1.32, wz + 1.2, -Math.PI * 0.72, SUN, 2.4, 0.8),
    roundTable(wx + 1.15, wz - 0.35, 0.3, { tall: 0.46 }, (d) => {
      mug(d, 0.05, 0, 0.1, SKY);
      mug(d, -0.1, 0, -0.06, CORAL);
    }),
    { x: 0, z: 0, draw: (d) => crossedOars(d.at(x1 - 1.45, 1.78, z0, Math.PI / 2)) },
    lifebuoy(x1 - 1.45, 1.8, z0, Math.PI / 2),
    sconce(x1 - 2.75, 1.8, z0, Math.PI / 2, 1.1),
    // A ship grows here in winter.
    longTable(
      x1 - 0.5,
      far - 0.35,
      Math.PI / 2,
      [0.62, 0.3],
      { tint: FOAM, legs: [0.6, 0.68, 0.66] },
      (d, rng) => {
        ship(d, -0.05, 0.05, 0, 0.1, 0.62);
        wood(d, 0.4);
        for (const a of [-0.2, 0.1]) slab(d, a, 0, 0, 0.01, 0.06, 0.07, 0, flat);
        gluePot(d, 0.42, -0.1);
        sheet(d, lying(0.38, 0.002, 0.12, 1.4), 0.3, 0.2);
        matt(d, INK);
        for (let k = 0; k < 7; k++)
          rod(
            d,
            [-0.45 + rng.range(-0.04, 0.04), 0.004, -0.1 + k * 0.03],
            [-0.36, 0.004, -0.1 + k * 0.03 + rng.range(-0.02, 0.02)],
            0.003,
            4,
          );
      },
    ),
    seat(x1 - 1.15, far - 0.3, 0.1, 'cross', undefined, SKY),
  );

  // Watch out for the cat, if you find one.
  add(
    hammock([x0 + 0.03, 1.62, z0 + 2.55], [x0 + 2.12, 1.62, z0 + 0.03]),
    seaChest(x0 + 0.5, z0 + 0.5, Math.PI / 4),
    laundryBasket(x0 + 0.36, door.z - 1.12, [CORAL, CREAM, SKY, SUN]),
    { x: x0 + 0.02, z: z0 + 1.35, draw: (d) => ropeOnHook(d, 1.75) },
    picture(x0 + 0.7, 2.25, z0, Math.PI / 2, 0.55, 0.4),
  );

  add(
    coatRack(x1, door.z - 1.38, Math.PI, {
      half: 0.4,
      high: 1.72,
      coats: [
        [0.2, 1, [0.92, 0.64, 0.1]],
        [-0.2, 0.96, NAVY],
      ],
      boots: [
        [0.22, 1, [0.92, 0.64, 0.1]],
        [-0.18, 1, [0.1, 0.18, 0.22]],
      ],
    }),
    bell(x1, 1.72, door.z + 1.18),
    crookedPicture(x1, 1.62, door.z + 1.5),
    hangingPlant(room, x1 - 0.36, far + 1.0, 2.1, SKY),
    {
      x: x1 - 0.13,
      y: 2.72,
      z: far,
      draw(d) {
        curtainRail(d, 1.42);
        curtain(d, 1.18, 0.24, 1.9, [0.3, 0.46, 0.6], true);
        curtain(d, -1.18, 0.24, 1.9, [0.3, 0.46, 0.6], true);
      },
    },
  );

  return {
    finish: {
      wall: paint('plaster', [1.02, 1.08, 1.02], 0.1),
      dado: { paint: paint('timber', [0.62, 1.5, 2.3], 0.1), height: 0.95 },
      floor: paint('timber', [1.36, 1.5, 1.56], 0.12),
      ceiling: paint('timber', [1.9, 2.5, 2.9], 0.1),
      beams: true,
      trim: paint('beam', [0.9, 0.78, 0.62], 0.12),
    },
    pieces,
    people: [
      { x: x1 - 1.22, z: near - 0.62, turn: -0.5, does: 'stand', host: true },
      sitting(tx + 0.05, tz - 0.62, Math.PI / 2),
      sitting(tx - 0.55, z1 - 0.28, -Math.PI / 2),
      sitting(wx - 0.4, wz + 1.12, -Math.PI / 2),
    ],
  };
}
