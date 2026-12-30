import { rope } from '../../street/craft.ts';
import { bead, bulb, lathe, TAU } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import {
  chip,
  leaf,
  ROUND,
  scaled,
  shade,
  shapeOf,
  SPOON,
  stalk,
  type Blade,
  type Plant,
} from './seeds-plants.ts';

/** What people eat, from the first two leaves to the harvest, and flowers. */

/** Tomato that climbs up a string, with fruits that get ripe from below. */
export function tomato(d: Draft, rng: Random, tall: number): void {
  const turn = rng.range(0, TAU);
  const on = (y: number, r = 0.022): Vec3 => {
    const a = turn + y * 7;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const rows = Math.round(tall * 6);
  stalk(
    d,
    Array.from({ length: rows + 1 }, (_, i) => on((i / rows) * tall)),
    (t) => 0.0105 - 0.006 * t,
    [0.36, 0.5, 0.2],
  );
  const nodes = Math.round(tall / 0.125);
  for (let k = 0; k < nodes; k++) {
    const t = (k + 0.7) / nodes;
    const at = on(t * tall);
    const angle = turn + k * 2.4 + rng.range(-0.3, 0.3);
    // The oldest leaves were cut off, so that light reaches the fruits.
    if (k % 4 === 1 && t < 0.85) truss(d, rng, at, angle, 1.15 - t * 1.25);
    if (t < 0.1) continue;
    const long = (0.44 - 0.22 * t) * rng.range(0.85, 1.15);
    const blade: Blade = { at, angle: angle + 1.5, long, wide: 0, lift: 0.6, bend: 1.7 };
    const { place } = shapeOf(blade);
    stalk(d, [place(0, 0), place(0.5, 0), place(1, 0)], 0.003);
    const tint = shade(rng, [0.17, 0.4, 0.12]);
    for (const [q, way] of [
      [0.36, 1],
      [0.42, -1],
      [0.68, 1],
      [0.74, -1],
      [0.96, 0],
    ] as const)
      chip(d, tint, {
        at: place(q, 0),
        angle: blade.angle + way * 1.05,
        long: long * (way ? 0.44 : 0.5),
        wide: long * 0.31,
        lift: 0.15 - q * 0.8,
        cut: ROUND,
      });
  }
}

/** Tomatoes on one stem. The last ones are still green. */
function truss(d: Draft, rng: Random, at: Vec3, angle: number, ripe: number): void {
  const { place } = shapeOf({ at, angle, long: 0.2, wide: 0, lift: 0.35, bend: 1.9 });
  stalk(d, [place(0, 0), place(0.5, 0), place(1, 0)], 0.003);
  if (ripe < 0.12) {
    for (const q of [0.5, 0.75, 1])
      for (let k = 0; k < 4; k++)
        chip(d, [0.95, 0.76, 0.14], {
          at: place(q, 0),
          angle: k * 1.57 + q,
          long: 0.018,
          wide: 0.009,
          lift: 0.2,
        });
    return;
  }
  const count = rng.int(4, 5);
  for (let k = 0; k < count; k++) {
    const q = 0.42 + (k / count) * 0.6;
    const [x, y, z] = place(q, (k % 2 ? 1 : -1) * 0.022);
    const age = ripe - q * 0.45 + rng.range(-0.12, 0.12);
    const tint: Vec3 =
      age > 0.3 ? [0.8, 0.09, 0.04] : age > 0.05 ? [0.88, 0.42, 0.08] : [0.42, 0.56, 0.18];
    d.use('ceramic', tint, 0, 0.3);
    const r = rng.range(0.021, 0.028) * (1.12 - q * 0.3);
    bulb(d, x, y - r * 1.1, z, r, 0.92);
    d.use('ceramic', [0.24, 0.42, 0.14], 0.05, 0.3);
    const [top, w] = [y - r * 0.14, r * 0.62];
    d.quad([x, top, z - w], [x - w * 0.4, top, z], [x, top, z + w], [x + w * 0.4, top, z]);
  }
}

/** Stems with leaves in pairs that cross each other: basil, mint or sage. */
export function herb(d: Draft, rng: Random, size: number, tint: Vec3, stems = 6): void {
  for (let k = 0; k < stems; k++) {
    const a = k * 2.4 + rng.range(-0.3, 0.3);
    const lean = k === 0 ? 0 : rng.range(0.2, 0.48);
    const tall = size * rng.range(0.75, 1.05) * (1 - lean * 0.4);
    const on = (t: number): Vec3 => [
      Math.cos(a) * lean * size * t ** 0.8,
      tall * t,
      Math.sin(a) * lean * size * t ** 0.8,
    ];
    stalk(d, [on(0), on(1)], 0.0022);
    for (let i = 1; i <= 3; i++)
      for (const way of [0, Math.PI])
        chip(d, shade(rng, scaled(tint, 0.76 + i * 0.13), 0.12), {
          at: on(i / 3),
          angle: a + i * 1.57 + way + 0.4,
          long: size * (i === 3 ? 0.32 : 0.46),
          wide: size * (i === 3 ? 0.21 : 0.3),
          lift: i === 3 ? 0.75 : 0.3,
          cut: ROUND,
        });
  }
}

/** Upright twigs full of needles. */
export const rosemary: Plant = (d, rng, size) => {
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    const lean = k === 0 ? 0 : rng.range(0.15, 0.4);
    const tall = size * rng.range(0.7, 1.1);
    const [c, s] = [Math.cos(a) * lean * size, Math.sin(a) * lean * size];
    stalk(
      d,
      [
        [0, 0, 0],
        [c, tall, s],
      ],
      0.0022,
      [0.42, 0.34, 0.22],
    );
    for (let i = 0; i < 11; i++) {
      const t = 0.15 + (0.85 * i) / 11;
      chip(d, shade(rng, [0.24, 0.4, 0.26]), {
        at: [c * t, tall * t, s * t],
        angle: i * 2.4 + k,
        long: size * 0.19,
        wide: size * 0.05,
        lift: 0.75,
        bend: 0.5,
      });
    }
  }
};

/** Thin blades with a few purple heads. */
export const chives: Plant = (d, rng, size) => {
  for (let k = 0; k < 22; k++) {
    const a = k * 2.4;
    const lean = Math.sqrt(k / 22) * 0.4 * size;
    const tall = size * rng.range(0.7, 1.05);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const top: Vec3 = [c * lean, tall, s * lean];
    const blooming = k % 5 === 1;
    stalk(d, [[c * lean * 0.3, 0, s * lean * 0.3], top], (t) =>
      blooming ? 0.002 : 0.0025 * (1 - t) + 0.0004,
    );
    if (!blooming) continue;
    d.use('plaster', shade(rng, [0.6, 0.34, 0.72]), 0.05, 0.3);
    bulb(d, ...top, size * 0.075, 0.9);
  }
};

/** Head of lettuce with wavy leaves. */
export function lettuce(d: Draft, rng: Random, r: number, red = false, count = 12): void {
  const tint: Vec3 = red ? [0.3, 0.34, 0.12] : [0.34, 0.58, 0.16];
  for (let k = 0; k < count; k++) {
    const t = k / count;
    const long = r * (1.05 - 0.5 * t);
    leaf(d, shade(rng, tint, 0.12), {
      at: [0, 0, 0],
      angle: k * 2.4,
      long,
      wide: long * 0.95,
      lift: 0.35 + 1.05 * t,
      bend: 0.5 - 0.9 * t,
      fold: 0.4,
      cut: SPOON,
      tip: red ? [0.42, 0.1, 0.14] : [0.46, 0.68, 0.22],
    });
  }
}

/** Leaves in threes, white flowers and berries that hang over the edge. */
export const strawberry: Plant = (d, rng, size) => {
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4 + rng.range(-0.2, 0.2);
    const { place } = shapeOf({
      at: [0, 0, 0],
      angle: a,
      long: size * rng.range(0.7, 1),
      wide: 0,
      lift: 1.25 - (k / 8) * 0.5,
      bend: 1.4,
    });
    stalk(d, [place(0, 0), place(0.5, 0), place(1, 0)], 0.0022);
    const end = place(1, 0);
    if (k % 3 === 2) {
      d.use('ceramic', [0.82, 0.07, 0.06], 0, 0.3);
      bulb(d, end[0], end[1] - size * 0.12, end[2], size * 0.085, 1.3);
      continue;
    }
    const tint = shade(rng, [0.2, 0.44, 0.14]);
    for (const way of [-1.4, 0, 1.4])
      chip(d, tint, {
        at: end,
        angle: a + way,
        long: size * 0.4,
        wide: size * 0.34,
        lift: 0.1,
        bend: 0.6,
        cut: ROUND,
      });
  }
};

/** What grows in a tray of the nursery, from the first leaves to plants that can move out. */
export type Crop = 'sprouts' | 'cress' | 'beans' | 'lettuce' | 'chard' | 'basil' | 'marigold';

const STEP: Record<Crop, number> = {
  sprouts: 0.066,
  cress: 0,
  beans: 0.095,
  lettuce: 0.2,
  chard: 0.18,
  basil: 0.22,
  marigold: 0.23,
};

/** Flat tray whose cells are full of plants of the same age. */
export function tray(d: Draft, rng: Random, hx: number, hz: number, crop: Crop): void {
  const tall = 0.05;
  d.use('ceramic', [0.1, 0.12, 0.12], 0.1, 0.3);
  const [ox, oz, ix, iz] = [hx + 0.008, hz + 0.008, hx * 0.95, hz * 0.96];
  d.quad([ox, tall, oz], [ix, 0, iz], [ix, 0, -iz], [ox, tall, -oz]);
  d.quad([-ox, tall, -oz], [-ix, 0, -iz], [-ix, 0, iz], [-ox, tall, oz]);
  d.quad([ox, tall, -oz], [ix, 0, -iz], [-ix, 0, -iz], [-ox, tall, -oz]);
  d.quad([-ox, tall, oz], [-ix, 0, iz], [ix, 0, iz], [ox, tall, oz]);
  d.quad([-ox, tall, -oz], [-ox, tall, oz], [ox, tall, oz], [ox, tall, -oz]);
  d.use('plaster', [0.17, 0.12, 0.08], 0.2, 0.3);
  const y = tall + 0.002;
  d.quad([-hx, y, -hz], [-hx, y, hz], [hx, y, hz], [hx, y, -hz]);
  if (crop === 'cress') return meadow(d, rng, hx, hz, tall);
  const [nx, nz] = [hx, hz].map((h) => Math.max(1, Math.round((h * 2) / STEP[crop]))) as [
    number,
    number,
  ];
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      if (rng.chance(0.05)) continue;
      const own = d.at(
        -hx + ((i + 0.5) / nx) * hx * 2 + rng.range(-0.007, 0.007),
        tall,
        -hz + ((k + 0.5) / nz) * hz * 2 + rng.range(-0.007, 0.007),
        rng.range(0, TAU),
      );
      if (crop === 'lettuce') lettuce(own, rng, 0.18, (k >> 1) % 2 === 1, 8);
      else if (crop === 'chard') chard(own, rng);
      else if (crop === 'basil') herb(own, rng, 0.27, [0.26, 0.56, 0.14], 3);
      else if (crop === 'marigold') marigold(own, rng, 0.23);
      else if (crop === 'beans') pair(own, rng, rng.range(0.07, 0.11), 0.07, [0.24, 0.5, 0.15]);
      else pair(own, rng, rng.range(0.025, 0.04), 0.036, [0.34, 0.58, 0.18]);
    }
}

/** Cress, so dense that nobody sees the soil. */
function meadow(d: Draft, rng: Random, hx: number, hz: number, tall: number): void {
  const grown = rng.range(0.05, 0.075);
  const n = Math.round(hz * 20);
  d.use('ceramic', [0.36, 0.62, 0.17], 0.05, 0.3);
  d.grid(n, 4, false, (i, j, p) => {
    const rim = i === 0 || i === n || j === 0 || j === 4;
    p[0] = (1 - (j / 4) * 2) * hx * 0.97;
    p[1] = tall + 0.004 + (rim ? 0 : grown * rng.range(0.6, 0.95));
    p[2] = (1 - (i / n) * 2) * hz * 0.97;
    p[3] = 0.55;
    p[4] = 1.5;
    p[5] = rim ? 0.6 : 0.95;
  });
  for (let k = 0; k < hz * 170; k++)
    chip(d, shade(rng, [0.4, 0.66, 0.18], 0.25), {
      at: [
        rng.range(-0.93, 0.93) * hx,
        tall + grown * rng.range(0.7, 1.15),
        rng.range(-0.95, 0.95) * hz,
      ],
      angle: rng.range(0, TAU),
      long: 0.034,
      wide: 0.024,
      lift: 0.5,
    });
}

/** Flower that looks along a direction, with petals around a bright middle. */
function flower(d: Draft, at: Vec3, angle: number, r: number, tint: Vec3, petals = 5): void {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  // It leans out, halfway between up and the side.
  const [u, v]: [Vec3, Vec3] = [
    [-s, 0, c],
    [-c * 0.72, 0.69, -s * 0.72],
  ];
  const on = (a: number, q: number, lift: number): Vec3 =>
    [0, 1, 2].map(
      (k) =>
        at[k]! +
        (u[k]! * Math.cos(a) + v[k]! * Math.sin(a)) * q * r +
        [c * 0.69, 0.72, s * 0.69][k]! * lift * r,
    ) as unknown as Vec3;
  d.use('plaster', tint, 0.05, 0.3);
  for (let k = 0; k < petals; k++) {
    const a = (k / petals) * TAU;
    const w = 2.3 / petals;
    d.quad(on(a, 0.05, 0), on(a - w, 0.72, 0.12), on(a, 1, 0.05), on(a + w, 0.72, 0.12));
  }
  d.use('plaster', [0.95, 0.72, 0.16], 0.05, 0.3);
  bead(d, ...on(0, 0, 0.08), r * 0.2);
}

/** Round leaves close to the pot and a bunch of flowers above them. */
export function violet(d: Draft, rng: Random, size: number, tint: Vec3): void {
  for (let k = 0; k < 9; k++) {
    const long = size * rng.range(0.75, 1);
    chip(d, shade(rng, [0.16, 0.36, 0.14]), {
      at: [Math.cos(k * 2.4) * size * 0.2, 0.004, Math.sin(k * 2.4) * size * 0.2],
      angle: k * 2.4,
      long,
      wide: long * 0.85,
      lift: 0.45,
      bend: 1.2,
      cut: ROUND,
    });
  }
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + 0.6;
    const out = Math.sqrt(k / 7) * size * 0.55;
    const head: Vec3 = [Math.cos(a) * out, size * rng.range(0.75, 1), Math.sin(a) * out];
    stalk(d, [[0, 0, 0], head], 0.0018);
    flower(d, head, a, size * 0.3, shade(rng, tint, 0.12));
  }
}

/** Bushy plant with round orange flowers. */
function marigold(d: Draft, rng: Random, size: number): void {
  herb(d, rng, size, [0.2, 0.42, 0.14], 3);
  const tint: Vec3 = rng.chance(0.5) ? [0.95, 0.46, 0.06] : [0.96, 0.68, 0.1];
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + rng.range(-0.4, 0.4);
    const [c, s] = [Math.cos(a) * size * 0.32, Math.sin(a) * size * 0.32];
    flower(d, [c, size * rng.range(1, 1.2), s], a, size * 0.25, tint, 6);
  }
}

/** The first two leaves of a plant on a pale stem, and one that follows. */
function pair(d: Draft, rng: Random, tall: number, long: number, tint: Vec3): void {
  stalk(
    d,
    [
      [0, 0, 0],
      [0, tall, 0],
    ],
    0.0018,
    [0.62, 0.7, 0.4],
  );
  const own = shade(rng, tint);
  for (const [angle, lift, size] of [
    [0, 0.35, 1],
    [Math.PI, 0.35, 1],
    [1.5, 0.95, 0.75],
  ] as const)
    chip(d, own, {
      at: [0, tall, 0],
      angle: angle + rng.range(-0.2, 0.2),
      long: long * size,
      wide: long * 0.62 * size,
      lift,
      bend: 0.9,
      cut: [[0.55, 1]],
    });
}

/** Swiss chard with its stems in pink, yellow and orange. */
function chard(d: Draft, rng: Random): void {
  const tint = rng.pick([
    [0.85, 0.16, 0.3],
    [0.92, 0.66, 0.12],
    [0.9, 0.36, 0.12],
  ] as const);
  for (let k = 0; k < 5; k++) {
    const a = k * 2.4;
    const [c, s] = [Math.cos(a) * 0.04, Math.sin(a) * 0.04];
    const tall = rng.range(0.09, 0.15);
    stalk(
      d,
      [
        [c * 0.2, 0, s * 0.2],
        [c, tall, s],
      ],
      0.0032,
      tint,
    );
    leaf(d, shade(rng, [0.14, 0.38, 0.12]), {
      at: [c, tall, s],
      angle: a,
      long: rng.range(0.13, 0.17),
      wide: 0.1,
      lift: 1.2,
      bend: 1.1,
      cut: [[0.36, 1]],
    });
  }
}

/** Herbs or flowers that hang head down to dry. The string is at the origin. */
export function bundle(d: Draft, rng: Random, size: number, tint: Vec3): void {
  rope(d);
  lathe(
    d,
    0,
    0,
    [
      [0.016, -0.075],
      [0.019, -0.06],
      [0.016, -0.045],
    ],
    7,
    { plain: true },
  );
  d.tube(
    [
      [0, -0.06, 0],
      [0, 0, 0],
    ],
    0.002,
    3,
  );
  const stems = 10;
  for (let k = 0; k < stems; k++) {
    const a = k * 2.4;
    const out = Math.sqrt((k + 0.3) / stems) * 0.085 * (size / 0.4);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const low = -size * rng.range(0.8, 1);
    stalk(
      d,
      [
        [c * out * 0.35, 0.01, s * out * 0.35],
        [c * out * 0.12, -0.06, s * out * 0.12],
        [c * out, low, s * out],
      ],
      0.0018,
      [0.5, 0.46, 0.26],
    );
    d.use('plaster', shade(rng, tint), 0.1, 0.3);
    for (let i = 0; i < 2; i++) {
      const t = 1 - i * 0.14;
      bead(d, c * out * t, low * t, s * out * t, 0.016 - i * 0.002, 1.9);
    }
  }
}
