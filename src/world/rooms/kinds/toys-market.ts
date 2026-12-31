import type { Random } from '../../random.ts';
import { orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import {
  CORAL,
  CREAM,
  flat,
  matt,
  mix,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { sheetOn, starOf } from './theatre-flat.ts';
import { building, solarHall, treeTower } from './toys-houses.ts';
import { fountain, lens, peg, SHIRTS, stall, tomatoRow, tree } from './toys-square.ts';
import { RED } from './toys-things.ts';
import { posed, UP } from './workshop-things.ts';

/**
 * The whole market, one to forty-eight, with a railway around it. All that stands on the table is
 * drawn in metres of the real market, and only gets small at the end.
 */

const X: Vec3 = [1, 0, 0];
const SCALE = 1 / 48;
/** Half sizes of the land on the table, and the height of its ground above the river bed. */
const [A, B, GROUND] = [69, 134, 2.6];
/** Half sizes of the railway and the radius of its bends. */
const [RA, RB, BEND] = [59, 123, 34];
const HILL = -84;
const RIVER = 88;

export const TABLE = { hx: 1.5, hz: 2.86, top: 0.72 } as const;

const smooth = (a: number, b: number, v: number): number => {
  const q = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return q * q * (3 - 2 * q);
};

const riverAt = (x: number): number => RIVER + 7 * Math.sin(x * 0.045);

function land(x: number, z: number): number {
  const wet = 1 - smooth(6.5, 11, Math.abs(z - riverAt(x)));
  const hill =
    smooth(HILL + 1, HILL - 15, z) *
    (15 + 9 * Math.sin(x * 0.05 + 0.9) + 3 * Math.sin(x * 0.17 + z * 0.1));
  return GROUND * (1 - wet) + hill + 0.12;
}

/** Colour of the land: water, sand, paving of the square, and meadows. */
function ground(x: number, z: number): Vec3 {
  const far = Math.abs(z - riverAt(x));
  if (far < 8) return mix([0.08, 0.36, 0.46], [0.24, 0.56, 0.6], 0.5 + 0.5 * Math.sin(x * 0.3 + z));
  if (far < 11.5) return [0.78, 0.68, 0.46];
  const square = Math.hypot(x / 38, (z + 3) / 58);
  if (square < 1)
    return mix([0.8, 0.7, 0.54], [0.72, 0.6, 0.46], 0.5 + 0.5 * Math.sin(Math.hypot(x, z) * 1.1));
  const green = mix([0.34, 0.5, 0.2], [0.2, 0.4, 0.16], 0.5 + 0.5 * Math.sin(x * 0.2 + z * 0.13));
  return z < HILL - 9 ? mix(green, [0.42, 0.42, 0.3], 0.35) : green;
}

/** Point on the railway at the way s, and its direction. */
function rail(s: number): [x: number, z: number, dx: number, dz: number] {
  const [a, b] = [RA - BEND, RB - BEND];
  const arc = (Math.PI / 2) * BEND;
  const parts: readonly (readonly [number, number, number, number, number])[] = [
    [RA, 0, 0, 1, b],
    [a, b, 0, 0, arc],
    [0, RB, -1, 0, a * 2],
    [-a, b, 1, 0, arc],
    [-RA, 0, 0, -1, b * 2],
    [-a, -b, 2, 0, arc],
    [0, -RB, 1, 0, a * 2],
    [a, -b, 3, 0, arc],
    [RA, 0, 0, 1, b],
  ];
  const round = parts.reduce((sum, p) => sum + p[4], 0);
  let rest = ((s % round) + round) % round;
  for (const [k, [x, z, dx, dz, long]] of parts.entries()) {
    if (rest > long) {
      rest -= long;
      continue;
    }
    if (k % 2) {
      const t = dx * (Math.PI / 2) + rest / BEND;
      return [x + Math.cos(t) * BEND, z + Math.sin(t) * BEND, -Math.sin(t), Math.cos(t)];
    }
    // The straight ones begin at one end, only the first starts in its middle.
    const from = k === 0 ? 0 : k === 8 ? -b : -long / 2;
    return [x + dx * (from + rest), z + dz * (from + rest), dx, dz];
  }
  return [RA, 0, 0, 1];
}
const ROUND = 4 * (RA - BEND) + 4 * (RB - BEND) + TAU * BEND;
const RAIL = GROUND + 0.9;
const hidden = (z: number): boolean => z < HILL - 2;

function railway(d: Draft): void {
  const n = 120;
  for (let k = 0; k < n; k++) {
    const [x0, z0, ax, az] = rail((k / n) * ROUND);
    const [x1, z1, bx, bz] = rail(((k + 1) / n) * ROUND);
    if (hidden(z0) && hidden(z1)) continue;
    const at = (end: 0 | 1, side: number, y: number): Vec3 =>
      end ? [x1 + bz * side, y, z1 - bx * side] : [x0 + az * side, y, z0 - ax * side];
    const ribbon = (from: number, to: number, y: number): void =>
      face(d, [at(0, from, y), at(1, from, y), at(1, to, y), at(0, to, y)], 0, 1, 0);
    matt(d, [0.5, 0.44, 0.36]);
    ribbon(-2.6, 2.6, RAIL - 0.25);
    for (const s of [-1, 1])
      face(
        d,
        [
          at(0, s * 2.6, RAIL - 0.25),
          at(1, s * 2.6, RAIL - 0.25),
          at(1, s * 3.6, GROUND),
          at(0, s * 3.6, GROUND),
        ],
        az * s,
        0.6,
        -ax * s,
      );
    matt(d, [0.3, 0.18, 0.1]);
    for (const q of [0.25, 0.75]) {
      const [x, z, dx, dz] = rail(((k + q) / n) * ROUND);
      const p = (a: number, b: number): Vec3 => [
        x + dx * a + dz * b,
        RAIL - 0.16,
        z + dz * a - dx * b,
      ];
      face(d, [p(-0.45, -1.9), p(0.45, -1.9), p(0.45, 1.9), p(-0.45, 1.9)], 0, 1, 0);
    }
    matt(d, [0.62, 0.64, 0.66]);
    for (const s of [-1, 1]) ribbon(s * 1.05 - 0.17, s * 1.05 + 0.17, RAIL);
  }
}

const TRAIN: readonly Vec3[] = [RED, SUN, TEAL, CORAL, SKY];

/** The train, on its way out of the tunnel to the bridge. */
function littleTrain(d: Draft): void {
  const from = 30;
  for (let k = 0; k < 6; k++) {
    const [x, z, dx, dz] = rail(from - k * 10.6);
    const own = d.at(x, RAIL, z, Math.atan2(dz, dx));
    matt(own, [0.1, 0.09, 0.09]);
    for (const a of [-3, 0, 3])
      for (const s of [-1, 1]) rod(own, [a, 0.75, s * 0.9], [a, 0.75, s * 1.35], 0.75, 8);
    if (k > 0) {
      const tint = TRAIN[k - 1]!;
      matt(own, tint);
      slab(own, 0, 0.9, 0, 4.7, 4.1, 1.7, 0, flat);
      matt(own, CREAM);
      for (const s of [-1, 1])
        for (let w = 0; w < 5; w++) {
          const a = (w - 2) * 1.75;
          face(
            own,
            [
              [a - 0.6, 2.2, s * 1.76],
              [a + 0.6, 2.2, s * 1.76],
              [a + 0.6, 3.5, s * 1.76],
              [a - 0.6, 3.5, s * 1.76],
            ],
            0,
            0,
            s,
          );
        }
      matt(own, shade(tint, 0.6));
      slab(own, 0, 4.1, 0, 5, 4.6, 1.95, 0, flat);
      continue;
    }
    matt(own, [0.1, 0.34, 0.26]);
    slab(own, 0, 0.9, 0, 4.6, 1.8, 1.6, 0, flat);
    slab(own, -2.9, 1.8, 0, 1.6, 5, 1.7, 0, flat);
    rod(own, [-1.4, 3, 0], [4.3, 3, 0], 1.3, 12);
    matt(own, RED);
    slab(own, -2.9, 5, 0, 2.1, 5.45, 2.1, 0, flat);
    slab(own, 4.8, 0.7, 0, 0.3, 1.8, 1.7, 0, flat);
    brass(own);
    rod(own, [4.3, 3, 0], [4.5, 3, 0], 0.9, 12);
    turned(
      own,
      3.2,
      4.1,
      0,
      [
        [0.45, 0],
        [0.42, 1.2],
        [0.75, 1.9],
        [0.6, 1.95],
      ],
      9,
    );
    turned(
      own,
      1,
      4.1,
      0,
      [
        [0.7, 0],
        [0.65, 0.6],
        [0, 1],
      ],
      9,
    );
    // Steam of wool, on wires that nobody mentions
    own.use('fabric', [1.25, 1.24, 1.2], 0.1, 0.05);
    for (const [a, y, r] of [
      [2.6, 7.5, 1],
      [0.6, 9.2, 1.5],
      [-2.4, 11, 2],
      [-6, 12.3, 2.5],
    ] as const)
      orb(own, a, y, 0.3 * r, r, { sides: 7, rows: 5 });
  }
}

/** Mouth of the tunnel. It looks along z. */
function portal(d: Draft, x: number): void {
  const own = d.at(x, 0, HILL, Math.PI / 2);
  matt(own, [0.6, 0.52, 0.42]);
  slab(own, -2, GROUND - 1, 0, 2.4, GROUND + 11, 8, 0, flat);
  matt(own, [0.74, 0.66, 0.54]);
  slab(own, -1.8, GROUND + 11, 0, 2.8, GROUND + 12.2, 8.6, 0, flat);
  const arch = (r: number, up: number, out: number, tint: Vec3): void => {
    matt(own, tint);
    face(
      own,
      [
        [out, GROUND, r],
        [out, GROUND, -r],
        ...Array.from({ length: 11 }, (_, k): Vec3 => [
          out,
          GROUND + up + Math.sin((k / 10) * Math.PI) * r,
          -r * Math.cos((k / 10) * Math.PI),
        ]),
      ],
      1,
      0,
      0,
    );
  };
  arch(4.7, 4, 0.48, [0.8, 0.72, 0.6]);
  arch(3.7, 4, 0.56, [0.03, 0.03, 0.04]);
}

/** Bridge of brick over the river, below the rails at x. */
function viaduct(d: Draft, x: number): void {
  const m = riverAt(x);
  matt(d, [0.62, 0.3, 0.2]);
  slab(d, x, RAIL - 1.5, m, 3.2, RAIL - 0.32, 14, 0, flat);
  for (const b of [-7.4, 0, 7.4]) slab(d, x, 0, m + b, 3, RAIL - 1.4, 0.9, 0, flat);
  matt(d, [0.82, 0.7, 0.54]);
  for (const s of [-1, 1]) slab(d, x + s * 3.1, RAIL - 0.32, m, 0.25, RAIL + 0.7, 14, 0, flat);
}

function boat(d: Draft, x: number, tint: Vec3, turn: number): void {
  const own = d.at(x, 0.5, riverAt(x), turn);
  matt(own, tint);
  own.tube(
    [
      [-3.4, 0.4, 0],
      [-2, 0, 0],
      [0, -0.1, 0],
      [2, 0, 0],
      [3.6, 0.6, 0],
    ],
    (t) => 0.2 + 1.1 * Math.sin(t * Math.PI),
    6,
  );
  matt(own, CREAM);
  for (const s of [-1, 1])
    face(
      own,
      [
        [-1.6, 1.6, 0.03 * s],
        [2.2, 1.6, 0.03 * s],
        [0, 7.4, 0.03 * s],
      ],
      0,
      0,
      s,
    );
}

function village(d: Draft, rng: Random): void {
  // Land, with the cut edge of brown earth that every model has
  const [nx, nz] = [20, 40];
  const at = (i: number, j: number): Vec3 => {
    const [x, z] = [-A + (i / nx) * A * 2, -B + (j / nz) * B * 2];
    return [x, land(x, z), z];
  };
  d.use('plaster', [1, 1, 1], 0.2, 0.4);
  d.grid(
    nx,
    nz,
    true,
    (i, j, p) => {
      const [x, y, z] = at(nx - i, j);
      p.set([x, y, z, x * 0.05, z * 0.05]);
    },
    (i, j) => {
      const [x, , z] = at(nx - i, j);
      return ground(x, z);
    },
  );
  matt(d, [0.36, 0.22, 0.13]);
  const skirt = (a: Vec3, b: Vec3, n: Vec3): void =>
    face(d, [a, b, [b[0], 0, b[2]], [a[0], 0, a[2]]], ...n);
  for (let i = 0; i < nx; i++) {
    skirt(at(i, 0), at(i + 1, 0), [0, 0, -1]);
    skirt(at(i, nz), at(i + 1, nz), [0, 0, 1]);
  }
  for (let j = 0; j < nz; j++) {
    skirt(at(0, j), at(0, j + 1), [-1, 0, 0]);
    skirt(at(nx, j), at(nx, j + 1), [1, 0, 0]);
  }
  railway(d);
  littleTrain(d);
  for (const s of [-1, 1]) {
    portal(d, s * RA);
    viaduct(d, s * RA);
  }
  fountain(d, 2, land(2, 4) - 0.1, 4);

  // Stalls in a ring around the fountain. The one with the tomatoes stands at the front.
  const tints: readonly Vec3[] = [TEAL, CORAL, SUN, PLUM, SKY, [0.2, 0.44, 0.2]];
  const spots: Vec2[] = [];
  for (let k = 0; k < 11; k++) {
    const t = (k / 11) * TAU + 0.24;
    spots.push([2 + Math.cos(t) * 14, 4 + Math.sin(t) * 17]);
  }
  for (let k = 0; k < 6; k++) spots.push([12 - k * 0.8, -48 + k * 6.6]);
  for (let k = 0; k < 4; k++) spots.push([-20 + k * 1.2, 32 + k * 6.4]);
  spots.forEach(([x, z], k) => {
    const turn = k < 11 ? Math.atan2(z - 4, x - 2) : k < 17 ? 0 : 0.1;
    stall(d.at(x, land(x, z), z, turn), tints[k % 6]!, k);
  });
  stall(d.at(28, land(28, 14), 14, 0), RED, 0, true);

  // Houses around the square, low ones where one looks over them
  const looks: readonly Vec3[] = [
    CORAL,
    CREAM,
    [0.36, 0.58, 0.6],
    SUN,
    [0.84, 0.62, 0.48],
    [0.56, 0.66, 0.44],
    [0.72, 0.36, 0.3],
    [0.86, 0.82, 0.7],
  ];
  const row = (
    x: number,
    turn: number,
    places: readonly (readonly [z: number, half: number, floors: number])[],
    start: number,
  ): void =>
    places.forEach(([z, half, floors], k) =>
      building(
        d.at(x, GROUND, z, turn),
        half,
        4.6,
        floors,
        looks[(k * 3 + start) % looks.length]!,
        (k + start) % 4,
      ),
    );
  row(
    -43,
    0,
    [
      [-68, 7, 5],
      [-52, 6.5, 4],
      [-37, 7, 6],
      [-21, 6, 5],
      [32, 6.5, 5],
      [47, 7, 4],
      [63, 7, 5],
    ],
    0,
  );
  row(
    45,
    Math.PI,
    [
      [-70, 6, 2],
      [-55, 7, 3],
      [-39, 6, 2],
      [46, 6, 2],
      [61, 7, 2],
    ],
    3,
  );
  solarHall(d.at(-37, GROUND, 5, 0));
  treeTower(d, -46, GROUND, 113);
  treeTower(d, 8, GROUND, 109, 0.62);
  building(d.at(24, GROUND, 113, -Math.PI / 2), 6, 4.6, 3, CORAL, 1);
  building(d.at(-18, GROUND, 111, -Math.PI / 2), 7, 4.6, 4, [0.36, 0.58, 0.6], 2);
  building(d.at(-14, GROUND, -73, Math.PI / 2), 7, 4.6, 5, SUN, 0);
  building(d.at(4, GROUND, -73, Math.PI / 2), 7, 4.6, 4, [0.72, 0.36, 0.3], 3);
  building(d.at(22, GROUND, -73, Math.PI / 2), 6, 4.6, 3, CREAM, 2);
  // His own shop has a flag: you are here.
  matt(d, [0.5, 0.34, 0.2]);
  rod(d, [45, GROUND + 6, 46], [45, GROUND + 19, 46], 0.2, 5);
  matt(d, RED);
  for (const s of [-1, 1])
    face(
      d,
      [
        [45, GROUND + 19, 46 + 0],
        [45 + 0.05 * s, GROUND + 14.4, 46],
        [45, GROUND + 16.7, 53],
      ],
      s,
      0,
      0,
    );

  const greens: readonly Vec3[] = [
    [0.22, 0.44, 0.14],
    [0.34, 0.52, 0.16],
    [0.16, 0.36, 0.18],
    [0.86, 0.52, 0.56],
  ];
  for (let k = 0; k < 30; k++) {
    const side = k % 2 ? 1 : -1;
    const [x, z] =
      k < 12
        ? [side * rng.range(22, 34), rng.range(-62, 66)]
        : k < 22
          ? [rng.range(-50, 54), rng.range(-128, -100)]
          : [rng.range(-36, 44), rng.range(101, 106)];
    tree(d, x, land(x, z), z, rng.range(0.75, 1.25), greens[k % 9 === 4 ? 3 : k % 3]!);
  }
  for (let k = 0; k < 46; k++) {
    const t = rng.range(0, TAU);
    const r = k < 30 ? rng.range(20, 24) : rng.range(7, 10);
    const [x, z] = [2 + Math.cos(t) * r * 0.95, 4 + Math.sin(t) * r * 1.3 - (k % 5 === 0 ? 32 : 0)];
    peg(d, x, land(x, z), z, k);
  }
  boat(d, 12, CORAL, 0.1);
  boat(d, -26, SUN, 3.3);

  // Flags over the square
  const posts: readonly Vec2[] = [
    [23, -16],
    [-17, -20],
    [-20, 26],
    [24, 27],
  ];
  posts.forEach(([x, z], k) => {
    matt(d, CREAM);
    rod(d, [x, GROUND, z], [x, GROUND + 9, z], 0.22, 5);
    const [u, w] = posts[(k + 1) % posts.length]!;
    for (let f = 0; f < 12; f++) {
      const place = (t: number, drop: number): Vec3 => [
        x + (u - x) * t,
        GROUND + 9 - 3 * 4 * t * (1 - t) * 0.6 - drop,
        z + (w - z) * t,
      ];
      matt(d, SHIRTS[(f + k) % 7]!);
      const [p, q, r] = [place(f / 12, 0), place((f + 0.86) / 12, 0), place((f + 0.43) / 12, 1.9)];
      const n: Vec3 = [w - z, 0, x - u];
      face(d, [p, q, r], ...n);
      face(d, [p, q, r], -n[0], 0, -n[2]);
    }
  });
}

/** Table with the market on it. Its long side looks along x, and a step makes small people tall. */
export function marketTable(x: number, z: number): Piece {
  const { hx, hz, top } = TABLE;
  return {
    x,
    z,
    large: true,
    solid: { hx: hx + 0.03, hz: hz + 0.03, top: top + 0.3 },
    more: [{ x: hx + 0.2, z: 0.5, hx: 0.17, hz: 1.3, top: 0.2, walkable: true }],
    glow: { x: 0.3, y: top + 1.35, power: 2.4 },
    draw(d, rng) {
      matt(d, [0.12, 0.3, 0.24]);
      for (const s of [-1, 1]) {
        d.quad(
          [s * hx, top - 0.26, s * hz],
          [s * hx, top - 0.26, -s * hz],
          [s * hx, top + 0.045, -s * hz],
          [s * hx, top + 0.045, s * hz],
        );
        d.quad(
          [-s * hx, top - 0.26, s * hz],
          [s * hx, top - 0.26, s * hz],
          [s * hx, top + 0.045, s * hz],
          [-s * hx, top + 0.045, s * hz],
        );
      }
      face(
        d,
        [
          [-hx, top - 0.26, -hz],
          [hx, top - 0.26, -hz],
          [hx, top - 0.26, hz],
          [-hx, top - 0.26, hz],
        ],
        0,
        -1,
        0,
      );
      wood(d, 0.4);
      for (const s of [-1, 1]) {
        slab(d, s * (hx - 0.01), top + 0.045, 0, 0.045, top + 0.066, hz + 0.035, 0, flat);
        slab(d, 0, top + 0.045, s * (hz - 0.01), hx - 0.055, top + 0.066, 0.045, 0, flat);
        for (const t of [-1, 0, 1])
          turned(
            d,
            s * (hx - 0.14),
            0,
            t * (hz - 0.2),
            [
              [0.05, 0],
              [0.065, 0.04],
              [0.045, 0.1],
              [0.07, 0.34],
              [0.07, 0.47],
            ],
            9,
          );
      }
      // Golden stars along the side
      for (let k = 0; k < 9; k++) {
        const own = sheetOn(d, hx + 0.0008, top - 0.11, -hz + 0.32 + (k / 8) * (hz * 2 - 0.64));
        own.area(k % 2 ? SUN : CORAL, k % 2 ? starOf(0, 0, 0.055) : starOf(0, 0, 0.045, 0, 4));
      }
      wood(d, 0.7);
      slab(d, hx + 0.2, 0.165, 0.5, 0.17, 0.2, 1.3, 0, flat);
      for (const t of [-1.15, 0, 1.15]) slab(d, hx + 0.2, 0, 0.5 + t, 0.14, 0.165, 0.025, 0, flat);
      posed(d, [0, top, 0], X, UP, (own) => village(own, rng), SCALE);
      lens(d, 28 * SCALE + 0.02, top + 0.07, 14 * SCALE);
      tomatoRow(d, hx - 0.01, top + 0.066, -0.9);
      // Below: the part of the city that did not fit any more
      const boxes: readonly Vec3[] = [CORAL, [0.6, 0.44, 0.28], TEAL, SUN, [0.6, 0.44, 0.28], PLUM];
      boxes.forEach((tint, k) => {
        matt(d, tint);
        slab(
          d,
          0.55 + 0.2 * (k % 2),
          0,
          -hz + 0.7 + k * 0.85,
          0.26,
          0.24 + 0.08 * (k % 3),
          0.32,
          rng.range(-0.2, 0.2),
          { bevel: 0.01 },
        );
      });
    },
  };
}
