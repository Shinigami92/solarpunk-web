import { paint } from '../../architecture/elements.ts';
import { slab } from '../../street/craft.ts';
import { crate, sack, wateringCan } from '../../street/goods.ts';
import { wood } from '../../street/kinds.ts';
import { disc, lathe } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { pendant, rug, sconce, sofa } from '../furniture.ts';
import type { Furnish, Person, Piece, Room } from '../room.ts';
import {
  bundle,
  chives,
  herb,
  lettuce,
  rosemary,
  strawberry,
  tomato,
  tray,
  violet,
  type Crop,
} from './seeds-crops.ts';
import {
  aloe,
  banana,
  cactus,
  citrus,
  clay,
  climber,
  fern,
  monstera,
  pearls,
  rosette,
  trailing,
  type Plant,
} from './seeds-plants.ts';
import { fishTower, print, wardrobe, windowSeat } from './seeds-corners.ts';
import { growRack, lightBar, potStack, pottingBench, shine } from './seeds-nursery.ts';
import { CREAM, ladder, packet, packetWall, seedCabinet, seedTable } from './seeds-store.ts';
import { dryingLadder, plantStand, stairs, trough, wheelbarrow } from './seeds-things.ts';

const GLAZES: readonly Vec3[] = [[0.2, 0.44, 0.42], [0.92, 0.6, 0.2], CREAM, [0.36, 0.46, 0.58]];
const BASIL: Vec3 = [0.24, 0.52, 0.13];
const SAGE_LEAF: Vec3 = [0.42, 0.54, 0.4];
const MINT: Vec3 = [0.22, 0.5, 0.24];
const PURPLE: Vec3 = [0.26, 0.12, 0.22];
const BLOOMS: readonly Vec3[] = [
  [0.46, 0.24, 0.66],
  [0.9, 0.44, 0.56],
  [0.94, 0.9, 0.86],
  [0.78, 0.2, 0.3],
];
const LAMP: Vec3 = [0.5, 0.64, 0.42];

/**
 * The seed library and nursery of the city. The way from the door leads to a wall of drawers with
 * all its seeds. Young plants grow on one side of it, fish and tomatoes live on the other one.
 */
export const seeds: Furnish = (room) => {
  const { x0, x1, z0, z1, door, height } = room;
  const pieces: Piece[] = [];
  const axis = door.z;
  const quarter = Math.PI / 2;
  const beamAt = (near: number): number => {
    const count = Math.max(2, Math.round((z1 - z0) / 1.7));
    const step = (z1 - z0) / count;
    return z0 + step * (Math.round((near - z0) / step - 0.5) + 0.5);
  };

  // The way to the seeds
  const half = 2.7;
  pieces.push(seedCabinet(x0, axis, half));
  pieces.push(ladder(x0 + 0.62, axis + 1.75));
  const bench = x0 + 2.35;
  pieces.push(seedTable(bench, axis));
  pieces.push(rug(bench + 2.5, axis, 1.75, 0.62, [0.5, 0.56, 0.42]));
  pieces.push(pendant(room, bench, axis + 0.05, 1.86, LAMP, 1.7));
  pieces.push(dryingLadder(bench - 0.02, axis, 1.15, 2.52, height, hung));
  for (const [z, size] of [
    [axis - 2.1, 0.55],
    [axis - 1.35, 0.4],
    [axis + 2.15, 0.5],
  ] as const)
    pieces.push(shelfTop(x0 + 0.24, 2.39, z, size));
  for (const [k, [dx, dz]] of [
    [0.1, 1.35],
    [-0.38, 1.42],
  ].entries())
    pieces.push(openSack(bench + dx!, axis - dz!, k));

  // The nursery: young plants below lamps, and the long table on which they get their first pots
  const wall = z0 + 0.32;
  const last = axis - half - 0.46;
  pieces.push(growRack(x0 + 0.25, (wall + last) / 2, 0, nursery((last - wall) / 2)));
  pieces.push(shine(x0 + 0.95, 1.4, wall + 0.7, 0.75));
  pieces.push(shine(x0 + 0.95, 1.4, last - 0.7, 0.75));
  const table = z0 + 2.75;
  pieces.push(plantTable(x0 + 4.75, table, 2.05));
  pieces.push(lightBar(x0 + 3.75, table, quarter, 0.95, 2.0, height));
  pieces.push(lightBar(x0 + 5.75, table, quarter, 0.95, 2.0, height));
  pieces.push(pottingBench(x0 + 3.95, z0, quarter, 2.3));
  pieces.push(wardrobe(x0 + 7.35, z0, quarter));
  pieces.push(bigPot(x1 - 0.62, z0 + 0.62, 0.27, 0.42, CREAM, (d, own) => banana(d, own, 1.6)));

  pieces.push(
    wheelbarrow(x1 - 2, z0 + 2.05, -0.55, (d, own) => {
      lettuce(d.at(0, 0, 0.13, 0), own, 0.16);
      lettuce(d.at(-0.02, 0, -0.14, 0), own, 0.16, true);
    }),
  );

  // Lemon trees on both sides of the way, and plants for everybody's home
  for (const way of [-1, 1])
    pieces.push(
      bigPot(bench + 0.95, axis + way * 2, 0.26, 0.4, [0.72, 0.36, 0.22], (d, own) =>
        citrus(d, own, 1.15),
      ),
    );
  pieces.push(plantStand(x1 - 4.3, axis - 2.15, gifts));

  // Fish, and what grows from their water
  const pond = [x1 - 4.1, axis + 2.75] as const;
  pieces.push(fishTower(pond[0], pond[1], 0.98, 2.15, tower()));
  const vines = (x0 + 0.55 + x1 - 3.6) / 2;
  pieces.push(trough(vines, z1, -quarter, (x1 - 3.6 - x0 - 0.55) / 2, 2.72, 6, tomatoes));
  pieces.push(shine(vines - 1.3, 2.3, z1 - 1.1, 1));
  pieces.push(shine(vines + 1.3, 2.3, z1 - 1.1, 1));
  const shade = [axis + half + 0.5, z1 - 0.6] as const;
  pieces.push(growRack(x0 + 0.25, (shade[0] + shade[1]) / 2, 0, forest((shade[1] - shade[0]) / 2)));

  // Two climbers run from their pots along the beams.
  for (const [z, tint] of [
    [axis - half - 0.24, [0.2, 0.46, 0.14]],
    [axis + half + 0.24, [0.3, 0.5, 0.14]],
  ] as const) {
    const beam = beamAt(z + Math.sign(z - axis) * 0.3);
    pieces.push(climbing(x0 + 0.24, z, beam - z, x1 - x0 - 2.4, height - 0.17, tint));
  }

  // Windows: cacti on steps in the sun, and a seat for those who only want to look
  const [right, left] = room.windows.toSorted((a, b) => a.z - b.z) as [
    Room['windows'][number],
    Room['windows'][number],
  ];
  pieces.push(stairs(x1, right.z, Math.PI, 1.3, succulents));
  pieces.push(packetWall(x1, axis - 1.7, Math.PI, 0.6));
  pieces.push(windowSeat(x1, left.z, Math.PI, 1.25, [0.42, 0.52, 0.36]));
  pieces.push(rug(x1 - 1.75, left.z, 1.05, 1.15, [0.74, 0.5, 0.36]));
  pieces.push(sofa(x1 - 2.3, left.z + 0.75, -0.45, 0.32, [0.72, 0.42, 0.26]));
  pieces.push(teaTable(x1 - 1.45, z1 - 0.62));
  pieces.push(pendant(room, x1 - 1.5, left.z, 2.05, LAMP, 1.4));
  pieces.push(
    bigPot(x1 - 0.42, axis + 2.05, 0.23, 0.36, [0.2, 0.44, 0.42], (d, own) =>
      monstera(d, own, 1.15),
    ),
  );
  const prints = ['poppy', 'fern', 'pea', 'root'] as const;
  prints.forEach((kind, k) => pieces.push(print(x1 - 3.1 + k * 0.58, 1.72, z1, -quarter, kind)));
  pieces.push(sconce(x1 - 0.62, 1.95, z1, -quarter));
  pieces.push(sconce(x0 + 7.35, 2.12, z0, quarter, 0.8));
  pieces.push(pendant(room, x1 - 2, axis, 2.3, LAMP, 1.3));

  for (const [x, z, y, long, kind] of [
    [x1 - 0.45, right.z - 1.05, 2.12, 0.75, 0],
    [x1 - 0.45, right.z + 1.15, 2.2, 0.6, 1],
    [x1 - 0.5, left.z + 1.2, 2.18, 0.65, 0],
    [x1 - 2.7, axis - 1.55, 2.3, 0.6, 2],
    [x1 - 2.9, axis + 1.3, 2.38, 0.5, 2],
  ] as const)
    pieces.push(hanging(room, x, z, y, long, kind));

  const people: Person[] = [
    { x: bench - 0.75, z: axis - 0.35, turn: 0, does: 'stand', host: true },
    { x: vines + 0.4, z: z1 - 0.98, turn: quarter, does: 'tend' },
    { x: x1 - 0.32, z: left.z - 0.3, turn: Math.PI, does: 'sit' },
  ];

  return {
    finish: {
      wall: paint('plaster', [1.02, 1, 0.9], 0.1),
      dado: { paint: paint('timber', [0.62, 1.05, 1.05], 0.1), height: 1.1 },
      floor: paint('paving', [1.08, 0.96, 0.82], 0.1),
      ceiling: paint('plaster', [1.05, 1.04, 0.96], 0.1),
      beams: true,
      trim: paint('beam', [0.95, 0.74, 0.54], 0.12),
    },
    pieces,
    people,
  };
};

const hung = (d: Draft, rng: Random, k: number): void => {
  // The lamp takes the middle.
  if (k > 4 && k < 9) return;
  const tints: readonly Vec3[] = [
    [0.5, 0.38, 0.7],
    [0.82, 0.66, 0.3],
    [0.48, 0.54, 0.36],
    [0.68, 0.26, 0.2],
    [0.86, 0.8, 0.66],
  ];
  bundle(d, rng, rng.range(0.34, 0.44), tints[(k * 3) % 5]!);
};

/** Pot with long shoots on top of the cabinet. */
function shelfTop(x: number, y: number, z: number, long: number): Piece {
  return {
    x,
    y,
    z,
    draw(d, rng) {
      clay(d, 0.1, 0.16, rng.pick(GLAZES));
      trailing(d.at(0.05, 0.15, 0, 0), rng, 0.11, long, [0.2, 0.46, 0.15], 9);
    },
  };
}

function openSack(x: number, z: number, k: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.18, hz: 0.18, top: 0.5 },
    draw(d, rng) {
      const tints: readonly Vec3[] = [
        [0.88, 0.62, 0.2],
        [0.86, 0.8, 0.64],
      ];
      sack(d, rng, 0, 0, 0, 0.2, 0.5 - k * 0.08, tints[k]!);
    },
  };
}

/** Trays with young plants on three boards, and what they need on the lowest one. */
const nursery = (half: number): Parameters<typeof growRack>[3] => ({
  half,
  deep: 0.5,
  tall: 2.12,
  levels: [0.12, 0.62, 1.12, 1.62],
  bays: 4,
  fill(d, rng, level, bay, wide) {
    if (level === 0) {
      if (bay === 1) wateringCan(d, 0, 0, -0.1, 0.5, [0.86, 0.5, 0.2], 1.05);
      else if (bay === 2) crate(d, (a, up, b) => [a, up, b], 0.18, 0.3, 0.22, 0.9);
      for (const b of bay === 1 ? [0.32] : bay === 2 ? [] : [-0.27, 0, 0.27])
        potStack(d.at(rng.range(-0.05, 0.05), 0, b, 0), rng, rng.range(0.08, 0.11), rng.int(2, 4));
      return;
    }
    const crops: readonly (readonly Crop[])[] = [
      ['chard', 'lettuce', 'basil', 'lettuce'],
      ['marigold', 'cress', 'chard', 'basil'],
      ['lettuce', 'basil', 'cress', 'marigold'],
    ];
    tray(d, rng, 0.2, wide - 0.02, crops[level - 1]![bay]!);
  },
});

/** Plants that like the shade, large enough to move into somebody's home. */
const forest = (half: number): Parameters<typeof growRack>[3] => ({
  half,
  deep: 0.5,
  tall: 2.12,
  levels: [0.12, 0.76, 1.42],
  bays: 2,
  fill(d, rng, level, bay, wide) {
    const plants: readonly (readonly Plant[])[] = [
      [(own, r) => monstera(own, r, 0.5), (own, r) => fern(own, r, 0.8)],
      [(own, r) => fern(own, r, 0.85), (own, r) => herb(own, r, 0.42, [0.34, 0.14, 0.26], 9)],
      [(own, r) => trailing(own, r, 0.12, 0.6, undefined, 14), (own, r) => monstera(own, r, 0.48)],
    ];
    const small: Plant = (own, r) =>
      level === 0 ? aloe(own, r, 0.32) : violet(own, r, 0.17, r.pick(BLOOMS));
    [-0.5, 0.46].forEach((at, k) => {
      const big = (k + bay) % 2 === 0;
      const own = d.at(0, 0, at * wide, rng.range(0, 6));
      const r = big ? 0.125 : 0.1;
      clay(own, r, r * 1.35, rng.chance(0.6) ? rng.pick(GLAZES) : undefined);
      (big ? plants[level]![bay]! : small)(own.at(0, r * 1.22, 0, 0), rng, 1);
    });
  },
});

/** What people take home most often: violets, ivy and small ferns. */
const gifts = (d: Draft, rng: Random, floor: number, k: number): void => {
  const r = floor === 2 ? 0.13 : 0.1;
  clay(d, r, r * 1.35, (k + floor) % 3 === 0 ? undefined : GLAZES[(k + floor) % GLAZES.length]);
  const own = d.at(0, r * 1.22, 0, 0);
  if (floor === 2) fern(own, rng, 0.95);
  else if ((k + floor) % 3 === 2) trailing(own, rng, r, 0.26, [0.22, 0.48, 0.16], 7);
  else if ((k + floor) % 3 === 1) violet(own, rng, 0.17, BLOOMS[(k + floor * 2) % BLOOMS.length]!);
  else if (k % 2) herb(own, rng, 0.24, [0.4, 0.16, 0.28], 7);
  else fern(own, rng, 0.42);
};

/** Table on which the young plants move from trays to pots. */
function plantTable(x: number, z: number, half: number): Piece {
  const [hx, top] = [0.5, 0.82];
  return {
    x,
    z,
    turn: Math.PI / 2,
    large: true,
    solid: { hx, hz: half, top },
    draw(d, rng) {
      wood(d, 0.45);
      for (let k = 0; k < 6; k++)
        slab(d, -hx + (k + 0.5) * (hx / 3), top - 0.035, 0, hx / 6 - 0.006, top, half, 0, {
          bevel: 0,
          shift: k,
        });
      wood(d, 0.65);
      for (const a of [-1, 1])
        slab(d, a * (hx - 0.05), top - 0.13, 0, 0.018, top - 0.035, half - 0.06, 0, { bevel: 0 });
      for (const b of [-half + 0.08, 0, half - 0.08])
        for (const a of [-1, 1])
          slab(d, a * (hx - 0.05), 0, b, 0.034, top - 0.13, 0.034, 0, { bevel: 0 });
      for (const a of [-0.3, -0.1, 0.1, 0.3])
        slab(d, a, 0.2, 0, 0.085, 0.222, half - 0.05, 0, { bevel: 0, shift: a });

      const crops: readonly Crop[] = ['chard', 'beans', 'lettuce', 'cress'];
      crops.forEach((crop, k) => {
        for (const a of k === 2 ? [-0.24] : [-0.24, 0.24])
          tray(
            d.at(a, top, half - 0.3 - k * 0.5, rng.range(-0.02, 0.02)),
            rng,
            0.19,
            0.22,
            a < 0 ? crop : crops[(k + 1) % 4]!,
          );
      });
      const kitchen: readonly Plant[] = [
        (own, r) => herb(own, r, 0.2, BASIL, 8),
        (own, r) => rosemary(own, r, 0.26),
        (own, r) => chives(own, r, 0.25),
        (own, r) => herb(own, r, 0.17, SAGE_LEAF, 8),
        (own, r) => herb(own, r, 0.2, PURPLE, 7),
        (own, r) => strawberry(own, r, 0.2),
        (own, r) => herb(own, r, 0.21, MINT, 8),
        (own, r) => rosemary(own, r, 0.22),
        (own, r) => chives(own, r, 0.22),
      ];
      kitchen.forEach((plant, k) => {
        const own = d.at(
          -0.3 + (k % 3) * 0.29 + rng.range(-0.02, 0.02),
          top,
          -half + 0.22 + Math.floor(k / 3) * 0.36 + rng.range(-0.03, 0.03),
          rng.range(0, 6),
        );
        clay(own, 0.082, 0.13, k % 4 === 1 ? rng.pick(GLAZES) : undefined);
        plant(own.at(0, 0.115, 0, 0), rng, 1);
      });
      wateringCan(d, 0.28, top, 0.45, -0.9, [0.86, 0.5, 0.2], 0.95);
      // The next ones are ready to be filled.
      for (const [x1, z1] of [
        [-0.3, 0.12],
        [-0.13, 0.02],
        [-0.31, -0.1],
      ] as const)
        clay(d.at(x1, top, z1, 0), 0.075, 0.12);
      packet(d.at(0.1, top, 0.06, 0.4), rng, 0.05, 0.11, 0.05);

      // Below: boxes, cans and pots
      crate(d.at(0, 0.222, half - 0.55, 0), (a, up, b) => [a, up, b], 0.3, 0.36, 0.26, 0.95);
      crate(d.at(0, 0.222, -half + 0.6, 0), (a, up, b) => [a, up, b], 0.3, 0.36, 0.26, 1.05);
      for (const [a, b, r, n] of [
        [-0.2, half - 1.35, 0.12, 3],
        [0.16, half - 1.42, 0.1, 5],
        [0.12, 0.2, 0.13, 3],
      ] as const)
        potStack(d.at(a, 0.222, b, 0), rng, r, n);
      wateringCan(d, -0.12, 0.222, -0.45, 1, [0.36, 0.46, 0.58], 1);
    },
  };
}

function bigPot(
  x: number,
  z: number,
  r: number,
  tall: number,
  glaze: Vec3,
  grow: (d: Draft, rng: Random) => void,
): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: r, hz: r, top: 0.9 },
    draw(d, rng) {
      clay(d, r, tall, glaze);
      grow(d.at(0, tall * 0.88, 0, 0), rng);
    },
  };
}

/** What grows in the bowls above the fish, from the lowest to the highest one. */
const tower = (): ((d: Draft, rng: Random) => void)[] => [
  (d, rng) => lettuce(d, rng, 0.23),
  (d, rng) => strawberry(d, rng, 0.34),
  (d, rng) => {
    herb(d, rng, 0.32, MINT, 9);
    trailing(d, rng, 0.15, 0.3, [0.3, 0.52, 0.18], 7);
  },
  (d, rng) => lettuce(d, rng, 0.23, true),
  (d, rng) => {
    chives(d, rng, 0.32);
    trailing(d, rng, 0.15, 0.42, [0.34, 0.56, 0.18], 9);
  },
  (d, rng) => herb(d, rng, 0.3, BASIL, 9),
  (d, rng) => {
    fern(d, rng, 0.8);
    trailing(d, rng, 0.15, 0.4, [0.24, 0.48, 0.16], 7);
  },
];

const tomatoes = (d: Draft, rng: Random, k: number): void => {
  tomato(d, rng, 2.05 + (k % 3) * 0.12);
  // Basil at their feet keeps the flies away, and lettuce likes their shade.
  if (k % 2 === 0) herb(d.at(0.06, 0, 0.32, 0), rng, 0.26, BASIL, 6);
  else lettuce(d.at(0.04, 0, 0.34, 0), rng, 0.2, k % 4 === 1, 9);
  lettuce(d.at(0.1, 0, -0.16, 0), rng, 0.15, k % 3 === 0, 8);
};

/** A climber in its pot, with a string to the beam and a long way along it. */
function climbing(
  x: number,
  z: number,
  aside: number,
  long: number,
  beam: number,
  tint: Vec3,
): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.16, hz: 0.16, top: 0.8 },
    draw(d, rng) {
      clay(d, 0.16, 0.3, [0.36, 0.46, 0.58]);
      climber(
        d,
        rng,
        [
          [0, 0.26, 0],
          [0.02, 1.2, 0.02],
          [0, 2.35, 0],
          [0.1, beam - 0.08, aside * 0.7],
          [0.7, beam - 0.04, aside],
          [1.4, beam - 0.02, aside],
        ],
        30,
        tint,
      );
      for (const way of [-1, 1])
        climber(
          d,
          rng,
          Array.from({ length: 9 }, (_, k): Vec3 => [
            0.9 + (k / 8) * (long - 0.9) * (way > 0 ? 1 : 0.7),
            beam + (k % 2 ? 0.02 : 0.08),
            aside + way * (0.085 + (k % 3) * 0.012),
          ]),
          26,
          tint,
        );
      // Some shoots found nothing to hold on to.
      for (let k = 0; k < 7; k++) {
        const at = 1.2 + (k / 7) * (long - 1.6) + rng.range(-0.2, 0.2);
        const drop = rng.range(0.25, 0.6);
        const way = k % 2 ? 1 : -1;
        climber(
          d,
          rng,
          [
            [at, beam, aside + way * 0.08],
            [at + 0.05, beam - drop * 0.4, aside + way * 0.12],
            [at + 0.08, beam - drop, aside + way * 0.1],
          ],
          26,
          tint,
          0.1,
        );
      }
    },
  };
}

/** Cacti and other plants that love the sun, the tall ones at the back. */
const succulents = (d: Draft, rng: Random, step: number): void => {
  const count = 5 - (step === 2 ? 1 : 0);
  for (let k = 0; k < count; k++) {
    const r = step === 2 ? rng.range(0.085, 0.1) : rng.range(0.068, 0.085);
    const own = d.at(
      rng.range(-0.015, 0.015),
      0,
      -1.08 + ((k + 0.5 * (step % 2)) / (count - 0.5)) * 2.25 + rng.range(-0.03, 0.03),
      rng.range(0, 6),
    );
    const tall = r * 1.35;
    clay(own, r, tall, rng.chance(0.45) ? rng.pick(GLAZES) : undefined);
    const plant = own.at(0, tall * 0.9, 0, 0);
    const kind = (k * 2 + step) % 5;
    if (step === 2) {
      if (kind % 2) cactus(plant, rng, r * 0.72, rng.range(0.28, 0.46), [0.92, 0.4, 0.5]);
      else aloe(plant, rng, rng.range(0.26, 0.34));
    } else if (kind === 0) rosette(plant, rng, r * 1.25, [0.44, 0.6, 0.5], [0.72, 0.36, 0.4]);
    else if (kind === 1) cactus(plant, rng, r * 0.78, r * 1.3, [0.95, 0.72, 0.2]);
    else if (kind === 2) rosette(plant, rng, r * 1.15, [0.36, 0.5, 0.22], [0.62, 0.2, 0.16]);
    else if (kind === 3) aloe(plant, rng, 0.17);
    else rosette(plant, rng, r * 1.3, [0.52, 0.42, 0.52], [0.78, 0.6, 0.66]);
  }
};

/** Pot on three cords. Its plant is ivy, a string of pearls or a fern. */
function hanging(
  room: Room,
  x: number,
  z: number,
  y: number,
  long: number,
  kind: 0 | 1 | 2,
): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      const own = d.at(0, y, 0, 0);
      clay(own, 0.13, 0.17, rng.pick(GLAZES));
      own.use('plaster', [0.72, 0.56, 0.36], 0.2, 0.4);
      const top = room.height - y;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        own.tube(
          [
            [Math.cos(a) * 0.141, 0.15, Math.sin(a) * 0.141],
            [0, Math.min(top, 0.62), 0],
          ],
          0.004,
          4,
        );
      }
      if (top > 0.63)
        own.tube(
          [
            [0, 0.6, 0],
            [0, top, 0],
          ],
          0.004,
          4,
        );
      const plant = own.at(0, 0.155, 0, 0);
      if (kind === 0) trailing(plant, rng, 0.135, long, [0.18, 0.45, 0.13], 13);
      else if (kind === 1) {
        pearls(plant, rng, 0.135, long);
        rosette(plant, rng, 0.11, [0.38, 0.54, 0.34], [0.5, 0.62, 0.36]);
      } else fern(plant, rng, 0.95);
    },
  };
}

/** Round table with a pot of tea made of what grows here. */
function teaTable(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.24, hz: 0.24, top: 0.5 },
    draw(d, rng) {
      wood(d, 0.6);
      lathe(
        d,
        0,
        0,
        [
          [0.15, 0],
          [0.14, 0.02],
          [0.03, 0.05],
          [0.025, 0.4],
          [0.07, 0.46],
          [0.25, 0.465],
          [0.258, 0.48],
          [0.25, 0.495],
        ],
        20,
        { plain: true },
      );
      disc(d, 0, 0.495, 0, 0.252, 20);
      const own = d.at(0.02, 0.495, -0.04, 0.8);
      own.use('ceramic', [0.2, 0.44, 0.42], 0.05, 0.3);
      lathe(
        own,
        0,
        0,
        [
          [0.05, 0],
          [0.078, 0.04],
          [0.07, 0.09],
          [0.035, 0.115],
          [0.03, 0.118],
          [0.012, 0.13],
          [0.012, 0.142],
          [0, 0.146],
        ],
        14,
        { plain: true },
      );
      own.tube(
        [
          [0.066, 0.04, 0],
          [0.11, 0.07, 0],
          [0.125, 0.105, 0],
        ],
        (t) => 0.014 - 0.006 * t,
        6,
      );
      own.tube(
        [
          [-0.066, 0.09, 0],
          [-0.115, 0.095, 0],
          [-0.12, 0.05, 0],
          [-0.07, 0.03, 0],
        ],
        0.006,
        5,
      );
      for (const [a, b] of [
        [-0.13, 0.08],
        [0.1, 0.14],
      ] as const) {
        d.use('ceramic', rng.pick(GLAZES), 0.05, 0.3);
        lathe(
          d,
          a,
          b,
          [
            [0.024, 0.495],
            [0.037, 0.525],
            [0.038, 0.565],
            [0.034, 0.565],
            [0.032, 0.53],
            [0, 0.52],
          ],
          12,
          { plain: true },
        );
      }
    },
  };
}
