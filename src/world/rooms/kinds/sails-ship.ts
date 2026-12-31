import { orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, lathe, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { cloth, matt, onWallRound, shade, turned } from './home-things.ts';
import { AMBER, EDGE, NAVY, SEA } from './sails-things.ts';
import { flap } from './study-animals.ts';
import { sheetOn } from './theatre-flat.ts';
import { posed } from './workshop-things.ts';

/** A house that thinks it is a ship: its ribs, its windows to the sea, and its wheel. */

export const PORT: Vec3 = [0.72, 0.13, 0.1];
/** White in the warm light of the lanterns. */
export const FOAM: Vec3 = [1.08, 1.18, 1.26];
const OAK: Vec3 = [1.12, 0.84, 0.56];

/** How far a rib stands out of the wall: a foot, and a knee that carries the deck above. */
function inset(y: number, top: number, knee: number): number {
  const foot = 0.1 * Math.max(0, 1 - y / 0.55) ** 2;
  const from = top - knee * 1.05;
  const q = Math.max(0, (y - from) / (top - from));
  return 0.065 + foot + knee * (1 - Math.sqrt(Math.max(0, 1 - q * q)));
}

/** Frames of oak along the back and the side walls. */
export function ribs(room: Room, back: readonly number[], sides: readonly number[]): Piece {
  const { x0, z0, z1, height } = room;
  return {
    x: 0,
    z: 0,
    large: true,
    draw(d) {
      const rows = 14;
      const rib = (
        x: number,
        z: number,
        turn: number,
        knee: number,
        top: number,
        k: number,
      ): void => {
        const own = d.at(x, 0, z, turn);
        const w = 0.062;
        d.use('beam', OAK, 0.12, (k * 0.37) % 1, 0.95);
        const y = (j: number): number =>
          top * (j < 4 ? j * 0.06 : 0.24 + 0.76 * ((j - 4) / 10) ** 0.62);
        for (const s of [1, -1])
          own.grid(1, rows, false, (i, j, p) => {
            const out = s > 0 ? i : 1 - i;
            p.set([out * inset(y(j), top, knee), y(j), s * w, out * 0.1, y(j)]);
          });
        own.grid(1, rows, false, (i, j, p) => {
          p.set([inset(y(j), top, knee), y(j), i ? -w : w, i * 0.12 + k, y(j)]);
        });
      };
      back.forEach((z, k) => rib(x0, z, 0, 0.62, height - 0.165, k));
      sides.forEach((x, k) => {
        rib(x, z0, Math.PI / 2, 0.5, height, k + 3);
        rib(x, z1, -Math.PI / 2, 0.5, height, k + 5);
      });
    },
  };
}

type Scene = 'ferry' | 'lighthouse' | 'whale' | 'moon';

/** Round window with a frame of brass. Behind it lies the sea, as somebody has painted it. */
export function porthole(x: number, y: number, z: number, turn: number, scene: Scene): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d) {
      const r = 0.27;
      const p = sheetOn(d, 0.012, 0, 0, 1, { step: 0.0012 });
      const night = scene === 'moon';
      const [sky, sea, wave]: readonly [Vec3, Vec3, Vec3] = night
        ? [
            [0.09, 0.14, 0.3],
            [0.04, 0.12, 0.24],
            [0.16, 0.3, 0.44],
          ]
        : [
            [0.62, 0.8, 0.86],
            [0.1, 0.4, 0.5],
            [0.3, 0.6, 0.64],
          ];
      p.oval(sky, 0, 0, r, r, 0, 24);
      // Everything below a line on the round pane
      const below = (v: number, tint: Vec3, amp = 0.008): void => {
        const a = Math.asin(v / r);
        const rim = Array.from({ length: 13 }, (_, k): Vec2 => {
          const t = Math.PI - a + ((Math.PI + 2 * a) * k) / 12;
          return [Math.cos(t) * r, Math.sin(t) * r];
        });
        const half = Math.cos(a) * r;
        const top = Array.from({ length: 11 }, (_, k): Vec2 => [
          half - ((k + 1) / 12) * half * 2,
          v + amp * Math.sin(k * 1.9),
        ]);
        p.area(tint, [...rim, ...top]);
      };
      if (scene === 'moon') {
        p.oval([0.96, 0.9, 0.7], 0.07, 0.12, 0.06, 0.06);
        for (const [u, v] of [
          [-0.12, 0.16],
          [-0.17, 0.05],
          [-0.03, 0.2],
          [0.18, 0.05],
        ] as const)
          p.oval([0.9, 0.88, 0.76], u, v, 0.006, 0.006, 0, 6);
      }
      below(-0.02, sea);
      if (scene === 'ferry') {
        p.oval([0.97, 0.94, 0.86], -0.1, 0.13, 0.07, 0.022);
        p.area(PORT, [
          [-0.12, -0.045],
          [0.12, -0.045],
          [0.15, 0.0],
          [-0.14, 0.0],
        ]);
        p.area(FOAM, [
          [-0.09, 0],
          [0.08, 0],
          [0.06, 0.035],
          [-0.08, 0.035],
        ]);
        p.area(FOAM, [
          [-0.01, 0.04],
          [0.11, 0.04],
          [-0.01, 0.19],
        ]);
        p.area(PORT, [
          [-0.03, 0.04],
          [-0.03, 0.17],
          [-0.12, 0.04],
        ]);
      } else if (scene === 'lighthouse') {
        p.area(
          [0.4, 0.42, 0.34],
          [
            [-0.02, -0.05],
            [0.2, -0.05],
            [0.16, 0.0],
            [0.07, 0.025],
            [0.01, 0.0],
          ],
        );
        p.area(FOAM, [
          [0.05, 0.01],
          [0.13, 0.01],
          [0.115, 0.15],
          [0.065, 0.15],
        ]);
        for (const v of [0.04, 0.1])
          p.area(PORT, [
            [0.055, v],
            [0.125, v],
            [0.12, v + 0.03],
            [0.06, v + 0.03],
          ]);
        p.area(AMBER, [
          [0.07, 0.15],
          [0.11, 0.15],
          [0.11, 0.18],
          [0.07, 0.18],
        ]);
        p.area(NAVY, [
          [0.06, 0.18],
          [0.12, 0.18],
          [0.09, 0.205],
        ]);
        p.line(
          FOAM,
          [
            [-0.16, 0.1],
            [-0.13, 0.12],
            [-0.11, 0.105],
            [-0.08, 0.125],
          ],
          0.004,
        );
      } else if (scene === 'whale') {
        const dark: Vec3 = [0.08, 0.16, 0.24];
        p.area(dark, [
          [-0.02, -0.04],
          [0.03, -0.04],
          [0.02, 0.05],
          [-0.005, 0.05],
        ]);
        p.area(dark, [
          [0.01, 0.035],
          [0.05, 0.07],
          [0.12, 0.1],
          [0.14, 0.07],
          [0.07, 0.035],
        ]);
        p.area(dark, [
          [0.01, 0.035],
          [-0.05, 0.035],
          [-0.12, 0.07],
          [-0.1, 0.1],
          [-0.03, 0.07],
        ]);
      }
      below(-0.075, wave, 0.012);
      below(-0.13, sea, 0.01);
      brass(d);
      onWallRound(
        d,
        0,
        0,
        0,
        [
          [0.345, 0],
          [0.345, 0.03],
          [0.33, 0.042],
          [0.28, 0.042],
          [0.262, 0.03],
          [0.262, 0.012],
        ],
        26,
      );
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + 0.2;
        orb(d, 0.045, Math.sin(a) * 0.306, Math.cos(a) * 0.306, 0.013, { sides: 6, rows: 3 });
      }
    },
  };
}

/** Star of the winds, laid into the deck. */
export function compassRose(x: number, z: number, r: number): Piece {
  return {
    x,
    z,
    draw(d) {
      let y = 0.005;
      const flat = (tint: Vec3, points: readonly Vec2[]): void => {
        matt(d, tint);
        face(
          d,
          points.map(([a, b]): Vec3 => [a, y, b]),
          0,
          1,
          0,
        );
      };
      const ringAt = (q: number, n: number): Vec2[] =>
        Array.from({ length: n }, (_, k): Vec2 => [
          Math.cos((k / n) * TAU) * q,
          Math.sin((k / n) * TAU) * q,
        ]);
      flat(NAVY, ringAt(r, 40));
      y += 0.0015;
      flat([0.86, 0.72, 0.48], ringAt(r * 0.93, 40));
      y += 0.0015;
      flat([0.2, 0.36, 0.46], ringAt(r * 0.86, 40));
      for (const [turn, long, tints] of [
        [Math.PI / 8, 0.62, [AMBER, shade(AMBER, 0.6)]],
        [Math.PI / 4, 0.76, [FOAM, shade(FOAM, 0.55)]],
        [0, 1.0, [PORT, FOAM]],
      ] as const) {
        y += 0.0015;
        for (let k = 0; k < 4; k++) {
          const count = turn === Math.PI / 8 ? 2 : 1;
          for (let c = 0; c < count; c++) {
            const a = turn + (k * Math.PI) / 2 + c * (Math.PI / 4);
            const p = (q: number, w: number): Vec2 => [
              Math.cos(a + w) * q * r,
              Math.sin(a + w) * q * r,
            ];
            flat(tints[0], [[0, 0], p(0.2, -Math.PI / 4), p(long, 0)]);
            flat(tints[1], [[0, 0], p(long, 0), p(0.2, Math.PI / 4)]);
          }
        }
      }
      y += 0.0015;
      flat(NAVY, ringAt(r * 0.07, 10));
    },
  };
}

/** Flags of all colours on a line. Sailors can read them, and here they say: coffee is ready. */
export function signals(from: Vec3, to: Vec3, sag: number, count: number): Piece {
  const turn = Math.atan2(to[2] - from[2], to[0] - from[0]);
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const flags: readonly (readonly [Vec3, Vec3, 0 | 1 | 2 | 3])[] = [
    [PORT, FOAM, 0],
    [NAVY, AMBER, 1],
    [FOAM, SEA, 2],
    [AMBER, PORT, 3],
    [NAVY, FOAM, 2],
    [PORT, AMBER, 1],
  ];
  return {
    x: from[0],
    z: from[2],
    turn,
    draw(d) {
      const at = (t: number): Vec3 => [
        t * long,
        from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t),
        0,
      ];
      d.use('plaster', EDGE, 0.2, 0.4);
      d.tube(
        Array.from({ length: 13 }, (_, k) => at(k / 12)),
        0.006,
        4,
      );
      for (let k = 0; k < count; k++) {
        const [a, b] = [at((k + 0.2) / count), at((k + 0.8) / count)];
        const h = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.86;
        const [first, second, kind] = flags[k % flags.length]!;
        const put = (u: number, v: number, o = 0): Vec3 => [
          a[0] + (b[0] - a[0]) * u,
          a[1] + (b[1] - a[1]) * u - v * h,
          0.03 * Math.sin(u * 3 + k) * v + o,
        ];
        const both = (tint: Vec3, points: readonly Vec2[], o: number): void => {
          for (const s of [1, -1]) {
            cloth(d, s > 0 ? tint : shade(tint, 0.85));
            face(
              d,
              points.map(([u, v]) => put(u, v, s * o)),
              0,
              0,
              s,
            );
          }
        };
        both(
          first,
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          0.0005,
        );
        if (kind === 0)
          both(
            second,
            [
              [0.28, 0.28],
              [0.72, 0.28],
              [0.72, 0.72],
              [0.28, 0.72],
            ],
            0.003,
          );
        else if (kind === 1)
          both(
            second,
            [
              [0, 0.34],
              [1, 0.34],
              [1, 0.66],
              [0, 0.66],
            ],
            0.003,
          );
        else if (kind === 2)
          both(
            second,
            [
              [0, 0],
              [0.5, 0],
              [0.5, 1],
              [0, 1],
            ],
            0.003,
          );
        else
          both(
            second,
            [
              [0.5, 0.12],
              [0.88, 0.5],
              [0.5, 0.88],
              [0.12, 0.5],
            ],
            0.003,
          );
      }
    },
  };
}

/** Wheel and compass of a ship, at a window with a view of the canal. It looks along x. */
export function helm(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.24, hz: 0.24, top: 1.2 },
    draw(d) {
      wood(d, 0.4);
      slab(d, -0.02, 0, 0, 0.2, 0.06, 0.24, 0, { bevel: 0.008 });
      slab(d, -0.02, 0.06, 0, 0.1, 1.02, 0.13, 0, { bevel: 0.01 });
      slab(d, -0.02, 1.02, 0, 0.15, 1.06, 0.18, 0, { bevel: 0.008 });
      brass(d);
      turned(
        d,
        -0.02,
        1.06,
        0,
        [
          [0.11, 0],
          [0.115, 0.04],
          [0.105, 0.05],
          [0.1, 0.045],
        ],
        16,
      );
      matt(d, FOAM);
      turned(
        d,
        -0.02,
        1.06,
        0,
        [
          [0.1, 0.044],
          [0, 0.044],
        ],
        16,
      );
      matt(d, PORT);
      face(
        d,
        [
          [0.06, 1.108, 0],
          [-0.02, 1.108, 0.014],
          [-0.02, 1.108, -0.014],
        ],
        0,
        1,
        0,
      );
      // The wheel stands behind it, at the height of the hands.
      const [wx, wy] = [-0.2, 0.92];
      const at = (a: number, r: number): Vec3 => [wx, wy + Math.sin(a) * r, Math.cos(a) * r];
      wood(d, 0.6);
      d.tube(
        Array.from({ length: 25 }, (_, k) => at((k / 24) * TAU, 0.33)),
        0.026,
        7,
      );
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + 0.2;
        d.use('beam', [1.12, 0.8, 0.5], 0.1, k * 0.1);
        d.tube(
          [at(a, 0.04), at(a, 0.2), at(a, 0.34), at(a, 0.4), at(a, 0.47), at(a, 0.49)],
          (t) => [0.014, 0.018, 0.014, 0.012, 0.018, 0.004][Math.round(t * 5)]!,
          6,
        );
      }
      brass(d);
      rod(d, [wx - 0.05, wy, 0], [-0.1, wy, 0], 0.045, 10);
      d.tube(
        Array.from({ length: 21 }, (_, k) => at((k / 20) * TAU, 0.28)),
        0.007,
        4,
      );
    },
  };
}

/** Hatch in the deck with an open lid. A ladder leads down to where a ship would have its cargo. */
export function hatch(x: number, z: number, turn: number): Piece {
  const [h, top] = [0.62, 0.2];
  return {
    x,
    z,
    turn,
    // Too high to climb, so that nobody walks on the dark. The lid leans over its edge.
    solid: { hx: h + 0.06, hz: h + 0.06, top: 1.42 },
    more: [{ x: -h - 0.2, z: 0, hx: 0.17, hz: h, top: 1.42 }],
    glow: { x: 0.2, y: 0.9, power: 1 },
    draw(d) {
      wood(d, 0.3);
      for (const s of [-1, 1]) {
        slab(d, 0, 0, s * h, h + 0.05, top, 0.05, 0, { bevel: 0.01 });
        slab(d, s * h, 0, 0, 0.05, top, h - 0.05, 0, { bevel: 0.01 });
      }
      // It is dark down there, and the sea is painted on the ground.
      matt(d, [0.03, 0.08, 0.13]);
      face(
        d,
        [
          [-h, 0.012, -h],
          [h, 0.012, -h],
          [h, 0.012, h],
          [-h, 0.012, h],
        ],
        0,
        1,
        0,
      );
      matt(d, [0.1, 0.32, 0.42]);
      for (let k = 0; k < 4; k++)
        d.tube(
          Array.from({ length: 9 }, (_, i): Vec3 => [
            -0.36 + k * 0.24,
            0.014,
            -0.5 + i * 0.125,
          ]).map(([a, y, b], i): Vec3 => [a + (i % 2 ? 0.03 : -0.03), y, b]),
          0.009,
          4,
        );
      wood(d, 0.6);
      for (const s of [-1, 1])
        d.tube(
          [
            [0.5, 0.02, s * 0.17],
            [0.62, 0.62, s * 0.17],
          ],
          0.024,
          6,
        );
      for (const y of [0.16, 0.34, 0.52])
        rod(d, [0.5 + y * 0.2, y, -0.17], [0.5 + y * 0.2, y, 0.17], 0.018, 6);
      // Lid of bars, which leans on its hinges
      posed(d, [-h - 0.02, top, 0], [-0.26, 0.966, 0], [-0.966, -0.26, 0], (own) => {
        wood(own, 0.45);
        for (const s of [-1, 1]) {
          slab(own, 0.6, -0.05, s * 0.57, 0.6, 0, 0.045, 0, { bevel: 0.006 });
          slab(own, 0.6 + s * 0.56, -0.05, 0, 0.045, 0, 0.53, 0, { bevel: 0.006 });
        }
        for (let k = 1; k < 6; k++) {
          slab(own, 0.6, -0.042, -0.53 + k * 0.177, 0.52, -0.012, 0.022, 0, { bevel: 0 });
          slab(own, 0.08 + k * 0.173, -0.046, 0, 0.022, -0.008, 0.53, 0, { bevel: 0 });
        }
      });
    },
  };
}

/** Barrel with hoops of iron. */
export function barrel(d: Draft, x: number, z: number, r: number, tall: number, tone = 1): void {
  d.use('beam', [1.0 * tone, 0.76 * tone, 0.52 * tone], 0.15, 0.4);
  const line: Vec2[] = Array.from({ length: 7 }, (_, k): Vec2 => [
    r * (0.8 + 0.2 * Math.sin((k / 6) * Math.PI)),
    (k / 6) * tall,
  ]);
  lathe(d, x, z, line, 16);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.8, tall],
      [r * 0.75, tall],
      [r * 0.75, tall - 0.025],
      [0, tall - 0.025],
    ],
    16,
    { plain: true, sharp: true },
  );
  d.use('iron', [0.5, 0.54, 0.55], 0.3, 0.4);
  for (const t of [0.08, 0.27, 0.73, 0.92]) {
    const q = r * (0.8 + 0.2 * Math.sin(t * Math.PI)) + 0.004;
    lathe(
      d,
      x,
      z,
      [
        [q, t * tall - 0.018],
        [q, t * tall + 0.018],
      ],
      16,
      { plain: true },
    );
  }
}

/** Anchor that leans on a wall behind x = 0. Nobody has needed it since the house stopped rocking. */
export function anchor(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.2, hz: 0.42, top: 1.2 },
    draw(d) {
      const iron = (): void => void d.use('plaster', [0.2, 0.23, 0.26], 0.3, 0.4);
      const at = (y: number): number => 0.18 - y * 0.24;
      iron();
      rod(d, [at(0.05), 0.05, 0], [at(1.3), 1.3, 0], 0.032, 7);
      const arm = curve(
        [
          [at(0.42), 0.42, -0.44],
          [at(0.17), 0.17, -0.3],
          [at(0.05), 0.05, 0],
          [at(0.17), 0.17, 0.3],
          [at(0.42), 0.42, 0.44],
        ],
        14,
      );
      d.tube(arm, (t) => 0.018 + 0.022 * Math.sin(t * Math.PI), 6);
      for (const s of [-1, 1])
        flap(
          d,
          [at(0.5) + 0.02, 0.52, s * 0.47],
          [at(0.25) + 0.08, 0.28, s * 0.46],
          [at(0.32) + 0.02, 0.34, s * 0.27],
        );
      d.tube(
        Array.from({ length: 13 }, (_, k): Vec3 => [
          at(1.37),
          1.37 + Math.sin((k / 12) * TAU) * 0.075,
          Math.cos((k / 12) * TAU) * 0.075,
        ]),
        0.014,
        5,
      );
      wood(d, 0.4);
      rod(d, [at(1.14) + 0.03, 1.14, -0.42], [at(1.14) + 0.03, 1.14, 0.42], 0.034, 7);
      d.use('plaster', [0.76, 0.6, 0.4], 0.2, 0.4);
      d.tube(
        curve(
          [
            [at(1.4), 1.44, 0],
            [0.02, 1.2, 0.16],
            [0.16, 0.72, 0.1],
            [0.24, 0.3, 0.2],
            [0.3, 0.025, 0.34],
            [0.12, 0.025, 0.56],
            [0.34, 0.025, 0.7],
          ],
          22,
        ),
        0.014,
        5,
      );
    },
  };
}

/** Two posts with a rope beside the way: come aboard. */
export function gangway(x: number, z: number, long: number): Piece {
  return {
    x,
    z,
    solid: { hx: long / 2 + 0.05, hz: 0.06, top: 0.95 },
    draw(d) {
      for (const s of [-1, 1]) {
        const a = (s * long) / 2;
        d.use('ceramic', FOAM, 0.05, 0.3);
        turned(
          d,
          a,
          0,
          0,
          [
            [0.075, 0],
            [0.07, 0.03],
            [0.028, 0.06],
            [0.026, 0.86],
          ],
          10,
        );
        brass(d);
        orb(d, a, 0.9, 0, 0.045, { sides: 10, rows: 6 });
      }
      for (const [y, tint] of [
        [0.82, PORT],
        [0.46, FOAM],
      ] as const) {
        d.use('plaster', tint, 0.2, 0.4);
        d.tube(
          curve(
            [
              [-long / 2, y, 0],
              [0, y - 0.12, 0],
              [long / 2, y, 0],
            ],
            10,
          ),
          0.017,
          6,
        );
      }
    },
  };
}
