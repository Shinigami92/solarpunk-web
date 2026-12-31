import { cross, iron, orb, piece, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, disc, face, hoop, TAU, type Profile } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { flat, glaze, matt, mix, shade, turned } from './home-things.ts';
import { leaning, posed, UP } from './workshop-things.ts';

/** The large instruments of the star rooms: the telescope, and the sun with its family. */

export const GOLD: Vec3 = [1.0, 0.68, 0.24];
export const NIGHT: Vec3 = [0.05, 0.1, 0.24];

/** Flat hoop with edges. `u` and `v` span its plane, and it is `wide` across that plane. */
export function band(
  d: Draft,
  o: Vec3,
  u: Vec3,
  v: Vec3,
  r: number,
  wide: number,
  thick: number,
  n = 40,
): void {
  const w = cross(u, v);
  const at = (k: number, q: number, s: number): Vec3 => {
    const a = (k / n) * TAU;
    const [c, e] = [Math.cos(a) * q, Math.sin(a) * q];
    return [
      o[0] + u[0] * c + v[0] * e + w[0] * s,
      o[1] + u[1] * c + v[1] * e + w[1] * s,
      o[2] + u[2] * c + v[2] * e + w[2] * s,
    ];
  };
  const [q, h] = [r - thick, wide / 2];
  for (let k = 0; k < n; k++) {
    d.quad(at(k, r, -h), at(k + 1, r, -h), at(k + 1, r, h), at(k, r, h));
    d.quad(at(k + 1, q, -h), at(k, q, -h), at(k, q, h), at(k + 1, q, h));
    d.quad(at(k, q, h), at(k, r, h), at(k + 1, r, h), at(k + 1, q, h));
    d.quad(at(k, r, -h), at(k, q, -h), at(k + 1, q, -h), at(k + 1, r, -h));
  }
}

/** Part of a tube along x, with a flat end where it is wider than its neighbour. */
function drum(d: Draft, a: number, b: number, r: number, q = r, ends = true, sides = 24): void {
  d.tube(
    [
      [a, 0, 0],
      [b, 0, 0],
    ],
    (t) => r + (q - r) * t,
    sides,
  );
  if (!ends) return;
  for (const [x, s, way] of [
    [a, r, -1],
    [b, q, 1],
  ] as const)
    face(
      d,
      Array.from({ length: sides }, (_, k): Vec3 => [
        x,
        Math.sin((k / sides) * TAU) * s,
        Math.cos((k / sides) * TAU) * s,
      ]),
      way,
      0,
      0,
    );
}

/** Height at which the great telescope turns, and the angle at which it looks up along x. */
export const AIM = { high: 1.7, angle: 0.84 } as const;

/** Great telescope on its pier. It stands on a round stage that has the marks of a compass. */
export function greatTelescope(x: number, z: number, turn: number): Piece {
  const stage = 1.5;
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      ...[0, 1, 2, 3].map((k) => ({
        x: 0,
        z: 0,
        turn: (k / 8) * TAU,
        hx: stage,
        hz: stage * 0.41,
        top: 0.13,
        walkable: true,
      })),
      { x: 0, z: 0, hx: 0.24, hz: 0.24, top: 2 },
      { x: -0.5, z: 0, hx: 0.3, hz: 0.14, top: 1.5, bottom: 0.7 },
    ],
    draw(d) {
      // The stage
      wood(d, 0.35);
      turned(
        d,
        0,
        0,
        0,
        [
          [stage, 0],
          [stage, 0.1],
          [stage - 0.02, 0.13],
        ],
        44,
      );
      disc(d, 0, 0.13, 0, stage - 0.019, 44);
      brass(d);
      for (const q of [stage - 0.09, stage - 0.27])
        band(d, [0, 0.132, 0], [0, 0, 1], [1, 0, 0], q, 0.006, 0.018, 44);
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * TAU;
        const long = k % 9 === 0 ? 0.13 : k % 3 === 0 ? 0.08 : 0.045;
        const q = stage - 0.105 - long / 2;
        slab(
          d,
          Math.cos(a) * q,
          0.13,
          Math.sin(a) * q,
          long / 2,
          0.134,
          k % 9 === 0 ? 0.012 : 0.006,
          a,
          flat,
        );
      }
      // The pier: cast, painted, with rings of brass
      glaze(d, [0.05, 0.22, 0.24]);
      turned(
        d,
        0,
        0.13,
        0,
        [
          [0.36, 0],
          [0.35, 0.05],
          [0.24, 0.1],
          [0.17, 0.26],
          [0.13, 0.7],
          [0.125, 1.02],
          [0.17, 1.1],
          [0.17, 1.16],
          [0, 1.17],
        ],
        20,
      );
      brass(d);
      for (const [y, r] of [
        [0.2, 0.33],
        [0.44, 0.175],
        [1.12, 0.145],
      ] as const)
        turned(
          d,
          0,
          y,
          0,
          [
            [r * 0.94, 0],
            [r, 0.008],
            [r, 0.034],
            [r * 0.9, 0.042],
          ],
          20,
        );
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        orb(d, Math.cos(a) * 0.305, 0.195, Math.sin(a) * 0.305, 0.022, {
          sides: 6,
          rows: 4,
          tall: 0.6,
        });
      }
      // Fork, and the wheel with the degrees
      glaze(d, [0.05, 0.22, 0.24]);
      slab(d, 0, 1.28, 0, 0.12, 1.36, 0.23, 0, { bevel: 0.014 });
      for (const s of [-1, 1])
        slab(d, 0, 1.33, s * 0.215, 0.07, AIM.high + 0.08, 0.026, 0, { bevel: 0.012 });
      brass(d);
      rod(d, [0, AIM.high, -0.33], [0, AIM.high, 0.3], 0.03, 10);
      const wheel: Vec3 = [0, AIM.high, 0.275];
      band(d, wheel, [1, 0, 0], UP, 0.3, 0.03, 0.035, 36);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.4;
        rod(d, wheel, [Math.cos(a) * 0.27, AIM.high + Math.sin(a) * 0.27, 0.275], 0.011, 5);
      }
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * TAU;
        piece(
          d,
          [Math.cos(a) * 0.308, AIM.high + Math.sin(a) * 0.308, 0.275],
          [Math.cos(a), Math.sin(a), 0],
          [-Math.sin(a), Math.cos(a), 0],
          [0.012, 0.014, 0.014],
          flat,
        );
      }
      orb(d, 0, AIM.high, -0.35, 0.075, { sides: 12, rows: 7 });

      posed(d, [0, AIM.high, 0], ...leaning(AIM.angle), (own) => {
        own.use('brass', [1, 0.8, 0.52], 0.1, 0.4);
        drum(own, -0.56, 0.72, 0.145, 0.145);
        drum(own, 0.72, 1.32, 0.178, 0.178);
        drum(own, -0.92, -0.5, 0.082, 0.082);
        glaze(own, [0.06, 0.13, 0.26]);
        drum(own, -0.4, -0.12, 0.149, 0.149, false);
        drum(own, 0.14, 0.62, 0.149, 0.149, false);
        brass(own);
        for (const [a, b, r] of [
          [-0.58, -0.54, 0.158],
          [-0.42, -0.39, 0.155],
          [-0.13, -0.09, 0.158],
          [0.1, 0.14, 0.158],
          [0.61, 0.64, 0.155],
          [0.7, 0.74, 0.188],
          [1.29, 1.35, 0.192],
          [-0.94, -0.9, 0.093],
        ] as const)
          drum(own, a, b, r);
        // The glass looks at the sky.
        glaze(own, [0.05, 0.1, 0.2]);
        orb(own, 1.33, 0, 0, 0.165, { sides: 16, rows: 6, tall: 1 });
        brass(own);
        band(own, [1.352, 0, 0], [0, 1, 0], [0, 0, 1], 0.192, 0.03, 0.028, 24);
        // Eyepiece that bends up to whoever looks through it
        rod(own, [-0.99, -0.02, 0], [-0.99, 0.13, 0], 0.036, 12);
        drum(own, -1.03, -0.92, 0.052);
        glaze(own, [0.03, 0.03, 0.035]);
        rod(own, [-0.99, 0.13, 0], [-0.99, 0.165, 0], 0.044, 12);
        brass(own);
        for (const s of [-1, 1]) {
          rod(own, [-0.72, 0, 0], [-0.72, 0, s * 0.15], 0.012, 6);
          rod(own, [-0.72, 0, s * 0.13], [-0.72, 0, s * 0.155], 0.034, 12);
        }
        // Small telescope that finds the way for the large one
        rod(own, [-0.6, 0.235, 0.03], [-0.02, 0.235, 0.03], 0.032, 12);
        rod(own, [-0.02, 0.235, 0.03], [0.05, 0.235, 0.03], 0.042, 12);
        for (const a of [-0.48, -0.1]) rod(own, [a, 0.13, 0.015], [a, 0.21, 0.028], 0.012, 6);
        rod(own, [0.02, -0.14, 0], [0.02, -0.34, 0], 0.016, 6);
        iron(own);
        rod(own, [0.02, -0.3, -0.05], [0.02, -0.3, 0.05], 0.07, 14);
      });
      // Rod with a wheel, so that a finger turns all of it
      brass(d);
      rod(d, [-0.02, 1.33, 0.27], [-0.62, 1.12, 0.3], 0.009, 5);
      d.tube(hoop(-0.62, 1.12, 0.3, 0.075, 16, [0.33, 0.94, 0], [0, 0, 1]), 0.009, 5);
    },
  };
}

interface Planet {
  reach: number;
  r: number;
  a: number;
  tint: Vec3;
}

const FAMILY: readonly Planet[] = [
  { reach: 0.34, r: 0.026, a: 0.5, tint: [0.62, 0.56, 0.5] },
  { reach: 0.47, r: 0.04, a: 2.6, tint: [0.93, 0.76, 0.46] },
  { reach: 0.61, r: 0.044, a: -0.35, tint: [0.12, 0.42, 0.86] },
  { reach: 0.74, r: 0.033, a: 4.1, tint: [0.8, 0.28, 0.14] },
  { reach: 0.9, r: 0.1, a: 1.45, tint: [0.86, 0.66, 0.46] },
  { reach: 1.05, r: 0.08, a: 3.35, tint: [0.92, 0.78, 0.5] },
  { reach: 1.18, r: 0.058, a: 5.35, tint: [0.56, 0.82, 0.82] },
  { reach: 1.3, r: 0.055, a: 2.1, tint: [0.2, 0.32, 0.78] },
];

/** Planet with bands, as somebody has painted it by hand. */
function globeOf(d: Draft, [x, y, z]: Vec3, r: number, tint: Vec3, k: number): void {
  const [sides, rows] = r > 0.05 ? [16, 10] : [11, 7];
  d.use('ceramic', tint, 0.03, 0.3);
  d.grid(
    sides,
    rows,
    true,
    (i, j, p) => {
      const a = (-(i % sides) / sides) * TAU;
      const b = (j / rows - 0.5) * Math.PI;
      p.set([
        x + Math.cos(a) * Math.cos(b) * r,
        y + Math.sin(b) * r,
        z + Math.sin(a) * Math.cos(b) * r,
        0.5 + i * 0.004,
        1.5 + j * 0.004,
      ]);
    },
    (i, j) => {
      if (k === 2) return Math.sin((i % sides) * 1.7 + j * 2.1) > 0.45 ? [0.3, 0.56, 0.26] : tint;
      if (k === 4 && j === 4 && i % sides < 3) return [0.76, 0.26, 0.16];
      return k > 3
        ? shade(tint, 0.82 + 0.09 * ((j * 3) % 4))
        : shade(tint, 0.95 + 0.07 * ((i + j) % 2));
    },
  );
}

/** The sun with its family: balls on arms of brass between tall rings. We are the small blue one. */
export function orrery(x: number, z: number): Piece {
  const y = 1.46;
  const wide = 1.42;
  return {
    x,
    z,
    large: true,
    glow: { y: y + 0.1, power: 2.2 },
    more: [0, 1, 2, 3].map((k) => ({
      x: 0,
      z: 0,
      turn: (k / 8) * TAU,
      hx: wide - 0.06,
      hz: 0.56,
      top: 1.7,
    })),
    draw(d) {
      // Foot of dark wood with four lions' paws
      d.use('beam', [0.56, 0.4, 0.3], 0.1, 0.4);
      turned(
        d,
        0,
        0,
        0,
        [
          [0.62, 0.02],
          [0.62, 0.1],
          [0.56, 0.13],
          [0.3, 0.17],
          [0.2, 0.28],
          [0.13, 0.5],
          [0.17, 0.72],
          [0.3, 0.8],
          [0.3, 0.84],
          [0, 0.845],
        ],
        28,
      );
      brass(d);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + TAU / 8;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        orb(d, c * 0.6, 0.05, s * 0.6, 0.062, { sides: 9, rows: 5, tall: 0.8 });
        d.tube(
          curve(
            [
              [c * 0.28, 0.2, s * 0.28],
              [c * 0.75, 0.32, s * 0.75],
              [c * 1.05, 0.62, s * 1.05],
              [c * (wide - 0.02), y - 0.52, s * (wide - 0.02)],
            ],
            9,
          ),
          0.022,
          6,
        );
      }
      // Wheels that move everything
      const gears: readonly (readonly [px: number, pz: number, r: number, h: number])[] = [
        [0, 0, 0.27, 0.87],
        [0.2, 0.1, 0.13, 0.9],
        [-0.16, 0.16, 0.12, 0.9],
        [0, 0, 0.17, 0.95],
        [0, 0, 0.1, 1.0],
      ];
      for (const [px, pz, r, h] of gears) {
        const n = Math.round(r * 90);
        turned(
          d,
          px,
          h,
          pz,
          [
            [r, 0],
            [r, 0.018],
            [r * 0.8, 0.02],
            [0, 0.02],
          ],
          n,
        );
        for (let k = 0; k < n; k++) {
          const a = (k / n) * TAU;
          slab(d, px + Math.cos(a) * r, h, pz + Math.sin(a) * r, 0.009, h + 0.018, 0.009, a, flat);
        }
      }
      rod(d, [0, 0.84, 0], [0, y - 0.1, 0], 0.022, 9);
      // The ring with the months, and two tall ones that show the way of the sky
      band(d, [0, y - 0.5, 0], [0, 0, 1], [1, 0, 0], wide, 0.02, 0.11, 48);
      glaze(d, NIGHT);
      band(d, [0, y - 0.49, 0], [0, 0, 1], [1, 0, 0], wide - 0.02, 0.004, 0.07, 48);
      d.use('plaster', GOLD, 0, 0.4);
      for (let k = 0; k < 48; k++) {
        const a = (k / 48) * TAU;
        const long = k % 4 ? 0.018 : 0.035;
        slab(
          d,
          Math.cos(a) * (wide - 0.055),
          y - 0.488,
          Math.sin(a) * (wide - 0.055),
          long,
          y - 0.486,
          k % 4 ? 0.0025 : 0.005,
          a,
          flat,
        );
      }
      brass(d);
      const lean = 0.41;
      band(d, [0, y, 0], [Math.cos(0.7), 0, Math.sin(0.7)], UP, wide - 0.005, 0.05, 0.02, 48);
      band(
        d,
        [0, y, 0],
        [Math.cos(0.7), 0, Math.sin(0.7)],
        [-Math.sin(0.7) * Math.cos(lean), Math.sin(lean), Math.cos(0.7) * Math.cos(lean)],
        wide - 0.045,
        0.07,
        0.012,
        48,
      );
      d.use('emissive', [1, 0.8, 0.42], 0, 0.62);
      orb(d, 0, y, 0, 0.15, { sides: 18, rows: 12 });
      brass(d);
      band(d, [0, y, 0], [0, 0, 1], [1, 0, 0], 0.2, 0.012, 0.012, 28);
      FAMILY.forEach(({ reach, r, a, tint }, k) => {
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const h = 1.05 + k * 0.022;
        brass(d);
        turned(
          d,
          0,
          h - 0.009,
          0,
          [
            [0.034, 0],
            [0.034, 0.018],
            [0.022, 0.018],
          ],
          10,
        );
        rod(d, [0, h, 0], [c * reach, h, s * reach], 0.006, 5);
        rod(d, [c * reach, h, s * reach], [c * reach, y - r, s * reach], 0.005, 5);
        // The way that it takes in a year, as a thin wire
        const tilt = 0.03 * Math.sin(k * 1.9);
        d.tube(hoop(0, y, 0, reach, 44, [1, tilt, 0], [0, tilt * 0.6, 1]), 0.0032, 3);
        const o: Vec3 = [c * reach, y, s * reach];
        globeOf(d, o, r, tint, k);
        if (k === 2) {
          // Us, and the moon
          brass(d);
          d.tube(hoop(...o, 0.085, 20, [1, 0.2, 0], [0, 0.1, 1]), 0.0025, 3);
          matt(d, [0.9, 0.88, 0.82]);
          orb(d, o[0] + 0.06, y + 0.018, o[2] + 0.06, 0.013, { sides: 8, rows: 5 });
        }
        if (k === 5)
          for (const [q, tone] of [
            [1.95, [0.9, 0.74, 0.46]],
            [1.55, [0.62, 0.5, 0.34]],
          ] as const) {
            matt(d, tone);
            band(d, o, [Math.cos(0.4), 0.28, 0], [0, 0.14, 1], r * q, 0.003, r * 0.28, 28);
          }
        if (k === 6) {
          brass(d);
          d.tube(hoop(...o, r * 1.5, 20, [0.2, 1, 0], [0, 0, 1]), 0.0025, 3);
        }
      });
    },
  };
}

const BOWL: Profile = [
  [0.2, 0],
  [0.19, 0.02],
  [0.04, 0.06],
  [0.03, 0.4],
  [0.05, 0.42],
];

/** Globe of the sky: dark blue with stars, in a stand of wood. */
export function skyGlobe(x: number, z: number, r: number): Piece {
  const y = 0.62 + r * 0.55;
  return {
    x,
    z,
    large: true,
    solid: { hx: r * 0.95, hz: r * 0.95, top: y + r },
    draw(d, rng) {
      d.use('beam', [0.6, 0.42, 0.3], 0.1, 0.5);
      turned(d, 0, 0, 0, BOWL, 18);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.4;
        d.tube(
          curve(
            [
              [Math.cos(a) * 0.03, 0.36, Math.sin(a) * 0.03],
              [Math.cos(a) * r * 0.8, 0.44, Math.sin(a) * r * 0.8],
              [Math.cos(a) * r * 1.16, y, Math.sin(a) * r * 1.16],
            ],
            6,
          ),
          0.016,
          6,
        );
      }
      band(d, [0, y, 0], [0, 0, 1], [1, 0, 0], r * 1.24, 0.026, r * 0.18, 36);
      brass(d);
      band(d, [0, y, 0], [0.8, 0, 0.6], UP, r * 1.07, 0.022, 0.01, 36);
      d.use('ceramic', NIGHT, 0.02, 0.3);
      const [sides, rows] = [22, 14];
      const on = (a: number, b: number, q: number): Vec3 => [
        Math.cos(a) * Math.cos(b) * q,
        y + Math.sin(b) * q,
        Math.sin(a) * Math.cos(b) * q,
      ];
      d.grid(
        sides,
        rows,
        true,
        (i, j, p) => {
          p.set(on((-(i % sides) / sides) * TAU, (j / rows - 0.5) * Math.PI, r));
          p[3] = 0.55;
          p[4] = 1.5;
        },
        (i, j) => mix(NIGHT, [0.1, 0.24, 0.5], 0.5 + 0.5 * Math.sin(i * 0.57 + j * 0.8)),
      );
      d.use('plaster', [1.5, 1.2, 0.6], 0, 0.4);
      for (let k = 0; k < 70; k++) {
        const [a, b] = [rng.range(0, TAU), Math.asin(rng.range(-0.6, 0.97))];
        const e = rng.range(0.008, 0.02) * (k % 9 === 0 ? 1.7 : 1);
        const w = e / Math.max(0.2, Math.cos(b));
        const q = r * 1.006;
        d.quad(on(a + w, b, q), on(a, b - e, q), on(a - w, b, q), on(a, b + e, q));
      }
    },
  };
}
