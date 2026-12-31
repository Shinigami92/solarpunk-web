import { paint } from '../../architecture/elements.ts';
import { fine, rod, slab } from '../../street/craft.ts';
import { bookStack } from '../../street/goods.ts';
import { brass, glow, soil, warmLine, wood } from '../../street/kinds.ts';
import { curve, disc, lathe, TAU } from '../../street/shapes.ts';
import { ACCENTS, chair } from '../../street/small.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { counter, houseplant, picture, rug, sconce, shelves, sofa } from '../furniture.ts';
import type { Furnish, Person, Piece } from '../room.ts';

/** Height of the gallery, and how far it reaches from the back wall and from the side wall. */
const DECK = 3.12;
const BACK = 2.1;
const SIDE = 1.35;
const STEPS = 16;
const RUN = 0.28;
/** Width of the stair. */
const STAIR = 1.15;
const DEEP = 0.34;

const COVERS: readonly Vec3[] = [
  [0.42, 0.12, 0.1],
  [0.12, 0.26, 0.34],
  [0.16, 0.32, 0.2],
  [0.62, 0.42, 0.14],
  [0.24, 0.14, 0.28],
  [0.7, 0.62, 0.48],
  [0.1, 0.12, 0.16],
  [0.58, 0.26, 0.14],
  [0.16, 0.42, 0.42],
];

/** A hall of books around a tree. A stair along one wall leads to a gallery with more of them. */
export const library: Furnish = (room, rng) => {
  const { x0, x1, z0, z1, door, windows } = room;
  const middle = (z0 + z1) / 2;
  const pieces: Piece[] = [];
  const people: Person[] = [];
  /** The stair climbs along this side, the gallery runs along the other one. */
  const hand = door.hand;
  const [stairs, side] = hand > 0 ? [z1, z0] : [z0, z1];
  const inwards = -hand * (Math.PI / 2);
  const edge = x0 + BACK;

  const low = [0.06, 0.42, 0.78, 1.14, 1.5, 1.86, 2.22];
  const wall = { half: (z1 - z0) / 2 - 0.05, deep: DEEP, tall: 2.62, levels: low, fill: spines };
  const long = (x1 - 2.6 - (x0 + DEEP)) / 2;
  const along = x0 + DEEP + long;
  for (const y of [0, DECK]) {
    pieces.push({ ...shelves(x0 + DEEP / 2, middle, 0, wall), y });
    pieces.push({
      ...shelves(along, side + hand * (DEEP / 2), -inwards, { ...wall, half: long }),
      y,
    });
  }

  pieces.push(gallery(x0, x1, side, stairs, hand));
  pieces.push(stair(edge, stairs - hand * (STAIR / 2), hand));
  // Books fill the space below the stair as well.
  for (let bay = 0; bay < 4; bay++) {
    const tall = DECK - (bay * 3 + 3) * (DECK / STEPS) - 0.06;
    pieces.push({
      ...shelves(edge + (bay * 3 + 1.5) * RUN, stairs - hand * (STAIR / 2 - 0.04), inwards, {
        half: RUN * 1.5 - 0.01,
        deep: STAIR - 0.1,
        tall,
        levels: low.filter((y) => y < tall - 0.28),
        fill: (d, own, level, from, to) => spines(d, own, level, from, to, STAIR - 0.1),
      }),
    });
    // The steps above are solid already.
    delete pieces.at(-1)!.solid;
  }
  pieces.push(ladder(x0 + DEEP + 0.03, middle - hand * 1.9));

  // The tree stands where the light of both floors of windows meets.
  const trunk = Math.min(x1 - 3.9, edge + 3.3);
  pieces.push(tree(trunk, middle));
  for (const way of [-1, 1]) {
    const z = middle + way * 3.35;
    if (way === hand) continue;
    pieces.push(rug(trunk, z, 1.25, 1.15, [0.62, 0.36, 0.3]));
    pieces.push(study(trunk, z, 0));
    people.push({ x: trunk + 0.74, z: z - 0.45, turn: Math.PI, does: 'sit' });
    people.push({ x: trunk - 0.74, z: z + 0.45, turn: 0, does: 'sit' });
  }
  // Low shelves lead from the desk to the back of the hall.
  const isle = stairs - hand * (STAIR + 2.35);
  for (const [k, x] of [trunk - 0.75, trunk + 1.15].entries()) {
    pieces.push(island(x, isle, 0.8));
    if (k)
      people.push({ x: x + 0.1, z: isle - hand * 0.72, turn: hand * (Math.PI / 2), does: 'stand' });
  }
  pieces.push(study(edge + 1.1, middle - hand * 0.2, Math.PI / 2));

  const window = (way: number): number =>
    windows.reduce((best, w) => (way * (w.z - best) > 0 ? w.z : best), middle);
  // A place to read by one window, and the desk of the librarian by the other one.
  const nook = Math.max(z0 + 1.7, Math.min(z1 - 1.7, window(-hand)));
  pieces.push(rug(x1 - 1.35, nook, 1.05, 1.35, [0.3, 0.42, 0.42]));
  pieces.push(sofa(x1 - 1.3, nook - 0.95, Math.PI / 2, 0.3, rng.pick(ACCENTS)));
  pieces.push(sofa(x1 - 1.3, nook + 0.95, -Math.PI / 2, 0.3, rng.pick(ACCENTS)));
  pieces.push(readingLamp(x1 - 0.55, nook));
  people.push({ x: x1 - 1.3, z: nook + 0.9, turn: -Math.PI / 2, does: 'sit' });
  // Children have cushions and a tent below the gallery.
  pieces.push(den(trunk + 0.4, side + hand * (DEEP + 0.75), -inwards));
  const desk = Math.max(z0 + 1.5, Math.min(z1 - 1.5, window(hand)));
  pieces.push(counter(x1 - 2.1, desk + hand * 0.25, inwards, 0.85, [0.16, 0.5, 0.48]));
  pieces.push(deskThings(x1 - 2.1, desk + hand * 0.25, inwards));
  people.push({
    x: x1 - 2.1,
    z: desk + hand * 0.88,
    turn: inwards,
    does: 'stand',
    host: true,
  });
  pieces.push(houseplant(x1 - 0.42, stairs - hand * 0.42, 1.5, [0.95, 0.62, 0.16]));
  pieces.push(houseplant(x1 - 0.42, side + hand * 0.42, 1.35, [0.3, 0.5, 0.72]));
  pieces.push(globe(edge + 0.55, stairs - hand * (STAIR + 0.75)));

  for (const z of [middle - 3.6, middle, middle + 3.6]) {
    pieces.push(underLamp(edge - 0.75, z));
    if (Math.abs(z - stairs) > 1.6) pieces.push({ ...underLamp(edge - 0.75, z), y: DECK });
  }
  for (const x of [along - long * 0.55, along + long * 0.55]) {
    pieces.push(underLamp(x, side + hand * (SIDE - 0.35)));
    pieces.push({ ...underLamp(x, side + hand * (SIDE - 0.35)), y: DECK });
  }
  pieces.push(sconce(x1 - 1.1, 1.9, stairs, inwards));
  pieces.push(picture(x1 - 2.1, 2.0, stairs, inwards, 0.8, 1.05));
  pieces.push(picture(edge + 2.6, 4.6, stairs, inwards, 1.7, 1.2));
  pieces.push(sconce(edge + 1.1, 4.5, stairs, inwards));
  pieces.push(sconce(edge + 4.1, 4.5, stairs, inwards));

  return {
    finish: {
      wall: paint('plaster', [1.08, 1.02, 0.92], 0.1),
      floor: paint('timber', [1.02, 0.84, 0.66], 0.1),
      ceiling: paint('plaster', [1.08, 1.05, 0.98], 0.1),
      beams: true,
      trim: paint('beam', [0.9, 0.68, 0.48], 0.12),
    },
    pieces,
    people,
  };
};

/** Low shelf that shows its books on both sides, with the newest ones on top. */
function island(x: number, z: number, half: number): Piece {
  const tall = 1.02;
  const deep = 0.3;
  return {
    x,
    z,
    large: true,
    solid: { hx: half, hz: deep, top: tall + 0.03 },
    draw(d, rng) {
      const levels = [0.09, 0.41, 0.72];
      wood(d, 0.35);
      slab(d, 0, 0, 0, half - 0.03, 0.07, deep - 0.03);
      for (const side of [-1, 0, 1]) slab(d, side * (half - 0.015), 0.07, 0, 0.015, tall, deep);
      for (const y of levels) slab(d, 0, y - 0.02, 0, half - 0.03, y, deep - 0.01);
      slab(d, 0, 0.07, 0, half - 0.03, tall, 0.01);
      slab(d, 0, tall, 0, half + 0.02, tall + 0.03, deep + 0.02, 0, { bevel: 0.008 });
      for (const turn of [Math.PI / 2, -Math.PI / 2]) {
        const own = d.at(0, 0, 0, turn);
        for (const y of levels)
          for (const [a, b] of [
            [0.03 - half, -0.02],
            [0.02, half - 0.03],
          ] as const)
            spines(own, rng, y, a, b, deep - 0.01);
      }
      for (let k = 0; k < 4; k++)
        cover(d, rng, -half + 0.25 + k * 0.42, tall + 0.03, rng.range(-0.08, 0.08));
      bookStack(d, rng, half - 0.2, tall + 0.03, -0.12, 3);
    },
  };
}

/** A book that leans on a small stand and shows its front. */
function cover(d: Draft, rng: Random, x: number, y: number, z: number): void {
  const own = d.at(x, y, z, Math.PI / 2 + rng.range(-0.15, 0.15));
  const [a, b, c] = [rng.pick(COVERS), rng.pick(COVERS), rng.pick(ACCENTS)];
  const back = 0.09;
  const lean = (up: number, out = 0): Vec3 => [back * (1 - up / 0.26) - out, up, 0];
  own.use('plaster', a, 0.12, 0.4);
  for (const way of [1, -1]) {
    const face = (from: number, to: number, w: number, out: number): void => {
      const [p, q] = [lean(from, out), lean(to, out)];
      const s = way * w;
      own.quad([p[0], p[1], s], [p[0], p[1], -s], [q[0], q[1], -s], [q[0], q[1], s]);
    };
    own.use('plaster', a, 0.12, 0.4);
    face(0.004, 0.25, 0.088, way > 0 ? -0.012 : 0.012);
    if (way < 0) continue;
    own.use('plaster', c, 0.12, 0.4);
    face(0.05, 0.13, 0.06, -0.0135);
    own.use('plaster', b, 0.12, 0.4);
    face(0.16, 0.22, 0.045, -0.0135);
  }
  own.use('plaster', [0.92, 0.88, 0.76], 0.1, 0.5);
  for (const side of [-1, 1]) {
    const [p, q] = [lean(0.004), lean(0.25)];
    const s = side * 0.086;
    const ring: Vec3[] = [
      [p[0] + 0.012, p[1], s],
      [p[0] - 0.012, p[1], s],
      [q[0] - 0.012, q[1], s],
      [q[0] + 0.012, q[1], s],
    ];
    if (side > 0) ring.reverse();
    own.quad(ring[0]!, ring[1]!, ring[2]!, ring[3]!);
  }
}

/** Small tent of cloth with cushions and picture books. */
function den(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.7, hz: 0.85, top: 1.6 },
    glow: { x: 0.1, y: 1.1, power: 0.8 },
    draw(d, rng) {
      const top: Vec3 = [-0.05, 1.78, 0];
      const sides = 6;
      const foot = (k: number): Vec3 => {
        const a = ((k + 0.5) / sides) * TAU;
        return [Math.cos(a) * 0.8, 0, Math.sin(a) * 0.86];
      };
      wood(d, 0.2);
      for (let k = 0; k < sides; k++) {
        const f = foot(k);
        d.tube([f, [top[0] - f[0] * 0.12, top[1] + 0.2, top[2] - f[2] * 0.12]], 0.014, 6);
      }
      // The side that looks into the hall is open.
      const cloth = [ACCENTS[1]!, [0.94, 0.9, 0.8] as Vec3];
      for (let k = 0; k < sides - 1; k++) {
        const [a, b] = [foot(k), foot(k + 1)];
        for (const way of [0, 1]) {
          d.use('fabric', cloth[k % 2]!, 0.1, 0.2, 0.9);
          d.grid(6, 5, false, (i, j, p) => {
            const u = way ? 1 - i / 6 : i / 6;
            const v = j / 5;
            const sag = 0.05 * Math.sin(u * Math.PI) * (1 - v);
            const px = a[0] + (b[0] - a[0]) * u;
            const pz = a[2] + (b[2] - a[2]) * u;
            p[0] = (px + (top[0] - px) * v) * (1 - sag);
            p[1] = top[1] * v + 0.01;
            p[2] = (pz + (top[2] - pz) * v) * (1 - sag);
            p[3] = u * 0.9;
            p[4] = v * 1.8;
          });
        }
      }
      for (const [k, [a, b]] of (
        [
          [0.1, -0.25],
          [0.15, 0.3],
          [-0.3, 0.05],
        ] as const
      ).entries()) {
        d.use('fabric', ACCENTS[(k * 2 + 1) % ACCENTS.length]!, 0.1, 0.1);
        slab(d, a, 0.02, b, 0.24, 0.16, 0.24, k, { bevel: 0.06 });
      }
      openBook(d, rng, 0.52, 0.01, -0.05, 0.4);
      lantern(d, top[0] + 0.1, 1.2, 0, top[1]);
    },
  };
}

/** Backs of books. In a wall of thousands, nobody misses their sides. */
function spines(d: Draft, rng: Random, level: number, from: number, to: number, deep = DEEP): void {
  let z = from;
  const end = rng.chance(0.18) ? from + (to - from) * rng.range(0.5, 0.85) : to;
  const tall = 0.3;
  while (z < end - 0.03) {
    const thick = Math.min(end - z, rng.range(0.024, 0.062));
    const high = tall * rng.range(0.72, 1);
    const x = deep - rng.range(0.03, 0.055);
    const [a, b] = [z + 0.001, z + thick - 0.001];
    const tone = rng.range(0.75, 1.25);
    const [red, green, blue] = rng.pick(COVERS);
    d.use('plaster', [red * tone, green * tone, blue * tone], 0.15, 0.3);
    d.quad([x, level, b], [x, level, a], [x, level + high, a], [x, level + high, b]);
    if (level < 1.7) {
      d.use('plaster', [0.86, 0.8, 0.66], 0.1, 0.5, 0.75);
      const y = level + high;
      d.quad([x - 0.15, y, a], [x - 0.15, y, b], [x, y, b], [x, y, a]);
    }
    if (rng.chance(0.4)) {
      d.use('plaster', [0.92, 0.76, 0.46], 0.1, 0.5);
      const y = level + high * rng.range(0.6, 0.78);
      const e = x + 0.0012;
      d.quad([e, y, b], [e, y, a], [e, y + 0.018, a], [e, y + 0.018, b]);
    }
    z += thick;
  }
}

/** Handrail on slim posts between two places. */
function railing(d: Draft, a: Vec3, b: Vec3): void {
  const along: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const at = (t: number, up: number): Vec3 => [
    a[0] + along[0] * t,
    a[1] + along[1] * t + up,
    a[2] + along[2] * t,
  ];
  const count = Math.max(1, Math.round(Math.hypot(...along) / 0.95));
  brass(d);
  for (let k = 0; k <= count; k++) rod(d, at(k / count, -0.02), at(k / count, 0.98), 0.013, 6);
  for (const up of [0.2, 0.4, 0.6, 0.8]) d.tube([at(0, up), at(1, up)], 0.006, 5);
  wood(d, 0.2);
  d.tube([at(0, 0.99), at(1, 0.99)], 0.027, 8, 0.8);
}

/** Floor along the back and one side, with columns that branch like young trees. */
function gallery(x0: number, x1: number, side: number, stairs: number, hand: number): Piece {
  const edge = x0 + BACK;
  const inner = side + hand * SIDE;
  const end = x1 - 0.02;
  const [za, zb] = [Math.min(side, stairs), Math.max(side, stairs)];
  const box = (ax: number, bx: number, az: number, bz: number, bottom: number, top: number) => ({
    x: (ax + bx) / 2,
    z: (az + bz) / 2,
    hx: Math.abs(bx - ax) / 2,
    hz: Math.abs(bz - az) / 2,
    bottom,
    top,
  });
  const landing = stairs - hand * STAIR;
  const columns: [number, number][] = [
    [edge - 0.08, landing - hand * 0.1],
    [edge - 0.08, inner - hand * 0.08],
    [x1 - 0.3, inner - hand * 0.08],
    [(edge + x1) / 2, inner - hand * 0.08],
    [edge - 0.08, (landing + inner) / 2],
  ];
  return {
    x: 0,
    z: 0,
    large: true,
    more: [
      { ...box(x0, edge, za, zb, DECK - 0.17, DECK), walkable: true },
      { ...box(edge, end, side, inner, DECK - 0.17, DECK), walkable: true },
      box(edge - 0.05, edge, inner, landing, DECK, DECK + 1.02),
      box(edge, end, inner - 0.03, inner + 0.03, DECK, DECK + 1.02),
      ...columns.map(([x, z]) => ({ x, z, hx: 0.06, hz: 0.06, top: DECK })),
    ],
    draw(d) {
      const plate = (ax: number, bx: number, az: number, bz: number): void => {
        const [a, b] = [Math.min(az, bz), Math.max(az, bz)];
        d.use('timber', [1.02, 0.84, 0.66], 0.1, 0.6);
        d.quad([ax, DECK, a], [ax, DECK, b], [bx, DECK, b], [bx, DECK, a]);
        d.use('timber', [1.12, 0.96, 0.78], 0.1, 0.2);
        d.quad(
          [ax, DECK - 0.16, a],
          [bx, DECK - 0.16, a],
          [bx, DECK - 0.16, b],
          [ax, DECK - 0.16, b],
        );
      };
      plate(x0, edge, za, zb);
      plate(edge, end, side, inner);
      wood(d, 0.55);
      slab(
        d,
        edge,
        DECK - 0.2,
        (inner + stairs) / 2,
        0.03,
        DECK + 0.012,
        Math.abs(stairs - inner) / 2,
      );
      slab(d, (edge + end) / 2, DECK - 0.2, inner, (end - edge) / 2, DECK + 0.012, 0.03);
      railing(d, [edge - 0.02, DECK, inner], [edge - 0.02, DECK, landing]);
      railing(d, [edge, DECK, inner], [end, DECK, inner]);
      // A line of light below the edge
      warmLine(d);
      const under = DECK - 0.205;
      d.tube(
        [
          [edge - 0.05, under, inner],
          [edge - 0.05, under, stairs],
        ],
        0.009,
        4,
      );
      d.tube(
        [
          [edge, under, inner - hand * 0.05],
          [end, under, inner - hand * 0.05],
        ],
        0.009,
        4,
      );
      for (const [x, z] of columns) {
        d.use('ceramic', [1, 0.98, 0.94], 0.08, 0.4);
        d.tube(
          [
            [x, 0, z],
            [x, 1.2, z],
            [x, 2.2, z],
          ],
          (t) => 0.062 - 0.02 * t,
          10,
        );
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU + 0.6;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          d.tube(
            curve(
              [
                [x, 2.15, z],
                [x + c * 0.05, 2.5, z + s * 0.05],
                [x + c * 0.2, 2.8, z + s * 0.2],
                [x + c * 0.3, DECK - 0.17, z + s * 0.3],
              ],
              7,
            ),
            (t) => 0.036 - 0.016 * t,
            7,
          );
        }
        brass(d);
        lathe(
          d,
          x,
          z,
          [
            [0.1, 0],
            [0.098, 0.03],
            [0.066, 0.07],
          ],
          14,
          { plain: true },
        );
      }
    },
  };
}

/** Wooden treads along a wall. The lowest step looks to the street. */
function stair(top: number, z: number, hand: number): Piece {
  const rise = DECK / STEPS;
  const foot = (i: number): number => top + (STEPS - i - 0.5) * RUN;
  return {
    x: 0,
    z: 0,
    large: true,
    more: [
      ...Array.from({ length: STEPS }, (_, i) => ({
        x: foot(i),
        z,
        hx: RUN / 2,
        hz: STAIR / 2,
        top: (i + 1) * rise,
        walkable: true,
      })),
      // The rail keeps people from falling off the side of the upper half.
      ...Array.from({ length: STEPS - 3 }, (_, i) => ({
        x: foot(i + 3),
        z: z - hand * (STAIR / 2),
        hx: RUN / 2,
        hz: 0.025,
        bottom: (i + 4) * rise,
        top: (i + 4) * rise + 1,
      })),
    ],
    draw(d) {
      for (let i = 0; i < STEPS; i++) {
        const y = (i + 1) * rise;
        wood(d, (i * 0.37) % 1);
        slab(d, foot(i) + 0.015, y - 0.045, z, RUN / 2 + 0.02, y, STAIR / 2, 0, {
          bevel: 0.008,
          shift: i,
        });
        d.use('ceramic', [1, 0.96, 0.88], 0.1, 0.4);
        const x = foot(i) + RUN / 2 - 0.006;
        d.quad(
          [x, y - rise, z + STAIR / 2],
          [x, y - rise, z - STAIR / 2],
          [x, y - 0.045, z - STAIR / 2],
          [x, y - 0.045, z + STAIR / 2],
        );
      }
      const rail = z - hand * (STAIR / 2 - 0.03);
      railing(d, [foot(0), rise, rail], [foot(STEPS - 1) - RUN / 2, DECK + 0.05, rail]);
    },
  };
}

/** Ladder that rolls along the shelves. */
function ladder(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.3, hz: 0.24, top: 2.4 },
    draw(d) {
      wood(d, 0.15);
      const at = (y: number, side: number): Vec3 => [0.36 - y * 0.15, y, side * 0.22];
      for (const side of [-1, 1]) d.tube([at(0.06, side), at(2.5, side)], 0.02, 6);
      for (let k = 1; k < 9; k++) d.tube([at(k * 0.28, -1), at(k * 0.28, 1)], 0.013, 5);
      brass(d);
      for (const side of [-1, 1])
        d.tube(
          [
            [0.35, 0.045, side * 0.235],
            [0.35, 0.045, side * 0.205],
          ],
          0.045,
          12,
        );
    },
  };
}

/** Tree in a round bed with a bench around it. Lanterns hang in its branches. */
function tree(x: number, z: number): Piece {
  const r = 0.72;
  return {
    x,
    z,
    large: true,
    more: [0, 1, 2, 3]
      .map((k) => ({
        x: 0,
        z: 0,
        turn: (k / 8) * TAU,
        hx: 1.12,
        hz: 0.46,
        top: 0.45,
        walkable: true,
      }))
      .concat([{ x: 0, z: 0, turn: 0, hx: 0.16, hz: 0.16, top: 3.2, walkable: false }]),
    glow: { y: 3.1, power: 5 },
    draw(d, rng) {
      const n = 40;
      d.use('ceramic', [1, 0.98, 0.94], 0.08, 0.4);
      lathe(
        d,
        0,
        0,
        [
          [0.8, 0],
          [0.78, 0.1],
          [0.74, 0.3],
          [0.78, 0.4],
        ],
        n,
      );
      wood(d, 0.4);
      lathe(
        d,
        0,
        0,
        [
          [0.78, 0.39],
          [1.13, 0.395],
          [1.155, 0.42],
          [1.13, 0.45],
          [r + 0.04, 0.45],
          [r + 0.02, 0.52],
          [r - 0.04, 0.52],
          [r - 0.05, 0.44],
        ],
        n,
        { sharp: true },
      );
      warmLine(d);
      lathe(
        d,
        0,
        0,
        [
          [0.815, 0.36],
          [0.822, 0.372],
          [0.815, 0.384],
        ],
        n,
      );
      soil(d, 0.4);
      disc(d, 0, 0.46, 0, r - 0.04, 24);
      // Trunk and branches
      const bark = (): void => void d.use('plaster', [0.5, 0.4, 0.3], 0.3, 0.6);
      bark();
      const top: Vec3 = [0.12, 2.25, -0.06];
      d.tube(
        curve([[0, 0.42, 0], [0.07, 1, 0.05], [-0.03, 1.6, 0.04], top], 12),
        (t) => 0.13 - 0.05 * t + 0.09 * (1 - t) ** 8,
        12,
      );
      const twigs: Vec3[] = [];
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4 + rng.range(-0.2, 0.2);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const reach = rng.range(0.9, 1.65);
        const high = top[1] + rng.range(0.7, 2.3) * (1.25 - reach * 0.4);
        const bough = curve(
          [
            [top[0] * (0.6 + 0.4 * (k % 2)), top[1] - (k % 3) * 0.18, top[2]],
            [c * reach * 0.35, (top[1] + high) / 2 - 0.1, s * reach * 0.35],
            [c * reach * 0.75, high - 0.12, s * reach * 0.75],
            [c * reach, high, s * reach],
          ],
          9,
        );
        bark();
        // It grows out of the trunk, so nobody sees where it begins.
        d.tube(bough, (t) => (0.05 * (1 - t) + 0.01) * Math.min(1, 0.15 + t * 6), 7);
        for (let i = 3; i <= 9; i++) {
          const from = bough[Math.min(i, bough.length - 1)]!;
          const b = rng.range(0, TAU);
          const l = rng.range(0.2, 0.5);
          const end: Vec3 = [
            from[0] + Math.cos(b) * l,
            from[1] + rng.range(-0.08, 0.3),
            from[2] + Math.sin(b) * l,
          ];
          bark();
          d.tube([from, end], 0.007, 4);
          twigs.push(from, end, mix(from, end, 0.55));
        }
      }
      foliage(d, rng, twigs);
      for (let k = 0; k < 7; k++) {
        const place = twigs[Math.floor(((k + 0.5) / 7) * twigs.length)]!;
        lantern(d, place[0], place[1] - rng.range(0.25, 0.5), place[2], place[1]);
      }
    },
  };
}

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Single leaves around the twigs, each a bent pair of triangles with both of its sides. */
function foliage(d: Draft, rng: Random, twigs: readonly Vec3[]): void {
  for (const twig of twigs) {
    for (let k = 0; k < 11; k++) {
      const a = rng.range(0, TAU);
      const tilt = rng.range(-0.7, 0.5);
      const long = rng.range(0.1, 0.17);
      const wide = long * 0.3;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const out = rng.range(0, 0.2);
      const b = rng.range(0, TAU);
      const p: Vec3 = [
        twig[0] + Math.cos(b) * out,
        twig[1] + rng.range(-0.12, 0.14),
        twig[2] + Math.sin(b) * out,
      ];
      const at = (u: number, v: number, lift: number): Vec3 => [
        p[0] + c * Math.cos(tilt) * u * long - s * v * wide,
        p[1] + Math.sin(tilt) * u * long + lift * long,
        p[2] + s * Math.cos(tilt) * u * long + c * v * wide,
      ];
      const g = rng.range(0.75, 1.25);
      const leaf = [at(0, 0, 0), at(0.45, 1, 0.08), at(1, 0, -0.05), at(0.45, -1, 0.08)] as const;
      d.use('ceramic', [0.2 * g, 0.42 * g, 0.13 * g], 0.05, 0.3);
      d.quad(leaf[0], leaf[1], leaf[2], leaf[3]);
      d.use('ceramic', [0.34 * g, 0.5 * g, 0.24 * g], 0.05, 0.3);
      d.quad(leaf[0], leaf[3], leaf[2], leaf[1]);
    }
  }
}

function lantern(d: Draft, x: number, y: number, z: number, from: number): void {
  brass(d);
  d.tube(
    [
      [x, y + 0.1, z],
      [x, from, z],
    ],
    0.003,
    3,
  );
  lathe(
    d,
    x,
    z,
    [
      [0.045, y + 0.06],
      [0.03, y + 0.09],
      [0.006, y + 0.105],
    ],
    10,
    { plain: true },
  );
  glow(d);
  lathe(
    d,
    x,
    z,
    [
      [0.004, y - 0.07],
      [0.04, y - 0.045],
      [0.052, y],
      [0.044, y + 0.06],
    ],
    12,
    { plain: true },
  );
}

/** Table for four with two green lamps and what the readers left. */
function study(x: number, z: number, turn: number): Piece {
  const [hx, hz] = [0.48, 0.95];
  const seats: readonly (readonly [number, number, number])[] = [
    [0.78, -0.45, Math.PI],
    [0.78, 0.45, Math.PI],
    [-0.78, -0.45, 0],
    [-0.78, 0.45, 0],
  ];
  return {
    x,
    z,
    turn,
    solid: { hx, hz, top: 0.76 },
    more: seats.map(([a, b]) => ({ x: a, z: b, hx: 0.2, hz: 0.2, top: 0.86 })),
    glow: { y: 1.05, power: 1.1 },
    draw(d, rng) {
      wood(d, 0.35);
      slab(d, 0, 0.72, 0, hx, 0.76, hz, 0, { bevel: 0.01 });
      slab(d, 0, 0.64, 0, hx - 0.1, 0.72, hz - 0.1);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) slab(d, a * (hx - 0.08), 0, b * (hz - 0.08), 0.028, 0.72, 0.028);
      const tint = rng.pick(ACCENTS);
      for (const [a, b, t] of seats)
        chair(d.at(a, 0, b, t), 0, rng.range(-0.15, 0.15), [0.62, 0.42, 0.26], tint);
      for (const b of [-0.45, 0.45]) deskLamp(d, 0, 0.76, b);
      for (const [a, b] of [
        [0.24, -0.5],
        [-0.25, 0.42],
        [0.22, 0.6],
      ] as const)
        openBook(d, rng, a, 0.762, b, a > 0 ? 0 : Math.PI);
      bookStack(d, rng, -0.22, 0.762, -0.62, 4);
      bookStack(d, rng, 0.06, 0.762, 0.02, 3);
    },
  };
}

/** Brass lamp with a green shade that lies across it like a roof. */
function deskLamp(d: Draft, x: number, y: number, z: number): void {
  brass(d);
  lathe(
    d,
    x,
    z,
    [
      [0.075, y],
      [0.072, y + 0.014],
      [0.02, y + 0.03],
      [0.011, y + 0.05],
      [0.011, y + 0.3],
    ],
    14,
    {
      plain: true,
    },
  );
  d.tube(
    [
      [x, y + 0.3, z],
      [x, y + 0.355, z],
    ],
    0.01,
    6,
  );
  const arch = 8;
  const long = 0.15;
  const shape =
    (out: number) =>
    (i: number, j: number, p: Float64Array): void => {
      const a = (i / arch) * Math.PI;
      const r = 0.075 + out;
      p[0] = x + Math.cos(a) * r;
      p[1] = y + 0.28 + Math.sin(a) * r * 0.85;
      p[2] = z + (j * 2 - 1) * long;
      p[3] = i * 0.03;
      p[4] = j * 0.3;
    };
  d.use('ceramic', [0.05, 0.34, 0.2], 0.05, 0.3);
  d.grid(arch, 1, false, (i, j, p) => shape(0)(i, 1 - j, p));
  d.use('emissive', [1, 0.9, 0.7], 0, 0.35);
  d.grid(arch, 1, false, (i, j, p) => shape(-0.004)(i, j, p));
}

function openBook(d: Draft, rng: Random, x: number, y: number, z: number, turn: number): void {
  const own = d.at(x, y, z, turn + rng.range(-0.25, 0.25));
  own.use('plaster', rng.pick(COVERS), 0.15, 0.3);
  slab(own, 0, 0, 0, 0.12, 0.006, 0.17, 0, { bevel: 0 });
  own.use('plaster', [0.95, 0.9, 0.78], 0.1, 0.5);
  own.grid(8, 1, false, (i, j, p) => {
    const t = (i / 8) * 2 - 1;
    p[0] = (j ? -1 : 1) * 0.112;
    p[1] = 0.008 + 0.022 * Math.sqrt(Math.abs(t)) * (1.15 - Math.abs(t));
    p[2] = -t * 0.16;
    p[3] = i * 0.04;
    p[4] = j * 0.22;
  });
  fine(own, () => {
    own.use('plaster', [0.35, 0.32, 0.28], 0.1, 0.5);
    for (const half of [-1, 1])
      for (let k = 0; k < 7; k++) {
        const a = 0.082 - k * 0.026;
        const w = k === 6 ? 0.03 : 0.052;
        const b = half * 0.083;
        own.quad(
          [a, 0.0315, b - w],
          [a, 0.0315, b + w],
          [a + 0.006, 0.0315, b + w],
          [a + 0.006, 0.0315, b - w],
        );
      }
  });
}

/** Lamp on a tall bent stem, with a small table around its foot. */
function readingLamp(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.24, hz: 0.24, top: 0.55 },
    glow: { x: -0.28, y: 1.45, power: 1.6 },
    draw(d, rng) {
      brass(d);
      lathe(
        d,
        0,
        0,
        [
          [0.17, 0],
          [0.165, 0.02],
          [0.03, 0.04],
          [0.016, 0.08],
        ],
        18,
        { plain: true },
      );
      d.tube(
        curve(
          [
            [0, 0.05, 0],
            [0, 1.1, 0],
            [-0.04, 1.62, 0],
            [-0.2, 1.74, 0],
            [-0.28, 1.62, 0],
          ],
          16,
        ),
        0.012,
        7,
      );
      wood(d, 0.6);
      lathe(
        d,
        0,
        0,
        [
          [0.24, 0.52],
          [0.25, 0.535],
          [0.24, 0.55],
        ],
        22,
      );
      disc(d, 0, 0.55, 0, 0.24, 22);
      bookStack(d, rng, 0.02, 0.552, 0.11, 3);
      d.use('ceramic', [0.95, 0.62, 0.16], 0.05, 0.3);
      const y = 1.5;
      lathe(
        d,
        -0.28,
        0,
        [
          [0.16, y - 0.06],
          [0.13, y + 0.02],
          [0.05, y + 0.1],
          [0.012, y + 0.13],
        ],
        20,
        {
          plain: true,
        },
      );
      d.use('emissive', [1, 0.86, 0.66], 0, 0.2);
      lathe(
        d,
        -0.28,
        0,
        [
          [0.012, y + 0.126],
          [0.048, y + 0.095],
          [0.127, y + 0.015],
          [0.158, y - 0.06],
        ],
        20,
        {
          plain: true,
        },
      );
    },
  };
}

/** What the librarian needs: a box of cards, a stamp, returned books and a lamp. */
function deskThings(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    y: 1.045,
    turn,
    glow: { y: 0.35, power: 0.7 },
    draw(d, rng) {
      deskLamp(d, 0, 0, 0.5);
      bookStack(d, rng, 0.05, 0, -0.55, 6);
      bookStack(d, rng, -0.1, 0, -0.25, 3);
      wood(d, 0.8);
      slab(d, -0.05, 0, 0.12, 0.16, 0.11, 0.09);
      d.use('plaster', [0.95, 0.9, 0.78], 0.1, 0.5);
      for (let k = 0; k < 9; k++)
        slab(d, -0.17 + k * 0.03, 0.09, 0.12, 0.002, 0.135 + (k % 3) * 0.006, 0.07, 0, {
          bevel: 0,
        });
    },
  };
}

/** The earth in a ring of brass. */
function globe(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.3, hz: 0.3, top: 1.2 },
    draw(d, rng) {
      wood(d, 0.5);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        d.tube(
          [
            [c * 0.3, 0, s * 0.3],
            [c * 0.09, 0.42, s * 0.09],
            [c * 0.3, 0.8, s * 0.3],
          ],
          0.018,
          6,
        );
      }
      lathe(
        d,
        0,
        0,
        [
          [0.38, 0.79],
          [0.39, 0.805],
          [0.38, 0.82],
          [0.33, 0.82],
          [0.325, 0.805],
          [0.33, 0.79],
        ],
        32,
      );
      const r = 0.31;
      const phase = rng.range(0, 6);
      const land = (a: number, b: number): number =>
        Math.sin(a * 2 + phase) * Math.cos(b * 2.3 + 1) +
        0.6 * Math.sin(a * 5 + b * 3 + phase) +
        0.35 * Math.cos(a * 9 - b * 7);
      d.use('ceramic', [1, 1, 1], 0.05, 0.3);
      d.grid(
        44,
        22,
        true,
        (i, j, p) => {
          const a = (-(i % 44) / 44) * TAU;
          const b = (j / 22 - 0.5) * Math.PI;
          p[0] = Math.cos(a) * Math.cos(b) * r;
          p[1] = 0.82 + Math.sin(b) * r;
          p[2] = Math.sin(a) * Math.cos(b) * r;
          p[3] = 0.3 + i * 0.002;
          p[4] = 0.3 + j * 0.002;
        },
        (i, j) => {
          const a = (-(i % 44) / 44) * TAU;
          const b = (j / 22 - 0.5) * Math.PI;
          if (Math.abs(b) > 1.25) return [0.92, 0.94, 0.95];
          const h = land(a, b);
          return h > 0.45 ? [0.36, 0.5, 0.22] : h > 0.25 ? [0.72, 0.6, 0.34] : [0.1, 0.34, 0.46];
        },
      );
      brass(d);
      const ring = Array.from({ length: 33 }, (_, k): Vec3 => {
        const a = (k / 32) * TAU;
        return [Math.cos(a) * 0.335, 0.82 + Math.sin(a) * 0.335, 0];
      });
      d.tube(ring, 0.01, 5);
    },
  };
}

/** Flat lamp of ceramic below the gallery or the ceiling. */
function underLamp(x: number, z: number): Piece {
  const y = DECK - 0.17;
  return {
    x,
    z,
    glow: { y: y - 0.1, power: 1.25 },
    draw(d) {
      brass(d);
      lathe(
        d,
        0,
        0,
        [
          [0.1, y - 0.05],
          [0.13, y - 0.02],
          [0.13, y],
        ],
        18,
        { plain: true },
      );
      glow(d);
      lathe(
        d,
        0,
        0,
        [
          [0.001, y - 0.085],
          [0.06, y - 0.078],
          [0.1, y - 0.05],
        ],
        18,
        { plain: true },
      );
    },
  };
}
