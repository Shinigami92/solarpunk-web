import { orb, rod } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { cloth, CORAL, matt, shade, SUN, TEAL } from './home-things.ts';
import { flap, loft } from './study-animals.ts';
import { RED } from './toys-things.ts';

/** A horse that rocks, with a saddle for grown-ups. */

const COAT: Vec3 = [1.05, 1.1, 1.1];

/** Rocking horse, large enough for everybody who only wants to try whether it still works. */
export function rockingHorse(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.72, hz: 0.27, top: 1.12 },
    draw(d) {
      const runner = (s: number): Vec3[] =>
        Array.from({ length: 15 }, (_, k): Vec3 => {
          const t = k / 14;
          const a = (t - 0.5) * 1.5;
          return [Math.sin(a) * 1.22, 0.035 + (1 - Math.cos(a)) * 1.22, s * 0.25];
        });
      for (const s of [-1, 1]) {
        matt(d, RED);
        d.tube(runner(s), 0.034, 6);
        matt(d, COAT);
        // Legs that stretch to the runners
        d.tube(
          curve(
            [
              [0.36, 0.78, s * 0.11],
              [0.52, 0.52, s * 0.17],
              [0.62, 0.21, s * 0.245],
            ],
            6,
          ),
          (t) => 0.075 - 0.04 * t,
          8,
        );
        d.tube(
          curve(
            [
              [-0.36, 0.78, s * 0.12],
              [-0.5, 0.52, s * 0.18],
              [-0.64, 0.23, s * 0.245],
            ],
            6,
          ),
          (t) => 0.085 - 0.048 * t,
          8,
        );
        matt(d, [0.2, 0.13, 0.09]);
        for (const a of [0.63, -0.65]) orb(d, a, 0.21, s * 0.245, 0.05, { sides: 8, rows: 5 });
      }
      wood(d, 0.4);
      for (const [a, y] of [
        [-0.42, 0.13],
        [0, 0.05],
        [0.42, 0.13],
      ] as const)
        rod(d, [a, y, -0.27], [a, y, 0.27], 0.022, 7);
      loft(
        d,
        {
          line: [
            [-0.56, 0.86],
            [-0.42, 0.88],
            [0, 0.83],
            [0.34, 0.88],
            [0.5, 1.06],
            [0.6, 1.28],
            [0.68, 1.4],
            [0.82, 1.36],
            [0.94, 1.26],
          ],
          high: [0.09, 0.185, 0.18, 0.19, 0.165, 0.115, 0.11, 0.085, 0.055],
          wide: [0.09, 0.165, 0.17, 0.16, 0.115, 0.082, 0.078, 0.062, 0.05],
          sides: 16,
          rows: 26,
        },
        (up, t) => {
          if (t > 0.95) return [0.8, 0.6, 0.54];
          const spot = Math.sin(t * 38) * Math.sin(up * 6 + t * 13);
          return t < 0.62 && spot > 0.45 ? [0.7, 0.72, 0.72] : COAT;
        },
      );
      for (const s of [-1, 1]) {
        matt(d, COAT);
        d.tube(
          [
            [0.655, 1.47, s * 0.045],
            [0.65, 1.55, s * 0.06],
            [0.665, 1.615, s * 0.055],
          ],
          (t) => 0.028 * (1.15 - t),
          6,
        );
        d.use('ceramic', [0.03, 0.025, 0.025], 0, 0.3);
        orb(d, 0.765, 1.43, s * 0.068, 0.018, { sides: 8, rows: 5 });
        matt(d, [0.3, 0.16, 0.12]);
        orb(d, 0.945, 1.28, s * 0.032, 0.009, { sides: 5, rows: 3 });
      }
      // Mane and tail of red wool
      cloth(d, CORAL);
      for (let k = 0; k < 15; k++) {
        const t = k / 14;
        const root: Vec3 = [0.36 + 0.34 * t - 0.04, 1.08 + 0.42 * t, 0];
        const s = k % 2 ? 1 : -1;
        d.tube(
          curve(
            [
              root,
              [root[0] - 0.05, root[1] + 0.02, s * 0.07],
              [root[0] - 0.05, root[1] - 0.12, s * 0.135],
              [root[0] - 0.02, root[1] - 0.2, s * 0.13],
            ],
            6,
          ),
          (q) => 0.03 * (1.1 - q * 0.7),
          5,
        );
      }
      for (let k = 0; k < 6; k++) {
        const s = (k - 2.5) * 0.02;
        d.tube(
          curve(
            [
              [-0.56, 0.93, s * 0.5],
              [-0.72, 0.98, s],
              [-0.82, 0.8, s * 1.8],
              [-0.8, 0.5 + 0.03 * (k % 3), s * 2.4],
            ],
            8,
          ),
          (q) => 0.03 * (1.15 - q),
          5,
        );
      }
      saddle(d);
    },
  };
}

/** Real leather, wide, with stirrups that hang low: a saddle for grown-ups. */
function saddle(d: Draft): void {
  const leather: Vec3 = [0.42, 0.17, 0.07];
  cloth(d, TEAL);
  const over = (a0: number, a1: number, low: number, r: number): void => {
    const n = 12;
    const at = (k: number, a: number): Vec3 => {
      const t = -low + (k / n) * low * 2;
      const drop = Math.max(0, Math.abs(t) - 1.2);
      const q = Math.sign(t) * Math.min(Math.abs(t), 1.2);
      return [a, 0.835 + Math.cos(q) * r - drop * 0.2, Math.sin(q) * r * 0.95];
    };
    for (let k = 0; k < n; k++) {
      const m = -low + ((k + 0.5) / n) * low * 2;
      face(
        d,
        [at(k, a0), at(k + 1, a0), at(k + 1, a1), at(k, a1)],
        0,
        Math.cos(Math.min(1.5, Math.abs(m))) + 0.05,
        Math.sin(m),
      );
    }
  };
  over(-0.33, 0.2, 1.75, 0.198);
  matt(d, SUN);
  over(-0.35, -0.33, 1.76, 0.2);
  over(0.2, 0.22, 1.76, 0.2);
  d.use('fabric', leather, 0.1, 0.6);
  over(-0.24, 0.13, 1.6, 0.212);
  // The seat: low in the middle, high at both ends
  loft(
    d,
    {
      line: [
        [-0.32, 1.13],
        [-0.24, 1.075],
        [-0.06, 1.05],
        [0.08, 1.075],
        [0.15, 1.14],
      ],
      high: [0.03, 0.045, 0.035, 0.04, 0.03],
      wide: [0.14, 0.2, 0.17, 0.12, 0.05],
      sides: 14,
      rows: 12,
    },
    () => shade(leather, 1.15),
  );
  brass(d);
  orb(d, 0.155, 1.18, 0, 0.034, { sides: 9, rows: 6 });
  for (const s of [-1, 1]) {
    d.use('plaster', shade(leather, 0.8), 0.1, 0.4);
    d.tube(
      [
        [-0.03, 0.92, s * 0.215],
        [-0.02, 0.5, s * 0.25],
      ],
      0.012,
      4,
    );
    brass(d);
    d.tube(
      [
        [-0.02, 0.51, s * 0.25],
        [0.03, 0.4, s * 0.25],
        [0.03, 0.36, s * 0.25],
        [-0.07, 0.36, s * 0.25],
        [-0.07, 0.4, s * 0.25],
        [-0.02, 0.51, s * 0.25],
      ],
      0.01,
      5,
    );
    // Reins
    d.use('plaster', RED, 0.1, 0.4);
    d.tube(
      curve(
        [
          [0.86, 1.31, s * 0.068],
          [0.62, 1.2, s * 0.12],
          [0.36, 1.18, s * 0.09],
          [0.17, 1.14, s * 0.02],
        ],
        9,
      ),
      0.009,
      4,
    );
    flap(d, [0.72, 1.5, s * 0.03], [0.76, 1.5, s * 0.075], [0.74, 1.42, s * 0.085]);
  }
}
