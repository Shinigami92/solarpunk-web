import type { Random } from '../../random.ts';
import { cross, fine, iron, orb, rod, rope, slab, strokes, unit } from '../../street/craft.ts';
import { brass, glow, wood } from '../../street/kinds.ts';
import { face, hoop, TAU } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import {
  CORAL,
  CREAM,
  flat,
  glaze,
  matt,
  onWallRound,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { ring } from './school-slate.ts';
import { hanging, INK, lying, scribble, sheet } from './study-paper.ts';
import { posed } from './workshop-things.ts';

/** Things that fall, roll, swing and shine, so that somebody asks why. */

/** Three legs, a string and a bag of sand, which draws what a swing looks like from above. */
export function sandPendulum(x: number, z: number): Piece {
  const tall = 1.72;
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.5, hz: 0.5, top: 0.6 },
    draw(d, rng) {
      const top: Vec3 = [0, tall, 0];
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.4;
        wood(d, k * 0.3);
        rod(
          d,
          [Math.cos(a) * 0.66, 0, Math.sin(a) * 0.66],
          [Math.cos(a) * -0.03, tall + 0.06, Math.sin(a) * -0.03],
          0.021,
          7,
        );
      }
      rope(d);
      d.tube(hoop(0, tall - 0.02, 0, 0.05, 10), 0.012, 5);
      wood(d, 0.2);
      slab(d, 0, 0, 0, 0.44, 0.02, 0.44, 0, { bevel: 0.004 });
      for (const s of [-1, 1]) {
        slab(d, s * 0.43, 0.02, 0, 0.014, 0.07, 0.44, 0, flat);
        slab(d, 0, 0.02, s * 0.43, 0.416, 0.07, 0.014, 0, flat);
      }
      matt(d, [0.18, 0.36, 0.4]);
      d.quad(
        [-0.416, 0.028, -0.416],
        [-0.416, 0.028, 0.416],
        [0.416, 0.028, 0.416],
        [0.416, 0.028, -0.416],
      );
      // What the sand has drawn so far
      matt(d, [0.93, 0.82, 0.56]);
      const path = Array.from({ length: 171 }, (_, k): Vec2 => {
        const t = k * 0.19;
        const q = Math.exp(-k * 0.0065);
        return [Math.sin(t) * 0.38 * q, Math.sin(t * 1.035 + 1.1) * 0.36 * q];
      });
      strokes(d, lying(0, 0.0285, 0, 0), [path], 0.0045);
      const bob: Vec3 = [0.23, 0.32, -0.14];
      rope(d);
      rod(d, top, [bob[0], bob[1] + 0.17, bob[2]], 0.003, 4);
      posed(d, bob, unit([0.96, 0.16, 0]), unit([-0.16, 0.95, 0.1]), (o) => {
        glaze(o, CORAL);
        turned(
          o,
          0,
          -0.1,
          0,
          [
            [0.006, 0],
            [0.02, 0.04],
            [0.075, 0.14],
            [0.08, 0.17],
            [0.07, 0.17],
            [0, 0.15],
          ],
          14,
        );
        rope(o);
        for (const s of [-1, 1]) rod(o, [s * 0.072, 0.07, 0], [0, 0.18, 0], 0.0025, 3);
      });
      matt(d, [0.93, 0.82, 0.56]);
      rod(d, [0.238, 0.21, -0.145], [0.24, 0.035, -0.147], 0.0022, 3);
      turned(
        d,
        0.24,
        0.028,
        -0.147,
        [
          [0.028, 0],
          [0, 0.018],
        ],
        9,
      );
      void rng;
    },
  };
}

/** Rails, funnels and buckets on a large board, for marbles on their way down. */
export function marbleRun(x: number, z: number, turn: number): Piece {
  const [half, low, high] = [1.02, 0.42, 2.0];
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      matt(d, [0.93, 0.9, 0.8]);
      slab(d, 0.012, low, 0, 0.012, high, half, 0, { bevel: 0.004 });
      wood(d, 0.4);
      for (const y of [low, high])
        slab(d, 0.018, y - 0.015, 0, 0.018, y + 0.015, half + 0.02, 0, flat);
      const at = (a: number, y: number): Vec3 => [0.07, y, -a];
      const runs: readonly (readonly [Vec2, Vec2, Vec3])[] = [
        [[-0.86, 1.86], [0.05, 1.7], CORAL],
        [[0.3, 1.63], [-0.42, 1.44], SUN],
        [[-0.68, 1.36], [0.5, 1.14], TEAL],
        [[0.78, 1.08], [0.0, 0.9], SKY],
        [[-0.24, 0.84], [-0.82, 0.66], CORAL],
        [[0.58, 1.72], [0.88, 1.5], TEAL],
        [[-0.1, 0.6], [0.7, 0.5], SUN],
      ];
      for (const [[a0, y0], [a1, y1], tint] of runs) {
        const [p, q] = [at(a0, y0), at(a1, y1)];
        const u = unit([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
        const n = cross([1, 0, 0], u);
        const up: Vec3 = n[1] > 0 ? n : [-n[0], -n[1], -n[2]];
        matt(d, tint);
        for (const side of [-1, 1])
          d.quad(
            ...((side > 0
              ? [
                  [0.026, 0.024],
                  [0, 0],
                ]
              : [
                  [0, 0],
                  [-0.026, 0.024],
                ]
            ).flatMap(([o, h], k) => {
              const move = (m: Vec3): Vec3 => [m[0] + o!, m[1] + up[1] * h!, m[2] + up[2] * h!];
              return k ? [move(q), move(p)] : [move(p), move(q)];
            }) as [Vec3, Vec3, Vec3, Vec3]),
          );
        d.tube([at(a0, y0 - 0.004), at(a1, y1 - 0.004)], 0.011, 6);
        wood(d, 0.5);
        for (const t of [0.18, 0.82]) {
          const [a, y] = [a0 + (a1 - a0) * t, y0 + (y1 - y0) * t - 0.012];
          rod(d, [0.02, y, -a], [0.072, y, -a], 0.006, 5);
        }
      }
      const funnel = (a: number, y: number, tint: Vec3): void => {
        glaze(d, tint);
        turned(
          d,
          0.085,
          y,
          -a,
          [
            [0.013, 0],
            [0.013, 0.05],
            [0.06, 0.11],
            [0.055, 0.11],
            [0.01, 0.052],
            [0.009, 0],
          ],
          12,
        );
      };
      funnel(0.2, 1.52, SKY);
      funnel(-0.56, 1.36, CORAL);
      funnel(0.66, 1.12, SUN);
      // A wheel with cups, and a bell at the very end
      for (const [a, y, r, tint] of [
        [0.72, 0.8, 0.13, CORAL],
        [-0.62, 1.62, 0.09, TEAL],
      ] as const) {
        matt(d, tint);
        onWallRound(
          d,
          0.05,
          y,
          -a,
          [
            [r, 0],
            [r, 0.014],
            [0, 0.014],
          ],
          16,
        );
        for (let k = 0; k < 6; k++) {
          const q = (k / 6) * TAU;
          matt(d, CREAM);
          slab(
            d,
            0.075,
            y + Math.sin(q) * r * 0.82 - 0.013,
            -a + Math.cos(q) * r * 0.82,
            0.013,
            y + Math.sin(q) * r * 0.82 + 0.013,
            0.016,
            0,
            flat,
          );
        }
        brass(d);
        rod(d, [0.02, y, -a], [0.1, y, -a], 0.009, 6);
      }
      brass(d);
      turned(
        d,
        0.08,
        0.5,
        -0.86,
        [
          [0.042, 0],
          [0.034, 0.012],
          [0.026, 0.045],
          [0, 0.055],
        ],
        12,
      );
      rod(d, [0.02, 0.57, -0.86], [0.08, 0.57, -0.86], 0.005, 4);
      fine(d, () => {
        for (const [a, y] of [
          [-0.5, 1.812],
          [0.02, 1.575],
          [-0.2, 1.285],
          [0.32, 1.19],
          [0.4, 0.99],
          [-0.6, 0.745],
          [0.35, 0.56],
        ] as const) {
          glaze(d, rng.pick(ACCENTS));
          orb(d, 0.07, y + 0.015, -a, 0.016, { sides: 8, rows: 6 });
        }
        matt(d, INK);
        strokes(
          d,
          hanging(0.026, 0, 0),
          [
            ...scribble(rng, -0.92, 1.05, 0.3, 0.05),
            ...scribble(rng, -0.92, 0.95, 0.2, 0.05),
            [
              [0.36, 1.5],
              [0.44, 1.42],
              [0.42, 1.46],
            ],
            [
              [0.44, 1.42],
              [0.39, 1.42],
            ],
          ],
          0.003,
        );
      });
      wood(d, 0.3);
      slab(d, 0.09, low - 0.02, 0, 0.09, low + 0.0, half, 0, { bevel: 0.004 });
      matt(d, CORAL);
      slab(d, 0.175, low, 0, 0.007, low + 0.05, half, 0, flat);
    },
  };
}

/** Bridge of thin sticks between two stacks of blocks. So far it carries eleven books and a cat. */
export function stickBridge(d: Draft, rng: Random, half: number): void {
  const [w, rise] = [0.07, 0.17];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      matt(d, ACCENTS[(k * 2 + (s > 0 ? 1 : 0)) % ACCENTS.length] as Vec3);
      slab(d, s * (half + 0.045), k * 0.045, 0, 0.055, k * 0.045 + 0.044, 0.09, (k - 1) * 0.08, {
        bevel: 0.004,
      });
    }
  }
  const y = 0.137;
  const n = 8;
  const top = (k: number): number => y + rise * Math.sin(((k + 0.5) / n) * Math.PI) ** 0.6;
  const a = (k: number): number => -half - 0.02 + (k / n) * (half * 2 + 0.04);
  wood(d, 0.6);
  for (const s of [-w, w]) {
    rod(d, [a(0), y, s], [a(n), y, s], 0.0055, 4);
    for (let k = 0; k < n; k++) {
      const mid = (a(k) + a(k + 1)) / 2;
      rod(d, [a(k), y, s], [mid, top(k), s], 0.004, 4);
      rod(d, [mid, top(k), s], [a(k + 1), y, s], 0.004, 4);
      if (k < n - 1)
        rod(d, [mid, top(k), s], [(a(k + 1) + a(k + 2)) / 2, top(k + 1), s], 0.0045, 4);
    }
  }
  for (let k = 0; k <= n * 2; k++)
    rod(d, [a(k / 2), y + 0.004, -w], [a(k / 2), y + 0.004, w], 0.004, 4);
  for (let k = 0; k < n; k += 2)
    rod(d, [(a(k) + a(k + 1)) / 2, top(k), -w], [(a(k) + a(k + 1)) / 2, top(k), w], 0.004, 4);
  matt(d, [0.98, 0.97, 0.92]);
  for (let k = 1; k < n; k++)
    for (const s of [-w, w])
      orb(d, a(k), y + rng.range(-0.002, 0.002), s, 0.009, { sides: 5, rows: 3 });
}

/** Prism in the light of a small lamp. The rainbow lies on a sheet of paper, and nobody has coloured it. */
export function prism(d: Draft): void {
  sheet(d, lying(0.1, 0.002, 0, 0), 0.62, 0.4, [0.98, 0.97, 0.93]);
  const colours: readonly Vec3[] = [
    [0.86, 0.14, 0.1],
    [0.94, 0.46, 0.1],
    [0.96, 0.8, 0.16],
    [0.24, 0.62, 0.24],
    [0.14, 0.42, 0.78],
    [0.36, 0.2, 0.62],
  ];
  const [from, y]: [Vec2, number] = [[-0.03, 0], 0.0045];
  for (const [k, tint] of colours.entries()) {
    const lean = (q: number): number => -0.3 + q * 0.085;
    d.use('emissive', tint, 0, 0.06);
    face(
      d,
      [
        [from[0], y, from[1] - 0.004],
        [from[0] + 0.4, y, from[1] + lean(k) * 0.4],
        [from[0] + 0.4, y, from[1] + lean(k + 1) * 0.4],
        [from[0], y, from[1] + 0.004],
      ],
      0,
      1,
      0,
    );
  }
  d.use('emissive', [1, 0.96, 0.86], 0, 0.1);
  face(
    d,
    [
      [-0.05, y, 0.004],
      [-0.3, y, 0.075],
      [-0.3, y, 0.085],
      [-0.05, y, 0.012],
    ],
    0,
    1,
    0,
  );
  d.use('ceramic', [0.76, 0.92, 0.96], 0, 0.3);
  const corner = (k: number, h: number): Vec3 => [
    -0.04 + Math.cos((k / 3) * TAU + Math.PI / 6) * 0.045,
    h,
    Math.sin((k / 3) * TAU + Math.PI / 6) * 0.045,
  ];
  for (let k = 0; k < 3; k++)
    d.quad(corner(k + 1, 0.004), corner(k, 0.004), corner(k, 0.11), corner(k + 1, 0.11));
  face(
    d,
    [0, 1, 2].map((k) => corner(k, 0.11)),
    0,
    1,
    0,
  );
  iron(d);
  slab(d, -0.36, 0, 0.1, 0.045, 0.02, 0.035, -0.28, { bevel: 0.004 });
  rod(d, [-0.4, 0.06, 0.112], [-0.3, 0.06, 0.083], 0.028, 10);
  glow(d);
  orb(d, -0.296, 0.06, 0.082, 0.018, { sides: 7, rows: 5 });
}

/** Question of today, written large. Below it are the answers, and all of them are crossed out. */
export function question(d: Draft, b: { o: Vec3; right: Vec3; up: Vec3 }, rng: Random): void {
  matt(d, SUN);
  // A very large question mark, with a small sun as its point
  strokes(
    d,
    b,
    [
      [
        ...ring(0, 0.2, 0.2, Math.PI * 0.95, -Math.PI * 0.28, 16),
        [0.07, 0.0],
        [0.0, -0.1],
        [0, -0.19],
      ],
    ],
    0.022,
  );
  strokes(d, b, [ring(0, -0.33, 0.04)], 0.02);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    strokes(
      d,
      b,
      [
        [
          [Math.cos(a) * 0.075, -0.33 + Math.sin(a) * 0.075],
          [Math.cos(a) * 0.105, -0.33 + Math.sin(a) * 0.105],
        ],
      ],
      0.006,
    );
  }
  // Ideas on the left: what holds the moon, and how large is nothing
  matt(d, CREAM);
  strokes(
    d,
    b,
    [
      ring(-0.98, 0.2, 0.17),
      ring(-0.55, 0.32, 0.055),
      ring(-0.98, 0.2, 0.46, -0.35, 0.75, 14),
      [
        [-0.8, 0.24],
        [-0.63, 0.29],
      ],
      [
        [-0.66, 0.31],
        [-0.63, 0.29],
        [-0.655, 0.265],
      ],
    ],
    0.0055,
  );
  matt(d, SKY);
  strokes(
    d,
    b,
    [ring(-1.03, 0.24, 0.045), ring(-0.92, 0.16, 0.06), ring(-0.95, 0.29, 0.028)],
    0.005,
  );
  matt(d, CREAM);
  for (let k = 0; k < 3; k++) {
    const y = -0.12 - k * 0.12;
    strokes(d, b, scribble(rng, -1.22, y, 0.62, 0.055), 0.0048);
    if (k < 2) {
      matt(d, CORAL);
      strokes(
        d,
        b,
        [
          [
            [-1.25, y + 0.03],
            [-0.58, y + 0.02],
          ],
        ],
        0.006,
      );
      matt(d, CREAM);
    }
  }
  // On the right a tree that asks back, a swing and a tower with dark windows
  matt(d, [0.56, 0.8, 0.5]);
  strokes(
    d,
    b,
    [
      ring(0.62, 0.24, 0.13, 0, TAU, 9),
      ring(0.74, 0.31, 0.1, 0, TAU, 8),
      ring(0.72, 0.17, 0.09, 0, TAU, 8),
    ],
    0.0055,
  );
  matt(d, CREAM);
  strokes(
    d,
    b,
    [
      [
        [0.67, 0.1],
        [0.66, -0.08],
      ],
      [
        [0.71, 0.09],
        [0.72, -0.08],
      ],
      [
        [0.5, -0.08],
        [1.3, -0.08],
      ],
      [
        [1.02, -0.08],
        [1.02, 0.42],
        [1.22, 0.42],
        [1.22, -0.08],
      ],
    ],
    0.0055,
  );
  for (let k = 0; k < 8; k++) {
    matt(d, k === 2 || k === 5 ? SUN : [0.5, 0.56, 0.54]);
    const [a, y] = [1.055 + (k % 2) * 0.085, 0.31 - (k >> 1) * 0.1];
    strokes(
      d,
      b,
      [
        [
          [a, y],
          [a + 0.045, y],
          [a + 0.045, y + 0.055],
          [a, y + 0.055],
          [a, y],
        ],
      ],
      0.005,
    );
  }
  matt(d, CREAM);
  for (let k = 0; k < 2; k++)
    strokes(d, b, scribble(rng, 0.45, -0.22 - k * 0.12, 0.8, 0.05), 0.0045);
}

/** Two pans on a beam: a feather, and what weighs as much. */
export function balance(d: Draft, rng: Random): void {
  wood(d, 0.2);
  slab(d, 0, 0, 0, 0.09, 0.022, 0.13, 0, { bevel: 0.005 });
  brass(d);
  turned(
    d,
    0,
    0.022,
    0,
    [
      [0.03, 0],
      [0.012, 0.03],
      [0.01, 0.3],
      [0.018, 0.315],
      [0, 0.33],
    ],
    10,
  );
  const tip = 0.028;
  rod(d, [0, 0.31 + tip, -0.18], [0, 0.31 - tip, 0.18], 0.006, 5);
  for (const s of [-1, 1]) {
    const y = 0.31 - s * tip;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU;
      rod(
        d,
        [0, y, s * 0.18],
        [Math.cos(a) * 0.055, y - 0.19, s * 0.18 + Math.sin(a) * 0.055],
        0.0015,
        3,
      );
    }
    turned(
      d,
      0,
      y - 0.205,
      s * 0.18,
      [
        [0.03, 0],
        [0.062, 0.016],
        [0.058, 0.017],
        [0, 0.006],
      ],
      14,
    );
    if (s > 0)
      for (let k = 0; k < 4; k++) {
        glaze(d, shade([0.46, 0.44, 0.4], rng.range(0.8, 1.2)));
        orb(d, Math.cos(k * 2) * 0.02, y - 0.182, s * 0.18 + Math.sin(k * 2) * 0.02, 0.016, {
          sides: 6,
          rows: 4,
          tall: 0.7,
        });
      }
    else {
      matt(d, [0.9, 0.92, 0.9]);
      d.sheet(
        2,
        6,
        0.001,
        (i, j, p) => {
          const t = j / 6;
          p.set([
            -0.05 + t * 0.12,
            y - 0.185 + 0.05 * Math.sin(t * 2),
            s * 0.18 + (i - 1) * 0.017 * Math.sin(Math.PI * (t * 0.9 + 0.08)),
            t,
            i * 0.1,
          ]);
        },
        () => matt(d, [0.92, 0.94, 0.92]),
        () => matt(d, [0.8, 0.84, 0.84]),
      );
    }
  }
}
