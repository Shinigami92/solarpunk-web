import type { Random } from '../../random.ts';
import { bookRow } from '../../street/goods.ts';
import { iron, orb, rod, rope, slab, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { ACCENTS } from '../../street/small.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { leaningCushion, patches, patchwork, puff } from './home-cloth.ts';
import {
  cloth,
  CORAL,
  CREAM,
  flat,
  glaze,
  LEAF,
  matt,
  mix,
  onWallRound,
  panel,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { herb } from './seeds-crops.ts';
import { aloe, clay, fern, monstera, pearls, trailing } from './seeds-plants.ts';
import { hanging, INK, scribble, sheet } from './study-paper.ts';
import { posed, UP } from './workshop-things.ts';

/** Things for the ground floor of a tower, where all the neighbours meet. */

/** One seat of the long sofa. */
export const SEAT = 0.66;

/**
 * Sofa with a corner. One wing runs along the wall behind x = 0, from the corner at z = 0 to
 * negative z, and the other one along the wall at z = 0 towards the room.
 */
export function longSofa(
  x: number,
  z: number,
  [first, second]: readonly [number, number],
  tint: Vec3,
  cushions: readonly Vec3[],
): Piece {
  const deep = 0.92;
  const [a, b] = [deep + first * SEAT, deep + second * SEAT];
  return {
    x,
    z,
    large: true,
    more: [
      { x: deep / 2, z: -a / 2, hx: deep / 2, hz: a / 2, top: 0.45, walkable: true },
      {
        x: (deep + b) / 2,
        z: -deep / 2,
        hx: (b - deep) / 2,
        hz: deep / 2,
        top: 0.45,
        walkable: true,
      },
      { x: 0.12, z: -a / 2, hx: 0.12, hz: a / 2, top: 0.84 },
      { x: b / 2, z: -0.12, hx: b / 2, hz: 0.12, top: 0.84 },
    ],
    draw(d, rng) {
      const dark = shade(tint, 0.8);
      wood(d, 0.4);
      slab(d, deep / 2, 0, -a / 2, deep / 2 - 0.08, 0.1, a / 2 - 0.05, 0, flat);
      slab(d, (deep + b) / 2, 0, -deep / 2, (b - deep) / 2 - 0.05, 0.1, deep / 2 - 0.08, 0, flat);
      cloth(d, dark);
      slab(d, deep / 2, 0.1, -a / 2, deep / 2, 0.3, a / 2, 0, { bevel: 0.03 });
      slab(d, (deep + b) / 2 - 0.03, 0.1, -deep / 2, (b - deep) / 2 + 0.03, 0.3, deep / 2, 0, {
        bevel: 0.03,
      });
      // Seats. The corner belongs to whoever comes first.
      const seat = (u: number, w: number, hu: number, hw: number): void =>
        puff(d, [u, 0.37, w], [0, 0, 1], [1, 0, 0], [hw - 0.004, hu, 0.09], tint, false, 0.2);
      seat(deep / 2 + 0.06, -deep / 2 - 0.06, deep / 2 - 0.06, deep / 2 - 0.06);
      const [c, s] = [Math.cos(0.18), Math.sin(0.18)];
      const h = SEAT / 2 - 0.004;
      for (let k = 0; k < first; k++) {
        const w = -deep - (k + 0.5) * SEAT;
        seat(deep / 2 + 0.1, w, deep / 2 - 0.1, SEAT / 2);
        puff(d, [0.17, 0.63, w], [-s, c, 0], [0, 0, 1], [0.25, h, 0.1], tint, false, 0.3);
      }
      for (let k = 0; k < second; k++) {
        const u = deep + (k + 0.5) * SEAT;
        seat(u, -deep / 2 - 0.1, SEAT / 2, deep / 2 - 0.1);
        puff(d, [u, 0.63, -0.17], [0, c, s], [1, 0, 0], [0.25, h, 0.1], tint, false, 0.3);
      }
      puff(
        d,
        [0.17, 0.63, -deep / 2 - 0.04],
        [-s, c, 0],
        [0, 0, 1],
        [0.25, deep / 2 - 0.05, 0.1],
        tint,
        false,
        0.3,
      );
      puff(
        d,
        [deep / 2 + 0.1, 0.63, -0.17],
        [0, c, s],
        [1, 0, 0],
        [0.25, deep / 2 - 0.1, 0.1],
        tint,
        false,
        0.3,
      );
      // Arms at both ends
      puff(
        d,
        [deep / 2, 0.38, -a - 0.07],
        [1, 0, 0],
        [0, 1, 0],
        [deep / 2, 0.21, 0.075],
        dark,
        false,
        0.35,
      );
      puff(
        d,
        [b + 0.07, 0.38, -deep / 2],
        [0, 0, 1],
        [0, 1, 0],
        [deep / 2, 0.21, 0.075],
        dark,
        false,
        0.35,
      );
      cushions.forEach((color, k) => {
        const along = ((k + 0.35) / cushions.length) * (first + second + 1.4);
        const own = along < first + 0.7;
        const at = own
          ? d.at(0.4, 0.45, -a + 0.3 + along * SEAT * 1.0, 0)
          : d.at(deep + (along - first - 0.7) * SEAT, 0.45, -0.4, -Math.PI / 2);
        leaningCushion(at, 0, 0, 0, rng.range(0.17, 0.22), color, {
          lean: rng.range(0.25, 0.45),
          tilt: rng.range(-0.5, 0.5),
          turn: rng.range(-0.3, 0.3),
          striped: k % 3 === 1,
        });
      });
      patchwork(
        d.at(0.46, 0, -a + 0.75, 0),
        [
          [0.46, 0.16],
          [0.46, 0.44],
          [0.1, 0.475],
          [-0.16, 0.5],
          [-0.23, 0.84],
          [-0.36, 0.9],
          [-0.4, 0.7],
        ],
        0.42,
        [5, 10],
        patches([CORAL, SUN, TEAL, CREAM, PLUM]),
      );
    },
  };
}

const LAYERS: readonly Vec3[] = [
  [0.92, 0.6, 0.18],
  [0.16, 0.42, 0.44],
  [0.88, 0.42, 0.34],
  [0.86, 0.84, 0.7],
  [0.36, 0.5, 0.26],
  [0.5, 0.26, 0.42],
  [0.3, 0.5, 0.68],
  [0.72, 0.3, 0.16],
];

/**
 * A wall that has been painted again and again. Where somebody has scraped it, every colour shows
 * up as a ring, like the years of a tree.
 */
export function layeredWall(x: number, z: number, half: number): Piece {
  return {
    x,
    z,
    large: true,
    draw(d, rng) {
      const n = 28;
      const outline = (
        a: number,
        b: number,
        r: number,
        wide: number,
        seed: number,
        out: number,
      ): Vec3[] =>
        Array.from({ length: n }, (_, k) => {
          const q = (k / n) * TAU;
          const wobble =
            1 +
            0.1 * Math.sin(q * 3 + seed) +
            0.05 * Math.sin(q * 5 + seed * 2.3) +
            0.025 * Math.sin(q * 11 + seed * 3.1);
          return [out, b + Math.sin(q) * r * wobble, -a - Math.cos(q) * r * wide * wobble];
        });
      const spots: readonly (readonly [
        a: number,
        b: number,
        r: number,
        wide: number,
        rings: number,
      ])[] = [
        [0, 1.66, 0.74, 1.3, 8],
        [-1.72, 2.02, 0.42, 1.1, 6],
        [1.62, 1.32, 0.38, 1.3, 5],
        [1.78, 2.28, 0.34, 0.9, 7],
        [-1.62, 1.16, 0.26, 1.5, 4],
        [0.98, 2.55, 0.15, 1.5, 3],
        [-2.62, 1.52, 0.32, 0.8, 7],
        [2.62, 1.74, 0.24, 1.1, 5],
        [-2.5, 2.44, 0.16, 1.4, 3],
      ];
      for (const [n0, [a, b, r, wide, rings]] of spots.entries())
        for (let k = 0; k < rings; k++) {
          matt(d, shade(LAYERS[(k + n0 * 3) % LAYERS.length]!, rng.range(0.92, 1.05)));
          const q = r * (1 - k / rings) ** 0.85;
          face(
            d,
            outline(a + 0.02 * k, b - 0.012 * k, q, wide, n0 * 1.7 + k * 0.12, 0.0035 + k * 0.0009),
            1,
            0,
            0,
          );
        }
      // Years beside the rings, written with a pencil
      matt(d, INK);
      strokes(
        d,
        hanging(0.006, 0, 0),
        [
          ...scribble(rng, 0.92, 1.72, 0.2, 0.035),
          ...scribble(rng, -0.98, 1.5, 0.2, 0.035),
          ...scribble(rng, 1.12, 1.78, 0.18, 0.03),
        ],
        0.0024,
      );
      // The scraper hangs beside it. Go on, try it.
      brass(d);
      orb(d, 0.012, 1.5, half, 0.012, { sides: 6, rows: 4 });
      wood(d, 0.5);
      rod(d, [0.02, 1.48, half], [0.02, 1.36, half], 0.014, 7);
      glaze(d, [0.6, 0.62, 0.64]);
      face(
        d,
        [
          [0.02, 1.36, half - 0.015],
          [0.02, 1.36, half + 0.015],
          [0.02, 1.29, half + 0.04],
          [0.02, 1.29, half - 0.04],
        ],
        1,
        0,
        0,
      );
    },
  };
}

/** Board by the door: who needs something writes it down, and who has it puts it on the shelf below. */
export function lendingList(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0.17, z: 0, hx: 0.17, hz: 0.48, top: 0.84 }],
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0.014, 1.02, 0, 0.014, 2.06, 0.46, 0, { bevel: 0.006 });
      sheet(d, hanging(0.029, 1.52, 0.02), 0.74, 0.94, [0.97, 0.94, 0.84]);
      const board = hanging(0.031, 1.52, 0.02);
      matt(d, CORAL);
      strokes(d, board, scribble(rng, -0.3, 0.37, 0.34, 0.07), 0.007);
      for (let k = 0; k < 10; k++) {
        const y = 0.27 - k * 0.07;
        matt(d, [0.72, 0.7, 0.62]);
        strokes(
          d,
          board,
          [
            [
              [-0.34, y - 0.018],
              [0.34, y - 0.018],
            ],
          ],
          0.001,
        );
        matt(d, rng.pick<Vec3>([INK, [0.1, 0.24, 0.5], [0.16, 0.34, 0.2], [0.5, 0.14, 0.12]]));
        strokes(d, board, scribble(rng, -0.33, y, rng.range(0.2, 0.38), 0.032), 0.0026);
        // Somebody has it already.
        if (k < 7)
          strokes(
            d,
            board,
            [
              [
                [0.22, y],
                [0.245, y - 0.014],
                [0.3, y + 0.03],
              ],
            ],
            0.0035,
          );
      }
      for (const [a, b, tint] of [
        [-0.24, -0.4, SUN],
        [0.26, 0.4, SKY],
        [0.24, -0.34, CORAL],
      ] as const)
        sheet(
          d,
          hanging(0.034, 1.52 + b, -a, rng.range(-0.12, 0.12)),
          0.12,
          0.12,
          mix(tint, CREAM, 0.4),
        );
      // Pencils on strings, because they walk away otherwise
      for (const [k, b] of [-0.42, 0.42].entries()) {
        rope(d);
        d.tube(
          [
            [0.03, 1.98, b],
            [0.036, 1.5, b * 1.02],
            [0.036, 1.3 - k * 0.1, b],
          ],
          0.002,
          3,
        );
        matt(d, k ? TEAL : SUN);
        rod(d, [0.036, 1.3 - k * 0.1, b], [0.036, 1.16 - k * 0.1, b], 0.005, 5);
      }
      // Things that wait for somebody
      matt(d, [0.2, 0.4, 0.42]);
      for (const y of [0.1, 0.48, 0.82])
        slab(d, 0.17, y - 0.02, 0, 0.17, y, 0.48, 0, { bevel: 0.004 });
      for (const b of [-0.47, 0.47]) slab(d, 0.17, 0, b, 0.17, 0.82, 0.012, 0, flat);
      d.out.detail(() => {
        drill(d.at(0.17, 0.82, -0.26, 0.5));
        glaze(d, CORAL);
        turned(
          d,
          0.17,
          0.82,
          0.05,
          [
            [0.12, 0],
            [0.13, 0.06],
            [0.125, 0.06],
            [0.11, 0.012],
            [0.035, 0.012],
            [0.03, 0.07],
            [0, 0.07],
          ],
          16,
        );
        matt(d, [0.9, 0.7, 0.2]);
        slab(d, 0.17, 0.82, 0.34, 0.08, 0.98, 0.1, 0.2, { bevel: 0.006 });
        cloth(d, TEAL);
        turned(
          d,
          0.17,
          0.48,
          -0.28,
          [
            [0.1, 0],
            [0.12, 0.1],
            [0.09, 0.2],
            [0, 0.23],
          ],
          12,
        );
        for (let k = 0; k < 5; k++) {
          matt(d, ACCENTS[k % ACCENTS.length] as Vec3);
          slab(d, 0.17, 0.48, 0.02 + k * 0.036, 0.09, 0.7 + (k % 3) * 0.02, 0.015, 0, flat);
        }
        rope(d);
        for (let k = 0; k < 4; k++)
          d.tube(
            Array.from({ length: 13 }, (_, i): Vec3 => [
              0.17 + Math.cos((i / 12) * TAU) * 0.1,
              0.495 + k * 0.018,
              0.34 + Math.sin((i / 12) * TAU) * 0.1,
            ]),
            0.01,
            4,
          );
        for (const [b, tint] of [
          [-0.24, SUN],
          [0.22, PLUM],
        ] as const) {
          matt(d, shade(tint, 0.85));
          slab(d, 0.18, 0.1, b, 0.13, 0.32, 0.18, 0, { bevel: 0.01 });
          matt(d, CREAM);
          panel(d, 0.3105, 0.2, 0.26, b + 0.07, b - 0.07);
        }
      });
    },
  };
}

function drill(d: Draft): void {
  matt(d, SUN);
  rod(d, [-0.1, 0.17, 0], [0.08, 0.17, 0], 0.034, 10);
  posed(d, [-0.05, 0.02, 0], [0.98, 0.2, 0], UP, (o) =>
    slab(o, 0, 0, 0, 0.025, 0.14, 0.02, 0, { bevel: 0.006 }),
  );
  matt(d, [0.12, 0.12, 0.13]);
  slab(d, -0.06, 0, 0, 0.05, 0.035, 0.03, 0, { bevel: 0.006 });
  rod(d, [0.08, 0.17, 0], [0.12, 0.17, 0], 0.018, 8);
  glaze(d, [0.6, 0.62, 0.64]);
  rod(d, [0.12, 0.17, 0], [0.21, 0.17, 0], 0.005, 5);
}

/** Speaking tubes to the neighbours above. Whoever cooks too much calls up. */
export function speakingTubes(
  x: number,
  z: number,
  turn: number,
  height: number,
  count = 5,
): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0.012, 1.22, 0, 0.012, 1.62, count * 0.09 + 0.05, 0, { bevel: 0.005 });
      for (let k = 0; k < count; k++) {
        const b = (k - (count - 1) / 2) * 0.18;
        const y = 1.46 + (k % 2) * 0.05;
        brass(d);
        d.tube(
          [
            [0.1, y, b],
            [0.05, y + 0.02, b],
            [0.035, y + 0.1, b],
            [0.035, 2.2, b],
            [0.035, height, b],
          ],
          0.011,
          6,
        );
        posed(d, [0.09, y, b], [0, -1, 0], [1, 0, 0], (o) =>
          turned(
            o,
            0,
            0,
            0,
            [
              [0.012, 0],
              [0.024, 0.03],
              [0.05, 0.05],
              [0.046, 0.05],
              [0.018, 0.02],
              [0, 0.015],
            ],
            12,
          ),
        );
        glaze(d, ACCENTS[k % ACCENTS.length] as Vec3);
        onWallRound(
          d,
          0.024,
          1.34 + (k % 2) * 0.03,
          b,
          [
            [0.03, 0],
            [0.03, 0.006],
            [0, 0.006],
          ],
          12,
        );
        matt(d, INK);
        strokes(
          d,
          hanging(0.031, 1.34 + (k % 2) * 0.03, b),
          scribble(rng, -0.012, 0, 0.024, 0.02),
          0.002,
        );
      }
    },
  };
}

/** The same street twice, in two frames: a car park in grey, and today with a garden on every roof. */
export function thenAndNow(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      const [w, h] = [0.46, 0.31];
      for (const [k, side] of [1, -1].entries()) {
        const b = side * (w + 0.06);
        wood(d, 0.2 + k * 0.4);
        slab(d, 0.014, -h, b, 0.014, h, w, 0, { bevel: 0.006 });
        matt(d, [0.93, 0.9, 0.82]);
        panel(d, 0.0286, -h + 0.025, h - 0.025, b + w - 0.025, b - w + 0.025);
        const [iw, ih] = [w - 0.065, h - 0.065];
        const put = (
          tint: Vec3,
          a0: number,
          a1: number,
          y0: number,
          y1: number,
          lift: number,
        ): void => {
          matt(d, tint);
          panel(d, 0.029 + lift * 0.0004, y0 * ih, y1 * ih, b - a0 * iw, b - a1 * iw);
        };
        const now = k === 1;
        put(now ? mix(SKY, CREAM, 0.35) : [0.62, 0.61, 0.58], -1, 1, -1, 1, 0);
        const heights = [0.1, 0.42, 0.2, 0.55, 0.3];
        heights.forEach((top, i) => {
          const [a0, a1] = [-1 + i * 0.4, -1 + (i + 1) * 0.4 - 0.03];
          put(
            now
              ? (
                  [
                    [0.9, 0.72, 0.5],
                    [0.86, 0.5, 0.38],
                    CREAM,
                    [0.86, 0.76, 0.5],
                    [0.62, 0.72, 0.7],
                  ] as const
                )[i]!
              : shade([0.42, 0.42, 0.41], 0.8 + (i % 3) * 0.15),
            a0,
            a1,
            -0.45,
            top,
            1,
          );
          for (let r = 0; r < 3; r++)
            for (let q = 0; q < 3; q++)
              if (-0.32 + r * 0.24 < top - 0.12)
                put(
                  now ? [0.98, 0.86, 0.5] : [0.26, 0.27, 0.28],
                  a0 + 0.06 + q * 0.1,
                  a0 + 0.12 + q * 0.1,
                  -0.34 + r * 0.24,
                  -0.22 + r * 0.24,
                  2,
                );
          if (!now) return;
          matt(d, LEAF);
          for (let q = 0; q < 4; q++)
            onWallRound(
              d,
              0.0296,
              (top + 0.05) * ih,
              b - (a0 + 0.05 + q * 0.09) * iw,
              [
                [rng.range(0.016, 0.03), 0],
                [0, 0.0004],
              ],
              8,
            );
        });
        put(now ? [0.42, 0.56, 0.26] : [0.34, 0.34, 0.35], -1, 1, -1, -0.45, 3);
        if (now) {
          put([0.24, 0.52, 0.6], -1, 1, -0.8, -0.62, 4);
          for (let q = 0; q < 6; q++) {
            matt(d, shade(LEAF, 0.8 + (q % 3) * 0.2));
            onWallRound(
              d,
              0.0312,
              (-0.42 + (q % 2) * 0.05) * ih,
              b - (-0.85 + q * 0.34) * iw,
              [
                [0.034, 0],
                [0, 0.0004],
              ],
              9,
            );
          }
        } else
          for (let r = 0; r < 2; r++)
            for (let q = 0; q < 7; q++) {
              const [a, c] = [-0.92 + q * 0.27 + r * 0.05, -0.68 - r * 0.24];
              put([0.8, 0.8, 0.78], a - 0.03, a - 0.022, c - 0.03, c + 0.14, 4);
              if ((q + r) % 5 === 4) continue;
              const tint = shade(
                rng.pick<Vec3>([
                  [0.5, 0.5, 0.5],
                  [0.22, 0.22, 0.24],
                  [0.66, 0.66, 0.64],
                  [0.44, 0.2, 0.18],
                ]),
                rng.range(0.85, 1.1),
              );
              put(tint, a, a + 0.2, c, c + 0.09, 5);
              put(shade(tint, 0.7), a + 0.04, a + 0.15, c + 0.09, c + 0.15, 5);
            }
      }
    },
  };
}

/** Stool for a high counter. */
export const barStool = (x: number, z: number, tint: Vec3): Piece => ({
  x,
  z,
  solid: { hx: 0.17, hz: 0.17, top: 0.72 },
  draw(d) {
    matt(d, tint);
    turned(
      d,
      0,
      0.68,
      0,
      [
        [0.15, 0],
        [0.175, 0.012],
        [0.17, 0.035],
        [0, 0.03],
      ],
      16,
    );
    wood(d, 0.4);
    const foot = (k: number, t: number): Vec3 => {
      const a = (k + 0.5) * (Math.PI / 2);
      const r = 0.1 + 0.11 * t;
      return [Math.cos(a) * r, 0.69 * (1 - t), Math.sin(a) * r];
    };
    for (let k = 0; k < 4; k++) {
      rod(d, foot(k, 0), foot(k, 1), 0.015, 6);
      rod(d, foot(k, 0.68), foot(k + 1, 0.68), 0.009, 5);
    }
  },
});

/** Counter that divides the kitchen from the room. People sit and lean at it. */
export function bar(
  x: number,
  z: number,
  turn: number,
  half: number,
  tint: Vec3,
  things: (d: Draft, rng: Random) => void,
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.24, hz: half - 0.02, top: 1.0 },
    draw(d, rng) {
      matt(d, tint);
      slab(d, -0.06, 0.07, 0, 0.15, 0.96, half - 0.06, 0, { bevel: 0.008 });
      matt(d, [0.12, 0.1, 0.09]);
      slab(d, -0.08, 0, 0, 0.13, 0.07, half - 0.09, 0, flat);
      const n = Math.round(half / 0.09);
      matt(d, shade(tint, 1.16));
      for (let k = 0; k < n; k++)
        slab(
          d,
          0.092,
          0.1,
          ((k + 0.5) / n - 0.5) * 2 * (half - 0.07),
          0.008,
          0.94,
          (half - 0.07) / n - 0.005,
          0,
          { bevel: 0.004 },
        );
      wood(d, 0.2);
      slab(d, 0, 0.96, 0, 0.29, 1.005, half, 0, { bevel: 0.01 });
      iron(d);
      rod(d, [0.2, 0.2, -half - 0.04], [0.2, 0.2, half - 0.12], 0.014, 7);
      for (const b of [-half + 0.2, 0, half - 0.2]) rod(d, [0.09, 0.2, b], [0.2, 0.2, b], 0.01, 5);
      d.out.detail(() => things(d.at(0, 1.005, 0, 0), rng));
    },
  };
}

/** Open shelf that divides the room. The plants on it think that they are the wall. */
export function greenDivider(x: number, z: number, turn: number, half: number): Piece {
  const [deep, tall] = [0.19, 1.86];
  const levels = [0.12, 0.62, 1.08, 1.5];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep, hz: half, top: tall },
    draw(d, rng) {
      const parts = Math.max(2, Math.round(half / 0.5));
      for (let k = 0; k <= parts; k++) {
        const b = -half + (k / parts) * half * 2;
        wood(d, k * 0.23);
        for (const s of [-1, 1]) slab(d, s * (deep - 0.018), 0, b, 0.018, tall, 0.018, 0, flat);
        slab(d, 0, tall - 0.03, b, deep, tall, 0.018, 0, flat);
      }
      for (const y of levels) {
        wood(d, y * 0.7);
        slab(d, 0, y - 0.026, 0, deep, y, half, 0, { bevel: 0.005 });
      }
      d.out.detail(() => {
        const pots = [CORAL, CREAM, TEAL, SUN, undefined, SKY] as const;
        for (const [j, y] of levels.entries())
          for (let k = 0; k < parts; k++) {
            const b = -half + ((k + 0.5) / parts) * half * 2;
            const kind = (j * 3 + k * 2) % 7;
            const o = d.at(0, y, b, rng.range(0, TAU));
            const tint = pots[(j * 2 + k) % pots.length];
            if (kind === 3) {
              bookRow(d.at(-0.13, 0, 0, 0), rng, 0.13, y, b - 0.36, b + 0.3, 0.23);
              continue;
            }
            const r = kind === 0 ? 0.11 : 0.085;
            const next = d.at(rng.range(-0.03, 0.03), y, b + 0.27, 0);
            clay(o, r, r * 1.45, tint);
            const top = o.at(0, r * 1.3, 0, 0);
            if (kind === 0) fern(top, rng, 0.34);
            else if (kind === 1) trailing(top, rng, r * 0.9, j ? 0.34 : 0.1, undefined, 9);
            else if (kind === 2) aloe(top, rng, 0.3);
            else if (kind === 4) monstera(top, rng, 0.4);
            else if (kind === 5) herb(top, rng, 0.26, [0.22, 0.46, 0.16], 8);
            else pearls(top, rng, r * 0.9, j ? 0.36 : 0.1);
            if ((j + k) % 2) {
              clay(next, 0.055, 0.085, pots[(j + k * 2 + 3) % pots.length]);
              herb(next.at(0, 0.075, 0, 0), rng, 0.14, [0.3, 0.46, 0.24], 5);
            }
          }
      });
    },
  };
}
