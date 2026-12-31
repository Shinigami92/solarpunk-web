import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { solarTree } from '../street/centre.ts';
import { brass, cells, coolLine, glow, shell, warmLine, wood } from '../street/kinds.ts';
import { boltRing } from '../street/craft.ts';
import { ball, disc, face, hoop, lathe, TAU, type Profile } from '../street/shapes.ts';
import {
  band,
  bed,
  bedShape,
  cage,
  DUSK,
  drawPetal,
  drawSpiral,
  lay,
  LIFT,
  PALE,
  petalShape,
  ribbon,
  SAND,
  SEA,
  spiralShape,
  terrace,
  type Petal,
  type Site,
  type Spiral,
} from './common.ts';
import { turntable } from './details.ts';
import { SOLAR_NODES, solarRoutes } from './routes.ts';

const [SUN, , , , , TOWER] = SOLAR_NODES as [
  readonly [number, number],
  unknown,
  unknown,
  unknown,
  unknown,
  readonly [number, number],
];
/** The street arrives here. */
const ENTRY = 0.72;

/** Great petals around the terrace. They make a gap for the way in, the sun and the tower. */
const CROWN = Array.from({ length: 16 }, (_, k) => ENTRY + ((k + 0.5) / 16) * TAU).filter(
  (a) =>
    Math.cos(a - ENTRY) < 0.95 &&
    Math.cos(a - Math.atan2(TOWER[1], TOWER[0])) < 0.97 &&
    Math.cos(a - Math.PI) < 0.975,
);

/** Height of the viewing platform and the stairs that lead there. */
const STEPS = 22;
export const PLATFORM = LIFT + 8;
export const STAIRS: Spiral = {
  x: TOWER[0],
  z: TOWER[1],
  from: 3.2,
  step: 0.336,
  count: STEPS,
  inner: 1.75,
  outer: 3.55,
  y: LIFT,
  rise: 8 / STEPS,
};
const LANDING = STAIRS.from + STAIRS.step * STEPS;
/** The platform leaves room for heads on the last steps. */
const AROUND = 3.75;
export const LANTERN = 15.2;

const stem = (t: number): number => 0.72 + 0.95 * (1 - t) ** 2.4 + 1.25 * Math.max(0, t - 0.5) ** 2;

function crownPetal(a: number): Petal {
  return {
    x: 0,
    z: 0,
    angle: a,
    spine: (t) => [25.6 + 0.7 * t + 3.4 * t * t, LIFT + 9.2 * t - 1.1 * t * t],
    width: 5.6,
    cup: 0.16,
    belly: 0.74,
  };
}

function tower(d: Draft): void {
  const [x, z] = TOWER;
  shell(d);
  if (d.lod > 1) {
    d.tube(
      [
        [x, 0, z],
        [x, 13.4, z],
      ],
      0.9,
      d.by(5, 5, 5, 4),
    );
  } else {
    cage(
      d,
      x,
      z,
      d.by(8, 5, 3, 3),
      1.9,
      stem,
      LIFT,
      13.2,
      (t) => 0.13 - 0.06 * t,
      d.by(13, 6, 1, 1),
    );
    for (const [y, r] of [
      [LIFT + 0.05, stem(0) + 0.08],
      [6.4, stem(0.47) + 0.06],
      [13.2, stem(1) + 0.06],
    ] as const)
      d.tube(hoop(x, y, z, r, d.by(28, 10, 6, 6)), 0.1, d.by(6, 3, 3, 3));
  }
  drawSpiral(
    d,
    STAIRS,
    () => shell(d, 0.4),
    () => wood(d),
  );
  // Viewing platform
  const n = d.by(28, 12, 6, 5);
  const ring = (profile: Parameters<typeof band>[1]): void =>
    band(d, profile, n, LANDING, LANDING + AROUND, x, z);
  shell(d);
  const plate: Profile = [
    [1.25, PLATFORM - 0.3],
    [4, PLATFORM - 0.2],
    [4.15, PLATFORM - 0.05],
    [4.1, PLATFORM],
  ];
  ring(plate);
  lay(d, PALE, 0.6);
  ring([
    [4.1, PLATFORM],
    [1.2, PLATFORM],
  ]);
  // Both ends at the stairs
  shell(d);
  if (d.lod === 0)
    for (const end of [0, AROUND]) {
      const a = LANDING + end;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const out = end ? 1 : -1;
      face(
        d,
        [...plate, [1.2, PLATFORM] as const].map(([r, y]): Vec3 => [x + c * r, y, z + s * r]),
        -s * out,
        0,
        c * out,
      );
    }
  if (d.lod < 2) {
    brass(d);
    const rail = (r: number, y: number): Vec3[] =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = LANDING + (AROUND * i) / n;
        return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
      });
    d.tube(rail(4.02, PLATFORM + 1), 0.04, d.by(5, 3, 3, 3));
    if (d.lod === 0) {
      for (let i = 0; i <= 14; i++) {
        const a = LANDING + (AROUND * i) / 14;
        const c = x + Math.cos(a) * 4.02;
        const s = z + Math.sin(a) * 4.02;
        d.tube(
          [
            [c, PLATFORM, s],
            [c, PLATFORM + 1, s],
          ],
          0.02,
          3,
        );
      }
      warmLine(d);
      d.tube(rail(4.17, PLATFORM - 0.05), 0.022, 3);
    }
  }
  // Three rings of petals open around the lantern.
  const rings = [
    [11, 6.6, 3.6, 12.4, 0],
    [8, 4.4, 5.8, 12.8, 0.4],
    [6, 2.3, 6.4, 13.1, 0.1],
  ] as const;
  for (const [count, far, high, from, turn] of rings) {
    const real = d.by(count, count, Math.ceil(count / 2), 4);
    for (let k = 0; k < real; k++) {
      drawPetal(
        d,
        {
          x,
          z,
          angle: ((k + turn) / real) * TAU,
          spine: (t) => [0.9 + far * t, from + high * (0.35 * t + 0.65 * t * t)],
          width: (far * 0.62 + 1) * (count / real),
          cup: 0.12,
        },
        d.by(3, 2, 1, 1),
        d.by(6, 3, 1, 1),
        () => cells(d, 0.3),
        () => shell(d),
        far > 6 ? () => warmLine(d) : undefined,
      );
    }
  }
}

/** A flower of light at the western rim. The beam starts in its heart. */
function sun(d: Draft): void {
  const [x, z] = SUN;
  const rings = [
    [13, 4.4, 3.4, 2.7],
    [11, 2.7, 4.9, 2],
  ] as const;
  for (const [ring, [count, far, high, width]] of rings.entries()) {
    for (let k = 0; k < count; k++) {
      const angle = ((k + 0.5 + ring * 0.5) / count) * TAU;
      // The light needs a way out, and the player a way in.
      if (Math.cos(angle) > (ring ? 0.8 : 0.72)) continue;
      drawPetal(
        d,
        {
          x,
          z,
          angle,
          spine: (t) => [1.1 + far * t, LIFT + high * t ** 1.7],
          width,
          cup: 0.16,
        },
        d.by(3, 2, 1, 1),
        d.by(6, 3, 1, 1),
        () => d.use('brass', [1, 0.86, 0.6], 0.04, 0.3),
        () => shell(d),
        () => warmLine(d),
      );
    }
  }
  if (d.lod > 1) return;
  shell(d);
  lathe(
    d,
    x,
    z,
    [
      [1.3, LIFT - 0.02],
      [1.2, LIFT + 0.14],
      [0.5, LIFT + 0.4],
      [0.24, LIFT + 1],
      [0.34, LIFT + 1.35],
      [0.3, LIFT + 1.4],
    ],
    d.by(28, 10, 4, 4),
  );
  brass(d);
  d.tube(
    hoop(x, LIFT + 1.95, z, 0.86, d.by(28, 10, 4, 4), [0, 1, 0], [0, 0, 1]),
    0.05,
    d.by(6, 3, 3, 3),
  );
}

export const solar: Site = {
  draw(stage) {
    const { d, rng, spot } = stage;
    terrace(d, stage.reach, [PALE, SEA, PALE, SAND], [22.4, 21.8, 9]);
    if (d.lod < 2) {
      // Rays in warmer stone and in gold
      const rays = d.by(32, 16, 1, 1);
      for (let k = 0; k < rays; k++) {
        if (k % 2) d.use('mosaic', [1, 0.74, 0.36], 0.05, 0.3);
        else lay(d, ['limestone', [0.8, 0.62, 0.45]], 0.5);
        const a = ((k + 0.5) / rays) * TAU;
        const from = k % 2 ? 9 : 4.6;
        ribbon(
          d,
          Array.from({ length: 5 }, (_, i): Vec3 => {
            const r = from + ((21.8 - from) * i) / 4;
            return [Math.cos(a) * r, LIFT + 0.004, Math.sin(a) * r];
          }),
          (t) => 0.02 + (k % 2 ? 0.2 : 0.74) * Math.sin(Math.PI * (0.1 + t * 0.9)) ** 0.8,
        );
      }
      lay(d, DUSK, 0.3);
      band(
        d,
        [
          [4.4, LIFT + 0.006],
          [3.9, LIFT + 0.006],
        ],
        d.by(48, 20, 4, 4),
      );
      // A flower of glass cells in the middle gathers light as well.
      for (const [count, far, wide, finish] of [
        [12, 3.8, 0.78, 0],
        [12, 2.7, 0.5, 1],
      ] as const) {
        if (finish) lay(d, SEA, 0.3);
        else d.use('solar', [1, 1.05, 1.1], 0.05, 0.3);
        for (let k = 0; k < count; k++) {
          const a = ((k + finish / 2) / count) * TAU;
          ribbon(
            d,
            Array.from({ length: d.by(9, 4, 1, 1) }, (_, i): Vec3 => {
              const r = 0.7 + (far - 0.7) * (i / (d.by(9, 4, 1, 1) - 1));
              return [Math.cos(a) * r, LIFT + 0.006 + finish * 0.004, Math.sin(a) * r];
            }),
            (t) => 0.03 + wide * Math.sin(Math.PI * t ** 0.8) ** 0.8,
          );
        }
      }
      d.use('brass', [1, 0.84, 0.56], 0.05, 0.3);
      disc(d, 0, LIFT + 0.014, 0, 0.7, d.by(48, 12, 4, 4));
      // Beds of the lines of light
      for (const { points } of solarRoutes) {
        brass(d);
        ribbon(d, points, 0.42, 0.012);
        d.use('slate', [0.2, 0.26, 0.3], 0.05, 0.4);
        ribbon(d, points, 0.36, 0.018);
      }
      // Each mirror turns the one before it, with a chain that runs in the floor beside the light.
      for (const { points } of solarRoutes.slice(1, 4)) {
        for (const side of [-0.68, 0.68]) {
          d.use('slate', [0.3, 0.34, 0.36], 0.05, 0.6);
          ribbon(d, points, 0.1, 0.013, side);
          if (d.lod > 0) continue;
          const [ax, y, az] = points[0]!;
          const [bx, , bz] = points.at(-1)!;
          const links = Math.floor(Math.hypot(bx - ax, bz - az) / 0.42);
          d.out.detail(() => {
            for (let i = 0; i < links; i++) {
              const at = (t: number): Vec3 => [ax + (bx - ax) * t, y, az + (bz - az) * t];
              brass(d);
              ribbon(d, [at((i + 0.1) / links), at((i + 0.9) / links)], 0.05, 0.0165, side);
            }
          });
        }
      }
      for (const [k, [x, z]] of SOLAR_NODES.entries()) {
        const r = k === 0 ? 2.4 : k === 5 ? 1.5 : 1.75;
        lay(d, DUSK, 0.2 + k * 0.1);
        disc(d, x, LIFT + 0.02, z, r, d.by(36, 14, 4, 4));
        brass(d);
        const n = d.by(36, 14, 4, 4);
        band(
          d,
          [
            [r, LIFT + 0.024],
            [r - 0.07, LIFT + 0.024],
          ],
          n,
          0,
          TAU,
          x,
          z,
        );
        if (k === 0 || k === 5) continue;
        turntable(spot(x, z, 0, LIFT + 0.02));
        if (d.lod > 0) continue;
        // Eight marks for the eight directions of a mirror
        for (let m = 0; m < 8; m++) {
          const a = (m / 8) * TAU;
          const at = (q: number): Vec3 => [x + Math.cos(a) * q, LIFT + 0.024, z + Math.sin(a) * q];
          ribbon(d, [at(1.2), at(1.62)], (t) => 0.09 * (1 - t) + 0.01);
        }
      }
    }
    tower(d);
    sun(d);
    for (const a of CROWN) {
      const petal = crownPetal(a);
      drawPetal(
        d,
        petal,
        d.by(5, 3, 1, 1),
        d.by(8, 4, 2, 1),
        () => cells(d, (a * 0.37) % 1),
        () => shell(d),
        () => warmLine(d),
      );
      if (d.lod > 1) continue;
      // Rib on the back and a foot that holds the petal
      shell(d);
      d.tube(
        Array.from({ length: d.by(9, 4, 2, 2) }, (_, i): Vec3 => {
          const [r, y] = petal.spine((i / (d.by(9, 4, 2, 2) - 1)) * 0.9);
          return [Math.cos(a) * (r + 0.27), y, Math.sin(a) * (r + 0.27)];
        }),
        (t) => 0.2 - 0.15 * t,
        d.by(6, 3, 3, 3),
      );
      lathe(
        d,
        Math.cos(a) * 25.5,
        Math.sin(a) * 25.5,
        [
          [0.75, LIFT - 0.02],
          [0.66, LIFT + 0.12],
          [0.2, LIFT + 0.34],
        ],
        d.by(24, 7, 4, 4),
      );
      if (d.lod > 0) continue;
      boltRing(d, Math.cos(a) * 25.5, LIFT + 0.166, Math.sin(a) * 25.5, 0.56, 8, 0.028, a);
      glow(d);
      ball(d, Math.cos(a) * 24.9, LIFT + 0.12, Math.sin(a) * 24.9, 0.09, 6);
    }
    for (const [r0, r1, from, to] of BEDS) bed(stage, r0, r1, from, to);
    for (const [x, z, h] of TREES) solarTree(spot(x, z, h, LIFT), rng, h / 9, h);
    if (d.lod > 0) return;
    coolLine(d);
    band(
      d,
      [
        [3.02, LIFT + 0.012],
        [2.95, LIFT + 0.012],
      ],
      48,
    );
  },
  shape(b) {
    for (const a of CROWN) {
      b.add(Math.cos(a) * 25.7, Math.sin(a) * 25.7, 0.3, 0.45, 0, LIFT + 0.4, false, a);
      petalShape(b, crownPetal(a), [0.02, 0.07, 0.14, 0.24, 0.36]);
    }
    const [x, z] = TOWER;
    spiralShape(b, STAIRS);
    b.ring(x, z, 2.7, 1.45, LANDING, LANDING + AROUND, 9, PLATFORM - 0.25, PLATFORM, true);
    b.ring(x, z, 4.05, 0.06, LANDING, LANDING + AROUND, 9, PLATFORM, PLATFORM + 1);
    b.add(x, z, 0.8, 0.8, 0, 13);
    // The bars of the tower stand further apart at their feet.
    for (const [r, from, to] of [
      [1.62, 0, LIFT + 1],
      [1.42, LIFT + 1, LIFT + 2.2],
      [1.2, LIFT + 2.2, LIFT + 4],
    ] as const)
      for (let k = 0; k < 4; k++)
        b.add(x, z, r * 0.92, r * 0.38, from, to, false, (k * Math.PI) / 4);
    // Petals of the sun, open to the east. They lean out.
    for (const [r, half, from, to] of [
      [1.75, 0.65, 0, LIFT + 0.4],
      [2.45, 0.7, LIFT + 0.4, LIFT + 1],
      [3.05, 0.75, LIFT + 1, LIFT + 1.8],
    ] as const)
      b.ring(SUN[0], SUN[1], r, half, 0.85, TAU - 0.85, 9, from, to);
    b.add(SUN[0], SUN[1], 0.5, 0.5, 0, LIFT + 1.4);
    for (const [r0, r1, from, to] of BEDS) bedShape(b, r0, r1, from, to);
    for (const [tx, tz] of TREES) {
      b.ring(tx, tz, 1.3, 0.4, 0, TAU, 8, 0, LIFT + 0.46, true);
      b.add(tx, tz, 0.5, 0.5, 0, 4.4);
    }
  },
};

const BEDS = [
  [22.6, 24.4, 2.05, 2.75],
  [22.6, 24.4, 3.62, 4.28],
  [22.6, 24.4, 4.62, 5.28],
  [22.6, 24.4, 6.12, 6.62],
] as const;
/** Smaller solar trees shade the quiet side. */
const TREES = [[-12, -14, 6.4]] as const;
