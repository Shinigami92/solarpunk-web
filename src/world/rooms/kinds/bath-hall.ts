import { orb, slab } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { curve, face, lathe, TAU } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import {
  around,
  foam,
  LEVEL,
  overflow,
  RIM,
  ripple,
  rounded,
  squarePool,
  step,
  tileBand,
  water,
} from './bath-pools.ts';
import {
  basinBowl,
  copper,
  foldedTowels,
  LINEN,
  nicheLamp,
  times,
  towelPile,
} from './bath-things.ts';

/** The bath at the canals: blue and white tiles, columns, stars in the ceiling, and warm stone. */

export const BLUE: Vec3 = [0.05, 0.2, 0.42];
export const SEA: Vec3 = [0.1, 0.42, 0.46];
export const WHITE: Vec3 = [0.94, 0.94, 0.9];
export const GOLD: Vec3 = [0.9, 0.62, 0.18];
export const STONE: Vec3 = [1.06, 0.98, 0.86];

/** Half the size of the great pool, and how deep the basin above it is. */
export const GREAT = { hx: 2.1, hz: 2.75, wide: 0.36, basin: 1.02, half: 1.72 } as const;
const LIP = 0.92;

/** White tiles with a zigzag of blue around the pool. */
export const pattern = (i: number, j: number): Vec3 => {
  const k = i % 4;
  if (j === 1) return k % 2 ? SEA : WHITE;
  return (j === 0 ? k === 1 || k === 2 : k === 0 || k === 3) ? BLUE : WHITE;
};

/** The great pool. Behind it stands the higher basin, whose water runs over into this one. */
export function greatPool(x: number, z: number): Piece {
  const { hx, hz, wide, basin, half } = GREAT;
  // The wall is behind the basin, in the frame of the pool.
  const back = -hx - 0.52;
  const face0 = back + basin;
  const post = 0.24;
  return {
    x,
    z,
    large: true,
    more: [
      ...squarePool(hx, hz, wide),
      { x: back + basin / 2, z: 0, hx: basin / 2, hz: half + post * 2, top: LIP + 0.1 },
      { x: hx + 0.2, z: 0, hx: 0.2, hz: 0.95, top: 0.215, walkable: true },
    ],
    steam: { y: LEVEL, over: 1.7, wide: 1.5, tall: 1.5 },
    draw(d, rng) {
      const ring = rounded(hx, hz, 0.75);
      d.use('plaster', [0.62, 0.6, 0.54], 0.1, 0.4);
      around(d, ring, [
        [-0.012, 0],
        [-0.012, RIM - 0.06],
      ]);
      tileBand(d, ring, -0.012, [0.012, RIM - 0.065], 0.125, pattern);
      d.use('limestone', STONE, 0.1, 0.3);
      around(d, ring, [
        [-0.012, RIM - 0.065],
        [0.03, RIM - 0.055],
        [0.035, RIM - 0.015],
        [0.018, RIM],
        [-wide + 0.015, RIM],
        [-wide, RIM - 0.015],
      ]);
      d.use('ceramic', SEA, 0.05, 0.3);
      around(d, ring, [
        [-wide, RIM - 0.015],
        [-wide, LEVEL - 0.02],
      ]);
      water(d, ring, wide - 0.004, LEVEL, { r: 2.35, tint: [0.86, 1, 0.98] });
      step(d, hx + 0.2, 0, 0.2, 0.95, STONE);

      // The basin at the wall
      d.use('plaster', [0.62, 0.6, 0.54], 0.1, 0.4);
      d.quad(
        [face0, 0.3, half],
        [face0, 0.3, -half],
        [face0, LIP - 0.07, -half],
        [face0, LIP - 0.07, half],
      );
      const size = 0.125;
      const count = Math.round((half * 2) / size);
      const w = (half * 2) / count;
      for (let i = 0; i < count; i++)
        for (let j = 0; j < 4; j++) {
          const tone = rng.range(0.7, 1.15);
          d.use('ceramic', times(j % 2 === i % 2 ? BLUE : SEA, tone), 0.05, 0.3);
          const [b, y] = [half - i * w - 0.004, 0.345 + j * size];
          d.quad(
            [face0 + 0.004, y, b],
            [face0 + 0.004, y, b - w + 0.008],
            [face0 + 0.004, y + size - 0.008, b - w + 0.008],
            [face0 + 0.004, y + size - 0.008, b],
            0.5,
            1.5,
          );
        }
      // A round lip of stone over which the water runs
      d.use('limestone', STONE, 0.1, 0.3);
      const lip: readonly Vec2[] = [
        [face0 - 0.005, LIP - 0.075],
        [face0 + 0.045, LIP - 0.06],
        [face0 + 0.055, LIP - 0.02],
        [face0 + 0.03, LIP],
        [face0 - 0.16, LIP - 0.004],
        [face0 - 0.18, LIP - 0.03],
      ];
      for (let k = 0; k < lip.length - 1; k++) {
        const [a, b] = [lip[k]!, lip[k + 1]!];
        d.quad([a[0], a[1], half], [a[0], a[1], -half], [b[0], b[1], -half], [b[0], b[1], half]);
      }
      const top = LIP + 0.012;
      d.use('window', [0.86, 1, 0.98], 0, 8 + 6, 0.5);
      const cells = 3;
      for (let k = 0; k < cells; k++) {
        const [b0, b1] = [-half + (k / cells) * half * 2, -half + ((k + 1) / cells) * half * 2];
        d.quad(
          [back + 0.03, top, b0],
          [back + 0.03, top, b1],
          [face0 + 0.02, top, b1],
          [face0 + 0.02, top, b0],
          b0 * 0.7,
          1,
        );
      }
      overflow(d, rng, [face0 + 0.05, top - 0.004, 0], half - 0.03, LEVEL, { reach: 0.07 });
      foam(d, rng, LEVEL, 46, (t) => [face0 + 0.13, (t - 0.5) * (half * 2 - 0.1)], 0.05);
      foam(d, rng, LEVEL, 18, (t) => [face0 + 0.24, (t - 0.5) * (half * 2 - 0.4)], 0.03);
      for (const [a, b, r] of [
        [0.3, 0.5, 0.16],
        [0.26, -0.9, 0.12],
        [0.42, 0.55, 0.3],
        [0.5, -0.8, 0.26],
      ] as const)
        ripple(d, face0 + a + 0.12, LEVEL, b, r);

      // Posts on both sides, with a lamp and a bowl of ferns
      for (const side of [-1, 1]) {
        const b = side * (half + post);
        d.use('limestone', STONE, 0.1, 0.3);
        slab(d, back + basin / 2 + 0.03, 0, b, basin / 2 + 0.03, LIP + 0.08, post, 0, {
          bevel: 0.025,
        });
        // The spout that fills the basin
        copper(d);
        const h = 1.32;
        const c = side * 0.95;
        d.tube(
          curve(
            [
              [back + 0.02, h, c],
              [back + 0.2, h + 0.03, c],
              [back + 0.3, h - 0.03, c],
              [back + 0.31, h - 0.1, c],
            ],
            7,
          ),
          0.028,
          9,
        );
        orb(d, back + 0.02, h, c, 0.06, { tall: 1, sides: 10, rows: 5 });
        d.use('ceramic', [0.72, 0.88, 0.9], 0, 0.3);
        d.tube(
          [
            [back + 0.31, h - 0.09, c],
            [back + 0.315, h - 0.25, c],
            [back + 0.32, top, c],
          ],
          (t) => 0.017 - 0.004 * t,
          6,
        );
        foam(d, rng, top, 5, (t) => [back + 0.3 + t * 0.05, c + (t - 0.5) * 0.06], 0.035);
      }
    },
  };
}

/** Star of glass in the ceiling, as in the old baths. It looks down. */
function star(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  turn: number,
  tint: Vec3,
): void {
  const n = 8;
  const ring = (q: number, h: number): Vec3[] =>
    Array.from({ length: n * 2 }, (_, i): Vec3 => {
      const a = turn + (i / (n * 2)) * TAU;
      const s = q * (i % 2 ? 0.62 : 1);
      return [x + Math.cos(a) * s, h, z + Math.sin(a) * s];
    });
  d.use('emissive', tint, 0, 0.6);
  face(d, ring(r, y - 0.004), 0, -1, 0);
  // Rim of white stone around the glass
  const [inner, outer] = [ring(r * 1.02, y - 0.02), ring(r * 1.32, y - 0.001)];
  d.use('plaster', WHITE, 0.05, 0.4);
  for (let i = 0; i < n * 2; i++) {
    const k = (i + 1) % (n * 2);
    d.quad(outer[i]!, outer[k]!, inner[k]!, inner[i]!);
    d.quad(inner[i]!, inner[k]!, ring(r, y - 0.003)[k]!, ring(r, y - 0.003)[i]!);
  }
}

/** Four columns with flat arches, which carry a sky full of glass stars above the pool. */
export function canopy(room: Room, x: number, z: number, hx: number, hz: number): Piece {
  const thick = 0.1;
  const [spring, crown] = [2.12, 2.78];
  const top = room.height;
  const corners = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ] as const;
  return {
    x,
    z,
    large: true,
    more: corners.map(([a, b]) => ({
      x: a * hx,
      z: b * hz,
      hx: 0.15,
      hz: 0.15,
      top: spring + 0.1,
    })),
    draw(d, rng) {
      for (const [a, b] of corners) {
        const [cx, cz] = [a * hx, b * hz];
        d.use('limestone', STONE, 0.1, 0.3);
        lathe(
          d,
          cx,
          cz,
          [
            [0.2, 0],
            [0.2, 0.05],
            [0.165, 0.07],
            [0.17, 0.12],
            [0.135, 0.16],
          ],
          16,
        );
        // Slender shaft with a twist of blue tiles at its foot
        d.use('ceramic', WHITE, 0.05, 0.3);
        lathe(
          d,
          cx,
          cz,
          [
            [0.128, 0.16],
            [0.128, 1.15],
            [0.118, spring - 0.2],
          ],
          16,
          { plain: true },
        );
        for (let j = 0; j < 7; j++)
          for (let i = 0; i < 8; i++) {
            if ((i + j) % 4 > 1) continue;
            d.use('ceramic', (i + j) % 4 ? SEA : BLUE, 0.05, 0.3);
            const at = (s: number, y: number): Vec3 => {
              const t = (-s / 8) * TAU;
              return [cx + Math.cos(t) * 0.131, y, cz + Math.sin(t) * 0.131];
            };
            const [y0, y1] = [0.2 + j * 0.11, 0.2 + (j + 1) * 0.11 - 0.008];
            d.quad(at(i + 0.04, y0), at(i + 0.5, y0), at(i + 0.5, y1), at(i + 0.04, y1));
            d.quad(at(i + 0.5, y0), at(i + 0.96, y0), at(i + 0.96, y1), at(i + 0.5, y1));
          }
        brass(d);
        lathe(
          d,
          cx,
          cz,
          [
            [0.12, spring - 0.21],
            [0.135, spring - 0.2],
            [0.135, spring - 0.175],
            [0.12, spring - 0.165],
          ],
          16,
          { plain: true },
        );
        d.use('limestone', STONE, 0.1, 0.3);
        lathe(
          d,
          cx,
          cz,
          [
            [0.12, spring - 0.165],
            [0.14, spring - 0.08],
            [0.2, spring - 0.015],
          ],
          16,
        );
        slab(d, cx, spring - 0.02, cz, 0.17, spring + 0.05, 0.17, 0, { bevel: 0.015 });
        // Its upper part closes the corner between two arches.
        d.use('plaster', [0.98, 0.95, 0.88], 0.08, 0.4);
        d.block(cx, spring + 0.04, cz, thick + 0.004, top, thick + 0.004);
      }

      // Arches: the wall above them, their underside, and a line of tiles along the edge
      const arch = (
        long: number,
        at: (s: number, y: number, o: number) => Vec3,
        only = 0,
      ): void => {
        const n = 14;
        const reach = long - 0.12;
        const curveAt = (k: number): Vec2 => {
          const a = Math.PI - (k / n) * Math.PI;
          return [
            Math.cos(a) * reach,
            spring + 0.04 + Math.sin(a) ** 0.8 * (crown - spring - 0.04),
          ];
        };
        for (const side of [1, -1]) {
          if (only && side !== only) continue;
          const o = side * thick;
          const put = (a: Vec3, b: Vec3, c: Vec3, e: Vec3): void =>
            side > 0 ? d.quad(a, b, c, e) : d.quad(b, a, e, c);
          for (let k = 0; k < n; k++) {
            const [p, q] = [curveAt(k), curveAt(k + 1)];
            d.use('plaster', [0.98, 0.95, 0.88], 0.08, 0.4);
            put(at(p[0], p[1], o), at(q[0], q[1], o), at(q[0], top, o), at(p[0], top, o));
            d.use('ceramic', k % 2 ? BLUE : SEA, 0.05, 0.3);
            const lift = 0.085;
            const b = o + side * 0.006;
            put(
              at(p[0] * 0.998, p[1] + 0.004, b),
              at(q[0] * 0.998, q[1] + 0.004, b),
              at(q[0] * 1.012, q[1] + lift, b),
              at(p[0] * 1.012, p[1] + lift, b),
            );
          }
          d.use('plaster', [0.98, 0.95, 0.88], 0.08, 0.4);
          for (const end of [-1, 1]) {
            const [e0, e1] = end < 0 ? [-long, -reach] : [reach, long];
            put(at(e0, spring + 0.04, o), at(e1, spring + 0.04, o), at(e1, top, o), at(e0, top, o));
          }
        }
        d.use('ceramic', WHITE, 0.05, 0.3);
        for (let k = 0; k < n; k++) {
          const [p, q] = [curveAt(k), curveAt(k + 1)];
          d.quad(
            at(p[0], p[1], -thick),
            at(q[0], q[1], -thick),
            at(q[0], q[1], thick),
            at(p[0], p[1], thick),
          );
        }
      };
      arch(hz, (s, y, o) => [hx + o, y, -s]);
      arch(hx, (s, y, o) => [s, y, hz + o]);
      arch(hx, (s, y, o) => [-s, y, -hz - o]);

      // The sky
      const y = top - 0.02;
      d.use('plaster', [0.12, 0.4, 0.86], 0.05, 0.4);
      d.quad(
        [-hx - 0.3, y, -hz + thick],
        [hx - thick, y, -hz + thick],
        [hx - thick, y, hz - thick],
        [-hx - 0.3, y, hz - thick],
      );
      const [nx, nz] = [4, 6];
      for (let i = 0; i < nx; i++)
        for (let k = 0; k < nz; k++) {
          const shift = i % 2 ? 0.25 : -0.25;
          const sx = -hx + 0.1 + ((i + 0.5) / nx) * (hx * 2 - 0.35) + rng.range(-0.08, 0.08);
          const sz = -hz + ((k + 0.5 + shift) / nz) * (hz * 2 - 0.4) + 0.2 + rng.range(-0.08, 0.08);
          const tint = rng.pick([
            [1, 0.9, 0.62],
            [1, 0.95, 0.8],
            [0.7, 0.95, 0.9],
          ] as const);
          star(d, sx, y, sz, rng.pick([0.055, 0.075, 0.1]), rng.range(0, 1), tint);
        }
    },
  };
}

/** Bench of warm stone along a wall, with niches above it for lamps and towels. */
export function nicheWall(
  x: number,
  z: number,
  turn: number,
  half: number,
  count: number,
  inside: Vec3,
  fill: (d: Draft, rng: Random, k: number) => void,
): Piece {
  const [wallDeep, seat, deep] = [0.32, 0.46, 0.8];
  const top = 2.16;
  const wide = 0.31;
  const [low, spring] = [0.98, 1.5];
  const middles = Array.from({ length: count }, (_, k) => half - ((k + 0.5) / count) * half * 2);
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep / 2, hz: half, top: seat, walkable: true },
    draw(outer, rng) {
      const d = outer.at(-deep / 2, 0, 0, 0);
      // Seat with a heated front of tiles
      d.use('limestone', STONE, 0.1, 0.3);
      slab(d, deep / 2 + 0.01, seat - 0.07, 0, deep / 2 + 0.02, seat, half, 0, { bevel: 0.02 });
      const front = Math.round((half * 2) / 0.13);
      const w = (half * 2) / front;
      d.use('plaster', [0.6, 0.58, 0.52], 0.1, 0.4);
      d.quad(
        [deep - 0.02, 0, half],
        [deep - 0.02, 0, -half],
        [deep - 0.02, seat - 0.06, -half],
        [deep - 0.02, seat - 0.06, half],
      );
      for (const side of [-1, 1])
        slab(d, deep / 2 - 0.01, 0, side * (half - 0.02), deep / 2 - 0.01, seat - 0.06, 0.02, 0, {
          bevel: 0,
        });
      for (let i = 0; i < front; i++)
        for (let j = 0; j < 3; j++) {
          d.use('ceramic', times(pattern(i, j), rng.range(0.9, 1.05)), 0.05, 0.3);
          const [b, y] = [half - i * w - 0.004, 0.012 + j * 0.125];
          const o = deep - 0.016;
          d.quad(
            [o, y, b],
            [o, y, b - w + 0.008],
            [o, y + 0.117, b - w + 0.008],
            [o, y + 0.117, b],
            0.5,
            1.5,
          );
        }

      // The wall with its niches
      const o = wallDeep;
      const skin = (): void => void d.use('plaster', [0.98, 0.95, 0.88], 0.08, 0.4);
      skin();
      d.quad([o, seat, half], [o, seat, -half], [o, low, -half], [o, low, half]);
      let edge = half;
      for (const c of [...middles, undefined]) {
        const to = c === undefined ? -half : c + wide;
        skin();
        d.quad([o, low, edge], [o, low, to], [o, top, to], [o, top, edge]);
        if (c === undefined) break;
        edge = c - wide;
        const n = 8;
        const arc = Array.from({ length: n + 1 }, (_, k): Vec2 => {
          const a = (k / n) * Math.PI;
          return [Math.cos(a) * wide, spring + Math.sin(a) * wide];
        });
        for (let k = 0; k < n; k++) {
          const [p, q] = [arc[k]!, arc[k + 1]!];
          d.quad([o, p[1], c + p[0]], [o, q[1], c + q[0]], [o, top, c + q[0]], [o, top, c + p[0]]);
        }
        // Inside of the niche
        const line: Vec2[] = [[wide, low], ...arc, [-wide, low]];
        d.use('plaster', inside, 0.05, 0.4);
        face(
          d,
          line.map(([b, y]): Vec3 => [0.05, y, c + b]),
          1,
          0,
          0,
        );
        for (let k = 0; k < line.length; k++) {
          const [p, q] = [line[k]!, line[(k + 1) % line.length]!];
          if (k === line.length - 1) d.use('limestone', STONE, 0.1, 0.3);
          d.quad(
            [0.05, p[1], c + p[0]],
            [0.05, q[1], c + q[0]],
            [o, q[1], c + q[0]],
            [o, p[1], c + p[0]],
          );
        }
        // Tiles around the opening
        for (let k = 0; k < n; k++) {
          const [a0, a1] = [(k + 0.05) / n, (k + 0.95) / n].map((t) => t * Math.PI) as [
            number,
            number,
          ];
          d.use('ceramic', k % 2 ? BLUE : SEA, 0.05, 0.3);
          const p = (a: number, q: number): Vec3 => [
            o + 0.005,
            spring + Math.sin(a) * q,
            c + Math.cos(a) * q,
          ];
          d.quad(
            p(a0, wide + 0.005),
            p(a0, wide + 0.075),
            p(a1, wide + 0.075),
            p(a1, wide + 0.005),
            0.5,
            1.5,
          );
        }
      }
      d.use('limestone', STONE, 0.1, 0.3);
      slab(d, o / 2 + 0.015, top, 0, o / 2 + 0.03, top + 0.06, half + 0.02, 0, { bevel: 0.015 });
      for (const side of [-1, 1]) {
        skin();
        const b = side * half;
        const quad: [Vec3, Vec3, Vec3, Vec3] = [
          [0, seat, b],
          [o, seat, b],
          [o, top, b],
          [0, top, b],
        ];
        if (side > 0) d.quad(...quad);
        else d.quad(quad[1], quad[0], quad[3], quad[2]);
      }
      middles.forEach((c, k) => fill(d.at(0.18, low, c, 0), rng, k));
    },
  };
}

/** What lies in the niches at the canals. */
export const canalNiche = (d: Draft, rng: Random, k: number): void => {
  const blues: readonly Vec3[] = [LINEN, [0.3, 0.5, 0.62], LINEN, [0.62, 0.76, 0.76]];
  if (k % 2 === 0) {
    nicheLamp(d, -0.03, 0, k % 4 ? 0.13 : -0.13);
    copper(d);
    basinBowl(d, 0, 0, k % 4 ? -0.09 : 0.09, 0.1);
  } else if (k % 4 === 1) towelPile(d, -0.01, 0, 0, 4, blues, 0.22);
  else {
    foldedTowels(d, rng, 0, 0, -0.08, 5, blues);
    d.use('ceramic', SEA, 0.05, 0.3);
    lathe(
      d,
      0.02,
      0.19,
      [
        [0.035, 0],
        [0.05, 0.05],
        [0.045, 0.11],
        [0.02, 0.14],
        [0.024, 0.16],
        [0, 0.16],
      ],
      10,
      { plain: true },
    );
  }
};

/** Channel in the floor that takes the used water from the pool to the reeds. It runs along x. */
export function runnel(from: number, to: number, z: number): Piece {
  const half = (to - from) / 2;
  return {
    x: (from + to) / 2,
    z,
    draw(d, rng) {
      water(d, rounded(half, 0.075, 0.02, 1), 0, 0.012, {
        r: 30,
        x: -10.8,
        tint: [0.8, 1, 0.92],
        rows: 1,
      });
      const count = Math.round((half * 2) / 0.16);
      for (const s of [-1, 1])
        for (let k = 0; k < count; k++) {
          const [a0, a1] = [
            -half + (k / count) * half * 2 + 0.003,
            -half + ((k + 1) / count) * half * 2 - 0.003,
          ];
          d.use(
            'ceramic',
            times([BLUE, SEA, WHITE, SEA][(k + (s > 0 ? 1 : 0)) % 4]!, rng.range(0.88, 1.1)),
            0.06,
            0.3,
          );
          const [b0, b1] = s > 0 ? [0.072, 0.125] : [-0.125, -0.072];
          d.quad([a0, 0.017, b0], [a0, 0.017, b1], [a1, 0.017, b1], [a1, 0.017, b0], 0.5, 1.5);
          const b = s * 0.125;
          if (s > 0) d.quad([a0, 0, b], [a1, 0, b], [a1, 0.017, b], [a0, 0.017, b], 0.5, 1.5);
          else d.quad([a1, 0, b], [a0, 0, b], [a0, 0.017, b], [a1, 0.017, b], 0.5, 1.5);
        }
    },
  };
}
