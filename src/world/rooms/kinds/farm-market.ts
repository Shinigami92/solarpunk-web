import { paint } from '../../architecture/elements.ts';
import { bow, rod, slab } from '../../street/craft.ts';
import { crate, wateringCan } from '../../street/goods.ts';
import { wood } from '../../street/kinds.ts';
import type { Random } from '../../random.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { board, sconce } from '../furniture.ts';
import type { Person, Piece, Room, RoomPlan } from '../room.ts';
import { boule, scales, spotAt } from './bakery-things.ts';
import {
  carousel,
  fortySteps,
  grandfather,
  lunch,
  mushroomHut,
  oneSalad,
  pumpBike,
  vine,
} from './farm-basin.ts';
import {
  apronHooks,
  basilWall,
  ENAMEL,
  LIME,
  pipeRoof,
  skyBed,
  sproutSteps,
  sunBar,
  TOMATO,
  twoFields,
} from './farm-field.ts';
import { cress, head, hoodLamp, pipe, valve } from './farm-things.ts';
import { CREAM, flat, glaze, lie, matt, SUN, TEAL, turned } from './home-things.ts';
import { circle, roundTable, seat, sitting } from './home-seats.ts';
import { herb, tray } from './seeds-crops.ts';
import { shine } from './seeds-nursery.ts';
import { chip, clay, ROUND } from './seeds-plants.ts';
import { trough } from './seeds-things.ts';

const QUARTER = Math.PI / 2;

/** Dalia's hall at the market: two floors of field around a basin with fish. */
export function market(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const pieces: Piece[] = [];
  const pool = { x: x0 + 5.2, z: door.z + 1.93, r: 1.5 } as const;
  pieces.push(checks(room));

  // The fish in the middle, and the way that the water takes from here
  pieces.push(carousel(room, pool.x, pool.z, pool.r));
  const pump = door.z + 0.8;
  pieces.push(pumpBike(x0 + 0.46, pump - 1.22, -QUARTER, height));
  pieces.push(board(x0, 1.86, pump - 1.5, 0, 1.12, 0.64, oneSalad));
  pieces.push(shine(x0 + 1.1, 2.1, pump - 1.3, 1.3));
  pieces.push(board(x0, 1.78, pump + 1.2, 0, 1.0, 0.86, round));
  pieces.push(stack(pool.x + 2.75, z0 + 2.75));
  pieces.push(waterways(room, [pool.x, pool.z], [x0 + 0.29, pump + 0.02]));

  // On the right: fields above each other, and basil from its first leaves to the harvest
  const field = z0 + 2.95;
  pieces.push(
    twoFields(pool.x - 0.2, field, QUARTER, 2.05, [
      ['carrot', 'green', 'radish'],
      ['chard', 'leek', 'red', 'spinach'],
    ]),
  );
  const basil = [x0 + 3.05, x1 - 2.3] as const;
  pieces.push(basilWall((basil[0] + basil[1]) / 2, z0, QUARTER, (basil[1] - basil[0]) / 2));
  for (const t of [0.14, 0.5, 0.86]) {
    const x = basil[0] + (basil[1] - basil[0]) * t;
    pieces.push(shine(x, 1.45, z0 + 1.05, 1));
    pieces.push(shine(x, 2.05, field + 0.75, 0.7));
  }
  pieces.push(mushroomHut(x0, z0, 1.9, 2.1));

  // On the left: lettuce in pipes, tomatoes on strings, and the bench for the harvest
  const roof = z1 - 2.6;
  pieces.push(pipeRoof(pool.x - 0.3, roof, QUARTER, 1.9));
  for (const way of [-1, 1])
    pieces.push(sunBar(room, pool.x - 0.3, roof + way * 0.42, QUARTER, 1.6, 2.24, 1.1));
  pieces.push(trough(x0, z1 - 2.85, 0, 2.15, 2.72, 6, vine));
  for (const b of [1.3, 3.1, 4.7]) pieces.push(shine(x0 + 1.15, 2.15, z1 - b, 1.1));
  pieces.push(packing(pool.x + 0.1, z1 - 0.36, -QUARTER, 1.35));
  pieces.push(grandfather(pool.x + 0.1, 1.78, z1, -QUARTER));
  pieces.push(sconce(pool.x - 0.75, 1.95, z1, -QUARTER, 1));
  pieces.push(sconce(pool.x + 0.95, 1.95, z1, -QUARTER, 1));
  pieces.push(apronHooks(pool.x + 2.35, z1, -QUARTER));

  // More lettuce, above everybody who comes in
  const over = x1 - 2.35;
  for (const way of [-1, 1]) pieces.push(skyBed(room, over, door.z + way * 0.78, 1.55, 2.4));
  pieces.push(hoodLamp(room, over - 1.7, door.z, 2.2, LIME, 1.6));

  // Sprouts at one window, and the table at the end of the forty steps at the other one
  const [right] = room.windows.toSorted((a, b) => a.z - b.z) as [Room['windows'][number]];
  const left = room.windows.toSorted((a, b) => b.z - a.z)[0]!;
  pieces.push(sproutSteps(x1, right.z - 0.05, Math.PI, 1.2, sprouts));
  pieces.push(hoodLamp(room, x1 - 1, right.z, 2.3, TOMATO, 1.4, 0.17));
  const table = [x1 - 1.85, left.z - 0.1] as const;
  pieces.push(roundTable(...table, 0.62, { tint: ENAMEL, legs: TOMATO }, lunch, 0.4));
  const chairs = circle(...table, 0.92, 4, 0.4);
  chairs.forEach(([x, z, turn], k) =>
    pieces.push(seat(x, z, turn, 'spindle', [LIME, TOMATO, SUN, TEAL][k])),
  );
  pieces.push(hoodLamp(room, ...table, 1.95, TOMATO, 1.7, 0.24));
  pieces.push(trolley(pool.x + 2.75, door.z + 3.1, -0.5));

  const aisle = z0 + 1.55;
  pieces.push(
    fortySteps(
      [
        [x1 - 1.5, aisle],
        [x0 + 2.55, aisle],
        [x0 + 2.55, roof - 1.15],
        [pool.x + 2.3, roof - 1.15],
        [table[0] - 0.9, table[1] - 0.95],
      ],
      40,
    ),
  );

  const [a, b] = [chairs[0]!, chairs[2]!];
  const people: Person[] = [
    { x: pool.x + 2.45, z: door.z + 1.15, turn: -0.2, does: 'stand', host: true },
    sitting(...a),
    sitting(...b),
    { x: pool.x - 0.7, z: roof - 0.95, turn: QUARTER, does: 'tend' },
    { x: basil[1] - 1.5, z: z0 + 1.0, turn: -QUARTER, does: 'stand' },
  ];
  return {
    finish: {
      wall: paint('plaster', [1.14, 1.24, 1.22], 0.03),
      dado: { paint: paint('terracotta', [0.62, 1.75, 1.7], 0.05), height: 1.0 },
      floor: paint('paving', [1.22, 1.22, 1.12], 0.05),
      ceiling: paint('plaster', [0.5, 1.02, 1.42], 0.02),
      beams: true,
      trim: paint('plaster', TOMATO, 0.05),
    },
    pieces,
    people,
  };
}

/** Chalk on the wall: from the fish to the lettuce, and from there back to the fish. */
const round = (): Vec2[][] => {
  const lines: Vec2[][] = [];
  for (let k = 0; k < 3; k++) {
    const from = Math.PI / 2 - (k * Math.PI * 2) / 3 - 0.5;
    const way = bow(0, 0, 0.25, from, from - 1.1, 9) as Vec2[];
    const [ex, ey] = way.at(-1)!;
    const a = from - 1.1 - Math.PI / 2;
    lines.push(way);
    for (const s of [-0.5, 0.5])
      lines.push([
        [ex, ey],
        [ex - Math.cos(a + s) * 0.05, ey - Math.sin(a + s) * 0.05],
      ]);
  }
  // A fish on top, a salad on the right, clean drops on the left
  lines.push(
    [
      [0.1, 0.29],
      [0.05, 0.325],
      [-0.02, 0.325],
      [-0.07, 0.29],
      [-0.11, 0.32],
      [-0.11, 0.26],
      [-0.07, 0.29],
      [-0.02, 0.255],
      [0.05, 0.255],
      [0.1, 0.29],
    ],
    bow(0.055, 0.297, 0.007, 0, Math.PI * 2, 6) as Vec2[],
  );
  for (const r of [0.03, 0.062])
    lines.push(
      Array.from({ length: 19 }, (_, i): Vec2 => {
        const a = (i / 18) * Math.PI * 2;
        const q = r * (1 + 0.16 * Math.sin(a * 6));
        return [0.23 + Math.cos(a) * q, -0.15 + Math.sin(a) * q];
      }),
    );
  for (const [x, y, r] of [
    [-0.24, -0.16, 0.034],
    [-0.17, -0.2, 0.022],
    [-0.28, -0.24, 0.02],
  ] as const)
    lines.push([[x, y + r * 2.4], ...(bow(x, y, r, 2.4, 7.0, 9) as Vec2[]), [x, y + r * 2.4]]);
  return lines;
};

/** Empty crates for the next harvest. */
function stack(x: number, z: number): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.27, hz: 0.62, top: 0.6 },
    draw(d, rng) {
      for (const [b, y] of [
        [-0.32, 0],
        [0.32, 0],
        [-0.28, 0.29],
      ] as const) {
        const o = d.at(0, y, b, rng.range(-0.08, 0.08));
        crate(o, (a, up, c) => [a, up, c], 0.24, 0.3, 0.27, rng.range(0.85, 1.05));
        if (b > 0 || y)
          for (let k = 0; k < 6; k++)
            head(
              o.at(-0.1 + (k % 2) * 0.2, 0.14, -0.18 + Math.floor(k / 2) * 0.18, k),
              rng,
              0.13,
              y > 0,
            );
      }
    },
  };
}

/** Every second slab of the floor is green, as in the old market halls. */
function checks({ x0, x1, z0, z1 }: Room): Piece {
  const [nx, nz] = [Math.round((x1 - x0) / 0.62), Math.round((z1 - z0) / 0.62)];
  const [w, h] = [(x1 - x0) / nx, (z1 - z0) / nz];
  return {
    x: x0,
    z: z0,
    large: true,
    draw(d, rng) {
      for (let i = 0; i < nx; i++)
        for (let k = i % 2; k < nz; k += 2) {
          const tone = rng.range(0.88, 1.1);
          d.use('plaster', [0.3 * tone, 0.5 * tone, 0.38 * tone], 0.05, 0.3);
          lie(d, (i + 0.5) * w, 0.004, (k + 0.5) * h, w / 2 - 0.006, h / 2 - 0.006);
        }
    },
  };
}

/** Pipes below the beams: from the pump to the basin, and on to all the fields. */
function waterways(
  room: Room,
  [cx, cz]: readonly [number, number],
  [px, pz]: readonly [number, number],
): Piece {
  return {
    x: 0,
    z: 0,
    draw(d) {
      const y = room.height - 0.24;
      const down = room.height - 0.32;
      pipe(
        d,
        [
          [px, y, pz],
          [px + 0.5, y, pz],
          [px + 0.5, y, cz],
          [cx, y, cz],
          [cx, down, cz],
        ],
        0.036,
        ENAMEL,
      );
      for (const [z, low] of [
        [room.z0 + 2.95, 2.32],
        [room.z1 - 2.6, 1.78],
      ] as const) {
        const x = cx - 1.9;
        pipe(
          d,
          [
            [x, y, cz],
            [x, y, z],
            [x, low, z],
          ],
          0.028,
          ENAMEL,
        );
        valve(d, x + 0.02, y, cz + (z > cz ? 0.5 : -0.5), TOMATO);
      }
      for (const way of [-1, 1]) {
        const [x, z] = [room.x1 - 3.9, room.door.z + way * 0.78];
        pipe(
          d,
          [
            [cx, y, cz],
            [x, y, cz],
            [x, y, z],
            [x, 2.4, z],
          ],
          0.028,
          ENAMEL,
        );
      }
    },
  };
}

/** What stands on the steps at the window: two leaves today, a salad next week. */
const sprouts = (d: Draft, rng: Random, step: number, k: number): void => {
  if (step === 2 && k % 2 === 0) {
    // Jars that lean, so that the rest of the water runs out
    for (const b of [-0.12, 0.12]) {
      const [c, s] = [Math.cos(0.5), Math.sin(0.5)];
      matt(d, [0.42, 0.56, 0.2]);
      d.tube(
        [
          [-0.06, 0.08, b],
          [-0.06 + c * 0.17, 0.08 + s * 0.17, b],
        ],
        0.062,
        12,
      );
      matt(d, [0.9, 0.88, 0.8]);
      rod(
        d,
        [-0.06 + c * 0.17, 0.08 + s * 0.17, b],
        [-0.06 + c * 0.19, 0.08 + s * 0.19, b],
        0.055,
        12,
      );
      wood(d, 0.4);
      slab(d, 0.05, 0, b, 0.03, 0.08, 0.05, 0, flat);
      for (let i = 0; i < 7; i++)
        chip(d, [0.5, 0.7, 0.24], {
          at: [-0.02 + i * 0.012, 0.15 + i * 0.008, b + (i % 3) * 0.02 - 0.02],
          angle: i * 2.4,
          long: 0.03,
          wide: 0.024,
          lift: 0.8,
          cut: ROUND,
        });
    }
    return;
  }
  tray(d, rng, 0.13, 0.21, (['sprouts', 'cress', 'beans', 'cress'] as const)[(k + step) % 4]!);
};

/** Bench on which the harvest gets its boxes. */
function packing(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.34, hz: half, top: 0.88 },
    draw(d, rng) {
      matt(d, LIME);
      for (const b of [-half + 0.06, half - 0.06])
        for (const a of [-0.28, 0.28]) slab(d, a, 0, b, 0.028, 0.84, 0.028, 0, flat);
      slab(d, 0, 0.76, 0, 0.3, 0.84, half - 0.04, 0, flat);
      wood(d, 0.3);
      slab(d, 0, 0.84, 0, 0.34, 0.88, half, 0, { bevel: 0.01 });
      slab(d, 0, 0.18, 0, 0.3, 0.21, half - 0.06, 0, flat);
      const box = (a: number, y: number, b: number, fill: (o: Draft) => void): void => {
        const o = d.at(a, y, b, 0);
        crate(o, (p, up, q) => [p, up, q], 0.2, 0.28, 0.2);
        fill(o);
      };
      box(0.02, 0.88, -half + 0.36, (o) => {
        for (let k = 0; k < 6; k++)
          head(
            o.at(-0.09 + (k % 2) * 0.18, 0.1, -0.17 + Math.floor(k / 2) * 0.17, k),
            rng,
            0.12,
            k === 3,
          );
      });
      box(0.02, 0.88, -half + 1, (o) => {
        for (let k = 0; k < 24; k++) {
          glaze(o, k % 7 === 3 ? [0.9, 0.56, 0.1] : [0.8, 0.1, 0.05]);
          turned(
            o,
            -0.14 + (k % 4) * 0.093 + rng.range(-0.01, 0.01),
            0.1 + rng.range(0, 0.02),
            -0.23 + Math.floor(k / 4) * 0.092,
            [
              [0.012, 0],
              [0.043, 0.02],
              [0.043, 0.045],
              [0.02, 0.068],
              [0, 0.064],
            ],
            8,
          );
        }
      });
      scales(d, 0, 0.88, 0.25, 0);
      for (let k = 0; k < 5; k++)
        herb(
          d.at(-0.05 + (k % 2) * 0.12, 0.88, half - 0.62 + k * 0.08, k),
          rng,
          0.17,
          [0.27, 0.56, 0.13],
          2,
        );
      boule(d, spotAt(0.06, 0.88, half - 0.17, 0.3), 0.11, 1);
      for (const [k, b] of [-half + 0.4, -half + 1.1, 0.4].entries()) {
        const o = d.at(0, 0.21, b, 0.05 * k);
        crate(o, (p, up, q) => [p, up, q], 0.24, 0.3, 0.26, 0.9 + k * 0.08);
      }
      wateringCan(d, 0, 0.21, half - 0.35, 1.9, SUN, 1.1);
    },
  };
}

/** Trolley with basil for the kitchens of the quarter. */
function trolley(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.3, hz: 0.48, top: 0.95 },
    draw(d, rng) {
      matt(d, TOMATO);
      for (const a of [-0.27, 0.27])
        for (const b of [-0.44, 0.44]) rod(d, [a, 0.08, b], [a, 0.92, b], 0.014, 6);
      for (const a of [-0.27, 0.27]) rod(d, [a, 0.92, -0.44], [a, 0.92, 0.44], 0.014, 6);
      d.tube(
        [
          [-0.27, 0.92, 0.44],
          [-0.24, 0.98, 0.56],
          [0.24, 0.98, 0.56],
          [0.27, 0.92, 0.44],
        ],
        0.014,
        6,
      );
      matt(d, [0.14, 0.14, 0.15]);
      for (const a of [-0.27, 0.27])
        for (const b of [-0.44, 0.44])
          rod(d, [a - 0.014, 0.055, b], [a + 0.014, 0.055, b], 0.055, 10);
      for (const y of [0.3, 0.76]) {
        glaze(d, ENAMEL);
        slab(d, 0, y - 0.02, 0, 0.28, y, 0.46, 0, { bevel: 0.006 });
        for (const a of [-0.28, 0.28]) slab(d, a, y, 0, 0.008, y + 0.05, 0.46, 0, flat);
      }
      const glazes: readonly Vec3[] = [CREAM, TEAL, SUN];
      for (let k = 0; k < 6; k++) {
        const own = d.at(-0.13 + (k % 2) * 0.26, 0.76, -0.31 + Math.floor(k / 2) * 0.31, k * 1.3);
        clay(own, 0.085, 0.125, k % 3 ? undefined : glazes[(k / 3) % 3]);
        herb(own.at(0, 0.11, 0, 0), rng, 0.24, k === 3 ? [0.26, 0.13, 0.2] : [0.27, 0.56, 0.13], 4);
      }
      for (let k = 0; k < 3; k++) {
        const own = d.at(0, 0.3, -0.3 + k * 0.3, 0);
        clay(own, 0.1, 0.1, glazes[k]);
        cress(own.at(0, 0.09, 0, 0), rng, 0.088, 16);
      }
    },
  };
}
