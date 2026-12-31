import { TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { dog } from './theatre-beasts.ts';
import { CAST, sleepingKing } from './theatre-cast.ts';
import { bow2, crescent, flower, sheetOn, starOf, type Sheet } from './theatre-flat.ts';
import { CREAM, GOLD, INK, LEAF, painted, times } from './theatre-heads.ts';
import { strung } from './theatre-puppets.ts';
import { crest, drape, footlights, house, valance, type Stage } from './theatre-stage.ts';

/** The stage at the garden: painted boards one behind the other, and puppets between them. */

/** Painted board that stands on the boards and is as high as `height` says at u from 0 to 1. */
export function ridge(
  d: Draft,
  x: number,
  [z0, z1]: readonly [number, number],
  low: number,
  height: (u: number) => number,
  tint: (u: number, up: boolean) => Vec3,
  n = 32,
): void {
  painted(d, [1, 1, 1]);
  const at = (i: number): number => z1 + (z0 - z1) * (i / n);
  d.grid(
    n,
    1,
    false,
    (i, j, p) => p.set([x, j ? height(i / n) : low, at(i), 0.5, 1.5]),
    (i, j) => tint(i / n, j > 0),
  );
  // Its edge shows that it is only a board.
  d.use('beam', [1, 0.8, 0.58], 0.1, 0.4);
  for (let i = 0; i < n; i++) {
    const [a, b] = [height(i / n), height((i + 1) / n)];
    d.quad([x, a, at(i)], [x, b, at(i + 1)], [x - 0.018, b, at(i + 1)], [x - 0.018, a, at(i)]);
  }
}

export const box = (u0: number, u1: number, v0: number, v1: number): Vec2[] => [
  [u0, v0],
  [u1, v0],
  [u1, v1],
  [u0, v1],
];

/** House with closed eyes. Some of them wear a cap. */
export function sleeper(
  p: Sheet,
  u: number,
  v: number,
  w: number,
  h: number,
  tint: Vec3,
  roof: Vec3,
  cap?: Vec3,
): void {
  p.area(tint, box(u - w, u + w, v, v + h));
  const rise = w * (cap ? 0.7 : 1.05);
  p.area(roof, [
    [u - w * 1.16, v + h],
    [u + w * 1.16, v + h],
    [u + w * 0.12, v + h + rise],
    [u - w * 0.12, v + h + rise],
  ]);
  if (cap) {
    p.area(cap, [
      [u - w * 0.62, v + h + rise * 0.42],
      [u + w * 0.62, v + h + rise * 0.42],
      [u + w * 0.52, v + h + rise * 1.25],
      [u + w * 1.05, v + h + rise * 1.0],
      [u + w * 0.45, v + h + rise * 1.85],
      [u - w * 0.18, v + h + rise * 1.55],
    ]);
    p.area(CREAM, box(u - w * 0.68, u + w * 0.68, v + h + rise * 0.32, v + h + rise * 0.55));
    p.oval(CREAM, u + w * 1.05, v + h + rise * 0.98, w * 0.17, w * 0.17, 0, 10);
  }
  // Shutters are lids, and the sills are lashes.
  for (const s of [-1, 1]) {
    const c = u + s * w * 0.46;
    p.oval(times(tint, 0.62), c, v + h * 0.66, w * 0.29, w * 0.29, 0, 12);
    p.line(INK, bow2(c, v + h * 0.68, w * 0.27, Math.PI + 0.15, TAU - 0.15, 7), w * 0.035);
    for (const a of [-2.3, -1.57, -0.84])
      p.line(
        INK,
        [
          [c + Math.cos(a) * w * 0.27, v + h * 0.68 + Math.sin(a) * w * 0.27],
          [c + Math.cos(a) * w * 0.38, v + h * 0.68 + Math.sin(a) * w * 0.38],
        ],
        w * 0.022,
      );
    p.oval([0.9, 0.46, 0.34], u + s * w * 0.68, v + h * 0.45, w * 0.13, w * 0.08, 0, 9);
  }
  // Its door is an open mouth that snores.
  p.area(times(tint, 0.4), [
    [u - w * 0.2, v],
    [u + w * 0.2, v],
    ...bow2(u, v + h * 0.2, w * 0.2, 0, Math.PI, 7),
  ]);
}

const ZENO: Stage = {
  half: 1.5,
  side: 2.12,
  floor: 0.92,
  spring: 1.95,
  crown: 2.45,
  top: 2.86,
  depth: 1.45,
  apron: 0.3,
};

/** Tonight: the city that fell asleep. A gardener has just come in. */
export function sleepingCity(x: number, z: number): Piece {
  const s = ZENO;
  return {
    x,
    z,
    large: true,
    solid: { hx: (s.depth + s.apron) / 2, hz: s.side, top: s.top },
    draw(outer, rng) {
      const d = outer.at(-(s.depth + s.apron) / 2, 0, 0, 0);
      const NIGHT: Vec3 = [0.07, 0.13, 0.34];
      house(d, s, NIGHT, [0.62, 0.42, 0.14], [0.1, 0.2, 0.44]);
      const f = s.floor;

      // Cloth with a lamp behind it. The shadows of the city stand on it.
      d.use('emissive', [1, 1, 1], 0, 0.34);
      const sky: readonly Vec3[] = [
        [1, 0.42, 0.16],
        [1, 0.56, 0.2],
        [0.98, 0.56, 0.26],
        [0.56, 0.36, 0.44],
        [0.16, 0.2, 0.52],
      ];
      d.grid(
        8,
        4,
        false,
        (i, j, p) =>
          p.set([0.05, f + (j / 4) * 1.75, s.half + 0.2 - (i / 8) * (s.half + 0.2) * 2, 0.5, 0.5]),
        (i, j) => {
          const glow = 1.15 - 0.5 * Math.abs(i / 4 - 1);
          const c = sky[j]!;
          return [c[0] * glow, c[1] * glow, c[2] * glow];
        },
      );
      const shade = sheetOn(d, 0.07, f, 0, 1, { step: 0.0004 });
      const DARK: Vec3 = [0.05, 0.035, 0.07];
      let u = -1.65;
      for (let k = 0; u < 1.6; k++) {
        const w = rng.range(0.07, 0.13);
        const h = 0.34 + 0.34 * Math.abs(Math.sin(k * 1.9 + 0.6)) + 0.1 * Math.cos(u * 1.6);
        shade.area(DARK, box(u, u + w * 2, 0, h));
        if (k % 4 === 0) shade.oval(DARK, u + w, h, w * 0.95, w * 1.1, 0, 14);
        else if (k % 4 === 2)
          shade.area(DARK, [
            [u - 0.02, h],
            [u + w * 2 + 0.02, h],
            [u + w, h + w * 1.7],
          ]);
        else {
          // Trees on the roofs
          shade.oval(DARK, u + w * 0.6, h + 0.05, 0.06, 0.07, 0, 9);
          shade.oval(DARK, u + w * 1.4, h + 0.03, 0.05, 0.06, 0, 9);
        }
        u += w * 2 + 0.012;
      }
      for (const [a, h, turn] of [
        [-1.05, 1.02, 0.3],
        [1.12, 1.1, 0.9],
      ] as const) {
        shade.area(DARK, [
          [a - 0.02, 0.2],
          [a + 0.02, 0.2],
          [a + 0.008, h],
          [a - 0.008, h],
        ]);
        for (let k = 0; k < 3; k++) {
          const t = turn + (k / 3) * TAU;
          const [c, n] = [Math.cos(t), Math.sin(t)];
          shade.area(DARK, [
            [a, h],
            [a + c * 0.1 - n * 0.024, h + n * 0.1 + c * 0.024],
            [a + c * 0.3, h + n * 0.3],
          ]);
        }
      }

      // Moon and stars on threads
      const high = s.top - 0.06;
      const moonAt = sheetOn(d, 0.3, 2.13, 0.02, 0.86);
      moonAt.area([0.98, 0.9, 0.62], crescent(0, 0, 0.2, -1));
      moonAt.line(INK, bow2(0.145, 0.045, 0.026, Math.PI + 0.2, TAU - 0.2, 5), 0.006);
      moonAt.area(CREAM, [
        [-0.13, 0.13],
        [0.12, 0.17],
        [0.02, 0.33],
        [-0.12, 0.27],
        [-0.2, 0.2],
      ]);
      d.use('plaster', [0.6, 0.6, 0.6], 0, 0.4);
      d.tube(
        [
          [0.3, 2.3, -0.62],
          [0.3, high, -0.62],
        ],
        0.002,
        3,
      );
      for (const [a, b, y, r] of [
        [0.42, 0.62, 1.98, 0.05],
        [0.5, 0.36, 2.2, 0.036],
        [0.36, 0.3, 1.94, 0.034],
        [0.55, -0.3, 2.22, 0.034],
        [0.46, -0.6, 2.0, 0.045],
        [0.34, -0.32, 1.95, 0.034],
      ] as const) {
        d.use('plaster', [0.6, 0.6, 0.6], 0, 0.4);
        d.tube(
          [
            [a, y, b],
            [a, high, b],
          ],
          0.002,
          3,
        );
        sheetOn(d, a, y, b).area(GOLD, starOf(0, 0, r));
      }

      // Two rows of houses, which leave the middle to the puppets
      const rear = sheetOn(d, 0.42, f, 0, 1, { step: 0.0012 });
      sleeper(rear, -1.16, 0, 0.23, 0.62, [0.62, 0.34, 0.26], [0.26, 0.15, 0.2]);
      sleeper(rear, 1.18, 0, 0.24, 0.7, [0.34, 0.46, 0.52], [0.16, 0.2, 0.32], [0.72, 0.2, 0.16]);
      sleeper(rear, -0.66, 0, 0.17, 0.42, [0.82, 0.6, 0.3], [0.44, 0.2, 0.14]);
      sleeper(rear, 0.7, 0, 0.18, 0.46, [0.72, 0.68, 0.54], [0.36, 0.24, 0.26]);
      const near = sheetOn(d, 0.74, f, 0, 1, { step: 0.0012 });
      sleeper(near, -1.42, 0, 0.21, 0.5, [0.86, 0.64, 0.36], [0.4, 0.17, 0.12], [0.2, 0.4, 0.5]);
      sleeper(near, 1.44, 0, 0.2, 0.44, [0.68, 0.36, 0.3], [0.22, 0.14, 0.22]);

      // Ground: a hedge behind, and grass in front, where the gardener has passed
      ridge(
        d,
        0.6,
        [-0.62, 0.62],
        f,
        (q) => f + 0.1 + 0.035 * Math.abs(Math.sin(q * 19)) + 0.02 * Math.sin(q * 5),
        (_, up) => (up ? [0.2, 0.36, 0.2] : [0.07, 0.15, 0.12]),
        40,
      );
      ridge(
        d,
        s.depth - 0.14,
        [-s.half, s.half],
        f,
        (q) => f + 0.045 + 0.022 * Math.abs(Math.sin(q * 47)) + 0.025 * Math.cos(q * TAU),
        (q, up) => (up ? (q > 0.5 ? [0.3, 0.5, 0.16] : [0.22, 0.3, 0.24]) : [0.08, 0.16, 0.1]),
        70,
      );
      for (const [b, h, tint] of [
        [-1.04, 0.2, [0.94, 0.42, 0.5]],
        [-0.9, 0.14, [0.97, 0.76, 0.2]],
        [-0.76, 0.18, [0.95, 0.94, 0.9]],
        [-0.62, 0.11, [0.6, 0.45, 0.8]],
      ] as const) {
        const own = sheetOn(d, s.depth - 0.18, f, b);
        own.line(
          LEAF,
          [
            [0, 0],
            [0.01, h],
          ],
          0.006,
        );
        flower(own, 0.01, h + 0.02, 0.055, tint, 8);
      }

      // The king has dropped off, and so has the dog. Only the gardener is awake.
      const size = 0.56;
      const cross = 1.02;
      strung(d, [1.0, f + 0.01, 0.42], {
        puppet: sleepingKing,
        pose: { left: [0.06, -0.22, 0.06], right: [0.06, -0.2, 0.06] },
        size,
        cross,
        turn: -0.35,
        lean: -0.2,
      });
      strung(d, [1.02, f + 0.01, -0.5], {
        puppet: CAST.gardener,
        pose: { left: [0.12, 0.05, 0.16], right: [0.2, -0.05, 0.06], step: 0.12 },
        size,
        cross,
        turn: 0.5,
      });
      strung(d, [0.96, f + 0.01, 0.95], {
        puppet: CAST.night,
        pose: { left: [0.1, 0.04, 0.14], right: [0.16, 0.0, 0.08] },
        size,
        cross,
        turn: -0.45,
      });
      strung(d, [1.14, f + 0.01, 0.02], {
        puppet: dog,
        size: 0.46,
        cross: 0.98,
        turn: 0.35,
        low: true,
      });

      const RED: Vec3 = [0.5, 0.05, 0.07];
      for (const way of [1, -1])
        drape(d, {
          x: s.depth - 0.16,
          from: way * (s.half + 0.12),
          to: way * 0.12,
          top: s.crown + 0.12,
          low: f + 0.03,
          tight: 0.2,
          folds: 8,
          tint: (_, t) => times(RED, 1.1 - 0.3 * t),
          hem: GOLD,
        });
      valance(d, s.depth - 0.09, s.half + 0.1, s.crown + 0.08, 0.36, 5, RED, [0.42, 0.04, 0.07]);
      const front = d.at(0, 0, 0, 0);
      for (const [v, w, r, points] of [
        [-1.8, 1.25, 0.075, 5],
        [-1.82, 1.62, 0.05, 6],
        [-1.79, 1.95, 0.085, 5],
        [-1.72, 2.4, 0.06, 6],
        [-1.2, 2.66, 0.07, 5],
        [-0.72, 2.71, 0.045, 6],
      ] as const)
        for (const way of [1, -1])
          sheetOn(front, s.depth + 0.002, w, -v * way).area(
            GOLD,
            starOf(0, 0, r, 0.2 * way, points),
          );
      crest(d, s.depth + 0.015, 2.63, 0.16, false);
      footlights(d, s.depth + 0.16, f + 0.01, s.half + 0.1, 7, false);
    },
  };
}
