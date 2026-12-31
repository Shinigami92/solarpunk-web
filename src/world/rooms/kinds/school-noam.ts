import { paint } from '../../architecture/elements.ts';
import { rod } from '../../street/craft.ts';
import { bookStack, wateringCan } from '../../street/goods.ts';
import { wood } from '../../street/kinds.ts';
import type { Vec3 } from '../../surface.ts';
import { hangingPlant, houseplant, rug, sconce } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import { bunting, drawingLine, drawn } from './home-drawings.ts';
import { longTable, roundRug, sitting } from './home-seats.ts';
import { finds, frames, globe } from './home-shelf.ts';
import { CORAL, crayons, CREAM, matt, PLUM, SKY, SUN, TEAL, wallClock } from './home-things.ts';
import { budBox, cardboardCity, jarLight, letterThings, lilyWall } from './school-letters.ts';
import {
  balance,
  marbleRun,
  prism,
  question,
  sandPendulum,
  stickBridge,
} from './school-physics.ts';
import {
  canopy,
  chairsAround,
  cushions,
  glue,
  groupTable,
  LOW,
  lowHooks,
  pencils,
  pictureBoard,
  pictureBooks,
  smallChair,
} from './school-things.ts';
import { handSlate, slate, sum } from './school-slate.ts';
import { clay, fern } from './seeds-plants.ts';
import { lying } from './study-paper.ts';
import { lamp, stoolAt } from './workshop-things.ts';
import { stars, planets, skyPath } from './school-sky.ts';
import { treeRuler, pressedLeaves, cubbies, rocket, saplings } from './school-trees.ts';

const MINT: Vec3 = [0.56, 0.78, 0.68];

/** Noam's class asks questions that nobody can answer, and builds the rest out of cardboard. */
export function noam(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const [corner, middle, far] = room.windows.map(({ z }) => z).toSorted((a, b) => b - a) as [
    number,
    number,
    number,
  ];
  const sill = room.windows[0]!.low + 0.036;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);

  // Today's question faces the door.
  add(
    slate(x0, door.z + 0.25, 0, [1.45, 0.72, 2.1], question),
    lamp(room, x0 + 0.95, door.z - 0.55, 2.35, SUN, 1.5, 0.17),
    lamp(room, x0 + 0.95, door.z + 1.05, 2.35, SUN, 1.5, 0.17),
    wallClock(x0 + 0.004, 2.5, door.z + 0.25, 0, 0.16, CORAL, [10, 20]),
  );

  // Where the class meets, with slates, glue and a bridge that has to hold
  const [ax, az] = [x0 + 3.3, door.z - 0.55];
  add(
    roundRug(ax, az, 1.6, [[0.24, 0.44, 0.5], CREAM, [0.24, 0.44, 0.5], SUN]),
    groupTable(ax, az, 0.78, 6, MINT, (d, rng) => {
      handSlate(d, -0.4, 0.22, 0.4, sum('12-7=5', -0.11, -0.02, 0.05));
      handSlate(d, 0.42, 0.2, 2.6, sum('31+?', -0.09, -0.02, 0.06));
      handSlate(d, 0.05, -0.5, 4.8, sum('6+4=10', -0.115, 0.0, 0.048));
      glue(d, 0.02, 0.12, 0.6);
      glue(d, -0.3, -0.28, 2);
      pencils(d, rng, 0.16, -0.05);
      jarLight(d, rng, -0.08, -0.16);
      crayons(d, rng, 0.3, 0, -0.2, 9, 0.12);
      drawn(d, lying(0.36, 0.002, -0.12, 1.2), 'tree', 0.24);
    }),
    ...chairsAround(ax, az, 0.78, 6, Math.PI / 6, [CORAL, SUN, TEAL, SKY]),
  );

  // The city, with all windows that they have counted
  const [cx, cz] = [x0 + 5.35, middle + 0.75];
  add(
    rug(cx, cz, 1.7, 1.35, [0.72, 0.42, 0.28]),
    longTable(
      cx,
      cz,
      0,
      [1.08, 0.78],
      { tall: 0.5, tint: [1.0, 0.84, 0.64], legs: CORAL },
      (d, rng) => cardboardCity(d, rng, [1.03, 0.73]),
    ),
    planets(cx - 1.4, cz - 1.0, height),
    lamp(room, cx, cz + 0.1, 1.95, CORAL, 2.2, 0.24),
    {
      x: cx - 1.42,
      z: cz + 0.35,
      solid: { hx: 0.17, hz: 0.17, top: 0.42, walkable: true },
      draw: (d) => stoolAt(d, 0, 0, 0.42, SUN),
    },
  );

  // Thirty-one letters to the Solar Lily
  const lily = corner - 1.75;
  add(
    lilyWall(x0, lily, 0),
    budBox(x0 + 0.42, lily + 1.35),
    sconce(x0, 2.72, lily - 1.45, 0, 1.5),
    sconce(x0, 2.72, lily + 1.45, 0, 1.3),
    groupTable(x0 + 1.75, lily - 0.1, 0.6, 5, SUN, (d, rng) => {
      letterThings(d, rng);
      pencils(d, rng, 0.02, 0.0);
      jarLight(d, rng, -0.14, 0.02);
      jarLight(d, rng, 0.3, -0.08);
      glue(d, 0.12, -0.05, 1);
    }),
    ...chairsAround(x0 + 1.75, lily - 0.1, 0.6, 4, 0.5, [TEAL, CORAL, CREAM, PLUM]),
  );

  // A story below a roof of cloth
  const [rx, rz] = [x0 + 1.75, z1 - 1.45];
  add(
    roundRug(rx, rz, 1.35, [
      [0.62, 0.3, 0.36],
      [0.9, 0.7, 0.4],
      [0.62, 0.3, 0.36],
    ]),
    canopy(rx, rz, height, 1.15, [PLUM, [0.9, 0.68, 0.36]]),
    cushions(rx, rz - 0.1, 0.72, 6, [SUN, CORAL, TEAL, CREAM, SKY]),
    pictureBooks(rx + 0.15, z1 - 0.18, -Math.PI / 2, 1.0),
    {
      x: rx - 1.35,
      z: rz + 0.95,
      solid: { hx: 0.15, hz: 0.15, top: 0.5 },
      draw: (d, rng) => bookStack(d, rng, 0, 0, 0, 7),
    },
  );

  // Physics: what falls, rolls and swings
  add(
    marbleRun(x0 + 2.15, z0, Math.PI / 2),
    sandPendulum(x0 + 1.15, z0 + 2.05),
    lamp(room, x0 + 2.2, z0 + 1.0, 2.35, TEAL, 1.9, 0.2),
    rug(x0 + 4.55, z0 + 1.95, 1.25, 1.1, [0.3, 0.42, 0.36]),
    longTable(
      x0 + 4.55,
      z0 + 1.95,
      0,
      [0.95, 0.42],
      { tall: LOW, tint: TEAL, legs: [0.93, 0.78, 0.5] },
      (d, rng) => {
        stickBridge(d.at(-0.5, 0, 0.12, 0), rng, 0.3);
        prism(d.at(0.42, 0, -0.16, 0.2));
        balance(d.at(0.62, 0, 0.22, Math.PI / 2 - 0.3), rng);
        glue(d, -0.12, 0.26, 1.7);
        finds(d, rng, -0.2, 0, -0.24, 6);
        jarLight(d, rng, 0.12, 0.1);
      },
    ),
    ...[-0.6, 0.05, 0.7].map((a, k) =>
      smallChair(x0 + 4.55 + a, z0 + 2.62, -Math.PI / 2 + (k - 1) * 0.12, [CORAL, SUN, SKY][k]!),
    ),
    smallChair(x0 + 4.2, z0 + 1.3, Math.PI / 2, PLUM),
    lamp(room, x0 + 4.55, z0 + 1.95, 1.95, SUN, 2.1, 0.22),
  );

  // They have drawn you. You have green hair and can fly.
  add(
    pictureBoard(
      x0,
      z0 + 2.35,
      0,
      1.25,
      [0.95, 2.35],
      [0.86, 0.66, 0.36],
      [
        ['hero', 0, 1.7, 0.82],
        ['tram', -0.86, 2.04, 0.42],
        ['lily', -0.84, 1.62, 0.4],
        ['house', -0.82, 1.2, 0.38],
        ['rainbow', 0.84, 2.04, 0.42],
        ['family', 0.86, 1.62, 0.42],
        ['tree', 0.82, 1.2, 0.36],
        ['cat', -0.34, 1.16, 0.32],
        ['boat', 0.32, 1.16, 0.32],
        ['kite', 0.3, 2.18, 0.26],
      ],
    ),
    sconce(x0, 2.62, z0 + 2.35, 0, 1.5),
  );

  // Every child has planted a tree.
  const pots = [CORAL, SUN, TEAL, CREAM, SKY];
  add(
    saplings(x1, sill, middle, 8, 0.29, pots),
    saplings(x1, sill, corner, 7, 0.29, pots.toReversed()),
    saplings(x1, sill, far, 8, 0.29, pots),
    treeRuler(x1 - 2.35, z1, -Math.PI / 2, height, 1.9),
    {
      x: x1 - 1.75,
      z: z1 - 0.32,
      solid: { hx: 0.18, hz: 0.18, top: 0.3 },
      draw: (d) => wateringCan(d, 0, 0, 0, 0.8, SUN),
    },
    houseplant(x1 - 0.62, z1 - 0.55, 1.5, CORAL),
    ...frames(x1 - 3.7, z1, -Math.PI / 2, [
      [-0.3, 1.5, 0.4, 0.5],
      [0.22, 1.62, 0.4, 0.3],
      [0.22, 1.24, 0.3, 0.24],
    ]),
  );

  // What grows on them, and a box for everybody
  add(
    pressedLeaves(x0 + 5.35, 1.56, z0, Math.PI / 2, [6, 3]),
    cubbies(x0 + 5.35, z0, Math.PI / 2, 6, [CORAL, SUN, TEAL, SKY, PLUM], (d, rng) => {
      rocket(d, 0, -0.86, 1);
      globe(d, 0, 0, -0.38, 0.13);
      clay(d.at(0, 0, 0.02, 0), 0.085, 0.13, TEAL);
      fern(d.at(0, 0.11, 0.02, 0), rng, 0.42);
      for (const b of [0.34, 0.5]) jarLight(d, rng, 0.02, b);
      bookStack(d, rng, 0, 0, 0.82, 5);
    }),
    lamp(room, x0 + 6.6, z0 + 1.15, 2.35, CORAL, 1.5, 0.18),
  );

  // Coats, bags and boots, as low as their owners
  add(
    lowHooks(x1 - 1.9, z0, Math.PI / 2, 11, 7),
    lowHooks(x1, (door.z - door.half + far + 1.44) / 2 - 0.42, Math.PI, 3, 2),
    hangingPlant(room, x1 - 0.45, middle - 1.75, 2.15, SUN),
    hangingPlant(room, x1 - 0.45, corner + 0.9, 2.2, TEAL),
    {
      x: x1 - 0.55,
      z: corner + 0.1,
      solid: { hx: 0.24, hz: 0.45, top: LOW },
      draw: (d, rng) => {
        wood(d, 0.3);
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            rod(d, [a * 0.2, 0, b * 0.4], [a * 0.19, LOW - 0.02, b * 0.38], 0.02, 6);
        rod(d, [0, LOW - 0.03, -0.0], [0, LOW, 0], 0.02, 4);
        matt(d, SKY);
        d.quad([-0.25, LOW, -0.47], [-0.25, LOW, 0.47], [0.25, LOW, 0.47], [0.25, LOW, -0.47]);
        const top = d.at(0, LOW, 0, 0);
        globe(top, 0, 0, -0.16, 0.17);
        bookStack(top, rng, 0, 0, 0.24, 4);
      },
    },
    {
      x: 0,
      z: 0,
      draw(d, rng) {
        drawingLine(
          d,
          rng,
          [x0 + 0.1, 2.72, door.z - 1.35],
          [x0 + 0.1, 2.72, z0 + 3.9],
          ['duck', 'flowers', 'beetle'],
          0.28,
        );
        bunting(d, [x0 + 2.4, 2.86, z1 - 0.06], [x1 - 2.6, 2.86, z1 - 0.06], 15);
        bunting(d, [x0 + 0.4, 2.86, z0 + 0.06], [x0 + 5.1, 2.86, z0 + 0.06], 15);
        bunting(d, [x0 + 5.1, 2.86, z0 + 0.06], [x1 - 0.3, 2.86, z0 + 0.06], 15);
      },
    },
    stars(x0, x1, z0, z1, height),
    skyPath([x1 - 1.15, door.z - 0.05], [ax + 1.95, az + 0.3]),
  );

  return {
    finish: {
      wall: paint('plaster', [0.98, 1.12, 1.0], 0.08),
      dado: { paint: paint('plaster', [0.3, 0.56, 0.52], 0.08), height: 0.7 },
      floor: paint('beam', [1.14, 1.2, 1.16], 0.1),
      ceiling: paint('plaster', [0.26, 0.62, 1.4], 0.01),
      beams: false,
      trim: paint('beam', [1.0, 0.86, 0.66], 0.1),
    },
    pieces,
    people: [
      { x: x0 + 1.25, z: door.z + 2.15, turn: 0.1, does: 'stand', host: true },
      sitting(cx - 1.42, cz + 0.35, 0, -0.04),
      { x: x0 + 2.75, z: z0 + 1.0, turn: -Math.PI / 2 - 0.4, does: 'stand' },
      { x: x0 + 2.75, z: lily + 0.55, turn: Math.PI + 0.35, does: 'tend' },
    ],
  };
}
