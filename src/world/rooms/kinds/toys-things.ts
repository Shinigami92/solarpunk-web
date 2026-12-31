import type { Random } from '../../random.ts';
import { orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { toyBall, train } from './home-shelf.ts';
import {
  cloth,
  CORAL,
  CREAM,
  flat,
  glaze,
  matt,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { decoy, flap, loft, tilted } from './study-animals.ts';
import { creature } from './toys-animals.ts';
import { tag, teddy } from './workshop-goods.ts';
import { cut, posed, UP } from './workshop-things.ts';

/** Toys of wood, tin and cloth. Each stands at y = 0, looks along x and fits on a shelf. */

/** White, as it looks in the warm light of a lamp. */
export const WHITE: Vec3 = [1.08, 1.2, 1.32];
export const BEECH: Vec3 = [0.88, 0.66, 0.42];
export const RED: Vec3 = [0.74, 0.15, 0.1];
export const MOSS: Vec3 = [0.24, 0.42, 0.2];
export const NIGHT: Vec3 = [0.1, 0.16, 0.32];
const X: Vec3 = [1, 0, 0];

/** Two or four wheels below something, at the places a along x. */
export function wheels(
  d: Draft,
  spots: readonly number[],
  half: number,
  r: number,
  tint: Vec3,
): void {
  for (const a of spots)
    for (const s of [-1, 1]) {
      matt(d, tint);
      rod(d, [a, r, s * half], [a, r, s * (half + 0.016)], r, 10);
      matt(d, CREAM);
      rod(d, [a, r, s * (half + 0.012)], [a, r, s * (half + 0.02)], r * 0.36, 6);
    }
}

const button = (d: Draft, x: number, y: number, z: number, r = 0.008): void => {
  matt(d, [0.03, 0.03, 0.035]);
  orb(d, x, y, z, r, { sides: 5, rows: 3 });
};

/** Duck that nods when it is pulled. */
export function pullDuck(d: Draft, tint: Vec3 = SUN, size = 1): void {
  posed(
    d,
    [0, 0, 0],
    X,
    UP,
    (own) => {
      decoy(own.at(0, 0.035, 0, 0), false, 0.75);
      matt(own, tint);
      slab(own, 0, 0.03, 0, 0.16, 0.05, 0.05, 0, { bevel: 0.006 });
      wheels(own, [-0.1, 0.1], 0.052, 0.035, RED);
      own.use('plaster', CREAM, 0.1, 0.4);
      own.tube(
        curve(
          [
            [0.16, 0.04, 0],
            [0.24, 0.006, 0.03],
            [0.32, 0.006, -0.03],
          ],
          7,
        ),
        0.0035,
        3,
      );
      matt(own, RED);
      orb(own, 0.33, 0.014, -0.032, 0.014, { sides: 7, rows: 4 });
    },
    size,
  );
}

/** Horse on wheels with a mane of wool. */
export function pullHorse(d: Draft, tint: Vec3 = BEECH, mane: Vec3 = RED): void {
  const own = tilted(d, 1);
  matt(own, tint);
  loft(
    own,
    {
      line: [
        [-0.1, 0.16],
        [-0.04, 0.165],
        [0.05, 0.165],
        [0.1, 0.2],
        [0.125, 0.26],
        [0.15, 0.275],
        [0.19, 0.255],
      ],
      high: [0.03, 0.045, 0.042, 0.04, 0.03, 0.028, 0.018],
      wide: [0.025, 0.036, 0.036, 0.026, 0.02, 0.02, 0.014],
      sides: 8,
      rows: 9,
    },
    () => tint,
  );
  for (const a of [-0.085, 0.07])
    for (const s of [-1, 1])
      d.tube(
        [
          [a, 0.15, s * 0.024],
          [a + 0.01, 0.045, s * 0.028],
        ],
        0.0125,
        6,
      );
  matt(d, MOSS);
  slab(d, 0, 0.034, 0, 0.14, 0.05, 0.05, 0, { bevel: 0.005 });
  wheels(d, [-0.09, 0.09], 0.052, 0.03, SUN);
  cloth(d, mane);
  for (let k = 0; k < 6; k++)
    orb(d, 0.075 + k * 0.013, 0.215 + k * 0.017, 0, 0.018, { sides: 5, rows: 3 });
  d.tube(
    [
      [-0.1, 0.175, 0],
      [-0.145, 0.16, 0],
      [-0.15, 0.09, 0],
    ],
    (t) => 0.012 * (1.15 - t),
    5,
  );
  slab(d, -0.005, 0.2, 0, 0.032, 0.215, 0.038, 0, { bevel: 0.004 });
  for (const s of [-1, 1]) {
    button(d, 0.155, 0.283, s * 0.02, 0.005);
    matt(d, tint);
    flap(d, [0.128, 0.29, s * 0.012], [0.146, 0.292, s * 0.016], [0.13, 0.322, s * 0.016]);
  }
}

/** Car with a round roof. */
export function car(d: Draft, tint: Vec3): void {
  matt(d, tint);
  const side: Vec2[] = [
    [-0.12, 0.03],
    [0.12, 0.03],
    [0.125, 0.07],
    [0.075, 0.085],
    [0.045, 0.13],
    [-0.05, 0.135],
    [-0.085, 0.09],
    [-0.125, 0.085],
  ];
  cut(d, { o: [0, 0, -0.045], right: X, up: UP }, side, 0.09, { back: true, bevel: 0.008 });
  matt(d, CREAM);
  for (const s of [-1, 1])
    for (const a of [-0.03, 0.03])
      face(
        d,
        [
          [a - 0.02, 0.09, s * 0.0465],
          [a + 0.02, 0.09, s * 0.0465],
          [a + 0.012, 0.122, s * 0.0465],
          [a - 0.014, 0.122, s * 0.0465],
        ],
        0,
        0,
        s,
      );
  wheels(d, [-0.075, 0.075], 0.046, 0.03, [0.13, 0.11, 0.1]);
}

/** Top with rings of colour, about to fall over. */
export function top(d: Draft, tints: readonly [Vec3, Vec3, Vec3], lean = 0.35): void {
  posed(
    d,
    [0, 0, 0],
    [Math.cos(lean), Math.sin(lean), 0],
    [-Math.sin(lean), Math.cos(lean), 0],
    (own) => {
      const line = [
        [0, 0],
        [0.03, 0.035],
        [0.075, 0.07],
        [0.08, 0.085],
        [0.05, 0.1],
        [0.015, 0.108],
        [0.012, 0.16],
        [0, 0.165],
      ] as const;
      line.slice(1).forEach((p, k) => {
        matt(own, [tints[0], tints[1], tints[2], tints[0], tints[1], BEECH, BEECH][k]!);
        turned(own, 0, 0, 0, [line[k]!, p], 14);
      });
    },
  );
}

/** Dolls that hide in each other, from tall to small along z. */
export function nesting(d: Draft, tints: readonly Vec3[], count = 5): void {
  for (let k = 0; k < count; k++) {
    const h = 0.2 * 0.8 ** k;
    const z = 0.2 - k * 0.095 + 0.006 * k * k;
    posed(
      d,
      [0, 0, z],
      X,
      UP,
      (own) => {
        matt(own, tints[k % tints.length]!);
        turned(
          own,
          0,
          0,
          0,
          [
            [0.24, 0],
            [0.31, 0.1],
            [0.33, 0.3],
            [0.27, 0.52],
          ],
          9,
        );
        matt(own, shade(tints[(k + 1) % tints.length]!, 0.9));
        turned(
          own,
          0,
          0,
          0,
          [
            [0.27, 0.52],
            [0.2, 0.62],
            [0.235, 0.74],
            [0.2, 0.9],
            [0.09, 0.985],
            [0, 1],
          ],
          9,
        );
        matt(own, [0.92, 0.72, 0.55]);
        orb(own, 0.11, 0.75, 0, 0.145, { sides: 7, rows: 4 });
        matt(own, CREAM);
        orb(own, 0.21, 0.27, 0, 0.13, { sides: 7, rows: 3, tall: 1.3 });
        for (const s of [-1, 1]) {
          button(own, 0.245, 0.77, s * 0.05, 0.018);
          matt(own, RED);
          orb(own, 0.322, 0.27 + s * 0.06, s * 0.03, 0.03, { sides: 5, rows: 3 });
        }
        matt(own, RED);
        orb(own, 0.25, 0.69, 0, 0.02, { sides: 5, rows: 3, tall: 0.6 });
      },
      h,
    );
  }
}

/** Robot of tin with a key in its back. */
export function robot(d: Draft, tint: Vec3 = [0.5, 0.6, 0.62]): void {
  matt(d, tint);
  slab(d, 0, 0.07, 0, 0.045, 0.19, 0.06, 0, { bevel: 0.006 });
  slab(d, 0.005, 0.205, 0, 0.04, 0.28, 0.045, 0, { bevel: 0.006 });
  matt(d, shade(tint, 0.55));
  slab(d, 0, 0.19, 0, 0.02, 0.205, 0.02, 0, flat);
  for (const s of [-1, 1]) {
    slab(d, 0.012, 0, s * 0.033, 0.045, 0.025, 0.024, 0, { bevel: 0.004 });
    slab(d, 0, 0.025, s * 0.033, 0.016, 0.07, 0.016, 0, flat);
    d.tube(
      [
        [0, 0.17, s * 0.06],
        [0.01, 0.15, s * 0.09],
        [0.05, 0.12, s * 0.09],
      ],
      0.012,
      5,
    );
    matt(d, SUN);
    orb(d, 0.046, 0.25, s * 0.02, 0.011, { sides: 7, rows: 4 });
    matt(d, shade(tint, 0.55));
  }
  matt(d, RED);
  slab(d, 0.045, 0.1, 0, 0.004, 0.16, 0.04, 0, flat);
  for (let k = 0; k < 3; k++) {
    matt(d, [SUN, CREAM, TEAL][k]!);
    orb(d, 0.05, 0.13, (k - 1) * 0.024, 0.009, { sides: 6, rows: 3 });
  }
  brass(d);
  d.tube(
    [
      [0, 0.28, 0],
      [0, 0.315, 0],
    ],
    0.004,
    4,
  );
  orb(d, 0, 0.32, 0, 0.01, { sides: 6, rows: 4 });
}

/** Drum with cords and two sticks. */
export function drum(d: Draft, tint: Vec3): void {
  matt(d, tint);
  turned(
    d,
    0,
    0,
    0,
    [
      [0.095, 0.012],
      [0.095, 0.125],
    ],
    16,
  );
  matt(d, SUN);
  for (const y of [0, 0.115])
    turned(
      d,
      0,
      y,
      0,
      [
        [0.1, 0],
        [0.1, 0.022],
        [0.09, 0.024],
      ],
      16,
    );
  matt(d, CREAM);
  turned(
    d,
    0,
    0,
    0,
    [
      [0.09, 0.132],
      [0, 0.133],
    ],
    16,
  );
  d.tube(
    Array.from({ length: 17 }, (_, k): Vec3 => [
      Math.cos((k / 16) * TAU) * 0.099,
      k % 2 ? 0.02 : 0.118,
      Math.sin((k / 16) * TAU) * 0.099,
    ]),
    0.003,
    3,
  );
  matt(d, BEECH);
  for (const s of [-1, 1]) {
    d.tube(
      [
        [-0.06, 0.141, s * 0.03],
        [0.09, 0.143, -s * 0.03],
      ],
      0.005,
      5,
    );
    orb(d, 0.09, 0.145, -s * 0.03, 0.011, { sides: 6, rows: 4 });
  }
}

/** Box from which somebody has jumped. */
export function jack(d: Draft, tints: readonly [Vec3, Vec3]): void {
  matt(d, tints[0]);
  slab(d, 0, 0, 0, 0.07, 0.13, 0.07, 0, { bevel: 0.005 });
  matt(d, tints[1]);
  for (const s of [-1, 1]) orb(d, 0.0715, 0.065, s * 0.03, 0.017, { sides: 8, rows: 3, tall: 1 });
  slab(d, -0.105, 0.128, 0, 0.004, 0.265, 0.068, 0, flat);
  matt(d, CREAM);
  d.tube(
    Array.from({ length: 31 }, (_, k): Vec3 => [
      Math.cos(k * 0.9) * 0.032,
      0.13 + k * 0.0042,
      Math.sin(k * 0.9) * 0.032,
    ]),
    0.0045,
    4,
  );
  matt(d, [0.92, 0.72, 0.55]);
  orb(d, 0.005, 0.3, 0, 0.048, { sides: 10, rows: 7 });
  for (const s of [-1, 1]) button(d, 0.047, 0.312, s * 0.017, 0.0065);
  matt(d, RED);
  orb(d, 0.055, 0.297, 0, 0.011, { sides: 7, rows: 4 });
  d.tube(
    [
      [0.042, 0.279, -0.02],
      [0.049, 0.271, 0],
      [0.042, 0.279, 0.02],
    ],
    0.003,
    4,
  );
  matt(d, tints[1]);
  turned(
    d,
    0,
    0.325,
    0,
    [
      [0.045, 0],
      [0.028, 0.045],
      [0, 0.085],
    ],
    9,
  );
  matt(d, SUN);
  orb(d, 0, 0.413, 0, 0.014, { sides: 7, rows: 4 });
}

/** Letters on cubes, in a tower that has already been knocked over twice. */
export function cubes(d: Draft, rng: Random): void {
  const tints = [CORAL, TEAL, SUN, SKY, PLUM, MOSS];
  for (const [k, [b, y]] of (
    [
      [-0.07, 0],
      [0, 0],
      [0.07, 0],
      [-0.034, 0.062],
      [0.036, 0.062],
      [0.002, 0.124],
    ] as const
  ).entries()) {
    const turn = rng.range(-0.2, 0.2);
    matt(d, BEECH);
    slab(d, 0, y, b, 0.03, y + 0.061, 0.03, turn, { bevel: 0.004 });
    matt(d, tints[k]!);
    const own = d.at(0, y + 0.03, b, turn);
    face(
      own,
      [
        [0.0308, -0.02, 0.02],
        [0.0308, -0.02, -0.02],
        [0.0308, 0.02, -0.02],
        [0.0308, 0.02, 0.02],
      ],
      1,
      0,
      0,
    );
  }
}

/** Dolls of cloth with hair of wool. */
export function ragDoll(d: Draft, dress: Vec3, hair: Vec3, skin: Vec3 = [0.86, 0.62, 0.46]): void {
  cloth(d, dress);
  turned(
    d,
    0,
    0.02,
    0,
    [
      [0.075, 0],
      [0.08, 0.02],
      [0.04, 0.13],
      [0.03, 0.16],
    ],
    11,
  );
  cloth(d, skin);
  orb(d, 0.005, 0.225, 0, 0.052, { sides: 10, rows: 7 });
  for (const s of [-1, 1]) {
    cloth(d, dress);
    d.tube(
      [
        [0, 0.165, s * 0.03],
        [0.02, 0.12, s * 0.065],
        [0.04, 0.075, s * 0.07],
      ],
      0.014,
      6,
    );
    cloth(d, CREAM, true);
    d.tube(
      [
        [0.03, 0.03, s * 0.03],
        [0.12, 0.025, s * 0.036],
      ],
      0.017,
      6,
    );
    matt(d, RED);
    orb(d, 0.13, 0.03, s * 0.036, 0.021, { sides: 7, rows: 5 });
    button(d, 0.052, 0.234, s * 0.018, 0.006);
    cloth(d, hair);
    d.tube(
      [
        [-0.005, 0.27, s * 0.03],
        [-0.005, 0.22, s * 0.058],
        [0.01, 0.15, s * 0.062],
      ],
      0.013,
      6,
    );
  }
  cloth(d, hair);
  orb(d, -0.012, 0.24, 0, 0.056, { sides: 10, rows: 6 });
  matt(d, RED);
  d.tube(
    [
      [0.05, 0.212, -0.014],
      [0.055, 0.206, 0],
      [0.05, 0.212, 0.014],
    ],
    0.003,
    4,
  );
}

/** Small aeroplane, 0.3 long. */
export function plane(d: Draft, tint: Vec3, wing: Vec3): void {
  loft(
    tilted(d, 1),
    {
      line: [
        [-0.15, 0.105],
        [-0.05, 0.095],
        [0.08, 0.09],
        [0.135, 0.09],
      ],
      high: [0.012, 0.026, 0.036, 0.024],
      wide: [0.01, 0.024, 0.034, 0.024],
      sides: 9,
      rows: 9,
    },
    () => tint,
  );
  matt(d, wing);
  slab(d, 0.045, 0.118, 0, 0.038, 0.126, 0.2, 0, { bevel: 0.003 });
  slab(d, 0.045, 0.062, 0, 0.038, 0.07, 0.18, 0, { bevel: 0.003 });
  slab(d, -0.135, 0.108, 0, 0.022, 0.114, 0.07, 0, { bevel: 0.002 });
  flap(d, [-0.15, 0.11, 0], [-0.11, 0.11, 0], [-0.155, 0.17, 0]);
  wood(d, 0.4);
  for (const s of [-1, 1])
    for (const a of [0.02, 0.07])
      d.tube(
        [
          [a, 0.066, s * 0.12],
          [a, 0.122, s * 0.12],
        ],
        0.0035,
        4,
      );
  slab(d, 0.146, 0.03, 0, 0.004, 0.15, 0.012, 0.0, flat);
  matt(d, RED);
  orb(d, 0.15, 0.09, 0, 0.014, { sides: 7, rows: 5 });
  wheels(d, [0.06], 0.045, 0.022, NIGHT);
}

type Made = (d: Draft, rng: Random) => void;

/** Everything that waits on the shelves until somebody comes for it. */
export const REPAIRED: readonly Made[] = [
  (d) => pullDuck(d),
  (d) => nesting(d, [RED, SUN, TEAL, PLUM, MOSS]),
  (d) => car(d, SKY),
  (d) => robot(d),
  (d) => creature(d, 'elephant', 1.05),
  (d) => jack(d, [NIGHT, RED]),
  (d) => pullHorse(d),
  (d) => teddy(d, 0, 0, 0, 0),
  (d) => drum(d, RED),
  (d) => ragDoll(d, TEAL, [0.6, 0.24, 0.1]),
  (d) => train(d, 0.12, 0, 0, 0.7, 0.8),
  (d, rng) => cubes(d, rng),
  (d) => creature(d, 'giraffe', 1.15),
  (d) => top(d, [CORAL, SUN, TEAL]),
  (d) => plane(d, RED, CREAM),
  (d) => toyBall(d, 0, 0, 0, 0.09),
  (d) => creature(d, 'cow'),
  (d) => ragDoll(d, SUN, [0.12, 0.08, 0.06], [0.46, 0.27, 0.16]),
  (d) => car(d, SUN),
  (d) => creature(d, 'fox', 1.05),
  (d) => jack(d, [TEAL, SUN]),
  (d) => pullHorse(d, [0.3, 0.34, 0.4], CREAM),
  (d) => creature(d, 'rabbit', 1.05),
  (d) => robot(d, [0.68, 0.4, 0.24]),
];

/** Fills the boards of a shelf with toys. Most of them have a paper tag: it can go home. */
export function toyRow(
  start: number,
  deep: number,
  tags = true,
): (d: Draft, rng: Random, level: number, from: number, to: number) => void {
  let next = start;
  return (d, rng, level, from, to) => {
    const count = Math.max(1, Math.round((to - from) / 0.47));
    for (let k = 0; k < count; k++) {
      const b = to - ((k + 0.5) / count) * (to - from);
      const turn = rng.range(-0.5, 0.5);
      const make = REPAIRED[next % REPAIRED.length]!;
      posed(
        d,
        [deep * 0.5, level, b],
        [Math.cos(turn), 0, Math.sin(turn)],
        UP,
        (own) => make(own, rng),
        1.18,
      );
      next++;
      if (tags && rng.chance(0.55))
        tag(
          d,
          [deep - 0.03, level + 0.075, b + 0.09],
          rng.range(-0.3, 0.3),
          rng.chance(0.3) ? SUN : CREAM,
        );
    }
  };
}

/** Marble of glass. */
export function marble(d: Draft, x: number, y: number, z: number, r: number, tint: Vec3): void {
  glaze(d, tint);
  orb(d, x, y + r, z, r, { sides: 6, rows: 4 });
}

export const GLASSES: readonly Vec3[] = [
  [0.1, 0.44, 0.62],
  [0.8, 0.16, 0.1],
  [0.95, 0.62, 0.1],
  [0.14, 0.5, 0.26],
  [0.5, 0.2, 0.46],
  [0.86, 0.9, 0.9],
];
