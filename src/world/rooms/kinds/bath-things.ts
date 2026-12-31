import { orb, rod, slab, strokes } from '../../street/craft.ts';
import { brass, glow, wood } from '../../street/kinds.ts';
import { curve, disc, face, lathe, TAU, type Profile } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { ribbon } from './study-marsh.ts';

/** What people need who come to a bath: robes, towels, bowls, soap, slippers and lamps. */

export const LINEN: Vec3 = [0.93, 0.9, 0.82];
export const COPPER: Vec3 = [1.05, 0.62, 0.42];
export const times = ([r, g, b]: Vec3, by: number): Vec3 => [r * by, g * by, b * by];

const cloth = (d: Draft, tint: Vec3, striped = false): void =>
  void d.use('fabric', tint, 0.1, striped ? 0.1 : 0.05, 0.95);
/** Copper that somebody polishes every morning. */
export const copper = (d: Draft): void => void d.use('brass', COPPER, 0.15, 0.3);

/** Cloth that hangs in folds around an upright line. Rows run from its hem to its top. */
function drape(
  d: Draft,
  z: number,
  rows: readonly (readonly [y: number, wide: number, deep: number])[],
  tint: (row: number) => Vec3,
  { x = 0.1, folds = 5, phase = 0, sides = 16, rough = 0.09 } = {},
): void {
  const last = rows.length - 1;
  d.grid(
    sides,
    last,
    true,
    (i, j, p) => {
      const a = (-(i % sides) / sides) * TAU;
      const [y, wide, deep] = rows[j]!;
      const loose = 1 - j / last;
      const fold = 1 + rough * (0.3 + loose) * Math.sin(a * folds + phase);
      p[0] = x + Math.cos(a) * deep * fold;
      p[1] = y + 0.012 * loose * Math.sin(a * 3 + phase);
      p[2] = z + Math.sin(a) * wide * fold;
      p[3] = (i / sides) * wide * 5;
      p[4] = y;
    },
    (_, j) => tint(j),
  );
}

/** Bathrobe on a hook at the height `y`. The wall is behind x = 0. */
export function robe(d: Draft, y: number, z: number, tint: Vec3, phase: number): void {
  cloth(d, tint);
  drape(
    d,
    z,
    [
      [y - 1.13, 0.23, 0.075],
      [y - 0.85, 0.21, 0.075],
      [y - 0.58, 0.17, 0.065],
      [y - 0.4, 0.185, 0.07],
      [y - 0.17, 0.185, 0.06],
      [y - 0.06, 0.1, 0.045],
      [y, 0.03, 0.02],
    ],
    () => tint,
    { phase },
  );
  const pale = times(tint, 1.12);
  for (const side of [-1, 1]) {
    cloth(d, tint);
    d.tube(
      curve(
        [
          [0.09, y - 0.1, z + side * 0.13],
          [0.11, y - 0.28, z + side * 0.225],
          [0.12, y - 0.6, z + side * 0.24],
        ],
        4,
      ),
      (t) => 0.052 + 0.014 * t,
      8,
      0.8,
    );
    cloth(d, pale);
    lathe(
      d,
      0.12,
      z + side * 0.24,
      [
        [0.068, y - 0.64],
        [0.071, y - 0.56],
      ],
      8,
      { plain: true },
    );
    // Collar
    d.tube(
      [
        [0.13, y - 0.035, z + side * 0.045],
        [0.168, y - 0.2, z + side * 0.05],
        [0.176, y - 0.42, z - side * 0.005],
      ],
      0.02,
      5,
    );
    // The two ends of the belt
    d.tube(
      [
        [0.172, y - 0.55, z + side * 0.012],
        [0.187, y - 0.72, z + side * 0.03],
        [0.186, y - 0.9 - side * 0.03, z + side * 0.035],
      ],
      0.011,
      4,
    );
  }
  cloth(d, pale);
  d.tube(
    [-1, -0.5, 0, 0.5, 1].map((s): Vec3 => [
      0.1 + 0.078 * Math.sqrt(1 - s * s * 0.96),
      y - 0.55,
      z + s * 0.182,
    ]),
    0.016,
    5,
  );
}

/** Towel on a hook, with two bands at its end. */
export function hungTowel(d: Draft, y: number, z: number, tint: Vec3, band: Vec3): void {
  cloth(d, tint);
  drape(
    d,
    z,
    [
      [y - 0.8, 0.15, 0.04],
      [y - 0.72, 0.15, 0.04],
      [y - 0.66, 0.148, 0.04],
      [y - 0.4, 0.13, 0.04],
      [y - 0.12, 0.08, 0.035],
      [y, 0.02, 0.02],
    ],
    (j) => (j === 1 ? band : tint),
    { x: 0.06, folds: 4, phase: z * 9, sides: 12, rough: 0.16 },
  );
}

/** Hat of straw against the wall. */
export function strawHat(d: Draft, y: number, z: number, ribbonTint: Vec3): void {
  const n = 16;
  const at = (q: number, o: number, a: number): Vec3 => [
    0.03 + o,
    y - 0.1 + Math.sin(a) * q,
    z - Math.cos(a) * q,
  ];
  const rows: readonly (readonly [number, number])[] = [
    [0.185, 0],
    [0.18, 0.012],
    [0.1, 0.03],
    [0.092, 0.1],
    [0.06, 0.125],
    [0, 0.128],
  ];
  d.use('plaster', [0.86, 0.66, 0.34], 0.2, 0.3);
  d.grid(
    n,
    rows.length - 1,
    true,
    (i, j, p) => {
      p.set(at(rows[j]![0], rows[j]![1], ((i % n) / n) * TAU));
      p[3] = i * 0.03;
      p[4] = j * 0.03;
    },
    (_, j) => (j === 2 ? ribbonTint : [0.86, 0.66, 0.34]),
  );
}

/** Pocket watch on a chain. */
export function watch(d: Draft, y: number, z: number, drop: number, hour: number): void {
  brass(d);
  const c = y - drop;
  for (const s of [-1, 1])
    d.tube(
      [
        [0.05, y, z],
        [0.03, y - drop * 0.5, z + s * 0.012],
        [0.02, c + 0.045, z],
      ],
      0.0025,
      3,
    );
  const ring = (q: number, o: number): Vec3[] =>
    Array.from({ length: 14 }, (_, k): Vec3 => {
      const a = (k / 14) * TAU;
      return [o, c + Math.sin(a) * q, z - Math.cos(a) * q];
    });
  const [low, high] = [ring(0.036, 0.004), ring(0.036, 0.018)];
  for (let k = 0; k < 14; k++) {
    const n = (k + 1) % 14;
    d.quad(low[k]!, low[n]!, high[n]!, high[k]!);
  }
  face(d, high, 1, 0, 0);
  d.use('plaster', [0.96, 0.94, 0.88], 0, 0.4);
  face(d, ring(0.03, 0.0185), 1, 0, 0);
  d.use('plaster', [0.06, 0.06, 0.08], 0, 0.4);
  strokes(
    d,
    { o: [0.0195, c, z], right: [0, 0, -1], up: [0, 1, 0] },
    [hour, hour * 12].map((h, k) => {
      const a = Math.PI / 2 - (h / 12) * TAU;
      const long = k ? 0.024 : 0.016;
      return [
        [0, 0],
        [Math.cos(a) * long, Math.sin(a) * long],
      ];
    }),
    0.0016,
  );
}

/** Board with hooks. Its back lies on the wall, and `hung` says what hangs on each hook. */
export function hooks(
  x: number,
  z: number,
  turn: number,
  half: number,
  hung: readonly (((d: Draft, rng: Random, y: number, z: number) => void) | undefined)[],
  y = 1.78,
): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.13, hz: half, top: y + 0.1, bottom: y - 1.2 },
    draw(d, rng) {
      wood(d, 0.4);
      slab(d, 0.014, y - 0.05, 0, 0.014, y + 0.07, half, 0, { bevel: 0.008 });
      hung.forEach((thing, k) => {
        const b = half - ((k + 0.5) / hung.length) * half * 2;
        brass(d);
        d.tube(
          [
            [0.028, y + 0.03, b],
            [0.07, y + 0.012, b],
            [0.085, y + 0.03, b],
            [0.08, y + 0.05, b],
          ],
          0.007,
          5,
        );
        orb(d, 0.08, y + 0.055, b, 0.011, { sides: 6, rows: 4 });
        thing?.(d, rng, y + 0.005, b);
      });
    },
  };
}

/** Rolled towel. It lies along x, so that its end shows the layers. */
export function rolledTowel(
  d: Draft,
  x: number,
  y: number,
  z: number,
  long: number,
  tint: Vec3,
  r = 0.055,
): void {
  cloth(d, tint);
  const n = 10;
  const rows: Profile = [
    [r * 0.82, -long / 2],
    [r, -long / 2 + 0.015],
    [r, long / 2 - 0.015],
    [r * 0.82, long / 2],
  ];
  d.grid(n, rows.length - 1, true, (i, j, p) => {
    const a = ((i % n) / n) * TAU;
    const [q, o] = rows[j]!;
    p[0] = x + o;
    p[1] = y + Math.sin(a) * q;
    p[2] = z - Math.cos(a) * q;
    p[3] = i * 0.03;
    p[4] = o;
  });
  const end = Array.from({ length: n }, (_, k): Vec3 => {
    const a = (k / n) * TAU;
    return [x + long / 2, y + Math.sin(a) * r * 0.82, z - Math.cos(a) * r * 0.82];
  });
  cloth(d, times(tint, 1.08));
  face(d, end, 1, 0, 0);
  d.use('plaster', times(tint, 0.55), 0, 0.4);
  const spiral = Array.from({ length: 15 }, (_, k): Vec2 => {
    const q = r * 0.74 * (1 - k / 16);
    return [Math.cos(k * 0.9) * q, Math.sin(k * 0.9) * q];
  });
  strokes(
    d,
    { o: [x + long / 2 + 0.0005, y, z], right: [0, 0, -1], up: [0, 1, 0] },
    [spiral],
    0.0022,
  );
}

/** Pile of rolled towels, like logs. */
export function towelPile(
  d: Draft,
  x: number,
  y: number,
  z: number,
  wide: number,
  tints: readonly Vec3[],
  long = 0.24,
): void {
  const r = 0.055;
  for (let row = 0; row < wide; row++)
    for (let k = 0; k < wide - row; k++)
      rolledTowel(
        d,
        x + ((k * 7 + row * 3) % 3) * 0.008,
        y + r + row * r * 1.74,
        z + (k - (wide - row - 1) / 2) * r * 2.02,
        long,
        tints[(k + row * 2) % tints.length]!,
        r,
      );
}

/** Folded towels on top of each other. */
export function foldedTowels(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  count: number,
  tints: readonly Vec3[],
): void {
  for (let k = 0; k < count; k++) {
    cloth(d, tints[k % tints.length]!);
    slab(
      d,
      x + rng.range(-0.006, 0.006),
      y + k * 0.047,
      z + rng.range(-0.006, 0.006),
      0.13,
      y + k * 0.047 + 0.045,
      0.17,
      rng.range(-0.03, 0.03),
      { bevel: 0.019 },
    );
  }
}

/** Bowl of hammered copper or of wood. */
export function basinBowl(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  content?: Vec3,
): void {
  lathe(
    d,
    x,
    z,
    [
      [r * 0.42, y],
      [r * 0.82, y + r * 0.22],
      [r, y + r * 0.62],
      [r * 1.03, y + r * 0.64],
      [r * 0.95, y + r * 0.62],
      [r * 0.76, y + r * 0.25],
    ],
    14,
    { plain: true },
  );
  if (!content) {
    disc(d, x, y + r * 0.25, z, r * 0.77, 12);
    return;
  }
  d.use('plaster', content, 0.05, 0.4);
  orb(d, x, y + r * 0.42, z, r * 0.85, { tall: 0.3, sides: 11, rows: 4 });
}

/** Wooden sandals, side by side. */
export function sandals(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  strap: Vec3,
): void {
  const own = d.at(x, y, z, turn);
  for (const side of [-1, 1]) {
    wood(own, side * 0.3 + 0.4);
    slab(own, 0, 0.014, side * 0.062, 0.125, 0.034, 0.042, side * 0.05, { bevel: 0.007 });
    for (const a of [-0.07, 0.055])
      slab(own, a, 0, side * 0.062, 0.014, 0.014, 0.036, 0, { bevel: 0 });
    own.use('fabric', strap, 0.1, 0.05);
    ribbon(
      own,
      [-1, -0.6, 0, 0.6, 1].map((s): Vec3 => [
        0.045,
        0.03 + 0.05 * Math.sqrt(1 - s * s),
        side * 0.062 + s * 0.044,
      ]),
      [1, 0, 0],
      () => 0.022,
      () => strap,
    );
  }
}

/** Lantern of brass with panes of coloured glass. Its foot or its ring is at `y`. */
export function lantern(
  d: Draft,
  x: number,
  y: number,
  z: number,
  size: number,
  tint: Vec3,
  cord = 0,
): void {
  const n = 6;
  const [r, tall] = [0.085 * size, 0.2 * size];
  d.use('emissive', tint, 0, 0.55);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.72, y + 0.025 * size],
      [r, y + 0.025 * size + tall * 0.5],
      [r * 0.72, y + 0.025 * size + tall],
    ],
    n,
    { sharp: true },
  );
  brass(d);
  const top = y + 0.025 * size + tall;
  lathe(
    d,
    x,
    z,
    [
      [r * 0.8, y],
      [r * 0.86, y + 0.02 * size],
      [r * 0.7, y + 0.03 * size],
    ],
    n,
  );
  lathe(
    d,
    x,
    z,
    [
      [r * 0.7, top - 0.008],
      [r * 0.9, top],
      [r * 0.62, top + 0.04 * size],
      [r * 0.2, top + 0.075 * size],
      [r * 0.24, top + 0.09 * size],
      [0, top + 0.105 * size],
    ],
    n,
  );
  for (let k = 0; k < n; k++) {
    const a = (-k / n) * TAU;
    const at = (q: number, h: number): Vec3 => [x + Math.cos(a) * q, h, z + Math.sin(a) * q];
    d.tube(
      [
        at(r * 0.74, y + 0.02 * size),
        at(r * 1.03, y + 0.025 * size + tall * 0.5),
        at(r * 0.74, top),
      ],
      0.0055 * size,
      4,
    );
  }
  if (cord > 0) rod(d, [x, top + 0.09 * size, z], [x, top + 0.09 * size + cord, z], 0.004, 4);
}

/** Candle of beeswax with its flame. */
export function candle(d: Draft, x: number, y: number, z: number, tall: number, r = 0.028): void {
  d.use('plaster', [0.94, 0.82, 0.58], 0.05, 0.4);
  lathe(
    d,
    x,
    z,
    [
      [r * 1.05, y],
      [r, y + 0.012],
      [r, y + tall - 0.006],
      [r * 0.82, y + tall],
      [0, y + tall - 0.006],
    ],
    9,
    { plain: true },
  );
  d.use('emissive', [1, 0.86, 0.6], 0, 1);
  orb(d, x, y + tall + 0.026, z, 0.0115, {
    tall: 2.3,
    sides: 6,
    rows: 5,
    shape: (t) => 1.25 - t * 0.9,
  });
}

/** Small lamp behind a shade of glass, for niches. */
export const nicheLamp = (d: Draft, x: number, y: number, z: number): void => {
  brass(d);
  lathe(
    d,
    x,
    z,
    [
      [0.045, y],
      [0.04, y + 0.012],
      [0.012, y + 0.03],
    ],
    10,
    { plain: true },
  );
  glow(d);
  orb(d, x, y + 0.085, z, 0.05, { tall: 1.25, sides: 10, rows: 6 });
};
