import type { Random } from '../../random.ts';
import { rod, rope, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { lathe, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { basil, berries, crop, head, loam, morning, pipe, type Row, sign } from './farm-things.ts';
import { CREAM, flat, glaze, lie, matt } from './home-things.ts';

/** The fields of the farm at the market. They lie above each other and hang below the ceiling. */

export const TOMATO: Vec3 = [0.72, 0.17, 0.09];
export const LIME: Vec3 = [0.5, 0.68, 0.24];
export const ENAMEL: Vec3 = [0.9, 0.92, 0.88];

/** Two fields above each other, each with its own sun. People can walk around them. */
export function twoFields(
  x: number,
  z: number,
  turn: number,
  half: number,
  rows: readonly (readonly Row[])[],
): Piece {
  const deep = 0.46;
  const beds = [0.62, 1.52] as const;
  const top = 2.32;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep + 0.02, hz: half + 0.02, top },
    glow: { y: 1.25, power: 1.3 },
    draw(d, rng) {
      // Posts and rails of red steel
      matt(d, TOMATO);
      for (const b of [-half + 0.02, 0, half - 0.02])
        for (const a of [-1, 1]) slab(d, a * (deep - 0.02), 0, b, 0.024, top, 0.024, 0, flat);
      for (const b of [-half + 0.02, 0, half - 0.02])
        for (const y of [0.34, top - 0.05]) slab(d, 0, y, b, deep - 0.04, y + 0.04, 0.02, 0, flat);
      beds.forEach((y, level) => {
        glaze(d, ENAMEL);
        for (const a of [-1, 1])
          slab(d, a * (deep - 0.05), y - 0.2, 0, 0.012, y + 0.015, half - 0.05, 0, {
            bevel: 0.004,
          });
        for (const b of [-1, 1])
          slab(d, 0, y - 0.2, b * (half - 0.05), deep - 0.06, y + 0.015, 0.012, 0, flat);
        slab(d, 0, y - 0.21, 0, deep - 0.05, y - 0.19, half - 0.05, 0, flat);
        // Ridges, as in any field
        const list = rows[level]!;
        const wide = ((deep - 0.07) * 2) / list.length;
        loam(d);
        list.forEach((_, k) => {
          const a = -deep + 0.07 + k * wide;
          const [l, r] = [half - 0.065, a + wide];
          d.quad(
            [a, y - 0.045, -l],
            [a, y - 0.045, l],
            [a + wide / 2, y, l],
            [a + wide / 2, y, -l],
          );
          d.quad(
            [a + wide / 2, y, -l],
            [a + wide / 2, y, l],
            [r, y - 0.045, l],
            [r, y - 0.045, -l],
          );
        });
        list.forEach((kind, k) => {
          const a = -deep + 0.07 + (k + 0.5) * wide;
          const step = kind === 'green' || kind === 'red' ? 0.25 : kind === 'chard' ? 0.21 : 0.13;
          const count = Math.floor(((half - 0.14) * 2) / step);
          for (let i = 0; i <= count; i++) {
            const b = -half + 0.14 + (i / count) * (half - 0.14) * 2;
            crop(d.at(a + rng.range(-0.012, 0.012), y - 0.004, b, rng.range(0, TAU)), rng, kind);
          }
          if (Math.abs(a) > deep - 0.2)
            sign(d, a, y + 0.02, half - 0.09 - (k ? 0.1 : 0), 0, k ? CREAM : [0.12, 0.14, 0.13]);
        });
        // Its sun
        const lamp = level ? top - 0.04 : beds[1] - 0.215;
        for (const a of [-0.2, 0.2]) {
          glaze(d, ENAMEL);
          slab(d, a, lamp - 0.02, 0, 0.055, lamp, half - 0.09, 0, flat);
          morning(d);
          slab(d, a, lamp - 0.032, 0, 0.018, lamp - 0.02, half - 0.12, 0, flat);
        }
      });
      glaze(d, LIME);
      slab(d, 0, top - 0.02, 0, deep + 0.02, top + 0.02, half + 0.02, 0, { bevel: 0.008 });
      // Below: what the farmer needs every day
      wood(d, 0.5);
      for (const a of [-0.27, 0, 0.27])
        slab(d, a, 0.12, 0, 0.11, 0.14, half - 0.04, 0, { bevel: 0, shift: a });
    },
  };
}

/** Shelves at a wall, full of basil on its way from the first leaves to the plate. */
export function basilWall(x: number, z: number, turn: number, half: number): Piece {
  const deep = 0.5;
  const levels = [0.42, 1.0, 1.58] as const;
  const top = 2.16;
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top }],
    draw(d, rng) {
      const bays = Math.round((half * 2) / 0.95);
      matt(d, LIME);
      for (let k = 0; k <= bays; k++) {
        const b = -half + 0.02 + (k / bays) * (half * 2 - 0.04);
        for (const a of [0.03, deep - 0.02]) slab(d, a, 0, b, 0.018, top + 0.03, 0.018, 0, flat);
      }
      for (const [level, y] of [...levels, top].entries()) {
        glaze(d, ENAMEL);
        slab(d, deep / 2, y - 0.055, 0, deep / 2 - 0.004, y, half - 0.02, 0, { bevel: 0.004 });
        if (level) {
          morning(d);
          slab(d, deep * 0.62, y - 0.064, 0, 0.014, y - 0.055, half - 0.05, 0, flat);
        }
      }
      levels.forEach((y, level) => {
        for (let k = 0; k < bays; k++) {
          const wide = (half * 2) / bays;
          const middle = -half + (k + 0.5) * wide;
          loam(d);
          lie(d, deep / 2, y + 0.003, middle, deep / 2 - 0.05, wide / 2 - 0.05);
          // It gets older along the shelf and from board to board.
          const age = (level * bays + k) / (bays * 3 - 1);
          const [nx, nz] = age < 0.3 ? [3, 5] : age < 0.65 ? [3, 4] : [2, 4];
          const purple = k % 4 === 2;
          for (let i = 0; i < nx; i++)
            for (let j = 0; j < nz; j++) {
              const own = d.at(
                0.09 + ((i + 0.5) / nx) * (deep - 0.16) + rng.range(-0.012, 0.012),
                y + 0.003,
                middle - wide / 2 + 0.05 + ((j + 0.5) / nz) * (wide - 0.1),
                rng.range(0, TAU),
              );
              basil(
                own,
                rng,
                0.13 + age * 0.23,
                purple ? [0.26, 0.13, 0.2] : [0.27, 0.56, 0.13],
                age < 0.3 ? 1 : age < 0.65 ? 2 : 3,
              );
            }
          sign(d, deep + 0.004, y - 0.1, middle, 0, CREAM);
        }
      });
    },
  };
}

/** Pipes on a frame like a roof. Lettuce looks out of every hole. */
export function pipeRoof(x: number, z: number, turn: number, half: number): Piece {
  const rows = [
    [0.44, 0.42],
    [0.335, 0.8],
    [0.23, 1.18],
    [0.125, 1.56],
  ] as const;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.5, hz: half + 0.02, top: 1.72 },
    draw(d, rng) {
      matt(d, TOMATO);
      for (const b of [-half + 0.25, 0, half - 0.25]) {
        for (const s of [-1, 1]) rod(d, [s * 0.52, 0, b], [s * 0.05, 1.78, b], 0.02, 6);
        rod(d, [-0.4, 0.28, b], [0.4, 0.28, b], 0.012, 5);
      }
      slab(d, 0, 1.76, 0, 0.03, 1.8, half - 0.2, 0, flat);
      for (const s of [-1, 1])
        rows.forEach(([a, y], k) => {
          glaze(d, ENAMEL);
          rod(d, [s * a, y, -half], [s * a, y, half], 0.052, 9);
          // The water runs along one pipe and comes back along the next.
          const next = rows[k + 1];
          const end = (k % 2 ? -1 : 1) * (half - 0.04);
          if (next)
            pipe(
              d,
              [
                [s * a, y, end],
                [s * next[0], next[1], end],
              ],
              0.024,
              ENAMEL,
            );
          const count = Math.round((half * 2 - 0.2) / 0.27);
          for (let i = 0; i < count; i++) {
            const b = -half + 0.1 + ((i + 0.5) / count) * (half * 2 - 0.2);
            head(
              d.at(s * (a + 0.02), y + 0.044, b, rng.range(0, TAU)),
              rng,
              0.145 * rng.range(0.85, 1.1),
              (i + k * 2) % 5 < 2,
              6,
            );
          }
        });
    },
  };
}

/** A pipe below the ceiling with lettuce on it, and berries that hang down between the heads. */
export function skyBed(room: Room, x: number, z: number, half: number, y: number): Piece {
  return {
    x,
    z,
    turn: Math.PI / 2,
    large: true,
    draw(d, rng) {
      glaze(d, ENAMEL);
      rod(d, [0, y, -half], [0, y, half], 0.06, 10);
      brass(d);
      for (const b of [-half * 0.82, 0, half * 0.82]) {
        for (const s of [-1, 1]) rod(d, [s * 0.063, y, b], [s * 0.02, room.height, b], 0.005, 4);
      }
      const count = Math.round((half * 2) / 0.3);
      for (let i = 0; i < count; i++) {
        const b = -half + ((i + 0.5) / count) * half * 2;
        head(d.at(0, y + 0.045, b, i * 1.7), rng, 0.24, i % 3 === 1, 8);
        if (i % 2 === 0) berries(d.at(0, y + 0.04, b + 0.15, i), rng, rng.range(0.16, 0.3));
      }
    },
  };
}

/** Bar of light over a row of plants, on two cords. */
export function sunBar(
  room: Room,
  x: number,
  z: number,
  turn: number,
  half: number,
  y: number,
  power = 1.2,
): Piece {
  return {
    x,
    z,
    turn,
    glow: { y: y - 0.1, power },
    draw(d) {
      glaze(d, LIME);
      slab(d, 0, y, 0, 0.075, y + 0.035, half, 0, { bevel: 0.01 });
      morning(d);
      for (const a of [-0.035, 0.035]) slab(d, a, y - 0.012, 0, 0.012, y, half - 0.03, 0, flat);
      rope(d);
      for (const b of [-half * 0.75, half * 0.75])
        rod(d, [0, y + 0.03, b], [0, room.height, b], 0.004, 4);
    },
  };
}

/** Shallow steps full of sprouts, which need nearly no light. */
export function sproutSteps(
  x: number,
  z: number,
  turn: number,
  half: number,
  fill: (d: Draft, rng: Random, step: number, k: number) => void,
): Piece {
  const steps = [
    [0.74, 0.52],
    [0.45, 0.76],
    [0.16, 1.0],
  ] as const;
  return {
    x,
    z,
    turn,
    large: true,
    more: steps.map(([a, y]) => ({ x: a, z: 0, hx: 0.16, hz: half, top: y })),
    draw(d, rng) {
      steps.forEach(([a, y], step) => {
        wood(d, 0.2 + step * 0.25);
        slab(d, a, y - 0.03, 0, 0.16, y, half, 0, { bevel: 0.006 });
        for (const b of [-half + 0.05, 0, half - 0.05])
          slab(d, a, 0, b, 0.14, y - 0.03, 0.014, 0, flat);
        const count = Math.round((half * 2) / 0.5);
        for (let k = 0; k < count; k++)
          fill(d.at(a, y, -half + ((k + 0.5) / count) * half * 2, 0), rng, step, k);
      });
    },
  };
}

/** Hooks with aprons, a sun hat and the shears. */
export function apronHooks(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    draw(d) {
      wood(d, 0.4);
      slab(d, 0.015, 1.66, 0, 0.015, 1.74, 0.62, 0, { bevel: 0.005 });
      for (const [k, b] of [-0.42, 0, 0.42].entries()) {
        brass(d);
        rod(d, [0.03, 1.7, b], [0.09, 1.715, b], 0.008, 5);
        if (k === 2) {
          d.use('plaster', [0.82, 0.64, 0.34], 0.15, 0.4);
          lathe(
            d.at(0.05, 1.55, b, 0),
            0,
            0,
            [
              [0.19, 0],
              [0.18, 0.012],
              [0.09, 0.02],
              [0.075, 0.1],
              [0, 0.11],
            ],
            16,
            { plain: true },
          );
          continue;
        }
        const tint: Vec3 = k ? [0.86, 0.82, 0.7] : [0.2, 0.42, 0.3];
        d.sheet(
          8,
          4,
          0.012,
          (i, j, p) => {
            const u = i / 8 - 0.5;
            const t = j / 4;
            const wide = t > 0.8 ? 0.2 : 0.42;
            p.set([0.05 + 0.02 * Math.cos(u * 14), 0.72 + t * 0.93, b - u * wide, u, t]);
          },
          () => d.use('fabric', tint, 0.1, 0.05),
          () => d.use('fabric', [tint[0] * 0.8, tint[1] * 0.8, tint[2] * 0.8], 0.1, 0.05),
        );
        rope(d);
        d.tube(
          [
            [0.05, 1.65, b - 0.09],
            [0.085, 1.72, b],
            [0.05, 1.65, b + 0.09],
          ],
          0.005,
          4,
        );
      }
    },
  };
}
