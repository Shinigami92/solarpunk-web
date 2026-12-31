import { type Board, bow, strokes } from '../../street/craft.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { CREAM, glaze, matt, mix, shade } from './home-things.ts';
import { OCHRE, PLUM, ROSE } from './stars-dome.ts';
import { starOn } from './stars-sky.ts';

/** Everything that lies behind the towers: hills, the sea, the moon and a great many stars. */
export function mural(x: number, z: number, half: number, high: number): Piece {
  return {
    x,
    z,
    large: true,
    draw(d, rng) {
      let layer = 0;
      /** Area between two lines from the left to the right, one step in front of the last one. */
      const area = (
        from: number,
        to: number,
        low: (u: number) => number,
        top: (u: number) => number,
        tint: (u: number, t: number) => Vec3,
        rows = 1,
        step = 0.32,
      ): void => {
        const n = Math.max(1, Math.round((to - from) / step));
        const o = 0.003 + ++layer * 0.0016;
        d.use('plaster', [1, 1, 1], 0.05, 0.4);
        d.grid(
          n,
          rows,
          false,
          (i, j, p) => {
            const u = from + (i / n) * (to - from);
            p.set([o, low(u) + ((top(u) - low(u)) * j) / rows, -u, u, j / rows]);
          },
          (i, j) => tint(from + (i / n) * (to - from), j / rows),
        );
      };
      const board = (): Board => ({
        o: [0.004 + ++layer * 0.0016, 0, 0],
        right: [0, 0, -1],
        up: [0, 1, 0],
      });
      const round = (u: number, y: number, r: number, tint: Vec3, n = 24): void => {
        const o = 0.004 + ++layer * 0.0016;
        matt(d, tint);
        face(
          d,
          Array.from({ length: n }, (_, k): Vec3 => [
            o,
            y + Math.sin((k / n) * TAU) * r,
            -u - Math.cos((k / n) * TAU) * r,
          ]),
          1,
          0,
          0,
        );
      };
      const horizon = 1.18;
      const steps: readonly Vec3[] = [
        [0.98, 0.56, 0.42],
        [0.86, 0.4, 0.5],
        [0.5, 0.27, 0.66],
        [0.22, 0.2, 0.62],
        [0.1, 0.13, 0.46],
        [0.06, 0.08, 0.34],
      ];
      area(
        -half,
        half,
        () => horizon - 0.1,
        () => high,
        (_, t) => {
          const k = Math.min(4.999, t ** 0.8 * 5);
          return mix(steps[Math.floor(k)]!, steps[Math.floor(k) + 1]!, k % 1);
        },
        9,
        0.5,
      );
      // The milky way rises from the sea.
      for (let k = 0; k < 13; k++) {
        const t = k / 12;
        const o = 0.0044 + ++layer * 0.0012;
        const [u, y] = [-1.7 + t * 4.3, 1.62 + t * 1.3 + 0.1 * Math.sin(t * 7)];
        const r = 0.24 + 0.09 * Math.sin(k * 2);
        matt(d, mix([0.42, 0.34, 0.8], [0.26, 0.28, 0.7], t));
        face(
          d,
          Array.from({ length: 14 }, (_, i): Vec3 => {
            const a = (i / 14) * TAU;
            const q = r * (1 + 0.16 * Math.sin(a * 3 + k));
            return [
              o,
              Math.min(high - 0.01, y + Math.sin(a) * q * 0.75),
              -u - Math.cos(a) * q * 1.25,
            ];
          }),
          1,
          0,
          0,
        );
      }
      const [mu, my] = [-0.85, 2.18];
      for (const [r, tint] of [
        [0.56, [0.34, 0.24, 0.62]],
        [0.45, [0.6, 0.42, 0.66]],
        [0.35, [1.3, 1.14, 0.84]],
      ] as const)
        round(mu, my, r, tint, 32);
      for (const [a, b, r] of [
        [-0.12, 0.08, 0.075],
        [0.1, 0.13, 0.045],
        [0.05, -0.12, 0.09],
        [-0.17, -0.12, 0.04],
      ] as const)
        round(mu + a, my + b, r, [1.08, 0.9, 0.66], 14);
      // Mountains far away, the sea, and the way that the moon paints on it
      area(
        -half,
        half,
        () => horizon - 0.12,
        (u) =>
          horizon +
          0.16 +
          0.2 * Math.sin(u * 1.7) ** 2 * Math.min(1, Math.abs(u) * 0.4) +
          0.08 * Math.sin(u * 5),
        () => [0.4, 0.26, 0.56],
        1,
        0.2,
      );
      area(
        -3.4,
        3.4,
        () => 0.5,
        () => horizon,
        (_, t) => mix([0.06, 0.22, 0.42], [0.66, 0.4, 0.58], t ** 1.6),
        5,
        0.6,
      );
      matt(d, [1.4, 1.16, 0.8]);
      const lines: Vec2[][] = [];
      for (let k = 0; k < 15; k++) {
        const y = horizon - 0.03 - k * 0.036;
        const w = (0.05 + k * 0.016) * rng.range(0.6, 1.3);
        const u = mu + rng.range(-0.05, 0.05);
        lines.push([
          [u - w, y],
          [u + w, y],
        ]);
      }
      strokes(d, board(), lines, 0.0065);
      // A boat with a lamp
      const boat = board();
      matt(d, [0.14, 0.09, 0.2]);
      face(
        d,
        (
          [
            [0.62, 0.98],
            [0.7, 0.9],
            [1.06, 0.9],
            [1.16, 0.99],
          ] as const
        ).map(([u, y]): Vec3 => [boat.o[0], y, -u]),
        1,
        0,
        0,
      );
      matt(d, [1, 0.62, 0.34]);
      face(
        d,
        (
          [
            [0.92, 1.03],
            [1.14, 1.05],
            [0.92, 1.56],
          ] as const
        ).map(([u, y]): Vec3 => [boat.o[0], y, -u]),
        1,
        0,
        0,
      );
      face(
        d,
        (
          [
            [0.88, 1.03],
            [0.66, 1.06],
            [0.88, 1.44],
          ] as const
        ).map(([u, y]): Vec3 => [boat.o[0], y, -u]),
        1,
        0,
        0,
      );

      const hill = (u: number): number =>
        0.72 +
        0.34 * Math.min(1, Math.abs(u) / 3) ** 2 +
        0.07 * Math.sin(u * 2.3) +
        0.03 * Math.sin(u * 6);
      area(
        -half,
        half,
        () => 0.3,
        hill,
        (u, t) => mix([0.05, 0.2, 0.22], [0.16, 0.42, 0.32], t * (0.7 + 0.3 * Math.sin(u))),
        2,
        0.2,
      );
      // Trees on the hills, and small houses with light
      for (let k = 0; k < 46; k++) {
        const u = -half + 0.2 + (k / 46) * (half * 2 - 0.3) + rng.range(-0.1, 0.1);
        const r = rng.range(0.05, 0.11);
        const o = board();
        matt(d, shade([0.1, 0.34, 0.26], rng.range(0.7, 1.3)));
        face(
          d,
          Array.from({ length: 10 }, (_, i): Vec3 => [
            o.o[0],
            hill(u) + r * 0.6 + Math.sin((i / 10) * TAU) * r * 1.2,
            -u - Math.cos((i / 10) * TAU) * r,
          ]),
          1,
          0,
          0,
        );
      }
      const lights = board();
      matt(d, [1.6, 1.02, 0.38]);
      for (let k = 0; k < 26; k++) {
        const u = rng.range(-half + 0.3, half - 0.3);
        starOn(d, lights, u, hill(u) - rng.range(0.05, 0.26), 0.016, 2);
      }
      // The towers of the city stand at both sides like a curtain.
      const towers: readonly (readonly [
        u: number,
        w: number,
        top: number,
        tint: Vec3,
        round: number,
      ])[] = [
        [-half + 0.55, 0.66, 2.96, [0.2, 0.1, 0.27], 0.5],
        [-half + 1.75, 0.5, 2.42, [0.27, 0.13, 0.33], 0.9],
        [-half + 2.62, 0.3, 1.86, [0.34, 0.17, 0.38], 0.4],
        [half - 0.5, 0.6, 2.78, [0.2, 0.1, 0.27], 0.9],
        [half - 1.72, 0.52, 2.98, [0.25, 0.12, 0.31], 0.4],
        [half - 2.7, 0.33, 2.12, [0.34, 0.17, 0.38], 0.8],
        [half - 3.4, 0.2, 1.62, [0.4, 0.2, 0.42], 0.5],
      ];
      for (const [u, w, top, tint, soft] of towers.toSorted((a, b) => a[1] - b[1])) {
        const line = (x1: number): number => {
          const t = Math.min(1, Math.abs(x1 - u) / w);
          return top - soft * w * (1 - Math.sqrt(Math.max(0, 1 - t ** 3)));
        };
        area(
          u - w,
          u + w,
          () => 0.24,
          line,
          (_, t) => shade(tint, 1.25 - 0.4 * t),
          1,
          w / 5,
        );
        const floors = Math.floor((top - 0.62) / 0.23);
        const face1 = board();
        const cols = Math.max(2, Math.round((w * 2) / 0.17));
        for (let j = 0; j < floors; j++) {
          const y = 0.5 + j * 0.23;
          // Terraces with green edges
          if (j % 3 === 1) {
            matt(d, [0.18, 0.42, 0.24]);
            strokes(
              d,
              face1,
              [
                Array.from({ length: 9 }, (_, i): Vec2 => [
                  u - w * 0.98 + (i / 8) * w * 1.96,
                  y + 0.17 + (i % 2) * 0.02,
                ]),
              ],
              0.017,
            );
          }
          for (let i = 0; i < cols; i++) {
            if (rng.chance(0.42)) continue;
            const e = u - w + ((i + 0.5) / cols) * w * 2;
            if (y + 0.12 > line(e) - 0.06) continue;
            matt(
              d,
              rng.pick<Vec3>([
                [1.5, 0.96, 0.4],
                [1.3, 0.72, 0.3],
                [0.62, 0.5, 0.66],
              ]),
            );
            const [a, b] = [-e + 0.034, -e - 0.034];
            d.quad(
              [face1.o[0], y, a],
              [face1.o[0], y, b],
              [face1.o[0], y + 0.11, b],
              [face1.o[0], y + 0.11, a],
            );
          }
        }
      }
      // Meadow at the bottom, with flowers as tall as the youngest painters
      area(
        -half,
        half,
        () => 0.1,
        (u) => 0.36 + 0.05 * Math.sin(u * 3) + 0.03 * Math.sin(u * 11),
        (u) => [0.08 + 0.03 * Math.sin(u * 4), 0.26, 0.2],
        1,
        0.14,
      );
      const grass = board();
      const blades: Vec2[][] = [];
      for (let k = 0; k < 110; k++) {
        const u = rng.range(-half + 0.1, half - 0.1);
        const tall = rng.range(0.14, 0.42);
        const lean = rng.range(-0.07, 0.07);
        blades.push([
          [u, 0.2],
          [u + lean * 0.4, 0.2 + tall * 0.6],
          [u + lean, 0.2 + tall],
        ]);
      }
      matt(d, [0.2, 0.46, 0.24]);
      strokes(d, grass, blades, 0.007);
      const flowers = board();
      blades.forEach((way, k) => {
        if (k % 3) return;
        const [u, y] = way[2]!;
        matt(d, [ROSE, OCHRE, [0.95, 0.9, 0.86] as Vec3, [0.6, 0.44, 0.86] as Vec3][(k / 3) % 4]!);
        starOn(d, flowers, u, y, rng.range(0.026, 0.045), 5, k);
      });

      // Stars, a comet, and the red dot that is a planet
      const sky = board();
      for (let k = 0; k < 210; k++) {
        const u = rng.range(-half + 0.1, half - 0.1);
        const y = rng.range(1.56, high - 0.05);
        if (Math.hypot(u - mu, y - my) < 0.6) continue;
        if (towers.some(([tu, w, top]) => Math.abs(tu - u) < w + 0.03 && y < top + 0.04)) continue;
        matt(d, k % 5 === 0 ? [1.6, 1.3, 0.8] : [1.5, 1.5, 1.55]);
        const big = k % 14 === 0;
        starOn(d, sky, u, y, big ? 0.045 : rng.range(0.008, 0.018), big ? 4 : 2);
      }
      const tail = board();
      matt(d, [1.3, 1.2, 1.1]);
      strokes(
        d,
        tail,
        [0, 1, 2, 3].map((k): Vec2[] => [
          [2.02, 2.5 - k * 0.012],
          [2.34, 2.6 + k * 0.02],
          [2.68, 2.66 + k * 0.045],
        ]),
        0.0065,
      );
      starOn(d, tail, 2.0, 2.48, 0.055, 6);
      round(...MARS, 0.062, [0.98, 0.2, 0.08], 16);
      // And the other red dot, which is not a planet at all
      const jam = board();
      glaze(d, [0.66, 0.03, 0.05]);
      const spot = (u: number, y: number, r: number, k: number): void =>
        face(
          d,
          Array.from({ length: 18 }, (_, i): Vec3 => {
            const a = (i / 18) * TAU;
            const q = r * (1 + 0.16 * Math.sin(a * 3 + k) + 0.12 * Math.sin(a * 5 + k));
            return [jam.o[0], y + Math.sin(a) * q, -u - Math.cos(a) * q];
          }),
          1,
          0,
          0,
        );
      spot(...JAM, 0.058, 1);
      strokes(
        d,
        jam,
        [
          [
            [JAM[0] - 0.012, JAM[1] - 0.03],
            [JAM[0] - 0.012, JAM[1] - 0.16],
          ],
          [
            [JAM[0] + 0.026, JAM[1] - 0.03],
            [JAM[0] + 0.026, JAM[1] - 0.1],
          ],
        ],
        0.007,
      );
      for (const [a, b, r] of [
        [-0.012, -0.165, 0.013],
        [0.026, -0.105, 0.011],
        [0.1, 0.05, 0.016],
        [-0.1, 0.035, 0.012],
        [0.075, -0.06, 0.01],
      ] as const)
        spot(JAM[0] + a, JAM[1] + b, r, a * 90);
      // Notes for visitors: this one is a planet, and this one was breakfast.
      for (const [[u, y], kind] of [
        [MARS, 0],
        [JAM, 1],
      ] as const) {
        const b: Board = { ...board(), o: [0.05, y - 0.02, -u - 0.26] };
        matt(d, CREAM);
        face(
          d,
          (
            [
              [-0.09, -0.07],
              [0.09, -0.075],
              [0.092, 0.07],
              [-0.088, 0.075],
            ] as const
          ).map(([e, f]): Vec3 => [0.0495, b.o[1] + f, b.o[2] - e]),
          1,
          0,
          0,
        );
        matt(d, PLUM);
        strokes(
          d,
          b,
          kind
            ? [
                [
                  [-0.03, -0.045],
                  [-0.034, 0.02],
                  [0.034, 0.02],
                  [0.03, -0.045],
                  [-0.03, -0.045],
                ],
                [
                  [-0.038, 0.024],
                  [-0.038, 0.044],
                  [0.038, 0.044],
                  [0.038, 0.024],
                ],
                [
                  [-0.078, 0.01],
                  [-0.056, 0.0],
                  [-0.078, -0.01],
                ],
              ]
            : [
                bow(0.006, 0, 0.03, 0, TAU, 14),
                bow(0.006, 0, 0.055, 0, TAU, 18, 0.3),
                [
                  [-0.078, 0.01],
                  [-0.058, 0.0],
                  [-0.078, -0.01],
                ],
              ],
          0.0028,
        );
      }
    },
  };
}

const MARS: Vec2 = [0.52, 1.86];
const JAM: Vec2 = [-1.62, 1.44];
/** Place in front of the wall where the breakfast with jam stands. */
export const JAM_AT = JAM[0];
