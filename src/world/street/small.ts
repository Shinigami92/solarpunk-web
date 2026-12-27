import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { bush } from '../towers/foliage.ts';
import { grow, mixture, row, wreath } from './green.ts';
import { boards, brass, coolLine, glow, shell, soil, warmLine, wood } from './kinds.ts';
import {
  ball,
  bar,
  bulb,
  curve,
  disc,
  face,
  hoop,
  lathe,
  line,
  pillow,
  pole,
  sweep,
  TAU,
  type Path,
  type Profile,
} from './shapes.ts';
import { ARM, armsOf } from './signs.ts';

/** Glazes and dyes that return everywhere: teal, coral, sun, sky and plum. */
export const ACCENTS: readonly Vec3[] = [
  [0.16, 0.5, 0.48],
  [0.86, 0.32, 0.2],
  [0.95, 0.62, 0.16],
  [0.3, 0.5, 0.72],
  [0.5, 0.24, 0.4],
];

/** Seat made of slats that follows a path. The front looks to the outer side of the path. */
export function slats(
  d: Draft,
  path: Path,
  steps: number,
  inner: number,
  outer: number,
  y: number,
  seed: number,
): void {
  wood(d, seed);
  const count = d.by(5, 1, 1, 1);
  const pitch = (outer - inner) / count;
  for (let k = 0; k < count; k++) {
    const from = inner + pitch * k;
    // The seat dips a little in the middle.
    const dip = Math.sin(((k + 0.5) / count) * Math.PI) * 0.025;
    sweep(d, path, steps, bar(from, from + pitch - (count > 1 ? 0.018 : 0), y - 0.05, y - dip), {
      caps: d.lod === 0,
    });
  }
}

/** Leaning back of a bench, carried by slim brass arms. */
export function backrest(
  d: Draft,
  path: Path,
  steps: number,
  out: number,
  y: number,
  seed: number,
): void {
  wood(d, seed);
  const count = d.by(3, 1, 1, 1);
  for (let k = 0; k < count; k++) {
    const low = y + 0.12 + k * 0.12;
    const high = low + (count === 1 ? 0.34 : 0.1);
    const at = (h: number): number => out - (h - y) * 0.26;
    sweep(
      d,
      path,
      steps,
      [
        [at(low), low],
        [at(high), high],
        [at(high) - 0.028, high],
        [at(low) - 0.028, low],
      ],
      { caps: d.lod === 0 },
    );
  }
  if (d.lod > 0) return;
  brass(d);
  const arms = Math.max(2, Math.round(steps / 4) + 1);
  for (let k = 0; k < arms; k++) {
    const t = 0.1 + (0.8 * k) / (arms - 1);
    const [x, z] = path(t);
    const [bx, bz] = path(t + 0.01);
    const l = Math.hypot(bx - x, bz - z) || 1;
    const ox = -(bz - z) / l;
    const oz = (bx - x) / l;
    const p = (o: number, h: number): Vec3 => [x + ox * o, h, z + oz * o];
    d.tube([p(out + 0.12, y - 0.06), p(out - 0.05, y - 0.03), p(out - 0.16, y + 0.46)], 0.014, 5);
  }
}

const FOOT: Profile = [
  [0.13, -0.4],
  [0.13, 0.04],
  [0.17, 0.18],
  [0.29, 0.33],
  [0.3, 0.385],
  [-0.24, 0.385],
  [-0.23, 0.33],
  [-0.12, 0.18],
  [-0.08, 0.04],
  [-0.08, -0.4],
];

export function bench(d: Draft, rng: Random, seed: number): void {
  if (d.lod === 2) {
    wood(d);
    d.block(0, -0.2, 0, 0.25, 0.44, 0.95);
    return;
  }
  const kind = rng.int(0, 2);
  const wave = kind === 1 ? 0.13 : 0;
  const steps = d.by(kind === 1 ? 14 : 10, 3, 1, 1);
  const path =
    (half: number): Path =>
    (t) => [Math.sin(t * TAU) * wave * (half / 1.02), half - 2 * half * t];
  shell(d);
  sweep(d, path(0.8), steps, d.lod ? bar(-0.1, 0.16, -0.3, 0.39) : FOOT, { sharp: false });
  slats(d, path(1.02), steps, -0.24, 0.3, 0.45, seed);
  if (d.lod === 0) {
    (rng.chance(0.6) ? warmLine : coolLine)(d, seed);
    sweep(d, path(0.79), steps, bar(0.286, 0.306, 0.345, 0.362), { caps: false });
  }
  if (kind !== 1) backrest(d, path(1.02), steps, -0.22, 0.45, seed);
}

export function planter(d: Draft, rng: Random, seed: number): void {
  const h = rng.range(0.46, 0.66);
  const r = 0.52;
  if (d.lod === 2) {
    shell(d);
    lathe(
      d,
      0,
      0,
      [
        [r * 0.6, -0.2],
        [r, h],
      ],
      6,
    );
    bush(d, rng, 0, h, 0, r, 0.55, r, 0, false);
    return;
  }
  const petals = rng.int(5, 8);
  const swirl = rng.range(-1.4, 1.4);
  const coloured = rng.chance(0.4);
  if (coloured) d.use('ceramic', rng.pick(ACCENTS), 0.08, seed);
  else shell(d, seed);
  const n = d.by(28, 10, 6, 6);
  const shape = (a: number, t: number): number =>
    1 + 0.05 * Math.cos(petals * a + swirl * t * 2) * (d.lod === 0 ? Math.sin(t * 2.2) : 0);
  lathe(
    d,
    0,
    0,
    d.lod
      ? [
          [r * 0.62, -0.3],
          [r * 0.98, h * 0.6],
          [r, h],
          [r * 0.86, h],
        ]
      : [
          [r * 0.6, -0.4],
          [r * 0.6, 0.03],
          [r * 0.78, h * 0.22],
          [r * 0.97, h * 0.58],
          [r, h * 0.86],
          [r * 0.985, h * 0.97],
          [r * 0.93, h],
          [r * 0.87, h * 0.97],
          [r * 0.85, h * 0.84],
        ],
    n,
    { shape, plain: true },
  );
  if (d.lod === 0) {
    brass(d);
    lathe(
      d,
      0,
      0,
      [
        [r * 0.635, 0.012],
        [r * 0.655, 0.03],
        [r * 0.64, 0.05],
      ],
      n,
    );
  }
  soil(d);
  disc(d, 0, h * 0.88, 0, r * 0.87, d.by(12, 6, 6, 6));
  const mix = mixture(rng);
  const tall = rng.next();
  if (tall < 0.2) grow(d, rng, 'citrus', 0, h * 0.86, 0, rng.range(0.5, 0.64));
  else if (tall < 0.32) grow(d, rng, 'cypress', 0, h * 0.86, 0, rng.range(0.2, 0.28));
  if (tall < 0.32) wreath(d, rng, { high: mix.low, low: mix.low }, 0, h * 0.86, 0, 0.27, 4, 0.24);
  else if (tall < 0.5) grow(d, rng, mix.high, 0, h * 0.86, 0, rng.range(0.5, 0.62));
  else wreath(d, rng, mix, 0, h * 0.86, 0, 0.23, 4, 0.33);
}

function wheel(d: Draft, x: number, y: number, z: number, r: number): void {
  d.use('iron', [0.35, 0.36, 0.38], 0.1);
  pole(d, hoop(x, y, z, r, d.by(16, 7, 4, 4), [1, 0, 0], [0, 1, 0]), 0.021, 3, [0, 0, 1]);
  if (d.lod > 0) return;
  brass(d);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI + x;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // A flat spoke that shows on both sides
    for (const side of [1, -1]) {
      const p = (along: number, across: number): Vec3 => [
        x + c * along * r - s * across * side * 0.005,
        y + s * along * r + c * across * side * 0.005,
        z + side * 0.0003,
      ];
      d.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1));
    }
  }
}

function bicycle(d: Draft, rng: Random, z: number): void {
  const w = 0.33;
  wheel(d, -0.5, w, z, w);
  wheel(d, 0.5, w, z, w);
  const tint = rng.pick(ACCENTS);
  d.use('ceramic', tint, 0.1);
  const lean = rng.range(-0.02, 0.02);
  const bars = (points: readonly Vec3[], r: number): void => d.tube(points, r, d.by(5, 3, 3, 3));
  // One sweeping bar from the rear hub over the saddle to the handlebar.
  bars(
    d.lod
      ? [
          [-0.5, w, z],
          [-0.05, 0.36, z],
          [0.36, 0.8, z],
        ]
      : curve(
          [
            [-0.5, w, z],
            [-0.12, 0.34, z],
            [0.16, 0.5, z],
            [0.35, 0.82, z],
          ],
          7,
        ),
    0.026,
  );
  bars(
    [
      [0.5, w, z],
      [0.4, 0.6, z],
      [0.31, 0.98, z],
    ],
    0.018,
  );
  bars(
    [
      [-0.06, 0.35, z],
      [-0.22, 0.88, z],
    ],
    0.017,
  );
  if (d.lod > 0) return;
  bars(
    [
      [-0.5, w, z],
      [-0.2, 0.72, z],
    ],
    0.012,
  );
  d.use('iron', [0.5, 0.34, 0.24], 0.2);
  ball(d, -0.24, 0.91, z, 0.11, 6, 0.36);
  d.tube(
    curve(
      [
        [0.2, 0.99, z - 0.24],
        [0.33, 1.02, z - 0.1],
        [0.33, 1.02, z + 0.1],
        [0.2, 0.99, z + 0.24 + lean],
      ],
      6,
    ),
    0.013,
    4,
  );
  if (rng.chance(0.6)) {
    boards(d);
    lathe(
      d,
      0.5,
      z,
      [
        [0.1, 0.74],
        [0.15, 0.96],
        [0.12, 0.95],
        [0.08, 0.76],
      ],
      8,
    );
    if (rng.chance(0.6)) grow(d, rng, 'daisy', 0.5, 0.88, z, 0.17, 1.2);
  }
}

export function bikes(d: Draft, rng: Random, seed: number): void {
  if (d.lod === 2) {
    d.use('iron', rng.pick(ACCENTS), 0.1);
    for (const z of [-0.7, 0.7]) d.block(0, 0, z, 0.75, 0.7, 0.03);
    return;
  }
  // A white wave that holds the front wheels
  shell(d);
  const rows = d.by(40, 16, 4, 4);
  pole(
    d,
    Array.from({ length: rows + 1 }, (_, i): Vec3 => {
      // Loops with flat tops and steep sides
      const wave = Math.cos((i / rows) * TAU * 4);
      const z = 1.3 - (2.6 * i) / rows;
      return [0.42, 0.4 - 0.44 * Math.sign(wave) * Math.abs(wave) ** 0.55, z];
    }),
    0.032,
    d.by(7, 3, 3, 3),
  );
  if (d.lod === 0) {
    coolLine(d, seed);
    d.tube(
      [
        [0.42, 0.025, 1.3],
        [0.42, 0.025, -1.3],
      ],
      0.02,
      4,
    );
  }
  for (const z of [-0.98, -0.33, 0.33, 0.98]) if (rng.chance(0.72)) bicycle(d, rng, z);
}

function chair(d: Draft, z: number, turn: number, tint: Vec3): void {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const put = (a: number, y: number, b: number): Vec3 => [a * c - b * s, y, z + a * s + b * c];
  const rows = d.by(7, 2, 1, 1);
  const across = d.by(4, 1, 1, 1);
  d.sheet(
    across,
    rows,
    0.016,
    (i, j, p) => {
      const side = (i / across) * 2 - 1;
      const t = j / rows;
      // From the front edge over the seat up the back
      const bend = Math.min(1, Math.max(0, (t - 0.42) / 0.26));
      const a = 0.21 - Math.min(t, 0.55) * 0.74 - bend * 0.03 - Math.max(0, t - 0.55) * 0.18;
      const y = 0.45 - 0.02 * Math.sin(t * 4) + Math.max(0, t - 0.5) * 0.82;
      const half = 0.21 + 0.02 * Math.sin(t * 3) - 0.05 * t * t;
      const at = put(
        a + side * side * bend * 0.07,
        y + side * side * 0.03 * (1 - bend),
        -side * half,
      );
      p[0] = at[0];
      p[1] = at[1];
      p[2] = at[2];
      p[3] = 0.6 + side * half;
      p[4] = 0.4 + t * 0.8;
    },
    () => d.use('ceramic', tint, 0.08),
    () => d.use('ceramic', tint, 0.08),
    'rim',
  );
  if (d.lod > 0) return;
  brass(d);
  for (const [a, b] of [
    [0.14, 0.15],
    [0.14, -0.15],
    [-0.13, 0.15],
    [-0.13, -0.15],
  ] as const) {
    d.tube([put(a * 1.35, -0.1, b * 1.25), put(a, 0.44, b)], 0.011, 4);
  }
}

/** Parasol that opens like a flower. */
export function parasol(
  d: Draft,
  x: number,
  z: number,
  y: number,
  r: number,
  tint: Vec3,
  seed: number,
): void {
  const n = d.by(24, 8, 6, 6);
  const petals = 6;
  const shape = (a: number, t: number): number =>
    d.lod ? 1 : 1 + 0.12 * (1 - t) * (Math.abs(Math.cos((a * petals) / 2)) - 0.6);
  const top: Profile = [
    [r, y - 0.12],
    [r * 0.72, y + 0.08],
    [r * 0.35, y + 0.2],
    [0, y + 0.42],
  ];
  d.use('fabric', tint, 0.1, seed);
  lathe(d, x, z, top, n, { shape });
  d.use('fabric', tint, 0.1, seed, 0.75);
  // The lining meets the cloth at the rim.
  lathe(d, x, z, top.map(([o, h], i) => [o, i ? h - 0.012 : h] as const).toReversed(), n, {
    // It follows the same creases, or it would show through the cloth.
    flip: true,
    shape: (a, t) => shape(a, 1 - t),
  });
}

export function cafe(d: Draft, rng: Random, seed: number): void {
  const tint = rng.pick(ACCENTS);
  const covered = seed > 0.35;
  if (d.lod === 2) {
    shell(d);
    d.block(0, 0, 0, 0.3, 0.74, 0.3);
    if (covered) {
      d.use('fabric', tint, 0.1, seed);
      lathe(
        d,
        0,
        0,
        [
          [1.3, 2.25],
          [0, 2.75],
        ],
        6,
      );
    }
    return;
  }
  shell(d);
  lathe(
    d,
    0,
    0,
    d.lod
      ? [
          [0.2, 0],
          [0.05, 0.1],
          [0.05, 0.7],
        ]
      : [
          [0.24, -0.1],
          [0.24, 0.015],
          [0.12, 0.05],
          [0.045, 0.16],
          [0.04, 0.5],
          [0.09, 0.66],
          [0.2, 0.715],
        ],
    d.by(14, 5, 4, 4),
    { plain: true },
  );
  wood(d, seed);
  const n = d.by(22, 8, 4, 4);
  lathe(
    d,
    0,
    0,
    [
      [0.36, 0.715],
      [0.385, 0.73],
      [0.375, 0.745],
    ],
    n,
  );
  disc(d, 0, 0.745, 0, 0.375, n);
  if (d.lod === 0) {
    shell(d);
    for (const [x, z] of [
      [0.16, 0.18],
      [-0.12, -0.2],
    ] as const) {
      disc(d, x, 0.752, z, 0.075, 10);
      lathe(
        d,
        x,
        z,
        [
          [0.024, 0.752],
          [0.038, 0.81],
          [0.033, 0.81],
          [0.02, 0.765],
        ],
        8,
      );
    }
    glow(d);
    bulb(d, -0.17, 0.79, 0.12, 0.03, 1.5);
  }
  const other = rng.pick(ACCENTS);
  chair(d, 0.68, -Math.PI / 2 + rng.range(-0.25, 0.25), other);
  chair(d, -0.68, Math.PI / 2 + rng.range(-0.25, 0.25), other);
  if (!covered) return;
  brass(d);
  d.tube(
    [
      [0, 0.7, 0],
      [0, 2.62, 0],
    ],
    0.02,
    d.by(6, 3, 3, 3),
  );
  parasol(d, 0, 0, 2.3, 1.35, tint, seed);
}

/** A curved spout over a shell, with a thin arc of water. */
export function fountain(d: Draft, _rng: Random, seed: number): void {
  if (d.lod === 2) {
    shell(d);
    d.block(0, 0, 0, 0.14, 0.95, 0.14);
    return;
  }
  const n = d.by(22, 8, 4, 4);
  if (d.lod === 0) {
    d.use('mosaic', [0.95, 1.05, 1.05], 0.1, seed);
    lathe(
      d,
      0,
      0,
      [
        [0.4, -0.3],
        [0.4, 0.035],
        [0.38, 0.05],
      ],
      n,
    );
    disc(d, 0, 0.05, 0, 0.38, n);
  }
  shell(d);
  lathe(
    d,
    0.06,
    0,
    [
      [0.17, -0.2],
      [0.13, 0.1],
      [0.085, 0.42],
      [0.12, 0.66],
      [0.25, 0.8],
      [0.27, 0.84],
      [0.245, 0.84],
      [0.15, 0.76],
      [0, 0.735],
    ],
    n,
    { plain: true, shape: (a, t) => 1 + 0.06 * Math.cos(a * 5 + t * 3) * (d.lod ? 0 : 1) },
  );
  brass(d);
  d.tube(
    curve(
      [
        [-0.2, -0.1, 0],
        [-0.25, 0.6, 0],
        [-0.17, 1.12, 0],
        [0.02, 1.2, 0],
        [0.09, 1.08, 0],
      ],
      d.by(14, 5, 3, 3),
    ),
    (t) => 0.036 - 0.014 * t,
    d.by(8, 3, 3, 3),
  );
  if (d.lod) return;
  coolLine(d, seed);
  d.tube(
    [
      [0.09, 1.08, 0],
      [0.1, 0.95, 0],
      [0.1, 0.75, 0],
    ],
    (t) => 0.009 + 0.004 * t,
    5,
  );
}

/** Helical blades around a slim mast. They turn in the mind only, but catch the light. */
export function spinner(d: Draft, rng: Random, seed: number, size: number): void {
  const top = 3.3 * size;
  const low = 1.35 * size;
  const tint = rng.chance(0.5) ? ([1, 1, 0.98] as const) : rng.pick(ACCENTS);
  shell(d);
  d.tube(
    [
      [0, -0.4, 0],
      [0, low, 0],
      [0, top + 0.15, 0],
    ],
    (t) => 0.05 - 0.032 * t,
    d.by(8, 3, 3, 3),
  );
  const rows = d.by(12, 5, 2, 1);
  const turns = rng.range(1.7, 2.6) * (rng.chance(0.5) ? 1 : -1);
  for (let k = 0; k < 3; k++) {
    const at = (far: number, t: number): Vec3 => {
      const a = (k / 3) * TAU + t * turns + seed * 6;
      const r = 0.03 + far * 0.42 * size * Math.sin(Math.PI * (0.06 + 0.9 * t)) ** 0.8;
      const lag = far * 0.35;
      return [Math.cos(a - lag) * r, low + (top - low) * t, Math.sin(a - lag) * r];
    };
    const paint = (): void =>
      void d.use(k === 0 ? 'copper' : 'ceramic', k === 0 ? [1, 0.9, 0.8] : tint, 0.1, seed);
    const across = d.by(2, 1, 1, 1);
    d.sheet(
      across,
      rows,
      0.01,
      (i, j, p) => {
        const q = at(i / across, j / rows);
        p[0] = q[0];
        p[1] = q[1];
        p[2] = q[2];
        p[3] = (i / across) * 0.4;
        p[4] = (j / rows) * 2;
      },
      paint,
      paint,
      'rim',
    );
  }
  if (d.lod > 0) return;
  brass(d);
  ball(d, 0, top + 0.18, 0, 0.055, 8);
  lathe(
    d,
    0,
    0,
    [
      // Reaches into the ground, because many of them stand on a slope.
      [0.19, -0.35],
      [0.15, 0],
      [0.13, 0.05],
      [0.055, 0.12],
    ],
    12,
  );
  coolLine(d, seed);
  d.tube(hoop(0, low - 0.05, 0, 0.09, 12), 0.008, 4);
}

/** A twisted blade with a line of light and wooden arms that point the way. */
export function post(
  d: Draft,
  rng: Random,
  seed: number,
  _size: number,
  { x: px, z: pz, angle: turned }: { x: number; z: number; angle: number },
): void {
  if (d.lod === 2) {
    shell(d);
    d.block(0, -0.2, 0, 0.05, 2.6, 0.16);
    return;
  }
  const h = 2.98;
  const sides = d.by(14, 6, 4, 4);
  const rows = d.by(9, 3, 1, 1);
  const frame = (t: number): [turn: number, wide: number, deep: number] => [
    t * 0.55,
    0.21 * (1 - 0.42 * t + 0.12 * Math.sin(t * 5)),
    0.062 * (1 - 0.4 * t),
  ];
  shell(d, seed);
  d.grid(sides, rows, true, (i, j, p) => {
    const t = j / rows;
    const [turn, wide, deep] = frame(t);
    const a = -((i % sides) / sides) * TAU;
    const x = Math.cos(a) * deep;
    const z = Math.sin(a) * wide;
    p[0] = x * Math.cos(turn) - z * Math.sin(turn);
    p[1] = t === 0 ? -0.4 : t * h;
    p[2] = x * Math.sin(turn) + z * Math.cos(turn);
    p[3] = (i / sides) * 0.8;
    p[4] = p[1]!;
  });
  if (d.lod > 0) {
    wood(d);
    for (const { angle, height } of armsOf(px, pz)) {
      const middle = (ARM.back + ARM.tip) / 2;
      const a = angle - turned;
      d.block(
        Math.cos(a) * middle + ARM.side,
        height - ARM.half,
        Math.sin(a) * middle,
        (ARM.tip - ARM.back) / 2,
        height + ARM.half,
        ARM.thick,
        a,
      );
    }
    return;
  }
  coolLine(d, seed);
  for (const side of [1, -1]) {
    const points = Array.from({ length: 9 }, (_, i): Vec3 => {
      const t = 0.12 + (0.86 * i) / 8;
      const [turn, wide] = frame(t);
      const z = side * (wide + 0.001);
      return [-z * Math.sin(turn), t * h, z * Math.cos(turn)];
    });
    d.tube(points, 0.008, 4);
  }
  for (const { angle, height: y } of armsOf(px, pz)) {
    const a = angle - turned;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const p = (along: number, up: number, off: number): Vec3 => [
      c * along - s * off + ARM.side,
      y + up,
      s * along + c * off,
    ];
    const outline = [
      [ARM.back, -ARM.half],
      [ARM.neck, -ARM.half],
      [ARM.tip, 0],
      [ARM.neck, ARM.half],
      [ARM.back, ARM.half],
    ] as const;
    boards(d, rng.next());
    for (const side of [1, -1])
      face(
        d,
        outline.map(([q, up]) => p(q, up, side * ARM.thick)),
        -s * side,
        0,
        c * side,
      );
    for (let e = 0; e < outline.length; e++) {
      const m = outline[e]!;
      const n = outline[(e + 1) % outline.length]!;
      d.quad(
        p(m[0], m[1], ARM.thick),
        p(m[0], m[1], -ARM.thick),
        p(n[0], n[1], -ARM.thick),
        p(n[0], n[1], ARM.thick),
      );
    }
    glow(d);
    for (const side of [1, -1])
      face(
        d,
        [0, 1, 2, 3, 4, 5].map((q) =>
          p(
            ARM.neck + 0.06 + Math.cos((q / 6) * TAU) * 0.026,
            Math.sin((q / 6) * TAU) * 0.026,
            side * (ARM.thick + 0.003),
          ),
        ),
        -s * side,
        0,
        c * side,
      );
  }
}

/** Rounded cabinet with small doors and a garden on its roof. */
export function locker(d: Draft, rng: Random, seed: number): void {
  const half = 1.2;
  const h = 1.62;
  if (d.lod === 2) {
    shell(d);
    d.block(0, -0.2, 0, 0.28, h, half);
    bush(d, rng, 0, h, 0, 0.3, 0.3, 1.1, 0);
    return;
  }
  shell(d, seed);
  const path = line(0, half, 0, -half);
  sweep(d, path, 1, pillow(-0.29, 0.27, -0.4, h, 0.09), { sharp: false });
  const hues: readonly Vec3[] = [rng.pick(ACCENTS), [0.86, 0.88, 0.84], [0.7, 0.78, 0.74]];
  const columns = d.by(6, 3, 1, 1);
  const rows = d.by(4, 2, 1, 1);
  const wide = (half * 2 - 0.16) / columns;
  for (let i = 0; i < columns; i++) {
    let y = 0.14;
    for (let j = 0; j < rows; j++) {
      const tall = (1.3 / rows) * (rows === 4 ? [1.35, 0.8, 1.05, 0.8][(j + i) % 4]! : 1);
      if (y + tall > 1.5) break;
      const z = half - 0.08 - wide * (i + 0.5);
      d.use('ceramic', hues[rng.chance(0.24) ? 0 : rng.int(1, 2)]!, 0.08, seed);
      d.block(0.272, y + 0.012, z, 0.012, y + tall - 0.012, wide / 2 - 0.012);
      if (d.lod === 0) {
        (rng.chance(0.2) ? glow : brass)(d);
        d.block(0.29, y + tall / 2 - 0.03, z + wide * 0.34, 0.006, y + tall / 2 + 0.03, 0.01);
      }
      y += tall;
    }
  }
  // A roof that shelters whoever opens a door
  wood(d, seed);
  sweep(d, line(0, half + 0.1, 0, -half - 0.1), 1, [
    [0.5, h + 0.1],
    [0.52, h + 0.14],
    [-0.32, h + 0.02],
    [-0.32, h - 0.03],
    [0.5, h + 0.1],
  ]);
  if (d.lod === 0) {
    warmLine(d, seed);
    d.block(0.47, h + 0.075, 0, 0.012, h + 0.093, half, 0, true);
  }
  row(d, rng, mixture(rng), -0.04, h + 0.05, half - 0.22, d.by(6, 3, 1, 1), 0.27);
}

/** Raised bed with vegetables and flowers, some with a trellis. */
export function bed(d: Draft, rng: Random, seed: number): void {
  const hx = 0.5;
  const hz = 1.4;
  const h = 0.5;
  if (d.lod === 2) {
    boards(d);
    d.block(0, -0.2, 0, hx, h, hz);
    bush(d, rng, 0, h, 0, hx, 0.4, hz * 0.95, 0);
    return;
  }
  boards(d, seed);
  d.block(hx - 0.02, -0.4, 0, 0.025, h, hz);
  d.block(-hx + 0.02, -0.4, 0, 0.025, h, hz);
  d.block(0, -0.4, hz - 0.02, hx, h, 0.025);
  d.block(0, -0.4, -hz + 0.02, hx, h, 0.025);
  soil(d);
  d.quad(
    [-hx + 0.03, h - 0.06, hz - 0.03],
    [hx - 0.03, h - 0.06, hz - 0.03],
    [hx - 0.03, h - 0.06, -hz + 0.03],
    [-hx + 0.03, h - 0.06, -hz + 0.03],
  );
  shell(d);
  for (const x of [-hx, hx])
    for (const z of [-hz, hz])
      d.tube(
        [
          [x, -0.3, z],
          [x, h + 0.07, z],
        ],
        0.055,
        d.by(8, 3, 3, 3),
      );
  if (d.lod === 0)
    for (const x of [-hx, hx]) for (const z of [-hz, hz]) disc(d, x, h + 0.07, z, 0.055, 8);
  const top = h - 0.06;
  if (seed > 0.55) {
    // Beans climb over arches of brass.
    brass(d);
    const arches = d.by(4, 2, 1, 1);
    const bend = d.by(12, 5, 2, 2);
    for (let k = 0; k < arches; k++) {
      const z = -hz + 0.2 + (k * (hz * 2 - 0.4)) / Math.max(1, arches - 1);
      pole(
        d,
        Array.from({ length: bend + 1 }, (_, i): Vec3 => {
          const a = (i / bend) * Math.PI;
          return [Math.cos(a) * (hx - 0.06), h - 0.1 + Math.sin(a) * 1.45, z];
        }),
        0.012,
        d.by(5, 3, 3, 3),
        [0, 0, 1],
      );
    }
    grow(d, rng, 'bean', 0.16, top, 0, 0.84, 1, 0);
    grow(d, rng, 'lettuce', -0.26, top, 0, 0.8, 1.2, 0);
  } else if (seed > 0.3) {
    for (const x of [-0.26, 0.24]) grow(d, rng, 'lettuce', x, top, 0, 0.86, 1.3, 0);
    row(d, rng, { high: 'lavender', low: 'poppy' }, 0, top, hz - 0.2, d.by(5, 3, 1, 1), 0.2);
  } else {
    const mix = mixture(rng);
    row(d, rng, mix, -0.2, top, hz - 0.32, d.by(6, 3, 1, 1), 0.34);
    row(d, rng, { high: mix.low, low: 'daisy' }, 0.27, top, hz - 0.2, d.by(7, 3, 1, 1), 0.24);
  }
}
