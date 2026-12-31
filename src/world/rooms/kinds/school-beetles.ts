import type { Random } from '../../random.ts';
import { cross, fine, orb, rod, slab, strokes, unit } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { disc, hoop, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import {
  CORAL,
  CREAM,
  flat,
  glaze,
  matt,
  mix,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { fern } from './seeds-plants.ts';
import { loft, tilted } from './study-animals.ts';
import { hanging, INK, scribble, sheet } from './study-paper.ts';
import { posed } from './workshop-things.ts';

/** Everything that half the class brought along in its pockets. */

export interface Bug {
  shell: Vec3;
  /** Spots, stripes or nothing on the shell. */
  mark?: 'spots' | 'stripes';
  dark?: Vec3;
  /** Jaws like antlers. */
  stag?: boolean;
}

export const BUGS = [
  { shell: [0.76, 0.12, 0.06], mark: 'spots', dark: [0.06, 0.05, 0.06] },
  { shell: [0.08, 0.36, 0.24], dark: [0.05, 0.12, 0.1] },
  { shell: [0.34, 0.16, 0.08], stag: true, dark: [0.12, 0.07, 0.05] },
  { shell: [0.86, 0.6, 0.12], mark: 'stripes', dark: [0.1, 0.07, 0.05] },
  { shell: [0.12, 0.26, 0.5], dark: [0.04, 0.08, 0.16] },
] as const satisfies readonly Bug[];

/** Beetle, 1 long without its feelers. It looks along x and stands on y = 0. */
export function bug(
  d: Draft,
  { shell, mark, dark = [0.08, 0.07, 0.07], stag = false }: Bug,
  detail = 1,
): void {
  const [sides, rows] = detail > 0.5 ? [16, 18] : [8, 8];
  loft(
    d,
    {
      line: [
        [-0.5, 0.15],
        [-0.3, 0.2],
        [0, 0.21],
        [0.2, 0.19],
        [0.34, 0.18],
        [0.46, 0.16],
        [0.52, 0.15],
      ],
      high: [0.02, 0.17, 0.2, 0.15, 0.115, 0.08, 0.02],
      wide: [0.04, 0.23, 0.27, 0.22, 0.17, 0.11, 0.02],
      sides,
      rows,
    },
    (up, t) => {
      if (up < -0.12) return shade(dark, 1.3);
      if (t > 0.8) return dark;
      if (t > 0.62) return mix(shell, dark, 0.62);
      if (up > 0.985) return shade(dark, 1.2);
      if (mark === 'stripes') return Math.sin(t * 30) > 0.2 ? dark : shell;
      return shade(shell, 0.86 + 0.22 * up);
    },
  );
  if (mark === 'spots') {
    matt(d, dark);
    for (const s of [-1, 1])
      for (const [a, q, r] of [
        [-0.28, 0.5, 0.05],
        [-0.06, 0.62, 0.062],
        [-0.12, 0.18, 0.045],
        [0.1, 0.36, 0.05],
      ] as const) {
        const w = Math.sin(q * 1.4) * 0.25;
        orb(d, a, 0.2 + Math.cos(q * 1.4) * 0.178, s * w, r, { sides: 7, rows: 4, tall: 0.45 });
      }
  }
  // The line between both wings
  if (detail > 0.5) {
    matt(d, shade(dark, 0.8));
    d.tube(
      [
        [-0.47, 0.19, 0],
        [-0.3, 0.362, 0],
        [-0.05, 0.408, 0],
        [0.12, 0.372, 0],
      ],
      0.007,
      4,
    );
  }
  matt(d, dark);
  for (const s of [-1, 1]) {
    for (const [a, reach, back] of [
      [0.24, 0.3, 0.16],
      [0.04, 0.36, -0.02],
      [-0.16, 0.38, -0.22],
    ] as const)
      d.tube(
        [
          [a, 0.12, s * 0.16],
          [a + back * 0.5, 0.2, s * (0.16 + reach * 0.5)],
          [a + back, 0.012, s * (0.14 + reach)],
          [a + back * 1.35, 0.008, s * (0.17 + reach)],
        ],
        (t) => 0.021 - 0.012 * t,
        detail > 0.5 ? 6 : 3,
      );
    d.tube(
      [
        [0.47, 0.18, s * 0.05],
        [0.58, 0.25, s * 0.12],
        [0.68, 0.23, s * 0.2],
      ],
      (t) => 0.007 + (t > 0.85 ? 0.012 : 0),
      detail > 0.5 ? 5 : 3,
    );
    if (stag)
      d.tube(
        [
          [0.49, 0.14, s * 0.05],
          [0.6, 0.15, s * 0.13],
          [0.72, 0.17, s * 0.1],
          [0.78, 0.18, s * 0.03],
        ],
        (t) => 0.026 - 0.016 * t,
        6,
      );
    glaze(d, [0.02, 0.02, 0.02]);
    orb(d, 0.445, 0.185, s * 0.085, 0.024, { sides: 7, rows: 5 });
    matt(d, dark);
  }
}

/** Giant beetle of paper and paste that climbs the wall. The class is a little proud of it. */
export function wallBeetle(
  x: number,
  y: number,
  z: number,
  turn: number,
  lean: number,
  size: number,
  look: Bug,
): Piece {
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      const up = unit([0, Math.cos(lean), Math.sin(lean)]);
      posed(d, [0.005, 0, 0], up, [1, 0, 0], (o) => bug(tilted(o, size), look));
    },
  };
}

/** Glass house on legs with moss, a branch and beetles who are guests here until Friday. */
export function terrarium(x: number, z: number, turn: number, half: number): Piece {
  const [low, high, deep] = [0.56, 1.12, 0.27];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep + 0.02, hz: half + 0.02, top: high },
    glow: { x: 0.35, y: high + 0.1, power: 1.1 },
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0, low - 0.05, 0, deep + 0.025, low, half + 0.025, 0, { bevel: 0.006 });
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          slab(d, a * (deep - 0.03), 0, b * (half - 0.03), 0.025, low - 0.05, 0.025, 0, flat);
      slab(d, 0, 0.16, 0, deep - 0.01, 0.185, half - 0.01, 0, flat);
      brass(d);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          rod(d, [a * deep, low, b * half], [a * deep, high, b * half], 0.009, 5);
      for (const y of [low + 0.005, high]) {
        for (const a of [-1, 1]) rod(d, [a * deep, y, -half], [a * deep, y, half], 0.009, 5);
        for (const b of [-1, 1]) rod(d, [-deep, y, b * half], [deep, y, b * half], 0.009, 5);
      }
      // Soil that rises towards the back, half covered with moss
      const ground = (a: number, b: number): number =>
        low + 0.062 + (deep - a) * (0.13 + 0.05 * Math.sin(b * 6 + 1) + 0.03 * Math.sin(b * 15));
      d.use('earth', [0.66, 0.5, 0.36], 0.3, 0.3);
      d.grid(
        7,
        24,
        false,
        (i, j, p) => {
          const a = (i / 7 - 0.5) * 2 * (deep - 0.008);
          const b = (j / 24 - 0.5) * 2 * (half - 0.01);
          // Rows run against z, so that the soil can be seen from above.
          p.set([a, ground(a, -b), -b, a, b]);
        },
        (i, j) =>
          Math.sin(i * 1.3 + j * 0.5) + Math.sin(j * 0.9) > 0.35
            ? [0.42, 0.66, 0.22]
            : [0.6, 0.46, 0.33],
      );
      matt(d, [0.28, 0.2, 0.13]);
      d.quad(
        [deep - 0.008, low + 0.004, half - 0.01],
        [deep - 0.008, low + 0.004, -half + 0.01],
        [deep - 0.008, low + 0.062, -half + 0.01],
        [deep - 0.008, low + 0.062, half - 0.01],
      );
      fine(d, () => {
        d.use('beam', [0.6, 0.46, 0.34], 0.4, 0.3);
        d.tube(
          [
            [-0.05, low + 0.08, -half * 0.7],
            [0.02, low + 0.2, -half * 0.25],
            [-0.03, low + 0.29, half * 0.2],
            [0.05, low + 0.46, half * 0.62],
          ],
          (t) => 0.026 - 0.014 * t,
          7,
        );
        d.tube(
          [
            [-0.03, low + 0.29, half * 0.2],
            [-0.1, low + 0.42, half * 0.05],
          ],
          (t) => 0.012 - 0.006 * t,
          5,
        );
        for (let k = 0; k < 15; k++) {
          const [a, b] = [
            rng.range(-deep + 0.06, deep - 0.06),
            rng.range(-half + 0.06, half - 0.06),
          ];
          matt(d, shade(k % 5 ? [0.2, 0.36, 0.09] : [0.5, 0.48, 0.44], rng.range(0.85, 1.25)));
          orb(d, a, ground(a, b) + 0.006, b, rng.range(0.022, 0.048), {
            sides: 9,
            rows: 5,
            tall: 0.6,
          });
        }
        fern(d.at(-0.13, ground(-0.13, -half * 0.62) - 0.01, -half * 0.62, 0), rng, 0.46);
        fern(d.at(-0.12, ground(-0.12, half * 0.36) - 0.01, half * 0.36, 1), rng, 0.4);
        // Grass along the back
        for (let k = 0; k < 26; k++) {
          const b = rng.range(-half + 0.06, half - 0.06);
          const tall = rng.range(0.12, 0.3);
          const lean = rng.range(-0.05, 0.05);
          matt(d, shade([0.36, 0.54, 0.18], rng.range(0.75, 1.3)));
          d.tube(
            [
              [-deep + 0.06, low + 0.06, b],
              [-deep + 0.07, low + 0.07 + tall * 0.6, b + lean * 0.4],
              [-deep + 0.09, low + 0.07 + tall, b + lean],
            ],
            (t) => 0.007 * (1 - t) + 0.0008,
            3,
          );
        }
        for (const [k, [a, y, b, spin]] of (
          [
            [0.16, 0, 0.1, 1.2],
            [0.12, 0, -half * 0.45, 2.6],
            [0.17, 0, half * 0.66, -0.7],
            [0.0, 0.15, -half * 0.2, 1.5],
          ] as const
        ).entries())
          bug(tilted(d.at(a, y ? low + 0.225 : ground(a, b) + 0.002, b, spin), 0.085), BUGS[k]!, 0);
        matt(d, CORAL);
        turned(
          d,
          0.05,
          ground(0.05, half * 0.32) + 0.002,
          half * 0.32,
          [
            [0.026, 0],
            [0.032, 0.012],
            [0, 0.01],
          ],
          9,
        );
      });
      fine(d, () => {
        for (const [k, b] of [-0.62, -0.2, 0.3].entries()) {
          matt(d, [SUN, TEAL, CORAL][k]!);
          slab(d, 0.02, 0.185, b * half, 0.17, 0.33 + k * 0.03, 0.16, 0, { bevel: 0.01 });
          sheet(d, hanging(0.1915, 0.27, b * half), 0.14, 0.07, CREAM);
          matt(d, INK);
          strokes(
            d,
            hanging(0.1928, 0.27, b * half),
            scribble(rng, -0.055, -0.008, 0.11, 0.022),
            0.0022,
          );
        }
      });
      // Its roof stands open a little. They are free to go.
      brass(d);
      posed(d, [-deep, high + 0.01, 0], unit([0.95, 0.32, 0]), unit([-0.32, 0.95, 0]), (o) => {
        brass(o);
        for (const b of [-half, half]) rod(o, [0, 0, b], [deep * 2, 0, b], 0.008, 5);
        rod(o, [deep * 2, 0, -half], [deep * 2, 0, half], 0.008, 5);
      });
      // The pane itself can't be seen. Two streaks of light say that it is there.
      matt(d, [0.9, 0.97, 0.96]);
      strokes(
        d,
        hanging(deep + 0.001, (low + high) / 2, 0),
        [0.3, 0.38].map((t): Vec2[] => [
          [half * t, -0.2],
          [half * t + 0.16, 0.2],
        ]),
        0.0025,
      );
    },
  };
}

/** Little cages of wire, each with one guest and a leaf. */
export function bugCages(d: Draft, rng: Random, count: number, step = 0.17): void {
  for (let k = 0; k < count; k++) {
    const b = (k - (count - 1) / 2) * step;
    const r = 0.052;
    brass(d);
    d.tube(hoop(0, 0.004, b, r, 14), 0.004, 4);
    d.tube(hoop(0, 0.115, b, r, 14), 0.0035, 4);
    for (let i = 0; i < 7; i++) {
      const [c, q] = [Math.cos((i / 7) * TAU) * r, b + Math.sin((i / 7) * TAU) * r];
      rod(d, [c, 0.004, q], [c, 0.117, q], 0.0014, 3);
    }
    glaze(d, [CORAL, SUN, TEAL, SKY][k % 4]!);
    turned(
      d,
      0,
      0.115,
      b,
      [
        [r + 0.004, 0],
        [r + 0.004, 0.018],
        [0, 0.02],
      ],
      14,
    );
    matt(d, [0.34, 0.52, 0.2]);
    disc(d, 0, 0.006, b, r * 0.92, 10);
    bug(tilted(d.at(0, 0.008, b, rng.range(0, TAU)), 0.068), BUGS[(k * 2 + 1) % BUGS.length]!, 0);
    matt(d, shade([0.34, 0.56, 0.2], 1.1));
    d.tube(
      [
        [0.01, 0.01, b - 0.02],
        [0.02, 0.06, b - 0.026],
        [0.0, 0.095, b - 0.01],
      ],
      (t) => 0.002 + 0.008 * Math.sin(t * Math.PI),
      4,
      0.5,
    );
  }
}

/** Large sheet about one beetle: what it is made of, and what it is called. */
export function bugPoster(x: number, y: number, z: number, turn: number, look: Bug): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      sheet(d, hanging(0.004, 0, 0), 0.62, 0.84, [0.95, 0.91, 0.78]);
      wood(d, 0.4);
      for (const s of [-1, 1])
        rod(d, [0.012, s * 0.425, -0.34], [0.012, s * 0.425, 0.34], 0.012, 7);
      posed(d, [0.006, -0.1, 0], [0, 1, 0], [1, 0, 0], (o) => {
        const own = tilted(o, 0.4);
        // Pressed flat, as beetles in books are
        const put = own.vertex.bind(own);
        own.vertex = (a, h, b, nx, ny, nz, u, v, w) =>
          put(a, h * 0.08, b, nx * 0.4, Math.max(0.3, ny), nz * 0.4, u, v, w);
        bug(own, look);
      });
      const b = hanging(0.0062, 0, 0);
      matt(d, INK);
      const lines: Vec2[][] = [];
      for (const [a, h, side] of [
        [0.05, 0.1, 1],
        [0.1, -0.08, 1],
        [-0.1, -0.16, -1],
        [-0.08, 0.05, -1],
        [0.14, -0.2, 1],
      ] as const) {
        lines.push([
          [a, h],
          [side * 0.21, h + 0.03],
        ]);
        lines.push(...scribble(rng, side > 0 ? 0.215 : -0.29, h + 0.024, 0.075, 0.014));
      }
      strokes(d, b, lines, 0.0018);
      matt(d, CORAL);
      strokes(d, b, scribble(rng, -0.2, 0.31, 0.4, 0.05), 0.0045);
      matt(d, INK);
      for (let k = 0; k < 2; k++)
        strokes(d, b, scribble(rng, -0.24, -0.33 - k * 0.032, 0.48, 0.016), 0.0018);
    },
  };
}

/** Magnifying glass on a bent arm, above whatever sits still for long enough. */
export function lens(d: Draft): void {
  wood(d, 0.2);
  turned(
    d,
    0,
    0,
    0,
    [
      [0.075, 0],
      [0.07, 0.022],
      [0.02, 0.03],
    ],
    14,
  );
  brass(d);
  d.tube(
    [
      [0, 0.02, 0],
      [-0.02, 0.17, 0],
      [0.04, 0.27, 0],
      [0.1, 0.27, 0],
    ],
    0.006,
    6,
  );
  const n: Vec3 = unit([-0.35, 0.94, 0]);
  const side: Vec3 = [0, 0, 1];
  d.tube(hoop(0.17, 0.245, 0, 0.075, 20, side, cross(n, side)), 0.008, 6);
  matt(d, CREAM);
  slab(d, 0.17, 0, 0, 0.08, 0.006, 0.08, 0, flat);
  bug(tilted(d.at(0.17, 0.006, 0, 0.6), 0.08), BUGS[0], 0);
}
