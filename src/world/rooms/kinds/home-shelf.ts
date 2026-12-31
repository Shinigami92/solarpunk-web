import type { Random } from '../../random.ts';
import { basket, orb, rod, slab } from '../../street/craft.ts';
import { bookRow, bookStack, crate } from '../../street/goods.ts';
import type { Place } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { bead, hoop } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import { picture } from '../furniture.ts';
import type { Piece } from '../room.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { spotAt } from './bakery-things.ts';
import { foldedPile } from './home-cloth.ts';
import {
  CORAL,
  CREAM,
  flat,
  glaze,
  LEAF,
  matt,
  photo,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { fruit, type Fruit } from './home-food.ts';
import { clay, trailing } from './seeds-plants.ts';
import { teddy } from './workshop-goods.ts';

/** What stands on the shelves of a home, and the toys that never stay there. */

/** Engine and two waggons of wood, on their way along x. */
export function train(d: Draft, x: number, y: number, z: number, turn: number, size = 1): void {
  const o = d.at(x, y, z, turn);
  const s = size;
  const wheels = (a: number, count: number): void => {
    matt(o, [0.16, 0.12, 0.1]);
    for (let k = 0; k < count; k++)
      for (const side of [-1, 1])
        rod(
          o,
          [(a + (k - (count - 1) / 2) * 0.07) * s, 0.02 * s, side * 0.034 * s],
          [(a + (k - (count - 1) / 2) * 0.07) * s, 0.02 * s, side * 0.046 * s],
          0.02 * s,
          8,
        );
  };
  matt(o, CORAL);
  slab(o, 0, 0.02 * s, 0, 0.085 * s, 0.05 * s, 0.034 * s, 0, { bevel: 0.004 });
  slab(o, -0.045 * s, 0.05 * s, 0, 0.035 * s, 0.13 * s, 0.034 * s, 0, { bevel: 0.005 });
  matt(o, TEAL);
  rod(o, [-0.01 * s, 0.075 * s, 0], [0.085 * s, 0.075 * s, 0], 0.028 * s, 9);
  matt(o, SUN);
  slab(o, -0.045 * s, 0.13 * s, 0, 0.045 * s, 0.14 * s, 0.042 * s, 0, flat);
  turned(
    o,
    0.055 * s,
    0.09 * s,
    0,
    [
      [0.01 * s, 0],
      [0.013 * s, 0.045 * s],
      [0, 0.045 * s],
    ],
    7,
  );
  wheels(0, 2);
  for (const [k, tint] of [SKY, SUN].entries()) {
    const a = -0.185 - k * 0.165;
    wood(o, k * 0.4);
    slab(o, a * s, 0.02 * s, 0, 0.07 * s, 0.04 * s, 0.036 * s, 0, { bevel: 0.004 });
    matt(o, tint);
    slab(o, a * s, 0.04 * s, 0, 0.055 * s, 0.085 * s, 0.028 * s, 0, { bevel: 0.004 });
    wheels(a, 2);
  }
}

/** Ball with coloured fields. */
export function toyBall(d: Draft, x: number, y: number, z: number, r: number): void {
  const n = 12;
  matt(d, CREAM);
  d.grid(
    n,
    6,
    true,
    (i, j, p) => {
      const a = (-(i % n) / n) * Math.PI * 2;
      const b = (j / 6 - 0.5) * Math.PI;
      p.set([
        x + Math.cos(a) * Math.cos(b) * r,
        y + r + Math.sin(b) * r,
        z + Math.sin(a) * Math.cos(b) * r,
        0.5,
        1.5,
      ]);
    },
    (i) => [CORAL, CORAL, CREAM, TEAL, TEAL, CREAM, SUN, SUN, CREAM, SKY, SKY, CREAM][i % n]!,
  );
}

/** Globe on a foot of brass. */
export function globe(d: Draft, x: number, y: number, z: number, r: number): void {
  brass(d);
  turned(
    d,
    x,
    y,
    z,
    [
      [r * 0.6, 0],
      [r * 0.55, 0.012],
      [0.01, 0.025],
      [0.009, r * 0.5],
    ],
    14,
  );
  const m = y + r * 1.55;
  d.tube(hoop(x, m, z, r * 1.1, 18, [0, 1, 0], [0.4, 0, 0.92]), 0.006, 5);
  glaze(d, SKY);
  const n = 16;
  d.grid(
    n,
    9,
    true,
    (i, j, p) => {
      const a = (-(i % n) / n) * Math.PI * 2;
      const b = (j / 9 - 0.5) * Math.PI;
      p.set([
        x + Math.cos(a) * Math.cos(b) * r,
        m + Math.sin(b) * r,
        z + Math.sin(a) * Math.cos(b) * r,
        0.5 + i * 0.01,
        1.5 + j * 0.01,
      ]);
    },
    (i, j) => {
      const land =
        Math.sin((i % n) * 1.3 + 1) +
        Math.sin(j * 1.9 + (i % n) * 0.7) +
        Math.cos((i % n) * 0.39 * 2 + j);
      if (j === 0 || j > 8) return CREAM;
      return land > 0.75 ? [0.42, 0.52, 0.2] : [0.14, 0.38, 0.56];
    },
  );
}

/** Crate of thin boards with a heap of fruit. */
export function crateOf(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  turn: number,
  kind: Fruit,
  [hx, hz]: Vec2 = [0.18, 0.26],
): void {
  const at: Place = spotAt(x, y, z, turn);
  crate(d, at, hx, hz, 0.17, rng.range(0.9, 1.1));
  const dark: Record<Fruit, Vec3> = {
    apple: [0.3, 0.1, 0.03],
    tomato: [0.36, 0.05, 0.02],
    plum: [0.1, 0.04, 0.14],
    orange: [0.4, 0.17, 0.02],
    pear: [0.3, 0.28, 0.06],
    lemon: [0.44, 0.32, 0.04],
  };
  matt(d, dark[kind]);
  d.quad(
    at(hx - 0.01, 0.1, -hz + 0.01),
    at(-hx + 0.01, 0.1, -hz + 0.01),
    at(-hx + 0.01, 0.1, hz - 0.01),
    at(hx - 0.01, 0.1, hz - 0.01),
  );
  const r = 0.042;
  const [nx, nz] = [Math.floor(hx / r), Math.floor(hz / r)];
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const [a, b] = [(i - (nx - 1) / 2) * r * 2, (k - (nz - 1) / 2) * r * 2];
      const heap = 0.05 * (1 - (a / hx) ** 2) * (1 - (b / hz) ** 2);
      const [px, py, pz] = at(a + rng.range(-0.006, 0.006), 0.09 + heap + rng.range(0, 0.012), b);
      fruit(d, rng, px, py, pz, r * rng.range(0.9, 1.05), kind, (i + k) % 4 !== 1);
    }
}

/** Small plant in a pot whose shoots hang over the edge of a shelf. */
export function shelfPlant(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  long: number,
  tint: Vec3,
): void {
  const o = d.at(x, y, z, rng.range(0, 6));
  clay(o, 0.065, 0.1, tint);
  trailing(o.at(0, 0.095, 0, 0), rng, 0.065, long, [0.17, 0.4, 0.14], 7);
}

export type Keep =
  | 'books'
  | 'mixed'
  | 'baskets'
  | 'cloth'
  | 'toys'
  | 'boxes'
  | 'photos'
  | 'plant'
  | 'jugs';

/** Fills shelves with what a family keeps. The kinds are used one after the other, from below. */
export function household(
  kinds: readonly Keep[],
  deep = 0.3,
): (d: Draft, rng: Random, level: number, from: number, to: number) => void {
  let next = 0;
  return (d, rng, level, from, to) => {
    const kind = kinds[next % kinds.length]!;
    next++;
    const middle = (from + to) / 2;
    const wide = to - from;
    if (kind === 'books') return bookRow(d, rng, deep * 0.52, level, from, to, 0.25);
    if (kind === 'mixed') {
      bookRow(d, rng, deep * 0.52, level, from, from + wide * 0.55, 0.24);
      bookStack(d, rng, deep * 0.5, level, to - 0.15, rng.int(2, 4));
      return photo(d, rng, deep * 0.62, level, to - wide * 0.38, rng.range(-0.3, 0.3), 0.9);
    }
    if (kind === 'photos') {
      for (const [k, b] of [0.18, 0.42, 0.74].entries())
        photo(
          d,
          rng,
          deep * 0.5,
          level,
          from + wide * b,
          rng.range(-0.35, 0.35),
          0.85 + (k % 2) * 0.35,
        );
      return;
    }
    if (kind === 'baskets') {
      const count = Math.max(1, Math.round(wide / 0.32));
      for (let k = 0; k < count; k++)
        basket(d, deep * 0.52, level, from + ((k + 0.5) / count) * wide, 0.1, 0.13, 0.17, {
          sides: 12,
          rows: 4,
        });
      return;
    }
    if (kind === 'cloth') {
      const pick = (): Vec3 => shade(rng.pick([...ACCENTS, CREAM]), rng.range(0.8, 1.1));
      foldedPile(
        d,
        deep * 0.5,
        level,
        from + wide * 0.27,
        [deep * 0.4, wide * 0.2],
        [pick(), pick(), pick(), pick()],
      );
      return foldedPile(
        d,
        deep * 0.5,
        level,
        to - wide * 0.26,
        [deep * 0.4, wide * 0.18],
        [pick(), pick(), pick()],
      );
    }
    if (kind === 'toys') {
      train(d, deep * 0.55, level, to - wide * 0.18, Math.PI / 2, 0.9);
      toyBall(d, deep * 0.45, level, from + 0.12, 0.085);
      return teddy(d, deep * 0.45, level, middle - wide * 0.12, 0.2);
    }
    if (kind === 'boxes') {
      const count = Math.max(1, Math.round(wide / 0.3));
      for (let k = 0; k < count; k++) {
        const b = from + ((k + 0.5) / count) * wide;
        matt(d, shade(rng.pick(ACCENTS), 0.8));
        const half = wide / count / 2 - 0.015;
        slab(d, deep * 0.5, level, b, deep * 0.42, level + 0.14, half, 0, { bevel: 0.005 });
        slab(d, deep * 0.5, level + 0.14, b, deep * 0.43, level + 0.175, half + 0.004, 0, {
          bevel: 0.005,
        });
        matt(d, CREAM);
        slab(d, deep * 0.93, level + 0.05, b, 0.002, level + 0.095, 0.045, 0, flat);
      }
      return;
    }
    if (kind === 'plant') {
      shelfPlant(d, rng, deep * 0.6, level, from + wide * 0.28, 0.4, rng.pick(ACCENTS));
      return bookStack(d, rng, deep * 0.5, level, to - wide * 0.3, 3);
    }
    for (let k = 0; k < 3; k++) {
      glaze(d, rng.pick(ACCENTS));
      const s = rng.range(0.75, 1.1);
      turned(
        d,
        deep * 0.5,
        level,
        from + wide * (0.2 + k * 0.3),
        [
          [0.035 * s, 0],
          [0.065 * s, 0.07 * s],
          [0.045 * s, 0.14 * s],
          [0.02 * s, 0.17 * s],
          [0.028 * s, 0.2 * s],
          [0.018 * s, 0.195 * s],
        ],
        11,
      );
    }
  };
}

/** Small bulbs on a cord that somebody has hung up in curves. */
export function fairyLights(d: Draft, points: readonly Vec3[], step = 0.16, sag = 0.07): void {
  matt(d, [0.14, 0.13, 0.12]);
  const spots: Vec3[] = [];
  for (let k = 1; k < points.length; k++) {
    const [a, b] = [points[k - 1]!, points[k]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const count = Math.max(2, Math.round(long / step));
    const line = Array.from({ length: count + 1 }, (_, i): Vec3 => {
      const t = i / count;
      return [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
        a[2] + (b[2] - a[2]) * t,
      ];
    });
    d.tube(line, 0.0025, 3);
    spots.push(...line.slice(k > 1 ? 1 : 0));
  }
  d.use('emissive', [1, 0.8, 0.5], 0, 0.9);
  for (const [x, y, z] of spots) bead(d, x, y - 0.018, z, 0.011, 1.5);
}

/** Stones, shells, a feather: what somebody has carried home in a pocket. */
export function finds(d: Draft, rng: Random, x: number, y: number, z: number, count = 7): void {
  for (let k = 0; k < count; k++) {
    const g = rng.range(0.35, 0.8);
    matt(
      d,
      rng.pick([[g, g * 0.95, g * 0.85], [g, g * 0.75, g * 0.6], shade(LEAF, 1.4)] as Vec3[]),
    );
    orb(
      d,
      x + rng.range(-0.04, 0.04),
      y + 0.008,
      z + (k - count / 2) * 0.035,
      rng.range(0.012, 0.02),
      { tall: 0.65, sides: 6, rows: 4 },
    );
  }
}

/** Pictures of all sizes that have found their places on a wall over the years. */
export function frames(
  x: number,
  z: number,
  turn: number,
  places: readonly (readonly [at: number, y: number, wide: number, high: number])[],
): Piece[] {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return places.map(([at, y, wide, high]) => picture(x + s * at, y, z - c * at, turn, wide, high));
}
