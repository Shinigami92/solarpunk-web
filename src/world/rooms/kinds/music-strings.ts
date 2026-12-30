import { chalk, orb, rod, slab, steel, strokes } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { curve, pole } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { UP, chip, cut, onWall, posed, round, shift, strip } from './workshop-things.ts';

/**
 * String instruments. All of them are drawn upright with their front along x, and their bodies are
 * 1 m long. `posed` gives them their real size. Outlines hold the height and half the width.
 */
type Outline = readonly Vec2[];

export const bend = (points: Outline, steps: number): Vec2[] =>
  curve(
    points.map(([y, w]): Vec3 => [y, w, 0]),
    steps,
  ).map(([y, w]) => [y, Math.max(0, w)]);

/** Violins, violas and cellos share these curves: two bouts, and a waist between sharp corners. */
const LOWER: Outline = [
  [0, 0],
  [0.007, 0.1],
  [0.04, 0.2],
  [0.115, 0.272],
  [0.21, 0.292],
  [0.31, 0.272],
  [0.36, 0.25],
  [0.395, 0.262],
];
const WAIST: Outline = [
  [0.395, 0.262],
  [0.415, 0.212],
  [0.47, 0.17],
  [0.55, 0.157],
  [0.63, 0.17],
  [0.67, 0.196],
  [0.685, 0.224],
];
const UPPER: Outline = [
  [0.685, 0.224],
  [0.715, 0.21],
  [0.76, 0.222],
  [0.82, 0.236],
  [0.9, 0.212],
  [0.958, 0.15],
  [0.99, 0.075],
  [1, 0],
];
const violOutline = (steps: number): Vec2[] => [
  ...bend(LOWER, steps),
  ...bend(WAIST, steps - 2).slice(1),
  ...bend(UPPER, steps).slice(1),
];

/** Half the width of an outline at a height. */
function widthAt(line: Outline, y: number): number {
  const k = Math.max(
    1,
    line.findIndex(([h]) => h >= y),
  );
  const [a, b] = [line[k - 1]!, line[k]!];
  return a[1] + ((b[1] - a[1]) * (y - a[0])) / Math.max(1e-6, b[0] - a[0]);
}

/**
 * How far an arched plate rises. It counts from the edge, so that the corners of the outline leave
 * no crease in the middle.
 */
function dome(z: number, w: number, y: number, arch: number): number {
  const t = Math.min(1, Math.max(0, w - Math.abs(z)) / 0.15);
  const crown = 1 - 3.2 * z * z;
  return arch * t * t * (3 - 2 * t) * crown * Math.max(0, 1 - Math.abs(2 * y - 1) ** 3.4) ** 0.8;
}

export const shaded = ([r, g, b]: Vec3, by: number): Vec3 => [r * by, g * by, b * by];

/** Front or back of a body. Its varnish gets darker towards the edge. */
export function plate(
  d: Draft,
  line: Outline,
  x: number,
  arch: number,
  front: boolean,
  tint: Vec3,
  burst = 0.35,
  grain = false,
): void {
  const steps =
    arch > 0 ? [-1, -0.92, -0.7, -0.38, 0, 0.38, 0.7, 0.92, 1] : [-1, -0.94, 0, 0.94, 1];
  const n = steps.length - 1;
  d.grid(
    n,
    line.length - 1,
    false,
    (i, j, p) => {
      const [y, w] = line[j]!;
      const s = steps[i]!;
      p[0] = x + (front ? 1 : -1) * dome(s * w, w, y, arch);
      p[1] = y;
      p[2] = (front ? -s : s) * w;
      p[3] = grain ? y : 0.55 + y * 0.03;
      p[4] = grain ? 0.5 + p[2]! : 1.5 + p[2]! * 0.1;
    },
    (i, j) => {
      const edge = Math.max(Math.abs(steps[i]!) ** 3, Math.abs(2 * line[j]![0] - 1) ** 7);
      return shaded(tint, 1.12 - burst * 1.4 * edge);
    },
  );
}

/** Sides of a body between two depths. They lie a little inside of the plates. */
export function ribs(
  d: Draft,
  line: Outline,
  from: number,
  to: number,
  inset: number,
  grain = false,
): void {
  const loop: Vec2[] = [
    ...line.map(([y, w]): Vec2 => [y, -Math.max(0, w - inset)]),
    ...line
      .slice(1, -1)
      .toReversed()
      .map(([y, w]): Vec2 => [y, Math.max(0, w - inset)]),
  ];
  const n = loop.length;
  d.grid(n, 1, true, (i, j, p) => {
    const [y, z] = loop[i % n]!;
    p[0] = j ? to : from;
    p[1] = Math.min(1 - inset, Math.max(inset, y));
    p[2] = z;
    p[3] = grain ? 0.2 + (i / n) * 0.8 : 0.55 + (i / n) * 0.03;
    p[4] = grain ? 0.4 + p[0]! : 1.5 + p[0]! * 0.2;
  });
}

/** Skin over a row of rings with the same number of points. They run from +x towards -z. */
export function loft(d: Draft, rings: readonly (readonly Vec3[])[]): void {
  const n = rings[0]!.length;
  d.grid(n, rings.length - 1, true, (i, j, p) => {
    const q = rings[j]![i % n]!;
    p[0] = q[0];
    p[1] = q[1];
    p[2] = q[2];
    p[3] = 0.55 + i * 0.003;
    p[4] = 1.5 + q[1] * 0.05;
  });
}

/** Rounded bar such as a fingerboard: its height, its place in front and half its width. */
export const bar =
  (thick: number) =>
  ([y, x, w]: Vec3): Vec3[] => [
    [x + thick * 0.35, y, 0],
    [x, y, -w],
    [x - thick, y, -w],
    [x - thick, y, w],
    [x, y, w],
  ];

/** Half-round neck below a fingerboard. `deep` is its thickness. */
export const neck = (y: number, x: number, w: number, deep: number): Vec3[] => [
  [x, y, 0],
  [x, y, -w],
  [x - deep * 0.6, y, -w * 0.82],
  [x - deep, y, 0],
  [x - deep * 0.6, y, w * 0.82],
  [x, y, w],
];

const EBONY: Vec3 = [0.035, 0.03, 0.032];
export const ebony = (d: Draft): void => void d.use('ceramic', EBONY, 0, 0.3);
export const varnish = (d: Draft, tint: Vec3): void => void d.use('ceramic', tint, 0.05, 0.3);

export interface ViolLook {
  tint: Vec3;
  /** A cello has deeper sides, more pegs that show, and stands on a spike. */
  cello?: boolean;
  /** White wood without varnish, and what is not yet on it. */
  strung?: boolean;
  neck?: boolean;
  /** Its back can be seen. */
  back?: boolean;
  fine?: boolean;
}

/** Violin, viola or cello. */
export function viol(
  d: Draft,
  { tint, cello = false, strung = true, neck: necked = true, back = false, fine: rich }: ViolLook,
): void {
  const line = violOutline(rich ? 11 : 7);
  const deep = cello ? 0.155 : 0.088;
  const lip = 0.012;
  const arch = 0.046;
  const top = lip + deep + lip;
  varnish(d, tint);
  plate(d, line, top, arch, true, tint);
  if (back) plate(d, line, 0, 0.036, false, shaded(tint, 0.9));
  varnish(d, shaded(tint, 0.5));
  ribs(d, line, lip + deep, top, 0);
  if (back) ribs(d, line, 0, lip, 0);
  varnish(d, shaded(tint, 0.72));
  ribs(d, line, lip * 0.5, lip + deep, 0.011);
  soundHoles(d, line, top, arch);
  if (necked) violNeck(d, top, deep, tint, rich);
  if (strung) fittings(d, top, arch, cello);
}

/** Neck with its fingerboard and the scroll. Its body would be 1 m long and end at y = 1. */
export function violNeck(d: Draft, top: number, deep: number, tint: Vec3, rich = false): void {
  varnish(d, shaded(tint, 0.85));
  loft(d, [
    neck(0.97, top + 0.03, 0.05, deep + 0.03),
    neck(1.0, top + 0.03, 0.045, deep * 0.9),
    neck(1.05, top + 0.026, 0.036, 0.06),
    neck(1.33, top + 0.004, 0.031, 0.045),
    neck(1.39, top - 0.002, 0.032, 0.06),
  ]);
  head(d, top, tint, rich);
  ebony(d);
  loft(
    d,
    (
      [
        [0.6, top + 0.093, 0.0],
        [0.602, top + 0.094, 0.058],
        [1.372, top + 0.02, 0.034],
        [1.374, top + 0.018, 0],
      ] as const
    ).map(bar(0.017)),
  );
}

/** The two holes in the shape of an f. */
function soundHoles(d: Draft, line: Outline, top: number, arch: number): void {
  d.use('ceramic', [0.02, 0.012, 0.01], 0, 0.3);
  const at = (y: number, z: number): Vec3 => [
    top + 0.0018 + dome(z, widthAt(line, y), y, arch),
    y,
    z,
  ];
  const shape = curve(
    (
      [
        [0.552, 0.07],
        [0.575, 0.082],
        [0.565, 0.1],
        [0.52, 0.107],
        [0.46, 0.112],
        [0.4, 0.119],
        [0.362, 0.132],
        [0.352, 0.15],
        [0.372, 0.162],
      ] as const
    ).map(([y, z]): Vec3 => [y, z, 0]),
    11,
  );
  for (const s of [-1, 1]) {
    for (let k = 1; k < shape.length; k++) {
      const [a, b] = [shape[k - 1]!, shape[k]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const h = 0.0068 * (0.65 + 0.35 * Math.sin((k / shape.length) * Math.PI));
      const [ny, nz] = [(-(b[1] - a[1]) / l) * h, ((b[0] - a[0]) / l) * h];
      const [p, q] = [
        [at(a[0] + ny, s * (a[1] + nz)), at(a[0] - ny, s * (a[1] - nz))],
        [at(b[0] + ny, s * (b[1] + nz)), at(b[0] - ny, s * (b[1] - nz))],
      ] as const;
      if (s < 0) d.quad(p[0], q[0], q[1], p[1]);
      else d.quad(p[1], q[1], q[0], p[0]);
    }
    for (const [y, z, r] of [
      [0.547, 0.068, 0.0125],
      [0.377, 0.158, 0.0155],
    ] as const) {
      const [x] = at(y, s * z);
      cut(d, onWall(x, y, s * z), round(0, 0, r, 8), 0.0006);
    }
  }
}

/** Pegbox with its pegs, and the scroll. */
function head(d: Draft, top: number, tint: Vec3, rich: boolean): void {
  const wood = shaded(tint, 0.85);
  varnish(d, wood);
  const side = (y: number, x: number, w: number, deep: number): Vec3[] => [
    [x, y, -w],
    [x - deep, y, -w],
    [x - deep, y, w],
    [x, y, w],
  ];
  loft(d, [
    side(1.36, top + 0.012, 0.034, 0.055),
    side(1.42, top + 0.004, 0.036, 0.08),
    side(1.55, top - 0.032, 0.03, 0.06),
  ]);
  ebony(d);
  d.quad(
    [top + 0.0095, 1.385, 0.02],
    [top + 0.0095, 1.385, -0.02],
    [top - 0.025, 1.54, -0.015],
    [top - 0.025, 1.54, 0.015],
  );
  varnish(d, wood);
  // The scroll winds inwards and gets wider on its way.
  const c: Vec2 = [top - 0.052, 1.598];
  const turns = rich ? 1.7 : 1.4;
  const steps = rich ? 22 : 13;
  const wind = (u: number, z: number): Vec3 => {
    const a = Math.PI * 1.15 - u * turns * Math.PI * 2;
    const r = 0.058 * (1 - 0.74 * u);
    return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, z];
  };
  if (rich) {
    for (const s of [-1, 1])
      pole(
        d,
        Array.from({ length: steps + 1 }, (_, k) =>
          wind(k / steps, s * (0.012 + 0.032 * (k / steps))),
        ),
        (t) => 0.021 - 0.008 * t,
        6,
        [0, 0, 1],
      );
  } else
    pole(
      d,
      Array.from({ length: steps + 1 }, (_, k) => wind(k / steps, 0)),
      (t) => 0.026 - 0.008 * t,
      5,
      [0, 0, 1],
    );
  rod(d, [c[0], c[1], -0.056], [c[0], c[1], 0.056], 0.016, 7);
  ebony(d);
  for (const [k, y] of [1.405, 1.44, 1.478, 1.514].entries()) {
    const s = k % 2 ? 1 : -1;
    const x = top - 0.022 - k * 0.009;
    d.tube(
      [
        [x, y, -s * 0.045],
        [x, y, s * 0.085],
      ],
      (t) => 0.007 + 0.004 * t,
      5,
    );
    orb(d, x, y, s * 0.105, 0.024, { sides: 6, rows: 4, tall: 0.8 });
  }
}

/** Bridge, tailpiece, strings and what the player holds or stands it on. */
function fittings(d: Draft, top: number, arch: number, cello: boolean): void {
  const saddle = top + arch - 0.003;
  const high = 0.1;
  // Bridge of pale maple, with feet and a hollow between them
  d.use('ceramic', [0.86, 0.62, 0.36], 0.05, 0.3);
  const board = {
    o: [saddle, 0.459, 0] as Vec3,
    right: [0, 0, -1] as Vec3,
    up: [1, 0, 0] as Vec3,
  };
  cut(
    d,
    board,
    [
      [-0.058, -0.008],
      [-0.03, -0.004],
      [-0.026, 0.02],
      [0.026, 0.02],
      [0.03, -0.004],
      [0.058, -0.008],
      [0.05, 0.022],
      [0.036, 0.045],
      [0.056, 0.07],
      [0.045, high * 0.9],
      [0.015, high],
      [-0.015, high],
      [-0.045, high * 0.9],
      [-0.056, 0.07],
      [-0.036, 0.045],
      [-0.05, 0.022],
    ],
    0.012,
    { back: true },
  );
  ebony(d);
  loft(
    d,
    (
      [
        [0.012, top + 0.032, 0],
        [0.014, top + 0.034, 0.022],
        [0.31, top + 0.108, 0.06],
        [0.325, top + 0.108, 0],
      ] as const
    ).map(bar(0.018)),
  );
  chip(d, [top + 0.008, 0.004, 0], [0, 0, 1], UP, [0.03, 0.008, 0.012]);
  if (cello) {
    steel(d);
    d.tube(
      [
        [top * 0.5, 0.01, 0],
        [top * 0.5, -0.29, 0],
      ],
      0.0065,
      6,
    );
    ebony(d);
    rod(d, [top * 0.5, 0.02, 0], [top * 0.5, -0.04, 0], 0.022, 7);
  } else {
    // Rest for the chin
    posed(d, [top + 0.045, 0.085, 0.13], [0.98, -0.199, 0], [0.199, 0.98, 0], (own) => {
      ebony(own);
      own.sheet(
        6,
        4,
        0.012,
        (i, j, p) => {
          const a = (i / 6) * Math.PI * 2;
          const r = (j / 4) * 0.092;
          p[0] = 0.02 * (j / 4) ** 2;
          p[1] = Math.sin(-a) * r * 0.74;
          p[2] = Math.cos(a) * r;
        },
        () => {},
        () => {},
      );
    });
  }
  steel(d);
  for (const k of [-1.5, -0.5, 0.5, 1.5]) {
    const lift = 0.004 - 0.005 * Math.abs(k) ** 1.5;
    d.tube(
      [
        [top + 0.112, 0.318, k * 0.027],
        [saddle + high + lift, 0.453, k * 0.03],
        [top + 0.026 + lift * 0.4, 1.374, k * 0.0145],
      ],
      cello ? 0.0021 : 0.0026,
      3,
    );
  }
}

/** Bow with a bent stick. It hangs or lies along y, and its hair looks to x. */
export function bow(d: Draft, long: number): void {
  varnish(d, [0.34, 0.11, 0.045]);
  d.tube(
    [0, 0.25, 0.5, 0.75, 0.97].map((t): Vec3 => [-0.012 + 0.02 * (2 * t - 1) ** 2, t * long, 0]),
    (t) => 0.0052 - 0.0018 * t,
    5,
  );
  slab(d, 0.018, long * 0.955, 0, 0.012, long * 0.985, 0.004, 0, { bevel: 0 });
  ebony(d);
  slab(d, 0.013, long * 0.06, 0, 0.012, long * 0.12, 0.006, 0, { bevel: 0 });
  d.use('ceramic', [0.92, 0.88, 0.76], 0, 0.3);
  for (const s of [1, -1]) {
    const [x, w] = [0.026, 0.0045 * s];
    d.quad([x, long * 0.09, w], [x, long * 0.09, -w], [x, long * 0.97, -w], [x, long * 0.97, w]);
  }
  steel(d);
  d.tube(
    [
      [0.006, -0.012, 0],
      [0.006, 0.012, 0],
    ],
    0.0055,
    6,
  );
}

/** Body that still needs its front: the ribs around a mould. */
export function ribsInMould(d: Draft): void {
  const line = violOutline(8);
  d.use('beam', [1.35, 1.12, 0.84], 0.1, 0.4);
  ribs(d, line, 0, 0.088, 0.011, true);
  d.use('beam', [0.95, 0.68, 0.46], 0.12, 0.7);
  const mould = line.map(([y, w]): Vec2 => [
    -Math.max(0, w - 0.022),
    Math.min(0.98, Math.max(0.02, y)),
  ]);
  const outline: Vec2[] = [
    ...mould.map(([a, b]): Vec2 => [-a, b]),
    ...mould
      .slice(1, -1)
      .toReversed()
      .map(([a, b]): Vec2 => [a, b]),
  ];
  cut(d, onWall(0.02, 0, 0), outline, 0.045, { back: true });
  d.use('ceramic', [0.05, 0.035, 0.03], 0, 0.3);
  for (const y of [0.24, 0.52, 0.8]) cut(d, onWall(0.0652, y, 0), round(0, 0, 0.045, 10), 0.001);
}

/** Flat template or a front that has only been sawn out. */
export function blank(d: Draft, tint: Vec3, thick: number, holes = false): void {
  const line = violOutline(8);
  d.use('beam', tint, 0.12, 0.4);
  plate(d, line, thick, holes ? 0.046 : 0, true, tint, 0, true);
  ribs(d, line, 0, thick, 0, true);
  if (holes) soundHoles(d, line, thick, 0.046);
}

/** Outline of a violin as points around it, for clamps along its edge. */
export const violEdge = (steps: number): Vec2[] => violOutline(steps);

/** Case of a cello, standing on its end. It is 1 m long too. */
export function celloCase(d: Draft, tint: Vec3): void {
  const line = bend(
    [
      [0, 0],
      [0.004, 0.09],
      [0.03, 0.14],
      [0.12, 0.178],
      [0.24, 0.17],
      [0.34, 0.135],
      [0.44, 0.14],
      [0.53, 0.12],
      [0.62, 0.065],
      [0.78, 0.058],
      [0.93, 0.06],
      [0.985, 0.045],
      [1, 0],
    ],
    24,
  );
  varnish(d, tint);
  plate(d, line, 0.16, 0.035, true, tint, 0.18);
  plate(d, line, 0, 0.03, false, tint, 0.18);
  ribs(d, line, 0, 0.16, 0);
  steel(d);
  ribs(d, line, 0.098, 0.104, -0.002);
  ebony(d);
  pole(
    d,
    [
      [0.12, 0.3, -0.148],
      [0.12, 0.32, -0.185],
      [0.12, 0.4, -0.185],
      [0.12, 0.42, -0.14],
    ],
    0.008,
    5,
  );
  brass(d);
  for (const y of [0.08, 0.26, 0.5, 0.75])
    chip(d, [0.1, y, -widthAt(line, y) - 0.003], UP, [0, 0, -1], [0.018, 0.004, 0.02]);
}

/** Drawing of a violin on a large sheet of paper, with its measures. */
export function blueprint(d: Draft, x: number, y: number, z: number): void {
  const board = onWall(x, y, z);
  d.use('plaster', [0.9, 0.84, 0.68], 0.08, 0.4);
  cut(d, board, strip(0, 0, 0.62, 0.23), 0.002);
  chalk(d, [0.13, 0.16, 0.26]);
  const line = violOutline(5);
  const size = 0.38;
  const [a, b] = [-0.075, 0.05];
  const shape = (s: number): Vec2[] => line.map(([h, w]): Vec2 => [a + s * w * size, b + h * size]);
  const mark = (h: number): Vec2[] => [
    [a - 0.13, b + h * size],
    [a + 0.13, b + h * size],
  ];
  strokes(
    d,
    shift(board, 0, 0, 0.003),
    [
      shape(1),
      shape(-1),
      mark(0),
      mark(0.45),
      mark(1),
      [
        [a, b - 0.02],
        [a, b + 0.55],
      ],
      [
        [a - 0.014, b + 0.38],
        [a - 0.011, b + 0.5],
        [a + 0.011, b + 0.5],
        [a + 0.014, b + 0.38],
      ],
      // The same from the side
      [
        [0.13, 0.05],
        [0.175, 0.05],
        [0.185, 0.24],
        [0.175, 0.43],
        [0.13, 0.43],
        [0.13, 0.05],
      ],
      [
        [0.175, 0.43],
        [0.168, 0.56],
        [0.15, 0.58],
        [0.145, 0.56],
        [0.155, 0.43],
      ],
    ],
    0.0022,
  );
  brass(d);
  for (const s of [-1, 1]) cut(d, shift(board, s * 0.21, 0.6, 0.002), round(0, 0, 0.009, 7), 0.004);
}
