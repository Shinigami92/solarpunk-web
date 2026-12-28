import type { Craft } from './craft.ts';
import { drawPost, LIGHT, paint, use, type Paint } from './elements.ts';
import {
  BRASS,
  drawBar,
  drawBracket,
  drawDisc,
  drawField,
  drawHinge,
  drawKnob,
  frameProfile,
  IRON,
  rect,
} from './joinery.ts';
import {
  BOTTOM,
  FRONT,
  LEFT,
  makeHole,
  outline,
  profile,
  RIGHT,
  TOP,
  type Pair,
  type Pen,
  type Spot,
} from './pen.ts';

/** Where a door stands: its leaves fill the space between two distances from the wall. */
export interface DoorPlace {
  s: number;
  y: number;
  half: number;
  height: number;
  /** The glass behind the leaves, which shows through their openings. */
  back: number;
  front: number;
}

const RAIL = 0.092;

/** Horizontal piece of a leaf with broken edges. */
const railProfile = (height: number, depth: number, bevel = 0.01) =>
  profile([
    [0, 0],
    [depth - bevel, 0],
    [depth, bevel],
    [depth, height - bevel],
    [depth - bevel, height],
    [0, height],
  ]);

function rail(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  height: number,
  { back, front }: DoorPlace,
) {
  pen.grain = 0.145 - (front - back) - 0.014;
  pen.moulding(railProfile(height, front - back), s0, s1, y, { o: back, caps: false });
  pen.grain = 0;
}

function stiles(
  pen: Pen,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  { back, front }: DoorPlace,
  width = RAIL,
): void {
  const depth = front - back;
  pen.grain = 0.145 - depth - 0.014;
  pen.ribbon(rect(s0, s1, y0, y1), 0, 0, frameProfile(width, depth), back);
  pen.grain = 0;
}

/** Closed part of a leaf: boards with a raised field. */
function panel(pen: Pen, s0: number, s1: number, y0: number, y1: number, o: number): void {
  pen.quad([s0, y0, o], [s1, y0, o], [s1, y1, o], [s0, y1, o], 0.6, 0.72);
  drawField(pen, s0 + 0.03, s1 - 0.03, y0 + 0.03, y1 - 0.03, o);
}

function handle(pen: Pen, s: number, y: number, o: number, long: boolean, hand: number): void {
  pen.detail(() => {
    use(pen, BRASS, 0.95, 0.3);
    if (long) {
      const reach = 0.055;
      pen.tube(
        [-0.34, -0.12, 0.12, 0.34].map((t): Spot => [s, y + t, o + reach]),
        0.0125,
        6,
      );
      for (const t of [-0.26, 0.26]) {
        pen.tube(
          [
            [s, y + t, o],
            [s, y + t, o + reach],
          ],
          0.009,
          4,
        );
        drawKnob(pen, s, y + t, o, 0.021, 0.008);
      }
      return;
    }
    // A plate with keyhole, a rosette and a curved lever.
    pen.block(s - 0.021, s + 0.021, y - 0.14, y + 0.06, o, o + 0.006, FRONT, 0.004);
    drawKnob(pen, s, y, o + 0.006, 0.019, 0.02);
    pen.tube(
      [
        [s, y, o + 0.012],
        [s, y, o + 0.05],
        [s - hand * 0.05, y + 0.006, o + 0.056],
        [s - hand * 0.115, y - 0.008, o + 0.05],
      ],
      0.0095,
      5,
    );
    use(pen, IRON, 0.25);
    drawDisc(pen, s, y - 0.09, o + 0.0075, 0.007, 5);
  });
}

/** Slot for letters behind a brass flap. */
function letterBox(pen: Pen, s: number, y: number, o: number): void {
  pen.detail(() => {
    use(pen, BRASS, 0.92, 0.35);
    pen.block(s - 0.13, s + 0.13, y - 0.036, y + 0.036, o, o + 0.007, FRONT, 0.005);
    use(pen, paint('iron', [0.3, 0.3, 0.3], 0.2), 0.3);
    pen.quad(
      [s - 0.105, y - 0.017, o + 0.0085],
      [s + 0.105, y - 0.017, o + 0.0085],
      [s + 0.105, y + 0.019, o + 0.0085],
      [s - 0.105, y + 0.019, o + 0.0085],
    );
    use(pen, BRASS, 0.95, 0.3);
    pen.quad(
      [s - 0.1, y - 0.013, o + 0.02],
      [s + 0.1, y - 0.013, o + 0.02],
      [s + 0.1, y + 0.022, o + 0.01],
      [s - 0.1, y + 0.022, o + 0.01],
    );
  });
}

/** A thin plate that protects the foot of a leaf. */
function kickPlate(pen: Pen, s0: number, s1: number, y: number, height: number, o: number): void {
  pen.detail(() => {
    use(pen, paint('brass', [0.85, 0.85, 0.85], 0.5), 0.8, 0.3);
    pen.block(s0, s1, y, y + height, o, o + 0.005, FRONT, 0.004);
  });
}

/** Front door with its hardware. Every kind keeps the same outline, so the holes stay the same. */
export function drawDoorSet(pen: Pen, place: DoorPlace, craft: Craft, frame: Paint): void {
  const { s, y, half, height, back, front } = place;
  const { door, doorPaint } = craft;
  const top = y + height;
  const low = y + 0.012;
  const wood = (occlusion = 0.82): void => use(pen, doorPaint, occlusion, 0.3);
  const double = door === 'panels' || door === 'whiplash' || door === 'glazed';
  const leaves: readonly (readonly [number, number, number])[] = double
    ? [
        [s - half, s - 0.004, -1],
        [s + 0.004, s + half, 1],
      ]
    : [[s - half, s + half, 1]];
  const inset = Math.max(back + 0.014, front - 0.034);

  if (door === 'glazed') {
    const slim = 0.058;
    for (const [a, b, hand] of leaves) {
      wood();
      stiles(pen, a, b, low, top, place, slim);
      rail(pen, a + slim, b - slim, y + 0.98, 0.05, place);
      rail(pen, a + slim, b - slim, y + 0.05, 0.2, place);
      kickPlate(pen, a + slim + 0.02, b - slim - 0.02, y + 0.075, 0.15, front);
      handle(pen, hand < 0 ? b - 0.05 : a + 0.05, y + 1.12, front, true, hand);
    }
  } else if (door === 'panels') {
    for (const [a, b, hand] of leaves) {
      const [i, k] = [a + RAIL, b - RAIL];
      wood();
      stiles(pen, a, b, low, top, place);
      rail(pen, i, k, y + 0.8, 0.13, place);
      rail(pen, i, k, y + 0.36, 0.08, place);
      panel(pen, i, k, y + 0.44, y + 0.8, inset);
      panel(pen, i, k, low + RAIL, y + 0.36, inset);
      // Two bars meet as a pointed arch in the upper glass.
      const m = (i + k) / 2;
      const spring = top - RAIL - (k - i) * 0.9;
      wood();
      for (const side of [-1, 1]) {
        const from = m + (side * (k - i)) / 2;
        drawBar(
          pen,
          side < 0
            ? [
                [from, spring],
                [from + (m - from) * 0.24, spring + (k - i) * 0.5],
                [m, top - RAIL],
              ]
            : [
                [m, top - RAIL],
                [from + (m - from) * 0.24, spring + (k - i) * 0.5],
                [from, spring],
              ],
          0.024,
          back,
          (front - back) * 0.75,
        );
      }
      drawBar(
        pen,
        [
          [m, y + 0.93],
          [m, top - RAIL],
        ],
        0.02,
        back,
        (front - back) * 0.6,
      );
      drawBar(
        pen,
        [
          [i, spring],
          [k, spring],
        ],
        0.02,
        back,
        (front - back) * 0.6,
      );
      if (hand > 0) handle(pen, a + 0.046, y + 1.06, front, false, -hand);
      else {
        use(pen, BRASS, 0.95, 0.3);
        drawKnob(pen, b - 0.046, y + 1.06, front, 0.028, 0.045);
      }
    }
    letterBox(pen, s + half * 0.5, y + 0.865, front);
  } else if (door === 'whiplash') {
    for (const [a, b, hand] of leaves) {
      const [i, k] = [a + RAIL, b - RAIL];
      wood();
      stiles(pen, a, b, low, top, place);
      rail(pen, i, k, y + 0.5, 0.09, place);
      panel(pen, i, k, low + RAIL, y + 0.5, inset);
      // Stems that grow from the outer corner and curl at the middle of the door.
      wood();
      const [outer, inner] = hand < 0 ? [i, k] : [k, i];
      const w = inner - outer;
      const tall = top - RAIL - (y + 0.59);
      for (const [reach, rise, bow] of [
        [1, 0.62, 2.1],
        [0.62, 0.86, 2.6],
        [0.3, 1, 3],
      ] as const) {
        const points: Pair[] = [];
        for (let n = 0; n <= 6; n++) {
          const t = n / 6;
          points.push([outer + w * reach * t ** bow, y + 0.59 + tall * rise * t ** 0.86]);
        }
        drawBar(pen, hand < 0 ? points : points.toReversed(), 0.024, back, (front - back) * 0.8);
      }
      use(pen, craft.tiles, 0.95, 0.3);
      drawKnob(
        pen,
        outer + w * 0.74,
        y + 0.59 + tall * 0.8,
        back + 0.02,
        Math.abs(w) * 0.12,
        0.035,
      );
      handle(pen, hand < 0 ? b - 0.046 : a + 0.046, y + 1.08, front, true, hand);
    }
  } else if (door === 'sun') {
    const [a, b] = [s - half, s + half];
    const [i, k] = [a + RAIL, b - RAIL];
    wood();
    stiles(pen, a, b, low, top, place);
    rail(pen, i, k, y + 0.92, 0.12, place);
    rail(pen, i, k, y + 0.5, 0.07, place);
    panel(pen, i, s, y + 0.57, y + 0.92, inset);
    panel(pen, s, k, y + 0.57, y + 0.92, inset);
    panel(pen, i, k, low + RAIL, y + 0.5, inset);
    // The sun rises behind the middle rail.
    const base = y + 1.04;
    const r = (k - i) * 0.2;
    const high = top - RAIL - base;
    wood();
    for (let n = 1; n < 6; n++) {
      const angle = (Math.PI * n) / 6;
      const c = -Math.cos(angle);
      const d = Math.sin(angle);
      const reach = Math.min(Math.abs(c) < 0.01 ? 9 : (k - i) / 2 / Math.abs(c), high / d);
      const points: Pair[] = [
        [s + c * r, base + d * r],
        [s + c * reach, base + d * reach],
      ];
      drawBar(pen, points, 0.022, back, (front - back) * 0.7);
    }
    use(pen, paint('brass', [1.05, 0.95, 0.8], 0.25), 0.95, 0.3);
    const arc: Pair[] = [];
    for (let n = 0; n <= 8; n++) {
      const angle = Math.PI * (1 - n / 8);
      arc.push([s + Math.cos(angle) * r, base + Math.sin(angle) * r]);
    }
    const centre = pen.v(s, base, front - 0.004, 0, 0, 1, 0, 0);
    arc.forEach(([x, h], n) => {
      pen.v(x, h, front - 0.02, 0, 0, 1, x - s, h - base);
      if (n > 0) pen.out.triangle(centre, centre + n + 1, centre + n);
    });
    letterBox(pen, s, y + 0.98, front);
    handle(pen, a + 0.046, y + 1.06, front, false, -1);
  } else {
    // Closed leaves of boards.
    const [a, b] = [s - half, s + half];
    wood();
    pen.block(a, b, low, top, back, front - 0.022, FRONT | TOP | LEFT | RIGHT, 0.01);
    const o = front - 0.022;
    if (door === 'boards') {
      const ledges: DoorPlace = { ...place, back: o, front: front + 0.008 };
      for (const h of [0.2, 1.02, 1.82]) rail(pen, a + 0.03, b - 0.03, y + h, 0.12, ledges);
      drawBar(
        pen,
        [
          [a + 0.1, y + 0.33],
          [b - 0.1, y + 1.01],
        ],
        0.1,
        o,
        0.028,
      );
      const w = half * 0.42;
      use(pen, paint('window'), 0.72, 0.77);
      pen.pane({ hole: makeHole(w * 2, 0.46, 'basket', 8), s, y: y + 1.24 }, o + 0.004);
      wood(0.9);
      pen.ribbon(makeHole(w * 2, 0.46, 'basket', 8).outline, s, y + 1.24, WINDOW_RIM, o);
      pen.block(
        s - w - 0.05,
        s + w + 0.05,
        y + 1.205,
        y + 1.245,
        o,
        o + 0.05,
        FRONT | TOP | BOTTOM,
      );
      drawBar(
        pen,
        [
          [s, y + 1.24],
          [s, y + 1.69],
        ],
        0.02,
        o,
        0.018,
      );
      drawBar(
        pen,
        [
          [s - w, y + 1.46],
          [s + w, y + 1.46],
        ],
        0.02,
        o,
        0.018,
      );
      // Long hinges of forged iron with a rolled tip.
      use(pen, IRON, 0.8, 0.3);
      for (const h of [0.26, 1.88]) {
        const long = half * 1.25;
        drawBar(
          pen,
          [
            [b - long, y + h],
            [b, y + h],
          ],
          0.05,
          front + 0.006,
          0.007,
        );
        drawKnob(pen, b - long, y + h, front + 0.006, 0.036, 0.01);
        for (const t of [0.12, 0.5])
          drawKnob(pen, b - long * t, y + h, front + 0.012, 0.012, 0.007);
        drawPost(pen, b, y + h - 0.05, y + h + 0.05, front + 0.012, 0.014);
      }
      letterBox(pen, s, y + 1.08, front + 0.008);
    } else {
      const r = Math.min(0.23, half * 0.44);
      const hole = makeHole(r * 2, r * 2, 'disc', 9);
      use(pen, paint('window'), 0.72, 0.77);
      pen.pane({ hole, s, y: y + 1.55 - r }, o + 0.004);
      use(pen, BRASS, 0.95, 0.3);
      pen.ribbon(hole.outline, s, y + 1.55 - r, PORT_RIM, o);
      for (let n = 0; n < 6; n++) {
        const angle = (Math.PI * (2 * n + 1)) / 6;
        const at = r + 0.029;
        drawKnob(
          pen,
          s + Math.cos(angle) * at,
          y + 1.55 + Math.sin(angle) * at,
          o + 0.032,
          0.008,
          0.006,
        );
      }
      // Waves run below the round window.
      wood(0.92);
      for (let n = 0; n < 3; n++) {
        const points: Pair[] = [];
        for (let m = 0; m <= 10; m++) {
          const t = m / 10;
          points.push([
            a + 0.06 + (b - a - 0.12) * t,
            y + 0.86 - n * 0.2 + 0.055 * Math.sin(t * Math.PI * 2 + n * 0.5),
          ]);
        }
        drawBar(pen, points, 0.05, o, 0.016);
      }
      kickPlate(pen, a + 0.05, b - 0.05, y + 0.05, 0.2, o);
      letterBox(pen, s, y + 1.08, o);
    }
    handle(pen, a + 0.06, y + 1.12, front - (door === 'boards' ? 0 : 0.022), true, -1);
  }

  // Hinges at the outer edges, a rail above the leaves and rays in the glass over it.
  use(pen, BRASS, 0.85, 0.4);
  for (const hand of double ? [-1, 1] : door === 'boards' ? [] : [1]) {
    for (const h of [0.28, 1.75]) drawHinge(pen, s + hand * (half + 0.004), y + h, front - 0.004);
  }
  use(pen, frame, 0.8, 0.3);
  pen.moulding(TRANSOM, s - half - 0.02, s + half + 0.02, top, { o: back, caps: false });
}

const TRANSOM = profile([
  [0.05, 0],
  [0.085, 0.012],
  [0.095, 0.04],
  [0.075, 0.075],
  [0.04, 0.09],
  [0, 0.09],
]);
const WINDOW_RIM = profile([
  [-0.012, 0],
  [-0.008, 0.02],
  [0.03, 0.02],
  [0.036, 0],
]);
const PORT_RIM = profile(
  [
    [-0.014, 0.002],
    [-0.006, 0.026],
    [0.026, 0.032],
    [0.05, 0.022],
    [0.056, 0],
  ],
  1.1,
);

/** Rays in the glass above a door, up to an arch. */
export function drawFanlight(
  pen: Pen,
  s: number,
  y: number,
  half: number,
  rise: number,
  o: number,
  frame: Paint,
  seed: number,
): void {
  use(pen, frame, 0.76, 0.3);
  const rays = seed < 0.5 ? 3 : 5;
  const r = rise * 0.34;
  for (let n = 1; n <= rays; n++) {
    const angle = (Math.PI * n) / (rays + 1);
    const c = -Math.cos(angle);
    const d = Math.sin(angle);
    const reach = 1 / Math.hypot(c / half, d / rise);
    drawBar(
      pen,
      [
        [s + c * r, y + d * r],
        [s + c * reach, y + d * reach],
      ],
      0.024,
      o,
      0.036,
    );
  }
  const arc: Pair[] = [];
  for (let n = 0; n <= 6; n++) {
    const angle = Math.PI * (1 - n / 6);
    arc.push([s + Math.cos(angle) * r, y + Math.sin(angle) * r]);
  }
  drawBar(pen, arc, 0.026, o, 0.04);
}

const STEP = profile(
  [
    [0, -0.5],
    [0.3, -0.5],
    [0.3, -0.05],
    [0.338, -0.02],
    [0.345, 0.018],
    [0.325, 0.046],
    [0, 0.052],
  ],
  0.9,
);

/** Stone step with a rounded nose, a mat and an iron for muddy boots. */
export function drawStep(
  pen: Pen,
  s: number,
  half: number,
  y: number,
  stone: Paint,
  seed: number,
): void {
  use(pen, stone, 0.85, seed);
  pen.moulding(STEP, s - half, s + half, y);
  pen.detail(() => drawMat(pen, s, half, y, seed));
}

function drawMat(pen: Pen, s: number, half: number, y: number, seed: number): void {
  const mat = Math.min(0.42, half - 0.2);
  use(pen, paint('fabric', seed < 0.5 ? [0.34, 0.2, 0.1] : [0.2, 0.27, 0.16], 0.8), 0.8, 0.2);
  pen.block(s - mat, s + mat, y + 0.05, y + 0.066, 0.03, 0.29, FRONT | TOP | LEFT | RIGHT, 0.006);
  if (seed * 7 - Math.floor(seed * 7) > 0.45) return;
  use(pen, IRON, 0.8, 0.3);
  const at = s + half - 0.12;
  for (const hand of [-1, 1]) drawPost(pen, at + hand * 0.08, y + 0.04, y + 0.17, 0.16, 0.012);
  pen.block(at - 0.08, at + 0.08, y + 0.1, y + 0.125, 0.155, 0.165, FRONT | TOP | BOTTOM);
}

/** Small roof above a door: a barrel of metal on two curved brackets. */
export function drawBarrelHood(
  pen: Pen,
  s: number,
  y: number,
  half: number,
  depth: number,
  roof: Paint,
  lining: Paint,
  metal: Paint,
  lod: number,
): void {
  const steps = lod === 0 ? 10 : 4;
  const rise = Math.min(0.36, half * 0.42);
  const at = (j: number, r = 1): Pair => {
    const angle = Math.PI * (1 - j / steps);
    return [s + Math.cos(angle) * half * r, y + Math.sin(angle) * rise * r];
  };
  use(pen, roof, 1, 0.4);
  pen.grid(1, steps, (i, j): Spot => [...at(j), i ? 0 : depth]);
  use(pen, lining, 0.6, 0.4);
  pen.grid(1, steps, (i, j): Spot => [...at(j, 0.93), i ? depth - 0.01 : 0]);
  if (lod > 0) return;
  use(pen, roof, 1, 0.6);
  const arc = outline(Array.from({ length: steps + 1 }, (_, j) => at(j)));
  pen.ribbon(arc, 0, 0, HOOD_RIM, depth);
  // Raised seams of the sheets.
  pen.detail(() => {
    for (const t of [0.34, 0.67]) pen.ribbon(arc, 0, 0, HOOD_SEAM, depth * t);
  });
  for (const hand of [-1, 1]) {
    drawBracket(pen, s + hand * half * 0.9, y + rise * 0.36, depth * 0.9, 0.7, metal, 0.02);
  }
  use(pen, metal, 0.85, 0.4);
  pen.tube(
    [
      [s - half, y + 0.01, depth - 0.02],
      [s + half, y + 0.01, depth - 0.02],
    ],
    0.014,
    4,
  );
}

const HOOD_RIM = profile(
  [
    [-0.055, -0.03],
    [-0.05, 0.012],
    [0.0, 0.03],
    [0.03, 0.012],
    [0.03, -0.03],
  ],
  1.1,
);
const HOOD_SEAM = profile([
  [0, 0.012],
  [0.022, 0.008],
  [0.022, -0.008],
  [0, -0.012],
]);

/** Flat pane of solar glass in a slim frame, held by two rods. */
export function drawSlabHood(
  pen: Pen,
  s: number,
  y: number,
  half: number,
  depth: number,
  metal: Paint,
  lining: Paint,
  lod: number,
): void {
  // It leans a little, so that the rain runs back to the wall.
  const lean = 0.07;
  use(pen, paint('solar', [1, 1, 1], 0.1), 1, 0.4);
  pen.quad(
    [s - half, y + lean + 0.05, depth],
    [s + half, y + lean + 0.05, depth],
    [s + half, y + 0.05, 0],
    [s - half, y + 0.05, 0],
  );
  use(pen, lining, 0.62, 0.4);
  pen.quad(
    [s - half, y, 0],
    [s + half, y, 0],
    [s + half, y + lean, depth],
    [s - half, y + lean, depth],
  );
  use(pen, metal, 0.92, 0.4);
  pen.block(
    s - half - 0.02,
    s + half + 0.02,
    y + lean - 0.02,
    y + lean + 0.075,
    depth - 0.01,
    depth + 0.035,
    63,
    lod === 0 ? 0.01 : 0,
  );
  if (lod > 0) return;
  for (const hand of [-1, 1]) {
    const e = s + hand * half;
    const [a, b] = hand < 0 ? [e - 0.02, e + 0.012] : [e - 0.012, e + 0.02];
    pen.quad(
      [a, y + lean - 0.02, depth],
      [b, y + lean - 0.02, depth],
      [b, y + lean + 0.07, depth],
      [a, y + lean + 0.07, depth],
    );
    const x = hand < 0 ? a : b;
    const side: [Spot, Spot, Spot, Spot] = [
      [x, y - 0.02, 0],
      [x, y + lean - 0.02, depth],
      [x, y + lean + 0.075, depth],
      [x, y + 0.075, 0],
    ];
    if (hand < 0) pen.quad(...side);
    else pen.quad(side[1], side[0], side[3], side[2]);
    const x0 = s + hand * half * 0.82;
    pen.tube(
      [
        [x0, y + 0.72, 0.01],
        [x0, y + lean + 0.06, depth * 0.88],
      ],
      0.009,
      4,
    );
    drawKnob(pen, x0, y + 0.72, 0, 0.04, 0.02);
  }
  use(pen, LIGHT, 1, 0.5);
  pen.quad(
    [s - half * 0.7, y + lean * 0.8 - 0.004, depth * 0.8],
    [s + half * 0.7, y + lean * 0.8 - 0.004, depth * 0.8],
    [s + half * 0.7, y + lean * 0.8 + 0.001, depth * 0.84],
    [s - half * 0.7, y + lean * 0.8 + 0.001, depth * 0.84],
  );
}
