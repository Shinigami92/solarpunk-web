import type { Random } from '../../random.ts';
import { orb, rod, slab } from '../../street/craft.ts';
import { brass, glow } from '../../street/kinds.ts';
import { bulb, face, lathe, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { flat, glaze, matt, shade, turned } from './home-things.ts';
import { chip, ROUND, shade as vary, SPOON, stalk } from './seeds-plants.ts';

/** What both indoor farms need: fish, crops for whole fields, pipes and lamps. */

/** Lamps for plants shine like a late morning, without violet. */
export const morning = (d: Draft): void => void d.use('lightline', [1, 0.84, 0.56], 0);
/** Dark soil that has just been watered. */
export const loam = (d: Draft): void => void d.use('plaster', [0.17, 0.115, 0.075], 0.2, 0.3);

const KOI: readonly (readonly [body: Vec3, spots?: Vec3])[] = [
  [
    [0.86, 0.82, 0.74],
    [0.86, 0.22, 0.06],
  ],
  [[0.88, 0.36, 0.08]],
  [[0.84, 0.56, 0.14]],
  [
    [0.84, 0.8, 0.72],
    [0.1, 0.11, 0.13],
  ],
  [[0.36, 0.42, 0.4]],
];

/** Carp as they look from above. It swims along x, just below the surface at y = 0. */
export function carp(d: Draft, rng: Random, long: number, kind: number): void {
  const [tint, spots] = KOI[kind % KOI.length]!;
  const bend = rng.range(-0.5, 0.5);
  const at = (t: number, w: number, y = 0.0022): Vec3 => [
    (0.45 - t) * long,
    y,
    w * long * 0.125 + bend * long * (t - 0.35) ** 2,
  ];
  const body = [0, 0.08, 0.25, 0.5, 0.75, 0.95].map(
    (t) => [t, Math.sin(Math.PI * t ** 0.6) ** 0.8] as const,
  );
  glaze(d, vary(rng, tint, 0.1));
  face(
    d,
    [...body.map(([t, w]) => at(t, w)), ...body.toReversed().map(([t, w]) => at(t, -w))].slice(
      0,
      -1,
    ),
    0,
    1,
    0,
  );
  // Fins are thin, so the water shows through them.
  glaze(d, [tint[0] * 0.55, tint[1] * 0.62, tint[2] * 0.62 + 0.07]);
  face(d, [at(0.93, 0), at(1.2, 0.8), at(1.1, 0), at(1.2, -0.8)], 0, 1, 0);
  for (const way of [-1, 1])
    face(d, [at(0.24, way * 0.85), at(0.36, way * 1.9), at(0.42, way * 0.9)], 0, 1, 0);
  if (!spots) return;
  glaze(d, spots);
  for (const [t, r] of [
    [0.16, 0.08],
    [0.42, 0.11],
    [0.7, 0.07],
  ] as const)
    face(
      d,
      Array.from({ length: 7 }, (_, i) =>
        at(t + Math.cos((i / 7) * TAU) * r, Math.sin((i / 7) * TAU) * r * 6, 0.0034),
      ),
      0,
      1,
      0,
    );
}

/** Round leaf on the water with its notch. */
export function pad(d: Draft, r: number, tone: number, y = 0.004): void {
  glaze(d, [0.15 * tone, 0.38 * tone, 0.13 * tone]);
  const rim = Array.from({ length: 13 }, (_, k): Vec3 => {
    const a = 0.2 + (k / 12) * (TAU - 0.4);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  face(d, [[r * 0.1, y, 0], ...rim], 0, 1, 0);
}

/** Head of lettuce with as few leaves as possible, because there are hundreds of them. */
export function head(d: Draft, rng: Random, r: number, red = false, leaves = 7): void {
  const tint: Vec3 = red ? [0.34, 0.16, 0.12] : [0.36, 0.6, 0.16];
  for (let k = 0; k < leaves; k++) {
    const t = k / leaves;
    const long = r * (1.05 - 0.42 * t);
    chip(d, vary(rng, tint, 0.16), {
      at: [0, 0, 0],
      angle: k * 2.4,
      long,
      wide: long * 0.98,
      lift: 0.3 + 1.05 * t,
      bend: 0.4,
      fold: 0.42,
      cut: ROUND,
    });
  }
}

export type Row = 'carrot' | 'radish' | 'leek' | 'chard' | 'green' | 'red' | 'spinach';

/** One plant of a field. Its roots look out of the soil a little. */
export function crop(d: Draft, rng: Random, kind: Row): void {
  if (kind === 'green' || kind === 'red') return head(d, rng, 0.135, kind === 'red', 6);
  if (kind === 'carrot') {
    matt(d, [0.9, 0.34, 0.06]);
    bulb(d, 0, 0, 0, 0.018, 0.7);
    for (let k = 0; k < 6; k++)
      chip(d, vary(rng, [0.24, 0.5, 0.14]), {
        at: [0, 0.01, 0],
        angle: k * 2.4,
        long: rng.range(0.15, 0.21),
        wide: 0.055,
        lift: 1.35 - k * 0.1,
        bend: 1.1,
      });
    return;
  }
  if (kind === 'radish') {
    glaze(d, [0.76, 0.08, 0.2]);
    bulb(d, 0, 0.008, 0, 0.02, 0.9);
    for (let k = 0; k < 4; k++)
      chip(d, vary(rng, [0.28, 0.54, 0.16]), {
        at: [0, 0.02, 0],
        angle: k * 1.7,
        long: 0.13,
        wide: 0.05,
        lift: 1.1,
        bend: 1,
        cut: SPOON,
      });
    return;
  }
  if (kind === 'leek') {
    for (let k = 0; k < 5; k++)
      chip(d, vary(rng, [0.2, 0.42, 0.24]), {
        at: [0, 0, 0],
        angle: (k % 2) * Math.PI + rng.range(-0.3, 0.3),
        long: rng.range(0.22, 0.3),
        wide: 0.03,
        lift: 1.45 - k * 0.12,
        bend: 0.8,
      });
    return;
  }
  const chard = kind === 'chard';
  const stem = rng.pick<Vec3>([
    [0.86, 0.14, 0.16],
    [0.95, 0.66, 0.12],
    [0.92, 0.36, 0.5],
  ]);
  for (let k = 0; k < 5; k++) {
    const a = k * 2.4 + rng.range(-0.2, 0.2);
    const high = chard ? rng.range(0.08, 0.12) : 0.03;
    const [x, z] = [Math.cos(a) * high * 0.45, Math.sin(a) * high * 0.45];
    if (chard)
      stalk(
        d,
        [
          [0, 0, 0],
          [x, high, z],
        ],
        0.005,
        stem,
      );
    chip(d, vary(rng, chard ? [0.16, 0.38, 0.12] : [0.2, 0.46, 0.14]), {
      at: [x, high, z],
      angle: a,
      long: chard ? 0.16 : 0.12,
      wide: chard ? 0.1 : 0.07,
      lift: 1 - k * 0.1,
      bend: 1.1,
      cut: ROUND,
    });
  }
}

/** Basil with one stem. A whole wall of it needs a plant that is as simple as this. */
export function basil(d: Draft, rng: Random, size: number, tint: Vec3, pairs = 2): void {
  const tall = size * rng.range(0.75, 1.05);
  stalk(
    d,
    [
      [0, 0, 0],
      [0, tall, 0],
    ],
    0.003,
  );
  const turn = rng.range(0, TAU);
  for (let k = 0; k < pairs; k++)
    for (let i = 0; i < 4; i++) {
      if (k < pairs - 1 && i > 1) continue;
      const top = k === pairs - 1;
      chip(d, vary(rng, top ? tint : [tint[0] * 0.8, tint[1] * 0.8, tint[2] * 0.8], 0.14), {
        at: [0, tall * ((k + 1) / pairs), 0],
        angle: turn + k * 1.5 + i * (top ? 1.57 : Math.PI),
        long: size * (top ? 0.5 : 0.62),
        wide: size * (top ? 0.36 : 0.42),
        lift: top ? (i % 2 ? 0.75 : 0.35) : 0.2,
        cut: ROUND,
      });
    }
}

/** Runner with white flowers and berries that hangs from a pipe above the heads. */
export function berries(d: Draft, rng: Random, long: number): void {
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4 + rng.range(-0.2, 0.2);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const reach = rng.range(0.08, 0.17);
    const end: Vec3 = [c * reach, k % 2 ? -long * rng.range(0.5, 1) : 0.05, s * reach];
    stalk(d, [[c * 0.02, 0.02, s * 0.02], [c * reach * 0.8, 0.05, s * reach * 0.8], end], 0.0025);
    if (k % 2) {
      glaze(d, k === 3 ? [0.88, 0.5, 0.36] : [0.84, 0.07, 0.05]);
      bulb(d, end[0], end[1] - 0.018, end[2], 0.021, 1.25);
      continue;
    }
    for (const way of [-1.3, 0, 1.3])
      chip(d, vary(rng, [0.2, 0.46, 0.13]), {
        at: end,
        angle: a + way,
        long: 0.1,
        wide: 0.085,
        lift: 0.1,
        bend: 0.8,
        cut: ROUND,
      });
  }
}

/** Pipe through the given points, with a sleeve at every corner. */
export function pipe(d: Draft, points: readonly Vec3[], r: number, tint: Vec3): void {
  glaze(d, tint);
  points.forEach((p, k) => {
    const next = points[k + 1];
    if (next) d.tube([p, next], r, 8);
    if (k && next) orb(d, ...p, r * 1.32, { sides: 8, rows: 5 });
  });
}

/** Round valve on a pipe that runs along z. */
export function valve(d: Draft, x: number, y: number, z: number, tint: Vec3): void {
  brass(d);
  rod(d, [x, y, z], [x + 0.09, y, z], 0.012, 6);
  glaze(d, tint);
  d.tube(
    Array.from({ length: 11 }, (_, k): Vec3 => {
      const a = (k / 10) * TAU;
      return [x + 0.09, y + Math.cos(a) * 0.045, z + Math.sin(a) * 0.045];
    }),
    0.008,
    4,
  );
  slab(d, x + 0.09, y - 0.045, z, 0.004, y + 0.045, 0.005, 0, flat);
}

/** Enamelled lamp of a workshop on its cord. */
export function hoodLamp(
  room: Room,
  x: number,
  z: number,
  low: number,
  tint: Vec3,
  power = 1.8,
  r = 0.2,
): Piece {
  return {
    x,
    z,
    glow: { y: low - 0.12, power },
    draw(d) {
      matt(d, [0.14, 0.13, 0.12]);
      d.tube(
        [
          [0, low + r * 0.8, 0],
          [0, room.height, 0],
        ],
        0.006,
        4,
      );
      glaze(d, tint);
      const line = [
        [r, 0],
        [r * 0.94, r * 0.2],
        [r * 0.5, r * 0.52],
        [r * 0.24, r * 0.6],
        [r * 0.2, r * 0.95],
        [0, r],
      ] as const;
      turned(d, 0, low, 0, line, 20);
      d.use('emissive', [1, 0.86, 0.64], 0, 0.14);
      turned(
        d,
        0,
        low,
        0,
        line
          .slice(0, 4)
          .map(([q, h]) => [q - 0.004, h - 0.003] as const)
          .toReversed(),
        20,
      );
      glow(d);
      orb(d, 0, low + r * 0.2, 0, 0.042, { sides: 9, rows: 6 });
    },
  };
}

/** Bowl that is full to its rim. It returns the height of what lies in it. */
export function fullBowl(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  tint: Vec3,
  inside: Vec3,
): number {
  glaze(d, tint);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.45, y],
      [r * 0.82, y + r * 0.28],
      [r, y + r * 0.66],
      [r * 0.95, y + r * 0.66],
      [r * 0.88, y + r * 0.5],
    ],
    14,
    { plain: true },
  );
  matt(d, inside);
  turned(
    d,
    x,
    y,
    z,
    [
      [r * 0.9, r * 0.5],
      [r * 0.6, r * 0.66],
      [0, r * 0.72],
    ],
    12,
  );
  return y + r * 0.68;
}

/** Cress on the ground of its draft, in a round patch of this radius. */
export function cress(d: Draft, rng: Random, r: number, count: number, tall = 0.05): void {
  glaze(d, [0.26, 0.5, 0.13]);
  turned(
    d,
    0,
    0,
    0,
    [
      [r, 0],
      [r * 0.92, tall * 0.7],
      [r * 0.5, tall],
      [0, tall * 1.05],
    ],
    12,
  );
  for (let k = 0; k < count; k++) {
    const a = k * 2.4;
    const q = Math.sqrt((k + 0.5) / count) * r;
    chip(d, vary(rng, [0.34, 0.62, 0.16], 0.28), {
      at: [Math.cos(a) * q, tall * rng.range(0.75, 1.1), Math.sin(a) * q],
      angle: a + rng.range(-1, 1),
      long: rng.range(0.035, 0.055),
      wide: rng.range(0.03, 0.04),
      lift: rng.range(0.1, 0.9),
      cut: ROUND,
    });
  }
}

/** Little sign of slate or wood on a stick. */
export function sign(d: Draft, x: number, y: number, z: number, turn: number, tint: Vec3): void {
  const o = d.at(x, y, z, turn);
  matt(o, [0.6, 0.44, 0.28]);
  slab(o, -0.004, -0.06, 0, 0.003, 0.07, 0.005, 0, flat);
  matt(o, tint);
  slab(o, 0, 0.045, 0, 0.004, 0.1, 0.045, 0, flat);
  matt(o, shade(tint, tint[0] > 0.5 ? 0.25 : 5));
  for (const [h, w] of [
    [0.083, 0.03],
    [0.066, 0.022],
  ] as const)
    o.quad(
      [0.0048, h - 0.003, w],
      [0.0048, h - 0.003, -w],
      [0.0048, h + 0.003, -w],
      [0.0048, h + 0.003, w],
    );
}
