import { orb, rod, strokes } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { cloth, CREAM, matt, mix, shade, turned } from './home-things.ts';

/** The sky of the class: planets on wires, stars on the ceiling and a path of planets on the floor. */

/** Planets on rods below the ceiling, around a lamp that is the sun. */
export function planets(x: number, z: number, height: number): Piece {
  const line: readonly (readonly [reach: number, r: number, angle: number, tint: Vec3])[] = [
    [0.52, 0.035, 0.6, [0.6, 0.54, 0.48]],
    [0.76, 0.055, 2.5, [0.9, 0.72, 0.4]],
    [1.02, 0.06, 4.4, [0.2, 0.48, 0.66]],
    [1.27, 0.045, 5.6, [0.78, 0.32, 0.18]],
    [1.62, 0.15, 1.5, [0.84, 0.66, 0.46]],
    [1.98, 0.125, 3.5, [0.9, 0.78, 0.5]],
    [2.26, 0.085, 0.05, [0.56, 0.8, 0.8]],
    [2.5, 0.082, 5.0, [0.24, 0.38, 0.72]],
  ];
  const y = height - 0.62;
  return {
    x,
    z,
    large: true,
    glow: { y: y - 0.2, power: 2.6 },
    draw(d) {
      brass(d);
      rod(d, [0, y + 0.2, 0], [0, height, 0], 0.014, 7);
      d.use('emissive', [1, 0.76, 0.36], 0, 0.3);
      orb(d, 0, y, 0, 0.21, { sides: 18, rows: 12 });
      line.forEach(([reach, r, angle, tint], k) => {
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        const at = y + 0.2 + k * 0.026;
        brass(d);
        turned(
          d,
          0,
          at - 0.01,
          0,
          [
            [0.024, 0],
            [0.024, 0.02],
            [0.012, 0.02],
          ],
          10,
        );
        rod(d, [0, at, 0], [c * reach, at, s * reach], 0.005, 4);
        const low = y - 0.04 + 0.05 * Math.sin(k * 2.3);
        rod(d, [c * reach, at, s * reach], [c * reach, low + r, s * reach], 0.003, 3);
        // Painted by hand, so the bands wobble.
        const [sides, rows] = [14, 9];
        d.use('ceramic', tint, 0.04, 0.3);
        d.grid(
          sides,
          rows,
          true,
          (i, j, p) => {
            const a = (-(i % sides) / sides) * TAU;
            const b = (j / rows - 0.5) * Math.PI;
            p.set([
              c * reach + Math.cos(a) * Math.cos(b) * r,
              low + Math.sin(b) * r,
              s * reach + Math.sin(a) * Math.cos(b) * r,
            ]);
            p[3] = 0.5 + i * 0.004;
            p[4] = 1.5 + j * 0.004;
          },
          (i, j) => {
            if (k === 2)
              return Math.sin(i * 1.7 + j * 2.1) > 0.35
                ? [0.36, 0.56, 0.24]
                : j === 0 || j >= rows - 1
                  ? CREAM
                  : tint;
            if (k === 4 && j === 3 && i % sides < 3) return [0.76, 0.24, 0.14];
            return shade(
              tint,
              k > 3 ? 0.84 + 0.16 * ((j * 3) % 4) * 0.5 : 0.95 + 0.06 * ((i + j) % 2),
            );
          },
        );
        if (k !== 5) return;
        for (const way of [1, -1])
          d.sheet(
            22,
            1,
            0.002,
            (i, j, p) => {
              const a = (i / 22) * TAU * way;
              const q = r * (j ? 1.25 : 1.95);
              p.set([
                c * reach + Math.cos(a) * q,
                low + Math.sin(a) * q * 0.32,
                s * reach + Math.sin(a) * q * 0.94,
                i * 0.05,
                j * 0.1,
              ]);
            },
            () => cloth(d, [0.86, 0.7, 0.42], true),
            () => cloth(d, [0.78, 0.62, 0.36], true),
          );
      });
    },
  };
}

/** Stars that the class has painted on the ceiling. They know four pictures, and one is a tram. */
export function stars(x0: number, x1: number, z0: number, z1: number, height: number): Piece {
  return {
    x: 0,
    z: 0,
    draw(d, rng) {
      const star = (x: number, z: number, r: number, bright: boolean): void => {
        if (bright) d.use('emissive', [1, 0.9, 0.62], 0, 0.1);
        else matt(d, [1.6, 1.5, 1.1]);
        const n = 5;
        const lean = rng.range(0, 2);
        face(
          d,
          Array.from({ length: n * 2 }, (_, i): Vec3 => {
            const q = i % 2 ? r * 0.42 : r;
            const a = lean + (i / (n * 2)) * TAU;
            return [x + Math.cos(a) * q, height - 0.004, z + Math.sin(a) * q];
          }),
          0,
          -1,
          0,
        );
      };
      for (let k = 0; k < 130; k++)
        star(
          rng.range(x0 + 0.3, x1 - 0.3),
          rng.range(z0 + 0.3, z1 - 0.3),
          rng.range(0.024, 0.06),
          false,
        );
      const pictures: readonly (readonly [
        x: number,
        z: number,
        size: number,
        points: readonly Vec2[],
        lines: readonly (readonly [number, number])[],
      ])[] = [
        [
          x0 + 2.4,
          z1 - 2.2,
          1.1,
          [
            [0, 0],
            [0.3, 0.12],
            [0.55, 0.02],
            [0.8, 0.1],
            [0.95, 0.4],
            [1.3, 0.42],
            [1.35, 0.08],
          ],
          [
            [0, 1],
            [1, 2],
            [2, 3],
            [3, 4],
            [4, 5],
            [5, 6],
            [6, 3],
          ],
        ],
        [
          x1 - 3.4,
          z0 + 2.4,
          1.2,
          [
            [0, 0],
            [1.4, 0],
            [1.4, 0.55],
            [0, 0.55],
            [0.35, 0.55],
            [0.6, 0.85],
            [0.85, 0.55],
          ],
          [
            [0, 1],
            [1, 2],
            [2, 3],
            [3, 0],
            [4, 5],
            [5, 6],
          ],
        ],
        [
          x0 + 1.6,
          z0 + 3.3,
          1.1,
          [
            [0, 0],
            [0.45, 0.2],
            [0.9, 0],
            [0.45, -0.85],
            [0.45, 0.6],
          ],
          [
            [0, 1],
            [1, 2],
            [2, 3],
            [3, 0],
            [1, 4],
          ],
        ],
      ];
      for (const [x, z, size, points, lines] of pictures) {
        matt(d, [0.72, 0.76, 0.76]);
        const b = {
          o: [x, height - 0.002, z] as Vec3,
          right: [1, 0, 0] as Vec3,
          up: [0, 0, 1] as Vec3,
        };
        strokes(
          d,
          b,
          lines.map(([p, q]) => [points[p]!, points[q]!]),
          0.005,
          size,
        );
        for (const [a, c] of points) star(x + a * size, z + c * size, 0.065, true);
      }
    },
  };
}

/** Painted on the boards: from the door to the sun in eight jumps. The paint has seen many shoes. */
export function skyPath([ax, az]: Vec2, [bx, bz]: Vec2): Piece {
  return {
    x: ax,
    z: az,
    turn: Math.atan2(bz - az, bx - ax),
    draw(d) {
      const long = Math.hypot(bx - ax, bz - az);
      const round = (x: number, z: number, r: number, y: number, tint: Vec3, sides = 28): void => {
        matt(d, tint);
        face(
          d,
          Array.from({ length: sides }, (_, k): Vec3 => {
            const a = (k / sides) * TAU;
            return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
          }),
          0,
          1,
          0,
        );
      };
      const worn = (tint: Vec3): Vec3 => mix(tint, [0.6, 0.42, 0.3], 0.26);
      // From the cold ones outside to the hot ones near the sun
      const list: readonly (readonly [at: number, r: number, tint: Vec3])[] = [
        [0.02, 0.19, [0.2, 0.34, 0.66]],
        [0.16, 0.2, [0.44, 0.68, 0.72]],
        [0.34, 0.26, [0.86, 0.7, 0.42]],
        [0.54, 0.29, [0.82, 0.54, 0.34]],
        [0.69, 0.14, [0.78, 0.28, 0.16]],
        [0.8, 0.165, [0.24, 0.52, 0.62]],
        [0.9, 0.15, [0.92, 0.76, 0.46]],
        [0.985, 0.1, [0.62, 0.56, 0.5]],
      ];
      for (const [k, [t, r, tint]] of list.entries()) {
        const x = t * long;
        const z = Math.sin(t * Math.PI * 2.2) * 0.2;
        round(x, z, r + 0.022, 0.006, worn([0.95, 0.9, 0.78]));
        round(x, z, r, 0.0075, worn(tint));
        const up = { o: [x, 0.0088, z] as Vec3, right: [0, 0, 1] as Vec3, up: [1, 0, 0] as Vec3 };
        matt(d, worn(shade(tint, k === 3 || k === 2 ? 0.74 : 1.35)));
        const band = (h: number, half: number): void => {
          const w = Math.sqrt(Math.max(0, r * r - h * h)) - half;
          strokes(
            d,
            up,
            [
              [
                [-w, h],
                [-w * 0.3, h + r * 0.05],
                [w * 0.3, h - r * 0.04],
                [w, h],
              ],
            ],
            half,
          );
        };
        if (k === 3) for (const h of [-0.55, -0.18, 0.2, 0.56]) band(h * r, 0.022);
        else if (k === 2) band(0.1 * r, 0.025);
        else if (k === 5) {
          matt(d, worn([0.4, 0.62, 0.28]));
          strokes(
            d,
            up,
            [
              [
                [-0.07, 0.06],
                [-0.02, 0.03],
                [-0.04, -0.03],
              ],
              [
                [0.04, -0.07],
                [0.08, 0],
                [0.05, 0.06],
              ],
            ],
            0.024,
          );
        } else band(-0.3 * r, 0.012);
        if (k === 2) {
          // Its ring is the best one to jump over.
          matt(d, worn([0.95, 0.86, 0.6]));
          const line = Array.from({ length: 25 }, (_, i): Vec2 => {
            const a = (i / 24) * TAU;
            return [Math.cos(a) * r * 1.62, Math.sin(a) * r * 0.42 + Math.cos(a) * r * 0.3];
          });
          strokes(d, { ...up, o: [x, 0.0095, z] }, [line], 0.013);
        }
        const next = list[k + 1];
        if (!next) break;
        // Dots in between
        const [from, to] = [x + r + 0.05, next[0] * long - next[1] - 0.05];
        const n = Math.max(0, Math.floor((to - from) / 0.085));
        for (let i = 0; i <= n; i++) {
          const q = n ? from + ((to - from) * i) / n : (from + to) / 2;
          round(
            q,
            Math.sin((q / long) * Math.PI * 2.2) * 0.2,
            0.014,
            0.006,
            worn([0.95, 0.9, 0.78]),
            8,
          );
        }
      }
    },
  };
}
