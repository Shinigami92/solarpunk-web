import { basket, orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, lathe, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { cloth, matt, shade } from './home-things.ts';
import { AMBER, canvas, CANVAS, EDGE, FLAME, NAVY, pinRail, SEA } from './sails-things.ts';
import { flap } from './study-animals.ts';
import { sheetOn } from './theatre-flat.ts';
import { block, line } from './theatre-stage.ts';
import { posed } from './workshop-things.ts';

/** Ropes, rolls of cloth, and what becomes of a sail that is too old for the wind. */

/** Tall sail of thin silk that dries on the wall behind x = 0. */
export function silk(x: number, z: number, height: number, half: number): Piece {
  const [low, top] = [0.16, height - 0.3];
  const tints: readonly Vec3[] = [FLAME, CANVAS, AMBER, CANVAS, SEA, CANVAS, AMBER, CANVAS, FLAME];
  return {
    x,
    z,
    large: true,
    more: [
      { x: 0.14, z: 0, hx: 0.13, hz: half * 0.92, top: 1.3 },
      { x: 0.14, z: 0, hx: 0.13, hz: half * 0.6, top: 2.3 },
    ],
    draw(d) {
      const n = tints.length;
      const width = (v: number): number => half * (1 - v ** 1.7) ** 0.8 + 0.06;
      const at = (u: number, v: number): Vec3 => {
        const s = u * 2 - 1;
        const belly = Math.sin(Math.min(1, v * 1.15) * Math.PI) * (1 - s * s);
        return [
          0.05 + 0.2 * belly + 0.022 * Math.sin(u * 40) * (1 - 0.6 * v) + 0.02,
          low + (top - low) * v + 0.1 * s * s * (1 - v),
          -s * width(v),
        ];
      };
      tints.forEach((tint, k) => {
        const [a, b] = [k / n, (k + 1) / n];
        canvas(d, 5, 16, (u, v) => at(a + (b - a) * u, v), tint, {
          wide: 0.6,
          tall: 2.6,
          back: false,
          dark: (u, v) => 0.86 + 0.14 * Math.sin((a + (b - a) * u) * 40) * (1 - 0.6 * v),
        });
      });
      // Sun in the middle, sewn on
      const c = at(0.5, 0.5);
      const p = sheetOn(d, c[0] + 0.03, c[1] - 0.1, 0, 1, { step: 0.0012 });
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        const ray = (r: number, w: number): Vec2 => [Math.cos(a + w) * r, Math.sin(a + w) * r];
        p.area(FLAME, [ray(0.27, -0.13), ray(0.42, 0), ray(0.27, 0.13)]);
      }
      p.oval(AMBER, 0, 0, 0.24, 0.24, 0, 20);
      matt(d, EDGE);
      d.tube(
        [
          [0.07, top, 0],
          [0.08, height - 0.04, 0],
        ],
        0.012,
        5,
      );
      brass(d);
      orb(d, 0.05, height - 0.04, 0, 0.03, { sides: 8, rows: 5 });
      for (const s of [-1, 1]) {
        const [px, py, pz] = at(s > 0 ? 0 : 1, 0);
        line(d, [px, py, pz], [0.04, 0.1, s * (half + 0.24)], 0.02, 0.009);
      }
    },
  };
}

/** Sails that lie rolled up below the ceiling, ready for the next storm. Its length runs along z. */
export function stowed(
  room: Room,
  x: number,
  z: number,
  half: number,
  y: number,
  tints: readonly [Vec3, Vec3],
): Piece {
  return {
    x,
    z,
    large: true,
    draw(d) {
      const rows = 26;
      const n = 12;
      cloth(d, [1, 1, 1]);
      d.grid(
        n,
        rows,
        true,
        (i, j, p) => {
          const a = ((i % n) / n) * TAU;
          const t = j / rows;
          const tied = j % 5 === 0 && j > 0 && j < rows;
          const end = Math.min(1, Math.sin(t * Math.PI) * 5 + 0.06);
          const r =
            (tied ? 0.12 : 0.165 + 0.012 * Math.sin(j * 2.3)) *
            end *
            (1 + 0.05 * Math.sin(i * 2.2 + j * 0.8));
          p.set([
            Math.cos(a) * r,
            y + Math.sin(a) * r * 0.9 - 0.05 * Math.sin(t * Math.PI),
            -half + t * half * 2,
            i * 0.1,
            t * half * 2,
          ]);
        },
        (i) => (i % 4 < 2 ? tints[0] : tints[1]),
      );
      for (let j = 5; j < rows; j += 5) {
        const b = -half + (j / rows) * half * 2;
        const sag = 0.05 * Math.sin((j / rows) * Math.PI);
        d.use('plaster', [0.72, 0.56, 0.36], 0.2, 0.4);
        d.tube(
          Array.from({ length: 13 }, (_, k): Vec3 => [
            Math.cos((k / 12) * TAU) * 0.13,
            y - sag + Math.sin((k / 12) * TAU) * 0.12,
            b,
          ]),
          0.013,
          4,
        );
        if (j % 10 === 5)
          d.tube(
            [
              [0, y + 0.1 - sag, b],
              [0, room.height, b],
            ],
            0.01,
            4,
          );
      }
    },
  };
}

/** Bag for the market, sewn from what was an awning. It hangs on a hook at y. */
function tote(d: Draft, y: number, z: number, tint: Vec3, second: Vec3, size: number): void {
  const [w, h] = [0.19 * size, 0.38 * size];
  const low = y - 0.24 * size - h;
  canvas(
    d,
    8,
    6,
    (u, v) => {
      const s = u * 2 - 1;
      const full = Math.sin(Math.min(1, v * 0.9 + 0.12) * Math.PI) ** 0.6;
      return [
        0.03 + 0.085 * size * (1 - s ** 4) * full,
        low + v * h + 0.012 * Math.cos(s * 6),
        z - s * w * (0.95 + 0.05 * v),
      ];
    },
    (u) => (Math.floor(u * 4.001) % 2 ? second : tint),
    { wide: 0.4, tall: 0.4, back: false },
  );
  cloth(d, shade(second, 0.8));
  for (const s of [-0.5, 0.5])
    d.tube(
      curve(
        [
          [0.055, low + h * 0.96, z + s * w],
          [0.05, y - 0.08, z + s * w * 0.55],
          [0.045, y + 0.01, z],
        ],
        6,
      ),
      0.009,
      4,
    );
}

/** Wall that tells what becomes of a sail: an awning, then a bag, and then a kite. */
export function secondLife(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      // The sail, with a patch for every storm
      const [sy, sz] = [2.55, 3.1];
      wood(d, 0.4);
      rod(d, [0.09, sy, sz - 0.95], [0.09, sy, sz + 0.95], 0.02, 7);
      for (const s of [-1, 1])
        line(d, [0.09, sy, sz + s * 0.85], [0.02, sy + 0.22, sz + s * 0.5], 0, 0.007);
      const half = (v: number): number => 0.86 - 0.42 * (1 - v);
      const onIt = (u: number, v: number): Vec3 => [
        0.075 + 0.02 * Math.sin(u * 21) * (1.2 - v),
        0.95 + v * 1.56 + 0.05 * Math.sin(u * 9) * (1 - v),
        sz + (0.5 - u) * 2 * half(v),
      ];
      canvas(
        d,
        18,
        10,
        onIt,
        (u, v) => shade([0.82, 0.76, 0.64], 1 + 0.06 * Math.sin(u * 13 + v * 5)),
        { wide: 1.6, tall: 1.6, back: false },
      );
      for (const [u, v, w, tint] of [
        [0.24, 0.72, 0.13, AMBER],
        [0.62, 0.5, 0.17, [0.72, 0.68, 0.58] as Vec3],
        [0.42, 0.24, 0.12, SEA],
        [0.74, 0.86, 0.09, FLAME],
        [0.18, 0.4, 0.09, CANVAS],
      ] as const)
        canvas(
          d,
          3,
          3,
          (a, b) => {
            const p = onIt(u + (a - 0.5) * w, v + (b - 0.5) * w);
            return [p[0] + 0.006, p[1], p[2]];
          },
          tint,
          { wide: 0.2, tall: 0.2, back: false },
        );

      // The awning, over a bench
      const [az, aw, out] = [0.75, 1.12, 0.78];
      const stripes = 8;
      for (let k = 0; k < stripes; k++) {
        const tint = k % 2 ? CANVAS : FLAME;
        const across = (u: number): number => az + aw - ((k + u) / stripes) * aw * 2;
        canvas(
          d,
          1,
          5,
          (u, v) => [
            0.03 + out * (1 - v),
            2.16 + 0.42 * v - 0.05 * Math.sin(v * Math.PI),
            across(u),
          ],
          tint,
          { wide: 0.3, tall: 0.9 },
        );
        canvas(
          d,
          6,
          1,
          (u, v) => [
            0.03 + out + 0.004,
            2.16 - (1 - v) * (0.1 + 0.06 * Math.sin(u * Math.PI)),
            across(u),
          ],
          tint,
          { wide: 0.3, tall: 0.1 },
        );
      }
      brass(d);
      rod(d, [out + 0.03, 2.15, az - aw], [out + 0.03, 2.15, az + aw], 0.011, 6);
      for (const s of [-1, 1])
        d.tube(
          [
            [0.01, 1.86, az + s * aw * 0.97],
            [out + 0.02, 2.14, az + s * aw * 0.97],
          ],
          0.01,
          5,
        );

      // The bags
      const bz = -1.6;
      pegBoard(d, 1.62, bz, 0.82);
      for (const [k, [a, b]] of (
        [
          [FLAME, CANVAS],
          [SEA, AMBER],
          [CANVAS, NAVY],
          [AMBER, FLAME],
        ] as const
      ).entries())
        tote(d, 1.62, bz + 0.6 - k * 0.4, a, b, 1 + rng.range(-0.08, 0.12));

      // And the kite, which nobody will ever wear out
      const kz = -3.35;
      const p = sheetOn(d, 0.035, 1.92, kz, 1, { step: 0.002 });
      p.area(FLAME, [
        [0, 0.12],
        [0.36, 0.12],
        [0, 0.5],
      ]);
      p.area(CANVAS, [
        [0, 0.12],
        [0, 0.5],
        [-0.36, 0.12],
      ]);
      p.area(SEA, [
        [0, 0.12],
        [-0.36, 0.12],
        [0, -0.52],
      ]);
      p.area(AMBER, [
        [0, 0.12],
        [0, -0.52],
        [0.36, 0.12],
      ]);
      wood(d, 0.5);
      rod(d, [0.05, 1.4, kz], [0.05, 2.43, kz], 0.006, 5);
      rod(d, [0.05, 2.04, kz - 0.37], [0.05, 2.04, kz + 0.37], 0.006, 5);
      const tail = curve(
        [
          [0.05, 1.4, kz],
          [0.06, 1.18, kz + 0.12],
          [0.05, 0.98, kz - 0.06],
          [0.06, 0.78, kz + 0.1],
          [0.05, 0.6, kz - 0.02],
        ],
        16,
      );
      matt(d, EDGE);
      d.tube(tail, 0.004, 3);
      for (let k = 2; k < 16; k += 3) {
        const [tx, ty, tz] = tail[k]!;
        cloth(d, [FLAME, CANVAS, AMBER, SEA, CANVAS][Math.floor(k / 3)]!);
        for (const s of [-1, 1])
          flap(
            d,
            [tx + 0.006, ty, tz],
            [tx + 0.006, ty + 0.035, tz + s * 0.075],
            [tx + 0.006, ty - 0.035, tz + s * 0.075],
          );
      }
      // Painted arrows lead from one to the next.
      const arrows = sheetOn(d, 0.003, 1.72, 0);
      for (const b of [2.02, -0.62, -2.72]) {
        arrows.line(
          SEA,
          [
            [-b - 0.13, 0],
            [-b - 0.04, 0.045],
            [-b + 0.06, 0.03],
          ],
          0.012,
        );
        arrows.area(SEA, [
          [-b + 0.03, 0.085],
          [-b + 0.04, -0.035],
          [-b + 0.13, 0.012],
        ]);
      }
    },
  };
}

/** Rail of pegs, one every 40 cm. */
export function pegBoard(d: Draft, y: number, z: number, half: number): void {
  wood(d, 0.3);
  slab(d, 0.014, y - 0.045, z, 0.014, y + 0.045, half, 0, { bevel: 0.005 });
  const count = Math.round(half / 0.2);
  for (let k = 0; k < count; k++) {
    const b = z + half - 0.22 - k * 0.4;
    wood(d, 0.7);
    rod(d, [0.02, y - 0.005, b], [0.09, y + 0.02, b], 0.01, 6);
  }
}

/** Ropes that run through blocks, from the ceiling to a rail with pins. They know the wind first. */
export function rigging(room: Room, x: number, z: number, half: number): Piece {
  const tints: readonly Vec3[] = [
    [0.8, 0.68, 0.48],
    [0.72, 0.56, 0.36],
    FLAME,
    [0.86, 0.8, 0.66],
    [0.2, 0.36, 0.52],
    [0.72, 0.56, 0.36],
    SEA,
  ];
  return {
    x,
    z,
    large: true,
    more: [{ x: 0.14, z: 0, hx: 0.13, hz: half, top: 1.1, bottom: 0.4 }],
    draw(d) {
      const top = room.height - 0.2;
      wood(d, 0.3);
      slab(d, 0.16, top - 0.05, 0, 0.05, top + 0.05, half, 0, { bevel: 0.008 });
      pinRail(d.at(0.02, 0.98, 0, 0), half, tints);
      const count = tints.length;
      for (let k = 0; k < count; k++) {
        const b = half - ((k + 0.5) / count) * half * 2;
        const y = 2.02 + 0.3 * Math.sin(k * 2.2);
        line(d, [0.17, top, b], [0.17, y + 0.1, b], 0, 0.009);
        block(d, [0.17, y, b], 0.2);
        d.use('plaster', tints[k]!, 0.2, 0.4);
        d.tube(
          curve(
            [
              [0.13, y, b + 0.05],
              [0.12, 1.5, b + 0.04],
              [0.1, 1.05, b + 0.01],
            ],
            5,
          ),
          0.0095,
          5,
        );
        d.tube(
          curve(
            [
              [0.21, y, b - 0.05],
              [0.25, 1.7, b - 0.08],
              [0.24, 1.32, b - 0.06],
            ],
            5,
          ),
          0.0095,
          5,
        );
        brass(d);
        lathe(
          d,
          0.24,
          b - 0.06,
          [
            [0.034, 1.24],
            [0.024, 1.28],
            [0.014, 1.32],
            [0, 1.325],
          ],
          8,
          { plain: true },
        );
      }
    },
  };
}

/** Wall of cloth: every roll shows its end. It is 1 deep, and looks along x. */
export function rollWall(
  x: number,
  z: number,
  turn: number,
  columns: number,
  rows: number,
  tints: readonly Vec3[],
): Piece {
  const [cell, deep] = [0.36, 0.86];
  const [half, tall] = [(columns * cell) / 2, rows * cell + 0.12];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep / 2, hz: half + 0.02, top: tall },
    draw(outer, rng) {
      const d = outer.at(-deep / 2, 0, 0, 0);
      wood(d, 0.2);
      slab(d, deep / 2, 0, 0, deep / 2 - 0.02, 0.1, half - 0.02, 0, { bevel: 0 });
      for (let i = 0; i <= columns; i++)
        slab(d, deep / 2, 0.1, half - i * cell, deep / 2, tall, 0.011, 0, { bevel: 0 });
      for (let j = 0; j <= rows; j++)
        slab(
          d,
          deep / 2,
          0.1 + j * cell - 0.011,
          0,
          deep / 2 + 0.002,
          0.1 + j * cell + 0.011,
          half + 0.012,
          0,
          { bevel: 0.003 },
        );
      d.use('beam', [0.42, 0.33, 0.25], 0.1, 0.5, 0.5);
      d.quad([0.02, 0.1, half], [0.02, 0.1, -half], [0.02, tall, -half], [0.02, tall, half]);
      for (let i = 0; i < columns; i++)
        for (let j = 0; j < rows; j++) {
          if (rng.chance(0.07)) continue;
          const r = rng.range(0.115, 0.158);
          const b = half - (i + 0.5) * cell;
          const y = 0.112 + j * cell + r;
          // The colours run from one corner to the other.
          const k = Math.floor(
            ((i / columns + (rows - 1 - j) / rows) / 2) * tints.length + rng.range(-0.4, 0.9),
          );
          const tint = tints[Math.min(tints.length - 1, Math.max(0, k))]!;
          const end = deep - rng.range(0.02, 0.16) + 0.06;
          posed(d, [end - 0.3, y, b], [0, 1, 0], [1, 0, 0], (own) => {
            cloth(own, tint, rng.chance(0.3));
            lathe(
              own,
              0,
              0,
              [
                [r, 0],
                [r, 0.3],
              ],
              11,
              { plain: true },
            );
            // The end shows its turns.
            for (const [q, p, by] of [
              [1, 0.72, 0.82],
              [0.72, 0.46, 1.05],
              [0.46, 0.2, 0.8],
            ] as const) {
              cloth(own, shade(tint, by));
              lathe(
                own,
                0,
                0,
                [
                  [r * q, 0.3],
                  [r * p, 0.3],
                ],
                11,
                { plain: true },
              );
            }
            matt(own, [0.72, 0.58, 0.4]);
            lathe(
              own,
              0,
              0,
              [
                [r * 0.2, 0.3],
                [0, 0.3],
              ],
              7,
              { plain: true },
            );
          });
        }
      // What did not fit
      for (const [k, b] of [-0.62, 0.1, 0.72].entries()) {
        const at = b * half * 1.1;
        basket(d, deep * 0.45, tall + 0.012, at, 0.13, 0.17, 0.2, { sides: 12, rows: 4 });
        cloth(d, tints[(k * 4 + 1) % tints.length]!);
        orb(d, deep * 0.45, tall + 0.19, at, 0.14, { tall: 0.55, sides: 8, rows: 4 });
      }
    },
  };
}
