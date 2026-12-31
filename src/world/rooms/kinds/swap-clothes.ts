import { rod } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU, hoop } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { CREAM, cloth, matt, mix, shade, turned } from './home-things.ts';
import { round } from './pottery-things.ts';

/** Clothes that change their owners: on round rails, on stands and on a tree of hats. */

const DYES: readonly Vec3[] = [
  [0.72, 0.08, 0.09],
  [0.86, 0.27, 0.07],
  [0.93, 0.56, 0.08],
  [0.88, 0.74, 0.16],
  [0.45, 0.6, 0.14],
  [0.1, 0.45, 0.24],
  [0.05, 0.45, 0.46],
  [0.1, 0.36, 0.68],
  [0.18, 0.18, 0.58],
  [0.4, 0.15, 0.5],
  [0.7, 0.16, 0.42],
];

/** Colour of a cloth between red (0) and rose (1). */
export function dye(t: number): Vec3 {
  const at = Math.min(0.9999, Math.max(0, t)) * (DYES.length - 1);
  const k = Math.floor(at);
  return mix(DYES[k]!, DYES[k + 1]!, at - k);
}

type Cut = 'dress' | 'shirt' | 'jacket' | 'skirt' | 'trousers';

/** For each cut: how far down, half the width and half the depth, from the hem to the top. */
const CUTS: Record<Cut, readonly (readonly [number, number, number])[]> = {
  dress: [
    [1.02, 0.21, 0.04],
    [0.62, 0.15, 0.032],
    [0.4, 0.115, 0.028],
    [0.09, 0.175, 0.026],
    [0.02, 0.05, 0.016],
  ],
  shirt: [
    [0.68, 0.18, 0.026],
    [0.42, 0.165, 0.03],
    [0.24, 0.17, 0.03],
    [0.08, 0.18, 0.024],
    [0.01, 0.05, 0.018],
  ],
  jacket: [
    [0.78, 0.2, 0.036],
    [0.5, 0.18, 0.04],
    [0.28, 0.19, 0.042],
    [0.08, 0.2, 0.036],
    [0, 0.07, 0.03],
  ],
  skirt: [
    [0.86, 0.23, 0.045],
    [0.6, 0.19, 0.036],
    [0.34, 0.15, 0.028],
    [0.16, 0.12, 0.022],
    [0.13, 0.12, 0.02],
  ],
  trousers: [
    [1.02, 0.09, 0.024],
    [0.7, 0.085, 0.022],
    [0.4, 0.095, 0.024],
    [0.14, 0.1, 0.02],
    [0.11, 0.1, 0.01],
  ],
};

/** Piece of clothing on a hanger. Its shoulders lie along x, and the hook is at the origin. */
export function garment(d: Draft, what: Cut, tint: Vec3, striped = false): void {
  const rows = CUTS[what];
  const n = 8;
  cloth(d, tint, striped);
  d.grid(
    n,
    rows.length - 1,
    true,
    (i, j, p) => {
      const [down, half, deep] = rows[j]!;
      const a = (-(i % n) / n) * TAU;
      // The hem falls in folds.
      const fold = j < 2 && what !== 'trousers' ? 1 + 0.5 * Math.cos(a * 4 + down * 9) : 1;
      p.set([Math.cos(a) * half, -0.1 - down, Math.sin(a) * deep * fold, i * 0.05, -down]);
    },
    (i, j) => shade(tint, 1 + 0.12 * Math.cos(i * 2.4 + j)),
  );
  if (what === 'shirt' || what === 'jacket' || what === 'dress') {
    const long = what === 'dress' ? 0.2 : 0.52;
    for (const s of [-1, 1])
      d.tube(
        [
          [s * 0.14, -0.17, 0],
          [s * 0.195, -0.2 - long * 0.45, 0.012],
          [s * 0.2, -0.2 - long, 0.004],
        ],
        (t) => 0.038 - 0.008 * t,
        5,
      );
  }
  wood(d, 0.5);
  d.tube(
    [
      [-0.17, -0.12, 0],
      [0, -0.065, 0],
      [0.17, -0.12, 0],
    ],
    0.009,
    4,
  );
  brass(d);
  d.tube(
    [
      [0, -0.07, 0],
      [0, -0.02, 0],
      [0, 0.012, 0.014],
      [0, 0.004, -0.014],
    ],
    0.0035,
    4,
  );
}

const MIX: readonly Cut[] = [
  'dress',
  'shirt',
  'jacket',
  'skirt',
  'shirt',
  'trousers',
  'dress',
  'jacket',
];

/** Round rail on which the clothes go once around the circle of colours. */
export function roundRail(x: number, z: number, turn: number, count = 20, low = 0): Piece {
  const [r, y] = [0.44, 1.52 - low];
  return {
    x,
    z,
    turn,
    more: round(0.62, y),
    draw(d, rng) {
      brass(d);
      d.tube(hoop(0, y, 0, r, 26), 0.014, 6);
      rod(d, [0, 0.04, 0], [0, y + 0.2, 0], 0.018, 7);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.4;
        rod(d, [0, y, 0], [Math.cos(a) * r, y, Math.sin(a) * r], 0.009, 5);
        d.tube(
          [
            [0, 0.1, 0],
            [Math.cos(a) * 0.24, 0.07, Math.sin(a) * 0.24],
            [Math.cos(a) * 0.42, 0.015, Math.sin(a) * 0.42],
          ],
          0.015,
          5,
        );
      }
      for (let k = 0; k < count; k++) {
        // One place is empty: somebody has just found something.
        if (k === 5) continue;
        const a = ((k + rng.range(-0.12, 0.12)) / count) * TAU;
        garment(
          d.at(Math.cos(a) * r, y, Math.sin(a) * r, a),
          rng.pick(MIX),
          shade(dye(k / count), 1.35),
          rng.chance(0.08),
        );
      }
      // A round board on top with scarves and a hat
      wood(d, 0.3);
      turned(
        d,
        0,
        y + 0.17,
        0,
        [
          [0.2, 0],
          [0.24, 0.012],
          [0.24, 0.026],
          [0.225, 0.034],
          [0, 0.034],
        ],
        18,
      );
      for (let k = 0; k < 4; k++) {
        const a = k * 1.57 + 0.4;
        cloth(d, dye((k * 0.27 + turn) % 1));
        turned(
          d.at(Math.cos(a) * 0.14, y + 0.205, Math.sin(a) * 0.14, a),
          0,
          0,
          0,
          [
            [0.062, 0],
            [0.072, 0.03],
            [0.05, 0.062],
            [0.018, 0.058],
            [0, 0.05],
          ],
          9,
        );
      }
    },
  };
}

/**
 * Tail of a peacock made of scarves, on the wall behind the coat. `z` and `y` are its centre. It is
 * wider than it is tall, because the ceiling comes first.
 */
export function scarfFan(x: number, y: number, z: number, turn: number, count = 25): Piece {
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      const [from, to] = [-0.42, Math.PI + 0.42];
      const each = (to - from) / count;
      const wide = 1.5;
      const at = (a: number, r: number, out: number): Vec3 => [
        out,
        Math.sin(a) * r,
        Math.cos(a) * r * (1 + (wide - 1) * Math.min(1, (r - 0.5) / 1.2)),
      ];
      for (let k = 0; k < count; k++) {
        const middle = to - (k + 0.5) * each;
        const tint = shade(dye(k / (count - 1)), 1.45);
        // Long and short ones take turns.
        const long = Math.min(k % 2 ? 1.74 : 1.56, middle < 0 || middle > Math.PI ? 1.4 : 9);
        const [across, rows] = [4, 4];
        cloth(d, tint);
        d.grid(
          across,
          rows,
          false,
          (i, j, p) => {
            const u = 0.5 - i / across;
            const r = 0.5 + (long - 0.5) * (j / rows) - (j === rows ? Math.abs(u) * 0.1 : 0);
            const out = 0.02 + (k % 2) * 0.014 + 0.018 * Math.cos(u * TAU * 1.5) * (0.4 + j / rows);
            p.set([...at(middle - u * each * 0.98, r, out), i * 0.05, r]);
          },
          (i, j) => shade(tint, 0.84 + 0.1 * j + (i % 2) * 0.16),
        );
        // Fringes
        cloth(d, mix(tint, CREAM, 0.6));
        for (const u of [-0.36, -0.12, 0.12, 0.36]) {
          const a = middle - u * each;
          const r = long - Math.abs(u) * 0.1;
          rod(d, at(a, r, 0.03), at(a, r + 0.07, 0.03), 0.005, 3);
        }
      }
      brass(d);
      d.tube(
        Array.from({ length: 25 }, (_, k) => at(from + ((to - from) * k) / 24, 0.52, 0.05)),
        0.014,
        6,
      );
    },
  };
}

/** Line below the ceiling from wall to wall, with scarves in the order of the rainbow. */
export function scarfLine(x: number, y: number, z0: number, z1: number, count: number): Piece {
  const half = (z1 - z0) / 2;
  const sag = (b: number): number => -0.16 * (1 - (b / half) ** 2);
  return {
    x,
    y,
    z: (z0 + z1) / 2,
    large: true,
    draw(d, rng) {
      matt(d, [0.7, 0.62, 0.5]);
      d.tube(
        Array.from({ length: 17 }, (_, k): Vec3 => {
          const b = -half + (k / 16) * half * 2;
          return [0, sag(b), b];
        }),
        0.005,
        4,
      );
      for (let k = 0; k < count; k++) {
        const b = half - ((k + 0.5) / count) * half * 2;
        const [w, long] = [(half / count) * rng.range(0.66, 0.84), rng.range(0.27, 0.42)];
        const tint = shade(dye((k + 0.5) / count), 1.3);
        for (const side of [1, -1]) {
          cloth(d, shade(tint, side > 0 ? 1 : 0.8));
          d.grid(2, 2, false, (i, j, p) => {
            const u = (1 - i) * side;
            const v = [-long, -long * 0.45, 0.006][j]!;
            const fold = 0.022 * Math.cos(u * 3 + k) * (1 - j / 2);
            p.set([
              fold + side * 0.003,
              sag(b + u * w) + v,
              b + u * w * (1 - 0.08 * (2 - j)),
              i * 0.1,
              v,
            ]);
          });
        }
      }
    },
  };
}

/** Ladder at a wall with scarves over its rungs. */
export function scarfLadder(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0.2, z: 0, hx: 0.2, hz: 0.36, top: 1.9 }],
    draw(d) {
      wood(d, 0.45);
      const at = (y: number): number => 0.36 - y * 0.165;
      for (const s of [-1, 1]) rod(d, [at(0), 0, s * 0.32], [at(2.0), 2.0, s * 0.3], 0.02, 7);
      for (let k = 0; k < 5; k++) {
        const y = 0.36 + k * 0.38;
        wood(d, 0.45);
        rod(d, [at(y), y, -0.31], [at(y), y, 0.31], 0.013, 6);
        for (const [i, b] of [-0.16, 0.13].entries()) {
          const long = 0.3 + ((k * 2 + i) % 3) * 0.08;
          cloth(d, dye((k * 2 + i) / 9), i === 1);
          d.grid(3, 4, false, (u, j, p) => {
            const v = [-long, -0.03, 0.02, -0.03, -long * 0.8][j]!;
            const out = [0.05, 0.034, 0, -0.03, -0.04][j]!;
            p.set([
              at(y) + out + 0.008 * Math.cos(u * 2.4),
              y + v,
              b + 0.11 - u * 0.073,
              u * 0.1,
              v,
            ]);
          });
        }
      }
    },
  };
}
