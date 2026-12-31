import { paint } from '../../architecture/elements.ts';
import type { Vec3 } from '../../surface.ts';
import { board, pendant, rug, sconce, table, wallBench } from '../furniture.ts';
import { houseNumber } from '../houses.ts';
import type { Furnish, Person, Piece, Room, RoomPlan } from '../room.ts';
import { shine } from './seeds-nursery.ts';
import { BEASTS, dog, moon } from './theatre-beasts.ts';
import { CAST, radishKing } from './theatre-cast.ts';
import { backdrop, clothRack, costumes, moonStand, vote } from './theatre-costumes.ts';
import { cloth } from './theatre-heads.ts';
import { dinghy, lifebuoy, pool, popcornCart, streetFlat } from './theatre-large.ts';
import { dragon, paperLight, posters, propChest, rail } from './theatre-props.ts';
import { ferryStage } from './theatre-ferry.ts';
import { sleepingCity } from './theatre-scenery.ts';
import { arcBench, dogChair, floorSeats, pew } from './theatre-seats.ts';
import { hands, shadowPlay } from './theatre-shadows.ts';
import { dragonBench, headShelf, sewingTable } from './theatre-work.ts';

const QUARTER = Math.PI / 2;

/** Two theatres of puppets: shadows by candle light, and a ferry with a nice wolf on board. */
export const theatre: Furnish = (room) =>
  houseNumber(room.lot) === 0 ? candlelight(room) : daylight(room);

/** Cloth in folds in front of a part of the back wall. */
function hanging(room: Room, from: number, to: number, tint: Vec3, low = 0.03): Piece {
  const half = (to - from) / 2;
  const n = Math.round(half * 2 * 14);
  return {
    x: room.x0,
    z: (from + to) / 2,
    large: true,
    draw(d) {
      cloth(d, tint);
      d.grid(
        n,
        2,
        false,
        (i, j, p) => {
          const b = half - (i / n) * half * 2;
          p[0] = 0.075 + 0.022 * Math.sin(b * 23) + 0.012 * Math.sin(b * 9.7);
          p[1] = low + (j / 2) * (room.height - 0.09 - low);
          p[2] = b;
          p[3] = b * 1.4;
          p[4] = p[1]!;
          p[5] = 0.78 + 0.22 * Math.sin(b * 23);
        },
        undefined,
        true,
      );
      d.use('brass', [1, 0.86, 0.5], 0.1, 0.3);
      d.tube(
        [
          [0.08, room.height - 0.08, -half],
          [0.08, room.height - 0.08, half],
        ],
        0.016,
        6,
      );
    },
  };
}

/** Zeno's theatre at the garden. Tonight it plays the city that fell asleep. */
function candlelight(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const pieces: Piece[] = [];
  const wall: Vec3 = [0.42, 0.48, 0.74];
  const night: Vec3 = [0.1, 0.13, 0.32];
  const middle = door.z;
  pieces.push(sleepingCity(x0 + 0.875, middle));
  // The light of the candles, on the puppets and on the first rows
  pieces.push(shine(x0 + 1.25, 1.75, middle, 1.6));
  pieces.push(shine(x0 + 2.3, 1.5, middle - 1.1, 1.2));
  pieces.push(shine(x0 + 2.3, 1.5, middle + 1.1, 1.2));

  // The smallest in front, the tallest at the back, and a way between them
  const wine: Vec3 = [0.5, 0.1, 0.12];
  pieces.push(rug(x0 + 6.3, middle, 4.2, 0.42, wine));
  pieces.push(
    floorSeats(
      x0 + 2.95,
      middle,
      [
        [0.05, -1.9],
        [-0.2, -1.32],
        [0.1, -0.78],
        [-0.12, 0.8],
        [0.12, 1.34],
        [-0.08, 1.95],
      ],
      [
        [0.72, 0.5, 0.18],
        [0.3, 0.4, 0.56],
        [0.62, 0.22, 0.16],
        [0.36, 0.46, 0.28],
      ],
    ),
  );
  for (const side of [-1, 1]) {
    const b = middle + side * 1.52;
    pieces.push(pew(x0 + 4.0, b, Math.PI, 0.98, { back: false, tint: [0.52, 0.36, 0.2] }));
    pieces.push(pew(x0 + 5.15, b, Math.PI, 0.98, { level: 0.2, tint: [0.42, 0.16, 0.16] }));
    pieces.push(pew(x0 + 6.3, b, Math.PI, 0.98, { level: 0.4, tint: [0.22, 0.28, 0.46] }));
  }
  pieces.push(dogChair(x0 + 2.75, middle + 2.75, -0.5, [0.24, 0.36, 0.3]));

  // On the right: puppets at rest, and what the candle makes of them
  pieces.push(hanging(room, z0 + 0.02, middle - 2.14, night));
  // The stage reaches to the wall, so above it hangs only a short strip.
  pieces.push(hanging(room, middle - 2.14, middle + 2.14, night, 2.865));
  const rest = { left: [0.05, -0.22, 0.05], right: [0.06, -0.2, 0.06] } as const;
  const pose = { left: [...rest.left], right: [...rest.right] } as {
    left: Vec3;
    right: Vec3;
  };
  const low = middle - 2.3;
  pieces.push(
    rail(x0 + 0.3, (z0 + 0.2 + low) / 2, 0, (low - z0 - 0.2) / 2, 2.0, [
      { puppet: CAST.king, pose, turn: 0.1, size: 0.54 },
      { puppet: BEASTS.wolf, pose, turn: -0.15, size: 0.54 },
      { puppet: moon, turn: 0.1, size: 0.56 },
      { puppet: CAST.grandmother, pose, turn: 0.2, size: 0.52 },
      { puppet: BEASTS.fox, pose, turn: -0.1, size: 0.52 },
      { puppet: CAST.baker, pose, turn: 0.12, size: 0.54 },
      { puppet: dog, turn: 0.4, size: 0.46, low: true, cross: 0.62 },
    ]),
  );
  for (const b of [-1, 1]) pieces.push(shine(x0 + 1.1, 1.9, (z0 + low) / 2 + b, 1.7));
  const dark = x0 + 4.7;
  pieces.push(shadowPlay(dark, z0, QUARTER, wall));
  pieces.push(
    floorSeats(
      dark,
      z0 + 2.1,
      [
        [-0.55, 0.1],
        [0.1, 0.3],
        [0.7, 0.05],
      ],
      [
        [0.62, 0.22, 0.16],
        [0.72, 0.5, 0.18],
      ],
    ),
  );
  pieces.push(propChest(x0 + 7.6, z0 + 0.54, QUARTER, [0.62, 0.3, 0.2]));
  pieces.push(posters(x0 + 7.6, 1.75, z0, QUARTER, ['dragon'], 0.7, 1));
  pieces.push(wallBench(x0 + 9.9, z0 + 0.26, QUARTER, 1.2, wine));
  pieces.push(posters(x0 + 9.9, 1.8, z0, QUARTER, ['king', 'moon'], 0.95, 1.1));
  pieces.push(sconce(x0 + 9.9, 1.95, z0, QUARTER, 1.1));

  // On the left: the dragon and its lamp, heads, and the hands of the street
  pieces.push(hanging(room, middle + 2.14, z1 - 0.02, night));
  const bench = z1 - 1.85;
  pieces.push(dragonBench(x0 + 0.7, bench, 0));
  pieces.push(hands(x0 + 0.11, 1.95, bench, 0));
  pieces.push(
    rail(x0 + 0.3, middle + 3.05, 0, 0.72, 2.0, [
      { puppet: CAST.farmer, pose, turn: 0.1, size: 0.54 },
      { puppet: CAST.pilot, pose, turn: -0.1, size: 0.54 },
      { puppet: BEASTS.bear, pose, turn: 0.1, size: 0.54 },
    ]),
  );
  pieces.push(shine(x0 + 1.1, 1.9, middle + 3.05, 1.5));
  pieces.push(headShelf(x0 + 2.9, 1.5, z1 - 0.15, -QUARTER, 1.0));
  pieces.push(clothRack(x0 + 2.9, z1 - 0.21, -QUARTER, 0.85));
  pieces.push(posters(x0 + 6.2, 1.8, z1, -QUARTER, ['city', 'garden', 'wolf'], 0.95, 1.1));
  pieces.push(wallBench(x0 + 6.2, z1 - 0.26, -QUARTER, 1.5, night));
  for (const k of [4.75, 7.65]) pieces.push(sconce(x0 + k, 1.95, z1, -QUARTER, 1.1));
  pieces.push(table(x1 - 1.75, z1 - 1.9, 3, 0.6, [0.6, 0.2, 0.16]));
  pieces.push(pendant(room, x1 - 1.75, z1 - 1.9, 1.85, [0.24, 0.3, 0.52], 1.6));

  // Whoever comes in walks through the sleeping city first.
  pieces.push(
    streetFlat(
      x0 + 8.2,
      middle + 3.15,
      0.1,
      [0.46, 1.16],
      [0.86, 0.6, 0.3],
      [0.42, 0.17, 0.12],
      [0.2, 0.4, 0.52],
    ),
  );
  pieces.push(
    streetFlat(x0 + 7.7, middle + 4.3, 0.22, [0.5, 1.4], [0.34, 0.5, 0.56], [0.15, 0.2, 0.34]),
  );
  pieces.push(
    streetFlat(x0 + 8.3, middle - 3.2, -0.1, [0.48, 1.3], [0.68, 0.34, 0.27], [0.24, 0.13, 0.2]),
  );
  pieces.push(
    streetFlat(
      x0 + 7.7,
      middle - 4.35,
      -0.24,
      [0.44, 1.1],
      [0.8, 0.72, 0.54],
      [0.36, 0.24, 0.26],
      [0.72, 0.22, 0.16],
    ),
  );
  pieces.push(shine(x0 + 9.3, 1.9, middle + 3.6, 1.2));
  pieces.push(shine(x0 + 9.3, 1.9, middle - 3.6, 1.2));

  // Moon and stars of paper over the rows
  const gold: Vec3 = [1, 0.72, 0.36];
  pieces.push(paperLight(x0 + 7.4, middle, 2.52, height, 0.3, false, gold));
  for (const [a, b, y, r] of [
    [3.4, 2.4, 2.5, 0.17],
    [4.6, -2.7, 2.42, 0.2],
    [5.7, 2.9, 2.36, 0.22],
    [6.9, -2.2, 2.55, 0.16],
    [8.5, 1.7, 2.45, 0.19],
    [9.0, -1.4, 2.6, 0.15],
  ] as const)
    pieces.push(paperLight(x0 + a, middle + b, y, height, r, true, gold));

  const people: Person[] = [
    { x: x0 + 1.55, z: bench - 0.2, turn: -0.35, does: 'stand', host: true },
    { x: x0 + 4.12, z: middle + 1.2, turn: Math.PI, does: 'sit' },
    { x: x0 + 5.27, z: middle - 1.85, y: 0.2, turn: Math.PI, does: 'sit' },
    { x: x0 + 5.27, z: middle - 1.2, y: 0.2, turn: Math.PI, does: 'sit' },
    { x: x0 + 6.6, z: z1 - 0.3, turn: -QUARTER, does: 'sit' },
  ];
  return {
    finish: {
      wall: paint('plaster', wall, 0.1),
      dado: { paint: paint('timber', [0.7, 0.62, 0.62], 0.1), height: 0.95 },
      floor: paint('timber', [1.3, 1.02, 0.78], 0.12),
      ceiling: paint('plaster', [0.24, 0.4, 0.96], 0.08),
      beams: true,
      trim: paint('beam', [0.62, 0.48, 0.38], 0.12),
    },
    pieces,
    people,
  };
}

/** Colette's theatre at the market. Its curtain has crossed the sea more often than anybody. */
function daylight(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const pieces: Piece[] = [];
  const middle = -2.9;
  pieces.push(ferryStage(x0 + 1.02, middle));
  pieces.push(shine(x0 + 1.5, 1.8, middle - 0.8, 1.6));
  pieces.push(shine(x0 + 1.5, 1.8, middle + 0.8, 1.6));
  pieces.push(shine(x0 + 3.0, 2.2, middle, 1.6));

  // Rows that bend around the stage, with a way on both sides
  const [rust, sea, corn, sand]: readonly Vec3[] = [
    [0.7, 0.24, 0.13],
    [0.16, 0.4, 0.44],
    [0.88, 0.62, 0.2],
    [0.88, 0.8, 0.64],
  ] as const as readonly [Vec3, Vec3, Vec3, Vec3];
  const all = [rust!, sea!, corn!, sand!];
  const centre = x0 + 0.5;
  pieces.push(
    floorSeats(
      centre,
      middle,
      [-0.62, -0.38, -0.14, 0.12, 0.36, 0.6].map((a, k) => {
        const r = 2.85 + (k % 2) * 0.16;
        return [Math.cos(a) * r, Math.sin(a) * r] as const;
      }),
      all,
    ),
  );
  pieces.push(arcBench(centre, middle, 3.75, [-0.7, 0.7], { back: false, tint: all }));
  pieces.push(
    arcBench(centre, middle, 4.8, [-0.66, 0.66], { level: 0.2, tint: [sea!, sand!, sea!, corn!] }),
  );
  pieces.push(
    arcBench(centre, middle, 5.85, [-0.62, 0.62], {
      level: 0.4,
      tint: [rust!, corn!, rust!, sand!],
    }),
  );

  // On the right: everybody who does not play tonight
  const pose = { left: [0.06, -0.22, 0.05] as Vec3, right: [0.07, -0.2, 0.06] as Vec3 };
  const wide = (middle - 2.62 - z0) / 2 - 0.1;
  pieces.push(
    rail(x0 + 0.24, z0 + 0.1 + wide, 0, wide, 2.05, [
      { puppet: radishKing, pose, turn: 0.1, size: 0.56 },
      { puppet: CAST.gardener, pose, turn: 0.1, size: 0.56 },
      { puppet: BEASTS.fox, pose, turn: -0.1, size: 0.54 },
      { puppet: CAST.king, pose, turn: 0.15, size: 0.56 },
      { puppet: CAST.grandmother, pose, turn: -0.1, size: 0.52 },
      { puppet: BEASTS.bear, pose, turn: 0.1, size: 0.56 },
      { puppet: dog, turn: 0.35, size: 0.48, low: true, cross: 0.62 },
    ]),
  );
  pieces.push(shine(x0 + 1.4, 2.4, z0 + wide, 1.8));
  pieces.push(propChest(x0 + 2.2, z0 + 0.54, QUARTER, [0.3, 0.62, 0.66]));
  pieces.push(
    posters(x0 + 5.6, 1.85, z0, QUARTER, ['wolf', 'garden', 'dragon', 'king'], 0.95, 1.15),
  );
  pieces.push(wallBench(x0 + 5.6, z0 + 0.26, QUARTER, 1.8, sea!));
  for (const k of [3.4, 7.8]) pieces.push(sconce(x0 + k, 1.95, z0, QUARTER, 1.1));
  pieces.push(table(x0 + 8.6, z0 + 1.75, 3, 0.3, corn!));
  pieces.push(pendant(room, x0 + 8.6, z0 + 1.75, 1.95, sea!, 2));

  // On the left: where noses are sewn on
  const work = z1 - 3.5;
  pieces.push(backdrop(x0 + 0.42, middle + 5.2, 0));
  pieces.push(sewingTable(x0 + 2.75, work, 0));
  pieces.push(headShelf(x0 + 0.15, 1.5, work - 0.3, 0, 1.25));
  pieces.push(clothRack(x0 + 0.21, work - 0.3, 0, 1.1));
  pieces.push(moonStand(x0 + 1.35, z1 - 1.35, -0.25));
  pieces.push(costumes(x0 + 4.4, z1 - 0.42, -QUARTER, 1.1));
  pieces.push(pendant(room, x0 + 2.75, work, 1.95, rust!, 2.2));
  pieces.push(pendant(room, x0 + 4.4, z1 - 1.5, 2.1, corn!, 1.8));
  // The ferry's own boat came with the curtain.
  pieces.push(
    pool(x0 + 7.9, z1 - 2.7, 1.75, [
      [0.12, 0.34, 0.42],
      [0.2, 0.5, 0.54],
      [0.46, 0.68, 0.66],
    ]),
  );
  pieces.push(dinghy(x0 + 7.9, z1 - 2.7, -0.5, [rust!, sea!, corn!, sand!]));
  pieces.push(popcornCart(x0 + 6.4, middle + 5.3, 0.35, [rust!, sea!]));
  pieces.push(lifebuoy(x0 + 8.2, 1.85, z1, -QUARTER, rust!));

  pieces.push(shine(x0 + 9.6, 2.3, door.z + 0.6, 2));
  pieces.push(shine(x0 + 8, 2.3, z1 - 2.7, 2));
  pieces.push(shine(x0 + 7.6, 2.3, middle, 1.8));

  // Whoever comes late sits at the window.
  for (const { z, half } of room.windows)
    if (Math.abs(z - middle) > 1)
      pieces.push(
        pew(x1 - 0.32, z, Math.PI, half - 0.1, { back: false, tint: z > 0 ? rust! : sea! }),
      );
  pieces.push(
    board(x1, 1.65, (door.z - 0.5 + room.windows[2]!.z + 1.48) / 2, Math.PI, 0.86, 0.66, vote),
  );

  // The large dragon flies above everybody who comes in.
  pieces.push({
    x: x0 + 8.3,
    z: door.z + 2.9,
    large: true,
    draw(outer) {
      const d = outer.at(0, 0, 0, -QUARTER);
      const y = 2.42;
      const line: Vec3[] = [
        [-1.7, y + 0.2, 0],
        [-1.25, y - 0.02, 0],
        [-0.75, y + 0.1, 0],
        [-0.2, y + 0.28, 0],
        [0.35, y + 0.12, 0],
        [0.8, y + 0.02, 0],
        [1.1, y + 0.16, 0],
        [1.3, y + 0.24, 0],
      ];
      dragon(d, line, {
        tint: [0.72, 0.22, 0.12],
        belly: [0.94, 0.8, 0.5],
        wing: [0.92, 0.64, 0.2],
        r: 0.17,
        lamp: true,
      });
      d.use('plaster', [0.7, 0.66, 0.56], 0, 0.4);
      for (const [a, b] of [
        [-1.25, 0.05],
        [-0.2, 0.42],
        [0.8, 0.2],
      ] as const)
        d.tube(
          [
            [a, y + b, 0],
            [a, height - 0.01, 0],
          ],
          0.004,
          4,
        );
    },
  });
  for (const [a, b, r, star] of [
    [6.9, middle + 0.4, 0.2, true],
    [5.0, middle + 3.0, 0.18, true],
    [5.2, middle - 3.2, 0.18, true],
    [9.4, middle - 0.6, 0.26, false],
  ] as const)
    pieces.push(paperLight(x0 + a, b, 2.5, height, r, star, [1, 0.76, 0.42]));

  const seat = (r: number, a: number, level: number): Person => ({
    x: centre + Math.cos(a) * (r + 0.08),
    z: middle + Math.sin(a) * (r + 0.08),
    y: level,
    turn: a + Math.PI,
    does: 'sit',
  });
  const people: Person[] = [
    { x: x0 + 2.03, z: work - 0.45, turn: 0, does: 'sit', host: true },
    seat(3.75, 0.3, 0),
    seat(4.8, -0.28, 0.2),
    { x: x0 + 1.7, z: z0 + 2.4, turn: Math.PI, does: 'stand' },
    { x: x1 - 0.3, z: room.windows[1]!.z - 0.4, turn: Math.PI, does: 'sit' },
  ];
  return {
    finish: {
      wall: paint('plaster', [1.42, 1.2, 0.86], 0.08),
      dado: { paint: paint('plaster', [0.36, 0.72, 0.74], 0.08), height: 1.0 },
      floor: paint('timber', [2.2, 1.82, 1.34], 0.1),
      ceiling: paint('plaster', [1.3, 1.32, 1.24], 0.06),
      beams: true,
      trim: paint('beam', [0.9, 0.72, 0.55], 0.12),
    },
    pieces,
    people,
  };
}
