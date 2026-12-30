import type { SurfaceName, Vec3 } from '../surface.ts';
import {
  ALL,
  archAt,
  BACK,
  BOTTOM,
  FRONT,
  LEFT,
  outline,
  Path,
  profile,
  RIGHT,
  TOP,
  type Pair,
  type Pen,
  type PlacedHole,
  type Profile,
  type Spot,
} from './pen.ts';

/** A surface with its tint, as used by one building. */
export interface Paint {
  name: SurfaceName;
  color: Vec3;
  wear: number;
}

export const paint = (name: SurfaceName, color: Vec3 = [1, 1, 1], wear = 0.3): Paint => ({
  name,
  color,
  wear,
});

/** Converts a display colour to a linear factor for surfaces with a pale base. */
export function tint(hex: string, gain = 1.12): Vec3 {
  const part = (i: number): number =>
    Math.min(1.25, (Number.parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2 * gain);
  return [part(1), part(3), part(5)];
}

export function use(pen: Pen, { name, color, wear }: Paint, occlusion = 1, seed = 0.5): void {
  pen.out.use(name, { color, wear, occlusion, seed });
}

const WINDOW = paint('window', [1, 1, 1], 0.1);
const BRASS = paint('brass', [1, 1, 1], 0.25);
const PLANTS = paint('planter', [1, 1, 1], 0.5);
/** Warm light, the same for all buildings. */
export const LIGHT = paint('lightline', [1, 0.74, 0.42], 0);

/** Limits how far a moulding stands out, for the strip that carries a trellis. */
export const squeeze = (shape: Profile, depth: number): Profile => {
  const reach = Math.max(...shape.points.map(([o]) => o));
  return profile(
    shape.points.map(([o, y]): Pair => [o > 0 ? (o * depth) / reach : o, y]),
    1.2,
  );
};

export const SHAPES = {
  /** Soft foot of the walls. */
  foot: profile(
    [
      [0.1, 0],
      [0.1, 0.22],
      [0.07, 0.34],
      [0, 0.4],
    ],
    1.2,
  ),
  /** Swelling lip that ends a wall at a walkable roof. Its base line is the roof surface. */
  lip: profile(
    [
      [0, -0.62],
      [0.05, -0.5],
      [0.18, -0.34],
      [0.3, -0.16],
      [0.34, 0.03],
      [0.29, 0.2],
      [0.15, 0.29],
      [-0.08, 0.29],
      [-0.2, 0.22],
      [-0.23, 0],
    ],
    1.2,
  ),
  /** The same in timber or stone with a sharper edge. */
  edge: profile(
    [
      [0, -0.34],
      [0.26, -0.24],
      [0.33, -0.14],
      [0.33, 0.16],
      [0.27, 0.26],
      [-0.18, 0.28],
      [-0.23, 0],
    ],
    0.6,
  ),
  plainLip: profile(
    [
      [0, -0.3],
      [0.1, -0.14],
      [0.14, 0.05],
      [0.1, 0.24],
      [-0.2, 0.27],
      [-0.23, 0],
    ],
    1.2,
  ),
  thin: profile(
    [
      [0, -0.08],
      [0.06, -0.03],
      [0.07, 0.03],
      [0, 0.08],
    ],
    1.2,
  ),
  eaves: profile(
    [
      [0, -0.3],
      [0.14, -0.22],
      [0.26, -0.06],
      [0.24, 0.08],
      [0, 0.14],
      [-0.2, 0.1],
    ],
    1.2,
  ),
};

/** Frames around the glass. Profile points are [away from the opening, out]. */
interface Frame {
  face: Profile;
  /** The edge towards the glass with a groove, which only matters nearby. */
  edge?: Profile;
}
const frame = (width: number, depth: number): Frame => ({
  face: profile([
    [0.012 - width, depth],
    [0.02, depth],
  ]),
  edge: profile([
    [-width, 0],
    [-width, depth * 0.55],
    [0.012 - width, depth * 0.62],
    [0.012 - width, depth],
  ]),
});
export const FRAME = frame(0.06, 0.055);
const FLAT_FRAME: Frame = {
  face: profile([
    [-0.07, 0.03],
    [0.02, 0.03],
  ]),
};
export const HEAVY_FRAME = frame(0.1, 0.09);
const FLAT_RING = profile([
  [0, 0],
  [0.13, 0],
]);
const MUNTIN = profile([
  [-0.018, 0],
  [-0.018, 0.04],
  [0.018, 0.04],
  [0.018, 0],
]);

/** Flowing recess: the shell swells around the opening and turns inwards to the glass. */
const flares = new Map<string, Profile>();
export function flare(depth: number, width: number, lip: boolean, coarse: boolean): Profile {
  const key = `${depth} ${width} ${lip} ${coarse}`;
  let shape = flares.get(key);
  if (!shape) {
    const points: Pair[] = coarse
      ? [
          [-width, -depth],
          [0, 0],
        ]
      : [
          [-width, -depth],
          [-width * 0.5, -depth * 0.3],
          ...(lip
            ? ([
                [0.05, 0.045],
                [0.17, 0],
              ] as Pair[])
            : ([[0, 0]] as Pair[])),
        ];
    shape = profile(points, 1.4);
    flares.set(key, shape);
  }
  return shape;
}

export type Glazing = 'plain' | 'tee' | 'grid' | 'stem' | 'split';

export interface WindowStyle {
  reveal: Paint;
  frame: Paint;
  glazing: Glazing;
  depth: number;
  /** Width of the slope between wall and glass. */
  flare: number;
  lip: boolean;
  heavy?: boolean;
  /** For walls that are rarely seen. */
  coarse?: boolean;
  /** Fewer details for windows high above the street. */
  plain?: boolean;
  /** Thin line of light along the edge of the glass. */
  lit?: boolean;
  /** No painted room behind the glass, because there is a real one. A door has no lower frame. */
  real?: 'window' | 'door';
  /** Draws what frames the opening on the wall, instead of the swelling lip. */
  surround?: ((placed: PlacedHole) => void) | undefined;
}

/** The opening between the inner edges of a recess. It is moved like the recess itself, so both fit. */
export function shrink({ hole, s, y }: PlacedHole, by: number): PlacedHole {
  const { outline: line, round } = hole;
  const lift = round ? by : 0;
  const is = line.s.map((x, i) => x - line.ns[i]! * by * line.miter[i]!);
  const iy = line.y.map((h, i) => h - line.ny[i]! * by * line.miter[i]! - lift);
  const height = hole.height - by - lift;
  // Open arches begin with the foot of their left side.
  const first = round ? 0 : 1;
  const xs = hole.xs.map((_, i) => is[i + first]!);
  const top = hole.xs.map((_, i) => iy[i + first]!);
  return {
    s,
    y: y + lift,
    hole: {
      ...hole,
      width: hole.width - 2 * by,
      height,
      spring: hole.spring - lift,
      xs,
      top,
      bottom: top.map((h) => (round ? height - h : 0)),
      outline: { ...line, s: is, y: iy },
    },
  };
}

/** A window with a deep flowing recess, a slim frame and glazing bars. */
export function drawWindow(
  pen: Pen,
  placed: PlacedHole,
  style: WindowStyle,
  seed: number,
  lod: number,
): void {
  const { hole, s, y } = placed;
  const { depth } = style;
  // Seeds from 6 on show a shop above a low sill, see `windowRoom`.
  const mark = style.heavy && !style.lit ? 6 + seed * 0.99 : seed;
  if (lod >= 2) {
    const r = hole.width / 2 - style.flare * 0.5;
    const low = y + (hole.round ? 0.1 : 0);
    const high = y + hole.height * 0.95;
    use(pen, WINDOW, 0.85, mark);
    paneWall(pen, s - r, s + r, low, high, 0.05);
    return;
  }
  const inner = shrink(placed, style.flare);
  if (lod === 1) {
    use(pen, WINDOW, 0.75, mark);
    pen.pane(inner, 0.02);
    if (style.coarse) return;
    use(pen, style.reveal, 0.8, seed);
    pen.ribbon(hole.outline, s, y, FLAT_RING, 0.035);
    return;
  }
  use(pen, style.reveal, 0.8, seed);
  pen.ribbon(
    hole.outline,
    s,
    y,
    flare(depth, style.flare, style.lip && !style.surround, style.coarse === true),
    0,
    undefined,
    undefined,
    0.5,
  );
  style.surround?.(placed);
  const line = inner.hole.outline;
  use(pen, style.frame, 0.72, seed);
  const { face, edge } = style.heavy
    ? HEAVY_FRAME
    : style.coarse || style.plain
      ? FLAT_FRAME
      : FRAME;
  pen.ribbon(line, s, inner.y, face, -depth);
  if (edge) pen.detail(() => pen.ribbon(line, s, inner.y, edge, -depth));
  const r = inner.hole.width / 2;
  if (!hole.round && style.real !== 'door') {
    const h = style.heavy ? 0.1 : 0.06;
    if (!style.plain) pen.block(s - r, s + r, y, y + h, -depth, -depth + h * 0.9, FRONT | TOP);
    use(pen, style.reveal, 0.7, seed);
    pen.quad(
      [s - r - style.flare, y, 0],
      [s + r + style.flare, y, 0],
      [s + r + style.flare, y, -depth],
      [s - r - style.flare, y, -depth],
    );
    use(pen, style.frame, 0.72, seed);
  }
  if (style.real !== 'door') drawBars(pen, inner, style.glazing, -depth + 0.01);
  if (style.lit) {
    use(pen, LIGHT, 1, 0.6);
    pen.ribbon(line, s, inner.y, LIGHT_EDGE, -depth);
  }
  if (style.real) return;
  use(pen, WINDOW, 0.7, mark);
  pen.pane(inner, -depth + 0.012);
}

const LIGHT_EDGE = profile([
  [0.02, 0.06],
  [0.05, 0.085],
]);

export function drawBars(pen: Pen, { hole, s, y }: PlacedHole, kind: Glazing, o: number): void {
  const r = hole.width / 2;
  const bottom = (x: number): number => (hole.round ? hole.height - archAt(hole, x) : 0);
  const vertical = (x: number, high = archAt(hole, x)): void =>
    pen.block(
      s + x - 0.02,
      s + x + 0.02,
      y + bottom(x),
      y + high,
      o,
      o + 0.045,
      FRONT | LEFT | RIGHT,
    );
  const horizontal = (h: number): void =>
    pen.block(s - r, s + r, y + h - 0.02, y + h + 0.02, o, o + 0.04, FRONT | TOP | BOTTOM);
  const transom = Math.min(hole.spring, hole.height * 0.74);
  if (kind === 'tee') {
    horizontal(transom);
    vertical(0, transom);
  } else if (kind === 'split') {
    vertical(-r * 0.3);
    if (hole.width > 2.2) vertical(r * 0.4);
  } else if (kind === 'grid') {
    const columns = Math.max(2, Math.round(hole.width / 0.8));
    for (let i = 1; i < columns; i++) vertical(-r + (hole.width * i) / columns);
    const rows = Math.max(1, Math.round(hole.spring / 1.1));
    for (let i = 1; i <= rows; i++) horizontal((hole.spring * i) / rows);
  } else if (kind === 'stem') {
    // Bars that part like stems and hold the arch.
    const knee = hole.height * 0.42;
    vertical(0, knee);
    for (const hand of [-1, 1]) {
      const points: Pair[] = [];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        const x = hand * r * 0.62 * t ** 1.9;
        points.push([x, knee + (archAt(hole, x) - knee) * t]);
      }
      pen.ribbon(outline(points), s, y, MUNTIN, o);
    }
  }
}

/** One pane of glass that follows the wall, with its own texture origin. */
export function paneWall(
  pen: Pen,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  o: number,
  ao = pen.out.brush.occlusion,
): void {
  const { path } = pen;
  path.locate(s0);
  const [ax, az] = [path.ax, path.az];
  path.locate(s1);
  // One normal for the whole pane, unless it runs around a corner. See `Pen.pane`.
  const flat = ax * path.ax + az * path.az > 0.6;
  path.locate((s0 + s1) / 2);
  const [nx, nz] = [path.ax, path.az];
  let previous = -1;
  for (const s of path.breaks(s0, s1)) {
    path.locate(s);
    const [x, z] = flat ? [nx, nz] : [path.ax, path.az];
    const [px, pz] = [path.px + path.ax * o, path.pz + path.az * o];
    const i = pen.out.vertex(px, y0, pz, x, 0, z, s - s0, 0, ao);
    pen.out.vertex(px, y1, pz, x, 0, z, s - s0, y1 - y0, ao * 0.9);
    if (previous >= 0) pen.face(previous, i, i + 1, previous + 1);
    previous = i;
  }
}

/** Point in wall space with a normal in the plan. */
type PlanPoint = readonly [s: number, o: number, ns: number, no: number];

/** Turns a line in front of the wall into a path of its own. */
export function subPath(pen: Pen, points: readonly PlanPoint[]): Path {
  return new Path(
    points.map(([s, o, ns, no]): [number, number, number, number] => {
      pen.path.locate(s);
      const { px, pz, ax, az } = pen.path;
      return [px + ax * o, pz + az * o, az * ns + ax * no, -ax * ns + az * no];
    }),
  );
}

/** Plan of a balcony or bay window: a superellipse that starts and ends at the wall. */
export function bulge(
  pen: Pen,
  s0: number,
  s1: number,
  depth: number,
  power: number,
  steps: number,
): Path {
  const middle = (s0 + s1) / 2;
  const half = (s1 - s0) / 2;
  const points: PlanPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const [x, o] = superArc(i / steps, power);
    const nx = (Math.sign(x) * Math.abs(x) ** (power - 1)) / half;
    const no = o ** (power - 1) / depth;
    const l = Math.hypot(nx, no) || 1;
    points.push([middle + half * x, depth * o, nx / l, no / l]);
  }
  return subPath(pen, points);
}

/** Half of a superellipse from -1 to 1. */
function superArc(t: number, power: number): Pair {
  const c = -Math.cos(Math.PI * t);
  const d = Math.max(0, Math.sin(Math.PI * t));
  const e = 2 / power;
  return [Math.sign(c) * Math.abs(c) ** e, d < 1e-6 ? 0 : d ** e];
}

/** Fills the area between a sub path and its wall at one height. */
export function plate(pen: Pen, path: Path, y: number, up: boolean, inset = 0): void {
  pen.on(path, () => {
    path.locate(0);
    const ax = path.px;
    const az = path.pz;
    path.locate(path.length);
    const { out } = pen;
    const n = up ? 1 : -1;
    const centre = out.vertex((ax + path.px) / 2, y, (az + path.pz) / 2, 0, n, 0, 0, 0);
    let previous = -1;
    for (const s of path.breaks(0, path.length)) {
      const i = pen.v(s, y, -inset, 0, n, 0, s, 1);
      if (previous >= 0) {
        if (up) out.triangle(centre, previous, i);
        else out.triangle(centre, i, previous);
      }
      previous = i;
    }
  });
}

export type RailingKind = 'glass' | 'fins' | 'timber';

const RAIL = profile(
  [
    [-0.03, -0.02],
    [0.03, -0.02],
    [0.035, 0.015],
    [0, 0.035],
    [-0.035, 0.015],
    [-0.03, -0.02],
  ],
  1.2,
);

/** Slim upright with three sides. */
export function drawPost(
  pen: Pen,
  s: number,
  y0: number,
  y1: number,
  o: number,
  size: number,
): void {
  const a = pen.out.vertices;
  for (const [ds, d, ns, no] of [
    [-size, -size * 0.6, -0.8660254, -0.5],
    [0, size, 0, 1],
    [size, -size * 0.6, 0.8660254, -0.5],
    [-size, -size * 0.6, -0.8660254, -0.5],
  ] as const) {
    pen.v(s + ds, y0, o + d, ns, 0, no, ds, y0);
    pen.v(s + ds, y1, o + d, ns, 0, no, ds, y1);
  }
  for (let i = 0; i < 3; i++) pen.face(a + i * 2, a + i * 2 + 2, a + i * 2 + 3, a + i * 2 + 1);
}

/** A railing along the current path. */
export function drawRailing(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  height: number,
  kind: RailingKind,
  metal: Paint,
  lod: number,
  o = -0.06,
  /** Wider gaps for places far above the street. */
  lean = false,
  /** Between 0 and 1, picks the pattern of the smith. */
  pattern = 0,
): void {
  if (lod >= 1) {
    use(pen, kind === 'timber' ? metal : BRASS, 0.85);
    pen.wall(s0, s1, y + height - 0.05, y + height + 0.02, o);
    return;
  }
  const length = s1 - s0;
  use(pen, kind === 'timber' ? metal : BRASS, 0.95);
  pen.moulding(RAIL, s0, s1, y + height, { o, caps: false });
  const gap = (kind === 'glass' ? 1.1 : 0.22) * (lean ? 1.8 : 1);
  const count = Math.max(2, Math.round(length / gap));
  use(pen, metal, 0.85);
  for (let i = 0; i <= count; i++) {
    drawPost(pen, s0 + (length * i) / count, y, y + height, o, kind === 'timber' ? 0.02 : 0.013);
  }
  if (kind === 'glass') {
    use(pen, paint('glass', [1, 1, 1], 0.1), 0.95);
    pen.wall(s0, s1, y + 0.05, y + height - 0.06, o + 0.004);
    // Clamps that hold the panes.
    use(pen, BRASS, 0.9);
    pen.detail(() => {
      for (let i = 1; i < count; i++) {
        const s = s0 + (length * i) / count;
        for (const h of [y + 0.12, y + height - 0.17]) {
          pen.block(s - 0.045, s + 0.045, h, h + 0.05, o, o + 0.022, ALL & ~BACK);
        }
      }
    });
  } else if (!lean) {
    pen.detail(() => drawIronwork(pen, s0, s1, y, height, kind, metal, count, o, pattern));
  }
}

/** Curved iron between the uprights, in one of a few patterns. */
function drawIronwork(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  height: number,
  kind: RailingKind,
  metal: Paint,
  count: number,
  o: number,
  pattern: number,
): void {
  const gap = (s1 - s0) / count;
  const line = (points: readonly Spot[], r = 0.007): void => pen.tube(points, r, 3);
  use(pen, metal, 0.85, 0.5);
  const low = y + 0.07;
  const high = y + height - 0.13;
  const rail = (h: number): void => {
    const steps = Math.max(2, Math.round((s1 - s0) / 0.5));
    line(
      Array.from({ length: steps + 1 }, (_, i): Spot => [s0 + ((s1 - s0) * i) / steps, h, o]),
      0.012,
    );
  };
  rail(low);
  if (kind === 'timber' || pattern < 0.25) return;
  const width = pattern < 0.5 ? 2 : 3;
  const curve = (from: number, points: number, at: (t: number) => Pair): void => {
    line(
      Array.from({ length: points + 1 }, (_, i): Spot => {
        const [a, b] = at(i / points);
        return [from + a, b, o + 0.012];
      }),
    );
  };
  rail(high);
  for (let i = 0; i + width <= count; i += width) {
    const from = s0 + gap * i;
    const wide = gap * width;
    if (pattern < 0.5) {
      // Rings in a row below the hand rail.
      const r = Math.min(0.055, wide * 0.3);
      curve(from + wide / 2, 6, (t) => [
        Math.cos(t * Math.PI * 2) * r,
        (high + y + height) / 2 + Math.sin(t * Math.PI * 2) * r,
      ]);
    } else if (pattern < 0.75) {
      // A whiplash line that curls in at both ends.
      curve(from, 9, (t) => {
        const turn = (t - 0.5) * 2;
        const curl = Math.max(0, Math.abs(turn) - 0.55) / 0.45;
        return [
          wide * (0.5 + Math.sin(turn * 2.2) * 0.42 * (1 - curl * 0.55)),
          (low + high) / 2 + (high - low) * 0.46 * turn * (1 - curl * curl * 0.42),
        ];
      });
    } else {
      // Two stems that part like reeds.
      for (const hand of [-1, 1]) {
        curve(from + wide / 2, 4, (t) => [
          hand * wide * 0.42 * t * t,
          low + (high - low) * Math.sin((t * Math.PI) / 2),
        ]);
      }
    }
  }
}

export interface BalconyStyle {
  shell: Paint;
  soffit: Paint;
  floor: Paint;
  metal: Paint;
  railing: RailingKind;
}

const BOWL = profile(
  [
    [-0.42, -0.34],
    [-0.16, -0.27],
    [0.0, -0.12],
    [0.05, 0.08],
    [0.03, 0.3],
    [-0.04, 0.36],
    [-0.12, 0.3],
    [-0.13, 0.02],
  ],
  1.3,
);

/** A balcony like a shallow shell that grows out of the wall, with plants along its rim. */
export function drawBalcony(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  depth: number,
  style: BalconyStyle,
  lod: number,
  seed: number,
  lean = false,
): void {
  const steps = lod === 0 ? (lean ? 8 : 12) : lod === 1 ? 6 : 3;
  const path = bulge(pen, s0, s1, depth - 0.06, 2.6, steps);
  use(pen, style.shell, 0.95, seed);
  if (lod >= 1) {
    pen.on(path, () => pen.wall(0, path.length, y - 0.25, y + 0.33));
    if (lod === 1) {
      plate(pen, path, y + 0.24, true);
      use(pen, style.soffit, 0.45);
      plate(pen, path, y - 0.25, false);
      pen.on(path, () => {
        drawRailing(pen, 0, path.length, y, 1, style.railing, style.metal, lod);
      });
    }
    return;
  }
  pen.on(path, () => pen.moulding(BOWL, 0, path.length, y, { caps: false }));
  use(pen, style.soffit, 0.45, seed);
  plate(pen, path, y - 0.335, false, 0.4);
  use(pen, style.floor, 0.7, seed);
  plate(pen, path, y + 0.02, true, 0.12);
  pen.on(path, () => {
    drawRailing(
      pen,
      0.05,
      path.length - 0.05,
      y + 0.3,
      0.72,
      style.railing,
      style.metal,
      lod,
      -0.06,
      lean,
      (seed * 7.31) % 1,
    );
    const from = path.length * 0.24;
    const to = path.length * 0.76;
    drawMound(pen, from, to, y + 0.2, -0.5, -0.09, 0.26, seed);
    use(pen, LIGHT, 1, 0.5);
    pen.wall(path.length * 0.16, path.length * 0.84, y - 0.2, y - 0.17, -0.02);
  });
}

export function drawMound(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  o0: number,
  o1: number,
  height: number,
  seed: number,
  coarse = false,
): void {
  use(pen, PLANTS, 0.9, 0.5);
  const columns = coarse ? 2 : Math.max(3, Math.min(10, Math.round((s1 - s0) / 0.55)));
  const rows = o1 - o0 > 0.8 && !coarse ? 4 : 2;
  pen.grid(rows, columns, (i, j): Spot => {
    const a = j / columns;
    const b = i / rows;
    const edge = Math.min(1, 4 * a * (1 - a) + 0.35) * Math.sin(Math.PI * b);
    const bump = 0.7 + 0.3 * Math.sin(seed * 7 + a * columns * 1.9 + b * 3);
    return [s0 + (s1 - s0) * a, y + height * edge * bump, o1 + (o0 - o1) * b];
  });
}

export interface PodStyle {
  shell: Paint;
  soffit: Paint;
  frame: Paint;
  roof: Paint;
}

/** A glazed pod over one or more floors that swells out of the wall. */
export function drawPod(
  pen: Pen,
  s0: number,
  s1: number,
  bottom: number,
  floors: number,
  floorHeight: number,
  depth: number,
  style: PodStyle,
  seed: number,
  lod: number,
): void {
  const steps = lod === 0 ? 12 : lod === 1 ? 6 : 3;
  const path = bulge(pen, s0, s1, depth, 2.5, steps);
  const middle = (s0 + s1) / 2;
  const half = (s1 - s0) / 2;
  const top = bottom + floors * floorHeight - 0.5;
  const { length } = path;
  // Rounded underside and top close the pod like a seed.
  const cap = (y: number, rise: number, material: Paint, dark: boolean): void => {
    const rows = lod === 0 ? 4 : lod === 1 ? 2 : 1;
    use(pen, material, dark ? 0.55 : 1, seed);
    pen.grid(rows, steps, (i, j): Spot => {
      const t = rise > 0 ? i / rows : 1 - i / rows;
      const [x, o] = superArc(j / steps, 2.5);
      const k = Math.cos((t * Math.PI) / 2) ** 0.7 * (dark ? 1 : 1.03);
      return [
        middle + half * x * (0.3 + 0.7 * k),
        y + rise * Math.sin((t * Math.PI) / 2),
        depth * o * k * (dark ? 1 : 1.03),
      ];
    });
  };
  if (lod < 2) cap(bottom, -0.7, style.soffit, true);
  cap(top, 0.75, style.roof, false);
  pen.on(path, () => {
    for (let f = 0; f < floors; f++) {
      const y = bottom + f * floorHeight;
      const end = f === floors - 1 ? top : y + floorHeight;
      const low = y + 0.45;
      const high = end - 0.3;
      if (lod === 0) {
        use(pen, style.shell, 0.98, seed);
        pen.moulding(POD_BAND, 0, length, y, { caps: false });
        if (f === floors - 1) pen.moulding(POD_BAND, 0, length, end - 0.42, { caps: false });
        const panes = Math.max(3, Math.round(length / 0.95));
        for (let i = 0; i < panes; i++) {
          const a = (length * i) / panes;
          const b = (length * (i + 1)) / panes;
          use(pen, WINDOW, 0.85, (seed * 7.3 + f * 0.31) % 1);
          paneWall(pen, a, b, y + 0.38, end - 0.02, -0.05);
          if (i === 0) continue;
          use(pen, style.frame, 0.85, seed);
          pen.block(a - 0.03, a + 0.03, y + 0.38, end, -0.06, 0.03, FRONT | LEFT | RIGHT);
        }
        use(pen, LIGHT, 1, 0.5);
        pen.wall(length * 0.08, length * 0.92, y + 0.02, y + 0.045, 0.075);
      } else {
        use(pen, style.shell, 0.95, seed);
        pen.wall(0, length, y, low, 0.03);
        pen.wall(0, length, high, end, 0.03);
        use(pen, WINDOW, 0.85, seed);
        paneWall(pen, 0, length, low, high, 0);
      }
    }
  });
}

const POD_BAND = profile(
  [
    [-0.05, -0.02],
    [0.05, 0.0],
    [0.075, 0.18],
    [0.05, 0.36],
    [-0.05, 0.42],
  ],
  1.2,
);

/** Support that parts like a tree and holds a roof with its branches. */
export function drawTree(
  pen: Pen,
  s: number,
  o: number,
  y0: number,
  y1: (s: number, o: number) => number,
  spread: Pair,
  material: Paint,
  lod: number,
  branches = 4,
  thickness = 0.085,
): void {
  use(pen, material, 0.85);
  const steps = lod === 0 ? 5 : 2;
  const sides = lod === 0 && thickness > 0.07 ? 4 : 3;
  const count = lod === 0 ? branches : 2;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * (i + 0.5)) / count;
    const ds = Math.sin(angle);
    const d = Math.cos(angle);
    const ts = s + ds * spread[0];
    const to = o + d * spread[1];
    const top = y1(ts, to);
    const points: Spot[] = [];
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      const k = t ** 2.4;
      const base = 0.05 * (1 - t);
      points.push([
        s + ds * (base + spread[0] * k),
        y0 + (top - y0) * t,
        o + d * (base + spread[1] * k),
      ]);
    }
    pen.tube(points, [thickness, thickness * 0.5], sides);
  }
}

/**
 * Leaf-shaped shell with solar glass on top and a warm underside. The height function decides
 * about its curves.
 */
export function drawLeaf(
  pen: Pen,
  s: number,
  o: number,
  half: Pair,
  power: number,
  height: (s: number, o: number) => number,
  top: Paint,
  rim: Paint,
  under: Paint,
  lod: number,
): void {
  const rows = lod === 0 ? 6 : 3;
  const columns = lod === 0 ? 9 : lod === 1 ? 4 : 1;
  // Rows run from front to back, each as wide as the outline allows.
  const point = (i: number, j: number, scale: number, lift: number): Spot => {
    const b = Math.cos(Math.PI * (i / rows)) * scale;
    const w = (1 - Math.min(1, Math.abs(b)) ** power) ** (1 / power);
    const a = -Math.cos(Math.PI * (j / columns)) * w * scale;
    const x = s + a * half[0];
    const z = o + b * half[1];
    return [x, height(x, z) + lift, z];
  };
  use(pen, top, 1);
  pen.grid(rows, columns, (i, j) => point(i, j, lod >= 2 ? 1 : 0.96, 0.075));
  use(pen, under, 0.6);
  pen.grid(rows, columns, (i, j) => point(i, columns - j, lod >= 2 ? 1 : 0.96, -0.05));
  if (lod >= 2) return;
  // The rim is a rounded band around both surfaces.
  use(pen, rim, 1);
  const around = lod === 0 ? 26 : 10;
  pen.grid(lod === 0 ? 3 : 1, around, (i, j): Spot => {
    const angle = (Math.PI * 2 * j) / around;
    const c = Math.sin(angle);
    const d = Math.cos(angle);
    const r = (Math.abs(c) ** power + Math.abs(d) ** power) ** (-1 / power);
    const t = lod === 0 ? i / 3 : i;
    const swell = 0.955 + 0.045 * Math.sin(Math.PI * t);
    const x = s + c * r * half[0] * swell;
    const z = o + d * r * half[1] * swell;
    return [x, height(x, z) - 0.09 + 0.2 * t, z];
  });
}

const LAMP = profile(
  [
    [0.01, 0],
    [0.09, 0.05],
    [0.12, 0.16],
    [0.09, 0.27],
    [0.02, 0.33],
  ],
  1.4,
);

/** A glowing pod on a thin curved arm. */
export function drawLamp(pen: Pen, s: number, y: number, o = 0, reach = 0.24): void {
  use(pen, BRASS, 0.9);
  const points: Spot[] = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    points.push([s, y + 0.5 * Math.sin(t * 2.2), o + reach * t ** 1.4]);
  }
  pen.tube(points, 0.014, 3);
  const tip = points.at(-1)!;
  pen.detail(() => {
    pen.block(
      s - 0.03,
      s + 0.03,
      y - 0.09,
      y + 0.09,
      0,
      o + 0.014,
      FRONT | LEFT | RIGHT | TOP,
      0.008,
    );
    pen.lathe(tip[0], tip[1] - 0.045, tip[2], LAMP_CAP, 10);
    pen.lathe(tip[0], tip[1] - 0.36, tip[2], LAMP_FOOT, 10);
  });
  use(pen, paint('emissive', [1, 0.72, 0.4], 0), 1, 0.75);
  pen.lathe(tip[0], tip[1] - 0.34, tip[2], LAMP, 14);
}

const LAMP_CAP = profile(
  [
    [0.085, 0],
    [0.075, 0.03],
    [0.022, 0.06],
    [0.012, 0.1],
  ],
  1,
);
const LAMP_FOOT = profile(
  [
    [0, 0],
    [0.024, 0.008],
    [0.05, 0.035],
  ],
  1,
);

/** Solar-glass canopy over an entrance: a shell that lifts at its tip, held by thin ribs. */
export function drawCanopy(
  pen: Pen,
  s: number,
  y: number,
  half: number,
  depth: number,
  metal: Paint,
  glass: Paint,
  lod: number,
  lining = glass,
): void {
  const columns = lod === 0 ? 8 : 3;
  const point = (t: number, r: number, lift = 0): Spot => {
    const [x, o] = superArc(t, 2.4);
    return [s + x * half * (0.55 + 0.45 * r), y + 0.16 * r * r - 0.1 * x * x + lift, depth * o * r];
  };
  const rows = lod === 0 ? 3 : 1;
  use(pen, glass, 0.95);
  pen.grid(rows, columns, (i, j) => point(j / columns, 1 - i / rows));
  use(pen, lining, 0.6);
  // The underside is flat, so it has to hang lower at the wall to stay below the curved top.
  pen.grid(1, columns, (i, j) => point(j / columns, i, i ? -0.02 : -0.1), undefined, true);
  if (lod > 0) return;
  use(pen, metal, 0.9);
  for (const t of [0.25, 0.5, 0.75]) {
    pen.tube(
      [0, 0.5, 1].map((r) => point(t, r, -0.02)),
      0.016,
      3,
    );
  }
  const rim: Spot[] = [];
  for (let i = 0; i <= 12; i++) rim.push(point(i / 12, 1, -0.01));
  pen.tube(rim, 0.03, 4);
  // Two stems grow from the wall and carry the shell.
  for (const hand of [-1, 1]) {
    const [, y1, o1] = point(hand < 0 ? 0.2 : 0.8, 0.8, -0.05);
    const s1 = point(hand < 0 ? 0.2 : 0.8, 0.8)[0];
    const s0 = s + hand * half * 0.62;
    const stem = [0, 0.25, 0.5, 0.75, 1].map((t): Spot => [
      s0 + (s1 - s0) * t * t,
      y - 0.46 + (y1 - y + 0.46) * t ** 0.62,
      0.02 + (o1 - 0.02) * t ** 1.7,
    ]);
    pen.detail(() => pen.tube(stem, [0.024, 0.014], 5));
  }
}

/** Case for the rolled cloth. */
const AWNING_BOX = profile([
  [0, -0.03],
  [0.085, -0.03],
  [0.1, 0.01],
  [0.09, 0.06],
  [0, 0.08],
]);

/** Cloth awning with stripes and a wavy edge. It stays straight on a bent wall. */
export function drawAwning(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  depth: number,
  colors: readonly [Vec3, Vec3],
  lod: number,
): void {
  pen.straight(s0, s1, 0, (gap) => drawCloth(pen, s0, s1, y, depth - gap, colors, lod));
}

function drawCloth(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  depth: number,
  colors: readonly [Vec3, Vec3],
  lod: number,
): void {
  const count = lod === 0 ? Math.max(4, Math.round((s1 - s0) / 0.4)) : 1;
  const e = 0.05 + depth;
  const drop = (t: number): number => y - 0.4 * t - 0.09 * Math.sin(t * Math.PI);
  const h = drop(1);
  for (let i = 0; i < count; i++) {
    const a = s0 + ((s1 - s0) * i) / count;
    const b = s0 + ((s1 - s0) * (i + 1)) / count;
    const m = (a + b) / 2;
    const cloth = paint('fabric', colors[i % 2]!, 0.4);
    const rows = lod === 0 ? 2 : 1;
    use(pen, cloth, 1);
    pen.grid(rows, 1, (r, c): Spot => {
      const t = 1 - r / rows;
      return [c ? b : a, drop(t), 0.05 + depth * t];
    });
    // The edge hangs freely, so people below the awning see its back.
    const hem = [
      [a, h - 0.11],
      [(a + m) / 2, h - 0.165],
      [m, h - 0.185],
      [(b + m) / 2, h - 0.165],
      [b, h - 0.11],
      [b, h],
      [a, h],
    ] as const;
    for (const side of lod === 0 ? [1, -1] : [1]) {
      const o = side > 0 ? e : e - 0.004;
      const [first, ...rest] = hem.map(([s, v]) => pen.v(s, v, o, 0, 0, side, s, v));
      for (let k = 1; k < rest.length; k++) {
        const [p, q] = side > 0 ? [k - 1, k] : [k, k - 1];
        pen.out.triangle(first!, rest[p]!, rest[q]!);
      }
    }
    // The lining hangs right below.
    use(pen, cloth, 0.55);
    pen.grid(rows, 1, (r, c): Spot => {
      const t = r / rows;
      return [c ? b : a, drop(t) - 0.02, 0.05 + depth * t];
    });
  }
  if (lod > 0) return;
  // Triangles of cloth close the sides.
  for (const [s, hand, color] of [
    [s0, -1, colors[0]],
    [s1, 1, colors[(count - 1) % 2]],
  ] as const) {
    use(pen, paint('fabric', color!, 0.4), 0.85);
    for (const face of [hand, -hand]) {
      const x = s + (face === hand ? 0 : -hand * 0.004);
      const corners = [
        [drop(0.5), 0.05 + depth * 0.5],
        [drop(0), 0.05],
        [y - 0.34, 0.05],
        [h - 0.05, e],
        [h, e],
      ] as const;
      const first = pen.out.vertices;
      for (const [v, o] of corners) pen.v(x, v, o, face, 0, 0, o, v);
      for (let k = 1; k < corners.length - 1; k++) {
        if (face > 0) pen.out.triangle(first, first + k + 1, first + k);
        else pen.out.triangle(first, first + k, first + k + 1);
      }
    }
  }
  const metal = paint('iron', [0.9, 0.9, 0.9], 0.3);
  use(pen, metal, 0.8, 0.4);
  pen.moulding(AWNING_BOX, s0 - 0.03, s1 + 0.03, y);
  pen.detail(() => {
    // The bar at the front and two arms that fold. They carry the cloth.
    const bar = h - 0.028;
    use(pen, metal, 0.7, 0.4);
    pen.tube(
      Array.from({ length: 5 }, (_, i): Spot => [
        s0 + 0.02 + ((s1 - s0 - 0.04) * i) / 4,
        bar,
        e - 0.05,
      ]),
      0.016,
      4,
    );
    const bend = Math.min(0.5, (s1 - s0) * 0.22);
    for (const [s, hand] of [
      [s0 + 0.16, 1],
      [s1 - 0.16, -1],
    ] as const) {
      pen.tube(
        [
          [s, y - 0.2, 0],
          [s + hand * bend, (y - 0.2 + bar) / 2, e * 0.46],
          [s + hand * 0.06, bar, e - 0.05],
        ],
        [0.022, 0.014],
        5,
      );
      pen.block(s - 0.05, s + 0.05, y - 0.27, y - 0.13, 0, 0.03, ALL & ~BACK);
    }
  });
}

/** A long planter with a soft mound of ground cover. */
export function drawTrough(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  height: number,
  o0: number,
  o1: number,
  box: Paint,
  seed: number,
): void {
  use(pen, box, 0.85);
  pen.block(s0, s1, y, y + height, o0, o1, ALL & ~TOP & ~BOTTOM, 0.03);
  drawMound(pen, s0 + 0.03, s1 - 0.03, y + height - 0.03, o0 + 0.03, o1 - 0.03, 0.2, seed);
}

/** Rain pipe with a funnel below the roof, clamps at the floors and a bent foot. */
export function drawPipe(
  pen: Pen,
  s: number,
  y0: number,
  y1: number,
  gap: number,
  metal: Paint,
): void {
  use(pen, metal, 0.85, 0.4);
  pen.tube(
    [
      [s, y1 - 0.3, 0.1],
      [s, y0 + 0.34, 0.1],
      [s, y0 + 0.1, 0.2],
    ],
    0.046,
    6,
  );
  pen.lathe(s, y1 - 0.36, 0.1, FUNNEL, 6);
  pen.detail(() => {
    // Collars where two lengths meet, held by a clamp.
    for (let y = y0 + 0.9; y < y1 - 0.8; y += gap * 0.75) {
      pen.lathe(s, y - 0.05, 0.1, COLLAR, 6);
      pen.block(s - 0.055, s + 0.055, y - 0.03, y + 0.03, 0, 0.012, FRONT | LEFT | RIGHT | TOP);
    }
  });
}

const COLLAR = profile([
  [0.047, 0],
  [0.06, 0.012],
  [0.06, 0.062],
]);

const FUNNEL = profile([
  [0.05, 0],
  [0.1, 0.12],
  [0.1, 0.26],
]);

/** Half round wall lamp that shines up and down. */
export function drawSconce(pen: Pen, s: number, y: number, metal: Paint, o = 0): void {
  const quarter = Math.PI / 2;
  use(pen, metal, 0.9, 0.4);
  pen.lathe(s, y, o, SCONCE, 5, -quarter, quarter);
  use(pen, paint('emissive', [1, 0.74, 0.42], 0), 1, 0.9);
  pen.lathe(s, y - 0.055, o, SCONCE_GLASS, 5, -quarter, quarter);
  pen.lathe(s, y + 0.3, o, SCONCE_GLASS, 5, -quarter, quarter);
}

const SCONCE = profile([
  [0.075, 0],
  [0.095, 0.15],
  [0.075, 0.3],
]);
const SCONCE_GLASS = profile([
  [0.055, 0],
  [0.055, 0.055],
]);

/** Louvred vent behind a slim rim. */
export function drawVent(
  pen: Pen,
  s: number,
  y: number,
  half: number,
  height: number,
  rim: Paint,
  slats: Paint,
): void {
  use(pen, paint('iron', [0.5, 0.5, 0.5], 0.2), 0.35);
  pen.quad(
    [s - half, y, 0.006],
    [s + half, y, 0.006],
    [s + half, y + height, 0.006],
    [s - half, y + height, 0.006],
  );
  use(pen, slats, 0.85, 0.4);
  const count = Math.max(3, Math.round(height / 0.11));
  pen.detail(() => {
    for (let i = 0; i < count; i++) {
      const h = y + (height * (i + 0.15)) / count;
      pen.quad(
        [s - half, h, 0.055],
        [s + half, h, 0.055],
        [s + half, h + height / count, 0.012],
        [s - half, h + height / count, 0.012],
        0.8,
        0.45,
      );
    }
  });
  use(pen, rim, 0.95, 0.4);
  const line = outline(
    [
      [-half, 0],
      [-half, height],
      [half, height],
      [half, 0],
    ],
    true,
  );
  pen.ribbon(line, s, y, VENT_RIM);
}

const VENT_RIM = profile([
  [-0.01, 0.01],
  [-0.01, 0.075],
  [0.055, 0.06],
  [0.065, 0],
]);

/** Shutter with a field of solar glass. */
export function drawShutter(
  pen: Pen,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  leaf: Paint,
  field: Paint,
): void {
  use(pen, leaf, 0.95, 0.4);
  pen.block(s0, s1, y0, y1, 0, 0.05, FRONT | LEFT | RIGHT | TOP | BOTTOM);
  use(pen, field, 0.95, 0.4);
  const e = 0.055;
  const middle = y0 + (y1 - y0) * 0.36;
  for (const [a, b] of [
    [y0 + e, middle - e / 2],
    [middle + e / 2, y1 - e],
  ] as const) {
    pen.quad([s0 + e, a, 0.056], [s1 - e, a, 0.056], [s1 - e, b, 0.056], [s0 + e, b, 0.056]);
  }
}

/** Steep fins of solar glass that shade a window. */
export function drawLouvres(
  pen: Pen,
  s0: number,
  s1: number,
  y: number,
  metal: Paint,
  fins = 3,
): void {
  const low = y - 0.09;
  const high = y + 0.09;
  for (let i = 0; i < fins; i++) {
    const o = 0.08 + 0.16 * i;
    const e = o + 0.1;
    use(pen, SOLAR, 1, 0.4);
    pen.quad([s0, low, e], [s1, low, e], [s1, high, o], [s0, high, o]);
    use(pen, metal, 0.5, 0.4);
    pen.quad(
      [s1, low, e - 0.004],
      [s0, low, e - 0.004],
      [s0, high, o - 0.004],
      [s1, high, o - 0.004],
    );
  }
  use(pen, metal, 0.9, 0.4);
  const reach = 0.1 + 0.16 * fins;
  for (const s of [s0, s1]) {
    pen.block(s - 0.02, s + 0.02, y - 0.03, y + 0.02, 0, reach, FRONT | LEFT | RIGHT | BOTTOM);
  }
}

const SOLAR = paint('solar', [1, 1, 1], 0.1);

/** Glazed leaves that open like a fan, as a relief on the wall. */
export function drawRelief(
  pen: Pen,
  s: number,
  y: number,
  size: number,
  leaves: Paint,
  heart: Paint,
  seed: number,
): void {
  const count = 7;
  for (let k = 0; k < count; k++) {
    const angle = ((k - (count - 1) / 2) / count) * 3.1;
    const length =
      size *
      (1 - 0.1 * Math.abs(k - (count - 1) / 2)) *
      (0.94 + 0.12 * ((seed * (k + 3) * 7.1) % 1));
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    use(pen, k % 2 === 0 ? leaves : heart, 0.95, (seed + k * 0.17) % 1);
    pen.grid(5, 2, (i, j): Spot => {
      const t = i / 5;
      const across = (j - 1) * size * 0.17 * Math.sin(Math.PI * t ** 0.75) ** 0.8;
      const along = size * 0.12 + length * t * 0.88;
      const ridge = j === 1 ? 0.03 + 0.05 * Math.sin(Math.PI * t) : 0.006;
      return [s + sin * along + cos * across, y + cos * along - sin * across, ridge];
    });
  }
  use(pen, heart, 1, seed);
  pen.grid(2, 8, (i, j): Spot => {
    const angle = Math.PI * 2 * (j / 8);
    const r = size * [0.2, 0.13, 0][i]!;
    return [s + Math.cos(angle) * r, y + Math.sin(angle) * r, [0.004, 0.09, 0.11][i]!];
  });
}

/** Timber lattice for climbing plants. */
export function drawEspalier(
  pen: Pen,
  s: number,
  y: number,
  half: number,
  height: number,
  wood: Paint,
): void {
  use(pen, wood, 0.9, 0.4);
  const bar = 0.022;
  const columns = 3;
  for (let i = 0; i <= columns; i++) {
    const x = s - half + (2 * half * i) / columns;
    pen.block(x - bar, x + bar, y, y + height, 0.05, 0.085, FRONT | LEFT | RIGHT);
  }
  const rows = Math.round(height / 0.42);
  for (let i = 0; i <= rows; i++) {
    const h = y + (height * i) / rows;
    pen.block(s - half - 0.06, s + half + 0.06, h - bar, h + bar, 0.03, 0.06, FRONT | TOP | BOTTOM);
  }
}
