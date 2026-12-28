import type { Vec3 } from '../surface.ts';
import { wobble, type Craft, type CorniceKind, type Trim } from './craft.ts';
import { drawMound, paint, use, type Paint } from './elements.ts';
import { drawKnob, drawWedge, IRON, rect } from './joinery.ts';
import {
  ALL,
  BOTTOM,
  FRONT,
  LEFT,
  outline,
  profile,
  RIGHT,
  TOP,
  type Hole,
  type Outline,
  type Pair,
  type Pen,
  type PlacedHole,
  type Profile,
  type Spot,
} from './pen.ts';

/** Flat ring of stone around an opening: [away from the opening, out]. */
const RING = profile([
  [0, 0.034],
  [0.176, 0.034],
]);
/** Its edges and the raised lines on it, which nobody sees from afar. */
const RING_LINES = [
  profile([
    [0.176, 0.034],
    [0.18, 0],
  ]),
  profile([
    [0, 0],
    [0, 0.034],
  ]),
  profile([
    [0.016, 0.034],
    [0.03, 0.052],
    [0.07, 0.052],
    [0.088, 0.034],
  ]),
  profile([
    [0.126, 0.034],
    [0.142, 0.06],
    [0.168, 0.052],
    [0.176, 0.034],
  ]),
];
const CASING = profile([
  [0, 0],
  [0, 0.036],
  [0.012, 0.046],
  [0.118, 0.046],
  [0.13, 0.034],
  [0.13, 0],
]);
const TILE_FIELD = profile([
  [0, 0.022],
  [0.15, 0.022],
]);
const TILE_RIM = profile([
  [-0.014, 0],
  [-0.01, 0.032],
  [0.01, 0.036],
  [0.02, 0.018],
]);
const TILE_EDGE = profile([
  [0.148, 0.018],
  [0.156, 0.04],
  [0.174, 0.036],
  [0.182, 0],
]);

interface Line {
  points: Pair[];
  at: number[];
  length: number;
}

/** Point on an outline by distance, with its normal. */
function locate({ points, at }: Line, line: Outline, d: number): [Pair, Pair] {
  let i = 0;
  while (i < at.length - 2 && d > at[i + 1]!) i++;
  const t = Math.min(1, Math.max(0, (d - at[i]!) / (at[i + 1]! - at[i]! || 1)));
  const mix = (a: number, b: number): number => a + (b - a) * t;
  const p = points[i]!;
  const q = points[i + 1]!;
  const ns = mix(line.ns[i]!, line.ns[i + 1]!);
  const ny = mix(line.ny[i]!, line.ny[i + 1]!);
  const l = Math.hypot(ns, ny) || 1;
  return [
    [mix(p[0], q[0]), mix(p[1], q[1])],
    [ns / l, ny / l],
  ];
}

/** Single stones around an opening, long and short in turn, and a larger one at the top. */
function drawStones(pen: Pen, { hole, s, y }: PlacedHole, stone: Paint, seed: number): void {
  const { outline: line, round } = hole;
  const points = line.s.map((x, i): Pair => [s + x, y + line.y[i]!]);
  if (round) points.push(points[0]!);
  const at = [0];
  for (let i = 1; i < points.length; i++) {
    at.push(
      at[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]),
    );
  }
  const full: Outline = round
    ? { ...line, ns: [...line.ns, line.ns[0]!], ny: [...line.ny, line.ny[0]!] }
    : line;
  const path = { points, at, length: at.at(-1)! };
  const { length } = path;
  // An odd number puts a stone at the top.
  const count = Math.max(5, Math.round(length / 0.34) | 1);
  for (let i = 0; i < count; i++) {
    const gap = 0.006;
    const [a, na] = locate(path, full, (length * i) / count + gap);
    const [b, nb] = locate(path, full, (length * (i + 1)) / count - gap);
    const top = !round && i === (count - 1) / 2;
    const w = top ? 0.27 : i % 2 === 0 ? 0.15 : 0.215;
    const o = top ? 0.085 : 0.045 + 0.018 * wobble(seed, i + 400);
    const tone = 0.9 + 0.18 * wobble(seed, i + 430);
    const [r, g, c] = stone.color;
    use(pen, { ...stone, color: [r * tone, g * tone, c * tone] as Vec3 }, 0.95, wobble(seed, i));
    const lower = top ? 0.02 : 0;
    const corners = [
      [a[0] - na[0] * lower, a[1] - na[1] * lower],
      [b[0] - nb[0] * lower, b[1] - nb[1] * lower],
      [b[0] + nb[0] * w, b[1] + nb[1] * w],
      [a[0] + na[0] * w, a[1] + na[1] * w],
    ] as const;
    drawWedge(pen, corners, 0, o, 0);
    pen.detail(() => drawWedge(pen, corners, 0, o, 15, false));
  }
}

/** What frames an opening on the wall. Its inner edge is the edge of the hole. */
export function drawSurround(
  pen: Pen,
  placed: PlacedHole,
  trim: Trim,
  { dressing, tiles }: Craft,
  floor: number,
  seed: number,
): void {
  const { hole, s, y } = placed;
  const { outline: line } = hole;
  if (trim === 'stone' && floor === 0) {
    drawStones(pen, placed, dressing, seed);
    return;
  }
  if (trim === 'tiles') {
    use(pen, tiles, 0.95, seed);
    pen.ribbon(line, s, y, TILE_FIELD);
    pen.detail(() => {
      use(pen, dressing, 0.95, seed);
      pen.ribbon(line, s, y, TILE_RIM);
      pen.ribbon(line, s, y, TILE_EDGE);
    });
    return;
  }
  use(pen, dressing, 0.95, seed);
  if (trim === 'timber') pen.ribbon(line, s, y, CASING);
  else {
    pen.ribbon(line, s, y, RING);
    pen.detail(() => {
      for (const shape of RING_LINES.slice(0, floor < 2 ? 4 : 3)) pen.ribbon(line, s, y, shape);
    });
  }
  if (floor < 2 && !hole.round && trim !== 'timber') drawKeystone(pen, hole, s, y);
}

/** The stone that closes an arch, with a smaller one in front of it. */
function drawKeystone(pen: Pen, { height }: Hole, s: number, y: number): void {
  const h = y + height;
  const stone = (w: number, low: number, high: number, o0: number, o1: number): void =>
    drawWedge(
      pen,
      [
        [s - w * 0.72, h + low],
        [s + w * 0.72, h + low],
        [s + w, h + high],
        [s - w, h + high],
      ],
      o0,
      o1,
    );
  stone(0.085, -0.03, 0.25, 0, 0.085);
  pen.detail(() => stone(0.05, 0.02, 0.2, 0.085, 0.105));
}

const SILL = profile([
  [0, -0.085],
  [0.075, -0.085],
  [0.085, -0.07],
  [0.12, -0.055],
  [0.13, -0.035],
  [0.122, -0.012],
  [0, 0.004],
]);

/** A plain flat ring for windows at the sides and the back. */
export function drawRim(pen: Pen, { hole, s, y }: PlacedHole, stone: Paint, seed: number): void {
  use(pen, stone, 0.95, seed);
  pen.ribbon(hole.outline, s, y, RING);
  for (const shape of RING_LINES.slice(0, 2)) pen.ribbon(hole.outline, s, y, shape);
}

/** Window sill that throws the rain off the wall. */
export function drawSill(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  stone: Paint,
  seed: number,
): void {
  use(pen, stone, 0.95, seed);
  pen.moulding(SILL, s0, s1, y);
}

const STEPPED = profile(
  [
    [0, -0.2],
    [0.03, -0.19],
    [0.034, -0.12],
    [0.118, -0.045],
    [0.12, 0.016],
    [0, 0.05],
  ],
  0.4,
);
const FILLET = profile([
  [0, -0.022],
  [0.034, -0.016],
  [0.034, 0.012],
  [0, 0.022],
]);

/** Line between two floors. It never stands out more than 12.5 cm, where a trellis may hang. */
export function drawCornice(
  pen: Pen,
  kind: CorniceKind,
  s0: number,
  s1: number,
  y: number,
  { dressing, tiles }: Craft,
  shell: Paint,
  roll: Profile,
  seed: number,
  /** The small blocks end here, because they cost too much where nobody walks. */
  teeth = s1,
): void {
  if (kind === 'roll') {
    use(pen, shell, 0.95, seed);
    pen.moulding(roll, s0, s1, y - 0.08, { caps: false, scale: 1.3 });
    return;
  }
  const stone = shell.name === 'timber' ? shell : dressing;
  use(pen, stone, 0.95, seed);
  if (kind === 'tiles') {
    pen.moulding(FILLET, s0, s1, y - 0.02, { caps: false });
    pen.moulding(FILLET, s0, s1, y - 0.25, { caps: false });
    use(pen, tiles, 0.92, seed);
    pen.wall(s0, s1, y - 0.235, y - 0.035, 0.012);
    return;
  }
  pen.moulding(STEPPED, s0, s1, y, { caps: false });
  if (kind !== 'dentils') return;
  const count = Math.max(1, Math.round((teeth - s0) / 0.3));
  use(pen, stone, 0.85, seed);
  pen.detail(() => {
    for (let i = 0; i < count; i++) {
      const s = s0 + ((teeth - s0) * (i + 0.5)) / count;
      pen.block(s - 0.07, s + 0.07, y - 0.15, y - 0.07, 0.02, 0.092, FRONT | LEFT | RIGHT | BOTTOM);
    }
  });
}

/** Foot of a wall: a course of darker stone with a slope that sheds the rain. */
export function drawPlinth(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  height: number,
  stone: Paint,
  seed: number,
): void {
  if (s1 - s0 < 0.06) return;
  use(pen, stone, 0.78, seed);
  pen.moulding(
    profile([
      [0.1, 0],
      [0.1, height - 0.07],
      [0.085, height - 0.045],
      [0, height],
    ]),
    s0,
    s1,
    y,
  );
}

/**
 * Corner stones, long and short in turn. `s` is the middle of a tight corner. The path starts at the
 * left corner, so the stones there continue at its end, `wrap`.
 */
export function drawQuoins(
  pen: Pen,
  s: number,
  y0: number,
  y1: number,
  stone: Paint,
  seed: number,
  wrap = 0,
): void {
  const step = 0.48;
  const count = Math.floor((y1 - y0) / step);
  for (let i = 0; i < count; i++) {
    const tone = 0.9 + 0.18 * wobble(seed, i + 460);
    const [r, g, b] = stone.color;
    use(
      pen,
      { ...stone, color: [r * tone, g * tone, b * tone] as Vec3 },
      0.95,
      wobble(seed, i + 9),
    );
    const [a, c] = i % 2 === 0 ? [0.62, 0.42] : [0.42, 0.62];
    const y = y0 + i * step;
    if (wrap > 0) {
      pen.moulding(QUOIN, wrap - a + s, wrap, y);
      pen.moulding(QUOIN, 0, s + c, y);
    } else pen.moulding(QUOIN, s - a, s + c, y);
  }
}

const QUOIN = profile([
  [0, 0.006],
  [0.03, 0.02],
  [0.03, 0.46],
  [0, 0.474],
]);

const LEAF_FRAME = profile([
  [-0.05, 0.018],
  [-0.05, 0.036],
  [-0.004, 0.036],
  [0, 0.03],
  [0, 0],
]);

/** Wooden shutter with tilted slats that lies open on the wall. */
export function drawSlatShutter(
  pen: Pen,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  o: number,
  wood: Paint,
  hinge: -1 | 1,
): void {
  // From afar a shutter is one board.
  use(pen, wood, 0.82, 0.4);
  pen.quad([s0, y0, o + 0.007], [s1, y0, o + 0.007], [s1, y1, o + 0.007], [s0, y1, o + 0.007]);
  pen.detail(() => {
    use(pen, wood, 0.95, 0.4);
    pen.ribbon(rect(s0, s1, y0, y1), 0, 0, LEAF_FRAME, o);
    const e = 0.05;
    const middle = y0 + (y1 - y0) * 0.42;
    pen.block(
      s0 + e,
      s1 - e,
      middle - 0.025,
      middle + 0.025,
      o + 0.01,
      o + 0.034,
      FRONT | TOP | BOTTOM,
    );
    for (const [a, b] of [
      [y0 + e, middle - 0.025],
      [middle + 0.025, y1 - e],
    ] as const) {
      const count = Math.max(2, Math.round((b - a) / 0.085));
      const h = (b - a) / count;
      for (let i = 0; i < count; i++) {
        const y = a + h * i;
        // Each slat hides the foot of the next one.
        pen.quad(
          [s0 + e, y, o + 0.031],
          [s1 - e, y, o + 0.031],
          [s1 - e, y + h, o + 0.009],
          [s0 + e, y + h, o + 0.009],
          0.98,
          0.5,
        );
      }
    }
    use(pen, IRON, 0.85, 0.4);
    const edge = hinge < 0 ? s0 : s1;
    for (const y of [y0 + 0.2, y1 - 0.2]) {
      const inner = edge - hinge * 0.16;
      pen.block(
        Math.min(edge, inner),
        Math.max(edge, inner),
        y - 0.014,
        y + 0.014,
        o + 0.036,
        o + 0.041,
        FRONT | TOP | BOTTOM,
      );
    }
  });
}

/** Box for flowers on two brackets below a window. */
export function drawFlowerBox(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  box: Paint,
  metal: Paint,
  seed: number,
): void {
  const h = 0.21;
  use(pen, box, 0.9, seed);
  pen.block(s0, s1, y - h, y, 0.05, 0.27, ALL & ~TOP & ~BOTTOM, 0.012);
  pen.quad([s0, y - h, 0.05], [s1, y - h, 0.05], [s1, y - h, 0.258], [s0, y - h, 0.258], 0.5, 0.5);
  drawMound(pen, s0 + 0.02, s1 - 0.02, y - 0.03, 0.06, 0.262, 0.11, seed);
  pen.detail(() => {
    use(pen, box, 0.9, seed);
    pen.moulding(BOX_LIP, s0 - 0.012, s1 + 0.012, y, { o: 0.27 });
    drawBoxHolders(pen, s0, s1, y, h, metal);
  });
}

function drawBoxHolders(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  h: number,
  metal: Paint,
): void {
  use(pen, metal, 0.85, 0.4);
  for (const t of [0.16, 0.84]) {
    const s = s0 + (s1 - s0) * t;
    pen.tube(
      [
        [s, y - h - 0.2, 0.01],
        [s, y - h - 0.13, 0.09],
        [s, y - h - 0.012, 0.25],
        [s, y - h * 0.4, 0.284],
      ],
      0.01,
      4,
    );
  }
}

const BOX_LIP = profile([
  [0, -0.045],
  [0.014, -0.04],
  [0.018, -0.008],
  [0, 0.004],
]);

/** Washing on two lines between iron arms, high above the heads of the people. */
export function drawLaundry(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  metal: Paint,
  seed: number,
): void {
  const reach = 0.62;
  const lines = [0.32, 0.58];
  pen.detail(() => {
    use(pen, metal, 0.85, 0.4);
    for (const s of [s0, s1]) {
      pen.tube(
        [
          [s, y - 0.3, 0],
          [s, y - 0.04, reach * 0.7],
          [s, y, reach],
        ],
        0.013,
        4,
      );
      pen.tube(
        [
          [s, y, 0],
          [s, y, reach],
        ],
        0.011,
        4,
      );
      drawKnob(pen, s, y, reach, 0.02);
    }
    use(pen, paint('iron', [2.5, 2.4, 2.2], 0.1), 0.95);
    for (const o of lines) {
      pen.tube(
        [
          [s0, y - 0.008, o],
          [(s0 + s1) / 2, y - 0.05, o],
          [s1, y - 0.008, o],
        ],
        0.004,
        3,
      );
    }
  });
  lines.forEach((o, row) => {
    let s = s0 + 0.1;
    for (let i = 0; s < s1 - 0.34; i++) {
      const pick = wobble(seed, 500 + i + row * 17);
      const width = Math.min(0.26 + 0.42 * pick, s1 - 0.08 - s);
      const drop = 0.34 + 0.5 * wobble(seed, 520 + i + row * 17);
      const t = (s + width / 2 - s0) / (s1 - s0);
      const top = y - 0.008 - 0.042 * 4 * t * (1 - t);
      const cloth = CLOTHS[Math.floor(wobble(seed, 540 + i + row * 17) * CLOTHS.length)]!;
      use(pen, paint('fabric', cloth, 0.3), 0.95, pick);
      const shirt = pick > 0.55;
      const from = s;
      const point = (c: number, r: number): Spot => {
        // A shirt hangs from its hem and has two short sleeves.
        const wide = shirt && r === 1 ? 1.3 : 1;
        const x = from + width * (0.5 + (c / 3 - 0.5) * (shirt && r < 2 ? wide : 1));
        const wave = 0.022 * Math.sin(c * 2.2 + i * 1.7) * r;
        return [x, top - (drop * r) / 2, o + wave];
      };
      pen.grid(2, 3, (r, c) => point(c, 2 - r));
      pen.grid(2, 3, (r, c) => {
        const [x, h, d] = point(3 - c, 2 - r);
        return [x, h, d - 0.006];
      });
      s += width + 0.07;
    }
  });
}

const CLOTHS: readonly Vec3[] = [
  [1.05, 1, 0.9],
  [0.85, 0.32, 0.18],
  [0.22, 0.45, 0.5],
  [0.95, 0.68, 0.25],
  [0.9, 0.9, 0.88],
  [0.42, 0.52, 0.3],
];

/** Patch where the plaster fell off and shows the bricks, or where somebody mended it. */
export function drawPatch(
  pen: Pen,
  s: number,
  y: number,
  size: number,
  wall: Paint,
  seed: number,
): void {
  const bare = wobble(seed, 601) < 0.45;
  const sides = 11;
  const line: Pair[] = [];
  for (let k = 0; k < sides; k++) {
    const angle = (-Math.PI * 2 * k) / sides;
    const r = size * (0.62 + 0.42 * wobble(seed, 610 + k));
    line.push([s + Math.cos(angle) * r * 1.25, y + Math.sin(angle) * r * 0.8]);
  }
  const [r, g, b] = wall.color;
  if (bare) use(pen, paint('brick', [0.95, 0.85, 0.78], 0.6), 0.72, seed);
  else
    use(
      pen,
      { ...wall, color: [r * 1.1 + 0.05, g * 1.1 + 0.05, b * 1.1 + 0.05], wear: 0.2 },
      0.96,
      0.3,
    );
  const o = 0.007;
  const centre = pen.v(s, y, o, 0, 0, 1, s, y);
  line.forEach(([x, h]) => pen.v(x, h, o, 0, 0, 1, x, h));
  for (let k = 0; k < sides; k++) {
    pen.out.triangle(centre, centre + 1 + ((k + 1) % sides), centre + 1 + k);
  }
  // The broken edge of the plaster stands around the bricks.
  use(pen, wall, bare ? 0.95 : 0.9, 0.3);
  pen.detail(() => pen.ribbon(outline(line, true), 0, 0, bare ? CRUMBLED : SMEARED));
}

const CRUMBLED = profile([
  [-0.004, 0.007],
  [0.012, 0.02],
  [0.05, 0.001],
]);
const SMEARED = profile([
  [-0.03, 0.0085],
  [0.004, 0.0095],
  [0.03, 0.001],
]);
