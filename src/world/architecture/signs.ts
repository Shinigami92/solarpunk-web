import type { RoomKind } from '../rooms/houses.ts';
import { paint, use, type Paint } from './elements.ts';
import { drawBracket, drawKnob } from './joinery.ts';
import { FRONT, LEFT, RIGHT, TOP, type Pair, type Pen, type Spot } from './pen.ts';

/**
 * Signs that hang from a bracket across the street. They show what a house makes with a
 * picture, never with words. Points are [out from the wall, up], counter-clockwise.
 */

type Shape = readonly Pair[];

const round = (rx: number, ry: number, sides: number, y = 0, from = 0, turn = 1): Shape =>
  Array.from({ length: turn < 1 ? sides + 1 : sides }, (_, k): Pair => {
    const angle = Math.PI * 2 * (from + (turn * k) / sides);
    return [Math.cos(angle) * rx, y + Math.sin(angle) * ry];
  });

const BOARDS: readonly Shape[] = [
  round(0.29, 0.29, 14),
  // A shield.
  [
    [0, -0.32],
    [0.17, -0.2],
    [0.25, -0.02],
    [0.25, 0.25],
    [-0.25, 0.25],
    [-0.25, -0.02],
    [-0.17, -0.2],
  ],
  // An arch.
  [[0.23, -0.29], ...round(0.23, 0.23, 7, 0.05, 0, 0.5), [-0.23, -0.29]],
  // A wide leaf.
  round(0.33, 0.23, 14),
];

/** Convex pieces, and whether each has the second colour. */
type Emblem = readonly (readonly [shape: Shape, second?: boolean])[];

const mirror = (shape: Shape): Shape => shape.map(([o, y]): Pair => [-o, y]).toReversed();

const PAGE: Shape = [
  [0.012, -0.12],
  [0.17, -0.085],
  [0.17, 0.115],
  [0.012, 0.08],
];
const LEAF: Shape = [
  [0.01, -0.17],
  [0.1, -0.06],
  [0.105, 0.05],
  [0.01, 0.18],
];
const RAY = (turn: number): Shape => {
  const at = (r: number, side: number): Pair => {
    const angle = Math.PI * turn + side;
    return [Math.cos(angle) * r, Math.sin(angle) * r - 0.06];
  };
  return [at(0.105, -0.13), at(0.18, 0), at(0.105, 0.13)];
};
const SLIT = (o: number): Shape => [
  [o - 0.012, -0.045],
  [o + 0.008, -0.045],
  [o + 0.032, 0.05],
  [o + 0.012, 0.05],
];

const EMBLEMS: readonly Emblem[] = [
  // A leaf for the gardeners.
  [[LEAF], [mirror(LEAF), true]],
  // A cup with steam.
  [
    [
      [
        [-0.07, -0.11],
        [0.05, -0.11],
        [0.1, 0.05],
        [-0.12, 0.05],
      ],
    ],
    [
      [
        [-0.15, -0.145],
        [0.13, -0.145],
        [0.15, -0.122],
        [-0.17, -0.122],
      ],
    ],
    [
      [
        [0.09, -0.02],
        [0.15, 0],
        [0.15, 0.03],
        [0.095, 0.02],
      ],
    ],
    [
      [
        [-0.055, 0.075],
        [-0.035, 0.075],
        [-0.055, 0.17],
        [-0.075, 0.17],
      ],
      true,
    ],
    [
      [
        [0.015, 0.075],
        [0.035, 0.075],
        [0.015, 0.17],
        [-0.005, 0.17],
      ],
      true,
    ],
  ],
  // An open book.
  [[PAGE], [mirror(PAGE)], [PAGE.map(([o, y]): Pair => [o, y * 0.2 - 0.135]), true]],
  // A loaf.
  [[round(0.18, 0.105, 12)], [SLIT(-0.08), true], [SLIT(-0.01), true], [SLIT(0.06), true]],
  // The sun above the horizon.
  [
    [round(0.085, 0.085, 8, -0.06, 0, 0.5)],
    ...[0.08, 0.29, 0.5, 0.71, 0.92].map((turn): readonly [Shape] => [RAY(turn)]),
    [
      [
        [-0.18, -0.115],
        [0.18, -0.115],
        [0.18, -0.085],
        [-0.18, -0.085],
      ],
      true,
    ],
  ],
  // A vase.
  [
    [round(0.1, 0.105, 12, -0.05)],
    [
      [
        [-0.035, 0.03],
        [0.035, 0.03],
        [0.06, 0.13],
        [-0.06, 0.13],
      ],
    ],
    [
      [
        [-0.096, -0.07],
        [0.096, -0.07],
        [0.096, -0.04],
        [-0.096, -0.04],
      ],
      true,
    ],
  ],
  // A drop of water.
  [
    [
      [
        [0.1, -0.07],
        [0.075, 0.01],
        [0, 0.17],
        [-0.075, 0.01],
        [-0.1, -0.07],
        [-0.07, -0.145],
        [0, -0.17],
        [0.07, -0.145],
      ],
    ],
  ],
];

/** Convex pieces of a bicycle wheel. */
const WHEEL: Emblem = [
  [round(0.17, 0.17, 16)],
  [round(0.135, 0.135, 16), true],
  ...[0, 1, 2].map((k): readonly [Shape] => {
    const a = (k / 3) * Math.PI;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const at = (r: number, side: number): Pair => [c * r - n * side, n * r + c * side];
    return [[at(-0.15, -0.008), at(0.15, -0.008), at(0.15, 0.008), at(-0.15, 0.008)]];
  }),
  [round(0.035, 0.035, 8)],
];
const NOTES: Emblem = [
  [round(0.052, 0.04, 9, -0.1).map(([o, y]): Pair => [o - 0.085, y])],
  [round(0.052, 0.04, 9, -0.07).map(([o, y]): Pair => [o + 0.085, y])],
  [
    [
      [-0.053, -0.1],
      [-0.033, -0.1],
      [-0.033, 0.12],
      [-0.053, 0.12],
    ],
  ],
  [
    [
      [0.117, -0.07],
      [0.137, -0.07],
      [0.137, 0.15],
      [0.117, 0.15],
    ],
  ],
  [
    [
      [-0.053, 0.09],
      [0.137, 0.12],
      [0.137, 0.165],
      [-0.053, 0.135],
    ],
  ],
];
/** A heron that stands in the reeds. */
const HERON: Emblem = [
  [round(0.1, 0.055, 12, -0.01).map(([o, y]): Pair => [o + 0.03, y])],
  [
    [
      [-0.07, 0],
      [-0.035, 0.02],
      [-0.055, 0.13],
      [-0.085, 0.12],
    ],
  ],
  [round(0.034, 0.028, 8, 0.14).map(([o, y]): Pair => [o - 0.075, y])],
  [
    [
      [-0.19, 0.128],
      [-0.1, 0.125],
      [-0.1, 0.15],
    ],
    true,
  ],
  [
    [
      [0.02, -0.17],
      [0.034, -0.17],
      [0.034, -0.05],
      [0.02, -0.05],
    ],
    true,
  ],
  [
    [
      [0.056, -0.17],
      [0.07, -0.17],
      [0.07, -0.05],
      [0.056, -0.05],
    ],
    true,
  ],
];

/** A house with a heart in its wall. */
const HOUSE: Emblem = [
  [
    [
      [-0.13, -0.15],
      [0.13, -0.15],
      [0.13, 0.04],
      [-0.13, 0.04],
    ],
  ],
  [
    [
      [-0.185, 0.03],
      [0.185, 0.03],
      [0, 0.185],
    ],
  ],
  [round(0.038, 0.038, 8, -0.035).map(([o, y]): Pair => [o - 0.032, y]), true],
  [round(0.038, 0.038, 8, -0.035).map(([o, y]): Pair => [o + 0.032, y]), true],
  [
    [
      [0, -0.115],
      [0.066, -0.052],
      [0, -0.02],
      [-0.066, -0.052],
    ],
    true,
  ],
];
/** A kite, because the children made one. */
const KITE: Emblem = [
  [
    [
      [0.02, -0.08],
      [0.13, 0.08],
      [0.02, 0.18],
      [-0.09, 0.08],
    ],
  ],
  [
    [
      [0.012, -0.07],
      [0.028, -0.07],
      [0.028, 0.17],
      [0.012, 0.17],
    ],
    true,
  ],
  [
    [
      [-0.08, 0.072],
      [0.12, 0.072],
      [0.12, 0.088],
      [-0.08, 0.088],
    ],
    true,
  ],
  ...(
    [
      [0, -0.105],
      [-0.045, -0.14],
      [-0.1, -0.15],
    ] as const
  ).map(([o, y]): readonly [Shape] => [round(0.026, 0.018, 6, y).map(([a, b]) => [a + o, b])]),
];
/** A pot that is large enough for a whole quarter. */
const POT: Emblem = [
  [
    [
      [-0.1, -0.15],
      [0.1, -0.15],
      [0.14, -0.1],
      [0.14, 0.03],
      [-0.14, 0.03],
      [-0.14, -0.1],
    ],
  ],
  [
    [
      [-0.19, -0.01],
      [0.19, -0.01],
      [0.19, 0.02],
      [-0.19, 0.02],
    ],
  ],
  [
    [
      [-0.15, 0.045],
      [0.15, 0.045],
      [0.08, 0.1],
      [-0.08, 0.1],
    ],
  ],
  [round(0.025, 0.025, 8, 0.125)],
  [
    [
      [-0.14, -0.06],
      [0.14, -0.06],
      [0.14, -0.035],
      [-0.14, -0.035],
    ],
    true,
  ],
];
/** Mortar and pestle. */
const MORTAR: Emblem = [
  [
    [
      [0.03, 0],
      [0.12, 0.16],
      [0.085, 0.18],
      [-0.01, 0.02],
    ],
  ],
  [
    [
      [-0.05, -0.12],
      [0.05, -0.12],
      [0.12, -0.05],
      [0.14, 0.03],
      [-0.14, 0.03],
      [-0.12, -0.05],
    ],
  ],
  [
    [
      [-0.085, -0.155],
      [0.085, -0.155],
      [0.06, -0.12],
      [-0.06, -0.12],
    ],
  ],
  [
    [
      [-0.14, -0.005],
      [0.14, -0.005],
      [0.14, 0.015],
      [-0.14, 0.015],
    ],
    true,
  ],
];
/** The laughing mask of a puppet. */
const MASK: Emblem = [
  [
    [
      [0, -0.18],
      [0.09, -0.12],
      [0.145, 0],
      [0.15, 0.13],
      [0, 0.155],
      [-0.15, 0.13],
      [-0.145, 0],
      [-0.09, -0.12],
    ],
  ],
  [round(0.036, 0.024, 8, 0.055).map(([o, y]): Pair => [o - 0.065, y]), true],
  [round(0.036, 0.024, 8, 0.055).map(([o, y]): Pair => [o + 0.065, y]), true],
  [round(0.085, 0.075, 8, -0.035, 0.5, 0.5), true],
];

/** The sail of a boat, and the wave below it. */
const SAIL: Emblem = [
  [
    [
      [0.015, -0.07],
      [0.15, -0.07],
      [0.1, 0.04],
      [0.015, 0.18],
    ],
  ],
  [
    [
      [-0.125, -0.07],
      [-0.015, -0.07],
      [-0.015, 0.12],
    ],
    true,
  ],
  [
    [
      [-0.12, -0.145],
      [0.11, -0.145],
      [0.17, -0.09],
      [-0.17, -0.09],
    ],
  ],
];
/** Two seed leaves on a stalk, over water. */
const SPROUT: Emblem = [
  [
    [
      [-0.012, -0.09],
      [0.012, -0.09],
      [0.012, 0.06],
      [-0.012, 0.06],
    ],
  ],
  [round(0.075, 0.045, 10, 0.085).map(([o, y]): Pair => [o + 0.078, y + o * 0.4])],
  [round(0.075, 0.045, 10, 0.085).map(([o, y]): Pair => [o - 0.078, y - o * 0.4])],
  ...[-0.105, -0.15].map((y): readonly [Shape, boolean] => [
    [
      [-0.15, y - 0.012],
      [0.15, y - 0.012],
      [0.15, y + 0.012],
      [-0.15, y + 0.012],
    ],
    true,
  ]),
];
/** A star with a small one beside it. */
const STAR: Emblem = [
  ...[0, 1, 2, 3, 4].map((k): readonly [Shape] => {
    const at = (r: number, turn: number): Pair => {
      const angle = Math.PI * (0.5 + (k * 2 + turn) / 5);
      return [Math.cos(angle) * r - 0.02, Math.sin(angle) * r - 0.02];
    };
    return [[at(0, 0), at(0.068, -1), at(0.17, 0), at(0.068, 1)]];
  }),
  [round(0.03, 0.03, 8, 0.13).map(([o, y]): Pair => [o + 0.12, y]), true],
];
/** A bottle and the bubble that was blown for the next one. */
const BOTTLE: Emblem = [
  [
    [
      [-0.12, -0.15],
      [0, -0.15],
      [0.02, -0.12],
      [0.02, 0.01],
      [-0.035, 0.07],
      [-0.085, 0.07],
      [-0.14, 0.01],
      [-0.14, -0.12],
    ],
  ],
  [
    [
      [-0.08, 0.07],
      [-0.04, 0.07],
      [-0.04, 0.16],
      [-0.08, 0.16],
    ],
  ],
  [round(0.065, 0.065, 12, -0.03).map(([o, y]): Pair => [o + 0.11, y]), true],
  [
    [
      [-0.12, -0.1],
      [0, -0.1],
      [0, -0.045],
      [-0.12, -0.045],
    ],
    true,
  ],
];
/** A shirt on its hanger. */
const SHIRT: Emblem = [
  [
    [
      [-0.085, -0.15],
      [0.085, -0.15],
      [0.085, 0.07],
      [-0.085, 0.07],
    ],
  ],
  ...([1, -1] as const).map((way): readonly [Shape] => {
    const sleeve: Shape = [
      [0.17, -0.03],
      [0.19, 0.03],
      [0.06, 0.1],
      [0.06, 0.01],
    ];
    return [way > 0 ? sleeve : mirror(sleeve)];
  }),
  [round(0.04, 0.05, 8, 0.085, 0.5, 0.5), true],
  [round(0.022, 0.022, 8, 0.15), true],
];
/** A sheet of paper with a large letter. */
const LETTER: Emblem = [
  [
    [
      [-0.13, -0.165],
      [0.13, -0.165],
      [0.13, 0.165],
      [-0.13, 0.165],
    ],
  ],
  [
    [
      [-0.085, -0.02],
      [-0.055, -0.02],
      [0.015, 0.13],
      [-0.015, 0.13],
    ],
    true,
  ],
  [
    [
      [0.055, -0.02],
      [0.085, -0.02],
      [0.015, 0.13],
      [-0.015, 0.13],
    ],
    true,
  ],
  [
    [
      [-0.05, 0.02],
      [0.05, 0.02],
      [0.04, 0.045],
      [-0.04, 0.045],
    ],
    true,
  ],
  ...[-0.075, -0.12].map((y): readonly [Shape, boolean] => [
    [
      [-0.09, y - 0.009],
      [0.09, y - 0.009],
      [0.09, y + 0.009],
      [-0.09, y + 0.009],
    ],
    true,
  ]),
];
/** A mast that sends out waves. */
const MAST: Emblem = [
  [
    [
      [-0.07, -0.17],
      [-0.045, -0.17],
      [0.01, 0.06],
      [-0.01, 0.06],
    ],
  ],
  [
    [
      [0.045, -0.17],
      [0.07, -0.17],
      [0.01, 0.06],
      [-0.01, 0.06],
    ],
  ],
  [
    [
      [-0.045, -0.09],
      [0.045, -0.09],
      [0.04, -0.068],
      [-0.04, -0.068],
    ],
  ],
  [round(0.03, 0.03, 10, 0.075)],
  ...[0.09, 0.15].flatMap((r) =>
    [0, 1].flatMap((side) =>
      [-1, 0, 1].map((k): readonly [Shape, boolean] => {
        const at = (q: number, turn: number): Pair => {
          const angle = Math.PI * side + (k + turn) * 0.36;
          return [Math.cos(angle) * q, 0.075 + Math.sin(angle) * q];
        };
        return [[at(r, -0.5), at(r + 0.02, -0.5), at(r + 0.02, 0.5), at(r, 0.5)], true];
      }),
    ),
  ),
];
/** A spinning top. */
const TOP_TOY: Emblem = [
  [
    [
      [0, -0.175],
      [0.13, 0.0],
      [0.145, 0.05],
      [-0.145, 0.05],
      [-0.13, 0.0],
    ],
  ],
  [
    [
      [-0.145, 0.05],
      [0.145, 0.05],
      [0.08, 0.095],
      [-0.08, 0.095],
    ],
    true,
  ],
  [
    [
      [-0.016, 0.095],
      [0.016, 0.095],
      [0.016, 0.175],
      [-0.016, 0.175],
    ],
  ],
  [
    [
      [-0.093, -0.05],
      [0.093, -0.05],
      [0.112, -0.024],
      [-0.112, -0.024],
    ],
    true,
  ],
];

/** The signs of the houses that everybody can enter say what is behind the door. */
const TRADES: Record<RoomKind, Emblem> = {
  seeds: EMBLEMS[0]!,
  cafe: EMBLEMS[1]!,
  library: EMBLEMS[2]!,
  bakery: EMBLEMS[3]!,
  pottery: EMBLEMS[5]!,
  workshop: WHEEL,
  music: NOTES,
  study: HERON,
  home: HOUSE,
  school: KITE,
  kitchen: POT,
  herbs: MORTAR,
  bath: EMBLEMS.at(-1)!,
  theatre: MASK,
  sails: SAIL,
  farm: SPROUT,
  stars: STAR,
  glass: BOTTLE,
  swap: SHIRT,
  print: LETTER,
  radio: MAST,
  toys: TOP_TOY,
};

export function drawHangingSign(
  pen: Pen,
  s: number,
  y: number,
  metal: Paint,
  glaze: readonly [Paint, Paint],
  /** Two picks between 0 and 1, or the trade of an open house. */
  form: number,
  picture: number | RoomKind,
): void {
  const o = 0.5;
  const board = BOARDS[Math.floor(form * BOARDS.length)]!;
  const emblem =
    typeof picture === 'string' ? TRADES[picture] : EMBLEMS[Math.floor(picture * EMBLEMS.length)]!;
  const flat = (shape: Shape, hand: number, away: number, scale = 1): void => {
    const first = pen.out.vertices;
    for (const [a, b] of shape) {
      pen.v(s + hand * away, y + b * scale, o + a * scale, hand, 0, 0, a, b);
    }
    for (let i = 1; i < shape.length - 1; i++) {
      if (hand > 0) pen.out.triangle(first, first + i + 1, first + i);
      else pen.out.triangle(first, first + i, first + i + 1);
    }
  };
  for (const hand of [-1, 1]) {
    use(pen, metal, 0.9, 0.4);
    flat(board, hand, 0.026);
    use(pen, glaze[0], 0.95, 0.4);
    flat(board, hand, 0.032, 0.9);
    pen.detail(() => {
      for (const [shape, second] of emblem) {
        use(pen, second ? glaze[1] : CREAM, 1, 0.4);
        flat(shape, hand, second ? 0.044 : 0.04);
      }
    });
  }
  use(pen, metal, 0.85, 0.4);
  board.forEach(([a, b], i) => {
    const [c, d] = board[(i + 1) % board.length]!;
    pen.quad(
      [s - 0.026, y + b, o + a],
      [s - 0.026, y + d, o + c],
      [s + 0.026, y + d, o + c],
      [s + 0.026, y + b, o + a],
    );
  });
  // An arm with a scroll below it, and two short rods for the board.
  const arm = y + 0.42;
  const line = (points: readonly Spot[], r: number, sides: number): void =>
    pen.tube(points, r, sides);
  line(
    [
      [s, arm, 0],
      [s, arm + 0.012, o * 0.6],
      [s, arm, o + 0.27],
    ],
    0.015,
    5,
  );
  drawBracket(pen, s, arm - 0.02, 0.3, 0.3, metal, 0.02);
  pen.detail(() => {
    use(pen, metal, 0.85, 0.4);
    for (const side of [-0.12, 0.12]) {
      line(
        [
          [s, y + 0.2, o + side],
          [s, arm, o + side],
        ],
        0.007,
        3,
      );
    }
    pen.block(s - 0.035, s + 0.035, arm - 0.1, arm + 0.1, 0, 0.018, FRONT | LEFT | RIGHT | TOP);
    use(pen, BRASS_KNOB, 0.95, 0.3);
    drawKnob(pen, s, arm, o + 0.262, 0.026, 0.03);
  });
}

const CREAM = paint('ceramic', [1.12, 1.06, 0.92], 0.15);
const BRASS_KNOB = paint('brass', [1, 1, 1], 0.2);
