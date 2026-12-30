import type { Random } from '../../random.ts';
import {
  basket,
  bow,
  chalk,
  fine,
  iron,
  orb,
  plank,
  rod,
  slab,
  slate,
  steel,
  strokes,
} from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { disc, lathe, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { writing } from '../furniture.ts';
import type { Piece, Room } from '../room.ts';
import {
  basketOf,
  boule,
  bowl,
  bread,
  CORAL,
  CREAM,
  croissant,
  DOUGH,
  lyingSack,
  preserve,
  pretzel,
  roll,
  scales,
  shade,
  sheaf,
  spotAt,
  SUN,
} from './bakery-things.ts';
import { round } from './pottery-things.ts';

/** The shop of the bakery, where people choose, taste and wait. */

const JAMS: readonly Vec3[] = [
  [0.42, 0.03, 0.05],
  [0.2, 0.05, 0.16],
  [0.8, 0.34, 0.05],
  [0.72, 0.46, 0.08],
];

/** Chalk drawing of an ear of grain. */
export function ear(x: number, y: number, size: number): (readonly [number, number])[][] {
  const lines: (readonly [number, number])[][] = [
    [
      [x, y - size],
      [x, y + size],
    ],
  ];
  for (let k = 0; k < 5; k++)
    for (const side of [-1, 1])
      lines.push([
        [x, y - size * 0.2 + k * size * 0.24],
        [x + side * size * 0.28, y + size * 0.02 + k * size * 0.24],
        [x + side * size * 0.06, y + size * 0.1 + k * size * 0.24],
      ]);
  return lines;
}

/** The counter, with something of everything on it. */
export function counter(x: number, z: number, half: number, front: Vec3): Piece {
  const top = 0.98;
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.4, hz: half, top },
    draw(d, rng) {
      // Paint keeps the grain, so its colour is a multiple of that of the boards.
      d.use(
        'timber',
        [0.4 + front[0] * 1.3, 0.6 + front[1] * 1.6, 0.7 + front[2] * 2.4],
        0.1,
        0.3,
        0.95,
      );
      d.quad([0.33, 0.1, half], [0.33, 0.1, -half], [0.33, 0.93, -half], [0.33, 0.93, half]);
      for (const s of [-1, 1]) {
        const o = d.at(0, 0, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2);
        o.quad([half, 0.1, 0.33], [half, 0.1, -0.33], [half, 0.93, -0.33], [half, 0.93, 0.33]);
      }
      d.use('beam', [0.62, 0.44, 0.3], 0.12, 0.3, 0.7);
      slab(d, 0, 0, 0, 0.29, 0.1, half - 0.04);
      wood(d, 0.35);
      slab(d, 0.335, 0.1, 0, 0.012, 0.17, half);
      slab(d, 0.335, 0.86, 0, 0.012, 0.93, half);
      for (let k = 0; k <= 5; k++)
        slab(d, 0.337, 0.1, -half + 0.03 + (k / 5) * (half * 2 - 0.06), 0.014, 0.93, 0.03);
      // Ears of grain in brass on the panels
      brass(d);
      fine(d, () => {
        for (let k = 0; k < 5; k++) {
          const b = -half + 0.03 + ((k + 0.5) / 5) * (half * 2 - 0.06);
          strokes(
            d,
            { o: [0.3315, 0.5, b], right: [0, 0, -1], up: [0, 1, 0] },
            ear(0, 0, 0.2),
            0.006,
          );
        }
      });
      // Drawers on the side of the baker
      d.use('beam', [0.86, 0.64, 0.45], 0.12, 0.5);
      d.quad([-0.33, 0.1, -half], [-0.33, 0.1, half], [-0.33, 0.93, half], [-0.33, 0.93, -half]);
      for (let k = 0; k < 6; k++)
        for (const y of [0.14, 0.52]) {
          const b = -half + ((k + 0.5) / 6) * half * 2;
          wood(d, (k * 0.29 + y) % 1);
          slab(d, -0.337, y, b, 0.012, y + 0.36, half / 6 - 0.014, 0, { shift: k + y });
          brass(d);
          orb(d, -0.362, y + 0.26, b, 0.016, { sides: 7, rows: 4 });
        }
      d.use('limestone', [1.08, 1.03, 0.95], 0.05, 0.4);
      slab(d, 0, 0.93, 0, 0.4, top, half + 0.04, 0, { bevel: 0.014 });
      fine(d, () => onCounter(d, rng, top, half));
    },
  };
}

/** Round stand for cakes. Returns the height of its plate. */
function cakeStand(d: Draft, x: number, y: number, z: number, r: number, tall: number): number {
  d.use('ceramic', CREAM, 0.05, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.5, y],
      [r * 0.46, y + 0.012],
      [0.022, y + 0.035],
      [0.022, y + tall - 0.022],
      [r, y + tall - 0.006],
      [r * 1.05, y + tall + 0.008],
      [r * 0.98, y + tall],
      [0, y + tall],
    ],
    18,
    { plain: true },
  );
  return y + tall;
}

function onCounter(d: Draft, rng: Random, y: number, half: number): void {
  // Ring cake with sugar
  const ring = cakeStand(d, 0.05, y, -half + 0.35, 0.17, 0.14);
  const rib = (a: number): number => 1 + 0.06 * Math.cos(a * 10);
  const cake = (
    tone: Vec3,
    from: number,
    profile: readonly (readonly [number, number])[],
  ): void => {
    d.use('plaster', tone, 0.05, 0.3);
    lathe(
      d,
      0.05,
      -half + 0.35,
      profile.map(([r, h]) => [r, ring + from + h] as const),
      20,
      {
        plain: true,
        shape: rib,
      },
    );
  };
  cake([0.52, 0.27, 0.1], 0, [
    [0.13, 0],
    [0.14, 0.04],
    [0.118, 0.085],
  ]);
  cake([0.95, 0.9, 0.82], 0, [
    [0.12, 0.083],
    [0.085, 0.112],
    [0.05, 0.1],
    [0.03, 0.04],
  ]);
  // Tart with berries
  const low = cakeStand(d, 0.08, y, -half + 0.78, 0.16, 0.07);
  d.use('plaster', [0.76, 0.5, 0.22], 0.05, 0.3);
  lathe(
    d,
    0.08,
    -half + 0.78,
    [
      [0.12, low],
      [0.142, low + 0.035],
      [0.13, low + 0.035],
      [0.125, low + 0.024],
      [0, low + 0.024],
    ],
    20,
    { plain: true, shape: (a, t) => 1 + 0.03 * (1 - t) * Math.cos(a * 20) },
  );
  for (let k = 0; k < 34; k++) {
    const q = 0.116 * Math.sqrt((k + 0.4) / 34);
    d.use('ceramic', k % 3 ? [0.6, 0.04, 0.07] : [0.16, 0.08, 0.3], 0, 0.3);
    orb(
      d,
      0.08 + Math.cos(k * 2.4) * q,
      low + 0.033,
      -half + 0.78 + Math.sin(k * 2.4) * q,
      0.0125,
      {
        sides: 5,
        rows: 3,
      },
    );
  }
  // Rolls and croissants in baskets that everybody reaches
  basketOf(d, rng, 0.14, y, -half + 1.28, 0.2, 0.13, (at, own) =>
    roll(d, at, 0.052, 0.7, shade([0.7, 0.39, 0.15], own.range(0.85, 1.2))),
  );
  // A short counter has no room for more.
  if (half > 2) {
    basketOf(
      d,
      rng,
      0.14,
      y,
      -half + 1.76,
      0.2,
      0.13,
      (at, own) => croissant(d, at, 0.11, shade([0.78, 0.43, 0.13], own.range(0.85, 1.15))),
      10,
    );
  }
  // Where people stand: a board with bread to try, and paper bags
  wood(d, 0.62);
  slab(d, 0.1, y, 0.12, 0.15, y + 0.022, 0.27, 0.06, { bevel: 0.008 });
  bread(d, spotAt(0.1, y + 0.022, 0.02, 1.62), 0.24, 0.14, 0.1, 2, 1);
  for (let k = 0; k < 4; k++) {
    d.use('plaster', [0.5, 0.25, 0.1], 0.05, 0.3);
    slab(
      d,
      0.1 + (k % 2) * 0.01,
      y + 0.024 + k * 0.004,
      0.2 + k * 0.045,
      0.062,
      y + 0.038 + k * 0.004,
      0.042,
      0,
      {
        bevel: 0.006,
      },
    );
    d.use('plaster', [0.88, 0.72, 0.48], 0.05, 0.3);
    slab(
      d,
      0.1 + (k % 2) * 0.01,
      y + 0.03 + k * 0.004,
      0.2 + k * 0.045,
      0.054,
      y + 0.0395 + k * 0.004,
      0.036,
      0,
      {
        bevel: 0.004,
      },
    );
  }
  steel(d);
  slab(d, 0.29, y + 0.001, 0.1, 0.014, y + 0.004, 0.12, 0.1, { bevel: 0 });
  wood(d, 0.1);
  slab(d, 0.282, y, 0.27, 0.012, y + 0.016, 0.055, 0.1);
  for (let k = 0; k < 9; k++) {
    d.use('plaster', shade([0.72, 0.52, 0.32], rng.range(0.92, 1.05)), 0.05, 0.3);
    slab(d, -0.18, y + k * 0.004, 0.2, 0.1, y + k * 0.004 + 0.003, 0.14, rng.range(-0.06, 0.06), {
      bevel: 0,
    });
  }
  // A small tree of pretzels
  const [tx, tz] = [0.08, 0.86];
  wood(d, 0.45);
  lathe(
    d,
    tx,
    tz,
    [
      [0.12, y],
      [0.12, y + 0.02],
      [0.03, y + 0.035],
      [0.016, y + 0.06],
      [0.014, y + 0.62],
      [0.026, y + 0.65],
      [0, y + 0.675],
    ],
    12,
    { plain: true },
  );
  for (const [k, h] of [0.32, 0.55].entries()) {
    wood(d, 0.45);
    rod(d, [tx, y + h, tz - 0.24], [tx, y + h, tz + 0.24], 0.009, 6);
    for (const b of [-0.2, -0.1, 0.1, 0.2]) {
      if (k === 0 && b === 0.1) continue;
      const lean = rng.range(-0.25, 0.25);
      d.use('plaster', shade([0.4, 0.15, 0.045], rng.range(0.9, 1.25)), 0.05, 0.3);
      // It hangs with one of its loops over the rod, edge to the customer.
      const [s, c] = [Math.sin(lean + 1.2), Math.cos(lean + 1.2)];
      pretzel(
        d,
        (a, up, w) => [tx + up * c + w * s, y + h - 0.052 - a, tz + b - up * s + w * c],
        0.16,
        18,
        5,
      );
    }
  }
  scales(d, -0.12, y, 1.36, Math.PI);
  const jam = cakeStand(d, 0.16, y, 1.32, 0.13, 0.05);
  for (let k = 0; k < 3; k++)
    preserve(d, rng, 0.16 + Math.cos(k * 2.1) * 0.065, jam, 1.32 + Math.sin(k * 2.1) * 0.065, JAMS);
  if (half > 2)
    basketOf(
      d,
      rng,
      0.1,
      y,
      1.78,
      0.19,
      0.16,
      (at, own) => boule(d, at, 0.075, own.range(0.8, 1.2)),
      7,
    );
}

/** Golden pretzel above the counter, the old sign of the bakers. */
export function guildSign(room: Room, x: number, z: number): Piece {
  const y = 2.42;
  return {
    x,
    z,
    large: true,
    draw(d) {
      d.use('brass', [1.05, 0.84, 0.5], 0.05, 0.3);
      pretzel(d, (a, up, b) => [up - 0.03, y - a, b], 0.52, 48, 10);
      iron(d);
      for (const s of [-1, 1])
        d.tube(
          [
            [0, y + 0.22, s * 0.16],
            [0, room.height, s * 0.2],
          ],
          0.006,
          5,
        );
    },
  };
}

/** Slate on a stand by the door, with the bread of the day. */
export function easel(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.24, hz: 0.33, top: 1.12 },
    draw(d, rng) {
      const lean = 0.2;
      const [c, s] = [Math.cos(lean), Math.sin(lean)];
      for (const side of [1, -1]) {
        const o = side > 0 ? d : d.at(0, 0, 0, Math.PI);
        const at = (u: number, v: number, w = 0): Vec3 => [
          0.225 - v * s + w * c,
          v * c + w * s,
          -u,
        ];
        wood(o, 0.4);
        const up: Vec3 = [c, s, 0];
        for (const u of [-0.31, 0.31]) plank(o, at(u, 0), at(u, 1.14), 0.045, 0.028, up);
        for (const v of [0.2, 1.1]) plank(o, at(-0.29, v), at(0.29, v), 0.05, 0.024, up);
        slate(o);
        o.quad(at(-0.29, 0.22), at(0.29, 0.22), at(0.29, 1.08), at(-0.29, 1.08));
        if (side < 0) continue;
        chalk(o);
        const plane = { o: at(0, 0.65), right: [0, 0, -1] as Vec3, up: [-s, c, 0] as Vec3 };
        strokes(
          o,
          plane,
          [
            ...writing(rng, -0.22, 0.32, 0.44, 0.06),
            // A round loaf with its cross, and steam above it
            bow(0, 0, 0.15, 0, TAU, 20, 0.72),
            [
              [-0.07, 0.05],
              [0.06, -0.04],
            ],
            [
              [0.06, 0.05],
              [-0.07, -0.04],
            ],
            ...[-0.07, 0, 0.07].map((u) =>
              Array.from({ length: 7 }, (_, k): [number, number] => [
                u + Math.sin(k * 1.1) * 0.012,
                0.135 + k * 0.016,
              ]),
            ),
            ...writing(rng, -0.2, -0.22, 0.4, 0.032),
            ...writing(rng, -0.2, -0.3, 0.34, 0.032),
          ],
          0.0035,
        );
      }
    },
  };
}

/** Round table with two floors in the middle of the shop: what goes well with bread. */
export function island(x: number, z: number): Piece {
  const [low, high] = [0.62, 1];
  const top = (d: Draft, y: number, r: number): void => {
    d.use('beam', [0.86, 0.62, 0.42], 0.12, 0.4);
    lathe(
      d,
      0,
      0,
      [
        [r - 0.03, y - 0.045],
        [r, y - 0.04],
        [r, y - 0.004],
        [r - 0.006, y],
      ],
      30,
    );
    wood(d, 0.25);
    disc(d, 0, y, 0, r - 0.005, 30);
  };
  return {
    x,
    z,
    large: true,
    more: [...round(0.76, low), ...round(0.4, high, { bottom: low, parts: 2 })],
    draw(d, rng) {
      d.use('beam', [0.76, 0.55, 0.38], 0.12, 0.6);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.4;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        rod(d, [c * 0.52, 0, s * 0.52], [c * 0.42, low - 0.03, s * 0.42], 0.032, 8);
      }
      disc(d, 0, 0.2, 0, 0.44, 20);
      lathe(
        d,
        0,
        0,
        [
          [0.44, 0.17],
          [0.44, 0.2],
        ],
        20,
      );
      top(d, low, 0.76);
      top(d, high, 0.4);
      d.use('beam', [0.76, 0.55, 0.38], 0.12, 0.6);
      lathe(
        d,
        0,
        0,
        [
          [0.08, low],
          [0.05, low + 0.08],
          [0.05, high - 0.1],
          [0.1, high - 0.04],
        ],
        12,
        { plain: true },
      );
      fine(d, () => {
        const put = (k: number, r: number): readonly [number, number] => [
          Math.cos((k / 7) * TAU) * r,
          Math.sin((k / 7) * TAU) * r,
        ];
        for (let k = 0; k < 7; k++) {
          const [a, b] = put(k, 0.55);
          if (k % 7 === 0 || k === 3)
            basketOf(d, rng, a, low, b, 0.17, 0.13, (at, own) =>
              roll(
                d,
                at,
                0.036,
                0.95,
                own.pick([
                  [0.72, 0.09, 0.05],
                  [0.8, 0.4, 0.1],
                  [0.55, 0.58, 0.14],
                ] as const),
              ),
            );
          else if (k === 1 || k === 5)
            for (let i = 0; i < 5; i++) {
              const q = i ? 0.1 : 0;
              preserve(d, rng, a + Math.cos(i * 1.57) * q, low, b + Math.sin(i * 1.57) * q, JAMS);
            }
          else if (k === 4) {
            // A cheese under way to be shared
            d.use('plaster', [0.9, 0.62, 0.2], 0.05, 0.3);
            lathe(
              d,
              a,
              b,
              [
                [0.13, low],
                [0.14, low + 0.02],
                [0.14, low + 0.09],
                [0.125, low + 0.105],
                [0, low + 0.108],
              ],
              18,
              { plain: true },
            );
          } else
            basketOf(
              d,
              rng,
              a,
              low,
              b,
              0.16,
              0.12,
              (at, own) => roll(d, at, 0.03, 1.1, shade([0.42, 0.24, 0.1], own.range(0.8, 1.25))),
              14,
            );
        }
        sheaf(d, rng, 0, high, 0, 0.58, 46, 0.2);
        for (let k = 0; k < 3; k++) {
          const a = k * 2.1 + 0.5;
          basketOf(
            d,
            rng,
            Math.cos(a) * 0.26,
            high,
            Math.sin(a) * 0.26,
            0.115,
            0.09,
            (at, own) => roll(d, at, 0.034, 0.7, shade([0.72, 0.4, 0.16], own.range(0.85, 1.2))),
            8,
          );
        }
        lyingSack(d, rng, 0, 0.2, 0, [0.2, 0.09, 0.3], 0.7);
      });
    },
  };
}

/** Low bench in the shop window. */
export function display(x: number, z: number, half: number): Piece {
  const top = 0.46;
  return {
    x,
    z,
    solid: { hx: 0.24, hz: half, top },
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0, top - 0.04, 0, 0.24, top, half, 0, { bevel: 0.01 });
      for (const b of [0.15 - half, half - 0.15]) slab(d, 0, 0, b, 0.2, top - 0.04, 0.025);
      basketOf(
        d,
        rng,
        0,
        top,
        -0.78,
        0.21,
        0.16,
        (at, own) => boule(d, at, 0.085, own.range(0.8, 1.2)),
        7,
      );
      sheaf(d, rng, 0, top, -0.3, 0.72, 38, 0.17);
      wood(d, 0.6);
      slab(d, 0, top, 0.24, 0.19, top + 0.02, 0.28, 0, { bevel: 0.006 });
      for (let k = 0; k < 3; k++)
        bread(
          d,
          spotAt(0, top + 0.02, 0.06 + k * 0.18, 0.1 - k * 0.08),
          0.34,
          0.15,
          0.11,
          3,
          0.85 + k * 0.13,
        );
      basketOf(
        d,
        rng,
        0,
        top,
        0.82,
        0.19,
        0.14,
        (at, own) => croissant(d, at, 0.115, shade([0.78, 0.43, 0.13], own.range(0.85, 1.15))),
        9,
      );
    },
  };
}

/** Sourdough of the whole quarter: everybody may take one home and bring another back. */
export function starters(d: Draft, rng: Random, level: number, from: number, to: number): void {
  if (level < 0.1) {
    for (const z of [from + 0.2, to - 0.2])
      bowl(d, 0.13, level, z, 0.11, rng.pick([CREAM, CORAL, SUN]));
    return;
  }
  for (let z = from + 0.08; z < to - 0.05; z += 0.155)
    if (!rng.chance(0.2))
      preserve(d, rng, 0.13 + rng.range(-0.02, 0.02), level, z, [
        DOUGH,
        [0.72, 0.55, 0.36],
        [0.85, 0.74, 0.56],
      ]);
}

/** Tall basket on the floor at the end of the counter, full of baguettes. */
export function baguettes(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.2, hz: 0.2, top: 0.95 },
    draw(d, rng) {
      basket(d, 0, 0, 0, 0.17, 0.225, 0.56, { sides: 16, rows: 7 });
      fine(d, () => {
        for (let k = 0; k < 15; k++) {
          const a = k * 2.4;
          const q = Math.sqrt((k + 0.4) / 15) * 0.16;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          const lean = rng.range(0.05, 0.22) * (q / 0.16);
          const tall = rng.range(0.86, 0.98);
          const foot: Vec3 = [c * q * 0.7, 0.3, s * q * 0.7];
          const [cl, sl] = [Math.cos(lean), Math.sin(lean)];
          // Standing, with its cuts to the outside
          bread(
            d,
            (along, up, side) => {
              const h = along + (tall - 0.3) / 2;
              return [
                foot[0] + c * (h * sl + up * cl) + s * side,
                foot[1] + h * cl - up * sl,
                foot[2] + s * (h * sl + up * cl) - c * side,
              ];
            },
            tall - 0.3,
            0.075,
            0.055,
            4,
            rng.range(0.95, 1.3),
          );
        }
      });
    },
  };
}
