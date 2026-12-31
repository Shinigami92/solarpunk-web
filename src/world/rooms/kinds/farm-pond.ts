import { paint } from '../../architecture/elements.ts';
import { rod } from '../../street/craft.ts';
import { crate } from '../../street/goods.ts';
import type { Vec3 } from '../../surface.ts';
import { board, rug, sconce } from '../furniture.ts';
import type { Person, Piece, Room, RoomPlan } from '../room.ts';
import { battens, bigNet, raftBench, ringDeck } from './farm-shed.ts';
import {
  clothCarp,
  cressTable,
  DUCK,
  gardenBoat,
  jetty,
  mornings,
  netWall,
  nursery,
  RUST,
  STRAW,
  trapLamp,
} from './farm-marsh.ts';
import { head } from './farm-things.ts';
import { pond } from './farm-wheel.ts';
import { armchair, kettle, teacup, teaTable } from './herbs-seats.ts';
import { basketHeap, reeds } from './home-marsh.ts';
import { CREAM, matt, turned } from './home-things.ts';
import { planted } from './bath-stone.ts';
import { banana, fern } from './seeds-plants.ts';
import { shine } from './seeds-nursery.ts';
import { logs, stove } from './study-gear.ts';
import { reedmace } from './study-marsh.ts';

const QUARTER = Math.PI / 2;

/** Piet's house in the wetlands: a pond with a wheel, and gardens that swim or climb down stairs. */
export function water(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const pieces: Piece[] = [];
  const middle = { x: x0 + 4.7, z: door.z + 2.55 } as const;
  pieces.push(pond(middle.x, middle.z));
  for (const [a, b, y, power] of [
    [-3.5, -1.2, 2.3, 1.2],
    [-3.5, 1.2, 1.9, 1.2],
    [-0.9, -0.9, 2.6, 0.9],
    [-1.2, 1.4, 1.9, 1],
  ] as const)
    pieces.push(shine(middle.x + a, y, middle.z + b, power));
  pieces.push(trapLamp(room, middle.x + 1.35, middle.z + 0.1, 2.12, 1.7));
  pieces.push(trapLamp(room, middle.x + 1.05, middle.z - 1.45, 2.3, 1.2));

  // Boards lead from the door to the water and around it.
  const right = room.windows.toSorted((a, b) => a.z - b.z)[0]!;
  const left = room.windows.toSorted((a, b) => b.z - a.z)[0]!;
  pieces.push(
    jetty([
      [x1 - 1.72, door.z, 1.62, 0.7, 0],
      [x1 - 1.42, right.z + 0.55, 1.75, 0.42, QUARTER],
      [x1 - 1.42, left.z - 1.55, 1.9, 0.42, QUARTER],
    ]),
  );

  // On the right: cress to take along, nets and boots, and the next bed for the pond
  pieces.push(cressTable(x1 - 0.5, right.z - 0.12, Math.PI, 1.2));
  pieces.push(trapLamp(room, x1 - 1.0, right.z, 2.05, 1.5));
  pieces.push(
    board(
      x1,
      1.62,
      (right.z + right.half + door.z - 0.85) / 2 + 0.02,
      Math.PI,
      0.86,
      0.86,
      mornings,
    ),
  );
  pieces.push(netWall(x0 + 6.3, z0, QUARTER, 1.62));
  pieces.push(shine(x0 + 6.3, 2.0, z0 + 1.1, 1.3));
  pieces.push(raftBench(x0 + 4.5, z0 + 2.15, QUARTER));
  pieces.push(trapLamp(room, x0 + 4.5, z0 + 2.1, 2.05, 1.5));
  pieces.push(battens(room));
  pieces.push(ringDeck(middle.x, middle.z, 2.34, 3.16, -2.0, 1.72));
  pieces.push(bigNet(x0, middle.z - 1.3, 0, 2.3));
  pieces.push(sconce(x0, 1.7, middle.z + 1.55, 0, 1.1));
  pieces.push(basketHeap(x0 + 2.75, z0 + 0.55, QUARTER));
  pieces.push(harvest(x0 + 0.42, z0 + 2.7));
  pieces.push(shine(x0 + 1.3, 1.9, z0 + 2.2, 1.3));
  pieces.push(planted(x0 + 0.7, z0 + 0.7, 0.3, 0.46, DUCK, (d, own) => banana(d, own, 1.55)));
  pieces.push({
    x: x0 + 2.6,
    z: z0 + 2.6,
    draw(d, rng) {
      reeds(d, rng, 0, height - 0.34, 0, 1.5, height);
      reeds(d, rng, 0.42, height - 0.36, 0.2, 1.3, height, 20);
    },
  });

  // Young reeds in tubs, for the edge of the pond outside
  for (const [a, b, r, tall] of [
    [2.85, 2.05, 0.27, 1.35],
    [2.35, 1.65, 0.21, 0.95],
    [3.25, 1.55, 0.19, 0.8],
  ] as const)
    pieces.push(reedTub(x1 - a, z0 + b, r, tall));

  // On the left: small fish in barrels, a boat full of vegetables, and a warm corner
  const corner = z1 - 1.9;
  pieces.push(nursery(x0 + 0.55, z1 - 0.6, 0.42, 0.86));
  pieces.push(nursery(x0 + 0.62, z1 - 1.65, 0.5, 0.62));
  pieces.push(nursery(x0 + 0.5, z1 - 2.65, 0.36, 0.98));
  pieces.push(trapLamp(room, x0 + 1.05, z1 - 1.5, 2.1, 1.5));
  pieces.push(stove(x0 + 4.4, z1 - 0.56, -QUARTER, height));
  pieces.push(logs(x0 + 5.45, z1 - 0.3, -QUARTER));
  pieces.push(rug(x0 + 4.5, corner - 0.1, 1.15, 0.72, STRAW));
  pieces.push(armchair(x0 + 3.45, corner - 0.05, 0.35, DUCK, RUST));
  pieces.push(armchair(x0 + 5.6, corner - 0.05, Math.PI - 0.35, RUST, CREAM));
  pieces.push({
    ...teaTable(x0 + 4.52, corner - 0.42, { glaze: DUCK, cups: CREAM, top: 0.46 }, (d, _rng, y) => {
      kettle(d.at(-0.08, y, 0.06, 0.6), RUST, 0.8);
      for (const b of [-0.1, 0.12]) teacup(d.at(0.1, y, b, b * 9), CREAM);
    }),
  });
  pieces.push(trapLamp(room, x0 + 4.5, corner - 0.4, 2.15, 1.6));
  pieces.push(gardenBoat(x1 - 0.66, left.z - 1.35, 0, 1.45));
  pieces.push(trapLamp(room, x1 - 0.85, left.z - 0.9, 2.2, 1.3));
  pieces.push({
    x: x1 - 0.5,
    z: z1 - 0.52,
    large: true,
    solid: { hx: 0.24, hz: 0.24, top: 1.2 },
    draw(d, rng) {
      d.use('ceramic', [0.3, 0.42, 0.44], 0.05, 0.3);
      rod(d, [0, 0, 0], [0, 0.42, 0], 0.25, 16);
      reedmace(d, rng, 0, 0.42, 0, 1.6, { blades: 14, cobs: 5, spread: 0.16 });
    },
  });
  for (const [a, y, b, turn, long, tint] of [
    [5.9, 2.36, z1 - 3.0, 2.5, 1.35, RUST],
    [6.7, 2.52, z1 - 2.3, 2.7, 1.05, DUCK],
    [6.9, 2.3, z1 - 3.55, 2.35, 0.8, STRAW],
  ] as const)
    pieces.push(clothCarp(room, x0 + a, y, b, turn, long, tint as Vec3));

  const people: Person[] = [
    { x: middle.x + 2.85, z: door.z + 0.55, turn: -0.25, does: 'stand', host: true },
    { x: x0 + 3.5, z: corner - 0.03, turn: 0.35, does: 'sit' },
    { x: x0 + 5.55, z: corner - 0.03, turn: Math.PI - 0.35, does: 'sit' },
    { x: x0 + 4.4, z: z0 + 3.0, turn: -QUARTER, does: 'stand' },
    { x: middle.x + 2.5, z: middle.z + 0.9, turn: Math.PI, does: 'tend' },
  ];
  return {
    finish: {
      wall: paint('plaster', [0.2, 0.5, 0.56], 0.05),
      dado: { paint: paint('timber', [1.3, 1.24, 1.1], 0.1), height: 0.92 },
      floor: paint('gravel', [0.92, 1.26, 1.5], 0.1),
      ceiling: paint('plaster', [0.72, 1.14, 1.34], 0.03),
      beams: true,
      trim: paint('beam', [0.66, 0.62, 0.54], 0.2),
    },
    pieces,
    people,
  };
}

const reedTub = (x: number, z: number, r: number, tall: number): Piece => ({
  x,
  z,
  large: true,
  solid: { hx: r * 0.92, hz: r * 0.92, top: 0.9 },
  draw(d, rng) {
    d.use('beam', [0.92, 0.86, 0.74], 0.15, r * 3);
    turned(
      d,
      0,
      0,
      0,
      [
        [r * 0.88, 0],
        [r, 0.36],
        [r * 0.9, 0.36],
        [r * 0.89, 0.31],
        [0, 0.31],
      ],
      20,
    );
    matt(d, [0.2, 0.22, 0.22]);
    for (const y of [0.07, 0.27])
      turned(
        d,
        0,
        y,
        0,
        [
          [r * (0.9 + y * 0.32), 0],
          [r * (0.9 + y * 0.32) + 0.008, 0.004],
          [r * (0.9 + y * 0.32) + 0.008, 0.03],
        ],
        20,
      );
    if (tall > 0.9) reedmace(d, rng, 0, 0.3, 0, tall, { blades: 13, cobs: 4, spread: r * 0.6 });
    else fern(d.at(0, 0.3, 0, 0), rng, tall);
  },
});

/** Crates with what the pond gave today. */
function harvest(x: number, z: number): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.27, hz: 0.72, top: 0.62 },
    draw(d, rng) {
      for (const [b, y] of [
        [-0.36, 0],
        [0.36, 0],
        [-0.34, 0.3],
        [0.37, 0.3],
      ] as const) {
        const o = d.at(rng.range(-0.02, 0.02), y, b, rng.range(-0.05, 0.05));
        crate(o, (a, up, c) => [a, up, c], 0.24, 0.33, 0.28, rng.range(0.85, 1.05));
        if (!y) continue;
        for (let k = 0; k < 6; k++)
          head(
            o.at(-0.11 + (k % 2) * 0.22, 0.15, -0.2 + Math.floor(k / 2) * 0.2, k),
            rng,
            0.14,
            b > 0 && k % 2 === 0,
          );
      }
    },
  };
}
