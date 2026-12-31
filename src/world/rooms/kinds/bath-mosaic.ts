import type { Random } from '../../random.ts';
import { orb } from '../../street/craft.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { blend } from './study-animals.ts';

/** Pictures of small stones. A picture looks along x, and u runs from its left to its right side. */

const GOLD: Vec3 = [0.86, 0.6, 0.16];
const DEPTH: Vec3 = [0.02, 0.16, 0.23];
const TEAL: Vec3 = [0.05, 0.36, 0.41];
const AQUA: Vec3 = [0.26, 0.62, 0.62];
const GROUT: Vec3 = [0.5, 0.48, 0.42];
const SHOAL: readonly Vec3[] = [
  [0.86, 0.3, 0.12],
  [0.92, 0.55, 0.13],
  [0.95, 0.78, 0.36],
  [0.82, 0.42, 0.36],
  [0.94, 0.88, 0.74],
  [0.72, 0.18, 0.12],
];

/** Spot on the picture, `out` in front of the wall. */
type Spot = (u: number, v: number, out: number) => Vec3;

interface House {
  from: number;
  wide: number;
  tall: number;
  tint: Vec3;
  roof: 'step' | 'point' | 'flat';
}

/** The street along the canal, stone by stone: how high the houses are, and their colours. */
function street(rng: Random, columns: number): House[] {
  const tints: readonly Vec3[] = [
    [0.86, 0.66, 0.36],
    [0.8, 0.4, 0.28],
    [0.92, 0.86, 0.7],
    [0.5, 0.6, 0.42],
    [0.72, 0.5, 0.52],
    [0.44, 0.56, 0.62],
  ];
  const houses: House[] = [];
  let at = 1;
  for (let k = 0; at < columns - 6; k++) {
    const wide = 5 + 2 * rng.int(0, 2);
    houses.push({
      from: at,
      wide,
      tall: rng.int(5, 8),
      tint: tints[(k * 5 + rng.int(0, 1)) % tints.length]!,
      roof: (['step', 'point', 'flat'] as const)[k % 3]!,
    });
    at += wide + (rng.chance(0.35) ? 2 : 0);
  }
  return houses;
}

/** Colour of a house at a stone, counted from its corner on the water. */
function houseAt({ wide, tall, tint, roof }: House, i: number, j: number): Vec3 | undefined {
  const middle = (wide - 1) / 2;
  const aside = Math.abs(i - middle);
  if (j < tall) {
    if (j === 0) return [0.52, 0.46, 0.38];
    const door = j < 3 && i === Math.floor(middle);
    if (door) return [0.16, 0.24, 0.22];
    if (j % 3 === 2 && i % 2 === 1) return j % 2 ? [0.12, 0.2, 0.26] : [0.98, 0.84, 0.46];
    return tint;
  }
  const up = j - tall;
  const top = roof === 'flat' ? 1 : roof === 'step' ? Math.ceil(wide / 2) : middle + 1;
  if (up >= top) return undefined;
  const reach = roof === 'flat' ? middle : middle - up;
  if (aside > reach + 0.01) return undefined;
  return roof === 'step' ? blend(tint, [0.95, 0.9, 0.8], 0.35) : [0.62, 0.24, 0.14];
}

/** One fish of stones that follow its back. It swims to the right if `way` is 1. */
function fish(
  d: Draft,
  rng: Random,
  spot: Spot,
  [u, v]: Vec2,
  size: number,
  way: 1 | -1,
  body: Vec3,
  second: Vec3,
): void {
  const lean = rng.range(-0.12, 0.12);
  const phase = rng.range(0, TAU);
  const spine = (t: number): number => 0.035 * Math.sin(t * 4.2 + phase) * size;
  // t runs from the mouth to the tail, w from the belly to the back
  const on = (t: number, w: number): Vec2 => {
    const high = 0.235 * Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.04) ** 0.68) ** 0.85 + 0.02;
    const a = (0.5 - t) * size * way;
    const b = spine(t) + w * high * size;
    return [u + a - b * lean * way, v + b + a * lean];
  };
  const tile = (points: readonly Vec2[], tint: Vec3, out: number): void => {
    d.use('ceramic', tint, 0.04, 0.3);
    const [a, b, c, e] = points.map(([x, y]) => spot(x, y, out)) as [Vec3, Vec3, Vec3, Vec3];
    if (way > 0) d.quad(a, b, c, e, 0.5, 1.5);
    else d.quad(b, a, e, c, 0.5, 1.5);
  };
  const n = Math.round(6 + size * 9);
  const rows = 4;
  // Dark joints around everything, which also lift the fish off the water
  d.use('plaster', [0.05, 0.1, 0.12], 0, 0.4);
  const rim = [
    ...Array.from({ length: n + 1 }, (_, i) => on(i / n, -1.16)),
    ...Array.from({ length: n + 1 }, (_, i) => on(1 - i / n, 1.16)),
  ];
  face(
    d,
    rim.map(([a, b]) => spot(a, b, 0.0125)),
    1,
    0,
    0,
  );
  for (let i = 0; i < n; i++) {
    const [t0, t1] = [(i + 0.07) / n, (i + 0.93) / n];
    for (let j = 0; j < rows; j++) {
      const [w0, w1] = [-1 + ((j + 0.06) / rows) * 2, -1 + ((j + 0.94) / rows) * 2];
      const stripe = i > 1 && i % 3 === 0;
      const tint =
        i === 0 ? second : stripe ? second : j === 0 ? blend(body, [1, 0.95, 0.85], 0.45) : body;
      const tone = rng.range(0.82, 1.14) * (j === 3 ? 0.8 : 1);
      // From the tail to the mouth, as seen from the front
      tile(
        [on(t1, w0), on(t0, w0), on(t0, w1), on(t1, w1)],
        [tint[0] * tone, tint[1] * tone, tint[2] * tone],
        0.0145,
      );
    }
  }
  for (const side of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const [w0, w1] = [
        side * k * 0.5 - (side < 0 ? 0.5 : 0),
        side * k * 0.5 + (side < 0 ? 0 : 0.5),
      ];
      const far = 1.24 + Math.max(Math.abs(w0), Math.abs(w1)) * 0.05;
      const tone = rng.range(0.85, 1.15);
      tile(
        [on(far, w0 * 1), on(0.985, w0 * 0.35), on(0.985, w1 * 0.35), on(far, w1 * 1)].map(
          ([a, b], q): Vec2 =>
            // The fin opens like a fan behind the narrow end of the body.
            q === 0 || q === 3 ? [a, b + (q === 0 ? w0 : w1) * 0.1 * size] : [a, b],
        ),
        [second[0] * tone, second[1] * tone, second[2] * tone],
        0.0138,
      );
    }
  // Fin on the back
  for (let k = 0; k < 3; k++) {
    const t = 0.32 + k * 0.1;
    const [a, b] = [on(t, 1.1), on(t + 0.09, 1.1)];
    const lift = (0.1 - k * 0.022) * size;
    tile(
      [b, a, [a[0] - 0.02 * way, a[1] + lift], [b[0] - 0.02 * way, b[1] + lift]],
      second,
      0.0136,
    );
  }
  const eye = on(0.13, 0.25);
  d.use('ceramic', [0.97, 0.95, 0.88], 0, 0.3);
  orb(d, ...spot(...eye, 0.0145), 0.021 * (size / 0.45), { sides: 7, rows: 3 });
  d.use('ceramic', [0.02, 0.02, 0.03], 0, 0.3);
  orb(d, ...spot(...eye, 0.0145 + 0.016 * (size / 0.45)), 0.011 * (size / 0.45), {
    sides: 6,
    rows: 3,
  });
}

/**
 * The picture that took nine years: the street along the canal, its mirror image, and a shoal that
 * swims to the sea. One blue fish has other plans.
 */
export function canalMosaic(
  x: number,
  z: number,
  half: number,
  [low, high]: readonly [number, number],
): Piece {
  return {
    x,
    z,
    y: low,
    large: true,
    draw(d, rng) {
      const tall = high - low;
      const size = 0.052;
      const spot: Spot = (u, v, out) => [out, v, -u];
      d.use('plaster', GROUT, 0.05, 0.4);
      d.quad(
        spot(-half, 0, 0.008),
        spot(half, 0, 0.008),
        spot(half, tall, 0.008),
        spot(-half, tall, 0.008),
      );
      // Frame: gold between two lines of dark blue
      const border = 3;
      const columns = Math.round((half * 2) / size);
      const rows = Math.round(tall / size);
      const [w, h] = [(half * 2) / columns, tall / rows];
      const shore = Math.round(rows * 0.6);
      const houses = street(rng, columns - border * 2);
      const sun = [columns * 0.29, rows - border - 4.5] as const;

      const sky = (i: number, j: number): Vec3 => {
        const far = Math.hypot(i - sun[0], j - sun[1]);
        if (far < 3.2) return [0.98, 0.72, 0.22];
        if (far < 5.2 && (Math.round(Math.atan2(j - sun[1], i - sun[0]) * 2.55) & 1) === 0)
          return [0.97, 0.82, 0.48];
        const t = (j - shore) / (rows - shore);
        return blend([0.94, 0.8, 0.6], [0.5, 0.74, 0.78], t * 1.15);
      };
      const builtAt = (i: number, j: number): Vec3 | undefined => {
        const own = houses.find(({ from, wide }) => i - border >= from && i - border < from + wide);
        return own && houseAt(own, i - border - own.from, j);
      };
      const picture = (i: number, j: number): Vec3 => {
        const edge = Math.min(i, j, columns - 1 - i, rows - 1 - j);
        if (edge === 1) return (i + j) % 2 ? GOLD : [0.95, 0.88, 0.7];
        if (edge < border) return [0.04, 0.14, 0.24];
        if (j >= shore) return builtAt(i, j - shore) ?? sky(i, j);
        const down = shore - 1 - j;
        const u = i * w;
        const v = j * h;
        // What stands above shows in the water, torn apart by the waves.
        const wave = Math.sin(j * 2.1 + u * 5) + Math.sin(u * 11 + j);
        if (down < 7 && wave > -0.7 + down * 0.24) {
          const seen = builtAt(i + Math.round(Math.sin(j * 1.7)), down) ?? sky(i, shore + down);
          return blend(seen, TEAL, 0.38 + down * 0.05);
        }
        // Weed on the ground of the canal
        const lane = 0.62;
        const stem = Math.floor(u / lane);
        const swing = u - (stem + 0.5) * lane + 0.05 * Math.sin(v * 13 + stem);
        if (stem % 2 && v < 0.5 + 0.24 * Math.sin(stem * 2.2) && Math.abs(swing) < 0.055)
          return (j + stem) % 3 ? [0.16, 0.4, 0.14] : [0.36, 0.56, 0.2];
        const t = j / shore + 0.1 * Math.sin(u * 2.3 + j * 0.35);
        const water = t < 0.5 ? blend(DEPTH, TEAL, t * 2) : blend(TEAL, AQUA, (t - 0.5) * 1.7);
        return wave > 1.35 ? blend(water, AQUA, 0.5) : water;
      };

      for (let j = 0; j < rows; j++)
        for (let i = 0; i < columns; i++) {
          const tint = picture(i, j);
          const tone = rng.range(0.8, 1.18);
          d.use('ceramic', [tint[0] * tone, tint[1] * tone, tint[2] * tone], 0.04, 0.3);
          const [u, v] = [-half + (i + 0.5) * w, (j + 0.5) * h];
          const turn = rng.range(-0.07, 0.07);
          const [a, b] = [w * 0.44, h * 0.44];
          const o = 0.0105 + rng.range(-0.001, 0.001);
          d.quad(
            spot(u - a, v - b - turn * a, o),
            spot(u + a, v - b + turn * a, o),
            spot(u + a, v + b + turn * a, o),
            spot(u - a, v + b - turn * a, o),
            0.5,
            1.5,
          );
        }

      // The shoal, in loose rows that leave room for each other
      const wide = half - border * w;
      const deep = (shore - 6) * h;
      const swims: [u: number, v: number, size: number][] = [];
      const lines = 4;
      for (let j = 0; j < lines; j++) {
        const count = 6 - (j % 2);
        for (let k = 0; k < count; k++)
          swims.push([
            -wide + ((k + 0.5 + (j % 2) / 2) / 6) * wide * 2 + rng.range(-0.06, 0.06),
            border * h + 0.11 + ((j + 0.3) / lines) * (deep - 0.05) + rng.range(-0.02, 0.02),
            rng.range(0.34, 0.5) * (1.06 - j * 0.09),
          ]);
      }
      const stranger = 9;
      swims.forEach(([u, v, long], k) => {
        if (k === stranger) {
          fish(d, rng, spot, [u, v], 0.36, -1, [0.05, 0.2, 0.68], [0.3, 0.55, 0.92]);
          return;
        }
        const body = SHOAL[(k * 7 + rng.int(0, 2)) % SHOAL.length]!;
        const second = SHOAL[(k * 7 + 3) % SHOAL.length]!;
        fish(d, rng, spot, [u, v], long, 1, body, body === second ? GOLD : second);
      });
    },
  };
}
