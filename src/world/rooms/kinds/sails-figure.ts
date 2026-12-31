import { orb, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { cloth, CREAM, matt, mix, panel, plate, shade, turned } from './home-things.ts';
import { AMBER, SEA } from './sails-things.ts';
import { FOAM, PORT } from './sails-ship.ts';
import { loft } from './study-animals.ts';
import { starOf } from './theatre-flat.ts';
import { samovar, teapot } from './workshop-machines.ts';
import { cut, mug, posed } from './workshop-things.ts';

/** A figurehead without a ship. She leans out of the wall and guards the coffee. */

const SKIN: Vec3 = [0.78, 0.52, 0.36];
const HAIR: Vec3 = [0.6, 0.2, 0.08];
const GOWN: Vec3 = [0.12, 0.42, 0.46];
const GOLD: Vec3 = [0.92, 0.64, 0.2];

/** She looks along x. Her feet end in a scroll at the wall, at the height of 0.98. */
export function figurehead(d: Draft): void {
  // Her gown grows out of a scroll and gets narrow at the waist.
  loft(
    d,
    {
      line: [
        [0.05, 0.92],
        [0.13, 1.0],
        [0.24, 1.17],
        [0.36, 1.4],
        [0.46, 1.6],
        [0.56, 1.77],
        [0.63, 1.89],
        [0.655, 1.95],
      ],
      high: [0.03, 0.12, 0.17, 0.135, 0.1, 0.122, 0.085, 0.04],
      wide: [0.04, 0.17, 0.215, 0.16, 0.118, 0.165, 0.175, 0.055],
      sides: 16,
      rows: 26,
    },
    (up, t) => {
      if (t > 0.9) return SKIN;
      if (t > 0.86 || (t > 0.52 && t < 0.56)) return GOLD;
      if (t > 0.56) return PORT;
      // Folds, and a hem of waves
      const fold = 0.86 + 0.2 * Math.sin(up * 9 + t * 4);
      if (t < 0.16) return Math.sin(up * 7) > 0 ? FOAM : [0.42, 0.68, 0.7];
      return shade(GOWN, fold);
    },
  );
  // Waves of carved wood around the foot
  for (const s of [-1, 1]) {
    matt(d, FOAM);
    d.tube(
      Array.from({ length: 16 }, (_, k): Vec3 => {
        const t = k / 15;
        const a = 1.2 + t * 7;
        const r = 0.13 * (1 - t * 0.82);
        return [0.19 + Math.cos(a) * r, 1.0 + Math.sin(a) * r, s * (0.15 + 0.05 * (1 - t))];
      }),
      (t) => 0.026 * (1.05 - t * 0.6),
      6,
    );
    matt(d, shade(GOWN, 0.8));
    d.tube(
      curve(
        [
          [0.02, 0.98, s * 0.2],
          [0.1, 1.22, s * 0.21],
          [0.22, 1.42, s * 0.16],
          [0.36, 1.54, s * 0.12],
        ],
        10,
      ),
      (t) => 0.035 * (1.1 - t),
      6,
    );
  }

  const [hx, hy] = [0.715, 2.06];
  matt(d, SKIN);
  d.tube(
    [
      [0.63, 1.9, 0],
      [0.675, 1.97, 0],
      [0.705, 2.04, 0],
    ],
    (t) => 0.05 - 0.008 * t,
    10,
  );
  // The head, with a chin and a nose
  posed(d, [hx, hy, 0], [0.995, -0.1, 0], [0.1, 0.995, 0], (own) => {
    matt(own, SKIN);
    orb(own, 0, 0.02, 0, 0.098, {
      tall: 1.28,
      sides: 14,
      rows: 10,
      shape: (t) => (t < 0.45 ? 0.8 + 0.2 * (t / 0.45) : 1),
    });
    own.tube(
      [
        [0.088, 0.045, 0],
        [0.108, 0.005, 0],
        [0.09, -0.005, 0],
      ],
      (t) => 0.009 + 0.006 * Math.sin(t * 3),
      6,
    );
    matt(own, mix(SKIN, PORT, 0.35));
    for (const s of [-1, 1]) orb(own, 0.068, -0.015, s * 0.047, 0.024, { sides: 8, rows: 5 });
    matt(own, PORT);
    own.tube(
      [
        [0.076, -0.05, -0.026],
        [0.09, -0.056, -0.01],
        [0.09, -0.056, 0.01],
        [0.076, -0.05, 0.026],
      ],
      (t) => 0.004 + 0.005 * Math.sin(t * Math.PI),
      5,
    );
    for (const s of [-1, 1]) {
      matt(own, [0.97, 0.96, 0.9]);
      orb(own, 0.081, 0.04, s * 0.035, 0.0135, { sides: 8, rows: 5, tall: 0.75 });
      matt(own, [0.08, 0.26, 0.34]);
      orb(own, 0.0905, 0.04, s * 0.0355, 0.0075, { sides: 6, rows: 4 });
      matt(own, shade(HAIR, 0.7));
      own.tube(
        [
          [0.09, 0.063, s * 0.018],
          [0.09, 0.071, s * 0.036],
          [0.076, 0.064, s * 0.056],
        ],
        0.0042,
        4,
      );
    }
    matt(own, HAIR);
    orb(own, -0.022, 0.05, 0, 0.108, { tall: 1.12, sides: 14, rows: 8 });
    // Crown with a star, a little worn by the salt
    brass(own);
    own.tube(
      Array.from({ length: 13 }, (_, k): Vec3 => {
        const a = (k / 12) * TAU;
        return [-0.008 + Math.cos(a) * 0.098, 0.108 + 0.012 * Math.cos(a), Math.sin(a) * 0.098];
      }),
      0.0095,
      5,
    );
    cut(
      own,
      { o: [0.084, 0.142, 0], right: [0, 0, -1], up: [0, 1, 0] },
      starOf(0, 0, 0.044),
      0.01,
      { back: true },
    );
  });
  // The wind of many years has blown her hair back to the wall.
  for (let k = 0; k < 9; k++) {
    const s = (k - 4) / 4;
    const wave = (t: number): number => 0.022 * Math.sin(t * 9 + k * 1.3);
    matt(d, shade(HAIR, 0.84 + 0.1 * (k % 4)));
    d.tube(
      Array.from({ length: 11 }, (_, j): Vec3 => {
        const t = j / 10;
        return [
          hx - 0.03 - 0.07 * (1 - Math.abs(s)) - t * 0.44,
          hy + 0.1 - 0.09 * Math.abs(s) - 0.06 * t - 0.3 * t * t + wave(t),
          s * (0.085 + 0.13 * t) + wave(t + 0.4) * 0.7,
        ];
      }),
      (t) => 0.031 * (1 - t) ** 0.6 * (0.7 + 1.1 * Math.min(1, t * 4)) * (t > 0.95 ? 0.2 : 1),
      6,
    );
  }

  // One hand on her heart, the other above the pot
  const arm = (line: readonly Vec3[], thumb: Vec3): void => {
    const points = curve(line, 10);
    const n = 8;
    const width = (t: number): number =>
      (t < 0.45 ? 0.05 - 0.008 * t : 0.044 - 0.024 * t) * (t > 0.93 ? 1.1 : 1);
    matt(d, SKIN);
    d.tube(points, width, n);
    matt(d, PORT);
    d.tube(points.slice(0, 5), (t) => 0.063 - 0.004 * t, n);
    matt(d, GOLD);
    const cuff = points[4]!;
    orb(d, ...cuff, 0.062, { sides: 9, rows: 5, tall: 0.8 });
    const hand = points.at(-1)!;
    matt(d, SKIN);
    orb(d, ...hand, 0.031, { sides: 8, rows: 5, tall: 0.8 });
    for (let f = 0; f < 4; f++) {
      const w = (f - 1.5) * 0.013;
      d.tube(
        [
          [hand[0], hand[1], hand[2] + w],
          [hand[0] + thumb[0] * 0.55, hand[1] + thumb[1] * 0.4, hand[2] + w * 1.2 + thumb[2] * 0.5],
          [hand[0] + thumb[0], hand[1] + thumb[1], hand[2] + w * 1.3 + thumb[2]],
        ],
        (t) => 0.0085 * (1.1 - t * 0.6),
        5,
      );
    }
  };
  arm(
    [
      [0.6, 1.84, 0.15],
      [0.7, 1.68, 0.21],
      [0.76, 1.58, 0.13],
      [0.735, 1.68, 0.03],
    ],
    [0, 0.03, -0.055],
  );
  arm(
    [
      [0.6, 1.84, -0.15],
      [0.68, 1.65, -0.22],
      [0.78, 1.48, -0.22],
      [0.87, 1.37, -0.18],
    ],
    [0.06, -0.035, 0.01],
  );
}

/** Sideboard with everything that a crew needs in the morning. It is as wide as two ribs are apart. */
export function coffee(x: number, z: number, half: number): Piece {
  const [hx, top] = [0.27, 0.9];
  return {
    x,
    z,
    large: true,
    solid: { hx, hz: half, top },
    more: [{ x: 0.12, z: 0, hx: 0.26, hz: 0.2, bottom: 1.05, top: 2.3 }],
    glow: { x: 0.85, y: 2.35, power: 1.6 },
    steam: { x: 0.18, y: 1.22, z: -0.36, over: 0.03, wide: 0.1, tall: 0.42 },
    draw(d, rng) {
      figurehead(d.at(-hx, 0, 0, 0));
      matt(d, [0.16, 0.34, 0.4]);
      slab(d, -0.01, 0.07, 0, hx - 0.03, top - 0.04, half - 0.02, 0, { bevel: 0.006 });
      wood(d, 0.3);
      slab(d, 0, top - 0.04, 0, hx + 0.02, top, half + 0.02, 0, { bevel: 0.008 });
      slab(d, -0.02, 0, 0, hx - 0.06, 0.07, half - 0.06, 0, { bevel: 0 });
      // Doors that close with a turn of rope
      for (let k = 0; k < 3; k++) {
        const b = (k - 1) * ((half * 2) / 3);
        matt(d, [0.2, 0.42, 0.48]);
        slab(d, hx - 0.035, 0.11, b, 0.012, top - 0.08, half / 3 - 0.03, 0, { bevel: 0.006 });
        d.use('plaster', [0.76, 0.6, 0.4], 0.2, 0.4);
        d.tube(
          Array.from({ length: 9 }, (_, i): Vec3 => [
            hx - 0.015,
            0.55 + Math.sin((i / 8) * TAU) * 0.035,
            b + Math.cos((i / 8) * TAU) * 0.024,
          ]),
          0.007,
          4,
        );
      }
      samovar(d, 0.0, top, 0.42);
      teapot(d, 0.18, top, -0.36, [0.86, 0.3, 0.2], 1.25);
      for (let k = 0; k < 5; k++)
        mug(d, 0.12 + (k % 2) * 0.09, top, 0.12 - k * 0.075, [PORT, FOAM, AMBER, SEA, FOAM][k]!);
      // Beans, biscuits and a spoon
      d.use('ceramic', CREAM, 0.05, 0.3);
      turned(
        d,
        -0.05,
        top,
        -0.62,
        [
          [0.075, 0],
          [0.085, 0.02],
          [0.085, 0.17],
          [0.06, 0.2],
          [0, 0.205],
        ],
        13,
      );
      matt(d, [0.2, 0.09, 0.04]);
      panel(d.at(-0.05, 0, -0.62, 0), 0.0862, top + 0.06, top + 0.13, -0.035, 0.035);
      wood(d, 0.5);
      orb(d, -0.05, top + 0.22, -0.62, 0.02, { sides: 7, rows: 4 });
      plate(d, 0.14, top, -0.6, 0.1, FOAM);
      for (let k = 0; k < 6; k++) {
        matt(d, [0.72, 0.46, 0.22]);
        const a = k * 2.4;
        turned(
          d,
          0.14 + Math.cos(a) * 0.045,
          top + 0.01 + (k > 3 ? 0.012 : 0),
          -0.6 + Math.sin(a) * 0.045,
          [
            [0.028, 0],
            [0.03, 0.006],
            [0, 0.013],
          ],
          8,
        );
      }
      cloth(d, FOAM, true);
      slab(d, 0.05, top, 0.72, 0.09, top + 0.02, 0.07, rng.range(-0.2, 0.2), { bevel: 0.006 });
    },
  };
}
