import { fine, orb, plank, slab, steel } from '../../street/craft.ts';
import { brass, glow, wood } from '../../street/kinds.ts';
import { TAU, curve, disc, lathe, pole } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { paint, sheets, turned } from './music-things.ts';
import { UP, chip, cut, onWall, posed, round } from './workshop-things.ts';

/** The two large ones: the piano with its stool, and the harp. */

const X: Vec3 = [1, 0, 0];
const Z: Vec3 = [0, 0, 1];
const flat = { bevel: 0 };

/**
 * Upright piano. Its cheeks bend like leaves, and a sun of brass lies in front of the strings. The
 * back stands at x = 0, and it is 1.5 m wide.
 */
export function piano(d: Draft, tint: Vec3): void {
  const w = 0.74;
  const cheek: Vec2[] = (
    [
      [0, 0],
      [0.5, 0],
      [0.52, 0.05],
      [0.42, 0.12],
      [0.37, 0.3],
      [0.4, 0.48],
      [0.52, 0.58],
      [0.65, 0.61],
      [0.67, 0.68],
      [0.63, 0.76],
      [0.5, 0.79],
      [0.4, 0.88],
      [0.35, 1.02],
      [0.36, 1.16],
      [0.3, 1.25],
      [0.16, 1.27],
      [0, 1.25],
    ] as const
  ).map(([a, b]) => [a, b]);
  wood(d, 0.35);
  for (const s of [-1, 1])
    cut(d, { o: [0, 0, s * w - 0.022], right: X, up: UP }, cheek, 0.044, { back: true });
  // Case, lid and the board below the keys
  paint(d, tint);
  slab(d, 0.03, 0.05, 0, 0.03, 1.24, w - 0.02, 0, flat);
  slab(d, 0.32, 0.08, 0, 0.014, 0.56, w - 0.02, 0, flat);
  slab(d, 0.32, 0.8, 0, 0.012, 0.86, w - 0.02, 0, flat);
  slab(d, 0.32, 1.17, 0, 0.012, 1.24, w - 0.02, 0, flat);
  wood(d, 0.55);
  slab(d, 0.17, 1.235, 0, 0.2, 1.27, w + 0.03, 0, { bevel: 0.01 });
  slab(d, 0.47, 0.56, 0, 0.18, 0.62, w - 0.02, 0, { bevel: 0.008 });
  strings(d, w);
  keys(d, w);
  // Rays of brass over the strings
  brass(d);
  const front = onWall(0.318, 0.862, 0);
  const sun = Array.from({ length: 13 }, (_, k): Vec2 => {
    const a = (k / 12) * Math.PI;
    return [Math.cos(a) * 0.11, Math.sin(a) * 0.11];
  });
  cut(d, front, sun, 0.012, { back: true });
  for (let k = 0; k < 13; k++) {
    const a = ((k + 0.5) / 13) * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const reach = Math.min(0.312 / Math.max(0.01, s), 0.7 / Math.max(0.01, Math.abs(c)));
    const spot = (r: number, o: number): Vec2 => [c * r - s * o, s * r + c * o];
    cut(
      d,
      front,
      [spot(0.13, -0.012), spot(reach, -0.004), spot(reach, 0.004), spot(0.13, 0.012)],
      0.01,
      { back: true },
    );
  }
  // Leaves along the lower board
  for (const s of [-1, 1])
    for (let k = 0; k < 4; k++) {
      const [a, b] = [s * (0.12 + k * 0.15), 0.32 - k * 0.02];
      const leaf = Array.from({ length: 10 }, (_, i): Vec2 => {
        const t = (i / 10) * TAU;
        const [u, v] = [Math.cos(t) * 0.075, Math.sin(t) * 0.026 * (1 - 0.35 * Math.cos(t))];
        return [a + s * (u * 0.82 - v * 0.57), b + u * 0.57 + v * 0.82];
      });
      cut(d, onWall(0.334, 0, 0), s > 0 ? leaf : leaf.toReversed(), 0.004);
    }
  // Rest for the notes, pedals and two lamps
  wood(d, 0.4);
  plank(d, [0.345, 0.9, -0.62], [0.345, 0.9, 0.62], 0.05, 0.012, [0.3, 1, 0], flat);
  sheets(d, [0.352, 0.905, 0.38], 0.2);
  brass(d);
  for (const z of [-0.075, 0, 0.075]) {
    slab(d, 0.38, 0.06, z, 0.07, 0.072, 0.012, 0, { bevel: 0.003 });
  }
  for (const s of [-1, 1]) {
    brass(d);
    d.tube(
      [
        [0.3, 1.27, s * 0.55],
        [0.32, 1.4, s * 0.55],
        [0.42, 1.43, s * 0.55],
      ],
      0.007,
      5,
    );
    glow(d);
    orb(d, 0.43, 1.4, s * 0.55, 0.036, { sides: 9, rows: 6, tall: 1.2 });
  }
}

/** Plate of cast iron with the strings in front of it. */
function strings(d: Draft, w: number): void {
  d.use('brass', [0.9, 0.66, 0.4], 0.3, 0.3, 0.8);
  d.quad([0.18, 0.84, w], [0.18, 0.84, -w], [0.18, 1.2, -w], [0.18, 1.2, w]);
  fine(d, () => {
    for (let k = 0; k < 34; k++) {
      const z = w - 0.06 - (k / 33) * (w * 2 - 0.12);
      if (k < 12) d.use('copper', [1, 0.8, 0.65], 0, 0.3);
      else steel(d);
      const h = k < 12 ? 0.0028 : 0.0018;
      d.quad(
        [0.2, 0.84, z + h],
        [0.2, 0.84, z - h],
        [0.2, 1.2, z - h - 0.03],
        [0.2, 1.2, z + h - 0.03],
      );
    }
    // Felt hammers in a row
    d.use('fabric', [0.75, 0.12, 0.1], 0.05, 0.05);
    slab(d, 0.215, 0.99, 0, 0.012, 1.015, w - 0.06, 0, flat);
  });
}

/** 52 white keys and 36 black ones, in their right order. */
function keys(d: Draft, w: number): void {
  const [low, high] = [0.622, 0.645];
  const half = w - 0.06;
  const wide = (half * 2) / 52;
  paint(d, [0.95, 0.92, 0.84]);
  slab(d, 0.545, low, 0, 0.075, high, half, 0, { bevel: 0.003 });
  wood(d, 0.55);
  for (const s of [-1, 1])
    slab(d, 0.53, low, s * (w - 0.04), 0.1, 0.675, 0.02, 0, { bevel: 0.006 });
  slab(d, 0.455, low, 0, 0.016, 0.69, w - 0.02, 0, { bevel: 0.004 });
  fine(d, () => {
    d.use('ceramic', [0.12, 0.1, 0.09], 0, 0.3);
    for (let k = 1; k < 52; k++) {
      // The lowest key is an A and has the player's left, which is +z.
      const z = half - k * wide;
      d.quad(
        [0.62, high + 0.0006, z + 0.0008],
        [0.62, high + 0.0006, z - 0.0008],
        [0.47, high + 0.0006, z - 0.0008],
        [0.47, high + 0.0006, z + 0.0008],
      );
      const note = (k + 5) % 7;
      if (note === 0 || note === 3) continue;
      slab(d, 0.518, high, z, 0.047, high + 0.013, 0.0055, 0, flat);
    }
  });
}

/** Harp for a grown player who sits at -x. Its strings show the notes C and F in colour. */
export function harp(d: Draft, tint: Vec3): void {
  // Body: a box that gets narrower towards the shoulder
  const foot: Vec3 = [0.24, 0.1, 0];
  const top: Vec3 = [-0.36, 1.2, 0];
  const l = Math.hypot(top[0] - foot[0], top[1] - foot[1]);
  const along: Vec3 = [(top[0] - foot[0]) / l, (top[1] - foot[1]) / l, 0];
  const out: Vec3 = [along[1], -along[0], 0];
  posed(d, foot, out, along, (own) => {
    paint(own, tint);
    const rows = 6;
    own.grid(
      12,
      rows,
      true,
      (i, j, p) => {
        const t = j / rows;
        const a = -((i % 12) / 12) * TAU;
        const [deep, wide] = [0.115 - 0.05 * t, 0.17 - 0.1 * t];
        // Flat where the strings are, and round behind
        p[0] = Math.max(0, Math.cos(a)) * 0.012 - Math.max(0, -Math.cos(a)) ** 0.8 * deep * 1.6;
        p[1] = t * l;
        p[2] = Math.sin(a) * wide;
        p[3] = 0.55 + t * 0.03;
        p[4] = 1.5 + p[2]! * 0.1;
      },
      (i) => shade(tint, i % 12 > 3 && i % 12 < 9 ? 0.7 : 1.05),
    );
    brass(own);
    slab(own, 0.013, 0.06, 0, 0.004, l - 0.02, 0.008, 0, flat);
    own.use('ceramic', [0.03, 0.02, 0.015], 0, 0.3, 0.5);
    for (const [y, s] of [
      [0.25, 1],
      [0.52, 0.8],
      [0.78, 0.6],
    ] as const)
      for (const side of [-1, 1])
        cut(own, onWall(0.0105, y, side * 0.085 * s), round(0, 0, 0.03 * s, 9, 1.8), 0.003);
  });
  // Neck: it falls from the shoulder and rises to the pillar.
  const crest = curve(
    [
      [-0.43, 1.2, 0],
      [-0.36, 1.31, 0],
      [-0.22, 1.33, 0],
      [-0.05, 1.27, 0],
      [0.14, 1.31, 0],
      [0.3, 1.47, 0],
      [0.42, 1.55, 0],
    ],
    14,
  );
  const line: Vec2[] = [
    ...crest.map(([a, b], k): Vec2 => [a + 0.02, b - 0.085 - 0.02 * Math.sin((k / 14) * Math.PI)]),
    ...crest.toReversed().map(([a, b]): Vec2 => [a, b]),
  ];
  d.use('beam', shade(tint, 2.1), 0.1, 0.3);
  cut(d, { o: [0, 0, -0.024], right: X, up: UP }, line, 0.048, { bevel: 0.006, back: true });
  wood(d, 0.3);
  const pillar = curve(
    [
      [0.33, 0.06, 0],
      [0.425, 0.5, 0],
      [0.44, 1, 0],
      [0.4, 1.5, 0],
    ],
    8,
  );
  pole(d, pillar, (t) => 0.03 - 0.008 * Math.sin(t * Math.PI), 8, Z);
  brass(d);
  for (const k of [1, 7]) {
    const [x, y] = pillar[k]!;
    lathe(
      d,
      x,
      0,
      [
        [0.033, y - 0.02],
        [0.038, y],
        [0.033, y + 0.02],
      ],
      9,
      { plain: true },
    );
  }
  orb(d, 0.42, 1.565, 0, 0.034, { sides: 9, rows: 6 });
  wood(d, 0.5);
  slab(d, 0.2, 0, 0, 0.22, 0.08, 0.17, 0, { bevel: 0.014 });
  const count = 26;
  for (let k = 0; k < count; k++) {
    const t = 0.06 + (k / (count - 1)) * 0.88;
    const x = foot[0] + along[0] * l * t + out[0] * 0.018;
    const y = foot[1] + along[1] * l * t + out[1] * 0.018;
    // Its upper end sits on the side of the neck, a little closer to the pillar.
    const u = x + 0.02;
    const at = crest.findIndex(([a]) => a >= u);
    const h = (at > 0 ? crest[at]![1] : 1.25) - 0.055;
    if (k % 7 === 0) d.use('ceramic', [0.75, 0.08, 0.06], 0, 0.3);
    else if (k % 7 === 3) d.use('ceramic', [0.07, 0.12, 0.4], 0, 0.3);
    else d.use('ceramic', [0.9, 0.87, 0.78], 0, 0.3);
    d.tube(
      [
        [x, y, 0],
        [u, h, 0.03],
      ],
      0.0018 - 0.0007 * (k / count),
      3,
    );
    brass(d);
    chip(d, [u, h, 0.028], Z, UP, [0.008, 0.007, 0.005]);
  }
}

const shade = ([r, g, b]: Vec3, by: number): Vec3 => [r * by, g * by, b * by];

/** Round stool that can be screwed up and down. */
export function pianoStool(d: Draft, tint: Vec3): void {
  d.use('fabric', tint, 0.1, 0.05);
  turned(
    d,
    0,
    0.4,
    0,
    [
      [0.165, 0],
      [0.18, 0.02],
      [0.175, 0.05],
      [0.15, 0.062],
      [0, 0.064],
    ],
    18,
  );
  brass(d);
  d.tube(
    [
      [0, 0.12, 0],
      [0, 0.4, 0],
    ],
    0.017,
    7,
  );
  disc(d, 0, 0.401, 0, 0.16, 12);
  wood(d, 0.35);
  for (const a of [0.4, 0.4 + TAU / 3, 0.4 + (TAU * 2) / 3]) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    d.tube(
      [
        [0, 0.17, 0],
        [c * 0.12, 0.15, s * 0.12],
        [c * 0.2, 0.02, s * 0.2],
      ],
      (t) => 0.018 - 0.004 * t,
      6,
    );
  }
}
