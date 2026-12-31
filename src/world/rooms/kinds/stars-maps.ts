import type { Random } from '../../random.ts';
import { type Board, bow, iron, rod, slab, strokes } from '../../street/craft.ts';
import { bookStack } from '../../street/goods.ts';
import { brass } from '../../street/kinds.ts';
import { face, hoop, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { tableLamp } from './home-seats.ts';
import {
  CREAM,
  flat,
  glaze,
  lie,
  matt,
  mix,
  openBook,
  panel,
  shade,
  turned,
} from './home-things.ts';
import { GOLD, NIGHT } from './stars-brass.ts';
import { figure, FIGURES, starOn } from './stars-sky.ts';
import { INK, lying, scribble } from './study-paper.ts';
import { mug } from './workshop-things.ts';

/** Paper, books and lamps of the room with the great telescope. */

export const EMBER: Vec3 = [0.86, 0.36, 0.14];
export const HONEY: Vec3 = [0.98, 0.68, 0.24];
export const walnut = (d: Draft, seed = 0.4, tone = 1): void =>
  void d.use('beam', [0.74 * tone, 0.55 * tone, 0.42 * tone], 0.1, seed);

const COVERS: readonly Vec3[] = [
  [0.12, 0.26, 0.5],
  [0.62, 0.2, 0.12],
  [0.84, 0.58, 0.2],
  [0.1, 0.36, 0.36],
  [0.34, 0.16, 0.34],
  [0.82, 0.76, 0.62],
  [0.16, 0.18, 0.26],
];

/** Row of books that nobody sees from behind. */
function spines(d: Draft, rng: Random, y: number, from: number, to: number, deep: number): void {
  let z = from;
  const end = rng.chance(0.25) ? from + (to - from) * rng.range(0.55, 0.8) : to;
  while (z < end - 0.03) {
    const thick = Math.min(end - z, rng.range(0.028, 0.066));
    const high = 0.3 * rng.range(0.7, 1);
    const x = deep - rng.range(0.03, 0.06);
    const [a, b] = [z + 0.001, z + thick - 0.001];
    matt(d, shade(rng.pick(COVERS), rng.range(0.8, 1.2)));
    d.quad([x, y, b], [x, y, a], [x, y + high, a], [x, y + high, b]);
    d.quad([x - 0.16, y, a], [x, y, a], [x, y + high, a], [x - 0.16, y + high, a]);
    if (y < 1.7) {
      matt(d, [0.84, 0.78, 0.64]);
      d.quad([x - 0.16, y + high, a], [x - 0.16, y + high, b], [x, y + high, b], [x, y + high, a]);
    }
    if (rng.chance(0.45)) {
      matt(d, GOLD);
      const e = y + high * rng.range(0.6, 0.8);
      panel(d, x + 0.0012, e, e + 0.016, a, b);
    }
    z += thick;
  }
}

/** Books up to the ceiling, with a few things between them that came from far away. */
export function bookcase(x: number, z: number, turn: number, half: number, tall: number): Piece {
  const deep = 0.34;
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: tall }],
    draw(d, rng) {
      walnut(d, 0.3);
      slab(d, 0.012, 0, 0, 0.012, tall, half, 0, flat);
      slab(d, deep / 2 + 0.01, 0, 0, deep / 2 + 0.02, 0.09, half, 0, { bevel: 0.01 });
      slab(d, deep / 2 + 0.02, tall - 0.06, 0, deep / 2 + 0.04, tall, half + 0.02, 0, {
        bevel: 0.015,
      });
      const fields = Math.round((half * 2) / 0.86);
      const wide = (half * 2) / fields;
      const levels = [0.09, 0.47, 0.85, 1.23, 1.61, 1.99].filter((y) => y < tall - 0.36);
      for (let k = 0; k <= fields; k++) {
        walnut(d, (k * 0.37) % 1);
        const b = -half + 0.018 + (k / fields) * (half * 2 - 0.036);
        slab(d, deep / 2, 0, b, deep / 2, tall - 0.04, 0.018, 0, flat);
      }
      for (let k = 0; k < fields; k++) {
        const [a, b] = [-half + k * wide + 0.04, -half + (k + 1) * wide - 0.04];
        levels.forEach((y, j) => {
          walnut(d, ((k + j) * 0.29) % 1);
          slab(d, deep / 2, y, (a + b) / 2, deep / 2 - 0.006, y + 0.022, wide / 2 - 0.02, 0, flat);
          const own = (k * 5 + j * 3) % 11;
          if (own === 4) {
            spines(d, rng, y + 0.022, a, a + wide * 0.4, deep);
            treasure(d.at(deep * 0.55, y + 0.022, b - 0.17, 0), rng, k + j);
          } else spines(d, rng, y + 0.022, a, b, deep);
        });
      }
      brass(d);
      rod(d, [deep + 0.05, tall - 0.34, -half], [deep + 0.05, tall - 0.34, half], 0.013, 7);
    },
  };
}

/** Stone from the sky, hourglass, or a small globe of the moon. */
function treasure(d: Draft, rng: Random, kind: number): void {
  if (kind % 3 === 0) {
    walnut(d, 0.7);
    slab(d, 0, 0, 0, 0.06, 0.02, 0.09, 0, { bevel: 0.005 });
    matt(d, [0.2, 0.17, 0.17]);
    d.grid(8, 5, true, (i, j, p) => {
      const a = (-(i % 8) / 8) * TAU;
      const b = (j / 5 - 0.5) * Math.PI;
      const r = 0.075 * (1 + 0.2 * Math.sin((i % 8) * 2.3 + j * 1.9));
      p.set([
        Math.cos(a) * Math.cos(b) * r,
        0.085 + Math.sin(b) * r * 0.85,
        Math.sin(a) * Math.cos(b) * r,
      ]);
    });
    return;
  }
  if (kind % 3 === 1) {
    brass(d);
    for (const y of [0, 0.2])
      turned(
        d,
        0,
        y,
        0,
        [
          [0.055, 0],
          [0.055, 0.015],
          [0, 0.015],
        ],
        12,
      );
    for (let k = 0; k < 3; k++)
      rod(
        d,
        [Math.cos(k * 2.1) * 0.046, 0, Math.sin(k * 2.1) * 0.046],
        [Math.cos(k * 2.1) * 0.046, 0.21, Math.sin(k * 2.1) * 0.046],
        0.005,
        4,
      );
    glaze(d, [0.72, 0.84, 0.86]);
    turned(
      d,
      0,
      0.015,
      0,
      [
        [0.034, 0],
        [0.038, 0.04],
        [0.006, 0.09],
        [0.036, 0.145],
        [0.034, 0.185],
      ],
      12,
    );
    return;
  }
  brass(d);
  turned(
    d,
    0,
    0,
    0,
    [
      [0.05, 0],
      [0.045, 0.012],
      [0.01, 0.03],
      [0.01, 0.07],
    ],
    12,
  );
  d.use('plaster', [0.9, 0.88, 0.82], 0.4, 0.4);
  d.grid(
    12,
    8,
    true,
    (i, j, p) => {
      const a = (-(i % 12) / 12) * TAU;
      const b = (j / 8 - 0.5) * Math.PI;
      p.set([
        Math.cos(a) * Math.cos(b) * 0.078,
        0.14 + Math.sin(b) * 0.078,
        Math.sin(a) * Math.cos(b) * 0.078,
      ]);
    },
    () => shade([0.9, 0.88, 0.82], rng.range(0.7, 1.05)),
  );
}

/** Small drawings for everything that somebody has seen up there. */
const SEEN: readonly ((rng: Random) => Vec2[][])[] = [
  () => [bow(0, 0, 0.032, 0, TAU, 14), bow(0, 0, 0.055, 0, TAU, 18, 0.32)],
  // A comet
  () => [
    bow(-0.03, 0, 0.012, 0, TAU, 8),
    [
      [-0.016, 0.006],
      [0.06, 0.03],
    ],
    [
      [-0.016, 0],
      [0.066, 0.008],
    ],
    [
      [-0.016, -0.006],
      [0.056, -0.014],
    ],
  ],
  // A spiral of stars
  () =>
    [0, Math.PI].map((from) =>
      Array.from({ length: 12 }, (_, i): Vec2 => {
        const a = from + i * 0.42;
        return [Math.cos(a) * i * 0.005, Math.sin(a) * i * 0.0036];
      }),
    ),
  // The moon
  () => [bow(0, 0, 0.034, 0.9, TAU - 0.9, 14), bow(0.024, 0, 0.03, 1.25, TAU - 1.25, 12)],
  // Two stars that dance around each other
  () => [
    bow(-0.02, 0, 0.01, 0, TAU, 8),
    bow(0.024, 0.005, 0.016, 0, TAU, 10),
    bow(0, 0, 0.05, 0.4, 2.6, 8, 0.5),
  ],
  // A heap of dots
  (rng) =>
    Array.from({ length: 9 }, (): Vec2[] => {
      const [a, b] = [rng.range(-0.034, 0.034), rng.range(-0.03, 0.03)];
      return [
        [a, b],
        [a + 0.006, b + 0.002],
      ];
    }),
];

const ASK: Vec2[][] = [
  [
    [-0.022, 0.024],
    [-0.014, 0.044],
    [0.006, 0.05],
    [0.022, 0.036],
    [0.018, 0.016],
    [0.002, 0.002],
    [0, -0.016],
  ],
  [
    [0, -0.034],
    [0.001, -0.042],
  ],
];

/**
 * The list of everything that somebody has ever found up there: a roll of paper along the wall.
 * Four things on it have a question mark instead of a name.
 */
export function foundList(x: number, z: number, turn: number, half: number): Piece {
  const [low, high] = [1.02, 2.12];
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      const out = (b: number): number => 0.075 + 0.012 * Math.sin(b * 4);
      matt(d, [0.95, 0.9, 0.76]);
      const n = Math.round(half * 10);
      d.grid(n, 1, false, (i, j, p) => {
        const b = half - (i / n) * half * 2;
        p.set([out(b), low + (high - low) * j, b, i / n, j]);
      });
      matt(d, [0.7, 0.66, 0.56]);
      d.grid(n, 1, false, (i, j, p) => {
        const b = -half + (i / n) * half * 2;
        p.set([out(b) - 0.002, low + (high - low) * j, b, i / n, j]);
      });
      for (const s of [-1, 1]) {
        walnut(d, 0.4 + s * 0.2);
        rod(
          d,
          [0.06, low - 0.14, s * (half + 0.03)],
          [0.06, high + 0.14, s * (half + 0.03)],
          0.024,
          9,
        );
        matt(d, [0.92, 0.87, 0.73]);
        rod(
          d,
          [0.06, low, s * (half + 0.03)],
          [0.06, high, s * (half + 0.03)],
          0.05 + (s > 0 ? 0.035 : 0),
          14,
        );
        brass(d);
        for (const y of [low - 0.05, high + 0.05]) {
          rod(d, [0, y, s * (half + 0.03)], [0.06, y, s * (half + 0.03)], 0.01, 5);
          rod(
            d,
            [0.06, y - 0.014, s * (half + 0.03)],
            [0.06, y + 0.014, s * (half + 0.03)],
            0.034,
            10,
          );
        }
      }
      const columns = Math.floor((half * 2 - 0.2) / 0.44);
      const rows = 6;
      const open = [3, 10, 16, 21];
      for (let c = 0; c < columns; c++)
        for (let r = 0; r < rows; r++) {
          const u = -half + 0.2 + c * 0.44;
          const y = high - 0.13 - r * 0.172;
          const b: Board = { o: [out(-u) + 0.003, y, -u], right: [0, 0, -1], up: [0, 1, 0] };
          const k = c * rows + r;
          matt(d, k % 5 === 2 ? [0.6, 0.2, 0.1] : [0.12, 0.2, 0.42]);
          strokes(d, b, SEEN[(k * 5 + c) % SEEN.length]!(rng), 0.0026);
          const own = open.indexOf(k);
          const at: Board = { ...b, o: [out(-u - 0.17) + 0.003, y, -u - 0.17] };
          if (own < 0) {
            matt(d, INK);
            strokes(d, at, scribble(rng, -0.09, -0.012, rng.range(0.17, 0.25), 0.03), 0.0022);
          } else {
            // Nobody has given this one a name yet.
            matt(d, [0.9, 0.42, 0.06]);
            strokes(d, at, ASK, 0.0062, 1.25);
            strokes(
              d,
              { ...b, o: [out(-u - 0.08) + 0.002, y, -u - 0.08] },
              [bow(0, 0, 0.19, 0, TAU, 26, 0.42)],
              0.0035,
            );
          }
        }
    },
  };
}

/** Round chart of the sky in blue and gold, in a frame. */
export function skyChart(
  x: number,
  y: number,
  z: number,
  turn: number,
  r: number,
  kind: keyof typeof FIGURES,
): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      const h = r * 1.22;
      walnut(d, 0.5);
      for (const s of [-1, 1]) {
        slab(d, 0.014, -h - 0.02, s * (r * 1.12 + 0.01), 0.018, h + 0.02, 0.02, 0, flat);
        slab(d, 0.014, s * h - 0.02, 0, 0.018, s * h + 0.02, r * 1.12 + 0.03, 0, flat);
      }
      matt(d, [0.94, 0.89, 0.75]);
      panel(d, 0.012, -h, h, -r * 1.12, r * 1.12);
      const b: Board = { o: [0.014, r * 0.12, 0], right: [0, 0, -1], up: [0, 1, 0] };
      matt(d, NIGHT);
      face(
        d,
        Array.from({ length: 36 }, (_, k): Vec3 => [
          0.0135,
          r * 0.12 + Math.sin((k / 36) * TAU) * r,
          -Math.cos((k / 36) * TAU) * r,
        ]),
        1,
        0,
        0,
      );
      matt(d, [1.1, 0.74, 0.26]);
      strokes(
        d,
        b,
        [
          bow(0, 0, r * 0.98, 0, TAU, 40),
          bow(0, 0, r * 0.66, 0, TAU, 30),
          bow(0, 0, r * 0.33, 0, TAU, 20),
          bow(r * 0.16, r * 0.1, r * 0.72, 0, TAU, 32),
          ...Array.from({ length: 12 }, (_, k): Vec2[] => {
            const a = (k / 12) * TAU;
            return [
              [Math.cos(a) * r * 0.33, Math.sin(a) * r * 0.33],
              [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98],
            ];
          }),
        ],
        0.0018,
      );
      const white = (o: Draft): void => void o.use('plaster', [1.5, 1.4, 1.1], 0, 0.4);
      const front: Board = { ...b, o: [0.016, r * 0.12, 0] };
      figure(d, front, kind, 0, 0, r * 0.72, white, [1.3, 0.86, 0.3]);
      for (let k = 0; k < 46; k++) {
        const a = rng.range(0, TAU);
        const q = r * 0.95 * Math.sqrt(rng.next());
        starOn(d, front, Math.cos(a) * q, Math.sin(a) * q, r * rng.range(0.008, 0.02), 2);
      }
      matt(d, INK);
      strokes(
        d,
        { ...b, o: [0.014, -h + r * 0.11, 0] },
        scribble(rng, -r * 0.5, 0, r, r * 0.09),
        0.002,
      );
    },
  };
}

/** Low chest with flat drawers for maps, and work for a whole night on top of it. */
export function mapChest(x: number, z: number, turn: number, half: number): Piece {
  const top = 0.86;
  const deep = 0.42;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep, hz: half, top },
    glow: { x: -0.12, y: top + 0.36, z: -half + 0.26, power: 1.4 },
    draw(d, rng) {
      walnut(d, 0.35);
      slab(d, 0, 0.06, 0, deep - 0.03, top - 0.04, half - 0.03, 0, flat);
      slab(d, 0, 0, 0, deep - 0.06, 0.06, half - 0.06, 0, flat);
      slab(d, 0, top - 0.04, 0, deep, top, half, 0, { bevel: 0.01 });
      for (let k = 0; k < 6; k++)
        for (const s of [-1, 1]) {
          const y = 0.09 + k * 0.121;
          walnut(d, (k * 0.31 + s * 0.2 + 1) % 1, 1.14);
          slab(
            d,
            deep - 0.024,
            y,
            s * (half / 2 - 0.008),
            0.012,
            y + 0.11,
            half / 2 - 0.025,
            0,
            flat,
          );
          brass(d);
          for (const b of [-0.22, 0.22])
            rod(
              d,
              [deep, y + 0.055, s * half * 0.5 + b * half - 0.03],
              [deep, y + 0.055, s * half * 0.5 + b * half + 0.03],
              0.011,
              6,
            );
        }
      // Open map of the sky, held down by what was at hand
      const mapAt = d.at(0.03, top, 0.16, 0.06);
      matt(mapAt, [0.12, 0.22, 0.44]);
      lie(mapAt, 0, 0.003, 0, 0.32, 0.52);
      const b = lying(0, 0.0035, 0, 0);
      const ink = (o: Draft): void => void o.use('plaster', [1.4, 1.3, 1.05], 0, 0.4);
      figure(mapAt, b, 'whale', -0.2, 0.03, 0.26, ink, [1.2, 0.82, 0.32]);
      figure(mapAt, b, 'kite', 0.2, 0.1, 0.18, ink, [1.2, 0.82, 0.32]);
      matt(mapAt, [1.1, 0.76, 0.3]);
      strokes(mapAt, b, [bow(0, 0, 0.28, 0, TAU, 36), bow(0.1, 0.02, 0.2, 0, TAU, 30)], 0.0014);
      ink(mapAt);
      for (let k = 0; k < 40; k++)
        starOn(
          mapAt,
          b,
          rng.range(-0.48, 0.48),
          rng.range(-0.29, 0.29),
          rng.range(0.003, 0.007),
          2,
        );
      tableLamp(d, -0.12, top, -half + 0.26, NIGHT, EMBER, 1.3);
      mug(d, 0.2, top, -half + 0.42, HONEY);
      bookStack(d, rng, -0.18, top, half - 0.24, 4);
      openBook(d, 0.12, top, -half + 0.72, Math.PI + 0.2, [0.5, 0.18, 0.12]);
      brass(d);
      for (const s of [-1, 1])
        rod(d, [0.24, top + 0.01, 0.62], [0.36, top + 0.012, 0.62 + s * 0.045], 0.005, 5);
      for (let k = 0; k < 3; k++) {
        matt(d, mix(CREAM, HONEY, k * 0.2));
        rod(
          d,
          [-0.28 + k * 0.075, top + 0.034, -0.3],
          [-0.28 + k * 0.075, top + 0.034, 0.34],
          0.034,
          10,
        );
      }
    },
  };
}

/** Two small street lamps for the talk with those who make the lamps: one that dazzles, one that does not. */
export function lampTalk(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    glow: { x: 0.16, y: 0.42, z: 0.26, power: 0.7 },
    draw(d) {
      walnut(d, 0.6);
      slab(d, 0.14, -0.04, 0, 0.14, 0, 0.56, 0, { bevel: 0.008 });
      brass(d);
      for (const b of [-0.42, 0.42]) {
        slab(d, 0.012, -0.22, b, 0.012, -0.03, 0.014, 0, flat);
        rod(d, [0.02, -0.2, b], [0.22, -0.05, b], 0.008, 5);
      }
      for (const s of [-1, 1]) {
        iron(d);
        turned(
          d,
          0.14,
          0,
          s * 0.26,
          [
            [0.06, 0],
            [0.055, 0.015],
            [0.014, 0.03],
            [0.01, 0.4],
          ],
          10,
        );
        d.use('emissive', [1, 0.78, 0.44], 0, 0.7);
        if (s > 0) {
          turned(
            d,
            0.14,
            0.38,
            0.26,
            [
              [0.004, 0],
              [0.042, 0.012],
              [0.042, 0.03],
            ],
            12,
          );
          matt(d, [0.05, 0.22, 0.24]);
          turned(
            d,
            0.14,
            0.4,
            0.26,
            [
              [0.1, 0],
              [0.09, 0.03],
              [0.03, 0.06],
              [0, 0.066],
            ],
            14,
          );
          // What it lights: a neat circle on the ground
          matt(d, [1.2, 0.86, 0.36]);
          d.tube(hoop(0.14, 0.004, 0.26, 0.115, 20), 0.003, 3);
        } else {
          turned(
            d,
            0.14,
            0.39,
            -0.26,
            [
              [0.01, 0],
              [0.06, 0.05],
              [0.055, 0.09],
              [0, 0.12],
            ],
            12,
          );
          // Red pencil: not like this
          matt(d, [0.86, 0.16, 0.08]);
          for (const [a, b] of [
            [-1, 1],
            [1, -1],
          ] as const)
            rod(d, [0.24, 0.33, -0.26 + a * 0.1], [0.24, 0.53, -0.26 + b * 0.1], 0.008, 5);
        }
      }
    },
  };
}

/** Phases of the moon as a row of round tiles. */
export function moonRow(x: number, y: number, z: number, turn: number, r: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d) {
      for (let k = 0; k < 7; k++) {
        const b = (3 - k) * r * 2.5;
        glaze(d, [0.09, 0.17, 0.36]);
        turnedOnWall(d, b, r, 0.02);
        const lit = k / 6;
        // The lit part lies between the edge and an ellipse.
        matt(d, [1.2, 1.12, 0.9]);
        const n = 14;
        const q = r * 0.84;
        const points: Vec3[] = [];
        const way = k <= 3 ? 1 : -1;
        const t = k <= 3 ? lit * 2 : (1 - lit) * 2;
        if (t < 0.02) continue;
        for (let i = 0; i <= n; i++) {
          const a = -Math.PI / 2 + (i / n) * Math.PI;
          points.push([0.0225, Math.sin(a) * q, b - way * Math.cos(a) * q]);
        }
        for (let i = 1; i < n; i++) {
          const a = Math.PI / 2 - (i / n) * Math.PI;
          points.push([0.0225, Math.sin(a) * q, b - way * Math.cos(a) * q * (1 - 2 * t)]);
        }
        crescent(d, points, n);
      }
    },
  };
}

function turnedOnWall(d: Draft, b: number, r: number, out: number): void {
  const n = 22;
  const at = (k: number, x: number): Vec3 => [
    x,
    Math.sin((k / n) * TAU) * r,
    b - Math.cos((k / n) * TAU) * r,
  ];
  face(
    d,
    Array.from({ length: n }, (_, k) => at(k, out)),
    1,
    0,
    0,
  );
  for (let k = 0; k < n; k++) d.quad(at(k, 0), at(k + 1, 0), at(k + 1, out), at(k, out));
}

/** Strips between both edges, because a crescent is not convex. */
function crescent(d: Draft, points: readonly Vec3[], n: number): void {
  for (let i = 0; i < n; i++) {
    const [a, b] = [points[i]!, points[i + 1]!];
    const other = (k: number): Vec3 =>
      k === 0 ? points[0]! : k === n ? points[n]! : points[2 * n - k]!;
    face(d, [a, b, other(i + 1), other(i)], 1, 0, 0);
  }
}
