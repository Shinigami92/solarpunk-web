import { orb, slab, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { face, lathe, TAU } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { tilted, blend, loft, matt, type Flat } from './study-animals.ts';
import { INK, lying, onBoard, sheet, scribble } from './study-paper.ts';

/** What people have found outside: shells, eggs, feathers and plants, in cases with glass tops. */

/** Case on legs with a glass top. `fill` lays things on its linen, which lies at y = 0. */
export function showcase(
  x: number,
  z: number,
  turn: number,
  fill: (d: Draft, rng: Random) => void,
): Piece {
  const [hx, hz, top] = [0.4, 0.78, 0.98];
  const linen = top - 0.1;
  return {
    x,
    z,
    turn,
    solid: { hx, hz, top },
    draw(d, rng) {
      wood(d, 0.55);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const [px, pz] = [a * (hx - 0.045), b * (hz - 0.045)];
          lathe(
            d,
            px,
            pz,
            [
              [0.014, 0],
              [0.024, 0.05],
              [0.018, 0.12],
              [0.03, 0.62],
              [0.034, 0.76],
            ],
            9,
            { plain: true },
          );
        }
      for (const s of [-1, 1]) {
        slab(d, s * (hx - 0.02), 0.74, 0, 0.02, top - 0.012, hz);
        slab(d, 0, 0.74, s * (hz - 0.02), hx - 0.04, top - 0.012, 0.02);
      }
      // Drawers below
      for (const s of [-1, 1])
        for (const b of [-0.37, 0.37]) {
          d.use('beam', [0.8, 0.62, 0.46], 0.12, 0.7);
          slab(d, s * hx, 0.76, b, 0.008, linen - 0.012, 0.31, 0, { bevel: 0.004 });
          brass(d);
          orb(d, s * (hx + 0.02), 0.815, b, 0.012, { sides: 7, rows: 4 });
        }
      brass(d);
      for (const s of [-1, 1]) {
        slab(d, s * (hx - 0.016), top - 0.012, 0, 0.018, top, hz + 0.002, 0, { bevel: 0.003 });
        slab(d, 0, top - 0.012, s * (hz - 0.016), hx - 0.034, top, 0.018, 0, { bevel: 0.003 });
      }
      slab(d, 0, top - 0.01, 0, hx - 0.034, top - 0.001, 0.007, 0, { bevel: 0.002 });
      d.use('fabric', [0.78, 0.74, 0.62], 0.1, 0.02);
      d.quad(
        [-hx + 0.03, linen, -hz + 0.03],
        [-hx + 0.03, linen, hz - 0.03],
        [hx - 0.03, linen, hz - 0.03],
        [hx - 0.03, linen, -hz + 0.03],
      );
      fill(d.at(0, linen, 0, 0), rng);
    },
  };
}

/** Name of a thing on a small card. */
function card(d: Draft, rng: Random, x: number, z: number, wide = 0.085): void {
  const b = lying(x, 0.002, z, Math.PI);
  sheet(d, b, wide, 0.026);
  matt(d, INK);
  strokes(
    d,
    { ...b, o: [x, 0.004, z] },
    scribble(rng, -wide / 2 + 0.008, -0.004, wide - 0.012, 0.009),
    0.0009,
  );
}

/** Shell of a ramshorn snail, a flat coil as it lives between water plants. */
function ramshorn(d: Draft, x: number, z: number, turn: number, size: number, tint: Vec3): void {
  const own = tilted(d.at(x, 0.001, z, turn), size);
  matt(own, tint);
  own.tube(
    Array.from({ length: 27 }, (_, k): Vec3 => {
      const t = k / 26;
      const a = t * 2.6 * TAU;
      const r = 0.42 * t ** 1.3;
      return [Math.cos(a) * r, 0.11, Math.sin(a) * r];
    }),
    (t) => 0.02 + 0.09 * t,
    6,
  );
}

/** Pointed shell of a pond snail that lies on its side. */
export function snail(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  size: number,
  tint: Vec3,
): void {
  const own = tilted(d.at(x, y + size * 0.25, z, turn), size, 0.12 - Math.PI / 2);
  matt(own, tint);
  lathe(
    own,
    0,
    0,
    [
      [0, 0],
      [0.19, 0.03],
      [0.27, 0.14],
      [0.25, 0.27],
      [0.185, 0.34],
      [0.205, 0.43],
      [0.17, 0.54],
      [0.125, 0.58],
      [0.14, 0.65],
      [0.105, 0.74],
      [0.075, 0.77],
      [0.085, 0.83],
      [0, 1],
    ],
    9,
    { plain: true, shape: (a, t) => 1 + 0.1 * (1 - t) * Math.cos(a + t * 9) },
  );
}

/** Scallop with its ribs. */
function scallop(d: Draft, x: number, z: number, turn: number, size: number, tint: Vec3): void {
  const own = tilted(d.at(x, 0.002, z, turn), size);
  d.use('plaster', [1, 1, 1], 0.05, 0.4);
  const n = 16;
  own.use('plaster', [1, 1, 1], 0.05, 0.4);
  own.grid(
    n,
    4,
    false,
    (i, j, p) => {
      const a = (i / n) * 2.3 - 1.15;
      const r = 0.06 + 0.94 * (j / 4) * (1 - 0.1 * Math.abs(a));
      p[0] = Math.cos(a) * r - 0.4;
      p[1] =
        0.24 * Math.sin(Math.PI * Math.min(1, 0.14 + (j / 4) * 0.86)) * Math.cos(a * 0.9) +
        (i % 2 ? 0.035 : 0) * (j / 4);
      p[2] = Math.sin(a) * r;
      p[3] = 0.55;
      p[4] = 1.5;
    },
    (i, j) => blend(tint, [0.95, 0.9, 0.82], j % 2 ? 0.55 : i % 2 ? 0.25 : 0),
  );
}

function mussel(d: Draft, x: number, z: number, turn: number, size: number): void {
  const own = tilted(d.at(x, 0.002, z, turn), size);
  loft(
    own,
    {
      line: [
        [-0.5, 0.05],
        [-0.1, 0.1],
        [0.5, 0.06],
      ],
      high: [0.03, 0.16, 0.17, 0.02],
      wide: [0.03, 0.2, 0.25, 0.04],
      sides: 9,
      rows: 8,
    },
    (_, t) => blend([0.02, 0.03, 0.09], [0.2, 0.26, 0.4], Math.abs(Math.sin(t * 9)) * 0.6),
  );
}

/** Egg that lies on its side. The dark ones have speckles. */
function egg(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  size: number,
  tint: Vec3,
  speckled: boolean,
): void {
  const own = tilted(d.at(x, y + size * 0.36, z, turn), size);
  loft(
    own,
    {
      line: [
        [-0.5, 0],
        [0, 0],
        [0.5, 0],
      ],
      high: [0.04, 0.3, 0.37, 0.34, 0.23, 0.03],
      wide: [0.04, 0.3, 0.37, 0.34, 0.23, 0.03],
      sides: 8,
      rows: 7,
    },
    (up, t) =>
      speckled && Math.sin(up * 23 + t * 41) * Math.sin(t * 57 - up * 9) > 0.35
        ? blend(tint, [0.16, 0.1, 0.06], 0.75)
        : tint,
  );
}

function nest(d: Draft, rng: Random, x: number, z: number, r: number): void {
  matt(d, [0.5, 0.36, 0.18]);
  const phase = rng.range(0, 6);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.8, 0],
      [r, r * 0.25],
      [r * 0.92, r * 0.5],
      [r * 0.72, r * 0.52],
      [r * 0.5, r * 0.24],
      [0, r * 0.14],
    ],
    16,
    { plain: true, shape: (a) => 1 + 0.05 * Math.sin(a * 5 + phase) + 0.04 * Math.sin(a * 11) },
  );
  for (let k = 0; k < 14; k++) {
    const a = k * 2.4 + phase;
    const b = a + rng.range(1, 1.7);
    const q = r * rng.range(0.86, 1.1);
    matt(d, k % 3 ? [0.62, 0.46, 0.24] : [0.36, 0.26, 0.13]);
    d.tube(
      [
        [x + Math.cos(a) * q, r * rng.range(0.2, 0.5), z + Math.sin(a) * q],
        [
          x + Math.cos((a + b) / 2) * r * 1.02,
          r * rng.range(0.35, 0.56),
          z + Math.sin((a + b) / 2) * r * 1.02,
        ],
        [x + Math.cos(b) * q, r * rng.range(0.2, 0.5), z + Math.sin(b) * q],
      ],
      0.0022,
      3,
    );
  }
}

/** Shells on one side, nests and eggs on the other. */
export function shellsAndEggs(d: Draft, rng: Random): void {
  ramshorn(d, 0.2, 0.6, 0.6, 0.14, [0.6, 0.34, 0.18]);
  snail(d, 0.16, 0, 0.41, 0.35, 0.15, [0.82, 0.62, 0.38]);
  ramshorn(d, 0.2, 0.24, 2, 0.1, [0.86, 0.76, 0.58]);
  snail(d, 0.19, 0, 0.1, 0.2, 0.1, [0.5, 0.36, 0.22]);
  scallop(d, -0.02, 0.61, 0.2, 0.085, [0.8, 0.34, 0.22]);
  scallop(d, -0.02, 0.42, -0.2, 0.075, [0.86, 0.6, 0.3]);
  scallop(d, -0.02, 0.25, 0.1, 0.065, [0.6, 0.3, 0.42]);
  scallop(d, -0.02, 0.1, 0.3, 0.052, [0.86, 0.74, 0.58]);
  for (const [a, b, t, size] of [
    [-0.24, 0.62, 0.4, 0.15],
    [-0.21, 0.49, 1.3, 0.13],
    [-0.27, 0.36, 2.4, 0.14],
    [-0.19, 0.25, 0.9, 0.1],
    [-0.26, 0.13, 1.9, 0.11],
  ] as const)
    mussel(d, a, b, t, size);
  for (const [a, b] of [
    [0.07, 0.6],
    [0.09, 0.41],
    [0.1, 0.22],
    [-0.13, 0.61],
    [-0.13, 0.42],
    [-0.13, 0.25],
  ] as const)
    card(d, rng, a, b);
  // A nest of a duck, one of a reed warbler, and a row of single eggs
  nest(d, rng, 0.16, -0.54, 0.15);
  for (const [k, a] of [0.3, 1.6, 2.9, 4.1, 5.3].entries())
    egg(
      d,
      0.16 + Math.cos(a) * 0.052,
      0.028,
      -0.54 + Math.sin(a) * 0.052,
      a + 1,
      0.066 + (k % 2) * 0.003,
      [0.56, 0.7, 0.62],
      k % 2 === 0,
    );
  nest(d, rng, 0.17, -0.2, 0.11);
  for (const a of [0.8, 2.9, 5])
    egg(
      d,
      0.17 + Math.cos(a) * 0.031,
      0.02,
      -0.2 + Math.sin(a) * 0.031,
      a,
      0.048,
      [0.42, 0.66, 0.7],
      true,
    );
  for (const [k, tint] of (
    [
      [0.94, 0.92, 0.86],
      [0.7, 0.52, 0.32],
      [0.42, 0.66, 0.68],
      [0.6, 0.72, 0.62],
      [0.66, 0.64, 0.42],
    ] as const
  ).entries()) {
    egg(d, -0.13, 0, -0.13 - k * 0.135, 0.1 * k, 0.11 - k * 0.011, tint, k % 2 === 1 || k === 4);
    card(d, rng, -0.25, -0.13 - k * 0.135);
  }
}

/** Feather that lies flat, with a bend to one side. */
function feather(
  d: Draft,
  x: number,
  z: number,
  turn: number,
  long: number,
  wide: number,
  paint: (t: number, side: number) => Vec3,
): void {
  const own = tilted(d.at(x, 0.004, z, turn), 1);
  const rows = 16;
  const bend = (t: number): number => 0.08 * long * t * t;
  own.use('plaster', [1, 1, 1], 0.05, 0.4);
  own.grid(
    4,
    rows,
    false,
    (i, j, p) => {
      const t = j / rows;
      const s = i / 2 - 1;
      const body = Math.min(1, t * 5) * (1 - Math.max(0, t - 0.72) ** 2 * 11.5);
      // One vane is wider than the other.
      const w = wide * Math.max(0.02, body) * (s > 0 ? 1 : 0.62);
      p[0] = long * (0.2 + 0.8 * t) - Math.abs(s) * wide * 0.5;
      p[1] = 0.004 + 0.006 * (1 - Math.abs(s));
      p[2] = bend(t) + s * w;
      p[3] = 0.55;
      p[4] = 1.5;
    },
    (i, j) => paint(j / rows, i / 2 - 1),
  );
  matt(own, [0.88, 0.82, 0.68]);
  own.tube(
    [0, 0.3, 0.65, 0.97].map((t): Vec3 => [long * t, 0.011, bend(Math.max(0, (t - 0.2) / 0.8))]),
    (t) => 0.0032 - 0.0024 * t,
    4,
  );
}

/** A plant between two sheets, long ago. */
function pressed(d: Draft, rng: Random, x: number, z: number, turn: number, kind: number): void {
  const [w, h] = [0.2, 0.28];
  const b = lying(x, 0.003, z, turn);
  sheet(d, b, w, h, [0.93, 0.88, 0.74]);
  const at = onBoard(b);
  const green: Vec3 = [
    [0.24, 0.32, 0.12],
    [0.34, 0.36, 0.14],
    [0.3, 0.24, 0.12],
  ][kind % 3] as unknown as Vec3;
  matt(d, green);
  const stem = (t: number): Flat => [0.018 * Math.sin(t * 3 + kind), -0.1 + 0.2 * t];
  strokes(d, { ...b, o: at(0, 0, 0.002) }, [[0, 0.25, 0.5, 0.75, 1].map(stem)], 0.0013);
  const count = [9, 5, 13][kind % 3]!;
  for (let k = 0; k < count; k++) {
    const t = 0.15 + (0.85 * k) / count;
    const [px, py] = stem(t);
    const side = k % 2 ? 1 : -1;
    const long = [0.045, 0.075, 0.032][kind % 3]! * (1.1 - 0.6 * t);
    const fat = [0.3, 0.5, 0.2][kind % 3]!;
    const a = side * (1.25 - 0.5 * t);
    const [dx, dy] = [Math.sin(a), Math.cos(a)];
    const leaf = [
      [0, 0],
      [0.45, -fat / 2],
      [1, 0],
      [0.45, fat / 2],
    ].map(([u, v]) => at(px + (dx * u! + dy * v!) * long, py + (dy * u! - dx * v!) * long, 0.0025));
    face(d, leaf, 0, 1, 0);
  }
  if (kind % 3 !== 1) {
    matt(d, kind % 3 ? [0.6, 0.3, 0.4] : [0.8, 0.62, 0.2]);
    const [px, py] = stem(1);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const q = 0.017;
      face(
        d,
        [
          at(px, py, 0.003),
          at(px + (c * 0.7 - s * 0.35) * q, py + (s * 0.7 + c * 0.35) * q, 0.003),
          at(px + c * q, py + s * q, 0.003),
          at(px + (c * 0.7 + s * 0.35) * q, py + (s * 0.7 - c * 0.35) * q, 0.003),
        ],
        0,
        1,
        0,
      );
    }
  }
  sheet(d, b, 0.08, 0.022, [0.98, 0.96, 0.9], [0.05, -0.12, 0.002]);
  matt(d, INK);
  strokes(d, { ...b, o: at(0.05, -0.123, 0.003) }, scribble(rng, -0.034, 0, 0.066, 0.008), 0.0008);
}

/** Feathers on one side, pressed plants on the other. */
export function feathersAndPlants(d: Draft, rng: Random): void {
  const bars =
    (a: Vec3, b: Vec3, often: number) =>
    (t: number): Vec3 =>
      Math.sin(t * often) > 0.1 ? a : b;
  const list: readonly [number, number, (t: number, side: number) => Vec3][] = [
    [0.52, 0.042, (t) => blend([0.4, 0.46, 0.52], [0.06, 0.07, 0.09], t)],
    [0.42, 0.038, bars([0.42, 0.27, 0.14], [0.82, 0.7, 0.5], 34)],
    [0.36, 0.034, (t) => (t > 0.78 ? [0.05, 0.05, 0.06] : [0.95, 0.94, 0.9])],
    [
      0.24,
      0.03,
      (t, s) => (s > 0.4 ? [0.02, 0.4, 0.7] : t > 0.85 ? [0.02, 0.1, 0.2] : [0.03, 0.26, 0.5]),
    ],
    [
      0.3,
      0.036,
      (t) =>
        t > 0.9
          ? [0.95, 0.95, 0.9]
          : t > 0.82
            ? [0.03, 0.03, 0.05]
            : t > 0.45
              ? [0.05, 0.16, 0.5]
              : [0.36, 0.33, 0.3],
    ],
    [0.34, 0.036, bars([0.12, 0.11, 0.1], [0.9, 0.88, 0.82], 22)],
  ];
  for (const [k, [long, wide, paint]] of list.entries()) {
    const z = 0.09 + k * 0.112;
    feather(d, long * 0.5, z, Math.PI + rng.range(-0.1, 0.1), long, wide, paint);
    card(d, rng, 0.32, z);
  }
  for (const [k, [a, b]] of (
    [
      [0.18, -0.2],
      [0.18, -0.6],
      [-0.17, -0.18],
      [-0.17, -0.6],
      [0.0, -0.4],
    ] as const
  ).entries())
    pressed(d, rng, a, b, Math.PI + rng.range(-0.07, 0.07), k);
}
