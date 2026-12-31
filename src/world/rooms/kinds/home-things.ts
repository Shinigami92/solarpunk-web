import type { Random } from '../../random.ts';
import { piece, rod, slab } from '../../street/craft.ts';
import { glow, wood } from '../../street/kinds.ts';
import { bead, curve, face, lathe, TAU } from '../../street/shapes.ts';
import type { Profile } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { bowl } from './bakery-things.ts';
import { mug } from './workshop-things.ts';

/** Small things that lie around where people live: dishes, food, candles and what they play with. */

export const [TEAL, CORAL, SUN, SKY, PLUM] = ACCENTS as unknown as readonly [
  Vec3,
  Vec3,
  Vec3,
  Vec3,
  Vec3,
];
export const CREAM: Vec3 = [0.95, 0.92, 0.84];
export const LINEN: Vec3 = [0.8, 0.74, 0.6];
export const LEAF: Vec3 = [0.24, 0.42, 0.18];
export const SILVER: Vec3 = [0.6, 0.62, 0.64];
export const flat = { bevel: 0 } as const;

export const shade = ([r, g, b]: Vec3, by: number): Vec3 => [r * by, g * by, b * by];
export const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Glazed or enamelled, painted without gloss, and cloth without stripes. */
export const glaze = (d: Draft, tint: Vec3): void => void d.use('ceramic', tint, 0.04, 0.3);
export const matt = (d: Draft, tint: Vec3): void => void d.use('plaster', tint, 0.05, 0.4);
export const cloth = (d: Draft, tint: Vec3, striped = false): void =>
  void d.use('fabric', tint, 0.1, striped ? 0.1 : 0.05);

/** Turned shape that stands at a height. */
export const turned = (
  d: Draft,
  x: number,
  y: number,
  z: number,
  line: Profile,
  sides = 12,
): void =>
  lathe(
    d,
    x,
    z,
    line.map(([r, h]) => [r, y + h] as const),
    sides,
    { plain: true },
  );

/** Round thing that hangs flat on a wall behind it. Its rows run from the rim to the middle. */
export function onWallRound(
  d: Draft,
  x: number,
  y: number,
  z: number,
  rows: readonly (readonly [r: number, out: number])[],
  sides = 18,
): void {
  d.grid(sides, rows.length - 1, true, (i, j, p) => {
    const a = ((i % sides) / sides) * TAU;
    const [q, o] = rows[j]!;
    p.set([
      x + o,
      y + Math.sin(a) * q,
      z - Math.cos(a) * q,
      0.5 + Math.cos(a) * q * 0.2,
      1.5 + Math.sin(a) * q * 0.2,
    ]);
  });
}

/** Rectangle that looks along x. */
export const panel = (
  d: Draft,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
): void => {
  const [a, b] = [Math.max(z0, z1), Math.min(z0, z1)];
  d.quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]);
};

/** Rectangle that lies on something, turned around its middle. */
export function lie(
  d: Draft,
  x: number,
  y: number,
  z: number,
  hx: number,
  hz: number,
  turn = 0,
): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (a: number, b: number): Vec3 => [x + a * c - b * s, y, z + a * s + b * c];
  d.quad(at(-hx, -hz), at(-hx, hz), at(hx, hz), at(hx, -hz));
}

export function plate(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  tint: Vec3,
  sides = 14,
): void {
  glaze(d, tint);
  turned(
    d,
    x,
    y,
    z,
    [
      [r * 0.6, 0],
      [r, 0.016],
      [r * 0.96, 0.02],
      [r * 0.62, 0.008],
      [0, 0.007],
    ],
    sides,
  );
}

/** Spoon, fork or knife. Its handle points against x. */
export function cutlery(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  kind: 'spoon' | 'fork' | 'knife',
  size = 1,
  tint = SILVER,
): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (a: number, up: number, b = 0): Vec3 => [
    x + (a * c - b * s) * size,
    y + up * size,
    z + (a * s + b * c) * size,
  ];
  glaze(d, tint);
  const bar = (a: number, e: number, wide: number, b = 0): void =>
    piece(
      d,
      at((a + e) / 2, 0.003, b),
      [c, 0, s],
      [0, 1, 0],
      [((e - a) / 2) * size, 0.0018 * size, wide * size],
      flat,
    );
  bar(-0.1, 0.03, 0.0045);
  if (kind === 'knife') bar(0.03, 0.1, 0.007);
  else if (kind === 'fork') {
    bar(0.03, 0.055, 0.011);
    for (const b of [-0.009, 0, 0.009]) bar(0.055, 0.092, 0.0024, b);
  } else {
    const [ox, oy, oz] = at(0.055, 0.006);
    const n = 8;
    d.grid(n, 1, true, (i, j, p) => {
      const a = (-(i % n) / n) * TAU;
      const q = j ? 0 : 1;
      const [u, v] = [Math.cos(a) * 0.027 * q, Math.sin(a) * 0.018 * q];
      p.set([ox + (u * c - v * s) * size, oy - j * 0.004 * size, oz + (u * s + v * c) * size]);
      p[3] = 0.5 + u;
      p[4] = 1.5 + v;
    });
  }
}

export interface Setting {
  plate: Vec3;
  bowl?: Vec3;
  /** What is in the bowl. */
  food?: Vec3;
  cup?: Vec3;
  napkin?: Vec3;
}

/** Everything for one guest, who sits at -x and looks along x. */
export function setting(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  { plate: tint, bowl: deep, food, cup, napkin }: Setting,
): void {
  const o = d.at(x, y, z, turn);
  if (napkin) {
    cloth(o, napkin);
    lie(o, -0.02, 0.002, -0.17, 0.08, 0.05, 0.1);
  }
  plate(o, 0, 0, 0, 0.125, tint);
  if (deep) bowl(o, 0, 0.01, 0, 0.078, deep, food);
  cutlery(o, 0, 0.003, -0.165, 0.04, 'fork');
  cutlery(o, 0, 0.001, 0.16, -0.03, 'knife');
  cutlery(o, 0, 0.001, 0.19, 0.03, 'spoon');
  if (cup) mug(o, 0.17, 0, 0.16, cup);
}

/** Jug with a wide spout and a handle at -x. */
export function jug(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  tint: Vec3,
  size = 1,
): void {
  const o = d.at(x, y, z, turn);
  glaze(o, tint);
  const s = size;
  lathe(
    o,
    0,
    0,
    (
      [
        [0.045, 0],
        [0.066, 0.03],
        [0.07, 0.08],
        [0.045, 0.16],
        [0.05, 0.2],
        [0.045, 0.198],
        [0.036, 0.15],
        [0, 0.14],
      ] as const
    ).map(([r, h]) => [r * s, h * s] as const),
    14,
    { plain: true, shape: (a, t) => 1 + (t > 0.5 ? 0.22 * Math.max(0, Math.cos(a)) ** 6 : 0) },
  );
  o.tube(
    curve(
      [
        [-0.042 * s, 0.185 * s, 0],
        [-0.1 * s, 0.17 * s, 0],
        [-0.105 * s, 0.1 * s, 0],
        [-0.062 * s, 0.055 * s, 0],
      ],
      7,
    ),
    0.008 * s,
    5,
  );
}

export function candle(
  d: Draft,
  x: number,
  y: number,
  z: number,
  tall: number,
  tint = CREAM,
): void {
  glaze(d, SUN);
  turned(
    d,
    x,
    y,
    z,
    [
      [0.042, 0],
      [0.045, 0.012],
      [0.018, 0.012],
      [0.018, 0.03],
      [0.012, 0.03],
    ],
    10,
  );
  matt(d, tint);
  turned(
    d,
    x,
    y,
    z,
    [
      [0.012, 0.02],
      [0.011, tall],
      [0, tall + 0.002],
    ],
    7,
  );
  glow(d);
  bead(d, x, y + tall + 0.018, z, 0.006, 2.4);
}

/** Two pages of an open book that lies on something. Its reader looks along `turn`. */
export function openBook(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  cover: Vec3,
): void {
  const o = d.at(x, y, z, turn);
  matt(o, cover);
  slab(o, 0, 0, 0, 0.115, 0.004, 0.165, 0, flat);
  matt(o, [0.92, 0.88, 0.76]);
  for (const s of [-1, 1]) {
    const row = (b: number, h: number): readonly [Vec3, Vec3] => [
      [-0.108, h, s * b],
      [0.108, h, s * b],
    ];
    const rows = [row(0.002, 0.014), row(0.05, 0.022), row(0.156, 0.008)];
    for (let k = 0; k < 2; k++) {
      const [[a, b], [c, e]] = [rows[k]!, rows[k + 1]!];
      if (s > 0) d.out.detail(() => o.quad(a, c, e, b));
      else d.out.detail(() => o.quad(b, e, c, a));
    }
    const lines = 7;
    matt(o, [0.42, 0.4, 0.38]);
    for (let k = 0; k < lines; k++)
      lie(o, 0.08 - k * 0.025, 0.0185, s * 0.095, 0.003, k === lines - 1 ? 0.024 : 0.042);
    matt(o, [0.92, 0.88, 0.76]);
  }
}

/** One piece of a jigsaw: a square whose sides carry a knob, a hole or nothing. */
function jigsawPiece(size: number, sides: readonly number[]): Vec2[] {
  const h = size / 2;
  const points: Vec2[] = [];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const put = (u: number, v: number): void => void points.push([u * c - v * s, u * s + v * c]);
    put(h, -h);
    const knob = sides[k]!;
    if (!knob) continue;
    put(h, -h * 0.26);
    put(h + knob * h * 0.42, -h * 0.4);
    put(h + knob * h * 0.42, h * 0.4);
    put(h, h * 0.26);
  }
  return points;
}

/** Jigsaw of hills and a sun. The edge is done, some of the middle is, and the rest lies around. */
export function jigsaw(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  turn: number,
  [columns, lines]: readonly [number, number] = [13, 9],
): void {
  const o = d.at(x, y, z, turn);
  const size = 0.044;
  const picture = (u: number, v: number): Vec3 => {
    if (Math.hypot((u - 0.68) * 1.4, v - 0.72) < 0.17) return [0.95, 0.62, 0.14];
    const ridge = (base: number, w: number, q: number): number => base + w * Math.sin(u * 7 + q);
    if (v < ridge(0.22, 0.08, 1)) return [0.2, 0.4, 0.16];
    if (v < ridge(0.4, 0.1, 3.4)) return [0.34, 0.54, 0.22];
    if (v < ridge(0.55, 0.07, 5)) return [0.2, 0.44, 0.48];
    return mix([0.92, 0.6, 0.42], [0.36, 0.6, 0.74], (v - 0.5) * 2);
  };
  /** Every inner edge has a knob on one of its sides. */
  const knob = (i: number, k: number, way: number): number =>
    (i * 7 + k * 5 + way * 3) % 3 ? 1 : -1;
  const put = (i: number, k: number, px: number, pz: number, lean: number): void => {
    const tint = picture((k + 0.5) / columns, (i + 0.5) / lines);
    const outline = jigsawPiece(size * 0.965, [
      i === lines - 1 ? 0 : knob(i, k, 0),
      k === columns - 1 ? 0 : knob(i, k, 1),
      i === 0 ? 0 : -knob(i - 1, k, 0),
      k === 0 ? 0 : -knob(i, k - 1, 1),
    ]);
    const [c, s] = [Math.cos(lean), Math.sin(lean)];
    matt(o, shade(tint, rng.range(0.9, 1.08)));
    face(
      o,
      outline.map(([a, b]): Vec3 => [px + a * c - b * s, 0.0045, pz + a * s + b * c]),
      0,
      1,
      0,
    );
  };
  for (let i = 0; i < lines; i++)
    for (let k = 0; k < columns; k++) {
      const [a, b] = [(i - (lines - 1) / 2) * size, (k - (columns - 1) / 2) * size];
      const edge = Math.min(i, k, lines - 1 - i, columns - 1 - k);
      const done = edge === 0 || k < 4 + ((i * 3) % 4) || (i > 5 && k > 8);
      if (done) put(i, k, a, b, 0);
      else if (rng.chance(0.55)) {
        const side = rng.chance(0.5) ? 1 : -1;
        put(
          i,
          k,
          rng.range(-0.5, 0.5) * lines * size,
          side * (columns * size * 0.5 + rng.range(0.05, 0.16)),
          rng.range(0, TAU),
        );
      }
    }
}

/** Wooden building blocks: a tower that still stands, and what is left of the last one. */
export function blocks(d: Draft, rng: Random, x: number, y: number, z: number, count = 12): void {
  const s = 0.032;
  for (let k = 0; k < count; k++) {
    if (k % 3) d.use('plaster', shade(rng.pick(ACCENTS), 1.05), 0.05, 0.4);
    else wood(d, k * 0.13);
    if (k < 5)
      slab(
        d,
        x + rng.range(-0.006, 0.006),
        y + k * s * 2,
        z,
        s,
        y + (k + 1) * s * 2,
        s,
        rng.range(-0.3, 0.3),
        { bevel: 0.004 },
      );
    else {
      const a = k * 2.4;
      const q = 0.1 + k * 0.014;
      slab(d, x + Math.cos(a) * q, y, z + Math.sin(a) * q, s, y + s * 2, s, a, { bevel: 0.004 });
    }
  }
}

/** Crayons that nobody has put back. */
export function crayons(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  count = 6,
  reach = 0.14,
): void {
  for (let k = 0; k < count; k++) {
    const a = rng.range(0, TAU);
    const [px, pz] = [x + rng.range(-1, 1) * reach, z + rng.range(-1, 1) * reach];
    matt(d, k === 0 ? LEAF : rng.pick(ACCENTS));
    const [c, s] = [Math.cos(a) * 0.036, Math.sin(a) * 0.036];
    rod(d, [px - c, y + 0.005, pz - s], [px + c, y + 0.005, pz + s], 0.0048, 5);
  }
}

/** Photograph in a small frame that stands on a shelf and looks along `turn`. */
export function photo(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  turn: number,
  size = 1,
): void {
  const o = d.at(x, y, z, turn);
  const [w, h] = [0.075 * size, 0.2 * size];
  wood(o, rng.next());
  slab(o, 0, 0, 0, 0.008, h, w, 0, flat);
  matt(o, [0.88, 0.84, 0.74]);
  panel(o, 0.0085, 0.014, h - 0.014, w - 0.014, -w + 0.014);
  const sky = rng.pick([SKY, SUN, TEAL]);
  matt(o, mix(sky, CREAM, 0.45));
  panel(o, 0.009, 0.034, h - 0.034, w - 0.03, -w + 0.03);
  // Two people in front of something
  for (const [b, tint] of [
    [0.013, rng.pick(ACCENTS)],
    [-0.014, rng.pick(ACCENTS)],
  ] as const) {
    matt(o, tint);
    panel(o, 0.0096, 0.034, h * 0.47, (b + 0.013) * size, (b - 0.012) * size);
    matt(o, [0.62, 0.4, 0.26]);
    panel(o, 0.0096, h * 0.49, h * 0.6, (b + 0.008) * size, (b - 0.007) * size);
  }
}

/** Alarm clock or wall clock without bells: a round face with hands at the given time. */
export function wallClock(
  x: number,
  y: number,
  z: number,
  turn: number,
  r: number,
  tint: Vec3,
  [hour, minute]: readonly [number, number],
): { x: number; y: number; z: number; turn: number; draw(d: Draft): void } {
  return {
    x,
    y,
    z,
    turn,
    draw(d) {
      glaze(d, tint);
      onWallRound(
        d,
        0,
        0,
        0,
        [
          [r, 0],
          [r, 0.03],
          [r * 0.93, 0.045],
          [r * 0.88, 0.036],
        ],
        24,
      );
      matt(d, CREAM);
      onWallRound(
        d,
        0,
        0,
        0,
        [
          [r * 0.89, 0.034],
          [0, 0.034],
        ],
        24,
      );
      matt(d, [0.12, 0.12, 0.14]);
      const hand = (a: number, from: number, to: number, wide: number, out: number): void => {
        const [c, s] = [Math.sin(a), Math.cos(a)];
        piece(
          d,
          [out, (s * (from + to)) / 2, (-c * (from + to)) / 2],
          [0, s, -c],
          [1, 0, 0],
          [(to - from) / 2, 0.0015, wide],
          flat,
        );
      };
      for (let k = 0; k < 12; k++)
        hand((k / 12) * TAU, r * (k % 3 ? 0.76 : 0.68), r * 0.82, k % 3 ? 0.003 : 0.005, 0.036);
      hand(((hour + minute / 60) / 12) * TAU, -r * 0.1, r * 0.46, 0.0065, 0.039);
      hand((minute / 60) * TAU, -r * 0.12, r * 0.7, 0.0045, 0.042);
    },
  };
}
