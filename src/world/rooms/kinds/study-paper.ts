import { cross, strokes, type Board } from '../../street/craft.ts';
import { face, TAU } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { matt, type Flat } from './study-animals.ts';

/** Drawings, notes and maps on sheets of paper. */

const PAPER: Vec3 = [0.95, 0.92, 0.82];

export const INK: Vec3 = [0.1, 0.12, 0.16];

/** A sheet that lies on something. Whoever reads it looks along `turn`. */
export const lying = (x: number, y: number, z: number, turn: number): Board => ({
  o: [x, y, z],
  right: [-Math.sin(turn), 0, Math.cos(turn)],
  up: [Math.cos(turn), 0, Math.sin(turn)],
});

/** A sheet on a wall that looks along x, a little askew. */
export const hanging = (x: number, y: number, z: number, lean = 0): Board => {
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  return { o: [x, y, z], right: [0, s, -c], up: [0, c, s] };
};

/** Place on a sheet, counted from its middle, and its height above it. */
export const onBoard = ({
  o,
  right,
  up,
}: Board): ((x: number, y: number, lift: number) => Vec3) => {
  const n = cross(right, up);
  return (x, y, lift) => [
    o[0] + right[0] * x + up[0] * y + n[0] * lift,
    o[1] + right[1] * x + up[1] * y + n[1] * lift,
    o[2] + right[2] * x + up[2] * y + n[2] * lift,
  ];
};

/** Plain area on a board. */
export function sheet(
  d: Draft,
  b: Board,
  wide: number,
  high: number,
  tint: Vec3 = PAPER,
  [x, y, lift]: Vec3 = [0, 0, 0.001],
): void {
  const at = onBoard(b);
  const [w, h] = [wide / 2, high / 2];
  matt(d, tint);
  d.quad(
    at(x - w, y - h, lift),
    at(x + w, y - h, lift),
    at(x + w, y + h, lift),
    at(x - w, y + h, lift),
  );
}

/** Line drawings for paper and slate. They look to the right and are about 1 tall or wide. */
export type Sketch = 'heron' | 'kingfisher' | 'frog' | 'dragonfly';

interface Drawing {
  /** Closed areas for watercolour, from back to front. */
  washes: readonly { tint: Vec3; area: readonly Flat[] }[];
  lines: readonly (readonly Flat[])[];
}

const ring = (x: number, y: number, r: number, n = 10): Flat[] =>
  Array.from({ length: n + 1 }, (_, i): Flat => {
    const a = (i / n) * TAU;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

const closed = (area: readonly Flat[]): Flat[] => [...area, area[0]!];

const HERON_BODY: readonly Flat[] = [
  [0.16, 0.965],
  [0.1, 0.94],
  [0.045, 0.87],
  [0.02, 0.78],
  [0.07, 0.68],
  [0.06, 0.6],
  [-0.06, 0.55],
  [-0.2, 0.45],
  [-0.33, 0.33],
  [-0.2, 0.36],
  [-0.05, 0.35],
  [0.08, 0.41],
  [0.16, 0.52],
  [0.175, 0.64],
  [0.105, 0.76],
  [0.105, 0.83],
  [0.16, 0.885],
  [0.22, 0.9],
  [0.23, 0.95],
];

/** Wing of a dragonfly as seen from above. */
const wingOf = (x: number, y: number, tx: number, ty: number, w: number): Flat[] => {
  const [dx, dy] = [tx - x, ty - y];
  const l = Math.hypot(dx, dy);
  const [nx, ny] = [(-dy / l) * w, (dx / l) * w];
  return [
    [x, y],
    [x + dx * 0.3 + nx * 0.6, y + dy * 0.3 + ny * 0.6],
    [x + dx * 0.75 + nx, y + dy * 0.75 + ny],
    [tx, ty],
    [x + dx * 0.8 - nx * 0.7, y + dy * 0.8 - ny * 0.7],
    [x + dx * 0.35 - nx * 0.5, y + dy * 0.35 - ny * 0.5],
  ];
};

const WINGS: readonly Flat[][] = [
  wingOf(0.02, 0.72, 0.5, 0.86, 0.05),
  wingOf(0.02, 0.66, 0.46, 0.55, 0.065),
  wingOf(-0.02, 0.72, -0.5, 0.86, -0.05),
  wingOf(-0.02, 0.66, -0.46, 0.55, -0.065),
];

const DRAGONFLY_BODY: readonly Flat[] = [
  [0.02, 0.6],
  [0.014, 0.04],
  [-0.014, 0.04],
  [-0.02, 0.6],
  [-0.045, 0.7],
  [0, 0.82],
  [0.045, 0.7],
];

const FROG_BODY: readonly Flat[] = [
  [-0.42, 0.1],
  [-0.4, 0.24],
  [-0.2, 0.4],
  [0.05, 0.52],
  [0.18, 0.55],
  [0.21, 0.63],
  [0.29, 0.62],
  [0.32, 0.54],
  [0.46, 0.46],
  [0.44, 0.38],
  [0.28, 0.34],
  [0.22, 0.22],
  [0, 0.12],
];

const FROG_THIGH: readonly Flat[] = [
  [-0.42, 0.1],
  [-0.36, 0.28],
  [-0.12, 0.32],
  [0.02, 0.2],
  [-0.14, 0.1],
];

const FISHER_BODY: readonly Flat[] = [
  [-0.36, 0.02],
  [-0.3, 0.2],
  [-0.2, 0.42],
  [-0.06, 0.6],
  [-0.02, 0.76],
  [0.1, 0.84],
  [0.22, 0.78],
  [0.25, 0.68],
  [0.18, 0.58],
  [0.2, 0.42],
  [0.1, 0.24],
  [-0.08, 0.14],
  [-0.24, 0.1],
];

const SKETCHES: Record<Sketch, Drawing> = {
  heron: {
    washes: [
      { tint: [0.52, 0.6, 0.68], area: HERON_BODY },
      {
        tint: [0.2, 0.24, 0.32],
        area: [
          [0.03, 0.55],
          [-0.02, 0.45],
          [-0.16, 0.38],
          [-0.33, 0.33],
          [-0.2, 0.45],
          [-0.08, 0.53],
        ],
      },
      {
        tint: [0.86, 0.5, 0.14],
        area: [
          [0.22, 0.9],
          [0.47, 0.9],
          [0.23, 0.95],
        ],
      },
    ],
    lines: [
      closed(HERON_BODY),
      [
        [0.07, 0.57],
        [-0.02, 0.45],
        [-0.16, 0.38],
        [-0.33, 0.33],
      ],
      [
        [0, 0.52],
        [-0.12, 0.44],
        [-0.24, 0.375],
      ],
      [
        [0.23, 0.95],
        [0.47, 0.9],
        [0.22, 0.9],
      ],
      [
        [0.15, 0.955],
        [0.02, 0.92],
        [-0.09, 0.85],
      ],
      ring(0.185, 0.93, 0.01),
      [
        [0, 0.37],
        [0.02, 0.2],
        [-0.01, 0],
        [0.07, -0.005],
      ],
      [
        [0.06, 0.4],
        [0.1, 0.22],
        [0.06, 0.02],
        [0.14, 0.01],
      ],
      [
        [-0.34, -0.03],
        [-0.12, -0.02],
        [0.12, -0.035],
        [0.36, -0.02],
      ],
      [
        [-0.2, -0.07],
        [0.05, -0.065],
        [0.26, -0.075],
      ],
    ],
  },
  kingfisher: {
    washes: [
      { tint: [0.04, 0.4, 0.66], area: FISHER_BODY },
      {
        tint: [0.9, 0.42, 0.12],
        area: [
          [0.18, 0.58],
          [0.2, 0.42],
          [0.1, 0.24],
          [-0.08, 0.16],
          [0.04, 0.36],
          [0.08, 0.54],
        ],
      },
    ],
    lines: [
      closed(FISHER_BODY),
      [
        [0.24, 0.76],
        [0.62, 0.7],
        [0.25, 0.69],
      ],
      ring(0.15, 0.74, 0.02),
      [
        [0.02, 0.56],
        [0.04, 0.38],
        [-0.1, 0.22],
        [-0.26, 0.1],
      ],
      [
        [-0.5, 0.16],
        [-0.1, 0.12],
        [0.2, 0.13],
        [0.55, 0.06],
      ],
      [
        [-0.5, 0.11],
        [-0.1, 0.06],
        [0.2, 0.08],
        [0.55, 0.02],
      ],
    ],
  },
  frog: {
    washes: [
      { tint: [0.36, 0.58, 0.2], area: FROG_BODY },
      { tint: [0.24, 0.44, 0.12], area: FROG_THIGH },
    ],
    lines: [
      closed(FROG_BODY),
      closed(FROG_THIGH),
      ring(0.25, 0.575, 0.03),
      [
        [0.46, 0.45],
        [0.32, 0.43],
        [0.24, 0.46],
      ],
      [
        [-0.14, 0.09],
        [-0.36, 0.05],
        [0.1, 0.04],
      ],
      [
        [0.22, 0.24],
        [0.26, 0.1],
        [0.22, 0.03],
        [0.4, 0.03],
      ],
      [
        [-0.55, 0],
        [0, -0.03],
        [0.55, 0],
      ],
    ],
  },
  dragonfly: {
    washes: [
      ...WINGS.map((area) => ({ tint: [0.68, 0.84, 0.86] as Vec3, area })),
      { tint: [0.06, 0.42, 0.54], area: DRAGONFLY_BODY },
    ],
    lines: [
      ...WINGS.map(closed),
      closed(DRAGONFLY_BODY),
      ring(-0.03, 0.83, 0.03),
      ring(0.03, 0.83, 0.03),
      ...[0.14, 0.24, 0.34, 0.44, 0.54].map((y): Flat[] => [
        [-0.017, y],
        [0.017, y],
      ]),
    ],
  },
};

/** Thin areas of colour on a sheet. `at` tells where a point of the drawing lies. */
function wash(
  d: Draft,
  sketch: Sketch,
  at: (x: number, y: number, lift: number) => Vec3,
  normal: Vec3,
): void {
  for (const [k, { tint, area }] of SKETCHES[sketch].washes.entries()) {
    matt(d, tint);
    face(
      d,
      area.map(([x, y]) => at(x, y, 0.0006 + k * 0.0003)),
      ...normal,
    );
  }
}

/** Drawing of an animal on a sheet. The foot of the animal lies at `x` and `y`. */
export function drawing(
  d: Draft,
  b: Board,
  sketch: Sketch,
  size: number,
  { x = 0, y = 0, colour = true, ink = INK, half = 0.0016 } = {},
): void {
  const at = onBoard(b);
  const n = cross(b.right, b.up);
  if (colour) wash(d, sketch, (u, v, l) => at(x + u * size, y + v * size, 0.0015 + l), n);
  matt(d, ink);
  strokes(
    d,
    { ...b, o: at(x, y, colour ? 0.004 : 0.001) },
    SKETCHES[sketch].lines as (readonly (readonly [number, number])[])[],
    half,
    size,
  );
}

/** Lines that look like writing. */
export function scribble(
  rng: Random,
  left: number,
  y: number,
  long: number,
  size: number,
): (readonly [number, number])[][] {
  const words: (readonly [number, number])[][] = [];
  let x = left;
  while (x < left + long - size * 2) {
    const count = rng.int(4, 9);
    words.push(
      Array.from({ length: count }, (_, k) => [
        x + k * size * 0.34,
        y + (k % 2 ? size * rng.range(0.4, rng.chance(0.3) ? 1.4 : 0.8) : 0),
      ]),
    );
    x += count * size * 0.34 + size * 0.6;
  }
  return words;
}

/** Rows of a slate on which everybody counts what they have seen today. */
export function tally(rng: Random): [number, number][][] {
  const lines: [number, number][][] = scribble(rng, -0.42, 0.36, 0.9, 0.075).map((line) =>
    line.map(([a, b]) => [a, b]),
  );
  lines.push([
    [-0.45, 0.32],
    [0.5, 0.325],
  ]);
  for (const [row, count] of [7, 3, 12, 9].entries()) {
    const y = 0.13 - row * 0.165;
    const kind = (['heron', 'kingfisher', 'frog', 'dragonfly'] as const)[row]!;
    for (const line of SKETCHES[kind].lines)
      lines.push(line.map(([a, b]) => [-0.56 + a * 0.14, y - 0.03 + b * 0.14]));
    for (let k = 0; k < count; k++) {
      const x = -0.28 + k * 0.045 + Math.floor(k / 5) * 0.03;
      // Every fifth stroke crosses the four before it.
      if (k % 5 === 4)
        lines.push([
          [x - 0.2, y - 0.01],
          [x - 0.02, y + 0.075],
        ]);
      else
        lines.push([
          [x, y - 0.005],
          [x + 0.008, y + 0.075],
        ]);
    }
    lines.push(
      ...scribble(rng, 0.42, y + 0.01, 0.3, 0.04).map((line) =>
        line.map(([a, b]): [number, number] => [a, b]),
      ),
    );
  }
  return lines;
}
