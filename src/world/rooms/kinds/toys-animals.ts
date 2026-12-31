import { orb } from '../../street/craft.ts';
import { curve } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { CREAM, matt, mix, shade, SUN } from './home-things.ts';
import { loft } from './study-animals.ts';
import { posed, UP } from './workshop-things.ts';

/** Animals of painted wood. */

const X: Vec3 = [1, 0, 0];

const button = (d: Draft, x: number, y: number, z: number, r: number): void => {
  matt(d, [0.03, 0.03, 0.035]);
  orb(d, x, y, z, r, { sides: 5, rows: 3 });
};

/** Animal of wood that stands on four legs. Its paint makes the difference. */
export interface Creature {
  tint: Vec3;
  belly?: Vec3;
  /** Lengths of neck, snout, ears and tail. */
  neck: number;
  snout: number;
  ears: number;
  tail: number;
  stout?: number;
  spots?: Vec3;
  trunk?: boolean;
  horns?: boolean;
}

export const CREATURES = {
  bear: { tint: [0.42, 0.24, 0.12], neck: 0.02, snout: 0.05, ears: 0.022, tail: 0.02, stout: 1.15 },
  fox: { tint: [0.82, 0.34, 0.1], belly: CREAM, neck: 0.03, snout: 0.075, ears: 0.045, tail: 0.14 },
  rabbit: { tint: [0.72, 0.66, 0.58], neck: 0.02, snout: 0.04, ears: 0.1, tail: 0.02, stout: 0.95 },
  elephant: {
    tint: [0.44, 0.52, 0.6],
    neck: 0.02,
    snout: 0.05,
    ears: 0.06,
    tail: 0.07,
    stout: 1.35,
    trunk: true,
  },
  giraffe: {
    tint: SUN,
    neck: 0.19,
    snout: 0.06,
    ears: 0.03,
    tail: 0.08,
    spots: [0.5, 0.22, 0.08],
    horns: true,
  },
  cow: {
    tint: [0.93, 0.9, 0.84],
    neck: 0.03,
    snout: 0.06,
    ears: 0.035,
    tail: 0.09,
    stout: 1.2,
    spots: [0.14, 0.11, 0.1],
    horns: true,
  },
  pig: { tint: [0.9, 0.56, 0.5], neck: 0.01, snout: 0.055, ears: 0.03, tail: 0.03, stout: 1.2 },
  wolf: {
    tint: [0.32, 0.36, 0.42],
    belly: [0.6, 0.62, 0.62],
    neck: 0.04,
    snout: 0.08,
    ears: 0.04,
    tail: 0.12,
  },
} as const satisfies Record<string, Creature>;
export type CreatureName = keyof typeof CREATURES;

/** It stands on y = 0. When it is asleep, its eyes are closed. */
export function creature(d: Draft, name: CreatureName, size = 1, asleep = false): void {
  const {
    tint,
    neck,
    snout,
    ears,
    tail,
    belly = tint,
    stout = 1,
    spots,
    trunk,
    horns,
  }: Creature = CREATURES[name];
  posed(
    d,
    [0, 0, 0],
    X,
    UP,
    (own) => {
      const r = 0.052 * stout;
      const paint = (up: number, t: number): Vec3 => {
        if (spots && Math.sin(t * 23 + up * 5) * Math.cos(up * 7 + t * 9) > 0.42) return spots;
        return up < -0.45 ? belly : tint;
      };
      const [hx, hy] = [0.13 + neck * 0.25, 0.175 + neck + r * 0.4];
      loft(
        own,
        {
          line: [
            [-0.12, 0.14],
            [-0.07, 0.145],
            [0.05, 0.145],
            [0.1, 0.16],
            [hx - 0.01, hy - 0.02],
          ],
          high: [r * 0.5, r, r * 1.02, r * 0.75, r * 0.62],
          wide: [r * 0.5, r * 0.88, r * 0.88, r * 0.62, r * 0.5],
          sides: 8,
          rows: 10,
        },
        paint,
      );
      loft(
        own,
        {
          line: [
            [hx - 0.045, hy],
            [hx, hy + 0.008],
            [hx + 0.03, hy - 0.004],
            [hx + 0.03 + snout, hy - 0.02],
          ],
          high: [0.014, 0.044 * stout ** 0.5, 0.036, 0.016],
          wide: [0.014, 0.04 * stout ** 0.5, 0.032, 0.015],
          sides: 8,
          rows: 6,
        },
        (_, t) => (t > 0.74 ? mix(tint, CREAM, 0.45) : tint),
      );
      matt(own, shade(tint, 0.9));
      for (const a of [-0.08, 0.065])
        for (const s of [-1, 1])
          own.tube(
            [
              [a, 0.13, s * r * 0.6],
              [a + 0.004, 0.0, s * r * 0.72],
            ],
            0.0145 * stout ** 0.5,
            5,
          );
      own.tube(
        [
          [-0.115, 0.15, 0],
          [-0.13 - tail * 0.5, 0.16 + tail * 0.15, 0],
          [-0.13 - tail, 0.13 + tail * (name === 'fox' ? 0.5 : -0.4), 0],
        ],
        (t) => (name === 'fox' ? 0.02 * Math.sin(0.5 + t * 2.4) : 0.008),
        5,
      );
      for (const s of [-1, 1]) {
        if (asleep) {
          matt(own, [0.03, 0.03, 0.035]);
          own.tube(
            [-1, 0, 1].map((q): Vec3 => [
              hx + 0.027 + q * 0.009,
              hy + 0.014 + 0.004 * q * q,
              s * (0.0345 * stout ** 0.5 - 0.001 * q * q),
            ]),
            0.0024,
            4,
          );
        } else button(own, hx + 0.028, hy + 0.017, s * 0.03, 0.0062);
        matt(own, shade(tint, 0.82));
        if (trunk) {
          orb(own, hx - 0.03, hy + 0.0, s * 0.058, 0.045, { sides: 7, rows: 4, tall: 1.2 });
          continue;
        }
        const round = name === 'bear' || name === 'pig';
        if (round) orb(own, hx - 0.012, hy + 0.046, s * 0.028, ears * 0.9, { sides: 6, rows: 4 });
        else
          own.tube(
            [
              [hx - 0.012, hy + 0.03, s * 0.022],
              [hx - 0.018, hy + 0.03 + ears * 0.55, s * 0.028],
              [hx - 0.026, hy + 0.035 + ears, s * 0.03],
            ],
            (t) => 0.0145 * (1 - t * 0.85) + 0.004 * Math.sin(t * 3),
            4,
          );
        if (horns) {
          matt(own, CREAM);
          own.tube(
            [
              [hx + 0.006, hy + 0.036, s * 0.014],
              [hx + 0.01, hy + 0.066, s * 0.02],
            ],
            0.0055,
            4,
          );
        }
      }
      if (trunk) {
        matt(own, tint);
        own.tube(
          curve(
            [
              [hx + 0.05, hy - 0.01, 0],
              [hx + 0.095, hy - 0.05, 0],
              [hx + 0.1, hy - 0.11, 0],
              [hx + 0.14, hy - 0.125, 0],
            ],
            6,
          ),
          (t) => 0.021 * (1.05 - t * 0.6),
          6,
        );
      } else button(own, hx + 0.033 + snout, hy - 0.014, 0, 0.0085);
    },
    size,
  );
}
