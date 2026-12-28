import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { bolt, bow, chalk, fine, iron, orb, plank, rope, slab, slate, strokes } from './craft.ts';
import { bakery, bookseller, crate, florist, greengrocer, potter, sack } from './goods.ts';
import { grow } from './green.ts';
import { boards, brass, glow, shell, warmLine, wood } from './kinds.ts';
import { bar, bead, lathe, pole, sweep, TAU, type Path, type Profile } from './shapes.ts';
import { ACCENTS } from './small.ts';

/** What a stall sells: fruit, plants, bread, pottery and cloth, or books. */
const TRADES = 5;
type Line = readonly (readonly [number, number])[];

/** Signs of the trades in chalk: an apple, a flower, a loaf, a vase and a book. */
const SIGNS: readonly (readonly Line[])[] = [
  [
    bow(0, 0, 0.075, 1.9, 1.9 + 5.6, 18, 0.95),
    [
      [0, 0.06],
      [0.012, 0.11],
    ],
    bow(0.045, 0.085, 0.036, 0, TAU, 9, 0.45),
  ],
  [
    ...[0, 1, 2, 3, 4].map((k) =>
      bow(
        Math.cos((k / 5) * TAU + 0.3) * 0.042,
        0.035 + Math.sin((k / 5) * TAU + 0.3) * 0.042,
        0.026,
        0,
        TAU,
        8,
      ),
    ),
    [
      [0, 0.012],
      [0.006, -0.1],
    ],
    bow(0.035, -0.06, 0.03, 0, TAU, 8, 0.45),
  ],
  [
    bow(0, -0.03, 0.11, 0, Math.PI, 12, 0.72),
    [
      [-0.11, -0.03],
      [0.11, -0.03],
    ],
    [
      [-0.05, 0.005],
      [-0.025, 0.04],
    ],
    [
      [0, 0.005],
      [0.025, 0.045],
    ],
    [
      [0.05, 0.002],
      [0.07, 0.03],
    ],
  ],
  [
    [
      [-0.025, 0.1],
      [-0.02, 0.055],
      [-0.06, 0.01],
      [-0.055, -0.05],
      [-0.025, -0.085],
      [0.025, -0.085],
      [0.055, -0.05],
      [0.06, 0.01],
      [0.02, 0.055],
      [0.025, 0.1],
      [-0.025, 0.1],
    ],
    [
      [-0.06, 0.005],
      [-0.03, -0.012],
      [0, 0.008],
      [0.03, -0.012],
      [0.06, 0.005],
    ],
  ],
  [
    [
      [0, -0.06],
      [0, 0.05],
      [-0.05, 0.068],
      [-0.1, 0.05],
      [-0.1, -0.06],
      [-0.05, -0.042],
      [0, -0.06],
      [0.05, -0.042],
      [0.1, -0.06],
      [0.1, 0.05],
      [0.05, 0.068],
      [0, 0.05],
    ],
    [
      [0.03, 0.03],
      [0.075, 0.035],
    ],
    [
      [0.03, 0.005],
      [0.075, 0.01],
    ],
  ],
];

/** Height of the cloth. u runs from the back to the front and v along the counter. */
const roof = (u: number, v: number): number =>
  2.62 -
  0.27 * u +
  0.36 * Math.sin(Math.PI * (0.12 + 0.76 * u)) -
  0.2 * Math.sin(Math.PI * v) * (1 - u * 0.4);
const FRONT = 1.02;
const BACK = -0.92;
const over = (x: number): number => roof((x + 1.05) / 2.35, 0.04);

/** Way of the counter, which swings forward in the middle. */
const way =
  (half: number): Path =>
  (t) => [0.5 + 0.12 * Math.sin(Math.PI * t), half - 2 * half * t];

/** Cloth that sags between the posts, with a scalloped edge. */
function awning(d: Draft, tint: Vec3, seed: number): void {
  const across = d.by(8, 3, 1, 1);
  const rows = d.by(24, 4, 1, 1);
  const cloth = (): void => void d.use('fabric', tint, 0.12, seed);
  // Small folds run from post to post where the cloth is tied.
  const fold = (u: number, v: number): number =>
    d.lod ? 0 : 0.016 * Math.sin(v * Math.PI * 12) * Math.abs(u - 0.5) * 2;
  d.sheet(
    across,
    rows,
    0.012,
    (i, j, p) => {
      const u = i / across;
      const v = j / rows;
      p[0] = -1.05 + u * 2.35;
      p[1] = roof(u, v) + fold(u, v);
      p[2] = 1.52 - v * 3.04;
      p[3] = p[2]!;
      p[4] = u * 2.4;
    },
    cloth,
    cloth,
    'rim',
  );
  const steps = d.by(48, 8, 1, 1);
  const hem = (v: number): number =>
    roof(1, v) + fold(1, v) - 0.15 - 0.1 * Math.abs(Math.sin(v * Math.PI * 8)) ** 0.7;
  d.sheet(
    steps,
    1,
    0.012,
    (i, j, p) => {
      const v = i / steps;
      p[0] = 1.3 + (1 - j) * 0.04;
      p[1] = j ? roof(1, v) + fold(1, v) : hem(v);
      p[2] = 1.52 - v * 3.04;
      p[3] = p[2]!;
      p[4] = j * 0.2;
    },
    cloth,
    cloth,
    'rim',
  );
  if (d.lod > 0) return;
  // Cord along the edge
  d.use('plaster', [0.95, 0.88, 0.72], 0.1, 0.3);
  fine(d, () =>
    d.tube(
      Array.from({ length: 49 }, (_, i): Vec3 => [1.341, hem(i / 48), 1.52 - (i / 48) * 3.04]),
      0.008,
      4,
    ),
  );
}

/** Posts that lean out like the masts of a boat, with beams, braces and lashings. */
function frame(d: Draft, seed: number): void {
  wood(d, seed);
  const front = over(FRONT) - 0.03;
  const back = over(BACK) - 0.03;
  for (const side of [-1, 1]) {
    pole(
      d,
      [
        [0.72, -0.3, side * 1.22],
        [0.86, 1.2, side * 1.27],
        [FRONT, front, side * 1.4],
      ],
      0.036,
      d.by(9, 3, 3, 3),
    );
    pole(
      d,
      [
        [-0.85, -0.3, side * 1.22],
        [-0.9, 1.2, side * 1.27],
        [BACK, back, side * 1.4],
      ],
      0.036,
      d.by(9, 3, 3, 3),
    );
  }
  if (d.lod > 0) return;
  const high = 2.2;
  for (const x of [0.99, -0.915]) {
    pole(
      d,
      [
        [x, high, 1.5],
        [x, high, -1.5],
      ],
      0.026,
      7,
    );
    for (const side of [-1, 1])
      fine(d, () =>
        plank(
          d,
          [x - 0.03, high - 0.42, side * 1.34],
          [x - 0.004, high - 0.02, side * 0.98],
          0.04,
          0.026,
          [1, 0, 0],
        ),
      );
  }
  for (const side of [-1, 1])
    pole(
      d,
      [
        [-1, high + 0.055, side * 1.385],
        [1.08, high + 0.055, side * 1.385],
      ],
      0.024,
      7,
      [0, 0, 1],
    );
  fine(d, () => joints(d, high));
}

function joints(d: Draft, high: number): void {
  // Rope around every joint
  rope(d);
  for (const x of [0.985, -0.915])
    for (const side of [-1, 1])
      lathe(
        d,
        x,
        side * 1.375,
        Array.from({ length: 9 }, (_, j) => [
          j % 2 ? 0.054 : 0.043,
          high - 0.045 + j * 0.0165,
        ]) as Profile,
        8,
      );
  // Steel shoes
  iron(d);
  for (const side of [-1, 1])
    for (const x of [0.745, -0.86]) {
      slab(d, x, -0.3, side * 1.225, 0.05, 0.13, 0.05, 0, { bevel: 0.008 });
      slab(d, x, -0.3, side * 1.225, 0.095, 0.018, 0.095, 0, { bevel: 0.006 });
      for (const a of [-0.072, 0.072])
        for (const b of [-0.072, 0.072])
          bolt(d, [x + a, 0.018, side * 1.225 + b], [0, 1, 0], 0.013);
      bolt(d, [x + 0.05, 0.085, side * 1.225], [1, 0, 0], 0.012);
      bolt(d, [x, 0.085, side * 1.275], [0, 0, side], 0.012);
    }
}

/** Outer side of the counter by height. It leans to the customer. */
const lean = (y: number): number => 0.22 + ((y + 0.3) / 1.16) * 0.1;

function counter(d: Draft, seed: number, trade: number, tint: Vec3, plain: boolean): void {
  const steps = d.by(10, 3, 1, 1);
  if (d.lod > 0) {
    if (plain) shell(d, seed);
    else boards(d, seed);
    sweep(d, way(1.18), steps, [
      [0.22, -0.3],
      [0.32, 0.86],
      [-0.26, 0.86],
      [-0.26, -0.3],
    ]);
    wood(d, seed);
    sweep(d, way(1.26), steps, bar(-0.32, 0.4, 0.86, 0.91));
    return;
  }
  if (plain) d.use('ceramic', [tint[0] * 0.8, tint[1] * 0.8, tint[2] * 0.8], 0.2, seed);
  else boards(d, seed);
  sweep(d, way(1.18), steps, [
    [lean(-0.3) - 0.02, -0.3],
    [lean(0.86) - 0.02, 0.86],
    [-0.26, 0.86],
    [-0.26, -0.3],
  ]);
  // Rails and stiles hold the panels.
  wood(d, seed);
  for (const [y0, y1] of [
    [0.03, 0.12],
    [0.765, 0.845],
  ] as const)
    sweep(d, way(1.19), steps, [
      [lean(y0) - 0.03, y0],
      [lean(y0) + 0.006, y0],
      [lean(y0) + 0.012, y0 + 0.006],
      [lean(y1) + 0.012, y1 - 0.006],
      [lean(y1) + 0.006, y1],
      [lean(y1) - 0.03, y1],
    ]);
  const stiles = 5;
  for (let k = 0; k < stiles; k++) {
    const t = k / (stiles - 1);
    const [x, z] = way(1.155)(t);
    const at = (y: number, out = 0): Vec3 => [x + lean(y) - 0.004 + out, y, z];
    wood(d, seed + k * 0.13);
    fine(d, () => plank(d, at(0.118), at(0.768), 0.06, 0.028, [1, 0, 0], { shift: k * 0.37 }));
    iron(d);
    for (const y of [0.075, 0.805]) bolt(d, at(y, 0.017), [1, 0.08, 0], 0.01);
  }
  // Table top of three planks
  for (let k = 0; k < 3; k++) {
    wood(d, seed + k * 0.21);
    const from = -0.32 + k * 0.24;
    sweep(d, way(1.26), steps, [
      [from + 0.234, 0.86],
      [from + 0.236, 0.904],
      [from + 0.229, 0.911],
      [from + 0.006, 0.911],
      [from, 0.904],
      [from, 0.86],
    ]);
  }
  fine(d, () => sweep(d, way(1.25), steps, bar(-0.3, 0.38, 0.852, 0.861)));
  warmLine(d, seed);
  sweep(d, way(1.24), steps, bar(0.36, 0.385, 0.836, 0.852), { caps: false });
  fine(d, () => sign(d, seed, trade));
}

/** Slate with the sign of the trade, on two hooks. */
function sign(d: Draft, seed: number, trade: number): void {
  const x = 0.62 + lean(0.45) + 0.02;
  wood(d, seed + 0.4);
  for (const [y, half] of [
    [0.29, 0.25],
    [0.61, 0.25],
  ] as const)
    slab(d, x + 0.006, y - 0.013, 0, 0.012, y + 0.013, half, 0, { bevel: 0.004 });
  for (const z of [-0.238, 0.238])
    slab(d, x + 0.006, 0.3, z, 0.012, 0.6, 0.0135, 0, { bevel: 0.004 });
  slate(d);
  slab(d, x, 0.29, 0, 0.008, 0.61, 0.236, 0, { bevel: 0 });
  chalk(d);
  const board = { right: [0, 0, -1] as Vec3, up: [0, 1, 0] as Vec3 };
  strokes(d, { ...board, o: [x + 0.009, 0.45, 0.095] }, SIGNS[trade]!, 0.0042);
  chalk(d, [0.98, 0.8, 0.45]);
  strokes(
    d,
    { ...board, o: [x + 0.009, 0.45, -0.115] },
    [0, 1, 2].map((k) => {
      // A line of writing that nobody can read from here
      const wide = [0.075, 0.06, 0.07][k]!;
      return Array.from({ length: 12 }, (_, i): [number, number] => [
        -wide + (i / 11) * wide * 2,
        0.07 - k * 0.065 + (i % 2 ? 0.011 : -0.011) * (i % 3 ? 1 : 0.5),
      ]);
    }),
    0.003,
  );
  rope(d);
  for (const z of [-0.18, 0.18])
    d.tube(
      [
        [x + 0.004, 0.622, z],
        [x + 0.03, 0.845, z * 0.9],
      ],
      0.004,
      3,
    );
}

/** Goods in stock behind the counter. */
function stock(d: Draft, rng: Random, seed: number, trade: number): void {
  if (d.lod > 0) {
    boards(d, seed);
    d.block(-0.72, -0.2, -0.62, 0.24, 0.42, 0.42, 0.12);
    d.block(-0.74, -0.2, 0.5, 0.22, 0.34, 0.34, -0.2);
    grow(d, rng, 'lettuce', -0.72, 0.4, -0.62, 0.27, 1.2);
    return;
  }
  const at =
    (x: number, y: number, z: number, turn: number) =>
    (a: number, up: number, b: number): Vec3 => [
      x + a * Math.cos(turn) - b * Math.sin(turn),
      y + up,
      z + a * Math.sin(turn) + b * Math.cos(turn),
    ];
  crate(d, at(-0.72, 0, -0.62, 0.12), 0.23, 0.36, 0.2, 0.9);
  crate(d, at(-0.71, 0.215, -0.6, 0.06), 0.22, 0.35, 0.2, 1.05);
  for (const z of [-0.8, -0.58, -0.38])
    grow(d, rng, trade === 1 ? 'lavender' : 'lettuce', -0.72, 0.36, z, 0.19, 1.2);
  if (trade < 3) {
    const tint: Vec3 =
      trade === 0 ? [0.6, 0.42, 0.24] : trade === 1 ? [0.34, 0.24, 0.14] : [0.85, 0.7, 0.46];
    fine(d, () => {
      sack(d, rng, -0.74, 0, 0.36, 0.2, 0.36, tint);
      sack(d, rng, -0.72, 0, 0.7, 0.17, 0.3, trade === 0 ? [0.72, 0.24, 0.3] : tint);
    });
  } else {
    crate(d, at(-0.74, 0, 0.5, -0.2), 0.21, 0.33, 0.3, 0.8);
    d.use('fabric', rng.pick(ACCENTS), 0.1, rng.next());
    slab(d, -0.74, 0.2, 0.5, 0.17, 0.33, 0.28, -0.2, { bevel: 0.04 });
  }
}

/** Market stall under a cloth canopy, with a string of bulbs and one of five trades. */
export function stall(d: Draft, rng: Random, seed: number): void {
  const tint = rng.pick(ACCENTS);
  const trade = rng.int(0, TRADES - 1);
  if (d.lod === 2) {
    boards(d);
    d.block(0.55, -0.2, 0, 0.35, 0.92, 1.2);
    d.use('fabric', tint, 0.15, seed);
    d.block(0.1, 2.35, 0, 1.15, 2.65, 1.45, 0, true);
    return;
  }
  frame(d, seed);
  awning(d, tint, seed);
  counter(d, seed, trade, rng.pick(ACCENTS), rng.chance(0.5));
  if (d.lod > 0) far(d, rng, trade);
  else if (trade === 0) greengrocer(d, rng);
  else {
    cores(d, trade);
    fine(d, () => {
      if (trade === 1) florist(d, rng, ACCENTS);
      else if (trade === 2) bakery(d, rng);
      else if (trade === 3) potter(d, rng, ACCENTS);
      else bookseller(d, rng);
    });
  }
  stock(d, rng, seed, trade);
  if (d.lod > 0) return;
  // String of bulbs in brass sockets
  brass(d);
  const wire = (t: number): Vec3 => [1.0, 2.16 - 0.26 * Math.sin(Math.PI * t), 1.36 - 2.72 * t];
  d.tube(
    Array.from({ length: 13 }, (_, i) => wire(i / 12)),
    0.0055,
    3,
  );
  for (let k = 0; k < 6; k++) {
    const [x, y, z] = wire((k + 0.5) / 6);
    brass(d);
    fine(d, () =>
      d.tube(
        [
          [x, y + 0.008, z],
          [x, y - 0.045, z],
        ],
        0.015,
        6,
      ),
    );
    glow(d);
    orb(d, x, y - 0.082, z, 0.034, { tall: 1.25, sides: 8 });
  }
}

/** Plain bodies inside of the goods. They remain where the goods themselves are too small to see. */
function cores(d: Draft, trade: number): void {
  const put = (
    tint: Vec3,
    x: number,
    z: number,
    hx: number,
    y0: number,
    y1: number,
    hz: number,
  ) => {
    d.use('plaster', tint, 0.1, 0.3);
    d.block(x, y0, z, hx, y1, hz);
  };
  if (trade === 2) {
    put([0.62, 0.42, 0.22], 0.34, 0.02, 0.07, 0.912, 1.12, 0.07);
    for (const z of [-0.62, 0.56]) put([0.6, 0.3, 0.11], 0.62, z, 0.1, 0.912, 0.935, 0.34);
  } else if (trade === 3) {
    put(ACCENTS[1]!, 0.6, 0.66, 0.17, 0.912, 1.12, 0.11);
    put(ACCENTS[0]!, 0.6, 1, 0.17, 0.912, 1.07, 0.11);
  } else if (trade === 4) {
    put([0.42, 0.12, 0.1], 0.38, 0, 0.045, 1.03, 1.16, 1);
    put([0.12, 0.26, 0.34], 0.62, -0.59, 0.045, 0.92, 1.03, 0.44);
    put([0.62, 0.42, 0.14], 0.62, 0.75, 0.045, 0.92, 1.03, 0.28);
  }
}

/** The goods from some distance: blocks of colour with a few round things on them. */
function far(d: Draft, rng: Random, trade: number): void {
  const colors: readonly (readonly Vec3[])[] = [
    [
      [0.8, 0.2, 0.08],
      [0.92, 0.4, 0.06],
      [0.55, 0.6, 0.16],
      [0.9, 0.74, 0.16],
    ],
    [
      [0.72, 0.36, 0.22],
      [0.16, 0.5, 0.48],
    ],
    [
      [0.62, 0.34, 0.14],
      [0.72, 0.46, 0.2],
    ],
    [...ACCENTS, [0.93, 0.88, 0.76]],
    [
      [0.42, 0.12, 0.1],
      [0.12, 0.26, 0.34],
      [0.62, 0.42, 0.14],
    ],
  ];
  for (let k = 0; k < 4; k++) {
    const z = -0.93 + k * 0.62;
    d.use('plaster', rng.pick(colors[trade]!), 0.1, 0.3);
    if (trade === 1) {
      bead(d, 0.62, 1, z, 0.1);
      grow(d, rng, rng.pick(['daisy', 'lavender', 'hydrangea'] as const), 0.62, 1.06, z, 0.3, 1.1);
    } else if (trade === 0 || trade === 2) d.block(0.68, 0.91, z, 0.2, 1.05, 0.26);
    else d.block(0.5, 0.91, z, 0.12, 1.12, 0.24);
  }
}
