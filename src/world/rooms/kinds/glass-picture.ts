import { rod, slab } from '../../street/craft.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { mix, shade } from './home-things.ts';
import { FLAT, matt } from './kitchen-things.ts';
import { grown } from './workshop-things.ts';
import { HUES, glowing } from './glass-things.ts';

/** The coloured window of the market, which took two winters. */

const LEAD: Vec3 = [0.035, 0.035, 0.04];

/** Counter-clockwise, as it is needed to let a pane grow or shrink. */
function ordered(line: readonly Vec2[]): readonly Vec2[] {
  const area = line.reduce((sum, [a, b], k) => {
    const [c, e] = line[(k + 1) % line.length]!;
    return sum + a * e - c * b;
  }, 0);
  return area > 0 ? line : line.toReversed();
}

/** Cuts off everything of an outline that lies outside of a rectangle. */
function clip(line: readonly Vec2[], [u0, v0]: Vec2, [u1, v1]: Vec2): Vec2[] {
  const sides: readonly ((p: Vec2) => number)[] = [
    ([u]) => u - u0,
    ([u]) => u1 - u,
    ([, v]) => v - v0,
    ([, v]) => v1 - v,
  ];
  let points = [...line];
  for (const side of sides) {
    const next: Vec2[] = [];
    points.forEach((p, k) => {
      const q = points[(k + 1) % points.length]!;
      const [a, b] = [side(p), side(q)];
      if (a >= 0) next.push(p);
      if (a >= 0 !== b >= 0) {
        const t = a / (a - b);
        next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    });
    points = next;
  }
  // Two corners in the same place would leave the sides without a direction.
  return points.filter((p, k) => {
    const q = points[(k + 1) % points.length]!;
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.012;
  });
}

export interface Panes {
  /** One piece of glass with lead around it. Higher levels lie in front of lower ones. */
  pane(level: number, tint: Vec3, line: readonly Vec2[], lead?: number): void;
}

/** Leaded glass on a plane: `at` puts a point of the picture and its height above it into the room. */
export function panesOn(
  d: Draft,
  at: (u: number, v: number, out: number) => Vec3,
  n: Vec3,
  light: number,
): Panes {
  let count = 0;
  return {
    pane(level, tint, line, lead = 0.008) {
      const outline = ordered(line);
      if (outline.length < 3) return;
      const low = 0.003 + level * 0.0028;
      matt(d, LEAD);
      face(
        d,
        grown(outline, lead * 0.7).map(([u, v]) => at(u, v, low)),
        ...n,
      );
      // No two pieces of glass are quite the same.
      const tone = 0.86 + ((count++ * 7) % 11) * 0.03;
      d.use('emissive', glowing(shade(tint, tone)), 0, light);
      face(
        d,
        grown(outline, -lead * 0.7).map(([u, v]) => at(u, v, low + 0.0014)),
        ...n,
      );
    },
  };
}

const box = (u0: number, v0: number, u1: number, v1: number): Vec2[] => [
  [u0, v0],
  [u1, v0],
  [u1, v1],
  [u0, v1],
];
const oval = (u: number, v: number, a: number, b = a, n = 12): Vec2[] =>
  Array.from({ length: n }, (_, k): Vec2 => {
    const t = (k / n) * TAU;
    return [u + Math.cos(t) * a, v + Math.sin(t) * b];
  });

const [RED, ORANGE, AMBER, LIME, GREEN, SEA, BLUE, COBALT, VIOLET, ROSE] = HUES as unknown as [
  Vec3,
  Vec3,
  Vec3,
  Vec3,
  Vec3,
  Vec3,
  Vec3,
  Vec3,
  Vec3,
  Vec3,
];
const CREAM: Vec3 = [0.9, 0.84, 0.62];
const MILK: Vec3 = [0.86, 0.88, 0.82];

/** Half the width of the picture and its height, without the border. */
const [HALF, TALL] = [1.9, 2.02];

function sky({ pane }: Panes): void {
  const [su, sv] = [0.62, 1.6];
  const rays = 22;
  const rings = [0.24, 0.42, 0.7, 1.08, 1.6, 3.4];
  const tints: readonly (readonly [Vec3, Vec3])[] = [
    [
      [0.95, 0.76, 0.26],
      [0.95, 0.62, 0.2],
    ],
    [
      [0.92, 0.6, 0.34],
      [0.88, 0.46, 0.36],
    ],
    [
      [0.74, 0.56, 0.62],
      [0.56, 0.56, 0.72],
    ],
    [
      [0.36, 0.58, 0.78],
      [0.26, 0.48, 0.72],
    ],
    [
      [0.14, 0.34, 0.66],
      [0.12, 0.26, 0.58],
    ],
  ];
  rings.slice(0, -1).forEach((r0, j) => {
    const r1 = rings[j + 1]!;
    for (let k = 0; k < rays; k++) {
      const [a, b] = [(k / rays) * TAU, ((k + 1) / rays) * TAU];
      const cell = clip(
        [
          [su + Math.cos(a) * r0, sv + Math.sin(a) * r0],
          [su + Math.cos(a) * r1, sv + Math.sin(a) * r1],
          [su + Math.cos(b) * r1, sv + Math.sin(b) * r1],
          [su + Math.cos(b) * r0, sv + Math.sin(b) * r0],
        ],
        [-HALF, 0.86],
        [HALF, TALL],
      );
      pane(0, tints[j]![k % 2]!, cell, 0.007);
    }
  });
  pane(1, [0.98, 0.84, 0.36], oval(su, sv, 0.24, 0.24, 20), 0.012);
}

type Roof = 'gable' | 'dome' | 'solar' | 'green';

/** Left and right side, height of the wall, roof, colour of the wall and of the roof. */
const HOUSES: readonly (readonly [number, number, number, Roof, Vec3, Vec3])[] = [
  [-1.9, -1.4, 1.36, 'gable', [0.8, 0.46, 0.24], RED],
  [-1.4, -0.86, 1.56, 'dome', [0.86, 0.72, 0.42], SEA],
  [-0.86, -0.42, 1.24, 'gable', [0.66, 0.34, 0.32], ORANGE],
  [-0.42, 0.12, 1.42, 'solar', [0.78, 0.76, 0.6], COBALT],
  [0.12, 0.62, 1.12, 'green', [0.84, 0.54, 0.3], GREEN],
  [0.62, 1.16, 1.2, 'dome', [0.6, 0.62, 0.72], VIOLET],
  [1.16, 1.9, 1.46, 'gable', [0.84, 0.66, 0.4], [0.6, 0.2, 0.14]],
];

function houses({ pane }: Panes): void {
  for (const [u0, u1, high, roof, wall, top] of HOUSES) {
    const [m, w] = [(u0 + u1) / 2, (u1 - u0) / 2];
    // The wall is laid from three upright pieces.
    for (let k = 0; k < 3; k++) {
      const [a, b] = [u0 + (k / 3) * w * 2, u0 + ((k + 1) / 3) * w * 2];
      pane(2, shade(wall, 0.85 + (k % 2) * 0.2), box(a, 0.4, b, high), 0.006);
    }
    if (roof === 'gable') {
      pane(2, top, [
        [u0 - 0.04, high],
        [m, high],
        [m, high + w * 1.05],
      ]);
      pane(2, shade(top, 1.25), [
        [m, high],
        [u1 + 0.04, high],
        [m, high + w * 1.05],
      ]);
    } else if (roof === 'dome')
      for (let k = 0; k < 4; k++) {
        const [a, b] = [Math.PI * (k / 4), Math.PI * ((k + 1) / 4)];
        const on = (t: number): Vec2 => [m + Math.cos(t) * w * 0.98, high + Math.sin(t) * w * 0.8];
        pane(
          2,
          shade(top, 0.8 + (k % 2) * 0.35),
          [[m, high], on(a), on((a + b) / 2), on(b)],
          0.006,
        );
      }
    else if (roof === 'solar')
      for (let k = 0; k < 4; k++)
        pane(
          2,
          shade(top, 1 + (k % 2) * 0.4),
          [
            [u0 + (k / 4) * w * 2, high],
            [u0 + ((k + 1) / 4) * w * 2, high],
            [u0 + ((k + 1) / 4) * w * 2 + 0.05, high + 0.2],
            [u0 + (k / 4) * w * 2 + 0.05, high + 0.2],
          ],
          0.006,
        );
    else
      for (let k = 0; k < 4; k++)
        pane(
          3,
          k % 2 ? LIME : top,
          oval(u0 + w * (0.3 + k * 0.47), high + 0.05 + (k % 2) * 0.04, 0.09, 0.1, 9),
          0.006,
        );
    // Lit windows with round tops
    const columns = w > 0.3 ? 3 : 2;
    for (let row = 0; row < 2; row++)
      for (let k = 0; k < columns; k++) {
        const u = u0 + ((k + 0.5) / columns) * w * 2;
        const v = high - 0.27 - row * 0.29;
        if (v < 0.92 || (row === 1 && k === 1)) continue;
        pane(
          4,
          (k + row) % 3 ? [0.96, 0.78, 0.34] : [0.5, 0.72, 0.78],
          [
            [u - 0.055, v],
            [u + 0.055, v],
            [u + 0.055, v + 0.12],
            [u + 0.03, v + 0.165],
            [u - 0.03, v + 0.165],
            [u - 0.055, v + 0.12],
          ],
          0.006,
        );
      }
  }
}

/** The square: rows of paving that get larger towards the front. */
function ground({ pane }: Panes): void {
  const rows = [0, 0.17, 0.31, 0.41, 0.48];
  const tones: readonly Vec3[] = [
    [0.62, 0.42, 0.26],
    [0.72, 0.54, 0.32],
    [0.5, 0.36, 0.34],
    [0.66, 0.5, 0.42],
  ];
  for (let j = 0; j < 4; j++) {
    const count = 9 + j * 3;
    for (let k = -1; k <= count; k++) {
      const wide = (HALF * 2) / count;
      const shift = (j % 2) * 0.5;
      const cell = clip(
        box(-HALF + (k + shift) * wide, rows[j]!, -HALF + (k + 1 + shift) * wide, rows[j + 1]!),
        [-HALF, 0],
        [HALF, 1],
      );
      pane(3, tones[(k * 3 + j * 2 + 8) % 4]!, cell, 0.006);
    }
  }
}

function tram({ pane }: Panes): void {
  const [u0, u1] = [0.98, 1.9];
  pane(5, CREAM, [
    [u0 + 0.05, 0.6],
    [u1, 0.6],
    [u1, 1.0],
    [u0 + 0.12, 1.0],
    [u0, 0.86],
    [u0, 0.68],
  ]);
  pane(6, RED, box(u0 + 0.04, 0.6, u1, 0.73), 0.006);
  for (let k = 0; k < 4; k++)
    pane(
      6,
      k % 2 ? BLUE : [0.5, 0.72, 0.8],
      box(u0 + 0.14 + k * 0.2, 0.77, u0 + 0.3 + k * 0.2, 0.95),
      0.006,
    );
  for (const u of [u0 + 0.22, u1 - 0.2]) pane(7, COBALT, oval(u, 0.59, 0.055, 0.055, 9), 0.006);
}

/** Stalls with striped awnings and heaps of fruit. */
function stalls({ pane }: Panes): void {
  const all: readonly (readonly [number, Vec3, readonly Vec3[]])[] = [
    [-1.42, RED, [ORANGE, LIME, RED]],
    [-0.56, SEA, [AMBER, VIOLET, GREEN]],
    [0.22, VIOLET, [ROSE, AMBER, LIME]],
  ];
  for (const [u, tint, fruit] of all) {
    const w = 0.33;
    for (const s of [-1, 1])
      pane(6, [0.5, 0.3, 0.16], box(u + s * w - 0.015, 0.3, u + s * w + 0.015, 0.86), 0.005);
    pane(6, [0.24, 0.16, 0.2], box(u - w + 0.02, 0.5, u + w - 0.02, 0.84), 0.005);
    for (let k = 0; k < 6; k++) {
      const [a, b] = [u - w - 0.03 + k * 0.12, u - w - 0.03 + (k + 1) * 0.12];
      const [c, e] = [u + (a - u) * 0.82, u + (b - u) * 0.82];
      pane(
        8,
        k % 2 ? CREAM : tint,
        [
          [a, 0.79],
          [(a + b) / 2, 0.755],
          [b, 0.79],
          [e, 0.97],
          [c, 0.97],
        ],
        0.006,
      );
    }
    for (let k = 0; k < 4; k++)
      pane(
        7,
        shade([0.62, 0.38, 0.2], 0.85 + (k % 2) * 0.3),
        box(u - w + k * w * 0.5, 0.3, u - w + (k + 1) * w * 0.5, 0.5),
        0.006,
      );
    for (let k = 0; k < 9; k++) {
      const row = k < 5 ? 0 : 1;
      const at = row ? (k - 6.5) * 0.12 : (k - 2) * 0.125;
      pane(
        8 + row,
        fruit[Math.floor(k / 1.8) % 3]!,
        oval(u + at, 0.535 + row * 0.07, 0.048, 0.048, 8),
        0.005,
      );
    }
  }
}

/** Somebody at the market. `basket` hangs at the side of the hand. */
function person(
  p: Panes,
  u: number,
  v: number,
  tall: number,
  robe: Vec3,
  hair: Vec3,
  skin: Vec3,
  way: 1 | -1,
): void {
  const s = tall;
  const at = (a: number, b: number): Vec2 => [u + a * s * way, v + b * s];
  p.pane(
    10,
    shade(robe, 0.72),
    [at(-0.17, 0), at(0, 0), at(0.02, 0.45), at(-0.1, 0.72), at(-0.15, 0.6)],
    0.006,
  );
  p.pane(
    10,
    robe,
    [at(0, 0), at(0.17, 0), at(0.14, 0.6), at(0.09, 0.72), at(-0.1, 0.72), at(0.02, 0.45)],
    0.006,
  );
  p.pane(
    11,
    shade(robe, 1.3),
    [at(0.05, 0.66), at(0.24, 0.42), at(0.29, 0.46), at(0.12, 0.7)],
    0.005,
  );
  p.pane(11, AMBER, [at(0.2, 0.28), at(0.38, 0.28), at(0.41, 0.4), at(0.17, 0.4)], 0.005);
  p.pane(11, hair, oval(...at(-0.02, 0.87), 0.115 * s, 0.13 * s, 10), 0.005);
  p.pane(12, skin, oval(...at(0.025, 0.85), 0.075 * s, 0.095 * s, 9), 0.004);
}

/** At the bottom, larger than all others: the man with the pipe. */
function blower({ pane }: Panes): void {
  const [u, v] = [1.06, 0.03];
  const at = (a: number, b: number): Vec2 => [u + a, v + b];
  pane(13, COBALT, [at(-0.17, 0), at(-0.02, 0), at(0, 0.36), at(-0.16, 0.36)]);
  pane(13, shade(COBALT, 1.3), [at(0.03, 0), at(0.19, 0), at(0.17, 0.36), at(0, 0.36)]);
  pane(
    13,
    [0.8, 0.24, 0.12],
    [
      at(-0.18, 0.34),
      at(0.19, 0.34),
      at(0.2, 0.62),
      at(0.11, 0.74),
      at(-0.1, 0.74),
      at(-0.2, 0.62),
    ],
  );
  pane(14, [0.72, 0.5, 0.24], [at(-0.12, 0.14), at(0.12, 0.14), at(0.1, 0.6), at(-0.09, 0.6)]);
  // Face, white beard and red cap. He looks to the left and blows.
  pane(15, [0.86, 0.6, 0.42], oval(u - 0.02, v + 0.86, 0.105, 0.125, 12));
  pane(16, MILK, [
    at(-0.13, 0.84),
    at(-0.1, 0.72),
    at(0.0, 0.66),
    at(0.09, 0.74),
    at(0.09, 0.9),
    at(0.04, 0.82),
    at(-0.05, 0.8),
  ]);
  pane(16, RED, [at(-0.13, 0.93), at(0.1, 0.92), at(0.1, 1.0), at(0.02, 1.05), at(-0.09, 1.02)]);
  pane(17, [0.16, 0.12, 0.12], oval(u - 0.075, v + 0.885, 0.014, 0.014, 6), 0.001);
  // Pipe, arms and the glass that begins to be something
  pane(
    17,
    [0.62, 0.66, 0.66],
    [at(-0.12, 0.8), at(-0.1, 0.835), at(-0.62, 0.33), at(-0.645, 0.355)],
    0.006,
  );
  pane(
    18,
    [0.9, 0.36, 0.16],
    [
      at(0.1, 0.68),
      at(0.14, 0.58),
      at(-0.12, 0.44),
      at(-0.29, 0.6),
      at(-0.26, 0.64),
      at(-0.1, 0.52),
    ],
  );
  pane(19, [0.86, 0.6, 0.42], oval(u - 0.28, v + 0.63, 0.034, 0.034, 8), 0.005);
  pane(19, [0.86, 0.6, 0.42], oval(u - 0.42, v + 0.52, 0.034, 0.034, 8), 0.005);
  pane(18, [1, 0.5, 0.12], oval(u - 0.72, v + 0.24, 0.13, 0.14, 14), 0.012);
  pane(19, [1, 0.82, 0.36], oval(u - 0.74, v + 0.27, 0.072, 0.08, 10), 0.004);
}

function border({ pane }: Panes): void {
  const w = 0.1;
  const tints: readonly Vec3[] = [AMBER, SEA, RED, COBALT, GREEN, VIOLET];
  const [nu, nv] = [20, 11];
  const [du, dv] = [((HALF + w) * 2) / nu, TALL / nv];
  for (let k = 0; k < nu; k++) {
    const u = -HALF - w + k * du;
    pane(1, tints[k % 6]!, box(u, -w, u + du, 0), 0.007);
    pane(1, tints[(k + 3) % 6]!, box(u, TALL, u + du, TALL + w), 0.007);
  }
  for (let k = 0; k < nv; k++) {
    pane(1, tints[(k + 1) % 6]!, box(-HALF - w, k * dv, -HALF, (k + 1) * dv), 0.007);
    pane(1, tints[(k + 4) % 6]!, box(HALF, k * dv, HALF + w, (k + 1) * dv), 0.007);
  }
}

/** The window in its frame. Its back hangs on the wall behind x = 0, and its lower edge is at `y`. */
export function marketWindow(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    large: true,
    glow: { x: 0.9, y: 1.1, power: 1.5 },
    draw(d) {
      const o = 0.03;
      const [w, low, high] = [HALF + 0.1, -0.1, TALL + 0.1];
      matt(d, LEAD);
      d.quad([o, low, w], [o, low, -w], [o, high, -w], [o, high, w]);
      const p = panesOn(d, (u, v, out) => [o + out, v, -u], [1, 0, 0], 0.08);
      sky(p);
      houses(p);
      ground(p);
      tram(p);
      stalls(p);
      person(p, -1.72, 0.06, 0.56, GREEN, [0.2, 0.12, 0.08], [0.5, 0.3, 0.18], 1);
      person(p, -0.98, 0.16, 0.5, ROSE, [0.7, 0.36, 0.12], [0.88, 0.66, 0.5], -1);
      person(p, -0.72, 0.04, 0.36, AMBER, [0.3, 0.16, 0.08], [0.88, 0.66, 0.5], 1);
      person(p, -0.14, 0.2, 0.48, BLUE, MILK, [0.7, 0.46, 0.3], 1);
      person(p, 1.62, 0.18, 0.46, VIOLET, [0.12, 0.08, 0.08], [0.36, 0.22, 0.15], -1);
      blower(p);
      border(p);
      // Frame of dark oak on two brackets, and bars that hold the weight
      d.use('beam', [0.46, 0.34, 0.26], 0.2, 0.3);
      for (const s of [-1, 1])
        slab(d, 0.05, low - 0.09, s * (w + 0.045), 0.05, high + 0.09, 0.045, 0, { bevel: 0.01 });
      slab(d, 0.05, high, 0, 0.05, high + 0.09, w + 0.01, 0, { bevel: 0.01 });
      slab(d, 0.08, low - 0.09, 0, 0.08, low, w + 0.12, 0, { bevel: 0.012 });
      matt(d, [0.08, 0.08, 0.09]);
      for (const v of [0.68, 1.36]) rod(d, [o + 0.066, v, -w], [o + 0.066, v, w], 0.0055, 4);
      for (const s of [-1, 1])
        slab(d, 0.06, low - 0.28, s * (w - 0.3), 0.06, low - 0.09, 0.03, 0, FLAT);
    },
  };
}

/** Houses at the canal from left to right: width, height, tint and roof. */
const ROW: readonly (readonly [number, number, Vec3, Roof])[] = [
  [0.34, 0.62, [0.84, 0.44, 0.3], 'gable'],
  [0.42, 0.5, [0.4, 0.62, 0.66], 'dome'],
  [0.3, 0.7, [0.86, 0.72, 0.4], 'gable'],
  [0.4, 0.56, [0.62, 0.36, 0.42], 'green'],
  [0.36, 0.66, [0.42, 0.56, 0.42], 'gable'],
  [0.44, 0.48, [0.8, 0.6, 0.5], 'dome'],
  [0.32, 0.6, [0.36, 0.5, 0.7], 'gable'],
];

/**
 * Long window with the street at the canal, laid from the glass of its old windows. The houses stand
 * on their own reflection.
 */
export function canalStreet(x: number, y: number, z: number, turn: number): Piece {
  const wide = ROW.reduce((sum, [w]) => sum + w, 0) + 0.4;
  const [half, low, high] = [wide / 2, -0.52, 0.98];
  return {
    x,
    y,
    z,
    turn,
    large: true,
    glow: { x: 0.7, y: 0.3, power: 1.1 },
    draw(d) {
      const o = 0.03;
      matt(d, LEAD);
      d.quad([o, low, half], [o, low, -half], [o, high, -half], [o, high, half]);
      const { pane } = panesOn(d, (u, v, out) => [o + out, v, -u], [1, 0, 0], 0.07);
      // Sky of long pieces, paler towards the roofs
      for (let j = 0; j < 4; j++)
        for (let k = -1; k < 7; k++) {
          const w = wide / 6.5;
          const from = -half + (k + (j % 2) * 0.5) * w;
          pane(
            0,
            mix([0.9, 0.84, 0.66], [0.26, 0.54, 0.76], j / 3),
            clip(
              [
                [from, j * 0.245],
                [from + w, j * 0.245 + 0.03],
                [from + w, (j + 1) * 0.245 + 0.03],
                [from, (j + 1) * 0.245],
              ],
              [-half, 0],
              [half, high],
            ),
            0.006,
          );
        }
      // Water: strips that get longer towards the front
      for (let j = 0; j < 5; j++)
        for (let k = -1; k < 9; k++) {
          const w = wide / 8;
          const from = -half + (k + ((j * 3) % 5) * 0.2) * w;
          const [v0, v1] = [-j * 0.104, -(j + 1) * 0.104];
          pane(
            0,
            mix([0.12, 0.5, 0.36], [0.08, 0.3, 0.5], ((k * 3 + j * 5 + 9) % 7) / 6),
            clip(
              [
                [from, v1],
                [from + w, v1],
                [from + w, v0],
                [from, v0],
              ],
              [-half, low],
              [half, 0],
            ),
            0.005,
          );
        }
      let u = -half + 0.2;
      for (const [k, [w, tall, wall, roof]] of ROW.entries()) {
        const m = u + w / 2;
        for (const s of [1, -1]) {
          // Below the water line, the same house is darker, flatter and greener.
          const at = (a: number, v: number): Vec2 => [a, s > 0 ? v : -v * 0.56];
          const tone = (tint: Vec3): Vec3 =>
            s > 0 ? tint : mix(shade(tint, 0.6), [0.08, 0.4, 0.36], 0.45);
          const quad = (a: number, v0: number, b: number, v1: number): Vec2[] => [
            at(a, v0),
            at(b, v0),
            at(b, v1),
            at(a, v1),
          ];
          pane(1, tone(wall), quad(u, 0, m, tall), 0.006);
          pane(1, tone(shade(wall, 1.2)), quad(m, 0, u + w, tall), 0.006);
          const top = tone([RED, SEA, ORANGE, GREEN, COBALT, VIOLET, RED][k]!);
          if (roof === 'gable')
            pane(
              2,
              top,
              [at(u - 0.02, tall), at(u + w + 0.02, tall), at(m, tall + w * 0.62)],
              0.006,
            );
          else
            for (let i = 0; i < 3; i++) {
              const on = (t: number): Vec2 =>
                at(m + Math.cos(t) * w * 0.49, tall + Math.sin(t) * w * 0.42);
              pane(
                2,
                shade(top, 0.85 + i * 0.2),
                [
                  at(m, tall),
                  on((i / 3) * Math.PI),
                  on(((i + 0.5) / 3) * Math.PI),
                  on(((i + 1) / 3) * Math.PI),
                ],
                0.005,
              );
            }
          for (let row = 0; row < (tall > 0.55 ? 3 : 2); row++)
            for (const c of [0.28, 0.72]) {
              const [a, v] = [u + w * c, 0.09 + row * 0.18];
              pane(
                3,
                tone((row + k + (c > 0.5 ? 1 : 0)) % 3 ? [0.98, 0.8, 0.36] : [0.5, 0.74, 0.8]),
                quad(a - 0.036, v, a + 0.036, v + 0.1),
                0.004,
              );
            }
        }
        u += w;
      }
      // A small boat with a red sail
      pane(
        4,
        [0.6, 0.34, 0.16],
        [
          [0.42, -0.2],
          [0.78, -0.2],
          [0.72, -0.28],
          [0.48, -0.28],
        ],
        0.006,
      );
      pane(
        4,
        RED,
        [
          [0.61, -0.17],
          [0.78, -0.17],
          [0.61, 0.2],
        ],
        0.006,
      );
      pane(
        4,
        CREAM,
        [
          [0.45, -0.17],
          [0.59, -0.17],
          [0.59, 0.13],
        ],
        0.006,
      );
      matt(d, [0.16, 0.36, 0.38]);
      for (const s of [-1, 1]) {
        slab(d, 0.035, low - 0.05, s * (half + 0.025), 0.035, high + 0.05, 0.025, 0, FLAT);
        for (let k = 0; k < 4; k++)
          slab(
            d,
            0.035,
            s > 0 ? high : low - 0.05,
            -half + ((k + 0.5) / 4) * wide,
            0.035,
            s > 0 ? high + 0.05 : low,
            wide / 8,
            0,
            FLAT,
          );
      }
    },
  };
}
