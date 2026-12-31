import type { Random } from '../random.ts';
import type { SurfaceName, Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { grow, mixture } from '../street/green.ts';
import { brass, shell, soil, warmLine } from '../street/kinds.ts';
import { arc, bar, Boxes, face, pillow, sweep, TAU, type Profile } from '../street/shapes.ts';
import { PLANT_SIZE, type PlantKind } from '../vegetation/kinds.ts';

/** Height of the terraces above the lawn. Everything of a puzzle stands on this level. */
export const LIFT = 0.32;

/** Distance from the middle to the edge of a terrace in one direction. */
export type Reach = (angle: number) => number;

/** Outline through distances that are spread evenly around the middle. */
export const outline =
  (radii: readonly number[]): Reach =>
  (angle) => {
    const n = radii.length;
    const at = (((angle / TAU) % 1) + 1) * n;
    const i = Math.floor(at);
    const a = radii[i % n]!;
    const b = radii[(i + 1) % n]!;
    const f = at - i;
    return a + (b - a) * f * f * (3 - 2 * f);
  };

/** What a site needs for drawing. */
export interface Stage {
  d: Draft;
  rng: Random;
  reach: Reach;
  /** Draws in the frame of an object that stands somewhere on the site. */
  spot(x: number, z: number, angle: number, y?: number): Draft;
}

export interface Site {
  draw(stage: Stage): void;
  /** Collision on top of the terrace. */
  shape(boxes: Boxes): void;
}

/** Ring around the middle whose cross-section runs from the outside up and to the inside. */
export function band(
  d: Draft,
  profile: readonly (readonly [r: number | Reach, y: number])[],
  steps: number,
  from = 0,
  to = TAU,
  x = 0,
  z = 0,
): void {
  for (let k = 0; k < profile.length - 1; k++) {
    const pair = [profile[k]!, profile[k + 1]!] as const;
    d.grid(steps, 1, false, (i, j, p) => {
      const a = to + ((from - to) * i) / steps;
      const [r, y] = pair[j as 0 | 1];
      const far = typeof r === 'number' ? r : r(a);
      p[0] = x + Math.cos(a) * far;
      p[1] = y;
      p[2] = z + Math.sin(a) * far;
      // Floors take their pattern from the place, risers from the way around.
      const lying = Math.abs(pair[0][1] - pair[1][1]) < 0.05;
      p[3] = lying ? p[0]! : a * far;
      p[4] = lying ? p[2]! : y;
    });
  }
}

/** Flat strip along a line of points. Positive `shift` moves it to the right of the way. */
export function ribbon(
  d: Draft,
  points: readonly Vec3[],
  half: number | ((t: number) => number),
  lift = 0,
  shift = 0,
): void {
  const rows = points.length - 1;
  let run = 0;
  let last = -1;
  d.grid(1, rows, false, (i, j, p) => {
    const [x, y, z] = points[j]!;
    const a = points[Math.max(0, j - 1)]!;
    const b = points[Math.min(rows, j + 1)]!;
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    if (last !== j && j > 0) run += Math.hypot(x - a[0], z - a[2]);
    last = j;
    const wide = typeof half === 'number' ? half : half(j / rows);
    const s = (i * 2 - 1) * wide + shift;
    p[0] = x - ((b[2] - a[2]) / l) * s;
    p[1] = y + lift;
    p[2] = z + ((b[0] - a[0]) / l) * s;
    p[3] = s;
    p[4] = run;
  });
}

type Tone = readonly [SurfaceName, Vec3];
export const PALE: Tone = ['limestone', [1.05, 1.03, 0.98]];
export const SAND: Tone = ['limestone', [0.95, 0.85, 0.7]];
export const DUSK: Tone = ['slate', [0.72, 0.84, 0.92]];
export const SEA: Tone = ['mosaic', [0.42, 0.82, 0.88]];

export const lay = (d: Draft, [name, color]: Tone, seed = 0.4, tone = 1): void =>
  void d.use(name, [color[0] * tone, color[1] * tone, color[2] * tone], 0.1, seed);

/** Two broad round steps and the plain floor of a site. */
export function terrace(d: Draft, reach: Reach, tones: readonly Tone[], rings: readonly number[]) {
  const n = d.by(96, 48, 20, 10);
  const top = d.by(LIFT, LIFT, LIFT + 0.04, LIFT + 0.12);
  const inset =
    (by: number): Reach =>
    (a) =>
      reach(a) - by;
  lay(d, PALE, 0.2);
  if (d.lod > 1) {
    band(
      d,
      [
        [reach, -0.8],
        [inset(0.4), top],
        [0.01, top],
      ],
      n,
    );
    return;
  }
  band(
    d,
    [
      [reach, -0.5],
      [reach, 0.12],
      [inset(0.05), 0.16],
      [inset(0.62), 0.16],
      [inset(0.62), LIFT - 0.05],
      [inset(0.67), LIFT],
      [inset(1.25), LIFT],
    ],
    n,
  );
  if (d.lod === 0) {
    warmLine(d);
    band(
      d,
      [
        [inset(0.6), LIFT - 0.11],
        [inset(0.6), LIFT - 0.075],
      ],
      n,
    );
  }
  brass(d);
  band(
    d,
    [
      [inset(1.25), LIFT],
      [inset(1.32), LIFT],
    ],
    n,
  );
  // Slabs in rings. Neighbours differ a little, as if they came from different quarries.
  const edges: (number | Reach)[] = [inset(1.32), ...rings, 0.01];
  for (let k = 0; k + 1 < edges.length; k++) {
    const parts = d.by(3, 1, 1, 1);
    // The corners of two rings are at different places. They overlap a little, so that no lawn
    // shows between their straight edges.
    const high = LIFT + (k % 2) * 0.001;
    const steps = Math.max(4, Math.ceil(n / parts / (k > 2 ? 2 : 1)));
    const edge = edges[k]!;
    const outer = typeof edge === 'number' ? edge / Math.cos(Math.PI / (steps * parts)) : edge;
    for (let part = 0; part < parts; part++) {
      lay(d, tones[k % tones.length]!, 0.13 + ((k * 5 + part) % 7) * 0.11, 1 - part * 0.025);
      const from = (part / parts) * TAU + k * 0.7;
      band(
        d,
        [
          [outer, high],
          [edges[k + 1]!, high],
        ],
        steps,
        from,
        from + TAU / parts,
      );
    }
  }
}

/** Raised bed along a part of a circle, with flowers and maybe a tree. */
export function bed(
  { d, rng }: Stage,
  r0: number,
  r1: number,
  from: number,
  to: number,
  tree?: PlantKind,
  size = 0.6,
): void {
  const middle = (r0 + r1) / 2;
  const half = (r1 - r0) / 2;
  const n = Math.max(3, Math.round(((to - from) * middle) / d.by(0.8, 2.5, 5, 9)));
  shell(d, 0.2);
  const way = arc(0, 0, middle, from, to);
  if (d.lod > 0) sweep(d, way, n, pillow(-half, half, LIFT - 0.05, LIFT + 0.44, 0.06));
  else {
    // Wall with a coping stone that throws a small shadow on it
    const side: Profile = [
      [half - 0.05, LIFT - 0.05],
      [half - 0.05, LIFT + 0.345],
      [half - 0.008, LIFT + 0.35],
      [half, LIFT + 0.358],
      [half, LIFT + 0.427],
      [half - 0.014, LIFT + 0.44],
    ];
    sweep(d, way, n, [...side, ...side.map(([out, y]) => [-out, y] as const).toReversed()]);
    d.out.detail(() => {
      // Frieze of glazed stones between two thin lines
      const lined = arc(0, 0, middle, from + 0.05 / middle, to - 0.05 / middle);
      for (const s of [1, -1]) {
        const strip = (low: number, high: number, out: number): void => {
          const [a, b] = [(half - 0.06) * s, (half - 0.05 + out) * s];
          sweep(d, lined, n, bar(Math.min(a, b), Math.max(a, b), LIFT + low, LIFT + high));
        };
        lay(d, SEA, 0.3);
        strip(0.15, 0.255, 0.004);
        brass(d);
        strip(0.137, 0.15, 0.008);
        strip(0.255, 0.268, 0.008);
      }
    });
  }
  if (d.lod > 2) return;
  soil(d);
  const skip = 0.14 / middle;
  band(
    d,
    [
      [r1 - 0.14, LIFT + 0.446],
      [r0 + 0.14, LIFT + 0.446],
    ],
    n,
    from + skip,
    to - skip,
  );
  const mix = mixture(rng);
  const count = Math.round((to - from) * middle * (r1 - r0) * d.by(1.5, 0.7, 0, 0));
  for (let k = 0; k < count; k++) {
    const kind = k % 3 ? mix.low : mix.high;
    const a = from + skip * 3 + ((to - from - skip * 6) * (k + rng.range(0.2, 0.8))) / count;
    const r = middle + (half - 0.4) * (k % 2 ? 1 : -1) * rng.range(0.2, 1);
    const scale = (0.46 / PLANT_SIZE[kind].radius) * rng.range(0.85, 1.25);
    grow(d, rng, kind, Math.cos(a) * r, LIFT + 0.42, Math.sin(a) * r, scale);
  }
  if (!tree) return;
  const a = (from + to) / 2;
  grow(d, rng, tree, Math.cos(a) * middle, LIFT + 0.4, Math.sin(a) * middle, size);
}

export const bedShape = (b: Boxes, r0: number, r1: number, from: number, to: number): void => {
  const middle = (r0 + r1) / 2;
  const count = Math.max(2, Math.ceil(((to - from) * middle) / 2));
  b.ring(0, 0, middle, (r1 - r0) / 2, from, to, count, 0, LIFT + 0.44, true);
};

export interface Petal {
  x: number;
  z: number;
  angle: number;
  /** Distance from the axis and height from the root to the tip. */
  spine: (t: number) => readonly [r: number, y: number];
  width: number;
  /** How far the sides bend to the axis, as a share of the width. */
  cup: number;
  /** Where the petal is widest, 1 is the middle. Less moves it to the root. */
  belly?: number;
}

export function onPetal(petal: Petal, s: number, t: number, push = 0): Vec3 {
  const { x, z, angle, spine, width, cup, belly = 0.8 } = petal;
  const at = Math.min(1, Math.max(0, t));
  const body = Math.max(0, Math.sin(Math.PI * at ** belly)) ** 0.7 * 0.96 + 0.04;
  const half = (width / 2) * body;
  const [r, y] = spine(t);
  const out = r - cup * width * s * s * body + push;
  const c = Math.cos(angle);
  const n = Math.sin(angle);
  return [x + c * out - n * s * half, y, z + n * out + c * s * half];
}

/** Three boxes side by side for each part of a petal between two shares of its height. */
export function petalShape(b: Boxes, petal: Petal, cuts: readonly number[]): void {
  for (let i = 1; i < cuts.length; i++) {
    const [from, to] = [cuts[i - 1]!, cuts[i]!];
    const t = (from + to) / 2;
    const [low, high] = [petal.spine(from)[1], petal.spine(to)[1]];
    // It leans, so its foot and its upper edge are not at the same place.
    const lean = Math.abs(petal.spine(to)[0] - petal.spine(from)[0]) / 2;
    for (const k of [-1, 0, 1]) {
      const [ax, , az] = onPetal(petal, (k * 2 - 1) / 3, t);
      const [bx, , bz] = onPetal(petal, (k * 2 + 1) / 3, t);
      const long = Math.hypot(bx - ax, bz - az) / 2;
      const turn = Math.atan2(bz - az, bx - ax);
      b.add((ax + bx) / 2, (az + bz) / 2, long, 0.07 + lean * 0.7, low, high, false, turn);
    }
  }
}

/** Upright petal. The front looks to the axis. */
export function drawPetal(
  d: Draft,
  petal: Petal,
  across: number,
  rows: number,
  front: () => void,
  back: () => void,
  light?: () => void,
): void {
  d.sheet(
    across,
    rows,
    0.05,
    (i, j, p) => {
      const s = (i / across) * 2 - 1;
      const t = j / rows;
      const [x, y, z] = onPetal(petal, s, t);
      p[0] = x;
      p[1] = y;
      p[2] = z;
      p[3] = (s * petal.width) / 2;
      p[4] = y;
    },
    front,
    back,
    // Closes the gap between both skins, which is 5 cm wide.
    'rim',
  );
  if (!light || d.lod > 0) return;
  light();
  // A line of light follows both edges and meets at the tip.
  for (const s of [-1, 1]) {
    d.tube(
      Array.from({ length: rows + 1 }, (_, j) => onPetal(petal, s, 0.04 + (j / rows) * 0.95)),
      0.028,
      3,
    );
  }
}

/** Tower of thin strands that wind around each other. */
export function cage(
  d: Draft,
  x: number,
  z: number,
  strands: number,
  twist: number,
  radius: (t: number) => number,
  y0: number,
  y1: number,
  thick: (t: number) => number,
  rows: number,
  sides = d.by(5, 3, 3, 3),
): void {
  for (const sign of [1, -1]) {
    for (let k = 0; k < strands; k++) {
      d.tube(
        Array.from({ length: rows + 1 }, (_, i): Vec3 => {
          const t = i / rows;
          const a = (k / strands) * TAU + sign * twist * t;
          const r = radius(t) + (sign > 0 ? 0 : 0.03);
          return [x + Math.cos(a) * r, y0 + (y1 - y0) * t, z + Math.sin(a) * r];
        }),
        thick,
        sides,
      );
    }
  }
}

export interface Spiral {
  x: number;
  z: number;
  /** Angle of the lower edge of the first step and the turn from step to step. */
  from: number;
  step: number;
  count: number;
  inner: number;
  outer: number;
  /** Height of the floor and of one step. */
  y: number;
  rise: number;
}

/** Winding stairs of leaf-shaped steps that hang on two rising ribs. */
export function drawSpiral(d: Draft, s: Spiral, paint: () => void, rib: () => void): void {
  const edge = (k: number, r: number, y: number): Vec3 => {
    const a = s.from + s.step * k;
    return [s.x + Math.cos(a) * r, y, s.z + Math.sin(a) * r];
  };
  const sign = Math.sign(s.step);
  if (d.lod < 2) {
    paint();
    const parts = d.by(2, 1, 1, 1);
    for (let k = 0; k < s.count; k++) {
      const top = s.y + (k + 1) * s.rise;
      const low = top - 0.1;
      const a = Math.min(s.from + s.step * k, s.from + s.step * (k + 1.12));
      const b = Math.max(s.from + s.step * k, s.from + s.step * (k + 1.12));
      const cut: readonly (readonly [number, number])[] = [
        [s.inner, low],
        [s.outer, low],
        [s.outer + 0.04, top - 0.04],
        [s.outer, top],
        [s.inner, top],
        [s.inner, low],
      ];
      band(d, d.lod ? cut.slice(2, 5) : cut, parts, a, b, s.x, s.z);
      if (d.lod > 0) {
        // Riser
        const ends = [edge(k, s.inner, 0), edge(k, s.outer, 0)] as const;
        const [p, q] = sign < 0 ? ends : [ends[1], ends[0]];
        d.quad([p[0], low, p[2]], [q[0], low, q[2]], [q[0], top, q[2]], [p[0], top, p[2]]);
        continue;
      }
      // Both ends of the step with its round edge
      for (const [way, back] of [
        [k, -sign],
        [k + 1.12, sign],
      ] as const) {
        const turn = s.from + s.step * way;
        face(
          d,
          cut.slice(0, 5).map(([r, y]) => edge(way, r, y)),
          -Math.sin(turn) * back,
          0,
          Math.cos(turn) * back,
        );
      }
    }
  }
  rib();
  const rows = Math.ceil(s.count / d.by(1, 3, 6, 12));
  const line = (r: number, lift: number): Vec3[] =>
    Array.from({ length: rows + 1 }, (_, i) => {
      const k = (i / rows) * s.count;
      return edge(k, r, s.y + k * s.rise + lift);
    });
  d.tube(line(s.outer + 0.02, 0.06), d.by(0.09, 0.09, 0.16, 0.3), d.by(5, 3, 3, 3));
  if (d.lod > 1) return;
  d.tube(line(s.inner, 0.06), 0.07, d.by(5, 3, 3, 3));
  d.tube(line(s.outer - 0.06, 1.05), 0.035, d.by(5, 3, 3, 3));
  if (d.lod > 0) return;
  for (let k = 1; k <= s.count; k += 2) {
    const [x, y, z] = edge(k, s.outer - 0.06, s.y + k * s.rise);
    d.tube(
      [
        [x, y, z],
        [x, y + 1.05, z],
      ],
      0.018,
      3,
    );
  }
}

/**
 * People walk on a fine ramp through the middle of the steps. Its steps are so low that a
 * round body glides over them, while the real ones can stop it on the curve.
 */
export function spiralShape(b: Boxes, s: Spiral): void {
  const middle = (s.inner + s.outer) / 2;
  const parts = Math.ceil((s.count * s.rise) / 0.115);
  const add = (from: number, to: number, top: number): void => {
    const a = s.from + (s.step * (from + to)) / 2;
    b.add(
      s.x + Math.cos(a) * middle,
      s.z + Math.sin(a) * middle,
      (s.outer - s.inner) / 2,
      Math.tan((Math.abs(s.step) * (to - from)) / 2) * s.outer,
      top - 0.14,
      top,
      true,
      a,
    );
  };
  for (let i = 0; i < parts; i++)
    add(
      (i / parts) * s.count - 0.5,
      ((i + 1) / parts) * s.count - 0.5,
      s.y + ((i + 1) / parts) * s.count * s.rise,
    );
  add(s.count - 0.5, s.count + 0.12, s.y + s.count * s.rise);
  // The railing begins at its first post, so that the lowest step can be entered from the side.
  const rail = s.outer - 0.06;
  for (let k = 1; k < s.count; k++) {
    const a = s.from + s.step * (k + 0.5);
    const foot = s.y + k * s.rise;
    b.add(
      s.x + Math.cos(a) * rail,
      s.z + Math.sin(a) * rail,
      0.04,
      Math.tan(Math.abs(s.step) / 2) * rail + 0.02,
      foot - 0.1,
      foot + s.rise / 2 + 1.05,
      false,
      a,
    );
  }
}
