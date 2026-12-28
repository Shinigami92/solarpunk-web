import type { Vec3 } from '../surface.ts';
import { drawPost, paint, use, type Paint } from './elements.ts';
import {
  BOTTOM,
  FRONT,
  LEFT,
  outline,
  profile,
  RIGHT,
  TOP,
  type Outline,
  type Pair,
  type Pen,
  type Profile,
  type Spot,
} from './pen.ts';

/** Small parts that carpenters, smiths and tilers repeat on every house. */

export const BRASS = paint('brass', [1, 1, 1], 0.2);
export const IRON = paint('iron', [0.9, 0.9, 0.9], 0.3);

/** A rectangle on the wall. Ribbons along it grow away from its middle. */
export const rect = (s0: number, s1: number, y0: number, y1: number): Outline =>
  outline(
    [
      [s0, y0],
      [s0, y1],
      [s1, y1],
      [s1, y0],
    ],
    true,
  );

const frames = new Map<string, Profile>();
/** Mitred frame with broken edges. Its outer edge follows the line. */
export function frameProfile(width: number, depth: number, bevel = 0.012): Profile {
  const key = `${width} ${depth} ${bevel}`;
  let shape = frames.get(key);
  if (!shape) {
    shape = profile([
      [-width, 0],
      [-width, depth - bevel],
      [bevel - width, depth],
      [-bevel, depth],
      [0, depth - bevel],
      [0, 0],
    ]);
    frames.set(key, shape);
  }
  return shape;
}

const FIELD = profile([
  [-0.045, 0.016],
  [-0.012, 0.002],
  [0, 0.002],
]);

/** A raised field with sloped edges, as in old doors. */
export function drawField(
  pen: Pen,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  o: number,
): void {
  const e = 0.045;
  if (s1 - s0 < 2 * e || y1 - y0 < 2 * e) return;
  pen.detail(() => {
    pen.ribbon(rect(s0, s1, y0, y1), 0, 0, FIELD, o);
    pen.quad(
      [s0 + e, y0 + e, o + 0.016],
      [s1 - e, y0 + e, o + 0.016],
      [s1 - e, y1 - e, o + 0.016],
      [s0 + e, y1 - e, o + 0.016],
    );
  });
}

/** Slim bar along a line on the wall. */
export function drawBar(
  pen: Pen,
  points: readonly Pair[],
  width: number,
  o: number,
  depth: number,
): void {
  pen.detail(() => {
    pen.ribbon(outline(points), 0, 0, barProfile(width, depth), o);
  });
}

const bars = new Map<string, Profile>();
function barProfile(width: number, depth: number): Profile {
  const key = `${width} ${depth}`;
  let shape = bars.get(key);
  if (!shape) {
    const w = width / 2;
    shape = profile([
      [-w, 0],
      [-w * 0.6, depth],
      [w * 0.6, depth],
      [w, 0],
    ]);
    bars.set(key, shape);
  }
  return shape;
}

/** Round button, knob or bolt head that stands out of the wall. */
export function drawKnob(pen: Pen, s: number, y: number, o: number, r: number, reach = r): void {
  pen.detail(() => {
    const sides = 7;
    const centre = pen.v(s, y, o + reach, 0, 0, 1, 0, 0);
    const first = pen.out.vertices;
    for (let k = 0; k <= sides; k++) {
      const angle = (Math.PI * 2 * k) / sides;
      const c = Math.cos(angle);
      const d = Math.sin(angle);
      pen.v(s + c * r, y + d * r, o + reach * 0.55, c * 0.72, d * 0.72, 0.69, c * r, d * r);
      pen.v(s + c * r * 0.8, y + d * r * 0.8, o, c, d, 0, c * r, d * r - reach);
    }
    for (let k = 0; k < sides; k++) {
      const a = first + k * 2;
      pen.out.triangle(centre, a, a + 2);
      pen.face(a, a + 1, a + 3, a + 2);
    }
  });
}

/** Flat round plate. */
export function drawDisc(pen: Pen, s: number, y: number, o: number, r: number, sides = 10): void {
  pen.detail(() => {
    const centre = pen.v(s, y, o, 0, 0, 1, 0, 0);
    for (let k = 0; k <= sides; k++) {
      const angle = (Math.PI * 2 * k) / sides;
      const c = Math.cos(angle) * r;
      const d = Math.sin(angle) * r;
      pen.v(s + c, y + d, o, 0, 0, 1, c, d);
      if (k > 0) pen.out.triangle(centre, centre + k, centre + k + 1);
    }
  });
}

/** Stone or board between four corners, counter-clockwise. `open` has a bit for each side. */
export function drawWedge(
  pen: Pen,
  corners: readonly [Pair, Pair, Pair, Pair],
  o0: number,
  o1: number,
  open = 15,
  face = true,
): void {
  const at = (i: number, o: number): Spot => [corners[i % 4]![0], corners[i % 4]![1], o];
  if (face) pen.quad(at(0, o1), at(1, o1), at(2, o1), at(3, o1));
  for (let i = 0; i < 4; i++) {
    if (open & (1 << i)) pen.quad(at(i, o0), at(i + 1, o0), at(i + 1, o1), at(i, o1));
  }
}

/** Curved bracket between the wall and something that stands out, with a rolled lower end. */
export function drawBracket(
  pen: Pen,
  s: number,
  y: number,
  reach: number,
  drop: number,
  metal: Paint,
  thickness = 0.018,
): void {
  pen.detail(() => {
    use(pen, metal, 0.85, 0.4);
    const line: Spot[] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      line.push([s, y - drop * (1 - t) ** 1.8, 0.02 + (reach - 0.02) * t ** 1.5]);
    }
    pen.tube(line, thickness, 4);
    const h = drop * 0.44;
    pen.tube(
      [
        [s, y - drop * 0.42, 0.13 * reach],
        [s, y - h * 0.52, reach * 0.2],
        [s, y - h * 0.2, reach * 0.34],
        [s, y - h * 0.34, reach * 0.42],
      ],
      thickness * 0.7,
      3,
    );
  });
}

/** Hinge pin with a slim leaf on both sides. */
export function drawHinge(pen: Pen, s: number, y: number, o: number): void {
  pen.detail(() => {
    pen.block(s - 0.03, s + 0.03, y - 0.05, y + 0.05, o - 0.01, o + 0.004, FRONT);
    drawPost(pen, s, y - 0.055, y + 0.055, o + 0.008, 0.011);
  });
}

/** Strokes of the digits on a grid of 2 by 4. */
const DIGITS: readonly (readonly Pair[])[] = [
  [
    [0, 1],
    [0, 3],
    [1, 4],
    [2, 3],
    [2, 1],
    [1, 0],
    [0, 1],
  ],
  [
    [0.3, 3.1],
    [1.1, 4],
    [1.1, 0],
  ],
  [
    [0, 3.2],
    [1, 4],
    [2, 3.1],
    [0, 0],
    [2, 0],
  ],
  [
    [0, 4],
    [2, 4],
    [0.9, 2.4],
    [2, 1.2],
    [1, 0],
    [0, 0.6],
  ],
  [
    [1.5, 0],
    [1.5, 4],
    [0, 1.2],
    [2, 1.2],
  ],
  [
    [1.9, 4],
    [0.2, 4],
    [0.1, 2.3],
    [1.3, 2.5],
    [2, 1.3],
    [1.2, 0],
    [0, 0.4],
  ],
  [
    [1.7, 4],
    [0.2, 2],
    [0.1, 0.9],
    [1, 0],
    [1.9, 0.9],
    [1.4, 2],
    [0.2, 1.6],
  ],
  [
    [0, 4],
    [2, 4],
    [0.7, 0],
  ],
  [
    [1, 2.2],
    [0.2, 3.1],
    [1, 4],
    [1.8, 3.1],
    [1, 2.2],
    [0, 1],
    [1, 0],
    [2, 1],
    [1, 2.2],
  ],
  [
    [0.3, 0],
    [1.8, 2],
    [1.9, 3.1],
    [1, 4],
    [0.1, 3.1],
    [0.6, 2],
    [1.8, 2.4],
  ],
];
const STROKE = profile([
  [-0.0065, 0],
  [0.0065, 0],
]);

/** Enamel plate with the number of the house. */
export function drawNumber(
  pen: Pen,
  s: number,
  y: number,
  value: number,
  plate: Paint,
  ink: Paint,
  o = 0,
): void {
  pen.detail(() => {
    const text = String(value);
    const unit = 0.026;
    const half = 0.048 + text.length * 0.034;
    use(pen, plate, 1, 0.3);
    pen.block(
      s - half,
      s + half,
      y - 0.085,
      y + 0.085,
      o,
      o + 0.022,
      FRONT | LEFT | RIGHT | TOP | BOTTOM,
      0.008,
    );
    use(pen, BRASS, 0.95, 0.3);
    for (const hand of [-1, 1]) drawKnob(pen, s + hand * (half - 0.014), y, o + 0.022, 0.006);
    use(pen, ink, 1, 0.3);
    [...text].forEach((digit, i) => {
      const x = s + (i - (text.length - 1) / 2) * 0.07 - unit;
      const points = DIGITS[Number(digit)]!.map(([a, b]): Pair => [
        x + a * unit,
        y - 0.052 + b * unit,
      ]);
      pen.ribbon(outline(points), 0, 0, STROKE, o + 0.0245);
    });
  });
}

/** Cloth over a rail: it falls down on both sides and swings a little at its foot. */
export function drawDrape(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  o: number,
  drop: number,
  cloth: Vec3,
  seed: number,
): void {
  use(pen, paint('fabric', cloth, 0.4), 0.95, seed);
  const columns = Math.max(4, Math.round((s1 - s0) / 0.13));
  // Up on the outside, over the rail and down on the inside.
  const line: readonly Pair[] = [
    [0.02, -drop],
    [0.012, -drop * 0.45],
    [0.012, 0],
    [-0.03, 0.05],
    [-0.075, 0],
    [-0.075, -drop * 0.5],
  ];
  pen.grid(line.length - 1, columns, (i, j): Spot => {
    const [out, up] = line[i]!;
    const fold = Math.sin(j * 2.1 + seed * 20) * 0.016 * Math.max(0, -up / drop);
    return [s0 + ((s1 - s0) * j) / columns, y + up, o + out + fold + 0.012];
  });
}
