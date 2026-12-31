import type { Random } from '../../random.ts';
import { basket, fine, iron, orb, piece, rod, rope, slab, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { disc, hoop, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { patches, patchwork, puff } from './home-cloth.ts';
import {
  cloth,
  CORAL,
  CREAM,
  flat,
  glaze,
  LINEN,
  matt,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { hanging, scribble, sheet } from './study-paper.ts';
import { crateOf } from './home-shelf.ts';
import { lettuce } from './seeds-crops.ts';
import { posed } from './workshop-things.ts';

/** Things for a house where everybody eats. */

/** Blanket with a square from each neighbour, on a pole at the wall. One square is still missing. */
export function quilt(
  x: number,
  z: number,
  turn: number,
  half: number,
  [low, high]: Vec2,
  [columns, rows]: readonly [number, number],
  missing: readonly [number, number],
): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      wood(d, 0.4);
      rod(d, [0.05, high + 0.02, -half - 0.14], [0.05, high + 0.02, half + 0.14], 0.018, 8);
      for (const s of [-1, 1]) {
        orb(d, 0.05, high + 0.02, s * (half + 0.15), 0.032, { sides: 8, rows: 6 });
        slab(d, 0.025, high - 0.03, s * (half + 0.07), 0.025, high, 0.014, 0, flat);
      }
      const line: Vec2[] = [
        [0.05, low],
        [0.036, low + (high - low) * 0.3],
        [0.034, low + (high - low) * 0.66],
        [0.05, high],
        [0.072, high + 0.03],
      ];
      patchwork(
        d,
        line,
        half,
        [columns, rows],
        patches(
          [CORAL, SUN, TEAL, SKY, PLUM, [0.86, 0.6, 0.36], [0.4, 0.52, 0.26], CREAM],
          missing,
        ),
        [0.88, 0.82, 0.68],
      );
      // Each neighbour has sewn something on it.
      const [w, h] = [(half * 2) / columns, (high - low) / rows];
      fine(d, () => {
        for (let i = 0; i < columns; i++)
          for (let j = 0; j < rows; j++) {
            const [b, y] = [half - (i + 0.5) * w, low + (j + 0.5) * h];
            const board = {
              o: [0.064, y, b] as Vec3,
              right: [0, 0, -1] as Vec3,
              up: [0, 1, 0] as Vec3,
            };
            if (missing[0] === i && missing[1] === j) {
              // Pins mark the place, and a needle waits.
              matt(d, [0.72, 0.3, 0.24]);
              const s = w * 0.36;
              for (let k = 0; k < 16; k++) {
                const [t, side] = [((k % 4) + 0.25) / 4, k >> 2];
                const [a, c] = [t * 2 - 1, (t + 0.12) * 2 - 1];
                const line2: Vec2[] =
                  side === 0
                    ? [
                        [a * s, -s],
                        [c * s, -s],
                      ]
                    : side === 1
                      ? [
                          [s, a * s],
                          [s, c * s],
                        ]
                      : side === 2
                        ? [
                            [-a * s, s],
                            [-c * s, s],
                          ]
                        : [
                            [-s, -a * s],
                            [-s, -c * s],
                          ];
                strokes(d, board, [line2], 0.004);
              }
              glaze(d, [0.7, 0.72, 0.74]);
              rod(d, [0.075, y - 0.05, b + 0.05], [0.075, y + 0.05, b - 0.03], 0.0025, 4);
              cloth(d, CORAL);
              d.tube(
                [
                  [0.075, y + 0.05, b - 0.03],
                  [0.09, y - 0.05, b - 0.06],
                  [0.08, y - 0.24, b - 0.02],
                  [0.09, y - 0.36, b - 0.05],
                ],
                0.0022,
                3,
              );
              continue;
            }
            if ((i * 5 + j * 3) % 3 === 0) continue;
            matt(d, rng.pick([CREAM, SUN, CORAL, TEAL]));
            const kind = (i + j * 2) % 4;
            const r = w * 0.24;
            const round = (count: number, at: (a: number) => number): Vec2[] =>
              Array.from({ length: count + 1 }, (_, k) => [
                Math.cos((k / count) * TAU) * r * at(k),
                Math.sin((k / count) * TAU) * r * at(k),
              ]);
            const picture: Vec2[][] =
              kind === 0
                ? [round(16, (k) => (k % 2 ? 0.45 : 1))]
                : kind === 1
                  ? [
                      [
                        [-r, -r * 0.7],
                        [-r, r * 0.2],
                        [0, r],
                        [r, r * 0.2],
                        [r, -r * 0.7],
                        [-r, -r * 0.7],
                      ],
                    ]
                  : kind === 2
                    ? [
                        [
                          [0, -r],
                          [-r, 0.1 * r],
                          [-r * 0.8, r * 0.7],
                          [-r * 0.3, r * 0.75],
                          [0, r * 0.35],
                          [r * 0.3, r * 0.75],
                          [r * 0.8, r * 0.7],
                          [r, 0.1 * r],
                          [0, -r],
                        ],
                      ]
                    : [
                        round(10, () => 0.6),
                        [
                          [0, -r],
                          [0, -r * 0.6],
                        ],
                        [
                          [0, r * 0.6],
                          [0, r],
                        ],
                        [
                          [-r, 0],
                          [-r * 0.6, 0],
                        ],
                        [
                          [r * 0.6, 0],
                          [r, 0],
                        ],
                      ];
            strokes(d, board, picture, 0.0045);
          }
      });
    },
  };
}

/** Basket with scraps, thread and a pincushion. */
export function sewingBasket(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.18, hz: 0.18, top: 0.3 },
    draw(d) {
      basket(d, 0, 0, 0, 0.16, 0.2, 0.2, { sides: 16, rows: 5 });
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4;
        const tint = [CORAL, SUN, TEAL, SKY, PLUM, CREAM, LINEN][k] as Vec3;
        const q = 0.05 + 0.02 * k;
        if (k % 2)
          puff(
            d,
            [Math.cos(a) * q * 0.7, 0.18, Math.sin(a) * q * 0.7],
            [Math.cos(a), 0, Math.sin(a)],
            [-Math.sin(a), 0, Math.cos(a)],
            [0.09, 0.07, 0.03],
            tint,
            true,
          );
        else {
          cloth(d, tint);
          turned(
            d,
            Math.cos(a) * q * 0.8,
            0.17,
            Math.sin(a) * q * 0.8,
            [
              [0.024, 0],
              [0.026, 0.02],
              [0.026, 0.05],
              [0.018, 0.055],
              [0, 0.055],
            ],
            9,
          );
        }
      }
    },
  };
}

/** Rail with houses along the walls below the ceiling. A small tram goes to work there each morning. */
export function tramShelf(
  { x0, z0 }: Pick<Room, 'x0' | 'z0'>,
  y: number,
  [end, along]: readonly [end: number, along: number],
): Piece {
  return {
    x: x0,
    y,
    z: z0,
    draw(d, rng) {
      wood(d, 0.3);
      const long = along - x0;
      const deep = end - z0;
      slab(d, 0.09, -0.025, deep / 2, 0.09, 0, deep / 2, 0, { bevel: 0.004 });
      slab(d, long / 2 + 0.09, -0.025, 0.09, long / 2 - 0.09, 0, 0.09, 0, { bevel: 0.004 });
      for (let b = 0.7; b < deep; b += 1.1) slab(d, 0.05, -0.13, b, 0.05, -0.025, 0.012, 0, flat);
      for (let a = 0.9; a < long; a += 1.1) slab(d, a, -0.13, 0.05, 0.012, -0.025, 0.05, 0, flat);
      const [mid, bend, steps] = [0.085, 0.4, 7];
      for (const off of [-0.026, 0.026]) {
        const r = mid + off;
        const path: Vec3[] = [[r, 0.006, deep - 0.03]];
        for (let k = 0; k <= steps; k++) {
          const a = (k / steps) * (Math.PI / 2);
          path.push([
            r + (bend - r) * (1 - Math.cos(a)),
            0.006,
            r + (bend - r) * (1 - Math.sin(a)),
          ]);
        }
        path.push([long - 0.03, 0.006, r]);
        iron(d);
        d.tube(path, 0.004, 4);
      }
      fine(d, () => {
        const street = (
          at: (t: number) => readonly [x: number, z: number, turn: number],
          from: number,
          to: number,
        ): void => {
          for (let t = from; t < to; t += rng.range(0.46, 0.78)) {
            const [px, pz, turn] = at(t);
            house(d.at(px, 0, pz, turn), rng);
          }
        };
        street((t) => [0.028, t, 0], 0.75, deep - 0.2);
        street((t) => [t, 0.028, Math.PI / 2], 0.75, long - 0.2);
      });
      tram(d.at(mid + 0.006, 0.008, deep - 1.6, Math.PI / 2));
    },
  };
}

function house(d: Draft, rng: Random): void {
  const [h, w] = [rng.range(0.1, 0.19), rng.range(0.045, 0.075)];
  const tint = shade(rng.pick([CREAM, CORAL, SUN, SKY, TEAL]), rng.range(0.85, 1.05));
  matt(d, tint);
  slab(d, 0, 0, 0, 0.022, h, w, 0, flat);
  matt(d, [0.56, 0.22, 0.14]);
  posed(d, [0, h, 0], [1, 0, 0], [0, 0.5, 0.86], (o) =>
    slab(o, 0, -0.005, 0, 0.026, w * 1.1, 0.004, 0, flat),
  );
  posed(d, [0, h, 0], [1, 0, 0], [0, 0.5, -0.86], (o) =>
    slab(o, 0, -0.005, 0, 0.026, w * 1.1, 0.004, 0, flat),
  );
  d.use('emissive', [1, 0.8, 0.46], 0, 0.16);
  for (let y = 0.03; y < h - 0.03; y += 0.045)
    for (const b of [-0.4, 0.4])
      if (rng.chance(0.75)) slab(d, 0.0225, y, b * w, 0.0008, y + 0.024, 0.009, 0, flat);
}

/** Model of the tram that wakes Rosa at six. */
function tram(d: Draft): void {
  for (const [k, a] of [-0.2, 0.05, 0.3].entries()) {
    matt(d, CREAM);
    slab(d, a, 0.016, 0, 0.115, 0.13, 0.045, 0, { bevel: 0.014 });
    matt(d, CORAL);
    slab(d, a, 0.022, 0, 0.1165, 0.056, 0.0465, 0, { bevel: 0.004 });
    glaze(d, [0.1, 0.2, 0.24]);
    for (const s of [-1, 1])
      for (let q = 0; q < 4; q++)
        slab(d, a - 0.078 + q * 0.052, 0.068, s * 0.0452, 0.02, 0.108, 0.001, 0, flat);
    if (k !== 1) slab(d, a + (k ? 0.1155 : -0.1155), 0.066, 0, 0.001, 0.11, 0.034, 0, flat);
    matt(d, [0.2, 0.18, 0.16]);
    if (k < 2) slab(d, a + 0.125, 0.026, 0, 0.012, 0.118, 0.036, 0, flat);
    for (const s of [-0.06, 0.06]) rod(d, [a + s, 0.012, -0.034], [a + s, 0.012, 0.034], 0.013, 8);
  }
  brass(d);
  d.tube(
    [
      [0.02, 0.13, 0],
      [0.06, 0.165, 0],
      [0.02, 0.2, 0],
    ],
    0.003,
    4,
  );
  rod(d, [0.02, 0.2, -0.03], [0.02, 0.2, 0.03], 0.003, 4);
}

/** Plaits of garlic and strings of peppers on hooks. */
export function plaits(d: Draft, rng: Random, y: number, half: number, count: number): void {
  for (let k = 0; k < count; k++) {
    const b = ((k + 0.5) / count - 0.5) * 2 * half;
    iron(d);
    d.tube(
      [
        [0, y + 0.02, b],
        [0.04, y + 0.015, b],
        [0.045, y + 0.035, b],
      ],
      0.004,
      4,
    );
    rope(d);
    const long = rng.range(0.4, 0.56);
    rod(d, [0.045, y + 0.02, b], [0.045, y - long, b], 0.006, 4);
    const n = 15;
    for (let i = 0; i < n; i++) {
      const [t, a] = [i / n, i * 2.4];
      const p: Vec3 = [
        0.055 + Math.cos(a) * 0.026,
        y - 0.08 - t * (long - 0.08),
        b + Math.sin(a) * 0.034,
      ];
      if (k % 2) {
        matt(d, shade([0.93, 0.89, 0.8], rng.range(0.9, 1.04)));
        orb(d, ...p, 0.026, { tall: 0.9, sides: 7, rows: 5 });
      } else {
        glaze(d, shade([0.74, 0.08, 0.03], rng.range(0.8, 1.25)));
        d.tube(
          [
            p,
            [p[0] + 0.012, p[1] - 0.05, p[2] + Math.sin(a) * 0.022],
            [p[0] + 0.004, p[1] - 0.09, p[2] + Math.sin(a) * 0.03],
          ],
          (u) => 0.0115 * (1 - u * 0.85),
          5,
        );
      }
    }
  }
}

/** Fresh ribbons of pasta over the arms of a rack. */
export function pastaRack(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  turn: number,
): void {
  const o = d.at(x, y, z, turn);
  wood(o, 0.3);
  slab(o, 0, 0, 0, 0.09, 0.02, 0.09, 0, { bevel: 0.004 });
  rod(o, [0, 0.02, 0], [0, 0.42, 0], 0.011, 7);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const h = 0.4 - k * 0.012;
    wood(o, 0.3);
    rod(o, [-c * 0.2, h, -s * 0.2], [c * 0.2, h, s * 0.2], 0.006, 5);
    for (const side of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const q = side * (0.06 + i * 0.025);
        matt(o, shade([0.93, 0.76, 0.38], rng.range(0.92, 1.06)));
        const long = rng.range(0.2, 0.29);
        for (const e of [-1, 1])
          piece(
            o,
            [c * q - s * e * 0.007, h - long / 2 + 0.006, s * q + c * e * 0.007],
            [c, 0, s],
            [0, 1, 0],
            [0.0085, long / 2, 0.0012],
            flat,
          );
      }
  }
}

/** Accordion that leans on something: two boxes, a bellows and more buttons than anyone needs. */
export function accordion(d: Draft, tint: Vec3): void {
  for (const s of [-1, 1]) {
    glaze(d, tint);
    slab(d, 0, 0, s * 0.17, 0.09, 0.34, 0.045, 0, { bevel: 0.014 });
    brass(d);
    slab(d, 0, 0.018, s * 0.17, 0.0925, 0.026, 0.046, 0, flat);
    slab(d, 0, 0.314, s * 0.17, 0.0925, 0.322, 0.046, 0, flat);
  }
  for (let k = 0; k < 9; k++) {
    cloth(d, k % 2 ? [0.2, 0.06, 0.08] : [0.72, 0.2, 0.16]);
    const b = (k - 4) * 0.028;
    slab(d, 0, 0.012, b, k % 2 ? 0.078 : 0.088, 0.328, 0.0145, 0, flat);
  }
  matt(d, CREAM);
  for (let k = 0; k < 13; k++)
    slab(d, 0.096, 0.045 + k * 0.02, 0.185, 0.008, 0.0635 + k * 0.02, 0.026, 0, flat);
  matt(d, [0.08, 0.08, 0.09]);
  for (let k = 0; k < 12; k++)
    if (k % 7 !== 2 && k % 7 !== 6)
      slab(d, 0.104, 0.059 + k * 0.02, 0.196, 0.004, 0.07 + k * 0.02, 0.014, 0, flat);
  for (let k = 0; k < 18; k++)
    orb(d, 0.093, 0.06 + (k % 6) * 0.042, -0.15 - Math.floor(k / 6) * 0.018, 0.006, {
      sides: 5,
      rows: 3,
    });
}

/** Large board with today's strange menu: everybody brings what they have. */
export function menu(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.2);
      slab(d, 0.012, -0.4, 0, 0.012, 0.4, 0.3, 0, { bevel: 0.005 });
      matt(d, [0.08, 0.11, 0.1]);
      slab(d, 0.014, -0.36, 0, 0.012, 0.36, 0.26, 0, flat);
      const board = hanging(0.0265, 0, 0);
      matt(d, SUN);
      strokes(d, board, scribble(rng, -0.17, 0.27, 0.3, 0.06), 0.006);
      for (let k = 0; k < 6; k++) {
        matt(d, rng.pick([CREAM, CREAM, [0.96, 0.72, 0.6], [0.7, 0.86, 0.86]]));
        strokes(
          d,
          board,
          scribble(rng, -0.22, 0.14 - k * 0.085, rng.range(0.24, 0.4), 0.036),
          0.0032,
        );
      }
      sheet(d, hanging(0.03, -0.3, -0.2, 0.1), 0.1, 0.1, [0.95, 0.72, 0.3]);
    },
  };
}

/** Oil can with a bow and a cobweb. The door may go on squeaking. */
export function oilCan(d: Draft): void {
  wood(d, 0.3);
  slab(d, 0.06, -0.02, 0, 0.06, 0, 0.1, 0, { bevel: 0.004 });
  brass(d);
  turned(
    d,
    0.06,
    0,
    0.01,
    [
      [0.04, 0],
      [0.042, 0.05],
      [0.012, 0.085],
      [0.008, 0.09],
    ],
    12,
  );
  d.tube(
    [
      [0.06, 0.085, 0.01],
      [0.062, 0.13, 0.0],
      [0.07, 0.17, -0.05],
    ],
    (t) => 0.006 - 0.003 * t,
    5,
  );
  d.tube(hoop(0.06, 0.05, 0.052, 0.022, 8, [0, 1, 0], [0, 0, 1]), 0.003, 4);
  cloth(d, CORAL);
  for (const s of [-1, 1])
    puff(
      d,
      [0.1, 0.055, 0.01 + s * 0.022],
      [0, 0.3, s * 0.95],
      [0, 0.95, -s * 0.3],
      [0.022, 0.012, 0.006],
      CORAL,
    );
  disc(d, 0.06, 0.0005, 0.01, 0.045, 10);
}

/** Block on wheels where dough and tomatoes meet. */
export function workBlock(
  x: number,
  z: number,
  turn: number,
  half: number,
  tint: Vec3,
  things: (d: Draft, rng: Random) => void,
): Piece {
  const top = 0.88;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.33, hz: half - 0.02, top },
    draw(d, rng) {
      wood(d, 0.2);
      slab(d, 0, top - 0.075, 0, 0.36, top, half, 0, { bevel: 0.012 });
      matt(d, tint);
      slab(d, 0, top - 0.2, 0, 0.3, top - 0.075, half - 0.06, 0, { bevel: 0.006 });
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          slab(d, a * 0.27, 0.07, b * (half - 0.09), 0.032, top - 0.2, 0.032, 0, flat);
      for (const y of [0.22, 0.24])
        slab(d, 0, y, 0, y > 0.23 ? 0.27 : 0.3, y + 0.02, half - 0.07, 0, flat);
      iron(d);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          rod(
            d,
            [a * 0.27, 0.036, b * (half - 0.09) - 0.012],
            [a * 0.27, 0.036, b * (half - 0.09) + 0.012],
            0.036,
            10,
          );
      brass(d);
      for (const b of [-half * 0.5, half * 0.5])
        for (const s of [-1, 1]) orb(d, s * 0.31, top - 0.14, b, 0.016, { sides: 7, rows: 5 });
      fine(d, () => {
        things(d.at(0, top, 0, 0), rng);
        for (let k = 0; k < 4; k++) {
          glaze(d, [CORAL, CREAM, TEAL, SUN][k]!);
          const [r, b] = [0.13 + (k % 2) * 0.03, (k - 1.5) * half * 0.46];
          turned(
            d,
            0,
            0.26,
            b,
            [
              [r * 0.5, 0],
              [r, 0.09],
              [r * 0.96, 0.095],
              [r * 0.45, 0.012],
              [0, 0.012],
            ],
            16,
          );
          turned(
            d,
            0,
            0.29,
            b,
            [
              [r * 0.5, 0],
              [r * 0.96, 0.09],
              [r * 0.92, 0.095],
              [r * 0.42, 0.012],
              [0, 0.012],
            ],
            16,
          );
        }
      });
    },
  };
}

/** Handcart from the market. It sleeps inside, because it is part of the family. */
export function handCart(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.62, hz: 0.4, top: 0.8 },
    draw(d, rng) {
      matt(d, [0.24, 0.44, 0.42]);
      slab(d, 0, 0.42, 0, 0.62, 0.45, 0.36, 0, { bevel: 0.004 });
      for (const s of [-1, 1]) {
        slab(d, 0, 0.45, s * 0.35, 0.62, 0.62, 0.014, 0, { bevel: 0.004 });
        matt(d, CORAL);
        slab(d, 0, 0.62, s * 0.35, 0.64, 0.645, 0.022, 0, { bevel: 0.004 });
        matt(d, [0.24, 0.44, 0.42]);
        slab(d, s * 0.61, 0.45, 0, 0.014, 0.62, 0.35, 0, { bevel: 0.004 });
        wood(d, 0.4);
        rod(d, [0.5, 0.42, s * 0.3], [1.05, 0.62, s * 0.24], 0.018, 7);
        rod(d, [0.46, 0.43, s * 0.28], [0.5, 0.0, s * 0.28], 0.018, 6);
        const w: Vec3 = [-0.18, 0.3, s * 0.415];
        d.tube(hoop(...w, 0.285, 22, [1, 0, 0], [0, 1, 0]), 0.018, 6);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU;
          rod(d, w, [w[0] + Math.cos(a) * 0.28, w[1] + Math.sin(a) * 0.28, w[2]], 0.009, 5);
        }
        iron(d);
        rod(d, [w[0], w[1], s * 0.37], [w[0], w[1], s * 0.45], 0.035, 9);
      }
      wood(d, 0.4);
      rod(d, [1.05, 0.62, -0.26], [1.05, 0.62, 0.26], 0.018, 7);
      iron(d);
      rod(d, [-0.18, 0.3, -0.4], [-0.18, 0.3, 0.4], 0.016, 7);
      fine(d, () => {
        const o = d.at(0, 0.45, 0, 0);
        crateOf(o, rng, -0.36, 0, 0, 0, 'tomato', [0.2, 0.3]);
        crateOf(o, rng, 0.08, 0, 0, 0, 'lemon', [0.2, 0.3]);
        for (let k = 0; k < 4; k++)
          lettuce(o.at(0.42 + (k % 2) * 0.04, 0.05, -0.24 + k * 0.16, k), rng, 0.11, k % 2 === 1);
      });
    },
  };
}
