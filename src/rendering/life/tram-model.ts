import { hash, lerp, smoothstep as smooth } from '../../world/random.ts';
import { CABIN, doorOf, hasCab, seatsOf } from '../../world/life/cabin.ts';
import { CHARGER } from '../../world/life/station-model.ts';
import { SECTION, TRAM_WIDTH } from '../../world/life/tram.ts';
import { Kit, normalOf, PART, RISE, type Surface } from './tram-kit.ts';
import type { P3, WeaveMesh } from './weave.ts';

const HALF = TRAM_WIDTH / 2;
export const BOTTOM = 0.13;
export const TOP = 3.28;
const MIDDLE = (BOTTOM + TOP) / 2;
const TALL = (TOP - BOTTOM) / 2;
/** Where the straight body ends and the nose begins. */
const FRONT = SECTION / 2 - 2.1;
const BACK = -SECTION / 2 + 0.22;
/** Where the side wall ends and the roof begins. */
const EAVES = 2.75;
/** How far the leaves of a door slide. */
const SLIDE = 0.7;

/** Half of the width of the tram at a height. The wall leans in towards the roof. */
export function girth(y: number): number {
  const q = Math.min(Math.max((y - MIDDLE) / TALL, -1), 1);
  if (q < 0) {
    return HALF * Math.sqrt(Math.max(0, 1 - (-q) ** 20)) * (1 - 0.05 * smooth(0.3, 1, -q));
  }
  const s = q ** (1 / 0.42);
  return HALF * Math.max(0, 1 - s * s) ** 0.21 * (1 - 0.1 * smooth(0.1, 1, q));
}

/** The inside of the wall. */
const lining = (y: number): number => Math.min(CABIN.half + 0.02, girth(y) - 0.045);

/** Hole in a wall, in metres along the tram and above the rails. */
interface Opening {
  z0: number;
  z1: number;
  y0: number;
  y1: number;
  /** Radius of the corners at the top and at the bottom. */
  top: number;
  bottom: number;
}

const pane = (z0: number, z1: number, y0 = 1.12, y1 = 2.5, r = 0.2): Opening => ({
  z0,
  z1,
  y0,
  y1,
  top: r,
  bottom: r * 0.7,
});
const windowsOf = (index: number): Opening[] =>
  hasCab(index)
    ? [pane(-4.16, -2.86), pane(-2.72, -1.36), pane(0.52, 2.2)]
    : [pane(-4.16, -2.62), pane(-2.48, -0.94), pane(0.94, 2.48), pane(2.62, 4.16)];
const doorway = (index: number): Opening => {
  const z = doorOf(index);
  return {
    z0: z - CABIN.door,
    z1: z + CABIN.door,
    y0: CABIN.floor,
    y1: CABIN.doorTop,
    top: 0.14,
    bottom: 0,
  };
};
const BOGIES: Record<'cab' | 'middle', readonly number[]> = {
  cab: [-2.5, 1.45],
  middle: [-2.6, 2.6],
};
const bogiesOf = (index: number): readonly number[] => BOGIES[hasCab(index) ? 'cab' : 'middle'];
const archOf = (z: number): Opening => ({
  z0: z - 0.86,
  z1: z + 0.86,
  y0: BOTTOM,
  y1: 0.56,
  top: 0.26,
  bottom: 0,
});

const STEPS = 5;
/** Outline of an opening: corner by corner, counter-clockwise seen from +x. */
function loopOf({ z0, z1, y0, y1, top, bottom }: Opening): [z: number, y: number][] {
  const points: [number, number][] = [];
  const corners = [
    [z1, y1, top, 0],
    [z0, y1, top, 1],
    [z0, y0, bottom, 2],
    [z1, y0, bottom, 3],
  ] as const;
  for (const [z, y, r, k] of corners) {
    const cz = z + (k === 0 || k === 3 ? -r : r);
    const cy = y + (k < 2 ? -r : r);
    for (let i = 0; i <= STEPS; i++) {
      const a = ((k + i / STEPS) * Math.PI) / 2;
      points.push([cz + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  points.push(points[0]!);
  return points;
}

/** Heights at which the bent wall has corners. */
const WALL = [0.17, 0.24, 0.8, 1.6, 2.1, 2.62];
const LEAF = [1.4, 1.9];
/** The same outline with a point wherever the wall bends, or the frame would leave gaps to it. */
function frameOf(
  hole: Opening,
  bends: readonly number[] = [...WALL, 0.56, 1.12],
): [number, number][] {
  const points: [number, number][] = [];
  loopOf(hole).forEach((point, i, all) => {
    points.push(point);
    const next = all[i + 1];
    if (!next || Math.abs(next[0] - point[0]) > 1e-6) return;
    const [low, high] = [Math.min(point[1], next[1]), Math.max(point[1], next[1])];
    const up = Math.sign(next[1] - point[1]);
    for (const y of bends.toSorted((a, b) => (a - b) * up))
      if (y > low + 0.01 && y < high - 0.01) points.push([point[0], y]);
  });
  return points;
}

const inside = ({ z0, z1, y0, y1 }: Opening, z: number, y: number): boolean =>
  z > z0 && z < z1 && y > y0 && y < y1;

const lines = (values: number[], from: number, to: number): number[] =>
  [...new Set([from, ...values, to])].filter((v) => v >= from && v <= to).toSorted((a, b) => a - b);

/** Wall on one side with holes in it. The corners of the holes are round. */
function wall(
  kit: Kit,
  side: number,
  wide: (y: number) => number,
  range: { z0: number; z1: number; y0: number; y1: number },
  heights: number[],
  holes: readonly Opening[],
  outwards: boolean,
): void {
  const at: Surface = (z, y) => [side * wide(y), y, z];
  const flip = side > 0 === outwards;
  kit.patch(
    at,
    lines(
      holes.flatMap(({ z0, z1 }) => [z0, z1]),
      range.z0,
      range.z1,
    ),
    lines([...heights, ...holes.flatMap(({ y0, y1 }) => [y0, y1])], range.y0, range.y1),
    { flip, skip: (z, y) => holes.some((hole) => inside(hole, z, y)) },
  );
  for (const hole of holes) {
    const loop = loopOf(hole);
    for (let k = 0; k < 4; k++) {
      if ((k < 2 ? hole.top : hole.bottom) === 0) continue;
      const z = k === 0 || k === 3 ? hole.z1 : hole.z0;
      const y = k < 2 ? hole.y1 : hole.y0;
      if (y < range.y0 || y > range.y1) continue;
      const put = (a: number, b: number): number => {
        const n = normalOf(at, a, b);
        return kit.vertex(at(a, b), flip ? [-n[0], -n[1], -n[2]] : n, a, b);
      };
      const corner = put(z, y);
      const arc = Array.from({ length: STEPS + 1 }, (_, i) => {
        const [a, b] = loop[k * (STEPS + 1) + i]!;
        return put(a, b);
      });
      for (let i = 0; i < STEPS; i++) {
        if (flip) kit.triangle(corner, arc[i]!, arc[i + 1]!);
        else kit.triangle(corner, arc[i + 1]!, arc[i]!);
      }
    }
  }
}

/** The thickness of a wall around a hole. */
function reveal(
  kit: Kit,
  side: number,
  hole: Opening,
  outer: (y: number) => number,
  inner: (y: number) => number,
  bends?: readonly number[],
): void {
  const loop = frameOf(hole, bends);
  const cz = (hole.z0 + hole.z1) / 2;
  const cy = (hole.y0 + hole.y1) / 2;
  kit.net(
    [outer, inner].map((wide) => loop.map(([z, y]): P3 => [side * wide(y), y, z])),
    (p) => [0, cy - p[1], cz - p[2]],
    { closed: true },
  );
}

/** Bead around a hole. */
function bead(
  kit: Kit,
  side: number,
  hole: Opening,
  wide: (y: number) => number,
  r: number,
  bends?: readonly number[],
): void {
  kit.tube(
    frameOf(hole, bends).map(([z, y]): P3 => [side * wide(y), y, z]),
    r,
    4,
  );
}

/** Outline of the nose from the middle of the floor over one side to the middle of the roof. */
const RIGHT: readonly (readonly [x: number, y: number])[] = [
  [0, BOTTOM],
  [0.7, BOTTOM],
  [1.02, BOTTOM + 0.02],
  ...[0.22, 0.34, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.4, 2.6, EAVES].map((y): [number, number] => [
    girth(y),
    y,
  ]),
  ...[31, 42, 56, 73, 90].map((degrees): [number, number] => {
    const y = MIDDLE + TALL * Math.sin((degrees * Math.PI) / 180) ** 0.42;
    return [degrees === 90 ? 0 : girth(y), y];
  }),
];
/** Index of the lower edge of the windscreen in `RIGHT`. */
const SILL = 8;
const OUTLINE: readonly (readonly [x: number, y: number])[] = [
  ...RIGHT,
  ...RIGHT.slice(0, -1)
    .toReversed()
    .map(([x, y]): [number, number] => [-x, y]),
];
const NOSE_ROWS = 11;
const HOOD = 2;

/** Point of the nose. t is 0 where the body ends and 1 at the tip. */
function nose(t: number, [x, y]: readonly [number, number], shrink = 0): P3 {
  const a = (Math.min(t, 0.999) * Math.PI) / 2;
  const c = Math.cos(a);
  const height = 1.35 + (y - 1.35) * c ** 0.62;
  const high = Math.max(0, (height - BOTTOM) / (TOP - BOTTOM));
  const reach = 2.25 - 0.95 * high ** 1.5 - shrink;
  return [
    (x - Math.sign(x) * shrink) * Math.sqrt(c),
    height - (y > 1.35 ? shrink : -shrink) * c,
    FRONT + Math.sin(a) * reach,
  ];
}
/** How far forward the hull of the nose reaches at a place, seen from the front. */
function hull(x: number, y: number): number {
  let near = 0;
  let far = 1;
  const place = (t: number): number => {
    const c = Math.cos((t * Math.PI) / 2);
    return girth(1.35 + (y - 1.35) / Math.max(c, 1e-4) ** 0.62) * Math.sqrt(c);
  };
  for (let i = 0; i < 24; i++) {
    const t = (near + far) / 2;
    if (place(t) > Math.abs(x)) near = t;
    else far = t;
  }
  const high = Math.max(0, (y - BOTTOM) / (TOP - BOTTOM));
  return FRONT + Math.sin((near * Math.PI) / 2) * (2.25 - 0.95 * high ** 1.5);
}
/** Where the windscreen begins: early at the sides and late in the middle of the roof. */
const brow = ([x]: readonly [number, number]): number =>
  0.09 + 0.34 * (1 - Math.abs(x) / HALF) ** 0.8;
const noseRows = (shrink: number): P3[][] =>
  Array.from({ length: NOSE_ROWS + 1 }, (_, i) =>
    OUTLINE.map((point) => {
      const from = brow(point);
      const t = i <= HOOD ? (from * i) / HOOD : lerp(from, 1, (i - HOOD) / (NOSE_ROWS - HOOD));
      return nose(t, point, shrink);
    }),
  );
const isScreen = (i: number, j: number): boolean =>
  i >= HOOD && j >= SILL && j < OUTLINE.length - 1 - SILL;

const CREAM = [1, 1, 1] as const;
const IVORY = [0.72, 0.67, 0.58] as const;
const OAK = [1, 1, 1] as const;
const BRASS = [0.86, 0.62, 0.3] as const;
const STEEL = [0.62, 0.64, 0.66] as const;
const INK = [0.03, 0.035, 0.04] as const;

function buildNose(kit: Kit, shell: Kit): void {
  const out = (p: P3): P3 => [p[0], p[1] - 1.5, p[2] - 2];
  const rows = noseRows(0);
  shell.use(PART.shell, CREAM).net(rows, out, { skip: isScreen });
  kit
    .use(PART.plain, [0.1, 0.12, 0.12], 0.5)
    .net(noseRows(0.05), (p) => [-p[0], 1.5 - p[1], 2 - p[2]], { skip: isScreen });
  // Brass runs around the windscreen, and dark rubber on both sides of it.
  const last = OUTLINE.length - 1;
  const edgeOf = (all: P3[][]): P3[] => [
    ...Array.from({ length: NOSE_ROWS - HOOD }, (_, i) => all[NOSE_ROWS - i]![SILL]!),
    ...OUTLINE.slice(SILL, last - SILL + 1).map((_, j) => all[HOOD]![SILL + j]!),
    ...Array.from({ length: NOSE_ROWS - HOOD }, (_, i) => all[HOOD + 1 + i]![last - SILL]!),
  ];
  const edge = edgeOf(rows);
  kit.use(PART.rubber, INK, 0.8).net([edge, edgeOf(noseRows(0.05))], (p) => [-p[0], 2 - p[1], 1]);
  kit.use(PART.metal, BRASS).tube(edge, 0.026, 5);
  // A seam between the body and the nose
  kit.use(PART.metal, BRASS).tube(rows[0]!.slice(3, last - 2), 0.012, 4);
  // The sun on the nose: a disc with rays
  const tip = nose(1, OUTLINE[0]!);
  const [, ty, tz] = tip;
  kit.use(PART.metal, BRASS).turned(
    [0, ty, tz - 0.02],
    'z',
    [
      // Closed at the back: the driver sees it through the windscreen.
      [0, 0],
      [0.17, 0],
      [0.165, 0.055],
      [0.12, 0.07],
    ],
    24,
  );
  kit.use(PART.lamp).turned(
    [0, ty, tz + 0.035],
    'z',
    [
      [0.12, 0.012],
      [0.09, 0.035],
      [0, 0.045],
    ],
    20,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    const long = i % 2 === 0 ? 0.42 : 0.3;
    const ray = Array.from({ length: 4 }, (_, k): P3 => {
      const r = 0.17 + (long * k) / 3;
      const x = Math.cos(a) * r;
      const y = -Math.sin(a) * r * 0.75;
      return [x, ty + y, hull(x, ty + y) + 0.008];
    });
    kit.use(PART.metal, BRASS).tube(ray, (t) => 0.014 * (1 - t * 0.7), 4);
  }
  // Two lamps on each side in brass rings, and a bumper
  for (const x of [-1, 1]) {
    for (const [dx, r] of [
      [0.56, 0.12],
      [0.84, 0.075],
    ] as const) {
      const z = hull(dx - r * 0.7, 0.78);
      kit.use(PART.metal, BRASS).turned(
        [x * dx, 0.78, z - 0.13],
        'z',
        [
          [r + 0.034, -0.15],
          [r + 0.032, 0.15],
          [r + 0.018, 0.17],
          [r, 0.15],
        ],
        18,
      );
      kit.use(PART.lamp).turned(
        [x * dx, 0.78, z],
        'z',
        [
          [r, 0.03],
          [r * 0.8, 0.055],
          [0, 0.07],
        ],
        16,
      );
    }
    // Camera in place of a mirror
    kit.use(PART.plain, INK).tube(
      [
        [x * 1.17, 2.44, 2.78],
        [x * 1.3, 2.47, 2.84],
        [x * 1.36, 2.45, 2.88],
      ],
      0.018,
      5,
    );
    kit.blob([x * 1.36, 2.42, 2.88], [0.035, 0.05, 0.07], 2, 0.6);
  }
  const bumper = Array.from({ length: 19 }, (_, i): P3 => {
    const x = Math.sin((i / 18 - 0.5) * Math.PI) * 1.04;
    return [x, 0.4, hull(x, 0.4) + 0.02];
  });
  kit.use(PART.rubber, INK).tube(bumper, 0.055, 6);
}

/** What the driver has: a desk with screens, a lever and a seat. */
function buildCab(kit: Kit): void {
  const desk = [
    [3.04, 0.35],
    [2.98, 0.72],
    [3.18, 1.02],
    [3.32, 1.12],
    [3.6, 1.22],
    [3.85, 1.24],
  ] as const;
  kit.use(PART.wood, OAK, 0.6).net(
    desk.map(([z, y], i) =>
      Array.from({ length: 9 }, (_, j): P3 => {
        const x = (j / 4 - 1) * 0.86;
        return [x, y, z + (i < 2 ? 0 : 0.18 * (x / 0.86) ** 2)];
      }),
    ),
    [0, 1, -1],
  );
  for (const x of [-0.36, 0, 0.36]) {
    kit.use(PART.plain, INK, 0.6).box([x, 1.3, 3.62], [0.15, 0.1, 0.012]);
    kit
      .use(PART.screen, [0.5 + x, 0.8, 1], 0.7)
      .quad(
        [x + 0.13, 1.22, 3.605],
        [x - 0.13, 1.22, 3.605],
        [x - 0.13, 1.38, 3.605],
        [x + 0.13, 1.38, 3.605],
      );
  }
  kit.use(PART.metal, BRASS, 0.6).tube(
    [
      [0.3, 1.08, 3.3],
      [0.3, 1.24, 3.24],
    ],
    0.014,
    6,
  );
  kit.blob([0.3, 1.25, 3.235], [0.03, 0.03, 0.03], 2, 1);
  buildSeat(kit, 0, 2.86, 1, 0.08);
}

/** Curved wooden seat with cushions. */
function buildSeat(kit: Kit, x: number, z: number, way: number, up = 0): void {
  const base = CABIN.floor + up;
  const at = (dx: number, dy: number, dz: number): P3 => [x + dx, base + dy, z + dz * way];
  // The shell is one bent sheet: seat, bend and back, which ends in an arch.
  const line: readonly (readonly [dz: number, dy: number])[] = [
    [0.25, 0.37],
    [0.2, 0.395],
    [-0.08, 0.375],
    [-0.19, 0.4],
    [-0.235, 0.5],
    [-0.285, 0.78],
    [-0.32, 1.02],
    [-0.335, 1.12],
  ];
  const cut = (i: number, thick: number, wide: number, arch: number): P3[] =>
    Array.from({ length: 7 }, (_, j) => {
      const s = j / 3 - 1;
      const [dz, dy] = line[i]!;
      const [bz, by] = line[Math.max(0, i - 1)]!;
      const [cz, cy] = line[Math.min(line.length - 1, i + 1)]!;
      const l = Math.hypot(cz - bz, cy - by);
      // Off the sheet, towards whoever sits on it
      const nz = -(by - cy) / l;
      const ny = (bz - cz) / l;
      const drop = i > 5 ? arch * s * s * (i - 5) : 0;
      return at(s * wide, dy + ny * thick - drop + 0.012 * s * s, dz + nz * thick + 0.02 * s * s);
    });
  const all = line.map((_, i) => i);
  const forwards = (): P3 => [0, 1, way];
  const backwards = (): P3 => [0, -1, -way];
  kit.use(PART.wood, OAK, 0.72).net(
    all.map((i) => cut(i, 0, 0.225, 0.05)),
    backwards,
    { uv: (_, i, j) => [j * 0.075, i * 0.16] },
  );
  kit.net(
    all.map((i) => cut(i, 0.018, 0.225, 0.05)),
    forwards,
    { uv: (_, i, j) => [j * 0.075, i * 0.16] },
  );
  // Rim of the sheet
  const rim = [
    ...all.map((i) => cut(i, 0.009, 0.225, 0.05)[0]!),
    ...cut(7, 0.009, 0.225, 0.05).slice(1, 6),
    ...all.toReversed().map((i) => cut(i, 0.009, 0.225, 0.05)[6]!),
  ];
  kit.tube(rim, 0.013, 4);
  // Cushions
  const cushion = (rows: readonly number[], wide: number): void => {
    kit.use(PART.fabric, CREAM, 0.72);
    const body = rows.map((i, k) =>
      cut(i, k === 0 || k === rows.length - 1 ? 0.02 : 0.055, wide, 0.05).map((p, j): P3 =>
        j === 0 || j === 6 ? cut(i, 0.02, wide, 0.05)[j]! : p,
      ),
    );
    kit.net(body, forwards, { uv: (_, i, j) => [(j / 6) * 0.4, (rows[i] ?? 0) * 0.14] });
  };
  cushion([0, 1, 2, 3], 0.2);
  cushion([4, 5, 6, 7], 0.19);
  // Foot and a handle for those who stand
  kit.use(PART.metal, STEEL, 0.5).tube([at(0, 0, 0.02), at(0, 0.38, -0.02)], 0.03, 6);
  kit.turned(
    at(0, 0, 0.02),
    'y',
    [
      [0.09, 0],
      [0.085, 0.015],
      [0.03, 0.03],
    ],
    10,
  );
  if (up > 0) return;
  const aisle = x > 0 ? -1 : 1;
  kit
    .use(PART.metal, BRASS, 0.75)
    .tube(
      [
        at(aisle * 0.215, 0.86, -0.305),
        at(aisle * 0.24, 0.98, -0.32),
        at(aisle * 0.23, 1.1, -0.33),
        at(aisle * 0.16, 1.16, -0.335),
        at(aisle * 0.06, 1.15, -0.335),
      ],
      0.012,
      5,
      true,
    );
}

/** Cross-section of the ceiling from wall to wall. */
const CEILING: readonly (readonly [x: number, y: number])[] = [
  // Above the windows, or it would show in them from outside
  [1.17, 2.505],
  [1.1, 2.535],
  [1.05, 2.61],
  [0.96, 2.67],
  [0.8, 2.71],
  [0.4, 2.735],
  [0, 2.745],
];

function buildInside(kit: Kit, index: number, holes: readonly Opening[]): void {
  const cab = hasCab(index);
  const end = cab ? FRONT : -BACK;
  const range = { z0: BACK, z1: end, y0: CABIN.floor, y1: 2.54 };
  for (const side of [-1, 1]) {
    // Wood below the windows, ivory between them
    kit.use(PART.wood, OAK, 0.72);
    const low = [doorway(index), ...bogiesOf(index).map(archOf)];
    wall(kit, side, lining, { ...range, y1: 1.06 }, [], low, false);
    kit.use(PART.plain, IVORY, 0.78);
    wall(kit, side, lining, { ...range, y0: 1.06 }, [1.6, 2.1], holes, false);
    // A rail runs from door to door, and lines bend out of it around the windows.
    kit.use(PART.metal, BRASS, 0.78);
    const door = doorway(index);
    for (const [a, b] of [
      [BACK, door.z0 - 0.06],
      [door.z1 + 0.06, cab ? CABIN.partition : end],
    ] as const) {
      kit.tube(
        [
          [side * (lining(1.05) - 0.012), 1.05, a],
          [side * (lining(1.05) - 0.012), 1.05, b],
        ],
        0.014,
        4,
      );
    }
    // The wheels stand higher than the floor, so a ledge covers them.
    for (const z of bogiesOf(index)) {
      kit.use(PART.wood, OAK, 0.55).box([side * 1.04, 0.578, z], [0.125, 0.012, 0.92]);
      kit.box([side * 0.945, 0.455, z], [0.03, 0.125, 0.92]);
      for (const way of [-1, 1])
        kit.box([side * 1.04, 0.455, z + way * 0.905], [0.12, 0.125, 0.015]);
    }
  }
  const across = [
    ...CEILING,
    ...CEILING.slice(0, -1)
      .toReversed()
      .map(([x, y]) => [-x, y] as const),
  ];
  kit.use(PART.plain, [0.8, 0.77, 0.7], 0.72).net(
    [BACK, end].map((z) => across.map(([x, y]): P3 => [x, y, z])),
    [0, -1, 0],
  );
  if (cab) {
    // Closes the space above the ceiling, which shows through the windscreen.
    const roof = (x: number): number => {
      let y = TOP;
      while (girth(y) - 0.04 < Math.abs(x)) y -= 0.02;
      return y;
    };
    kit.use(PART.plain, [0.1, 0.12, 0.12], 0.5).net(
      [0, 1].map((k) => across.map(([x, y]): P3 => [x, k ? Math.max(y, roof(x)) : y, end])),
      [0, 0, 1],
    );
  }
  // Ribs under the ceiling, and lamps between them
  const stop = cab ? CABIN.partition : end;
  for (const x of [-0.62, 0.62]) {
    kit
      .use(PART.light, CREAM, 0.9)
      .quad(
        [x - 0.07, 2.712, BACK + 0.2],
        [x + 0.07, 2.712, BACK + 0.2],
        [x + 0.07, 2.712, stop - 0.2],
        [x - 0.07, 2.712, stop - 0.2],
      );
  }
  const count = cab ? 5 : 6;
  for (let i = 0; i <= count; i++) {
    const z = lerp(BACK + 0.08, stop - 0.05, i / count);
    kit.use(PART.wood, OAK, 0.72).tube(
      across.map(([x, y]): P3 => [x * 0.995, y - 0.008, z]),
      0.022,
      4,
    );
  }
  // Floor with a plate at the doors
  kit
    .use(PART.floor, CREAM, 0.7)
    .quad(
      [-1.15, CABIN.floor, stop],
      [1.15, CABIN.floor, stop],
      [1.15, CABIN.floor, BACK - 0.05],
      [-1.15, CABIN.floor, BACK - 0.05],
    );
  if (cab) {
    kit.use(PART.floor, CREAM, 0.4).box([0, 0.33, 3], [0.85, 0.03, 0.68]);
  }
  for (const side of [-1, 1]) {
    const { z0, z1 } = doorway(index);
    const [a, b] = side > 0 ? [1.02, girth(0.34) + 0.03] : [-girth(0.34) - 0.03, -1.02];
    kit
      .use(PART.metal, STEEL, 0.85)
      .quad(
        [a, CABIN.floor + 0.006, z1],
        [b, CABIN.floor + 0.006, z1],
        [b, CABIN.floor + 0.006, z0],
        [a, CABIN.floor + 0.006, z0],
      );
    // A line of light above the door
    const x = side * (lining(2.47) - 0.004);
    const strip: [P3, P3, P3, P3] = [
      [x, 2.455, z0 + 0.12],
      [x, 2.455, z1 - 0.12],
      [x, 2.475, z1 - 0.12],
      [x, 2.475, z0 + 0.12],
    ];
    kit.use(PART.light, [0.45, 1, 0.8], 0.9);
    if (side > 0) kit.quad(...strip);
    else kit.quad(strip[1], strip[0], strip[3], strip[2]);
  }
  for (const { x, z, way } of seatsOf(index)) buildSeat(kit, x, z, way);
  buildRails(kit, index, stop);
}

/** Poles, rails below the ceiling, straps, and low screens beside the doors. */
function buildRails(kit: Kit, index: number, stop: number): void {
  const door = doorOf(index);
  const cab = hasCab(index);
  const rails = [0.2, -0.62] as const;
  const from = BACK + 0.35;
  const to = stop - (cab ? 0.5 : 0.25);
  for (const x of rails) {
    kit.use(PART.metal, BRASS, 0.8).tube(
      [
        [x, 2.7, from],
        [x, 2.36, from + 0.12],
        [x, 2.3, from + 0.3],
        [x, 2.3, to - 0.3],
        [x, 2.36, to - 0.12],
        [x, 2.7, to],
      ],
      0.016,
      6,
    );
    const straps = Math.floor((to - from - 0.9) / 0.62);
    for (let i = 0; i <= straps; i++) {
      const z = from + 0.45 + i * 0.62;
      kit.use(PART.rubber, [0.16, 0.1, 0.06], 0.75).tube(
        [
          [x, 2.32, z],
          [x, 2.205, z],
        ],
        0.011,
        4,
      );
      const ring = Array.from({ length: 15 }, (_, k): P3 => {
        const a = (k / 14) * Math.PI * 2;
        return [x, 2.165 + Math.cos(a) * 0.045, z + Math.sin(a) * 0.05];
      });
      ring[14] = ring[0]!;
      kit.use(PART.wood, OAK, 0.8).tube(ring, 0.01, 5);
    }
  }
  // Poles stand at the corners of the seats, where nobody walks.
  const rows = cab ? [-1.68, 1.33] : [-1.4, 1.4];
  for (const z of rows) {
    const pair = !cab || z < 0;
    for (const x of pair ? [0.2, -0.62] : [0.62, -0.62]) {
      kit.use(PART.metal, BRASS, 0.78).tube(
        [
          [x, CABIN.floor, z],
          [x, 1.2, z],
          [x, 2.72, z],
        ],
        0.017,
        7,
      );
      const foot = [
        [0.045, 0],
        [0.04, 0.025],
        [0.018, 0.04],
      ] as const;
      kit.turned([x, CABIN.floor, z], 'y', foot, 10);
      kit.turned([x, 2.72, z], 'y', foot.map(([r, h]) => [r, -h] as const).toReversed(), 10);
    }
    // Screens between the seats and the doors, with a curved upper edge
    for (const [x0, x1] of pair
      ? [
          [0.2, 1.13],
          [-1.13, -0.62],
        ]
      : [
          [0.62, 1.13],
          [-1.13, -0.62],
        ]) {
      const top = Array.from({ length: 7 }, (_, i): P3 => {
        const s = i / 6;
        const out = x0! > 0 ? s : 1 - s;
        return [lerp(x0!, x1!, s), 1.02 + 0.32 * out ** 2, z];
      });
      for (const way of [-1, 1]) {
        kit
          .use(PART.wood, OAK, 0.7)
          .net(
            [
              top.map(([x, y]): P3 => [x, y, z + way * 0.012]),
              top.map(([x]): P3 => [x, 0.42, z + way * 0.012]),
            ],
            [0, 0, way],
            { uv: (p) => [p[0], p[1]] },
          );
      }
      // The end at the window
      const [x, y] = top[x0! > 0 ? 6 : 0]!;
      kit.use(PART.wood, OAK, 0.7).net(
        [-0.012, 0.012].map((dz): P3[] => [
          [x, 0.42, z + dz],
          [x, y, z + dz],
        ]),
        [x, 0, 0],
      );
      kit.use(PART.metal, BRASS, 0.8).tube(top, 0.014, 5);
    }
  }
  // Buttons at the doors
  for (const side of [-1, 1]) {
    for (const z of [door - CABIN.door - 0.1, door + CABIN.door + 0.1]) {
      kit.use(PART.metal, BRASS, 0.8).box([side * 1.142, 1.42, z], [0.018, 0.07, 0.032]);
      kit
        .use(PART.light, [0.45, 1, 0.8], 0.9)
        .blob([side * 1.122, 1.435, z], [0.01, 0.019, 0.019], 2, 1);
    }
  }
}

/** Ring between two outlines of a wall across the tram. `at` counts from 0 to 1. */
const portal = (half: number, high: number, square: number, z: number, count = 40): P3[] =>
  Array.from({ length: count + 1 }, (_, i): P3 => {
    const a = ((i % count) / count) * Math.PI * 2;
    const pow = (v: number): number => Math.sign(v) * Math.abs(v) ** square;
    const middle = (CABIN.floor + high) / 2;
    return [half * pow(Math.cos(a)), middle + (high - middle) * pow(Math.sin(a)), z];
  });

/** Displays inside, above the way to the next section. */
export const PORTAL = { y: 2.55, half: 0.5, tall: 0.07, z: -BACK - 0.05 } as const;

/** Folding joint to the next section, seen from outside and from inside. */
function buildJoint(kit: Kit, way: number): void {
  const z = way * -BACK;
  const folds = 8;
  const row = (i: number, inner: boolean): P3[] => {
    // It begins at the edge of the way through, so that no gap opens there.
    // The folds of both sections lie in each other as long as the tram goes straight on.
    const at = z + (way * i * (SECTION + 2 * BACK)) / 10;
    const wave = i % 2 === 0 ? 0 : 0.045;
    if (inner) return portal(0.92 + wave, 2.4 + wave, 0.28, at);
    return portal(1.12 - wave, 3.04 - wave, 0.36, at).map(([x, y, q]): P3 => [
      x,
      0.2 + ((y - CABIN.floor) * (3.04 - 0.2)) / (3.04 - CABIN.floor),
      q,
    ]);
  };
  const all = Array.from({ length: folds + 1 }, (_, i) => i);
  kit.use(PART.rubber, INK).net(
    all.map((i) => row(i, false)),
    (p) => [p[0], p[1] - 1.6, 0],
    { closed: true },
  );
  kit.use(PART.rubber, [0.05, 0.05, 0.055], 0.6).net(
    all.map((i) => row(i, true)),
    (p) => [-p[0], 1.4 - p[1], 0],
    { closed: true },
  );
  // End walls inside and outside
  kit
    .use(PART.wood, OAK, 0.66)
    .net([portal(1.16, 2.76, 0.2, z), portal(0.92, 2.4, 0.28, z)], [0, 0, -way], {
      closed: true,
      uv: (p) => [p[1], p[0]],
    });
  kit.use(PART.metal, BRASS, 0.75).tube(portal(0.92, 2.4, 0.28, z - way * 0.01), 0.018, 5);
  kit
    .use(PART.plain, INK, 0.85)
    .box([0, PORTAL.y, z - way * 0.02], [PORTAL.half + 0.03, PORTAL.tall + 0.025, 0.025]);
  const outside = OUTLINE.map(([x, y]): P3 => [x, y, z]);
  kit
    .use(PART.plain, INK, 0.6)
    .net(
      [
        outside,
        outside.map(([x, y]): P3 => [x * 0.8, 1.6 + (y - 1.6) * (y < 1.6 ? 0.93 : 0.8), z]),
      ],
      [0, 0, way],
    );
  kit
    .use(PART.metal, STEEL, 0.6)
    .quad(
      [-0.9, CABIN.floor + 0.008, way > 0 ? z + 0.36 : z + 0.1],
      [0.9, CABIN.floor + 0.008, way > 0 ? z + 0.36 : z + 0.1],
      [0.9, CABIN.floor + 0.008, way > 0 ? z - 0.1 : z - 0.36],
      [-0.9, CABIN.floor + 0.008, way > 0 ? z - 0.1 : z - 0.36],
    );
}

/** Wall between the passengers and the driver. Its window shows the way ahead. */
const LOOKOUT: Opening = { z0: -0.62, z1: 0.62, y0: 1.3, y1: 2.2, top: 0.24, bottom: 0.12 };
export const DISPLAY = { y: 2.42, half: 0.6, tall: 0.1, z: CABIN.partition - 0.075 } as const;
/** Displays above the doors for the end of the line. */
export const DESTINATION = { y: 2.585, half: 0.62, tall: 0.075 } as const;

function buildPartition(kit: Kit): void {
  const z = CABIN.partition;
  const loop = loopOf(LOOKOUT).map(([x, y]): P3 => [x, y, z]);
  const cy = (LOOKOUT.y0 + LOOKOUT.y1) / 2;
  // The outer edge gets as many points as the window, in the same directions.
  const outer = loop.map(([x, y]): P3 => {
    const dx = x / 0.62;
    const dy = (y - cy) / (LOOKOUT.y1 - cy);
    const k = Math.max(Math.abs(dx), Math.abs(dy));
    const [ux, uy] = [dx / k, dy / k];
    return [ux * 1.16, uy > 0 ? cy + uy * (2.76 - cy) : cy + uy * (cy - CABIN.floor), z];
  });
  for (const way of [-1, 1]) {
    const shift = ([x, y]: P3): P3 => [x, y, z + way * 0.02];
    kit
      .use(PART.wood, OAK, way < 0 ? 0.72 : 0.5)
      .net([outer.map(shift), loop.map(shift)], [0, 0, way], {
        closed: true,
        uv: (p) => [p[1], p[0]],
      });
  }
  kit.use(PART.wood, OAK, 0.6).net(
    [-0.02, 0.02].map((dz) => loop.map(([x, y]): P3 => [x, y, z + dz])),
    (p) => [-p[0], cy - p[1], 0],
    { closed: true },
  );
  kit.use(PART.metal, BRASS, 0.78).tube(
    loop.map(([x, y]): P3 => [x, y, z - 0.02]),
    0.02,
    5,
  );
  // The door of the driver is only a line in the wood, with a handle.
  const lineOf = (x: number): P3[] => [
    [x, CABIN.floor, z - 0.022],
    [x, 1.24, z - 0.022],
  ];
  kit.use(PART.metal, BRASS, 0.7).tube(lineOf(-0.46), 0.007, 4);
  kit.tube(lineOf(0.46), 0.007, 4);
  kit.tube(
    [
      [0.38, 1.02, z - 0.02],
      [0.38, 1.02, z - 0.07],
      [0.26, 1.02, z - 0.07],
    ],
    0.012,
    5,
  );
  // Case of the display
  kit
    .use(PART.plain, INK, 0.85)
    .box([0, DISPLAY.y, z - 0.045], [DISPLAY.half + 0.04, DISPLAY.tall + 0.035, 0.028]);
}

/** Leaves of a door. They slide along z by `slide` when the door opens. */
function buildDoors(kit: Kit, shell: Kit, index: number): void {
  const { z0, z1, y0, y1 } = doorway(index);
  const middle = (z0 + z1) / 2;
  const outer = (y: number): number => girth(y) - 0.014;
  // Set back from the lining, or both would cut through each other.
  const inner = (y: number): number => lining(y) + 0.012;
  for (const side of [-1, 1]) {
    for (const way of [-1, 1]) {
      const a = way < 0 ? z0 + 0.012 : middle + 0.001;
      const b = way < 0 ? middle - 0.001 : z1 - 0.012;
      kit.slide = shell.slide = way * SLIDE;
      const range = { z0: a, z1: b, y0: y0 + 0.02, y1: y1 - 0.012 };
      const glass = pane(a + 0.1, b - 0.1, 0.82, 2.28, 0.18);
      shell.use(PART.shell, CREAM);
      wall(shell, side, outer, range, LEAF, [glass], true);
      kit.use(PART.plain, IVORY, 0.78);
      wall(kit, side, inner, range, LEAF, [glass], false);
      kit.use(PART.metal, BRASS);
      reveal(kit, side, glass, outer, inner, LEAF);
      kit.use(PART.plain, [0.34, 0.35, 0.34], 0.85);
      leafEdge(kit, side, range, outer, inner);
      // Handle
      kit.use(PART.metal, BRASS, 0.9);
      const z = middle + way * 0.055;
      const x = side * (inner(1.3) - 0.03);
      kit.tube(
        [
          [side * inner(1.05), 1.05, z],
          [x, 1.1, z],
          [x, 1.5, z],
          [side * inner(1.55), 1.55, z],
        ],
        0.011,
        5,
      );
    }
  }
  kit.slide = shell.slide = 0;
}

/** Edge around a flat leaf. */
function leafEdge(
  kit: Kit,
  side: number,
  { z0, z1, y0, y1 }: { z0: number; z1: number; y0: number; y1: number },
  outer: (y: number) => number,
  inner: (y: number) => number,
): void {
  // The same heights as the skins, or the edge would stick out between them.
  const heights = [y0, 0.82, ...LEAF, 2.28, y1];
  for (const [z, front] of [
    [z0, -1],
    [z1, 1],
  ] as const) {
    kit.net(
      [outer, inner].map((wide) => heights.map((y): P3 => [side * wide(y), y, z])),
      [0, 0, front],
    );
  }
  for (const [y, front] of [
    [y0, -1],
    [y1, 1],
  ] as const) {
    kit.net(
      [outer, inner].map((wide) => [z0, z1].map((z): P3 => [side * wide(y), y, z])),
      [0, front, 0],
    );
  }
}

/** Wheels behind arches in the skirt. */
function buildBogies(kit: Kit, index: number): void {
  for (const z of bogiesOf(index)) {
    for (const side of [-1, 1]) {
      const arch = archOf(z);
      kit.use(PART.plain, INK, 0.5);
      reveal(kit, side, arch, girth, () => 0.98);
      kit.quad(
        [side * 0.985, BOTTOM - 0.08, z + side * 0.88],
        [side * 0.985, BOTTOM - 0.08, z - side * 0.88],
        [side * 0.985, 0.58, z - side * 0.88],
        [side * 0.985, 0.58, z + side * 0.88],
      );
      kit.use(PART.metal, BRASS);
      bead(kit, side, arch, (y) => girth(y) + 0.002, 0.012);
      for (const dz of [-0.46, 0.46]) {
        const wheel = [
          [0.28, 0],
          [0.28, 0.075],
          [0.245, 0.085],
          [0.225, 0.06],
          [0.1, 0.065],
          [0.09, 0.1],
          [0, 0.105],
        ] as const;
        const profile = wheel.map(([r, out]) => [r, side * out] as const);
        kit
          .use(PART.metal, STEEL, 0.7)
          .turned([side * 0.985, 0.28, z + dz], 'x', side > 0 ? profile : profile.toReversed(), 22);
        kit.use(PART.metal, BRASS, 0.8);
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          kit.tube(
            [
              [side * 1.055, 0.28 + Math.cos(a) * 0.09, z + dz + Math.sin(a) * 0.09],
              [side * 1.055, 0.28 + Math.cos(a) * 0.225, z + dz + Math.sin(a) * 0.225],
            ],
            0.012,
            4,
          );
        }
      }
      // A spring between the wheels
      kit.use(PART.metal, STEEL, 0.6).box([side * 1.04, 0.3, z], [0.05, 0.05, 0.3]);
    }
  }
}

/** Solar cells, a garden and the current collector. */
function buildRoof(kit: Kit, shell: Kit, index: number): void {
  const cab = hasCab(index);
  const end = cab ? FRONT : -BACK;
  const top = RIGHT.slice(RIGHT.length - 6);
  const half = top.map(([x, y]) => [x, y] as const);
  const all = [
    ...half,
    ...half
      .slice(0, -1)
      .toReversed()
      .map(([x, y]) => [-x, y] as const),
  ];
  const zs = [BACK, end];
  const up = (p: P3): P3 => [p[0], 1, 0];
  // The eaves belong to the painted body, and the middle carries solar cells.
  shell.use(PART.shell, CREAM);
  shell.net(
    zs.map((z) => all.slice(0, 2).map(([x, y]): P3 => [x, y, z])),
    up,
  );
  shell.net(
    zs.map((z) => all.slice(-2).map(([x, y]): P3 => [x, y, z])),
    up,
  );
  shell.use(PART.cells, CREAM).net(
    zs.map((z) => all.slice(1, -1).map(([x, y]): P3 => [x, y, z])),
    up,
  );
  kit.use(PART.metal, BRASS);
  for (const side of [-1, 1]) {
    kit.tube(
      zs.map((z): P3 => [side * (girth(EAVES) + 0.006), EAVES, z]),
      0.018,
      5,
    );
  }
  const beds = cab
    ? [[-3.7, 0.9]]
    : [
        [-3.9, -1.35],
        [1.35, 3.9],
      ];
  for (const [a, b] of beds as [number, number][]) garden(kit, index, a, b);
  if (cab) {
    // A flat case for the air, with slots
    kit.use(PART.plain, IVORY).blob([0, TOP + 0.03, 1.75], [0.62, 0.14, 0.6], 4, 0.4);
    for (let i = 0; i < 6; i++) {
      kit.use(PART.plain, INK).box([0, TOP + 0.168, 1.4 + i * 0.14], [0.42, 0.006, 0.03]);
    }
  } else collector(kit);
}

/** Bed with grasses and flowers. */
function garden(kit: Kit, index: number, from: number, to: number): void {
  const y = TOP - 0.05;
  const middle = (from + to) / 2;
  const long = (to - from) / 2;
  const rim = portal(1, 1, 0.3, 0, 32).map(([x, ,], i): P3 => {
    const a = ((i % 32) / 32) * Math.PI * 2;
    const pow = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.3;
    return [x * 0.72, 0, pow(Math.sin(a))];
  });
  const ring = (grow: number, high: number): P3[] =>
    rim.map(([x, , z]): P3 => [x * (1 + grow), y + high, middle + z * (long + grow)]);
  kit
    .use(PART.wood, [0.8, 0.8, 0.8])
    .net([ring(0.02, -0.1), ring(0.05, 0.19)], (p) => [p[0], 0, p[2] - middle], {
      closed: true,
      uv: (p) => [p[1], p[2] + p[0]],
    });
  kit.use(PART.metal, BRASS).tube(ring(0.05, 0.19), 0.016, 5);
  // The soil is a fan around its middle, because a smaller rim would turn over in short beds.
  const heart = rim.map((): P3 => [0, y + 0.17, middle]);
  kit
    .use(PART.plain, [0.05, 0.034, 0.02])
    .net([ring(0.045, 0.18), heart], [0, 1, 0], { closed: true });
  // Tufts of leaves. Each leaf is two triangles that fall outwards.
  const count = Math.round((to - from) * 9);
  for (let i = 0; i < count; i++) {
    const h = (n: number): number =>
      (hash(7741 + index, i * 7 + n, Math.round(from * 10)) % 1000) / 1000;
    const x = (h(0) * 2 - 1) * 0.62;
    const z = lerp(from + 0.05, to - 0.05, (i + h(1)) / count);
    const kind = h(2);
    const high = kind < 0.25 ? 0.34 + h(3) * 0.2 : 0.16 + h(3) * 0.14;
    const leaves = kind < 0.25 ? 9 : 12;
    const g = 0.75 + h(4) * 0.5;
    for (let k = 0; k < leaves; k++) {
      const a = (k / leaves) * Math.PI * 2 + h(5) * 6;
      const lean = kind < 0.25 ? 0.35 : 1.1 + 0.3 * Math.sin(k * 2.4);
      const reach = high * lean;
      const wide = kind < 0.25 ? 0.018 : 0.055;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const base: P3 = [x, y + 0.15, z];
      const bend = (t: number, side: number): P3 => [
        x + c * reach * t - s * side * wide,
        base[1] + high * (t < 1 ? 1.45 * t : 0.92) * (0.8 + 0.2 * Math.sin(k)),
        z + s * reach * t + c * side * wide,
      ];
      kit.use(PART.garden, [0.12 * g, 0.24 * g, 0.045 * g], 0.8);
      const n: P3 = [c * 0.45, 0.88, s * 0.45];
      const p = [base, bend(0.55, 1), bend(0.55, -1), bend(1, 0)].map((q, v) =>
        kit.vertex(q, n, v === 0 ? 0 : 1, v),
      );
      kit.triangle(p[0]!, p[1]!, p[2]!);
      kit.triangle(p[2]!, p[1]!, p[3]!);
      kit.triangle(p[0]!, p[2]!, p[1]!);
      kit.triangle(p[2]!, p[3]!, p[1]!);
    }
    if (kind > 0.6) {
      // Blossoms above the leaves
      const tint =
        kind > 0.86 ? [0.95, 0.72, 0.2] : kind > 0.73 ? [0.9, 0.4, 0.5] : [0.9, 0.87, 0.78];
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + h(6) * 6;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const head: P3 = [x + c * 0.09, y + 0.2 + high * (0.75 + 0.14 * k), z + s * 0.09];
        kit
          .use(PART.plain, tint as [number, number, number])
          .blob(head, [0.032, 0.022, 0.032], 2, 1);
        // A thin stem that shows from both sides
        const p = [-0.007, 0.007].map((w): P3 => [x - s * w, y + 0.15, z + c * w]);
        const [l, r, tip] = [p[0]!, p[1]!, head].map((q) =>
          kit.use(PART.garden, [0.12 * g, 0.24 * g, 0.045 * g], 0.8).vertex(q, [c, 0.4, s], 0, 0),
        );
        kit.triangle(l!, r!, tip!);
        kit.triangle(l!, tip!, r!);
      }
    }
  }
}

/** Current collector: two arms and a bent shoe that reach the rails above the stops. */
function collector(kit: Kit): void {
  const { y: WIRE } = CHARGER;
  const base = TOP + 0.06;
  kit.use(PART.plain, IVORY).blob([0, TOP, 0], [0.6, 0.1, 0.85], 4, 0.4);
  for (const x of [-0.42, 0.42]) {
    for (const z of [-0.6, 0.6]) {
      kit.use(PART.plain, [0.5, 0.2, 0.1]).turned(
        [x, base, z],
        'y',
        [
          [0.055, 0],
          [0.055, 0.05],
          [0.035, 0.06],
          [0.05, 0.08],
          [0.05, 0.11],
          [0.03, 0.12],
          [0, 0.13],
        ],
        10,
      );
    }
  }
  kit.slide = RISE;
  const knee: P3 = [0, base + 0.86, 0.86];
  const head: P3 = [0, WIRE - 0.05, -0.1];
  for (const x of [-1, 1]) {
    kit.use(PART.metal, STEEL).tube(
      [
        [x * 0.42, base + 0.13, -0.6],
        [x * 0.42, base + 0.13, 0.6],
      ],
      0.026,
      5,
    );
    kit.tube(
      [
        [x * 0.42, base + 0.13, -0.55],
        [x * 0.1, knee[1], knee[2]],
      ],
      0.028,
      6,
    );
    kit.tube(
      [
        [x * 0.1, knee[1], knee[2]],
        [x * 0.3, head[1] - 0.06, head[2]],
      ],
      0.02,
      6,
    );
    // It carries both shoes.
    kit.tube(
      [
        [x * 0.3, head[1] - 0.01, head[2] - 0.16],
        [x * 0.3, head[1] - 0.055, head[2]],
        [x * 0.3, head[1] - 0.01, head[2] + 0.16],
      ],
      0.014,
      4,
    );
  }
  for (const dz of [-0.16, 0.16]) {
    const shoe = [-0.86, -0.72, -0.5, 0, 0.5, 0.72, 0.86].map((x): P3 => [
      x,
      head[1] - (Math.abs(x) > 0.6 ? (Math.abs(x) - 0.55) * 0.75 : 0),
      head[2] + dz,
    ]);
    kit.use(PART.metal, [0.75, 0.42, 0.24]).tube(shoe, 0.021, 5);
  }
  kit.use(PART.metal, STEEL).tube(
    [
      [-0.1, knee[1], knee[2]],
      [0.1, knee[1], knee[2]],
    ],
    0.03,
    6,
  );
  kit.slide = 0;
}

/** A section with everything: shell with real windows, doors, seats and the cab. */
export function buildDetailed(index: number): {
  /** Walls, roof and doors. Only they cast shadows, which fall through the windows. */
  shell: WeaveMesh;
  parts: WeaveMesh;
  glass: WeaveMesh;
} {
  const kit = new Kit();
  const shell = new Kit();
  const cab = hasCab(index);
  const end = cab ? FRONT : -BACK;
  const windows = windowsOf(index);
  const door = doorway(index);
  const holes = [...windows, door];
  const arches = bogiesOf(index).map(archOf);
  for (const side of [-1, 1]) {
    shell.use(PART.shell, CREAM);
    wall(
      shell,
      side,
      girth,
      { z0: BACK, z1: end, y0: BOTTOM, y1: EAVES },
      WALL,
      [...holes, ...arches],
      true,
    );
    for (const hole of windows) {
      kit.use(PART.rubber, INK, 0.8);
      reveal(kit, side, hole, girth, lining);
      kit.use(PART.metal, BRASS);
      bead(kit, side, hole, (y) => girth(y) + 0.003, 0.013);
      kit.use(PART.wood, OAK, 0.8);
      bead(kit, side, hole, (y) => lining(y) - 0.004, 0.018, []);
    }
    kit.use(PART.metal, STEEL, 0.85);
    reveal(kit, side, door, girth, lining);
    kit.use(PART.metal, BRASS);
    bead(kit, side, door, (y) => girth(y) + 0.003, 0.016);
    // Case of the display above the door
    const x = side * (girth(DESTINATION.y) + 0.012);
    kit
      .use(PART.plain, INK)
      .box(
        [x, DESTINATION.y, doorOf(index)],
        [0.018, DESTINATION.tall + 0.02, DESTINATION.half + 0.03],
      );
  }
  buildInside(kit, index, holes);
  buildDoors(kit, shell, index);
  buildBogies(kit, index);
  buildRoof(kit, shell, index);
  buildJoint(kit, -1);
  if (cab) {
    buildNose(kit, shell);
    buildPartition(kit);
    buildCab(kit);
  } else buildJoint(kit, 1);

  const glass = new Kit();
  const thick = (y: number): number => girth(y) - 0.026;
  for (const side of [-1, 1]) {
    for (const { z0, z1, y0, y1 } of windows) {
      glass.patch((z, y) => [side * thick(y), y, z], [z0, z1], [y0, 1.6, 2.1, y1], {
        flip: side > 0,
      });
    }
    for (const way of [-1, 1]) {
      const middle = doorOf(index);
      const a = way < 0 ? middle - CABIN.door + 0.1 : middle + 0.1;
      const b = way < 0 ? middle - 0.1 : middle + CABIN.door - 0.1;
      glass.slide = way * SLIDE;
      glass.patch((z, y) => [side * (girth(y) - 0.034), y, z], [a, b], [0.82, 1.3, 1.8, 2.28], {
        flip: side > 0,
      });
    }
    glass.slide = 0;
  }
  if (cab) {
    glass.net(noseRows(0.012), (p) => [p[0], p[1] - 1.5, p[2] - 2], {
      skip: (i, j) => !isScreen(i, j),
    });
  }
  return { shell: shell.build(), parts: kit.build(), glass: glass.build() };
}
