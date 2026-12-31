import { paint } from '../../architecture/elements.ts';
import { rod, slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import type { Vec3 } from '../../surface.ts';
import { houseplant, pendant, sconce, shelves, wallBench } from '../furniture.ts';
import { houseNumber } from '../houses.ts';
import type { Furnish, Person, Piece, Room, RoomPlan } from '../room.ts';
import { CORAL, CREAM, matt, SKY, SUN, TEAL } from './home-things.ts';
import { kite } from './school-kites.ts';
import { shine } from './seeds-nursery.ts';
import { paperLight } from './theatre-props.ts';
import { creature } from './toys-animals.ts';
import { beauty, bedHouse, boatWall, clouds, painted, raceTable, river } from './toys-beds.ts';
import { bearChart, earLine, faceBench, patient, trolley } from './toys-bench.ts';
import { boatBench, dragonOnWheels, ducks, paintTable, soldOut } from './toys-corner.ts';
import { marketTable, TABLE } from './toys-market.ts';
import { escaped, harbour, marbleRun } from './toys-run.ts';
import { audience, bigWheel, booth, checkers, flyers } from './toys-stage.ts';
import { pullDuck, ragDoll, RED, REPAIRED, robot, toyRow } from './toys-things.ts';
import { rockingHorse } from './toys-horse.ts';
import { whale, whalePlan } from './toys-whale.ts';
import { teddy } from './workshop-goods.ts';
import { stool } from './workshop-things.ts';

const QUARTER = Math.PI / 2;

/** Two toy makers: Otto repairs everything at the market, Frieda builds what runs, rolls and swims. */
export const toys: Furnish = (room) => (houseNumber(room.lot) === 0 ? otto(room) : frieda(room));

/** Bench where the other patients wait. Nobody pushes, as all of them have been here before. */
function waiting(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.2, hz: half, top: 0.42 },
    draw(d) {
      wood(d, 0.3);
      slab(d, 0, 0.38, 0, 0.19, 0.42, half, 0, { bevel: 0.006 });
      for (const s of [-1, 1])
        slab(d, 0, 0, s * (half - 0.12), 0.16, 0.38, 0.03, 0, { bevel: 0.005 });
      const at = (k: number): number => half - 0.2 - k * ((half * 2 - 0.4) / 4);
      teddy(d, 0, 0.42, at(0), 0.1);
      // A bandage around the head, and an arm in a sling
      d.use('fabric', CREAM, 0.1, 0.05);
      d.tube(
        Array.from({ length: 13 }, (_, k): Vec3 => [
          0.01 + Math.cos((k / 12) * 6.283) * 0.073,
          0.7 + 0.012 * Math.sin(k),
          at(0) + Math.sin((k / 12) * 6.283) * 0.073,
        ]),
        0.012,
        5,
      );
      ragDoll(d.at(0, 0.41, at(1), -0.1), CORAL, [0.14, 0.09, 0.06], [0.5, 0.3, 0.18]);
      robot(d.at(0, 0.42, at(2), 0.2), [0.4, 0.56, 0.6]);
      creature(d.at(0, 0.42, at(3), 0.4), 'elephant', 1.15);
      pullDuck(d.at(-0.02, 0.42, at(4), 0.3), SKY);
      matt(d, CREAM);
      rod(d, [0.12, 0.44, at(4) - 0.08], [0.02, 0.44, at(4) - 0.14], 0.008, 5);
    },
  };
}

/** Low board below a window. What stands on it looks at the street. */
function display(x: number, z: number, half: number, start: number): Piece {
  return {
    x,
    z,
    turn: Math.PI,
    solid: { hx: 0.24, hz: half, top: 0.5 },
    draw(d, rng) {
      matt(d, [0.12, 0.3, 0.24]);
      slab(d, 0, 0, 0, 0.2, 0.44, half - 0.03, 0, { bevel: 0.006 });
      wood(d, 0.5);
      slab(d, 0, 0.44, 0, 0.23, 0.47, half, 0, { bevel: 0.006 });
      const count = Math.round((half * 2) / 0.44);
      for (let k = 0; k < count; k++) {
        const own = d.at(
          0,
          0.47,
          half - ((k + 0.5) / count) * half * 2,
          Math.PI + rng.range(-0.5, 0.5),
        );
        REPAIRED[(start + k * 5) % REPAIRED.length]!(own, rng);
      }
    },
  };
}

/** Otto's workshop at the market. The market itself stands in the middle of it. */
function otto(room: Room): RoomPlan {
  const { x0, x1, z0, z1, windows } = room;
  const pieces: Piece[] = [];
  const [tx, tz] = [x0 + 4.9, 0.85];
  pieces.push(checkers(room, [0.32, 0.6, 0.52], [0.62, 0.16, 0.12], 20));
  pieces.push(marketTable(tx, tz));

  // Behind it, along the back wall: faces, and shelves with everything that is well again
  pieces.push(faceBench(x0 + 0.38, tz, 1.9));
  const levels = [0.12, 0.7, 1.26, 1.82];
  pieces.push(
    shelves(x0 + 0.2, tz + 3.75, 0, {
      half: 1.5,
      deep: 0.38,
      tall: 2.36,
      levels,
      fill: toyRow(0, 0.38),
    }),
  );
  pieces.push(
    shelves(x0 + 0.2, tz - 3.75, 0, {
      half: 1.5,
      deep: 0.38,
      tall: 2.36,
      levels,
      fill: toyRow(9, 0.38),
    }),
  );

  // On the right: the doctor
  pieces.push(patient(x0 + 3.0, z0 + 0.95, QUARTER));
  pieces.push(trolley(x0 + 3.95, z0 + 1.15, QUARTER + 0.15));
  pieces.push(stool(x0 + 3.3, z0 + 2.15, 0.46, RED));
  pieces.push(earLine(x0 + 3.2, 2.42, z0, QUARTER, 1.45));
  pieces.push(bearChart(x0 + 5.35, 1.72, z0, QUARTER));
  pieces.push(waiting(x0 + 6.4, z0 + 0.3, QUARTER, 1.1));
  pieces.push(sconce(x0 + 6.6, 1.95, z0, QUARTER, 1.3));
  pieces.push(houseplant(x0 + 0.55, z0 + 0.5, 1.15, TEAL));

  // On the left: the stage and its audience
  pieces.push(booth(x0 + 4.2, z1 - 0.62, -QUARTER));
  pieces.push(audience(x0 + 4.2, z1 - 1.75, -QUARTER));
  pieces.push(wallBench(x0 + 7.4, z1 - 0.28, -QUARTER, 0.95, [0.12, 0.34, 0.3]));
  pieces.push(sconce(x0 + 7.4, 1.95, z1, -QUARTER, 1.3));

  // In the windows, for those who only look
  pieces.push(display(x1 - 0.32, windows[0]!.z, 1.35, 2));
  pieces.push(bigWheel(x1 - 0.55, windows[1]!.z, 0));
  pieces.push(display(x1 - 0.32, windows[2]!.z, 1.45, 11));

  pieces.push(flyers(room, [x0 + 7.4, tz - 3.6, 2.7], [x0 + 6.9, tz + 4.3]));
  for (const [a, b] of [
    [x0 + 1.7, tz - 2.6],
    [x0 + 1.7, tz + 2.7],
    [x0 + 7.4, tz - 0.4],
  ] as const)
    pieces.push(pendant(room, a, b, 2.45, [0.72, 0.16, 0.1], 2.6));
  for (const [a, b] of [
    [tx, tz - TABLE.hz - 1.3],
    [tx, tz + TABLE.hz + 1.2],
    [x1 - 1.4, z0 + 2.2],
    [x1 - 1.4, z1 - 1.8],
  ] as const)
    pieces.push(shine(a, 2.6, b, 2));

  const people: Person[] = [
    { x: x0 + 1.75, z: tz + 0.4, turn: 0.1, does: 'stand', host: true },
    { x: tx + TABLE.hx + 0.42, z: tz + 2.3, turn: Math.PI + 0.2, does: 'stand' },
    { x: tx - 0.3, z: tz - TABLE.hz - 0.55, turn: QUARTER, does: 'talk' },
    { x: x0 + 7.8, z: z1 - 0.28, turn: -QUARTER, does: 'sit' },
    { x: x0 + 3.3, z: z0 + 2.15, turn: -QUARTER, does: 'sit' },
  ];
  return {
    finish: {
      wall: paint('plaster', [0.46, 0.76, 0.52], 0.1),
      dado: { paint: paint('plaster', [1.15, 1.22, 1.15], 0.1), height: 0.95 },
      floor: paint('plaster', [0.98, 1.02, 0.95], 0.12),
      ceiling: paint('plaster', [1.4, 1.62, 1.75], 0.08),
      beams: true,
      trim: paint('timber', [1.5, 0.52, 0.42], 0.12),
    },
    pieces,
    people,
  };
}

/** Frieda's workshop at the canals. The marbles go around the room, and the rest goes to the water. */
function frieda(room: Room): RoomPlan {
  const { x0, x1, z0, z1, height, windows } = room;
  const pieces: Piece[] = [];
  const wide = (z1 - z0) / 2;
  const deep = (x1 - x0) / 2;
  const mx = (x0 + x1) / 2;
  pieces.push(painted(x0, 0, 0, wide));
  pieces.push(painted(mx, z0, QUARTER, deep));
  pieces.push(painted(mx, z1, -QUARTER, deep));
  const spots: [number, number, number][] = [];
  for (let k = 0; k < 6; k++)
    for (let i = 0; i < 3; i++)
      spots.push([
        x0 + 1.5 + i * 3.3 + (k % 2) * 1.4 - 0.5,
        z0 + 1.8 * (k + 1),
        0.72 + 0.16 * ((i + k) % 3),
      ]);
  pieces.push(clouds(height, spots));

  // The river comes from the harbour, runs below the whale and ends in the sea on the wall.
  pieces.push(
    river(
      [
        [x1 - 0.9, 0.24, z0 + 0.3],
        [x1 - 2.3, 0.34, z0 + 1.7],
        [x0 + 5.6, 0.5, -2.5],
        [x0 + 4.1, 1.15, -0.6],
        [x0 + 4.0, 0.95, 1.1],
        [x0 + 5.0, 0.42, 3.2],
        [x0 + 4.4, 0.36, z1 - 0.1],
      ],
      [
        [x1 - 2.2, z0 + 1.65, 2.2, CORAL],
        [x0 + 6.2, -3.0, 2.3, SUN],
        [x0 + 5.1, 0.35, 1.9, CORAL],
        [x0 + 4.75, 2.3, 1.2, RED],
        [x0 + 4.95, 3.9, 4.6, SUN],
      ],
    ),
  );
  pieces.push(marbleRun(room));
  pieces.push(harbour(room));
  pieces.push(whale(room, x0 + 4.1, -0.5, QUARTER - 0.3));

  // Back wall: the bench below the mountain. On the left everybody sleeps.
  pieces.push(boatBench(x0 + 0.38, -0.3, 1.45));
  pieces.push(bedHouse(x0 + 2.1, z1 - 0.31, -QUARTER));
  pieces.push(soldOut(x0 + 6.55, z1 - 0.19, -QUARTER));

  pieces.push(whalePlan(x0, 1.92, -4.05, 0));

  // On the right the boats
  pieces.push(raceTable(x0 + 3.6, z0 + 0.26, QUARTER, 2.3));
  pieces.push(boatWall(x0 + 3.6, z0, QUARTER, 2.3, [1.5, 2.12]));
  pieces.push(beauty(x1 - 2.3, z0 + 2.35, 0.5));

  // In front: the horse, the last dragon, and a table for those who help
  pieces.push(rockingHorse(x1 - 1.75, 1.75, 0.5));
  pieces.push(dragonOnWheels(x1 - 0.75, windows[0]!.z + 0.1, -QUARTER));
  pieces.push(paintTable(x0 + 7.0, 4.15));
  pieces.push(stool(x0 + 6.3, 4.0, 0.46, SUN));
  pieces.push(stool(x0 + 7.15, 3.4, 0.46, TEAL));
  pieces.push(wallBench(x1 - 0.28, -0.2, Math.PI, 0.45, [0.12, 0.4, 0.46]));
  pieces.push(ducks(x0 + 6.7, -3.1, Math.PI - 0.35));
  pieces.push(
    escaped(
      [
        [3.9, -0.6],
        [3.3, -1.0],
        [3.5, -2.2],
        [2.9, -1.75],
        [2.2, -1.2],
        [2.5, -0.3],
        [1.7, -2.0],
        [1.4, -0.7],
        [2.0, 0.5],
        [3.2, 0.3],
        [1.2, 1.1],
        [0.9, -1.6],
        [2.7, -2.7],
        [4.3, -2.7],
        [1.9, -3.6],
        [0.6, 2.2],
        [2.6, 3.0],
        [4.4, 0.5],
      ],
      [x1 - 1.15, 0.05, 2.7],
    ),
  );
  pieces.push(
    kite(height, {
      kind: 'fish',
      at: [x0 + 7.4, 2.62, 3.9],
      turn: 2.2,
      lean: 0.5,
      size: 0.95,
      tints: [CORAL, SUN, CREAM],
    }),
  );
  pieces.push(
    kite(height, {
      kind: 'bird',
      at: [x0 + 2.0, 2.6, 2.6],
      turn: 0.7,
      lean: 0.45,
      size: 0.9,
      tints: [TEAL, SKY, CREAM],
    }),
  );
  pieces.push(paperLight(x0 + 1.9, 4.3, 2.3, height, 0.2, true, [1, 0.86, 0.5]));
  for (const [a, b] of [
    [x0 + 8.0, -1.4],
    [x0 + 2.2, -3.4],
    [x0 + 7.9, 2.9],
  ] as const)
    pieces.push(pendant(room, a, b, 2.5, [0.98, 0.94, 0.86], 2.6));

  for (const [a, y, b] of [
    [x0 + 1.5, 2.3, -0.2],
    [x0 + 3.6, 2.5, z0 + 1.4],
    [x0 + 1.5, 2.4, -4],
    [x0 + 6.4, 2.4, z1 - 1.4],
  ] as const)
    pieces.push(shine(a, y, b, 2.2));

  const people: Person[] = [
    { x: x0 + 4.75, z: -2.95, turn: 0.3, does: 'stand', host: true },
    { x: x0 + 6.3, z: 4.0, turn: 0.2, does: 'sit' },
    { x: x0 + 7.15, z: 3.4, turn: QUARTER, does: 'sit' },
    { x: x0 + 1.1, z: 0, turn: Math.PI, does: 'sit' },
    { x: x0 + 2.4, z: -4.6, turn: -QUARTER, does: 'stand' },
  ];
  return {
    finish: {
      wall: paint('plaster', [1.3, 1.08, 0.86], 0.08),
      floor: paint('plaster', [1.08, 0.98, 0.78], 0.12),
      ceiling: paint('plaster', [0.4, 1.05, 2.3], 0.05),
      beams: true,
      trim: paint('timber', [2.6, 3.9, 5.2], 0.1),
    },
    pieces,
    people,
  };
}
