import { orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { floorCushion } from './home-cloth.ts';
import {
  cloth,
  CORAL,
  CREAM,
  matt,
  panel,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { BEASTS } from './theatre-beasts.ts';
import { CAST } from './theatre-cast.ts';
import { sheetOn, starOf } from './theatre-flat.ts';
import { creature, type CreatureName } from './toys-animals.ts';
import { NIGHT, plane, RED } from './toys-things.ts';
import { teddy } from './workshop-goods.ts';
import { posed, UP } from './workshop-things.ts';

/** Things to look at: a small stage, a big wheel, and what flies below the ceiling. */

/** Booth of striped cloth. It looks along x, and its audience is made of wood and wool. */
export function booth(x: number, z: number, turn: number): Piece {
  const [hz, hx, sill, arch, top] = [0.86, 0.42, 0.98, 1.92, 2.22];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: hx + 0.04, hz: hz + 0.04, top: 2.6 },
    glow: { x: 0.75, y: 1.75, power: 1.9 },
    draw(d) {
      const stripes = (
        at: (t: number) => readonly [number, number],
        count: number,
        low: number,
        high: number,
      ): void => {
        for (let k = 0; k < count; k++) {
          cloth(d, k % 2 ? CREAM : RED);
          const [a, b] = [at(k / count), at((k + 1) / count)];
          const [m, n] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          // The middle of each stripe comes forward: a fold.
          const out: readonly [number, number] = [b[1] - a[1], a[0] - b[0]];
          const l = Math.hypot(...out) || 1;
          const mid: readonly [number, number] = [
            m + (out[0] / l) * 0.022,
            n + (out[1] / l) * 0.022,
          ];
          for (const [p, q] of [
            [a, mid],
            [mid, b],
          ] as const)
            face(
              d,
              [
                [p[0], low, p[1]],
                [q[0], low, q[1]],
                [q[0], high, q[1]],
                [p[0], high, p[1]],
              ],
              out[0],
              0,
              out[1],
            );
        }
      };
      stripes((t) => [hx, -hz + t * hz * 2], 11, 0.03, sill);
      for (const s of [-1, 1]) {
        stripes((t) => (s > 0 ? [hx - t * hx * 2, hz] : [-hx + t * hx * 2, -hz]), 5, 0.03, top);
        stripes((t) => [hx, s > 0 ? hz - 0.24 + t * 0.24 : -hz + t * 0.24], 2, sill, top);
      }
      // Inside: night, with stars that shine a little
      matt(d, [0.07, 0.12, 0.3]);
      panel(d, -hx + 0.04, sill - 0.1, top, -hz, hz);
      const sky = sheetOn(d, -hx + 0.045, 1.5, 0, 1, { light: true });
      for (const [u, v, r] of [
        [-0.5, 0.2, 0.035],
        [-0.2, 0.32, 0.022],
        [0.16, 0.16, 0.026],
        [0.05, 0.36, 0.016],
        [-0.36, -0.06, 0.02],
        [0.52, 0.04, 0.024],
      ] as const)
        sky.area([1, 0.86, 0.5], starOf(u, v, r));
      sky.oval([1, 0.9, 0.62], 0.42, 0.24, 0.09, 0.09);
      const hills = sheetOn(d, -hx + 0.1, 1.0, 0, 1);
      hills.area(
        [0.1, 0.3, 0.24],
        [
          [-0.84, -0.1],
          [0.84, -0.1],
          [0.84, 0.2],
          [0.5, 0.32],
          [0.2, 0.2],
          [-0.2, 0.36],
          [-0.6, 0.22],
          [-0.84, 0.28],
        ],
      );
      matt(d, shade(NIGHT, 0.8));
      face(
        d,
        [
          [-hx, top, -hz],
          [hx, top, -hz],
          [hx, top, hz],
          [-hx, top, hz],
        ],
        0,
        -1,
        0,
      );
      // The board on which the puppets lean
      wood(d, 0.4);
      slab(d, hx + 0.04, sill, 0, 0.11, sill + 0.035, hz + 0.05, 0, { bevel: 0.008 });
      const actor = (b: number, face0: number, size: number, who: (own: Draft) => void): void =>
        posed(d, [hx - 0.13, sill - 0.27, b], [Math.cos(face0), 0, Math.sin(face0)], UP, who, size);
      actor(0.3, -0.5, 0.72, (own) =>
        CAST.king(own, { left: [0.12, -0.05, 0.14], right: [0.16, 0.14, 0.1] }),
      );
      actor(-0.3, 0.5, 0.72, (own) => BEASTS.wolfWithFlower(own, {}));
      // Curved front with a border of gold, and a star
      const crown: Vec2[] = [];
      for (let k = 0; k <= 16; k++) {
        const b = -hz - 0.05 + (k / 16) * (hz * 2 + 0.1);
        crown.push([b, top + 0.06 + 0.3 * Math.cos((b / (hz + 0.05)) * 1.45)]);
      }
      for (const [grow, out, tint] of [
        [0.045, 0.05, SUN],
        [0, 0.066, [0.1, 0.3, 0.36]],
      ] as const) {
        matt(d, tint as unknown as Vec3);
        const rim = crown.map(([b, y]): Vec3 => [hx + out, y + grow, b * (1 + grow * 0.5)]);
        const under = Array.from({ length: 13 }, (_, k): Vec3 => {
          const b = hz - 0.2 - (k / 12) * (hz - 0.2) * 2;
          return [hx + out, arch - grow + 0.13 * Math.sin((k / 12) * Math.PI) - 0.02, b];
        });
        // One strip after the other, as the shape is hollow
        const n = 16;
        for (let k = 0; k < n; k++) {
          const u = under[Math.round(((n - k) / n) * 12)]!;
          const w = under[Math.round(((n - k - 1) / n) * 12)]!;
          face(d, [[u[0], u[1], u[2]], [w[0], w[1], w[2]], rim[k + 1]!, rim[k]!], 1, 0, 0);
        }
      }
      const star = sheetOn(d, hx + 0.07, 2.28, 0, 1);
      star.area(SUN, starOf(0, 0, 0.13, 0, 8));
      star.oval(RED, 0, 0, 0.045, 0.045);
      for (const u of [-0.5, 0.5]) star.area(CREAM, starOf(u, -0.08, 0.06));
      // Short curtain in bows
      for (let k = 0; k < 6; k++) {
        const [b0, b1] = [-0.66 + k * 0.22, -0.44 + k * 0.22];
        cloth(d, k % 2 ? SUN : CORAL);
        face(
          d,
          [
            [hx + 0.03, 2.1, b0],
            [hx + 0.03, 2.1, b1],
            ...Array.from({ length: 7 }, (_, i): Vec3 => [
              hx + 0.03,
              1.93 - 0.11 * Math.sin((i / 6) * Math.PI),
              b1 + (b0 - b1) * (i / 6),
            ]),
          ],
          1,
          0,
          0,
        );
      }
      brass(d);
      for (const s of [-1, 1]) {
        rod(d, [hx, top, s * hz], [hx, 2.72, s * hz], 0.012, 6);
        orb(d, hx, 2.74, s * hz, 0.03, { sides: 8, rows: 6 });
        matt(d, TEAL);
        for (const t of [-1, 1])
          face(
            d,
            [
              [hx, 2.7, s * hz],
              [hx, 2.54, s * hz],
              [hx, 2.62, s * (hz - 0.26)],
            ],
            t,
            0,
            0,
          );
        brass(d);
      }
    },
  };
}

/** The best seats, and those who sit there all day. */
export function audience(x: number, z: number, turn: number): Piece {
  const seats: readonly (readonly [number, number, Vec3, CreatureName | 'teddy'])[] = [
    [0, 0.62, TEAL, 'teddy'],
    [0.12, 0, SUN, 'elephant'],
    [0, -0.62, PLUM, 'rabbit'],
    [0.62, 0.34, CORAL, 'giraffe'],
    [0.66, -0.34, SKY, 'cow'],
  ];
  return {
    x,
    z,
    turn,
    more: seats.map(([a, b]) => ({ x: a, z: b, hx: 0.17, hz: 0.17, top: 0.56 })),
    draw(d) {
      for (const [a, b, tint, who] of seats) {
        const turnTo = Math.PI + Math.atan2(b, a + 1.3) * 0.6;
        floorCushion(d, a, 0, b, 0.2, tint, turnTo * 0.3, who === 'cow', 0.075);
        const own = d.at(a, 0.125, b, turnTo);
        if (who === 'teddy') teddy(own, 0, 0, 0, 0);
        else creature(own, who, 1.3);
      }
    },
  };
}

/** Big wheel of wood. Every cabin has a guest who does not want to get off. It looks along x. */
export function bigWheel(x: number, z: number, turn: number): Piece {
  const [r, y, w] = [0.72, 1.06, 0.13];
  const cabins = 8;
  const guests: readonly CreatureName[] = [
    'fox',
    'pig',
    'bear',
    'rabbit',
    'cow',
    'wolf',
    'elephant',
    'giraffe',
  ];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.3, hz: 0.55, top: 1.85 },
    draw(d) {
      wood(d, 0.4);
      slab(d, 0, 0, 0, 0.27, 0.05, 0.55, 0, { bevel: 0.01 });
      for (const s of [-1, 1]) {
        matt(d, RED);
        for (const t of [-1, 1])
          d.tube(
            [
              [s * 0.21, 0.05, t * 0.42],
              [s * 0.19, y, 0],
            ],
            0.022,
            7,
          );
        brass(d);
        orb(d, s * 0.215, y, 0, 0.04, { sides: 9, rows: 6 });
        const at = (a: number, q: number): Vec3 => [s * w, y + Math.sin(a) * q, Math.cos(a) * q];
        matt(d, s > 0 ? CREAM : [0.9, 0.84, 0.7]);
        for (const q of [r, r * 0.55])
          d.tube(
            Array.from({ length: 25 }, (_, k) => at((k / 24) * TAU, q)),
            q === r ? 0.016 : 0.011,
            4,
          );
        for (let k = 0; k < cabins; k++) {
          matt(d, k % 2 ? SUN : TEAL);
          const a = ((k + 0.25) / cabins) * TAU;
          d.tube([at(a, 0.03), at(a, r)], 0.011, 5);
          brass(d);
          orb(d, s * (w + 0.016), at(a, r)[1], at(a, r)[2], 0.016, { sides: 5, rows: 3 });
        }
      }
      brass(d);
      rod(d, [-0.22, y, 0], [0.22, y, 0], 0.02, 8);
      const tints = [RED, SUN, TEAL, CORAL, SKY, PLUM, [0.3, 0.5, 0.2] as Vec3, SUN];
      for (let k = 0; k < cabins; k++) {
        const a = ((k + 0.25) / cabins) * TAU;
        const own = d.at(0, y + Math.sin(a) * r, Math.cos(a) * r, 0);
        brass(own);
        rod(own, [-w, 0, 0], [w, 0, 0], 0.008, 5);
        matt(own, tints[k]!);
        turned(
          own,
          0,
          -0.2,
          0,
          [
            [0.05, 0],
            [0.095, 0.02],
            [0.105, 0.085],
            [0.096, 0.085],
            [0.09, 0.03],
            [0, 0.03],
          ],
          12,
        );
        turned(
          own,
          0,
          -0.02,
          0,
          [
            [0.115, 0],
            [0.07, 0.035],
            [0, 0.05],
          ],
          12,
        );
        for (const s of [-1, 1]) rod(own, [0, -0.13, s * 0.09], [0, 0.0, s * 0.09], 0.005, 4);
        creature(own.at(-0.01, -0.185, 0, (k % 3) * 0.5 - 0.5), guests[k]!, 0.52);
      }
    },
  };
}

/** Aeroplane and balloon below the ceiling. Both are on their way to the same window. */
export function flyers(
  room: Room,
  at: readonly [x: number, z: number, turn: number],
  balloon: readonly [x: number, z: number],
): Piece {
  return {
    x: 0,
    z: 0,
    large: true,
    draw(d) {
      const [x, z, turn] = at;
      const y = 2.36;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      posed(
        d,
        [x, y, z],
        [c * 0.99, 0.1, s * 0.99],
        [-0.1 * c - 0.16 * s, 0.98, -0.1 * s + 0.16 * c],
        (own) => {
          plane(own, RED, CREAM);
          // The pilot is small, as he has to see below the upper wing.
          posed(own, [-0.035, 0.1, 0], [1, 0, 0], UP, (pilot) => teddy(pilot, 0, 0, 0, 0), 0.38);
        },
        3.1,
      );
      d.use('iron', [0.4, 0.4, 0.42], 0.1, 0.3);
      for (const k of [-1, 1])
        d.tube(
          [
            [x - s * k * 0.4, y + 0.36, z + c * k * 0.4],
            [x, room.height, z],
          ],
          0.003,
          3,
        );
      const [bx, bz] = balloon;
      const own = d.at(bx, 0, bz, 0.3);
      const n = 12;
      const line: readonly (readonly [number, number])[] = [
        [0.07, 2.0],
        [0.13, 2.08],
        [0.3, 2.3],
        [0.4, 2.52],
        [0.42, 2.68],
        [0.36, 2.86],
        [0.2, 2.98],
        [0, 3.02],
      ];
      const stripes: readonly Vec3[] = [CORAL, CREAM, TEAL, SUN];
      for (let k = 0; k < n; k++) {
        cloth(own, stripes[k % 4]!);
        const p = (i: number, [r, h]: readonly [number, number], out = 1): Vec3 => [
          Math.cos(-(i / n) * TAU) * r * out,
          h,
          Math.sin(-(i / n) * TAU) * r * out,
        ];
        for (let j = 0; j < line.length - 1; j++) {
          const m = -((k + 0.5) / n) * TAU;
          const [lo, hi] = [line[j]!, line[j + 1]!];
          const slope = lo[0] - hi[0];
          const half = (q: number, l: readonly [number, number]): Vec3 =>
            p(k + q, l, q === 0.5 ? 1.035 : 1);
          for (const [a, b] of [
            [0, 0.5],
            [0.5, 1],
          ] as const)
            face(
              own,
              [half(a, lo), half(b, lo), half(b, hi), half(a, hi)],
              Math.cos(m) * (hi[1] - lo[1] + 0.02),
              slope,
              Math.sin(m) * (hi[1] - lo[1] + 0.02),
            );
        }
      }
      own.use('beam', [1.05, 0.72, 0.4], 0.2, 0.4);
      turned(
        own,
        0,
        1.62,
        0,
        [
          [0.09, 0],
          [0.12, 0.02],
          [0.135, 0.16],
          [0.12, 0.16],
          [0.11, 0.04],
          [0, 0.04],
        ],
        12,
      );
      own.use('plaster', CREAM, 0.1, 0.4);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        own.tube(
          [
            [Math.cos(a) * 0.125, 1.77, Math.sin(a) * 0.125],
            [Math.cos(a) * 0.09, 2.03, Math.sin(a) * 0.09],
          ],
          0.004,
          3,
        );
      }
      teddy(own.at(0, 1.66, 0, 0), 0, 0, 0, 0.4);
    },
  };
}

/** Floor painted like a board for chess, with a border. */
export function checkers(room: Room, tint: Vec3, border: Vec3, count: number): Piece {
  const { x0, x1, z0, z1 } = room;
  const edge = 0.32;
  const across = Math.max(1, Math.round(((x1 - x0 - edge * 2) / (z1 - z0 - edge * 2)) * count));
  const [a, b] = [(x1 - x0 - edge * 2) / across, (z1 - z0 - edge * 2) / count];
  return {
    x: 0,
    z: 0,
    draw(d) {
      const quad = (u0: number, u1: number, w0: number, w1: number, y: number): void =>
        d.quad([u0, y, w0], [u0, y, w1], [u1, y, w1], [u1, y, w0]);
      d.use('plaster', tint, 0.12, 0.4);
      for (let i = 0; i < across; i++)
        for (let j = i % 2; j < count; j += 2)
          quad(
            x0 + edge + i * a,
            x0 + edge + (i + 1) * a,
            z0 + edge + j * b,
            z0 + edge + (j + 1) * b,
            0.004,
          );
      d.use('plaster', border, 0.12, 0.6);
      const [u0, u1, w0, w1] = [x0 + edge, x1 - edge, z0 + edge, z1 - edge];
      quad(u0 - 0.1, u1 + 0.1, w0 - 0.1, w0, 0.005);
      quad(u0 - 0.1, u1 + 0.1, w1, w1 + 0.1, 0.005);
      quad(u0 - 0.1, u0, w0, w1, 0.005);
      quad(u1, u1 + 0.1, w0, w1, 0.005);
    },
  };
}
