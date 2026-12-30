import { basket, iron, orb, plank, rod, rubber, slab } from '../../street/craft.ts';
import { coil } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, hoop, lathe, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { tilted, loft, matt, glaze, flap } from './study-animals.ts';

/** What they wear and carry outside, and the stove that warms them afterwards. */

/** Tubular stove on tiles, with a kettle, logs beside it and a pipe up to the ceiling. */
export function stove(x: number, z: number, turn: number, height: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.42, hz: 0.42, top: 1.05 },
    glow: { x: 0.5, y: 0.5, power: 1.5 },
    draw(d, rng) {
      d.use('terracotta', [0.95, 0.9, 0.84], 0.1, 0.3);
      slab(d, 0, 0, 0, 0.48, 0.035, 0.52, 0, { bevel: 0.006 });
      // Tiles protect the wall.
      const back = -0.485;
      matt(d, [0.7, 0.64, 0.52]);
      d.quad([back, 0.035, 0.5], [back, 0.035, -0.5], [back, 1.7, -0.5], [back, 1.7, 0.5]);
      const size = 1 / 6;
      for (let row = 0; row < 10; row++)
        for (let k = 0; k < 6; k++) {
          const g = rng.range(0.82, 1.18);
          // Every glaze comes out of the kiln a little different.
          const sand = (row * 5 + k * 3) % 7 === 0;
          glaze(d, sand ? [0.86 * g, 0.72 * g, 0.44 * g] : [0.12 * g, 0.42 * g, 0.42 * g]);
          const [b, y] = [0.5 - k * size, 0.035 + row * size * 0.999];
          const e = 0.006;
          d.quad(
            [back + 0.004, y + e, b - e],
            [back + 0.004, y + e, b - size + e],
            [back + 0.004, y + size - e, b - size + e],
            [back + 0.004, y + size - e, b - e],
          );
        }
      wood(d, 0.4);
      for (const s of [-1, 1]) slab(d, back + 0.006, 0, s * 0.515, 0.014, 1.715, 0.015);
      slab(d, back + 0.006, 1.7, 0, 0.02, 1.73, 0.55);
      const black = (tone = 1): void =>
        void d.use('iron', [0.42 * tone, 0.46 * tone, 0.46 * tone], 0.1, 0.3);
      black();
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          d.tube(
            [
              [a * 0.2, 0.26, b * 0.2],
              [a * 0.235, 0.12, b * 0.235],
              [a * 0.25, 0.035, b * 0.25],
            ],
            (t) => 0.022 - 0.006 * t,
            7,
          );
      const round = (q: number): number => 1 + 0.07 * Math.cos(q * 4) ** 2;
      lathe(
        d,
        0,
        0,
        [
          [0.05, 0.2],
          [0.25, 0.22],
          [0.275, 0.26],
          [0.265, 0.31],
          [0.265, 0.74],
          [0.285, 0.78],
          [0.29, 0.82],
          [0.27, 0.845],
          [0, 0.85],
        ],
        24,
        { plain: true, shape: round },
      );
      black(1.4);
      lathe(
        d,
        0,
        0,
        [
          [0.3, 0.8],
          [0.31, 0.81],
          [0.31, 0.83],
          [0.29, 0.838],
        ],
        24,
        { plain: true, shape: round },
      );
      // Door with a pane, behind which it burns
      slab(d, 0.272, 0.33, 0, 0.02, 0.71, 0.17, 0, { bevel: 0.008 });
      d.use('emissive', [1, 0.42, 0.12], 0, 0.85);
      d.quad(
        [0.2935, 0.38, 0.125],
        [0.2935, 0.38, -0.125],
        [0.2935, 0.66, -0.125],
        [0.2935, 0.66, 0.125],
      );
      d.use('emissive', [1, 0.78, 0.32], 0, 1);
      for (const [b, tall] of [
        [-0.06, 0.13],
        [0.0, 0.2],
        [0.065, 0.15],
      ] as const)
        flap(
          d,
          [0.295, 0.39, b + 0.045],
          [0.295, 0.39, b - 0.045],
          [0.295, 0.39 + tall, b + 0.008],
        );
      black(1.2);
      for (const b of [-0.042, 0.042]) slab(d, 0.296, 0.38, b, 0.004, 0.66, 0.005, 0, { bevel: 0 });
      brass(d);
      d.tube(
        [
          [0.29, 0.47, 0.15],
          [0.325, 0.475, 0.15],
          [0.325, 0.58, 0.15],
          [0.29, 0.585, 0.15],
        ],
        0.008,
        6,
      );
      black(1.1);
      d.tube(
        [
          [-0.12, 0.84, 0],
          [-0.12, height, 0],
        ],
        0.062,
        14,
      );
      for (const y of [0.9, 1.75, height - 0.03])
        lathe(
          d,
          -0.12,
          0,
          [
            [0.063, y - 0.02],
            [0.074, y - 0.012],
            [0.074, y + 0.012],
            [0.063, y + 0.02],
          ],
          14,
          { plain: true },
        );
      // Kettle
      glaze(d, [0.8, 0.26, 0.12]);
      const [kx, kz] = [0.12, 0.08];
      lathe(
        d,
        kx,
        kz,
        [
          [0.09, 0.85],
          [0.105, 0.865],
          [0.1, 0.94],
          [0.06, 0.985],
          [0.03, 0.99],
          [0.02, 1.005],
          [0.012, 1.02],
          [0, 1.022],
        ],
        18,
        { plain: true },
      );
      d.tube(
        [
          [kx + 0.07, 0.9, kz + 0.05],
          [kx + 0.13, 0.94, kz + 0.09],
          [kx + 0.155, 0.985, kz + 0.11],
        ],
        (t) => 0.018 - 0.008 * t,
        7,
      );
      iron(d);
      d.tube(
        curve(
          [
            [kx - 0.05, 0.97, kz - 0.036],
            [kx - 0.045, 1.07, kz - 0.03],
            [kx + 0.045, 1.07, kz + 0.03],
            [kx + 0.05, 0.97, kz + 0.036],
          ],
          9,
        ),
        0.006,
        5,
      );
    },
  };
}

/** Rack with split logs. Its back stands at x = 0. */
export function logs(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.18, hz: 0.42, top: 0.85 },
    draw(d, rng) {
      iron(d);
      for (const s of [-1, 1]) {
        for (const a of [-0.13, 0.13]) slab(d, a, 0, s * 0.41, 0.012, 0.86, 0.012);
        slab(d, 0, 0.84, s * 0.41, 0.14, 0.86, 0.012);
      }
      for (const a of [-0.13, 0.13]) slab(d, a, 0.06, 0, 0.012, 0.08, 0.41);
      const r = 0.062;
      for (let row = 0; row < 7; row++)
        for (let k = 0; k < 6 - (row % 2); k++) {
          const b = (k - (5 - (row % 2)) / 2) * r * 2.12;
          const y = 0.08 + r + row * r * 1.78;
          const q = r * rng.range(0.82, 1.02);
          const end = 0.15 + rng.range(-0.02, 0.03);
          d.use('plaster', [0.36 * rng.range(0.8, 1.2), 0.26, 0.18], 0.2, 0.4);
          const sides = 6;
          d.tube(
            [
              [-0.14, y, b],
              [end, y, b],
            ],
            q,
            sides,
          );
          matt(d, [0.8, 0.6 * rng.range(0.9, 1.08), 0.38]);
          d.tube(
            [
              [end - 0.001, y, b],
              [end, y, b],
            ],
            (t) => q * (1 - t),
            sides,
          );
        }
    },
  };
}

/** Rubber boot that looks along x. */
function boot(d: Draft, x: number, z: number, turn: number, size: number, tint: Vec3): void {
  const own = tilted(d.at(x, 0.0, z, turn), size);
  loft(
    own,
    {
      line: [
        [-0.02, 0.33],
        [-0.022, 0.22],
        [-0.02, 0.1],
        [0.045, 0.055],
        [0.14, 0.045],
        [0.2, 0.034],
      ],
      high: [0.064, 0.056, 0.058, 0.05, 0.036, 0.008],
      wide: [0.058, 0.052, 0.044, 0.044, 0.046, 0.014],
      sides: 8,
      rows: 9,
    },
    (_, t) => (t < 0.05 ? [tint[0] * 0.6, tint[1] * 0.6, tint[2] * 0.6] : tint),
  );
  matt(own, [0.03, 0.03, 0.03]);
  const rim = Array.from({ length: 8 }, (_, i): Vec3 => {
    const a = (i / 8) * TAU;
    return [-0.02 + Math.cos(a) * 0.057, 0.325, Math.sin(a) * 0.052];
  });
  face(own, rim, 0, 1, 0);
  rubber(own);
  slab(own, 0.055, 0, 0, 0.138, 0.018, 0.046, 0, { bevel: 0 });
  slab(own, -0.03, 0.01, 0, 0.05, 0.035, 0.044, 0, { bevel: 0 });
}

/** Rain cape with a hood on its peg. */
function cape(
  d: Draft,
  z: number,
  top: number,
  long: number,
  wide: number,
  tint: Vec3,
  phase: number,
): void {
  const n = 22;
  const rows = 6;
  const at = (i: number, j: number): Vec3 => {
    const t = j / rows;
    const a = (1 - (i / n) * 2) * 1.75;
    const spread =
      0.05 + (wide - 0.05) * Math.sin(Math.min(1, t * 1.25 + 0.05) * (Math.PI / 2)) ** 0.8;
    const fold =
      1 +
      0.13 * Math.sin(a * 6.5 + phase) * Math.min(1, t * 2) +
      0.05 * Math.sin(a * 13 + phase * 2) * t;
    const r = spread * fold;
    return [
      0.03 + Math.max(0, Math.cos(a)) * r * 0.52 + 0.012 * (1 + Math.sin(a * 6.5 + phase)) * t,
      top - long * t + 0.012 * Math.sin(a * 5 + phase) * t,
      z + Math.sin(a) * r,
    ];
  };
  d.use('ceramic', tint, 0.1, 0.4);
  d.grid(n, rows, false, (i, j, p) => {
    // Rows run downwards, so the columns run from right to left. Nobody sees the lining.
    p.set(at(n - i, j));
    p[3] = 0.55 + i * 0.002;
    p[4] = 1.5;
  });
  orb(d, 0.085, top + 0.005, z, 0.1, { tall: 1.15, sides: 12, rows: 7 });
  matt(d, [tint[0] * 0.25, tint[1] * 0.25, tint[2] * 0.25]);
  orb(d, 0.13, top - 0.015, z, 0.068, { tall: 1.2, sides: 10, rows: 5 });
  brass(d);
  for (let k = 0; k < 4; k++) {
    const [px, py, pz] = at(n / 2, 0.8 + k * 1.1);
    orb(d, px, py, pz, 0.011, { sides: 5, rows: 3 });
  }
}

function strawHat(d: Draft, x: number, y: number, z: number, band: Vec3): void {
  matt(d, [0.82, 0.64, 0.36]);
  lathe(
    d,
    x,
    z,
    [
      [0.17, y],
      [0.175, y + 0.006],
      [0.1, y + 0.014],
      [0.092, y + 0.02],
      [0.085, y + 0.09],
      [0.06, y + 0.105],
      [0, y + 0.107],
    ],
    20,
    { plain: true, shape: (a, t) => 1 + 0.03 * Math.sin(a * 3) * (1 - t) },
  );
  matt(d, band);
  lathe(
    d,
    x,
    z,
    [
      [0.0955, y + 0.018],
      [0.092, y + 0.045],
    ],
    20,
    { plain: true },
  );
}

/** Pegs with rain capes, hats above and rubber boots below. Its back stands at x = 0. */
export function wardrobe(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.17, hz: half, top: 1.98 },
    draw(outer, rng) {
      const d = outer.at(-0.17, 0, 0, 0);
      wood(d, 0.35);
      slab(d, 0.012, 1.62, 0, 0.012, 1.76, half, 0, { bevel: 0.004 });
      slab(d, 0.15, 1.84, 0, 0.15, 1.865, half, 0, { bevel: 0.006 });
      for (const s of [-1, 1]) {
        plank(
          d,
          [0.015, 1.72, s * (half - 0.05)],
          [0.25, 1.845, s * (half - 0.05)],
          0.025,
          0.02,
          [0, 0, 1],
        );
        slab(d, 0.16, 0, s * (half - 0.02), 0.15, 0.13, 0.015);
      }
      for (const a of [0.05, 0.12, 0.19, 0.26]) slab(d, a, 0.11, 0, 0.022, 0.13, half - 0.03);
      const step = (half * 2) / 3;
      for (const [k, [tint, long, wide]] of (
        [
          [[0.95, 0.66, 0.1], 1.02, 0.2],
          [[0.13, 0.4, 0.38], 1.08, 0.2],
          [[0.82, 0.24, 0.13], 0.72, 0.155],
        ] as const
      ).entries()) {
        const b = -half + (k + 0.5) * step;
        brass(d);
        rod(d, [0.02, 1.7, b], [0.1, 1.72, b], 0.009, 6);
        cape(d, b, 1.62, long, wide, tint, k * 2.1);
      }
      strawHat(d, 0.17, 1.866, -half + 0.22, [0.1, 0.4, 0.42]);
      strawHat(d, 0.16, 1.866, half - 0.24, [0.8, 0.26, 0.14]);
      basket(d, 0.16, 1.866, 0, 0.09, 0.11, 0.11, { sides: 10, rows: 3 });
      for (const [k, [tint, size]] of (
        [
          [[0.1, 0.24, 0.14], 1],
          [[0.93, 0.62, 0.08], 0.95],
          [[0.1, 0.24, 0.36], 1],
          [[0.8, 0.2, 0.12], 0.68],
        ] as const
      ).entries()) {
        const b = -half + 0.14 + k * ((half * 2 - 0.26) / 3.2);
        for (const s of [-1, 1])
          boot(
            d.at(0, 0.13, 0, 0),
            0.1 + rng.range(-0.01, 0.015),
            b + s * 0.054 * size,
            rng.range(-0.12, 0.12),
            size,
            tint,
          );
      }
    },
  };
}

/** Canoe that hangs on the wall and shows its ribs. Its back stands at x = 0. */
export function canoe(x: number, y: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      const beam = (s: number): number => 0.36 * (1 - Math.abs(s) ** 2.4) ** 0.85;
      const rim = (s: number): number => 0.33 + 0.1 * s ** 4;
      const keel = (s: number): number => 0.035 + 0.1 * Math.abs(s) ** 7;
      // b runs from the upper to the lower rim
      const at = (s: number, b: number, thick = 0): Vec3 => {
        const q = Math.PI * b;
        const deep = rim(s) - keel(s) - thick;
        return [
          rim(s) - deep * Math.sin(q) ** 0.7,
          Math.cos(q) * Math.max(0, beam(s) - thick),
          s * (half - thick),
        ];
      };
      const [n, m] = [24, 8];
      for (const inner of [true, false]) {
        if (inner) d.use('beam', [0.94, 0.7, 0.46], 0.1, 0.55);
        else d.use('ceramic', [0.1, 0.36, 0.33], 0.1, 0.3);
        d.grid(n, m, false, (i, j, p) => {
          const s = (i / n) * 2 - 1;
          p.set(at(inner ? -s : s, 1 - j / m, inner ? 0.012 : 0));
          p[3] = (j / m) * 1.1;
          p[4] = s * half;
        });
      }
      wood(d, 0.2);
      for (const b of [0, 1])
        d.tube(
          Array.from({ length: 19 }, (_, k) => at((k / 18) * 2 - 1, b)),
          0.016,
          6,
        );
      for (let k = -6; k <= 6; k++) {
        const s = k * 0.135;
        d.use('beam', [0.78, 0.54, 0.34], 0.1, (k * 0.17 + 2) % 1);
        d.tube(
          Array.from({ length: 9 }, (_, i) => at(s, i / 8, 0.018)),
          0.012,
          4,
        );
      }
      wood(d, 0.7);
      for (const s of [-0.3, 0.06, 0.42]) {
        const w = beam(s) - 0.005;
        slab(d, rim(s) - 0.02, -w, s * half, 0.012, w, 0.035, 0, { bevel: 0.004 });
      }
      for (const s of [-0.62, 0.68]) {
        const w = beam(s) - 0.03;
        d.use('plaster', [0.78, 0.62, 0.38], 0.2, 0.4);
        slab(d, rim(s) - 0.08, -w, s * half, 0.012, w, 0.13, 0, { bevel: 0.004 });
        wood(d, 0.7);
        for (const e of [-0.13, 0.13]) slab(d, rim(s) - 0.078, -w, s * half + e, 0.018, w, 0.016);
      }
      // Two brackets carry it.
      iron(d);
      for (const s of [-0.45, 0.45]) {
        const low = -beam(s) - 0.018;
        d.tube(
          [
            [0, low - 0.16, s * half],
            [0, low, s * half],
            [rim(s) + 0.02, low, s * half],
            [rim(s) + 0.03, low + 0.05, s * half],
          ],
          0.012,
          6,
        );
        d.tube(
          [
            [0, low - 0.15, s * half],
            [rim(s) * 0.7, low - 0.005, s * half],
          ],
          0.009,
          6,
        );
      }
    },
  };
}

function paddle(d: Draft, a: Vec3, b: Vec3, tint: Vec3): void {
  const at = (t: number): Vec3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  wood(d, 0.3);
  d.tube([at(0.3), at(0.98)], 0.014, 8);
  plank(
    d,
    [at(0.985)[0], at(0.985)[1], at(0.985)[2] - 0.045],
    [at(0.985)[0], at(0.985)[1], at(0.985)[2] + 0.045],
    0.026,
    0.026,
    [1, 0, 0],
    { bevel: 0.01 },
  );
  matt(d, tint);
  d.tube(
    [0, 0.03, 0.12, 0.25, 0.33].map(at),
    (t) => [0.03, 0.075, 0.09, 0.055, 0.014][Math.round(t * 4)]!,
    10,
    0.16,
  );
}

/** Net on a long handle. The bag hangs from its hoop. */
function net(d: Draft, foot: Vec3, top: Vec3, r: number, tint: Vec3): void {
  wood(d, 0.5);
  d.tube([foot, top], 0.012, 7);
  const [tx, ty, tz] = top;
  iron(d);
  d.tube(hoop(tx, ty + r, tz, r, 16, [0, 1, 0], [0.25, 0, 0.97]), 0.006, 5);
  matt(d, tint);
  const n = 10;
  const bag = (i: number, j: number): Vec3 => {
    const a = ((i % n) / n) * TAU;
    const t = j / 4;
    const q = r * (1 - 0.75 * t ** 1.6);
    return [
      tx + 0.05 + 0.2 * Math.sin(t * 1.5) + Math.sin(a) * q * 0.25,
      ty + r - 0.22 * t * t + Math.cos(a) * q * (1 - 0.3 * t),
      tz + Math.sin(a) * q * 0.97,
    ];
  };
  // Cords of the mesh, so that the wall shows behind it
  for (let i = 0; i < n; i++)
    d.tube(
      [0, 1, 2, 3, 4].map((j) => bag(i, j)),
      0.0022,
      3,
    );
  for (let j = 1; j <= 4; j++)
    d.tube(
      Array.from({ length: n + 1 }, (_, i) => bag(i, j)),
      0.0022,
      3,
    );
}

/** Bench below the canoe with everything for a day on the water. Its back stands at x = 0. */
export function gear(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.23, hz: half, top: 0.8 },
    draw(outer, rng) {
      const d = outer.at(-0.23, 0, 0, 0);
      wood(d, 0.25);
      for (const a of [0.06, 0.17, 0.28, 0.39]) slab(d, a, 0.43, 0, 0.05, 0.46, half);
      for (const s of [-1, 0, 1]) {
        slab(d, 0.05, 0, s * (half - 0.06), 0.03, 0.43, 0.03, 0, { bevel: 0 });
        slab(d, 0.4, 0, s * (half - 0.06), 0.03, 0.43, 0.03);
        slab(d, 0.225, 0.37, s * (half - 0.06), 0.15, 0.43, 0.025, 0, { bevel: 0 });
      }
      for (const a of [0.1, 0.23, 0.36])
        slab(d, a, 0.12, 0, 0.055, 0.14, half - 0.03, 0, { bevel: 0 });
      // Buckets of zinc
      for (const [b, tint] of [
        [half - 0.24, [0.5, 0.55, 0.57]],
        [half - 0.58, [0.42, 0.47, 0.5]],
      ] as const) {
        glaze(d, tint);
        lathe(
          d,
          0.22,
          b,
          [
            [0.1, 0.46],
            [0.103, 0.475],
            [0.142, 0.7],
            [0.15, 0.71],
            [0.146, 0.72],
            [0.138, 0.71],
            [0.1, 0.5],
            [0, 0.49],
          ],
          18,
          { plain: true },
        );
        d.tube(
          Array.from({ length: 9 }, (_, i): Vec3 => {
            const a = Math.PI * (0.03 + (i / 8) * 0.94);
            return [0.22 + 0.1 * Math.sin(a), 0.7 + 0.05 * Math.sin(a), b + Math.cos(a) * 0.146];
          }),
          0.004,
          5,
        );
      }
      // Bottles for samples in a carrier
      const c = 0.02;
      wood(d, 0.8);
      slab(d, 0.22, 0.46, c, 0.12, 0.475, 0.26);
      for (const s of [-1, 1]) {
        slab(d, 0.22 + s * 0.12, 0.46, c, 0.008, 0.56, 0.26);
        slab(d, 0.22, 0.46, c + s * 0.255, 0.12, 0.72, 0.008);
      }
      rod(d, [0.22, 0.7, c - 0.25], [0.22, 0.7, c + 0.25], 0.012, 7);
      for (let k = 0; k < 8; k++) {
        const [a, b] = [k % 2 ? 0.165 : 0.275, c - 0.18 + Math.floor(k / 2) * 0.12];
        glaze(
          d,
          rng.pick([
            [0.3, 0.46, 0.34],
            [0.46, 0.5, 0.3],
            [0.3, 0.44, 0.48],
          ] as const),
        );
        lathe(
          d,
          a,
          b,
          [
            [0.036, 0.476],
            [0.038, 0.6],
            [0.016, 0.635],
            [0.016, 0.66],
          ],
          10,
          { plain: true },
        );
        matt(d, [0.6, 0.42, 0.26]);
        lathe(
          d,
          a,
          b,
          [
            [0.018, 0.655],
            [0.018, 0.68],
            [0, 0.682],
          ],
          8,
          { plain: true },
        );
      }
      coil(d, 0.22, 0.468, -half + 0.72, 0.13, 4);
      basket(d, 0.22, 0.46, -half + 0.3, 0.13, 0.17, 0.24, { sides: 14, rows: 5 });
      d.use('fabric', [0.62, 0.72, 0.62], 0.1, 0.05);
      orb(d, 0.22, 0.68, -half + 0.3, 0.14, { tall: 0.4, sides: 12, rows: 5 });
      // Crates and folded tarpaulins below
      for (const [b, tint, w] of [
        [half - 0.42, [0.2, 0.42, 0.4], 0.28],
        [-0.12, [0.8, 0.62, 0.3], 0.24],
      ] as const)
        for (let k = 0; k < 3; k++) {
          d.use('fabric', [tint[0] * (1 - k * 0.12), tint[1] * (1 - k * 0.12), tint[2]], 0.1, 0.05);
          slab(d, 0.23, 0.14 + k * 0.058, b, 0.16, 0.196 + k * 0.058, w - k * 0.01, 0.02 * k, {
            bevel: 0.024,
          });
        }
      wood(d, 0.9);
      slab(d, 0.22, 0.14, -half + 0.42, 0.16, 0.34, 0.26, 0, { bevel: 0.006 });
      iron(d);
      for (const b of [-half + 0.27, -half + 0.57])
        slab(d, 0.382, 0.14, b, 0.003, 0.342, 0.018, 0, { bevel: 0 });
      // Nets and paddles lean in the corner beside it.
      net(d, [0.42, 0, -half - 0.1], [0.1, 1.35, -half - 0.16], 0.19, [0.24, 0.42, 0.36]);
      net(d, [0.46, 0, -half - 0.32], [0.1, 1.15, -half - 0.44], 0.15, [0.62, 0.5, 0.26]);
      paddle(d, [0.4, 0.0, half + 0.14], [0.03, 1.6, half + 0.1], [0.86, 0.32, 0.16]);
      paddle(d, [0.42, 0.0, half + 0.36], [0.03, 1.62, half + 0.3], [0.95, 0.66, 0.16]);
    },
  };
}
