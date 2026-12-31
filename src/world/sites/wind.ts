import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { boards, brass, cells, coolLine, glow, shell, warmLine, wood } from '../street/kinds.ts';
import { boltRing } from '../street/craft.ts';
import { ball, curve, disc, face, hoop, lathe, shut, TAU } from '../street/shapes.ts';
import {
  band,
  bed,
  bedShape,
  cage,
  DUSK,
  drawPetal,
  lay,
  LIFT,
  PALE,
  ribbon,
  SAND,
  SEA,
  terrace,
  type Site,
} from './common.ts';
import { machinery, mastFeet, stand } from './details.ts';
import { CLAMP, CLAMPS, HEAD_CONTROL, WIND_FROM, windRoutes } from './routes.ts';

/** Direction in which the wind blows over the city, see `rendering/wind.ts`. */
export const DOWNWIND = Math.atan2(0.51, 0.86);
export const MAST = 46;
/** Distance of the machine houses. The player stands between them and the rim. */
const HOUSE = 17.3;
/** Where a cable leaves its house and where it holds the mast. */
export const cable = (i: number): Vec3[] => {
  const a = CLAMPS[i]!;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return Array.from({ length: 13 }, (_, k): Vec3 => {
    const t = k / 12;
    const r = 16.5 + (1.3 - 16.5) * t;
    // A little slack, as in every long cable
    return [c * r, LIFT + 3.5 + 21.5 * t - 5.2 * t * (1 - t), s * r];
  });
};
/** Harps of the wind. The highest one is the gate through which the wind arrives. */
const HARPS = [
  { angle: WIND_FROM, span: 6.4, height: 17, gate: true },
  { angle: CLAMPS[0]! + 1.05, span: 4.6, height: 12, gate: false },
  { angle: CLAMPS[2]! + 1.05, span: 4.6, height: 12, gate: false },
] as const;
const R = 28.6;
export const PENNANTS = [0.02, 0.8, 1.98, 2.95, 3.45, 4.32, 4.95, 5.95].map((a) => [
  Math.cos(a) * 29.2,
  Math.sin(a) * 29.2,
]) as [number, number][];
export const PENNANT_TOP = 8.4;

const mast = (t: number): number => 1.05 + 1.75 * (1 - t) ** 3 + 0.45 * Math.max(0, t - 0.7) ** 1.2;

function harp(d: Draft, { angle, span, height, gate }: (typeof HARPS)[number]): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const put = (side: number, y: number, out: number): Vec3 => [
    c * (R + out) - s * side,
    y,
    s * (R + out) + c * side,
  ];
  // Two masts bend towards each other like a drawn bow.
  const bow = (sign: number, t: number): Vec3 => {
    const wide = span * (1 - t ** 2.2) * (1 + 0.28 * Math.sin(Math.PI * t));
    return put(sign * wide, LIFT - 0.1 + height * t, 1.6 * Math.sin(Math.PI * t * 0.9) - 1.2 * t);
  };
  const rows = d.by(16, 7, 4, 3);
  for (const sign of [-1, 1]) {
    shell(d);
    d.tube(
      Array.from({ length: rows + 1 }, (_, i) => bow(sign, i / rows)),
      (t) => (gate ? 0.34 : 0.26) * (1 - t * 0.72),
      d.by(8, 4, 3, 3),
    );
    if (d.lod > 1) continue;
    brass(d);
    const [fx, , fz] = bow(sign, 0);
    lathe(
      d,
      fx,
      fz,
      [
        [0.75, LIFT - 0.02],
        [0.7, LIFT + 0.12],
        [0.36, LIFT + 0.3],
      ],
      d.by(24, 8, 4, 4),
    );
    if (d.lod === 0) boltRing(d, fx, LIFT + 0.17, fz, 0.6, 8, 0.03);
  }
  if (d.lod > 1) return;
  // Strings hang from the bow to a low beam. The gate stays open below 3.4 m.
  const count = d.by(gate ? 17 : 13, 5, 1, 1);
  const low = gate ? 4.2 : 1;
  const beam = (side: number): Vec3 =>
    put(side, LIFT + low + (gate ? 0.9 : 0.35) * (1 - (side / span) ** 2), 0.5);
  wood(d);
  const half = span * 1.1;
  d.tube(
    Array.from({ length: d.by(11, 5, 3, 3) }, (_, i) =>
      beam(-half + (half * 2 * i) / (d.by(11, 5, 3, 3) - 1)),
    ),
    0.13,
    d.by(6, 3, 3, 3),
  );
  coolLine(d);
  for (let k = 0; k < count; k++) {
    const side = -span * 0.92 + (span * 1.84 * (k + 0.5)) / count;
    // Height of the bow above this string
    let a = 0;
    let b = 1;
    for (let i = 0; i < 14; i++) {
      const m = (a + b) / 2;
      const wide = span * (1 - m ** 2.2) * (1 + 0.28 * Math.sin(Math.PI * m));
      if (wide > Math.abs(side) || m < 0.35) a = m;
      else b = m;
    }
    d.tube([beam(side), bow(Math.sign(side) || 1, a)], d.by(0.018, 0.03, 0.05, 0.05), 3);
  }
  if (gate || d.lod > 0) return;
  // A bench below the strings
  boards(d);
  d.tube(...shut([put(-2.4, LIFT + 0.42, -0.4), put(2.4, LIFT + 0.42, -0.4)], 0.2), 6, 0.3);
  shell(d);
  for (const side of [-1.7, 1.7]) {
    const [x, , z] = put(side, 0, -0.4);
    d.block(x, LIFT, z, 0.13, LIFT + 0.39, 0.05, angle);
  }
}

/** Pod with a winch that pulls one of the cables. */
function house(d: Draft, i: number): void {
  const n = d.by(24, 10, 6, 5);
  const wide = (a: number): number =>
    (1.72 * 2.5) / Math.hypot(2.5 * Math.cos(a), 1.72 * Math.sin(a));
  const layer = (r: number, y: number): readonly [(a: number) => number, number] => [
    (a) => wide(a) * r,
    y,
  ];
  const skin = [
    [1.04, LIFT - 0.02],
    [1.06, LIFT + 0.5],
    [1, LIFT + 0.6],
    [1.02, LIFT + 1.3],
    [0.98, LIFT + 2.1],
    [0.8, LIFT + 2.75],
    [0.45, LIFT + 3.1],
    [0.02, LIFT + 3.2],
  ] as const;
  const part = (from: number, to: number): void =>
    band(
      d,
      skin.slice(from, to + 1).map(([r, y]) => layer(r, y)),
      n,
    );
  if (d.lod > 1) {
    shell(d);
    band(d, [layer(1, 0), layer(1, LIFT + 2.2), layer(0.02, LIFT + 3.2)], n);
    return;
  }
  d.use('copper', [1, 0.95, 0.9], 0.3, 0.3 + i * 0.2);
  part(0, 1);
  shell(d);
  part(1, 3);
  d.use('window', [1, 1, 1], 0.05, 0.31 + i * 0.27);
  part(3, 4);
  shell(d);
  part(4, 7);
  // The leaf on the roof turns light into the power of the winch.
  for (const sign of [-1, 1])
    drawPetal(
      d,
      {
        x: -0.2,
        z: 0,
        angle: (sign * Math.PI) / 2,
        spine: (t) => [0.2 + 3.1 * t, LIFT + 3.15 + 1.1 * t - 0.5 * t * t],
        width: 2.3,
        cup: 0.05,
      },
      d.by(4, 2, 1, 1),
      d.by(6, 3, 1, 1),
      () => cells(d, 0.2),
      () => shell(d),
    );
  if (d.lod === 0)
    machinery(
      d,
      {
        floor: LIFT,
        wall: (a, r, y) => [Math.cos(a) * wide(a) * r, y, Math.sin(a) * wide(a) * r],
      },
      0.2 + i * 0.3,
    );
  // Round gate with the brake wheel, facing the player
  brass(d);
  const [u, v]: [Vec3, Vec3] = [
    [0, 1, 0],
    [0, 0, 1],
  ];
  d.tube(hoop(1.86, LIFT + 1.35, 0, 0.82, d.by(28, 10, 4, 4), u, v), 0.09, d.by(6, 3, 3, 3));
  if (d.lod > 0) return;
  d.tube(hoop(1.94, LIFT + 1.35, 0, 0.5, 24, u, v), 0.05, 5);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    d.tube(
      [
        [1.94, LIFT + 1.35 + Math.cos(a) * 0.8, Math.sin(a) * 0.8],
        [1.94, LIFT + 1.35 - Math.cos(a) * 0.8, -Math.sin(a) * 0.8],
      ],
      0.035,
      4,
    );
  }
  glow(d);
  ball(d, 1.98, LIFT + 1.35, 0, 0.13, 8);
}

export const wind: Site = {
  draw(stage) {
    const { d, spot } = stage;
    terrace(d, stage.reach, [PALE, DUSK, PALE, SAND, PALE], [23.8, 23, 12.4, 12]);
    if (d.lod < 2) {
      // The floor is raked by the wind, like sand.
      const dx = Math.cos(DOWNWIND);
      const dz = Math.sin(DOWNWIND);
      const lines = d.by(15, 9, 1, 1);
      const parts = d.by(18, 8, 1, 1);
      for (let k = 0; k < lines; k++) {
        const side = ((k + 0.5) / lines - 0.5) * 43;
        const half = Math.sqrt(22.4 ** 2 - side ** 2) - 0.6;
        if (k % 3 === 1) lay(d, SEA, 0.2 + k * 0.03);
        else lay(d, ['limestone', [0.74, 0.72, 0.68]], 0.2 + k * 0.03);
        ribbon(
          d,
          Array.from({ length: parts + 1 }, (_, i): Vec3 => {
            const along = ((i / parts) * 2 - 1) * half;
            const wide = side + Math.sin(along * 0.21 + side * 0.13) * 0.95;
            return [dx * along - dz * wide, LIFT + 0.003, dz * along + dx * wide];
          }),
          (t) => 0.02 + (k % 3 === 1 ? 0.16 : 0.34) * Math.sin(Math.PI * t) ** 0.6,
        );
      }
      // Compass rose. Each ray has a light and a dark half, as on old maps.
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU;
        const main = k % 2 === 0;
        const from = main && Math.abs(a - WIND_FROM) < 0.01;
        const far = main ? (k % 4 === 0 ? 22 : 20.5) : 11.6;
        const side = main ? 2.1 : 1.2;
        const root = main ? 4.6 : 6.2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        // Neighbours touch, so each has its own height.
        const y = LIFT + (from ? 0.014 : main ? 0.01 + (k % 4) * 0.001 : 0.006);
        const tip: Vec3 = [c * far, y, s * far];
        const base: Vec3 = [c * 3.4, y, s * 3.4];
        for (const sign of [-1, 1]) {
          const out: Vec3 = [c * root - s * side * sign, y, s * root + c * side * sign];
          if (from) d.use('brass', sign > 0 ? [1, 0.82, 0.5] : [0.75, 0.52, 0.3], 0.1, 0.3);
          else lay(d, sign > 0 ? DUSK : main ? SEA : SAND, 0.3 + k * 0.04);
          face(d, [base, out, tip], 0, 1, 0);
        }
      }
      // Chevrons point the way that the wind takes into the site.
      const c = Math.cos(WIND_FROM);
      const s = Math.sin(WIND_FROM);
      d.use('brass', [1, 0.8, 0.46], 0.08, 0.6);
      for (let k = 0; k < 3; k++) {
        const r = 23.2 + k * 1.5;
        for (const sign of [-1, 1]) {
          const at = (q: number, side: number): Vec3 => [
            c * q - s * side * sign,
            LIFT + 0.014,
            s * q + c * side * sign,
          ];
          ribbon(d, [at(r, 0), at(r + 1.1, 1.5)], 0.2);
        }
      }
      for (const { points, id } of windRoutes) {
        brass(d);
        ribbon(d, points, id === 'wind-head' ? 0.22 : 0.42, 0.022);
        d.use('slate', [0.2, 0.26, 0.3], 0.05, 0.4);
        ribbon(d, points, id === 'wind-head' ? 0.17 : 0.36, 0.028);
      }
      lay(d, DUSK, 0.2);
      band(
        d,
        [
          [3.6, LIFT + 0.03],
          [0.1, LIFT + 0.03],
        ],
        d.by(48, 20, 4, 4),
      );
      for (const [x, z] of [
        HEAD_CONTROL,
        ...CLAMPS.map((a) => [Math.cos(a) * CLAMP, Math.sin(a) * CLAMP] as const),
      ]) {
        lay(d, DUSK, 0.5);
        disc(d, x, LIFT + 0.034, z, 1.1, d.by(48, 12, 4, 4));
        brass(d);
        band(
          d,
          [
            [1.12, LIFT + 0.038],
            [1.03, LIFT + 0.038],
          ],
          d.by(48, 12, 4, 4),
          0,
          TAU,
          x,
          z,
        );
      }
    }
    for (const [i, [x, z]] of [
      ...CLAMPS.map((a) => [Math.cos(a) * CLAMP, Math.sin(a) * CLAMP] as const),
      HEAD_CONTROL,
    ].entries())
      stand(spot(x, z, Math.atan2(z, x), LIFT + 0.034), i < 3 ? 'lever' : 'wind', 0.3 + i * 0.17);
    if (d.lod === 0) mastFeet(d, 12, mast(0), LIFT);
    // Woven tower around a slender core
    shell(d);
    if (d.lod > 1) {
      lathe(
        d,
        0,
        0,
        [0, 0.12, 0.3, 0.6, 1].map((t) => [mast(t), LIFT + MAST * t] as const),
        d.by(8, 8, 8, 5),
      );
    } else {
      cage(
        d,
        0,
        0,
        d.by(12, 6, 3, 3),
        2.3,
        mast,
        LIFT,
        LIFT + MAST,
        (t) => 0.13 - 0.05 * t,
        d.by(30, 12, 3, 3),
        d.by(5, 3, 3, 3),
      );
      for (const t of [0.004, 0.07, 0.2, 0.36, 0.53, 0.72, 0.9, 1])
        d.tube(
          hoop(0, LIFT + MAST * t, 0, mast(t) + 0.05, d.by(t < 0.1 ? 48 : 24, 10, 4, 4)),
          t < 0.01 || t === 1 ? 0.2 : 0.09,
          d.by(t < 0.1 ? 8 : 5, 3, 3, 3),
        );
      brass(d);
      d.tube(
        [
          [0, LIFT, 0],
          [0, LIFT + MAST, 0],
        ],
        0.42,
        d.by(10, 5, 3, 3),
      );
    }
    for (const [i, a] of CLAMPS.entries()) {
      house(spot(Math.cos(a) * HOUSE, Math.sin(a) * HOUSE, a, 0), i);
      if (d.lod > 2) continue;
      d.use('ceramic', [0.62, 0.68, 0.72], 0.1, 0.2);
      d.tube(cable(i), d.by(0.06, 0.08, 0.12, 0.2), d.by(5, 3, 3, 3));
    }
    for (const item of HARPS) harp(d, item);
    if (d.lod < 3) {
      for (const [x, z] of PENNANTS) {
        shell(d);
        d.tube(
          curve(
            [
              [x, LIFT - 0.1, z],
              [x - 0.1, 4, z - 0.06],
              [x, PENNANT_TOP, z],
            ],
            d.by(6, 2, 1, 1),
          ),
          (t) => 0.1 - 0.06 * t,
          d.by(6, 3, 3, 3),
        );
        brass(d);
        if (d.lod < 2) ball(d, x, PENNANT_TOP + 0.05, z, 0.13, d.by(8, 4, 4, 4));
      }
    }
    for (const [r0, r1, from, to] of BEDS) bed(stage, r0, r1, from, to, 'olive', 0.72);
    if (d.lod > 0) return;
    warmLine(d);
    band(
      d,
      [
        [3.66, LIFT + 0.034],
        [3.6, LIFT + 0.034],
      ],
      48,
    );
  },
  shape(b) {
    for (let k = 0; k < 3; k++) b.add(0, 0, 2.5, 1.45, 0, 6, false, (k * Math.PI) / 3);
    b.add(0, 0, 1.3, 1.3, 6, MAST);
    for (const a of CLAMPS)
      // An oval from three boxes
      for (const [hx, hz] of [
        [0.7, 2.42],
        [1.25, 1.8],
        [1.66, 1.05],
      ] as const)
        b.add(Math.cos(a) * HOUSE, Math.sin(a) * HOUSE, hx, hz, 0, LIFT + 2.9, false, a);
    for (const { angle, span, height, gate } of HARPS) {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      // The masts lean out before they meet.
      for (const sign of [-1, 1])
        for (const [from, to] of MASTS) {
          const t = (from + to) / 2;
          const side = sign * span * (1 + 0.28 * Math.sin(Math.PI * t));
          const out = R + 1.6 * Math.sin(Math.PI * t * 0.9) - 1.2 * t;
          b.add(
            c * out - s * side,
            s * out + c * side,
            0.3,
            0.36,
            from && LIFT - 0.1 + height * from,
            LIFT - 0.1 + height * to,
            false,
            angle,
          );
        }
      if (!gate) b.add(c * (R + 0.1), s * (R + 0.1), 0.55, 4.4, 0, LIFT + 1.4, false, angle);
    }
    for (const [x, z] of PENNANTS) b.add(x, z, 0.12, 0.12, 0, PENNANT_TOP);
    for (const [r0, r1, from, to] of BEDS) bedShape(b, r0, r1, from, to);
  },
};

/** Parts of the masts of a harp for the player, as shares of its height. */
const MASTS = [
  [0, 0.06],
  [0.06, 0.13],
  [0.13, 0.22],
] as const;

const BEDS = [
  [26.4, 28.6, 0.78 + 0.2, 1.26],
  [26.4, 28.6, 1.72, 2.1],
  [26.4, 28.6, 2.9, 3.4],
  [26.4, 28.6, 5.05, 5.4],
  [26.4, 28.6, 5.88, 6.1],
] as const;
