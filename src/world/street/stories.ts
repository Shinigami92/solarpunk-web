import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import { Draft } from '../towers/draft.ts';
import {
  bolt,
  boltRing,
  chalk,
  fine,
  iron,
  leather,
  orb,
  piece,
  plank,
  rope,
  rubber,
  slab,
  steel,
  strokes,
  type Board,
} from './craft.ts';
import { bookRow, bookStack, coil, crate, fruitCrate, loaf, pot, wateringCan } from './goods.ts';
import { grow } from './green.ts';
import { boards, brass, shell, wood } from './kinds.ts';
import { curve, disc, lathe, pole, TAU, type Profile } from './shapes.ts';
import { ACCENTS, bicycle } from './small.ts';

type Line = [number, number][];

const arcLine = (x: number, y: number, r: number, from = 0, to = TAU, n = 14): Line =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

interface Spot {
  x: number;
  y: number;
  z: number;
  angle: number;
}

/** Frame of a part that stands somewhere on an object. */
function inside(d: Draft, spot: Spot, x: number, y: number, z: number, turn = 0): Draft {
  const c = Math.cos(spot.angle);
  const s = Math.sin(spot.angle);
  return new Draft(
    d.out,
    d.lod,
    spot.x + x * c - z * s,
    spot.y + y,
    spot.z + x * s + z * c,
    spot.angle + turn,
  );
}

/** Small roof with shingles. Its ridge runs along z. */
function roof(d: Draft, y: number, half: number, long: number, rise: number, tint: Vec3): void {
  const rows = d.by(4, 1, 1, 1);
  for (const side of [1, -1]) {
    for (let k = 0; k < rows; k++) {
      const t0 = k / rows;
      const t1 = (k + 1.18) / rows;
      const at = (t: number, lift: number): Vec3 => [side * half * t, y + rise * (1 - t) + lift, 0];
      const [ax, ay] = at(t0, 0);
      const [bx, by] = at(Math.min(1.05, t1), 0.012);
      const parts = d.by(6, 1, 1, 1);
      for (let q = 0; q < parts; q++) {
        const tone = 1 - ((k * 5 + q * 3) % 7) * 0.05;
        d.use('plaster', [tint[0] * tone, tint[1] * tone, tint[2] * tone], 0.3, 0.3);
        const gap = d.lod ? 0 : 0.004;
        const z0 = -long + (2 * long * q) / parts + gap;
        const z1 = -long + (2 * long * (q + 1)) / parts - gap;
        piece(
          d,
          [(ax + bx) / 2, (ay + by) / 2, (z0 + z1) / 2],
          [0, 0, 1],
          [bx - ax, by - ay, 0].map(
            (v) => (v / Math.hypot(bx - ax, by - ay)) * -side,
          ) as unknown as Vec3,
          [(z1 - z0) / 2, Math.hypot(bx - ax, by - ay) / 2, 0.007],
          { bevel: 0 },
        );
      }
    }
  }
  if (d.lod > 0) return;
  d.use('copper', [1, 0.9, 0.8], 0.3, 0.3);
  slab(d, 0, y + rise - 0.004, 0, 0.028, y + rise + 0.02, long + 0.012, 0, { bevel: 0.007 });
}

/** Two posts that stand in shoes of steel. */
function posts(d: Draft, half: number, high: number, wide = 0.035): void {
  for (const z of [-half, half]) {
    wood(d, 0.3 + z * 0.2);
    if (d.lod) d.block(0, -0.2, z, wide, high, wide);
    else {
      slab(d, 0, 0.05, z, wide, high, wide, 0, { bevel: 0.006 });
      iron(d);
      slab(d, 0, -0.25, z, wide + 0.02, 0.012, wide + 0.03, 0, { bevel: 0 });
      slab(d, 0, 0.012, z, wide + 0.005, 0.13, wide + 0.005, 0, { bevel: 0.002 });
      for (const side of [-1, 1]) bolt(d, [side * (wide + 0.006), 0.085, z], [side, 0, 0], 0.011);
    }
  }
}

/** Cupboard on two posts: one half of books to swap, one half of drawers with seeds. */
export function library(d: Draft, rng: Random, seed: number): void {
  const tint = rng.pick(ACCENTS);
  const [low, high, half, deep] = [0.72, 1.5, 0.42, 0.15];
  if (d.lod > 0) {
    d.use('plaster', tint, 0.15, 0.3);
    d.block(0, low, 0, deep, high, half);
    if (d.lod < 2) {
      posts(d, 0.3, low);
      d.use('plaster', [0.5, 0.36, 0.26], 0.2, 0.3);
      d.block(0.01, low + 0.06, 0, deep, high - 0.06, half - 0.06);
    }
    roof(d, high, 0.26, half + 0.08, 0.2, [0.5, 0.3, 0.22]);
    return;
  }
  posts(d, 0.3, low);
  d.use('plaster', tint, 0.2, 0.3);
  slab(d, -deep + 0.01, low, 0, 0.011, high, half, 0, { bevel: 0.002 });
  slab(d, 0, low - 0.02, 0, deep, low, half, 0, { bevel: 0.004 });
  slab(d, 0, high - 0.02, 0, deep, high, half, 0, { bevel: 0.004 });
  for (const z of [-half + 0.011, 0, half - 0.011])
    slab(d, 0, low, z, deep, high - 0.02, 0.011, 0, { bevel: 0.002 });
  // Triangle below the roof
  for (const z of [-half + 0.012, half - 0.012]) {
    const s = Math.sign(z);
    const [a, b, c]: [Vec3, Vec3, Vec3] = [
      [deep, high - 0.002, z],
      [-deep, high - 0.002, z],
      [0, high + 0.13, z],
    ];
    if (s > 0) d.quad(b, a, c, c);
    else d.quad(a, b, c, c);
  }
  roof(d, high, 0.26, half + 0.08, 0.2, [0.5, 0.3, 0.22]);
  fine(d, () => {
    wood(d, seed);
    for (const y of [low + 0.25, low + 0.51])
      slab(d, 0, y, half / 2, deep - 0.02, y + 0.014, half / 2 - 0.02, 0, { bevel: 0.002 });
    for (const [k, y] of [low, low + 0.264, low + 0.524].entries())
      if (k === 1) {
        bookStack(d, rng, 0.01, y, 0.13, 4);
        bookRow(d, rng, 0.02, y, 0.23, half - 0.03, 0.2);
      } else bookRow(d, rng, 0.02, y, 0.022, half - 0.05 - k * 0.04, 0.2);
    // Drawers with a drawing of what grows out of the seeds
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) {
        const y = low + 0.02 + i * 0.147;
        const z = -half + 0.075 + j * 0.13;
        wood(d, (i * 0.31 + j * 0.17) % 1);
        slab(d, deep - 0.02, y, z, 0.012, y + 0.138, 0.061, 0, { bevel: 0.004 });
        d.use('plaster', [0.94, 0.9, 0.78], 0.1, 0.3);
        slab(d, deep - 0.007, y + 0.062, z, 0.0012, y + 0.12, 0.04, 0, { bevel: 0 });
        sprout(d, { o: [deep - 0.0055, y + 0.09, z], right: [0, 0, -1], up: [0, 1, 0] }, i + j * 2);
        brass(d);
        orb(d, deep, y + 0.034, z, 0.0095, { sides: 6 });
      }
    // Doors of glass stand open.
    for (const [z, turn] of [
      [half, 1.9],
      [-half, 1.9],
    ] as const) {
      const s = Math.sign(z);
      const out: Vec3 = [Math.sin(turn), 0, -s * Math.cos(turn)];
      const at = (a: number, y: number): Vec3 => [deep + out[0] * a, y, z + out[2] * a];
      d.use('plaster', tint, 0.2, 0.3);
      const face: Vec3 = [out[2], 0, -out[0]];
      const wide = half - 0.02;
      for (const [p, q] of [
        [at(0.012, low), at(0.012, high)],
        [at(wide - 0.012, low), at(wide - 0.012, high)],
        [at(0, low + 0.012), at(wide, low + 0.012)],
        [at(0, high - 0.012), at(wide, high - 0.012)],
        [at(0, (low + high) / 2), at(wide, (low + high) / 2)],
      ] as const)
        plank(d, p, q, 0.028, 0.018, face, { bevel: 0.003 });
      brass(d);
      const [kx, ky, kz] = at(wide - 0.012, (low + high) / 2 + 0.08);
      orb(d, kx + face[0] * 0.014, ky, kz + face[2] * 0.014, 0.012, { sides: 7 });
    }
  });
}

/** Small drawing of a plant, different for every number. */
function sprout(d: Draft, board: Board, kind: number): void {
  d.use('plaster', [0.2, 0.36, 0.16], 0, 0.3);
  const lines: Line[] = [
    [
      [0, -0.02],
      [0, 0.004],
    ],
    [
      [0, -0.008],
      [-0.014, 0.002],
    ],
    [
      [0, -0.004],
      [0.013, 0.006],
    ],
  ];
  strokes(d, board, lines, 0.0016);
  d.use('plaster', ACCENTS[kind % ACCENTS.length]!, 0, 0.3);
  strokes(
    d,
    board,
    kind % 3 === 0
      ? [arcLine(0, 0.012, 0.008, 0, TAU, 7)]
      : kind % 3 === 1
        ? [arcLine(-0.005, 0.009, 0.006, 0, TAU, 6), arcLine(0.007, 0.012, 0.005, 0, TAU, 6)]
        : [
            [
              [-0.01, 0.004],
              [0, 0.018],
              [0.01, 0.004],
            ],
          ],
    0.0018,
  );
}

/** Board with notes under a small roof. */
export function notice(d: Draft, rng: Random, seed: number): void {
  const [low, high, half] = [0.85, 1.75, 0.6];
  posts(d, half + 0.03, high + 0.02, 0.04);
  if (d.lod > 0) {
    d.use('plaster', [0.62, 0.46, 0.3], 0.2, 0.3);
    d.block(0, low, 0, 0.03, high, half);
    if (d.lod < 2) {
      d.use('plaster', [0.92, 0.86, 0.72], 0.1, 0.3);
      for (const z of [-0.35, 0.05, 0.4]) d.block(0, low + 0.25, z, 0.034, high - 0.2, 0.13);
    }
    roof(d, high, 0.2, half + 0.12, 0.14, [0.34, 0.44, 0.36]);
    return;
  }
  d.use('plaster', [0.56, 0.38, 0.22], 0.35, seed);
  slab(d, 0, low, 0, 0.016, high, half, 0, { bevel: 0 });
  wood(d, seed);
  for (const y of [low - 0.02, high - 0.03])
    slab(d, 0, y, 0, 0.03, y + 0.05, half, 0, { bevel: 0.006 });
  roof(d, high, 0.2, half + 0.12, 0.14, [0.34, 0.44, 0.36]);
  fine(d, () => {
    for (const side of [1, -1]) {
      const right: Vec3 = [0, 0, -side];
      let k = 0;
      for (const [x, y, w, h] of [
        [-0.42, 0.2, 0.13, 0.17],
        [-0.13, 0.24, 0.1, 0.12],
        [-0.12, -0.1, 0.13, 0.15],
        [0.14, 0.18, 0.11, 0.15],
        [0.42, 0.16, 0.12, 0.19],
        [0.2, -0.16, 0.14, 0.11],
        [-0.42, -0.2, 0.1, 0.12],
        [0.45, -0.21, 0.08, 0.1],
      ] as const) {
        const lean = rng.range(-0.07, 0.07);
        const tone = rng.pick<Vec3>([
          [0.94, 0.9, 0.8],
          [0.95, 0.84, 0.6],
          [0.72, 0.86, 0.84],
          [0.94, 0.74, 0.68],
          [0.86, 0.9, 0.74],
        ]);
        const c = Math.cos(lean);
        const s = Math.sin(lean);
        const r: Vec3 = [0, s, right[2] * c];
        const u: Vec3 = [0, c, -right[2] * s];
        const o: Vec3 = [side * 0.0175, (low + high) / 2 + y, right[2] * x];
        d.use('plaster', tone, 0.1, 0.3);
        piece(d, o, r, u, [w, h, 0.0011], { bevel: 0 });
        note(
          d,
          { o: [o[0] + side * 0.0014, o[1], o[2]], right: r, up: u },
          w,
          h,
          (k + side + 3) % 5,
          rng,
        );
        d.use('plaster', ACCENTS[k % ACCENTS.length]!, 0, 0.3);
        bolt(
          d,
          [o[0] + side * 0.001, o[1] + (h - 0.018) * c, o[2] - right[2] * s * (h - 0.018)],
          [side, 0, 0],
          0.0095,
          0.008,
        );
        k++;
      }
    }
  });
}

/** What is on a note: a picture and lines of writing. */
function note(d: Draft, board: Board, w: number, h: number, kind: number, rng: Random): void {
  const picture: Line[][] = [
    // Sun over waves
    [
      arcLine(0, 0.35, 0.22, 0, Math.PI, 8),
      ...[0.25, 0.5, 0.75].map((t): Line => {
        const a = Math.PI * t;
        return [
          [Math.cos(a) * 0.32, 0.35 + Math.sin(a) * 0.32],
          [Math.cos(a) * 0.48, 0.35 + Math.sin(a) * 0.48],
        ];
      }),
    ],
    // Bicycle
    [
      arcLine(-0.34, 0.32, 0.2, 0, TAU, 9),
      arcLine(0.34, 0.32, 0.2, 0, TAU, 9),
      [
        [-0.34, 0.32],
        [-0.1, 0.6],
        [0.24, 0.6],
        [0.34, 0.32],
      ],
      [
        [-0.1, 0.6],
        [0, 0.32],
        [0.24, 0.6],
      ],
    ],
    // Note of music
    [
      arcLine(-0.12, 0.26, 0.1, 0, TAU, 7),
      [
        [-0.02, 0.26],
        [-0.02, 0.74],
        [0.24, 0.62],
      ],
    ],
    // Cat
    [
      arcLine(0, 0.38, 0.2, 0, TAU, 10),
      [
        [-0.18, 0.48],
        [-0.17, 0.72],
        [-0.04, 0.58],
      ],
      [
        [0.18, 0.48],
        [0.17, 0.72],
        [0.04, 0.58],
      ],
    ],
    // Leaf
    [
      [
        [-0.3, 0.2],
        [-0.16, 0.56],
        [0.3, 0.7],
        [0.18, 0.32],
        [-0.3, 0.2],
        [0.12, 0.52],
      ],
    ],
  ];
  d.use(
    'plaster',
    rng.pick<Vec3>([
      [0.16, 0.24, 0.3],
      [0.62, 0.22, 0.12],
      [0.14, 0.36, 0.26],
    ]),
    0,
    0.3,
  );
  strokes(d, board, picture[kind]!, 0.003, Math.min(w, h));
  d.use('plaster', [0.2, 0.18, 0.18], 0, 0.3);
  const rows = Math.max(2, Math.floor(h / 0.032));
  strokes(
    d,
    board,
    Array.from({ length: rows }, (_, i): Line => [
      [-w * 0.72, -0.012 - (i * h * 0.82) / rows],
      [w * (i === rows - 1 ? 0.1 : rng.range(0.45, 0.74)), -0.012 - (i * h * 0.82) / rows],
    ]),
    0.0022,
  );
}

const DRILLED: Vec3 = [0.12, 0.07, 0.04];

/** Hotel for wild bees: logs with holes, tubes of bamboo, bricks and cones behind a frame. */
export function beeHotel(d: Draft, rng: Random, seed: number): void {
  const [low, high, half] = [0.55, 1.65, 0.42];
  posts(d, half + 0.03, low + 0.05, 0.04);
  if (d.lod > 0) {
    d.use('plaster', [0.56, 0.36, 0.2], 0.3, 0.3);
    d.block(0, low, 0, 0.09, high, half);
    roof(d, high, 0.2, half + 0.1, 0.2, [0.62, 0.3, 0.2]);
    return;
  }
  wood(d, seed);
  for (const z of [-half, half]) slab(d, 0, low, z, 0.1, high, 0.014, 0, { bevel: 0.003 });
  for (const y of [low, low + 0.36, low + 0.72, high - 0.02])
    slab(d, 0, y, 0, 0.1, y + 0.02, half, 0, { bevel: 0.003 });
  slab(d, 0, low, 0.04, 0.09, low + 0.36, 0.01, 0, { bevel: 0.002 });
  slab(d, 0, low + 0.36, -0.12, 0.09, low + 0.72, 0.01, 0, { bevel: 0.002 });
  slab(d, 0, low + 0.72, 0.1, 0.09, high, 0.01, 0, { bevel: 0.002 });
  boards(d, seed);
  slab(d, -0.02, low + 0.01, 0, 0.012, high - 0.01, half, 0, { bevel: 0 });
  roof(d, high, 0.2, half + 0.1, 0.2, [0.62, 0.3, 0.2]);
  /** Round piece of wood whose front looks along x. */
  const log = (y: number, z: number, r: number, out: number, sides: number): void => {
    d.tube(
      [
        [-0.01, y, z],
        [out, y, z],
      ],
      r,
      sides,
    );
    const rim = (i: number): Vec3 => {
      const a = (i / sides) * TAU;
      return [out, y + Math.cos(a) * r, z + Math.sin(a) * r];
    };
    for (let i = 0; i < sides; i += 2) d.quad([out, y, z], rim(i), rim(i + 1), rim(i + 2));
  };
  const hole = (x: number, y: number, z: number, r: number): void => {
    d.use('plaster', DRILLED, 0, 0.3);
    bolt(d, [x, y, z], [1, 0, 0], r, 0.0012);
  };
  fine(d, () => {
    // Field by field: logs, bamboo, bricks
    const fields = [
      [low + 0.02, -half + 0.014, 0.03, 0],
      [low + 0.02, 0.05, half - 0.014, 1],
      [low + 0.38, -half + 0.014, -0.13, 2],
      [low + 0.38, -0.11, half - 0.014, 0],
      [low + 0.74, -half + 0.014, 0.09, 1],
      [low + 0.74, 0.11, half - 0.014, 2],
    ] as const;
    for (const [y0, z0, z1, kind] of fields) {
      const tall = 0.33;
      if (kind === 2) {
        for (let k = 0; k < 4; k++) {
          const y = y0 + 0.004 + (k * tall) / 4;
          d.use('plaster', [0.6 + (k % 2) * 0.08, 0.27, 0.17], 0.3, k * 0.2);
          slab(d, 0.035, y, (z0 + z1) / 2, 0.045, y + tall / 4 - 0.006, (z1 - z0) / 2 - 0.004, 0, {
            bevel: 0.004,
          });
          for (let q = 0; q < 6; q++)
            hole(
              0.0805,
              y + 0.028 + (q % 2) * 0.022,
              z0 + 0.03 + (q * (z1 - z0 - 0.06)) / 5,
              0.009,
            );
        }
        continue;
      }
      const r = kind ? 0.02 : 0.052;
      const pitch = r * 2.02;
      const across = Math.floor((z1 - z0) / pitch);
      const rows = Math.floor((tall - r * 0.2) / (pitch * 0.87));
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < across - (j % 2); i++) {
          const y = y0 + r + j * pitch * 0.87;
          const z = z0 + r + (j % 2) * r + i * pitch + 0.004;
          const tone = rng.range(0.8, 1.1);
          const out = rng.range(0.062, 0.088);
          if (kind) d.use('plaster', [0.76 * tone, 0.6 * tone, 0.3 * tone], 0.2, 0.3);
          else d.use('plaster', [0.62 * tone, 0.42 * tone, 0.25 * tone], 0.35, 0.3);
          log(y, z, r * 0.97, out, kind ? 6 : 12);
          if (!kind) {
            // Dark bark around the pale wood
            d.use('plaster', [0.26, 0.17, 0.11], 0.4, 0.3);
            const [e, f] = [r * 0.97, r * 0.85];
            for (let q = 0; q < 12; q++) {
              const at = (k: number, far: number): Vec3 => [
                out + 0.0008,
                y + Math.cos((k / 12) * TAU) * far,
                z + Math.sin((k / 12) * TAU) * far,
              ];
              d.quad(at(q, f), at(q, e), at(q + 1, e), at(q + 1, f));
            }
          }
          if (kind) hole(out + 0.001, y, z, r * 0.6);
          else
            for (let q = 0; q < 6; q++) {
              const a = q * 2.4 + j;
              const far = r * 0.72 * Math.sqrt(q / 6);
              hole(
                out + 0.001,
                y + Math.cos(a) * far,
                z + Math.sin(a) * far,
                rng.range(0.004, 0.008),
              );
            }
        }
    }
    // Bees on their way home
    for (let k = 0; k < 3; k++) {
      const [x, y, z] = [0.12, low + 0.25 + k * 0.33, -0.2 + k * 0.17];
      d.use('plaster', [0.86, 0.56, 0.08], 0, 0.3);
      orb(d, x, y, z, 0.008, { tall: 0.8, sides: 5, rows: 3 });
      d.use('plaster', [0.1, 0.07, 0.05], 0, 0.3);
      orb(d, x + 0.009, y, z, 0.006, { sides: 5, rows: 3 });
    }
  });
}

/** Shallow bowl on a stem where birds drink. One of them is of brass and never leaves. */
export function birdBath(d: Draft, rng: Random, seed: number): void {
  const tint = rng.pick(ACCENTS);
  const n = d.by(28, 10, 5, 4);
  if (d.lod === 2) {
    shell(d);
    d.block(0, -0.2, 0, 0.2, 0.85, 0.2);
    return;
  }
  d.use('ceramic', tint, 0.15, seed);
  const petals = 8;
  lathe(
    d,
    0,
    0,
    d.lod
      ? [
          [0.2, -0.25],
          [0.06, 0.2],
          [0.06, 0.6],
          [0.32, 0.84],
          [0.28, 0.83],
          [0, 0.78],
        ]
      : [
          [0.21, -0.25],
          [0.21, 0.02],
          [0.19, 0.045],
          [0.1, 0.09],
          [0.062, 0.18],
          [0.052, 0.4],
          [0.075, 0.44],
          [0.075, 0.47],
          [0.052, 0.51],
          [0.07, 0.62],
          [0.2, 0.74],
          [0.31, 0.83],
          [0.33, 0.85],
          [0.315, 0.86],
          [0.28, 0.845],
          [0.16, 0.8],
          [0, 0.785],
        ],
    n,
    {
      plain: true,
      shape: (a, t) => (d.lod ? 1 : 1 + 0.035 * Math.cos(a * petals) * Math.max(0, t - 0.55)),
    },
  );
  d.use('ceramic', [0.16, 0.42, 0.46], 0, 0.3);
  lathe(
    d,
    0,
    0,
    [
      [0.25, 0.832],
      [0, 0.8325],
    ],
    n,
    { plain: true },
  );
  if (d.lod) return;
  fine(d, () => {
    for (let k = 0; k < 6; k++) {
      const a = k * 2.4 + seed * 6;
      const r = 0.05 + 0.14 * Math.sqrt(k / 6);
      const tone = rng.range(0.6, 0.95);
      d.use('limestone', [tone, tone * 0.96, tone * 0.88], 0.2, rng.next());
      orb(d, Math.cos(a) * r, 0.83, Math.sin(a) * r, rng.range(0.014, 0.03), {
        tall: 0.7,
        sides: 6,
      });
    }
    bird(d, Math.cos(seed * 6) * 0.3, 0.862, Math.sin(seed * 6) * 0.3, seed * 6 + 2.6);
  });
}

/** Small bird of brass, about as large as a sparrow. */
function bird(d: Draft, x: number, y: number, z: number, turn: number): void {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const at = (a: number, up: number, b = 0): Vec3 => [x + c * a - s * b, y + up, z + s * a + c * b];
  brass(d);
  pole(
    d,
    [
      at(-0.12, 0.048),
      at(-0.075, 0.05),
      at(-0.045, 0.052),
      at(-0.01, 0.055),
      at(0.025, 0.066),
      at(0.045, 0.084),
      at(0.06, 0.1),
      at(0.078, 0.102),
      at(0.086, 0.1),
    ],
    (t) => [0.004, 0.008, 0.02, 0.031, 0.029, 0.021, 0.021, 0.012, 0.001][Math.round(t * 8)]!,
    8,
    [-s, 0, c],
  );
  // Wings, beak and feet
  for (const b of [-1, 1]) {
    pole(
      d,
      [at(0.015, 0.068, b * 0.022), at(-0.03, 0.06, b * 0.03), at(-0.085, 0.052, b * 0.014)],
      (t) => 0.013 * (1 - t * 0.85),
      5,
      [-s, 0, c],
    );
    d.tube([at(-0.002, 0.03, b * 0.01), at(0.002, 0, b * 0.012)], 0.0028, 3);
    d.tube([at(0.016, 0.001, b * 0.014), at(-0.01, 0.001, b * 0.011)], 0.0025, 3);
  }
  d.use('iron', [0.2, 0.2, 0.2], 0, 0.3);
  d.tube([at(0.082, 0.101), at(0.1, 0.098)], (t) => 0.005 * (1 - t) + 0.0006, 4);
  for (const b of [-1, 1]) orb(d, ...at(0.066, 0.107, b * 0.018), 0.0035, { sides: 5, rows: 3 });
}

/** Where the light squares and the pieces of a game stand, as in a real opening. */
const GAME = [
  'r.bqk..r',
  'pppp.ppp',
  '..n..n..',
  '..b.p...',
  '..B.P...',
  '..N..N..',
  'PPPP.PPP',
  'R.BQK..R',
];
const PIECES: Record<string, Profile> = {
  p: [
    [0.0105, 0],
    [0.0105, 0.004],
    [0.006, 0.01],
    [0.0042, 0.02],
    [0.0068, 0.0225],
    [0.0066, 0.03],
    [0, 0.034],
  ],
  r: [
    [0.012, 0],
    [0.012, 0.005],
    [0.0075, 0.011],
    [0.0068, 0.03],
    [0.0105, 0.033],
    [0.0105, 0.042],
    [0.007, 0.042],
    [0, 0.039],
  ],
  n: [
    [0.012, 0],
    [0.012, 0.005],
    [0.0075, 0.011],
    [0.0085, 0.024],
    [0.011, 0.034],
    [0.0065, 0.044],
    [0, 0.046],
  ],
  b: [
    [0.012, 0],
    [0.012, 0.005],
    [0.0065, 0.013],
    [0.005, 0.032],
    [0.0085, 0.035],
    [0.0075, 0.044],
    [0, 0.054],
  ],
  q: [
    [0.013, 0],
    [0.013, 0.006],
    [0.007, 0.014],
    [0.0055, 0.042],
    [0.0095, 0.045],
    [0.0085, 0.05],
    [0.011, 0.06],
    [0.004, 0.061],
    [0, 0.066],
  ],
  k: [
    [0.013, 0],
    [0.013, 0.006],
    [0.007, 0.014],
    [0.006, 0.045],
    [0.0105, 0.048],
    [0.0085, 0.054],
    [0.0105, 0.064],
    [0.003, 0.066],
    [0.003, 0.077],
    [0, 0.078],
  ],
};

/** Table with a game of chess that is still going on, and two stools. */
export function chess(d: Draft, rng: Random, seed: number): void {
  if (d.lod === 2) {
    shell(d);
    d.block(0, -0.2, 0, 0.3, 0.72, 0.3);
    return;
  }
  const n = d.by(26, 8, 4, 4);
  d.use('limestone', [0.95, 0.92, 0.86], 0.3, seed);
  lathe(
    d,
    0,
    0,
    d.lod
      ? [
          [0.26, -0.2],
          [0.12, 0.1],
          [0.14, 0.62],
          [0.4, 0.68],
          [0.4, 0.72],
        ]
      : [
          [0.27, -0.25],
          [0.27, 0.04],
          [0.25, 0.06],
          [0.16, 0.09],
          [0.12, 0.2],
          [0.12, 0.45],
          [0.17, 0.6],
          [0.3, 0.655],
          [0.4, 0.665],
          [0.41, 0.675],
          [0.41, 0.71],
          [0.4, 0.72],
        ],
    n,
    { sharp: d.lod > 0 },
  );
  disc(d, 0, 0.72, 0, 0.4, n);
  const cell = 0.058;
  const y = 0.7215;
  if (d.lod > 0) {
    d.use('plaster', [0.42, 0.36, 0.3], 0.1, 0.3);
    d.block(0, 0.7, 0, cell * 4, 0.726, cell * 4);
  } else {
    brass(d);
    slab(d, 0, 0.7, 0, cell * 4 + 0.012, y, cell * 4 + 0.012, 0, { bevel: 0.0008 });
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        const x = (i - 3.5) * cell;
        const z = (3.5 - j) * cell;
        const e = cell / 2;
        if ((i + j) % 2) d.use('plaster', [0.92, 0.85, 0.7], 0.1, 0.3);
        else d.use('plaster', [0.2, 0.26, 0.26], 0.1, 0.3);
        d.quad(
          [x - e, y + 0.0008, z + e],
          [x + e, y + 0.0008, z + e],
          [x + e, y + 0.0008, z - e],
          [x - e, y + 0.0008, z - e],
        );
        const figure = GAME[7 - i]![j]!;
        if (figure === '.') continue;
        const light = figure !== figure.toLowerCase();
        fine(d, () => {
          d.use('plaster', light ? [0.93, 0.84, 0.64] : [0.26, 0.13, 0.08], 0.05, 0.3);
          const shape = PIECES[figure.toLowerCase()]!;
          lathe(
            d,
            x,
            z,
            shape.map(([r, h]) => [r * 1.45, y + 0.0008 + h * 1.35] as const),
            figure.toLowerCase() === 'p' ? 6 : 8,
            { plain: true },
          );
          // The knight looks at the other side.
          if (figure.toLowerCase() === 'n')
            slab(d, x + (light ? 0.013 : -0.013), y + 0.044, z, 0.013, y + 0.06, 0.0075, 0, {
              bevel: 0.003,
            });
        });
      }
    // Pieces that are out of the game stand beside the board.
    fine(d, () => {
      for (const [x, z, light] of [
        [0.1, 0.3, true],
        [0.14, 0.29, true],
        [-0.12, -0.3, false],
        [-0.08, -0.31, false],
      ] as const) {
        d.use('plaster', light ? [0.93, 0.84, 0.64] : [0.26, 0.13, 0.08], 0.05, 0.3);
        lathe(
          d,
          x,
          z,
          PIECES['p']!.map(([r, h]) => [r * 1.45, 0.7205 + h * 1.35] as const),
          6,
          { plain: true },
        );
      }
    });
  }
  for (const side of [-1, 1]) {
    d.use('limestone', [0.9, 0.86, 0.8], 0.3, seed + side * 0.2);
    lathe(
      d,
      side * 0.66,
      0,
      d.lod
        ? [
            [0.2, -0.2],
            [0.13, 0.2],
            [0.19, 0.42],
          ]
        : [
            [0.2, -0.25],
            [0.2, 0.03],
            [0.18, 0.05],
            [0.12, 0.12],
            [0.11, 0.22],
            [0.17, 0.38],
            [0.19, 0.4],
            [0.19, 0.42],
          ],
      n,
      { sharp: d.lod > 0 },
    );
    d.use('fabric', rng.pick(ACCENTS), 0.1, 0.05);
    lathe(
      d,
      side * 0.66,
      0,
      [
        [0.175, 0.42],
        [0.19, 0.44],
        [0.18, 0.465],
        [0.1, 0.478],
        [0, 0.474],
      ],
      n,
    );
  }
}

/** Boxes and tools of the people who look after the plants of the street. */
export function crates(d: Draft, rng: Random, seed: number): void {
  if (d.lod > 0) {
    d.use('beam', [0.98, 0.76, 0.52], 0.35, 0.3);
    d.block(-0.12, -0.15, -0.25, 0.22, 0.56, 0.3);
    if (d.lod < 2) d.block(0.02, -0.15, 0.33, 0.24, 0.28, 0.2, 0.3);
    return;
  }
  const place =
    (x: number, y: number, z: number, turn: number) =>
    (a: number, up: number, b: number): Vec3 => [
      x + Math.cos(turn) * a - Math.sin(turn) * b,
      y + up,
      z + Math.sin(turn) * a + Math.cos(turn) * b,
    ];
  // The lowest boxes stand on two beams, which also hide a slope.
  wood(d, 0.7);
  for (const x of [-0.26, 0.04]) slab(d, x, -0.18, -0.25, 0.04, 0.02, 0.31, 0, { bevel: 0.004 });
  crate(d, place(-0.12, 0.02, -0.25, 0.03), 0.21, 0.3, 0.26, 0.95);
  const top = place(-0.12, 0.292, -0.24, -0.06);
  if (seed > 0.66) {
    // A lid, a blanket and somebody who found both
    boards(d, seed);
    slab(d, -0.12, 0.288, -0.25, 0.22, 0.31, 0.31, 0.03, { bevel: 0.004 });
    d.use('fabric', rng.pick(ACCENTS), 0.1, 0.05);
    slab(d, -0.12, 0.31, -0.25, 0.17, 0.333, 0.23, 0.12, { bevel: 0.011 });
    fine(d, () => cat(d, -0.12, 0.33, -0.25, 0.6 + seed * 2, Math.floor(seed * 40)));
  } else if (seed < 0.33) {
    crate(d, top, 0.2, 0.29, 0.13, 1.05);
    fruitCrate(d, rng, top, 0.185, 0.275);
  } else {
    crate(d, top, 0.2, 0.29, 0.24, 1.08);
    fine(d, () => {
      for (const [a, b] of [
        [-0.09, -0.17],
        [0.09, -0.1],
        [-0.08, 0.06],
        [0.09, 0.15],
      ] as const) {
        const [x, y, z] = top(a, 0.014, b);
        pot(d, x, y, z, 0.075, 0.19, rng.chance(0.4) ? rng.pick(ACCENTS) : undefined);
        grow(d, rng, rng.pick(['fern', 'lavender', 'hydrangea'] as const), x, y + 0.17, z, 0.19);
      }
    });
  }
  fine(d, () => {
    wateringCan(d, 0.16, 0.0, 0.2, 0.7 + seed, rng.pick(ACCENTS), 1.1);
    pot(d, -0.22, 0, 0.36, 0.12, 0.22);
    pot(d, -0.215, 0.05, 0.365, 0.118, 0.22);
    coil(d, 0.22, 0.012, 0.5, 0.11, 4);
    // Spade and rake lean on the boxes.
    wood(d, 0.4);
    const lean = (x: number, z: number, tx: number, tz: number): readonly [Vec3, Vec3] => [
      [x, 0.0, z],
      [tx, 1.16, tz],
    ];
    const [foot, grip] = lean(0.3, -0.42, 0.06, -0.36);
    const along = (t: number): Vec3 => [
      foot[0] + (grip[0] - foot[0]) * t,
      foot[1] + (grip[1] - foot[1]) * t,
      foot[2] + (grip[2] - foot[2]) * t,
    ];
    pole(d, [along(0.2), along(1)], 0.0145, 7);
    slab(d, along(1)[0], 1.15, along(1)[2], 0.014, 1.18, 0.055, 0, { bevel: 0.006 });
    steel(d);
    const [mx, my, mz] = along(0.13);
    piece(
      d,
      [mx, my, mz],
      [0, 0, 1],
      [grip[0] - foot[0], grip[1] - foot[1], 0].map((v) => v / 1.18) as unknown as Vec3,
      [0.075, 0.13, 0.004],
      { bevel: 0.002 },
    );
  });
}

/** Stand where everybody can repair a bicycle: clamp, tools on wires and a pump. */
export function repair(d: Draft, rng: Random, _seed: number, _size: number, spot: Spot): void {
  const tint = rng.pick(ACCENTS);
  // The bicycle hangs beside the column.
  const [x, z, bike] = [-0.2, -0.22, 0.2] as const;
  if (d.lod > 0) {
    d.use('plaster', tint, 0.15, 0.3);
    d.block(x, -0.2, z, 0.16, 1.45, 0.08);
    if (d.lod > 1) return;
    bicycle(inside(d, spot, 0, 0.36, 0), rng, bike);
    return;
  }
  const column = inside(d, spot, x, 0, z, -Math.PI / 2);
  // Column under a solar cell
  column.use('plaster', tint, 0.2, 0.3);
  slab(column, 0, 0.03, 0, 0.075, 1.42, 0.16, 0, { bevel: 0.016 });
  iron(d);
  slab(column, 0, -0.25, 0, 0.13, 0.03, 0.22, 0, { bevel: 0.006 });
  d.use('solar', [1, 1.05, 1.1], 0.05, 0.3);
  piece(column, [0, 1.47, 0], [0, 0, 1], [0.97, -0.24, 0], [0.2, 0.13, 0.01], { bevel: 0.003 });
  // Arm with the clamp that holds the bicycle below its saddle
  steel(d);
  pole(
    d,
    [
      [x, 1.12, z + 0.05],
      [x, 1.12, bike - 0.05],
    ],
    0.02,
    10,
  );
  bicycle(inside(d, spot, 0, 0.36, 0), rng, bike);
  fine(d, () => {
    steel(d);
    for (const a of [-0.09, 0.09])
      for (const b of [-0.18, 0.18]) bolt(column, [a, 0.031, b], [0, 1, 0], 0.014);
    rubber(d);
    for (const side of [-1, 1])
      slab(d, x + side * 0.024, 1.06, bike - 0.005, 0.01, 1.18, 0.045, 0, { bevel: 0.004 });
    tools(column);
  });
}

/** Tools on hooks at both sides of the column, a pump and an oil can. */
function tools(d: Draft): void {
  for (const side of [-1, 1]) {
    const z = side * 0.166;
    const at = (x: number, y: number): Vec3 => [x, y, z];
    const n: Vec3 = [0, 0, side];
    d.use('iron', [0.3, 0.33, 0.33], 0.1, 0.3);
    piece(d, at(0, 1.0), [1, 0, 0], [0, 1, 0], [0.062, 0.3, 0.003], { bevel: 0.001 });
    steel(d);
    for (const x of [-0.04, 0, 0.04]) bolt(d, [x, 1.25, z + side * 0.004], n, 0.005, 0.02);
    const board: Board = {
      o: at(0, 1.0).map((v, i) => (i === 2 ? v + side * 0.014 : v)) as unknown as Vec3,
      right: [side, 0, 0],
      up: [0, 1, 0],
    };
    if (side > 0) {
      // Spanners, large and small
      for (const [x, tall] of [
        [-0.04, 0.2],
        [0, 0.16],
        [0.04, 0.13],
      ] as const) {
        piece(d, [x, 1.23 - tall / 2, z + 0.012], [1, 0, 0], [0, 1, 0], [0.0075, tall / 2, 0.003], {
          bevel: 0.001,
        });
        strokes(
          d,
          board,
          [
            arcLine(x, 0.24, 0.012, 0, TAU, 8),
            arcLine(x, 0.225 - tall, 0.013, -0.9, Math.PI + 0.9, 7),
          ],
          0.0045,
        );
      }
    } else {
      // Screwdrivers with handles of wood
      for (const [k, x] of [-0.04, 0, 0.04].entries()) {
        const p: Vec3 = [x, 1.235, z - 0.014];
        d.use('plaster', ACCENTS[k]!, 0.1, 0.3);
        d.tube(
          [p, [p[0], 1.233, p[2]], [p[0], 1.17, p[2]], [p[0], 1.15, p[2]]],
          (t) => (t === 0 ? 0 : t > 0.9 ? 0.006 : 0.011),
          7,
        );
        steel(d);
        d.tube(
          [
            [p[0], 1.15, p[2]],
            [p[0], 1.05 - k * 0.02, p[2]],
          ],
          0.0028,
          4,
        );
      }
    }
    // Wires, so that everything comes back
    rope(d);
    d.tube(
      curve(
        [at(-0.04, 0.99), at(-0.03, 0.86), at(0.01, 0.84), at(0.04, 0.92)].map(
          ([x, y]) => [x, y, z + side * 0.008] as Vec3,
        ),
        9,
      ),
      0.002,
      3,
    );
  }
  // Pump with a hose
  steel(d);
  d.tube(
    [
      [0, 0.02, 0.27],
      [0, 0.55, 0.27],
    ],
    0.022,
    10,
  );
  d.tube(
    [
      [0, 0.55, 0.27],
      [0, 0.68, 0.27],
    ],
    0.007,
    6,
  );
  wood(d, 0.4);
  pole(
    d,
    [
      [0, 0.69, 0.19],
      [0, 0.69, 0.35],
    ],
    0.014,
    7,
  );
  iron(d);
  slab(d, 0, -0.02, 0.27, 0.09, 0.022, 0.05, 0, { bevel: 0.004 });
  rubber(d);
  pole(
    d,
    curve(
      [
        [0, 0.06, 0.295],
        [0.06, 0.03, 0.37],
        [0.12, 0.16, 0.38],
        [0.06, 0.36, 0.33],
        [0.005, 0.42, 0.3],
      ],
      14,
    ),
    0.008,
    5,
  );
  // Sign with a spanner
  chalk(d);
  strokes(
    d,
    { o: [0.0765, 1.28, 0], right: [0, 0, -1], up: [0, 1, 0] },
    [
      arcLine(-0.055, 0.03, 0.03, 0.1, TAU - 1.4, 10),
      [
        [-0.034, 0.012],
        [0.06, -0.05],
      ],
      arcLine(0.05, 0.03, 0.028, 0, TAU, 12),
      [
        [0.05, 0.03],
        [0.068, 0.046],
      ],
    ],
    0.006,
  );
  leather(d);
  slab(d, 0, 0, -0.34, 0.1, 0.12, 0.06, 0.3, { bevel: 0.02 });
  brass(d);
  slab(d, 0.066, 0.05, -0.32, 0.006, 0.075, 0.012, 0.3, { bevel: 0.002 });
}

/** Open cupboard where people leave food that they don't need, with water for everybody. */
export function pantry(d: Draft, rng: Random, seed: number): void {
  const [half, deep, high] = [0.62, 0.2, 1.72];
  const tint = rng.pick(ACCENTS);
  if (d.lod > 0) {
    d.use('plaster', [0.6, 0.44, 0.28], 0.2, 0.3);
    d.block(-deep + 0.02, -0.2, 0, 0.02, high, half);
    for (const y of [0.3, 0.85, 1.3]) if (d.lod < 2) d.block(0, y, 0, deep, y + 0.18, half);
    roof(d, high, 0.3, half + 0.08, 0.16, tint);
    return;
  }
  for (const z of [-half, half])
    for (const x of [-deep, deep]) {
      wood(d, 0.4 + x);
      slab(d, x, 0.03, z, 0.026, high, 0.026, 0, { bevel: 0.005 });
      iron(d);
      slab(d, x, -0.25, z, 0.035, 0.05, 0.035, 0, { bevel: 0.002 });
    }
  boards(d, seed);
  slab(d, -deep, 0.28, 0, 0.012, high - 0.02, half - 0.02, 0, { bevel: 0 });
  wood(d, seed);
  const shelves = [0.3, 0.84, 1.28];
  for (const y of shelves) slab(d, 0, y - 0.026, 0, deep, y, half - 0.02, 0, { bevel: 0.004 });
  roof(d, high, 0.3, half + 0.08, 0.16, tint);
  const flat =
    (x: number, y: number, z: number, turn = 0) =>
    (a: number, up: number, b: number): Vec3 => [
      x + Math.cos(turn) * a - Math.sin(turn) * b,
      y + up,
      z + Math.sin(turn) * a + Math.cos(turn) * b,
    ];
  for (const [z, turn, wide] of [
    [-0.32, 0.03, 0.24],
    [0.24, -0.04, 0.27],
  ] as const) {
    crate(d, flat(0, shelves[0]!, z, turn), 0.18, wide, 0.13, 0.9 + z * 0.2);
    fruitCrate(d, rng, flat(0, shelves[0]!, z, turn), 0.165, wide - 0.015);
  }
  fine(d, () => {
    for (let k = 0; k < 5; k++)
      loaf(
        d,
        [rng.range(-0.04, 0.06), shelves[1]!, -0.45 + k * 0.12],
        rng.range(-0.2, 0.2),
        0.26,
        0.09,
        0.08,
        3,
        rng.range(0.85, 1.1),
      );
    // Barrel of clay with a tap, and cups on hooks
    d.use('plaster', [0.5, 0.26, 0.15], 0.2, 0.3);
    lathe(
      d,
      -0.02,
      0.37,
      (
        [
          [0.1, 0],
          [0.115, 0.02],
          [0.14, 0.12],
          [0.135, 0.24],
          [0.1, 0.31],
          [0.105, 0.325],
          [0.06, 0.345],
          [0.02, 0.35],
          [0.024, 0.37],
          [0, 0.378],
        ] as const
      ).map(([r, h]) => [r, shelves[1]! + h] as const),
      18,
      { plain: true },
    );
    brass(d);
    d.tube(
      [
        [0.11, shelves[1]! + 0.07, 0.37],
        [0.165, shelves[1]! + 0.07, 0.37],
        [0.172, shelves[1]! + 0.06, 0.37],
        [0.172, shelves[1]! + 0.035, 0.37],
      ],
      0.009,
      7,
    );
    slab(d, 0.15, shelves[1]! + 0.078, 0.37, 0.006, shelves[1]! + 0.1, 0.022, 0, { bevel: 0.002 });
    // Jars with lids of brass
    for (let k = 0; k < 8; k++) {
      const z = -0.52 + k * 0.147;
      const x = k % 2 ? 0.05 : -0.06;
      const r = rng.range(0.042, 0.055);
      const tall = rng.range(0.12, 0.19);
      const jam = rng.pick<Vec3>([
        [0.62, 0.08, 0.06],
        [0.86, 0.46, 0.06],
        [0.32, 0.08, 0.24],
        [0.5, 0.52, 0.14],
        [0.82, 0.68, 0.34],
      ]);
      const y = shelves[2]!;
      d.use('ceramic', jam, 0.02, 0.3);
      lathe(
        d,
        x,
        z,
        [
          [r * 0.9, y],
          [r, y + 0.01],
          [r, y + tall * 0.8],
          [r * 0.8, y + tall * 0.9],
        ],
        12,
        { plain: true },
      );
      d.use('plaster', [0.93, 0.88, 0.76], 0.1, 0.3);
      slab(d, x + r * 0.96, y + tall * 0.25, z, 0.004, y + tall * 0.6, r * 0.5, 0, { bevel: 0 });
      brass(d);
      lathe(
        d,
        x,
        z,
        [
          [r * 0.88, y + tall * 0.88],
          [r * 0.88, y + tall],
          [r * 0.8, y + tall * 1.02],
          [0, y + tall * 1.02],
        ],
        12,
      );
    }
  });
}

/** Pictures of chalk on the paving, made by children. */
export function drawing(d: Draft, rng: Random): void {
  if (d.lod > 0) return;
  const y = 0.024;
  const board = (x: number, z: number, turn: number): Board => ({
    o: [x, y, z],
    right: [Math.sin(turn), 0, -Math.cos(turn)],
    up: [-Math.cos(turn), 0, -Math.sin(turn)],
  });
  const colours: readonly Vec3[] = [
    [0.95, 0.94, 0.88],
    [0.95, 0.62, 0.66],
    [0.6, 0.82, 0.92],
    [0.96, 0.84, 0.42],
    [0.66, 0.88, 0.6],
  ];
  /** Two uneven lines look like chalk, one alone like a pipe. */
  const draw = (at: Board, lines: readonly Line[], colour: number, size: number): void => {
    for (const shift of [0, 0.012]) {
      const tone = shift ? 0.86 : 1;
      const [r, g, b] = colours[colour % colours.length]!;
      d.use('plaster', [r * tone, g * tone, b * tone], 0.6, 0.3);
      strokes(
        d,
        at,
        lines.map((line) =>
          line.map(([u, v], i): [number, number] => [
            u + shift + Math.sin(i * 7.3 + shift * 90) * 0.008,
            v + shift + Math.sin(i * 4.1) * 0.008,
          ]),
        ),
        0.008,
        size,
      );
    }
  };
  // A game of hopscotch, a sun, a flower and somebody with a bicycle helmet or a crown
  const boxes: Line[] = [];
  let v = -0.8;
  for (const row of [1, 1, 2, 1, 2, 1]) {
    for (let k = 0; k < row; k++) {
      const u = row === 1 ? -0.13 : -0.26 + k * 0.26;
      boxes.push([
        [u, v],
        [u + 0.26, v],
        [u + 0.26, v + 0.26],
        [u, v + 0.26],
        [u, v],
      ]);
    }
    v += 0.26;
  }
  draw(board(0, 0.25, 0), boxes, 0, 0.95);
  draw(
    board(-0.25, -0.62, 0.3),
    [
      arcLine(0, 0, 0.4),
      ...Array.from({ length: 10 }, (_, k): Line => {
        const a = (k / 10) * TAU;
        return [
          [Math.cos(a) * 0.52, Math.sin(a) * 0.52],
          [Math.cos(a) * 0.86, Math.sin(a) * 0.86],
        ];
      }),
      arcLine(0, 0.02, 0.2, Math.PI + 0.4, TAU - 0.4, 7),
      arcLine(-0.14, 0.12, 0.03, 0, TAU, 6),
      arcLine(0.14, 0.12, 0.03, 0, TAU, 6),
    ],
    3,
    0.24,
  );
  draw(
    board(0.42, -0.6, -0.4),
    [
      ...Array.from({ length: 6 }, (_, k): Line => {
        const a = (k / 6) * TAU;
        return arcLine(Math.cos(a) * 0.3, 0.4 + Math.sin(a) * 0.3, 0.16, a - 2, a + 2, 8);
      }),
      arcLine(0, 0.4, 0.14),
    ],
    1 + rng.int(0, 1),
    0.24,
  );
  draw(
    board(0.42, -0.6, -0.4),
    [
      [
        [0, 0.02],
        [0.03, -0.5],
        [0, -0.8],
      ],
      [
        [0.02, -0.4],
        [0.3, -0.2],
        [0.34, -0.36],
        [0.02, -0.44],
      ],
    ],
    4,
    0.24,
  );
}

/** Three bins, each with a lid in its colour and a picture of what belongs into it. */
export function bins(d: Draft, rng: Random, seed: number): void {
  const tints: readonly Vec3[] = [
    [0.36, 0.6, 0.3],
    [0.24, 0.5, 0.66],
    [0.86, 0.62, 0.2],
  ];
  if (d.lod > 0) {
    wood(d, seed);
    d.block(0, -0.2, 0, 0.23, 0.86, 0.72);
    for (const [k, tint] of tints.entries()) {
      if (d.lod > 1) break;
      d.use('plaster', tint, 0.1, 0.3);
      d.block(0, 0.84, 0.48 - k * 0.48, 0.23, 0.92, 0.22);
    }
    return;
  }
  for (const [k, tint] of tints.entries()) {
    const z = 0.48 - k * 0.48;
    // Slats on two hoops
    const corner = 0.215;
    d.use('iron', [0.3, 0.33, 0.33], 0.2, 0.3);
    slab(d, 0, -0.2, z, corner - 0.02, 0.8, corner - 0.02, 0, { bevel: 0 });
    // Plain wood below the slats for the distance
    wood(d, (seed + k * 0.3) % 1);
    slab(d, 0, 0.05, z, corner - 0.004, 0.795, corner - 0.004, 0, { bevel: 0 });
    fine(d, () => {
      for (let q = 0; q < 4; q++) {
        const [c, s] = [Math.cos((q * Math.PI) / 2), Math.sin((q * Math.PI) / 2)];
        for (let i = 0; i < 5; i++) {
          const b = -corner + 0.041 + i * 0.0865;
          wood(d, (seed + i * 0.23 + q * 0.11) % 1);
          plank(
            d,
            [c * corner - s * b, 0.04, z + s * corner + c * b],
            [c * corner - s * b, 0.8, z + s * corner + c * b],
            0.076,
            0.018,
            [c, 0, s],
            { bevel: 0.003, shift: i },
          );
        }
      }
    });
    iron(d);
    for (const y of [0.13, 0.68])
      slab(d, 0, y, z, corner + 0.013, y + 0.022, corner + 0.013, 0, { bevel: 0.002 });
    d.use('plaster', tint, 0.15, 0.3);
    slab(d, 0, 0.8, z, corner + 0.018, 0.835, corner + 0.018, 0, { bevel: 0.01 });
    // Lid with a dark opening
    lathe(
      d,
      0,
      z,
      [
        [0.21, 0.83],
        [0.2, 0.88],
        [0.15, 0.91],
        [0.115, 0.915],
        [0.105, 0.905],
        [0.1, 0.87],
      ],
      20,
      { plain: true },
    );
    d.use('iron', [0.08, 0.08, 0.09], 0, 0.3);
    disc(d, 0, 0.875, z, 0.104, 16);
    fine(d, () => {
      d.use('plaster', tint, 0.1, 0.3);
      slab(d, corner + 0.013, 0.36, z, 0.004, 0.58, 0.1, 0, { bevel: 0.002 });
      chalk(d);
      const board: Board = { o: [corner + 0.0178, 0.47, z], right: [0, 0, -1], up: [0, 1, 0] };
      strokes(
        d,
        board,
        k === 0
          ? [
              // Core of an apple
              [
                [-0.045, 0.045],
                [-0.015, 0.02],
                [-0.015, -0.03],
                [-0.045, -0.055],
                [0.045, -0.055],
                [0.015, -0.03],
                [0.015, 0.02],
                [0.045, 0.045],
                [-0.045, 0.045],
              ],
              [
                [0, 0.045],
                [0.012, 0.075],
              ],
            ]
          : k === 1
            ? [
                // Folded paper
                [
                  [-0.04, -0.06],
                  [-0.04, 0.06],
                  [0.015, 0.06],
                  [0.042, 0.032],
                  [0.042, -0.06],
                  [-0.04, -0.06],
                ],
                [
                  [-0.02, 0.01],
                  [0.02, 0.01],
                ],
                [
                  [-0.02, -0.02],
                  [0.02, -0.02],
                ],
              ]
            : [
                // Bottle
                [
                  [-0.026, -0.065],
                  [-0.026, 0.01],
                  [-0.01, 0.035],
                  [-0.01, 0.07],
                  [0.01, 0.07],
                  [0.01, 0.035],
                  [0.026, 0.01],
                  [0.026, -0.065],
                  [-0.026, -0.065],
                ],
              ],
        0.0045,
      );
      steel(d);
      for (const a of [-1, 1]) bolt(d, [corner + 0.017, 0.565, z + a * 0.085], [1, 0, 0], 0.006);
    });
  }
  if (rng.chance(0.4)) boltRing(d, 0, 0.8355, 0, 0.225, 4, 0.006, Math.PI / 4);
}

/** Cat that sleeps in a ring, with its tail around the paws. */
export function cat(d: Draft, x: number, y: number, z: number, turn: number, coat: number): void {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const at = (a: number, up: number, b: number): Vec3 => [
    x + c * a - s * b,
    y + up,
    z + s * a + c * b,
  ];
  const [body, light] = (
    [
      [
        [0.56, 0.26, 0.08],
        [0.82, 0.58, 0.32],
      ],
      [
        [0.13, 0.12, 0.13],
        [0.24, 0.22, 0.22],
      ],
      [
        [0.42, 0.38, 0.34],
        [0.72, 0.68, 0.62],
      ],
    ] as const
  )[coat % 3]!;
  d.use('plaster', body, 0.5, 0.3);
  // The back is a thick bow that gets thinner towards the shoulders.
  const spine = Array.from({ length: 13 }, (_, i): Vec3 => {
    const t = i / 12;
    const a = -0.5 + t * 4.3;
    return at(Math.cos(a) * 0.098, 0.066 + 0.012 * Math.sin(t * Math.PI), Math.sin(a) * 0.085);
  });
  d.tube(
    spine,
    (t) =>
      t === 0 || t === 1
        ? 0
        : 0.012 + 0.066 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.86)) ** 0.55,
    10,
  );
  orb(d, ...at(0, 0.045, 0), 0.075, { tall: 0.7, sides: 9, rows: 4 });
  // Head on the paws
  const head = at(0.1, 0.066, -0.082);
  orb(d, ...head, 0.047, { tall: 0.84, sides: 10, rows: 6 });
  for (const e of [-1, 1]) {
    const root = (a: number, b: number, up: number): Vec3 => [
      head[0] + c * a - s * b,
      head[1] + up,
      head[2] + s * a + c * b,
    ];
    d.tube(
      [root(-0.008, e * 0.026, 0.026), root(-0.004, e * 0.034, 0.064)],
      (t) => 0.0165 * (1 - t) + 0.0008,
      4,
    );
  }
  d.use('plaster', light, 0.4, 0.3);
  orb(d, head[0] + c * 0.036, head[1] - 0.012, head[2] + s * 0.036, 0.021, {
    tall: 0.75,
    sides: 7,
    rows: 4,
  });
  // Tail with a light tip
  const tail = Array.from({ length: 9 }, (_, i): Vec3 => {
    const a = 3.7 + i * 0.32;
    return at(Math.cos(a) * 0.17, 0.022, Math.sin(a) * 0.155);
  });
  d.use('plaster', body, 0.5, 0.3);
  d.tube(tail.slice(0, 7), 0.02, 7);
  d.use('plaster', light, 0.4, 0.3);
  d.tube(tail.slice(6), (t) => 0.02 - 0.014 * t, 7);
}
