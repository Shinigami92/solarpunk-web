import { paint, tint } from '../../architecture/elements.ts';
import { hash } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import {
  board,
  houseplant,
  pendant,
  picture,
  rug,
  sconce,
  shelves,
  table,
  wallBench,
  writing,
} from '../furniture.ts';
import type { Furnish, Person, Piece } from '../room.ts';
import { oven, peels } from './bakery-oven.ts';
import {
  baguettes,
  counter,
  display,
  ear,
  easel,
  guildSign,
  island,
  starters,
} from './bakery-shop.ts';
import {
  bunches,
  CORAL,
  CREAM,
  LOADS,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  type Dried,
  type Load,
  type Look,
} from './bakery-things.ts';
import {
  flourSacks,
  grains,
  mill,
  moulds,
  rack,
  trolley,
  trough,
  workTable,
} from './bakery-work.ts';
import { tiles } from './pottery-things.ts';

const CLAY: Vec3 = [0.56, 0.2, 0.1];
const LOOKS: readonly Look[] = [
  {
    wall: '#fbeace',
    floor: paint('terracotta', [0.98, 1.16, 0.84], 0.1),
    bands: [TEAL, SUN],
    paint: TEAL,
    lamps: [CORAL, TEAL],
    dome: [CLAY, CORAL, [0.9, 0.46, 0.14], SUN, [0.96, 0.78, 0.42], CREAM],
  },
  {
    wall: '#e6ead4',
    floor: paint('timber', [1.3, 1.16, 0.98], 0.1),
    bands: [CORAL, [0.96, 0.78, 0.42]],
    paint: PLUM,
    lamps: [SUN, CORAL],
    dome: [
      [0.05, 0.2, 0.22],
      [0.08, 0.33, 0.34],
      TEAL,
      [0.36, 0.66, 0.58],
      [0.7, 0.84, 0.7],
      CREAM,
    ],
  },
  {
    wall: '#f8dfca',
    floor: paint('paving', [1.04, 0.95, 0.82], 0.1),
    bands: [SKY, CREAM],
    paint: SKY,
    lamps: [SKY, SUN],
    dome: [[0.1, 0.18, 0.34], SKY, [0.5, 0.68, 0.8], CREAM, [0.96, 0.78, 0.42], SUN],
  },
];

const HERBS: readonly (readonly Dried[])[] = [
  ['wheat', 'lavender', 'sage', 'wheat'],
  ['rose', 'wheat', 'wheat', 'lavender'],
  ['sage', 'wheat', 'rose', 'wheat'],
];

/**
 * An open bakery. Who comes in sees the fire in the oven at once. On one side people work around
 * a long table, on the other are the counter and a place to wait. In a wide house and in half of
 * the others the oven stands at the back and faces the window; else it stands at the side.
 */
export const bakery: Furnish = (room, rng) => {
  const { x0, x1, z0, z1, door, windows } = room;
  const wide = z1 - z0 > 13;
  // The first random numbers of houses are too much alike to choose with them.
  const kind = hash(room.lot.seed, 1) % 2;
  const beside = !wide && kind === 1;
  const look = LOOKS[wide ? 0 : 1 + kind]!;
  const pieces: Piece[] = [];
  const people: Person[] = [];
  const [work, sale] = look.lamps;
  const tiled = (from: number, to: number, wall: 'back' | 'side'): Piece =>
    tiles(
      wall === 'back' ? x0 : (from + to) / 2,
      wall === 'back' ? (from + to) / 2 : z1,
      wall === 'back' ? 0 : -Math.PI / 2,
      (to - from) / 2,
      [0.13, 1.93],
      0.2,
      (i, j, own) => {
        // Two lines of colour run around the workshop.
        if (j === 7) return look.bands[i % 2]!;
        if (j === 1) return shade(look.bands[0], 0.9);
        return shade(CREAM, own.chance(0.06) ? 0.82 : 0.92);
      },
    );

  if (beside) {
    const [mouth, middle] = [z1 - 2.2, x0 + 3.5];
    pieces.push(oven(room, x0 + 1.4, z1, -Math.PI / 2, look));
    pieces.push(tiled(door.z + 0.9, z1, 'back'), tiled(x0, x0 + 6, 'side'));
    pieces.push(peels(x0, door.z + 1.45, 0));
    pieces.push(moulds(x0 + 0.012, door.z + 2.75));
    pieces.push(mill(x0 + 0.62, mouth - 0.62));
    pieces.push(sconce(x0 + 0.01, 2.2, mouth - 0.62, 0, 1.3));
    pieces.push(workTable(middle, mouth - 1.7, -Math.PI / 2, 1.45));
    for (const k of [-0.75, 0.75])
      pieces.push(pendant(room, middle + k, mouth - 1.7, 1.95, work, 2));
    pieces.push(
      rack(x0 + 4.4, z1 - 0.27, -Math.PI / 2, 1.5, [
        { y: 0.16, lean: 0, loads: [LOADS.proof, LOADS.proof, LOADS.proof] },
        { y: 0.6, lean: 0, loads: [LOADS.boule, LOADS.proof, LOADS.loaf] },
        { y: 1.04, lean: 0, loads: [LOADS.loaf, LOADS.rye, LOADS.boule] },
        { y: 1.48, lean: 0, loads: [LOADS.rye, LOADS.boule, LOADS.baguette] },
      ]),
    );
    pieces.push(pendant(room, x0 + 5.2, z1 - 1.3, 2.05, work, 2));
    people.push({
      x: middle - 0.2,
      z: mouth - 0.85,
      turn: -Math.PI / 2,
      does: 'stand',
      host: true,
    });
  } else {
    const hearth = door.z + 2.75;
    const middle = hearth + 0.75;
    pieces.push(oven(room, x0, hearth, 0, look));
    pieces.push(tiled(hearth - 2.5, z1, 'back'));
    pieces.push(peels(x0, hearth - 1.9, 0));
    pieces.push(workTable(x0 + 4.9, middle, 0, 1.5));
    for (const k of [-0.8, 0.8]) pieces.push(pendant(room, x0 + 4.9, middle + k, 1.95, work, 2));
    pieces.push(mill(x0 + 0.62, hearth + 2.1));
    pieces.push(sconce(x0 + 0.01, 2.2, hearth + 2.1, 0, 1.3));
    if (wide) {
      pieces.push(moulds(x0 + 0.012, hearth + 3.85));
      pieces.push(flourSacks(x0 + 0.5, z1 - 0.95, 0));
      pieces.push(trough(x0 + 3.5, z1 - 1.85, 0));
      pieces.push(pendant(room, x0 + 3.3, z1 - 1.6, 2.05, work, 2.2));
    } else pieces.push(flourSacks(x0 + 0.76, z1 - 0.46, Math.PI / 2));
    pieces.push(
      rack(x0 + 4.4, z1 - 0.27, -Math.PI / 2, 2.1, [
        { y: 0.16, lean: 0, loads: [LOADS.proof, LOADS.proof, LOADS.proof, LOADS.proof] },
        { y: 0.6, lean: 0, loads: [LOADS.boule, LOADS.proof, LOADS.loaf, LOADS.proof] },
        { y: 1.04, lean: 0, loads: [LOADS.loaf, LOADS.boule, LOADS.boule, LOADS.rye] },
        { y: 1.48, lean: 0, loads: [LOADS.rye, LOADS.loaf, LOADS.baguette, LOADS.boule] },
      ]),
    );
    people.push({ x: x0 + 4.05, z: middle - 0.15, turn: 0, does: 'stand', host: true });
  }
  // Grain below the window that is farthest from the door, and a trolley beside it
  const last = windows[0]!;
  pieces.push(grains(x1 - 0.42, last.z));
  pieces.push(trolley(x1 - 0.36, wide ? (last.z + windows[1]!.z) / 2 : z1 - 0.75, Math.PI));

  // The shop
  const half = wide ? 2.15 : 1.75;
  const bar = x0 + 2;
  const along = door.z - half - 0.15;
  pieces.push(counter(bar, along, half, look.paint));
  const sorts = wide ? 5 : 4;
  const offer = (y: number, all: readonly Load[]): { y: number; lean: number; loads: Load[] } => {
    const first = rng.int(0, all.length - 1);
    return {
      y,
      lean: 0.36,
      loads: Array.from({ length: sorts }, (_, k) => all[(first + k) % all.length]!),
    };
  };
  const behind = half + 0.25;
  pieces.push(
    rack(x0 + 0.27, along + 0.1, 0, behind, [
      offer(0.3, [LOADS.boule, LOADS.rye, LOADS.loaf]),
      offer(0.72, [LOADS.loaf, LOADS.boule, LOADS.baguette]),
      offer(1.14, [LOADS.baguette, LOADS.loaf, LOADS.boule, LOADS.rye]),
      offer(1.56, [LOADS.croissant, LOADS.pretzel, LOADS.roll, LOADS.pretzel, LOADS.roll]),
    ]),
  );
  pieces.push(
    board(x0 + 0.005, 2.5, along + 0.1, 0, 2.7, 0.66, (own) => [
      ...writing(own, -0.62, 0.12, 1.3, 0.09),
      ...[0, 1].flatMap((k) => writing(own, -1.15, -0.06 - k * 0.1, 0.95, 0.04)),
      ...[0, 1].flatMap((k) => writing(own, 0.28, -0.06 - k * 0.1, 0.95, 0.04)),
      ...ear(-1, 0.12, 0.17),
      ...ear(1, 0.12, 0.17),
    ]),
  );
  for (const k of [-1, 0, 1])
    pieces.push(pendant(room, bar + 0.1, along + k * (half - 0.7), 2.1, sale, 1.9));
  pieces.push(baguettes(bar + 0.1, along + half + 0.32));
  pieces.push(guildSign(room, bar + 1.15, along));
  pieces.push(easel(x0 + 5.7, door.z + 1.45, -0.75));
  const shop = windows.at(-1)!;
  pieces.push(display(x1 - 0.38, shop.z + (wide ? 0 : 0.14), wide ? 1.1 : 0.98));

  // A place to wait, and sourdough for everybody who wants to bake at home
  const seat = x0 + 5.2;
  pieces.push(wallBench(seat, z0 + 0.27, Math.PI / 2, 1.25, look.paint));
  pieces.push(table(seat, z0 + 1, 1, Math.PI / 2, look.bands[0]));
  pieces.push(picture(seat, 1.8, z0, Math.PI / 2, 0.8, 0.8));
  for (const k of [-1, 1]) pieces.push(sconce(seat + k * 0.95, 1.75, z0, Math.PI / 2, 1.1));
  pieces.push(
    shelves(x0 + 2, z0 + 0.135, Math.PI / 2, {
      half: 0.95,
      deep: 0.26,
      tall: 1.75,
      levels: [0.06, 0.5, 0.92, 1.34],
      fill: starters,
    }),
  );
  pieces.push(sconce(x0 + 2, 2.2, z0, Math.PI / 2, 1.2));
  pieces.push(houseplant(x1 - 0.5, z0 + 0.42, 1, look.bands[0]));
  if (wide) {
    pieces.push(houseplant(x0 + 0.6, z0 + 0.6, 1.25, TEAL));
    // What goes well with bread, on a table in the middle
    pieces.push(island(x0 + 4.9, door.z - 2.75));
    pieces.push(pendant(room, x0 + 4.9, door.z - 2.75, 2.15, work, 1.7));
  }
  pieces.push(rug(x1 - 1.15, door.z, 0.5, 0.75, [0.5, 0.36, 0.24]));

  // Herbs and grain dry on the beams.
  const beams = Math.max(2, Math.round((z1 - z0) / 1.7));
  const spots: readonly (readonly [beam: number, x: number])[] = wide
    ? [
        [4, x0 + 5.4],
        [6, x0 + 2.6],
        [7, x0 + 5.6],
        [1, x0 + 5],
        [2, x0 + 5.9],
      ]
    : [
        [beams - 2, x0 + 5.6],
        [beams - 4, x0 + 3.4],
        [1, x0 + 5.6],
        [0, x0 + 2.4],
      ];
  spots.forEach(([beam, x], k) =>
    pieces.push({
      x,
      z: z0 + ((z1 - z0) * (beam + 0.5)) / beams,
      draw: (d, own) => bunches(d, own, 0.95, room.height - 0.19, HERBS[k % HERBS.length]!),
    }),
  );

  people.push(
    { x: bar - 0.85, z: along - 0.3, turn: 0, does: 'talk' },
    { x: bar + 0.95, z: along - 0.2, turn: Math.PI, does: 'talk' },
    { x: seat - 0.55, z: z0 + 0.32, turn: Math.PI / 2, does: 'sit' },
  );
  return {
    finish: {
      wall: paint('plaster', tint(look.wall), 0.1),
      floor: look.floor,
      ceiling: paint('plaster', [1.08, 1.05, 0.98], 0.1),
      beams: true,
      trim: paint('beam', [0.95, 0.74, 0.54], 0.12),
    },
    pieces,
    people,
  };
};
