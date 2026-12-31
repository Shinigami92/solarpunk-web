import { rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { bottle, dryJar, GLASS, still } from './herbs-stills.ts';
import { ash, LILAC, SAGE } from './herbs-terrace.ts';
import { board, gathered } from './herbs-things.ts';
import { copper, enamel, FLAT, matt, toned, turned, WARM } from './kitchen-things.ts';

/** Bench with the still. Baskets of lavender stand in front of it, and bottles wait to be filled. */
export function stillPlace(x: number, z: number, half: number): Piece {
  return {
    x,
    z,
    large: true,
    more: [
      { x: 0.42, z: 0.05, hx: 0.42, hz: half, top: 0.34 },
      { x: 0.42, z: -0.42, hx: 0.36, hz: 0.36, top: 1.7 },
      { x: 0.42, z: 0.48, hx: 0.28, hz: 0.28, top: 1.3 },
    ],
    glow: { x: 0.95, y: 0.62, z: -0.42, power: 0.9 },
    draw(d) {
      // A step of stone, as on the terraces
      d.use('limestone', [0.92, 0.86, 0.76], 0.15, 0.4);
      slab(d, 0.42, 0, 0.05, 0.42, 0.34, half, 0, { bevel: 0.02 });
      still(d.at(0.42, 0.34, -0.42, 0), 1.04);
      // The bowl in which oil and water part
      copper(d);
      turned(
        d,
        [0.74, 0.34, 0.48],
        [
          [0.06, 0],
          [0.11, 0.05],
          [0.115, 0.13],
          [0.105, 0.13],
          [0.09, 0.09],
        ],
        14,
      );
      enamel(d, [0.6, 0.72, 0.6]);
      turned(
        d,
        [0.74, 0.43, 0.48],
        [
          [0.095, 0],
          [0, 0.001],
        ],
        12,
      );
      for (let k = 0; k < 5; k++)
        bottle(
          d.at(0.2 + (k % 2) * 0.1, 0.34, half - 0.1 - k * 0.07, 0),
          GLASS[(k * 3) % 8]!,
          0.18 + (k % 3) * 0.03,
          k,
        );
    },
  };
}

/**
 * An organ for the nose: half a circle of steps with small bottles, in the order of the rainbow.
 * Whoever sits in the middle can reach all of them. It looks along x.
 */
export function scentOrgan(x: number, z: number, turn: number): Piece {
  const [r0, top] = [0.74, 0.74];
  const [from, to] = [Math.PI * 0.56, Math.PI * 1.44];
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: -0.93, z: 0, hx: 0.2, hz: 0.82, top: 1.3 },
      { x: -0.5, z: 0.92, hx: 0.36, hz: 0.18, top: 1.25 },
      { x: -0.5, z: -0.92, hx: 0.36, hz: 0.18, top: 1.25 },
    ],
    glow: { x: -0.3, y: 1.5, power: 1.3 },
    draw(d, rng) {
      const n = 18;
      const arc = (i: number): number => from + (i / n) * (to - from);
      const band = (r: number, y0: number, y1: number): void =>
        d.grid(n, 1, false, (i, j, p) => {
          // Seen from the middle
          const a = arc(i);
          p.set([Math.cos(a) * r, j ? y1 : y0, Math.sin(a) * r, i * 0.1, j ? y1 : y0]);
        });
      const flat = (ra: number, rb: number, y: number): void =>
        d.grid(n, 1, false, (i, j, p) => {
          const a = arc(i);
          const r = j ? rb : ra;
          p.set([Math.cos(a) * r, y, Math.sin(a) * r, i * 0.1, r]);
        });
      const levels = 4;
      const wide = 0.095;
      ash(d, 1, 0.3);
      // The desk, and the steps behind it
      flat(r0 - 0.24, r0, top);
      band(r0 - 0.24, top - 0.045, top);
      // Below the desk it is closed, with room for the knees.
      ash(d, 0.8, 0.5);
      band(r0 - 0.02, 0, top - 0.045);
      ash(d, 1, 0.3);
      for (let k = 0; k < levels; k++) {
        ash(d, 0.92 + (k % 2) * 0.1, k * 0.25);
        const y = top + (k + 1) * 0.125;
        band(r0 + k * wide, y - 0.125, y);
        flat(r0 + k * wide, r0 + (k + 1) * wide, y);
      }
      const outer = r0 + levels * wide;
      ash(d, 0.84, 0.6);
      d.grid(n, 1, false, (i, j, p) => {
        const a = arc(n - i);
        p.set([Math.cos(a) * outer, j ? top + levels * 0.125 : 0, Math.sin(a) * outer, i * 0.1, j]);
      });
      // Both ends are closed, one step after the other.
      for (const way of [-1, 1]) {
        const a = way > 0 ? to : from;
        const [c, sn] = [Math.cos(a), Math.sin(a)];
        const side = (ra: number, rb: number, y0: number, y1: number): void => {
          const [near, far] = way > 0 ? [ra, rb] : [rb, ra];
          d.quad(
            [c * near, y0, sn * near],
            [c * far, y0, sn * far],
            [c * far, y1, sn * far],
            [c * near, y1, sn * near],
          );
        };
        side(r0 - 0.24, r0, top - 0.045, top);
        for (let k = 0; k < levels; k++)
          side(r0 + k * wide - (k ? 0 : 0.02), r0 + (k + 1) * wide, 0, top + (k + 1) * 0.125);
      }
      const hues: readonly Vec3[] = [
        [0.62, 0.12, 0.14],
        [0.78, 0.3, 0.08],
        [0.86, 0.56, 0.12],
        [0.56, 0.6, 0.16],
        [0.2, 0.46, 0.22],
        [0.14, 0.46, 0.48],
        [0.18, 0.3, 0.6],
        [0.42, 0.22, 0.58],
        [0.62, 0.26, 0.42],
      ];
      for (let k = 0; k < levels; k++) {
        const r = r0 + (k + 0.5) * wide;
        const count = 12 + k;
        for (let i = 0; i < count; i++) {
          if (rng.chance(0.05)) continue;
          const t = (i + 0.5) / count;
          const a = from + 0.06 + t * (to - from - 0.12);
          const hue = hues[Math.floor(t * 8.99)]!;
          bottle(
            d.at(Math.cos(a) * r, top + (k + 1) * 0.125, Math.sin(a) * r, 0),
            toned(hue, 0.75 + k * 0.2),
            0.11,
            2,
            { sides: 7 },
          );
        }
      }
      // Strips of paper to smell at, and what somebody just mixes
      const y = top + 0.001;
      bottle(d.at(-0.6, y, 0.16, 0), [0.3, 0.58, 0.5], 0.12, 3, { sides: 8 });
      matt(d, WARM);
      for (let k = 0; k < 7; k++) {
        const a = (k - 3) * 0.16;
        d.quad(
          [-0.58, y + 0.05, -0.16],
          [-0.58 + 0.004, y + 0.05, -0.15],
          [-0.55 + Math.sin(a) * 0.02, y + 0.17, -0.155 + Math.sin(a) * 0.12 + 0.005],
          [-0.55 + Math.sin(a) * 0.02, y + 0.17, -0.155 + Math.sin(a) * 0.12 - 0.005],
        );
      }
      enamel(d, SAGE);
      turned(
        d,
        [-0.58, y, -0.155],
        [
          [0.025, 0],
          [0.028, 0.06],
          [0.022, 0.06],
          [0, 0.02],
        ],
        9,
      );
      brass(d);
      turned(
        d,
        [-0.62, y, 0],
        [
          [0.04, 0],
          [0.05, 0.006],
          [0.04, 0.008],
          [0, 0.004],
        ],
        12,
      );
    },
  };
}

/** Three boards of glass and brass in front of a window, for bottles in all tones. */
export function windowBottles(
  x: number,
  z: number,
  half: number,
  levels: readonly number[],
  tints: readonly Vec3[],
  light = 0.035,
): Piece {
  const lowest = levels[0]!;
  const highest = levels.at(-1)!;
  return {
    x,
    z,
    solid: { hx: 0.09, hz: half, bottom: lowest - 0.05, top: highest + 0.3 },
    draw(d, rng) {
      for (const [j, y] of levels.entries()) {
        wood(d, 0.3 + j * 0.2);
        slab(d, 0, y - 0.022, 0, 0.08, y, half, 0, FLAT);
        const count = Math.floor((half * 2 - 0.06) / 0.155);
        for (let k = 0; k < count; k++) {
          if (rng.chance(0.12)) continue;
          const tall = rng.range(0.16, 0.29) * (j === levels.length - 1 ? 1.05 : 0.95);
          const b = -half + 0.03 + ((k + 0.5) / count) * (half * 2 - 0.06);
          bottle(
            d.at(rng.range(-0.015, 0.015), y, b, 0),
            tints[(k * 3 + j * 2) % tints.length]!,
            tall,
            k + j,
            { light, sides: 8 },
          );
        }
      }
      brass(d);
      for (const b of [-half + 0.05, half - 0.05])
        rod(d, [0, lowest - 0.02, b], [0, 3, b], 0.007, 5);
    },
  };
}

/** Hooks beside the door with baskets, a hat for the sun and shears. */
export function pickerHooks(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      ash(d, 1, 0.3);
      slab(d, 0.014, 1.66, 0, 0.014, 1.75, half, 0, { bevel: 0.005 });
      for (let k = 0; k < 3; k++) {
        const b = ((k + 0.5) / 3 - 0.5) * 2 * half;
        brass(d);
        d.tube(
          curve(
            [
              [0.02, 1.7, b],
              [0.07, 1.68, b],
              [0.09, 1.72, b],
            ],
            4,
          ),
          0.006,
          5,
        );
        if (k === 1) {
          // Hat of straw: crown and a wide rim
          const hat = d.at(0.05, 1.6, b, 0);
          matt(hat, [0.86, 0.7, 0.4]);
          hat.grid(16, 4, true, (i, j, p) => {
            const a = ((i % 16) / 16) * TAU;
            const [r, o] = (
              [
                [0.2, 0.02],
                [0.105, 0.012],
                [0.1, 0.07],
                [0.08, 0.1],
                [0, 0.106],
              ] as const
            )[j]!;
            p.set([o, Math.sin(a) * r, -Math.cos(a) * r, i * 0.05, r]);
          });
          d.use('fabric', LILAC, 0.1, 0.05);
          hat.grid(16, 1, true, (i, j, p) => {
            const a = ((i % 16) / 16) * TAU;
            const r = 0.108 - j * 0.004;
            p.set([0.014 + j * 0.022, Math.sin(a) * r, -Math.cos(a) * r, i * 0.05, r]);
          });
          continue;
        }
        gathered(d.at(0.13, 1.68 - 0.36, b, Math.PI / 2), rng, 0.13, k ? 'balm' : 'lavender', 3);
      }
      board(d, 1, half, 0.2, 0.6);
      for (let k = 0; k < 4; k++)
        dryJar(
          d.at(0.1, 1, ((k + 0.5) / 4 - 0.5) * 2 * (half - 0.05), 0),
          (['rose', 'sage', 'marigold', 'balm'] as const)[k]!,
          0.06,
          0.19,
          k,
        );
    },
  };
}
