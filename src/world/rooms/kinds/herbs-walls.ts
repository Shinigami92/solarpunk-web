import { iron, orb, rod, slab } from '../../street/craft.ts';
import { bookRow } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { FADED } from './herbs-canal.ts';
import { pressed } from './herbs-plants.ts';
import { bottle, dryJar, GLASS } from './herbs-stills.ts';
import { hooped } from './herbs-things.ts';
import { FLAT, matt, toned } from './kitchen-things.ts';

/** What hangs at the walls of the herb rooms and lies on their floors. */

/** One of the hills in the weaving: its colours, and how it swings from side to side. */
type Hill = readonly [height: number, swing: number, shift: number, tints: readonly Vec3[]];

const HILLS: readonly Hill[] = [
  [
    0.74,
    0.05,
    0.4,
    [
      [0.66, 0.56, 0.72],
      [0.56, 0.46, 0.66],
    ],
  ],
  [
    0.6,
    0.07,
    2.2,
    [
      [0.5, 0.58, 0.44],
      [0.42, 0.52, 0.38],
      [0.58, 0.62, 0.44],
    ],
  ],
  [
    0.46,
    0.06,
    4.1,
    [
      [0.5, 0.36, 0.7],
      [0.4, 0.28, 0.6],
      [0.6, 0.46, 0.76],
    ],
  ],
  [
    0.3,
    0.05,
    1.1,
    [
      [0.86, 0.68, 0.32],
      [0.76, 0.58, 0.26],
    ],
  ],
  [
    0.17,
    0.035,
    3,
    [
      [0.36, 0.48, 0.3],
      [0.28, 0.4, 0.25],
    ],
  ],
];

/**
 * A weaving of the terraces at dawn: hills behind each other, each with its rows, and a pale sun.
 * It hangs at the wall behind x = 0.
 */
export function weaving(
  x: number,
  y: number,
  z: number,
  turn: number,
  half: number,
  tall: number,
): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.4);
      rod(
        d,
        [0.045, tall / 2 + 0.03, -half - 0.09],
        [0.045, tall / 2 + 0.03, half + 0.09],
        0.018,
        7,
      );
      const n = 26;
      // A band between two heights, which may both change along the way
      const band = (
        o: number,
        low: (t: number) => number,
        high: (t: number) => number,
        tint: Vec3,
      ): void => {
        d.use('fabric', tint, 0.08, 0.05);
        d.grid(n, 1, false, (i, j, p) => {
          const t = i / n;
          const h = j ? high(t) : low(t);
          p.set([
            0.03 + o + 0.008 * Math.sin(t * 19),
            (h - 0.5) * tall,
            (1 - t * 2) * half,
            t * half * 2,
            h * tall,
          ]);
        });
      };
      const sky: readonly Vec3[] = [
        [0.93, 0.76, 0.62],
        [0.94, 0.84, 0.7],
        [0.86, 0.84, 0.8],
        [0.74, 0.8, 0.82],
      ];
      sky.forEach((tint, k) =>
        band(
          0,
          () => 0.55 + k * 0.1125,
          () => 0.6625 + k * 0.1125,
          tint,
        ),
      );
      matt(d, [0.96, 0.86, 0.56]);
      d.grid(20, 1, true, (i, j, p) => {
        const a = ((i % 20) / 20) * TAU;
        const r = j ? 0 : 0.105 * tall;
        p.set([0.0415, 0.26 * tall + Math.sin(a) * r, -half * 0.3 - Math.cos(a) * r, 0.5, 1.5]);
      });
      HILLS.forEach(([height, swing, shift, tints], k) => {
        const line = (t: number): number =>
          height + swing * Math.sin(t * 5.2 + shift) + swing * 0.4 * Math.sin(t * 11 + shift * 2);
        const next = HILLS[k + 1];
        const foot = next ? next[0] - next[1] * 1.5 : 0;
        const rows = 5;
        for (let row = 0; row < rows; row++) {
          const at =
            (q: number) =>
            (t: number): number =>
              foot + (line(t) - foot) * q;
          band(
            0.005 + k * 0.0035,
            at(1 - (row + 1) / rows),
            at(1 - row / rows),
            toned(tints[row % tints.length]!, rng.range(0.92, 1.08)),
          );
        }
      });
      // Fringe
      d.use('plaster', [0.88, 0.82, 0.68], 0.1, 0.3);
      const threads = Math.round(half * 34);
      for (let k = 0; k < threads; k++) {
        const b = (1 - ((k + 0.5) / threads) * 2) * half;
        const long = 0.07 + 0.012 * Math.sin(k * 2.7);
        d.quad(
          [0.034, -tall / 2 - long, b + 0.008],
          [0.034, -tall / 2 - long, b - 0.008],
          [0.034, -tall / 2, b - 0.006],
          [0.034, -tall / 2, b + 0.006],
        );
      }
    },
  };
}

/** Large pictures of single plants, pressed between two panes of glass. */
export function charts(
  x: number,
  y: number,
  z: number,
  turn: number,
  kinds: readonly number[],
  gap = 0.68,
): Piece {
  const [hw, hh] = [0.25, 0.37];
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      kinds.forEach((kind, k) => {
        const b = ((kinds.length - 1) / 2 - k) * gap;
        d.use('beam', [1.5, 1.4, 1.2], 0.08, k * 0.3);
        for (const way of [-1, 1]) {
          slab(d, 0.012, way * hh - 0.015, b, 0.012, way * hh + 0.015, hw + 0.015, 0, FLAT);
          slab(d, 0.012, -hh, b + way * hw, 0.012, hh, 0.015, 0, FLAT);
        }
        matt(d, [0.95, 0.92, 0.82]);
        d.quad(
          [0.006, -hh, b + hw],
          [0.006, -hh, b - hw],
          [0.006, hh, b - hw],
          [0.006, hh, b + hw],
        );
        pressed(d, rng, (u, v) => [0.0085, v - 0.01, b - u], hh * 1.62, kind);
      });
    },
  };
}

/** Boards full of notebooks: every plant of the canal, written down by hand, year after year. */
export function notebooks(
  x: number,
  z: number,
  turn: number,
  half: number,
  levels: readonly number[],
): Piece {
  const [low, high] = [levels[0]!, levels.at(-1)!];
  return {
    x,
    z,
    turn,
    more: [{ x: 0.1, z: 0, hx: 0.1, hz: half, bottom: low - 0.03, top: high + 0.25 }],
    draw(d, rng) {
      for (const [k, y] of levels.entries()) {
        d.use('beam', [0.62, 0.58, 0.5], 0.2, k * 0.3);
        slab(d, 0.1, y - 0.028, 0, 0.1, y, half, 0, { bevel: 0.006 });
        iron(d);
        for (const b of [-half + 0.2, half - 0.2])
          slab(d, 0.09, y - 0.045, b, 0.085, y - 0.028, 0.012, 0, FLAT);
        const [from, to] = k % 2 ? [-half + 0.36, half - 0.03] : [-half + 0.03, half - 0.34];
        bookRow(d, rng, 0.1, y, from, to, 0.21);
        const free = k % 2 ? -half + 0.18 : half - 0.17;
        if (k % 2) bottle(d.at(0.1, y, free, 0), GLASS[(k * 3 + 1) % 8]!, 0.22, k);
        else dryJar(d.at(0.1, y, free, 0), k ? 'rose' : 'meadowsweet', 0.065, 0.2, k);
      }
    },
  };
}

/** Rug of one long braid that goes round and round. */
export function braided(
  x: number,
  z: number,
  r: number,
  tints: readonly Vec3[],
  stretch = 1,
): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      const [rings, n] = [9, 40];
      for (let k = 0; k < rings; k++) {
        const [r0, r1] = [(r * k) / rings, (r * (k + 1)) / rings];
        const tint = toned(tints[k % tints.length]!, rng.range(0.92, 1.08));
        d.use('fabric', tint, 0.12, 0.05);
        d.grid(
          n,
          2,
          true,
          (i, j, p) => {
            const a = (-(i % n) / n) * TAU;
            const q = j === 0 ? r1 : j === 1 ? (r0 + r1) / 2 : r0;
            p.set([
              Math.cos(a) * q,
              0.005 + (j === 1 ? 0.008 : 0),
              Math.sin(a) * q * stretch,
              (i / n) * TAU * r1,
              q,
            ]);
          },
          // Three strands change places on their way around.
          (i, j) => toned(tint, j === 1 ? 1.12 : (i + k) % 2 ? 0.8 : 1),
        );
      }
    },
  };
}

/** Sheets and hoops with pressed plants, close together as in a museum that nobody tidied up. */
export function pressedWall(
  x: number,
  z: number,
  turn: number,
  half: number,
  [low, high]: readonly [number, number],
): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      const columns = Math.round((half * 2) / 0.36);
      let kind = 0;
      for (let k = 0; k < columns; k++) {
        const b = -half + ((k + 0.5) / columns) * half * 2;
        let y = high - rng.range(0, 0.1);
        while (y > low + 0.3) {
          kind++;
          if (kind % 4 === 1) {
            const r = rng.range(0.11, 0.145);
            hooped(d, rng, y - r, b + rng.range(-0.01, 0.01), r, kind);
            y -= r * 2 + 0.06;
            continue;
          }
          const [hw, hh] = [rng.range(0.12, 0.155), rng.range(0.16, 0.22)];
          const o = b + rng.range(-0.015, 0.015);
          const m = y - hh;
          if (kind % 3) {
            d.use('beam', toned(FADED[kind % 8]!, 1.8), 0.2, kind * 0.13);
            for (const way of [-1, 1]) {
              slab(
                d,
                0.01,
                m + way * hh - 0.012,
                o,
                0.01,
                m + way * hh + 0.012,
                hw + 0.012,
                0,
                FLAT,
              );
              slab(d, 0.01, m - hh, o + way * hw, 0.01, m + hh, 0.012, 0, FLAT);
            }
          } else {
            brass(d);
            orb(d, 0.008, m + hh - 0.015, o, 0.009, { sides: 5, rows: 3 });
          }
          matt(d, toned([0.93, 0.88, 0.74], rng.range(0.9, 1.04)));
          d.quad(
            [0.005, m - hh, o + hw],
            [0.005, m - hh, o - hw],
            [0.005, m + hh, o - hw],
            [0.005, m + hh, o + hw],
          );
          pressed(d, rng, (u, v) => [0.0065, m + v + hh * 0.08, o - u], hh * 1.5, kind * 5 + k);
          y -= hh * 2 + 0.055;
        }
      }
    },
  };
}
