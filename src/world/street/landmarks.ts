import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { bolt, boltRing, fine, iron, orb, piece, plank, rod, steel, unit } from './craft.ts';
import { pot, wateringCan, blooms } from './goods.ts';
import { grow } from './green.ts';
import { brass, glow, shell, warmLine, wood } from './kinds.ts';
import { membrane, mix, skin, veins } from './membrane.ts';
import {
  arc,
  bar,
  curve,
  face,
  hoop,
  lathe,
  onLeaf,
  pole,
  sweep,
  TAU,
  type Leaf,
  type Profile,
} from './shapes.ts';

/** Parts of the great things on the squares that are seen from close by. */

const inlay = (d: Draft): void => void d.use('brass', [1, 0.8, 0.5], 0.15, 0.3);

/** Glazed stones between two lines of brass around a round wall. */
export function glazedBand(
  d: Draft,
  r: number,
  low: number,
  high: number,
  /** Steps of the wall behind it, so that both have their corners in the same places. */
  steps: number,
  from = 0,
  to = TAU,
): void {
  const path = arc(0, 0, r, from, to);
  const strip = (y0: number, y1: number, out: number): void =>
    sweep(d, path, steps, [
      [out, y0],
      [out, y1],
      [0, y1 + out * 0.5],
    ]);
  fine(d, () => {
    d.use('mosaic', [0.42, 0.82, 0.88], 0.1, 0.3);
    strip(low, high, 0.006);
    brass(d);
    strip(low - 0.014, low, 0.011);
    strip(high, high + 0.014, 0.011);
  });
}

/** Cast shoe with bolts for a round leg or mast. */
export function shoe(d: Draft, x: number, y: number, z: number, r: number, high = 0.3): void {
  d.use('brass', [1, 0.86, 0.66], 0.25, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [r * 2, y],
      [r * 2, y + 0.03],
      [r * 1.5, y + 0.06],
      [r * 1.18, y + 0.12],
      [r * 1.12, y + high],
      [r * 0.9, y + high + 0.02],
    ],
    14,
    { plain: true },
  );
  boltRing(d, x, y + 0.03, z, r * 1.72, 6, Math.min(0.02, r * 0.16), 0.3);
}

/** Lying gear wheel. */
function gear(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  teeth: number,
  high: number,
  turn: number,
): void {
  const cut = (a: number): number => {
    const t = (((a - turn) / TAU) * teeth) % 1;
    return (t < 0 ? t + 1 : t) < 0.5 ? 1 : 1 - 0.07 / r;
  };
  lathe(
    d,
    x,
    z,
    [
      [r * 0.76, y],
      [r, y],
      [r, y + high],
      [r * 0.76, y + high],
      [r * 0.76, y],
    ],
    teeth * 4,
    { sharp: true, plain: true, shape: (a) => cut(a + 1e-4) },
  );
  // Spokes and the boss on the axle
  for (let k = 0; k < 5; k++) {
    const a = turn + (k / 5) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    plank(
      d,
      [x + c * 0.04, y + high * 0.5, z + s * 0.04],
      [x + c * r * 0.8, y + high * 0.5, z + s * r * 0.8],
      r * 0.13,
      high * 0.6,
      [0, 1, 0],
      { bevel: 0 },
    );
  }
  lathe(
    d,
    x,
    z,
    [
      [r * 0.2, y - 0.02],
      [r * 0.22, y],
      [r * 0.22, y + high + 0.02],
      [r * 0.14, y + high + 0.05],
      [0, y + high + 0.06],
    ],
    12,
    { plain: true },
  );
}

/** The three planets of the clockwork: direction, distance, height, radius and teeth. */
const PLANETS = [
  [1.5, 0.82, 0.62, 0.25, 10],
  [3.59, 0.86, 0.86, 0.56, 24],
  [5.69, 0.98, 0.62, 0.41, 17],
] as const;

/** Where its small columns stand, for the collision. */
export const CLOCKWORK = PLANETS.map(
  ([turn, away]) => [Math.cos(turn) * away, Math.sin(turn) * away] as const,
);

/** Clockwork under the sun: a turned column, wheels that mesh, and a shaft up to the top. */
export function clockwork(d: Draft, floor: number, top: number): void {
  brass(d);
  lathe(
    d,
    0,
    0,
    [
      [0.5, floor],
      [0.5, floor + 0.05],
      [0.44, floor + 0.08],
      [0.3, floor + 0.14],
      [0.2, floor + 0.3],
      [0.24, floor + 0.38],
      [0.16, floor + 0.46],
      [0.075, floor + 0.55],
      [0.065, floor + 1.2],
      [0.1, floor + 1.26],
      [0.045, floor + 1.34],
      [0.045, top],
    ],
    d.by(16, 6, 4, 4),
    { plain: true },
  );
  if (d.lod > 0) return;
  fine(d, () => {
    boltRing(d, 0, floor + 0.05, 0, 0.44, 8, 0.02);
    d.use('brass', [1, 0.84, 0.56], 0.1, 0.4);
    gear(d, 0, floor + 0.62, 0, 0.62, 26, 0.05, 0);
    d.use('brass', [0.92, 0.6, 0.4], 0.15, 0.5);
    gear(d, 0, floor + 0.86, 0, 0.34, 14, 0.05, 0.1);
    for (const [turn, away, up, r, teeth] of PLANETS) {
      const y = floor + up;
      const [x, z] = [Math.cos(turn) * away, Math.sin(turn) * away];
      steel(d);
      lathe(
        d,
        x,
        z,
        [
          [0.11, floor],
          [0.11, floor + 0.03],
          [0.045, floor + 0.06],
          [0.032, y + 0.1],
          [0.02, y + 0.12],
        ],
        10,
        { plain: true },
      );
      d.use('brass', r > 0.5 ? [1, 0.84, 0.56] : [0.92, 0.6, 0.4], 0.12, turn % 1);
      gear(d, x, y, z, r, teeth, 0.045, turn + Math.PI + Math.PI / teeth);
      // A small ball on an arm shows where each planet is now.
      const a = turn * 1.7;
      rod(
        d,
        [x, y + 0.14, z],
        [x + Math.cos(a) * r * 0.7, y + 0.24, z + Math.sin(a) * r * 0.7],
        0.009,
        5,
      );
      d.use('ceramic', r > 0.5 ? [0.9, 0.5, 0.25] : [0.2, 0.6, 0.62], 0.05, 0.3);
      orb(d, x + Math.cos(a) * r * 0.7, y + 0.26, z + Math.sin(a) * r * 0.7, 0.06, {
        sides: 9,
        rows: 6,
      });
    }
  });
}

/** Chart of the sky in the floor: a star with rays, two rings and a scale of degrees. */
export function skyChart(d: Draft, y: number, r: number): void {
  fine(d, () => {
    const at = (q: number, a: number): Vec3 => [Math.cos(a) * q, y, Math.sin(a) * q];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      const far = k % 3 === 0 ? r * 0.86 : r * 0.66;
      const near = r * 0.32;
      d.use('brass', [1, 0.82, 0.5], 0.15, 0.3);
      face(d, [at(near, a), at(near * 1.35, a + 0.11), at(far, a)], 0, 1, 0);
      d.use('slate', [0.35, 0.5, 0.62], 0.1, 0.5);
      face(d, [at(near, a), at(far, a), at(near * 1.35, a - 0.11)], 0, 1, 0);
    }
    inlay(d);
    for (const [q, wide] of [
      [r * 0.9, 0.05],
      [r, 0.03],
      [r * 0.27, 0.03],
    ] as const)
      lathe(
        d,
        0,
        0,
        [
          [q, y + 0.001],
          [q - wide, y + 0.001],
        ],
        48,
      );
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const half = k % 6 ? 0.007 : 0.014;
      const from = k % 6 ? r * 0.955 : r * 0.92;
      const p = (q: number, w: number): Vec3 => [c * q - s * w, y + 0.0015, s * q + c * w];
      d.quad(p(from, -half), p(from, half), p(r - 0.03, half), p(r - 0.03, -half));
    }
  });
}

/** Marks and joints on one of the great rings. `u` and `v` span its plane. */
export function ringMarks(d: Draft, y: number, r: number, thick: number, u: Vec3, v: Vec3): void {
  const at = (a: number, q: number): Vec3 =>
    [0, 1, 2].map(
      (n) => (n === 1 ? y : 0) + (u[n]! * Math.cos(a) + v[n]! * Math.sin(a)) * q,
    ) as unknown as Vec3;
  const n = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
  fine(d, () => {
    inlay(d);
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * TAU;
      const long = k % 3 === 0;
      plank(
        d,
        at(a, r + thick * 0.9),
        at(a, r + thick * (long ? 1.9 : 1.35)),
        long ? 0.02 : 0.012,
        0.01,
        n,
        { bevel: 0 },
      );
    }
    brass(d);
    // Sleeves where the pieces of the ring are joined
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.4;
      const w = 0.05 / r;
      d.tube(
        [a - w - 2e-3, a - w, a + w, a + w + 2e-3].map((e) => at(e, r)),
        (t) => (t === 0 || t === 1 ? thick * 0.8 : thick * 1.18),
        9,
      );
    }
  });
}

/** Arc of water: a jet that breaks into drops, and rings where it falls into the basin. */
export function jet(
  d: Draft,
  angle: number,
  from: readonly [r: number, y: number],
  far: number,
  high: number,
  level: number,
): void {
  const [r0, y0] = from;
  // A parabola through the nozzle, the highest point and the water
  const rise = high - y0;
  const fall = high - level;
  const peak = Math.sqrt(rise) / (Math.sqrt(rise) + Math.sqrt(fall));
  const at = (t: number): Vec3 => {
    const q = r0 + (far - r0) * t;
    const k = t < peak ? rise / peak ** 2 : fall / (1 - peak) ** 2;
    return [Math.cos(angle) * q, high - k * (t - peak) ** 2, Math.sin(angle) * q];
  };
  const water = (seed: number): void => void d.use('lightline', [0.62, 1, 0.98], 0, seed);
  water(0.3);
  const solid = 0.6;
  d.tube(
    Array.from({ length: 9 }, (_, i) => at((i / 8) * solid)),
    (t) => 0.013 - 0.007 * t,
    4,
  );
  for (let k = 0; k < 9; k++) {
    const t = solid + 0.02 + ((k + 0.3 * Math.sin(k * 2.7)) / 9) * (0.98 - solid);
    const [x, y, z] = at(t);
    const [, next] = at(Math.min(1, t + 0.03));
    orb(d, x, y, z, 0.0085 + 0.005 * Math.abs(Math.sin(k * 1.9)), {
      sides: 4,
      rows: 3,
      tall: 1.2 + Math.min(0.9, Math.abs(next - y) * 8),
    });
  }
  fine(d, () => {
    const [x, , z] = at(1);
    for (const [q, wide] of [
      [0.07, 0.02],
      [0.17, 0.012],
      [0.3, 0.007],
    ] as const)
      lathe(
        d,
        x,
        z,
        [
          [q, level + 0.012],
          [q - wide, level + 0.012],
        ],
        14,
      );
  });
}

/** Seed pod of a lotus with its holes, and the nozzles of the fountain around it. */
export function lotusHeart(d: Draft, y: number, jets: number): void {
  d.use('ceramic', [0.62, 0.86, 0.5], 0.05, 0.3);
  lathe(
    d,
    0,
    0,
    [
      [0.12, y - 0.42],
      [0.17, y - 0.2],
      [0.3, y],
      [0.33, y + 0.05],
      [0.3, y + 0.085],
      [0, y + 0.1],
    ],
    d.by(18, 8, 4, 4),
    { plain: true },
  );
  if (d.lod > 0) return;
  fine(d, () => {
    for (let k = 0; k < 10; k++) {
      const a = k < 3 ? (k / 3) * TAU : ((k - 3) / 7) * TAU + 0.3;
      const q = k < 3 ? 0.09 : 0.21;
      glow(d);
      orb(d, Math.cos(a) * q, y + 0.09, Math.sin(a) * q, 0.032, { sides: 7, rows: 4, tall: 0.7 });
      brass(d);
      d.tube(hoop(Math.cos(a) * q, y + 0.093, Math.sin(a) * q, 0.036, 9), 0.006, 4);
    }
    for (let k = 0; k < jets; k++) {
      const a = ((k + 0.5) / jets) * TAU;
      const p = (q: number, up: number): Vec3 => [Math.cos(a) * q, y + up, Math.sin(a) * q];
      brass(d);
      d.tube(
        [p(0.29, 0.03), p(0.35, 0.06), p(0.385, 0.13), p(0.388, 0.135)],
        (t) => (t === 1 ? 0.012 : 0.024 - 0.006 * t),
        6,
      );
    }
  });
}

/** Clasps, glazing bars, finial and the furnished door of the glass house. */
export function glassHouseParts(
  d: Draft,
  rng: Random,
  glass: Profile,
  wide: number,
  ribs: number,
  /** Whether pots, a can and more bars belong to it. In a busy garden they stand elsewhere. */
  furnished: boolean,
): void {
  const at = (a: number, q: number, y: number): Vec3 => [Math.cos(a) * q, y, Math.sin(a) * q];
  const radius = (y: number): number => {
    for (let i = 1; i < glass.length; i++) {
      const [r0, y0] = glass[i - 1]!;
      const [r1, y1] = glass[i]!;
      if (y <= y1) return r0 + ((r1 - r0) * Math.max(0, y - y0)) / (y1 - y0);
    }
    return glass.at(-1)![0];
  };
  const isDoor = (a: number): boolean => Math.cos(a) > 0.955;
  fine(d, () => {
    // Slender bars divide the panes between the ribs.
    d.use('beam', [0.98, 0.84, 0.68], 0.12, 0.6);
    for (let k = 0; k < (furnished ? ribs : 0); k++) {
      const a = (k / ribs) * TAU;
      if (isDoor(a)) continue;
      pole(
        d,
        [0.3, 1.2, 2.1, 3.05, 3.85].map((y) => at(a, radius(y) + 0.018, y)),
        0.022,
        4,
        [-Math.sin(a), 0, Math.cos(a)],
      );
    }
    shell(d);
    for (const y of furnished ? [0.72, 2.6] : [])
      d.tube(
        Array.from({ length: 33 }, (_, i) => {
          const a = 0.32 + (i / 32) * (TAU - 0.64);
          return at(a, radius(y) + 0.02, y);
        }),
        0.017,
        4,
      );
    // Where bars and ribs cross, a clasp with two bolts holds both.
    for (let k = 0; k < ribs; k++) {
      const a = ((k + 0.5) / ribs) * TAU;
      const side: Vec3 = [-Math.sin(a), 0, Math.cos(a)];
      for (const y of [1.2, 3.05]) {
        const q = radius(y) + 0.09;
        brass(d);
        piece(d, at(a, q, y), side, [0, 1, 0], [0.13, 0.045, 0.02], { bevel: 0 });
        for (const s of [-0.1, 0.1]) {
          const [x, h, z] = at(a, q + 0.02, y);
          bolt(d, [x + side[0] * s, h, z + side[2] * s], at(a, 1, 0), 0.016);
        }
      }
      brass(d);
      piece(d, at(a, radius(0.3) + 0.03, 0.28), side, [0, 1, 0], [0.1, 0.1, 0.09], { bevel: 0 });
    }
  });
  // Finial above the crown
  brass(d);
  lathe(
    d,
    0,
    0,
    [
      [0.2, 4.36],
      [0.1, 4.5],
      [0.06, 5.0],
      [0.14, 5.1],
      [0.15, 5.18],
      [0.05, 5.28],
      [0.03, 5.6],
      [0, 5.95],
    ],
    12,
    { plain: true },
  );
  // Door: two leaves with rails, hinges and handles, below a pair of lanterns
  const x = wide + 0.15;
  fine(d, () => {
    for (const s of [-1, 1]) {
      wood(d, 0.4 + s * 0.2);
      for (const z of [0.06, 0.8])
        plank(d, [x, 0.21, s * z], [x, z > 0.5 ? 1.72 : 2.12, s * z], 0.075, 0.04, [1, 0, 0]);
      for (const y of [0.27, 0.98, 1.98])
        plank(d, [x, y, s * 0.06], [x, y, s * (y > 1.5 ? 0.62 : 0.8)], 0.09, 0.036, [1, 0, 0]);
      brass(d);
      for (const y of [0.42, 1.55]) {
        rod(d, [x + 0.025, y - 0.05, s * 0.845], [x + 0.025, y + 0.05, s * 0.845], 0.014, 7);
        piece(d, [x + 0.024, y, s * 0.74], [0, 0, 1], [0, 1, 0], [0.09, 0.016, 0.003], {
          bevel: 0,
        });
      }
      pole(
        d,
        curve(
          [
            [x + 0.02, 0.86, s * 0.06],
            [x + 0.075, 0.9, s * 0.06],
            [x + 0.08, 1.0, s * 0.075],
            [x + 0.075, 1.1, s * 0.06],
            [x + 0.02, 1.14, s * 0.06],
          ],
          8,
        ),
        0.011,
        6,
        [0, 0, 1],
      );
      // Lantern on a bent arm
      iron(d);
      pole(
        d,
        curve(
          [
            // It begins at the frame of the door.
            [x + 0.08, 1.86, s * 0.74],
            [x + 0.18, 2.12, s * 0.94],
            [x + 0.3, 2.16, s * 1.08],
            [x + 0.34, 2.04, s * 1.08],
          ],
          8,
        ),
        0.013,
        5,
        [0, 0, 1],
      );
      brass(d);
      lathe(
        d,
        x + 0.34,
        s * 1.08,
        [
          [0.02, 1.95],
          [0.085, 1.955],
          [0.07, 1.975],
          [0.02, 2.03],
          [0, 2.05],
        ],
        10,
        { plain: true },
      );
      glow(d);
      orb(d, x + 0.34, 1.885, s * 1.08, 0.06, { sides: 8, rows: 6, tall: 1.25 });
    }
    // Threshold and a mat of coir
    brass(d);
    plank(d, [x + 0.06, 0.206, -0.84], [x + 0.06, 0.206, 0.84], 0.12, 0.012, [0, 1, 0]);
    d.use('fabric', [0.62, 0.44, 0.24], 0.3, 0.4);
    piece(d, [x + 0.34, 0.212, 0], [0, 0, 1], [1, 0, 0], [0.48, 0.2, 0.011], { bevel: 0.004 });
    if (!furnished) return;
    pot(d, x + 0.22, 0.2, 1.42, 0.14, 0.24, [0.16, 0.5, 0.48]);
    blooms(d, rng, [x + 0.22, 0.4, 1.42], 0.15, 0.32, [0.95, 0.62, 0.12], 8);
    pot(d, x + 0.1, 0.2, -1.5, 0.11, 0.18);
    blooms(d, rng, [x + 0.1, 0.34, -1.5], 0.12, 0.26, [0.9, 0.42, 0.52], 6);
    wateringCan(d, x + 0.3, 0.2, -1.28, 0.7, [0.9, 0.62, 0.2], 0.9);
  });
}

const CUSHIONS: readonly Vec3[] = [
  [0.9, 0.42, 0.22],
  [0.16, 0.52, 0.5],
  [0.95, 0.72, 0.28],
  [0.62, 0.3, 0.42],
];

/** Cushions that people left on the seats, and the corner of the musicians on the stage. */
export function theatreParts(
  d: Draft,
  rng: Random,
  seats: readonly (readonly [r: number, y: number, a: number])[],
  stage: number,
  floor: number,
): void {
  fine(d, () => {
    for (const [k, [r, y, a]] of seats.entries()) {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      d.use('fabric', CUSHIONS[k % 4]!, 0.1, 0.05 + k * 0.1);
      const turn = a + rng.range(-0.25, 0.25);
      cushion(d, [c * r, y, s * r], turn, 0.19, 0.045);
    }
    // Box drum
    const [bx, bz] = [0.35 - stage * 0.5, stage * 0.5];
    wood(d, 0.35);
    piece(d, [bx, floor + 0.235, bz], [0, 1, 0], [0.8, 0, 0.6], [0.23, 0.15, 0.15], {
      bevel: 0.012,
    });
    d.use('iron', [0.12, 0.13, 0.14], 0.1, 0.3);
    const front: Vec3 = [0.8, 0, 0.6];
    const o: Vec3 = [bx + front[0] * 0.151, floor + 0.3, bz + front[2] * 0.151];
    d.tube(
      [o, o].map((p, i): Vec3 => [
        p[0] - front[0] * (0.02 - 0.0205 * i),
        p[1],
        p[2] - front[2] * (0.02 - 0.0205 * i),
      ]),
      (t) => (t === 1 ? 0 : 0.055),
      14,
    );
    // Music stand with two sheets
    const [mx, mz] = [0.35 - stage * 0.62, -stage * 0.42];
    iron(d);
    rod(d, [mx, floor + 0.2, mz], [mx, floor + 1.08, mz], 0.011, 6);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.4;
      rod(
        d,
        [mx, floor + 0.3, mz],
        [mx + Math.cos(a) * 0.24, floor + 0.012, mz + Math.sin(a) * 0.24],
        0.008,
        5,
      );
    }
    const up: Vec3 = unit([-0.35, 1, 0]);
    const board: Vec3 = [mx, floor + 1.16, mz];
    piece(d, board, [0, 0, 1], up, [0.24, 0.16, 0.005], { bevel: 0 });
    d.use('plaster', [1, 0.98, 0.92], 0, 0.4);
    const lift: Vec3 = [-0.94 * 0.009, -0.33 * 0.009, 0];
    for (const s of [-1, 1])
      piece(
        d,
        [board[0] - lift[0], board[1] - lift[1], board[2] + s * 0.105],
        [0, 0, 1],
        up,
        [0.1, 0.14, 0.0015],
        { bevel: 0 },
      );
  });
}

/** Soft cushion with a seam around it. */
export function cushion(d: Draft, [x, y, z]: Vec3, turn: number, half: number, high: number): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const n = 4;
  for (const side of [1, -1])
    d.grid(n, n, false, (i, j, p) => {
      const u = ((i / n) * 2 - 1) * side;
      const v = (j / n) * 2 - 1;
      const puff = Math.max(0, (1 - u ** 4) * (1 - v ** 4)) ** 0.5;
      const pinch =
        1 - 0.06 * (1 - Math.abs(u)) * Math.abs(v) - 0.06 * (1 - Math.abs(v)) * Math.abs(u);
      const [a, b] = [u * half * pinch, v * half * pinch];
      p[0] = x + a * c - b * s;
      p[1] = y + high + side * -1 * high * puff;
      p[2] = z + a * s + b * c;
      p[3] = a;
      p[4] = b;
    });
}

/** Frieze, a line of light and ivy on the outer wall of the theatre. */
export function theatreWall(
  d: Draft,
  rng: Random,
  r: number,
  from: number,
  to: number,
  steps: number,
): void {
  glazedBand(d, r, 0.98, 1.2, steps, from, to);
  warmLine(d);
  sweep(d, arc(0, 0, r, from, to), steps, bar(0, 0.008, 0.1, 0.122), { caps: false });
  for (const [t, size] of [
    [0.14, 0.32],
    [0.23, 0.24],
    [0.55, 0.28],
    [0.87, 0.34],
  ] as const) {
    const a = from + (to - from) * t;
    grow(d, rng, 'ivy', Math.cos(a) * (r + 0.02), 0, Math.sin(a) * (r + 0.02), size, 0.9, a);
  }
}

/** Lotus of two rings of petals, white with a blush at their tips. */
export function lotus(d: Draft, y: number): void {
  const count = d.by(8, 5, 3, 3);
  for (let ring = 0; ring < 2; ring++)
    for (let k = 0; k < count; k++) {
      const leaf: Leaf = {
        x: 0,
        y,
        z: 0,
        angle: ((k + ring / 2) / count) * TAU,
        length: ring ? 0.75 : 1.25,
        width: ring ? 0.6 : 0.82,
        rise: ring ? 0.62 : 0.2,
        tip: ring ? 1.35 : 0.72,
        cup: 0.3,
      };
      const at = (s: number, t: number): Vec3 => onLeaf(leaf, s, t);
      const heart: Vec3 = [1.05, 0.98, 0.72];
      const tip: Vec3 = ring ? [1.05, 0.72, 0.74] : [1.06, 0.8, 0.82];
      const tone = (s: number, t: number): Vec3 =>
        mix(heart, tip, Math.max(0, t * 1.15 + 0.25 * s * s - 0.2));
      skin(d, heart);
      membrane(d, at, d.by(4, 2, 1, 1), d.by(7, 2, 1, 1), 0.03, tone, tone);
      if (d.lod > 0) continue;
      fine(d, () => {
        skin(d, [1.04, 0.55, 0.6]);
        veins(d, at, { pairs: 3, wide: 0.011, lift: 0.003, under: 0.03 });
      });
    }
}
