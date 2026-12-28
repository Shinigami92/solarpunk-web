import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { fine, orb, piece, plank, rod, rope } from './craft.ts';
import { boards, brass, glow, wood } from './kinds.ts';
import { ball, curve, face, lathe, pole, TAU, type Profile } from './shapes.ts';
import { ACCENTS, parasol } from './small.ts';

/** Wood that has been in the sea and in the sun for a long time. */
const bleached = (d: Draft, tone = 1): void =>
  void d.use('plaster', [0.5 * tone, 0.43 * tone, 0.35 * tone], 0.45, 0.3);
const sand = (d: Draft, tone = 1): void =>
  void d.use('plaster', [0.72 * tone, 0.56 * tone, 0.36 * tone], 0.35, 0.6);

/** Two beds with a parasol between them, a towel and somebody's bottle. */
export function sunbeds(d: Draft, rng: Random, seed: number): void {
  const tint = ACCENTS[Math.floor(seed * ACCENTS.length)]!;
  const cream: Vec3 = [0.94, 0.88, 0.76];
  if (d.lod > 1) {
    for (const z of [-0.95, 0.95]) {
      d.use('fabric', z > 0 ? tint : cream, 0.1, seed);
      d.block(0.3, 0.05, z, 0.65, 0.34, 0.3);
    }
    d.use('fabric', tint, 0.1, seed);
    lathe(
      d,
      -0.35,
      0,
      [
        [1.45, 2.18],
        [0, 2.7],
      ],
      6,
    );
    return;
  }
  for (const side of [-1, 1]) {
    const z = side * 0.95;
    const lean = rng.range(0.42, 0.72);
    // The bed ends where the back begins to rise.
    const fold = -0.25;
    const back: Vec3 = [fold - Math.cos(lean) * 0.78, 0.33 + Math.sin(lean) * 0.78, z];
    wood(d);
    for (const s of [-0.29, 0.29]) {
      plank(d, [-0.85, 0.28, z + s], [0.95, 0.28, z + s], 0.045, 0.06);
      plank(d, [fold, 0.33, z + s], [back[0], back[1], z + s], 0.045, 0.05, [0, 1, 0.01]);
      if (d.lod === 0)
        for (const x of [-0.7, 0.8])
          plank(d, [x, -0.25, z + s], [x, 0.28, z + s], 0.05, 0.05, [1, 0, 0]);
    }
    boards(d);
    const count = d.by(7, 1, 1, 1);
    for (let i = 0; i < count; i++) {
      const x = fold + ((i + 0.5) / count) * 1.18;
      piece(d, [x, 0.325, z], [0, 0, 1], [1, 0, 0], [0.3, 0.52 / count, 0.012], { shift: i });
    }
    const [c, s] = [Math.cos(lean), Math.sin(lean)];
    const slats = d.by(5, 1, 1, 1);
    for (let i = 0; i < slats; i++) {
      const t = ((i + 0.5) / slats) * 0.78;
      piece(
        d,
        [fold - c * t, 0.345 + s * t, z],
        [0, 0, 1],
        [-c, s, 0],
        [0.3, 0.34 / slats, 0.012],
        { shift: i + 5 },
      );
    }
    if (side > 0 && rng.chance(0.35)) continue;
    // A towel with stripes lies over the bed and hangs down at its end.
    const stripes = d.by(9, 2, 1, 1);
    const rows = d.by(8, 3, 1, 1);
    d.sheet(
      stripes,
      rows,
      0.012,
      (i, j, p) => {
        const t = (j / rows) * 1.5;
        const wide = (i / stripes - 0.5) * 0.52;
        const drop = Math.max(0, t - 1.28);
        p[0] = fold + 0.03 + Math.min(t, 1.28 + drop * 0.15);
        p[1] = 0.345 - drop * 0.95 + Math.sin(i * 1.7 + j) * 0.004;
        p[2] = z + wide + Math.sin(t * 5 + seed * 9) * 0.012;
        p[3] = wide;
        p[4] = t;
      },
      () => d.use('fabric', side > 0 ? tint : cream, 0.1, seed),
      () => d.use('fabric', side > 0 ? tint : cream, 0.1, seed, 0.7),
      'rim',
    );
  }
  brass(d);
  rod(d, [-0.35, -0.3, 0], [-0.35, 2.35, 0], 0.024, d.by(8, 6, 4, 3));
  parasol(d, -0.35, 0, 2.3, 1.45, tint, seed);
  if (d.lod > 0) return;
  fine(d, () => {
    // A small table around the pole with a bottle and a bowl
    boards(d);
    lathe(
      d,
      -0.35,
      0,
      [
        [0, 0.4],
        [0.27, 0.4],
        [0.28, 0.415],
        [0.27, 0.43],
        [0, 0.43],
      ],
      20,
    );
    d.use('glass', [0.4, 0.85, 0.75], 0, seed);
    lathe(
      d,
      -0.2,
      0.08,
      [
        [0.03, 0.43],
        [0.032, 0.55],
        [0.012, 0.6],
        [0.012, 0.64],
      ],
      10,
    );
    d.use('ceramic', [0.96, 0.92, 0.84], 0.05, seed);
    lathe(
      d,
      -0.42,
      -0.14,
      [
        [0.03, 0.43],
        [0.075, 0.475],
        [0.07, 0.475],
        [0, 0.45],
      ],
      14,
    );
    for (let i = 0; i < 5; i++) {
      d.use('plaster', i % 2 ? [0.9, 0.42, 0.12] : [0.82, 0.16, 0.12], 0.1, 0.4);
      const a = (i / 5) * TAU;
      orb(d, -0.42 + Math.cos(a) * 0.032, 0.492, -0.14 + Math.sin(a) * 0.032, 0.026);
    }
  });
}

/** Half the width of the boat at t from the stern to the bow, and the height of its edge. */
const beam = (t: number): number => 0.62 * Math.sin(Math.PI * (0.16 + t * 0.84)) ** 0.62;
const sheer = (t: number): number => 0.5 + 0.2 * (t - 0.35) ** 2 * 2.4;

/** A rowing boat that somebody has pulled up, a little tilted. */
export function rowboat(d: Draft, rng: Random, seed: number): void {
  const tint = ACCENTS[Math.floor(seed * 4.99)]!;
  const tilt = (rng.chance(0.5) ? 1 : -1) * 0.16;
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  const long = 3.7;
  const at = (x: number, y: number, z: number): Vec3 => [x, y * c - z * s - 0.02, y * s + z * c];
  const rows = d.by(20, 8, 3, 3);
  const across = d.by(14, 6, 2, 2);
  const shell = (i: number, j: number, p: Float64Array): void => {
    const t = j / rows;
    const a = (i / across) * 2 - 1;
    const round = Math.abs(a) ** 1.9;
    p.set(
      at(
        (t - 0.5) * long,
        sheer(t) * round + (1 - round) * 0.1 * t ** 4,
        Math.sign(a) * beam(t) * Math.abs(a) ** 0.72,
      ),
    );
    p[3] = a * 0.7;
    p[4] = t * long;
  };
  d.sheet(
    across,
    rows,
    0.035,
    shell,
    () => d.use('timber', [1, 0.84, 0.66], 0.2, seed),
    () => d.use('plaster', tint, 0.25, seed),
    'rim',
  );
  if (d.lod > 1) return;
  // The board that closes the stern
  const stern = Array.from({ length: across + 1 }, (_, i): Vec3 => {
    const p = new Float64Array(6);
    shell(i, 0, p);
    return [p[0]!, p[1]!, p[2]!];
  });
  d.use('timber', [1, 0.84, 0.66], 0.2, seed);
  face(
    d,
    stern.map(([x, y, z]): Vec3 => [x + 0.03, y, z]),
    1,
    0,
    0,
  );
  d.use('plaster', tint, 0.25, seed);
  face(d, stern, -1, 0, 0);
  wood(d);
  for (const side of [-1, 1]) {
    const edge = Array.from({ length: rows + 1 }, (_, j): Vec3 => {
      const t = j / rows;
      return at((t - 0.5) * long, sheer(t) + 0.01, side * beam(t));
    });
    pole(d, edge, 0.028, d.by(7, 3, 3, 3), [0, 1, 0]);
  }
  boards(d);
  for (const t of [0.24, 0.5, 0.76]) {
    const x = (t - 0.5) * long;
    const w = beam(t) * 0.88;
    plank(d, at(x, 0.34, -w), at(x, 0.34, w), 0.24, 0.03, [0, c, s]);
  }
  // Oars lie across the seats.
  for (const side of [-0.18, 0.2]) {
    bleached(d, 1.05);
    rod(d, at(-1.15, 0.38, side), at(1.0, 0.44, side * 1.3), 0.021, d.by(8, 3, 3, 3));
    plank(d, at(0.98, 0.44, side * 1.3), at(1.5, 0.47, side * 1.45), 0.13, 0.018, [0, 1, 0]);
  }
  rope(d);
  const line = curve(
    [at(1.8, 0.55, 0), [2.1, 0.2, 0.1], [2.5, 0.03, 0.35], [2.9, 0.02, 0.1], [3.2, 0.02, 0.3]],
    d.by(20, 6, 4, 3),
  );
  pole(d, line, 0.014, d.by(6, 3, 3, 3), [0, 1, 0]);
}

/** A bleached trunk with the stumps of its branches. */
export function driftwood(d: Draft, rng: Random, _seed: number, size: number): void {
  bleached(d, rng.range(0.86, 1.06));
  const bend = rng.range(-0.3, 0.3);
  const spine = curve(
    [
      [-1.55 * size, 0.06, bend * 0.4],
      [-0.7 * size, 0.1 * size, -bend * 0.5],
      [0.3 * size, 0.13 * size, bend * 0.3],
      [1.1 * size, 0.2 * size, bend],
      [1.6 * size, 0.42 * size, bend * 1.6],
    ],
    d.by(18, 9, 4, 3),
  );
  const knots = rng.range(3, 7);
  pole(
    d,
    spine,
    (t) =>
      (0.15 - t * 0.09 + Math.sin(t * knots * 4) * 0.012) * size * (t === 0 || t === 1 ? 0.02 : 1),
    d.by(12, 7, 5, 3),
    [0, 1, 0],
  );
  if (d.lod > 1) return;
  for (let i = 0; i < 3; i++) {
    const [x, y, z] = spine[Math.floor(spine.length * rng.range(0.3, 0.9))]!;
    const side = rng.chance(0.5) ? 1 : -1;
    const long = rng.range(0.25, 0.7) * size;
    pole(
      d,
      curve(
        [
          [x, y, z],
          [x + long * 0.4, y + long * 0.3, z + side * long * 0.4],
          [x + long * 0.6, y + long * rng.range(0.4, 0.9), z + side * long * 0.8],
        ],
        d.by(6, 3, 2, 2),
      ),
      (t) => (0.045 - t * 0.034) * size,
      d.by(7, 5, 3, 3),
      [0, 1, 0],
    );
  }
}

/** Four logs around a small fire of glass and light. Nobody burns wood here. */
export function beachFire(d: Draft, rng: Random, seed: number): void {
  for (const a of d.lod > 1 ? [] : [0.5, 2.1, 3.7, 5.3]) {
    bleached(d, rng.range(0.85, 1));
    const [x, z] = [Math.cos(a) * 1.9, Math.sin(a) * 1.9];
    const [tx, tz] = [-Math.sin(a) * 0.78, Math.cos(a) * 0.78];
    const ends: Vec3[] = [
      [x - tx, 0.17, z - tz],
      [x - tx * 0.99, 0.17, z - tz * 0.99],
      [x, 0.19, z],
      [x + tx * 0.99, 0.17, z + tz * 0.99],
      [x + tx, 0.17, z + tz],
    ];
    pole(d, ends, (t) => (t === 0 || t === 1 ? 0.001 : 0.18), d.by(14, 6, 5, 4), [0, 1, 0]);
  }
  if (d.lod > 1) {
    bleached(d);
    for (const a of [0.5, 2.1, 3.7, 5.3])
      d.block(Math.cos(a) * 1.9, -0.1, Math.sin(a) * 1.9, 0.16, 0.34, 0.75, a);
  }
  const stones = d.by(13, 8, 0, 0);
  for (let i = 0; i < stones; i++) {
    const a = (i / stones) * TAU;
    const tone = rng.range(0.7, 1.1);
    d.use('rock', [tone, tone * 0.98, tone * 0.92], 0.2, seed);
    ball(
      d,
      Math.cos(a) * 0.5,
      0.05,
      Math.sin(a) * 0.5,
      rng.range(0.1, 0.14),
      d.by(8, 4, 4, 4),
      0.8,
    );
  }
  glow(d);
  if (d.lod > 1) {
    d.block(0, 0, 0, 0.12, 0.45, 0.12, 0.4);
    return;
  }
  const flames = d.by(7, 3, 1, 1);
  for (let i = 0; i < flames; i++) {
    const a = i * 2.4;
    const r = i ? 0.17 : 0;
    const high = i ? rng.range(0.26, 0.42) : 0.62;
    const flame: Profile = [
      [0.02, 0.02],
      [0.085, high * 0.28],
      [0.06, high * 0.6],
      [0.022, high * 0.86],
      [0, high],
    ];
    lathe(d, Math.cos(a) * r, Math.sin(a) * r, flame, d.by(10, 5, 3, 3), { plain: true });
  }
}

/** Somebody has built the whole city out of sand: towers, a wall, a moat and the great lotus. */
export function sandCity(d: Draft, rng: Random, seed: number): void {
  const sides = d.by(9, 6, 4, 4);
  const tower = (x: number, z: number, r: number, high: number, tone: number): void => {
    sand(d, tone);
    // Only the great tower in the middle has all its floors.
    const steps = d.lod > 0 ? 1 : high > 0.8 ? 4 : 2;
    const profile: [number, number][] = [];
    for (let i = 0; i < steps; i++) {
      const wide = r * (1 - (i * 0.6) / steps);
      profile.push(
        [wide, (high * i) / steps - (i ? 0 : 0.2)],
        [wide * 0.93, (high * (i + 1)) / steps - 0.012],
      );
    }
    if (d.lod === 0) profile.push([r * 0.3, high * 1.02]);
    profile.push([0, high * 1.22]);
    lathe(d, x, z, profile, sides, { plain: true });
  };
  sand(d, 0.98);
  lathe(
    d,
    0,
    0,
    [
      [1.55, -0.2],
      [1.3, 0.06],
      [0, 0.12],
    ],
    d.by(32, 12, 6, 6),
    { plain: true },
  );
  tower(0, 0, 0.22, 0.86, 0.94);
  const count = d.by(15, 12, 1, 1);
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + 0.4;
    const r = 0.28 + Math.sqrt(i / 15) * 0.62;
    tower(
      Math.cos(a) * r,
      Math.sin(a) * r,
      rng.range(0.07, 0.12),
      rng.range(0.2, 0.55) * (1.25 - r * 0.7),
      rng.range(0.9, 1.05),
    );
  }
  if (d.lod > 1) return;
  // The wall with its small round towers
  sand(d, 0.96);
  const parts = d.by(40, 12, 8, 8);
  const wall: Vec3[] = Array.from({ length: parts + 1 }, (_, i): Vec3 => {
    const a = (i / parts) * TAU;
    return [Math.cos(a) * 1.16, 0.12, Math.sin(a) * 1.16];
  });
  pole(d, wall, 0.075, d.by(6, 4, 3, 3), [0, 1, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    tower(Math.cos(a) * 1.16, Math.sin(a) * 1.16, 0.1, 0.27, 1);
  }
  wood(d);
  rod(d, [0, 0.95, 0], [0, 1.42, 0], 0.006, d.by(5, 3, 3, 3));
  if (d.lod > 0) return;
  fine(d, () => {
    // Petals of the lotus are shells, and a flag of cloth stands on the highest tower.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      d.use('ceramic', [0.98, 0.86, 0.78], 0.05, seed);
      orb(d, Math.cos(a) * 0.075, 1.02, Math.sin(a) * 0.075, 0.035, { tall: 2 });
    }
    d.sheet(
      6,
      2,
      0.004,
      (i, j, p) => {
        p[0] = 0.006 + i * 0.035;
        p[1] = 1.4 - j * 0.06 - i * 0.004;
        p[2] = Math.sin(i * 1.3) * 0.014;
      },
      () => d.use('fabric', ACCENTS[1]!, 0.1, seed),
      () => d.use('fabric', ACCENTS[1]!, 0.1, seed),
    );
    // The bucket that was left behind
    d.use('ceramic', ACCENTS[3]!, 0.1, seed);
    lathe(
      d,
      1.3,
      0.62,
      [
        [0.09, 0.02],
        [0.13, 0.24],
        [0.14, 0.24],
        [0.12, 0.235],
        [0.085, 0.05],
        [0, 0.05],
      ],
      18,
      { plain: true },
    );
  });
}
