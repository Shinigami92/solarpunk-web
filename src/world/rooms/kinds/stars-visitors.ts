import { type Board, bow, orb, rod, rope, slab, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { disc, face, hoop, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { circle, ripple, water } from './bath-pools.ts';
import { EVEN } from './bath-spring.ts';
import { chairAt } from './home-seats.ts';
import { cloth, CREAM, flat, glaze, lie, matt, plate, SUN, turned } from './home-things.ts';
import { band } from './stars-brass.ts';
import { candles, MINT, OCHRE, PLUM, ROSE } from './stars-dome.ts';
import { starOn } from './stars-sky.ts';
import { mug } from './workshop-things.ts';

/** What stands around in a room with many young visitors. */

/** High double ladder with pots of paint on it. */
export function highLadder(x: number, z: number, turn: number): Piece {
  const tall = 2.55;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.3, hz: 0.66, top: 2.2 },
    draw(d) {
      const at = (t: number, s: number, side: number): Vec3 => [
        s * (0.27 - 0.11 * t),
        tall * t,
        side * 0.62 * (1 - t) + side * 0.03,
      ];
      for (const side of [-1, 1])
        for (const s of [-1, 1]) {
          d.use('beam', [1.15, 0.98, 0.76], 0.15, 0.4 + side * 0.2 + s * 0.1);
          rod(d, at(0, s, side), at(1, s, side), 0.026, 6);
          rod(d, at(0.002, s, side), at(0.03, s, side), 0.03, 8);
        }
      for (let k = 1; k < 9; k++) {
        const [a, y, b] = at(k / 9, 1, 1);
        d.use('beam', [1.1, 0.94, 0.72], 0.15, (k * 0.3) % 1);
        slab(d, 0, y - 0.012, b, a - 0.01, y + 0.012, 0.045, 0, flat);
        if (k % 2) rod(d, [-a, y, -b], [a, y, -b], 0.013, 5);
      }
      d.use('beam', [1.2, 1, 0.78], 0.1, 0.6);
      slab(d, 0, tall - 0.01, 0, 0.2, tall + 0.02, 0.15, 0, { bevel: 0.006 });
      rope(d);
      d.tube(
        [
          [0.2, 1.1, 0.38],
          [0.21, 1.02, 0],
          [0.2, 1.1, -0.38],
        ],
        0.006,
        4,
      );
      paintPot(d, 0.06, tall + 0.02, 0.05, OCHRE);
      const [, y, b] = at(5 / 9, 1, 1);
      paintPot(d, -0.05, y + 0.012, b, [0.24, 0.24, 0.66]);
      brush(d, 0.1, y + 0.02, b, 1.2, [0.24, 0.24, 0.66]);
      // The rag of a painter over a step
      cloth(d, CREAM);
      const [, h, e] = at(3 / 9, 1, 1);
      slab(d, 0.06, h + 0.012, e, 0.09, h + 0.02, 0.056, 0, flat);
      slab(d, 0.06, h - 0.2, e + 0.052, 0.09, h + 0.02, 0.005, 0, flat);
    },
  };
}

export function paintPot(d: Draft, x: number, y: number, z: number, tint: Vec3): void {
  d.use('ceramic', [0.72, 0.74, 0.76], 0.05, 0.3);
  turned(
    d,
    x,
    y,
    z,
    [
      [0.052, 0],
      [0.056, 0.1],
      [0.05, 0.1],
      [0.05, 0.086],
    ],
    14,
  );
  glaze(d, tint);
  disc(d, x, y + 0.087, z, 0.05, 14);
  turned(
    d,
    x,
    y,
    z,
    [
      [0.0575, 0.06],
      [0.0585, 0.1],
      [0.05, 0.103],
    ],
    14,
  );
}

function brush(d: Draft, x: number, y: number, z: number, turn: number, tint: Vec3): void {
  const o = d.at(x, y, z, turn);
  wood(o, 0.7);
  rod(o, [-0.12, 0.008, 0], [0.03, 0.008, 0], 0.007, 5);
  brass(o);
  rod(o, [0.02, 0.009, 0], [0.05, 0.009, 0], 0.011, 6);
  matt(o, tint);
  rod(o, [0.05, 0.009, 0], [0.09, 0.007, 0], 0.01, 6);
}

/** Small table with bread and jam, right below the spot on the wall. */
export function breakfast(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: 0.24, z: 0, hx: 0.24, hz: 0.4, top: 0.56 },
      { x: 0.72, z: 0.1, hx: 0.17, hz: 0.17, top: 0.42, walkable: true },
    ],
    draw(d, rng) {
      glaze(d, MINT);
      for (const a of [0.07, 0.41])
        for (const b of [-0.33, 0.33]) rod(d, [a, 0, b], [a, 0.53, b], 0.02, 7);
      slab(d, 0.24, 0.52, 0, 0.24, 0.56, 0.4, 0, { bevel: 0.012 });
      const y = 0.56;
      for (const [b, tint] of [
        [-0.08, [0.6, 0.03, 0.06]],
        [0.22, [0.86, 0.42, 0.06]],
      ] as const) {
        glaze(d, tint);
        turned(
          d,
          0.14,
          y,
          b,
          [
            [0.044, 0],
            [0.05, 0.012],
            [0.05, 0.085],
            [0.04, 0.1],
            [0.04, 0.115],
            [0, 0.112],
          ],
          14,
        );
        matt(d, CREAM);
        turned(
          d,
          0.14,
          y,
          b,
          [
            [0.051, 0.03],
            [0.0512, 0.07],
          ],
          14,
        );
      }
      wood(d, 0.8);
      rod(d, [0.13, y + 0.1, -0.08], [0.18, y + 0.22, -0.11], 0.007, 5);
      plate(d, 0.32, y, -0.02, 0.1, CREAM);
      d.use('plaster', [0.78, 0.52, 0.26], 0.05, 0.3);
      slab(d, 0.32, y + 0.012, -0.02, 0.05, y + 0.032, 0.045, 0.4, { bevel: 0.008 });
      glaze(d, [0.66, 0.03, 0.05]);
      slab(d, 0.32, y + 0.031, -0.02, 0.04, y + 0.037, 0.036, 0.4, flat);
      mug(d, 0.36, y, 0.25, SUN);
      mug(d, 0.36, y, -0.27, ROSE);
      candles(d, rng, y, [[0.12, -0.3]]);
      chairAt(d.at(0.72, 0, 0.1, Math.PI), 'stool', ROSE);
    },
  };
}

/** Round table with a sea in it, and the lift to the sky that stands in the real one. */
export function seaLift(room: Room, x: number, z: number, r: number): Piece {
  const y = 0.66;
  return {
    x,
    z,
    large: true,
    solid: { hx: r * 0.86, hz: r * 0.86, top: 0.76 },
    more: [{ x: 0, z: 0, turn: Math.PI / 4, hx: r * 0.86, hz: r * 0.86, top: 0.76 }],
    glow: { x: 0.35, y: 1.65, power: 1.6 },
    draw(d) {
      d.use('beam', [1.05, 0.9, 0.72], 0.1, 0.4);
      turned(
        d,
        0,
        0,
        0,
        [
          [r * 0.6, 0],
          [r * 0.6, 0.06],
          [r * 0.4, 0.12],
          [r * 0.34, 0.4],
          [r * 0.8, 0.56],
          [r, 0.62],
          [r + 0.02, 0.74],
          [r - 0.05, 0.75],
          [r - 0.06, 0.64],
        ],
        40,
      );
      brass(d);
      band(d, [0, 0.685, 0], [0, 0, 1], [1, 0, 0], r + 0.028, 0.035, 0.02, 40);
      const ring = circle(r - 0.05, 40);
      water(d, ring, 0, y, { ...EVEN, tint: [0.55, 0.85, 1.05], rows: 5 });
      // The island at the foot, with its harbour
      matt(d, [0.93, 0.92, 0.88]);
      turned(
        d,
        0,
        y - 0.03,
        0,
        [
          [0.27, 0],
          [0.27, 0.05],
          [0.25, 0.06],
          [0, 0.062],
        ],
        30,
      );
      matt(d, [0.24, 0.46, 0.22]);
      band(d, [0, y + 0.035, 0], [0, 0, 1], [1, 0, 0], 0.24, 0.018, 0.05, 30);
      for (const k of [3, 4]) ripple(d, 0, y, 0, 0.1 * k);
      const foot = y + 0.032;
      const waist = 0.62;
      // Six ribs that lean together and open again like a flower
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        glaze(d, [0.94, 0.93, 0.9]);
        d.tube(
          Array.from({ length: 11 }, (_, i): Vec3 => {
            const t = i / 10;
            const q = 0.03 + 0.17 * Math.abs(1 - t * 1.35) ** 1.8;
            const e = a + t * 0.9;
            return [Math.cos(e) * q, foot + t * waist, Math.sin(e) * q];
          }),
          (t) => 0.015 - 0.007 * t,
          6,
        );
      }
      brass(d);
      for (const [t, q] of [
        [0.32, 0.098],
        [0.62, 0.044],
        [0.98, 0.07],
      ] as const)
        d.tube(hoop(0, foot + waist * t, 0, q, 26), 0.007, 5);
      // The ribbon goes on and on. Here it ends at the ceiling.
      d.use('emissive', [1, 0.86, 0.6], 0, 0.45);
      slab(d, 0, foot, 0, 0.004, room.height - 0.02, 0.011, 0, flat);
      for (const [h, s] of [
        [1.62, 1],
        [2.12, -1],
        [2.52, 1],
      ] as const) {
        glaze(d, s > 0 ? ROSE : MINT);
        turned(
          d,
          0,
          h,
          0,
          [
            [0, 0],
            [0.045, 0.02],
            [0.052, 0.07],
            [0.04, 0.12],
            [0, 0.135],
          ],
          12,
        );
        d.use('emissive', [1, 0.8, 0.5], 0, 0.6);
        turned(
          d,
          0,
          h,
          0,
          [
            [0.0535, 0.055],
            [0.0535, 0.08],
          ],
          12,
        );
      }
      glaze(d, [0.94, 0.93, 0.9]);
      band(d, [0, room.height - 0.16, 0], [0, 0, 1], [1, 0, 0], 0.27, 0.05, 0.05, 30);
      brass(d);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        rod(
          d,
          [0, room.height - 0.16, 0],
          [Math.cos(a) * 0.24, room.height - 0.16, Math.sin(a) * 0.24],
          0.007,
          5,
        );
        rod(
          d,
          [Math.cos(a) * 0.25, room.height - 0.14, Math.sin(a) * 0.25],
          [Math.cos(a) * 0.25, room.height, Math.sin(a) * 0.25],
          0.003,
          3,
        );
      }
      // Boats with sails, on their way
      for (const [a, q, turn, tint] of [
        [0.5, 0.56, 1.2, ROSE],
        [2.4, 0.68, 3.4, OCHRE],
        [3.9, 0.52, 5.6, CREAM],
        [5.3, 0.7, 0.4, MINT],
      ] as const) {
        const o = d.at(Math.cos(a) * q * r, y, Math.sin(a) * q * r, turn);
        wood(o, 0.5);
        slab(o, 0, -0.004, 0, 0.055, 0.018, 0.018, 0, { bevel: 0.006 });
        rod(o, [0, 0.015, 0], [0, 0.13, 0], 0.003, 4);
        cloth(o, tint);
        for (const s of [1, -1]) {
          face(
            o,
            [
              [0.004, 0.03, s * 0.001],
              [0.052, 0.03, s * 0.001],
              [0.004, 0.122, s * 0.001],
            ],
            0,
            0,
            s,
          );
          face(
            o,
            [
              [-0.004, 0.03, s * 0.001],
              [-0.044, 0.034, s * 0.001],
              [-0.004, 0.105, s * 0.001],
            ],
            0,
            0,
            s,
          );
        }
        ripple(o, 0, 0, 0, 0.075);
      }
    },
  };
}

/** Bench on which the next ball gets its holes. */
export function holeBench(x: number, z: number, turn: number, half: number): Piece {
  const top = 0.82;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.36, hz: half, top },
    draw(d, rng) {
      glaze(d, [0.62, 0.3, 0.36]);
      for (const b of [-half + 0.08, half - 0.08]) {
        for (const a of [-0.28, 0.28]) slab(d, a, 0, b, 0.03, top - 0.05, 0.03, 0, flat);
        slab(d, 0, 0.16, b, 0.26, 0.2, 0.02, 0, flat);
      }
      slab(d, 0, top - 0.12, 0, 0.3, top - 0.05, half - 0.05, 0, flat);
      d.use('beam', [1.12, 0.96, 0.76], 0.15, 0.4);
      slab(d, 0, top - 0.05, 0, 0.36, top, half, 0, { bevel: 0.01 });
      slab(d, 0, 0.17, 0, 0.27, 0.2, half - 0.08, 0, flat);
      // Two halves: one with holes, one still waiting for them
      const cup = (b: number, tint: Vec3, holes: number): void => {
        const o = d.at(0.02, top, b, 0.3);
        glaze(o, tint);
        const r = 0.2;
        turned(
          o,
          0,
          0,
          0,
          Array.from({ length: 8 }, (_, i) => {
            const a = ((i / 7) * Math.PI) / 2;
            return [Math.cos(a) * r, Math.sin(a) * r] as const;
          }),
          24,
        );
        brass(o);
        o.tube(hoop(0, 0.006, 0, r + 0.004, 28), 0.007, 4);
        matt(o, [0.02, 0.02, 0.05]);
        for (let k = 0; k < holes; k++) {
          const e = Math.asin(0.12 + (k / 90) * 0.86);
          const a = k * 2.39996;
          const at = (p: number, q: number): Vec3 => [
            Math.cos(p) * Math.cos(q) * r * 1.006,
            Math.sin(q) * r * 1.006,
            Math.sin(p) * Math.cos(q) * r * 1.006,
          ];
          const s = 0.024;
          const w = s / Math.cos(e);
          o.quad(at(a + w, e), at(a, e - s), at(a - w, e), at(a, e + s));
        }
      };
      cup(-half + 0.34, [0.13, 0.17, 0.42], 84);
      cup(-half + 0.86, [0.74, 0.76, 0.78], 30);
      // Hand drill, hammer and awl, and a tray with the round bits that fell out
      const o = d.at(0.1, top + 0.03, 0.3, 1.25);
      d.use('iron', [1.2, 1.25, 1.3], 0.15, 0.4);
      rod(o, [-0.13, 0, 0], [0.13, 0, 0], 0.01, 6);
      rod(o, [0.13, 0, 0], [0.2, 0, 0], 0.004, 5);
      wood(o, 0.3);
      rod(o, [-0.22, 0, 0], [-0.13, 0, 0], 0.022, 8);
      glaze(o, ROSE);
      o.tube(hoop(0, 0, 0.03, 0.052, 18, [1, 0, 0], [0, 1, 0]), 0.008, 5);
      wood(o, 0.5);
      rod(o, [0.0, 0.05, 0.04], [0.0, 0.05, 0.1], 0.013, 6);
      glaze(d, OCHRE);
      turned(
        d,
        0.16,
        top,
        half - 0.62,
        [
          [0.08, 0],
          [0.09, 0.03],
          [0.084, 0.03],
          [0.074, 0.01],
          [0, 0.01],
        ],
        16,
      );
      matt(d, [0.8, 0.82, 0.84]);
      for (let k = 0; k < 26; k++) {
        const a = k * 2.4;
        const q = 0.068 * Math.sqrt(k / 26);
        lie(
          d,
          0.16 + Math.cos(a) * q,
          top + 0.014 + (k % 3) * 0.002,
          half - 0.62 + Math.sin(a) * q,
          0.006,
          0.006,
          k,
        );
      }
      for (const [k, tint] of ([ROSE, [0.24, 0.24, 0.66], OCHRE, MINT, CREAM] as Vec3[]).entries())
        paintPot(d, -0.22 + (k % 2) * 0.13, top, half - 0.16 - k * 0.11, tint);
      // Tins with stars in them. A candle inside makes a small sky.
      for (let k = 0; k < 5; k++) {
        const b = -half + 0.3 + k * 0.36;
        const own = d.at(0.02, 0.2, b, k * 1.3);
        glaze(own, [ROSE, MINT, OCHRE, [0.7, 0.72, 0.74] as Vec3, PLUM][k]!);
        turned(
          own,
          0,
          0,
          0,
          [
            [0.09, 0],
            [0.09, 0.2],
            [0.082, 0.2],
            [0.082, 0.1],
          ],
          16,
        );
        d.use('emissive', [1, 0.7, 0.34], 0, 0.6);
        for (let i = 0; i < 18; i++) {
          const a = i * 1.07;
          const h = 0.04 + rng.range(0, 0.13);
          const [c, s] = [Math.cos(a), Math.sin(a)];
          const at = (u: number, v: number): Vec3 => [
            c * 0.0915 - s * u,
            h + v,
            s * 0.0915 + c * u,
          ];
          face(own, [at(-0.008, 0), at(0, -0.008), at(0.008, 0), at(0, 0.008)], c, 0, s);
        }
      }
    },
  };
}

/** Switch for all the lamps of the quarter. Every evening at eight it goes down for ten minutes. */
export function nightSwitch(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d) {
      wood(d, 0.4);
      slab(d, 0.015, -0.26, 0, 0.015, 0.26, 0.17, 0, { bevel: 0.008 });
      glaze(d, [0.93, 0.91, 0.86]);
      slab(d, 0.045, -0.2, 0, 0.018, 0.12, 0.11, 0, { bevel: 0.01 });
      brass(d);
      for (const s of [-1, 1]) slab(d, 0.07, -0.13, s * 0.05, 0.012, 0.05, 0.012, 0, flat);
      rod(d, [0.075, -0.1, -0.06], [0.075, -0.1, 0.06], 0.014, 7);
      glaze(d, ROSE);
      for (const s of [-1, 1]) rod(d, [0.075, -0.1, s * 0.035], [0.2, 0.1, s * 0.035], 0.009, 6);
      rod(d, [0.205, 0.105, -0.075], [0.205, 0.105, 0.075], 0.02, 9);
      // Moon and lamp: what is on when
      const b: Board = { o: [0.031, 0.19, 0], right: [0, 0, -1], up: [0, 1, 0] };
      matt(d, CREAM);
      strokes(
        d,
        b,
        [
          bow(-0.07, 0, 0.035, 0.9, TAU - 0.9, 14),
          bow(-0.05, 0, 0.028, 1.25, TAU - 1.25, 12),
          bow(0.075, 0.01, 0.026, -0.9, Math.PI + 0.9, 12),
          [
            [0.06, -0.012],
            [0.062, -0.035],
            [0.088, -0.035],
            [0.09, -0.012],
          ],
        ],
        0.004,
      );
    },
  };
}

/** Sheets by the youngest visitors: rockets, moons, and one that is only jam. */
export function starDrawings(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      const pictures: readonly (() => Vec2[][])[] = [
        () => [bow(0, 0, 0.09, 0, TAU, 18), bow(0, 0, 0.15, 0, TAU, 22, 0.3)],
        () => [
          [
            [-0.05, -0.11],
            [-0.05, 0.05],
            [0, 0.13],
            [0.05, 0.05],
            [0.05, -0.11],
            [-0.05, -0.11],
          ],
          [
            [-0.05, -0.04],
            [-0.1, -0.12],
            [-0.05, -0.1],
          ],
          [
            [0.05, -0.04],
            [0.1, -0.12],
            [0.05, -0.1],
          ],
          bow(0, 0.03, 0.022, 0, TAU, 10),
        ],
        () => [
          bow(0, 0, 0.11, 0.9, TAU - 0.9, 16),
          bow(0.075, 0, 0.09, 1.3, TAU - 1.3, 14),
          [
            [0.05, 0.02],
            [0.1, 0.02],
          ],
        ],
        () =>
          Array.from({ length: 5 }, (_, k): Vec2[] => [
            [0, 0],
            [Math.cos(k * 1.257 + 0.3) * 0.13, Math.sin(k * 1.257 + 0.3) * 0.13],
          ]),
        () => [
          bow(-0.03, 0.05, 0.03, 0, TAU, 10),
          [
            [-0.03, 0.02],
            [-0.03, -0.06],
            [-0.06, -0.13],
          ],
          [
            [-0.03, -0.06],
            [0.01, -0.13],
          ],
          [
            [-0.09, 0],
            [-0.03, -0.01],
            [0.05, 0.06],
          ],
          bow(0.09, 0.09, 0.03, 0, TAU, 8),
        ],
        () => [
          bow(0, 0, 0.05, 0, TAU, 12),
          ...Array.from({ length: 9 }, (_, k): Vec2[] => {
            const a = (k / 9) * TAU;
            return [
              [Math.cos(a) * 0.07, Math.sin(a) * 0.07],
              [Math.cos(a) * 0.12, Math.sin(a) * 0.12],
            ];
          }),
        ],
      ];
      const papers: readonly Vec3[] = [
        CREAM,
        [0.14, 0.13, 0.36],
        [0.86, 0.72, 0.46],
        [0.16, 0.12, 0.3],
        CREAM,
        [0.7, 0.8, 0.82],
      ];
      pictures.forEach((lines, k) => {
        const u = -0.8 + (k % 3) * 0.8 * 0.72 + rng.range(-0.03, 0.03) + 0.2;
        const v = 0.24 - Math.floor(k / 3) * 0.5 + rng.range(-0.03, 0.03);
        const lean = rng.range(-0.09, 0.09);
        const [c, s] = [Math.cos(lean), Math.sin(lean)];
        const b: Board = { o: [0.008, v, -u], right: [0, s, -c], up: [0, c, s] };
        const at = (e: number, f: number): Vec3 => [0.007, v + s * e + c * f, -u - c * e + s * f];
        matt(d, papers[k]!);
        face(d, [at(-0.17, -0.2), at(0.17, -0.2), at(0.17, 0.2), at(-0.17, 0.2)], 1, 0, 0);
        const dark = papers[k]![0] < 0.3;
        matt(d, dark ? [1.4, 1.1, 0.5] : k % 2 ? ROSE : [0.24, 0.24, 0.62]);
        strokes(d, b, lines(), 0.0065);
        matt(d, dark ? [1.4, 1.35, 1.2] : OCHRE);
        for (let i = 0; i < 7; i++)
          starOn(d, b, rng.range(-0.15, 0.15), rng.range(-0.18, 0.18), 0.011, 2);
        glaze(d, ROSE);
        const [px, py, pz] = at(0, 0.185);
        orb(d, px + 0.006, py, pz, 0.011, { sides: 7, rows: 4 });
      });
    },
  };
}
