import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import {
  basket,
  chalk,
  cross,
  fine,
  orb,
  piece,
  plank,
  rope,
  slab,
  slate,
  steel,
  strokes,
} from './craft.ts';
import { grow } from './green.ts';
import { brass } from './kinds.ts';
import { curve, lathe, TAU, type Profile } from './shapes.ts';

/** Small things that people sell, eat, read and use. All of them are for the closest look only. */

export type Place = (a: number, up: number, b: number) => Vec3;

/** Open box of slats. `at` places it, so that it can lean towards the customer. */
export function crate(d: Draft, at: Place, hx: number, hz: number, tall: number, tone = 1): void {
  // Dark lining, which also stands for the whole crate from afar
  d.use('beam', [0.5 * tone, 0.38 * tone, 0.26 * tone], 0.35, (tone * 7.3) % 1, 0.75);
  const [ix, iz] = [hx - 0.009, hz - 0.009];
  const top = tall - 0.012;
  d.quad(at(ix, 0.012, -iz), at(-ix, 0.012, -iz), at(-ix, 0.012, iz), at(ix, 0.012, iz));
  for (const [a, b] of [
    [at(ix, 0, iz), at(ix, 0, -iz)],
    [at(-ix, 0, -iz), at(-ix, 0, iz)],
    [at(ix, 0, -iz), at(-ix, 0, -iz)],
    [at(-ix, 0, iz), at(ix, 0, iz)],
  ] as const) {
    const up = at(0, top, 0).map((v, i) => v - at(0, 0, 0)[i]!) as unknown as Vec3;
    const [e, f]: [Vec3, Vec3] = [
      [a[0] + up[0], a[1] + up[1], a[2] + up[2]],
      [b[0] + up[0], b[1] + up[1], b[2] + up[2]],
    ];
    d.quad(a, b, f, e);
    // The inside lies a little farther in than the outside.
    const m = at(0, 0, 0);
    const into = ([px, py, pz]: Vec3): Vec3 => [
      px + (m[0] - px) * 0.012,
      py,
      pz + (m[2] - pz) * 0.012,
    ];
    fine(d, () => d.quad(into(b), into(a), into(e), into(f)));
  }
  fine(d, () => slats(d, at, hx, hz, tall, tone));
}

function slats(d: Draft, at: Place, hx: number, hz: number, tall: number, tone: number): void {
  d.use('beam', [0.98 * tone, 0.76 * tone, 0.52 * tone], 0.35, (tone * 7.3) % 1);
  const t = 0.012;
  const rows = tall > 0.25 ? 3 : 2;
  const pitch = tall / rows;
  const way = (p: Vec3, q: Vec3): Vec3 => [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const out = way(at(0, 0, 0), at(1, 0, 0));
  const side = way(at(0, 0, 0), at(0, 0, 1));
  for (let k = 0; k < rows; k++) {
    const y = pitch * (k + 0.5);
    const look = { bevel: 0, shift: k * 0.7 + tone };
    for (const s of [-1, 1]) {
      plank(d, at(s * hx, y, -hz), at(s * hx, y, hz), pitch - 0.014, t, out, look);
      plank(d, at(-hx, y, s * hz), at(hx, y, s * hz), pitch - 0.014, t, side, look);
    }
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      plank(
        d,
        at(a * (hx - 0.018), 0.002, b * (hz - 0.018)),
        at(a * (hx - 0.018), tall + 0.012, b * (hz - 0.018)),
        0.026,
        0.026,
        out,
        { bevel: 0 },
      );
  d.quad(at(hx, 0.003, hz), at(-hx, 0.003, hz), at(-hx, 0.003, -hz), at(hx, 0.003, -hz));
}

interface Fruit {
  r: number;
  tints: readonly Vec3[];
  tall?: number;
  dent?: number;
  shape?: (t: number) => number;
  stem?: Vec3;
}

const GREEN: Vec3 = [0.2, 0.36, 0.1];
const FRUIT: readonly Fruit[] = [
  // Apples, red with a yellow cheek
  {
    r: 0.043,
    dent: 0.32,
    tints: [
      [0.72, 0.09, 0.06],
      [0.8, 0.2, 0.08],
      [0.78, 0.42, 0.12],
    ],
    stem: [0.2, 0.12, 0.06],
  },
  // Oranges
  {
    r: 0.044,
    dent: 0.08,
    tints: [
      [0.92, 0.36, 0.04],
      [0.95, 0.44, 0.06],
    ],
    stem: GREEN,
  },
  // Lemons
  {
    r: 0.036,
    tall: 1.3,
    tints: [
      [0.93, 0.72, 0.1],
      [0.9, 0.78, 0.2],
    ],
  },
  // Pears
  {
    r: 0.042,
    tall: 1.35,
    shape: (t) => 1.08 - 0.62 * t * t,
    tints: [
      [0.55, 0.6, 0.14],
      [0.68, 0.62, 0.18],
    ],
    stem: [0.2, 0.12, 0.06],
  },
  // Tomatoes
  {
    r: 0.038,
    tall: 0.82,
    dent: 0.12,
    tints: [
      [0.84, 0.1, 0.05],
      [0.88, 0.2, 0.06],
    ],
    stem: GREEN,
  },
  // Plums
  {
    r: 0.031,
    tall: 1.15,
    tints: [
      [0.2, 0.07, 0.24],
      [0.3, 0.1, 0.26],
    ],
  },
];

/** Small signs in chalk: a leaf, a sun, a heart and a drop. */
const CARDS: readonly (readonly (readonly (readonly [number, number])[])[])[] = [
  [
    [
      [-0.018, -0.012],
      [-0.012, 0.006],
      [0.004, 0.014],
      [0.02, 0.013],
      [0.014, -0.004],
      [0, -0.012],
      [-0.018, -0.012],
      [0.008, 0.004],
    ],
  ],
  [
    Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * TAU;
      return [Math.cos(a) * 0.007, Math.sin(a) * 0.007] as const;
    }),
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * TAU + 0.3;
      return [0.0105, 0.017].map((r) => [Math.cos(a) * r, Math.sin(a) * r] as const);
    }),
  ],
  [
    [
      [0, -0.015],
      [-0.016, 0.002],
      [-0.014, 0.012],
      [-0.006, 0.013],
      [0, 0.006],
      [0.006, 0.013],
      [0.014, 0.012],
      [0.016, 0.002],
      [0, -0.015],
    ],
  ],
  [
    [
      [0, 0.017],
      [-0.01, -0.001],
      [-0.008, -0.011],
      [0, -0.015],
      [0.008, -0.011],
      [0.01, -0.001],
      [0, 0.017],
    ],
  ],
];

/** Card on a stick. Nobody asks for a price here. */
const tag = (d: Draft, place: Vec3): void => fine(d, () => writeTag(d, place));

function writeTag(d: Draft, [x, y, z]: Vec3): void {
  d.use('beam', [0.9, 0.7, 0.5], 0.2, 0.2);
  slab(d, x - 0.004, y - 0.05, z, 0.002, y + 0.06, 0.003, 0, { bevel: 0 });
  slate(d);
  piece(d, [x, y + 0.07, z], [0, 0, 1], [-0.34, 0.94, 0], [0.038, 0.025, 0.002], { bevel: 0 });
  chalk(d);
  // The card leans back, and so does the writing.
  strokes(
    d,
    { o: [x + 0.004, y + 0.0705, z], right: [0, 0, -1], up: [-0.34, 0.94, 0] },
    CARDS[Math.floor(Math.abs(x * 13.1 + z * 7.7)) % CARDS.length]!,
    0.0022,
  );
}

export const fruitCrate = (d: Draft, rng: Random, at: Place, hx: number, hz: number): void => {
  const pick = rng.int(0, FRUIT.length - 1);
  const deep = FRUIT[pick]!.tints[0]!;
  // What lies below hardly gets any light.
  d.use('ceramic', [deep[0] * 0.4, deep[1] * 0.4, deep[2] * 0.4], 0, 0.3, 0.4);
  d.quad(at(hx, 0.095, -hz), at(-hx, 0.095, -hz), at(-hx, 0.095, hz), at(hx, 0.095, hz));
  fine(d, () => heapFruit(d, rng, FRUIT[pick]!, at, hx, hz));
};

function heapFruit(
  d: Draft,
  rng: Random,
  { r, tints, stem, ...look }: Fruit,
  at: Place,
  hx: number,
  hz: number,
): void {
  const nx = Math.round((hx * 2) / (r * 2.05));
  const nz = Math.round((hz * 2) / (r * 1.95));
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const a = -hx + ((i + 0.5 + (k % 2 ? 0.2 : -0.2)) * hx * 2) / nx;
      const b = -hz + ((k + 0.5) * hz * 2) / nz;
      // The heap is higher in the middle.
      const heap = 0.05 * (1 - (a / hx) ** 2) * (1 - (b / hz) ** 2);
      const [x, y, z] = at(
        a + rng.range(-0.006, 0.006),
        0.112 + heap + rng.range(-0.006, 0.01),
        b + rng.range(-0.006, 0.006),
      );
      const tone = rng.range(0.82, 1.12);
      const tint = rng.pick(tints);
      d.use('ceramic', [tint[0] * tone, tint[1] * tone, tint[2] * tone], 0.05, rng.next());
      const size = r * rng.range(0.92, 1.06);
      orb(d, x, y, z, size, { sides: 6, ...look });
      if (!stem || rng.chance(0.35)) continue;
      d.use('plaster', stem, 0.1, 0.3);
      const high = y + size * (look.tall ?? 1) * (1 - (look.dent ?? 0));
      d.tube(
        [
          [x, high - 0.004, z],
          [x + 0.005, high + 0.016, z + 0.003],
        ],
        0.0028,
        3,
      );
    }
}

/** Carrots lie in bunches, with their leaves to the back. */
const carrotCrate = (d: Draft, rng: Random, at: Place, hx: number, hz: number): void => {
  // As orange as the carrots, because only this is left of them from afar
  d.use('plaster', [0.5, 0.17, 0.03], 0, 0.3, 0.5);
  d.quad(at(hx, 0.08, -hz), at(-hx, 0.08, -hz), at(-hx, 0.08, hz), at(hx, 0.08, hz));
  for (let k = 0; k < 15; k++) {
    const b = -hz + 0.03 + ((k + 0.5) / 15) * (hz * 2 - 0.06);
    const high = 0.1 + (k % 3) * 0.022;
    const tone = rng.range(0.85, 1.1);
    d.use('plaster', [0.92 * tone, 0.3 * tone, 0.05 * tone], 0.05, rng.next());
    const tip = at(hx - 0.03 - rng.range(0, 0.03), high, b + rng.range(-0.02, 0.02));
    const root = at(-hx * 0.35, high + 0.012, b);
    fine(d, () => d.tube([tip, root], (t) => 0.005 + 0.016 * t ** 0.5, 5));
  }
  for (const b of [-0.6, 0, 0.6]) grow(d, rng, 'fern', ...at(-hx * 0.65, 0.08, b * hz), 0.13, 0.9);
};

const leafCrate = (d: Draft, rng: Random, at: Place, hx: number, hz: number): void => {
  d.use('planter', [0.6, 0.66, 0.4], 0.3, 0.3, 0.6);
  d.quad(at(hx, 0.09, -hz), at(-hx, 0.09, -hz), at(-hx, 0.09, hz), at(hx, 0.09, hz));
  const kind = rng.chance(0.5) ? 'lettuce' : 'fern';
  for (const a of [-0.5, 0.5])
    for (const b of [-0.62, 0, 0.62])
      grow(d, rng, kind, ...at(a * hx, 0.08, b * hz), kind === 'fern' ? 0.17 : 0.14, 1.1);
};

/** Pumpkins with their ribs. */
const pumpkinCrate = (d: Draft, rng: Random, at: Place, hx: number, hz: number): void => {
  d.use('timber', [0.5, 0.38, 0.22], 0.3, 0.3, 0.5);
  d.quad(at(hx, 0.06, -hz), at(-hx, 0.06, -hz), at(-hx, 0.06, hz), at(hx, 0.06, hz));
  for (const [a, b] of [
    [0.45, -0.55],
    [0.45, 0.5],
    [-0.45, -0.5],
    [-0.4, 0.55],
  ] as const) {
    const [x, y, z] = at(a * hx, 0.13, b * hz);
    const r = rng.range(0.085, 0.105);
    d.use('plaster', rng.chance(0.7) ? [0.85, 0.32, 0.05] : [0.34, 0.42, 0.2], 0.1, rng.next());
    orb(d, x, y, z, r * 0.8, { tall: 0.6, sides: 6, rows: 3 });
    fine(d, () =>
      lathe(
        d,
        x,
        z,
        Array.from({ length: 7 }, (_, j) => {
          const t = j / 6;
          return [Math.sin(Math.PI * (0.04 + t * 0.92)) ** 0.7 * r, y - r * 0.6 + t * r * 1.2];
        }),
        16,
        { plain: true, shape: (angle) => 1 + 0.07 * Math.cos(angle * 8) },
      ),
    );
    d.use('plaster', [0.36, 0.34, 0.14], 0.2, 0.3);
    d.tube(
      [
        [x, y + r * 0.45, z],
        [x + 0.008, y + r * 0.8, z + 0.01],
      ],
      (t) => 0.013 - 0.005 * t,
      4,
    );
  }
};

/** Fruit and vegetables in crates that lean towards the customer. */
export function greengrocer(d: Draft, rng: Random): void {
  const place =
    (x: number, y: number, z: number, lean: number): Place =>
    (a, up, b) => [x + a + up * lean * 0.5, y + up + (0.2 - a) * lean, z + b];
  const spots = [
    [0.7, 0.915, -0.93, 0.3],
    [0.74, 0.915, -0.31, 0.3],
    [0.74, 0.915, 0.31, 0.3],
    [0.7, 0.915, 0.93, 0.3],
    [0.3, 1.06, -0.62, 0.34],
    [0.3, 1.06, 0.62, 0.34],
  ] as const;
  // Blocks lift the row at the back.
  d.use('beam', [0.8, 0.62, 0.44], 0.3, 0.4);
  for (const z of [-0.62, 0.62]) slab(d, 0.26, 0.91, z, 0.12, 1.1, 0.2, 0, { bevel: 0 });
  for (const [k, [x, y, z, lean]] of spots.entries()) {
    const at = place(x, y, z, lean);
    const [hx, hz] = [0.2, 0.285];
    crate(d, at, hx, hz, 0.13, rng.range(0.82, 1.08));
    const [ix, iz] = [hx - 0.014, hz - 0.014];
    const kind = (k * 3 + rng.int(0, 1)) % 6;
    if (kind === 1) carrotCrate(d, rng, at, ix, iz);
    else if (kind === 2) leafCrate(d, rng, at, ix, iz);
    else if (kind === 4 && rng.chance(0.6)) pumpkinCrate(d, rng, at, ix, iz);
    else fruitCrate(d, rng, at, ix, iz);
    tag(d, at(hx - 0.03, 0.15, rng.range(-0.1, 0.1)));
  }
  fine(d, () => scale(d, 0.34, 0.912, 0));
}

/** Pair of scales with brass pans. */
function scale(d: Draft, x: number, y: number, z: number): void {
  brass(d);
  lathe(
    d,
    x,
    z,
    [
      [0.075, y],
      [0.075, y + 0.012],
      [0.05, y + 0.025],
      [0.012, y + 0.05],
      [0.009, y + 0.3],
      [0.016, y + 0.315],
      [0, y + 0.33],
    ],
    12,
  );
  const tilt = 0.012;
  d.tube(
    [
      [x, y + 0.295 - tilt, z - 0.17],
      [x, y + 0.305, z],
      [x, y + 0.295 + tilt, z + 0.17],
    ],
    0.006,
    5,
  );
  for (const side of [-1, 1]) {
    const top = y + 0.295 + tilt * side;
    const low = top - 0.17;
    lathe(
      d,
      x,
      z + side * 0.17,
      [
        [0.004, low - 0.018],
        [0.05, low - 0.01],
        [0.078, low + 0.006],
        [0.072, low + 0.006],
        [0.045, low - 0.006],
        [0, low - 0.012],
      ],
      12,
    );
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.5;
      d.tube(
        [
          [x + Math.cos(a) * 0.074, low + 0.006, z + side * 0.17 + Math.sin(a) * 0.074],
          [x, top, z + side * 0.17],
        ],
        0.0018,
        3,
      );
    }
  }
}

const CRUST: Vec3 = [0.6, 0.3, 0.11];
const CRUMB: Vec3 = [0.92, 0.7, 0.42];

/** Loaf with cuts that opened in the oven. */
export function loaf(
  d: Draft,
  [x, y, z]: Vec3,
  angle: number,
  long: number,
  wide: number,
  high: number,
  cuts: number,
  tone = 1,
): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const rows = Math.max(6, cuts * 2 + 2);
  const n = 6;
  d.use('plaster', CRUST, 0.05, 0.3);
  d.grid(
    n,
    rows,
    false,
    (i, j, p) => {
      const t = j / rows;
      const body = Math.max(0, Math.sin(Math.PI * (0.02 + 0.96 * t))) ** 0.45;
      const a = (1 - i / n) * Math.PI;
      // Every second row is an open cut.
      const swell = j % 2 && j < rows ? 1.05 : 1;
      const side = Math.cos(a) * (wide / 2) * body * swell;
      const along = (t - 0.5) * long;
      p[0] = x + c * along - s * side;
      p[1] = y + Math.sin(a) ** 0.8 * high * body * swell;
      p[2] = z + s * along + c * side;
      p[3] = 0.4 + along;
      p[4] = 0.4 + i * 0.02;
    },
    (i, j) => {
      const open = cuts > 0 && j % 2 === 1 && i > 1 && i < n - 1;
      const from = open ? CRUMB : CRUST;
      const shade = open ? 1 : tone * (i === 0 || i === n ? 0.75 : 1);
      return [from[0] * shade, from[1] * shade, from[2] * shade];
    },
  );
}

/** Bread on boards and in a basket. */
export function bakery(d: Draft, rng: Random): void {
  // Boards of oiled wood
  for (const [x, z, hz] of [
    [0.62, -0.62, 0.5],
    [0.62, 0.56, 0.4],
  ] as const) {
    d.use('beam', [0.86, 0.6, 0.38], 0.2, 0.2 + z);
    slab(d, x, 0.912, z, 0.2, 0.932, hz, 0, { bevel: 0.006, shift: z });
  }
  for (let k = 0; k < 4; k++)
    loaf(
      d,
      [0.62 + rng.range(-0.01, 0.01), 0.932, -1 + k * 0.25],
      rng.range(-0.1, 0.1),
      0.34,
      0.17,
      0.11,
      3,
      rng.range(0.8, 1.15),
    );
  for (let k = 0; k < 3; k++)
    loaf(
      d,
      [0.62, 1.03, -0.87 + k * 0.25],
      rng.range(-0.12, 0.12),
      0.32,
      0.16,
      0.1,
      3,
      rng.range(0.85, 1.2),
    );
  // Round rolls with seeds
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 6; k++) {
      const tone = rng.range(0.85, 1.25);
      d.use('plaster', [0.7 * tone, 0.4 * tone, 0.16 * tone], 0.05, rng.next());
      orb(d, 0.5 + i * 0.12, 0.955, 0.24 + k * 0.128, 0.058, { tall: 0.62, sides: 8 });
    }
  // Long loaves stand in a basket.
  basket(d, 0.34, 0.912, 0.02, 0.12, 0.155, 0.26);
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9;
    const r = k === 0 ? 0 : 0.085;
    const [x, z] = [0.34 + Math.cos(a) * r, 0.02 + Math.sin(a) * r];
    const tone = rng.range(0.85, 1.15);
    d.use('plaster', [CRUST[0] * tone, CRUST[1] * tone, CRUST[2] * tone], 0.05, rng.next());
    d.tube(
      [
        [x, 0.93, z],
        [x + Math.cos(a) * 0.03, 1.2, z + Math.sin(a) * 0.03],
        [x + Math.cos(a) * 0.05, 1.4 + (k % 3) * 0.03, z + Math.sin(a) * 0.05],
        [x + Math.cos(a) * 0.052, 1.43 + (k % 3) * 0.03, z + Math.sin(a) * 0.052],
      ],
      (t) => (t > 0.99 ? 0.004 : 0.031 - (t > 0.6 ? 0.008 : 0)),
      6,
    );
  }
  // Sweet pastry on a stand
  d.use('ceramic', [0.96, 0.95, 0.9], 0.05, 0.3);
  lathe(
    d,
    0.32,
    0.72,
    [
      [0.08, 0.912],
      [0.075, 0.925],
      [0.018, 0.95],
      [0.018, 1.05],
      [0.15, 1.07],
      [0.16, 1.085],
      [0.145, 1.08],
      [0, 1.076],
    ],
    18,
    { plain: true },
  );
  for (let k = 0; k < 7; k++) {
    const a = (k / 6) * TAU;
    const r = k === 6 ? 0 : 0.095;
    const [x, z] = [0.32 + Math.cos(a) * r, 0.72 + Math.sin(a) * r];
    d.use('plaster', [0.72, 0.42, 0.16], 0.05, 0.4);
    orb(d, x, 1.1, z, 0.038, { tall: 0.6, sides: 7, rows: 3 });
    d.use('ceramic', k % 2 ? [0.7, 0.08, 0.12] : [0.26, 0.16, 0.42], 0, 0.3);
    orb(d, x, 1.124, z, 0.018, { sides: 5, rows: 3 });
  }
  for (const z of [-0.62, 0.56]) tag(d, [0.86, 0.96, z]);
}

/** Flower pot with a thick rim. The glaze ends in a wavy line above the bare clay. */
export function pot(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  tall: number,
  glaze?: Vec3,
): void {
  d.use('plaster', [0.72, 0.36, 0.22], 0.35, 0.3);
  const n = 14;
  lathe(
    d,
    x,
    z,
    [
      [r * 0.66, y],
      [r * 0.9, y + tall * 0.78],
      [r * 1.04, y + tall * 0.8],
      [r * 1.06, y + tall],
      [r * 0.94, y + tall],
      [r * 0.88, y + tall * 0.82],
    ],
    n,
    { plain: true },
  );
  if (glaze) {
    d.use('ceramic', glaze, 0.05, 0.3);
    d.grid(n, 2, true, (i, j, p) => {
      const a = (-(i % n) / n) * TAU;
      const drip = 0.3 + 0.16 * Math.sin(a * 3 + x * 9) + 0.08 * Math.sin(a * 7);
      const t = j / 2;
      const h = drip + (0.78 - drip) * t;
      const q = r * (0.66 + 0.24 * (h / 0.78)) + 0.0035;
      p[0] = x + Math.cos(a) * q;
      p[1] = y + tall * h;
      p[2] = z + Math.sin(a) * q;
      p[3] = 0.55 + a * 0.02;
      p[4] = 1.5 + t * 0.05;
    });
  }
  d.use('planter', [0.5, 0.5, 0.34], 0.4, 0.3, 0.7);
  const top = Array.from({ length: n }, (_, i): Vec3 => {
    const a = (i / n) * TAU;
    return [x + Math.cos(a) * r * 0.9, y + tall * 0.86, z + Math.sin(a) * r * 0.9];
  });
  const mid: Vec3 = [x, y + tall * 0.9, z];
  const first = d.vertex(...mid, 0, 1, 0, x, z);
  for (const p of top) d.vertex(...p, 0, 1, 0, p[0], p[2]);
  for (let i = 0; i < n; i++) d.out.triangle(first, first + 1 + ((i + 1) % n), first + 1 + i);
}

/** Watering can with a rose at its spout. */
export function wateringCan(
  d: Draft,
  x: number,
  y: number,
  z: number,
  angle: number,
  tint: Vec3,
  size = 1,
): void {
  const c = Math.cos(angle) * size;
  const s = Math.sin(angle) * size;
  const at = (a: number, up: number): Vec3 => [x + c * a, y + up * size, z + s * a];
  d.use('ceramic', tint, 0.2, 0.3);
  lathe(
    d,
    x,
    z,
    (
      [
        [0.105, 0],
        [0.11, 0.012],
        [0.1, 0.02],
        [0.1, 0.17],
        [0.106, 0.18],
        [0.085, 0.215],
        [0.05, 0.225],
        [0.045, 0.2],
        [0, 0.17],
      ] as const
    ).map(([r, h]) => [r * size, y + h * size] as const),
    16,
    { plain: true },
  );
  d.tube([at(0.085, 0.05), at(0.17, 0.1), at(0.27, 0.27)], (t) => (0.022 - 0.01 * t) * size, 7);
  d.tube(
    curve([at(-0.095, 0.05), at(-0.19, 0.12), at(-0.15, 0.27), at(-0.02, 0.29), at(0.05, 0.21)], 9),
    0.0085 * size,
    5,
  );
  brass(d);
  d.tube(
    [at(0.262, 0.255), at(0.285, 0.292), at(0.292, 0.303)],
    (t) => (t < 0.2 ? 0.012 : t === 1 ? 0 : 0.034) * size,
    9,
  );
  const [tx, ty, tz] = at(0.2895, 0.3);
  orb(d, tx, ty, tz, 0.029 * size, { tall: 0.35, sides: 8, rows: 3 });
}

/** Underside of a leaf or petal, a hair below the top so that both never share a plane. */
const under = ([x, y, z]: Vec3): Vec3 => [x, y - 0.0006, z];

/** Flowers on stems that fan out of one place. Real plants are too wide for a pot. */
export function blooms(
  d: Draft,
  rng: Random,
  [x, y, z]: Vec3,
  spread: number,
  tall: number,
  tint: Vec3,
  count: number,
): void {
  for (let k = 0; k < count; k++) {
    const a = k * 2.4 + rng.range(-0.3, 0.3);
    const out = Math.sqrt((k + 0.4) / count) * spread;
    const h = tall * rng.range(0.8, 1.05) * (1.1 - 0.3 * (out / spread));
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const foot: Vec3 = [x + c * out * 0.3, y, z + s * out * 0.3];
    const head: Vec3 = [x + c * out, y + h, z + s * out];
    const at = (t: number): Vec3 => [
      foot[0] + (head[0] - foot[0]) * t ** 1.4,
      foot[1] + (head[1] - foot[1]) * t,
      foot[2] + (head[2] - foot[2]) * t ** 1.4,
    ];
    d.use('plaster', [0.2, 0.36, 0.1], 0.1, 0.3);
    d.tube([at(0), at(0.6), at(1)], 0.0028, 3);
    for (const t of [0.35, 0.6]) {
      const b = a + 1.2 + t * 7;
      const [q0, q1, q2]: [Vec3, Vec3, Vec3] = [
        at(t),
        [Math.cos(b), 0.5, Math.sin(b)],
        [-Math.sin(b), 0.1, Math.cos(b)],
      ];
      const leaf = (u: number, v: number): Vec3 => [
        q0[0] + q1[0] * u + q2[0] * v,
        q0[1] + q1[1] * u - Math.abs(v) * 0.4,
        q0[2] + q1[2] * u + q2[2] * v,
      ];
      const size = tall * 0.24;
      const [root, left, tip, right] = [
        leaf(0, 0),
        leaf(size * 0.5, size * 0.2),
        leaf(size, 0),
        leaf(size * 0.5, -size * 0.2),
      ];
      d.quad(root, left, tip, right);
      d.quad(under(root), under(right), under(tip), under(left));
    }
    // Two rings of petals that lean out with the stem
    const petals = 7;
    const size = rng.range(0.021, 0.029);
    const lean = 0.5 * (out / spread);
    const petal = (angle: number, r: number, up: number): Vec3 => [
      head[0] + Math.cos(angle) * r + c * lean * up,
      head[1] + up - Math.cos(angle - a) * r * lean,
      head[2] + Math.sin(angle) * r + s * lean * up,
    ];
    d.use('plaster', tint, 0.05, rng.next());
    for (let q = 0; q < petals; q++) {
      const m = (q / petals) * TAU;
      const [p0, p1, p2, p3] = [
        petal(m, 0.003, 0.002),
        petal(m + 0.4, size * 0.75, 0.009),
        petal(m, size, 0.006),
        petal(m - 0.4, size * 0.75, 0.009),
      ];
      d.quad(p0, p1, p2, p3);
      d.quad(under(p0), under(p3), under(p2), under(p1));
    }
    d.use('plaster', [0.95, 0.62, 0.1], 0.05, 0.3);
    const [ex, ey, ez] = petal(0, 0, 0.005);
    orb(d, ex, ey, ez, size * 0.32, { tall: 0.8, sides: 5, rows: 3 });
  }
}

const PETALS: readonly Vec3[] = [
  [0.95, 0.94, 0.88],
  [0.86, 0.2, 0.14],
  [0.95, 0.62, 0.12],
  [0.62, 0.32, 0.72],
  [0.9, 0.42, 0.52],
];

/** Plants in pots of clay, bunches in buckets and a watering can. */
export function florist(d: Draft, rng: Random, tints: readonly Vec3[]): void {
  const spots = [
    [0.72, -1.02, 0.09],
    [0.42, -0.9, 0.105],
    [0.74, -0.7, 0.085],
    [0.44, -0.5, 0.1],
    [0.76, -0.36, 0.09],
    [0.78, 0.06, 0.085],
    [0.5, 0.26, 0.105],
    [0.76, 0.42, 0.085],
  ] as const;
  for (const [k, [x, z, r]] of spots.entries()) {
    const tall = r * rng.range(1.7, 2.1);
    pot(d, x, 0.912, z, r, tall, rng.chance(0.6) ? rng.pick(tints) : undefined);
    const top = 0.912 + tall * 0.9;
    if (k % 2 === 0) blooms(d, rng, [x, top, z], r * 1.5, 0.2, rng.pick(PETALS), 9);
    else {
      const kind = rng.pick(['lavender', 'hydrangea', 'broom', 'fern'] as const);
      const size = { lavender: 0.27, hydrangea: 0.2, broom: 0.19, fern: 0.22 };
      grow(d, rng, kind, x, top, z, size[kind] * (r / 0.1), 1.05);
    }
    if (k % 3 === 0) tag(d, [x + r * 0.8, 0.912 + tall, z]);
  }
  // Buckets of cut flowers
  for (const [k, z] of [0.72, 0.98].entries())
    for (const [q, x] of [0.4, 0.68].entries()) {
      steel(d);
      lathe(
        d,
        x,
        z,
        [
          [0.07, 0.912],
          [0.095, 1.095],
          [0.101, 1.1],
          [0.095, 1.105],
          [0.088, 1.1],
          [0.08, 1.02],
        ],
        14,
      );
      blooms(d, rng, [x, 1.02, z], 0.15, 0.3, PETALS[(k * 2 + q + rng.int(0, 1)) % 5]!, 14);
    }
  wateringCan(d, 0.42, 0.912, -0.05, 1.2, rng.pick(tints));
}

/** Clay thrown on the wheel: a profile of radii and heights, with one ring of colour. */
function vessel(
  d: Draft,
  [x, y, z]: Vec3,
  profile: Profile,
  body: Vec3,
  size = 1,
  sides = 16,
): void {
  d.use('ceramic', body, 0.1, 0.3);
  lathe(
    d,
    x,
    z,
    profile.map(([r, h]) => [r * size, y + h * size] as const),
    sides,
    { plain: true },
  );
}

const VASE: Profile = [
  [0.045, 0],
  [0.05, 0.01],
  [0.095, 0.11],
  [0.09, 0.19],
  [0.04, 0.27],
  [0.034, 0.31],
  [0.05, 0.345],
  [0.043, 0.345],
  [0.026, 0.31],
  [0.026, 0.25],
];
const JUG: Profile = [
  [0.055, 0],
  [0.06, 0.01],
  [0.085, 0.09],
  [0.07, 0.17],
  [0.055, 0.215],
  [0.066, 0.25],
  [0.058, 0.25],
  [0.046, 0.21],
  [0.046, 0.16],
];
const BOWL: Profile = [
  [0.035, 0],
  [0.04, 0.012],
  [0.085, 0.045],
  [0.105, 0.085],
  [0.098, 0.085],
  [0.07, 0.045],
  [0, 0.022],
];
const PLATE: Profile = [
  [0.06, 0],
  [0.1, 0.012],
  [0.125, 0.02],
  [0.12, 0.024],
  [0, 0.012],
];

/** Vases, jugs, bowls, plates and folded cloth. */
export function potter(d: Draft, rng: Random, tints: readonly Vec3[]): void {
  const cream: Vec3 = [0.93, 0.88, 0.76];
  const shades = [...tints, cream, [0.24, 0.3, 0.3], [0.5, 0.62, 0.5]] as readonly Vec3[];
  for (const [x, z, size] of [
    [0.42, -1, 1.15],
    [0.7, -0.86, 0.8],
    [0.4, -0.7, 0.92],
  ] as const) {
    const tint = rng.pick(shades);
    vessel(d, [x, 0.912, z], VASE, tint, size);
    d.use('ceramic', cream, 0.05, 0.3);
    const y = 0.912 + 0.15 * size;
    const band = 0.0965 * size;
    lathe(
      d,
      x,
      z,
      [
        [band, y - 0.012],
        [band + 0.002, y],
        [band - 0.002, y + 0.014],
      ],
      16,
      { plain: true },
    );
  }
  for (const [x, z] of [
    [0.74, -0.42],
    [0.44, -0.34],
  ] as const) {
    const tint = rng.pick(shades);
    vessel(d, [x, 0.912, z], JUG, tint);
    d.tube(
      curve(
        [
          [x, 1.14, z + 0.056],
          [x, 1.13, z + 0.12],
          [x, 1.05, z + 0.125],
          [x, 0.985, z + 0.078],
        ],
        7,
      ),
      0.0085,
      5,
    );
  }
  for (const [x, z, count] of [
    [0.76, -0.12, 4],
    [0.46, 0.0, 3],
    [0.74, 0.17, 2],
  ] as const)
    for (let k = 0; k < count; k++)
      vessel(d, [x, 0.912 + k * 0.028, z], BOWL, rng.pick(shades), 1 - k * 0.02);
  for (let k = 0; k < 7; k++)
    vessel(d, [0.42, 0.912 + k * 0.0125, 0.33], PLATE, k % 3 ? cream : rng.pick(tints), 1);
  // Folded blankets and towels
  for (const [x, z, count] of [
    [0.6, 0.66, 5],
    [0.6, 1.0, 4],
  ] as const)
    for (let k = 0; k < count; k++) {
      d.use('fabric', rng.pick(tints), 0.1, rng.next());
      const y = 0.913 + k * 0.047;
      slab(
        d,
        x + rng.range(-0.012, 0.012),
        y,
        z + rng.range(-0.01, 0.01),
        0.2,
        y + 0.046,
        0.14,
        rng.range(-0.03, 0.03),
        { bevel: 0.02 },
      );
    }
}

/** Standing book. The spine looks along `turn`. */
export function book(
  d: Draft,
  x: number,
  y: number,
  z: number,
  [deep, tall, thick]: Vec3,
  tint: Vec3,
  turn = 0,
  lean = 0,
): void {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const up: Vec3 = [-s * Math.sin(lean), Math.cos(lean), c * Math.sin(lean)];
  const out: Vec3 = [c, 0, s];
  const at = (a: number, h: number, b: number): Vec3 => {
    const w = cross(up, out);
    return [
      x + out[0] * a + up[0] * h + w[0] * b,
      y + out[1] * a + up[1] * h + w[1] * b,
      z + out[2] * a + up[2] * h + w[2] * b,
    ];
  };
  d.use('plaster', tint, 0.15, 0.3);
  piece(d, at(0, tall / 2, 0), up, out, [tall / 2, deep / 2, thick / 2], { bevel: 0 });
  // Pages, a little smaller than the cover
  d.use('plaster', [0.92, 0.86, 0.7], 0.1, 0.5);
  const [a, b] = [deep / 2 - 0.004, thick / 2 - 0.0025];
  const h = tall + 0.0012;
  d.quad(at(a - 0.004, h, b), at(-a - 0.0045, h, b), at(-a - 0.0045, h, -b), at(a - 0.004, h, -b));
  // Title on the spine
  chalk(d, [0.95, 0.8, 0.5]);
  for (const [from, to] of [
    [0.62, 0.86],
    [0.14, 0.2],
  ] as const)
    d.quad(
      at(deep / 2 + 0.0008, tall * from, b * 0.55),
      at(deep / 2 + 0.0008, tall * from, -b * 0.55),
      at(deep / 2 + 0.0008, tall * to, -b * 0.55),
      at(deep / 2 + 0.0008, tall * to, b * 0.55),
    );
}

const COVERS: readonly Vec3[] = [
  [0.42, 0.12, 0.1],
  [0.12, 0.26, 0.34],
  [0.16, 0.32, 0.2],
  [0.62, 0.42, 0.14],
  [0.24, 0.14, 0.28],
  [0.7, 0.62, 0.48],
  [0.1, 0.12, 0.16],
  [0.58, 0.26, 0.14],
];

/** Row of books along z. Some lean on their neighbours. */
export function bookRow(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  from: number,
  to: number,
  tall = 0.22,
): void {
  let z = from;
  while (z < to) {
    const thick = rng.range(0.016, 0.042);
    if (z + thick > to) break;
    const high = tall * rng.range(0.74, 1);
    const lean = rng.chance(0.1) ? 0.16 : 0;
    book(
      d,
      x + rng.range(-0.008, 0.008),
      y,
      z + thick / 2,
      [rng.range(0.13, 0.17), high, thick],
      rng.pick(COVERS),
      0,
      lean,
    );
    z += thick + 0.0015 + lean * high;
  }
}

/** Stack of lying books. */
export function bookStack(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  count: number,
): void {
  let h = y;
  for (let k = 0; k < count; k++) {
    const thick = rng.range(0.018, 0.04);
    const turn = rng.range(-0.35, 0.35);
    const [a, b] = [rng.range(0.07, 0.085), rng.range(0.1, 0.12)];
    d.use('plaster', rng.pick(COVERS), 0.15, 0.3);
    slab(d, x, h, z, a, h + 0.003, b, turn, { bevel: 0 });
    slab(d, x, h + thick - 0.003, z, a, h + thick, b, turn, { bevel: 0 });
    slab(d, x + Math.cos(turn) * a, h, z + Math.sin(turn) * a, 0.002, h + thick, b, turn, {
      bevel: 0,
    });
    d.use('plaster', [0.92, 0.86, 0.7], 0.1, 0.5);
    slab(d, x, h + 0.003, z, a - 0.004, h + thick - 0.003, b - 0.004, turn, { bevel: 0 });
    h += thick;
  }
}

/** Second-hand books in two rows, with stacks and one that lies open. */
export function bookseller(d: Draft, rng: Random): void {
  d.use('beam', [0.62, 0.4, 0.24], 0.2, 0.4);
  // A stepped rack
  slab(d, 0.36, 0.912, 0, 0.12, 1.03, 1.08, 0, { bevel: 0.006, shift: 0.4 });
  for (const z of [-1.1, 1.1]) {
    slab(d, 0.36, 0.912, z, 0.12, 1.24, 0.011, 0, { bevel: 0.004 });
    slab(d, 0.62, 0.912, z, 0.1, 1.07, 0.011, 0, { bevel: 0.004 });
  }
  bookRow(d, rng, 0.38, 1.03, -1.08, 1.08, 0.24);
  bookRow(d, rng, 0.62, 0.912, -1.08, -0.1, 0.2);
  bookRow(d, rng, 0.62, 0.912, 0.42, 1.08, 0.2);
  bookStack(d, rng, 0.76, 0.912, 0.16, 5);
  // Open book
  const [x, y, z] = [0.8, 0.913, -0.34];
  d.use('plaster', COVERS[0]!, 0.1, 0.3);
  slab(d, x, y, z, 0.105, y + 0.004, 0.15, 0.1, { bevel: 0 });
  d.use('plaster', [0.95, 0.9, 0.76], 0.05, 0.5);
  const c = Math.cos(0.1);
  const s = Math.sin(0.1);
  const page = (i: number): readonly [number, number] => {
    const t = (i / 8) * 2 - 1;
    return [t * 0.142, 0.005 + 0.022 * Math.abs(Math.sin(t * Math.PI)) * (1 - Math.abs(t) * 0.4)];
  };
  d.grid(8, 1, false, (i, j, p) => {
    const [b, h] = page(i);
    const a = j ? -0.098 : 0.098;
    p[0] = x + a * c - b * s;
    p[1] = y + h;
    p[2] = z + a * s + b * c;
    p[3] = b;
    p[4] = a;
  });
  d.use('plaster', [0.2, 0.18, 0.16], 0, 0.5);
  for (const side of [-1, 1])
    for (let k = 0; k < 7; k++) {
      const a = 0.074 - k * 0.022;
      const from = side * 0.028;
      const to = side * (k === 6 ? 0.07 : 0.115);
      const at = (b: number, off: number): Vec3 => {
        const t = b / 0.142;
        const h = 0.0066 + 0.022 * Math.abs(Math.sin(t * Math.PI)) * (1 - Math.abs(t) * 0.4);
        return [x + (a + off) * c - b * s, y + h, z + (a + off) * s + b * c];
      };
      const steps = 4;
      for (let i = 0; i < steps; i++) {
        const p = Math.min(from, to) + (Math.abs(to - from) * i) / steps;
        const q = Math.min(from, to) + (Math.abs(to - from) * (i + 1)) / steps;
        d.quad(at(p, 0.002), at(q, 0.002), at(q, -0.002), at(p, -0.002));
      }
    }
}

/** Sack of cloth with a rolled edge, full of nuts or potatoes. */
export function sack(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  r: number,
  tall: number,
  tint: Vec3,
): void {
  d.use('plaster', [0.7, 0.55, 0.36], 0.3, 0.3);
  const lump = rng.range(0, 6);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.72, y],
      [r * 0.98, y + tall * 0.12],
      [r * 1.02, y + tall * 0.45],
      [r * 0.86, y + tall * 0.82],
      [r * 0.94, y + tall * 0.9],
      [r * 0.93, y + tall],
      [r * 0.84, y + tall * 0.99],
      [r * 0.8, y + tall * 0.86],
    ],
    14,
    {
      shape: (a, t) =>
        1 + 0.045 * Math.sin(a * 3 + lump) + 0.03 * Math.sin(a * 7 + lump * 2) * (0.4 + t),
    },
  );
  d.use('plaster', [tint[0] * 0.4, tint[1] * 0.4, tint[2] * 0.4], 0.1, 0.3, 0.5);
  orb(d, x, y + tall * 0.84, z, r * 0.8, { tall: 0.2, sides: 8, rows: 3 });
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const q = r * 0.62 * Math.sqrt(k / 9);
    const tone = rng.range(0.8, 1.15);
    d.use('plaster', [tint[0] * tone, tint[1] * tone, tint[2] * tone], 0.15, rng.next());
    orb(
      d,
      x + Math.cos(a) * q,
      y + tall * 0.95 + 0.02 * (1 - q / r),
      z + Math.sin(a) * q,
      r * 0.2,
      {
        tall: 0.8,
        sides: 6,
      },
    );
  }
}

/** Coil of rope that hangs on a hook or lies on the ground. */
export function coil(d: Draft, x: number, y: number, z: number, r: number, turns = 3): void {
  rope(d);
  const steps = turns * 14;
  d.tube(
    Array.from({ length: steps + 1 }, (_, i): Vec3 => {
      const a = (i / 14) * TAU;
      const q = r * (1 - 0.1 * Math.sin(i * 0.7));
      return [x + Math.cos(a) * q, y + (i / 14) * 0.018, z + Math.sin(a) * q];
    }),
    (t) => (t === 0 || t === 1 ? 0 : 0.01),
    4,
  );
}
