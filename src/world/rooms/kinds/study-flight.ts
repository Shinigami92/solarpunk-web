import { orb, rod, rope } from '../../street/craft.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import {
  GREY,
  DARK,
  WHITE,
  OCHRE,
  loft,
  matt,
  glaze,
  flap,
  type Flat,
  type Body,
} from './study-animals.ts';

/** Models of birds in the air. */

export interface Flyer extends Body {
  paint: (up: number, t: number) => Vec3;
  bill: { from: Flat; to: Flat; r: number; tint: Vec3 };
  eye: readonly [x: number, y: number, z: number, r: number];
  wing: {
    x: number;
    y: number;
    span: number;
    chord: number;
    /** How far the tip lies behind the shoulder. */
    sweep: number;
    /** Broad wings end in single feathers, the others in a point. */
    fingers: boolean;
    paint: (u: number, v: number, under: boolean) => Vec3;
  };
  tail: { x: number; y: number; long: number; wide: number; fork: number; tint: Vec3 };
  /** Legs that trail behind the tail. */
  legs?: { from: Flat; to: Flat; tint: Vec3 };
}

/** Cranes stretch their neck and their legs. */
export const CRANE: Flyer = {
  line: [
    [-0.36, 0.01],
    [-0.2, 0],
    [0, -0.01],
    [0.16, 0.005],
    [0.32, 0.03],
    [0.48, 0.035],
    [0.58, 0.04],
    [0.64, 0.036],
  ],
  high: [0.015, 0.06, 0.085, 0.065, 0.026, 0.02, 0.03, 0.014],
  wide: [0.03, 0.065, 0.085, 0.06, 0.024, 0.019, 0.026, 0.012],
  sides: 9,
  rows: 18,
  paint: (up, t) => {
    if (t > 0.86) return up > 0.6 ? [0.7, 0.06, 0.04] : up > -0.3 ? WHITE : DARK;
    if (t > 0.56) return up > 0.3 ? WHITE : DARK;
    return [0.86, 0.87, 0.86];
  },
  bill: { from: [0.62, 0.036], to: [0.76, 0.026], r: 0.012, tint: [0.42, 0.4, 0.3] },
  eye: [0.595, 0.048, 0.02, 0.008],
  wing: {
    x: 0.1,
    y: 0.045,
    span: 0.8,
    chord: 0.27,
    sweep: 0.14,
    fingers: true,
    paint: (u, v) => (v > 0.62 || u > 0.78 ? DARK : [0.88, 0.89, 0.88]),
  },
  tail: { x: -0.3, y: 0.01, long: 0.14, wide: 0.09, fork: 0, tint: [0.3, 0.32, 0.35] },
  legs: { from: [-0.22, -0.035], to: [-0.72, 0], tint: [0.08, 0.08, 0.09] },
};

/** Herons pull their head back between the shoulders. */
export const HERON: Flyer = {
  line: [
    [-0.34, 0.02],
    [-0.2, 0.01],
    [0, 0],
    [0.15, -0.01],
    [0.235, -0.055],
    [0.275, 0],
    [0.235, 0.06],
    [0.3, 0.085],
    [0.36, 0.08],
  ],
  high: [0.012, 0.055, 0.082, 0.068, 0.042, 0.034, 0.032, 0.03, 0.013],
  wide: [0.025, 0.06, 0.08, 0.062, 0.036, 0.03, 0.027, 0.025, 0.011],
  sides: 9,
  rows: 22,
  paint: (up, t) => {
    if (t > 0.84) return up > 0.2 && up < 0.95 ? DARK : WHITE;
    if (t > 0.4) return [0.8, 0.81, 0.79];
    return up > -0.3 ? GREY : [0.7, 0.72, 0.72];
  },
  bill: { from: [0.35, 0.08], to: [0.55, 0.066], r: 0.0145, tint: OCHRE },
  eye: [0.325, 0.093, 0.02, 0.008],
  wing: {
    x: 0.13,
    y: 0.045,
    span: 0.86,
    chord: 0.34,
    sweep: 0.08,
    fingers: true,
    paint: (u, v, under) => {
      if (v > 0.55 || u > 0.72) return [0.075, 0.085, 0.11];
      return under ? [0.5, 0.55, 0.6] : GREY;
    },
  },
  tail: { x: -0.28, y: 0.02, long: 0.13, wide: 0.1, fork: 0, tint: GREY },
  legs: { from: [-0.2, -0.03], to: [-0.72, 0.015], tint: [0.45, 0.34, 0.16] },
};

/** Tern: narrow wings, a black cap and a forked tail. */
export const TERN: Flyer = {
  line: [
    [-0.24, 0.01],
    [-0.1, 0],
    [0.05, 0],
    [0.17, 0.01],
    [0.26, 0.015],
  ],
  high: [0.01, 0.036, 0.05, 0.042, 0.012],
  wide: [0.014, 0.038, 0.048, 0.038, 0.011],
  sides: 9,
  rows: 13,
  paint: (up, t) => (t > 0.68 && up > 0.05 ? DARK : WHITE),
  bill: { from: [0.25, 0.013], to: [0.36, 0.004], r: 0.011, tint: [0.8, 0.12, 0.04] },
  eye: [0.225, 0.022, 0.024, 0.006],
  wing: {
    x: 0.09,
    y: 0.025,
    span: 0.62,
    chord: 0.15,
    sweep: 0.3,
    fingers: false,
    paint: (u, v, under) => {
      if (u > 0.86 || (under && v > 0.85 && u > 0.5)) return [0.2, 0.22, 0.25];
      return under ? WHITE : [0.66, 0.71, 0.76];
    },
  },
  tail: { x: -0.2, y: 0.01, long: 0.26, wide: 0.1, fork: 0.8, tint: WHITE },
};

/**
 * A bird in the air. `up` lifts the tips of its wings, from about -0.3 to 0.6.
 * Its size counts for the lines of `Flyer`, which are close to a metre.
 */
export function flying(d: Draft, bird: Flyer, up: number): void {
  loft(d, bird, bird.paint);
  const { bill, eye, wing, tail, legs } = bird;
  glaze(d, bill.tint);
  d.tube(
    [
      [...bill.from, 0],
      [(bill.from[0] + bill.to[0]) / 2, (bill.from[1] + bill.to[1]) / 2 + 0.002, 0],
      [...bill.to, 0],
    ],
    (t) => bill.r * (1 - t * 0.92),
    6,
  );
  glaze(d, [0.02, 0.015, 0.012]);
  for (const side of [-1, 1]) orb(d, eye[0], eye[1], side * eye[2], eye[3], { sides: 5, rows: 3 });
  const n = 12;
  const m = 4;
  const place = (u: number, v: number, side: number): Vec3 => {
    const wrist = Math.sin(Math.min(1, u / 0.42) * (Math.PI / 2)) * 0.1 * wing.span;
    const lead = wing.x + wrist - wing.sweep * Math.max(0, (u - 0.38) / 0.62) ** 1.35;
    const chord =
      wing.chord *
      (wing.fingers
        ? (1 - 0.18 * u) * (u < 0.75 ? 1 : 1 - 0.28 * ((u - 0.75) / 0.25) ** 2)
        : (1 - 0.15 * u) * (1 - 0.97 * u ** 2.4));
    // The ends of the feathers make the rear edge uneven.
    const uneven = v === 1 ? 0.045 * wing.chord * (Math.round(u * n) % 2) : 0;
    const arch = 0.09 * wing.chord * Math.sin(Math.PI * v ** 0.7) * (1 - 0.5 * u);
    return [
      lead - v * chord - uneven,
      wing.y + wing.span * (up * (1.5 * u - 0.75 * u * u) + 0.064 * Math.sin(u * 2.4)) + arch,
      side * (0.035 + wing.span * u * (1 - 0.18 * up * up)),
    ];
  };
  for (const side of [-1, 1]) {
    for (const under of [false, true]) {
      const back = side > 0 !== under;
      const way = (i: number): number => (back ? 1 - i / n : i / n);
      d.use('plaster', [1, 1, 1], 0.05, 0.4);
      d.grid(
        n,
        m,
        false,
        (i, j, p) => {
          p.set(place(way(i), j / m, side));
          if (under) p[1] = p[1]! - (j === 0 || j === m ? 0.001 : 0.009);
          p[3] = 0.55 + i * 0.002;
          p[4] = 1.5 + j * 0.01;
        },
        (i, j) => wing.paint(way(i), j / m, under),
      );
    }
    if (!wing.fingers) continue;
    matt(d, wing.paint(1, 1, false));
    for (let k = 0; k < 6; k++) {
      const v = k / 5;
      const [x, y, z] = place(0.97, 0.06 + v * 0.88, side);
      const a = 0.34 - 1.25 * v;
      const long = wing.chord * (0.8 - 0.35 * v * v);
      const w = wing.chord * 0.085;
      const [dx, dz] = [Math.sin(a), Math.cos(a) * side];
      const rise = long * (0.12 + up * 0.35);
      const mid = (s: number): Vec3 => [
        x + dx * long * 0.55 - s * dz * w,
        y + rise * 0.4,
        z + dz * long * 0.55 + s * dx * w,
      ];
      flap(d, [x, y, z], mid(-1), mid(1));
      flap(d, mid(-1), [x + dx * long, y + rise, z + dz * long], mid(1));
    }
  }
  matt(d, tail.tint);
  const feathers = 6;
  const end = (k: number): Vec3 => {
    const s = (k / feathers) * 2 - 1;
    const long = tail.long * (1 - tail.fork * (1 - Math.abs(s)) - (tail.fork ? 0 : 0.18 * s * s));
    return [tail.x - long, tail.y, s * tail.wide];
  };
  for (let k = 0; k < feathers; k++)
    flap(d, [tail.x + 0.06, tail.y + 0.004, 0], end(k), end(k + 1));
  if (!legs) return;
  matt(d, legs.tint);
  for (const z of [-0.022, 0.022]) {
    d.tube(
      [
        [...legs.from, z],
        [(legs.from[0] + legs.to[0]) / 2, (legs.from[1] + legs.to[1]) / 2, z * 0.8],
        [...legs.to, z * 0.7],
      ],
      0.0085,
      5,
    );
    for (const spread of [-0.03, 0, 0.03])
      d.tube(
        [
          [...legs.to, z * 0.7],
          [legs.to[0] - 0.09, legs.to[1] - 0.012, z * 0.7 + spread],
        ],
        0.005,
        3,
      );
  }
}

/** Two cords from the back of a model up to the ceiling. */
export function cords(d: Draft, x: number, y: number, top: number): void {
  rope(d);
  for (const s of [-1, 1]) rod(d, [x + s * 0.09, y, 0], [x + s * 0.02, top, 0], 0.0022, 3);
}
