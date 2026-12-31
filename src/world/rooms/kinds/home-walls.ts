import { fine, orb, rod, slab, strokes, iron, basket } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { curve, face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { drawn } from './home-drawings.ts';
import { CORAL, flat, matt, mix, shade, SUN, TEAL, CREAM } from './home-things.ts';
import { clay, pearls, trailing } from './seeds-plants.ts';
import { hanging, INK, scribble, sheet } from './study-paper.ts';

/** Large things for large walls. Each home has its own. */

/** Shallow baskets on nails: the pattern is as old as the wetlands, and no two are the same. */
export function wovenPlates(
  x: number,
  z: number,
  turn: number,
  list: readonly (readonly [at: number, y: number, r: number, tint: Vec3])[],
): Piece {
  const straw: Vec3 = [0.8, 0.6, 0.32];
  return {
    x,
    z,
    turn,
    large: true,
    draw(d) {
      for (const [n, [at, y, r, tint]] of list.entries()) {
        const [sides, rows] = [32, Math.max(6, Math.round(r / 0.035))];
        matt(d, straw);
        d.grid(
          sides,
          rows,
          true,
          (i, j, p) => {
            const a = ((i % sides) / sides) * TAU;
            const t = j / rows;
            const q = r * t;
            // A dish that stands on its bottom, with coils that can be felt
            const out = 0.012 + 0.055 * r * 3 * t ** 3 + (j % 2 ? 0.004 : 0);
            p.set([out, y + Math.sin(a) * q, at + Math.cos(a) * q, i * 0.1, j * 0.05]);
          },
          (i, j) => {
            const dark =
              n % 4 === 0
                ? (i + j) % 8 < 3
                : n % 4 === 1
                  ? j === rows - 2 || j === rows - 4
                  : n % 4 === 2
                    ? Math.abs((i % 8) - 4) > j * 0.55 && j > 1
                    : (Math.floor(i / 4) + Math.floor(j / 2)) % 2 === 0 && j > 2;
            return shade(dark ? tint : straw, (i + j) % 2 ? 1.06 : 0.9);
          },
        );
        matt(d, mix(straw, tint, 0.6));
        d.tube(
          Array.from({ length: sides + 1 }, (_, k): Vec3 => {
            const a = (k / sides) * TAU;
            return [0.012 + 0.055 * r * 3, y + Math.sin(a) * r, at + Math.cos(a) * r];
          }),
          0.009,
          5,
        );
      }
    },
  };
}

/** The canal, as somebody knows it who has rowed there for sixty years. */
export function canalChart(x: number, y: number, z: number, turn: number): Piece {
  const [wide, high] = [1.75, 0.98];
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d, rng) {
      sheet(d, hanging(0.006, 0, 0), wide, high, [0.92, 0.85, 0.66]);
      wood(d, 0.3);
      for (const s of [-1, 1])
        rod(
          d,
          [0.014, (s * high) / 2, -wide / 2 - 0.05],
          [0.014, (s * high) / 2, wide / 2 + 0.05],
          0.014,
          7,
        );
      const at = (layer: number) => hanging(0.0072 + layer * 0.0011, 0, 0);
      const main = curve(
        [
          [0, -0.3, -0.84],
          [0, -0.12, -0.5],
          [0, -0.2, -0.15],
          [0, 0.08, 0.12],
          [0, 0.02, 0.42],
          [0, 0.26, 0.84],
        ],
        5,
      ).map(([, v, u]): Vec2 => [u, v]);
      const side = curve(
        [
          [0, 0.07, 0.1],
          [0, 0.24, -0.06],
          [0, 0.2, -0.36],
          [0, 0.42, -0.6],
        ],
        5,
      ).map(([, v, u]): Vec2 => [u, v]);
      const south = curve(
        [
          [0, 0.02, 0.4],
          [0, -0.16, 0.5],
          [0, -0.26, 0.76],
        ],
        5,
      ).map(([, v, u]): Vec2 => [u, v]);
      matt(d, [0.24, 0.42, 0.5]);
      strokes(d, at(0), [main], 0.052);
      strokes(d, at(0), [side, south], 0.034);
      matt(d, [0.5, 0.72, 0.74]);
      strokes(d, at(1), [main], 0.044);
      strokes(d, at(1), [side, south], 0.027);
      // Islands and reeds
      matt(d, [0.56, 0.62, 0.34]);
      for (const [u, v, r] of [
        [-0.3, -0.165, 0.024],
        [0.26, 0.05, 0.02],
      ] as const)
        strokes(
          d,
          at(2),
          [
            [
              [u - r, v],
              [u + r, v + 0.004],
            ],
          ],
          r * 0.7,
        );
      fine(d, () => {
        matt(d, INK);
        const lines: Vec2[][] = [];
        for (const [u, v] of [
          [-0.62, -0.36],
          [-0.2, -0.36],
          [0.1, -0.12],
          [-0.72, 0.02],
          [0.28, 0.3],
          [-0.32, 0.08],
          [0.46, -0.4],
        ] as const)
          lines.push(...scribble(rng, u, v, rng.range(0.13, 0.22), 0.022));
        // Bridges
        for (const [u, v, a] of [
          [-0.5, -0.12, 1.4],
          [0.02, -0.03, 0.5],
          [0.62, 0.12, 1.9],
        ] as const)
          for (const s of [-0.012, 0.012]) {
            const [c, q] = [Math.cos(a) * 0.07, Math.sin(a) * 0.07];
            lines.push([
              [u - c + s, v - q],
              [u + c + s, v + q],
            ]);
          }
        strokes(d, at(3), lines, 0.0024);
        // Compass
        matt(d, CORAL);
        const rose: Vec3[] = [];
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU + Math.PI / 2;
          const q = k % 2 ? 0.022 : 0.085;
          rose.push([0.0095, 0.33 + Math.sin(a) * q, -(0.62 + Math.cos(a) * q)]);
        }
        face(d, rose, 1, 0, 0);
        const duck = hanging(0.0085, -0.31, -0.06, 0.05);
        drawn(d, duck, 'duck', 0.2, [0.95, 0.9, 0.76]);
      });
      // Pins and a thread: every nest of this spring
      const pins: readonly Vec2[] = [
        [-0.66, -0.2],
        [-0.36, -0.16],
        [-0.05, -0.14],
        [0.14, 0.1],
        [0.44, 0.02],
        [0.72, 0.2],
        [-0.3, 0.22],
        [0.62, -0.2],
      ];
      matt(d, [0.72, 0.16, 0.1]);
      d.tube(
        pins.slice(0, 6).map(([u, v]): Vec3 => [0.022, v, -u]),
        0.0018,
        3,
      );
      for (const [k, [u, v]] of pins.entries()) {
        matt(d, [CORAL, SUN, TEAL][k % 3]!);
        orb(d, 0.024, v, -u, 0.011, { sides: 7, rows: 5 });
      }
    },
  };
}

/** Pots in rings of iron, each with something that would rather live further down. */
export function wallPots(
  x: number,
  z: number,
  turn: number,
  list: readonly (readonly [at: number, y: number, long: number, tint: Vec3])[],
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      for (const [k, [at, y, long, tint]] of list.entries()) {
        iron(d);
        slab(d, 0.006, y + 0.02, at, 0.006, y + 0.19, 0.018, 0, flat);
        d.tube(
          Array.from({ length: 15 }, (_, i): Vec3 => {
            const a = (i / 14) * TAU;
            return [0.115 + Math.cos(a) * 0.097, y + 0.1, at + Math.sin(a) * 0.097];
          }),
          0.005,
          5,
        );
        const o = d.at(0.115, y, at, k);
        clay(o, 0.09, 0.15, tint);
        fine(d, () => {
          const top = d.at(0.115, y + 0.13, at, k * 1.7);
          if (k % 2) pearls(top, rng, 0.085, long);
          else trailing(top, rng, 0.085, long);
        });
      }
    },
  };
}

/** Baskets with coiled rope and the floats that belong to it */
export function ropeBaskets(x: number, z: number): Piece {
  return {
    x,
    z,
    more: [
      { x: -0.3, z: 0, hx: 0.24, hz: 0.24, top: 0.36 },
      { x: 0.32, z: 0.04, hx: 0.19, hz: 0.19, top: 0.42 },
    ],
    draw(d) {
      basket(d, -0.3, 0, 0, 0.2, 0.24, 0.3);
      basket(d, 0.32, 0, 0.04, 0.15, 0.18, 0.36);
      fine(d, () => {
        matt(d, [0.76, 0.66, 0.46]);
        d.tube(
          Array.from({ length: 61 }, (_, k): Vec3 => {
            const a = (k / 12) * TAU;
            const r = 0.17 - 0.012 * (k / 12);
            return [-0.3 + Math.cos(a) * r, 0.2 + k * 0.0028, Math.sin(a) * r];
          }),
          0.016,
          6,
        );
        for (const [k, [a, y, b]] of (
          [
            [0.26, 0.36, 0.08],
            [0.38, 0.35, 0.1],
            [0.33, 0.38, -0.05],
            [0.32, 0.45, 0.05],
          ] as const
        ).entries()) {
          matt(d, [CORAL, CREAM, SUN, CORAL][k]!);
          orb(d, a, y, b, 0.07, { sides: 12, rows: 8 });
        }
      });
    },
  };
}
