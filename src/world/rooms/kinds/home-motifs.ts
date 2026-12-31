import { TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import { CORAL, PLUM, SKY, SUN, TEAL } from './home-things.ts';

/** What children draw. Each picture is a list of colours with their areas and lines. */

/** One colour of a drawing: areas that are filled, and lines. The paper is 1 wide and 0.74 high. */
export interface Colour {
  tint: Vec3;
  areas?: readonly (readonly Vec2[])[];
  lines?: readonly (readonly Vec2[])[];
}

const SKIN: Vec3 = [0.72, 0.46, 0.28];
const RED: Vec3 = [0.8, 0.14, 0.08];
const GREEN: Vec3 = [0.18, 0.5, 0.12];
const BROWN: Vec3 = [0.36, 0.2, 0.1];
const BLACK: Vec3 = [0.08, 0.08, 0.1];
const BLUE: Vec3 = [0.16, 0.36, 0.74];
const YELLOW: Vec3 = [0.96, 0.7, 0.1];
const SAIL: Vec3 = [0.7, 0.8, 0.86];

const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
const blob = (x: number, y: number, rx: number, ry = rx, n = 10): Vec2[] =>
  Array.from({ length: n }, (_, k) => {
    const a = (k / n) * TAU;
    const q = 1 + 0.07 * Math.sin(k * 2.7 + x * 9);
    return [x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q];
  });
const closed = (line: readonly Vec2[]): Vec2[] => [...line, line[0]!];
/** Crayon that goes up and down, for grass, waves and hair. */
const zigzag = (x0: number, x1: number, y: number, high: number, count: number): Vec2[] =>
  Array.from({ length: count * 2 + 1 }, (_, k) => [
    x0 + ((x1 - x0) * k) / (count * 2),
    y + (k % 2 ? high : 0) + 0.012 * Math.sin(k * 1.9),
  ]);
const rays = (
  x: number,
  y: number,
  r0: number,
  r1: number,
  count: number,
  from = 0,
  to = TAU,
): Vec2[][] =>
  Array.from({ length: count }, (_, k) => {
    const a = from + ((to - from) * k) / count + 0.1;
    return [
      [x + Math.cos(a) * r0, y + Math.sin(a) * r0],
      [x + Math.cos(a) * r1, y + Math.sin(a) * r1],
    ];
  });

const sun = (x: number, y: number): Colour => ({
  tint: YELLOW,
  areas: [blob(x, y, 0.07)],
  lines: rays(x, y, 0.09, 0.14, 9),
});
const meadow: Colour = { tint: GREEN, lines: [zigzag(-0.47, 0.47, -0.33, 0.05, 17)] };

/** Somebody with a round head, a dress like a triangle, and arms that reach out. */
const person = (x: number, y: number, s: number, dress: Vec3): Colour[] => [
  {
    tint: dress,
    areas: [
      [
        [x - 0.07 * s, y + 0.1 * s],
        [x + 0.07 * s, y + 0.1 * s],
        [x + 0.015 * s, y + 0.3 * s],
        [x - 0.015 * s, y + 0.3 * s],
      ],
    ],
  },
  { tint: SKIN, areas: [blob(x, y + 0.36 * s, 0.055 * s, 0.06 * s, 8)] },
  {
    tint: BLACK,
    lines: [
      [
        [x - 0.03 * s, y + 0.1 * s],
        [x - 0.035 * s, y],
      ],
      [
        [x + 0.03 * s, y + 0.1 * s],
        [x + 0.035 * s, y],
      ],
      [
        [x - 0.02 * s, y + 0.25 * s],
        [x - 0.13 * s, y + 0.21 * s],
      ],
      [
        [x + 0.02 * s, y + 0.25 * s],
        [x + 0.13 * s, y + 0.21 * s],
      ],
      [
        [x - 0.025 * s, y + 0.345 * s],
        [x, y + 0.332 * s],
        [x + 0.025 * s, y + 0.345 * s],
      ],
    ],
  },
];

const window = (x: number, y: number, s = 0.04): Vec2[] => box(x - s, y - s, x + s, y + s);

export const MOTIFS = {
  house: [
    sun(0.36, 0.24),
    { tint: SUN, areas: [box(-0.26, -0.3, 0.14, 0.02)] },
    {
      tint: RED,
      areas: [
        [
          [-0.31, 0.02],
          [0.19, 0.02],
          [-0.06, 0.24],
        ],
      ],
    },
    {
      tint: BLUE,
      areas: [window(-0.17, -0.1), window(0.06, -0.1)],
      lines: [closed(box(-0.26, -0.3, 0.14, 0.02))],
    },
    {
      tint: BROWN,
      areas: [box(-0.1, -0.3, -0.02, -0.13)],
      lines: [
        [
          [0.07, 0.16],
          [0.07, 0.25],
          [0.11, 0.25],
          [0.11, 0.12],
        ],
      ],
    },
    meadow,
    ...person(0.3, -0.3, 0.8, PLUM),
  ],
  tree: [
    sun(-0.36, 0.24),
    {
      tint: BROWN,
      areas: [
        [
          [-0.05, -0.32],
          [0.07, -0.32],
          [0.04, 0.02],
          [-0.02, 0.02],
        ],
      ],
    },
    {
      tint: GREEN,
      areas: [blob(0, 0.12, 0.23, 0.19, 12)],
      lines: [zigzag(-0.2, 0.22, 0.08, 0.14, 7)],
    },
    {
      tint: RED,
      areas: [
        blob(-0.1, 0.12, 0.025),
        blob(0.06, 0.2, 0.025),
        blob(0.13, 0.06, 0.025),
        blob(-0.02, 0.03, 0.025),
      ],
    },
    meadow,
    ...person(0.33, -0.3, 0.6, CORAL),
  ],
  tram: [
    { tint: CORAL, areas: [box(-0.38, -0.2, 0.38, 0.1)] },
    {
      tint: [0.72, 0.84, 0.9],
      areas: [-0.28, -0.1, 0.08, 0.27].map((x) => window(x, -0.02, 0.065)),
    },
    {
      tint: BLACK,
      areas: [blob(-0.24, -0.22, 0.05), blob(0.24, -0.22, 0.05)],
      lines: [
        closed(box(-0.38, -0.2, 0.38, 0.1)),
        [
          [-0.48, -0.28],
          [0.48, -0.27],
        ],
        [
          [0, 0.1],
          [-0.06, 0.2],
          [0.02, 0.26],
        ],
        [
          [-0.48, 0.27],
          [0.48, 0.25],
        ],
      ],
    },
    { tint: YELLOW, areas: [blob(0.4, -0.12, 0.03)] },
    { tint: SKIN, areas: [blob(-0.28, -0.04, 0.03), blob(0.08, -0.04, 0.03)] },
  ],
  duck: [
    { tint: YELLOW, areas: [blob(-0.04, -0.08, 0.22, 0.13, 12), blob(0.17, 0.1, 0.09)] },
    {
      tint: CORAL,
      areas: [
        [
          [0.25, 0.12],
          [0.36, 0.08],
          [0.25, 0.05],
        ],
      ],
    },
    {
      tint: BLACK,
      areas: [blob(0.19, 0.13, 0.014, 0.014, 6)],
      lines: [
        [
          [-0.14, -0.04],
          [-0.02, -0.13],
          [0.06, -0.04],
        ],
      ],
    },
    {
      tint: BLUE,
      lines: [zigzag(-0.45, 0.45, -0.26, 0.05, 9), zigzag(-0.4, 0.42, -0.33, 0.04, 8)],
    },
  ],
  cat: [
    {
      tint: SUN,
      areas: [
        blob(0, -0.12, 0.17, 0.19, 12),
        blob(0, 0.14, 0.13, 0.11, 12),
        [
          [-0.12, 0.17],
          [-0.03, 0.23],
          [-0.11, 0.33],
        ],
        [
          [0.12, 0.17],
          [0.11, 0.33],
          [0.03, 0.23],
        ],
      ],
    },
    {
      tint: BLACK,
      areas: [blob(-0.05, 0.16, 0.014, 0.02, 6), blob(0.05, 0.16, 0.014, 0.02, 6)],
      lines: [
        [
          [0.05, 0.1],
          [0.2, 0.13],
        ],
        [
          [0.05, 0.09],
          [0.2, 0.08],
        ],
        [
          [-0.05, 0.1],
          [-0.2, 0.13],
        ],
        [
          [-0.05, 0.09],
          [-0.2, 0.08],
        ],
        [
          [-0.03, 0.07],
          [0, 0.09],
          [0.03, 0.07],
        ],
        [
          [0.14, -0.25],
          [0.3, -0.24],
          [0.33, -0.08],
          [0.26, 0.02],
        ],
      ],
    },
    meadow,
  ],
  /** The player, as the children of the towers have seen them: green hair, and able to fly. */
  hero: [
    sun(-0.38, 0.26),
    {
      tint: SKY,
      areas: [
        [
          [-0.2, 0.02],
          [0.1, 0.1],
          [0.06, 0.18],
          [-0.3, 0.16],
        ],
      ],
    },
    {
      tint: CORAL,
      areas: [
        [
          [-0.06, 0.0],
          [0.13, 0.05],
          [0.13, 0.12],
          [-0.08, 0.08],
        ],
      ],
    },
    { tint: SKIN, areas: [blob(0.2, 0.12, 0.06)] },
    {
      tint: [0.12, 0.66, 0.16],
      lines: [
        zigzag(0.02, 0.24, 0.19, 0.08, 6),
        zigzag(-0.02, 0.18, 0.16, 0.06, 5),
        [
          [0.2, 0.18],
          [0.08, 0.26],
          [-0.04, 0.24],
        ],
      ],
    },
    {
      tint: BLACK,
      areas: [blob(0.22, 0.13, 0.01, 0.01, 5)],
      lines: [
        [
          [0.12, 0.08],
          [0.32, 0.04],
          [0.4, 0.07],
        ],
        [
          [-0.07, 0.03],
          [-0.24, -0.03],
          [-0.28, -0.01],
        ],
        [
          [-0.07, 0.06],
          [-0.26, 0.05],
        ],
        [
          [0.2, 0.09],
          [0.235, 0.095],
        ],
      ],
    },
    {
      tint: TEAL,
      areas: [
        box(-0.42, -0.34, -0.28, -0.12),
        box(0.02, -0.34, 0.14, -0.06),
        box(0.28, -0.34, 0.42, -0.16),
      ],
    },
    { tint: PLUM, areas: [box(-0.2, -0.34, -0.06, -0.18)] },
    {
      tint: YELLOW,
      areas: [
        window(-0.35, -0.2, 0.025),
        window(0.08, -0.15, 0.025),
        window(0.35, -0.23, 0.025),
        window(-0.13, -0.25, 0.025),
      ],
    },
    {
      tint: GREEN,
      lines: [
        zigzag(-0.42, -0.28, -0.12, 0.04, 4),
        zigzag(0.02, 0.14, -0.06, 0.04, 4),
        zigzag(0.28, 0.42, -0.16, 0.04, 4),
      ],
    },
  ],
  family: [
    ...person(-0.32, -0.3, 1.1, TEAL),
    ...person(-0.07, -0.3, 1.2, CORAL),
    ...person(0.15, -0.3, 0.8, SUN),
    ...person(0.34, -0.3, 0.6, PLUM),
    {
      tint: RED,
      areas: [
        [
          [0.02, 0.2],
          [0.07, 0.27],
          [0.03, 0.31],
          [0.02, 0.28],
          [0.0, 0.31],
          [-0.04, 0.27],
        ],
      ],
    },
    meadow,
  ],
  flowers: [
    {
      tint: GREEN,
      lines: [
        [
          [-0.28, -0.32],
          [-0.26, 0.04],
        ],
        [
          [0, -0.32],
          [0.02, 0.14],
        ],
        [
          [0.28, -0.32],
          [0.26, 0],
        ],
        [
          [-0.27, -0.14],
          [-0.17, -0.06],
        ],
        [
          [0.01, -0.1],
          [-0.08, -0.02],
        ],
        [
          [0.27, -0.16],
          [0.36, -0.08],
        ],
        zigzag(-0.47, 0.47, -0.34, 0.06, 15),
      ],
    },
    { tint: CORAL, areas: [blob(-0.26, 0.08, 0.09, 0.09, 7)] },
    { tint: PLUM, areas: [blob(0.02, 0.2, 0.1, 0.1, 7)] },
    { tint: SKY, areas: [blob(0.26, 0.05, 0.085, 0.085, 7)] },
    {
      tint: YELLOW,
      areas: [blob(-0.26, 0.08, 0.035), blob(0.02, 0.2, 0.04), blob(0.26, 0.05, 0.032)],
    },
  ],
  kite: [
    { tint: SKY, lines: [zigzag(-0.44, -0.2, 0.26, 0.03, 4), zigzag(0.26, 0.46, 0.2, 0.03, 4)] },
    {
      tint: CORAL,
      areas: [
        [
          [0.02, 0.12],
          [0.14, 0],
          [0.22, 0.2],
          [0.12, 0.32],
        ],
      ],
    },
    {
      tint: SUN,
      areas: [
        [
          [0.02, 0.12],
          [0.14, 0],
          [0.12, 0.16],
        ],
      ],
    },
    {
      tint: BLACK,
      lines: [
        [
          [0.14, 0],
          [-0.05, -0.08],
          [-0.18, -0.1],
        ],
        [
          [0.02, 0.12],
          [0.22, 0.2],
        ],
        [
          [0.14, 0],
          [0.12, 0.32],
        ],
      ],
    },
    { tint: PLUM, lines: [zigzag(0.14, 0.4, -0.08, 0.05, 5)] },
    ...person(-0.29, -0.3, 0.9, TEAL),
    meadow,
  ],
  boat: [
    sun(0.36, 0.24),
    {
      tint: BROWN,
      areas: [
        [
          [-0.24, -0.1],
          [-0.16, -0.24],
          [0.18, -0.24],
          [0.28, -0.1],
        ],
      ],
      lines: [
        [
          [0, -0.1],
          [0.01, 0.28],
        ],
      ],
    },
    {
      tint: CORAL,
      areas: [
        [
          [0.03, -0.05],
          [0.22, -0.05],
          [0.03, 0.26],
        ],
      ],
    },
    {
      tint: SAIL,
      areas: [
        [
          [-0.02, -0.05],
          [-0.02, 0.2],
          [-0.17, -0.05],
        ],
      ],
    },
    {
      tint: BLUE,
      lines: [zigzag(-0.47, 0.47, -0.26, 0.05, 10), zigzag(-0.45, 0.45, -0.33, 0.04, 9)],
    },
  ],
  rainbow: [
    ...[RED, SUN, YELLOW, GREEN, BLUE, PLUM].map((tint, k): Colour => ({
      tint,
      lines: [
        Array.from({ length: 13 }, (_, i): Vec2 => {
          const a = Math.PI * (1 - i / 12);
          const r = 0.4 - k * 0.032;
          return [Math.cos(a) * r, -0.2 + Math.sin(a) * r * 1.1];
        }),
      ],
    })),
    meadow,
    ...person(0, -0.3, 0.6, TEAL),
  ],
  beetle: [
    { tint: GREEN, areas: [blob(-0.04, 0, 0.2, 0.15, 14)] },
    {
      tint: BLACK,
      areas: [blob(0.21, 0, 0.08, 0.09)],
      lines: [
        [
          [-0.24, 0],
          [0.15, 0],
        ],
        ...[-0.14, 0, 0.12].flatMap((x): Vec2[][] => [
          [
            [x, 0.13],
            [x - 0.03, 0.22],
            [x - 0.1, 0.25],
          ],
          [
            [x, -0.13],
            [x - 0.03, -0.22],
            [x - 0.1, -0.25],
          ],
        ]),
        [
          [0.27, 0.04],
          [0.34, 0.12],
          [0.4, 0.1],
        ],
        [
          [0.27, -0.04],
          [0.34, -0.12],
          [0.4, -0.1],
        ],
      ],
    },
    {
      tint: YELLOW,
      areas: [
        blob(-0.12, 0.07, 0.026),
        blob(0.02, 0.08, 0.026),
        blob(-0.12, -0.07, 0.026),
        blob(0.02, -0.08, 0.026),
      ],
    },
  ],
  lily: [
    { tint: BLUE, lines: [zigzag(-0.46, 0.46, -0.31, 0.05, 11)] },
    {
      tint: GREEN,
      areas: [
        [
          [-0.02, -0.28],
          [0.03, -0.28],
          [0.02, 0],
          [-0.015, 0],
        ],
      ],
    },
    {
      tint: SUN,
      areas: [
        [
          [0, -0.02],
          [-0.3, 0.06],
          [-0.2, 0.2],
        ],
        [
          [0, -0.02],
          [-0.14, 0.2],
          [0, 0.32],
        ],
        [
          [0, -0.02],
          [0, 0.32],
          [0.14, 0.2],
        ],
        [
          [0, -0.02],
          [0.2, 0.2],
          [0.3, 0.06],
        ],
      ],
    },
    {
      tint: CORAL,
      lines: [
        [
          [0, 0],
          [-0.24, 0.12],
        ],
        [
          [0, 0],
          [-0.07, 0.24],
        ],
        [
          [0, 0],
          [0.07, 0.24],
        ],
        [
          [0, 0],
          [0.24, 0.12],
        ],
        ...rays(0, 0.05, 0.36, 0.42, 8, 0.2, 2.9),
      ],
    },
  ],
} as const satisfies Record<string, readonly Colour[]>;

export type Motif = keyof typeof MOTIFS;
export const ALL_MOTIFS = Object.keys(MOTIFS) as Motif[];
