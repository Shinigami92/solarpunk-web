import { orb } from '../../street/craft.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import { flap, loft, matt } from './study-animals.ts';

import { INK, CREAM, GOLD, RED, painted, HEAD, R, eyes, times } from './theatre-heads.ts';
import type { Puppet, Folk } from './theatre-heads.ts';
import { folk, holdFlower } from './theatre-cast.ts';
import { cloak } from './theatre-puppets.ts';

/** Animals in clothes, the dog, and the moon. */

interface Beast {
  fur: Vec3;
  belly: Vec3;
  robe: Vec3;
  trim: Vec3;
  /** Length of the snout. */
  snout: number;
  ears: 'point' | 'flop' | 'round' | 'horn';
  striped?: boolean;
  holds?: Folk['holds'];
}

/** An animal in clothes that walks on two legs. */
export function beast({ fur, belly, robe, trim, snout, ears, striped, holds }: Beast): Puppet {
  return (d, pose) => {
    folk({
      skin: fur,
      robe,
      trim,
      hair: fur,
      hat: 'none',
      legs: times(robe, 0.55),
      headless: true,
      striped,
      holds,
    })(d, pose);
    const long = R + snout;
    loft(
      d,
      {
        line: [
          [-0.13, HEAD + 0.03],
          [-0.05, HEAD + 0.035],
          [0.05, HEAD + 0.025],
          [long * 0.68, HEAD - 0.03],
          [long, HEAD - 0.04],
        ],
        high: [0.03, 0.135, 0.135, 0.062, 0.026],
        wide: [0.03, 0.135, 0.14, 0.06, 0.03],
        sides: 12,
        rows: 12,
      },
      (up, t) => (up < -0.25 && t > 0.35 ? belly : fur),
    );
    painted(d, INK);
    orb(d, long + 0.004, HEAD - 0.022, 0, 0.024, { sides: 7, rows: 4 });
    eyes(d, HEAD + 0.08, 0.06, 0.112, 0.026);
    // The corners of the mouth point up.
    for (const side of [-1, 1])
      d.tube(
        [
          [long * 0.94, HEAD - 0.062, side * 0.016],
          [long * 0.72, HEAD - 0.07, side * 0.05],
          [long * 0.5, HEAD - 0.045, side * 0.088],
        ],
        0.0055,
        4,
      );
    if (ears === 'point')
      for (const side of [-1, 1])
        for (const [tint, by] of [
          [fur, 1],
          [belly, 0.6],
        ] as const) {
          painted(d, tint);
          const x = by === 1 ? -0.02 : -0.008;
          flap(
            d,
            [x, HEAD + 0.12, side * (0.085 - 0.04 * by)],
            [x, HEAD + 0.12, side * (0.085 + 0.04 * by)],
            [x - 0.02, HEAD + 0.12 + 0.13 * by, side * 0.1],
          );
          if (by === 1) {
            flap(
              d,
              [x, HEAD + 0.12, side * 0.045],
              [x - 0.05, HEAD + 0.11, side * 0.09],
              [x - 0.02, HEAD + 0.25, side * 0.1],
            );
            flap(
              d,
              [x, HEAD + 0.12, side * 0.125],
              [x - 0.05, HEAD + 0.11, side * 0.09],
              [x - 0.02, HEAD + 0.25, side * 0.1],
            );
          }
        }
    else if (ears === 'flop') {
      painted(d, times(fur, 0.6));
      for (const side of [-1, 1])
        loft(
          d,
          {
            line: [
              [-0.02, HEAD + 0.13],
              [-0.01, HEAD + 0.06],
              [0.01, HEAD - 0.06],
            ],
            high: [0.03, 0.05, 0.02],
            wide: [0.014, 0.018, 0.01],
            z: side * 0.145,
            sides: 7,
            rows: 6,
          },
          () => times(fur, 0.6),
        );
    } else if (ears === 'round') {
      painted(d, fur);
      for (const side of [-1, 1])
        orb(d, -0.02, HEAD + 0.145, side * 0.09, 0.045, { sides: 8, rows: 5 });
    } else {
      painted(d, [0.84, 0.76, 0.6]);
      for (const side of [-1, 1])
        d.tube(
          curve(
            [
              [-0.02, HEAD + 0.13, side * 0.05],
              [-0.05, HEAD + 0.23, side * 0.09],
              [-0.12, HEAD + 0.27, side * 0.12],
            ],
            5,
          ),
          (t) => 0.022 * (1 - t) + 0.004,
          6,
        );
      // Beard of a goat
      painted(d, belly);
      for (const s of [-1, 0, 1])
        orb(d, long * 0.75, HEAD - 0.12, s * 0.015, 0.02, { tall: 2, sides: 5, rows: 4 });
    }
    // Tail
    matt(d, fur);
    d.tube(
      curve(
        [
          [-0.08, 0.34, 0],
          [-0.2, 0.3, 0.02],
          [-0.27, 0.4, 0.04],
          [-0.25, 0.52, 0.05],
        ],
        6,
      ),
      (t) => 0.018 + 0.032 * Math.sin(t * 2.6),
      7,
    );
  };
}

export const WOLF_GREY: Vec3 = [0.3, 0.32, 0.36];
const wolfLook: Beast = {
  fur: WOLF_GREY,
  belly: [0.74, 0.74, 0.72],
  robe: [0.66, 0.16, 0.1],
  trim: [0.92, 0.72, 0.3],
  snout: 0.13,
  ears: 'point',
};

export const BEASTS = {
  wolf: beast(wolfLook),
  wolfWithFlower: beast({ ...wolfLook, holds: holdFlower }),
  fox: beast({
    fur: [0.74, 0.27, 0.06],
    belly: CREAM,
    robe: [0.12, 0.34, 0.3],
    trim: CREAM,
    snout: 0.1,
    ears: 'point',
  }),
  goat: beast({
    fur: [0.86, 0.82, 0.72],
    belly: [0.66, 0.6, 0.5],
    robe: [0.3, 0.5, 0.6],
    trim: GOLD,
    snout: 0.1,
    ears: 'horn',
    striped: true,
  }),
  bear: beast({
    fur: [0.36, 0.2, 0.1],
    belly: [0.66, 0.46, 0.28],
    robe: [0.8, 0.56, 0.14],
    trim: [0.16, 0.3, 0.5],
    snout: 0.06,
    ears: 'round',
  }),
} as const satisfies Record<string, Puppet>;

/** The dog that everybody may hold who has to cry. */
export const dog: Puppet = (d) => {
  const fur: Vec3 = [0.76, 0.5, 0.24];
  const patch: Vec3 = [0.36, 0.2, 0.1];
  loft(
    d,
    {
      line: [
        [-0.3, 0.32],
        [-0.2, 0.36],
        [0, 0.35],
        [0.2, 0.37],
        [0.28, 0.44],
      ],
      high: [0.04, 0.115, 0.115, 0.125, 0.06],
      wide: [0.04, 0.11, 0.115, 0.12, 0.06],
      sides: 12,
      rows: 12,
    },
    (up, t) => (up < -0.5 ? CREAM : t > 0.35 && t < 0.62 && up > 0.1 ? patch : fur),
  );
  for (const side of [-1, 1])
    for (const [x, back] of [
      [-0.19, 1],
      [0.18, 0],
    ] as const) {
      matt(d, fur);
      d.tube(
        [
          [x, 0.3, side * 0.075],
          [x - back * 0.03, 0.16, side * 0.085],
          [x, 0.04, side * 0.085],
        ],
        (t) => 0.05 - 0.018 * t,
        7,
      );
      matt(d, CREAM);
      orb(d, x + 0.022, 0.026, side * 0.086, 0.045, { tall: 0.58, sides: 8, rows: 4 });
    }
  const y = 0.6;
  loft(
    d,
    {
      line: [
        [0.16, y - 0.01],
        [0.24, y + 0.02],
        [0.33, y],
        [0.44, y - 0.05],
        [0.5, y - 0.055],
      ],
      high: [0.04, 0.125, 0.12, 0.062, 0.03],
      wide: [0.04, 0.125, 0.12, 0.062, 0.034],
      sides: 12,
      rows: 12,
    },
    (up, t) => (t > 0.6 || up < -0.6 ? CREAM : fur),
  );
  for (const side of [-1, 1])
    loft(
      d,
      {
        line: [
          [0.23, y + 0.1],
          [0.22, y + 0.02],
          [0.24, y - 0.12],
        ],
        high: [0.03, 0.06, 0.025],
        wide: [0.014, 0.02, 0.012],
        z: side * 0.125,
        sides: 8,
        rows: 6,
      },
      () => patch,
    );
  painted(d, INK);
  orb(d, 0.505, y - 0.035, 0, 0.028, { sides: 8, rows: 4 });
  for (const side of [-1, 1])
    d.tube(
      [
        [0.485, y - 0.08, side * 0.014],
        [0.42, y - 0.09, side * 0.048],
        [0.36, y - 0.06, side * 0.085],
      ],
      0.006,
      4,
    );
  eyes(d, y + 0.055, 0.052, 0.4, 0.024);
  painted(d, RED);
  d.tube(
    Array.from({ length: 11 }, (_, k): Vec3 => {
      const a = ((k % 10) / 10) * TAU;
      return [0.24 + Math.cos(a) * 0.035, 0.475 - Math.cos(a) * 0.05, Math.sin(a) * 0.09];
    }),
    0.014,
    5,
  );
  matt(d, fur);
  d.tube(
    curve(
      [
        [-0.28, 0.36, 0],
        [-0.38, 0.45, 0],
        [-0.37, 0.56, 0.02],
        [-0.3, 0.6, 0.03],
      ],
      6,
    ),
    (t) => 0.032 - 0.02 * t,
    7,
  );
};

/** Crescent with a long nose, in a cloak full of stars. */
export const moon: Puppet = (d) => {
  const body: Vec3 = [0.95, 0.86, 0.6];
  const c = 0.72;
  // Both horns are points; between them the shape is as wide as a face.
  const n = 22;
  const edge = (k: number, inner: boolean, x: number, by = 1): Vec3 => {
    const t = k / n;
    const a = 0.62 + t * (TAU - 1.24);
    if (!inner) return [x, c + Math.sin(a) * 0.27 * by, -Math.cos(a) * 0.25 * by + 0.02];
    const e = 0.94 + t * (TAU - 1.88);
    return [x, c + Math.sin(e) * 0.193, -(0.09 + Math.cos(e) * 0.193) + 0.02];
  };
  for (const side of [1, -1]) {
    const x = side * 0.03;
    painted(d, body);
    for (let k = 0; k < n; k++) {
      const [o0, o1] = [edge(k, false, x, 0.96), edge(k + 1, false, x, 0.96)];
      const [i0, i1] = [edge(k, true, x), edge(k + 1, true, x)];
      if (side > 0) d.quad(i0, o0, o1, i1);
      else d.quad(o0, i0, i1, o1);
    }
  }
  for (let k = 0; k < n; k++) {
    d.quad(
      edge(k, false, 0),
      edge(k + 1, false, 0),
      edge(k + 1, false, 0.03, 0.96),
      edge(k, false, 0.03, 0.96),
    );
    d.quad(
      edge(k + 1, false, 0),
      edge(k, false, 0),
      edge(k, false, -0.03, 0.96),
      edge(k + 1, false, -0.03, 0.96),
    );
    d.quad(
      edge(k + 1, true, -0.03),
      edge(k, true, -0.03),
      edge(k, true, 0.03),
      edge(k + 1, true, 0.03),
    );
  }
  painted(d, times(body, 0.92));
  orb(d, 0.035, c - 0.005, 0.03, 0.035, { tall: 0.8, sides: 7, rows: 4 });
  painted(d, INK);
  d.tube(
    [
      [0.04, c + 0.075, 0.135],
      [0.04, c + 0.062, 0.105],
      [0.04, c + 0.075, 0.075],
    ],
    0.006,
    4,
  );
  d.tube(
    [
      [0.04, c - 0.085, 0.09],
      [0.04, c - 0.1, 0.06],
      [0.04, c - 0.085, 0.03],
    ],
    0.006,
    4,
  );
  painted(d, [0.86, 0.4, 0.25]);
  orb(d, 0.032, c - 0.03, 0.14, 0.024, { tall: 1, sides: 7, rows: 3 });
  cloak(d, 0.47, 0.52);
};
