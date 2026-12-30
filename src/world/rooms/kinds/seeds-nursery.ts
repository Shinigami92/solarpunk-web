import { orb, rod, slab, steel } from '../../street/craft.ts';
import { wateringCan } from '../../street/goods.ts';
import { brass, warmLine, wood } from '../../street/kinds.ts';
import { curve, lathe, TAU } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { clay, shade } from './seeds-plants.ts';
import { CREAM, PLAIN, twine } from './seeds-store.ts';

/** Where the plants grow up: shelves with lamps, and the bench with its tools. */

/** Light that belongs to a line of lamps. */
export const shine = (x: number, y: number, z: number, power: number): Piece => ({
  x,
  z,
  glow: { y, power },
  draw: () => {},
});

/** A line that grows plants: more red and blue than the lamps for people. */
const growLine = (d: Draft): void => void d.use('lightline', [1, 0.66, 0.84], 0);

export interface Rack {
  half: number;
  deep: number;
  tall: number;
  /** Heights of its boards. Light shines on each of them from the board above. */
  levels: readonly number[];
  bays: number;
  /** Draws what stands in one bay. The origin is the middle of its board. */
  fill(d: Draft, rng: Random, level: number, bay: number, half: number): void;
}

/** Shelves for plants with lines of light below each board. Its back stands at x = 0. */
export function growRack(x: number, z: number, turn: number, rack: Rack): Piece {
  const { half, deep, tall, levels, bays, fill } = rack;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep / 2, hz: half, top: tall },
    glow: { x: deep * 0.2, y: tall * 0.62, power: 1.15 },
    draw(outer, rng) {
      const d = outer.at(-deep / 2, 0, 0, 0);
      const wide = (half * 2) / bays;
      // A pale wall behind the plants. Close to each lamp it takes its colour.
      const steps = [...levels, tall];
      for (let k = 0; k < levels.length; k++) {
        const [low, high] = [steps[k]!, steps[k + 1]! - 0.03];
        d.use('plaster', [1, 1, 1], 0.05, 0.4);
        d.grid(
          Math.round(half * 3),
          2,
          false,
          (i, j, p) => {
            p[0] = 0.012;
            p[1] = low + ((high - low) * j) / 2;
            p[2] = half - (i / Math.round(half * 3)) * half * 2;
            p[3] = p[2];
            p[4] = p[1];
          },
          (_, j) =>
            j === 2 ? [1.02, 0.78, 0.88] : j === 1 ? [0.92, 0.82, 0.82] : [0.7, 0.68, 0.6],
        );
      }
      for (const y of [...levels, tall]) {
        wood(d, (y * 0.71) % 1);
        slab(d, deep / 2, y - 0.03, 0, deep / 2, y, half, 0, PLAIN);
        if (y === levels[0]) continue;
        d.use('iron', [1.1, 1.1, 1.05], 0.1, 0.3);
        slab(d, deep * 0.6, y - 0.05, 0, 0.022, y - 0.03, half - 0.05, 0, PLAIN);
        growLine(d);
        slab(d, deep * 0.6, y - 0.058, 0, 0.012, y - 0.05, half - 0.06, 0, PLAIN);
      }
      d.use('ceramic', [0.86, 0.88, 0.8], 0.1, 0.3);
      for (let k = 0; k <= bays; k++)
        for (const a of [0.016, deep - 0.016])
          slab(
            d,
            a,
            0,
            -half + 0.014 + (k / bays) * (half * 2 - 0.028),
            0.014,
            tall + 0.03,
            0.014,
            0,
            { bevel: 0 },
          );
      levels.forEach((level, row) => {
        for (let k = 0; k < bays; k++)
          fill(d.at(deep / 2, level, -half + (k + 0.5) * wide, 0), rng, row, k, wide / 2 - 0.03);
      });
    },
  };
}

/** Line of light that hangs from the ceiling. */
export function lightBar(
  x: number,
  z: number,
  turn: number,
  half: number,
  y: number,
  ceiling: number,
): Piece {
  return {
    x,
    z,
    turn,
    glow: { y: y - 0.08, power: 1.25 },
    draw(d) {
      wood(d, 0.4);
      slab(d, 0, y, 0, 0.055, y + 0.045, half, 0, { bevel: 0.012 });
      growLine(d);
      slab(d, 0, y - 0.012, 0, 0.03, y, half - 0.03, 0, PLAIN);
      brass(d);
      for (const b of [-half * 0.75, half * 0.75])
        d.tube(
          [
            [0, y + 0.04, b],
            [0, ceiling, b],
          ],
          0.004,
          4,
        );
    },
  };
}

/** Pots that were put into each other, upside down. */
export function potStack(d: Draft, rng: Random, r: number, count: number): void {
  d.use('plaster', shade(rng, [0.72, 0.36, 0.22], 0.12), 0.35, 0.3);
  const [tall, step] = [r * 1.7, r * 0.55];
  const profile: [number, number][] = [];
  for (let k = 0; k < count; k++)
    profile.push([r * 1.07, k * step], [r * 1.03, k * step + r * 0.42]);
  const top = (count - 1) * step + tall;
  profile.push([r * 0.7, top], [r * 0.2, top - 0.002], [0, top - 0.01]);
  lathe(d, 0, 0, profile, 11, { plain: true });
}

/** Full bag of soil that lies on its side. */
function soilBag(d: Draft, rng: Random, hx: number, tall: number, hz: number, tint: Vec3): void {
  d.use('plaster', shade(rng, tint, 0.1), 0.2, 0.3);
  const phase = rng.range(0, 6);
  const [n, rows] = [14, 5];
  d.grid(n, rows, true, (i, j, p) => {
    const a = (-(i % n) / n) * TAU;
    const t = j / rows;
    const b = Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.42 * (t === 1 ? 0 : 1);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // Between a circle and a rectangle
    const square = 1 / Math.max(Math.abs(c), Math.abs(s)) ** 0.75;
    const fold = 1 + 0.03 * Math.sin(a * 5 + phase + t * 4);
    p[0] = c * square * hx * (0.82 + 0.18 * b) * fold * (t === 1 ? 0 : 1);
    p[1] = tall * (1 - (1 - t) ** 1.6);
    p[2] = s * square * hz * (0.82 + 0.18 * b) * fold * (t === 1 ? 0 : 1);
    p[3] = 0.4 + c * 0.1;
    p[4] = t * tall;
  });
}

/** Handle of a small tool that hangs with its head down. */
function grip(d: Draft, y: number): void {
  wood(d, (y * 7.7) % 1);
  d.tube(
    [
      [0, y, 0],
      [0, y + 0.012, 0],
      [0, y + 0.07, 0],
      [0, y + 0.125, 0],
      [0, y + 0.13, 0],
    ],
    (t) => (t === 0 || t === 1 ? 0.004 : t === 0.5 ? 0.012 : 0.0145),
    7,
  );
}

/** Tools at a board above the bench, each with its own nail. */
const TOOLS: readonly ((d: Draft) => void)[] = [
  // Trowel
  (d) => {
    grip(d, 0);
    trowelBlade(d, 0.036);
  },
  // Fork with three tines
  (d) => {
    grip(d, 0);
    steel(d);
    for (const b of [-0.028, 0, 0.028])
      d.tube(
        [
          [0, 0.005, 0],
          [0, -0.035, b * 0.4],
          [0.004, -0.06, b],
          [0.014, -0.15, b],
        ],
        (t) => 0.0045 - 0.002 * t,
        4,
      );
  },
  // Narrow trowel for bulbs
  (d) => {
    grip(d, 0);
    trowelBlade(d, 0.022);
  },
  // Pruning shears
  (d) => {
    d.use('ceramic', [0.75, 0.14, 0.09], 0.05, 0.3);
    for (const way of [-1, 1])
      d.tube(
        [
          [0, 0, 0],
          [0, 0.06, way * 0.026],
          [0, 0.13, way * 0.02],
        ],
        0.0085,
        5,
      );
    steel(d);
    d.quad(
      [0.006, -0.075, 0.006],
      [0.006, -0.05, -0.013],
      [0.006, 0.005, -0.012],
      [0.006, 0.005, 0.012],
    );
    orb(d, 0.004, 0, 0, 0.011, { tall: 1, sides: 6, rows: 3 });
  },
  // Dibber
  (d) => {
    wood(d, 0.3);
    lathe(
      d,
      0,
      0,
      [
        [0, -0.14],
        [0.012, -0.08],
        [0.015, 0.06],
        [0.02, 0.1],
        [0.012, 0.13],
        [0, 0.135],
      ],
      8,
      { plain: true },
    );
  },
  // Brush
  (d) => {
    grip(d, 0);
    d.use('plaster', [0.78, 0.66, 0.42], 0.1, 0.3);
    slab(d, 0, -0.09, 0, 0.012, 0.004, 0.036, 0, { bevel: 0.006 });
  },
];

/** Hollow blade with a rounded point. */
function trowelBlade(d: Draft, half: number): void {
  steel(d);
  d.tube(
    [
      [0, 0.01, 0],
      [0.004, -0.03, 0],
      [0, -0.05, 0],
    ],
    0.005,
    5,
  );
  d.sheet(
    4,
    4,
    0.002,
    (i, j, p) => {
      const t = j / 4;
      const w = (i / 4) * 2 - 1;
      const wide =
        half * (t < 0.7 ? 0.8 + t * 0.3 : Math.sqrt(Math.max(0, 1 - ((t - 0.7) / 0.32) ** 2)));
      p[0] = 0.012 * w * w;
      p[1] = -0.04 - t * 0.14;
      p[2] = w * wide;
    },
    () => steel(d),
    () => steel(d),
  );
}

/** Bench along a wall with tools, soil and pots. Its back stands at x = 0. */
export function pottingBench(x: number, z: number, turn: number, half: number): Piece {
  const [deep, top] = [0.66, 0.9];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: 1 }],
    glow: { x: 0.5, y: 2.05, power: 1.45 },
    draw(d, rng) {
      wood(d, 0.55);
      slab(d, deep / 2, top - 0.05, 0, deep / 2, top, half, 0, { bevel: 0.01 });
      slab(d, 0.015, top, 0, 0.015, top + 0.16, half, 0, PLAIN);
      for (const way of [-1, 1]) slab(d, 0.22, top, way * (half - 0.015), 0.2, top + 0.13, 0.015);
      const legs = Math.round(half / 0.75);
      for (let k = 0; k <= legs; k++) {
        const b = -half + 0.06 + (k / legs) * (half * 2 - 0.12);
        for (const a of [0.05, deep - 0.05]) slab(d, a, 0, b, 0.032, top - 0.05, 0.032, 0, PLAIN);
      }
      wood(d, 0.2);
      slab(d, deep / 2, 0.16, 0, deep / 2 - 0.06, 0.19, half - 0.03, 0, PLAIN);

      // Below: soil, pots and a bucket
      const under = (a: number, b: number, turned = 0): Draft => d.at(a, 0.19, b, turned);
      const green: Vec3 = [0.3, 0.4, 0.24];
      soilBag(under(0.33, -half + 0.52), rng, 0.24, 0.2, 0.36, green);
      soilBag(d.at(0.32, 0.375, -half + 0.56, 0.08), rng, 0.23, 0.19, 0.34, [0.66, 0.52, 0.34]);
      soilBag(under(0.33, -half + 1.32), rng, 0.24, 0.2, 0.36, [0.66, 0.52, 0.34]);
      for (const [a, b, r, n] of [
        [0.24, half - 0.35, 0.13, 3],
        [0.46, half - 0.62, 0.1, 5],
        [0.22, half - 0.72, 0.11, 4],
        [0.44, half - 0.95, 0.08, 6],
      ] as const)
        potStack(under(a, b), rng, r, n);
      steel(d);
      bucket(under(0.33, half - 1.35));

      // On top: a hill of soil, pots that wait for it, and the tools of the moment
      const on = (a: number, b: number, turned = 0): Draft => d.at(a, top, b, turned);
      const mound = on(0.32, -0.45);
      mound.use('plaster', [0.13, 0.09, 0.06], 0.4, 0.3);
      lathe(
        mound,
        0,
        0,
        [
          [0.3, 0.001],
          [0.24, 0.05],
          [0.15, 0.115],
          [0.05, 0.16],
          [0, 0.165],
        ],
        16,
        { plain: true, shape: (a) => 1 + 0.12 * Math.sin(a * 2 + 1) + 0.05 * Math.sin(a * 5) },
      );
      // A trowel stuck in it
      const stuck = on(0.38, -0.36, 0.6);
      steel(stuck);
      stuck.tube(
        [
          [0, 0.07, 0],
          [0.02, 0.17, 0],
        ],
        (t) => 0.02 - 0.014 * t,
        5,
      );
      wood(stuck, 0.9);
      rod(stuck, [0.02, 0.165, 0], [0.045, 0.29, 0], 0.013, 7);
      for (let k = 0; k < 5; k++)
        clay(
          on(0.2 + (k % 2) * 0.24, 0.08 + k * 0.17),
          rng.range(0.07, 0.085),
          rng.range(0.13, 0.15),
        );
      for (const [a, b, r, n] of [
        [0.18, half - 0.3, 0.09, 4],
        [0.4, half - 0.42, 0.07, 5],
      ] as const)
        potStack(on(a, b), rng, r, n);
      twine(on(0.5, -1.02), [0.3, 0.46, 0.24]);
      twine(on(0.42, -1.12), [0.7, 0.54, 0.32]);
      gloves(on(0.45, half - 1.1, 0.5));
      wateringCan(d, 0.3, top, -half + 0.45, 1.2, [0.3, 0.5, 0.46], 1.1);

      // Board with the tools, and a shelf above it
      const [low, high] = [1.22, 1.88];
      const wide = 1.3;
      d.use('beam', [0.95, 0.84, 0.68], 0.1, 0.3);
      slab(d, 0.014, low, 0, 0.012, high, wide);
      let b = -wide + 0.13;
      for (let k = 0; b < wide - 0.08; k++) {
        const y = 1.56 + (k % 2) * 0.05;
        brass(d);
        d.tube(
          [
            [0.02, y + 0.105, b],
            [0.062, y + 0.112, b],
          ],
          0.003,
          4,
        );
        TOOLS[k % TOOLS.length]!(d.at(0.045, y, b, 0));
        b += 0.16;
      }
      wood(d, 0.75);
      slab(d, 0.13, 1.985, 0, 0.13, 2.01, half - 0.25, 0, PLAIN);
      for (const at of [-half + 0.4, 0, half - 0.4]) {
        brass(d);
        d.tube(
          [
            [0.01, 1.85, at],
            [0.2, 1.985, at],
          ],
          0.007,
          5,
        );
      }
      for (let at = -half + 0.4; at < half - 0.35; at += 0.27) {
        const own = d.at(0.13, 2.01, at + rng.range(-0.02, 0.02), 0);
        if (rng.chance(0.3))
          clay(own, 0.095, 0.17, rng.pick([[0.2, 0.44, 0.42], [0.92, 0.6, 0.2], CREAM] as const));
        else potStack(own, rng, rng.range(0.075, 0.095), rng.int(2, 4));
      }
      // A second lamp below the shelf
      warmLine(d);
      slab(d, 0.2, 1.974, 0, 0.01, 1.984, half - 0.35, 0, PLAIN);
    },
  };
}

/** Bucket of zinc. The caller chooses the metal. */
function bucket(d: Draft): void {
  lathe(
    d,
    0,
    0,
    [
      [0.1, 0],
      [0.135, 0.25],
      [0.143, 0.255],
      [0.143, 0.268],
      [0.13, 0.262],
      [0.098, 0.02],
      [0, 0.02],
    ],
    16,
    { plain: true },
  );
  d.tube(
    curve(
      [
        [0, 0.25, 0.14],
        [0.1, 0.27, 0.1],
        [0.13, 0.275, 0],
        [0.1, 0.27, -0.1],
        [0, 0.25, -0.14],
      ],
      8,
    ),
    0.004,
    4,
  );
}

/** A pair of gloves that somebody took off a moment ago. */
function gloves(d: Draft): void {
  for (const [k, tint] of [
    [0, [0.72, 0.5, 0.3]],
    [1, [0.68, 0.46, 0.27]],
  ] as const) {
    const own = d.at(k * 0.05, k * 0.014, k * 0.07, k * 0.7);
    own.use('fabric', tint, 0.1, 0.3);
    slab(own, 0, 0, 0, 0.055, 0.018, 0.042, 0, { bevel: 0.008 });
    slab(own, -0.075, 0, 0, 0.03, 0.022, 0.05, 0, { bevel: 0.008 });
    for (let f = 0; f < 4; f++)
      slab(own, 0.082 - Math.abs(f - 1.5) * 0.005, 0, -0.032 + f * 0.021, 0.034, 0.016, 0.0085, 0, {
        bevel: 0,
      });
    slab(own, 0.02, 0, 0.058, 0.032, 0.016, 0.01, 0.6, { bevel: 0 });
  }
}
