import { orb } from '../../street/craft.ts';
import { curve, lathe, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { blend } from './study-animals.ts';

import {
  INK,
  CREAM,
  GOLD,
  LEAF,
  painted,
  cloth,
  HEAD,
  R,
  eyes,
  smile,
  hat,
  times,
  leafAt,
} from './theatre-heads.ts';
import type { Pose, Puppet, Folk } from './theatre-heads.ts';

/** Everybody of wood who looks like a human being, and the king, who is a radish. */

/** Somebody of wood in clothes of cloth: people, kings and gardeners. */
export function folk(look: Folk): Puppet {
  return (d, { left = [0.1, -0.2, 0.1], right = [0.14, -0.14, 0.08], step = 0 }) => {
    const { skin, robe, trim, hair, legs, nose = 1, striped } = look;
    const hem = legs ? 0.3 : 0.1;
    // Legs and shoes
    for (const side of [-1, 1]) {
      const lift = side > 0 ? step : 0;
      cloth(d, legs ?? times(robe, 0.6));
      d.tube(
        [
          [0, 0.36, side * 0.045],
          [0.02 + lift * 0.12, 0.2 + lift * 0.06, side * 0.05],
          [0 + lift * 0.02, 0.045 + lift * 0.1, side * 0.052],
        ],
        legs ? 0.036 : 0.026,
        6,
      );
      painted(d, [0.16, 0.08, 0.05]);
      orb(d, 0.03 + lift * 0.02, 0.026 + lift * 0.1, side * 0.054, 0.038, {
        tall: 0.65,
        sides: 6,
        rows: 4,
      });
      orb(d, 0.066 + lift * 0.02, 0.022 + lift * 0.1, side * 0.056, 0.028, {
        tall: 0.7,
        sides: 6,
        rows: 3,
      });
    }
    // Body
    cloth(d, robe, striped);
    lathe(
      d,
      0,
      0,
      [
        [legs ? 0.11 : 0.185, hem],
        [legs ? 0.112 : 0.15, hem + 0.12],
        [0.098, 0.46],
        [0.1, 0.56],
        [0.085, 0.635],
        [0.035, 0.665],
      ],
      14,
      { plain: true, shape: (a, t) => 1 + 0.1 * (1 - t) ** 2 * Math.cos(a * 5 + 1) },
    );
    cloth(d, trim);
    if (!legs)
      lathe(
        d,
        0,
        0,
        [
          [0.19, hem - 0.004],
          [0.19, hem + 0.035],
        ],
        14,
        { plain: true, shape: (a, t) => 1 + 0.1 * (1 - t * 0.2) * Math.cos(a * 5 + 1) },
      );
    lathe(
      d,
      0,
      0,
      [
        [0.101, 0.448],
        [0.103, 0.475],
      ],
      12,
      { plain: true },
    );
    lathe(
      d,
      0,
      0,
      [
        [0.096, 0.615],
        [0.075, 0.65],
        [0.04, 0.685],
      ],
      12,
      { plain: true },
    );
    // Arms and hands
    [left, right].forEach(([a, up, out], k) => {
      const side = k ? -1 : 1;
      const shoulder: Vec3 = [0, 0.61, side * 0.085];
      const hand: Vec3 = [a, 0.61 + up, side * (0.085 + out)];
      const elbow: Vec3 = [
        a * 0.35 - 0.02,
        0.61 + up * 0.55 - 0.045,
        side * (0.085 + out * 0.62 + 0.03),
      ];
      cloth(d, robe, striped);
      d.tube([shoulder, elbow, hand], (t) => 0.034 + 0.012 * t, 6);
      cloth(d, trim);
      const near: Vec3 = [0, 1, 2].map((i) => elbow[i]! + (hand[i]! - elbow[i]!) * 0.86) as never;
      d.tube([near, hand], 0.05, 6);
      painted(d, skin);
      orb(d, ...hand, 0.033, { sides: 6, rows: 4 });
      if (k) look.holds?.(d, hand);
    });
    // Head
    painted(d, skin);
    d.tube(
      [
        [0, 0.65, 0],
        [0, 0.72, 0],
      ],
      0.03,
      7,
    );
    if (look.headless) return;
    orb(d, 0, HEAD, 0, R, { tall: 1.06, sides: 12, rows: 8 });
    for (const side of [-1, 1]) orb(d, -0.005, HEAD - 0.01, side * R, 0.026, { sides: 6, rows: 4 });
    painted(d, blend(skin, [0.85, 0.2, 0.12], 0.45));
    orb(d, R + 0.012 * nose, HEAD - 0.012, 0, 0.026 * nose, { tall: 0.85, sides: 8, rows: 5 });
    for (const side of [-1, 1])
      orb(d, R * 0.83, HEAD - 0.04, side * 0.066, 0.022, { sides: 6, rows: 3 });
    eyes(d, HEAD + 0.024, 0.044, R * 0.9);
    painted(d, hair);
    for (const side of [-1, 1])
      d.tube(
        [
          [R * 0.92, HEAD + 0.062, side * 0.022],
          [R * 0.86, HEAD + 0.07, side * 0.045],
          [R * 0.74, HEAD + 0.06, side * 0.07],
        ],
        0.0075,
        4,
      );
    if (look.beard) {
      for (let k = 0; k < 7; k++) {
        const s = (k - 3) / 3;
        orb(d, R * 0.72 - 0.03 * s * s, HEAD - 0.085 - 0.04 * (1 - s * s), s * 0.075, 0.034, {
          tall: 1.5,
          sides: 6,
          rows: 4,
        });
      }
      for (const side of [-1, 1])
        d.tube(
          [
            [R + 0.005, HEAD - 0.042, side * 0.006],
            [R * 0.95, HEAD - 0.052, side * 0.04],
            [R * 0.78, HEAD - 0.035, side * 0.078],
          ],
          (t) => 0.012 * (1 - t) + 0.003,
          5,
        );
    } else smile(d, R * 0.93, HEAD - 0.062, 0.042);
    hat(d, look.hat, look.hatTint ?? trim, hair, 3);
  };
}

/** The king is played by a radish. It has eyes, a moustache and no crown but its leaves. */
const radish = (d: Draft, pose: Pose, sleepy: boolean): void => {
  folk({
    skin: [0.8, 0.07, 0.2],
    robe: [0.3, 0.08, 0.3],
    trim: CREAM,
    hair: CREAM,
    hat: 'none',
    headless: true,
  })(d, pose);
  const pink: Vec3 = [0.8, 0.07, 0.2];
  painted(d, pink);
  d.grid(
    16,
    8,
    true,
    (i, j, p) => {
      const a = (-(i % 16) / 16) * TAU;
      const t = j / 8;
      const q = 0.175 * Math.sin(Math.PI * t ** 0.8) ** 0.75 + 0.003;
      p.set([Math.cos(a) * q, 0.655 + t * 0.34, Math.sin(a) * q, 0.5 + i * 0.01, 1.5 + t * 0.1]);
    },
    (_, j) => (j < 2 ? [0.96, 0.9, 0.86] : j < 3 ? [0.92, 0.5, 0.54] : pink),
  );
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const q = 0.12 + (k / 9) * 0.5;
    leafAt(
      d,
      [0, 0.985, 0],
      [Math.cos(a) * q, 0.9 - q * 0.4, Math.sin(a) * q],
      0.17 + (k % 3) * 0.035,
      times(LEAF, 0.85 + (k % 4) * 0.2),
    );
  }
  if (sleepy) {
    // Lids that are closed
    for (const side of [-1, 1]) {
      painted(d, INK);
      d.tube(
        [
          [0.158, 0.868, side * 0.03],
          [0.166, 0.85, side * 0.055],
          [0.148, 0.866, side * 0.084],
        ],
        0.0065,
        4,
      );
    }
  } else eyes(d, 0.855, 0.06, 0.148, 0.027);
  painted(d, CREAM);
  for (const side of [-1, 1]) {
    d.tube(
      curve(
        [
          [0.178, 0.805, side * 0.008],
          [0.178, 0.79, side * 0.05],
          [0.15, 0.79, side * 0.095],
          [0.13, 0.82, side * 0.125],
        ],
        5,
      ),
      (t) => 0.018 * (1 - t) + 0.004,
      6,
    );
    d.tube(
      [
        [0.16, 0.9, side * 0.035],
        [0.15, 0.912, side * 0.065],
        [0.135, 0.9, side * 0.09],
      ],
      0.009,
      4,
    );
  }
  // Ermine on the shoulders
  lathe(
    d,
    0,
    0,
    [
      [0.135, 0.57],
      [0.13, 0.62],
      [0.07, 0.675],
    ],
    14,
    { plain: true },
  );
  painted(d, INK);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    orb(d, Math.cos(a) * 0.132, 0.605, Math.sin(a) * 0.132, 0.01, { tall: 1.7, sides: 5, rows: 3 });
  }
};

export const radishKing: Puppet = (d, pose) => radish(d, pose, false);
export const sleepingKing: Puppet = (d, pose) => radish(d, pose, true);

/** Can with a long spout in a hand. */
export const smallCan = (d: Draft, [x, y, z]: Vec3): void => {
  painted(d, [0.1, 0.36, 0.4]);
  lathe(
    d,
    x + 0.03,
    z,
    [
      [0.05, y - 0.13],
      [0.055, y - 0.12],
      [0.045, y - 0.045],
      [0, y - 0.042],
    ],
    10,
    { plain: true },
  );
  d.tube(
    [
      [x + 0.07, y - 0.115, z],
      [x + 0.13, y - 0.06, z],
      [x + 0.17, y - 0.03, z],
    ],
    (t) => 0.014 - 0.005 * t,
    6,
  );
  lathe(
    d,
    x + 0.172,
    z,
    [
      [0.012, y - 0.04],
      [0.026, y - 0.02],
      [0, y - 0.018],
    ],
    8,
    { plain: true },
  );
  d.tube(
    [
      [x - 0.005, y - 0.06, z],
      [x, y - 0.005, z],
      [x + 0.05, y, z],
      [x + 0.075, y - 0.05, z],
    ],
    0.006,
    4,
  );
};

export const holdLantern = (d: Draft, [x, y, z]: Vec3): void => {
  painted(d, INK);
  d.tube(
    [
      [x, y, z],
      [x + 0.02, y - 0.05, z],
    ],
    0.003,
    3,
  );
  d.use('emissive', [1, 0.8, 0.5], 0, 0.9);
  orb(d, x + 0.02, y - 0.1, z, 0.04, { tall: 1.2, sides: 7, rows: 5 });
};
export const holdStaff = (d: Draft, [x, y, z]: Vec3): void => {
  painted(d, GOLD);
  d.tube(
    [
      [x, y - 0.42, z],
      [x, y + 0.22, z],
    ],
    0.009,
    5,
  );
  orb(d, x, y + 0.24, z, 0.032, { sides: 8, rows: 5 });
};
export const holdFlower = (d: Draft, [x, y, z]: Vec3): void => {
  painted(d, LEAF);
  d.tube(
    [
      [x, y - 0.08, z],
      [x + 0.02, y + 0.12, z],
    ],
    0.005,
    4,
  );
  leafAt(d, [x + 0.01, y + 0.03, z], [0.2, 0.5, 0.8], 0.07, LEAF);
  painted(d, [0.95, 0.66, 0.12]);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    orb(d, x + 0.022, y + 0.15 + Math.sin(a) * 0.032, z + Math.cos(a) * 0.032, 0.019, {
      sides: 5,
      rows: 3,
    });
  }
  painted(d, [0.4, 0.2, 0.08]);
  orb(d, x + 0.03, y + 0.15, z, 0.021, { sides: 6, rows: 3 });
};

const SKIN: readonly Vec3[] = [
  [0.86, 0.6, 0.42],
  [0.52, 0.31, 0.19],
  [0.74, 0.48, 0.31],
  [0.34, 0.19, 0.115],
  [0.92, 0.7, 0.54],
];

/** The company. Not all of them fit into one house. */
export const CAST = {
  king: folk({
    skin: SKIN[0]!,
    robe: [0.52, 0.07, 0.1],
    trim: CREAM,
    hair: [0.86, 0.84, 0.8],
    hat: 'radish',
    beard: true,
    nose: 1.25,
    holds: holdStaff,
  }),
  gardener: folk({
    skin: SKIN[2]!,
    robe: [0.86, 0.56, 0.12],
    trim: [0.12, 0.3, 0.42],
    hair: LEAF,
    hat: 'leaves',
    legs: [0.12, 0.3, 0.42],
    nose: 0.95,
    holds: smallCan,
  }),
  night: folk({
    skin: SKIN[3]!,
    robe: [0.06, 0.1, 0.3],
    trim: GOLD,
    hair: [0.05, 0.05, 0.06],
    hat: 'point',
    hatTint: [0.06, 0.1, 0.3],
    holds: holdLantern,
  }),
  sailor: folk({
    skin: SKIN[1]!,
    robe: [0.14, 0.3, 0.5],
    trim: CREAM,
    hair: [0.06, 0.05, 0.05],
    hat: 'cap',
    hatTint: CREAM,
    legs: [0.1, 0.13, 0.22],
    striped: true,
  }),
  grandmother: folk({
    skin: SKIN[4]!,
    robe: [0.42, 0.26, 0.46],
    trim: [0.85, 0.7, 0.62],
    hair: [0.82, 0.81, 0.8],
    hat: 'bun',
    nose: 1.3,
  }),
  farmer: folk({
    skin: SKIN[0]!,
    robe: [0.6, 0.2, 0.12],
    trim: [0.86, 0.72, 0.4],
    hair: [0.36, 0.17, 0.06],
    hat: 'straw',
    legs: [0.3, 0.24, 0.16],
    beard: true,
  }),
  child: folk({
    skin: SKIN[1]!,
    robe: [0.92, 0.62, 0.12],
    trim: [0.8, 0.22, 0.12],
    hair: [0.05, 0.035, 0.03],
    hat: 'curls',
    holds: holdFlower,
  }),
  pilot: folk({
    skin: SKIN[2]!,
    robe: [0.82, 0.8, 0.74],
    trim: [0.86, 0.36, 0.1],
    hair: INK,
    hat: 'helmet',
    legs: [0.82, 0.8, 0.74],
  }),
  baker: folk({
    skin: SKIN[4]!,
    robe: [0.9, 0.86, 0.78],
    trim: [0.2, 0.46, 0.46],
    hair: [0.5, 0.22, 0.08],
    hat: 'scarf',
    hatTint: [0.2, 0.46, 0.46],
    nose: 1.15,
  }),
} as const satisfies Record<string, Puppet>;
