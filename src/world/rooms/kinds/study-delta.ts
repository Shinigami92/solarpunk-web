import { orb, slab, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { blend, matt, glaze, flap, type Flat } from './study-animals.ts';
import { INK, hanging, onBoard, sheet, scribble } from './study-paper.ts';

/** The river delta, as a relief on the wall and as lines for every map. */

interface River {
  line: readonly Flat[];
  from: number;
  to: number;
}

/** Arms of the river, from the hills (1) to the sea (0) and from side to side. */
const RIVERS: readonly River[] = [
  {
    line: [
      [0.6, 1],
      [0.53, 0.87],
      [0.59, 0.73],
      [0.5, 0.58],
    ],
    from: 0.017,
    to: 0.019,
  },
  {
    line: [
      [0.5, 0.58],
      [0.38, 0.5],
      [0.35, 0.36],
      [0.2, 0.27],
      [0.1, 0.146],
    ],
    from: 0.013,
    to: 0.014,
  },
  {
    line: [
      [0.35, 0.36],
      [0.38, 0.22],
      [0.322, 0.1],
    ],
    from: 0.009,
    to: 0.012,
  },
  {
    line: [
      [0.5, 0.58],
      [0.53, 0.44],
      [0.47, 0.3],
      [0.5, 0.068],
    ],
    from: 0.013,
    to: 0.016,
  },
  {
    line: [
      [0.5, 0.58],
      [0.63, 0.49],
      [0.66, 0.35],
      [0.8, 0.26],
      [0.912, 0.132],
    ],
    from: 0.013,
    to: 0.014,
  },
  {
    line: [
      [0.66, 0.35],
      [0.64, 0.2],
      [0.703, 0.117],
    ],
    from: 0.008,
    to: 0.011,
  },
  {
    line: [
      [0.12, 1],
      [0.2, 0.85],
      [0.36, 0.78],
      [0.55, 0.69],
    ],
    from: 0.005,
    to: 0.009,
  },
  {
    line: [
      [0.95, 0.96],
      [0.84, 0.81],
      [0.71, 0.77],
      [0.57, 0.7],
    ],
    from: 0.005,
    to: 0.008,
  },
];

const LAKES: readonly (readonly [number, number, number])[] = [
  [0.27, 0.42, 0.028],
  [0.44, 0.4, 0.017],
  [0.75, 0.42, 0.03],
  [0.57, 0.27, 0.018],
];

const coast = (u: number): number => 0.13 + 0.03 * Math.sin(u * 9 + 1) + 0.018 * Math.sin(u * 23);

/** The arms of the river on any board, for the relief and for the maps on the desk. */
export function rivers(
  d: Draft,
  wide: number,
  high: number,
  at: (x: number, y: number, v: number) => Vec3,
  tint: Vec3,
  steps = 18,
): void {
  glaze(d, tint);
  for (const { line, from, to } of RIVERS) {
    const points = curve(
      line.map(([u, v]): Vec3 => [(u - 0.5) * wide, (v - 0.5) * high, v]),
      steps,
    );
    d.grid(1, steps, false, (i, j, p) => {
      const c = points[j]!;
      const a = points[Math.max(0, j - 1)]!;
      const b = points[Math.min(steps, j + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const w = (from + ((to - from) * j) / steps) * wide * (i * 2 - 1) * 0.6;
      p.set(at(c[0] + ((b[1] - a[1]) / l) * w, c[1] - ((b[0] - a[0]) / l) * w, c[2]));
      p[3] = 0.55 + i * 0.01;
      p[4] = 1.5 + j * 0.01;
    });
  }
}

/** Height of the plain, which rises towards the hills. */
const land = (v: number): number => 0.022 + 0.018 * v;

/** Model of the delta: hills above, five arms of the river, reeds, and the sea below. */
export function relief(x: number, y: number, z: number, wide: number, high: number): Piece {
  return {
    x,
    y,
    z,
    large: true,
    draw(d, rng) {
      const spots = RIVERS.flatMap(({ line, from }) =>
        curve(
          line.map(([u, v]): Vec3 => [u * wide, v * high, 0]),
          20,
        ).map(([a, b]) => [a, b, from * wide * 0.7] as const),
      ).concat(LAKES.map(([u, v, r]) => [u * wide, v * high, r * wide] as const));
      const shore = (u: number, v: number): number =>
        spots.reduce(
          (least, [a, b, r]) => Math.min(least, Math.hypot(u * wide - a, v * high - b) - r),
          9,
        );
      // Two ranges of hills in the upper corners, with ridges that run down to the plain
      const hills = (u: number, v: number): number => {
        const side = Math.min(
          Math.hypot(u - 0.02, (v - 1.08) * 0.62),
          Math.hypot(u - 0.98, (v - 1.06) * 0.6),
        );
        const foot = Math.max(0, 1 - side / 0.36);
        const ridge = Math.abs(Math.sin(u * 19 + v * 8 + Math.sin(v * 13)));
        return foot ** 0.9 * (0.55 + 0.45 * ridge);
      };
      const level = (u: number, v: number): number => {
        if (v < coast(u)) return 0.01;
        const bank = Math.min(1, Math.max(0, (shore(u, v) - 0.035) / 0.1));
        // The model is sawn off at its edges, below the frame.
        const rim = Math.min(u * wide, (1 - u) * wide, (1 - v) * high);
        const up = 0.2 * hills(u, v) + 0.006 + 0.006 * Math.sin(u * 21) * Math.sin(v * 17);
        return land(v) - 0.006 + bank * Math.min(up, 0.03 + rim * 1.1);
      };
      const paint = (u: number, v: number): Vec3 => {
        const h = hills(u, v);
        if (shore(u, v) < 0.05) return [0.3, 0.46, 0.13];
        const meadow = blend(
          [0.5, 0.58, 0.22],
          [0.38, 0.52, 0.2],
          0.5 + 0.5 * Math.sin(u * 13 + v * 9),
        );
        const slope = blend(meadow, [0.62, 0.52, 0.32], Math.min(1, h * 2.2));
        // Drawn light from the upper left, as on old maps
        const e = 0.012;
        const lit =
          (level(u + e, v) - level(u - e, v)) * 9 - (level(u, v + e) - level(u, v - e)) * 7;
        const tone = Math.min(1.35, Math.max(0.6, 1.04 + lit));
        return [slope[0] * tone, slope[1] * tone, slope[2] * tone];
      };
      // The rows of the grid follow the coast, so that beach and water meet in a clean line.
      const [nx, ny, sea] = [48, 26, 4];
      const row = (u: number, j: number): number => {
        const c = coast(u);
        if (j <= sea) return (c * j) / sea - (j === sea ? 0.001 : 0);
        if (j === sea + 1) return c;
        return c + 0.026 + ((1 - c - 0.026) * (j - sea - 2)) / (ny - sea - 2);
      };
      matt(d, [1, 1, 1]);
      d.grid(
        nx,
        ny,
        false,
        (i, j, p) => {
          const u = i / nx;
          const v = row(u, j);
          p[0] = level(u, v);
          p[1] = (v - 0.5) * high;
          p[2] = (0.5 - u) * wide;
          p[3] = u * wide;
          p[4] = v * high;
        },
        (i, j) => {
          const u = i / nx;
          if (j <= sea) return blend([0.03, 0.2, 0.32], [0.16, 0.55, 0.58], (j / sea) ** 2);
          return j <= sea + 2 ? [0.86, 0.75, 0.5] : paint(u, row(u, j));
        },
      );
      const at = (px: number, py: number, v: number): Vec3 => [land(v) + 0.002, py, -px];
      rivers(d, wide, high, at, [0.06, 0.38, 0.5]);
      for (const [u, v, r] of LAKES) {
        const n = 14;
        const points = Array.from({ length: n }, (_, i): Vec3 => {
          const a = (i / n) * TAU;
          const q = r * wide * (1 + 0.15 * Math.sin(a * 2 + u * 30));
          return [
            land(v) + 0.002,
            (v - 0.5) * high + Math.sin(a) * q * 0.75,
            (0.5 - u) * wide - Math.cos(a) * q,
          ];
        });
        face(d, points, 1, 0, 0);
      }
      // Woods: small cones that stand on the model
      for (let k = 0; k < 620; k++) {
        const [u, v] = [rng.range(0.02, 0.98), rng.range(0.2, 0.97)];
        const dense = Math.sin(u * 15 + 1) * Math.cos(v * 12 + u * 7);
        if (dense < 0.36 || v < coast(u) + 0.05 || shore(u, v) < 0.06 || hills(u, v) > 0.5)
          continue;
        const [py, pz] = [(v - 0.5) * high, (0.5 - u) * wide];
        const r = rng.range(0.012, 0.019);
        const g = rng.range(0.8, 1.25);
        matt(d, [0.1 * g, 0.24 * g, 0.09 * g]);
        const low = level(u, v) - 0.003;
        d.tube(
          [
            [low, py, pz],
            [low + r * 2.4, py, pz],
          ],
          (t) => r * (1 - t),
          5,
        );
      }
      // Sails on the sea
      matt(d, [0.96, 0.94, 0.88]);
      for (const [u, v, s] of [
        [0.24, 0.045, 1],
        [0.42, 0.07, 0.8],
        [0.6, 0.035, 1.1],
        [0.79, 0.06, 0.9],
      ] as const) {
        const [py, pz] = [(v - 0.5) * high, (0.5 - u) * wide];
        const out = 0.024;
        flap(
          d,
          [out, py, pz + 0.004],
          [out, py + 0.05 * s, pz + 0.003],
          [out, py + 0.004, pz + 0.032 * s],
        );
        flap(
          d,
          [out, py, pz - 0.002],
          [out, py + 0.044 * s, pz],
          [out, py + 0.004, pz - 0.022 * s],
        );
      }
      // Frame
      wood(d, 0.45);
      const [w, h] = [wide / 2, high / 2];
      for (const s of [-1, 1]) {
        slab(d, 0.035, s * (h + 0.035) - 0.035, 0, 0.035, s * (h + 0.035) + 0.035, w + 0.07);
        slab(d, 0.034, -h, s * (w + 0.035), 0.034, h, 0.035);
      }
      // Pins for nests, with a thread along the way of the cranes
      const pins: [number, number, Vec3][] = [
        [0.27, 0.5, [0.86, 0.16, 0.1]],
        [0.42, 0.3, [0.86, 0.16, 0.1]],
        [0.6, 0.38, [0.95, 0.62, 0.1]],
        [0.76, 0.32, [0.12, 0.4, 0.7]],
        [0.16, 0.36, [0.95, 0.62, 0.1]],
        [0.84, 0.5, [0.86, 0.16, 0.1]],
      ];
      const head = (u: number, v: number): Vec3 => [
        land(v) + 0.055,
        (v - 0.5) * high,
        (0.5 - u) * wide,
      ];
      for (const [u, v, tint] of pins) {
        const [px, py, pz] = head(u, v);
        brass(d);
        d.tube(
          [
            [px - 0.05, py, pz],
            [px, py, pz],
          ],
          0.002,
          4,
        );
        glaze(d, tint);
        orb(d, px, py, pz, 0.013, { sides: 7, rows: 4 });
      }
      matt(d, [0.85, 0.2, 0.12]);
      const way = [
        [0.02, 0.2],
        [0.27, 0.5],
        [0.6, 0.38],
        [0.84, 0.5],
        [0.985, 0.9],
      ] as const;
      d.tube(
        way.map(([u, v]) => head(u, v)),
        0.0022,
        4,
      );
      // The small red house is this one.
      const [, hy, hz] = head(0.485, 0.47);
      matt(d, [0.72, 0.12, 0.06]);
      slab(d, 0.05, hy - 0.016, hz, 0.02, hy + 0.012, 0.022, 0, { bevel: 0 });
      matt(d, [0.2, 0.14, 0.1]);
      flap(
        d,
        [0.074, hy + 0.012, hz - 0.03],
        [0.074, hy + 0.012, hz + 0.03],
        [0.05, hy + 0.04, hz],
      );
      for (const [u, v, long] of [
        [0.7, 0.93, 0.34],
        [0.2, 0.62, 0.26],
        [0.86, 0.17, 0.22],
        [0.12, 0.03, 0.3],
      ] as const) {
        const b = hanging(0.085 - (v < 0.5 ? 0.04 : 0), (v - 0.5) * high, (0.5 - u) * wide);
        sheet(d, b, long, 0.05);
        matt(d, INK);
        strokes(
          d,
          { ...b, o: onBoard(b)(0, 0, 0.002) },
          scribble(rng, -long / 2 + 0.02, -0.008, long - 0.03, 0.017),
          0.0016,
        );
      }
    },
  };
}
