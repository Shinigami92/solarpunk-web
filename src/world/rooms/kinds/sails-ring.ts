import { orb, rod, slab } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { cloth, matt, shade } from './home-things.ts';
import { AMBER, canvas, CANVAS, FLAME, SEA } from './sails-things.ts';
import { sheetOn } from './theatre-flat.ts';
import { paints } from './theatre-work.ts';

/** Work for the wind park that is finished, and work for the children that is not. */

/** Drawing of the turbine and its sails on blue paper. */
export function windPlan(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      wood(d, 0.4);
      for (const h of [-0.62, 0.62]) rod(d, [0.02, h, -0.94], [0.02, h, 0.94], 0.016, 6);
      const p = sheetOn(d, 0.008, 0, 0);
      const pale: Vec3 = [0.78, 0.86, 0.92];
      p.area(
        [0.08, 0.2, 0.38],
        [
          [-0.9, -0.62],
          [0.9, -0.62],
          [0.9, 0.62],
          [-0.9, 0.62],
        ],
      );
      p.line(
        pale,
        [
          [-0.84, -0.56],
          [0.84, -0.56],
          [0.84, 0.56],
          [-0.84, 0.56],
          [-0.84, -0.56],
        ],
        0.003,
      );
      // From the side: mast, rings and blades
      p.line(
        pale,
        [
          [-0.42, -0.5],
          [-0.42, 0.24],
        ],
        0.007,
      );
      for (const [r, v, tint] of [
        [0.36, -0.3, FLAME],
        [0.28, -0.12, AMBER],
        [0.2, 0.06, SEA],
      ] as const) {
        p.line(
          tint,
          Array.from({ length: 19 }, (_, k): Vec2 => [
            -0.42 + Math.cos((k / 18) * TAU) * r,
            v + Math.sin((k / 18) * TAU) * r * 0.2,
          ]),
          0.0045,
        );
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * TAU;
          const [cu, cv] = [-0.42 + Math.cos(a) * r, v + Math.sin(a) * r * 0.2];
          p.line(
            tint,
            [
              [cu, cv],
              [cu + 0.02, cv + 0.11],
              [cu + 0.06, cv + 0.01],
            ],
            0.0025,
          );
        }
      }
      for (let k = 0; k < 3; k++) {
        const a = 0.5 + (k / 3) * TAU;
        p.area(pale, [
          [-0.42, 0.24],
          [
            -0.42 + Math.cos(a) * 0.12 - Math.sin(a) * 0.02,
            0.24 + Math.sin(a) * 0.12 + Math.cos(a) * 0.02,
          ],
          [-0.42 + Math.cos(a) * 0.3, 0.24 + Math.sin(a) * 0.3],
          [
            -0.42 + Math.cos(a) * 0.12 + Math.sin(a) * 0.012,
            0.24 + Math.sin(a) * 0.12 - Math.cos(a) * 0.012,
          ],
        ]);
      }
      // One sail, laid flat, with its panels and the red thread
      const width = (t: number): number => 0.3 * (1 - t ** 1.8) + 0.05;
      const at = (s: number, t: number): Vec2 => [0.28 + s * width(t) - 0.05 * t, -0.46 + t * 0.94];
      const steps = Array.from({ length: 11 }, (_, k) => k / 10);
      p.line(
        pale,
        [...steps.map((t) => at(0, t)), ...steps.toReversed().map((t) => at(1, t)), at(0, 0)],
        0.004,
      );
      for (const t of steps.slice(1, -1)) p.line(pale, [at(0, t), at(1, t)], 0.0018);
      p.line(
        [0.95, 0.2, 0.14],
        steps.map((t) => at(0.4, t)),
        0.004,
      );
      for (let k = 0; k < 5; k++)
        p.line(
          pale,
          [
            [0.68, 0.42 - k * 0.055],
            [0.68 + 0.05 + 0.02 * (k % 3), 0.42 - k * 0.055],
          ],
          0.004,
        );
    },
  };
}

/** Part of the lowest ring of the wind park with its sails, finished and ready for the crane. */
export function ringPart(x: number, z: number, turn: number): Piece {
  const r = 3.4;
  const [from, to] = [-0.5, 0.5];
  const at = (a: number, q = r): Vec3 => [Math.cos(a) * q - r, 0, Math.sin(a) * q];
  const parts = 6;
  return {
    x,
    z,
    turn,
    large: true,
    more: Array.from({ length: 4 }, (_, k) => {
      const a = from + ((k + 0.5) / 4) * (to - from);
      const [px, , pz] = at(a);
      return { x: px, z: pz, turn: a, hx: 0.16, hz: 0.45, top: 1.9 };
    }),
    draw(d) {
      for (const [y, q] of [
        [0.34, 0.03],
        [1.86, 0.022],
      ] as const) {
        d.use('ceramic', y < 1 ? [0.9, 0.92, 0.9] : FLAME, 0.05, 0.3);
        d.tube(
          Array.from({ length: 15 }, (_, k): Vec3 => {
            const [px, , pz] = at(from + (k / 14) * (to - from));
            return [px, y, pz];
          }),
          q,
          7,
        );
      }
      // Feet of wood, as it only stands here until tomorrow
      for (const a of [from + 0.12, 0, to - 0.12]) {
        const own = d.at(...at(a), a);
        wood(own, a + 0.6);
        slab(own, 0, 0, 0, 0.26, 0.06, 0.04, 0, { bevel: 0.005 });
        slab(own, 0, 0.06, 0, 0.04, 0.31, 0.04, 0, { bevel: 0.005 });
      }
      for (let k = 0; k < parts; k++) {
        const [a, b] = [from + (k / parts) * (to - from), from + ((k + 0.9) / parts) * (to - from)];
        // Every sail is a wing: it is fixed at one mast and swings out at the other side.
        canvas(
          d,
          6,
          7,
          (u, v) => {
            const s = 1 - u;
            const q =
              r +
              0.17 * Math.sin(s * Math.PI * 0.9) * (0.5 + 0.5 * Math.sin(v * Math.PI)) +
              0.05 * s;
            const [px, , pz] = at(a + (b - a) * s * (1 - 0.34 * v ** 2.2), q);
            return [px, 0.38 + v * 1.45 - 0.05 * s * s, pz];
          },
          (_, v) => (v > 0.84 || v < 0.1 ? CANVAS : k % 2 ? FLAME : shade(FLAME, 1.12)),
          { wide: 0.5, tall: 1.5 },
        );
        const [mx, , mz] = at(a);
        d.use('ceramic', [0.9, 0.92, 0.9], 0.05, 0.3);
        d.tube(
          [
            [mx, 0.34, mz],
            [mx, 1.88, mz],
          ],
          0.016,
          6,
        );
        matt(d, [0.82, 0.07, 0.06]);
        d.tube(
          Array.from({ length: 12 }, (_, j): Vec3 => {
            const v = j / 11;
            const [px, , pz] = at(
              a + 0.035 + (j % 2) * 0.006,
              r + 0.04 + 0.03 * Math.sin(v * Math.PI),
            );
            return [px, 0.42 + v * 1.36, pz];
          }),
          0.004,
          3,
        );
      }
    },
  };
}

/** Old cloth on the floor that gets a new sun, with the paint beside it. */
export function sunCloth(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    draw(d) {
      const y = 0.012;
      const at = (u: number, v: number): Vec3 => [
        (0.5 - u) * 1.9 * (1 + 0.03 * Math.sin(v * 9)),
        y +
          0.012 * (1 + Math.sin(u * 7 + v * 4)) +
          0.02 * Math.max(0, Math.sin(u * 3 + v * 11)) ** 4,
        (v - 0.5) * 2.3 * (1 + 0.02 * Math.sin(u * 8)),
      ];
      canvas(
        d,
        12,
        14,
        at,
        (u, v) => (Math.hypot(u - 0.5, (v - 0.5) * 1.2) < 0.2 ? AMBER : CANVAS),
        { wide: 1.9, tall: 2.3, back: false },
      );
      const flat = (tint: Vec3, points: readonly Vec2[], h: number): void => {
        matt(d, tint);
        face(
          d,
          points.map(([a, b]): Vec3 => [a, h, b]),
          0,
          1,
          0,
        );
      };
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU;
        const ray = (r: number, w: number): Vec2 => [Math.cos(a + w) * r, Math.sin(a + w) * r];
        // Three rays wait for their paint.
        if (k > 1 && k < 5) continue;
        flat(
          k % 2 ? FLAME : AMBER,
          [ray(0.48, -0.1), ray(k % 2 ? 0.8 : 0.66, 0), ray(0.48, 0.1)],
          y + 0.05,
        );
      }
      flat(
        AMBER,
        Array.from({ length: 24 }, (_, k): Vec2 => [
          Math.cos((k / 24) * TAU) * 0.43,
          Math.sin((k / 24) * TAU) * 0.43,
        ]),
        y + 0.048,
      );
      paints(d, 0.5, 0.012, 0.98, [FLAME, AMBER, CANVAS]);
      wood(d, 0.4);
      rod(d, [0.38, 0.055, 0.62], [0.62, 0.075, 0.78], 0.008, 5);
      cloth(d, FLAME);
      orb(d, 0.37, 0.055, 0.615, 0.016, { sides: 6, rows: 4 });
    },
  };
}
