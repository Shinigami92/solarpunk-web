import type { Random } from '../../random.ts';
import { fine, orb, rod, slab, strokes, cross } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { face, TAU } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import {
  cloth,
  CORAL,
  CREAM,
  flat,
  glaze,
  LEAF,
  matt,
  mix,
  onWallRound,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { hanging, INK, lying, scribble, sheet } from './study-paper.ts';

/** What a class makes when nobody gives marks: a city of cardboard, and thirty-one letters. */

/** The Solar Lily in paint, with an envelope from every child around it. */
export function lilyWall(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      const put = (a: number, y: number, out: number): Vec3 => [out, y, -a];
      // Stalk and leaves
      matt(d, [0.24, 0.44, 0.26]);
      face(
        d,
        [
          put(-0.05, 0.42, 0.003),
          put(0.05, 0.42, 0.003),
          put(0.03, 1.36, 0.003),
          put(-0.03, 1.36, 0.003),
        ],
        1,
        0,
        0,
      );
      for (const s of [-1, 1]) {
        matt(d, s > 0 ? [0.34, 0.54, 0.26] : [0.2, 0.42, 0.28]);
        face(
          d,
          [
            put(0, 0.5, 0.0035),
            put(s * 0.3, 0.6, 0.0035),
            put(s * 0.62, 0.82, 0.0035),
            put(s * 0.8, 1.06, 0.0035),
            put(s * 0.42, 0.92, 0.0035),
            put(s * 0.14, 0.74, 0.0035),
          ],
          1,
          0,
          0,
        );
      }
      // Petals of solar glass, painted with fine cells
      const petal = (a: number, long: number, wide: number, tint: Vec3, out: number): void => {
        const [c, s] = [Math.sin(a), Math.cos(a)];
        const at = (u: number, v: number, lift = 0): Vec3 =>
          put(c * u - s * v, 1.36 + s * u + c * v, out + lift);
        matt(d, tint);
        const line = [0, 0.18, 0.42, 0.7, 0.9, 1].map((t): Vec2 => [
          t * long,
          wide * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.06)) ** 0.8 * (t === 1 ? 0 : 1),
        ]);
        face(
          d,
          [
            ...line.map(([u, v]) => at(u, v)),
            ...line
              .toReversed()
              .slice(1)
              .map(([u, v]) => at(u, -v)),
          ],
          1,
          0,
          0,
        );
        matt(d, mix(tint, CREAM, 0.45));
        fine(d, () => {
          const b = {
            o: [out + 0.0006, 1.36, 0] as Vec3,
            right: [0, 0, -1] as Vec3,
            up: [0, 1, 0] as Vec3,
          };
          const flatAt = (u: number, v: number): Vec2 => [c * u - s * v, s * u + c * v];
          strokes(
            d,
            b,
            [
              [flatAt(long * 0.1, 0), flatAt(long * 0.95, 0)],
              ...[0.3, 0.45, 0.6, 0.75].map((t) => [
                flatAt(long * t, -wide * 0.8),
                flatAt(long * t, wide * 0.8),
              ]),
            ],
            0.003,
          );
        });
      };
      for (let k = 0; k < 7; k++)
        petal(
          ((k - 3) / 3) * 1.45,
          0.62,
          0.13,
          shade([0.2, 0.46, 0.6], 0.9 + (k % 2) * 0.2),
          0.004,
        );
      for (let k = 0; k < 6; k++)
        petal(
          ((k - 2.5) / 2.5) * 1.05,
          0.46,
          0.1,
          k % 2 ? [0.95, 0.74, 0.3] : [0.92, 0.6, 0.26],
          0.0052,
        );
      matt(d, [0.98, 0.9, 0.6]);
      onWallRound(
        d,
        0.006,
        1.4,
        0,
        [
          [0.09, 0],
          [0, 0.0004],
        ],
        16,
      );
      // Thirty-one letters on their way
      fine(d, () => {
        for (let k = 0; k < 31; k++) {
          const t = k / 31;
          const a = -0.35 + t * (Math.PI + 0.7);
          const q = 0.86 + (k % 3) * 0.17 + rng.range(-0.02, 0.02);
          envelope(
            d,
            hanging(
              0.006 + (k % 4) * 0.003,
              1.38 + Math.sin(a) * q * 0.88,
              -Math.cos(a) * q * 1.12,
              rng.range(-0.3, 0.3),
            ),
            rng,
            shade(
              rng.pick<Vec3>([
                CREAM,
                CREAM,
                mix(SUN, CREAM, 0.5),
                mix(CORAL, CREAM, 0.5),
                mix(SKY, CREAM, 0.5),
                mix(TEAL, CREAM, 0.55),
              ]),
              rng.range(0.92, 1.04),
            ),
          );
        }
      });
    },
  };
}

/** Closed envelope with a stamp and an address: the Lily, top of the city. */
export function envelope(
  d: Draft,
  b: { o: Vec3; right: Vec3; up: Vec3 },
  rng: Random,
  tint: Vec3,
  size = 1,
): void {
  const [w, h] = [0.15 * size, 0.1 * size];
  sheet(d, b, w, h, tint);
  const n = cross(b.right, b.up);
  const front = {
    ...b,
    o: [b.o[0] + n[0] * 0.0012, b.o[1] + n[1] * 0.0012, b.o[2] + n[2] * 0.0012] as Vec3,
  };
  matt(d, shade(tint, 0.62));
  strokes(
    d,
    front,
    [
      [
        [-w * 0.48, h * 0.46],
        [0, -h * 0.02],
        [w * 0.48, h * 0.46],
      ],
    ],
    0.0016,
  );
  matt(d, rng.pick([CORAL, SUN, PLUM]));
  strokes(
    d,
    front,
    [
      [
        [-0.006 * size, -h * 0.02],
        [0.006 * size, -h * 0.02],
      ],
    ],
    0.0075 * size,
  );
  matt(d, INK);
  strokes(d, front, scribble(rng, -w * 0.3, -h * 0.34, w * 0.55, 0.011 * size), 0.0012);
}

/** Letter box in the shape of a bud. It is emptied by whoever climbs up next. */
export function budBox(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.17, hz: 0.17, top: 1.2 },
    draw(d) {
      matt(d, [0.26, 0.44, 0.26]);
      turned(
        d,
        0,
        0,
        0,
        [
          [0.17, 0],
          [0.16, 0.025],
          [0.04, 0.05],
          [0.03, 0.62],
          [0.05, 0.68],
        ],
        14,
      );
      glaze(d, SUN);
      turned(
        d,
        0,
        0.68,
        0,
        [
          [0.05, 0],
          [0.13, 0.08],
          [0.165, 0.22],
          [0.15, 0.38],
          [0.08, 0.52],
          [0, 0.58],
        ],
        16,
      );
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + 0.62;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        matt(d, k % 2 ? [0.34, 0.54, 0.26] : LEAF);
        const out = (r: number, y: number, w: number): Vec3 => [c * r - s * w, y, s * r + c * w];
        d.sheet(
          2,
          4,
          0.004,
          (i, j, p) => {
            const t = j / 4;
            const r = [0.05, 0.135, 0.176, 0.178, 0.2][j] ?? 0.2 * t;
            p.set(out(r, 0.67 + t * 0.32, (1 - i) * 0.07 * Math.sin(Math.PI * (t * 0.86 + 0.14))));
            p[3] = i * 0.1;
            p[4] = t;
          },
          () => matt(d, LEAF),
          () => matt(d, shade(LEAF, 1.2)),
        );
      }
      matt(d, [0.12, 0.1, 0.08]);
      slab(d, 0.157, 1.02, 0, 0.012, 1.035, 0.075, 0, flat);
      sheet(
        d,
        { o: [0.165, 1.06, 0.01], right: [0, 0.12, -0.99], up: [0.2, 0.97, 0.12] },
        0.11,
        0.08,
        CREAM,
      );
    },
  };
}

/** Writing table: half a letter, many colours, and a list of what a flower may want to know. */
export function letterThings(d: Draft, rng: Random): void {
  for (const [k, [x, z, turn]] of (
    [
      [-0.18, 0.2, 0.3],
      [0.2, 0.18, 2.2],
      [0.05, -0.28, 4.4],
    ] as const
  ).entries()) {
    const b = lying(x, 0.002 + k * 0.001, z, turn);
    sheet(d, b, 0.19, 0.26, k === 1 ? mix(SUN, CREAM, 0.6) : CREAM);
    const inks: readonly Vec3[] = [
      [0.12, 0.2, 0.42],
      [0.5, 0.16, 0.12],
      [0.14, 0.32, 0.2],
    ];
    matt(d, inks[k]!);
    const up = { ...b, o: [b.o[0], b.o[1] + 0.0012, b.o[2]] as Vec3 };
    for (let j = 0; j < 4 + k * 2; j++)
      strokes(d, up, scribble(rng, -0.075, 0.09 - j * 0.026, rng.range(0.09, 0.15), 0.013), 0.0015);
    matt(d, SUN);
    strokes(
      d,
      up,
      [
        Array.from({ length: 11 }, (_, i): Vec2 => [
          0.055 + Math.cos((i / 10) * TAU) * 0.017 * (i % 2 ? 0.5 : 1),
          -0.1 + Math.sin((i / 10) * TAU) * 0.017 * (i % 2 ? 0.5 : 1),
        ]),
      ],
      0.0025,
    );
  }
  for (let k = 0; k < 5; k++)
    envelope(
      d,
      lying(-0.3 + k * 0.012, 0.003 + k * 0.0016, -0.12 + k * 0.01, 1 + k * 0.13),
      rng,
      k % 2 ? CREAM : mix(CORAL, CREAM, 0.55),
    );
}

/**
 * The city, built of cardboard: towers, the river, the tram and the hill with the Lily. Each window
 * is yellow or black, just as the class has counted them this morning.
 */
export function cardboardCity(d: Draft, rng: Random, [hx, hz]: Vec2): void {
  const card: readonly Vec3[] = [
    [0.74, 0.56, 0.36],
    [0.8, 0.64, 0.44],
    [0.68, 0.5, 0.32],
    [0.86, 0.8, 0.66],
  ];
  matt(d, [0.42, 0.54, 0.28]);
  slab(d, 0, 0, 0, hx, 0.012, hz, 0, { bevel: 0.003 });
  // River of blue paper
  const river = (t: number): Vec2 => [
    -hx + 0.02 + t * (hx * 2 - 0.04),
    hz * (0.34 + 0.22 * Math.sin(t * 5.2)),
  ];
  matt(d, [0.26, 0.54, 0.68]);
  d.grid(16, 1, false, (i, j, p) => {
    const [a, b] = river(i / 16);
    p.set([a, 0.0135, b + (j ? -0.055 : 0.055), i * 0.1, j * 0.1]);
  });
  matt(d, [0.8, 0.9, 0.92]);
  for (let k = 0; k < 9; k++) {
    const [a, b] = river((k + 0.5) / 9);
    strokes(
      d,
      lying(a, 0.0142, b, 0),
      [
        [
          [-0.03, -0.01],
          [-0.01, 0.006],
          [0.01, -0.006],
          [0.03, 0.01],
        ],
      ],
      0.002,
    );
  }
  const lit = (t: number): boolean => rng.chance(t);
  const block = (
    x: number,
    z: number,
    w: number,
    l: number,
    h: number,
    turn: number,
    tint: Vec3,
    share: number,
  ): void => {
    const o = d.at(x, 0.012, z, turn);
    matt(o, tint);
    slab(o, 0, 0, 0, w, h, l, 0, flat);
    matt(o, shade(tint, 0.72));
    slab(o, 0, h, 0, w + 0.005, h + 0.005, l + 0.005, 0, flat);
    const [rows, ca, cb] = [
      Math.max(1, Math.floor((h - 0.015) / 0.038)),
      Math.max(1, Math.floor((w * 2) / 0.036)),
      Math.max(1, Math.floor((l * 2) / 0.036)),
    ];
    for (let j = 0; j < rows; j++) {
      const y = 0.016 + j * 0.038;
      const paint = (): void => {
        if (lit(share)) o.use('emissive', [1, 0.8, 0.36], 0, 0.14);
        else matt(o, [0.13, 0.13, 0.17]);
      };
      for (let k = 0; k < cb; k++) {
        const b = ((k + 0.5) / cb - 0.5) * l * 2;
        for (const s of [-1, 1]) {
          paint();
          const [p, q] = [b + s * 0.009, b - s * 0.009];
          o.quad(
            [s * (w + 0.0008), y, p],
            [s * (w + 0.0008), y, q],
            [s * (w + 0.0008), y + 0.021, q],
            [s * (w + 0.0008), y + 0.021, p],
          );
        }
      }
      for (let k = 0; k < ca; k++) {
        const a = ((k + 0.5) / ca - 0.5) * w * 2;
        for (const s of [-1, 1]) {
          paint();
          const [p, q] = [a - s * 0.009, a + s * 0.009];
          o.quad(
            [p, y, s * (l + 0.0008)],
            [q, y, s * (l + 0.0008)],
            [q, y + 0.021, s * (l + 0.0008)],
            [p, y + 0.021, s * (l + 0.0008)],
          );
        }
      }
    }
    // Gardens on the roofs
    if (rng.chance(0.65))
      for (let k = 0; k < 3; k++) {
        matt(o, shade([0.32, 0.54, 0.2], rng.range(0.8, 1.2)));
        orb(o, rng.range(-w, w) * 0.6, h + 0.014, rng.range(-l, l) * 0.6, rng.range(0.012, 0.02), {
          sides: 5,
          rows: 3,
        });
      }
  };
  // Towers in the middle, joined by bridges of card
  const towers: readonly (readonly [number, number, number, number])[] = [
    [-0.12, -0.2, 0.06, 0.5],
    [0.1, -0.3, 0.055, 0.62],
    [0.16, -0.06, 0.05, 0.42],
    [-0.32, -0.36, 0.05, 0.38],
  ];
  for (const [k, [a, b, w, h]] of towers.entries())
    block(a, b, w, w, h, 0.2 * k, card[k % card.length]!, 0.5);
  matt(d, card[3]!);
  for (const [[a, b], [c, e], y] of [
    [[-0.12, -0.2], [0.1, -0.3], 0.34],
    [[0.1, -0.3], [0.16, -0.06], 0.26],
  ] as const) {
    const turn = Math.atan2(e - b, c - a);
    slab(
      d,
      (a + c) / 2,
      y,
      (b + e) / 2,
      Math.hypot(c - a, e - b) / 2,
      y + 0.008,
      0.017,
      turn,
      flat,
    );
  }
  for (let k = 0; k < 17; k++) {
    const [a, b] = [
      ((k % 6) / 5 - 0.5) * 2 * (hx - 0.1) + rng.range(-0.03, 0.03),
      -hz + 0.1 + Math.floor(k / 6) * 0.24 + rng.range(-0.02, 0.02),
    ];
    if (Math.abs(a) < 0.42 && b < 0.08) continue;
    block(
      a,
      b,
      rng.range(0.035, 0.06),
      rng.range(0.045, 0.075),
      rng.range(0.07, 0.17),
      rng.range(-0.15, 0.15),
      rng.pick(card),
      0.42,
    );
  }
  for (let k = 0; k < 7; k++)
    block(
      -hx + 0.14 + k * ((hx * 2 - 0.28) / 6),
      hz - 0.09,
      0.04,
      0.05,
      rng.range(0.06, 0.11),
      rng.range(-0.2, 0.2),
      rng.pick(card),
      0.36,
    );
  // Tram made of a matchbox, on rails of string
  matt(d, [0.3, 0.26, 0.24]);
  const rail = hz * 0.02 + 0.06;
  for (const s of [-0.014, 0.014])
    rod(d, [-hx + 0.03, 0.014, rail + s], [hx - 0.03, 0.014, rail + s], 0.002, 3);
  matt(d, CORAL);
  slab(d, 0.38, 0.016, rail, 0.06, 0.058, 0.02, 0, { bevel: 0.004 });
  matt(d, CREAM);
  slab(d, 0.38, 0.036, rail, 0.0605, 0.05, 0.0205, 0, flat);
  // The Lily on its hill has petals of foil.
  const [lx, lz] = [hx - 0.24, -hz + 0.26];
  matt(d, [0.46, 0.56, 0.3]);
  turned(
    d,
    lx,
    0.01,
    lz,
    [
      [0.17, 0],
      [0.13, 0.04],
      [0.06, 0.075],
      [0, 0.085],
    ],
    14,
  );
  matt(d, LEAF);
  rod(d, [lx, 0.09, lz], [lx, 0.26, lz], 0.006, 5);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (r: number, y: number, w: number): Vec3 => [
      lx + c * r - s * w,
      0.26 + y,
      lz + s * r + c * w,
    ];
    const petal = [
      at(0.004, 0, 0),
      at(0.05, 0.03, -0.022),
      at(0.1, 0.075, 0),
      at(0.05, 0.03, 0.022),
    ];
    glaze(d, k % 2 ? [0.96, 0.8, 0.4] : [0.36, 0.62, 0.74]);
    face(d, petal, -c * 0.6, 0.8, -s * 0.6);
    face(d, petal, c * 0.6, -0.8, s * 0.6);
  }
  // Trees of moss and one flag for the school
  for (let k = 0; k < 24; k++) {
    const [a, b] = [rng.range(-hx + 0.05, hx - 0.05), rng.range(0.16, hz - 0.18)];
    const [, r] = river((a + hx) / (hx * 2));
    if (Math.abs(b - r) < 0.08) continue;
    wood(d, 0.4);
    rod(d, [a, 0.012, b], [a, 0.034, b], 0.003, 4);
    matt(d, shade([0.3, 0.5, 0.18], rng.range(0.75, 1.25)));
    orb(d, a, 0.048, b, rng.range(0.016, 0.026), { sides: 6, rows: 4 });
  }
  wood(d, 0.4);
  rod(d, [-hx + 0.3, 0.012, -hz + 0.34], [-hx + 0.3, 0.3, -hz + 0.34], 0.003, 4);
  cloth(d, CORAL);
  for (const way of [1, -1])
    face(
      d,
      [
        [-hx + 0.3, 0.3, -hz + 0.34],
        [-hx + 0.38, 0.275, -hz + 0.345],
        [-hx + 0.3, 0.25, -hz + 0.34],
      ],
      0,
      0,
      way,
    );
}

/** Candle in a jam jar with paper leaves glued around it. */
export function jarLight(d: Draft, rng: Random, x: number, z: number, lit = true): void {
  d.use(
    'ceramic',
    shade(
      rng.pick<Vec3>([
        [0.86, 0.72, 0.42],
        [0.62, 0.78, 0.7],
        [0.86, 0.6, 0.46],
      ]),
      1,
    ),
    0.02,
    0.3,
  );
  turned(
    d,
    x,
    0,
    z,
    [
      [0.032, 0],
      [0.036, 0.012],
      [0.036, 0.07],
      [0.03, 0.082],
      [0.027, 0.08],
      [0.031, 0.066],
      [0, 0.066],
    ],
    12,
  );
  matt(d, rng.pick(ACCENTS));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (w: number, y: number): Vec3 => [x + c * 0.0372 - s * w, y, z + s * 0.0372 + c * w];
    face(d, [at(0, 0.014), at(0.011, 0.036), at(0, 0.062), at(-0.011, 0.036)], c, 0, s);
  }
  if (!lit) return;
  d.use('emissive', [1, 0.66, 0.24], 0, 0.5);
  orb(d, x, 0.088, z, 0.0085, { sides: 6, rows: 5, tall: 1.9 });
}
