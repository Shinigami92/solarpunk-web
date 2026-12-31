import { type Board, strokes } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { matt, turned } from './home-things.ts';
import { band } from './stars-brass.ts';
import { scribble } from './study-paper.ts';

/** Painted skies: a ceiling with one real night on it, and the opening for the telescope. */

const INK: Vec3 = [1.5, 0.98, 0.32];

/** Star with points, flat on a ceiling or on a wall. `right` x `up` has to point to the viewer. */
export function starOn(
  d: Draft,
  b: Board,
  x: number,
  y: number,
  r: number,
  points: number,
  lean = 0,
): void {
  const at = (u: number, v: number): Vec3 => [
    b.o[0] + b.right[0] * (x + u) + b.up[0] * (y + v),
    b.o[1] + b.right[1] * (x + u) + b.up[1] * (y + v),
    b.o[2] + b.right[2] * (x + u) + b.up[2] * (y + v),
  ];
  if (points < 3) {
    d.quad(at(-r, 0), at(0, -r), at(r, 0), at(0, r));
    return;
  }
  const n: Vec3 = [
    b.right[1] * b.up[2] - b.right[2] * b.up[1],
    b.right[2] * b.up[0] - b.right[0] * b.up[2],
    b.right[0] * b.up[1] - b.right[1] * b.up[0],
  ];
  face(
    d,
    Array.from({ length: points * 2 }, (_, i) => {
      const q = i % 2 ? r * (points > 5 ? 0.45 : 0.32) : r;
      const a = lean + (i / (points * 2)) * TAU;
      return at(Math.cos(a) * q, Math.sin(a) * q);
    }),
    ...n,
  );
}

/** Pictures in the sky that only this city knows: points, and which of them belong together. */
export const FIGURES: Record<
  'tree' | 'whale' | 'tram' | 'heron' | 'kite' | 'snail',
  readonly [points: readonly Vec2[], lines: readonly (readonly number[])[]]
> = {
  // The first tree of the city
  tree: [
    [
      [0, -0.62],
      [0.02, -0.16],
      [-0.34, 0.08],
      [-0.44, 0.4],
      [-0.14, 0.66],
      [0.2, 0.62],
      [0.46, 0.34],
      [0.32, 0.04],
      [0.04, 0.24],
      [-0.24, -0.66],
      [0.26, -0.64],
    ],
    [
      [0, 1, 8],
      [1, 2, 3, 4, 5, 6, 7, 1],
      [9, 0, 10],
    ],
  ],
  whale: [
    [
      [-0.62, -0.02],
      [-0.3, 0.22],
      [0.14, 0.2],
      [0.46, 0.02],
      [0.66, 0.24],
      [0.82, 0.12],
      [0.5, -0.12],
      [0.04, -0.2],
      [-0.4, -0.18],
      [-0.28, 0.44],
    ],
    [
      [0, 1, 2, 3, 4, 5, 3],
      [3, 6, 7, 8, 0],
      [1, 9],
    ],
  ],
  tram: [
    [
      [-0.6, -0.2],
      [-0.6, 0.18],
      [0.6, 0.18],
      [0.6, -0.2],
      [-0.34, -0.32],
      [0.34, -0.32],
      [0, 0.44],
      [-0.16, 0.18],
      [0.16, 0.18],
    ],
    [
      [0, 1, 7, 8, 2, 3, 5, 4, 0],
      [7, 6, 8],
    ],
  ],
  heron: [
    [
      [-0.1, -0.7],
      [-0.06, -0.2],
      [-0.4, 0.0],
      [0.1, 0.12],
      [0.02, 0.44],
      [0.14, 0.6],
      [0.46, 0.54],
      [0.08, -0.68],
    ],
    [
      [0, 1, 7],
      [1, 2, 3, 1],
      [3, 4, 5, 6],
    ],
  ],
  kite: [
    [
      [0, 0.5],
      [0.34, 0.12],
      [0, -0.4],
      [-0.34, 0.12],
      [0.2, -0.62],
      [0.02, -0.84],
      [0.24, -1.0],
    ],
    [
      [0, 1, 2, 3, 0],
      [0, 2, 4, 5, 6],
      [1, 3],
    ],
  ],
  snail: [
    [
      [-0.5, -0.3],
      [0.3, -0.3],
      [0.5, 0.0],
      [0.58, 0.24],
      [0.36, -0.1],
      [0.1, 0.24],
      [-0.2, 0.26],
      [-0.36, 0],
      [-0.1, -0.12],
      [0.02, 0.08],
    ],
    [
      [0, 1, 2, 3],
      [4, 5, 6, 7, 8, 9],
    ],
  ],
};

/** Draws one of them with its lines and stars. */
export function figure(
  d: Draft,
  b: Board,
  kind: keyof typeof FIGURES,
  x: number,
  y: number,
  size: number,
  star: (d: Draft) => void,
  line: Vec3 = INK,
): void {
  const [points, lines] = FIGURES[kind];
  matt(d, line);
  const put = (k: number): Vec2 => [x + points[k]![0] * size, y + points[k]![1] * size];
  strokes(
    d,
    b,
    lines.map((way) => way.map(put)),
    0.0055 * Math.min(1.2, size),
  );
  star(d);
  points.forEach((_, k) =>
    starOn(d, b, ...put(k), (0.05 + 0.025 * ((k * 7) % 3)) * size, 4, 0.785),
  );
}

const pale = (d: Draft): void => void d.use('emissive', [1, 0.96, 0.86], 0, 0.06);
export const shining = (d: Draft): void => void d.use('emissive', [1, 0.92, 0.74], 0, 0.12);

/** The sky of the night in which the first tree of the city was planted, around one middle. */
export function nightCeiling(
  room: Room,
  [cx, cz]: Vec2,
  hole: number,
  figures: readonly (readonly [keyof typeof FIGURES, number, number, number])[],
): Piece {
  const { x0, x1, z0, z1, height } = room;
  return {
    x: 0,
    z: 0,
    large: true,
    draw(d, rng) {
      const y = height - 0.004;
      const b: Board = { o: [0, y, 0], right: [1, 0, 0], up: [0, 0, 1] };
      const inside = (x: number, z: number, rim = 0.1): boolean =>
        x > x0 + rim &&
        x < x1 - rim &&
        z > z0 + rim &&
        z < z1 - rim &&
        Math.hypot(x - cx, z - cz) > hole + 0.04;
      // The milky way: a band of clouds, one above the other
      const way = (t: number): Vec2 => [
        x0 + (x1 - x0) * t,
        z1 - 1.2 - t * 5.6 + Math.sin(t * 5) * 0.6,
      ];
      for (let k = 0; k < 15; k++) {
        const [px, pz] = way((k + 0.5) / 15);
        const r = 0.42 + 0.2 * Math.sin(k * 2.1);
        d.use('plaster', k % 2 ? [0.2, 0.4, 0.98] : [0.17, 0.34, 0.88], 0, 0.4);
        const n = 14;
        const cloud = Array.from({ length: n }, (_, i): Vec3 => {
          const a = (i / n) * TAU;
          const q = r * (1 + 0.24 * Math.sin(a * 3 + k) + 0.12 * Math.sin(a * 5 + k * 2));
          return [
            Math.min(x1 - 0.02, Math.max(x0 + 0.02, px + Math.cos(a) * q * 1.3)),
            height - 0.0015 - (k % 3) * 0.0004,
            pz + Math.sin(a) * q,
          ];
        });
        if (cloud.every(([px1, , pz1]) => inside(px1, pz1, 0))) face(d, cloud, 0, -1, 0);
      }
      // Thin lines of gold: circles around the pole, and the hours
      matt(d, INK);
      const lines: Vec2[][] = [];
      const clip = (points: readonly Vec2[]): void => {
        let part: Vec2[] = [];
        for (const p of points) {
          if (inside(...p)) part.push(p);
          else {
            if (part.length > 1) lines.push(part);
            part = [];
          }
        }
        if (part.length > 1) lines.push(part);
      };
      for (const [r, dx, dz] of [
        [hole + 0.62, 0, 0],
        [3.1, 0, 0],
        [4.5, 0, 0],
        [6.2, 0, 0],
        [3.7, 0.85, 0.7],
      ] as const) {
        const n = Math.round(r * 16);
        clip(
          Array.from({ length: n + 1 }, (_, i): Vec2 => [
            cx + dx + Math.cos((i / n) * TAU) * r,
            cz + dz + Math.sin((i / n) * TAU) * r,
          ]),
        );
      }
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * TAU + 0.06;
        const from = k % 2 ? 3.1 : hole + 0.1;
        clip(
          Array.from({ length: 24 }, (_, i): Vec2 => {
            const q = from + i * 0.38;
            return [cx + Math.cos(a) * q, cz + Math.sin(a) * q];
          }),
        );
      }
      strokes(d, { ...b, o: [0, y + 0.001, 0] }, lines, 0.0048);
      const marks: Vec2[][] = [];
      for (let k = 0; k < 120; k++) {
        const a = (k / 120) * TAU + 0.06;
        const long = k % 5 ? 0.05 : 0.11;
        const [p, q]: Vec2[] = [4.5, 4.5 + long].map((r): Vec2 => [
          cx + Math.cos(a) * r,
          cz + Math.sin(a) * r,
        ]) as [Vec2, Vec2];
        if (inside(...p!) && inside(...q!)) marks.push([p!, q!]);
      }
      strokes(d, b, marks, 0.004);

      const far = (x: number, z: number): boolean =>
        figures.every(([, fx, fz, size]) => Math.hypot(fx - x, fz - z) > size * 0.8);
      for (let k = 0; k < 330; k++) {
        let [px, pz] = [rng.range(x0, x1), rng.range(z0, z1)];
        if (k > 190) {
          const [wx, wz] = way(rng.next());
          [px, pz] = [wx + rng.range(-0.3, 0.3), wz + rng.range(-0.62, 0.62) * rng.next()];
        }
        if (!inside(px, pz) || !far(px, pz)) continue;
        const big = k < 190 && k % 9 === 0;
        if (k % 27 === 0) shining(d);
        else pale(d);
        starOn(d, b, px, pz, big ? rng.range(0.07, 0.11) : rng.range(0.014, 0.032), big ? 4 : 2);
      }
      for (const [kind, fx, fz, size] of figures) {
        figure(d, { ...b, o: [0, y - 0.0015, 0] }, kind, fx, fz, size, shining);
        // Its name, written very small
        matt(d, INK);
        strokes(
          d,
          { ...b, o: [fx, y, fz] },
          scribble(rng, -size * 0.3, -size * 0.98, size * 0.7, 0.07),
          0.0045,
        );
      }
    },
  };
}

/** Round opening of the dome: a ring of brass, copper shutters with their ribs, and the free sky. */
export function domeEye(room: Room, x: number, z: number, r: number, turn: number): Piece {
  const { height } = room;
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      const y = height - 0.012;
      const b: Board = { o: [0, y, 0], right: [1, 0, 0], up: [0, 0, 1] };
      // The deepest part first: a sky that gets lighter to one side
      const n = 40;
      const half = r * 0.36;
      const rows = 12;
      d.use('plaster', [1, 1, 1], 0, 0.4);
      d.grid(
        4,
        rows,
        false,
        (i, j, p) => {
          const v = (i / 4) * 2 - 1;
          const u = (j / rows) * 2 - 1;
          const w = Math.min(half, Math.sqrt(Math.max(0, 1 - u * u)) * r);
          p.set([u * r, y, v * w, u, v]);
        },
        (_, j) => {
          const t = j / rows;
          return [0.16 + 0.5 * t * t, 0.6 + 0.32 * t, 0.92];
        },
      );
      for (let k = 0; k < 34; k++) {
        const u = rng.range(-0.9, 0.7);
        const v = rng.range(-0.9, 0.9) * half;
        if (Math.hypot(u * r, v) > r - 0.06) continue;
        shining(d);
        starOn(d, { ...b, o: [0, y - 0.003, 0] }, u * r, v, k % 6 ? 0.013 : 0.04, k % 6 ? 2 : 4);
      }
      // Two shutters of copper. Their ribs meet above the telescope.
      for (const s of [-1, 1]) {
        for (let k = 0; k < 6; k++) {
          const [a0, a1] = [k, k + 1].map((i) => {
            const from = Math.asin(half / r);
            return from + (i / 6) * (Math.PI - 2 * from);
          }) as [number, number];
          const tone = 0.75 + 0.35 * Math.sin((k + 0.5) * 0.52);
          d.use('plaster', [0.2 * tone, 0.5 * tone, 0.52 * tone], 0, 0.4);
          const steps = 4;
          const rim: Vec3[] = Array.from({ length: steps + 1 }, (_, i): Vec3 => {
            const a = a0 + ((a1 - a0) * i) / steps;
            return [Math.cos(a) * r, y - 0.004, s * Math.sin(a) * r];
          });
          face(
            d,
            [
              ...rim,
              [Math.cos(a1) * r, y - 0.004, s * half],
              [Math.cos(a0) * r, y - 0.004, s * half],
            ],
            0,
            -1,
            0,
          );
          brass(d);
          d.tube(
            [
              [Math.cos(a1) * r, y - 0.012, s * half],
              [Math.cos(a1) * r, y - 0.03, s * (half + Math.sin(a1) * r) * 0.5],
              [Math.cos(a1) * r, y - 0.012, s * Math.sin(a1) * r],
            ],
            0.012,
            4,
          );
        }
        d.tube(
          [
            [-r * 0.94, y - 0.015, s * half],
            [0, y - 0.04, s * half],
            [r * 0.94, y - 0.015, s * half],
          ],
          0.022,
          6,
        );
      }
      // The ring on which the dome turns, with its rollers
      brass(d);
      band(d, [0, height - 0.05, 0], [0, 0, 1], [1, 0, 0], r + 0.09, 0.1, 0.1, n);
      d.use('beam', [0.5, 0.36, 0.27], 0.1, 0.4);
      band(d, [0, height - 0.03, 0], [0, 0, 1], [1, 0, 0], r + 0.19, 0.06, 0.1, n);
      brass(d);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        turned(
          d,
          Math.cos(a) * (r + 0.04),
          height - 0.135,
          Math.sin(a) * (r + 0.04),
          [
            [0, 0],
            [0.03, 0.004],
            [0.03, 0.03],
            [0.012, 0.035],
          ],
          8,
        );
      }
    },
  };
}
