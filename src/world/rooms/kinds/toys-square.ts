import { orb, rod, slab } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { CORAL, CREAM, flat, matt, PLUM, shade, SKY, SUN, TEAL, turned } from './home-things.ts';
import { sheetOn, starOf } from './theatre-flat.ts';
import { NIGHT, RED } from './toys-things.ts';
import { posed, UP } from './workshop-things.ts';

/** What stands on the square of the small market, and the tomatoes that were so hard to make. */

const X: Vec3 = [1, 0, 0];

const GOODS: readonly (readonly [Vec3, Vec3])[] = [
  [
    [0.9, 0.42, 0.06],
    [0.95, 0.72, 0.1],
  ],
  [
    [0.3, 0.5, 0.12],
    [0.5, 0.64, 0.2],
  ],
  [
    [0.5, 0.14, 0.36],
    [0.36, 0.12, 0.4],
  ],
  [
    [0.72, 0.46, 0.2],
    [0.84, 0.62, 0.34],
  ],
  [
    [0.9, 0.5, 0.56],
    [0.95, 0.86, 0.5],
  ],
];

/** Market stall with a striped roof. Its counter looks along x. */
export function stall(d: Draft, tint: Vec3, k: number, tomatoes = false): void {
  const [hz, hx] = [2.1, 1.5];
  matt(d, [0.6, 0.42, 0.24]);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      slab(d, a * hx * 0.9, 0, b * hz * 0.95, 0.09, a > 0 ? 2.5 : 3.3, 0.09, 0, flat);
  slab(d, 0.5, 0, 0, 0.75, 1.05, hz * 0.9, 0, flat);
  const stripes = 6;
  const [back, front] = [-hx - 0.1, hx + 0.7];
  for (let s = 0; s < stripes; s++) {
    const [b0, b1] = [
      -hz * 1.1 + (s / stripes) * hz * 2.2,
      -hz * 1.1 + ((s + 1) / stripes) * hz * 2.2,
    ];
    matt(d, s % 2 ? CREAM : tint);
    face(
      d,
      [
        [back, 3.45, b0],
        [back, 3.45, b1],
        [front, 2.45, b1],
        [front, 2.45, b0],
      ],
      0.4,
      1,
      0,
    );
    const m = (b0 + b1) / 2;
    face(
      d,
      [
        [front, 2.45, b0],
        [front, 2.45, b1],
        [front, 2.1, b1],
        [front, 1.92, m],
        [front, 2.1, b0],
      ],
      1,
      0,
      0,
    );
  }
  const [first, second] = tomatoes ? [RED, RED] : GOODS[k % GOODS.length]!;
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 5; j++) {
      matt(d, (Math.floor(j / 2) + i) % 2 ? first : second);
      orb(d, 0.05 + i * 0.45, 1.2 + (2 - i) * 0.13, (j - 2) * 0.72, 0.31, { sides: 4, rows: 3 });
    }
}

export const SHIRTS: readonly Vec3[] = [CORAL, TEAL, SUN, SKY, PLUM, CREAM, RED, NIGHT];

const SKINS: readonly Vec3[] = [
  [0.88, 0.66, 0.5],
  [0.5, 0.3, 0.18],
  [0.72, 0.48, 0.32],
];

/** Someone who is out for vegetables: a peg with a head. */
export function peg(d: Draft, x: number, y: number, z: number, k: number): void {
  matt(d, SHIRTS[k % SHIRTS.length]!);
  turned(
    d,
    x,
    y,
    z,
    [
      [0.5, 0],
      [0.46, 0.5],
      [0.24, 1.45],
    ],
    6,
  );
  matt(d, SKINS[k % 3]!);
  orb(d, x, y + 1.68, z, 0.36, { sides: 6, rows: 4 });
}

export function tree(d: Draft, x: number, y: number, z: number, size: number, tint: Vec3): void {
  matt(d, [0.34, 0.2, 0.11]);
  d.tube(
    [
      [x, y - 0.4, z],
      [x, y + 3 * size, z],
    ],
    0.35 * size,
    4,
  );
  matt(d, tint);
  orb(d, x, y + 4.4 * size, z, 2.3 * size, { sides: 7, rows: 5, tall: 1.1 });
  matt(d, shade(tint, 1.18));
  orb(d, x + 0.9 * size, y + 5.7 * size, z + 0.5 * size, 1.5 * size, { sides: 6, rows: 4 });
}

export function fountain(d: Draft, x: number, y: number, z: number): void {
  matt(d, [0.86, 0.8, 0.7]);
  turned(
    d,
    x,
    y,
    z,
    [
      [5.2, 0],
      [5.2, 1.1],
      [4.6, 1.1],
      [4.6, 0.8],
    ],
    16,
  );
  matt(d, [0.2, 0.56, 0.64]);
  turned(
    d,
    x,
    y,
    z,
    [
      [4.6, 0.8],
      [0, 0.8],
    ],
    16,
  );
  matt(d, [0.86, 0.8, 0.7]);
  turned(
    d,
    x,
    y,
    z,
    [
      [0.7, 0.8],
      [0.5, 3],
      [2.4, 3.7],
      [2.4, 4],
      [0.4, 3.8],
      [0.35, 5.4],
      [0, 5.6],
    ],
    12,
  );
  matt(d, [0.6, 0.84, 0.88]);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    d.tube(
      [0, 1, 2, 3].map((i): Vec3 => [
        x + Math.cos(a) * (0.3 + i * 1.05),
        y + 5.5 + [0, 0.8, 0, -4.5][i]!,
        z + Math.sin(a) * (0.3 + i * 1.05),
      ]),
      0.13,
      4,
    );
  }
}

/** What the lens over the vegetable stall shows: that they really are tomatoes. */
export function lens(d: Draft, x: number, y: number, z: number): void {
  brass(d);
  turned(
    d,
    x + 0.3,
    y - 0.02,
    z + 0.26,
    [
      [0.05, 0],
      [0.045, 0.012],
      [0.012, 0.024],
    ],
    12,
  );
  d.tube(
    [
      [x + 0.3, y, z + 0.26],
      [x + 0.3, y + 0.3, z + 0.26],
      [x + 0.24, y + 0.4, z + 0.2],
      [x + 0.08, y + 0.33, z + 0.12],
    ],
    0.008,
    6,
  );
  const [c, s] = [Math.cos(0.7), Math.sin(0.7)];
  posed(
    d,
    [x + 0.05, y + 0.25, z],
    [c, s, 0],
    [-s, c, 0],
    (own) => {
      brass(own);
      own.tube(
        Array.from({ length: 25 }, (_, k): Vec3 => [
          0,
          Math.sin((k / 24) * TAU) * 1.3,
          Math.cos((k / 24) * TAU) * 1.3,
        ]),
        0.1,
        6,
      );
      const p = sheetOn(own, 0, 0, 0, 1, { step: 0.012 });
      p.oval([0.72, 0.86, 0.86], 0, 0, 1.27, 1.27, 0, 24);
      p.area(
        [0.56, 0.36, 0.2],
        [
          [-1.18, -0.42],
          [-0.98, -0.8],
          [-0.5, -1.16],
          [0.5, -1.16],
          [0.98, -0.8],
          [1.18, -0.42],
        ],
      );
      for (const [u, v, r] of [
        [-0.52, 0.12, 0.34],
        [0.12, 0.2, 0.36],
        [0.68, 0.06, 0.32],
        [-0.76, -0.4, 0.33],
        [-0.16, -0.38, 0.4],
        [0.52, -0.42, 0.37],
      ] as const) {
        own.use('ceramic', [0.8, 0.09, 0.04], 0, 0.3);
        orb(own, 0.06, v, -u, r, { sides: 10, rows: 5 });
        const q = sheetOn(own, 0.06 + r * 0.93, v + r * 0.36, -u, r, { step: 0.012 });
        q.area([0.2, 0.42, 0.08], starOf(0, 0, 0.5, 0.2));
        q.oval([1, 0.7, 0.6], 0.34, 0.12, 0.09, 0.14);
      }
    },
    0.115,
  );
}

/** Tomatoes in every size that was wrong, from the first try to the last one. */
export function tomatoRow(d: Draft, x: number, y: number, z: number): void {
  let b = z;
  for (let k = 0; k < 7; k++) {
    const r = 0.052 * 0.68 ** k;
    b -= r * 1.1;
    posed(
      d,
      [x, y, b],
      X,
      UP,
      (own) => {
        own.use('ceramic', [0.8, 0.1, 0.05], 0.02, 0.3);
        orb(own, 0, 0.88, 0, 1, { tall: 0.88, sides: 9, rows: 5 });
        matt(own, [0.2, 0.42, 0.08]);
        face(
          own,
          starOf(0, 0, 0.62).map(([u, v]): Vec3 => [u, 1.77, v]),
          0,
          1,
          0,
        );
        rod(own, [0, 1.7, 0], [0.1, 2.05, 0], 0.07, 5);
      },
      r,
    );
    b -= r * 1.1 + 0.018;
  }
}
