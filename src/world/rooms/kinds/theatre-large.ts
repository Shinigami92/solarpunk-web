import { orb, rod, rope, slab } from '../../street/craft.ts';
import { sack } from '../../street/goods.ts';
import { wood } from '../../street/kinds.ts';
import { disc, face, lathe, pole, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { sheetOn, starOf } from './theatre-flat.ts';
import { cloth, CREAM, painted, times } from './theatre-heads.ts';
import { sleeper } from './theatre-scenery.ts';

/** Large pieces between the rows and the windows: houses of board, and a boat to sit in. */

/** Sleeping house as tall as a grown-up, on a board with a strut. The city goes on in the room. */
export function streetFlat(
  x: number,
  z: number,
  turn: number,
  [w, h]: readonly [number, number],
  tint: Vec3,
  roof: Vec3,
  cap?: Vec3,
): Piece {
  const rise = w * (cap ? 0.7 : 1.05);
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.05, hz: w * 1.1, top: h + rise },
    more: [{ x: -0.3, z: 0, hx: 0.22, hz: 0.14, top: 0.6 }],
    draw(d, rng) {
      sleeper(sheetOn(d, 0.012, 0, 0, 1, { step: 0.0012 }), 0, 0.02, w, h, tint, roof, cap);
      // Its back is bare wood with a few battens.
      const back = d.at(0, 0, 0, Math.PI);
      const p = sheetOn(back, -0.006, 0, 0, 1, { step: 0.0008 });
      const bare: Vec3 = [0.72, 0.56, 0.38];
      p.area(bare, [
        [-w, 0.02],
        [w, 0.02],
        [w, 0.02 + h],
        [-w, 0.02 + h],
      ]);
      p.area(bare, [
        [-w * 1.16, 0.02 + h],
        [w * 1.16, 0.02 + h],
        [w * 0.12, 0.02 + h + rise],
        [-w * 0.12, 0.02 + h + rise],
      ]);
      if (cap)
        p.area(bare, [
          [w * 0.62, 0.02 + h + rise * 0.42],
          [-w * 0.62, 0.02 + h + rise * 0.42],
          [-w * 0.52, 0.02 + h + rise * 1.25],
          [-w * 1.05, 0.02 + h + rise],
          [-w * 0.45, 0.02 + h + rise * 1.85],
          [w * 0.18, 0.02 + h + rise * 1.55],
        ]);
      wood(d, 0.4);
      for (const s of [-1, 1])
        slab(d, -0.02, 0, s * (w - 0.05), 0.014, h + 0.02, 0.025, 0, { bevel: 0 });
      for (const y of [0.12, h * 0.55, h - 0.05])
        slab(d, -0.02, y, 0, 0.013, y + 0.05, w - 0.02, 0, { bevel: 0 });
      d.tube(
        [
          [-0.03, h * 0.62, 0],
          [-0.5, 0.03, 0],
        ],
        0.018,
        4,
      );
      slab(d, -0.26, 0, 0, 0.26, 0.035, 0.03, 0, { bevel: 0 });
      sack(d, rng, -0.36, 0.03, 0, 0.11, 0.16, [0.6, 0.48, 0.32]);
    },
  };
}

/** Rowing boat on two trestles with cushions on its seats, a mast, and oars that lean against it. */
export function dinghy(x: number, z: number, turn: number, tints: readonly Vec3[]): Piece {
  const long = 1.35;
  const beam = (t: number): number => (t > 0 ? 0.5 * (1 - t ** 2.6) ** 0.7 : 0.5 - 0.17 * t * t);
  const rim = (t: number): number => 0.6 + 0.12 * Math.max(0, t) ** 2 + 0.03 * t * t;
  const keel = (t: number): number => 0.16 + 0.2 * Math.max(0, t) ** 3.4;
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: 0, z: 0.35, hx: 0.5, hz: 0.95, top: 0.66 },
      { x: 0, z: -0.9, hx: 0.3, hz: 0.4, top: 0.7 },
    ],
    draw(d) {
      // z runs to the stern, so the bow looks along -z.
      const at = (a: number, t: number, by = 1): Vec3 => {
        const [b, r, k] = [beam(t) * by, rim(t), keel(t) + (1 - by) * 0.35];
        return [Math.cos(a) * b, r - (r - k) * Math.sin(a) ** 0.72, -t * long];
      };
      const [across, rows] = [16, 14];
      for (const inside of [false, true]) {
        d.use(inside ? 'beam' : 'plaster', [1, 1, 1], 0.2, 0.4);
        d.grid(
          across,
          rows,
          false,
          (i, j, p) => {
            const a = ((inside ? across - i : i) / across) * Math.PI;
            const q = at(a, (j / rows) * 1.998 - 0.999, inside ? 0.94 : 1);
            p.set([...q, i * 0.1, j * 0.2]);
          },
          (i) => {
            if (inside) return [1, 0.8, 0.56];
            const edge = Math.min(i, across - i);
            return edge < 2 ? CREAM : edge < 3 ? tints[0]! : tints[1]!;
          },
        );
      }
      wood(d, 0.3);
      // Stern board
      const n = 10;
      for (let k = 0; k < n; k++) {
        const [a, b] = [at((k / n) * Math.PI, -0.999), at(((k + 1) / n) * Math.PI, -0.999)];
        const y = rim(-1);
        d.quad(
          [a[0], y, a[2] + 0.01],
          [a[0], a[1], a[2] + 0.01],
          [b[0], b[1], b[2] + 0.01],
          [b[0], y, b[2] + 0.01],
        );
        d.quad(
          [b[0], y, b[2] - 0.01],
          [b[0], b[1], b[2] - 0.01],
          [a[0], a[1], a[2] - 0.01],
          [a[0], y, a[2] - 0.01],
        );
      }
      for (const s of [0, Math.PI])
        d.tube(
          Array.from({ length: rows + 1 }, (_, j) => at(s, (j / rows) * 1.998 - 0.999)),
          0.02,
          6,
        );
      // Seats and cushions
      for (const [k, t] of [-0.62, -0.05, 0.42].entries()) {
        wood(d, 0.2 + k * 0.3);
        slab(d, 0, 0.44, -t * long, beam(t) * 0.88, 0.47, 0.13, 0, { bevel: 0.006 });
        for (const s of t > 0.3 ? [0] : [-1, 1]) {
          cloth(d, tints[(k + (s > 0 ? 1 : 0)) % tints.length]!, k === 1);
          slab(d, s * beam(t) * 0.42, 0.468, -t * long, 0.17, 0.52, 0.13, s * 0.06, {
            bevel: 0.018,
          });
        }
      }
      // Trestles
      for (const b of [-0.62, 0.72]) {
        wood(d, 0.6);
        slab(d, 0, 0.13, b, 0.34, 0.2, 0.03, 0, { bevel: 0.006 });
        for (const s of [-1, 1]) slab(d, s * 0.27, 0, b, 0.04, 0.14, 0.08, 0, { bevel: 0.006 });
      }
      // Mast with a pennant of every colour
      const mast = -0.42 * long + 0.2;
      wood(d, 0.5);
      d.tube(
        [
          [0, 0.2, mast],
          [0, 2.35, mast],
        ],
        (t) => 0.03 - 0.012 * t,
        8,
      );
      painted(d, [0.92, 0.64, 0.2]);
      orb(d, 0, 2.38, mast, 0.035, { sides: 8, rows: 5 });
      for (const [end, sag] of [
        [[0, rim(0.98), -long * 0.97], 0.06],
        [[0, rim(-1) + 0.02, long * 0.98], 0.16],
      ] as const) {
        const line = Array.from({ length: 9 }, (_, k): Vec3 => {
          const t = k / 8;
          return [
            0,
            2.28 + (end[1] - 2.28) * t - Math.sin(t * Math.PI) * sag,
            mast + (end[2] - mast) * t,
          ];
        });
        rope(d);
        d.tube(line, 0.007, 4);
        for (let k = 0; k < 7; k++) {
          const [a, b] = [line[k]!, line[k + 1]!];
          for (const way of [0, Math.PI]) {
            const own = d.at(0, 0, 0, way);
            const s = way ? -1 : 1;
            const m: Vec2 = [-((a[2] + b[2]) / 2) * s, (a[1] + b[1]) / 2 - 0.2];
            sheetOn(own, 0.003, 0, 0).area(tints[(k + (sag > 0.1 ? 1 : 0)) % tints.length]!, [
              [-(a[2] + (b[2] - a[2]) * 0.1) * s, a[1] + (b[1] - a[1]) * 0.1],
              [-(a[2] + (b[2] - a[2]) * 0.9) * s, a[1] + (b[1] - a[1]) * 0.9],
              m,
            ]);
          }
        }
      }
      // Oars lie across the seats.
      for (const s of [-1, 1]) {
        const [from, to]: [Vec3, Vec3] = [
          [s * 0.3, 0.55, 0.85],
          [s * 0.24, 0.74, -1.0],
        ];
        wood(d, 0.7);
        rod(d, from, to, 0.016, 7);
        painted(d, tints[1]!);
        d.tube(
          [
            [to[0], to[1], to[2] + 0.1],
            [to[0], to[1] + 0.02, to[2] - 0.08],
            [to[0], to[1] + 0.05, to[2] - 0.34],
          ],
          (t) => 0.02 + 0.045 * Math.sin(Math.min(1, t * 1.4) * 1.5),
          6,
        );
      }
    },
  };
}

/** Round cloth on the floor with rings of waves, on which the boat floats. */
export function pool(x: number, z: number, r: number, tints: readonly Vec3[]): Piece {
  return {
    x,
    z,
    draw(d) {
      const rings = 5;
      for (let k = 0; k < rings; k++) {
        cloth(d, tints[k % tints.length]!);
        const q = r * (1 - k / rings);
        const n = 48;
        const y = 0.006 + k * 0.0022;
        const middle: Vec3 = [0, y, 0];
        const at = (i: number): Vec3 => {
          const a = (-i / n) * TAU;
          const w = q * (1 + 0.045 * Math.abs(Math.sin(a * 6 + k)));
          return [Math.cos(a) * w, y, Math.sin(a) * w];
        };
        for (let i = 0; i < n; i += 2) d.quad(middle, at(i), at(i + 1), at(i + 2));
      }
      disc(d, 0, 0.019, 0, 0.12, 12);
    },
  };
}

/** Ring that saves lives, between two crossed oars. */
export function lifebuoy(x: number, y: number, z: number, turn: number, tint: Vec3): Piece {
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      for (const s of [-1, 1]) {
        wood(d, 0.4 + s * 0.2);
        d.tube(
          [
            [0.03 + s * 0.012, -0.62, s * 0.62],
            [0.03 + s * 0.012, 0.42, -s * 0.42],
          ],
          0.016,
          6,
        );
        painted(d, tint);
        const blade = sheetOn(d, 0.045 + s * 0.012, 0, 0);
        const on = (t: number, w: number): Vec2 => [
          s * (0.36 + t * 0.4) + w * 0.7,
          0.36 + t * 0.4 - s * w * 0.7,
        ];
        blade.area(tint, [
          on(0, 0.02),
          on(0.3, 0.08),
          on(1, 0.075),
          on(1, -0.075),
          on(0.3, -0.08),
          on(0, -0.02),
        ]);
        blade.area(CREAM, [on(0.62, 0.079), on(0.76, 0.078), on(0.76, -0.078), on(0.62, -0.079)]);
      }
      const n = 24;
      for (let q = 0; q < 8; q++) {
        painted(d, q % 2 ? CREAM : tint);
        pole(
          d,
          Array.from({ length: 4 }, (_, k): Vec3 => {
            const a = ((q * 3 + k) / n) * TAU;
            return [0.1, Math.sin(a) * 0.3, Math.cos(a) * 0.3];
          }),
          0.066,
          8,
        );
      }
      rope(d);
      d.tube(
        Array.from({ length: 33 }, (_, k): Vec3 => {
          const a = (k / 32) * TAU;
          const w = 0.375 + 0.025 * Math.cos(a * 8);
          return [0.1, Math.sin(a) * w, Math.cos(a) * w];
        }),
        0.008,
        4,
      );
      painted(d, times(tint, 0.6));
    },
  };
}

/** Cart with a striped roof. It sells warm popcorn in cones of paper before every play. */
export function popcornCart(x: number, z: number, turn: number, tints: readonly Vec3[]): Piece {
  const [hx, hz, low, top, roof] = [0.34, 0.56, 0.34, 0.88, 2.0];
  const [first, second] = [tints[0]!, tints[1]!];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: hx + 0.04, hz: hz + 0.04, top: 1.4 },
    glow: { x: 0.2, y: 1.7, power: 1.3 },
    draw(d, rng) {
      painted(d, first);
      slab(d, 0, low, 0, hx, top, hz, 0, { bevel: 0.012 });
      wood(d, 0.4);
      slab(d, 0, top, 0, hx + 0.04, top + 0.03, hz + 0.04, 0, { bevel: 0.008 });
      const front = sheetOn(d, hx + 0.002, (low + top) / 2, 0, 1, { step: 0.0012 });
      front.area(CREAM, [
        [-hz + 0.06, -0.2],
        [hz - 0.06, -0.2],
        [hz - 0.06, 0.2],
        [-hz + 0.06, 0.2],
      ]);
      // A cone that overflows
      for (const u of [-0.28, 0.28]) {
        front.area(second, [
          [u, -0.17],
          [u + 0.09, 0.03],
          [u - 0.09, 0.03],
        ]);
        for (const [a, b] of [
          [-0.06, 0.05],
          [0.0, 0.07],
          [0.06, 0.05],
          [-0.03, 0.11],
          [0.035, 0.115],
        ] as const)
          front.oval([0.96, 0.84, 0.5], u + a, b, 0.04, 0.036, 0, 8);
      }
      front.area(first, starOf(0, 0, 0.13, 0, 8));
      // Wheels with spokes, and a leg on the other side
      for (const s of [-1, 1]) {
        painted(d, second);
        const c: Vec3 = [s * (hx + 0.045), 0.27, -hz + 0.3];
        pole(
          d,
          Array.from({ length: 17 }, (_, k): Vec3 => {
            const a = (k / 16) * TAU;
            return [c[0], c[1] + Math.sin(a) * 0.245, c[2] + Math.cos(a) * 0.245];
          }),
          0.024,
          5,
        );
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI;
          const [u, v] = [Math.sin(a) * 0.24, Math.cos(a) * 0.24];
          d.tube(
            [
              [c[0], c[1] - u, c[2] - v],
              [c[0], c[1] + u, c[2] + v],
            ],
            0.011,
            4,
          );
        }
        orb(d, ...c, 0.045, { sides: 8, rows: 5 });
        wood(d, 0.6);
        slab(d, s * (hx - 0.05), 0, hz - 0.08, 0.025, low, 0.025, 0, { bevel: 0 });
        rod(
          d,
          [s * (hx - 0.03), top - 0.08, hz],
          [s * (hx - 0.03), top - 0.02, hz + 0.32],
          0.015,
          6,
        );
        for (const b of [-1, 1])
          rod(
            d,
            [s * (hx - 0.02), top, b * (hz - 0.02)],
            [s * (hx - 0.02), roof, b * (hz - 0.02)],
            0.014,
            6,
          );
      }
      // Roof in stripes with scallops
      const stripes = 8;
      for (let k = 0; k < stripes; k++) {
        cloth(d, k % 2 ? CREAM : first);
        const [b0, b1] = [-0.64 + (k / stripes) * 1.28, -0.64 + ((k + 1) / stripes) * 1.28];
        for (const s of [1, -1]) {
          const edge = (b: number, v: number, out: number): Vec3 => [s * out, v, b];
          const slope: [Vec3, Vec3, Vec3, Vec3] = [
            edge(b1, roof + 0.02, 0.46),
            edge(b0, roof + 0.02, 0.46),
            edge(b0, roof + 0.24, 0),
            edge(b1, roof + 0.24, 0),
          ];
          const m = (b0 + b1) / 2;
          const lip: Vec3[] = [
            edge(b1, roof + 0.02, 0.46),
            edge(b1, roof - 0.05, 0.465),
            edge(m + (b1 - b0) * 0.25, roof - 0.1, 0.467),
            edge(m - (b1 - b0) * 0.25, roof - 0.1, 0.467),
            edge(b0, roof - 0.05, 0.465),
            edge(b0, roof + 0.02, 0.46),
          ];
          if (s > 0) d.quad(...slope);
          else d.quad(slope[1], slope[0], slope[3], slope[2]);
          face(d, lip, s, 0, 0);
          face(
            d,
            lip.map(([a, v, b]): Vec3 => [a - s * 0.004, v, b]),
            -s,
            0,
            0,
          );
          // The same slope from below
          const under = slope.map(([a, v, b]): Vec3 => [a, v - 0.006, b]) as typeof slope;
          if (s > 0) d.quad(under[1], under[0], under[3], under[2]);
          else d.quad(...under);
        }
      }
      for (const s of [-1, 1]) {
        cloth(d, first);
        face(
          d,
          [
            [0.46, roof + 0.02, s * 0.64],
            [-0.46, roof + 0.02, s * 0.64],
            [0, roof + 0.24, s * 0.64],
          ],
          0,
          0,
          s,
        );
        face(
          d,
          [
            [0.46, roof + 0.02, s * 0.636],
            [-0.46, roof + 0.02, s * 0.636],
            [0, roof + 0.24, s * 0.636],
          ],
          0,
          0,
          -s,
        );
      }
      // Popcorn behind a low rim of brass, and cones in a rack
      d.use('brass', [1, 0.86, 0.5], 0.1, 0.3);
      for (const s of [-1, 1]) {
        slab(d, s * 0.25, top + 0.03, 0.16, 0.008, top + 0.17, 0.32, 0, { bevel: 0 });
        slab(d, 0, top + 0.03, 0.16 + s * 0.32, 0.258, top + 0.17, 0.008, 0, { bevel: 0 });
      }
      for (let k = 0; k < 46; k++) {
        const a = k * 2.4;
        const q = Math.sqrt((k + 0.5) / 46);
        const tone = rng.range(0.86, 1.06);
        painted(
          d,
          k % 5 ? [0.98 * tone, 0.9 * tone, 0.66 * tone] : [0.92 * tone, 0.7 * tone, 0.32 * tone],
        );
        orb(
          d,
          Math.cos(a) * q * 0.22,
          top + 0.11 + 0.15 * (1 - q * q) + rng.range(-0.01, 0.01),
          0.16 + Math.sin(a) * q * 0.29,
          rng.range(0.035, 0.048),
          { sides: 5, rows: 3 },
        );
      }
      for (let k = 0; k < 4; k++) {
        const [a, b] = [-0.13 + (k % 2) * 0.24, -0.27 - Math.floor(k / 2) * 0.15];
        cloth(d, k % 2 ? first : second, true);
        lathe(
          d,
          a,
          b,
          [
            [0.012, top + 0.03],
            [0.055, top + 0.2],
            [0.05, top + 0.2],
            [0.02, top + 0.12],
          ],
          9,
          { plain: true },
        );
        painted(d, [0.98, 0.9, 0.66]);
        orb(d, a, top + 0.2, b, 0.05, {
          tall: 0.8,
          sides: 7,
          rows: 4,
          shape: (t) => 0.9 + 0.2 * Math.sin(t * 17),
        });
      }
    },
  };
}
