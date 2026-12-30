import type { Random } from '../../random.ts';
import { bolt, iron, leather, orb, rubber, slab, steel } from '../../street/craft.ts';
import type { Board } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { hoop, pole } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { CREAM, UP, cut, grown, mirrored, onWall, round, shift, strip } from './workshop-things.ts';

/** Tools that hang on a painted board. Each has its place, which shows when it is gone. */

interface Part {
  paint: (d: Draft) => void;
  line: readonly Vec2[];
  thick: number;
  /** How far it stands out from the board. */
  out?: number;
  bevel?: number;
}
type Tool = readonly Part[];

const dye =
  (tint: Vec3) =>
  (d: Draft): void =>
    void d.use('ceramic', tint, 0.1, 0.3);
const oak = (d: Draft): void => wood(d, 0.35);
const dark = (d: Draft): void => void d.use('beam', [0.62, 0.42, 0.3], 0.15, 0.7);
const [TEAL, CORAL, SUN, SKY] = ACCENTS as [Vec3, Vec3, Vec3, Vec3];

/** All outlines hang down from the hook at 0, 0. */
const hammer = (size: number, head = steel): Tool => [
  { paint: oak, line: strip(0, -0.32 * size, 0.005, 0.014, 0.011), thick: 0.022, bevel: 0.006 },
  {
    paint: head,
    line: [
      [-0.062 * size, -0.022],
      [0.05 * size, -0.018],
      [0.066 * size, -0.026],
      [0.066 * size, 0.02],
      [0.05 * size, 0.012],
      [-0.03 * size, 0.014],
      [-0.066 * size, 0.004],
    ],
    thick: 0.032,
    bevel: 0.006,
  },
];

const saw = (long: number): Tool => [
  {
    paint: steel,
    line: [
      [-0.062, -long],
      [-0.02, -long],
      [0.062, -0.1],
      [-0.062, -0.1],
    ],
    thick: 0.002,
    out: 0.008,
  },
  {
    paint: oak,
    line: [
      [-0.05, -0.13],
      [0.055, -0.12],
      [0.06, -0.02],
      [0.03, 0.005],
      [0.012, -0.035],
      [-0.03, -0.04],
      [-0.055, -0.01],
      [-0.07, -0.04],
    ],
    thick: 0.022,
    bevel: 0.006,
  },
];

const spanner = (long: number): Tool => {
  const r = 0.011 + long * 0.045;
  const w = 0.004 + long * 0.02;
  return [
    {
      paint: steel,
      line: [
        [-w, -long + r],
        [-r * 1.05, -long - r * 0.1],
        [-r * 0.9, -long - r],
        [-r * 0.4, -long - r * 1.1],
        [-r * 0.45, -long - r * 0.2],
        [r * 0.45, -long - r * 0.2],
        [r * 0.4, -long - r * 1.1],
        [r * 0.9, -long - r],
        [r * 1.05, -long - r * 0.1],
        [w, -long + r],
        [w, -r * 1.2],
        [r, -r * 0.4],
        [r * 0.7, r * 0.6],
        [-r * 0.7, r * 0.6],
        [-r, -r * 0.4],
        [-w, -r * 1.2],
      ],
      thick: 0.008,
      bevel: 0.0015,
    },
  ];
};

const driver = (long: number, tint: Vec3): Tool => [
  { paint: dye(tint), line: strip(0, -0.1, 0, 0.012, 0.014), thick: 0.026, bevel: 0.007 },
  { paint: steel, line: strip(0, -0.1 - long, -0.1, 0.0035), thick: 0.007, out: 0.009 },
];

const chisel = (wide: number): Tool => [
  { paint: oak, line: strip(0, -0.13, 0, 0.01, 0.014), thick: 0.026, bevel: 0.007 },
  { paint: steel, line: strip(0, -0.27, -0.13, wide, wide * 0.8), thick: 0.006, out: 0.01 },
];

const pliers = (tint: Vec3): Tool => [
  {
    paint: steel,
    line: mirrored([
      [0.004, 0.012],
      [0.013, -0.02],
      [0.02, -0.045],
      [0.012, -0.062],
    ]).toReversed(),
    thick: 0.014,
    bevel: 0.003,
  },
  ...[1, -1].map((s): Part => {
    const line: Vec2[] = [
      [0.002, -0.056],
      [0.012, -0.05],
      [0.032, -0.1],
      [0.03, -0.175],
      [0.019, -0.178],
      [0.018, -0.11],
    ];
    return {
      paint: dye(tint),
      line: s > 0 ? line.toReversed() : line.map(([a, b]): Vec2 => [-a, b]),
      thick: 0.015,
      bevel: 0.004,
    };
  }),
];

const square: Tool = [
  {
    paint: steel,
    line: [
      [-0.02, -0.3],
      [0.012, -0.3],
      [0.012, -0.03],
      [-0.02, -0.03],
    ],
    thick: 0.003,
    out: 0.008,
  },
  { paint: dark, line: strip(0.045, -0.04, 0.006, 0.07), thick: 0.02, bevel: 0.003 },
];

const level: Tool = [
  { paint: dye(SUN), line: strip(0, -0.62, 0.01, 0.028), thick: 0.022, bevel: 0.003 },
  { paint: dye([0.5, 0.85, 0.3]), line: strip(0, -0.35, -0.27, 0.012), thick: 0.003, out: 0.021 },
  { paint: dye([0.5, 0.85, 0.3]), line: strip(0, -0.09, -0.05, 0.016), thick: 0.003, out: 0.021 },
];

/** Clamp with a fixed jaw at the top and one that slides. */
export const clamp = (long: number, open: number, tint: Vec3): Tool => [
  { paint: steel, line: strip(-0.045, -long, 0.012, 0.009), thick: 0.007, out: 0.008 },
  { paint: dye(tint), line: strip(0.01, -0.012, 0.012, 0.06), thick: 0.022, bevel: 0.004 },
  {
    paint: dye(tint),
    line: strip(0.01, -open - 0.013, -open + 0.013, 0.06),
    thick: 0.024,
    bevel: 0.004,
  },
  { paint: steel, line: strip(0.05, -open - 0.1, -open + 0.05, 0.0055), thick: 0.011, out: 0.006 },
  { paint: oak, line: strip(0.05, -open - 0.19, -open - 0.09, 0.014), thick: 0.026, bevel: 0.007 },
];

const hacksaw: Tool = [
  {
    paint: dye(CORAL),
    line: [
      [-0.035, -0.4],
      [0.055, -0.4],
      [0.055, -0.1],
      [-0.035, -0.1],
      [-0.035, -0.115],
      [0.04, -0.115],
      [0.04, -0.385],
      [-0.035, -0.385],
    ],
    thick: 0.012,
    out: 0.004,
  },
  { paint: steel, line: strip(-0.028, -0.4, -0.1, 0.006), thick: 0.002, out: 0.009 },
  { paint: dark, line: strip(-0.01, -0.12, 0.008, 0.017, 0.02), thick: 0.026, bevel: 0.006 },
];

const shears: Tool = [1, -1].flatMap((s): Part[] => [
  { paint: dye(TEAL), line: round(s * 0.024, -0.02, 0.026, 8, 1.3), thick: 0.01, bevel: 0.003 },
  {
    paint: steel,
    line: [
      [s * 0.012 - 0.007, -0.05],
      [-s * 0.004, -0.23],
      [s * 0.012 + 0.007, -0.05],
    ],
    thick: 0.004 + s * 0.001,
    out: 0.003,
  },
]);

const file = (long: number, wide: number): Tool => [
  { paint: oak, line: strip(0, -0.1, 0, 0.009, 0.013), thick: 0.024, bevel: 0.006 },
  { paint: iron, line: strip(0, -0.1 - long, -0.1, wide * 0.6, wide), thick: 0.006, out: 0.009 },
];

const brush = (wide: number, tint: Vec3): Tool => [
  { paint: dye(tint), line: strip(0, -0.13, 0, 0.014, 0.008), thick: 0.016, bevel: 0.005 },
  { paint: brass, line: strip(0, -0.16, -0.125, wide), thick: 0.018 },
  { paint: leather, line: strip(0, -0.22, -0.16, wide * 0.85, wide), thick: 0.014, out: 0.002 },
];

/** Key with six edges, bent at its end. */
const key = (long: number): Tool => {
  const w = 0.002 + long * 0.018;
  return [
    {
      paint: steel,
      line: [
        [-w, -long],
        [long * 0.35, -long],
        [long * 0.35, -long + w * 2],
        [w, -long + w * 2],
        [w, 0],
        [-w, 0],
      ],
      thick: w * 2,
    },
  ];
};

/** Paints the place of a tool on the board and hangs it there, unless somebody works with it. */
export function hang(d: Draft, board: Board, tool: Tool, shade?: Vec3, gone = false): void {
  if (shade) {
    d.use('plaster', shade, 0.05, 0.4);
    for (const { line } of tool) cut(d, board, grown(line, 0.013), 0.0025);
  }
  steel(d);
  const n = shift(board, 0, 0, 1).o.map((v, i) => v - board.o[i]!) as unknown as Vec3;
  bolt(d, board.o, n, 0.005, 0.024);
  if (gone) return;
  for (const { paint, line, thick, out = 0, bevel } of tool) {
    paint(d);
    cut(d, shift(board, 0, 0, out + 0.004), line, thick, bevel === undefined ? {} : { bevel });
  }
}

/** Which tool hangs where on its board: from the middle to the right, and up. */
type Row = readonly (readonly [tool: Tool, a: number, b: number])[];

const BOARDS: readonly Row[] = [
  // For wood
  [
    [saw(0.56), -0.66, 0.5],
    [saw(0.46), -0.48, 0.5],
    [hammer(1), -0.29, 0.5],
    [hammer(0.8), -0.12, 0.5],
    [hammer(1.25, oak), 0.07, 0.5],
    [square, 0.24, 0.5],
    [level, 0.44, 0.5],
    [saw(0.4), 0.62, 0.5],
    ...[0.013, 0.011, 0.009, 0.006, 0.004].map(
      (w, k) => [chisel(w), -0.32 + k * 0.075, 0.02] as const,
    ),
    [shears, 0.18, 0.02],
    ...[0.2, 0.18, 0.16, 0.13].map(
      (l, k) => [file(l, 0.013 - k * 0.002), -0.64 + k * 0.08, -0.2] as const,
    ),
    ...[0.034, 0.026, 0.02, 0.014].map(
      (w, k) => [brush(w, ACCENTS[(k + 2) % 5]!), -0.26 + k * 0.095, -0.32] as const,
    ),
    [hammer(0.7, oak), 0.28, -0.28],
    [square, 0.6, -0.12],
  ],
  // For metal
  [
    ...[0.3, 0.27, 0.24, 0.215, 0.19, 0.17, 0.15, 0.13].map(
      (long, k) => [spanner(long), -0.66 + k * 0.078, 0.5 - k * 0.012] as const,
    ),
    [hacksaw, 0.13, 0.5],
    [pliers(CORAL), 0.31, 0.5],
    [pliers(SKY), 0.43, 0.5],
    [pliers(SUN), 0.55, 0.5],
    [pliers(TEAL), 0.67, 0.5],
    ...[0.16, 0.14, 0.12, 0.1, 0.09, 0.08, 0.07].map(
      (long, k) => [driver(long, ACCENTS[k % 5]!), -0.66 + k * 0.062, 0.06] as const,
    ),
    [spanner(0.36), 0.35, 0.18],
    [hammer(0.7), 0.52, 0.2],
    [pliers(CORAL), 0.68, 0.2],
    ...[0.2, 0.17, 0.145, 0.12, 0.1, 0.08].map(
      (long, k) => [key(long), -0.66 + k * 0.095, -0.3] as const,
    ),
    [shears, 0.02, -0.18],
    ...[0.2, 0.17, 0.14].map(
      (l, k) => [file(l, 0.011 - k * 0.002), 0.16 + k * 0.08, -0.24] as const,
    ),
    [hammer(0.85), 0.52, -0.22],
    [pliers(SUN), 0.69, -0.18],
  ],
  // To hold and to bind
  [
    [clamp(0.78, 0.42, CORAL), -0.64, 0.5],
    [clamp(0.66, 0.3, TEAL), -0.46, 0.5],
    [clamp(0.54, 0.24, CORAL), -0.28, 0.5],
    [clamp(0.42, 0.16, TEAL), -0.1, 0.5],
    [clamp(0.32, 0.1, CORAL), 0.08, 0.5],
    [shears, 0.26, 0.5],
    [shears, 0.38, 0.5],
  ],
];

/** Width of a board. */
export const BOARD = 1.66;

/** Boards with the tools of the quarter, side by side. They hang on the wall behind x = 0. */
export function toolWall(
  d: Draft,
  rng: Random,
  boards: readonly number[],
  low: number,
  high: number,
): void {
  const middle = (low + high) / 2;
  const half = BOARD / 2;
  const tints: readonly Vec3[] = [
    [0.07, 0.2, 0.2],
    [0.09, 0.17, 0.25],
    [0.24, 0.1, 0.07],
  ];
  boards.forEach((kind, k) => {
    const z = (boards.length / 2 - k - 0.5) * BOARD;
    d.use('plaster', tints[kind]!, 0.1, 0.3);
    slab(d, 0.012, low, z, 0.012, high, half - 0.03, 0, { bevel: 0 });
    wood(d, k * 0.3);
    for (const y of [low, high]) slab(d, 0.018, y - 0.022, z, 0.018, y + 0.022, half - 0.005);
    for (const s of [-1, 1])
      slab(d, 0.018, low + 0.022, z + s * (half - 0.022), 0.018, high - 0.022, 0.017);
    const board = onWall(0.024, middle, z);
    const shade: Vec3 = kind === 2 ? [0.9, 0.62, 0.3] : CREAM;
    for (const [tool, a, b] of BOARDS[kind]!)
      hang(d, shift(board, a, b), tool, shade, rng.chance(0.09));
    if (kind === 2) sundries(d, board);
  });
}

/** Tape, the chain of a bicycle and a hand drill. */
function sundries(d: Draft, board: Board): void {
  for (const [k, tint] of [SUN, CREAM, CORAL, SKY, [0.12, 0.12, 0.13] as Vec3].entries()) {
    d.use('ceramic', tint, 0.05, 0.3);
    const at = shift(board, 0.56, 0.48 - k * 0.135, 0.03).o;
    pole(d, hoop(...at, 0.042, 12, [0, 0, -1], UP), 0.016, 4, [1, 0, 0]);
  }
  rubber(d);
  const loop = Array.from({ length: 19 }, (_, i): Vec3 => {
    const t = (i / 18) * Math.PI * 2;
    return shift(board, 0.34 + Math.sin(t) * 0.055, -0.38 + 0.18 * Math.cos(t), 0.012).o;
  });
  pole(d, loop, 0.006, 4, [1, 0, 0]);
  handDrill(d, shift(board, 0.08, -0.06, 0.035).o);
}

/** Old hand drill with a crank. It hangs from its handle. */
function handDrill(d: Draft, o: Vec3): void {
  const at = (y: number, z = 0): Vec3 => [o[0], o[1] + y, o[2] + z];
  steel(d);
  d.tube([at(-0.04), at(-0.36)], 0.008, 6);
  d.tube([at(-0.36), at(-0.45)], 0.004, 4);
  d.use('ceramic', CORAL, 0.1, 0.3);
  pole(d, hoop(...at(-0.17, -0.055), 0.05, 12, [0, 0, 1], UP), 0.007, 4, [-1, 0, 0]);
  iron(d);
  d.tube([at(-0.17, -0.055), at(-0.23, -0.13)], 0.006, 4);
  wood(d, 0.4);
  d.tube([at(0.02), at(0.005), at(-0.05)], (t) => (t === 0 ? 0.008 : 0.017), 7);
  orb(d, o[0] + 0.02, o[1] - 0.23, o[2] - 0.13, 0.017, { sides: 6, rows: 4 });
}
