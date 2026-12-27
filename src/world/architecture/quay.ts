import type { CityPlan } from '../plan/plan.ts';
import { distanceToSegment } from '../polyline.ts';
import { lerp } from '../random.ts';
import type { SurfaceBuilder } from '../surface.ts';
import { LIGHT, paint, use } from './elements.ts';
import { ALL, BACK, BOTTOM, LEFT, Path, Pen, type Spot } from './pen.ts';

/** Place at the face of the wall, direction to the water, height and width of the walkable top. */
export type QuaySample = readonly [
  x: number,
  z: number,
  nx: number,
  nz: number,
  top: number,
  shelf: number,
];

/** A few metres of wall along a river or canal, facing the water. */
export interface Quay {
  /** Middle of the piece. */
  x: number;
  z: number;
  samples: readonly QuaySample[];
  river: boolean;
  /** Free ends, where the wall stops at a crossing water. */
  open: readonly [start: boolean, end: boolean];
  stairs: boolean;
  seed: number;
}

/** Distance of the wall from the bank line. The terrain in front of it lies under water. */
const CANAL = { face: 0.5, shelf: 1.75 };
const RIVER = { face: 5.2, shelf: 2.6, top: 1.35 };
/** Number of steps of the water line in one piece. */
const PIECE = 4;

/** Plans the walls on both sides of all waters. They leave out the mouths of other waters. */
export function planQuays(plan: Pick<CityPlan, 'waters' | 'height' | 'streetEdge'>): Quay[] {
  const result: Quay[] = [];
  const { height, streetEdge, waters } = plan;
  const faceOf = (kind: string): number => (kind === 'river' ? RIVER.face : CANAL.face);

  waters.forEach((own, w) => {
    const { line, halfWidth, kind } = own;
    const river = kind === 'river';
    const { face, shelf } = river ? RIVER : CANAL;
    /** True on land and in the own water, false where another water flows. */
    const free = (x: number, z: number): boolean =>
      Math.abs(x) < 1010 &&
      z > -1010 &&
      z < 965 &&
      waters.every((other) => {
        if (other === own) return true;
        const reach = other.halfWidth - faceOf(other.kind);
        const { x: xs, z: zs } = other.line;
        for (let i = 0; i < xs.length - 1; i++) {
          if (Math.abs(xs[i]! - x) > reach + 5 || Math.abs(zs[i]! - z) > reach + 5) continue;
          if (distanceToSegment(x, z, xs[i]!, zs[i]!, xs[i + 1]!, zs[i + 1]!) < reach) return false;
        }
        return true;
      });

    for (const hand of [1, -1]) {
      const count = line.x.length;
      const away = halfWidth - face;
      const wall = Array.from({ length: count }, (_, k): QuaySample => {
        // The wall runs to the right as seen from the water.
        const i = hand > 0 ? k : count - 1 - k;
        const a = Math.max(0, i - 1);
        const b = Math.min(count - 1, i + 1);
        const dx = line.x[b]! - line.x[a]!;
        const dz = line.z[b]! - line.z[a]!;
        const l = Math.hypot(dx, dz) || 1;
        const nx = (-dz / l) * hand;
        const nz = (dx / l) * hand;
        const x = line.x[i]! - nx * away;
        const z = line.z[i]! - nz * away;
        if (river) {
          // Where the land is low, the strip reaches back until it meets the ground.
          let width: number = shelf;
          while (width < 8 && height.sample(x - nx * width, z - nz * width) < RIVER.top) {
            width += 0.4;
          }
          return [x, z, nx, nz, RIVER.top, width];
        }
        // Along a street, the strip ends at the kerb.
        let width: number = shelf;
        for (let t = 0.7; t < shelf; t += 0.15) {
          if (streetEdge.sample(x - nx * t, z - nz * t) < 0.1) {
            width = t;
            break;
          }
        }
        let top = 1.35;
        for (const reach of [width - 0.2, width + 0.5]) {
          top = Math.max(top, height.sample(x - nx * reach, z - nz * reach) + 0.08);
        }
        // Bridges keep their own surface.
        if (streetEdge.sample(x, z) < 0.6) top -= 0.6;
        return [x, z, nx, nz, top, width];
      });
      const even = wall.map((sample, i): QuaySample => {
        const a = wall[Math.max(0, i - 1)]![4];
        const b = wall[Math.min(count - 1, i + 1)]![4];
        const [x, z, nx, nz, top, width] = sample;
        const wide = Math.max(
          width,
          wall[Math.max(0, i - 1)]![5] - 0.6,
          wall[Math.min(count - 1, i + 1)]![5] - 0.6,
        );
        return [x, z, nx, nz, Math.min((a + top + b) / 3, top + 0.12), wide];
      });
      const between = (i: number, t: number): QuaySample =>
        even[i]!.map((value, k) => lerp(value, even[i + 1]![k]!, t)) as unknown as QuaySample;
      /** The last free place between a free point and its neighbour. */
      const edge = (i: number, startsFree: boolean): QuaySample => {
        let low = 0;
        let high = 1;
        for (let step = 0; step < 7; step++) {
          const middle = (low + high) / 2;
          const [x, z] = between(i, middle);
          if (free(x, z) === startsFree) low = middle;
          else high = middle;
        }
        return between(i, startsFree ? low : high);
      };

      let run: QuaySample[] = [];
      let runs = 0;
      const finish = (): void => {
        for (let i = 0; i < run.length - 1; i += PIECE) {
          const samples = run.slice(i, i + PIECE + 1);
          const middle = samples[Math.floor(samples.length / 2)]!;
          const index = i + runs * 211 + w * 1009 + (hand > 0 ? 0 : 503);
          const seed = Math.abs(Math.sin(index * 12.9898) * 43758.5453) % 1;
          result.push({
            x: middle[0],
            z: middle[1],
            samples,
            river,
            open: [i === 0, i + PIECE >= run.length - 1],
            stairs: samples.length === PIECE + 1 && seed < 0.24,
            seed,
          });
        }
        run = [];
        runs++;
      };
      const state = even.map(([x, z]) => free(x, z));
      for (let i = 0; i < count; i++) {
        if (state[i]) {
          if (i > 0 && !state[i - 1]) run.push(edge(i - 1, false));
          run.push(even[i]!);
        } else if (run.length > 0) {
          run.push(edge(i - 1, true));
          finish();
        }
      }
      if (run.length > 0) finish();
    }
  });
  return result;
}

export function buildQuay(out: SurfaceBuilder, quay: Quay, lod: 0 | 1 | 2 | 3): void {
  const { samples, river, seed } = quay;
  const path = new Path(samples.map(([x, z, nx, nz]) => [x, z, nx, nz]));
  const pen = new Pen(out, path);
  const { at, length } = path;
  const last = samples.length - 1;
  const step = lod === 3 ? last : lod === 2 ? 2 : 1;
  const columns = Math.ceil(last / step);
  const index = (j: number): number => Math.min(last, j * step);
  const s = (j: number): number => at[index(j)]!;
  const top = (j: number): number => samples[index(j)]![4];
  const shelf = (j: number): number => samples[index(j)]![5];
  const foot = river ? -3.6 : -2.2;
  const topAt = (position: number): number => {
    let i = 0;
    while (i < last - 1 && position > at[i + 1]!) i++;
    const t = (position - at[i]!) / (at[i + 1]! - at[i]! || 1);
    return lerp(samples[i]![4], samples[i + 1]![4], Math.min(1, Math.max(0, t)));
  };

  // A leaning wall, dark and mossy where the water touches it.
  use(pen, paint('limestone', [0.95, 0.91, 0.82], 0.75), 0.9, seed);
  const rows: readonly (readonly [o: number, y: (j: number) => number, ao: number])[] =
    lod < 2
      ? [
          [0.3, () => foot, 0.3],
          [0.2, () => 0.25, 0.6],
          [0.1, (j) => top(j) - 0.3, 0.75],
        ]
      : [
          [0.3, () => foot, 0.3],
          [0.1, (j) => top(j) - 0.2, 0.75],
        ];
  pen.grid(
    rows.length - 1,
    columns,
    (i, j): Spot => [s(j), rows[i]![1](j), rows[i]![0]],
    (i) => rows[i]![2],
  );
  // Rounded coping, then a paved strip that covers the edge of the land.
  use(pen, paint('ceramic', [1, 0.96, 0.88], 0.45), 1, seed);
  const coping: readonly (readonly [number, number])[] =
    lod === 0
      ? [
          [0.08, -0.3],
          [0.26, -0.26],
          [0.34, -0.12],
          [0.28, 0.02],
          [0.14, 0.06],
          [-0.3, 0.05],
        ]
      : [
          [0.1, -0.28],
          [0.3, -0.1],
          [-0.3, 0.05],
        ];
  pen.grid(coping.length - 1, columns, (i, j): Spot => {
    const [o, y] = coping[i]!;
    return [s(j), top(j) + y, o];
  });
  use(pen, paint('paving', [1, 0.96, 0.9], 0.5), 0.95, seed);
  pen.grid(1, columns, (i, j): Spot => [s(j), top(j) + 0.03, i === 0 ? -0.3 : -shelf(j)]);
  use(pen, paint('limestone', [0.95, 0.91, 0.82], 0.6), 0.7, seed);
  pen.grid(1, columns, (i, j): Spot => [
    s(columns - j),
    top(columns - j) - 1.2 * (1 - i) + 0.03 * i,
    -shelf(columns - j),
  ]);
  for (const [open, position, hand] of [
    [quay.open[0], 0, -1],
    [quay.open[1], length, 1],
  ] as const) {
    if (!open) continue;
    const y = topAt(position);
    const back = -shelf(hand < 0 ? 0 : columns);
    if (hand < 0) {
      pen.quad([0, foot, back], [0, foot, 0.2], [0, y, 0.2], [0, y, back]);
    } else {
      pen.quad([length, foot, 0.2], [length, foot, back], [length, y, back], [length, y, 0.2]);
    }
  }
  if (lod >= 2) return;
  if (!river || seed > 0.4) {
    use(pen, LIGHT, 1, 0.45);
    pen.grid(1, columns, (i, j): Spot => [s(j), top(j) - 0.335 + 0.03 * i, 0.125]);
  }
  if (quay.stairs) drawStairs(pen, length, topAt, lod);
  if (lod > 0 || length < 6) return;
  const shelfAt = (position: number): number => {
    let i = 0;
    while (i < last - 1 && position > at[i + 1]!) i++;
    const t = (position - at[i]!) / (at[i + 1]! - at[i]! || 1);
    return lerp(samples[i]![5], samples[i + 1]![5], Math.min(1, Math.max(0, t)));
  };
  drawPlanting(pen, length, topAt, seed, shelfAt);
  for (const t of quay.stairs ? [0.9] : [0.25, 0.75]) {
    drawRing(pen, length * t, topAt(length * t) - (river ? 0.65 : 0.95));
  }
}

/** Steps along the wall that lead down to the water. */
function drawStairs(pen: Pen, length: number, top: (s: number) => number, lod: number): void {
  const start = length * 0.16;
  const height = top(start) + 0.3;
  const count = Math.min(24, Math.max(3, Math.round(height / 0.19)));
  const run = Math.min(0.32, (length * 0.62) / count);
  const deep = 1.25;
  if (lod > 0) {
    use(pen, paint('limestone', [1, 0.96, 0.88], 0.6), 0.85, 0.4);
    const e = start + run * count;
    const y = top(start);
    pen.quad([start, y, deep], [e, -0.3, deep], [e, -0.3, 0.05], [start, y, 0.05]);
    pen.quad([start, -2, deep], [e, -2, deep], [e, -0.3, deep], [start, y, deep]);
    pen.quad([start, -2, 0.05], [start, -2, deep], [start, y, deep], [start, y, 0.05]);
    return;
  }
  for (let i = 0; i < count; i++) {
    const y = top(start) - (height * i) / count;
    const s = start + run * i;
    // Moss grows on the steps that get wet.
    use(pen, paint('limestone', [1, 0.96, 0.88], y < 0.5 ? 0.95 : 0.55), 0.9, (i * 0.37) % 1);
    pen.block(
      s,
      s + run + 0.02,
      -1.6,
      y,
      0.05,
      deep,
      ALL & ~(BACK | BOTTOM | (i ? LEFT : 0)),
      0.02,
    );
  }
  use(pen, paint('brass', [1, 1, 1], 0.4), 0.95);
  const rail: Spot[] = [];
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    rail.push([start + run * count * t, top(start) - height * t + 0.95, deep - 0.08]);
  }
  pen.tube(rail, 0.028, 5);
  for (const [s, y, o] of rail) {
    pen.tube(
      [
        [s, y - 0.98, o],
        [s, y, o],
      ],
      0.02,
      4,
    );
  }
}

/** Iron ring for boats on a round plate. */
function drawRing(pen: Pen, s: number, y: number): void {
  use(pen, paint('iron', [1, 1, 1], 0.7), 0.8, 0.3);
  pen.block(s - 0.1, s + 0.1, y - 0.1, y + 0.1, 0.1, 0.19, ALL & ~BACK, 0.03);
  const ring: Spot[] = [];
  for (let i = 0; i <= 10; i++) {
    const angle = (Math.PI * 2 * i) / 10;
    ring.push([s + 0.13 * Math.sin(angle), y - 0.13 + 0.13 * Math.cos(angle), 0.23]);
  }
  pen.tube(ring, 0.018, 4);
}

/** Low plants along the back of the strip and over its edge. */
function drawPlanting(
  pen: Pen,
  length: number,
  top: (s: number) => number,
  seed: number,
  shelf: (s: number) => number,
): void {
  const from = length * (0.08 + 0.3 * seed);
  const to = Math.min(length * 0.95, from + 3 + 4 * ((seed * 7) % 1));
  use(pen, paint('planter', [1, 1, 1], 0.6), 0.95, 0.5);
  const columns = Math.round((to - from) / 0.26);
  pen.grid(4, columns, (i, j): Spot => {
    const t = j / columns;
    const s = lerp(from, to, t);
    const k = Math.min(1, Math.sin(Math.PI * t) * 1.8);
    const strand = 0.5 + 0.5 * Math.sin(j * 2.4 + seed * 20);
    const drop = k * (0.22 + 0.2 * Math.sin(j * 0.55 + seed * 9) + 0.42 * strand);
    if (i === 4) return [s, top(s) + 0.055, -0.12 - 0.2 * k];
    if (i === 3) return [s, top(s) + 0.07 + 0.07 * k, 0.14];
    if (i === 2) return [s, top(s) + 0.05 * k, 0.36 + 0.05 * k];
    if (i === 1) return [s, top(s) - 0.12 - drop * 0.5, 0.38 + 0.05 * k];
    return [s, top(s) - 0.14 - drop, 0.32];
  });
  pen.grid(2, 8, (i, j): Spot => {
    const t = j / 8;
    const s = lerp(length * 0.1, length * 0.9, t);
    const k = Math.sin(Math.PI * t) ** 0.5;
    const b = -shelf(s) + 0.5 * k * (1 - i / 2) + 0.02;
    return [s, top(s) + (i === 1 ? 0.24 * k + 0.06 * Math.sin(j * 2.7 + seed * 9) : 0.02), b];
  });
}
