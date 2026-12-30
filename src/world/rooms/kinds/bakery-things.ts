import type { Paint } from '../../architecture/elements.ts';
import type { Random } from '../../random.ts';
import { basket, fine, orb, rod, slab, steel, strokes } from '../../street/craft.ts';
import type { Place } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, lathe, TAU, type Profile } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';

/** Bread, dough and the small tools of a baker. */

export const [TEAL, CORAL, SUN, SKY, PLUM] = ACCENTS as unknown as readonly [
  Vec3,
  Vec3,
  Vec3,
  Vec3,
  Vec3,
];
export const CREAM: Vec3 = [0.96, 0.94, 0.88];
export const DOUGH: Vec3 = [0.93, 0.8, 0.6];
export const CRUST: Vec3 = [0.6, 0.3, 0.11];
const CRUMB: Vec3 = [0.92, 0.7, 0.42];
const FLOUR: Vec3 = [0.92, 0.84, 0.7];
export const GRAIN: Vec3 = [0.8, 0.52, 0.18];

export const shade = ([r, g, b]: Vec3, by: number): Vec3 => [r * by, g * by, b * by];

/** The colours of one bakery. */
export interface Look {
  wall: string;
  floor: Paint;
  /** The two lines of tiles around the workshop. */
  bands: readonly [Vec3, Vec3];
  /** Paint on the counter and on the bench. */
  paint: Vec3;
  lamps: readonly [work: Vec3, shop: Vec3];
  /** Tiles of the dome, from its foot to its top. */
  dome: readonly Vec3[];
}

/** Something that stands at a spot, turned and with its front edge lowered by `lean`. */
export const spotAt = (x: number, y: number, z: number, turn = 0, lean = 0): Place => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [cl, sl] = [Math.cos(lean), Math.sin(lean)];
  return (a, up, b) => {
    const [f, h] = [a * cl + up * sl, up * cl - a * sl];
    return [x + f * c - b * s, y + h, z + f * s + b * c];
  };
};

/** Moves and turns a thing on the board it lies on. */
export const lay = (at: Place, x: number, z: number, turn = 0, y = 0): Place => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return (a, up, b) => at(x + a * c - b * s, y + up, z + a * s + b * c);
};

/** Long loaf with cuts that opened in the oven. It lies along the first axis of its place. */
export function bread(
  d: Draft,
  at: Place,
  long: number,
  wide: number,
  high: number,
  cuts: number,
  tone: number,
  crust: Vec3 = CRUST,
): void {
  const rows = Math.max(5, cuts * 2 + 1);
  const n = 5;
  d.use('plaster', crust, 0.05, 0.3);
  d.grid(
    n,
    rows,
    false,
    (i, j, p) => {
      const t = j / rows;
      const body = Math.max(0, Math.sin(Math.PI * (0.02 + 0.96 * t))) ** 0.42;
      const a = (1 - i / n) * Math.PI;
      const swell = cuts > 0 && j % 2 && j < rows ? 1.05 : 1;
      const side = Math.cos(a) * (wide / 2) * body * swell;
      const along = (t - 0.5) * long;
      p.set(at(along, Math.max(0, Math.sin(a)) ** 0.8 * high * body * swell, side));
      p[3] = 0.4 + along;
      p[4] = 0.4 + i * 0.02;
    },
    (i, j) =>
      cuts > 0 && j % 2 === 1 && j < rows && i > 1 && i < n - 1
        ? CRUMB
        : shade(crust, tone * (i === 0 || i === n ? 0.7 : 1)),
  );
}

const BOULE: Profile = [
  [0.8, 0],
  [1, 0.3],
  [0.92, 0.64],
  [0.6, 0.92],
  [0, 1],
];

/** Round loaf with the rings of its basket in flour, and a cross on top. */
export function boule(d: Draft, at: Place, r: number, tone: number, floured = true): void {
  const sides = 12;
  d.use('plaster', CRUST, 0.05, 0.3);
  d.grid(
    sides,
    BOULE.length - 1,
    true,
    (i, j, p) => {
      const a = (-(i % sides) / sides) * TAU;
      const [q, h] = BOULE[j]!;
      p.set(at(Math.cos(a) * q * r, h * r * 0.86, Math.sin(a) * q * r));
      p[3] = 0.4 + i * 0.01;
      p[4] = 0.4 + j * 0.03;
    },
    (i, j) => {
      if (j >= 3 && i % 3 === 0) return CRUMB;
      if (floured && j % 2 === 1) return FLOUR;
      return shade(CRUST, tone * (j === 0 ? 0.65 : 1));
    },
  );
}

/** A pretzel of the size 1, seen from the front: to the right, up, and to the viewer. */
const PRETZEL: readonly Vec3[] = [
  [0.33, -0.36, 0.1],
  [0.13, -0.1, 0.1],
  [-0.1, 0.13, 0.04],
  [-0.31, 0.41, 0],
  [-0.55, 0.3, 0],
  [-0.59, -0.05, 0],
  [-0.39, -0.39, 0],
  [0, -0.51, 0],
  [0.39, -0.39, 0],
  [0.59, -0.05, 0],
  [0.55, 0.3, 0],
  [0.31, 0.41, 0],
  [0.1, 0.13, -0.05],
  [-0.13, -0.1, 0],
  [-0.33, -0.36, 0.1],
];

/** Its arms are thin and its belly is thick. The caller chooses the material. */
export function pretzel(d: Draft, at: Place, size: number, steps = 24, sides = 5): void {
  d.tube(
    curve(PRETZEL, steps).map(([x, y, o]) => at(-y * size, (o + 0.09) * size, x * size)),
    (t) => (t === 0 || t === 1 ? 0.012 : 0.045 + 0.055 * Math.sin(t * Math.PI) ** 3) * size,
    sides,
  );
}

/** Round roll, bun or ball of dough. */
export function roll(d: Draft, at: Place, r: number, tall: number, tint: Vec3): void {
  const [x, y, z] = at(0, r * tall * 0.85, 0);
  d.use('plaster', tint, 0.05, 0.3);
  orb(d, x, y, z, r, { tall, sides: 8, rows: 4 });
}

/** Bent and rolled from a triangle of dough, which shows as rings. */
export function croissant(d: Draft, at: Place, size: number, tint: Vec3): void {
  const rows = 7;
  d.use('plaster', tint, 0.05, 0.3);
  d.tube(
    Array.from({ length: rows + 1 }, (_, k): Vec3 => {
      const a = (k / rows - 0.5) * 2.5;
      return at((1 - Math.cos(a)) * 0.6 * size, 0.17 * size, Math.sin(a) * 0.62 * size);
    }),
    (t) => (0.03 + 0.2 * Math.sin(t * Math.PI)) * (Math.round(t * rows) % 2 ? 1.12 : 0.9) * size,
    5,
  );
}

/** What lies on one board of a rack. `hb` is half the length of the board. */
export type Load = (d: Draft, rng: Random, at: Place, hb: number) => void;

const row = (hb: number, step: number, draw: (b: number, k: number) => void): void => {
  const count = Math.max(1, Math.floor((hb * 2) / step));
  for (let k = 0; k < count; k++) draw(((k + 0.5) / count - 0.5) * hb * 2, k);
};

/** The kinds of bread in the racks. */
export const LOADS = {
  boule: (d, rng, at, hb) =>
    row(hb, 0.235, (b) => {
      for (const a of [-0.11, 0.115])
        if (!rng.chance(0.1))
          boule(d, lay(at, a, b, rng.range(0, 1.5)), 0.106, rng.range(0.75, 1.15));
    }),
  loaf: (d, rng, at, hb) =>
    row(hb, 0.165, (b) => {
      if (rng.chance(0.1)) return;
      bread(d, lay(at, 0, b, rng.range(-0.08, 0.08)), 0.37, 0.145, 0.105, 3, rng.range(0.75, 1.15));
    }),
  /** Dark rye from tins. */
  rye: (d, rng, at, hb) =>
    row(hb, 0.135, (b) => {
      if (rng.chance(0.12)) return;
      const tone = rng.range(0.85, 1.1);
      const own = lay(at, 0, b, rng.range(-0.05, 0.05));
      // Its top is cracked and still white from the flour.
      bread(d, own, 0.33, 0.115, 0.115, 4, tone, [0.36, 0.185, 0.085]);
    }),
  baguette: (d, rng, at, hb) =>
    row(hb, 0.088, (b) => {
      if (rng.chance(0.12)) return;
      const own = lay(at, rng.range(-0.02, 0.02), b, rng.range(-0.04, 0.04));
      bread(d, own, 0.5, 0.074, 0.06, 4, rng.range(0.95, 1.3));
    }),
  roll: (d, rng, at, hb) =>
    row(hb, 0.115, (b, k) => {
      for (const a of [-0.17, -0.055, 0.06, 0.175]) {
        const tint = shade([0.7, 0.39, 0.15], rng.range(0.85, 1.2));
        if (!rng.chance(0.1)) roll(d, lay(at, a, b + (k % 2) * 0.01), 0.054, 0.66, tint);
      }
    }),
  pretzel: (d, rng, at, hb) =>
    row(hb, 0.22, (b) => {
      for (const a of [-0.11, 0.11]) {
        if (rng.chance(0.12)) continue;
        d.use('plaster', shade([0.4, 0.15, 0.045], rng.range(0.85, 1.25)), 0.05, 0.3);
        pretzel(d, lay(at, a, b, rng.range(-0.25, 0.25)), 0.165, 28, 4);
      }
    }),
  croissant: (d, rng, at, hb) =>
    row(hb, 0.16, (b) => {
      for (const a of [-0.12, 0.1]) {
        const tint = shade([0.78, 0.43, 0.13], rng.range(0.85, 1.15));
        if (!rng.chance(0.1)) croissant(d, lay(at, a - 0.02, b, rng.range(-0.3, 0.3)), 0.14, tint);
      }
    }),
  /** Dough that rises in its baskets. */
  proof: (d, rng, at, hb) =>
    row(hb, 0.29, (b) => {
      const [x, y, z] = at(0, 0, b);
      if (!rng.chance(0.08)) banneton(d, x, y, z, 0.125);
    }),
} as const satisfies Record<string, Load>;

/** Basket of willow with a piece of dough that rises in it. */
export function banneton(d: Draft, x: number, y: number, z: number, r: number): void {
  d.use('plaster', [0.76, 0.56, 0.32], 0.2, 0.3);
  const rings = 4;
  d.grid(
    12,
    rings,
    true,
    (i, j, p) => {
      const a = (-(i % 12) / 12) * TAU;
      const t = j / rings;
      const q = r * (0.72 + 0.28 * t ** 0.7) * (j % 2 ? 1.02 : 0.97);
      p.set([x + Math.cos(a) * q, y + t * r * 0.72, z + Math.sin(a) * q]);
      p[3] = 0.4 + i * 0.02;
      p[4] = 0.4 + t * 0.1;
    },
    (_, j) => (j % 2 ? [0.8, 0.6, 0.36] : [0.5, 0.33, 0.16]),
  );
  d.use('plaster', DOUGH, 0.02, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [r * 1.02, y + r * 0.7],
      [r * 0.9, y + r * 0.72],
      [r * 0.72, y + r * 0.88],
      [r * 0.4, y + r],
      [0, y + r * 1.03],
    ],
    12,
    { plain: true },
  );
}

/** Flour that somebody threw on a table: a flat spot without a clear edge. */
export function dust(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  r: number,
  tint: Vec3 = [0.9, 0.82, 0.7],
): void {
  d.use('plaster', tint, 0, 0.4);
  const n = 26;
  const wave = rng.range(0, 6);
  face(
    d,
    Array.from({ length: n }, (_, k): Vec3 => {
      const a = (k / n) * TAU;
      const q = r * (0.8 + 0.14 * Math.sin(a * 3 + wave) + 0.07 * Math.sin(a * 5 + wave * 2.3));
      return [x + Math.cos(a) * q * 0.7, y, z + Math.sin(a) * q];
    }),
    0,
    1,
    0,
  );
}

/** Rolling pin with turned handles, along z. */
export function rollingPin(d: Draft, x: number, y: number, z: number, turn: number): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (b: number): Vec3 => [x - s * b, y + 0.031, z + c * b];
  wood(d, 0.2);
  rod(d, at(-0.2), at(0.2), 0.031, 10);
  d.use('beam', [0.62, 0.4, 0.24], 0.1, 0.6);
  for (const side of [-1, 1]) rod(d, at(side * 0.19), at(side * 0.31), 0.014, 7);
}

/** Kitchen scales with a round face and a pan of brass. It looks along x. */
export function scales(d: Draft, x: number, y: number, z: number, turn: number): void {
  const o = d.at(x, y, z, turn);
  o.use('ceramic', TEAL, 0.05, 0.3);
  // The shift keeps the joints of the tiles away from the enamel.
  slab(o, 0, 0, 0, 0.085, 0.025, 0.11, 0, { bevel: 0.008, shift: 0.13 });
  slab(o, -0.01, 0.02, 0, 0.055, 0.24, 0.085, 0, { bevel: 0.03, shift: 0.13 });
  brass(o);
  lathe(
    o,
    -0.01,
    0,
    [
      [0.018, 0.24],
      [0.018, 0.275],
      [0.05, 0.28],
      [0.13, 0.31],
      [0.137, 0.322],
      [0.125, 0.318],
      [0.05, 0.29],
      [0, 0.288],
    ],
    16,
  );
  o.use('ceramic', CREAM, 0.02, 0.3);
  face(
    o,
    Array.from({ length: 16 }, (_, k): Vec3 => {
      const a = (k / 16) * TAU;
      return [0.0465, 0.135 + Math.sin(a) * 0.066, -Math.cos(a) * 0.066];
    }),
    1,
    0,
    0,
  );
  o.use('plaster', [0.12, 0.1, 0.09], 0, 0.4);
  strokes(
    o,
    { o: [0.0467, 0.135, 0], right: [0, 0, -1], up: [0, 1, 0] },
    [
      ...Array.from({ length: 12 }, (_, k): [number, number][] =>
        [0.05, 0.06].map((r) => [Math.cos((k / 12) * TAU) * r, Math.sin((k / 12) * TAU) * r]),
      ),
      [
        [0, 0],
        [0.035, 0.028],
      ],
    ],
    0.0016,
  );
}

/** Bowl of stoneware, with something in it if a colour is given for that. */
export function bowl(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  tint: Vec3,
  inside?: Vec3,
): void {
  d.use('ceramic', tint, 0.05, 0.3);
  lathe(
    d,
    x,
    z,
    (
      [
        [0.45, 0],
        [0.5, 0.05],
        [0.86, 0.32],
        [1, 0.62],
        [0.95, 0.62],
        [0.78, 0.3],
        [0, 0.12],
      ] as const
    ).map(([q, h]) => [q * r, y + h * r] as const),
    14,
    { plain: true },
  );
  if (!inside) return;
  d.use('plaster', inside, 0.02, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.9, y + r * 0.5],
      [r * 0.5, y + r * 0.62],
      [0, y + r * 0.7],
    ],
    12,
    { plain: true },
  );
}

/** Closed sack that lies on its side, with a printed ear of grain. */
export function lyingSack(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  [hx, hy, hz]: Vec3,
  turn: number,
): void {
  const tone = rng.range(0.88, 1.06);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const lump = rng.range(0, 6);
  const soft = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;
  d.use('plaster', shade([0.8, 0.66, 0.46], tone), 0.3, 0.3);
  d.grid(12, 8, true, (i, j, p) => {
    const a = (-(i % 12) / 12) * TAU;
    const t = j / 8;
    // Along the sack, from one seam to the other
    const b = Math.sin((t - 0.5) * Math.PI);
    const body = Math.max(0.02, Math.cos((t - 0.5) * Math.PI)) ** 0.34;
    const wave = 1 + 0.03 * Math.sin(a * 3 + lump + t * 5);
    const px = soft(Math.cos(a), 0.7) * hx * body * wave;
    const pz = soft(b, 0.85) * hz;
    p[0] = x + px * c - pz * s;
    p[1] = y + hy + soft(Math.sin(a), 0.7) * hy * body;
    p[2] = z + px * s + pz * c;
    p[3] = 0.4 + i * 0.05;
    p[4] = 0.4 + t * hz * 2;
  });
  d.use('plaster', shade(rng.pick(ACCENTS), 0.7), 0, 0.4);
  const ear: (readonly [number, number])[][] = [
    [
      [0, -0.11],
      [0, 0.1],
    ],
  ];
  for (let k = 0; k < 4; k++)
    for (const side of [-1, 1])
      ear.push([
        [0, -0.03 + k * 0.03],
        [side * 0.035, 0.005 + k * 0.03],
      ]);
  strokes(d, { o: [x, y + hy * 2.01, z], right: [c, 0, s], up: [s, 0, -c] }, ear, 0.006);
}

const EARS = {
  wheat: { stalk: [0.72, 0.5, 0.2], ear: [0.86, 0.58, 0.2], r: 0.0085, long: 4.4 },
  lavender: { stalk: [0.34, 0.4, 0.24], ear: [0.4, 0.26, 0.58], r: 0.007, long: 4.6 },
  sage: { stalk: [0.36, 0.38, 0.22], ear: [0.42, 0.5, 0.32], r: 0.017, long: 1.9 },
  rose: { stalk: [0.36, 0.32, 0.18], ear: [0.66, 0.16, 0.14], r: 0.016, long: 0.9 },
} as const;

export type Dried = keyof typeof EARS;

/** Bound bunch of stalks. It stands at its foot or, with a negative height, hangs from it. */
export function sheaf(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  tall: number,
  count: number,
  spread: number,
  kind: Dried = 'wheat',
): void {
  const { stalk, ear, r, long } = EARS[kind];
  const waist = 0.36;
  for (let k = 0; k < count; k++) {
    const a = k * 2.4 + rng.range(-0.2, 0.2);
    const q = Math.sqrt((k + 0.5) / count) * spread;
    const [c, s] = [Math.cos(a) * q, Math.sin(a) * q];
    const h = tall * rng.range(0.86, 1.04) * (1.04 - 0.16 * (q / spread) ** 2);
    const tone = rng.range(0.82, 1.14);
    d.use('plaster', shade(stalk, tone), 0.05, 0.3);
    const head: Vec3 = [x + c, y + h, z + s];
    d.tube(
      [[x + c * 0.5, y, z + s * 0.5], [x + c * 0.28, y + tall * waist, z + s * 0.28], head],
      0.0026,
      3,
    );
    d.use('plaster', shade(ear, tone), 0.05, 0.3);
    orb(d, ...head, r, { tall: long, sides: 4, rows: 3 });
  }
  d.use('fabric', rng.pick(ACCENTS), 0.1, 0.05);
  const band = y + tall * waist;
  const w = spread * 0.33 + 0.004;
  lathe(
    d,
    x,
    z,
    [
      [w, band - 0.012],
      [w * 1.04, band],
      [w, band + 0.012],
    ],
    6,
    { plain: true },
  );
}

/** Bunches that hang on a cord along x, between two nails in a beam. */
export function bunches(
  d: Draft,
  rng: Random,
  half: number,
  y: number,
  kinds: readonly Dried[],
): void {
  const cord = (t: number): Vec3 => [(t * 2 - 1) * half, y - 0.1 * Math.sin(Math.PI * t), 0];
  d.use('plaster', [0.6, 0.46, 0.3], 0.1, 0.3);
  d.tube(
    Array.from({ length: 9 }, (_, k) => cord(k / 8)),
    0.004,
    4,
  );
  kinds.forEach((kind, k) => {
    const [x, top, z] = cord((k + 0.5) / kinds.length);
    // They hang upside down, so their feet are at the cord.
    sheaf(d, rng, x, top + 0.02, z, -rng.range(0.34, 0.42), 10, 0.09, kind);
  });
}

/** Basket with a cloth in it and a heap of something on top. */
export function basketOf(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  r: number,
  tall: number,
  draw: (at: Place, rng: Random) => void,
  count = 9,
): void {
  basket(d, x, y, z, r * 0.78, r, tall, { sides: 12, rows: 3 });
  d.use('fabric', [0.86, 0.8, 0.68], 0.1, 0.05, 0.7);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.93, y + tall * 0.72],
      [r * 0.5, y + tall * 0.78],
      [0, y + tall * 0.8],
    ],
    9,
    { plain: true },
  );
  fine(d, () => {
    for (let k = 0; k < count; k++) {
      const a = k * 2.4;
      const q = Math.sqrt((k + 0.3) / count) * r * 0.78;
      const heap = tall * 0.8 + (1 - (q / r) ** 2) * r * 0.32 - 0.02;
      const at = spotAt(x + Math.cos(a) * q, y + heap, z + Math.sin(a) * q, rng.range(0, TAU));
      draw(at, rng);
    }
  });
}

/** Glass of sourdough or jam with a cap of cloth. The part above it is darker. */
export function preserve(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  tints: readonly Vec3[],
): void {
  const tall = rng.range(0.13, 0.19);
  const [r, level] = [0.048, rng.range(0.5, 0.85)];
  const flour = rng.pick(tints);
  const sides = 8;
  d.use('ceramic', flour, 0.02, 0.3);
  d.grid(
    sides,
    4,
    true,
    (i, j, p) => {
      const a = (-(i % sides) / sides) * TAU;
      const h = [0, 0.02, level, level + 0.04, 1][j]!;
      const q = j === 0 ? r * 0.9 : r;
      p.set([x + Math.cos(a) * q, y + h * tall, z + Math.sin(a) * q]);
      p[3] = 0.5 + i * 0.01;
      p[4] = 1.5 + h * 0.05;
    },
    (_, j) => (j < 3 ? flour : [0.4, 0.44, 0.4]),
  );
  d.use('fabric', rng.pick(ACCENTS), 0.1, 0.05);
  lathe(
    d,
    x,
    z,
    [
      [r * 1.3, y + tall - 0.024],
      [r * 1.04, y + tall - 0.012],
      [r * 1.02, y + tall + 0.006],
      [0, y + tall + 0.014],
    ],
    sides,
    { plain: true, shape: (a, t) => 1 + 0.06 * (1 - t) * Math.cos(a * 4.5) },
  );
  d.use('plaster', CREAM, 0, 0.4);
  slab(d, x + r + 0.001, y + tall * 0.3, z, 0.001, y + tall * 0.3 + 0.035, 0.022, 0, { bevel: 0 });
}

const MOULD: Profile = [
  [1, 0],
  [0.94, 0.3],
  [0.72, 0.52],
  [0.44, 0.5],
  [0.24, 0.3],
  [0.2, 0.05],
];

/** Mould of copper for a ring cake. It hangs with its hollow side to the wall at x = 0. */
export function mould(d: Draft, y: number, z: number, r: number): void {
  const n = 18;
  d.use('brass', [1.05, 0.52, 0.32], 0.1, 0.3);
  d.grid(n, MOULD.length - 1, true, (i, j, p) => {
    const a = ((i % n) / n) * TAU;
    const [q, h] = MOULD[j]!;
    const rib = 1 + (j > 0 && j < 4 ? 0.07 : 0) * Math.cos((i % n) * Math.PI);
    p.set([0.012 + h * r, y + Math.sin(a) * q * r * rib, z - Math.cos(a) * q * r * rib]);
    p[3] = i * 0.03;
    p[4] = j * 0.03;
  });
  steel(d);
  rod(d, [0, y + r * 0.86, z], [0.05, y + r * 0.92, z], 0.004, 5);
}
