import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { cross, fine, orb, unit } from '../street/craft.ts';
import { add, membrane, mix, skin, veins } from '../street/membrane.ts';
import { brass, glow, warmLine } from '../street/kinds.ts';
import { curve, lathe, TAU } from '../street/shapes.ts';
import { onPetal, type Petal, type Spiral } from './common.ts';

/** The living parts of the great vine: stems with ridges, leaves with veins, buds and tendrils. */

const GREEN: Vec3 = [0.36, 0.66, 0.24];
const WOODY: Vec3 = [0.46, 0.4, 0.2];

/** One place on a stem: its middle, the direction away from its axis and its radius. */
interface Slice {
  c: Vec3;
  out: Vec3;
  r: number;
}

/** Stem that winds around an axis. Its ridges turn with it, and knots swell where leaves grow. */
function stem(
  d: Draft,
  rows: number,
  sides: number,
  at: (t: number) => Slice,
  ridges: number,
  age: (t: number) => number,
): void {
  const slices = Array.from({ length: rows + 1 }, (_, j) => at(j / rows));
  const frames = slices.map(({ out }, j) => {
    const a = slices[Math.max(0, j - 1)]!.c;
    const b = slices[Math.min(rows, j + 1)]!.c;
    const way = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const along = out[0] * way[0] + out[1] * way[1] + out[2] * way[2];
    const side = unit(add(out, way, -along));
    return [side, cross(way, side)] as const;
  });
  let run = 0;
  let last = 0;
  d.use('plaster', GREEN, 0.25, 0.4);
  d.grid(
    sides,
    rows,
    true,
    (i, j, p) => {
      const { c, r } = slices[j]!;
      const [side, other] = frames[j]!;
      if (j !== last) {
        const before = slices[j - 1]!.c;
        run += Math.hypot(c[0] - before[0], c[1] - before[1], c[2] - before[2]);
        last = j;
      }
      const a = ((i % sides) / sides) * TAU;
      const wave = ridges ? Math.cos(ridges * a) : 0;
      const q = r * (1 + 0.075 * wave);
      const cs = Math.cos(a) * q;
      const sn = Math.sin(a) * q;
      p[0] = c[0] + side[0] * cs + other[0] * sn;
      p[1] = c[1] + side[1] * cs + other[1] * sn;
      p[2] = c[2] + side[2] * cs + other[2] * sn;
      p[3] = (i / sides) * 1.2;
      p[4] = run;
      p[5] = ridges ? 0.86 + 0.14 * wave : 0.95;
    },
    (i, j) => {
      const old = mix(GREEN, WOODY, age(j / rows));
      const f = ridges ? 1 + 0.2 * Math.cos((ridges * (i % sides) * TAU) / sides) : 1;
      return [old[0] * f, old[1] * f, old[2] * f * 0.96];
    },
  );
}

/** Leaf that carries the stairs. It rises with them and curls up beyond the hand rail. */
export function stairLeaf(d: Draft, stairs: Spiral, q: number, tone: number): void {
  const y = stairs.y + q * stairs.rise;
  const petal: Petal = {
    x: stairs.x,
    z: stairs.z,
    angle: stairs.from + stairs.step * q,
    spine: (t) => [
      0.8 + 4.55 * t,
      y - 1.5 + 1.31 * (Math.max(0, t) / 0.69) ** 0.55 + 0.42 * Math.max(0, (t - 0.69) / 0.31) ** 2,
    ],
    width: 1.75,
    cup: 0,
    belly: 0.72,
  };
  const at = (s: number, t: number): Vec3 => {
    const p = onPetal(petal, s, t);
    const r = Math.max(1, petal.spine(t)[0]);
    const flat = onPetal(petal, 0, t);
    // Sideways the leaf follows the slope of the stairs, so that it never cuts through a step.
    const wide = Math.sign(s) * Math.hypot(p[0] - flat[0], p[2] - flat[2]);
    const slope = (wide / r / stairs.step) * stairs.rise;
    const ripple = t > 0.7 ? 0.035 * Math.sin(t * 30 + tone * 9 + s) * s * s : 0;
    return [p[0], p[1] + slope + 0.09 * Math.abs(wide) * (t - 0.62) + ripple, p[2]];
  };
  skin(d, GREEN);
  const base: Vec3 = mix([0.2, 0.5, 0.16], [0.36, 0.66, 0.16], tone);
  const light: Vec3 = [base[0] * 1.7, base[1] * 1.45, base[2] * 1.3];
  membrane(
    d,
    at,
    d.by(4, 2, 1, 1),
    d.by(7, 3, 1, 1),
    0.045,
    (s, t) => mix(base, light, 0.25 * Math.abs(s) + 0.55 * t * t),
    (s, t) => mix([0.44, 0.76, 0.26], [0.8, 1.05, 0.42], 0.6 * t + 0.25 * Math.abs(s)),
  );
  if (d.lod > 0) return;
  fine(d, () => {
    skin(d, [0.86, 1.1, 0.5]);
    veins(d, at, { pairs: 4, wide: 0.045, lift: 0.006, under: 0.045 });
  });
}

/** Petal of the great blossom, deep pink at its root and nearly white at its edge. */
export function blossomPetal(d: Draft, petal: Petal, ring: number): void {
  const at = (s: number, t: number): Vec3 => {
    const p = onPetal(petal, s, t);
    return [p[0], p[1] + 0.12 * Math.sin(t * 9 + ring) * s * s * t, p[2]];
  };
  const root: Vec3 = [0.95, 0.2 + ring * 0.12, 0.34];
  const edge: Vec3 = [1.05, 0.72 + ring * 0.08, 0.72 + ring * 0.03];
  skin(d, edge);
  membrane(
    d,
    at,
    d.by(4, 2, 1, 1),
    d.by(6, 3, 1, 1),
    0.09,
    (s, t) => mix(root, edge, Math.min(1, t * 1.25 + 0.2 * s * s)),
    (s, t) =>
      mix([0.8, 0.95, 0.4], [1.35, 0.86 + ring * 0.06, 0.88], Math.min(1, t * 2.6 + 0.3 * s * s)),
  );
  if (d.lod > 0) return;
  if (ring === 0) {
    warmLine(d);
    // A line of light follows both edges and meets at the tip.
    for (const s of [-1, 1])
      d.tube(
        Array.from({ length: 6 }, (_, j) => at(s, 0.04 + (j / 5) * 0.95)),
        0.03,
        3,
      );
  }
  // The inner petals hide behind the outer ones.
  if (ring > 0) return;
  fine(d, () => {
    skin(d, [1.3, 0.52, 0.6]);
    veins(d, at, { pairs: 4, wide: 0.05, under: 0.09 });
  });
}

/** Green cup under the blossom, its pointed sepals and the lamps on their stamens. */
export function calyx(d: Draft, x: number, y: number, z: number): void {
  skin(d, [0.36, 0.6, 0.28]);
  lathe(
    d,
    x,
    z,
    [
      [0.3, y - 2.2],
      [0.95, y - 2.1],
      [1.12, y - 1.5],
      [1.05, y - 1.1],
      [1.28, y - 0.7],
      [1.6, y - 0.24],
      [1.2, y - 0.1],
    ],
    d.by(14, 8, 5, 4),
    { plain: true, shape: (a) => 1 + 0.05 * Math.cos(a * 5) },
  );
  if (d.lod > 1) return;
  const count = d.by(7, 5, 1, 1);
  for (let k = 0; k < count; k++) {
    const sepal: Petal = {
      x,
      z,
      angle: ((k + 0.5) / count) * TAU,
      spine: (t) => [1.1 + 2.5 * t, y - 0.35 + 1.15 * t - 1.6 * t ** 3],
      width: 1.35,
      cup: 0,
      belly: 0.55,
    };
    const at = (s: number, t: number): Vec3 => onPetal(sepal, s, t);
    skin(d, GREEN);
    membrane(
      d,
      at,
      2,
      d.by(6, 2, 1, 1),
      0.07,
      () => [0.3, 0.52, 0.22],
      (_, t) => mix([0.34, 0.58, 0.26], [0.6, 0.72, 0.34], t),
    );
  }
  if (d.lod > 0) return;
  // Stamens stand in the open flower, their tips glow.
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4;
    const far = 0.5 + 0.14 * k;
    const tip: Vec3 = [
      x + Math.cos(a) * far * 1.5,
      y + 3.3 - k * 0.08,
      z + Math.sin(a) * far * 1.5,
    ];
    skin(d, [1.05, 0.86, 0.5]);
    d.tube(
      [
        // From the bottom of the cup
        [x + Math.cos(a) * 0.4, y - 2.17, z + Math.sin(a) * 0.4],
        [x + Math.cos(a) * far * 0.8, y + 2, z + Math.sin(a) * far * 0.8],
        tip,
      ],
      (t) => 0.06 - 0.03 * t,
      3,
    );
    glow(d);
    orb(d, ...tip, 0.18, { sides: 5, rows: 3, tall: 1.4 });
  }
}

/** Shoots that wind around each other from the bed in the floor up to the blossom. */
export function shoots(d: Draft, x: number, z: number, floor: number, tall: number): void {
  const count = d.by(5, 4, 2, 1);
  const place =
    (k: number, share: number) =>
    (t: number): Slice => {
      const a = (k / count) * TAU + t * 9.4;
      const out: Vec3 = [Math.cos(a), 0, Math.sin(a)];
      const far = count === 1 ? 0 : 0.6 + 0.5 * Math.max(0, t - 0.86) * 3;
      const y = t * tall;
      // Knots, about two metres apart and at another height on each shoot
      const node = ((y + k * 0.83) / 1.9) % 1;
      const knot = 0.13 * Math.exp(-(((node - 0.5) * 1.9) ** 2) / 0.02);
      const foot = 0.12 * Math.exp(-y / 0.4);
      const r = count === 1 ? 1 : (0.43 - 0.2 * t) * (1 + knot) + foot;
      return { c: [x + out[0] * far, floor - 0.2 + y, z + out[2] * far], out, r: r * share };
    };
  const age = (t: number): number => Math.max(0, 1 - t * 3.2) ** 1.2;
  for (let k = 0; k < count; k++) {
    stem(d, d.by(26, 14, 5, 3), d.by(6, 4, 3, 3), place(k, d.lod ? 1 : 0.88), 0, age);
    if (d.lod > 0) continue;
    fine(d, () => {
      stem(d, 28, 12, place(k, 1), 3, age);
      // Buds and young leaves break out of the knots.
      for (let n = 1; n < tall / 1.9; n++) {
        const y = (n - 0.5) * 1.9 - k * 0.83 + 0.06;
        if (y < 1.2 || y > tall - 2.6 || (n + k) % 4) continue;
        const { c, out, r } = place(k, 1)(y / tall);
        bud(d, add(c, out, r * 0.9), out, n % 4 < 2);
      }
    });
  }
}

function bud(d: Draft, p: Vec3, out: Vec3, open: boolean): void {
  if (!open) {
    skin(d, [0.62, 0.78, 0.36]);
    const tip: Vec3 = add([p[0], p[1] + 0.2, p[2]], out, 0.13);
    d.tube(
      [
        p,
        add([p[0], p[1] + 0.05, p[2]], out, 0.07),
        add([p[0], p[1] + 0.12, p[2]], out, 0.11),
        tip,
      ],
      (t) => [0.05, 0.06, 0.05, 0][Math.round(t * 3)]!,
      6,
    );
    return;
  }
  const angle = Math.atan2(out[2], out[0]);
  for (const [turn, size] of [
    [-0.5, 0.5],
    [0.45, 0.72],
  ] as const) {
    const leaf: Petal = {
      x: p[0],
      z: p[2],
      angle: angle + turn,
      spine: (t) => [size * t, p[1] + size * (0.75 * t - 0.5 * t * t)],
      width: size * 0.55,
      cup: 0,
      belly: 0.7,
    };
    const at = (s: number, t: number): Vec3 => {
      const q = onPetal(leaf, s, t);
      return [q[0], q[1] + 0.12 * size * s * s, q[2]];
    };
    skin(d, GREEN);
    membrane(
      d,
      at,
      2,
      4,
      0.008,
      (s, t) => mix([0.26, 0.5, 0.18], [0.5, 0.72, 0.28], t * 0.7 + Math.abs(s) * 0.2),
      () => [0.52, 0.7, 0.36],
    );
  }
}

/** Roots that run from the shoots over the soil of the bed and dive into it. */
export function roots(d: Draft, x: number, z: number, y: number, reach: number): void {
  fine(d, () => {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + 0.2 * Math.sin(k * 5);
      const bend = 0.35 * Math.sin(k * 2.7);
      const at = (r: number, up: number, turn: number): Vec3 => [
        x + Math.cos(a + turn) * r,
        y + up,
        z + Math.sin(a + turn) * r,
      ];
      d.use('plaster', mix(WOODY, GREEN, (k % 3) * 0.18), 0.4, 0.3);
      d.tube(
        curve(
          [
            at(0.72, 0.42, 0),
            at(0.92, 0.16, bend * 0.3),
            at(reach * 0.86, 0.05, bend * 0.8),
            at(reach, -0.06, bend),
          ],
          6,
        ),
        (t) => 0.13 - 0.085 * t,
        5,
      );
    }
  });
}

/** Tendril that winds around a bar and ends in a curl. */
export function coilAround(
  d: Draft,
  at: Vec3,
  along: Vec3,
  r: number,
  turns: number,
  pitch = 0.07,
  thick = 0.016,
): void {
  const way = unit(along);
  const side = unit(cross(Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], way));
  const other = cross(way, side);
  const steps = Math.ceil(turns * 7);
  fine(d, () =>
    d.tube(
      Array.from({ length: steps + 1 }, (_, i): Vec3 => {
        const a = (i / steps) * turns * TAU;
        const run = (i / steps - 0.5) * turns * pitch;
        const q = r * (1 + 0.6 * Math.max(0, i / steps - 0.88) * 8);
        return [0, 1, 2].map(
          (n) => at[n]! + way[n]! * run + (side[n]! * Math.cos(a) + other[n]! * Math.sin(a)) * q,
        ) as unknown as Vec3;
      }),
      (t) => thick * (1 - 0.7 * t),
      3,
    ),
  );
}

/** Small lamp in a cup of brass, for the posts of hand rails. */
export function postLamp(d: Draft, [x, y, z]: Vec3, r = 0.07): void {
  brass(d);
  fine(d, () =>
    lathe(
      d,
      x,
      z,
      [
        [0, y - r * 0.9],
        [r * 0.7, y - r * 0.4],
        [r * 1.05, y + r * 0.15],
      ],
      6,
      { plain: true },
    ),
  );
  glow(d);
  orb(d, x, y + r * 0.45, z, r * 0.85, { sides: 7, rows: 4, tall: 1.15 });
}
