import type { Random } from '../../random.ts';
import { basket, iron, orb, rod, rope, slab, strokes } from '../../street/craft.ts';
import { crate } from '../../street/goods.ts';
import { glow, wood } from '../../street/kinds.ts';
import { disc, face, hoop, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { chairAt } from './home-seats.ts';
import type { Chair } from './home-seats.ts';
import { CORAL, CREAM, flat, matt, mix, shade, SUN, TEAL, turned } from './home-things.ts';
import { casserole, kettle } from './home-food.ts';
import { tilted } from './study-animals.ts';
import { flying, TERN } from './study-flight.ts';
import type { Flyer } from './study-flight.ts';
import { scribble } from './study-paper.ts';
import { posed, UP } from './workshop-things.ts';

/** Things for a house among the reeds. */

const REED: Vec3 = [0.8, 0.64, 0.36];
const LIME: Vec3 = [0.96, 0.93, 0.84];

/** Cooking place made of bricks and tiles, below a hood with a painted stork. The soup never stops. */
export function hearth(x: number, z: number, height: number): Piece {
  const [half, deep, top] = [1.05, 0.74, 0.88];
  const hood = 1.72;
  return {
    x,
    z,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top }],
    glow: { x: 1.0, y: 1.25, power: 2.4 },
    steam: { x: 0.42, y: 1.16, z: 0.6, over: 0.1, wide: 0.26, tall: 0.6 },
    draw(d, rng) {
      matt(d, LIME);
      slab(d, deep / 2, 0, 0, deep / 2, 0.1, half, 0, { bevel: 0.01 });
      // Front of tiles, with an opening for the fire and one for the wood
      const [w, h] = [0.15, 0.15];
      const open = (b: number, y: number): boolean =>
        (Math.abs(b - 0.42) < 0.3 && y < 0.55) || (Math.abs(b + 0.5) < 0.38 && y < 0.55);
      d.use('brick', [0.9, 0.86, 0.8], 0.3, 0.5);
      slab(d, deep / 2 - 0.12, 0.1, 0, deep / 2 - 0.12, top - 0.05, half - 0.02, 0, flat);
      for (const s of [-1, 1])
        slab(d, deep / 2, 0.1, s * (half - 0.04), deep / 2 - 0.02, top - 0.05, 0.04, 0, flat);
      slab(d, deep - 0.13, 0.1, -0.04, 0.11, top - 0.05, 0.13, 0, flat);
      slab(d, deep - 0.13, 0.55, 0, 0.11, top - 0.05, half - 0.05, 0, flat);
      const tiled = (b: number, y: number): void => {
        const dark = (Math.round(b / w) + Math.round(y / h)) % 3 === 0;
        matt(d, shade(dark ? [0.2, 0.42, 0.36] : [0.86, 0.84, 0.72], rng.range(0.9, 1.08)));
        slab(d, deep - 0.012, y + 0.004, b, 0.012, y + h - 0.004, w / 2 - 0.004, 0, {
          bevel: 0.004,
        });
      };
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 14; i++) {
          const [b, y] = [(i - 6.5) * w, 0.1 + j * h * 0.97];
          if (!open(b, y)) tiled(b, y);
        }
      d.use('limestone', [0.92, 0.88, 0.8], 0.2, 0.4);
      slab(d, deep / 2 + 0.02, top - 0.05, 0, deep / 2 + 0.02, top, half + 0.03, 0, {
        bevel: 0.012,
      });
      iron(d);
      slab(d, 0.42, top, 0.42, 0.26, top + 0.012, 0.42, 0, { bevel: 0.004 });
      for (const b of [0.2, 0.64]) disc(d, 0.42, top + 0.0135, b, 0.13, 14);
      // Fire behind bars, and wood beside it
      d.use('emissive', [1, 0.42, 0.1], 0, 0.55);
      for (let k = 0; k < 7; k++) {
        const b = 0.2 + k * 0.075;
        const y = 0.24 + 0.13 * Math.abs(Math.sin(k * 2.1 + 1));
        const outline: Vec3[] = [
          [0.5, 0.13, b + 0.05],
          [0.5, 0.13, b - 0.05],
          [0.5, 0.2, b - 0.04],
          [0.5, y + 0.06, b + 0.01],
          [0.5, 0.2, b + 0.05],
        ];
        face(d, outline, 1, 0, 0);
      }
      iron(d);
      for (let k = 0; k < 6; k++)
        rod(
          d,
          [deep - 0.03, 0.1, 0.16 + k * 0.105],
          [deep - 0.03, 0.27, 0.16 + k * 0.105],
          0.008,
          4,
        );
      rod(d, [deep - 0.03, 0.27, 0.13], [deep - 0.03, 0.27, 0.71], 0.009, 4);
      for (let k = 0; k < 9; k++) {
        const [b, y] = [-0.78 + (k % 5) * 0.13 + (k > 4 ? 0.06 : 0), 0.155 + (k > 4 ? 0.105 : 0)];
        d.use('beam', shade([0.8, 0.62, 0.42], rng.range(0.8, 1.15)), 0.4, rng.next());
        rod(d, [0.42, y, b], [deep - 0.05, y, b + rng.range(-0.01, 0.01)], 0.055, 7);
      }

      casserole(d, 0.42, top + 0.012, 0.6, 0.2, 0.27, [0.16, 0.34, 0.3], [0.84, 0.46, 0.12]);
      wood(d, 0.4);
      rod(d, [0.42, top + 0.2, 0.6], [0.58, top + 0.52, 0.74], 0.011, 6);
      kettle(d, 0.4, top + 0.012, 0.16, 2.6, CORAL);
      d.use('beam', [1, 0.8, 0.56], 0.12, 0.4);
      posed(d, [0.42, top, -0.5], [0.98, 0, 0.2], UP, (o) => {
        slab(o, 0, 0, 0, 0.14, 0.022, 0.24, 0, { bevel: 0.006 });
        for (let k = 0; k < 6; k++) {
          matt(o, [0.92, 0.42, 0.1]);
          turned(
            o,
            -0.04 + (k % 3) * 0.04,
            0.022,
            -0.1 + k * 0.03,
            [
              [0.016, 0],
              [0.016, 0.008],
              [0, 0.008],
            ],
            8,
          );
        }
      });

      // The hood goes up to the ceiling.
      const line: readonly Vec2[] = [
        [0.72, hood],
        [0.72, hood + 0.13],
        [0.42, height - 0.52],
        [0.36, height],
      ];
      const wide = [half + 0.04, half + 0.04, 0.62, 0.55];
      for (let k = 0; k < line.length - 1; k++) {
        const [[a0, y0], [a1, y1]] = [line[k]!, line[k + 1]!];
        const [w0, w1] = [wide[k]!, wide[k + 1]!];
        if (k) matt(d, LIME);
        else wood(d, 0.3);
        d.quad([a0, y0, w0], [a0, y0, -w0], [a1, y1, -w1], [a1, y1, w1]);
        d.quad([0, y0, w0], [a0, y0, w0], [a1, y1, w1], [0, y1, w1]);
        d.quad([a0, y0, -w0], [0, y0, -w0], [0, y1, -w1], [a1, y1, -w1]);
      }
      matt(d, shade(LIME, 0.6));
      d.quad(
        [0, hood, -wide[0]!],
        [0.72, hood, -wide[0]!],
        [0.72, hood, wide[0]!],
        [0, hood, wide[0]!],
      );

      // The storks were here before the roof was.
      const [bottom, up] = [hood + 0.16, height - 0.55];
      const on = (a: number, b: number, lift = 0.003): Vec3 => {
        return [
          0.71 - (0.3 * b * (up - bottom + 0.03)) / (height - 0.52 - hood - 0.13) + lift,
          bottom + b * (up - bottom),
          -a,
        ];
      };
      stork(d, on);

      // Pans and herbs below its edge
      iron(d);
      rod(d, [0.66, hood - 0.02, -0.95], [0.66, hood - 0.02, 0.95], 0.008, 5);
      for (const [k, b] of [-0.8, -0.56, -0.34].entries()) {
        d.use('copper', [1, 0.72, 0.52], 0.1, 0.4);
        const r = 0.11 - k * 0.018;
        posed(d, [0.66, hood - 0.2 - r, b], [0.1, 0, 1], [1, 0, 0], (o) =>
          turned(
            o,
            0,
            0,
            0,
            [
              [0, 0],
              [r, 0],
              [r * 1.12, 0.05],
              [r, 0.045],
              [0, 0.012],
            ],
            14,
          ),
        );
        rod(d, [0.67, hood - 0.03, b], [0.67, hood - 0.2, b], 0.007, 4);
      }
    },
  };
}

/** Stork on its nest, painted with a broad brush. `on` turns a flat place into one on the hood. */
function stork(d: Draft, on: (a: number, b: number, lift?: number) => Vec3): void {
  const shape = (tint: Vec3, lift: number, points: readonly Vec2[]): void => {
    matt(d, tint);
    face(
      d,
      points.map(([a, b]) => on(a, b, lift)),
      0.94,
      0.34,
      0,
    );
  };
  shape(shade(TEAL, 1.15), 0.003, [
    [-0.8, 0],
    [0.8, 0],
    [0.74, 0.1],
    [0.5, 0.07],
    [0.3, 0.13],
    [0, 0.09],
    [-0.3, 0.14],
    [-0.55, 0.07],
    [-0.75, 0.12],
  ]);
  shape(
    SUN,
    0.003,
    Array.from(
      { length: 16 },
      (_, k) =>
        [0.36 + Math.cos((k / 16) * TAU) * 0.11, 0.74 + Math.sin((k / 16) * TAU) * 0.18] as const,
    ),
  );
  matt(d, [0.5, 0.32, 0.16]);
  for (let k = 0; k < 14; k++) {
    const a = -0.3 + (k % 7) * 0.075;
    rod(
      d,
      on(a - 0.09, 0.12 + (k % 4) * 0.035),
      on(a + 0.13, 0.13 + ((k * 3) % 5) * 0.035),
      0.007,
      3,
    );
  }
  matt(d, CORAL);
  rod(d, on(-0.09, 0.22), on(-0.07, 0.46), 0.008, 4);
  rod(d, on(-0.02, 0.22), on(-0.03, 0.46), 0.008, 4);
  shape([0.98, 0.97, 0.92], 0.006, [
    [-0.27, 0.42],
    [-0.12, 0.4],
    [0.04, 0.42],
    [0.12, 0.52],
    [0.13, 0.66],
    [0.17, 0.8],
    [0.16, 0.92],
    [0.1, 0.94],
    [0.06, 0.86],
    [0.07, 0.74],
    [0.03, 0.64],
    [-0.1, 0.62],
  ]);
  shape([0.08, 0.09, 0.1], 0.008, [
    [-0.34, 0.38],
    [-0.12, 0.42],
    [0, 0.5],
    [-0.08, 0.57],
    [-0.2, 0.52],
  ]);
  shape(CORAL, 0.007, [
    [0.155, 0.86],
    [0.37, 0.8],
    [0.16, 0.92],
  ]);
  shape([0.08, 0.09, 0.1], 0.009, [
    [0.115, 0.89],
    [0.13, 0.875],
    [0.14, 0.895],
    [0.125, 0.91],
  ]);
}

/** Bundle of reeds that dries below the beams, along z. */
export function reeds(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  long: number,
  ceiling: number,
  count = 26,
): void {
  for (let k = 0; k < count; k++) {
    const a = k * 2.4;
    const q = Math.sqrt((k + 0.5) / count) * 0.1;
    const [c, s] = [Math.cos(a) * q, Math.sin(a) * q * 0.7];
    const [z0, z1] = [z - long / 2 + rng.range(-0.09, 0.09), z + long / 2 + rng.range(-0.12, 0.12)];
    matt(d, shade(mix(REED, [0.5, 0.56, 0.26], rng.range(0, 0.6)), rng.range(0.8, 1.15)));
    d.tube(
      [
        [x + c * 1.15, y + s, z0],
        [x + c * 0.8, y + s * 0.8 - 0.01, z],
        [x + c * 1.7, y + s * 1.5, z1],
      ],
      0.0065,
      3,
    );
    if (k % 3) continue;
    d.use('fabric', [0.36, 0.2, 0.1], 0.1, 0.05);
    rod(
      d,
      [x + c * 1.7, y + s * 1.5, z1 - 0.17],
      [x + c * 1.75, y + s * 1.55, z1 - 0.02],
      0.016,
      6,
    );
  }
  rope(d);
  for (const b of [-long * 0.28, long * 0.24]) {
    d.tube(hoop(x, y, z + b, 0.095, 10, [1, 0, 0], [0, 0.8, 0]), 0.008, 4);
    rod(d, [x, y + 0.07, z + b], [x, ceiling, z + b], 0.004, 3);
  }
}

/** Shade woven of reeds. Its light falls through the gaps onto the walls. */
export function reedLamp(
  height: number,
  x: number,
  z: number,
  low: number,
  r: number,
  power = 2.2,
): Piece {
  return {
    x,
    z,
    glow: { y: low - 0.12, power },
    draw(d) {
      matt(d, [0.16, 0.13, 0.1]);
      rod(d, [0, low + r * 0.9, 0], [0, height, 0], 0.004, 4);
      const [n, m] = [22, 7];
      const line = (t: number): Vec2 => [
        r * (0.16 + 0.84 * Math.sin((1 - t) * Math.PI * 0.5) ** 0.8),
        low + r * 0.95 * t,
      ];
      d.use('plaster', REED, 0.2, 0.3);
      d.grid(
        n,
        m,
        true,
        (i, j, p) => {
          const k = i % n;
          const a = (-k / n) * TAU;
          const [q, y] = line(j / m);
          const bump = ((k + j) % 2 ? 1 : -1) * 0.014 * r;
          p.set([Math.cos(a) * (q + bump), y, Math.sin(a) * (q + bump), i * 0.05, j * 0.05]);
        },
        (i, j) => (((i % n) + j) % 2 ? [1.1, 0.84, 0.46] : [0.62, 0.42, 0.2]),
      );
      d.use('emissive', [1, 0.76, 0.46], 0, 0.16);
      d.grid(16, 3, true, (i, j, p) => {
        const a = ((i % 16) / 16) * TAU;
        const [q, y] = line((j / 3) * 0.96);
        p.set([
          Math.cos(a) * (q - 0.014 * r - 0.004),
          y - 0.004,
          Math.sin(a) * (q - 0.014 * r - 0.004),
          i * 0.05,
          j * 0.05,
        ]);
      });
      d.use('plaster', [0.5, 0.33, 0.17], 0.2, 0.6);
      d.tube(hoop(0, low, 0, r, 22), 0.009, 4);
      glow(d);
      orb(d, 0, low + r * 0.3, 0, 0.035, { sides: 8, rows: 5 });
    },
  };
}

/** Basket that somebody is weaving: the ribs still stand up like the rays of a crown. */
export function begun(d: Draft, rng: Random, x: number, y: number, z: number, r: number): void {
  basket(d, x, y, z, r * 0.8, r, r * 0.6, { sides: 20, rows: 5 });
  matt(d, shade(REED, 0.9));
  for (let k = 0; k < 20; k++) {
    const a = ((k + 0.5) / 20) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const h = rng.range(0.42, 0.62);
    d.tube(
      [
        [x + c * r * 0.98, y + r * 0.56, z + s * r * 0.98],
        [x + c * r * 1.1, y + r * 0.6 + h * 0.5, z + s * r * 1.1],
        [x + c * r * (1.3 + rng.range(-0.1, 0.25)), y + r * 0.6 + h, z + s * r * 1.35],
      ],
      0.0045,
      3,
    );
  }
  // The strand that comes next
  d.tube(
    [
      [x + r, y + r * 0.62, z],
      [x + r * 1.5, y + r * 0.5, z + 0.12],
      [x + r * 1.9, y - 0.02, z + 0.34],
      [x + r * 2.4, 0.012, z + 0.3],
    ],
    0.006,
    4,
  );
}

/** Tub in which reeds and willow lie in water until they bend. */
export function soaking(d: Draft, rng: Random, x: number, z: number): void {
  wood(d, 0.3);
  turned(
    d,
    x,
    0,
    z,
    [
      [0.24, 0],
      [0.29, 0.36],
      [0.265, 0.36],
      [0.255, 0.28],
    ],
    16,
  );
  iron(d);
  for (const [r, y] of [
    [0.256, 0.08],
    [0.28, 0.27],
  ] as const)
    d.tube(hoop(x, y, z, r + 0.003, 16), 0.008, 4, 1.4);
  d.use('ceramic', [0.12, 0.24, 0.22], 0.02, 0.3);
  disc(d, x, 0.29, z, 0.262, 14);
  for (let k = 0; k < 26; k++) {
    const a = rng.range(0, TAU);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const lean = rng.range(0.15, 0.5);
    matt(d, shade(mix(REED, [0.42, 0.46, 0.2], rng.range(0, 1)), rng.range(0.85, 1.1)));
    d.tube(
      [
        [x - c * 0.12, 0.24, z - s * 0.12],
        [x + c * 0.16, 0.8, z + s * 0.16],
        [x + c * lean, rng.range(1.1, 1.55), z + s * lean],
      ],
      (t) => 0.0065 - 0.003 * t,
      3,
    );
  }
}

/**
 * Chairs that wait on pegs for the next high water. Lines on the wall below tell how far it came,
 * and in which year.
 */
export function floodWall(
  x: number,
  z: number,
  turn: number,
  half: number,
  chairs: readonly (readonly [Chair, Vec3 | undefined])[],
): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0.25, z: 0, hx: 0.25, hz: half, bottom: 1.72, top: 2.6 }],
    draw(d, rng) {
      wood(d, 0.4);
      slab(d, 0.018, 2.02, 0, 0.018, 2.12, half, 0, { bevel: 0.006 });
      chairs.forEach(([kind, tint], k) => {
        const b = ((k + 0.5) / chairs.length - 0.5) * half * 2;
        wood(d, 0.6);
        for (const s of [-0.13, 0.13]) rod(d, [0.03, 2.07, b + s], [0.13, 2.09, b + s], 0.013, 6);
        // Hung up by the front of the seat, with the back below
        posed(d, [0.09, 2.58, b], [0, -1, 0], [1, 0, 0], (o) => chairAt(o, kind, tint));
      });
      const board = { o: [0.004, 0, 0] as Vec3, right: [0, 0, -1] as Vec3, up: UP };
      const lines: readonly (readonly [y: number, tint: Vec3, long: number])[] = [
        [0.31, [0.2, 0.42, 0.56], 0.9],
        [0.52, [0.16, 0.36, 0.42], 0.7],
        [0.68, [0.3, 0.5, 0.56], 0.95],
        [1.06, [0.1, 0.26, 0.42], 1],
      ];
      for (const [k, [y, tint, long]] of lines.entries()) {
        matt(d, tint);
        const n = 26;
        const o = y < 0.9 ? { ...board, o: [0.034, 0, 0] as Vec3 } : board;
        strokes(
          d,
          o,
          [
            Array.from({ length: n + 1 }, (_, i): Vec2 => [
              (i / n - 0.5) * 2 * half * long,
              y + 0.008 * Math.sin(i * 1.7 + k),
            ]),
          ],
          0.005,
        );
        const a = half * long - 0.42;
        strokes(d, o, scribble(rng, a, y + 0.025, 0.24, 0.045), 0.0035);
      }
    },
  };
}

/** Barn swallow: blue above, rust below its bill, and long streamers. */
const SWALLOW: Flyer = {
  ...TERN,
  paint: (up, t) =>
    up > -0.05 ? [0.04, 0.08, 0.2] : t > 0.7 ? [0.56, 0.16, 0.05] : [0.93, 0.86, 0.74],
  bill: { from: [0.25, 0.013], to: [0.29, 0.008], r: 0.01, tint: [0.05, 0.05, 0.05] },
  wing: {
    ...TERN.wing,
    span: 0.52,
    chord: 0.15,
    paint: (_u, v, under) => (under && v < 0.5 ? [0.84, 0.76, 0.64] : [0.05, 0.09, 0.2]),
  },
  tail: { x: -0.2, y: 0.01, long: 0.34, wide: 0.1, fork: 0.92, tint: [0.05, 0.09, 0.2] },
};

/** A swallow in flight, through the open door. */
export const swallow = (
  x: number,
  y: number,
  z: number,
  turn: number,
  pitch: number,
  roll: number,
  up: number,
): Piece => ({
  x,
  y,
  z,
  turn,
  draw: (d) => flying(tilted(d, 0.27, pitch, roll), SWALLOW, up),
});

/** Nest of mud below the ceiling, with three wide bills in it. */
export function nest(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      const [n, m] = [12, 5];
      d.use('plaster', [0.46, 0.34, 0.24], 0.4, 0.4);
      d.grid(
        n,
        m,
        false,
        (i, j, p) => {
          const a = (i / n) * Math.PI - Math.PI / 2;
          const t = j / m;
          const r =
            0.13 * Math.sin((1 - t) * Math.PI * 0.5) ** 0.6 * (1 + 0.05 * Math.sin(i * 7 + j * 5));
          p.set([Math.cos(a) * r, -0.15 * t, Math.sin(a) * r, i * 0.05, j * 0.05]);
        },
        (i, j) => shade([0.46, 0.34, 0.24], 0.8 + 0.3 * Math.abs(Math.sin(i * 3.1 + j * 1.7))),
      );
      matt(d, [0.2, 0.14, 0.1]);
      face(
        d,
        Array.from({ length: n + 1 }, (_, i): Vec3 => [
          Math.cos((i / n) * Math.PI - Math.PI / 2) * 0.125,
          -0.008,
          Math.sin((i / n) * Math.PI - Math.PI / 2) * 0.125,
        ]),
        0,
        1,
        0,
      );
      wood(d, 0.4);
      slab(d, 0.08, -0.19, 0, 0.08, -0.165, 0.16, 0, { bevel: 0.004 });
      for (const [k, b] of [-0.06, 0, 0.062].entries()) {
        matt(d, [0.08, 0.1, 0.18]);
        orb(d, 0.065, 0.02 + (k % 2) * 0.012, b, 0.028, { sides: 8, rows: 6 });
        matt(d, [0.56, 0.18, 0.06]);
        orb(d, 0.08, 0.008 + (k % 2) * 0.012, b, 0.02, { sides: 6, rows: 4 });
        matt(d, [0.95, 0.66, 0.12]);
        for (const way of [-1, 1])
          rod(
            d,
            [0.088, 0.024 + (k % 2) * 0.012, b],
            [0.108 + rng.range(0, 0.008), 0.03 + (k % 2) * 0.012 + way * 0.012, b],
            0.0055,
            4,
          );
      }
    },
  };
}

/** Baskets of all sizes, stacked as they come. */
export function basketHeap(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.3, hz: 0.72, top: 0.62 },
    draw(d) {
      basket(d, 0, 0, -0.42, 0.2, 0.26, 0.32);
      basket(d, 0.01, 0.12, -0.42, 0.19, 0.245, 0.32);
      basket(d, 0, 0.24, -0.42, 0.18, 0.235, 0.32);
      basket(d, 0.02, 0, 0.14, 0.17, 0.21, 0.46);
      basket(d, -0.04, 0, 0.55, 0.13, 0.16, 0.2, { sides: 14, rows: 4 });
      basket(d, 0.15, 0, 0.54, 0.07, 0.1, 0.13, { sides: 12, rows: 3 });
      d.use('plaster', [0.5, 0.33, 0.17], 0.2, 0.6);
      d.tube(
        Array.from({ length: 11 }, (_, k): Vec3 => {
          const a = (k / 10) * Math.PI;
          return [0.02, 0.45 + Math.sin(a) * 0.26, 0.14 + Math.cos(a) * 0.2];
        }),
        0.012,
        5,
      );
    },
  };
}

/** Crate with onions, leeks and roots from the garden behind the dyke. */
export function roots(d: Draft, rng: Random, x: number, z: number, turn: number): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  crate(d, (a, up, b) => [x + c * a - s * b, up, z + s * a + c * b], 0.19, 0.26, 0.2);
  for (let k = 0; k < 18; k++) {
    const [a, b] = [rng.range(-0.14, 0.14), rng.range(-0.2, 0.2)];
    matt(
      d,
      shade(
        rng.pick<Vec3>([[0.78, 0.5, 0.2], [0.72, 0.56, 0.36], CREAM, [0.56, 0.2, 0.28]]),
        rng.range(0.85, 1.1),
      ),
    );
    orb(
      d,
      x + c * a - s * b,
      0.15 + (k > 9 ? 0.05 : 0),
      z + s * a + c * b,
      rng.range(0.032, 0.045),
      { sides: 7, rows: 5 },
    );
  }
}

/** Upright frame on which a mat of reeds grows, row by row. */
export function matFrame(x: number, z: number, turn: number): Piece {
  const [half, tall] = [0.86, 1.78];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.3, hz: half + 0.06, top: 1.7 },
    draw(d, rng) {
      wood(d, 0.35);
      for (const s of [-1, 1]) {
        slab(d, 0, 0.02, s * half, 0.035, tall, 0.035, 0, { bevel: 0.006 });
        slab(d, 0, 0, s * half, 0.34, 0.06, 0.04, 0, { bevel: 0.008 });
        for (const e of [-1, 1]) rod(d, [e * 0.28, 0.05, s * half], [0, 0.55, s * half], 0.02, 6);
      }
      for (const y of [0.3, tall - 0.12])
        rod(d, [0, y, -half - 0.09], [0, y, half + 0.09], 0.034, 9);
      // Threads that hold the mat
      rope(d);
      for (let k = 0; k < 9; k++) {
        const b = (k / 8 - 0.5) * 2 * (half - 0.12);
        rod(d, [0.036, 0.3, b], [0.036, tall - 0.12, b], 0.0032, 3);
      }
      const rows = 27;
      for (let k = 0; k < rows; k++) {
        const y = 0.36 + k * 0.034;
        const band = k % 9 > 5;
        matt(
          d,
          shade(band ? [0.42, 0.52, 0.26] : k % 9 === 2 ? CORAL : REED, rng.range(0.85, 1.12)),
        );
        const w = half - 0.07 + rng.range(-0.02, 0.025);
        rod(
          d,
          [0.036 + (k % 2) * 0.006, y, -w],
          [0.036 + ((k + 1) % 2) * 0.006, y + rng.range(-0.003, 0.003), w + rng.range(-0.02, 0.02)],
          0.0165,
          5,
        );
      }
      // The next reeds lie ready on a hook.
      for (let k = 0; k < 9; k++) {
        matt(d, shade(REED, rng.range(0.85, 1.12)));
        rod(
          d,
          [
            0.09 + (k % 3) * 0.02,
            0.012 + Math.floor(k / 3) * 0.02,
            -half * 0.8 + rng.range(-0.05, 0.05),
          ],
          [
            0.1 + (k % 3) * 0.02,
            0.012 + Math.floor(k / 3) * 0.02,
            half * 0.7 + rng.range(-0.1, 0.1),
          ],
          0.011,
          5,
        );
      }
    },
  };
}
