import type { Random } from '../../random.ts';
import { iron, orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, hoop, TAU, type Profile } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { hueOf, type Dry } from './herbs-plants.ts';
import { copper, enamel, FLAT, matt, toned, turned } from './kitchen-things.ts';

/** Tools and vessels of those who know plants. */

const CORK: Vec3 = [0.62, 0.43, 0.26];
export const PORCELAIN: Vec3 = [0.93, 0.92, 0.88];

/** The tones of old glass. */
export const GLASS: readonly Vec3[] = [
  [0.72, 0.34, 0.06],
  [0.16, 0.42, 0.2],
  [0.12, 0.3, 0.58],
  [0.5, 0.18, 0.42],
  [0.3, 0.58, 0.5],
  [0.86, 0.6, 0.2],
  [0.2, 0.5, 0.56],
  [0.66, 0.16, 0.12],
];

const BOTTLES: readonly Profile[] = [
  // A slim one, a belly, one with shoulders and a drop
  [
    [0.3, 0],
    [0.34, 0.03],
    [0.33, 0.6],
    [0.12, 0.8],
    [0.12, 0.98],
    [0.15, 1],
  ],
  [
    [0.3, 0],
    [0.5, 0.14],
    [0.52, 0.34],
    [0.36, 0.58],
    [0.11, 0.72],
    [0.11, 0.97],
    [0.15, 1],
  ],
  [
    [0.38, 0],
    [0.4, 0.03],
    [0.4, 0.55],
    [0.3, 0.68],
    [0.13, 0.74],
    [0.13, 0.96],
    [0.17, 1],
  ],
  [
    [0.42, 0],
    [0.5, 0.1],
    [0.3, 0.5],
    [0.1, 0.78],
    [0.1, 0.97],
    [0.14, 1],
  ],
];

/**
 * Bottle of coloured glass with a cork. With `light` it stands in front of a window: the day shines
 * through it.
 */
export function bottle(
  d: Draft,
  tint: Vec3,
  tall: number,
  shape = 0,
  { light = 0, sides = 9, full = 0.7 }: { light?: number; sides?: number; full?: number } = {},
): void {
  const line = BOTTLES[shape % BOTTLES.length]!;
  enamel(d, tint);
  const pale = toned([tint[0] + 0.12, tint[1] + 0.13, tint[2] + 0.12], 1.15);
  turned(
    d,
    [0, 0, 0],
    line.map(([r, h]) => [r * tall * 0.62, h * tall] as const),
    sides,
    // What is in it makes the lower part darker.
    line.map(([, h]) => (h < full ? tint : pale)),
  );
  if (light) {
    // The day shines through the part that is full.
    d.use('emissive', tint, 0, light);
    const [, low, wide] = line;
    turned(
      d,
      [0, 0, 0],
      [
        [low![0] * tall * 0.625, low![1] * tall + tall * 0.05],
        [wide![0] * tall * 0.625, wide![1] * tall],
      ],
      sides,
    );
  }
  matt(d, CORK);
  const neck = line.at(-1)![0] * tall * 0.62;
  turned(
    d,
    [0, tall, 0],
    [
      [neck, 0],
      [neck * 0.95, tall * 0.07 + 0.004],
      [0, tall * 0.075 + 0.004],
    ],
    6,
  );
}

/** Jar of white porcelain with a band in the colour of what it holds. Of course without a label. */
export function porcelain(d: Draft, band: Vec3, r: number, tall: number): void {
  enamel(d, PORCELAIN);
  const c = PORCELAIN;
  turned(
    d,
    [0, 0, 0],
    [
      [r * 0.88, 0],
      [r, tall * 0.34],
      [r, tall * 0.35],
      [r, tall * 0.55],
      [r, tall * 0.56],
      [r * 0.92, tall * 0.8],
      [r * 0.82, tall * 0.84],
    ],
    10,
    [c, c, band, band, c, c, c],
  );
  turned(
    d,
    [0, tall * 0.84, 0],
    [
      [r * 0.92, 0],
      [r * 0.6, tall * 0.11],
      [r * 0.12, tall * 0.15],
    ],
    10,
    [band, c, c],
  );
  brass(d);
  orb(d, 0, tall * 1.02, 0, r * 0.18, { sides: 5, rows: 3 });
}

/** Clear jar full of leaves, petals or seeds. */
export function dryJar(d: Draft, kind: Dry, r: number, tall: number, k = 0): void {
  const glass: Vec3 = [0.6, 0.72, 0.68];
  const full = 0.62 + 0.07 * (k % 4);
  matt(d, hueOf(kind, k));
  const tint = (j: number): Vec3 => toned(hueOf(kind, j + k), 0.78 + 0.13 * ((j * 2 + k) % 3));
  turned(
    d,
    [0, 0, 0],
    [
      [r * 0.95, 0],
      [r, tall * full * 0.3],
      [r, tall * full * 0.7],
      [r, tall * full],
      [r, tall * full + 0.003],
      [r * 0.98, tall * 0.88],
      [r * 0.76, tall],
    ],
    8,
    [tint(0), tint(1), tint(2), tint(3), glass, glass, glass],
  );
  matt(d, CORK);
  turned(
    d,
    [0, tall, 0],
    [
      [r * 0.82, 0],
      [r * 0.84, 0.024],
      [0, 0.027],
    ],
    8,
  );
}

/** Mortar of stone and a pestle that leans in it. */
export function mortar(d: Draft, r: number, tint: Vec3, inside: Vec3): void {
  d.use('limestone', tint, 0.1, 0.4);
  turned(
    d,
    [0, 0, 0],
    [
      [r * 0.72, 0],
      [r * 0.56, r * 0.2],
      [r * 0.94, r * 0.7],
      [r, r * 1.5],
      [r * 0.84, r * 1.5],
      [r * 0.74, r * 0.95],
    ],
    14,
  );
  matt(d, inside);
  turned(
    d,
    [0, r * 0.98, 0],
    [
      [r * 0.76, 0],
      [r * 0.3, r * 0.12],
      [0, r * 0.1],
    ],
    10,
  );
  d.use('limestone', toned(tint, 1.12), 0.1, 0.4);
  d.tube(
    [
      [-r * 0.2, r * 1.0, 0],
      [r * 0.2, r * 1.5, r * 0.1],
      [r * 1.25, r * 2.7, r * 0.3],
      [r * 1.32, r * 2.78, r * 0.31],
    ],
    (t) => r * (t < 0.2 ? 0.27 : t < 0.5 ? 0.17 : t < 0.95 ? 0.14 : 0.05),
    7,
  );
}

/** Scales with two pans on chains. They stand along z. */
export function balance(d: Draft, size: number, load?: Dry, rng?: Random): void {
  const s = size;
  wood(d, 0.4);
  slab(d, 0, 0, 0, 0.09 * s, 0.03 * s, 0.17 * s, 0, { bevel: 0.006 });
  brass(d);
  turned(
    d,
    [0, 0.03 * s, 0],
    [
      [0.035 * s, 0],
      [0.018 * s, 0.03 * s],
      [0.012 * s, 0.09 * s],
      [0.011 * s, 0.4 * s],
      [0.022 * s, 0.42 * s],
      [0.008 * s, 0.45 * s],
      [0, 0.47 * s],
    ],
    9,
  );
  const tip = 0.035;
  d.tube(
    curve(
      [
        [0, (0.42 + tip) * s, -0.2 * s],
        [0, 0.45 * s, -0.07 * s],
        [0, 0.45 * s, 0.07 * s],
        [0, (0.42 - tip) * s, 0.2 * s],
      ],
      8,
    ),
    (t) => (0.006 + 0.007 * Math.sin(Math.PI * t)) * s,
    6,
  );
  for (const way of [-1, 1]) {
    const top = (0.42 - way * tip) * s;
    const pan = top - 0.27 * s;
    brass(d);
    turned(
      d,
      [0, pan, way * 0.2 * s],
      [
        [0.03 * s, 0],
        [0.075 * s, 0.014 * s],
        [0.095 * s, 0.034 * s],
        [0.09 * s, 0.034 * s],
        [0.03 * s, 0.008 * s],
        [0, 0.006 * s],
      ],
      14,
    );
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.4;
      d.tube(
        [
          [0, top, way * 0.2 * s],
          [Math.cos(a) * 0.092 * s, pan + 0.034 * s, way * 0.2 * s + Math.sin(a) * 0.092 * s],
        ],
        0.0022 * s,
        3,
      );
    }
    if (way > 0 && load && rng) {
      matt(d, hueOf(load));
      turned(
        d,
        [0, pan + 0.016 * s, way * 0.2 * s],
        [
          [0.078 * s, 0],
          [0.05 * s, 0.03 * s],
          [0, 0.042 * s],
        ],
        9,
        [hueOf(load, 1), hueOf(load, 2), hueOf(load)],
      );
    } else if (way < 0) {
      for (const [k, r] of [0.022, 0.016, 0.012].entries())
        turned(
          d,
          [(k - 1) * 0.034 * s, pan + 0.012 * s, way * 0.2 * s + (k % 2) * 0.02 * s],
          [
            [r * s, 0],
            [r * s, r * 2 * s],
            [r * 0.4 * s, r * 2.2 * s],
            [r * 0.5 * s, r * 2.9 * s],
            [0, r * 3 * s],
          ],
          7,
        );
    }
  }
}

/**
 * Still of copper on its own small stove. The steam goes through the swan neck into the barrel, and
 * out of it comes water that smells of flowers. The neck points along z.
 */
export function still(d: Draft, size: number): void {
  const s = size;
  // Stove of iron with a small fire
  iron(d);
  turned(
    d,
    [0, 0, 0],
    [
      [0.27 * s, 0.02 * s],
      [0.29 * s, 0.05 * s],
      [0.27 * s, 0.34 * s],
      [0.31 * s, 0.36 * s],
      [0.31 * s, 0.38 * s],
      [0.2 * s, 0.38 * s],
    ],
    18,
  );
  d.use('emissive', [1, 0.42, 0.12], 0, 0.8);
  for (const k of [-1, 0, 1])
    d.quad(
      [0.291 * s, 0.1 * s, (k * 0.055 + 0.018) * s],
      [0.291 * s, 0.1 * s, (k * 0.055 - 0.018) * s],
      [0.288 * s, 0.24 * s, (k * 0.055 - 0.018) * s],
      [0.288 * s, 0.24 * s, (k * 0.055 + 0.018) * s],
    );
  copper(d);
  // Kettle, and on it the head like an onion
  turned(
    d,
    [0, 0.38 * s, 0],
    [
      [0.2 * s, 0],
      [0.3 * s, 0.09 * s],
      [0.32 * s, 0.24 * s],
      [0.26 * s, 0.38 * s],
      [0.13 * s, 0.46 * s],
      [0.12 * s, 0.5 * s],
      [0.2 * s, 0.6 * s],
      [0.22 * s, 0.7 * s],
      [0.15 * s, 0.82 * s],
      [0.05 * s, 0.9 * s],
    ],
    20,
  );
  const neck: Vec3[] = curve(
    [
      [0, 1.24 * s, 0],
      [0, 1.44 * s, 0.05 * s],
      [0, 1.47 * s, 0.22 * s],
      [0, 1.3 * s, 0.5 * s],
      [0, 1.02 * s, 0.78 * s],
      [0, 0.88 * s, 0.86 * s],
    ],
    14,
  );
  d.tube(neck, (t) => (0.052 - 0.03 * t) * s, 9);
  brass(d);
  for (const h of [0.86, 1.23])
    turned(
      d,
      [0, h * s, 0],
      [
        [(h < 1 ? 0.13 : 0.055) * s, 0],
        [(h < 1 ? 0.148 : 0.072) * s, 0.008 * s],
        [(h < 1 ? 0.148 : 0.072) * s, 0.026 * s],
        [(h < 1 ? 0.13 : 0.055) * s, 0.034 * s],
      ],
      16,
    );
  for (const way of [-1, 1])
    d.tube(
      curve(
        [
          [way * 0.3 * s, 0.56 * s, 0],
          [way * 0.39 * s, 0.6 * s, 0],
          [way * 0.39 * s, 0.68 * s, 0],
          [way * 0.29 * s, 0.72 * s, 0],
        ],
        6,
      ),
      0.013 * s,
      6,
    );
  // Barrel with cold water, in which the pipe turns around and around
  copper(d, 0.86);
  turned(
    d,
    [0, 0.34 * s, 0.86 * s],
    [
      [0.2 * s, 0],
      [0.22 * s, 0.02 * s],
      [0.22 * s, 0.5 * s],
      [0.235 * s, 0.52 * s],
      [0.215 * s, 0.53 * s],
      [0.205 * s, 0.46 * s],
    ],
    18,
  );
  d.use('ceramic', [0.3, 0.5, 0.52], 0, 0.3);
  turned(
    d,
    [0, 0.79 * s, 0.86 * s],
    [
      [0.208 * s, 0],
      [0, 0.001],
    ],
    16,
  );
  brass(d);
  for (const h of [0.42, 0.74])
    turned(
      d,
      [0, h * s, 0.86 * s],
      [
        [0.221 * s, 0],
        [0.229 * s, 0.006 * s],
        [0.229 * s, 0.026 * s],
        [0.221 * s, 0.032 * s],
      ],
      18,
    );
  d.tube(
    [
      [0.2 * s, 0.42 * s, 0.86 * s],
      [0.3 * s, 0.42 * s, 0.86 * s],
      [0.32 * s, 0.38 * s, 0.86 * s],
    ],
    0.014 * s,
    6,
  );
  wood(d, 0.5);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    rod(
      d,
      [Math.cos(a) * 0.2 * s, 0, (0.86 + Math.sin(a) * 0.2) * s],
      [Math.cos(a) * 0.15 * s, 0.34 * s, (0.86 + Math.sin(a) * 0.15) * s],
      0.02 * s,
      6,
    );
  }
  slab(d, 0, 0.31 * s, 0.86 * s, 0.19 * s, 0.34 * s, 0.19 * s, 0, FLAT);
}

/** Small still of glass: a ball above a flame, a long cooler and a flask. It stands along z. */
export function glassStill(d: Draft, size: number, inside: Vec3): void {
  const s = size;
  const glass: Vec3 = [0.62, 0.78, 0.74];
  iron(d);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.3;
    rod(
      d,
      [Math.cos(a) * 0.1 * s, 0, Math.sin(a) * 0.1 * s],
      [Math.cos(a) * 0.075 * s, 0.17 * s, Math.sin(a) * 0.075 * s],
      0.005 * s,
      5,
    );
  }
  d.tube(hoop(0, 0.17 * s, 0, 0.075 * s, 12), 0.006 * s, 4);
  copper(d);
  turned(
    d,
    [0, 0, 0],
    [
      [0.045 * s, 0],
      [0.05 * s, 0.04 * s],
      [0.016 * s, 0.06 * s],
      [0.013 * s, 0.075 * s],
      [0, 0.076 * s],
    ],
    9,
  );
  d.use('emissive', [1, 0.7, 0.3], 0, 1);
  orb(d, 0, 0.1 * s, 0, 0.014 * s, { tall: 2, sides: 5, rows: 4 });
  enamel(d, inside);
  turned(
    d,
    [0, 0.16 * s, 0],
    [
      [0.03 * s, 0],
      [0.085 * s, 0.045 * s],
      [0.1 * s, 0.1 * s],
      [0.1 * s, 0.103 * s],
      [0.085 * s, 0.155 * s],
      [0.03 * s, 0.2 * s],
      [0.026 * s, 0.3 * s],
      [0.034 * s, 0.31 * s],
    ],
    12,
    [inside, inside, inside, glass, glass, glass, glass, glass],
  );
  matt(d, CORK);
  orb(d, 0, 0.475 * s, 0, 0.03 * s, { tall: 0.8, sides: 7, rows: 4 });
  enamel(d, glass);
  d.tube(
    curve(
      [
        [0, 0.42 * s, 0.02 * s],
        [0, 0.47 * s, 0.1 * s],
        [0, 0.43 * s, 0.2 * s],
        [0, 0.26 * s, 0.5 * s],
        [0, 0.17 * s, 0.6 * s],
        [0, 0.13 * s, 0.6 * s],
      ],
      14,
    ),
    0.011 * s,
    6,
  );
  // The cooler around the pipe
  enamel(d, [0.36, 0.62, 0.68]);
  d.tube(
    [
      [0, 0.405 * s, 0.24 * s],
      [0, 0.4 * s, 0.25 * s],
      [0, 0.27 * s, 0.48 * s],
      [0, 0.265 * s, 0.49 * s],
    ],
    (t) => (t === 0 || t === 1 ? 0.014 : 0.032) * s,
    8,
  );
  iron(d);
  rod(d, [0, 0, 0.36 * s], [0, 0.31 * s, 0.36 * s], 0.007 * s, 5);
  slab(d, 0, 0, 0.36 * s, 0.05 * s, 0.012 * s, 0.05 * s, 0, FLAT);
  enamel(d, toned(inside, 1.3));
  turned(
    d,
    [0, 0, 0.6 * s],
    [
      [0.07 * s, 0],
      [0.074 * s, 0.012 * s],
      [0.055 * s, 0.05 * s],
      [0.055 * s, 0.053 * s],
      [0.02 * s, 0.11 * s],
      [0.02 * s, 0.14 * s],
      [0.026 * s, 0.146 * s],
    ],
    11,
    [toned(inside, 1.3), toned(inside, 1.3), toned(inside, 1.3), glass, glass, glass, glass],
  );
}
