import type { Random } from '../../random.ts';
import { orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { CORAL, CREAM, flat, matt, PLUM, shade, SKY, SUN, TEAL, turned } from './home-things.ts';
import { sheetOn } from './theatre-flat.ts';
import { BEECH, GLASSES, marble, RED, WHITE } from './toys-things.ts';
import { posed } from './workshop-things.ts';

/** The marble run: once around the whole room, over the door, down a mountain and into the sea. */

const [HALF, HIGH, THIN] = [0.062, 0.075, 0.014];

/** Channel of wood along a line. Its ends stay open. */
function chute(d: Draft, path: readonly Vec3[], tint: Vec3): void {
  const last = path.length - 1;
  const side = path.map((_, k): Vec2 => {
    const [a, b] = [path[Math.max(0, k - 1)]!, path[Math.min(last, k + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    return [(b[2] - a[2]) / l, (a[0] - b[0]) / l];
  });
  const at = (k: number, out: number, up: number): Vec3 => {
    const [p, s] = [path[k]!, side[k]!];
    return [p[0] + s[0] * out, p[1] + up, p[2] + s[1] * out];
  };
  for (let k = 0; k < last; k++) {
    const s = side[k]!;
    const strip = (a: Vec2, b: Vec2, nx: number, ny: number): void =>
      face(
        d,
        [at(k, ...a), at(k + 1, ...a), at(k + 1, ...b), at(k, ...b)],
        s[0] * nx,
        ny,
        s[1] * nx,
      );
    matt(d, shade(tint, 0.82));
    strip([-HALF, 0], [HALF, 0], 0, 1);
    strip([-HALF, 0], [-HALF, HIGH], 1, 0);
    strip([HALF, 0], [HALF, HIGH], -1, 0);
    matt(d, tint);
    const o = HALF + THIN;
    strip([-o, HIGH], [-HALF, HIGH], 0, 1);
    strip([HALF, HIGH], [o, HIGH], 0, 1);
    strip([-o, -THIN], [-o, HIGH], -1, 0);
    strip([o, -THIN], [o, HIGH], 1, 0);
    strip([-o, -THIN], [o, -THIN], 0, -1);
  }
}

/** Marbles that are on their way along a line, with gaps as they happen. */
function rolling(d: Draft, path: readonly Vec3[], rng: Random, gap: number): void {
  let next = rng.range(0.1, gap);
  let way = 0;
  for (let k = 0; k < path.length - 1; k++) {
    const [a, b] = [path[k]!, path[k + 1]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    while (next < way + long) {
      const t = (next - way) / long;
      const p = (i: 0 | 1 | 2): number => a[i] + (b[i] - a[i]) * t;
      marble(d, p(0), p(1), p(2), 0.041, rng.pick(GLASSES));
      next += rng.chance(0.4) ? 0.09 : gap * rng.range(0.6, 1.5);
    }
    way += long;
  }
}

const between = (a: Vec3, b: Vec3, step: number): Vec3[] => {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / step));
  return Array.from({ length: n + 1 }, (_, k): Vec3 => {
    const t = k / n;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  });
};

/** Quarter of a circle from the end of one wall to the next one. */
const corner = (a: Vec3, b: Vec3, c: Vec3): Vec3[] =>
  Array.from({ length: 7 }, (_, k): Vec3 => {
    const t = k / 6;
    const p = (i: 0 | 1 | 2): number => a[i] * (1 - t) ** 2 + 2 * b[i] * t * (1 - t) + c[i] * t * t;
    return [p(0), p(1), p(2)];
  });

/** Little cloud or bird of wood that holds the run on the wall behind x = 0. */
function holder(d: Draft, y: number, z: number, k: number, deep: number, bare = false): void {
  wood(d, 0.4);
  slab(d, deep / 2, y + 0.025, z, deep / 2, y + 0.06, 0.016, 0, flat);
  // Over the windows there is no wall for a picture.
  if (bare) return;
  const own = sheetOn(d, 0.012, y, z, 1, { step: 0.0025 });
  if (k % 3 === 1) {
    own.oval([RED, SUN, TEAL][k % 2]!, 0, -0.03, 0.13, 0.06, 0.2, 12);
    own.area(CREAM, [
      [0.05, -0.02],
      [-0.08, 0.1],
      [-0.07, -0.02],
    ]);
    own.area(SUN, [
      [0.12, 0.02],
      [0.18, 0.012],
      [0.12, -0.02],
    ]);
    own.oval([0.05, 0.05, 0.06], 0.085, 0.008, 0.01, 0.01, 0, 8);
    return;
  }
  for (const [u, v, r] of [
    [-0.09, -0.02, 0.045],
    [0.09, -0.02, 0.05],
    [0, 0.0, 0.068],
  ] as const)
    own.oval(WHITE, u * 1.8, v * 1.8, r * 2.1, r * 1.6, 0, 14);
}

/** Way of the mountain: four lanes, each a little lower than the last. They end at the right. */
const LANES: readonly (readonly [y0: number, y1: number])[] = [
  [2.6, 2.48],
  [2.3, 2.18],
  [2.0, 1.88],
  [1.7, 1.58],
];
export const PEAK = { from: 2.1, to: -2.5 } as const;

export function marbleRun(room: Room): Piece {
  const { x0, x1, z0, z1 } = room;
  const off = 0.1;
  const [l, r, b, f] = [z1 - off, z0 + off, x0 + off, x1 - off];
  const bend = 0.3;
  const { from, to } = PEAK;
  return {
    x: 0,
    z: 0,
    large: true,
    draw(d, rng) {
      // Over the door and the windows, then along the wall on the left
      const parts: readonly (readonly [Vec3, readonly Vec3[]])[] = [
        [CORAL, between([f, 2.862, z0 + 0.62], [f, 2.845, 0], 0.7)],
        [SUN, between([f, 2.845, 0], [f, 2.825, z1 - off - bend], 0.7)],
        [SUN, corner([f, 2.825, l - bend], [f, 2.823, l], [f - bend, 2.82, l])],
        [TEAL, between([f - bend, 2.82, l], [0.4, 2.78, l], 0.7)],
        [PLUM, between([0.4, 2.78, l], [b + bend, 2.73, l], 0.7)],
        [PLUM, corner([b + bend, 2.73, l], [b, 2.72, l], [b, 2.71, l - bend])],
        [CORAL, between([b, 2.71, l - bend], [b, LANES[0]![0], from], 0.6)],
      ];
      const lanes = LANES.map(([y0, y1], k): Vec3[] => {
        const [a, c] = k % 2 ? [to, from] : [from, to];
        return between([b, y0, a], [b, y1, c], 0.7);
      });
      const [low, end] = [1.28, 1.14];
      const right: readonly (readonly [Vec3, readonly Vec3[]])[] = [
        [TEAL, between([b, 1.4, from], [b, low, to], 0.7)],
        [SKY, between([b, low, to], [b, 1.18, r + bend], 0.7)],
        [SKY, corner([b, 1.18, r + bend], [b, 1.17, r], [b + bend, 1.16, r])],
        [CORAL, between([b + bend, 1.16, r], [0.3, end, r], 0.7)],
        [SUN, between([0.3, end, r], [x1 - 1.5, 1.09, r], 0.7)],
        [
          SUN,
          curve(
            [
              [x1 - 1.5, 1.09, r],
              [x1 - 1.3, 1.07, r + 0.03],
              [x1 - 1.16, 1.04, r + 0.16],
            ],
            5,
          ),
        ],
      ];
      mountain(d.at(x0, 0, 0, 0));
      for (const [tint, path] of [...parts, ...right]) {
        chute(d, path, tint);
        rolling(d, path, rng, 1.1);
      }
      lanes.forEach((path, k) => {
        chute(d, path, [SUN, TEAL, RED, SKY][k]!);
        rolling(d, path, rng, 0.8);
      });

      // Holders on three walls
      const front = d.at(x1, 0, 0, Math.PI);
      for (let k = 0; k < 13; k++) {
        const z = z0 + 0.9 + k * 0.93;
        holder(front, 2.765, -z, k, 0.16, true);
      }
      const left = d.at(0, 0, z1, -Math.PI / 2);
      for (let k = 0; k < 10; k++)
        holder(left, 2.69 - (9 - k) * 0.006, x1 - 0.6 - k * 0.98, k, 0.16);
      const back = d.at(x0, 0, 0, 0);
      for (const z of [from + 0.6, from + 1.5, from + 2.4, from + 3.3])
        holder(back, 2.56, z, 0, 0.16);
      for (const z of [to - 0.6, to - 1.5, to - 2.4]) holder(back, 1.12, z, 1, 0.16);
      const side = d.at(0, 0, z0, Math.PI / 2);
      for (let k = 0; k < 9; k++) holder(side, 1.0, -(x0 + 0.6 + k * 0.92), k + 1, 0.16);

      // Between two lanes a marble falls through something that makes a noise.
      const drops: readonly (readonly [number, number, number])[] = [
        [to, LANES[0]![1], LANES[1]![0]],
        [from, LANES[1]![1], LANES[2]![0]],
        [to, LANES[2]![1], LANES[3]![0]],
        [from, LANES[3]![1], 1.4],
      ];
      drops.forEach(([z, high, lower], k) => {
        const out = z === to ? -1 : 1;
        matt(d, [RED, SUN, TEAL, CORAL][k]!);
        turned(
          d,
          b,
          lower + 0.055,
          z + out * 0.05,
          [
            [0.045, 0],
            [0.045, high - lower - 0.06],
            [0.06, high - lower + 0.0],
            [0.05, high - lower + 0.0],
          ],
          10,
        );
        slab(d, b, lower - 0.012, z + out * 0.1, 0.06, lower + 0.06, 0.008, 0, flat);
        brass(d);
        turned(
          d,
          b + 0.02,
          lower + 0.06,
          z + out * 0.21,
          [
            [0.062, 0],
            [0.05, 0.03],
            [0.034, 0.075],
            [0, 0.09],
          ],
          12,
        );
        orb(d, b + 0.02, lower + 0.06, z + out * 0.21, 0.014, { sides: 6, rows: 4 });
        rod(
          d,
          [x0, lower + 0.16, z + out * 0.21],
          [b + 0.02, lower + 0.16, z + out * 0.21],
          0.006,
          5,
        );
      });
    },
  };
}

/** The mountain behind the lanes. It is painted on boards, with a hut and people who climb. */
function mountain(d: Draft): void {
  const p = sheetOn(d, 0.012, 0, (PEAK.from + PEAK.to) / 2, 1, { step: 0.0012 });
  // u runs to the right, which is towards smaller z.
  const rock: Vec3 = [0.42, 0.5, 0.62];
  p.area(
    [0.62, 0.68, 0.78],
    [
      [-2.5, 1.2],
      [2.6, 1.2],
      [2.2, 1.75],
      [1.7, 1.95],
      [1.35, 2.4],
      [1.05, 2.2],
      [0.6, 2.1],
      [-1.2, 2.2],
      [-1.6, 2.36],
      [-2.0, 1.9],
    ],
  );
  p.area(rock, [
    [-2.3, 1.2],
    [2.3, 1.2],
    [1.6, 1.62],
    [1.2, 1.9],
    [0.72, 2.34],
    [0.3, 2.72],
    [0.12, 2.86],
    [-0.1, 2.8],
    [-0.42, 2.5],
    [-0.9, 2.12],
    [-1.5, 1.72],
  ]);
  p.area(shade(rock, 0.8), [
    [0.12, 2.86],
    [0.3, 2.72],
    [0.72, 2.34],
    [1.2, 1.9],
    [1.6, 1.62],
    [2.3, 1.2],
    [0.7, 1.2],
    [0.3, 1.8],
    [0.34, 2.3],
  ]);
  p.area(WHITE, [
    [0.12, 2.87],
    [0.31, 2.72],
    [0.55, 2.5],
    [0.4, 2.46],
    [0.3, 2.55],
    [0.16, 2.4],
    [0.02, 2.54],
    [-0.16, 2.42],
    [-0.44, 2.5],
    [-0.1, 2.81],
  ]);
  p.area(
    [0.4, 0.58, 0.28],
    [
      [-2.6, 1.2],
      [2.6, 1.2],
      [2.3, 1.42],
      [1.7, 1.5],
      [1.1, 1.42],
      [0.3, 1.52],
      [-0.6, 1.42],
      [-1.4, 1.56],
      [-2.2, 1.44],
    ],
  );
  // Trees and a hut with a light
  for (const [u, v, s] of [
    [-1.72, 1.5, 0.9],
    [-1.5, 1.54, 1.1],
    [-1.28, 1.53, 0.8],
    [1.4, 1.45, 1],
    [1.62, 1.48, 1.2],
    [1.86, 1.46, 0.9],
    [-0.86, 1.78, 0.7],
    [0.95, 1.78, 0.7],
  ] as const) {
    p.area(
      [0.36, 0.2, 0.1],
      [
        [u - 0.012, v],
        [u + 0.012, v],
        [u + 0.012, v + 0.05],
        [u - 0.012, v + 0.05],
      ],
    );
    p.area(
      [0.12, 0.32, 0.2],
      [
        [u - 0.07 * s, v + 0.04],
        [u + 0.07 * s, v + 0.04],
        [u, v + 0.24 * s],
      ],
    );
  }
  p.area(
    [0.62, 0.36, 0.2],
    [
      [-0.34, 2.06],
      [-0.1, 2.06],
      [-0.1, 2.17],
      [-0.34, 2.17],
    ],
  );
  p.area(RED, [
    [-0.38, 2.16],
    [-0.06, 2.16],
    [-0.22, 2.29],
  ]);
  p.area(
    [1, 0.84, 0.44],
    [
      [-0.26, 2.08],
      [-0.2, 2.08],
      [-0.2, 2.14],
      [-0.26, 2.14],
    ],
  );
  // Goats, who watch the marbles
  for (const [u, v, way] of [
    [-1.05, 2.08, 1],
    [0.9, 2.12, -1],
    [0.1, 1.75, 1],
  ] as const) {
    p.oval(CREAM, u, v + 0.05, 0.05, 0.028, 0, 10);
    p.oval(CREAM, u + 0.055 * way, v + 0.085, 0.022, 0.018, 0, 8);
    for (const a of [-0.032, 0.03])
      p.area(CREAM, [
        [u + a - 0.006, v],
        [u + a + 0.006, v],
        [u + a + 0.006, v + 0.04],
        [u + a - 0.006, v + 0.04],
      ]);
    p.line(
      [0.3, 0.2, 0.14],
      [
        [u + 0.05 * way, v + 0.1],
        [u + 0.035 * way, v + 0.13],
      ],
      0.004,
    );
  }
}

/** Funnel at the end of the way, and the tower that brings every marble back to the top. */
export function harbour(room: Room): Piece {
  const { x1, z0 } = room;
  const [fx, fz] = [-1.02, 0.4];
  return {
    x: x1,
    z: z0,
    large: true,
    solid: { hx: 0.01, hz: 0.01, top: 0.1 },
    more: [
      { x: -0.34, z: 0.36, hx: 0.24, hz: 0.24, top: 2.96 },
      { x: fx, z: fz, hx: 0.24, hz: 0.24, top: 0.95 },
    ],
    glow: { x: -0.95, y: 1.9, z: 0.9, power: 1.5 },
    draw(d, rng) {
      // The funnel stands on a leg like a flower.
      matt(d, [0.24, 0.5, 0.3]);
      turned(
        d,
        fx,
        0,
        fz,
        [
          [0.2, 0],
          [0.2, 0.03],
          [0.05, 0.07],
          [0.036, 0.6],
        ],
        12,
      );
      matt(d, CORAL);
      const bowl: readonly Vec2[] = [
        [0.045, 0.56],
        [0.06, 0.68],
        [0.14, 0.78],
        [0.25, 0.87],
        [0.29, 0.95],
        [0.3, 0.97],
      ];
      turned(d, fx, 0, fz, bowl, 20);
      matt(d, SUN);
      turned(
        d,
        fx,
        0,
        fz,
        bowl.map(([r, y]): Vec2 => [Math.max(0.03, r - 0.012), y + 0.003]).toReversed(),
        20,
      );
      for (let k = 0; k < 9; k++) {
        const t = k / 9;
        const a = k * 1.1 + 0.4;
        const r = 0.25 - 0.17 * t;
        marble(
          d,
          fx + Math.cos(a) * r,
          0.885 - 0.155 * t,
          fz + Math.sin(a) * r,
          0.024,
          GLASSES[k % 6]!,
        );
      }
      const pipe = curve(
        [
          [fx + 0.02, 0.58, fz],
          [fx + 0.16, 0.5, fz],
          [-0.7, 0.42, 0.38],
          [-0.56, 0.34, 0.36],
        ],
        6,
      );
      chute(d, pipe, TEAL);
      rolling(d, pipe, rng, 0.2);

      const [tx, tz, h] = [-0.34, 0.36, 2.94];
      wood(d, 0.3);
      for (const a of [-1, 1])
        for (const s of [-1, 1]) slab(d, tx + a * 0.2, 0, tz + s * 0.2, 0.022, h, 0.022, 0, flat);
      for (const y of [0.24, 1.2, 2.1, h - 0.03]) {
        matt(d, y > 2.5 ? RED : CREAM);
        for (const s of [-1, 1]) {
          slab(d, tx, y, tz + s * 0.2, 0.2, y + 0.045, 0.014, 0, flat);
          slab(d, tx + s * 0.2, y, tz, 0.014, y + 0.045, 0.2, 0, flat);
        }
      }
      matt(d, [0.1, 0.4, 0.5]);
      slab(d, tx, 0.1, tz, 0.19, 0.25, 0.19, 0, flat);
      for (let k = 0; k < 13; k++)
        marble(
          d,
          tx - 0.13 + 0.065 * (k % 5),
          0.25 + (k > 9 ? 0.02 : 0),
          tz - 0.12 + 0.08 * Math.floor(k / 5),
          0.027,
          GLASSES[(k * 5) % 6]!,
        );
      // Belt with cups between two wheels. Whoever turns the crank is popular.
      const [low, high] = [0.46, 2.72];
      const ring = (t: number): Vec3 => {
        const r = 0.11;
        const straight = high - low;
        const arc = Math.PI * r;
        let s = t * (straight * 2 + arc * 2);
        if (s < straight) return [tx + r, low + s, tz];
        s -= straight;
        if (s < arc) return [tx + Math.cos(s / r) * r, high + Math.sin(s / r) * r, tz];
        s -= arc;
        if (s < straight) return [tx - r, high - s, tz];
        s -= straight;
        return [tx - Math.cos(s / r) * r, low - Math.sin(s / r) * r, tz];
      };
      matt(d, [0.3, 0.2, 0.14]);
      d.tube(
        Array.from({ length: 41 }, (_, k) => ring(k / 40)),
        0.012,
        4,
      );
      for (const y of [low, high])
        posed(d, [tx, y, tz], [1, 0, 0], [0, 0, 1], (own) => {
          matt(own, y === low ? SUN : TEAL);
          turned(
            own,
            0,
            -0.025,
            0,
            [
              [0.1, 0],
              [0.1, 0.05],
              [0, 0.05],
            ],
            14,
          );
          turned(
            own,
            0,
            -0.026,
            0,
            [
              [0, 0],
              [0.1, 0],
            ],
            14,
          );
        });
      for (let k = 0; k < 24; k++) {
        const [x, y] = ring((k + 0.5) / 24);
        const up = x > tx;
        matt(d, [CORAL, CREAM, SKY][k % 3]!);
        const cx = x + (up ? 0.045 : -0.045);
        turned(
          d,
          cx,
          y - 0.03,
          tz,
          up
            ? [
                [0.02, 0],
                [0.034, 0.012],
                [0.036, 0.05],
                [0.03, 0.05],
                [0, 0.02],
              ]
            : [
                [0, 0.0],
                [0.036, 0.0],
                [0.034, 0.038],
                [0, 0.05],
              ],
          8,
        );
        if (up && k % 4 !== 3) marble(d, cx, y - 0.008, tz, 0.024, GLASSES[k % 6]!);
      }
      brass(d);
      rod(d, [tx, low, tz], [tx, low, tz + 0.34], 0.012, 6);
      rod(d, [tx, low, tz + 0.33], [tx - 0.12, low + 0.1, tz + 0.33], 0.01, 6);
      wood(d, 0.7);
      rod(d, [tx - 0.12, low + 0.1, tz + 0.32], [tx - 0.12, low + 0.1, tz + 0.42], 0.018, 8);
      // Last piece of the way: from the highest cup to the wall above the window
      chute(
        d,
        curve(
          [
            [tx - 0.08, 2.875, tz + 0.05],
            [tx + 0.04, 2.87, tz + 0.18],
            [-0.1, 2.862, 0.62],
          ],
          5,
        ),
        CORAL,
      );
    },
  };
}

/** Those that got away. This is why everybody sits down first. */
export function escaped(
  spots: readonly Vec2[],
  jar: readonly [x: number, z: number, turn: number],
): Piece {
  return {
    x: 0,
    z: 0,
    draw(d, rng) {
      spots.forEach(([x, z], k) =>
        marble(d, x, 0, z, k % 5 === 3 ? 0.07 : rng.range(0.034, 0.048), GLASSES[(k * 5 + 1) % 6]!),
      );
      const own = d.at(jar[0], 0, jar[1], jar[2]);
      // A tin that fell over
      matt(own, RED);
      rod(own, [-0.15, 0.09, 0], [0.12, 0.09, 0], 0.09, 14);
      matt(own, SUN);
      for (const a of [-0.14, 0.09]) rod(own, [a, 0.09, 0], [a + 0.02, 0.09, 0], 0.093, 14);
      matt(own, [0.1, 0.05, 0.04]);
      face(
        own,
        Array.from({ length: 14 }, (_, k): Vec3 => [
          0.1212,
          0.09 + Math.sin((k / 14) * TAU) * 0.078,
          Math.cos((k / 14) * TAU) * 0.078,
        ]),
        1,
        0,
        0,
      );
      matt(own, BEECH);
      rod(own, [0.2, 0.008, 0.16], [0.2, 0.02, 0.16], 0.09, 14);
    },
  };
}
