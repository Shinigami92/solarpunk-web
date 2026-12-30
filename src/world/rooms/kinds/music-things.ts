import type { Random } from '../../random.ts';
import {
  chalk,
  fine,
  iron,
  leather,
  orb,
  plank,
  rod,
  rope,
  rubber,
  slab,
  steel,
  strokes,
} from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU, curve, hoop, lathe, pole } from '../../street/shapes.ts';
import type { Profile } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { CREAM, UP, chip, cut, leaning, onWall, posed, round, shift } from './workshop-things.ts';

/** Everything in the music rooms that is not held under the chin or on the knees. */

const X: Vec3 = [1, 0, 0];
const flat = { bevel: 0 };
export const paint = (d: Draft, tint: Vec3): void => void d.use('ceramic', tint, 0.05, 0.3);
export const turned = (
  d: Draft,
  x: number,
  y: number,
  z: number,
  line: Profile,
  sides: number,
): void =>
  lathe(
    d,
    x,
    z,
    line.map(([r, h]) => [r, y + h] as const),
    sides,
    { plain: true },
  );

/** Two pages with staves. They lean back a little, above the place `o`. */
export function sheets(d: Draft, o: Vec3, lean: number, wide = 0.2): void {
  posed(d, o, ...leaning(lean), (own) => {
    fine(own, () => {
      for (const s of [-1, 1]) {
        own.use('plaster', [0.95, 0.92, 0.82], 0, 0.4);
        const a = s * (wide / 2 + 0.002);
        const board = onWall(0, 0, 0);
        const page: Vec2[] = [
          [a - wide / 2, 0],
          [a + wide / 2, 0],
          [a + wide / 2, wide * 1.4],
          [a - wide / 2, wide * 1.4],
        ];
        cut(own, board, page, 0.002, { back: true });
        chalk(own, [0.08, 0.07, 0.08]);
        const lines: Vec2[][] = [];
        for (let row = 0; row < 5; row++) {
          const y = wide * (0.16 + row * 0.24);
          lines.push([
            [a - wide * 0.42, y],
            [a + wide * 0.42, y],
          ]);
          lines.push([
            [a - wide * 0.42, y + wide * 0.09],
            [a + wide * 0.42, y + wide * 0.09],
          ]);
          for (let k = 0; k < 5; k++) {
            const n = a - wide * 0.36 + k * wide * 0.17;
            const up = wide * 0.03 * ((k * 2 + row) % 4);
            lines.push([
              [n, y + up],
              [n + 0.001, y + up + wide * 0.1],
            ]);
          }
        }
        strokes(own, shift(board, 0, 0, 0.0025), lines, 0.0011);
      }
    });
  });
}

/** Stand for notes, turned to its player at -x. */
export function noteStand(d: Draft, tint: Vec3, tall = 1.08): void {
  iron(d);
  d.tube(
    [
      [0, 0.24, 0],
      [0, tall, 0],
    ],
    0.009,
    6,
  );
  for (const a of [0, TAU / 3, (TAU * 2) / 3])
    d.tube(
      [
        [0, 0.3, 0],
        [Math.cos(a) * 0.24, 0.008, Math.sin(a) * 0.24],
      ],
      0.007,
      4,
    );
  posed(d, [0, tall, 0], [-0.906, 0.4226, 0], [0.4226, 0.906, 0], (own) => {
    paint(own, tint);
    // A desk in the shape of two leaves
    const half = curve(
      [
        [0, -0.03, 0],
        [0.13, -0.035, 0],
        [0.24, 0.03, 0],
        [0.25, 0.17, 0],
        [0.17, 0.28, 0],
        [0, 0.26, 0],
      ],
      9,
    ).map(([a, b]): Vec2 => [a, b]);
    const line: Vec2[] = [
      ...half,
      ...half
        .slice(1, -1)
        .toReversed()
        .map(([a, b]): Vec2 => [-a, b]),
    ];
    cut(own, onWall(-0.01, 0, 0), line, 0.01, { back: true });
    slab(own, 0.012, -0.012, 0, 0.022, -0.004, 0.21, 0, flat);
    sheets(own, [0.004, -0.002, 0], 0, 0.17);
  });
}

/** Drum on a foot, with a skin that ropes hold tight. */
export function djembe(d: Draft, x: number, z: number, size: number, tint: Vec3): void {
  const s = size;
  d.use('beam', [0.85, 0.52, 0.32], 0.15, 0.3);
  turned(
    d,
    x,
    0,
    z,
    [
      [0.13 * s, 0],
      [0.12 * s, 0.04 * s],
      [0.075 * s, 0.22 * s],
      [0.085 * s, 0.3 * s],
      [0.165 * s, 0.44 * s],
      [0.18 * s, 0.6 * s],
    ],
    14,
  );
  d.use('plaster', [0.92, 0.82, 0.64], 0.1, 0.3);
  turned(
    d,
    x,
    0.57 * s,
    z,
    [
      [0.183 * s, 0],
      [0.184 * s, 0.028 * s],
      [0.176 * s, 0.036 * s],
      [0, 0.037 * s],
    ],
    14,
  );
  d.use('fabric', tint, 0.1, 0.05);
  pole(d, hoop(x, 0.56 * s, z, 0.186 * s, 14), 0.009 * s, 4, UP);
  pole(d, hoop(x, 0.4 * s, z, 0.145 * s, 14), 0.008 * s, 4, UP);
  rope(d);
  fine(d, () => {
    const n = 16;
    const zigzag = Array.from({ length: n + 1 }, (_, k): Vec3 => {
      const a = (k / n) * TAU;
      const [r, y] = k % 2 ? [0.147 * s, 0.4 * s] : [0.188 * s, 0.56 * s];
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    });
    for (let k = 1; k <= n; k++) d.tube([zigzag[k - 1]!, zigzag[k]!], 0.004 * s, 3);
  });
}

/** Tall drum of staves in two colours, with hoops of steel. */
export function conga(d: Draft, x: number, z: number, tint: Vec3): void {
  const line: Profile = [
    [0.13, 0.02],
    [0.165, 0.25],
    [0.175, 0.42],
    [0.155, 0.62],
    [0.145, 0.7],
  ];
  const own = d.at(x, 0, z, 0);
  own.use('ceramic', tint, 0.08, 0.3);
  own.grid(
    16,
    line.length - 1,
    true,
    (i, j, p) => {
      const a = -((i % 16) / 16) * TAU;
      p[0] = Math.cos(a) * line[j]![0];
      p[1] = line[j]![1];
      p[2] = Math.sin(a) * line[j]![0];
      p[3] = 0.55 + (i % 16) * 0.003;
      p[4] = 1.5 + p[1]! * 0.1;
    },
    (i) => (Math.floor((i % 16) / 2) % 2 ? tint : [tint[0] * 0.7, tint[1] * 0.7, tint[2] * 0.7]),
  );
  steel(own);
  for (const [y, r] of [
    [0.1, 0.146],
    [0.66, 0.152],
    [0.705, 0.156],
  ] as const)
    pole(own, hoop(0, y, 0, r, 16), 0.006, 4, UP);
  own.use('plaster', [0.93, 0.86, 0.72], 0.1, 0.3);
  turned(
    own,
    0,
    0.7,
    0,
    [
      [0.149, 0],
      [0.148, 0.012],
      [0, 0.016],
    ],
    16,
  );
}

/** Two bowls of steel with fields for eight notes, on a stand. */
export function hangDrum(d: Draft, x: number, z: number, y: number): void {
  const own = d.at(x, y, z, 0);
  const metal = (g: number): void => void own.use('copper', [0.95 * g, 0.8 * g, 0.72 * g], 0, 0.3);
  metal(1);
  const r = 0.27;
  turned(
    own,
    0,
    0,
    0,
    [
      [0, -0.115],
      [0.09, -0.108],
      [0.19, -0.07],
      [r, -0.004],
      [r + 0.012, 0],
      [r, 0.004],
      [0.21, 0.062],
      [0.13, 0.098],
      [0.075, 0.108],
    ],
    24,
  );
  brass(own);
  turned(
    own,
    0,
    0.105,
    0,
    [
      [0.076, 0],
      [0.06, 0.014],
      [0.03, 0.022],
      [0, 0.024],
    ],
    16,
  );
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    metal(0.6);
    // Each field is a shallow dent that follows the bowl.
    const n: Vec3 = [c * 0.45, 0.893, s * 0.45];
    const up: Vec3 = [-c * 0.893, 0.45, -s * 0.893];
    posed(own, [c * 0.185, 0.077, s * 0.185], n, up, (field) =>
      cut(field, onWall(-0.004, 0, 0), round(0, 0, 0.044 - 0.0012 * k, 10, 1.15), 0.0075, {
        bevel: 0.003,
      }),
    );
  }
  wood(own, 0.4);
  for (const a of [0.5, 0.5 + TAU / 3, 0.5 + (TAU * 2) / 3])
    own.tube(
      [
        [Math.cos(a) * 0.17, -0.07, Math.sin(a) * 0.17],
        [Math.cos(a + 2.4) * 0.2, -y, Math.sin(a + 2.4) * 0.2],
      ],
      0.014,
      6,
    );
}

/** Tubes of brass that hang in a frame, from low to high. It stands along z. */
export function chimes(d: Draft, tint: Vec3): void {
  const w = 0.52;
  paint(d, tint);
  for (const s of [-1, 1]) {
    slab(d, 0, 0, s * w, 0.2, 0.045, 0.03, 0, { bevel: 0.01 });
    d.tube(
      [
        [0, 0.03, s * w],
        [0, 1.62, s * w],
      ],
      0.02,
      7,
    );
  }
  // A bow between both posts
  const arch = Array.from({ length: 11 }, (_, k): Vec3 => {
    const a = (k / 10) * Math.PI;
    return [0, 1.6 + Math.sin(a) * 0.13, Math.cos(a) * w];
  });
  pole(d, arch, 0.02, 7, X);
  slab(d, 0, 1.52, 0, 0.022, 1.56, w, 0, { bevel: 0.006 });
  slab(d, 0, 0.32, 0, 0.012, 0.36, w, 0, { bevel: 0.004 });
  for (let k = 0; k < 11; k++) {
    const z = w - 0.09 - (k / 10) * (w * 2 - 0.18);
    const long = 1.12 - k * 0.058;
    brass(d);
    rod(d, [0, 1.47, z], [0, 1.47 - long, z], 0.0165, 8);
    rope(d);
    d.tube(
      [
        [0, 1.53, z],
        [0, 1.45, z],
      ],
      0.003,
      3,
    );
  }
  // The hammer hangs beside them.
  wood(d, 0.3);
  d.tube(
    [
      [0.03, 1.5, -w - 0.03],
      [0.03, 1.22, -w - 0.03],
    ],
    0.009,
    5,
  );
  leather(d);
  rod(d, [-0.03, 1.21, -w - 0.03], [0.09, 1.21, -w - 0.03], 0.02, 7);
}

/** Bars in the colours of the rainbow on a frame. The longest one lies at +z. */
export function xylophone(d: Draft, x: number, y: number, z: number, turn: number, size = 1): void {
  posed(
    d,
    [x, y, z],
    [Math.cos(turn), 0, Math.sin(turn)],
    UP,
    (own) => {
      wood(own, 0.4);
      for (const s of [-1, 1])
        plank(own, [s * 0.09, 0.03, 0.31], [s * 0.05, 0.03, -0.31], 0.024, 0.06, UP, flat);
      for (const [b, l] of [
        [0.31, 0.1],
        [-0.31, 0.06],
      ] as const)
        slab(own, 0, 0, b, l, 0.05, 0.012, 0, flat);
      const rainbow: Vec3[] = [
        [0.7, 0.08, 0.06],
        [0.86, 0.28, 0.06],
        [0.92, 0.6, 0.1],
        [0.35, 0.55, 0.12],
        [0.08, 0.42, 0.36],
        [0.12, 0.3, 0.62],
        [0.34, 0.16, 0.45],
      ];
      for (let k = 0; k < 12; k++) {
        const b = 0.27 - k * 0.049;
        paint(own, rainbow[k % 7]!);
        slab(own, 0, 0.062, b, 0.155 - k * 0.0065, 0.076, 0.02, 0, { bevel: 0.004 });
      }
      for (const [a, b] of [
        [0.19, 0.12],
        [0.2, -0.06],
      ] as const) {
        wood(own, 0.2);
        own.tube(
          [
            [a, 0.012, b],
            [a + 0.03, 0.012, b - 0.24],
          ],
          0.005,
          4,
        );
        paint(own, ACCENTS[1]!);
        orb(own, a, 0.017, b, 0.017, { sides: 6, rows: 4 });
      }
    },
    size,
  );
}

/** Pyramid with a pendulum that counts the time. */
export function metronome(d: Draft, x: number, y: number, z: number, turn: number): void {
  const own = d.at(x, y, z, turn);
  wood(own, 0.3);
  slab(own, 0, 0, 0, 0.062, 0.02, 0.062, 0, { bevel: 0.004 });
  const line: Vec2[] = [
    [-0.055, 0.02],
    [0.055, 0.02],
    [0.022, 0.22],
    [-0.022, 0.22],
  ];
  cut(own, onWall(-0.045, 0, 0), line, 0.08, { bevel: 0.006, back: true });
  paint(own, CREAM);
  cut(
    own,
    onWall(0.035, 0, 0),
    [
      [-0.02, 0.05],
      [0.02, 0.05],
      [0.011, 0.2],
      [-0.011, 0.2],
    ],
    0.002,
  );
  steel(own);
  own.tube(
    [
      [0.042, 0.045, 0],
      [0.042, 0.235, 0.05],
    ],
    0.002,
    3,
  );
  brass(own);
  chip(own, [0.042, 0.17, 0.033], X, UP, [0.004, 0.013, 0.01]);
}

/** Row of bells with handles, from large to small. */
export function handBells(d: Draft, x: number, y: number, z: number, count: number): void {
  for (let k = 0; k < count; k++) {
    const s = 1 - k * 0.09;
    const b = z - k * 0.115 + k * k * 0.004;
    brass(d);
    turned(
      d,
      x,
      y,
      b,
      [
        [0.05 * s, 0],
        [0.043 * s, 0.018 * s],
        [0.033 * s, 0.05 * s],
        [0.02 * s, 0.07 * s],
        [0.007, 0.075 * s],
      ],
      11,
    );
    wood(d, 0.4);
    d.tube(
      [
        [x, y + 0.07 * s, b],
        [x, y + 0.1 * s, b],
        [x, y + 0.16 * s, b],
      ],
      (t) => 0.006 + 0.005 * t,
      6,
    );
    orb(d, x, y + 0.165 * s, b, 0.013, { sides: 6, rows: 4 });
  }
}

/** Flutes in a tall pot. */
export function flutes(d: Draft, rng: Random, x: number, y: number, z: number, tint: Vec3): void {
  paint(d, tint);
  turned(
    d,
    x,
    y,
    z,
    [
      [0.05, 0],
      [0.062, 0.02],
      [0.055, 0.12],
      [0.065, 0.17],
      [0.058, 0.17],
      [0.05, 0.12],
      [0, 0.1],
    ],
    12,
  );
  for (let k = 0; k < 6; k++) {
    const a = k * 1.1 + 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const long = rng.range(0.32, 0.46);
    const end: Vec3 = [x + c * 0.09, y + long, z + s * 0.09];
    if (k % 3 === 2) steel(d);
    else d.use('beam', k % 2 ? [1.2, 0.9, 0.6] : [0.7, 0.42, 0.28], 0.1, k * 0.2);
    rod(d, [x + c * 0.02, y + 0.1, z + s * 0.02], end, 0.0105, 7);
    d.use('ceramic', [0.02, 0.02, 0.02], 0, 0.3);
    fine(d, () => {
      for (let i = 0; i < 4; i++) {
        const t = 0.55 + i * 0.1;
        const p: Vec3 = [
          x + c * (0.02 + 0.07 * t) + c * 0.0106,
          y + 0.1 + (long - 0.1) * t,
          z + s * (0.02 + 0.07 * t) + s * 0.0106,
        ];
        chip(d, p, [c, 0, s], UP, [0.0008, 0.004, 0.003]);
      }
    });
  }
}

/** Frame drum with small cymbals in its rim. It hangs on a wall behind x = 0. */
export function tambourine(d: Draft, y: number, z: number, r: number, tint: Vec3): void {
  posed(d, [0.03, y, z], [0, 1, 0], [1, 0, 0], (own) => {
    own.use('ceramic', tint, 0.08, 0.3);
    turned(
      own,
      0,
      -0.025,
      0,
      [
        [r, 0],
        [r, 0.05],
      ],
      20,
    );
    own.use('plaster', [0.93, 0.85, 0.7], 0.1, 0.3);
    turned(
      own,
      0,
      0.02,
      0,
      [
        [r + 0.002, 0],
        [r - 0.004, 0.008],
        [0, 0.008],
      ],
      20,
    );
    brass(own);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      turned(
        own,
        Math.cos(a) * r,
        0,
        Math.sin(a) * r,
        [
          [0.022, -0.004],
          [0.022, 0.004],
          [0, 0.006],
        ],
        8,
      );
    }
    paint(own, tint);
    const sun = round(0, 0, r * 0.3, 14);
    cut(own, { o: [0, 0.0282, 0], right: [0, 0, 1], up: X }, sun, 0.0008);
  });
}

/** Stand that holds a cello or a guitar by its waist. The instrument leans back on it. */
export function instrumentStand(d: Draft, tint: Vec3, high: number): void {
  iron(d);
  for (const s of [-1, 1]) {
    d.tube(
      [
        [-0.2, 0.01, s * 0.2],
        [-0.02, high * 0.55, 0],
        [0.17, 0.01, s * 0.22],
      ],
      0.011,
      6,
    );
    rubber(d);
    d.tube(
      [
        [0.02, 0.1, s * 0.1],
        [0.16, 0.12, s * 0.12],
        [0.19, 0.17, s * 0.12],
      ],
      0.01,
      5,
    );
    iron(d);
  }
  d.tube(
    [
      [-0.02, high * 0.5, 0],
      [-0.09, high, 0],
    ],
    0.011,
    6,
  );
  paint(d, tint);
  orb(d, -0.03, high * 0.55, 0, 0.022, { sides: 7, rows: 4 });
}
