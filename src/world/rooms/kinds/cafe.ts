import { paint, tint } from '../../architecture/elements.ts';
import { bow, fine, iron, orb, slab, steel } from '../../street/craft.ts';
import { loaf } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { disc, lathe } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import {
  board,
  counter,
  guest,
  hangingPlant,
  houseplant,
  pendant,
  picture,
  rug,
  sconce,
  shelves,
  sofa,
  table,
  wallBench,
  writing,
} from '../furniture.ts';
import type { Furnish, Person, Piece } from '../room.ts';

const WALLS = ['#f0dfc2', '#dfe6d2', '#f2d9c0'] as const;
const CREAM: Vec3 = [0.96, 0.94, 0.88];

/** A place to sit down: a counter at the back, tables by the windows, a bench and a sofa. */
export const cafe: Furnish = (room, rng) => {
  const { x0, x1, z0, z1, door } = room;
  const accent = rng.pick(ACCENTS);
  const chairs = rng.pick(ACCENTS);
  const wide = z1 - z0;
  const middle = (z0 + z1) / 2;
  const pieces: Piece[] = [];
  const people: Person[] = [];
  /** Side of the bench. The sofa stands on the other one. */
  const hand = door.z > middle ? -1 : 1;
  const [bench, corner] = hand > 0 ? [z1, z0] : [z0, z1];

  // The counter stands across the back, with room for whoever makes the coffee.
  const half = Math.min(2.6, wide / 2 - 1.9);
  const bar = x0 + 1.6;
  pieces.push(counter(bar, middle, 0, half, accent));
  const steam = { x: 0.05, y: 0.45, over: 0.12, wide: 0.2, tall: 0.5 };
  pieces.push({ x: bar, y: 1.045, z: middle + half - 0.55, steam, draw: machine });
  pieces.push({ x: bar, y: 1.045, z: middle - half + 0.6, draw: cakes });
  pieces.push({
    x: bar,
    y: 1.045,
    z: middle,
    draw: (d, own) => {
      for (let k = 0; k < 6; k++)
        cup(d, -0.15 + (k % 2) * 0.1, 0, -0.2 + k * 0.08, own.pick(ACCENTS));
    },
  });
  // Behind the counter there is no room for two, so they let everybody pass.
  people.push({ x: bar - 0.62, z: middle + 0.5, turn: 0, does: 'stand', host: true, soft: true });
  const levels = [0.06, 0.5, 0.95, 1.33, 1.69];
  pieces.push(
    shelves(x0 + 0.165, middle, 0, {
      half: wide / 2 - 0.7,
      deep: 0.32,
      tall: 2.05,
      levels,
      fill: crockery,
    }),
  );
  pieces.push(
    board(x0 + 0.005, 2.56, middle, 0, 2.8, 0.74, (own) => [
      ...writing(own, -0.5, 0.14, 1.05, 0.085),
      ...[0, 1, 2, 3, 4, 5].flatMap((k) =>
        writing(own, k % 2 ? 0.25 : -1.2, -0.05 - (k >> 1) * 0.1, 0.9, 0.04),
      ),
      bow(-0.95, 0.2, 0.07, 3.3, 6.1, 9),
      bow(0.95, 0.2, 0.07, 3.3, 6.1, 9),
    ]),
  );
  for (const k of [-1, 0, 1])
    pieces.push(pendant(room, bar + 0.15, middle + k * half * 0.66, 2.05, accent, 1.5));

  // Tables stand along the windows. The way from the door to the counter stays free.
  for (const { z } of room.windows) {
    if (Math.abs(z - door.z) < 1.9) continue;
    const at = Math.min(z1 - 1.25, Math.max(z0 + 1.25, z));
    const turn = rng.range(-0.5, 0.5);
    pieces.push(table(x1 - 1.2, at, 3, turn, chairs));
    for (let k = people.length ? 2 : 1; k < 3; k++) people.push(guest(x1 - 1.2, at, 3, turn, k));
    pieces.push(pendant(room, x1 - 1.2, at, 1.95, accent, 2));
  }

  const from = bar + 0.75;
  const to = x1 - 2.55;
  const along = (from + to) / 2;
  const long = (to - from) / 2;
  const inwards = -hand * (Math.PI / 2);
  if (long > 0.7) {
    pieces.push(wallBench(along, bench - hand * 0.27, inwards, long, accent));
    for (const k of long > 1.2 ? [-1, 1] : [0]) {
      const x = along + k * long * 0.52;
      pieces.push(table(x, bench - hand * 0.95, 1, inwards, chairs));
      pieces.push(sconce(x, 1.72, bench, inwards));
    }
    pieces.push(picture(along, 1.75, bench, inwards, 0.75, 0.95));
    pieces.push(rug(along, corner + hand * 1.3, long, 1.1, [0.72, 0.5, 0.36]));
    pieces.push(sofa(along, corner + hand * 0.47, -inwards, Math.min(1, long - 0.2), chairs));
    people.push({ x: along - 0.3, z: corner + hand * 0.52, turn: -inwards, does: 'sit' });
    pieces.push(lowTable(along, corner + hand * 1.4, Math.PI / 2));
    pieces.push(picture(along - 0.42, 1.72, corner, -inwards, 0.62, 0.85));
    pieces.push(picture(along + 0.38, 1.8, corner, -inwards, 0.55, 0.55));
    pieces.push(sconce(along + long, 1.72, corner, -inwards));
    pieces.push(sconce(along - long, 1.72, corner, -inwards));
  }
  pieces.push(pendant(room, along + 0.2, middle, 2.3, accent, 2.4));
  // More tables stand in the middle of a wide room, in two loose rows.
  const [first, last] = [corner + hand * 3.7, bench - hand * 2.95];
  const rows = Math.floor(Math.abs(last - first) / 1.35) + 1;
  for (let k = 0; k < rows; k++) {
    const z = first + ((last - first) * k) / Math.max(1, rows - 1);
    if (Math.abs(z - door.z) < 1.45 || (last - first) * hand < 0) continue;
    const x = along + (k % 2 ? 0.75 : -0.55);
    const turn = rng.range(0, 6);
    const count = k % 2 ? 2 : 3;
    pieces.push(table(x, z, count, turn, chairs));
    if (k % 3 === 0) people.push(guest(x, z, count, turn, 0), guest(x, z, count, turn, 1));
  }
  pieces.push(houseplant(x1 - 0.4, z0 + 0.4, rng.range(1.2, 1.5), rng.pick(ACCENTS)));
  pieces.push(houseplant(x1 - 0.4, z1 - 0.4, rng.range(1.2, 1.5), rng.pick(ACCENTS)));
  for (const { z } of room.windows)
    pieces.push(
      hangingPlant(room, x1 - 0.32, z + (z > door.z ? 1.1 : -1.1), 2.0, rng.pick(ACCENTS)),
    );

  return {
    finish: {
      wall: paint('plaster', tint(rng.pick(WALLS)), 0.1),
      dado: { paint: paint('timber', dark(accent), 0.1), height: 1.05 },
      floor: paint('timber', [1.1, 0.95, 0.78], 0.1),
      ceiling: paint('plaster', [1.05, 1.02, 0.95], 0.1),
      beams: true,
      trim: paint('beam', [0.95, 0.74, 0.54], 0.12),
    },
    pieces,
    people,
  };
};

/** Painted wood keeps the grain, so its colour is a multiple of that of the boards. */
const dark = ([r, g, b]: Vec3): Vec3 => [0.4 + r * 1.3, 0.6 + g * 1.6, 0.7 + b * 2.4];

function lowTable(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.3, hz: 0.42, top: 0.4 },
    draw(d, rng) {
      wood(d, 0.7);
      slab(d, 0, 0.36, 0, 0.3, 0.4, 0.42, 0, { bevel: 0.012 });
      for (const a of [-0.24, 0.24])
        for (const b of [-0.35, 0.35]) slab(d, a, 0, b, 0.02, 0.36, 0.02);
      cup(d, 0.08, 0.4, 0.18, rng.pick(ACCENTS));
      cup(d, -0.1, 0.4, -0.05, rng.pick(ACCENTS));
    },
  };
}

function cup(d: Draft, x: number, y: number, z: number, glaze: Vec3): void {
  d.use('ceramic', glaze, 0.05, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [0.022, y],
      [0.026, y + 0.006],
      [0.038, y + 0.03],
      [0.041, y + 0.07],
      [0.0385, y + 0.071],
      [0.034, y + 0.03],
      [0, y + 0.012],
    ],
    12,
    { plain: true },
  );
}

/** Hundreds of these stand on the shelves, where nobody can look into them. */
function simpleCup(d: Draft, x: number, y: number, z: number, glaze: Vec3): void {
  d.use('ceramic', glaze, 0.05, 0.3);
  const rim = y + 0.07;
  lathe(
    d,
    x,
    z,
    [
      [0.024, y],
      [0.039, y + 0.032],
      [0.041, rim],
      [0.034, rim - 0.012],
    ],
    8,
    { plain: true },
  );
}

/** Cups, jars and plates between two sides of a shelf. */
function crockery(d: Draft, rng: Random, level: number, from: number, to: number): void {
  const kind = rng.int(0, 2);
  const step = kind === 1 ? 0.15 : 0.1;
  for (let z = from + 0.07; z < to - 0.05; z += step) {
    if (rng.chance(0.12)) continue;
    if (kind === 0)
      for (const x of [0.1, 0.2]) simpleCup(d, x, level, z, rng.pick([CREAM, ...ACCENTS]));
    else if (kind === 1) jar(d, rng, 0.16, level, z);
    else {
      d.use('ceramic', CREAM, 0.05, 0.3);
      for (let k = 0; k < 4; k++)
        lathe(
          d,
          0.16,
          z,
          [
            [0.02, level + k * 0.012],
            [0.048, level + 0.012 + k * 0.012],
            [0.046, level + 0.014 + k * 0.012],
            [0, level + 0.004 + k * 0.012],
          ],
          8,
          { plain: true },
        );
    }
  }
}

/** Tea, beans or sugar with a lid of cork. */
function jar(d: Draft, rng: Random, x: number, y: number, z: number): void {
  const tall = rng.range(0.13, 0.22);
  const inside: Vec3 = rng.pick([
    [0.2, 0.09, 0.04],
    [0.42, 0.5, 0.22],
    [0.85, 0.74, 0.5],
    [0.62, 0.26, 0.12],
  ] as const);
  d.use('ceramic', inside, 0.02, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [0.045, y],
      [0.05, y + 0.012],
      [0.05, y + tall - 0.02],
      [0.04, y + tall],
    ],
    9,
    { plain: true },
  );
  d.use('plaster', [0.62, 0.42, 0.24], 0.2, 0.4);
  lathe(
    d,
    x,
    z,
    [
      [0.042, y + tall],
      [0.045, y + tall + 0.025],
      [0, y + tall + 0.027],
    ],
    7,
    { plain: true },
  );
}

/** Coffee machine: a bent shell of brass with two groups, a gauge and cups on its back. */
function machine(d: Draft, rng: Random): void {
  steel(d);
  slab(d, -0.02, 0, 0, 0.24, 0.045, 0.36, 0, { bevel: 0.012 });
  brass(d);
  slab(d, -0.09, 0.045, 0, 0.14, 0.4, 0.34, 0, { bevel: 0.05 });
  slab(d, 0.03, 0.31, 0, 0.17, 0.43, 0.35, 0, { bevel: 0.035 });
  d.use('ceramic', [0.86, 0.32, 0.2], 0.05, 0.3);
  slab(d, 0.03, 0.43, 0, 0.17, 0.445, 0.35, 0, { bevel: 0.006 });
  for (const z of [-0.16, 0.16]) {
    steel(d);
    lathe(
      d,
      -0.17,
      z,
      [
        [0.036, 0.23],
        [0.036, 0.31],
      ],
      12,
    );
    wood(d, 0.2);
    d.tube(
      [
        [-0.2, 0.245, z],
        [-0.32, 0.235, z],
      ],
      0.013,
      7,
    );
    cup(d, -0.17, 0.05, z, CREAM);
  }
  d.use('ceramic', CREAM, 0.02, 0.3);
  orb(d, 0.2, 0.37, 0, 0.04, { sides: 14, rows: 6 });
  iron(d);
  for (const z of [-0.33, 0.33])
    d.tube(
      [
        [-0.13, 0.33, z],
        [-0.22, 0.28, z],
        [-0.23, 0.12, z],
      ],
      0.007,
      6,
    );
  for (let k = 0; k < 9; k++)
    cup(d, -0.05 + (k % 3) * 0.085, 0.445, -0.25 + Math.floor(k / 3) * 0.085, rng.pick(ACCENTS));
}

/** Cakes and pastry on stands. */
function cakes(d: Draft, rng: Random): void {
  const stand = (x: number, z: number, r: number, h: number): number => {
    d.use('ceramic', CREAM, 0.05, 0.3);
    lathe(
      d,
      x,
      z,
      [
        [r * 0.5, 0],
        [r * 0.45, 0.012],
        [0.02, 0.03],
        [0.02, h - 0.02],
        [r, h - 0.006],
        [r * 1.05, h + 0.008],
        [r, h],
      ],
      20,
      { plain: true },
    );
    disc(d, x, h, z, r, 20);
    return h;
  };
  const top = stand(0.02, 0.2, 0.15, 0.14);
  d.use('plaster', [0.36, 0.17, 0.08], 0.05, 0.4);
  lathe(
    d,
    0.02,
    0.2,
    [
      [0.12, top],
      [0.12, top + 0.07],
      [0.11, top + 0.08],
      [0, top + 0.082],
    ],
    22,
    { plain: true },
  );
  fine(d, () => {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      d.use('ceramic', [0.75, 0.08, 0.1], 0, 0.3);
      orb(d, 0.02 + Math.cos(a) * 0.09, top + 0.092, 0.2 + Math.sin(a) * 0.09, 0.014, {
        sides: 6,
        rows: 4,
      });
    }
  });
  const low = stand(0.02, -0.16, 0.17, 0.08);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    loaf(
      d,
      [0.02 + Math.cos(a) * 0.1, low, -0.16 + Math.sin(a) * 0.1],
      a + 1.4,
      0.11,
      0.055,
      0.045,
      3,
      rng.range(0.85, 1.2),
    );
  }
}
