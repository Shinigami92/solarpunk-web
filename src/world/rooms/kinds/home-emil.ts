import { paint } from '../../architecture/elements.ts';
import { fine, rod, slab } from '../../street/craft.ts';
import { bookStack } from '../../street/goods.ts';
import { wood } from '../../street/kinds.ts';
import type { Vec3 } from '../../surface.ts';
import { houseplant, rug, sconce, shelves } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import { COATS, curledCat } from './home-cat.ts';
import { armchair, coatRack, couch, curtain, curtainRail, foldedPile, puff } from './home-cloth.ts';
import { hangingCup, kitchenRow, larder, utensils, wallShelf } from './home-kitchen.ts';
import { longTable, roundRug, roundTable, seat, sitting, tableLamp } from './home-seats.ts';
import { household } from './home-shelf.ts';
import {
  cloth,
  CORAL,
  CREAM,
  flat,
  glaze,
  jug,
  LINEN,
  matt,
  openBook,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { breadBoard, kettle } from './home-food.ts';
import {
  chess,
  fieldMirror,
  fortyYears,
  mirrorWall,
  roofWire,
  roundMirror,
  spoons,
  sunCatcher,
  sunflower,
} from './home-sun.ts';
import { lightDiary, longClock, wallDial } from './home-hours.ts';
import { tiles } from './pottery-things.ts';
import { binoculars } from './study-watch.ts';
import { radio } from './workshop-goods.ts';
import { lamp, mug, posed, UP } from './workshop-things.ts';

const DUSK: Vec3 = [0.24, 0.34, 0.46];
const GOLD: Vec3 = [0.9, 0.66, 0.2];

/** Emil polished the mirrors for forty years. His house still follows the sun. */
export function emil(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const near = Math.max(...room.windows.map(({ z }) => z));
  const far = Math.min(...room.windows.map(({ z }) => z));
  const sill = room.windows[0]!.low + 0.036;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);

  // At four a spot of light walks across this wall.
  add(
    wallDial(x0, door.z, 1.95, 1.0),
    // Its length runs along the wall, and what lies on it looks into the room.
    longTable(x0 + 0.24, door.z, Math.PI / 2, [1.2, 0.2], { tall: 0.62, legs: DUSK }, (d, rng) => {
      for (const [k, [b, r]] of (
        [
          [-0.85, 0.09],
          [-0.6, 0.06],
          [0.72, 0.1],
        ] as const
      ).entries())
        roundMirror(
          d,
          [b, r + 0.012, 0.03],
          [0, 0.25, -1],
          r,
          (['brass', CORAL, 'wood'] as const)[k]!,
        );
      bookStack(d, rng, -0.1, 0, 0, 4);
      lightDiary(d.at(0.32, 0, -0.01, -Math.PI / 2), rng);
    }),
    ...[-1, 1].map((s): Piece => ({
      x: x0 + 0.24,
      y: 0.62,
      z: door.z + s * 1.02,
      glow: { x: 0.5, y: 0.5, power: 1.5 },
      draw: (d) => tableLamp(d, 0, 0, 0, s > 0 ? GOLD : DUSK, CREAM, 1.15),
    })),
    roundRug(x0 + 3.0, door.z - 0.1, 1.35, [DUSK, GOLD, [0.92, 0.8, 0.5], GOLD]),
    longClock(x0, door.z + 2.45, 0, [3, 52]),
  );

  // Now he polishes the spoons.
  const [tx, tz] = [x1 - 3.3, door.z + 2.35];
  add(
    rug(tx, tz, 1.75, 1.25, [0.5, 0.56, 0.6]),
    longTable(tx, tz, 0, [1.15, 0.45], { legs: DUSK }, (d, rng) => {
      spoons(d, rng);
      mug(d, -0.72, 0, -0.26, SUN);
    }),
    lamp(room, tx, tz, 1.82, GOLD, 2.6, 0.27),
    seat(tx - 0.45, tz + 0.7, -Math.PI / 2, 'ladder', undefined, GOLD),
    seat(tx + 0.5, tz + 0.72, -Math.PI / 2 + 0.15, 'ladder', DUSK, CREAM),
    seat(tx - 0.1, tz - 0.72, Math.PI / 2, 'spindle', undefined, SKY),
  );

  // One of the mirrors came home with him.
  add(
    fieldMirror(x1 - 1.0, near + 0.35, Math.PI + 0.5, 0.56, 0.2),
    sunCatcher(x1 - 0.42, near - 0.9, height, 1.35),
    flowers(x1 - 0.38, near + 1.4, GOLD, 1.35),
    flowers(x1 - 0.36, near - 1.55, CORAL, 1.15),
    flowers(x1 - 0.4, far + 1.55, TEAL, 1.45),
  );

  // Where the sun is, or where it will be in five minutes
  add(
    armchair(x1 - 1.55, far + 0.05, -0.35, {
      tint: GOLD,
      cushions: [CREAM],
      extra: (d) => curledCat(d, 0.1, 0.45, 0, 1.2, COATS.cream, 0.85),
    }),
    footstool(x1 - 0.75, far - 0.25),
    roundTable(x1 - 1.5, far + 0.95, 0.27, { tall: 0.5 }, (d) => {
      mug(d, 0.08, 0, 0.1, CORAL);
      openBook(d, -0.03, 0.004, -0.06, 0.4, DUSK);
    }),
    { x: x1 - 0.05, y: sill, z: far + 0.55, turn: 0.4, draw: binoculars },
    {
      x: x1 - 0.13,
      y: 2.72,
      z: far,
      draw(d) {
        curtainRail(d, 1.72);
        curtain(d, 1.5, 0.22, 1.9, [0.86, 0.72, 0.42]);
        curtain(d, -1.5, 0.22, 1.9, [0.86, 0.72, 0.42]);
      },
    },
  );

  // Forty years, and the wire from the roof with one lamp and one song
  add(
    fortyYears(x0 + 2.55, 1.82, z0, Math.PI / 2, [10, 4]),
    couch(x0 + 2.55, z0 + 0.48, Math.PI / 2, 0.98, { tint: DUSK, cushions: [GOLD, LINEN, CORAL] }),
    longTable(
      x0 + 4.35,
      z0 + 0.3,
      Math.PI / 2 + Math.PI / 2,
      [0.42, 0.24],
      { tall: 0.62, legs: GOLD },
      (d) => {
        radio(d, 0.16, 0, 0, -Math.PI / 2, GOLD);
        tableLamp(d, -0.2, 0, 0.02, TEAL, CREAM, 1.25);
      },
    ),
    { x: x0 + 4.15, y: 1.0, z: z0 + 0.4, glow: { y: 0.1, power: 1.7 }, draw: () => undefined },
    roofWire(x0 + 4.35, z0, Math.PI / 2, height, [
      [0.03, 1.1, 0.04],
      [0.05, 0.75, 0.08],
      [0.14, 0.64, 0.14],
    ]),
    shelves(x0 + 0.17, z0 + 1.35, 0, {
      half: 0.75,
      deep: 0.32,
      tall: 1.95,
      levels: [0.06, 0.46, 0.84, 1.2, 1.56],
      fill: household(
        ['books', 'boxes', 'books', 'mixed', 'photos', 'books', 'jugs', 'books', 'plant', 'books'],
        0.32,
      ),
    }),
  );

  // A game of chess that has lasted since spring
  const [cx, cz] = [x0 + 2.7, door.z - 2.75];
  add(
    roundTable(cx, cz, 0.42, {}, chess),
    seat(cx - 0.72, cz, 0, 'cross', undefined, GOLD),
    seat(cx + 0.72, cz, Math.PI, 'cross', undefined, SKY),
    lamp(room, cx, cz, 1.95, TEAL, 1.8, 0.2),
  );

  // Small kitchen, large collection of mirrors
  const cook = x0 + 2.0;
  add(
    kitchenRow(
      cook,
      z1,
      -Math.PI / 2,
      ['drawers', 'sink', 'door', 'oven', 'curtain'],
      {
        front: [0.42, 0.52, 0.58],
        other: [0.48, 0.58, 0.62],
        top: 'wood',
        curtain: GOLD,
        oven: CREAM,
      },
      (d, rng) => {
        kettle(d, 0.42, 0.008, -0.48, 2.5, SUN);
        breadBoard(d, rng, 0.34, 0, -1.2, 0.2);
        jug(d, 0.2, 0, 0.1, 1, CREAM, 1);
      },
    ),
    tiles(cook, z1, -Math.PI / 2, 1.55, [0.92, 1.3], 0.125, (i, j) =>
      (i + j) % 4 === 0 ? GOLD : [0.9, 0.9, 0.84],
    ),
    wallShelf(
      cook + 0.3,
      1.62,
      z1,
      -Math.PI / 2,
      0.95,
      0.24,
      larder(0.95, [
        [0.86, 0.66, 0.2],
        [0.62, 0.3, 0.12],
        [0.4, 0.46, 0.2],
      ]),
      (o, _b, k) => hangingCup(o, [SKY, GOLD, CREAM, PLUM][k % 4]!),
    ),
    utensils(cook - 1.1, 1.62, z1, -Math.PI / 2, 0.3, GOLD),
    sconce(cook, 2.25, z1, -Math.PI / 2, 1.4),
    mirrorWall(x1 - 2.5, z1, -Math.PI / 2, [
      [0, 1.72, 0.36, 'brass'],
      [-0.62, 1.95, 0.2, 'wood'],
      [0.6, 1.98, 0.22, GOLD],
      [0.52, 1.42, 0.15, 'brass'],
      [-0.55, 1.42, 0.24, DUSK],
      [0.98, 1.62, 0.13, 'wood'],
      [-1.02, 1.72, 0.14, 'brass'],
      [0.1, 2.32, 0.13, CORAL],
      [-0.36, 2.4, 0.09, 'brass'],
      [1.02, 2.12, 0.1, 'brass'],
      [-0.98, 2.16, 0.12, TEAL],
    ]),
    polish(x1 - 2.5, z1 - 0.26),
    houseplant(x0 + 0.42, z1 - 0.42, 1.2, SUN),
    coatRack(x1, door.z + 1.42, Math.PI, {
      half: 0.36,
      high: 1.7,
      coats: [
        [0.16, 1, DUSK],
        [-0.18, 1, GOLD],
      ],
      boots: [[0.05, 1, [0.26, 0.15, 0.1]]],
    }),
  );

  return {
    finish: {
      wall: paint('plaster', [0.78, 0.98, 1.12], 0.1),
      dado: { paint: paint('plaster', [0.26, 0.4, 0.54], 0.1), height: 0.95 },
      floor: paint('beam', [0.86, 0.86, 0.78], 0.1),
      ceiling: paint('ceramic', [1.1, 1.08, 1.0], 0.06),
      beams: true,
      trim: paint('beam', [1.0, 0.84, 0.62], 0.12),
    },
    pieces,
    people: [
      { x: x1 - 2.05, z: near + 0.9 - 1.0, turn: 0.3, does: 'stand', host: true },
      sitting(cx + 0.72, cz, Math.PI),
      sitting(tx - 0.45, tz + 0.7, -Math.PI / 2),
      { x: x1 - 0.75, z: far + 0.75, turn: 0.1, does: 'stand' },
    ],
  };
}

const flowers = (x: number, z: number, tint: Vec3, tall: number): Piece => ({
  x,
  z,
  solid: { hx: 0.15, hz: 0.15, top: 0.8 },
  draw: (d, rng) => sunflower(d, rng, tall, tint),
});

const footstool = (x: number, z: number): Piece => ({
  x,
  z,
  solid: { hx: 0.18, hz: 0.24, top: 0.38, walkable: true },
  draw(d) {
    wood(d, 0.4);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) rod(d, [a * 0.15, 0, b * 0.2], [a * 0.12, 0.28, b * 0.17], 0.016, 6);
    puff(d, [0, 0.32, 0], [0, 0, 1], [1, 0, 0], [0.25, 0.19, 0.07], GOLD, true, 0.35);
  },
});

/** Everything that a mirror needs: polish, brushes, leather and patience. */
const polish = (x: number, z: number): Piece => ({
  x,
  z,
  turn: -Math.PI / 2,
  solid: { hx: 0.2, hz: 0.85, top: 0.8 },
  draw(d) {
    wood(d, 0.25);
    slab(d, 0, 0.74, 0, 0.22, 0.78, 0.9, 0, { bevel: 0.008 });
    slab(d, 0, 0.2, 0, 0.19, 0.225, 0.84, 0, flat);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) slab(d, a * 0.18, 0, b * 0.84, 0.02, 0.74, 0.02, 0, flat);
    fine(d, () => {
      for (let k = 0; k < 5; k++) {
        glaze(d, [GOLD, CORAL, CREAM, TEAL, SKY][k]!);
        turned(
          d,
          -0.05 + (k % 2) * 0.05,
          0.78,
          0.7 - k * 0.13,
          [
            [0.04, 0],
            [0.045, 0.1],
            [0.018, 0.14],
            [0.018, 0.17],
            [0.022, 0.172],
            [0, 0.18],
          ],
          12,
        );
      }
      foldedPile(d, 0, 0.78, -0.12, [0.13, 0.12], [CREAM, GOLD, CREAM, DUSK]);
      roundMirror(d, [0.02, 0.79, -0.5], [0.05, 1, 0.05], 0.15, 'brass');
      cloth(d, CREAM);
      posed(d, [0.06, 0.815, -0.45], [0.8, 0, 0.6], UP, (o) =>
        slab(o, 0, 0, 0, 0.06, 0.012, 0.05, 0, { bevel: 0.005 }),
      );
      for (let k = 0; k < 3; k++) {
        const b = 0.5 - k * 0.42;
        matt(d, shade([DUSK, CORAL, GOLD][k]!, 0.9));
        slab(d, 0, 0.225, b, 0.16, 0.42, 0.17, 0, { bevel: 0.008 });
        matt(d, CREAM);
        slab(d, 0.16, 0.29, b, 0.002, 0.34, 0.06, 0, flat);
      }
    });
  },
});
