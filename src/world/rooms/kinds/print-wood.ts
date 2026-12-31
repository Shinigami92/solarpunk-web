import { iron, orb, piece, rod, slab } from '../../street/craft.ts';
import type { Board } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { bowl } from './bakery-things.ts';
import { longTable } from './home-seats.ts';
import { flat, matt, mix } from './home-things.ts';
import { ellipse, inkOn, type Box, type Ink } from './print-paper.ts';
import { hanging } from './study-paper.ts';
import { bow2 } from './theatre-flat.ts';
import { onTable, onWall, shift } from './workshop-things.ts';

/** Pictures that Mateo cuts into wood: a heron in five colours, the canal, and what lives there. */

/** Paper made of reeds and old shirts. */
export const REED: Vec3 = [0.88, 0.83, 0.67];
export const INDIGO: Vec3 = [0.07, 0.17, 0.34];

/** One board for each colour, in the order in which they are printed. */
const COLOURS: readonly Vec3[] = [
  [1, 0.54, 0.05],
  [0.24, 0.6, 0.68],
  [0.13, 0.3, 0.5],
  [0.94, 0.2, 0.04],
  [0.025, 0.035, 0.07],
];

type Move = (u: number, v: number) => Vec2;

/** The part of the heron that one board prints, on a sheet of 0.5 by 0.7. */
function heronLayer(p: Ink, layer: number, move: Move, tint = COLOURS[layer]!): void {
  p.together(() => heronParts(p, layer, move, tint));
}

function heronParts(p: Ink, layer: number, move: Move, tint: Vec3): void {
  const all = (points: readonly Vec2[]): Vec2[] => points.map(([u, v]) => move(u, v));
  if (layer === 0) p.area(tint, all(ellipse(-0.07, 0.15, 0.125, 0.125, 0, 26)));
  else if (layer === 1) {
    p.area(
      tint,
      all([
        [-0.21, -0.3],
        [0.21, -0.3],
        [0.21, -0.2],
        [0.14, -0.185],
        [0.07, -0.205],
        [0, -0.185],
        [-0.07, -0.205],
        [-0.14, -0.185],
        [-0.21, -0.2],
      ]),
    );
    for (const [u, v, w] of [
      [0.13, -0.155, 0.06],
      [-0.14, -0.15, 0.05],
      [0.14, 0.255, 0.055],
      [0.07, 0.29, 0.04],
    ] as const)
      p.area(tint, all(ellipse(u, v, w, 0.011, 0, 10)));
  } else if (layer === 2) {
    p.area(
      tint,
      all([
        [0.0, -0.05],
        [0.055, 0.03],
        [0.03, 0.09],
        [-0.005, 0.15],
        [0.0, 0.21],
        [0.045, 0.25],
        [0.1, 0.25],
        [0.13, 0.225],
        [0.1, 0.2],
        [0.055, 0.2],
        [0.05, 0.165],
        [0.085, 0.11],
        [0.115, 0.04],
        [0.1, -0.05],
        [0.035, -0.125],
        [-0.07, -0.15],
        [-0.2, -0.165],
        [-0.13, -0.09],
      ]),
    );
  } else if (layer === 3) {
    p.area(
      tint,
      all([
        [0.112, 0.243],
        [0.245, 0.21],
        [0.112, 0.205],
      ]),
    );
    for (const [a, b] of [
      [0.0, 0.01],
      [0.045, 0.055],
    ] as const)
      p.line(
        tint,
        all([
          [a, -0.13],
          [b + 0.012, -0.19],
          [b, -0.255],
          [b + 0.035, -0.26],
        ]),
        0.0055,
      );
  } else {
    const line = (points: readonly Vec2[], half = 0.0042): void => p.line(tint, all(points), half);
    line(
      [
        [0.06, 0.247],
        [-0.02, 0.236],
        [-0.065, 0.205],
      ],
      0.007,
    );
    p.area(tint, all(ellipse(0.088, 0.228, 0.009, 0.009, 0, 9)));
    for (let k = 0; k < 4; k++)
      line([
        [0.07 - k * 0.02, 0.02 - k * 0.012],
        [0.03 - k * 0.025, -0.055 - k * 0.013],
        [-0.07 - k * 0.03, -0.11 - k * 0.012],
      ]);
    for (const [u, w, h] of [
      [-0.185, -0.012, 0.3],
      [-0.165, 0.02, 0.22],
      [0.185, 0.012, 0.26],
      [0.165, -0.014, 0.16],
    ] as const) {
      line([
        [u, -0.27],
        [u + w * 0.5, -0.27 + h * 0.6],
        [u + w, -0.27 + h],
      ]);
      p.area(tint, all(ellipse(u + w, -0.25 + h, 0.009, 0.032, 0, 8)));
    }
    for (let row = 0; row < 2; row++)
      line(
        Array.from({ length: 11 }, (_, i): Vec2 => [
          -0.2 + i * 0.04,
          -0.235 - row * 0.032 + (i % 2 ? 0.011 : 0),
        ]),
        0.0032,
      );
    for (const s of [-1, 1]) {
      line([
        [s * 0.222, -0.315],
        [s * 0.222, 0.32],
      ]);
      line([
        [-0.222, s * 0.3175],
        [0.222, s * 0.3175],
      ]);
    }
  }
}

/** The print after a number of colours. On the failed one the last boards were off by a hair. */
export function heronPrint(p: Ink, colours: number, failed = false): void {
  p.boxes(REED, [[-0.25, -0.35, 0.25, 0.35]]);
  for (let k = 0; k < colours; k++) heronLayer(p, k, (u, v) => [u, v]);
  if (!failed) return;
  // The second beak looks up, which gives the bird a very surprised face.
  p.area(COLOURS[3]!, [
    [0.112, 0.243],
    [0.225, 0.305],
    [0.128, 0.222],
  ]);
  heronLayer(p, 4, (u, v) => [u + 0.013, v + 0.014], mix(COLOURS[4]!, REED, 0.35));
}

/** Board of pear wood that carries one colour, the wrong way round. */
function heronBlock(d: Draft, b: Board, layer: number, size: number): void {
  d.use('beam', [0.78, 0.55, 0.35], 0.2, layer * 0.19);
  piece(d, shift(b, 0, 0, 0.016).o, b.right, b.up, [0.27 * size, 0.37 * size, 0.016]);
  // What is cut away is paler, and what stands out is wet with ink.
  const top = shift(b, 0, 0, 0.0325);
  const p = inkOn(d, top, size, 0.0011);
  p.boxes([1.02, 0.86, 0.64], [[-0.235, -0.335, 0.235, 0.335]]);
  heronLayer(p, layer, (u, v) => [-u, v]);
}

/** Long table with the five boards, and beside each of them what the paper looks like then. */
export function colourTable(x: number, z: number, half: number, deep: number): Piece {
  return longTable(
    x,
    z,
    Math.PI / 2,
    [half, deep],
    { tint: [0.62, 0.5, 0.38], trestle: true, tall: 0.84 },
    (d, rng) => {
      const size = 0.74;
      const step = 0.83;
      for (let k = 0; k < 5; k++) {
        const a = (2 - k) * step;
        heronBlock(d, onTable(a + 0.03, 0.001, deep - 0.3, Math.PI / 2), k, size);
        const print = onTable(a - 0.02, 0.002, -deep + 0.285, Math.PI / 2 + rng.range(-0.05, 0.05));
        heronPrint(inkOn(d, print, size), k + 1);
        // Ink, a brush and the pad that presses the paper down
        const o = d.at(a - 0.38, 0, deep - 0.24 - (k % 2) * 0.08, k);
        bowl(o, 0, 0, 0, 0.062, [0.9, 0.88, 0.8], COLOURS[k]);
        wood(o, 0.3);
        rod(o, [0.02, 0.05, 0], [0.14, 0.09, 0.05], 0.007, 6);
        matt(o, COLOURS[k]!);
        rod(o, [-0.015, 0.045, -0.012], [0.03, 0.053, 0.004], 0.014, 7);
        if (k % 2) continue;
        const pad = d.at(a - 0.4, 0, -deep + 0.3, 0.4);
        matt(pad, [0.42, 0.34, 0.22]);
        rod(pad, [0, 0, 0], [0, 0.018, 0], 0.062, 16);
        matt(pad, [0.62, 0.5, 0.3]);
        slab(pad, 0, 0.018, 0, 0.012, 0.036, 0.05, 0, { bevel: 0.005 });
      }
      // Knives, and curls of wood
      const o = d.at(-1.95, 0, 0.02, 0.5);
      for (let k = 0; k < 5; k++) {
        d.use('iron', [1.7, 1.72, 1.74], 0.1, 0.4);
        slab(o, 0.09, 0.004, k * 0.035, 0.035, 0.007, 0.006 + (k % 3) * 0.002, 0, flat);
        d.use('beam', [0.9, 0.62, 0.36], 0.2, k * 0.2);
        rod(o, [-0.06, 0.01, k * 0.035], [0.06, 0.009, k * 0.035], 0.01, 6);
      }
    },
  );
}

/** Finished heron, or the failed one, on a sheet that hangs on a wall behind x = 0. */
export const heronOnWall = (
  x: number,
  y: number,
  z: number,
  turn: number,
  size: number,
  failed: boolean,
): Piece => ({
  x,
  y,
  z,
  turn,
  large: true,
  draw(d) {
    if (!failed) {
      wood(d, 0.3);
      const [h, w] = [0.35 * size, 0.25 * size];
      for (const s of [-1, 1]) {
        rod(d, [0.014, s * h, -w - 0.03], [0.014, s * h, w + 0.03], 0.016, 8);
        orb(d, 0.014, s * h, -w - 0.035, 0.022, { sides: 7, rows: 4 });
        orb(d, 0.014, s * h, w + 0.035, 0.022, { sides: 7, rows: 4 });
      }
    }
    heronPrint(inkOn(d, hanging(0.012, 0, 0, failed ? 0.05 : 0), size), 5, failed);
    if (!failed) return;
    matt(d, [0.86, 0.2, 0.12]);
    orb(d, 0.02, 0.33 * size, 0, 0.012, { sides: 7, rows: 4 });
  },
});

/** The same print five times, with one colour more each time. It hangs on a wall behind x = 0. */
export const heronSteps = (x: number, y: number, z: number, turn: number, size: number): Piece => ({
  x,
  y,
  z,
  turn,
  large: true,
  draw(d) {
    const wide = size * 0.5 + 0.07;
    wood(d, 0.3);
    slab(d, 0.012, 0.35 * size + 0.01, 0, 0.012, 0.35 * size + 0.04, wide * 2.5, 0, {
      bevel: 0.004,
    });
    for (let k = 0; k < 5; k++) {
      const b = (2 - k) * wide;
      heronPrint(inkOn(d, hanging(0.014, 0, b, (k % 2) * 0.03 - 0.015), size), k + 1);
      wood(d, 0.7);
      for (const s of [-1, 1])
        slab(
          d,
          0.026,
          0.35 * size - 0.03,
          b + s * 0.15 * size,
          0.008,
          0.35 * size + 0.02,
          0.006,
          0,
          flat,
        );
    }
  },
});

const PALE: Vec3 = [0.88, 0.67, 0.43];

/** Old floorboards side by side, with their nails, as wide as `half` to both sides. */
function floorboards(d: Draft, half: number, count: number, wide: number): void {
  for (let k = 0; k < count; k++) {
    const y = (k - (count - 1) / 2) * wide;
    const tone = 0.82 + ((k * 5) % 4) * 0.09;
    d.use('beam', [0.33 * tone, 0.24 * tone, 0.185 * tone], 0.35, (k * 0.31) % 1);
    slab(
      d,
      0.016,
      y - wide / 2 + 0.003,
      ((k * 7) % 3) * 0.012 - 0.012,
      0.016,
      y + wide / 2 - 0.003,
      half - ((k * 3) % 4) * 0.012,
      0,
      { bevel: 0.004, shift: k },
    );
    iron(d);
    for (const s of [-1, 1])
      for (const v of [-0.28, 0.28])
        orb(d, 0.032, y + v * wide, s * (half - 0.09), 0.007, { sides: 5, rows: 3 });
  }
}

/** The canal, when it still had waves, cut into six old floorboards. */
export function carvedCanal(x: number, y: number, z: number, turn: number): Piece {
  const [half, count, wide] = [1.72, 6, 0.225];
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      floorboards(d, half, count, wide);
      const p = inkOn(d, onWall(0.0322, 0, 0), 1, 0);
      const cut = (points: readonly Vec2[], r = 0.007): void => p.line(PALE, points, r);
      // Waves in rows, larger towards the front
      for (let row = 0; row < 5; row++) {
        const r = 0.05 + row * 0.018;
        const v = -0.12 - row * (0.075 + row * 0.012);
        const from = -1.6 + (row % 2) * r;
        for (let u = from; u + r * 2 < 1.62; u += r * 2) {
          if (row < 2 && u > -0.42 && u < 0.02) continue;
          cut(bow2(u + r, v - r * 0.5, r, 0.35, Math.PI - 0.35, 5), 0.0045 + row * 0.0012);
          if (row > 1) cut(bow2(u + r * 0.9, v - r * 0.55, r * 0.55, 0.5, Math.PI - 0.5, 4), 0.004);
        }
      }
      // Sun with rays
      p.area(PALE, ellipse(-0.98, 0.42, 0.105, 0.105, 0, 20));
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const r = k % 2 ? 0.2 : 0.235;
        if (0.42 + s * r < 0.655)
          cut(
            [
              [-0.98 + c * 0.14, 0.42 + s * 0.14],
              [-0.98 + c * r, 0.42 + s * r],
            ],
            0.006,
          );
      }
      // Houses on the bank
      for (const [k, [u, w, h]] of (
        [
          [-1.5, 0.12, 0.34],
          [-1.25, 0.1, 0.25],
          [0.88, 0.12, 0.38],
          [1.13, 0.1, 0.29],
          [1.36, 0.13, 0.43],
          [1.59, 0.075, 0.27],
        ] as const
      ).entries()) {
        cut([
          [u - w, -0.08],
          [u - w, -0.08 + h],
          [u, h + 0.04],
          [u + w, -0.08 + h],
          [u + w, -0.08],
        ]);
        const windows: Box[] = [];
        for (let v = 0.02; v < h - 0.12; v += 0.1)
          for (const s of [-0.42, 0.42])
            windows.push([u + s * w - 0.017, v, u + s * w + 0.017, v + 0.05]);
        p.boxes(PALE, windows);
        if (k % 2 === 0) p.area(PALE, ellipse(u, h - 0.05, 0.018, 0.018, 0, 9));
      }
      // Bridge
      cut(bow2(0.46, -0.3, 0.42, 0.62, Math.PI - 0.62, 14), 0.012);
      cut(bow2(0.46, -0.26, 0.45, 0.7, Math.PI - 0.7, 14), 0.006);
      for (let k = 0; k < 7; k++) {
        const a = 0.85 + (k / 6) * (Math.PI - 1.7);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        cut(
          [
            [0.46 + c * 0.44, -0.27 + s * 0.44],
            [0.46 + c * 0.44, -0.18 + s * 0.44],
          ],
          0.005,
        );
      }
      cut(bow2(0.46, -0.17, 0.44, 0.8, Math.PI - 0.8, 12), 0.006);
      // A boat, whose sail is the brightest place of the picture
      p.area(PALE, [
        [-0.4, -0.11],
        [0.03, -0.1],
        [-0.05, -0.2],
        [-0.32, -0.2],
      ]);
      p.area(PALE, [
        [-0.17, -0.06],
        [0.02, -0.04],
        [-0.17, 0.46],
      ]);
      cut(
        [
          [-0.22, -0.06],
          [-0.22, 0.4],
          [-0.37, -0.04],
          [-0.22, -0.06],
        ],
        0.006,
      );
      // Swallows
      for (const [u, v, s] of [
        [-0.55, 0.5, 1],
        [-0.38, 0.6, 0.7],
        [0.2, 0.55, 0.85],
        [0.42, 0.48, 0.65],
      ] as const)
        cut(
          [
            [u - 0.07 * s, v + 0.03 * s],
            [u, v],
            [u + 0.07 * s, v + 0.035 * s],
          ],
          0.006,
        );
    },
  };
}

export type Carving = 'heron' | 'fish' | 'reeds' | 'tower';

/** One old board that stands or hangs upright, with a picture from top to bottom. */
export function carvedBoard(
  x: number,
  y: number,
  z: number,
  turn: number,
  what: Carving,
  tall = 1.9,
): Piece {
  const w = 0.17;
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      d.use('beam', [0.3, 0.22, 0.17], 0.35, what.length * 0.17);
      slab(d, 0.018, -tall / 2, 0, 0.018, tall / 2, w, 0, { bevel: 0.006 });
      const p = inkOn(d, onWall(0.0363, 0, 0), 1, 0);
      const eye = inkOn(d, onWall(0.037, 0, 0), 1, 0);
      const cut = (points: readonly Vec2[], r = 0.006): void => p.line(PALE, points, r);
      if (what === 'heron') {
        for (const layer of [2, 3])
          heronLayer(p, layer, (u, v) => [u * 0.95 + 0.0, v * 1.5 + 0.18], PALE);
        for (const u of [-0.1, 0.12])
          cut([
            [u, -0.85],
            [u * 0.7, -0.4],
            [u * 1.1, -0.05],
          ]);
      } else if (what === 'fish') {
        for (let k = 0; k < 5; k++) {
          const v = 0.7 - k * 0.35;
          const way = k % 2 ? 1 : -1;
          p.area(PALE, ellipse(0, v, 0.095, 0.045, way * 0.2, 14));
          p.area(PALE, [
            [way * -0.08, v - 0.015],
            [way * -0.14, v + 0.035],
            [way * -0.13, v - 0.06],
          ]);
          eye.oval([0.2, 0.14, 0.1], way * 0.06, v + 0.02, 0.007, 0.007, 0, 7);
          cut(bow2(0, v - 0.13, 0.06, 0.4, Math.PI - 0.4, 5), 0.004);
        }
      } else if (what === 'reeds')
        for (let k = 0; k < 6; k++) {
          const u = -0.12 + k * 0.048;
          const h = 1.1 + ((k * 5) % 4) * 0.17;
          cut([
            [u, -tall / 2 + 0.05],
            [u + 0.01 * (k - 2), -tall / 2 + h * 0.6],
            [u + 0.016 * (k - 2), -tall / 2 + h],
          ]);
          p.area(PALE, ellipse(u + 0.016 * (k - 2), -tall / 2 + h + 0.02, 0.013, 0.07, 0, 9));
        }
      else {
        for (const s of [-1, 1])
          cut([
            [s * 0.09, -0.85],
            [s * 0.05, 0.45],
          ]);
        for (let k = 0; k < 6; k++) {
          const v = -0.75 + k * 0.2;
          cut(
            [
              [-0.082, v],
              [0.075, v + 0.09],
            ],
            0.012,
          );
        }
        cut(
          [
            [-0.08, 0.46],
            [0.08, 0.46],
          ],
          0.01,
        );
        p.area(PALE, bow2(0, 0.47, 0.055, 0, Math.PI, 9));
        for (const [a, r] of [
          [0.35, 0.16],
          [0.95, 0.24],
          [1.57, 0.3],
          [2.2, 0.24],
          [2.8, 0.16],
        ] as const)
          cut([
            [Math.cos(a) * 0.08, 0.5 + Math.sin(a) * 0.08],
            [Math.cos(a) * r * 0.85, 0.5 + Math.sin(a) * r * 1.2],
          ]);
      }
    },
  };
}

/** Old floorboard on two trestles, with half of a fish on it and curls of wood below. */
export function carvingBench(x: number, z: number, turn: number): Piece {
  const [half, top] = [0.98, 0.76];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.24, hz: half, top },
    draw(d, rng) {
      for (const s of [-1, 1]) {
        wood(d, 0.3);
        slab(d, 0, top - 0.09, s * 0.66, 0.24, top - 0.035, 0.04, 0, { bevel: 0.006 });
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            rod(d, [a * 0.22, 0, s * 0.66 + b * 0.14], [a * 0.17, top - 0.07, s * 0.66], 0.02, 6);
      }
      d.use('beam', [0.3, 0.22, 0.17], 0.35, 0.6);
      slab(d, 0, top - 0.035, 0, 0.17, top, half, 0, { bevel: 0.005 });
      const p = inkOn(d, onTable(0, top + 0.0006, 0, 0), 1, 0);
      // Seen from the long side of the board
      p.area(PALE, ellipse(0.3, 0, 0.27, 0.085, 0, 18));
      p.area(PALE, [
        [0.53, 0.01],
        [0.68, 0.09],
        [0.64, 0],
        [0.68, -0.09],
      ]);
      for (let k = 0; k < 4; k++)
        p.line(PALE, bow2(-0.3 - k * 0.15, -0.03, 0.06, 0.4, 2.7, 6), 0.006);
      // Chisels in a row, and a hammer of wood
      for (let k = 0; k < 4; k++) {
        const b = -0.42 - k * 0.09;
        d.use('iron', [1.7, 1.72, 1.74], 0.1, 0.4);
        slab(d, 0.05, top, b, 0.055, top + 0.005, 0.005 + k * 0.002, 0.1 * k, flat);
        matt(d, k % 2 ? [0.8, 0.3, 0.12] : [0.12, 0.34, 0.38]);
        rod(d, [-0.12, top + 0.012, b - 0.02 * k], [-0.02, top + 0.01, b], 0.012, 7);
      }
      wood(d, 0.8);
      rod(d, [-0.08, top + 0.035, 0.84], [0.06, top + 0.035, 0.78], 0.035, 10);
      rod(d, [0.05, top + 0.035, 0.785], [0.17, top + 0.02, 0.74], 0.012, 7);
      for (let k = 0; k < 34; k++) {
        const [a, b] = [rng.range(-0.5, 0.5), rng.range(-0.75, 0.75)];
        const r = rng.range(0.012, 0.028);
        const t = rng.range(0, 3);
        d.use('beam', [1.15, 0.86, 0.56], 0.1, rng.next());
        d.tube(
          Array.from({ length: 6 }, (_, i): Vec3 => {
            const w = i * 0.95;
            return [
              a + Math.cos(t) * Math.cos(w) * r + i * 0.004,
              0.008 + r + Math.sin(w) * r,
              b + Math.sin(t) * Math.cos(w) * r,
            ];
          }),
          0.004,
          3,
        );
      }
    },
  };
}

/** New boards in the floor, where Mateo has taken out old ones to cut pictures into them. */
export function newBoards(
  x: number,
  z: number,
  lines: readonly (readonly [number, number])[],
  half: number,
): Piece {
  const wide = 0.14;
  return {
    x,
    z,
    draw(d) {
      lines.forEach(([shifted, long], k) => {
        const a = (k - (lines.length - 1) / 2) * wide;
        matt(d, [0.12, 0.09, 0.07]);
        const at = (h: number, w: number, l: number): void => {
          d.quad(
            [a - w, h, shifted - l],
            [a - w, h, shifted + l],
            [a + w, h, shifted + l],
            [a + w, h, shifted - l],
          );
        };
        at(0.0028, wide / 2, half * long + 0.006);
        d.use('beam', [1.3, 1.02, 0.7], 0.1, (k * 0.29) % 1);
        at(0.0044, wide / 2 - 0.004, half * long);
      });
    },
  };
}
