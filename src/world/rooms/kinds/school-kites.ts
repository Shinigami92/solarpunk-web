import type { Random } from '../../random.ts';
import { orb, rod, slab, unit, basket } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { curve, face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { cloth, CORAL, CREAM, matt, PLUM, shade, SKY, SUN, TEAL } from './home-things.ts';

/** Kites that have all flown. Each lies in its own plane: u is across, v goes up to the nose. */

type Put = (u: number, v: number, out?: number) => Vec3;

/** Cloth that shows from both sides. */
function sail(
  d: Draft,
  put: Put,
  points: readonly Vec2[],
  tint: Vec3,
  n: Vec3,
  striped = false,
  lift = 0,
): void {
  for (const way of [1, -1]) {
    cloth(d, way > 0 ? tint : shade(tint, 0.86), striped);
    face(
      d,
      points.map(([u, v]) => put(u, v, way * (0.003 + lift))),
      n[0] * way,
      n[1] * way,
      n[2] * way,
    );
  }
}

/** Long tail with bows, which hangs from the end of a kite in a wave. */
function tail(d: Draft, from: Vec3, drift: Vec3, count: number, tints: readonly Vec3[]): void {
  const line = curve(
    Array.from({ length: 6 }, (_, k): Vec3 => {
      const t = k / 5;
      return [
        from[0] + drift[0] * t + Math.sin(t * 9) * 0.07,
        from[1] + drift[1] * t ** 1.6,
        from[2] + drift[2] * t + Math.cos(t * 8) * 0.07 - 0.07,
      ];
    }),
    count * 2,
  );
  matt(d, [0.8, 0.74, 0.6]);
  d.tube(line, 0.003, 3);
  for (let k = 1; k <= count; k++) {
    const [x, y, z] = line[k * 2 - 1]!;
    const a = k * 1.3;
    const [c, s] = [Math.cos(a) * 0.055, Math.sin(a) * 0.055];
    for (const way of [1, -1]) {
      cloth(d, shade(tints[k % tints.length]!, way > 0 ? 1 : 0.86));
      for (const e of [-1, 1]) {
        const n = unit([-s * way, 0.02, c * way]);
        face(
          d,
          [
            [x, y, z],
            [x + c * e, y + 0.028, z + s * e],
            [x + c * e, y - 0.028, z + s * e],
          ],
          ...n,
        );
      }
    }
  }
}

export type KiteKind = 'diamond' | 'bird' | 'fish' | 'box' | 'sun' | 'delta' | 'sea';

export interface Kite {
  kind: KiteKind;
  at: Vec3;
  turn: number;
  /** How far it stands up from lying flat below the ceiling. */
  lean: number;
  size: number;
  tints: readonly [Vec3, Vec3, Vec3];
}

export function kite(height: number, { kind, at, turn, lean, size: s, tints }: Kite): Piece {
  // Most light comes from below the lamps, so the cloth up here is a little brighter than its dye.
  const [first, second, third] = tints.map((tint) => shade(tint, 1.75)) as [Vec3, Vec3, Vec3];
  return {
    x: at[0],
    y: at[1],
    z: at[2],
    turn,
    large: true,
    draw(d, rng) {
      const [c, q] = [Math.cos(lean), Math.sin(lean)];
      // v runs along x and rises with the lean, and the cloth faces the floor and the door.
      const n: Vec3 = [q, -c, 0];
      const put: Put = (u, v, out = 0) => [v * c * s + n[0] * out, v * q * s + n[1] * out, u * s];
      const bar = (a: Vec2, b: Vec2, r = 0.007): void => {
        wood(d, 0.4);
        rod(d, put(...a, -0.007), put(...b, -0.007), r, 5);
      };
      matt(d, [0.86, 0.82, 0.7]);
      for (const [u, v] of [
        [0, 0.3],
        [0, -0.25],
      ] as const) {
        const p = put(u, v, -0.01);
        rod(d, p, [p[0], height - at[1], p[2]], 0.002, 3);
      }
      if (kind === 'diamond' || kind === 'sea') {
        const old = kind === 'sea';
        const [top, side, low, mid]: Vec2[] = [
          [0, 0.5],
          [0.4, 0.14],
          [0, -0.62],
          [0, 0.14],
        ];
        const other: Vec2 = [-side![0], side![1]];
        sail(d, put, [mid!, side!, top!], first, n);
        sail(d, put, [mid!, top!, other], second, n);
        sail(d, put, [mid!, other, low!], first, n, old);
        sail(d, put, [mid!, low!, side!], third, n);
        bar([0, 0.52], [0, -0.64]);
        bar([0.42, 0.14], [-0.42, 0.14]);
        if (old) {
          // Patches of a sail, dried weed and a barnacle or two
          sail(
            d,
            put,
            [
              [0.1, -0.12],
              [0.24, -0.06],
              [0.2, 0.08],
              [0.07, 0.04],
            ],
            [0.86, 0.8, 0.62],
            n,
            true,
            0.004,
          );
          sail(
            d,
            put,
            [
              [-0.22, 0.2],
              [-0.1, 0.24],
              [-0.1, 0.36],
              [-0.17, 0.3],
            ],
            [0.3, 0.44, 0.5],
            n,
            false,
            0.004,
          );
          for (let k = 0; k < 9; k++) {
            const u = -0.3 + k * 0.075;
            const p = put(u, 0.13, 0.012);
            matt(d, shade([0.24, 0.34, 0.14], rng.range(0.8, 1.3)));
            const long = rng.range(0.14, 0.4);
            d.tube(
              [
                p,
                [p[0] + 0.02, p[1] - long * 0.5, p[2] + rng.range(-0.03, 0.03)],
                [p[0] + rng.range(-0.04, 0.04), p[1] - long, p[2] + rng.range(-0.05, 0.05)],
              ],
              (t) => 0.007 * (1 - t * 0.7),
              4,
              0.5,
            );
          }
          matt(d, [0.9, 0.86, 0.78]);
          for (const [u, v] of [
            [0.05, -0.3],
            [-0.06, -0.38],
            [0.3, 0.16],
            [-0.12, 0.05],
            [0.02, 0.3],
          ] as const) {
            const p = put(u, v, 0.012);
            orb(d, ...p, 0.017, { sides: 7, rows: 4, dent: 0.4 });
          }
          tail(d, put(0, -0.62), [-0.35 * s, -0.75 * s, 0.12], 4, [
            [0.6, 0.62, 0.56],
            [0.72, 0.6, 0.5],
          ]);
          return;
        }
        tail(d, put(0, -0.62), [-0.9 * s, -0.35 * s, 0.25 * s], 8, tints);
      } else if (kind === 'delta') {
        sail(
          d,
          put,
          [
            [0, 0.5],
            [0, -0.3],
            [-0.16, -0.36],
            [-0.85, -0.42],
          ],
          first,
          n,
        );
        sail(
          d,
          put,
          [
            [0, 0.5],
            [0.85, -0.42],
            [0.16, -0.36],
            [0, -0.3],
          ],
          second,
          n,
        );
        sail(
          d,
          put,
          [
            [0, 0.5],
            [0.2, 0.28],
            [0, 0.1],
            [-0.2, 0.28],
          ],
          third,
          n,
          false,
          0.004,
        );
        bar([0, 0.52], [0, -0.32]);
        bar([0, 0.5], [0.86, -0.42]);
        bar([0, 0.5], [-0.86, -0.42]);
        for (const u of [-0.5, 0.5])
          tail(d, put(u, -0.4), [-0.8 * s, -0.25 * s, u * 0.3], 4, tints);
      } else if (kind === 'sun') {
        const round = (r: number, from = 0, to = TAU, steps = 16): Vec2[] =>
          Array.from({ length: steps }, (_, k): Vec2 => [
            Math.cos(from + ((to - from) * k) / steps) * r,
            Math.sin(from + ((to - from) * k) / steps) * r,
          ]);
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * TAU;
          const p = (r: number, e: number): Vec2 => [Math.cos(a + e) * r, Math.sin(a + e) * r];
          sail(d, put, [p(0.3, -0.24), p(0.56, 0), p(0.3, 0.24)], k % 2 ? second : third, n);
        }
        sail(d, put, round(0.33), first, n, false, 0.003);
        matt(d, [0.4, 0.2, 0.08]);
        for (const u of [-0.11, 0.11])
          d.tube(
            Array.from({ length: 5 }, (_, k) =>
              put(
                u + Math.cos((k / 4) * Math.PI) * 0.045,
                0.06 + Math.sin((k / 4) * Math.PI) * 0.035,
                0.012,
              ),
            ),
            0.007,
            4,
          );
        d.tube(
          Array.from({ length: 8 }, (_, k) =>
            put(
              Math.cos(Math.PI * (1.15 + (k / 7) * 0.7)) * 0.17,
              0.02 + Math.sin(Math.PI * (1.15 + (k / 7) * 0.7)) * 0.15,
              0.012,
            ),
          ),
          0.008,
          4,
        );
        bar([-0.33, 0], [0.33, 0]);
        bar([0, -0.33], [0, 0.33]);
        tail(d, put(0, -0.5), [-0.8 * s, -0.3 * s, -0.2 * s], 7, tints);
      } else if (kind === 'bird') {
        for (const w of [-1, 1]) {
          sail(
            d,
            put,
            [
              [0, 0.2],
              [w * 0.34, 0.34],
              [w * 0.62, 0.22],
              [w * 0.34, 0.02],
              [0, -0.08],
            ],
            first,
            n,
          );
          sail(
            d,
            put,
            [
              [w * 0.62, 0.22],
              [w * 1.0, -0.12],
              [w * 0.8, -0.08],
              [w * 0.72, -0.2],
              [w * 0.58, -0.06],
              [w * 0.48, -0.16],
              [w * 0.34, 0.02],
            ],
            second,
            n,
          );
          bar([0, 0.18], [w * 0.62, 0.23]);
          bar([w * 0.62, 0.23], [w * 0.98, -0.1]);
        }
        sail(
          d,
          put,
          [
            [0, 0.62],
            [0.07, 0.46],
            [0.09, 0.1],
            [0.05, -0.2],
            [-0.05, -0.2],
            [-0.09, 0.1],
            [-0.07, 0.46],
          ],
          third,
          n,
          false,
          0.004,
        );
        sail(
          d,
          put,
          [
            [0, -0.18],
            [0.2, -0.56],
            [0.06, -0.46],
            [0, -0.6],
            [-0.06, -0.46],
            [-0.2, -0.56],
          ],
          first,
          n,
        );
        bar([0, 0.6], [0, -0.5]);
        matt(d, [0.08, 0.08, 0.1]);
        orb(d, ...put(0.025, 0.47, 0.012), 0.013, { sides: 7, rows: 4 });
        orb(d, ...put(-0.025, 0.47, 0.012), 0.013, { sides: 7, rows: 4 });
      } else if (kind === 'fish') {
        // Windsock with scales, open at its mouth
        const rings = [
          [0.5, 0.13],
          [0.42, 0.17],
          [0.2, 0.18],
          [-0.1, 0.14],
          [-0.4, 0.075],
          [-0.56, 0.05],
        ] as const;
        const sides = 12;
        for (const inner of [false, true]) {
          cloth(d, first);
          d.grid(
            sides,
            rings.length - 1,
            true,
            (i, j, p) => {
              const a = ((i % sides) / sides) * TAU * (inner ? 1 : -1);
              const [v, r] = rings[j]!;
              const o = put(Math.cos(a) * r * 0.82, v, Math.sin(a) * r * 1.15 * s);
              p.set([...o, i * 0.08, j * 0.12]);
            },
            (i, j) => (j < 1 ? third : (i + j) % 2 ? first : second),
          );
        }
        for (const e of [-1, 1])
          sail(
            d,
            put,
            [
              [0, -0.52],
              [e * 0.24, -0.86],
              [e * 0.06, -0.78],
            ],
            third,
            n,
          );
        sail(
          d,
          put,
          [
            [0.13, 0.2],
            [0.3, 0.0],
            [0.13, 0.02],
          ],
          third,
          n,
        );
        sail(
          d,
          put,
          [
            [-0.13, 0.2],
            [-0.13, 0.02],
            [-0.3, 0.0],
          ],
          third,
          n,
        );
        for (const e of [-1, 1]) {
          matt(d, CREAM);
          orb(d, ...put(e * 0.12, 0.38, 0.06 * s), 0.04, { sides: 9, rows: 6 });
          matt(d, [0.08, 0.08, 0.1]);
          orb(d, ...put(e * 0.137, 0.385, 0.075 * s), 0.022, { sides: 7, rows: 5 });
        }
      } else {
        // Box kite: two bands of cloth around four sticks
        const w = 0.17;
        const corner = (k: number, v: number): Vec3 => {
          const a = (k + 0.5) * (Math.PI / 2);
          return put(Math.cos(a) * w * 1.41, v, Math.sin(a) * w * 1.41 * s);
        };
        for (let k = 0; k < 4; k++) {
          wood(d, 0.4);
          rod(d, corner(k, -0.5), corner(k, 0.5), 0.007, 5);
          for (const [v0, v1, tint] of [
            [-0.5, -0.2, first],
            [0.2, 0.5, second],
          ] as const)
            for (const flip of [false, true]) {
              cloth(d, flip ? shade(tint, 0.8) : k % 2 ? tint : third);
              const [a, b] = flip ? [k + 1, k] : [k, k + 1];
              d.quad(corner(b, v0), corner(a, v0), corner(a, v1), corner(b, v1));
            }
        }
        for (const v of [-0.35, 0.35])
          for (const k of [0, 1]) bar2(d, corner(k, v), corner(k + 2, v));
      }
    },
  };
}

const bar2 = (d: Draft, a: Vec3, b: Vec3): void => {
  wood(d, 0.4);
  rod(d, a, b, 0.005, 4);
};

/** The air below the ceiling, full of kites. `z` counts from the middle of the room. */
export function kiteSky(height: number, [x0, x1]: Vec2, [z0, z1]: Vec2): Piece[] {
  const at = (u: number, w: number, low: number): Vec3 => [
    x0 + (x1 - x0) * u,
    height - low,
    z0 + (z1 - z0) * w,
  ];
  const list: readonly Kite[] = [
    {
      kind: 'bird',
      at: at(0.52, 0.47, 0.72),
      turn: 0.5,
      lean: 0.35,
      size: 0.95,
      tints: [TEAL, SKY, CREAM],
    },
    {
      kind: 'diamond',
      at: at(0.3, 0.62, 0.66),
      turn: 1.4,
      lean: 0.55,
      size: 0.95,
      tints: [CORAL, SUN, CORAL],
    },
    {
      kind: 'fish',
      at: at(0.68, 0.7, 0.68),
      turn: -0.6,
      lean: 0.18,
      size: 1.05,
      tints: [CORAL, [0.95, 0.66, 0.4], SUN],
    },
    {
      kind: 'sun',
      at: at(0.36, 0.3, 0.68),
      turn: 0.3,
      lean: 0.6,
      size: 0.86,
      tints: [SUN, CORAL, [0.95, 0.62, 0.2]],
    },
    {
      kind: 'delta',
      at: at(0.72, 0.3, 0.66),
      turn: 0.9,
      lean: 0.3,
      size: 0.85,
      tints: [PLUM, SUN, CREAM],
    },
    {
      kind: 'box',
      at: at(0.24, 0.84, 0.66),
      turn: 0.4,
      lean: 0.25,
      size: 0.9,
      tints: [SKY, TEAL, CREAM],
    },
    {
      kind: 'diamond',
      at: at(0.72, 0.89, 0.62),
      turn: -1.0,
      lean: 0.4,
      size: 0.72,
      tints: [TEAL, CREAM, SKY],
    },
    {
      kind: 'bird',
      at: at(0.62, 0.12, 0.62),
      turn: 2.3,
      lean: 0.3,
      size: 0.72,
      tints: [SUN, CORAL, PLUM],
    },
    {
      kind: 'fish',
      at: at(0.27, 0.12, 0.64),
      turn: 1.2,
      lean: 0.15,
      size: 0.75,
      tints: [TEAL, SKY, CREAM],
    },
  ];
  return list.map((k) => kite(height, k));
}

/** Reels with string on a board. Each has the name of its kite. */
export function reels(d: Draft, rng: Random, count: number): void {
  wood(d, 0.3);
  slab(d, 0.012, -0.06, 0, 0.012, 0.06, count * 0.11 + 0.04, 0, { bevel: 0.005 });
  for (let k = 0; k < count; k++) {
    const b = (k - (count - 1) / 2) * 0.22;
    wood(d, 0.7);
    rod(d, [0.02, 0.02, b], [0.1, 0.03, b], 0.007, 5);
    for (const s of [-1, 1])
      rod(d, [0.065, -0.03, b + s * 0.05], [0.065, -0.17, b + s * 0.05], 0.008, 5);
    for (const y of [-0.05, -0.15]) rod(d, [0.065, y, b - 0.075], [0.065, y, b + 0.075], 0.008, 5);
    cloth(d, shade(rng.pick([CORAL, SUN, TEAL, SKY, CREAM]), 0.95), true);
    slab(d, 0.065, -0.135, b, 0.017, -0.065, 0.045, 0, { bevel: 0.01 });
  }
}

/** Tomorrow's kite, with everything that sticks to the fingers. It lies on a table that is 1.3 long. */
export function kiteBench(d: Draft): void {
  const put = (points: readonly Vec2[], y: number): Vec3[] =>
    points.map(([a, b]): Vec3 => [a, y, b]);
  cloth(d, [0.95, 0.56, 0.34]);
  face(
    d,
    put(
      [
        [-0.1, -0.44],
        [0.24, -0.12],
        [-0.1, -0.12],
      ],
      0.003,
    ),
    0,
    1,
    0,
  );
  cloth(d, SUN);
  face(
    d,
    put(
      [
        [-0.1, -0.12],
        [0.24, -0.12],
        [-0.1, 0.42],
      ],
      0.003,
    ),
    0,
    1,
    0,
  );
  cloth(d, TEAL);
  face(
    d,
    put(
      [
        [-0.1, -0.44],
        [-0.1, -0.12],
        [-0.42, -0.12],
      ],
      0.003,
    ),
    0,
    1,
    0,
  );
  // The last quarter is still paper with a pencil line.
  matt(d, [0.93, 0.89, 0.78]);
  face(
    d,
    put(
      [
        [-0.1, -0.12],
        [-0.1, 0.42],
        [-0.42, -0.12],
      ],
      0.003,
    ),
    0,
    1,
    0,
  );
  wood(d, 0.6);
  rod(d, [-0.1, 0.008, -0.47], [-0.1, 0.008, 0.45], 0.0055, 5);
  rod(d, [-0.45, 0.016, -0.12], [0.27, 0.016, -0.12], 0.0055, 5);
  matt(d, [0.86, 0.8, 0.64]);
  for (let k = 0; k < 4; k++)
    d.tube(
      Array.from({ length: 13 }, (_, i): Vec3 => [
        -0.1 + Math.cos((i / 12) * TAU + k) * 0.011,
        0.01 + (i % 2) * 0.004 + k * 0.001,
        -0.12 + Math.sin((i / 12) * TAU + k) * 0.011,
      ]),
      0.0016,
      3,
    );
  // Bows for the tail, cut and waiting
  for (let k = 0; k < 6; k++) {
    const [x, z] = [0.3 + (k % 2) * 0.05, 0.02 + k * 0.075];
    cloth(d, [CORAL, SUN, TEAL, SKY, PLUM, CREAM][k]!);
    for (const e of [-1, 1])
      face(
        d,
        [
          [x, 0.004, z],
          [x + e * 0.035, 0.004, z + 0.02],
          [x + e * 0.035, 0.004, z - 0.02],
        ],
        0,
        1,
        0,
      );
  }
  // Reel with string that has run half over the table
  wood(d, 0.4);
  for (const s of [-1, 1])
    rod(d, [0.24, 0.02, -0.42 + s * 0.05], [0.4, 0.02, -0.42 + s * 0.05], 0.007, 5);
  for (const x of [0.27, 0.37]) rod(d, [x, 0.02, -0.5], [x, 0.02, -0.34], 0.007, 5);
  cloth(d, CREAM, true);
  slab(d, 0.32, 0.006, -0.42, 0.042, 0.036, 0.045, 0, { bevel: 0.01 });
  matt(d, [0.9, 0.86, 0.76]);
  d.tube(
    curve(
      [
        [0.28, 0.01, -0.38],
        [0.14, 0.004, -0.3],
        [0.2, 0.004, -0.2],
        [0.05, 0.02, -0.16],
        [-0.1, 0.02, -0.12],
      ],
      4,
    ),
    0.0016,
    3,
  );
}

/** Basket with rolls of cloth and thin sticks. */
export function rolls(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.19, hz: 0.19, top: 0.72 },
    draw(d, rng) {
      basket(d, 0, 0, 0, 0.15, 0.18, 0.34, { sides: 14, rows: 5 });
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        const [bx, bz] = [Math.cos(a) * 0.09, Math.sin(a) * 0.09];
        const [tx, tz] = [Math.cos(a) * rng.range(0.13, 0.19), Math.sin(a) * rng.range(0.13, 0.19)];
        const tall = rng.range(0.55, 0.74);
        cloth(d, [CORAL, SUN, TEAL, SKY, PLUM, CREAM][k]!, k % 3 === 1);
        d.tube(
          [
            [bx, 0.05, bz],
            [tx, tall, tz],
          ],
          0.032,
          9,
        );
        matt(d, [0.84, 0.76, 0.6]);
        orb(d, tx, tall, tz, 0.018, { sides: 7, rows: 3, tall: 0.4 });
      }
      wood(d, 0.5);
      for (let k = 0; k < 7; k++)
        rod(
          d,
          [rng.range(-0.04, 0.04), 0.05, rng.range(-0.04, 0.04)],
          [rng.range(-0.09, 0.09), rng.range(0.85, 1.05), rng.range(-0.09, 0.09)],
          0.005,
          4,
        );
    },
  };
}
