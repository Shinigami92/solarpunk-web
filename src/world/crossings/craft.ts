import type { Crossing } from '../plan/crossings.ts';
import { lerp, type Random } from '../random.ts';
import { grow } from '../street/green.ts';
import { brass, glow, shell } from '../street/kinds.ts';
import { ball, bulb, lathe, pole, TAU } from '../street/shapes.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { PLANT_SIZE, type PlantKind } from '../vegetation/kinds.ts';
import { doorsteps, wayAt } from './shape.ts';

/** A point of a cross-section: the way to the side, and the height above the walkway. */
export type Cut = readonly [z: number, y: number];

export const fine = (d: Draft, draw: () => void): void => {
  if (d.lod === 0) d.out.detail(draw);
};

/**
 * Moves a cross-section along the walkway. Its outer side is up where it runs to positive z, and
 * faces positive z where it runs down.
 */
export function loft(
  d: Draft,
  xs: readonly number[],
  section: (x: number) => readonly Cut[],
  level: (x: number) => number,
  {
    sharp = false,
    turn = false,
    dark,
  }: {
    /** Keeps the edges between the points. */
    sharp?: boolean;
    /** Lets boards run across the walkway instead of along it. */
    turn?: boolean;
    /** Darkness by the place in the section, from 0 to 1. */
    dark?: (t: number) => number;
  } = {},
): void {
  const cuts = xs.map(section);
  const rows = xs.length - 1;
  const last = cuts[0]!.length - 1;
  const draw = (from: number, to: number): void => {
    d.grid(to - from, rows, false, (i, j, p) => {
      const cut = cuts[j]!;
      const [z, y] = cut[from + i]!;
      let along = 0;
      for (let k = 1; k <= from + i; k++) {
        along += Math.hypot(cut[k]![0] - cut[k - 1]![0], cut[k]![1] - cut[k - 1]![1]);
      }
      const x = xs[j]!;
      p[0] = x;
      p[1] = level(x) + y;
      p[2] = z;
      p[3] = turn ? x : along;
      p[4] = turn ? along : x;
      if (dark) p[5] = dark((from + i) / last);
    });
  };
  if (!sharp) return draw(0, last);
  for (let k = 0; k < last; k++) draw(k, k + 1);
}

/** The same section for the other side. */
export const mirror = (cuts: readonly Cut[]): Cut[] =>
  cuts.map(([z, y]): Cut => [-z, y]).toReversed();

/** Bent beam in the plane across the walkway. It is drawn from the first point to the last one. */
export function rib(
  d: Draft,
  x: number,
  points: readonly Cut[],
  /** Half its width along the walkway, and its thickness by the place on the way. */
  half: number,
  thick: (t: number) => number,
): void {
  const last = points.length - 1;
  const side = (j: number, out: number): Cut => {
    const [az, ay] = points[Math.max(0, j - 1)]!;
    const [bz, by] = points[Math.min(last, j + 1)]!;
    const l = Math.hypot(bz - az, by - ay) || 1;
    const r = (thick(j / last) / 2) * out;
    return [points[j]![0] + ((by - ay) / l) * r, points[j]![1] - ((bz - az) / l) * r];
  };
  const run = [0];
  for (let j = 1; j <= last; j++) {
    const [a, b] = [points[j - 1]!, points[j]!];
    run.push(run[j - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  for (const [x0, o0, x1, o1] of [
    [half, 1, -half, 1],
    [-half, 1, -half, -1],
    [-half, -1, half, -1],
    [half, -1, half, 1],
  ] as const) {
    d.grid(1, last, false, (i, j, p) => {
      const [z, y] = side(j, i ? o1 : o0);
      p[0] = x + (i ? x1 : x0);
      p[1] = y;
      p[2] = z;
      p[3] = run[j]!;
      p[4] = i * Math.max(half * 2, 0.08);
    });
  }
}

/** Even places from one end to the other. */
export const steps = (from: number, to: number, count: number): number[] =>
  Array.from({ length: count + 1 }, (_, i) => lerp(from, to, i / count));

/** Handrail that rolls up into a snail with a lamp at both ends of the walkway. */
export function snailRail(
  d: Draft,
  c: Crossing,
  z: number,
  high: number,
  radius: number,
  count: number,
): void {
  const r = 0.3;
  const points: Vec3[] = [];
  const coil = (side: 1 | -1): Vec3[] => {
    const x = side < 0 ? c.start + r + 0.06 : c.end - r - 0.06;
    const y = wayAt(c, x) + high - r;
    const turns = d.by(1.35, 1, 0.5, 0.25);
    return steps(0, 1, d.by(17, 7, 3, 1)).map((t) => {
      const a = t * turns * TAU;
      const own = r * (1 - 0.78 * t ** 0.8);
      return [x + side * Math.sin(a) * own, y + Math.cos(a) * own, z] as const;
    });
  };
  const first = coil(-1);
  const last = coil(1);
  points.push(...first.toReversed());
  const [from, to] = [first[0]![0], last[0]![0]];
  for (let i = 1; i < count; i++) {
    const x = lerp(from, to, i / count);
    points.push([x, wayAt(c, x) + high, z]);
  }
  points.push(...last);
  brass(d, c.seed);
  pole(d, points, radius, d.by(6, 4, 3, 3), [0, 0, 1]);
  if (d.lod > 1) return;
  for (const end of [first, last]) {
    const [cx, cy] = end.at(-1)!;
    glow(d);
    if (d.lod === 0) ball(d, cx, cy, z, 0.075, 8);
    else bulb(d, cx, cy, z, 0.075);
    // The foot that carries the snail at its lowest point.
    const [x, y] = end.reduce((a, b) => (b[1] < a[1] ? b : a));
    const low = wayAt(c, x);
    shell(d);
    lathe(
      d,
      x,
      z,
      [
        [0.075, low - 0.12],
        [0.05, low + 0.12],
        [0.028, y],
      ],
      d.by(8, 4, 3, 3),
      { plain: true },
    );
  }
}

/** Flowers in a long bed beside the walkway, and what hangs over its edge. */
export function plantBed(
  d: Draft,
  rng: Random,
  c: Crossing,
  kinds: readonly PlantKind[],
  side: 1 | -1,
  /** Side of the plants, and side and height of the edge that they hang over. */
  bed: (x: number) => number,
  rim: (x: number) => Cut,
  from: number,
  to: number,
  high: number,
  soil: number,
  gap: number,
  /** Longest way down for what hangs. */
  drop: (x: number) => number,
): void {
  if (d.lod > 1 || !d.out.plants) return;
  const wave = rng.range(0, TAU);
  for (let x = from + 0.1; x < to; x += rng.range(0.75, 1.25) * gap) {
    const drift = Math.sin(x * 0.9 + wave) + rng.range(-0.45, 0.45);
    const kind = kinds[drift > 0.4 ? 0 : drift > -0.45 ? 1 : 2]!;
    const { radius, height } = PLANT_SIZE[kind];
    const tall = high * rng.range(0.8, 1.2);
    const scale = Math.min(1, Math.max(tall / height, 0.32), 0.42 / radius);
    grow(
      d,
      rng,
      kind,
      x,
      wayAt(c, x) + soil,
      side * (bed(x) + rng.range(-0.04, 0.04)),
      scale,
      Math.min(1.5, tall / (height * scale)),
    );
  }
  for (let x = from + 0.2; x < to; x += rng.range(0.55, 1.2)) {
    if (Math.sin(x * 0.75 + wave * 2) < -0.25) continue;
    const [z, y] = rim(x);
    const way = Math.min(drop(x), rng.range(0.4, 1.15));
    if (way < 0.25) continue;
    const scale = rng.range(0.34, 0.5);
    d.plant('trailing', x, wayAt(c, x) + y, side * z, {
      angle: (side * Math.PI) / 2,
      scale,
      stretch: Math.min(1.7, way / (PLANT_SIZE.trailing.height * scale)),
      seed: rng.next(),
    });
  }
}

/** A round doorstep with small glazed stones, half on the walkway and half on the paving. */
export function drawDoorsteps(d: Draft, c: Crossing, tint: Vec3): void {
  if (d.lod > 1) return;
  const n = d.by(14, 6, 4, 4);
  for (const { x, y: level, side, half, reach } of doorsteps(c)) {
    const y = level + 0.012;
    const place = (i: number, r: number): readonly [number, number] => {
      const a = -Math.PI / 2 + (i / n) * Math.PI;
      return [x + side * Math.cos(a) * r * reach, side * Math.sin(a) * r * half];
    };
    const ring = (inner: number, outer: number): void =>
      d.grid(n, 1, false, (i, j, p) => {
        const [px, pz] = place(i, j ? outer : inner);
        p[0] = px;
        p[1] = y;
        p[2] = pz;
        p[3] = px;
        p[4] = pz;
      });
    d.use('mosaic', tint, 0.15, c.seed);
    ring(0.02, 0.86);
    shell(d);
    ring(0.86, 1);
    d.grid(n, 1, false, (i, j, p) => {
      const [px, pz] = place(i, 1);
      p[0] = px;
      p[1] = j ? y - 0.32 : y;
      p[2] = pz;
      p[3] = (i / n) * half * 3;
      p[4] = p[1];
    });
  }
}
