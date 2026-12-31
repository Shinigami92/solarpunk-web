import { paint } from '../../architecture/elements.ts';
import { rod, slab, strokes } from '../../street/craft.ts';
import type { Vec3 } from '../../surface.ts';
import { houseplant, pendant, sconce, wallBench } from '../furniture.ts';
import { houseNumber } from '../houses.ts';
import type { Furnish, Person, Piece, Room, RoomPlan } from '../room.ts';
import { boot } from './home-cloth.ts';
import { hammock, lifebuoy, seaChest } from './home-boats.ts';
import { lie, matt, shade, turned } from './home-things.ts';
import { sandals } from './bath-things.ts';
import { kite, kiteBench, reels } from './school-kites.ts';
import { shine } from './seeds-nursery.ts';
import { coffee } from './sails-figure.ts';
import { halfPlait, knotBoard, ropeWalk, ropeWall } from './sails-knots.ts';
import { LOFT, loftFloor, sailTable, TEAR } from './sails-loft.ts';
import { mast } from './sails-mast.ts';
import { millShelf } from './sails-mills.ts';
import {
  AMBER,
  bagHeap,
  CANVAS,
  FLAME,
  heavyCoil,
  NAVY,
  RAINBOW,
  sailBag,
  SEA,
} from './sails-things.ts';
import { ringPart, sunCloth, windPlan } from './sails-ring.ts';
import { rigging, rollWall, secondLife, silk, stowed } from './sails-wind.ts';
import { wood } from '../../street/kinds.ts';
import {
  anchor,
  barrel,
  compassRose,
  FOAM,
  gangway,
  hatch,
  helm,
  PORT,
  porthole,
  ribs,
  signals,
} from './sails-ship.ts';
import { shipLantern } from './theatre-stage.ts';
import { tag } from './workshop-goods.ts';
import { benchAt, mug, onTable, stool } from './workshop-things.ts';

const QUARTER = Math.PI / 2;

/** Two sail lofts: a bright one for the wind turbine, and one that believes to be a ship. */
export const sails: Furnish = (room) => (houseNumber(room.lot) === 0 ? ragna(room) : joost(room));

/** Shoes stay at the door, as the floor is a sail. */
function shoes(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.16, hz: 0.52, top: 0.52 },
    draw(d) {
      for (const [k, y] of [0.12, 0.34, 0.52].entries()) {
        wood(d, 0.2 + k * 0.3);
        slab(d, 0, y - 0.022, 0, 0.155, y, 0.5, 0, { bevel: 0.004 });
      }
      wood(d, 0.6);
      for (const s of [-1, 1]) slab(d, 0, 0, s * 0.5, 0.16, 0.52, 0.014, 0, { bevel: 0.004 });
      const tints: readonly Vec3[] = [FLAME, NAVY, SEA, [0.4, 0.24, 0.14], AMBER, [0.5, 0.2, 0.36]];
      for (let k = 0; k < 6; k++) {
        const [b, y] = [0.33 - (k % 3) * 0.33, k < 3 ? 0.12 : 0.34];
        if (k === 4) continue;
        for (const s of [-1, 1])
          boot(d, -0.06, y, b + s * 0.058, 0, tints[k]!, 0.82, k === 1 ? 0.2 : 0.11);
      }
      sandals(d, -0.02, 0.52, 0.2, 0.1, FLAME);
      // One pair was in a hurry.
      boot(d, 0.34, 0, 0.12, 0.5, [0.5, 0.2, 0.36], 0.85, 0.12);
      boot(d, 0.42, 0, 0.36, -0.7, [0.5, 0.2, 0.36], 0.85, 0.12);
    },
  };
}

/** Table on which kites are mended while the turbine rests. */
function kiteTable(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.42, hz: 0.82, top: 0.8 },
    draw(d, rng) {
      benchAt(d, 0.42, 0.82, 0.8, 0);
      kiteBench(d.at(0, 0.8, 0, 0));
      for (let k = 0; k < 3; k++)
        sailBag(
          d.at(0, 0.225, 0, 0),
          0,
          -0.5 + k * 0.5,
          0.18,
          0.4,
          [SEA, CANVAS, AMBER][k]!,
          [CANVAS, FLAME, NAVY][k]!,
          rng.range(0, 6),
        );
    },
  };
}

/** Ragna's loft at the wind park. Everything big in here lies on the floor. */
function ragna(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height, windows } = room;
  const pieces: Piece[] = [];
  const [fx, fz] = [x0 + 5.75, door.z + 0.1];
  pieces.push(loftFloor(fx, fz));
  pieces.push(sailTable(fx - LOFT.hx - 0.42, fz + 0.5));
  pieces.push(millShelf(x0, fz + 0.45, 1.38, 2.75));

  // On the right: cloth, ropes and the plan
  pieces.push(windPlan(x0, 1.75, fz - 3.9, 0));
  pieces.push(sconce(x0, 2.55, fz - 3.9, 0, 1));
  pieces.push(rigging(room, x0, z0 + 2.3, 1.35));
  pieces.push(heavyCoil(x0 + 0.62, z0 + 0.7, 0.34, 6, [0.72, 0.56, 0.36]));
  pieces.push(rollWall(x0 + 5.2, z0 + 0.43, QUARTER, 9, 5, RAINBOW));
  pieces.push(stowed(room, x0 + 2.2, z0 + 2.6, 2.1, height - 0.52, [FLAME, CANVAS]));
  pieces.push(bagHeap(x1 - 0.42, windows[3]!.z, Math.PI, [SEA, CANVAS, FLAME]));

  pieces.push(ringPart(x1 - 2.2, z0 + 2.75, 0.5));

  // On the left: what becomes of a sail
  pieces.push(silk(x0, fz + 5.6, height, 1.55));
  pieces.push(secondLife(x0 + 5.4, z1, -QUARTER));
  pieces.push(wallBench(x0 + 6.15, z1 - 0.26, -QUARTER, 1.0, SEA));
  pieces.push(kiteTable(x0 + 4.1, fz + 7.3, 0.15));
  const hung = (a: number, b: number): Vec3 => [a, height - 0.62, b];
  pieces.push(
    kite(height, {
      kind: 'bird',
      at: hung(x0 + 7.4, fz + 6.6),
      turn: 0.5,
      lean: 0.35,
      size: 0.95,
      tints: [SEA, [0.3, 0.5, 0.72], CANVAS],
    }),
  );
  pieces.push(
    kite(height, {
      kind: 'diamond',
      at: hung(x0 + 3.1, fz + 7.6),
      turn: 1.2,
      lean: 0.5,
      size: 0.9,
      tints: [FLAME, AMBER, CANVAS],
    }),
  );
  pieces.push(
    kite(height, {
      kind: 'delta',
      at: hung(x0 + 9.3, fz + 8.5),
      turn: 2.4,
      lean: 0.3,
      size: 0.8,
      tints: [AMBER, FLAME, CANVAS],
    }),
  );
  pieces.push(
    kite(height, {
      kind: 'fish',
      at: hung(x0 + 9.2, fz + 4.4),
      turn: -0.6,
      lean: 0.2,
      size: 0.9,
      tints: [FLAME, AMBER, SEA],
    }),
  );
  pieces.push({ x: x0, y: 1.6, z: z1 - 1.3, draw: (d, rng) => reels(d, rng, 6) });
  pieces.push(houseplant(x0 + 0.5, z1 - 0.55, 1.15, SEA));
  pieces.push(bagHeap(x1 - 0.42, windows[1]!.z, Math.PI, [CANVAS, FLAME, NAVY]));
  pieces.push(houseplant(x1 - 0.5, z1 - 0.5, 0.95, CANVAS));

  pieces.push(sunCloth(x1 - 2.1, fz + 7.2, 0.3));

  // At the door
  pieces.push(shoes(x1 - 0.18, door.z + 1.75, Math.PI));

  const coral = shade(FLAME, 1.1);
  for (const [a, b, tint, power] of [
    [fx + 0.3, fz - 2.5, coral, 2.6],
    [fx + 0.3, fz + 2.3, coral, 2.6],
    [x0 + 4.1, fz + 7.3, AMBER, 2.5],
    [x0 + 5.4, z0 + 2.4, AMBER, 2.5],
    [x1 - 1.7, fz + 4.1, SEA, 2.3],
    [x1 - 1.7, fz - 4.3, SEA, 2.3],
  ] as const)
    pieces.push(pendant(room, a, b, 2.22, tint, power));
  pieces.push(shine(x0 + 1.2, 2.5, fz + 0.4, 2.4));
  pieces.push(shine(x0 + 1.6, 2.2, fz + 5.6, 2.2));
  pieces.push(shine(x0 + 1.5, 2.2, z0 + 2.2, 2.2));

  const [tx, tz] = [fx + TEAR[0], fz + TEAR[1]];
  const people: Person[] = [
    { x: tx - 0.95, z: tz - 0.1, y: LOFT.top, turn: 0.05, does: 'stand', host: true },
    { x: fx - LOFT.hx - 1.14, z: fz + 0.55, turn: 0, does: 'sit' },
    { x: fx + 1.6, z: fz + 3.1, y: LOFT.top, turn: Math.PI + 0.4, does: 'tend' },
    { x: x0 + 5.7, z: z1 - 0.3, turn: -QUARTER, does: 'sit' },
    { x: x0 + 3.35, z: fz + 7.2, turn: 0.15, does: 'stand' },
    { x: x1 - 2.9, z: fz + 7.9, turn: -0.5, does: 'tend' },
  ];
  return {
    finish: {
      wall: paint('plaster', [0.6, 1.02, 1.55], 0.06),
      floor: paint('timber', [2.0, 2.7, 3.3], 0.1),
      ceiling: paint('plaster', [1.4, 1.68, 1.95], 0.06),
      beams: true,
      trim: paint('beam', [1.7, 2.3, 3.0], 0.1),
    },
    pieces,
    people,
  };
}

/** Table on a barrel, with a chart, a plait that is half done, and stools. */
function barrelTable(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.42, hz: 0.42, top: 0.76 },
    glow: { y: 1.6, power: 1.5 },
    draw(d, rng) {
      barrel(d, 0, 0, 0.3, 0.72);
      wood(d, 0.3);
      turned(
        d,
        0,
        0.72,
        0,
        [
          [0.46, 0],
          [0.475, 0.012],
          [0.475, 0.03],
          [0.46, 0.04],
          [0, 0.04],
        ],
        24,
      );
      halfPlait(d.at(0.17, 0, 0.12, 0.5), rng, 0.76);
      mug(d, -0.24, 0.76, 0.18, PORT);
      mug(d, -0.1, 0.76, -0.3, SEA);
      // The way of the ferry on a small chart
      const own = d.at(-0.03, 0.763, -0.08, 0.35);
      matt(own, [0.9, 0.82, 0.64]);
      lie(own, 0, 0, 0, 0.15, 0.2);
      strokes(
        own,
        onTable(0, 0.0015, 0),
        [
          [
            [-0.16, -0.08],
            [-0.08, 0.02],
            [0.02, -0.03],
            [0.1, 0.07],
            [0.16, 0.05],
          ],
        ],
        0.004,
      );
      matt(own, SEA);
      strokes(
        own,
        onTable(0, 0.001, 0),
        [
          [
            [-0.17, 0.05],
            [-0.05, 0.08],
            [0.06, 0.03],
            [0.17, 0.1],
          ],
          [
            [-0.17, -0.1],
            [-0.03, -0.08],
            [0.1, -0.04],
            [0.17, -0.06],
          ],
        ],
        0.007,
      );
    },
  };
}

/** The three sails that came in since breakfast, with a paper that says whose they are. */
function threeSails(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.42, hz: 1.05, top: 0.8 },
    draw(d) {
      wood(d, 0.3);
      slab(d, 0, 0.1, 0, 0.4, 0.15, 1.05, 0, { bevel: 0.008 });
      for (const a of [-0.3, 0.3])
        for (const b of [-0.85, 0.85]) {
          matt(d, [0.16, 0.16, 0.18]);
          rod(d, [a, 0.055, b - 0.03], [a, 0.055, b + 0.03], 0.055, 10);
        }
      const looks: readonly (readonly [Vec3, Vec3])[] = [
        [[0.16, 0.34, 0.5], FOAM],
        [AMBER, PORT],
        [CANVAS, SEA],
      ];
      for (const [k, [tint, band]] of looks.entries()) {
        const own = d.at(0, 0.15, 0.68 - k * 0.68, k * 0.7);
        sailBag(own, 0, 0, 0.31, 0.78 - 0.07 * k, tint, band, k * 2);
        tag(own, [0.09, 0.66 - 0.07 * k, 0.02], 0);
      }
    },
  };
}

/** Joost's loft at the canals. The floor creaks like a deck, so everybody calls it a ship. */
function joost(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height, windows } = room;
  const pieces: Piece[] = [];
  // Ribs stand where the beams are.
  const beams = 7;
  const bay = (z1 - z0) / beams;
  const at = (k: number): number => z0 + bay * (k + 0.5);
  pieces.push(
    ribs(
      room,
      Array.from({ length: beams }, (_, k) => at(k)),
      [1.1, 3.1, 5.1, 7.1, 9.0].map((a) => x0 + a),
    ),
  );

  const [mx, mz] = [x0 + 4.35, (at(2) + at(3)) / 2 - 0.1];
  pieces.push(mast(room, mx, mz));
  pieces.push(compassRose(x1 - 2.45, door.z - 0.05, 0.95));
  pieces.push(hatch(x0 + 5.0, 2.35, 0.12));
  pieces.push(gangway(x1 - 1.05, door.z - 1.02, 1.5));
  pieces.push(
    lifebuoy(x1, 1.75, (windows[1]!.z + windows[1]!.half + door.z - door.half) / 2, Math.PI),
  );

  // Straight ahead: the knots, and left of them the lady with the coffee
  pieces.push(knotBoard(x0, 1.72, (at(3) + at(4)) / 2, 0));
  pieces.push(coffee(x0 + 0.29, (at(4) + at(5)) / 2, 0.8));
  pieces.push(porthole(x0, 1.75, (at(2) + at(3)) / 2, 0, 'ferry'));
  pieces.push(porthole(x0, 1.75, (at(1) + at(2)) / 2, 0, 'whale'));
  pieces.push(porthole(x0, 1.75, (at(0) + at(1)) / 2, 0, 'lighthouse'));
  pieces.push(seaChest(x0 + 0.34, (at(2) + at(3)) / 2, 0));
  pieces.push(anchor(x0 + 0.19, (at(0) + at(1)) / 2, 0));
  pieces.push(heavyCoil(x0 + 0.75, z0 + 0.62, 0.36, 7, [0.76, 0.6, 0.4]));
  pieces.push(heavyCoil(x0 + 0.62, at(1) + 0.75, 0.26, 4, FOAM));

  // On the right: how a rope begins
  pieces.push(ropeWalk(x0 + 4.1, z0 + 0.42, QUARTER, 1.75));
  pieces.push(ropeWall(x0 + 4.1, 1.95, z0 + 0.02, QUARTER, 0.95));
  pieces.push(porthole(x0 + 2.1, 1.75, z0, QUARTER, 'moon'));
  pieces.push(porthole(x0 + 6.1, 1.75, z0, QUARTER, 'ferry'));
  pieces.push(threeSails(x1 - 0.75, windows[1]!.z - 0.4, Math.PI));

  // On the left: a hammock, a table, and the wheel with a view of the canal
  const post = x0 + 3.5;
  pieces.push(hammock([x0 + 0.16, 1.92, at(6)], [post - 0.05, 1.92, at(6) - 0.12]));
  pieces.push({
    x: post,
    z: at(6) - 0.12,
    solid: { hx: 0.08, hz: 0.08, top: 3 },
    glow: { x: 0.2, y: 2.0, power: 1.4 },
    draw(d) {
      d.use('beam', [1.05, 0.8, 0.54], 0.12, 0.5);
      slab(d, 0, 0, 0, 0.07, height, 0.07, 0, { bevel: 0.01 });
      shipLantern(d, 0.24, 1.78, 0, 0.26);
      d.use('brass', [1, 0.86, 0.6], 0.1, 0.3);
      d.tube(
        [
          [0.06, 2.05, 0],
          [0.16, 2.12, 0],
          [0.24, 2.08, 0],
        ],
        0.009,
        5,
      );
    },
  });
  pieces.push(porthole(x0 + 6.1, 1.75, z1, -QUARTER, 'lighthouse'));
  pieces.push(porthole(x0 + 8.05, 1.75, z1, -QUARTER, 'whale'));
  pieces.push(barrelTable(x0 + 5.7, z1 - 1.75, 0.4));
  pieces.push(stool(x0 + 5.75, z1 - 0.95, 0.46, PORT));
  pieces.push(stool(x0 + 6.45, z1 - 2.1, 0.46, SEA));
  pieces.push(helm(x1 - 0.85, windows[0]!.z, 0));

  // Lanterns on the beams, and flags from the mast to the front
  for (const [a, k, low, power] of [
    [x0 + 1.7, 3, 2.28, 2.3],
    [x0 + 6.4, 2, 2.2, 2.5],
    [x0 + 6.3, 4, 2.2, 2.5],
    [x0 + 2.6, 1, 2.2, 2.4],
    [x1 - 1.7, 0, 2.2, 2.3],
    [x1 - 1.9, 6, 2.2, 2.3],
    [x0 + 2.4, 5, 2.2, 2.3],
  ] as const)
    pieces.push({
      x: a,
      z: at(k),
      glow: { y: low, power },
      draw(d) {
        shipLantern(d, 0, low, 0, 0.3);
        d.use('iron', [0.3, 0.3, 0.32], 0.1, 0.3);
        d.tube(
          [
            [0, low + 0.36, 0],
            [0, height - 0.16, 0],
          ],
          0.007,
          4,
        );
      },
    });
  pieces.push(signals([mx + 0.1, 2.86, mz + 0.3], [x1 - 0.1, 2.84, z1 - 0.6], 0.16, 9));
  pieces.push(signals([mx + 0.1, 2.86, mz - 0.3], [x1 - 0.1, 2.84, z0 + 0.6], 0.16, 8));

  // Light from the water, which nobody can explain
  for (const [a, y, b] of [
    [x1 - 2.2, 2.3, 0.4],
    [x0 + 1.6, 1.7, z0 + 1.7],
    [x0 + 1.3, 2.3, 0.9],
    [mx + 1.6, 2, mz + 1.7],
  ] as const)
    pieces.push(shine(a, y, b, 2.2));

  const people: Person[] = [
    { x: mx + 1.5, z: mz - 1.5, turn: 0.35, does: 'stand', host: true },
    { x: x0 + 5.75, z: z1 - 0.95, turn: -QUARTER, does: 'sit' },
    { x: x0 + 6.45, z: z1 - 2.1, turn: 2.7, does: 'sit' },
    { x: x0 + 1.45, z: (at(3) + at(4)) / 2 + 0.2, turn: Math.PI, does: 'stand' },
    { x: x0 + 3.1, z: z0 + 1.1, turn: -QUARTER, does: 'stand' },
  ];
  return {
    finish: {
      wall: paint('plaster', [0.15, 0.37, 0.62], 0.1),
      dado: { paint: paint('plaster', [1.05, 1.24, 1.4], 0.1), height: 1.02 },
      floor: paint('timber', [1.75, 1.5, 1.1], 0.08),
      ceiling: paint('plaster', [1.35, 1.6, 1.82], 0.08),
      beams: true,
      trim: paint('beam', [1.12, 0.84, 0.56], 0.12),
    },
    pieces,
    people,
  };
}
