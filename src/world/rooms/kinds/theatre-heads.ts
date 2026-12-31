import { orb, slab } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { lathe, TAU } from '../../street/shapes.ts';
import { hash } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { flap } from './study-animals.ts';

/**
 * Puppets of carved wood and cloth. They are drawn about one metre tall, look along x and stand on
 * the origin. `strung` makes them as small as they are and hangs them on their strings.
 */

export const INK: Vec3 = [0.03, 0.03, 0.035];
export const CREAM: Vec3 = [0.95, 0.9, 0.78];
export const GOLD: Vec3 = [0.92, 0.64, 0.14];
export const RED: Vec3 = [0.74, 0.1, 0.08];
export const LEAF: Vec3 = [0.16, 0.42, 0.1];

/** Paint on wood: smooth, but not as shiny as a glaze. */
export const painted = (d: Draft, tint: Vec3): void => void d.use('plaster', tint, 0.05, 0.4);
export const cloth = (d: Draft, tint: Vec3, striped = false): void =>
  void d.use('fabric', tint, 0.1, striped ? 0.1 : 0.05, 0.95);

/** Where the hands are, seen from the shoulders: forward, up and out. */
export interface Pose {
  left?: Vec3;
  right?: Vec3;
  /** How far the knees are bent, for those who dance. */
  step?: number;
}

export type Puppet = (d: Draft, pose: Pose) => void;

export type Hat =
  | 'crown'
  | 'radish'
  | 'leaves'
  | 'point'
  | 'cap'
  | 'straw'
  | 'bun'
  | 'curls'
  | 'helmet'
  | 'scarf'
  | 'none';

export interface Folk {
  skin: Vec3;
  robe: Vec3;
  /** Hem, cuffs and collar. */
  trim: Vec3;
  hair: Vec3;
  hat: Hat;
  hatTint?: Vec3;
  /** Trousers instead of a long robe. */
  legs?: Vec3;
  nose?: number;
  beard?: boolean;
  /** Only a neck, for those who get another head. */
  headless?: boolean;
  striped?: boolean;
  /** What the right hand holds. */
  holds?: (d: Draft, hand: Vec3) => void;
}

export const HEAD = 0.8;
export const R = 0.125;

export function eyes(d: Draft, y: number, z: number, x: number, r = 0.021, sleepy = false): void {
  for (const side of [-1, 1]) {
    painted(d, [0.97, 0.96, 0.9]);
    orb(d, x, y, side * z, r, { sides: 7, rows: 4 });
    painted(d, INK);
    if (sleepy) slab(d, x + r * 0.7, y - r * 0.2, side * z, r * 0.4, y + r * 0.1, r * 1.05);
    else orb(d, x + r * 0.62, y, side * z * 0.98, r * 0.55, { sides: 6, rows: 4 });
  }
}

export function smile(
  d: Draft,
  x: number,
  y: number,
  wide: number,
  tint: Vec3 = [0.45, 0.08, 0.06],
): void {
  painted(d, tint);
  d.tube(
    [-1, -0.5, 0, 0.5, 1].map((s): Vec3 => [
      x - wide * wide * s * s * 3.6,
      y + wide * 0.5 * s * s,
      s * wide,
    ]),
    0.0065,
    4,
  );
}

export function hat(d: Draft, kind: Hat, tint: Vec3, hair: Vec3, seed: number): void {
  const top = HEAD + R;
  const crest = (tone: Vec3, low: number): void => {
    painted(d, tone);
    lathe(
      d,
      -0.012,
      0,
      [
        [R * 1.03, HEAD + low],
        [R * 1.1, HEAD + 0.05],
        [R * 0.86, HEAD + 0.105],
        [R * 0.4, HEAD + 0.138],
        [0, HEAD + 0.142],
      ],
      12,
      { plain: true },
    );
  };
  if (kind !== 'leaves' && kind !== 'helmet' && kind !== 'none') crest(hair, 0.012);
  if (kind === 'crown') {
    painted(d, GOLD);
    d.grid(
      10,
      1,
      true,
      (i, j, p) => {
        const a = (-(i % 10) / 10) * TAU;
        const q = 0.088 + j * 0.014;
        p.set([
          Math.cos(a) * q - 0.012,
          top - 0.012 + j * (i % 2 ? 0.085 : 0.035),
          Math.sin(a) * q,
          0.5,
          1.5,
        ]);
      },
      undefined,
    );
    for (let k = 0; k < 5; k++) {
      const a = -((k * 2 + 1) / 10) * TAU;
      painted(d, RED);
      orb(d, Math.cos(a) * 0.104 - 0.012, top + 0.08, Math.sin(a) * 0.104, 0.013, {
        sides: 6,
        rows: 3,
      });
    }
  } else if (kind === 'radish') radishCrown(d, top - 0.03);
  else if (kind === 'leaves') {
    // Hair of leaves that stands up like a bush
    painted(d, times(LEAF, 0.6));
    orb(d, -0.035, HEAD + 0.05, 0, R * 1.05, { sides: 9, rows: 6 });
    for (let k = 0; k < 46; k++) {
      const h = 1 - ((k + 0.5) / 46) * 1.15;
      const a = k * 2.4;
      const q = Math.sqrt(1 - h * h);
      const n: Vec3 = [Math.cos(a) * q, h, Math.sin(a) * q];
      if (n[0] > 0.45 && h < 0.45) continue;
      const tone = 0.75 + 0.7 * (hash(seed, k) / 2 ** 32);
      leafAt(d, [-0.03 + n[0] * R, HEAD + 0.045 + n[1] * R, n[2] * R], n, 0.085, [
        LEAF[0] * tone,
        LEAF[1] * tone,
        LEAF[2] * tone,
      ]);
    }
    painted(d, [0.95, 0.5, 0.6]);
    for (const [a, b] of [
      [0.05, 0.075],
      [-0.03, -0.1],
    ] as const)
      orb(d, a, HEAD + 0.155, b, 0.022, { tall: 0.7, sides: 7, rows: 4 });
  } else if (kind === 'point') {
    painted(d, tint);
    lathe(
      d,
      -0.012,
      0,
      [
        [0.185, top - 0.045],
        [0.18, top - 0.032],
        [0.1, top - 0.02],
        [0.06, top + 0.1],
        [0.022, top + 0.2],
        [0, top + 0.26],
      ],
      12,
      { plain: true },
    );
  } else if (kind === 'cap') {
    painted(d, tint);
    lathe(
      d,
      -0.012,
      0,
      [
        [0.13, top - 0.055],
        [0.15, top - 0.005],
        [0.13, top + 0.03],
        [0, top + 0.04],
      ],
      12,
      { plain: true },
    );
    painted(d, INK);
    slab(d, 0.13, top - 0.06, 0, 0.045, top - 0.048, 0.075, 0, { bevel: 0.004 });
  } else if (kind === 'straw') {
    painted(d, [0.86, 0.64, 0.3]);
    lathe(
      d,
      -0.012,
      0,
      [
        [0.21, top - 0.05],
        [0.2, top - 0.035],
        [0.115, top - 0.025],
        [0.1, top + 0.05],
        [0, top + 0.065],
      ],
      14,
      { plain: true },
    );
  } else if (kind === 'bun') {
    painted(d, hair);
    orb(d, -0.05, top + 0.035, 0, 0.055, { sides: 8, rows: 5 });
    for (const side of [-1, 1])
      orb(d, -0.02, HEAD - 0.01, side * 0.115, 0.045, { tall: 1.5, sides: 7, rows: 4 });
  } else if (kind === 'curls') {
    painted(d, hair);
    for (let k = 0; k < 13; k++) {
      const a = k * 2.4;
      const h = 0.95 - (k / 13) * 0.9;
      const q = Math.sqrt(1 - h * h);
      if (Math.cos(a) * q > 0.6 && h < 0.5) continue;
      orb(
        d,
        Math.cos(a) * q * 0.12 - 0.02,
        HEAD + 0.03 + h * 0.12,
        Math.sin(a) * q * 0.125,
        0.052,
        { sides: 6, rows: 4 },
      );
    }
  } else if (kind === 'helmet') {
    painted(d, [0.9, 0.92, 0.92]);
    lathe(
      d,
      -0.03,
      0,
      [
        [0.15, HEAD - 0.12],
        [0.17, HEAD - 0.02],
        [0.165, HEAD + 0.06],
        [0.1, HEAD + 0.155],
        [0, HEAD + 0.17],
      ],
      13,
      { plain: true, shape: (a) => (Math.cos(a) > 0.6 ? 0.72 : 1) },
    );
    brass(d);
    d.tube(
      [
        [-0.03, HEAD + 0.16, 0.05],
        [-0.03, HEAD + 0.24, 0.06],
      ],
      0.004,
      4,
    );
    orb(d, -0.03, HEAD + 0.25, 0.06, 0.015, { sides: 6, rows: 4 });
  } else if (kind === 'scarf') {
    cloth(d, tint, true);
    lathe(
      d,
      -0.02,
      0,
      [
        [0.11, HEAD - 0.13],
        [0.145, HEAD - 0.03],
        [0.146, HEAD + 0.06],
        [0.1, HEAD + 0.135],
        [0, HEAD + 0.155],
      ],
      12,
      { plain: true, shape: (a) => (Math.cos(a) > 0.55 ? 0.8 : 1) },
    );
    cloth(d, tint);
    for (const s of [-1, 1])
      flap(d, [0.09, HEAD - 0.12, 0], [0.13, HEAD - 0.2, s * 0.06], [0.12, HEAD - 0.14, s * 0.07]);
  }
}

export const times = ([r, g, b]: Vec3, by: number): Vec3 => [r * by, g * by, b * by];

/** One leaf that grows out into a direction. */
export function leafAt(d: Draft, at: Vec3, n: Vec3, long: number, tint: Vec3): void {
  const side: Vec3 = Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [-n[2], 0, n[0]];
  const wide = long * 0.32;
  const tip: Vec3 = [at[0] + n[0] * long, at[1] + n[1] * long + long * 0.15, at[2] + n[2] * long];
  const m = (s: number): Vec3 => [
    at[0] + n[0] * long * 0.5 + side[0] * wide * s,
    at[1] + n[1] * long * 0.5 + side[1] * wide * s,
    at[2] + n[2] * long * 0.5 + side[2] * wide * s,
  ];
  painted(d, tint);
  flap(d, at, m(-1), m(1));
  flap(d, m(-1), tip, m(1));
}

/** Half a radish that sits on a head like a crown, with its leaves on top. */
export function radishCrown(d: Draft, y: number): void {
  const n = 14;
  // Its rim is cut in points, which show how white it is inside.
  painted(d, [0.78, 0.06, 0.2]);
  d.grid(
    n,
    4,
    true,
    (i, j, p) => {
      const a = (-(i % n) / n) * TAU;
      const t = j / 4;
      const q = 0.112 * Math.cos(t * 1.35) ** 0.7 + 0.004;
      p.set([
        Math.cos(a) * q - 0.012,
        y + (j === 0 ? (i % 2 ? -0.012 : 0.028) : 0.028 + t * 0.115),
        Math.sin(a) * q,
        0.5 + i * 0.01,
        1.5,
      ]);
    },
    (_, j) => (j === 0 ? [0.97, 0.93, 0.9] : j > 3 ? [0.62, 0.1, 0.24] : [0.78, 0.06, 0.2]),
  );
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05;
    leafAt(
      d,
      [-0.012, y + 0.135, 0],
      [Math.cos(a) * 0.5, 0.86, Math.sin(a) * 0.5],
      0.13 + (k % 2) * 0.03,
      times(LEAF, 0.9 + (k % 3) * 0.25),
    );
  }
}
