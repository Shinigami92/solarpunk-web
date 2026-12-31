import type { Random } from '../../random.ts';
import { basket, iron, orb, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, hoop, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { bunch, hueOf, pressed, strewn, type Dry } from './herbs-plants.ts';
import { FLAT, matt, toned, turned, WARM } from './kitchen-things.ts';

/** Round sieve with a rim of bent wood. Herbs lie in it if `kind` is given. */
export function sieve(d: Draft, rng: Random, r: number, kind?: Dry): void {
  matt(d, [0.76, 0.56, 0.32]);
  turned(
    d,
    [0, 0, 0],
    [
      [r, 0],
      [r, r * 0.3],
      [r * 0.95, r * 0.3],
      [r * 0.95, r * 0.08],
    ],
    18,
    [
      [0.6, 0.42, 0.22],
      [0.8, 0.6, 0.36],
      [0.86, 0.68, 0.42],
      [0.5, 0.36, 0.2],
    ],
  );
  d.use('fabric', [0.72, 0.64, 0.46], 0.2, 0.1);
  turned(
    d,
    [0, r * 0.08, 0],
    [
      [r * 0.95, 0],
      [0, 0.001],
    ],
    14,
  );
  if (kind) strewn(d, rng, kind, [0, r * 0.09, 0], r * 0.6, r * 0.6, 14);
}

/** Tray of wood with cloth, on which one kind dries. It is `hz` wide and slides out along x. */
export function tray(d: Draft, rng: Random, hx: number, hz: number, kind: Dry, specks = 14): void {
  wood(d, 0.35);
  for (const way of [-1, 1]) {
    slab(d, 0, 0, way * (hz - 0.01), hx, 0.045, 0.01, 0, FLAT);
    slab(d, way * (hx - 0.01), 0, 0, 0.01, 0.045, hz - 0.02, 0, FLAT);
  }
  d.use('fabric', [0.86, 0.8, 0.66], 0.1, 0.1);
  d.quad(
    [-hx + 0.02, 0.012, -hz + 0.02],
    [-hx + 0.02, 0.012, hz - 0.02],
    [hx - 0.02, 0.012, hz - 0.02],
    [hx - 0.02, 0.012, -hz + 0.02],
  );
  strewn(d, rng, kind, [0, 0.014, 0], hx - 0.035, hz - 0.035, specks);
}

/**
 * The large book of pressed plants. It lies open: on each page is a plant, and beside it what
 * somebody wrote. The reader looks along x.
 */
export function herbarium(d: Draft, rng: Random, size: number, page = 0): void {
  const [w, h] = [0.24 * size, 0.33 * size];
  d.use('fabric', [0.26, 0.34, 0.24], 0.2, 0.1);
  slab(d, 0, 0, 0, h / 2 + 0.008, 0.012, w + 0.01, 0, FLAT);
  for (const way of [-1, 1]) {
    const n = 5;
    const lift = (t: number): number =>
      0.014 + 0.034 * size * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.7;
    // Edge of the many pages, and the one on top
    d.use('plaster', [0.82, 0.76, 0.6], 0.1, 0.3);
    for (const end of [-1, 1])
      d.grid(n, 1, false, (i, j, p) => {
        const t = (way * end > 0 ? i : n - i) / n;
        p.set([(end * h) / 2, j ? lift(t) : 0.012, way * t * w, t, j]);
      });
    d.use('plaster', [0.95, 0.91, 0.79], 0.05, 0.3);
    d.grid(n, 1, false, (i, j, p) => {
      const t = (way > 0 ? i : n - i) / n;
      p.set([(j ? 1 : -1) * (h / 2), lift(t), way * t * w, t, j]);
    });
    // u goes to the right hand of the reader, who sees +z there. v goes away from them.
    const at = (u: number, v: number): Vec3 => {
      const t = Math.min(1, Math.max(0, 0.5 + (u * way) / w));
      return [v, lift(t) + 0.0018, way * w * 0.5 + u];
    };
    pressed(d, rng, at, h * 0.68, page + (way > 0 ? 1 : 0));
    matt(d, [0.2, 0.14, 0.1]);
    for (let k = 0; k < 5; k++) {
      const long = w * rng.range(0.16, 0.3);
      const v = -h * 0.34 - k * 0.011 * size;
      if (v < -h * 0.47) break;
      const [a, b, t] = [-w * 0.36, -w * 0.36 + long * 2, 0.0009 * size];
      d.quad(at(a, v - t), at(b, v - t), at(b, v + t), at(a, v + t));
    }
  }
}

/** Basket of willow full of what somebody picked at dawn. */
export function gathered(d: Draft, rng: Random, r: number, kind: Dry, count = 5): void {
  basket(d, 0, 0, 0, r * 0.72, r, r * 1.05, { sides: 12, rows: 4 });
  wood(d, 0.5);
  d.tube(
    curve(
      [
        [0, r * 0.95, -r],
        [0, r * 1.9, -r * 0.62],
        [0, r * 2.15, 0],
        [0, r * 1.9, r * 0.62],
        [0, r * 0.95, r],
      ],
      9,
    ),
    0.009 + r * 0.02,
    5,
  );
  for (let k = 0; k < count; k++) {
    const a = k * 2.4;
    const q = r * 0.42;
    // Upside down, so that the heads look out of the basket
    const own = d.at(Math.cos(a) * q, r * 0.35, Math.sin(a) * q, a);
    upright(own, rng, kind, r * 1.5);
  }
}

/** Loose bundle with its heads up, from the origin on. */
export function upright(d: Draft, rng: Random, kind: Dry, long: number): void {
  const count = 9;
  for (let k = 0; k < count; k++) {
    const a = k * 2.4;
    const q = Math.sqrt((k + 0.4) / count) * long * 0.2;
    const top: Vec3 = [Math.cos(a) * q, long * rng.range(0.86, 1.02), Math.sin(a) * q];
    matt(d, [0.4, 0.46, 0.26]);
    d.tube([[top[0] * 0.2, long * 0.1, top[2] * 0.2], top], 0.0025, 3);
    matt(d, toned(hueOf(kind, k), rng.range(0.85, 1.15)));
    if (kind === 'lavender')
      d.tube(
        [
          [top[0] * 0.8, long * 0.66, top[2] * 0.8],
          [top[0] * 0.92, long * 0.84, top[2] * 0.92],
          [top[0] * 1.04, top[1] + 0.02, top[2] * 1.04],
        ],
        (t) => (t === 0 ? 0.004 : t === 1 ? 0.002 : 0.012),
        3,
      );
    else orb(d, ...top, long * 0.07, { tall: kind === 'yarrow' ? 0.4 : 0.9, sides: 6, rows: 3 });
  }
}

/**
 * A flat front with four slopes around it, in x = 0 and facing x. That is cheaper than a whole box,
 * and nobody sees its back.
 */
export function front(d: Draft, hy: number, hz: number, out = 0.009, rim = 0.007): void {
  const at = (y: number, z: number, x: number): Vec3 => [x, y, z];
  const [iy, iz] = [hy - rim, hz - rim];
  const s = hy + hz;
  d.quad(at(-iy, iz, out), at(-iy, -iz, out), at(iy, -iz, out), at(iy, iz, out), s, 0.3);
  d.quad(at(-hy, hz, 0), at(-hy, -hz, 0), at(-iy, -iz, out), at(-iy, iz, out), s, 0.1);
  d.quad(at(iy, iz, out), at(iy, -iz, out), at(hy, -hz, 0), at(hy, hz, 0), s, 0.1);
  d.quad(at(-hy, hz, 0), at(-iy, iz, out), at(iy, iz, out), at(hy, hz, 0), s, 0.1);
  d.quad(at(-iy, -iz, out), at(-hy, -hz, 0), at(hy, -hz, 0), at(iy, -iz, out), s, 0.1);
}

/** Front of a small drawer with a knob. */
export function drawer(d: Draft, hy: number, hz: number, look: () => void, knob = brass): void {
  look();
  front(d, hy, hz);
  knob(d);
  orb(d, 0.021, 0, 0, 0.0115, { sides: 5, rows: 3 });
}

/** Row of bundles below a beam. They hang on both sides of it in turn. */
export function row(
  d: Draft,
  rng: Random,
  y: number,
  from: number,
  to: number,
  kinds: readonly Dry[],
  { pitch = 0.3, long = 0.46, side = 0.1 }: { pitch?: number; long?: number; side?: number } = {},
): void {
  const count = Math.floor((to - from) / pitch);
  for (let k = 0; k <= count; k++) {
    const x = from + ((k + 0.5) / (count + 1)) * (to - from) + rng.range(-0.03, 0.03);
    const z = (k % 2 ? 1 : -1) * side;
    iron(d);
    d.tube(
      [
        [x, y + 0.05, z * 0.72],
        [x, y + 0.04, z],
        [x, y - 0.01, z],
      ],
      0.0035,
      3,
    );
    bunch(
      d.at(x, y, z, rng.next() * TAU),
      rng,
      kinds[Math.floor(rng.next() * kinds.length)]!,
      long * rng.range(0.88, 1.12),
    );
  }
}

/** A flat board that is there only to carry something at a wall behind x = 0. */
export function board(d: Draft, y: number, half: number, deep = 0.2, seed = 0.4): void {
  wood(d, seed);
  slab(d, deep / 2, y - 0.026, 0, deep / 2, y, half, 0, { bevel: 0.005 });
}

/** Round picture in a hoop, as those for embroidery: a pressed plant between two panes of glass. */
export function hooped(d: Draft, rng: Random, y: number, z: number, r: number, kind: number): void {
  wood(d, kind * 0.17);
  const own = d.at(0, y, z, 0);
  own.tube(hoop(0.012, 0, 0, r, 20, [0, 0, 1], [0, 1, 0]), 0.011, 5);
  matt(own, kind % 2 ? [0.92, 0.88, 0.76] : WARM);
  face(
    own,
    Array.from({ length: 18 }, (_, k): Vec3 => {
      const a = (k / 18) * TAU;
      return [0.004, Math.sin(a) * r, -Math.cos(a) * r];
    }),
    1,
    0,
    0,
  );
  pressed(own, rng, (u, v) => [0.006, v, -u], r * 1.5, kind);
}
