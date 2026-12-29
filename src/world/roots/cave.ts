import type { Mushroom, MushroomKind } from '../cistern/growth.ts';
import { clamp, fbm2, lerp, noise2, Random, smoothstep } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import {
  EMERGE,
  LAND_ANGLE,
  LANDING,
  outline,
  pillarLine,
  pillarRadius,
  PILLARS,
  rideAt,
  RIDE_LENGTH,
  shoreAt,
  STONE,
  wallAt,
} from './layout.ts';
import { smoothLine, VeinBuilder, type VeinMesh } from './tubes.ts';
import { OBSTACLES } from './walk.ts';

const TAU = Math.PI * 2;

/** Bare stone. `bed` is its texture coordinate for walls: metres around and up. */
export interface StoneMesh {
  position: Float32Array;
  normal: Float32Array;
  bed: Float32Array;
  /** x: ambient occlusion, y: moss, z: 1 in the shaft of the lift and 0 in the cavern */
  shade: Float32Array;
  index: Uint32Array;
}

/** Joins grids of stone into one mesh. */
class StoneBuilder {
  private readonly position: number[] = [];
  private readonly bed: number[] = [];
  private readonly shade: number[] = [];
  private readonly index: number[] = [];

  /** The front is the side of (i) x (j). `skip` leaves out cells, for openings. */
  grid(
    across: number,
    rows: number,
    at: (
      i: number,
      j: number,
    ) => {
      place: Vec3;
      bed: readonly [number, number];
      shade: readonly [number, number, number];
    },
    skip?: (place: Vec3) => boolean,
  ): void {
    const first = this.position.length / 3;
    const stride = across + 1;
    const places: Vec3[] = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= across; i++) {
        const { place, bed, shade } = at(i, j);
        places.push(place);
        this.position.push(...place);
        this.bed.push(...bed);
        this.shade.push(...shade);
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < across; i++) {
        const a = j * stride + i;
        const corners = [a, a + 1, a + stride, a + stride + 1];
        if (skip && corners.some((n) => skip(places[n]!))) continue;
        const [p, q, r, s] = corners.map((n) => n + first) as [number, number, number, number];
        this.index.push(p, q, r, r, q, s);
      }
  }

  build(): StoneMesh {
    const position = new Float32Array(this.position);
    const index = new Uint32Array(this.index);
    const normal = new Float32Array(position.length);
    // Places that lie on each other share their normal, so that no seam is seen.
    const twin = new Map<string, number>();
    const own = new Int32Array(position.length / 3);
    for (let i = 0; i < own.length; i++) {
      const key = [0, 1, 2].map((q) => Math.round(position[i * 3 + q]! * 500)).join();
      own[i] = twin.get(key) ?? i;
      if (own[i] === i) twin.set(key, i);
    }
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
      const u = [0, 1, 2].map((q) => position[b + q]! - position[a + q]!);
      const v = [0, 1, 2].map((q) => position[c + q]! - position[a + q]!);
      const n = [
        u[1]! * v[2]! - u[2]! * v[1]!,
        u[2]! * v[0]! - u[0]! * v[2]!,
        u[0]! * v[1]! - u[1]! * v[0]!,
      ];
      for (const corner of [a, b, c])
        for (let q = 0; q < 3; q++) normal[own[corner / 3]! * 3 + q]! += n[q]!;
    }
    for (let i = 0; i < own.length; i++) {
      const from = own[i]! * 3;
      const l = Math.hypot(normal[from]!, normal[from + 1]!, normal[from + 2]!) || 1;
      if (own[i] === i) for (let q = 0; q < 3; q++) normal[from + q]! /= l;
      else for (let q = 0; q < 3; q++) normal[i * 3 + q] = normal[from + q]!;
    }
    return {
      position,
      normal,
      bed: new Float32Array(this.bed),
      shade: new Float32Array(this.shade),
      index,
    };
  }
}

/** Width of the shaft of the lift. */
const SHAFT = 2.15;
/** Places along the last part of the shaft, where the ceiling has to be open. */
const OPENING = Array.from({ length: 12 }, (_, i) => rideAt(EMERGE - 6 + i));

/** Shore, walls and ceiling. */
export function buildCave(): StoneMesh {
  const out = new StoneBuilder();
  const around = 400;
  const shore = 46;
  out.grid(around, shore, (i, j) => {
    const a = ((i % around) / around) * TAU;
    const r = lerp(22.5, 34, (j / shore) ** 0.8);
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    // The last row is the first one of the wall.
    const place = j === shore ? wallAt(a, 0) : ([x, shoreAt(x, z), z] as Vec3);
    const corner = smoothstep(31.5, 34, r) * 0.45;
    const near = Math.min(...OBSTACLES.map((o) => Math.hypot(o.x - x, o.z - z) - o.r));
    const moss = clamp(0.5 + fbm2(x * 0.23, z * 0.23, 77, 3) * 1.3, 0, 1);
    return {
      place,
      bed: [a * 34, r],
      shade: [(1 - corner) * (0.55 + 0.45 * smoothstep(-0.2, 1.2, near)), moss, 0],
    };
  });
  const high = 132;
  const cells: Vec3[] = [];
  for (let j = 0; j <= high; j++)
    for (let i = 0; i <= around; i++)
      cells.push(wallAt(((i % around) / around) * TAU, (j / high) ** 0.92));
  const cell = (i: number, j: number): Vec3 =>
    cells[clamp(j, 0, high) * (around + 1) + ((i + around) % around)]!;
  out.grid(
    around,
    high,
    (i, j) => {
      const place = cell(i, j);
      const a = (i / around) * TAU;
      // Hollow places are dark: there the neighbours lie closer to the middle.
      let hollow = 0;
      for (const [di, dj] of [
        [5, 0],
        [-5, 0],
        [0, 4],
        [0, -4],
      ] as const) {
        const other = cell(i + di, j + dj);
        hollow += Math.hypot(...place) - Math.hypot(...other);
      }
      const t = (j / high) ** 0.92;
      return {
        place,
        bed: [a * 34, t * 62],
        shade: [clamp(0.82 - hollow * 0.22, 0.12, 1), clamp(0.9 - t * 3.4, 0, 1), 0],
      };
    },
    (place) =>
      place[1] > 14 &&
      OPENING.some((o) => Math.hypot(o[0] - place[0], o[1] - place[1], o[2] - place[2]) < SHAFT),
  );
  shaft(out);
  return out.build();
}

/** A frame along the way of the lift that never flips. */
export function rideFrames(from: number, to: number, step: number) {
  const frames: { m: number; at: Vec3; side: Vec3; over: Vec3 }[] = [];
  let side: Vec3 = [1, 0, 0];
  for (let m = from; m <= to + 1e-6; m += step) {
    const at = m < 0 ? ([rideAt(0)[0], rideAt(0)[1] - m, rideAt(0)[2]] as Vec3) : rideAt(m);
    const [a, b] = [rideAt(Math.max(0, m - 0.4)), rideAt(Math.max(0.4, m + 0.4))];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    const t: Vec3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
    const d = side[0] * t[0] + side[1] * t[1] + side[2] * t[2];
    const raw: Vec3 = [side[0] - t[0] * d, side[1] - t[1] * d, side[2] - t[2] * d];
    const n = Math.hypot(...raw) || 1;
    side = [raw[0] / n, raw[1] / n, raw[2] / n];
    const over: Vec3 = [
      t[1] * side[2] - t[2] * side[1],
      t[2] * side[0] - t[0] * side[2],
      t[0] * side[1] - t[1] * side[0],
    ];
    frames.push({ m, at, side, over });
  }
  return frames;
}

/** A place beside the way of the lift. */
export const beside = (
  { at, side, over }: ReturnType<typeof rideFrames>[number],
  angle: number,
  far: number,
): Vec3 => {
  const [c, s] = [Math.cos(angle) * far, Math.sin(angle) * far];
  return [
    at[0] + side[0] * c + over[0] * s,
    at[1] + side[1] * c + over[1] * s,
    at[2] + side[2] * c + over[2] * s,
  ];
};

const shaftRadius = (angle: number, m: number): number => {
  const [c, s] = [Math.cos(angle) * 1.3, Math.sin(angle) * 1.3];
  // Laid stone at the top, then layers of earth and rock with soft steps
  const rough = smoothstep(2.2, 4, m);
  const layer = Math.sin(m * 1.7 + noise2(c, s + m * 0.2, 5) * 2.2) * 0.12;
  return (
    SHAFT -
    0.5 * (1 - rough) +
    rough *
      (noise2(c + m * 0.23, s - m * 0.19, 9) * 0.42 +
        fbm2(c * 2.6 + m * 0.7, s * 2.6, 14, 2) * 0.3 +
        layer)
  );
};

function shaft(out: StoneBuilder): void {
  const step = 0.32;
  const frames = rideFrames(-2.4, EMERGE + 0.6, step);
  const sides = 44;
  out.grid(sides, frames.length - 1, (i, j) => {
    const frame = frames[j]!;
    // This way round the wall looks inwards.
    const angle = (-(i % sides) / sides) * TAU;
    const r = shaftRadius(angle, frame.m);
    const wide = shaftRadius(angle + 0.3, frame.m) + shaftRadius(angle - 0.3, frame.m);
    return {
      place: beside(frame, angle, r),
      bed: [(i / sides) * TAU * SHAFT, frame.m],
      shade: [clamp(0.75 + (wide / 2 - r) * 1.2, 0.2, 1), 0, 1],
    };
  });
}

/** Total length of a great root, from the ceiling to the shore. */
const PILLAR_LENGTH = 44;

/** The three great roots, with smaller ones that wind around them. */
export function buildPillars(): VeinMesh {
  const out = new VeinBuilder();
  const rng = new Random(9101);
  PILLARS.forEach((_, k) => {
    const line = smoothLine(pillarLine(k), 13);
    const seed = k * 0.31;
    const lobes = 7;
    out.tube({
      points: line,
      sides: 56,
      radius: (t) => pillarRadius(line[Math.round(t * (line.length - 1))]![1]),
      shape: (angle, _t, m) => {
        const turn = angle * lobes + m * 0.34 + Math.sin(m * 0.21 + k) * 1.4;
        const fold = Math.abs(Math.sin(turn / 2));
        return 0.8 + 0.27 * fold ** 0.7 + 0.05 * noise2(angle * 5, m * 0.6, 31 + k);
      },
      vein: (t, m, angle) => {
        const turn = angle * lobes + m * 0.34 + Math.sin(m * 0.21 + k) * 1.4;
        const groove = 1 - Math.abs(Math.sin(turn / 2));
        return [m, 0.16 + groove ** 3 * 1.1, 0.02 + t * 0.12, seed];
      },
    });
    // Roots as thick as an arm run along it and leave it near the ground.
    for (let q = 0; q < 9; q++) {
      const start = (q / 9) * TAU + rng.range(-0.3, 0.3);
      const twist = rng.range(-1, 1) * 2.6 + (rng.chance(0.5) ? 1.5 : -1.5);
      const thick = rng.range(0.1, 0.27);
      const leave = rng.range(0.66, 0.84);
      const points = line.map((p, i): Vec3 => {
        const t = i / (line.length - 1);
        const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
        const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const l = Math.hypot(dx, dy, dz) || 1;
        // Sideways and over: both stand on the line.
        const flat = Math.hypot(dx, dz) || 1;
        const [sx, sz] = [-dz / flat, dx / flat];
        const [ox, oy, oz] = [(-dy / l) * (dx / flat), flat / l, (-dy / l) * (dz / flat)];
        const angle = start + twist * t;
        const away = Math.max(0, t - leave) * 26;
        const r = pillarRadius(p[1]) * 1.02 + thick * 0.4 + away * 0.55;
        const [c, s] = [Math.cos(angle) * r, Math.sin(angle) * r];
        const x = p[0] + sx * c + ox * s;
        const z = p[2] + sz * c + oz * s;
        const y = p[1] + oy * s;
        const floor = Math.hypot(x, z) > 25 ? shoreAt(x, z) + thick * 0.3 : -9;
        return [x, Math.max(y - away * 0.5, floor), z];
      });
      const tone = rng.range(0, 0.35);
      const own = rng.next();
      out.tube({
        points,
        sides: 9,
        radius: (t) => thick * (1.15 - 0.55 * t),
        vein: (_t, m, angle) => [m, 0.3 + 0.35 * Math.sin(angle * 2 + m) ** 4, tone, own],
      });
    }
  });
  return out.build();
}

interface Runner {
  angle: number;
  t: number;
  heading: number;
  thick: number;
  length: number;
  depth: number;
  /** Metres to the lily at the beginning. */
  from: number;
  tone: number;
  /** Metres between the stone and the root from which this one comes. */
  lift?: number;
}

/** The same way with three times as many places, as a soft curve. */
function rounded(points: readonly Vec3[]): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [b, c] = [points[i]!, points[i + 1]!];
    const [a, d] = [points[i - 1] ?? b, points[i + 2] ?? c];
    for (let n = 0; n < 3; n++) {
      const t = n / 3;
      const at = (k: 0 | 1 | 2): number =>
        b[k] +
        0.5 *
          t *
          (c[k] -
            a[k] +
            t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])));
      out.push([at(0), at(1), at(2)]);
    }
  }
  out.push(points.at(-1)!);
  return out;
}

const OUTLINE_LENGTH = 62;
/** Thousands of fine roots that creep over ceiling, walls and shore, and one that leads the lift. */
export function buildFine(): VeinMesh {
  const out = new VeinBuilder();
  const rng = new Random(4242);
  const queue: Runner[] = [];
  PILLARS.forEach((pillar) => {
    for (let k = 0; k < 17; k++) {
      const a = (k / 17) * TAU + rng.range(-0.12, 0.12);
      queue.push({
        angle: pillar - 0.36 + (Math.cos(a) * 1.7) / 7,
        t: 0.9 + Math.sin(a) * 0.022,
        heading: a,
        thick: rng.range(0.1, 0.26),
        length: rng.range(17, 44),
        depth: 0,
        from: 0,
        tone: rng.range(0, 0.25),
      });
    }
    for (let k = 0; k < 11; k++)
      queue.push({
        angle: pillar + rng.range(-0.09, 0.09),
        t: 0.02,
        heading: Math.PI / 2 + rng.range(-1.25, 1.25),
        thick: rng.range(0.08, 0.2),
        length: rng.range(9, 27),
        depth: 0,
        from: PILLAR_LENGTH,
        tone: rng.range(0.3, 0.6),
      });
  });
  // Blue ones climb the walls all around, thinner and more of them.
  for (let k = 0; k < 74; k++)
    queue.push({
      angle: (k / 74) * TAU + rng.range(-0.05, 0.05),
      t: rng.range(0.02, 0.2),
      heading: Math.PI / 2 + rng.range(-0.7, 0.7),
      thick: rng.range(0.05, 0.13),
      length: rng.range(7, 24),
      depth: 1,
      from: PILLAR_LENGTH + 8,
      tone: rng.range(0.6, 1),
    });
  while (queue.length > 0) {
    const runner = queue.pop()!;
    const { depth, thick, length, from, tone } = runner;
    let { angle, t, heading } = runner;
    const step = depth === 0 ? 0.62 : 0.46;
    const steps = Math.max(3, Math.round(length / step));
    const points: Vec3[] = [];
    const wander = rng.range(0, 100);
    for (let i = 0; i <= steps; i++) {
      const place = wallAt(angle, t);
      // Nothing grows across the opening for the lift.
      if (OPENING.some((o) => Math.hypot(o[0] - place[0], o[2] - place[2]) < SHAFT + 0.35)) break;
      const share = i / steps;
      const r = thick * (1 - share * 0.85);
      // They lie on the stone, and here and there they leave it.
      const l = Math.hypot(place[0], place[1] - 9, place[2]);
      const own = r * 0.55 + Math.max(0, noise2(i * 0.23, wander, 3)) * 0.35;
      // A branch begins inside the root that it comes from, all others in the stone.
      const lift = lerp(runner.lift ?? -thick, own, smoothstep(0, 4, i));
      points.push([
        place[0] * (1 - lift / l),
        place[1] - ((place[1] - 9) * lift) / l,
        place[2] * (1 - lift / l),
      ]);
      const [radius] = outline(t);
      heading += noise2(i * 0.31, wander, 8) * 0.42;
      // On the ceiling away from its middle, on the walls down
      if (from === 0) heading += Math.sin(-Math.PI / 2 - heading) * 0.05;
      const wide = Math.max(3.5, radius);
      angle += (Math.cos(heading) * step) / wide;
      t = clamp(t + (Math.sin(heading) * step) / OUTLINE_LENGTH, 0.005, 0.965);
      if (depth < 3 && i > 1 && i < steps - 2 && rng.chance(depth === 0 ? 0.3 : 0.2)) {
        const side = rng.chance(0.5) ? 1 : -1;
        queue.push({
          angle,
          t,
          heading: heading + side * rng.range(0.35, 1),
          thick: r * rng.range(0.4, 0.68),
          length: (length * (1 - share) * rng.range(0.25, 0.62)) / (1 + depth * 0.4),
          depth: depth + 1,
          from: from + i * step,
          tone: clamp(tone + rng.range(0, 0.24) + share * 0.3, 0, 1),
          lift,
        });
      }
    }
    const own = rng.next();
    const bright = rng.range(0.25, 0.8);
    if (points.length < 4) continue;
    // Whoever stands on the shore sees every kink of the roots around it.
    const near = points[0]![1] < 5;
    out.tube({
      points: near ? rounded(points) : points,
      sides: (depth === 0 ? 6 : depth === 1 ? 5 : 3) + (near ? 1 : 0),
      radius: (s) => 0.008 + thick * (1 - s * 0.6) * (1 - s ** 3),
      vein: (s, m) => [from + m, bright * (0.55 + 0.45 * s), clamp(tone + s * 0.45, 0, 1), own],
    });
  }
  leader(out, rng);
  collar(out, rng);
  return out.build();
}

/** The bright root along which the plate slides, and thin ones that wind around it. */
function leader(out: VeinBuilder, rng: Random): void {
  const frames = rideFrames(-2, RIDE_LENGTH, 0.45);
  const bend = (m: number): number => 1.1 + Math.sin(m * 0.05) * 0.35;
  const end = (m: number): number => smoothstep(RIDE_LENGTH - 9, RIDE_LENGTH, m);
  const line = frames.map((frame): Vec3 => {
    const p = beside(frame, bend(frame.m), 1.02);
    // Over the lake it swings aside, to the wall behind the landing. Nothing hides the view there.
    const away = smoothstep(EMERGE - 3, RIDE_LENGTH - 6, frame.m);
    const [out_, aside] = [away * 4.6, away * 3.1];
    const [c, s] = [Math.cos(LAND_ANGLE), Math.sin(LAND_ANGLE)];
    return [
      p[0] + c * out_ - s * aside,
      p[1] - end(frame.m) ** 2 * 1.5,
      p[2] + s * out_ + c * aside,
    ];
  });
  out.tube({
    points: line,
    sides: 12,
    radius: (t) => 0.19 - 0.05 * t,
    shape: (angle, _t, m) => 1 + 0.12 * Math.sin(angle * 4 + m * 1.6),
    vein: (_t, m) => [m, 1.05, 0.02, 0.9],
  });
  for (let k = 0; k < 4; k++) {
    const own = rng.next();
    const thick = rng.range(0.035, 0.07);
    out.tube({
      points: frames.map((frame, i): Vec3 => {
        const a = (k / 4) * TAU + frame.m * 0.75;
        const p = line[i]!;
        const q = beside(frame, a, 0.22);
        return [p[0] + q[0] - frame.at[0], p[1] + q[1] - frame.at[1], p[2] + q[2] - frame.at[2]];
      }),
      sides: 5,
      radius: () => thick,
      vein: (_t, m) => [m, 0.7, 0.15 + k * 0.12, own],
    });
  }
  // Roots of the garden above hang into the shaft and creep over its wall.
  const fine = rideFrames(0, EMERGE + 1, 0.17);
  const creep = (from: number, long: number, angle: number, thick: number, forks: number): void => {
    const inside = fine.filter(({ m }) => m >= from && m <= from + long);
    if (inside.length < 8) return;
    const [turn, own, tone] = [rng.range(-0.22, 0.22), rng.next(), rng.range(0, 0.7)];
    const way = (m: number): number =>
      angle +
      turn * (m - from) +
      (Math.sin(m * 1.1 + own * 9) - Math.sin(from * 1.1 + own * 9)) * 0.13 +
      (Math.sin(m * 2.7 + own * 40) - Math.sin(from * 2.7 + own * 40)) * 0.045;
    // Thin at both ends, where they leave the ground and go back into it
    const swell = (t: number): number => Math.min(1, t * 5) * (1 - t) ** 0.55;
    out.tube({
      points: inside.map((frame, i): Vec3 => {
        const t = i / (inside.length - 1);
        const a = way(frame.m);
        const lift = 0.55 * thick * swell(t) - 0.12 * (1 - smoothstep(0, 0.1, t));
        return beside(frame, a, shaftRadius(a, frame.m) - lift + 0.1 * smoothstep(0.88, 1, t));
      }),
      sides: thick > 0.05 ? 8 : 6,
      radius: (t) => 0.004 + thick * swell(t),
      vein: (_t, m) => [from + m, 0.5, tone, own],
    });
    for (let n = 0; n < forks; n++) {
      const start = from + long * rng.range(0.15, 0.6);
      creep(start, long * rng.range(0.35, 0.6), way(start), thick * rng.range(0.4, 0.62), 0);
    }
  };
  for (let k = 0; k < 52; k++) {
    let angle = rng.range(0, TAU);
    // The leader needs its place.
    if (Math.abs(Math.sin((angle - 1.1) / 2)) < 0.3) angle += Math.PI;
    creep(rng.range(1.5, EMERGE - 4), rng.range(4, 13), angle, rng.range(0.03, 0.1), 2);
  }
}

/** Roots around the opening in the ceiling hide its edge. */
function collar(out: VeinBuilder, rng: Random): void {
  const [frame] = rideFrames(EMERGE + 0.2, EMERGE + 0.21, 1);
  for (let k = 0; k < 11; k++) {
    const thick = rng.range(0.1, 0.24);
    const own = rng.next();
    const [from, long] = [rng.range(0, TAU), rng.range(1.6, 4.6)];
    const wide = SHAFT + rng.range(0, 0.55);
    const points = Array.from({ length: 26 }, (_, i): Vec3 => {
      const a = from + (i / 25) * long;
      const p = beside(frame!, a, wide + noise2(a * 1.4, k, 4) * 0.35);
      const back = rideAt(EMERGE - 0.4 - noise2(a, k * 3, 6) * 0.9);
      return [
        p[0] + back[0] - frame!.at[0],
        p[1] + back[1] - frame!.at[1],
        p[2] + back[2] - frame!.at[2],
      ];
    });
    out.tube({
      points,
      sides: 9,
      radius: (t) => thick * Math.sin(Math.PI * (0.02 + 0.96 * t)) ** 0.7,
      vein: (_t, m) => [EMERGE + m, 0.55, rng.next() * 0.02 + own * 0.4, own],
    });
  }
}

/** Threads that hang from the ceiling, with a drop of light at the end: place, length, tone, seed. */
export const THREAD_SIZE = 6;
export function hangThreads(): Float32Array {
  const rng = new Random(1717);
  const all: number[] = [];
  for (let k = 0; k < 2600 && all.length < 620 * THREAD_SIZE; k++) {
    const angle = rng.range(0, TAU);
    const t = rng.range(0.4, 0.95);
    const place = wallAt(angle, t);
    if (noise2(place[0] * 0.13, place[2] * 0.13, 90) < -0.02) continue;
    // The plate flies through here.
    const free = OPENING.every((o) => Math.hypot(o[0] - place[0], o[2] - place[2]) > 3.2);
    if (!free) continue;
    const near = Math.min(
      ...Array.from({ length: 9 }, (_, i) => {
        const p = rideAt(EMERGE + (i / 8) * (RIDE_LENGTH - EMERGE));
        return Math.hypot(p[0] - place[0], p[2] - place[2]);
      }),
    );
    const most = near < 2.6 ? 2.2 : place[1] - 9;
    const long = Math.min(most, rng.next() ** 2.2 * 10 + 0.7);
    if (long < 0.5) continue;
    all.push(place[0], place[1], place[2], long, clamp(rng.range(-0.3, 1.25), 0, 1), rng.next());
  }
  return new Float32Array(all);
}

const AQUA: Vec3 = [0.05, 0.85, 0.72];
const BLUE: Vec3 = [0.08, 0.38, 1];
const DEEP: Vec3 = [0.16, 0.2, 1];
const EMBER: Vec3 = [1, 0.5, 0.12];

/** Mushrooms that shine at the edge of the shore, where nobody walks. */
export const CAVE_MUSHROOMS: readonly Mushroom[] = (() => {
  const rng = new Random(303);
  const list: Mushroom[] = [];
  const add = (x: number, z: number, size: number, color: Vec3, kind?: MushroomKind): void => {
    list.push({
      kind: kind ?? (rng.int(0, 2) as MushroomKind),
      x,
      y: shoreAt(x, z) - 0.04,
      z,
      yaw: rng.range(0, TAU),
      tilt: rng.range(-0.16, 0.16),
      size,
      color,
    });
  };
  for (let group = 0; group < 46; group++) {
    const angle = (group / 46) * TAU + rng.range(-0.05, 0.05);
    if (PILLARS.some((p) => Math.abs(Math.sin((angle - p) / 2)) < 0.035)) continue;
    const r = rng.range(33.4, 34.4);
    const color = rng.pick([AQUA, BLUE, BLUE, DEEP, EMBER]);
    const giant = rng.chance(0.42) ? rng.range(1.3, 2.9) : rng.range(0.5, 1);
    const [x, z] = [Math.cos(angle) * r, Math.sin(angle) * r];
    add(x, z, giant, color, giant > 1.2 ? (rng.int(0, 1) as MushroomKind) : undefined);
    for (let k = rng.int(3, 8); k > 0; k--) {
      const [a, far] = [rng.range(0, TAU), rng.range(0.4, 1.7)];
      const [px, pz] = [x + Math.cos(a) * far, z + Math.sin(a) * far];
      if (Math.hypot(px, pz) < 33.1 || Math.hypot(px, pz) > 35) continue;
      add(px, pz, rng.range(0.18, 0.62) * Math.min(1.4, giant), color);
    }
  }
  // Small ones at the feet of the great roots and around the stone
  for (const { x, z, r } of OBSTACLES)
    for (let k = 0; k < 13; k++) {
      const a = rng.range(0, TAU);
      const far = r + rng.range(-0.05, 0.3);
      const [px, pz] = [x + Math.cos(a) * far, z + Math.sin(a) * far];
      if (Math.hypot(px, pz) < 26.8 || Math.hypot(px, pz) > 33.6) continue;
      if (Math.hypot(px - LANDING.x, pz - LANDING.z) < 1.5) continue;
      // Nothing hides the plan.
      if (r === STONE.r && Math.hypot(px, pz) > Math.hypot(x, z)) continue;
      add(px, pz, rng.range(0.12, 0.34), rng.chance(0.5) ? AQUA : BLUE);
    }
  return list;
})();
