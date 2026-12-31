import { paint } from '../../architecture/elements.ts';
import { slab } from '../../street/craft.ts';
import { bookStack } from '../../street/goods.ts';
import { wood } from '../../street/kinds.ts';
import type { Vec3 } from '../../surface.ts';
import { hangingPlant, houseplant, rug, sconce } from '../furniture.ts';
import type { Piece, Room, RoomPlan } from '../room.ts';
import { armchair, patches, patchwork } from './home-cloth.ts';
import { drawingLine, drawn } from './home-drawings.ts';
import { arcLamp, longTable, roundRug, sitting } from './home-seats.ts';
import {
  crayons,
  CORAL,
  CREAM,
  cutlery,
  flat,
  matt,
  PLUM,
  SKY,
  SUN,
  TEAL,
  wallClock,
} from './home-things.ts';
import { djembe, flutes, handBells, tambourine, xylophone } from './music-things.ts';
import { bug, BUGS, bugCages, bugPoster, lens, terrarium, wallBeetle } from './school-beetles.ts';
import { kite, kiteSky, reels, kiteBench, rolls } from './school-kites.ts';
import {
  cake,
  circles,
  fraction,
  gardeners,
  paperPiano,
  seedBench,
  stall,
} from './school-market.ts';
import type { Cake } from './school-market.ts';
import {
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
import { slate } from './school-slate.ts';
import { clay } from './seeds-plants.ts';
import { sunflower } from './home-sun.ts';
import { tilted } from './study-animals.ts';
import { lying } from './study-paper.ts';
import { lamp, stoolAt } from './workshop-things.ts';
import type { Draft } from '../../towers/draft.ts';

const CAKES: readonly Cake[] = [
  {
    parts: 2,
    gone: 0,
    sponge: [0.86, 0.62, 0.32],
    cream: [0.94, 0.9, 0.8],
    top: [0.93, 0.76, 0.34],
  },
  {
    parts: 3,
    gone: 1,
    sponge: [0.4, 0.22, 0.13],
    cream: [0.92, 0.72, 0.68],
    top: [0.3, 0.15, 0.09],
    fruit: [0.72, 0.08, 0.1],
  },
  {
    parts: 4,
    gone: 1,
    sponge: [0.88, 0.68, 0.4],
    cream: [0.76, 0.16, 0.2],
    top: [0.95, 0.91, 0.84],
    fruit: [0.76, 0.1, 0.12],
  },
  {
    parts: 6,
    gone: 2,
    sponge: [0.84, 0.6, 0.3],
    cream: [0.95, 0.92, 0.84],
    top: [0.6, 0.72, 0.42],
    fruit: [0.92, 0.86, 0.4],
  },
  {
    parts: 8,
    gone: 3,
    sponge: [0.42, 0.24, 0.14],
    cream: [0.95, 0.92, 0.84],
    top: [0.92, 0.62, 0.64],
    fruit: [0.24, 0.12, 0.34],
  },
];

/** Ines teaches at the market: beetles from every pocket, songs, kites, and fractions with cake. */
export function ines(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const [corner, middle, far] = room.windows.map(({ z }) => z).toSorted((a, b) => b - a) as [
    number,
    number,
    number,
  ];
  const sill = room.windows[0]!.low + 0.036;
  const pieces: Piece[] = [];
  const add = (...more: Piece[]): void => void pieces.push(...more);

  // Playing shop, right opposite the door
  add(stall(x0 + 0.05, door.z - 0.35, 0, 1.2));

  // With cake it takes one morning.
  const [cx, cz] = [x0 + 3.35, door.z + 2.35];
  add(
    slate(x0, door.z + 2.75, 0, [1.4, 0.7, 1.95], circles),
    lamp(room, x0 + 0.95, door.z + 2.0, 2.2, CORAL, 1.4, 0.17),
    lamp(room, x0 + 0.95, door.z + 3.5, 2.2, CORAL, 1.4, 0.17),
    wallClock(x0 + 0.004, 2.42, door.z + 2.75, 0, 0.17, TEAL, [11, 30]),
    rug(cx, cz, 1.35, 1.75, [0.76, 0.5, 0.3]),
    longTable(
      cx,
      cz,
      Math.PI / 2,
      [1.35, 0.42],
      { tall: LOW, tint: [1.0, 0.84, 0.64], legs: SKY },
      (d) => {
        for (const [k, look] of CAKES.entries()) {
          const a = (k - 2) * 0.52;
          cake(d, a, k % 2 ? 0.1 : -0.08, 0.15 + (k % 2) * 0.012, look, 0.4 + k);
          fraction(
            d,
            a + 0.02,
            k % 2 ? -0.2 : 0.27,
            Math.PI / 2,
            '1',
            String(look.parts),
            [SUN, CORAL, SKY, CREAM, SUN][k]!,
          );
        }
        cutlery(d, -0.72, 0, 0.3, 0.6, 'knife', 1.5);
        for (const [a, b] of [
          [-0.85, -0.3],
          [0.3, -0.31],
          [0.82, 0.3],
        ] as const)
          cutlery(d, a, 0, b, 1.2, 'fork');
      },
    ),
    ...[-0.95, -0.35, 0.3, 0.95].map((b, k) =>
      smallChair(cx + 0.78, cz + b, Math.PI + (k - 1.5) * 0.08, [CORAL, SUN, TEAL, SKY][k]!),
    ),
    ...[-0.65, 0.6].map((b, k) => smallChair(cx - 0.78, cz + b, (k - 0.5) * 0.2, [PLUM, SUN][k]!)),
    lamp(room, cx, cz - 0.6, 1.9, SUN, 2.1, 0.23),
    lamp(room, cx, cz + 0.7, 1.9, SUN, 2.1, 0.23),
  );

  // Beetles, who arrive in pockets
  const [bx, bz] = [x0 + 2.75, z0 + 1.95];
  add(
    terrarium(x0 + 0.36, z0 + 1.95, 0, 0.95),
    bugPoster(x0, 1.86, z0 + 1.2, 0, BUGS[2]),
    bugPoster(x0, 1.86, z0 + 1.95, 0, BUGS[0]),
    bugPoster(x0, 1.86, z0 + 2.7, 0, BUGS[4]),
    sconce(x0, 2.55, z0 + 1.95, 0, 1.4),
    wallBeetle(x0 + 2.0, 1.5, z0, Math.PI / 2, -0.55, 1.15, BUGS[1]),
    wallBeetle(x0 + 3.35, 1.95, z0, Math.PI / 2, 0.7, 0.62, BUGS[0]),
    wallBeetle(x0 + 0.85, 2.3, z0, Math.PI / 2, 0.25, 0.42, BUGS[3]),
    roundRug(bx, bz, 1.3, [[0.3, 0.46, 0.28], [0.56, 0.64, 0.36], [0.3, 0.46, 0.28], CREAM]),
    groupTable(bx, bz, 0.72, 7, [0.62, 0.76, 0.5], (d, rng) => {
      lens(d.at(-0.18, 0, -0.1, 0.5));
      bugCages(d.at(0.26, 0, 0.0, 0.35), rng, 3);
      drawn(d, lying(-0.12, 0.002, 0.34, 1.9), 'beetle', 0.28);
      drawn(d, lying(0.1, 0.003, -0.42, 5), 'beetle', 0.26);
      crayons(d, rng, 0.12, 0, 0.42, 9, 0.12);
      pencils(d, rng, -0.42, 0.14);
      // This one was in no jar.
      bug(tilted(d.at(0.44, 0, 0.32, 0.6), 0.09), BUGS[2], 0);
    }),
    ...chairsAround(bx, bz, 0.72, 5, 0.3, [TEAL, CORAL, SUN]),
    lamp(room, bx, bz, 1.95, TEAL, 2.1, 0.22),
    {
      x: x0 + 3.55,
      z: z0,
      turn: Math.PI / 2,
      more: [{ x: 0.15, z: 0, hx: 0.15, hz: 0.62, top: 0.86 }],
      draw(d, rng) {
        wood(d, 0.3);
        for (const y of [0.1, 0.46, 0.84])
          slab(d, 0.15, y - 0.022, 0, 0.15, y, 0.62, 0, { bevel: 0.005 });
        for (const b of [-0.6, 0.6]) slab(d, 0.15, 0, b, 0.15, 0.84, 0.014, 0, flat);
        bugCages(d.at(0.15, 0.84, 0, 0), rng, 5, 0.22);
        bugCages(d.at(0.15, 0.46, -0.2, 0), rng, 3, 0.2);
        bookStack(d, rng, 0.15, 0.1, 0.3, 5);
        matt(d, CORAL);
        slab(d, 0.15, 0.1, -0.26, 0.12, 0.32, 0.2, 0, { bevel: 0.01 });
      },
    },
  );

  // Songs without a piano are louder and much better.
  const [sx, sz] = [x0 + 2.15, z1 - 1.9];
  add(
    roundRug(sx, sz, 1.6, [
      [0.66, 0.3, 0.3],
      [0.94, 0.72, 0.36],
      CREAM,
      [0.94, 0.72, 0.36],
      [0.24, 0.46, 0.5],
    ]),
    cushions(sx, sz, 1.05, 8, [SUN, CORAL, TEAL, SKY, PLUM, CREAM]),
    { x: sx + 0.15, z: sz - 0.1, turn: 0.5, draw: (d) => xylophone(d, 0, 0.02, 0, 0, 1.1) },
    {
      x: sx - 1.35,
      z: sz - 0.95,
      solid: { hx: 0.15, hz: 0.15, top: 0.5 },
      draw: (d) => djembe(d, 0, 0, 0.78, CORAL),
    },
    {
      x: sx - 1.55,
      z: sz - 0.45,
      solid: { hx: 0.12, hz: 0.12, top: 0.4 },
      draw: (d) => djembe(d, 0, 0, 0.6, SUN),
    },
    longTable(sx + 0.1, z1 - 0.26, 0, [1.15, 0.2], { tall: 0.44, tint: SUN, legs: CORAL }, (d) =>
      paperPiano(d.at(0, 0, 0, Math.PI / 2), 1.0),
    ),
    {
      x: x0,
      z: sz + 0.35,
      more: [{ x: 0.15, z: 0, hx: 0.15, hz: 0.75, top: 0.72 }],
      draw(d, rng) {
        wood(d, 0.4);
        for (const y of [0.32, 0.7])
          slab(d, 0.15, y - 0.022, 0, 0.15, y, 0.75, 0, { bevel: 0.005 });
        for (const b of [-0.73, 0, 0.73]) slab(d, 0.15, 0, b, 0.15, 0.7, 0.014, 0, flat);
        handBells(d, 0.15, 0.7, -0.3, 6);
        flutes(d, rng, 0.15, 0.7, 0.45, TEAL);
        for (const [k, b] of [-0.45, 0.02, 0.5].entries())
          tambourine(d, 1.3 + (k % 2) * 0.16, b, 0.13 - k * 0.01, [SUN, CORAL, TEAL][k]!);
      },
    },
    sconce(x0, 2.1, sz + 0.35, 0, 1.4),
    lamp(room, sx, sz, 2.15, CORAL, 2, 0.24),
    pictureBoard(
      sx + 0.1,
      z1,
      -Math.PI / 2,
      1.3,
      [1.0, 2.2],
      [0.3, 0.5, 0.52],
      [
        ['kite', 0, 1.76, 0.5],
        ['family', -0.86, 1.88, 0.42],
        ['duck', -0.84, 1.36, 0.42],
        ['tram', -0.38, 1.3, 0.36],
        ['flowers', 0.84, 1.88, 0.42],
        ['cat', 0.42, 1.3, 0.36],
        ['lily', 0.88, 1.38, 0.4],
      ],
    ),
  );

  // Six of them want to be gardeners now.
  const flower = (x: number, z: number, tall: number, tint: Vec3): Piece => ({
    x,
    z,
    solid: { hx: 0.15, hz: 0.15, top: 0.8 },
    draw: (d, rng) => sunflower(d, rng, tall, tint),
  });
  add(
    gardeners(x1 - 2.4, z1, -Math.PI / 2),
    seedBench(x1 - 0.45, corner + 0.1, Math.PI, [
      'sprouts',
      'lettuce',
      'marigold',
      'beans',
      'cress',
    ]),
    {
      x: x1 - 1.3,
      z: corner - 0.2,
      solid: { hx: 0.17, hz: 0.17, top: 0.42, walkable: true },
      draw: (d) => stoolAt(d, 0, 0, 0.42, TEAL),
    },
    flower(x1 - 0.3, middle + 1.62, 1.3, CORAL),
    flower(x1 - 0.34, z1 - 0.3, 1.5, SUN),
    sconce(x1 - 2.4, 1.95, z1, -Math.PI / 2, 1.3),
    {
      x: x1,
      y: sill,
      z: middle,
      draw(d, rng) {
        for (let k = 0; k < 6; k++) {
          const o = d.at(-0.03, 0, (k - 2.5) * 0.36, 0);
          clay(o, 0.075, 0.12, [CORAL, SUN, TEAL, SKY, PLUM, CREAM][k]!);
          sunflowerSprout(o, rng.range(0.12, 0.34), rng.range(-0.02, 0.02));
        }
      },
    },
  );

  // Whoever wants to fly one has to build it first.
  const [kx, kz] = [x1 - 2.85, middle - 0.1];
  add(
    roundRug(kx, kz, 1.35, [[0.26, 0.42, 0.54], CREAM, [0.86, 0.52, 0.34], CREAM]),
    longTable(
      kx,
      kz,
      0,
      [0.52, 0.66],
      { tall: LOW, tint: [0.62, 0.76, 0.5], legs: SUN },
      (d, rng) => {
        kiteBench(d);
        glue(d, 0.42, 0.14, 0.4);
        pencils(d, rng, -0.36, 0.4);
      },
    ),
    rolls(kx + 0.35, kz + 1.0),
    smallChair(kx - 0.85, kz + 0.22, 0.15, CORAL),
    smallChair(kx - 0.82, kz - 0.4, -0.1, TEAL),
    smallChair(kx + 0.86, kz - 0.1, Math.PI + 0.2, SKY),
  );

  // On Fridays the old ones read, and all other days as well.
  const [ex, ez] = [x1 - 1.35, far + 0.3];
  add(
    roundRug(ex - 0.55, ez + 0.05, 1.3, [[0.36, 0.3, 0.5], CREAM, [0.86, 0.56, 0.3]]),
    armchair(ex, ez, Math.PI - 0.25, {
      tint: [0.6, 0.3, 0.28],
      cushions: [SUN],
      extra: (d) =>
        patchwork(
          d,
          [
            [-0.02, 0.86],
            [-0.3, 0.9],
            [-0.42, 0.8],
            [-0.46, 0.4],
          ].map(([a, b]) => [a!, b!] as const),
          0.26,
          [4, 6],
          patches([CORAL, SUN, TEAL, CREAM]),
        ),
    }),
    arcLamp(ex + 0.55, ez + 0.75, Math.PI + 0.6, TEAL, 2.0, 0.8),
    cushions(ex - 1.3, ez + 0.05, 0.55, 5, [TEAL, CORAL, CREAM, SUN]),
    pictureBooks(ex - 0.25, z0 + 0.18, Math.PI / 2, 1.05),
    {
      x: ex + 0.62,
      z: ez - 0.55,
      solid: { hx: 0.15, hz: 0.18, top: 0.4 },
      draw: (d, rng) => bookStack(d, rng, 0, 0, 0, 6),
    },
    houseplant(x1 - 0.45, z0 + 0.45, 1.35, CORAL),
  );

  // Everything on the ceiling has flown. One came back from the sea.
  add(
    ...kiteSky(height, [x0, x1], [z0, z1]),
    kite(height, {
      kind: 'sea',
      at: [x0 + 5.6, height - 0.72, door.z - 0.15],
      turn: 0.25,
      lean: 0.75,
      size: 1.05,
      tints: [
        [0.58, 0.68, 0.68],
        [0.76, 0.66, 0.58],
        [0.5, 0.6, 0.62],
      ],
    }),
    { x: x1, y: 1.72, z: far + 1.34 + 0.32, turn: Math.PI, draw: (d, rng) => reels(d, rng, 2) },
    lowHooks(x1, (door.z + door.half + middle - 1.34) / 2 + 0.06, Math.PI, 4, 3),
    lowHooks(x1 - 4.6, z0, Math.PI / 2, 4, 3),
    hangingPlant(room, x1 - 0.42, middle + 1.7, 2.15, SUN),
    {
      x: 0,
      z: 0,
      draw(d, rng) {
        drawingLine(
          d,
          rng,
          [x0 + 0.1, 2.76, door.z + 4.5],
          [x0 + 0.1, 2.76, door.z + 1.35],
          ['rainbow', 'house', 'boat', 'tree', 'hero'],
          0.26,
        );
        drawingLine(
          d,
          rng,
          [x1 - 3.75, 2.3, z1 - 0.07],
          [sx + 1.65, 2.3, z1 - 0.07],
          ['beetle', 'flowers', 'kite', 'duck'],
          0.4,
        );
        drawingLine(
          d,
          rng,
          [ex - 1.35, 2.25, z0 + 0.07],
          [ex + 0.8, 2.25, z0 + 0.07],
          ['cat', 'boat', 'family'],
          0.36,
        );
      },
    },
  );

  return {
    finish: {
      wall: paint('plaster', [1.18, 1.02, 0.7], 0.08),
      dado: { paint: paint('plaster', [0.3, 0.5, 0.6], 0.08), height: 0.66 },
      floor: paint('timber', [1.6, 1.5, 1.25], 0.1),
      ceiling: paint('plaster', [0.82, 1.5, 2.3], 0.01),
      beams: true,
      trim: paint('beam', [1.1, 0.96, 0.76], 0.1),
    },
    pieces,
    people: [
      { x: x0 + 2.05, z: door.z + 0.75, turn: 0.15, does: 'stand', host: true },
      sitting(ex, ez, Math.PI - 0.25),
      { x: cx - 1.05, z: cz + 0.1, turn: 0, does: 'stand' },
      { x: kx - 0.35, z: kz - 1.05, turn: Math.PI / 2 - 0.2, does: 'tend' },
      { x: bx + 1.05, z: bz + 0.75, turn: Math.PI + 0.62, does: 'tend' },
      sitting(x1 - 1.3, corner - 0.2, 0.2, -0.04),
    ],
  };
}

/** First two leaves, and in the best case four */
function sunflowerSprout(d: Draft, tall: number, lean: number): void {
  matt(d, [0.34, 0.54, 0.2]);
  d.tube(
    [
      [0, 0.1, 0],
      [lean, 0.1 + tall * 0.6, 0],
      [lean * 0.4, 0.1 + tall, 0],
    ],
    0.0055,
    5,
  );
  for (let k = 0; k < (tall > 0.2 ? 4 : 2); k++) {
    const a = k * (Math.PI / 2) + (k > 1 ? 0.6 : 0) + (k % 2) * (Math.PI / 2);
    const y = 0.1 + tall * (k > 1 ? 0.62 : 0.98);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    matt(d, k > 1 ? [0.28, 0.48, 0.16] : [0.44, 0.64, 0.24]);
    d.tube(
      [
        [0, y, 0],
        [c * 0.045, y + 0.02, s * 0.045],
        [c * 0.09, y + 0.004, s * 0.09],
      ],
      (t) => 0.003 + 0.02 * Math.sin(Math.PI * t),
      5,
      0.6,
    );
  }
}
