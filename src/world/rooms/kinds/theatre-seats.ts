import { rod, slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { lathe } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { dog } from './theatre-beasts.ts';
import { cloth, times } from './theatre-heads.ts';
import { posed } from './workshop-things.ts';

/** Seats of a theatre. The smallest sit in front and the tallest at the back. */

export const SEAT = 0.45;

const board = (d: Draft, seed: number, light = 1): void =>
  void d.use('beam', [1.02, 0.8, 0.58], 0.2, seed % 1, light);

/** Straight bench with a back. It looks along x, and may stand on a step of the floor. */
export function pew(
  x: number,
  z: number,
  turn: number,
  half: number,
  { level = 0, back = true, tint }: { level?: number; back?: boolean; tint: Vec3 },
): Piece {
  const deep = 0.5;
  const top = level + SEAT;
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      ...(level ? [{ x: 0, z: 0, hx: deep, hz: half + 0.04, top: level, walkable: true }] : []),
      { x: -0.12, z: 0, hx: 0.21, hz: half, top, walkable: true },
      ...(back ? [{ x: -0.35, z: 0, hx: 0.05, hz: half, top: level + 0.92 }] : []),
    ],
    draw(d, rng) {
      if (level) {
        for (let k = 0; k < 4; k++) {
          board(d, k * 0.3 + level);
          slab(d, -deep + 0.125 + k * 0.25, level - 0.03, 0, 0.122, level, half + 0.04, 0, {
            bevel: 0.004,
            shift: k,
          });
        }
        board(d, 0.7, 0.8);
        d.block(0, 0, 0, deep - 0.02, level - 0.03, half + 0.02);
      }
      for (let k = 0; k < 3; k++) {
        board(d, k * 0.37 + level);
        slab(d, -0.26 + k * 0.14, top - 0.04, 0, 0.066, top - 0.005, half, 0, {
          bevel: 0.008,
          shift: k,
        });
      }
      board(d, 0.55, 0.85);
      const stands = Math.max(2, Math.round(half * 1.6));
      for (let k = 0; k <= stands; k++) {
        const b = -half + 0.08 + (k / stands) * (half * 2 - 0.16);
        slab(d, -0.12, level, b, 0.19, top - 0.04, 0.02, 0, { bevel: 0.004 });
        if (back) slab(d, -0.35, top - 0.1, b, 0.018, level + 0.86, 0.03, 0, { bevel: 0.004 });
      }
      if (back)
        for (const y of [0.6, 0.75]) {
          board(d, y);
          slab(d, -0.33, level + y, 0, 0.012, level + y + 0.12, half, 0, { bevel: 0.006 });
        }
      // Cushions, one for each guest, a bit out of line
      const seats = Math.round((half * 2) / 0.62);
      for (let k = 0; k < seats; k++) {
        const b = -half + ((k + 0.5) / seats) * half * 2;
        cloth(d, times(tint, k % 2 ? 0.8 : 1.1), k % 3 === 1);
        slab(d, -0.12, top - 0.004, b, 0.19, top + 0.035, 0.25, rng.range(-0.06, 0.06), {
          bevel: 0.016,
        });
      }
    },
  };
}

/** One part of a ring, for benches and steps that bend around the stage. Angles run from x to z. */
function sector(
  d: Draft,
  [r0, r1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  [a0, a1]: readonly [number, number],
  n: number,
): void {
  const at = (r: number, y: number, k: number): Vec3 => {
    const a = a0 + ((a1 - a0) * k) / n;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  for (let k = 0; k < n; k++) {
    d.quad(at(r0, y1, k), at(r0, y1, k + 1), at(r1, y1, k + 1), at(r1, y1, k));
    d.quad(at(r1, y0, k + 1), at(r1, y0, k), at(r1, y1, k), at(r1, y1, k + 1));
    d.quad(at(r0, y0, k), at(r0, y0, k + 1), at(r0, y1, k + 1), at(r0, y1, k));
  }
  d.quad(at(r0, y0, 0), at(r0, y1, 0), at(r1, y1, 0), at(r1, y0, 0));
  d.quad(at(r1, y0, n), at(r1, y1, n), at(r0, y1, n), at(r0, y0, n));
}

/** Bench that bends around the stage. Its middle lies at x and z, and it opens along `turn`. */
export function arcBench(
  x: number,
  z: number,
  r: number,
  [a0, a1]: readonly [number, number],
  { level = 0, back = true, tint }: { level?: number; back?: boolean; tint: readonly Vec3[] },
): Piece {
  const top = level + SEAT;
  const parts = Math.max(2, Math.round(((a1 - a0) * r) / 0.7));
  const around = (from: number, to: number, high: number, bottom?: number, walkable = true) =>
    Array.from({ length: parts }, (_, k) => {
      const a = a0 + ((k + 0.5) / parts) * (a1 - a0);
      const m = (from + to) / 2;
      return {
        x: Math.cos(a) * m,
        z: Math.sin(a) * m,
        turn: a,
        hx: (to - from) / 2,
        hz: (to * (a1 - a0)) / parts / 2,
        top: high,
        bottom,
        walkable,
      };
    });
  return {
    x,
    z,
    large: true,
    more: [
      ...(level ? around(r - 0.55, r + 0.42, level) : []),
      ...around(r - 0.12, r + 0.28, top),
      ...(back ? around(r + 0.29, r + 0.37, level + 0.92, undefined, false) : []),
    ],
    draw(d, rng) {
      const n = Math.max(6, Math.round((a1 - a0) * r * 3));
      const edge = 0.03 / r;
      if (level) {
        board(d, 0.4 + level, 0.8);
        sector(d, [r - 0.54, r + 0.41], [0, level - 0.03], [a0, a1], n);
        for (let k = 0; k < 4; k++) {
          board(d, k * 0.31 + level);
          const w = 0.97 / 4;
          sector(
            d,
            [r - 0.55 + k * w, r - 0.555 + (k + 1) * w],
            [level - 0.03, level],
            [a0 - edge / 2, a1 + edge / 2],
            n,
          );
        }
      }
      for (let k = 0; k < 3; k++) {
        board(d, k * 0.37 + level);
        sector(
          d,
          [r - 0.12 + k * 0.135, r + 0.005 + k * 0.135],
          [top - 0.04, top - 0.005],
          [a0 + edge, a1 - edge],
          n,
        );
      }
      if (back)
        for (const y of [0.62, 0.77]) {
          board(d, y + level);
          sector(
            d,
            [r + 0.31, r + 0.335],
            [level + y, level + y + 0.12],
            [a0 + edge, a1 - edge],
            n,
          );
        }
      const stands = Math.max(2, Math.round((a1 - a0) * r * 0.9));
      for (let k = 0; k <= stands; k++) {
        const a = a0 + 0.1 / r + (k / stands) * (a1 - a0 - 0.2 / r);
        const own = d.at(Math.cos(a) * r, 0, Math.sin(a) * r, a);
        board(own, 0.5, 0.85);
        slab(own, 0.08, level, 0, 0.18, top - 0.04, 0.02, 0, { bevel: 0 });
        if (back) slab(own, 0.35, top - 0.1, 0, 0.016, level + 0.86, 0.03, 0, { bevel: 0 });
      }
      const seats = Math.round(((a1 - a0) * r) / 0.62);
      for (let k = 0; k < seats; k++) {
        const a = a0 + ((k + 0.5) / seats) * (a1 - a0) + rng.range(-0.02, 0.02) / r;
        cloth(d, tint[k % tint.length]!, k % 3 === 0);
        slab(
          d,
          Math.cos(a) * (r + 0.08),
          top - 0.004,
          Math.sin(a) * (r + 0.08),
          0.18,
          top + 0.035,
          0.24,
          a,
          { bevel: 0.016 },
        );
      }
    },
  };
}

/** Cushions on the floor for the smallest, each in its own place. */
export function floorSeats(
  x: number,
  z: number,
  spots: readonly (readonly [x: number, z: number])[],
  tints: readonly Vec3[],
): Piece {
  return {
    x,
    z,
    more: spots.map(([a, b]) => ({ x: a, z: b, hx: 0.21, hz: 0.21, top: 0.15, walkable: true })),
    draw(d) {
      spots.forEach(([a, b], k) => {
        cloth(d, tints[k % tints.length]!, k % 2 === 0);
        lathe(
          d,
          a,
          b,
          [
            [0.17, 0.002],
            [0.235, 0.04],
            [0.235, 0.09],
            [0.17, 0.135],
            [0.03, 0.142],
            [0, 0.128],
          ],
          14,
          { plain: true },
        );
      });
    },
  };
}

/** Small armchair on which the dog lies. Whoever cries gets to hold it. */
export function dogChair(x: number, z: number, turn: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.27, hz: 0.29, top: 0.7 },
    draw(d) {
      wood(d, 0.3);
      for (const a of [-0.2, 0.17])
        for (const s of [-1, 1]) rod(d, [a, 0, s * 0.21], [a, 0.14, s * 0.21], 0.022, 7);
      cloth(d, tint);
      slab(d, 0.02, 0.1, 0, 0.23, 0.3, 0.27, 0, { bevel: 0.04 });
      slab(d, -0.21, 0.1, 0, 0.07, 0.72, 0.27, 0, { bevel: 0.05 });
      for (const s of [-1, 1]) slab(d, 0.02, 0.1, s * 0.25, 0.22, 0.45, 0.05, 0, { bevel: 0.035 });
      cloth(d, times(tint, 1.35), true);
      slab(d, 0.04, 0.3, 0, 0.17, 0.36, 0.19, 0, { bevel: 0.025 });
      posed(
        d,
        [0.02, 0.36, 0],
        [Math.cos(0.18), Math.sin(0.18), 0],
        [-Math.sin(0.18), Math.cos(0.18), 0],
        (own) => dog(own, {}),
        0.5,
      );
    },
  };
}
