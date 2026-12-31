import type { Random } from '../../random.ts';
import { orb, rope } from '../../street/craft.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { enamel, matt, toned, turned } from './kitchen-things.ts';
import { chip, LANCE, ROUND, shade, SPOON, stalk } from './seeds-plants.ts';

/** Plants for the two herb rooms: dry ones in bundles, and those that still grow. */

export type Dry =
  | 'lavender'
  | 'mint'
  | 'balm'
  | 'sage'
  | 'yarrow'
  | 'meadowsweet'
  | 'nettle'
  | 'rose'
  | 'marigold';

/** What somebody sees first of each plant when it is dry. */
const STEMS: Record<Dry, Vec3> = {
  lavender: [0.36, 0.4, 0.24],
  mint: [0.3, 0.3, 0.16],
  balm: [0.42, 0.46, 0.2],
  sage: [0.44, 0.44, 0.34],
  yarrow: [0.42, 0.4, 0.2],
  meadowsweet: [0.44, 0.28, 0.16],
  nettle: [0.24, 0.3, 0.14],
  rose: [0.3, 0.32, 0.14],
  marigold: [0.36, 0.38, 0.16],
};
const HEADS: Record<Dry, readonly Vec3[]> = {
  lavender: [
    [0.38, 0.24, 0.66],
    [0.46, 0.3, 0.72],
    [0.3, 0.2, 0.56],
  ],
  mint: [
    [0.2, 0.36, 0.17],
    [0.26, 0.42, 0.2],
    [0.16, 0.3, 0.15],
  ],
  balm: [
    [0.42, 0.54, 0.18],
    [0.5, 0.6, 0.24],
  ],
  sage: [
    [0.46, 0.54, 0.42],
    [0.54, 0.6, 0.48],
  ],
  yarrow: [
    [0.88, 0.7, 0.16],
    [0.9, 0.8, 0.44],
  ],
  meadowsweet: [
    [0.92, 0.86, 0.66],
    [0.86, 0.78, 0.56],
  ],
  nettle: [
    [0.18, 0.28, 0.13],
    [0.22, 0.32, 0.12],
  ],
  rose: [
    [0.62, 0.13, 0.2],
    [0.72, 0.28, 0.34],
  ],
  marigold: [
    [0.92, 0.46, 0.06],
    [0.94, 0.6, 0.12],
  ],
};

/** Colour of a plant, for petals on trays and what lies in jars. */
export const hueOf = (kind: Dry, k = 0): Vec3 => HEADS[kind][k % HEADS[kind].length]!;

/**
 * A bundle that hangs head down from the origin. The stems are one cone that gets wider, and only
 * the heads and leaves around it are drawn one by one: there are more than a hundred in a room.
 */
export function bunch(d: Draft, rng: Random, kind: Dry, long: number, ribbon?: Vec3): void {
  const w = long * rng.range(0.17, 0.22);
  const tie = 0.07;
  const twist = rng.next() * TAU;
  d.use('plaster', toned(STEMS[kind], rng.range(0.85, 1.15)), 0.2, 0.3);
  const heads = kind === 'mint' || kind === 'balm' || kind === 'sage' || kind === 'nettle';
  const end = heads ? long * 0.86 : kind === 'lavender' ? long * 0.62 : long * 0.84;
  turned(
    d,
    [0, 0, 0],
    [
      [w * (heads ? 0.3 : kind === 'lavender' ? 0.62 : 0.86), -end],
      [0.012, -tie],
      [0.026, 0],
      [0, 0.004],
    ],
    6,
  );
  if (ribbon) d.use('fabric', ribbon, 0.1, 0.05);
  else rope(d);
  turned(
    d,
    [0, -tie, 0],
    [
      [0.0165, -0.013],
      [0.0165, 0.013],
    ],
    6,
  );
  const around = (k: number, count: number, spread: number): readonly [number, number, number] => {
    const a = twist + k * 2.4;
    const q = Math.sqrt((k + 0.5) / count) * spread;
    return [Math.cos(a) * q, Math.sin(a) * q, a];
  };
  const hue = (): Vec3 => toned(rng.pick(HEADS[kind]), rng.range(0.82, 1.16));

  if (kind === 'lavender') {
    const count = 11;
    for (let k = 0; k < count; k++) {
      const [x, z] = around(k, count, w);
      const low = -long * rng.range(0.88, 1.02);
      const high = -long * rng.range(0.5, 0.6);
      matt(d, hue());
      d.tube(
        [
          [x * 0.62, high, z * 0.62],
          [x * 0.86, (low + high) / 2 - 0.01, z * 0.86],
          [x, low, z],
        ],
        (t) => (t === 0 ? 0.006 : t === 1 ? 0.002 : 0.0145),
        3,
      );
    }
    return;
  }
  if (heads) {
    const count = 18;
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const a = twist + k * 2.4;
      const r = w * (0.16 + 0.34 * t);
      chip(d, hue(), {
        at: [Math.cos(a) * r, -long * (0.24 + 0.7 * t), Math.sin(a) * r],
        angle: a + rng.range(-0.4, 0.4),
        long: long * (kind === 'sage' ? 0.3 : 0.27) * (1.1 - 0.4 * t),
        wide: long * (kind === 'sage' ? 0.1 : 0.15),
        lift: -rng.range(0.55, 1.1),
        cut: kind === 'sage' ? LANCE : ROUND,
      });
    }
    return;
  }
  // The heads stand close together on the end of the cone, like a dome that hangs upside down.
  const count = kind === 'meadowsweet' ? 11 : 9;
  for (let k = 0; k < count; k++) {
    const [x, z] = around(k, count, w * 1.08);
    const q = Math.hypot(x, z) / w;
    const y = -long * (0.93 - 0.16 * q * q) * rng.range(0.94, 1.04);
    matt(d, hue());
    orb(d, x, y, z, w * (kind === 'rose' ? 0.32 : 0.38) * rng.range(0.85, 1.12), {
      tall: kind === 'yarrow' ? 0.42 : kind === 'meadowsweet' ? 1.15 : 0.85,
      sides: 5,
      rows: 3,
    });
  }
  for (let k = 0; k < 6; k++) {
    const a = twist + k * 2.4;
    chip(d, toned(STEMS[kind], rng.range(1, 1.5)), {
      at: [Math.cos(a) * w * 0.4, -long * rng.range(0.4, 0.62), Math.sin(a) * w * 0.4],
      angle: a,
      long: long * 0.24,
      wide: long * 0.09,
      lift: -rng.range(0.6, 1.1),
    });
  }
}

/** Lavender that grows: a grey cushion with spikes above it. */
export function lavenderBush(d: Draft, rng: Random, size: number, spikes = 22): void {
  for (let k = 0; k < 15; k++) {
    const a = k * 2.4;
    chip(d, shade(rng, [0.4, 0.5, 0.36], 0.15), {
      at: [Math.cos(a) * size * 0.08, 0, Math.sin(a) * size * 0.08],
      angle: a,
      long: size * 0.5,
      wide: size * 0.07,
      lift: rng.range(0.7, 1.4),
      bend: 0.4,
    });
  }
  for (let k = 0; k < spikes; k++) {
    const a = k * 2.4 + 0.4;
    const q = Math.sqrt((k + 0.5) / spikes) * size * 0.42;
    const tall = size * rng.range(0.82, 1.05) * (1 - 0.25 * (q / size));
    const [c, s] = [Math.cos(a) * q, Math.sin(a) * q];
    stalk(
      d,
      [
        [c * 0.25, 0, s * 0.25],
        [c, tall * 0.76, s],
      ],
      0.0018,
      [0.42, 0.52, 0.32],
    );
    matt(d, shade(rng, [0.4, 0.24, 0.72], 0.14));
    d.tube(
      [
        [c * 0.98, tall * 0.74, s * 0.98],
        [c * 1.03, tall * 0.87, s * 1.03],
        [c * 1.07, tall, s * 1.07],
      ],
      (t) => (t === 0 ? 0.004 : t === 1 ? 0.0015 : 0.0095) * (size / 0.4),
      4,
    );
  }
}

/** Mint and its cousins: stems with pairs of leaves, and round flowers if it stands in water. */
export function mint(
  d: Draft,
  rng: Random,
  size: number,
  tint: Vec3,
  stems = 7,
  flower?: Vec3,
): void {
  for (let k = 0; k < stems; k++) {
    const a = k * 2.4 + rng.range(-0.3, 0.3);
    const q = Math.sqrt((k + 0.3) / stems) * size * 0.38;
    const tall = size * rng.range(0.7, 1.02);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const on = (t: number): Vec3 => [c * q * (0.4 + 0.6 * t), tall * t, s * q * (0.4 + 0.6 * t)];
    stalk(d, [on(0), on(1)], 0.0026, [0.36, 0.26, 0.2]);
    for (let i = 1; i <= 4; i++)
      for (const way of [0, Math.PI])
        chip(d, shade(rng, toned(tint, 0.72 + i * 0.1), 0.12), {
          at: on(0.2 + i * 0.185),
          angle: a + i * 1.57 + way,
          long: size * (i === 4 ? 0.15 : 0.24),
          wide: size * (i === 4 ? 0.09 : 0.14),
          lift: i === 4 ? 0.8 : 0.25,
          cut: ROUND,
        });
    if (flower && k % 2 === 0) {
      matt(d, shade(rng, flower, 0.1));
      orb(d, ...on(1.03), size * 0.045, { sides: 6, rows: 4 });
    }
  }
}

/** Flat plates of small flowers on straight stems, above leaves like feathers. */
export function yarrow(d: Draft, rng: Random, size: number, tint: Vec3, stems = 7): void {
  for (let k = 0; k < stems; k++) {
    const a = k * 2.4;
    const q = Math.sqrt((k + 0.4) / stems) * size * 0.4;
    const tall = size * rng.range(0.72, 1);
    const top: Vec3 = [Math.cos(a) * q, tall, Math.sin(a) * q];
    stalk(d, [[top[0] * 0.3, 0, top[2] * 0.3], top], 0.0026, [0.42, 0.52, 0.3]);
    matt(d, shade(rng, tint, 0.08));
    for (let i = 0; i < 6; i++) {
      const b = (i / 5) * TAU;
      const r = i === 5 ? 0 : size * 0.075;
      orb(
        d,
        top[0] + Math.cos(b) * r,
        tall + (i === 5 ? 0.008 : 0),
        top[2] + Math.sin(b) * r,
        size * 0.044,
        {
          tall: 0.4,
          sides: 5,
          rows: 3,
        },
      );
    }
    for (let i = 0; i < 4; i++)
      chip(d, shade(rng, [0.32, 0.46, 0.26], 0.14), {
        at: [top[0] * 0.5, tall * (0.12 + i * 0.16), top[2] * 0.5],
        angle: a + i * 2.1,
        long: size * 0.3,
        wide: size * 0.06,
        lift: 0.6,
      });
  }
}

/** Meadowsweet: red stems and clouds of cream that smell of honey and almonds. */
export function meadowsweet(d: Draft, rng: Random, size: number, stems = 6, spread = 0.34): void {
  for (let k = 0; k < stems; k++) {
    const a = k * 2.4 + rng.range(-0.2, 0.2);
    const q = Math.sqrt((k + 0.4) / stems) * size * spread;
    const tall = size * rng.range(0.78, 1.02);
    const [c, s] = [Math.cos(a) * q, Math.sin(a) * q];
    const on = (t: number): Vec3 => [c * t ** 1.4, tall * t, s * t ** 1.4];
    stalk(d, [on(0), on(0.5), on(0.95)], 0.0034, [0.46, 0.24, 0.16]);
    for (let i = 0; i < 9; i++) {
      const b = i * 2.4 + k;
      const r = size * 0.075 * Math.sqrt((i + 0.4) / 9);
      const lift = i % 3;
      matt(d, shade(rng, [0.95, 0.91, 0.74], 0.07));
      const [x, y, z] = on(0.95);
      orb(
        d,
        x + Math.cos(b) * r,
        y + size * (0.012 + 0.028 * lift),
        z + Math.sin(b) * r,
        size * 0.028,
        {
          tall: 0.9,
          sides: 5,
          rows: 3,
        },
      );
    }
    for (let i = 0; i < 5; i++)
      chip(d, shade(rng, [0.2, 0.36, 0.15], 0.14), {
        at: on(0.25 + i * 0.13),
        angle: a + i * 2.5,
        long: size * 0.2,
        wide: size * 0.09,
        lift: 0.35,
        cut: ROUND,
      });
  }
}

/** Yellow iris at the edge of the water. */
export function iris(d: Draft, rng: Random, size: number): void {
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    chip(d, shade(rng, [0.24, 0.44, 0.2], 0.12), {
      at: [Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03],
      angle: a,
      long: size * rng.range(0.7, 1),
      wide: size * 0.055,
      lift: rng.range(1.15, 1.45),
      bend: 0.35,
      cut: SPOON,
    });
  }
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + 0.6;
    const top: Vec3 = [
      Math.cos(a) * size * 0.1,
      size * (0.86 + k * 0.06),
      Math.sin(a) * size * 0.1,
    ];
    stalk(d, [[0, 0, 0], top], 0.004, [0.3, 0.48, 0.22]);
    for (let i = 0; i < 6; i++)
      chip(d, shade(rng, [0.95, 0.74, 0.08], 0.06), {
        at: top,
        angle: a + (i / 6) * TAU,
        long: size * (i % 2 ? 0.07 : 0.12),
        wide: size * 0.065,
        lift: i % 2 ? 1.2 : 0.3,
        bend: i % 2 ? 0.2 : 1.8,
        cut: SPOON,
      });
  }
}

/** What grows between the stones, with its roots: dandelion, and others that nobody planted. */
export function weed(d: Draft, rng: Random, size: number): void {
  const flowers = rng.int(1, 3);
  for (let k = 0; k < 8; k++)
    chip(d, shade(rng, [0.26, 0.46, 0.14], 0.16), {
      at: [0, 0, 0],
      angle: k * 0.8 + rng.range(-0.2, 0.2),
      long: size * rng.range(0.6, 0.9),
      wide: size * 0.17,
      lift: rng.range(0.2, 0.8),
      cut: SPOON,
    });
  for (let k = 0; k < flowers; k++) {
    const a = k * 2.4 + rng.next();
    const top: Vec3 = [
      Math.cos(a) * size * 0.2,
      size * rng.range(0.7, 1),
      Math.sin(a) * size * 0.2,
    ];
    stalk(
      d,
      curve([[0, 0, 0], [top[0] * 0.3, top[1] * 0.6, top[2] * 0.3], top], 3),
      0.0024,
      [0.5, 0.6, 0.3],
    );
    matt(d, [0.96, 0.76, 0.06]);
    orb(d, ...top, size * 0.11, { tall: 0.5, sides: 8, rows: 3 });
  }
}

/** Petals and leaves in a thin layer: a low hill with specks in the colours of the plant. */
export function strewn(
  d: Draft,
  rng: Random,
  kind: Dry,
  [x, y, z]: Vec3,
  hx: number,
  hz: number,
  specks = 16,
): void {
  const [n, m] = [6, 4];
  const bump = (i: number, j: number): number =>
    i === 0 || j === 0 || i === n || j === m ? 0 : 0.006 + 0.007 * ((i * 7 + j * 5) % 3);
  matt(d, toned(hueOf(kind), 0.85));
  d.grid(
    n,
    m,
    false,
    (i, j, p) =>
      p.set([x + (j / m - 0.5) * 2 * hx, y + bump(i, j), z + (i / n - 0.5) * 2 * hz, 0.5, 1.5]),
    (i, j) => toned(hueOf(kind, i + j), 0.8 + 0.1 * ((i * 3 + j) % 4)),
  );
  for (let k = 0; k < specks; k++) {
    const [a, b] = [rng.range(-0.9, 0.9) * hx, rng.range(-0.9, 0.9) * hz];
    chip(d, toned(hueOf(kind, k), rng.range(0.9, 1.25)), {
      at: [x + a, y + 0.012, z + b],
      angle: rng.next() * TAU,
      long: kind === 'lavender' ? 0.022 : 0.034,
      wide: kind === 'lavender' ? 0.009 : 0.02,
      lift: rng.range(0.05, 0.4),
      cut: ROUND,
    });
  }
}

/** A plant that was pressed flat between paper, on a plane that `at` describes. */
export function pressed(
  d: Draft,
  rng: Random,
  at: (u: number, v: number) => Vec3,
  size: number,
  kind: number,
): void {
  const stem = (points: readonly (readonly [number, number])[], half: number, tint: Vec3): void => {
    matt(d, tint);
    for (let k = 1; k < points.length; k++) {
      const [[a, b], [c, e]] = [points[k - 1]!, points[k]!];
      const l = Math.hypot(c - a, e - b) || 1;
      const [nx, ny] = [(-(e - b) / l) * half, ((c - a) / l) * half];
      d.quad(at(a - nx, b - ny), at(c - nx, e - ny), at(c + nx, e + ny), at(a + nx, b + ny));
    }
  };
  const blade = (
    u: number,
    v: number,
    angle: number,
    long: number,
    wide: number,
    tint: Vec3,
  ): void => {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const p = (t: number, w: number): Vec3 =>
      at(u + c * t * long - s * w * wide, v + s * t * long + c * w * wide);
    matt(d, toned(tint, rng.range(0.85, 1.15)));
    d.quad(p(0, 0), p(0.42, -0.5), p(1, 0), p(0.42, 0.5));
  };
  const green: Vec3 = [
    [0.3, 0.4, 0.2],
    [0.36, 0.42, 0.18],
    [0.24, 0.36, 0.24],
    [0.42, 0.44, 0.24],
  ][kind % 4] as unknown as Vec3;
  const flower: Vec3 = [
    [0.42, 0.28, 0.62],
    [0.88, 0.66, 0.16],
    [0.86, 0.78, 0.6],
    [0.7, 0.24, 0.26],
  ][(kind * 3 + 1) % 4] as unknown as Vec3;
  const s = size;
  const lean = rng.range(-0.12, 0.12);
  const on = (t: number): readonly [number, number] => [
    lean * s * t * t * 2,
    (-0.42 + 0.86 * t) * s,
  ];
  stem([on(0), on(0.35), on(0.7), on(1)], 0.008 * s, toned(green, 0.8));
  const pairs = 4 + (kind % 3);
  for (let k = 0; k < pairs; k++) {
    const t = 0.12 + (k / pairs) * 0.68;
    const [u, v] = on(t);
    const long = s * (0.34 - 0.2 * t) * (kind % 2 ? 1 : 1.25);
    for (const way of [-1, 1])
      blade(
        u,
        v,
        Math.PI / 2 - way * (0.75 + 0.2 * (kind % 3)),
        long,
        long * (kind % 2 ? 0.5 : 0.24),
        green,
      );
  }
  if (kind % 4 === 3) {
    for (let k = 0; k < 3; k++)
      blade(...on(0.86 + k * 0.06), Math.PI / 2 + (k - 1) * 0.8, s * 0.14, s * 0.08, green);
    return;
  }
  const [u, v] = on(1);
  const petals = 5 + (kind % 3);
  for (let k = 0; k < petals; k++)
    blade(u, v, (k / petals) * TAU + lean, s * 0.12, s * 0.07, flower);
  enamel(d, toned(flower, 0.6));
  const r = s * 0.022;
  d.quad(at(u - r, v - r), at(u + r, v - r), at(u + r, v + r), at(u - r, v + r), 0.5, 1.5);
}
