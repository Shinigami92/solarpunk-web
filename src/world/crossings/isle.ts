import type { Crossing } from '../plan/crossings.ts';
import { lerp, type Random } from '../random.ts';
import { grow } from '../street/green.ts';
import { boards, brass, glow, shell, warmLine, wood } from '../street/kinds.ts';
import { arc, ball, lathe, pole, TAU } from '../street/shapes.ts';
import { slats } from '../street/small.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { PLANT_SIZE } from '../vegetation/kinds.ts';
import { type Cut, drawDoorsteps, fine, loft, mirror, steps } from './craft.ts';
import { GARDEN, halfAt, ISLE, ISLE_STEPS, isleHalf, PLAZA, wayAt } from './shape.ts';

const STONE: Vec3 = [1.05, 1.01, 0.94];

/** A garden in the middle of the river, and a walkway between reeds that leads over it. */
export function buildIsle(d: Draft, rng: Random, c: Crossing): void {
  const top = wayAt(c, 0);
  garden(d);
  plaza(d, c, top);
  for (const side of [-1, 1] as const) {
    walkway(d, rng, c, side);
    for (const x of [6.35, 11.5]) pier(d, c, side * x);
  }
  drawDoorsteps(d, c, [0.62, 1, 0.72]);
  if (d.lod < 2 && d.out.plants) plants(d, rng);
}

/** Outline of the island, from one tip along its right side to the other one and back. */
function outline(n: number, out: number): readonly (readonly [number, number])[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((i % n) / n) * TAU;
    const z = Math.cos(a) * (ISLE.long + out);
    const half = isleHalf(Math.cos(a) * ISLE.long) + out;
    return [
      Math.sin(a) >= 0
        ? half * Math.min(1, Math.sin(a) * 3)
        : -half * Math.min(1, -Math.sin(a) * 3),
      z,
    ] as const;
  });
}

function garden(d: Draft): void {
  const n = d.by(40, 24, 14, 8);
  const band = (cuts: readonly (readonly [out: number, y: number])[]): void => {
    const lines = cuts.map(([out]) => outline(n, out));
    let along = 0;
    d.grid(n, cuts.length - 1, true, (i, j, p) => {
      const [x, z] = lines[j]![i]!;
      if (j === 0 && i > 0) {
        const [bx, bz] = lines[0]![i - 1]!;
        along += Math.hypot(x - bx, z - bz);
      }
      if (i === 0) along = 0;
      p[0] = x;
      p[1] = cuts[j]![1];
      p[2] = z;
      p[3] = j === 0 ? along : (i / n) * 48;
      p[4] = cuts[j]![1];
    });
  };
  d.use('limestone', STONE, 0.35, 0.3);
  band([
    [0.1, -1.8],
    [0.02, GARDEN - 0.08],
  ]);
  shell(d);
  band(
    d.lod > 1
      ? [
          [0.08, GARDEN - 0.12],
          [0.02, GARDEN + 0.1],
          [-0.2, GARDEN],
        ]
      : [
          [0.02, GARDEN - 0.12],
          [0.1, GARDEN - 0.06],
          [0.1, GARDEN + 0.03],
          [0.02, GARDEN + 0.1],
          [-0.14, GARDEN + 0.1],
          [-0.2, GARDEN + 0.05],
          [-0.2, GARDEN - 0.02],
        ],
  );
  if (d.lod < 2) {
    // Below the lip, so that it shines on the wall and the water
    warmLine(d);
    band([
      [0.04, GARDEN - 0.112],
      [0.08, GARDEN - 0.082],
    ]);
  }
  // Grass, a little higher in the middle
  d.use('grass', [1, 1, 1], 0.1, 0.5);
  const line = outline(n, -0.18);
  d.grid(n, 2, true, (i, j, p) => {
    const [x, z] = line[n - i]!;
    const s = j / 2;
    p[0] = x * s;
    p[1] = GARDEN + 0.005;
    p[2] = lerp(Math.sign(z) * Math.min(Math.abs(z), 7), z, s);
    p[3] = p[0]!;
    p[4] = p[2]!;
  });
}

/** The round place on the walkway with benches, a lamp and steps to the garden. */
function plaza(d: Draft, c: Crossing, top: number): void {
  const n = d.by(36, 18, 10, 6);
  d.use('limestone', STONE, 0.25, 0.7);
  lathe(
    d,
    0,
    0,
    [
      [PLAZA + 0.04, GARDEN - 0.2],
      [PLAZA, top - 0.1],
    ],
    n,
  );
  shell(d);
  lathe(
    d,
    0,
    0,
    [
      [PLAZA, top - 0.12],
      [PLAZA + 0.09, top - 0.08],
      [PLAZA + 0.09, top],
      [PLAZA - 0.26, top + 0.012],
    ],
    n,
    { sharp: d.lod === 0 },
  );
  // Flat rings: stone, a band of small glazed pieces, and a star of them in the middle.
  const flat = (outer: number, inner: number, y: number): void =>
    d.grid(n, 1, true, (i, j, p) => {
      const a = -((i % n) / n) * TAU;
      const r = j ? inner : outer;
      p[0] = Math.cos(a) * r;
      p[1] = y;
      p[2] = Math.sin(a) * r;
      p[3] = p[0]!;
      p[4] = p[2]!;
    });
  d.use('mosaic', [0.55, 0.95, 1.05], 0.08, 0.2);
  flat(PLAZA - 0.26, PLAZA - 0.62, top + 0.012);
  d.use('paving', STONE, 0.15, 0.6);
  flat(PLAZA - 0.62, 0.95, top + 0.012);
  d.use('mosaic', [1.1, 0.82, 0.5], 0.08, 0.6);
  flat(0.95, 0, top + 0.012);
  if (d.lod > 1) return;
  const { to, half } = ISLE_STEPS;
  for (const side of [-1, 1] as const) {
    // Steps down to the garden, between low walls
    const count = 7;
    const high = (top - GARDEN) / (count + 1);
    const first = Math.sqrt(PLAZA * PLAZA - half * half) - 0.02;
    const deep = (to - first) / count;
    for (let k = 0; k < count; k++) {
      const y = top - (k + 1) * high;
      // The first one reaches below the round place, but not into the next one.
      const more = k ? 0 : 0.2;
      const z = side * (first + (k + 0.5) * deep - more);
      d.use('paving', k % 2 ? STONE : [0.95, 0.92, 0.87], 0.2, (k * 0.37) % 1);
      d.block(0, GARDEN - 0.1, z, half, y, deep / 2 + more);
    }
    shell(d);
    for (const way of [-1, 1]) {
      const x = way * (half + 0.09);
      const points = steps(0, 1, d.by(8, 4, 2, 2)).map((t): Vec3 => [
        x,
        lerp(top + 0.16, GARDEN + 0.18, t),
        side * lerp(first - 0.1, to + 0.1, t),
      ]);
      pole(d, points, 0.09, d.by(8, 5, 4, 4), [1, 0, 0]);
      ball(d, x, GARDEN + 0.2, side * (to + 0.14), 0.15, d.by(8, 6, 4, 4));
      ball(d, x, top + 0.18, side * (first - 0.12), 0.13, d.by(8, 6, 4, 4));
      d.block(
        x,
        GARDEN - 0.1,
        side * ((first + to) / 2 - 0.5),
        0.07,
        GARDEN + 0.35,
        (to - first) / 2 - 0.45,
      );
    }
    // Two curved benches look over the round place to the water.
    for (const way of [-1, 1]) {
      const mid = Math.atan2(side, way * 0.86);
      const r = PLAZA - 0.12;
      const span = 0.3;
      // The front of the seat looks to the middle, so the arc runs the other way around.
      const path = arc(0, 0, r, mid - span, mid + span);
      slats(d, (t) => path(1 - t), d.by(4, 3, 2, 2), 0.02, 0.42, top + 0.45, c.seed);
      shell(d);
      for (const e of [-0.2, 0.2]) {
        const a = mid + e;
        d.block(Math.cos(a) * (r - 0.21), top, Math.sin(a) * (r - 0.21), 0.16, top + 0.4, 0.035, a);
      }
    }
  }
}

/** Boards on slim beams, with rails that look like reeds in the wind. */
function walkway(d: Draft, rng: Random, c: Crossing, way: 1 | -1): void {
  const level = (x: number): number => wayAt(c, x);
  const half = (x: number): number => halfAt(c, x);
  const [from, to] = way < 0 ? [c.start, -PLAZA + 0.1] : [PLAZA - 0.1, c.end];
  // It reaches so far over the round place that no corner stays open.
  const inner = way * (PLAZA - 0.37);
  const xs =
    way < 0 ? steps(from, inner, d.by(18, 10, 6, 4)) : steps(inner, to, d.by(18, 10, 6, 4));
  boards(d, c.seed);
  loft(
    d,
    xs,
    (x) => [
      [-half(x) - 0.12, 0],
      [half(x) + 0.12, 0],
    ],
    level,
    { turn: true },
  );
  shell(d, c.seed);
  if (d.lod < 2) {
    const w = way * (half(inner) + 0.12);
    const y = level(inner);
    // The low edge on the round place
    d.quad([inner, y - 0.04, -w], [inner, y - 0.04, w], [inner, y, w], [inner, y, -w]);
  }
  loft(
    d,
    xs,
    (x) => {
      const w = half(x) + 0.12;
      const right: Cut[] =
        d.lod > 1
          ? [
              [w, 0],
              [w, -0.12],
              [0, -0.22],
            ]
          : [
              [w, 0],
              [w + 0.035, -0.05],
              [w, -0.12],
              [w * 0.7, -0.18],
              [0, -0.22],
            ];
      return [...right, ...mirror(right).slice(1)];
    },
    level,
    { dark: (t) => 1 - 0.45 * Math.sin(t * Math.PI) },
  );
  for (const side of [1, -1] as const) {
    const z = (x: number): number => side * (half(x) + 0.06);
    const [a, b] = [from + (from < 0 ? 0.15 : 0.35), to - (from < 0 ? 0.35 : 0.15)];
    wood(d, c.seed);
    pole(
      d,
      steps(a, b, d.by(16, 8, 4, 3)).map((x): Vec3 => [x, level(x) + 1.0, z(x)]),
      d.by(0.036, 0.04, 0.05, 0.05),
      d.by(6, 4, 3, 3),
      [0, 0, 1],
    );
    if (d.lod > 1) continue;
    for (const x of [a, b]) {
      brass(d);
      ball(d, x, level(x) + 1, z(x), 0.052, d.by(8, 4, 4, 4));
    }
    if (d.lod === 1) {
      for (const x of steps(a, b, 5))
        d.tube(
          [
            [x, level(x), z(x)],
            [x, level(x) + 1, z(x)],
          ],
          0.025,
          3,
        );
      continue;
    }
    // Stems of different height that sway to one side, some of them with a lamp
    const reeds = Math.round((b - a) / 0.44);
    const wave = rng.range(0, TAU);
    const stem = (k: number): void => {
      const x = lerp(a, b, (k + 0.5 + rng.range(-0.18, 0.18)) / reeds);
      const tall = 1.06 + 0.2 * (1 + Math.sin(x * 1.3 + wave)) + rng.range(-0.05, 0.1);
      const sway = 0.13 * Math.sin(x * 0.8 + wave) + rng.range(-0.05, 0.05);
      const line = [0, 1].map((t): Vec3 => [
        x + sway * t,
        level(x) - 0.03 + tall * t,
        // Behind the rail, close enough to carry it
        z(x) + side * (0.058 - 0.016 * t),
      ]);
      shell(d);
      d.tube(line, (t) => 0.014 - 0.006 * t, 3);
      const [px, py, pz] = line[1]!;
      if (k % 5 === 2) {
        glow(d);
        ball(d, px, py + 0.07, pz, 0.045, 8, 1.7);
      } else if (k % 2) {
        d.use('ceramic', [0.52, 0.3, 0.18], 0.1, 0.3);
        d.tube(
          [
            [px, py - 0.1, pz],
            [px, py - 0.07, pz],
            [px, py + 0.09, pz],
            [px, py + 0.12, pz],
          ],
          (t) => (t > 0.2 && t < 0.8 ? 0.026 : 0.006),
          3,
        );
      }
    };
    for (let k = 0; k < reeds; k += 5) stemsOf(k, Math.min(reeds, k + 5), stem, d);
  }
}

/** Stems with a lamp stay visible, those between them are fine detail. */
function stemsOf(from: number, to: number, stem: (k: number) => void, d: Draft): void {
  for (let k = from; k < to; k++) {
    if (k % 5 === 2) stem(k);
    else fine(d, () => stem(k));
  }
}

/** Two legs like stalks that part below the walkway. */
function pier(d: Draft, c: Crossing, x: number): void {
  const y = wayAt(c, x) - 0.16;
  const n = d.by(6, 4, 2, 1);
  const leg = (t: number): number => lerp(0.28, 1.02, t ** 2.4);
  const thick = (t: number): number => 0.15 - 0.06 * Math.sin(t * Math.PI);
  for (const side of [-1, 1]) {
    shell(d);
    d.tube(
      steps(0, 1, n).map((t): Vec3 => [x, lerp(-2.4, y, t), side * leg(t)]),
      thick,
      d.by(6, 5, 3, 3),
    );
    if (d.lod > 1) continue;
    brass(d);
    // A ring around the leg, just above the water
    const t = (0.18 + 2.4) / (y + 2.4);
    const r = thick(t);
    lathe(
      d,
      x,
      side * leg(t),
      [
        [r - 0.02, 0.12],
        [r + 0.05, 0.18],
        [r - 0.02, 0.24],
      ],
      d.by(8, 6, 4, 4),
    );
  }
}

/** Trees at both tips, and flowers that hang over the wall. */
function plants(d: Draft, rng: Random): void {
  grow(d, rng, 'willow', 0.2, GARDEN, 8.9, 0.6, 0.98);
  grow(d, rng, 'cherry', -0.2, GARDEN, -8.6, 0.8, 1);
  const at = (
    kind: 'hydrangea' | 'lavender' | 'fern' | 'poppy' | 'daisy' | 'oleander',
    x: number,
    z: number,
    high: number,
  ): void => {
    const { radius, height } = PLANT_SIZE[kind];
    const scale = Math.min(1, Math.max(0.35, (high / height) * 0.9, 0.3 / radius));
    grow(d, rng, kind, x, GARDEN, z, scale, Math.min(1.4, high / (height * scale)));
  };
  for (const side of [-1, 1] as const) {
    for (const way of [-1, 1] as const) {
      // Shrubs in the corner between the round place and the steps
      at('hydrangea', way * 1.75, side * 3.25, rng.range(0.85, 1.05));
      at('hydrangea', way * 2.25, side * 2.7, rng.range(0.7, 0.9));
      for (let z = 3.9; z < ISLE.long - 1.2; z += rng.range(0.42, 0.62)) {
        const edge = isleHalf(z) - 0.42;
        if (edge < 0.4) continue;
        const drift = Math.sin(z * 1.1 + side + way * 2);
        at(
          drift > 0.3 ? 'lavender' : drift > -0.4 ? 'poppy' : 'fern',
          way * (edge - rng.range(0, 0.28)),
          side * z,
          rng.range(0.38, 0.55),
        );
      }
      for (let z = 0.6; z < ISLE.long - 0.8; z += rng.range(0.9, 1.7)) {
        const scale = rng.range(0.34, 0.5);
        const x = isleHalf(z);
        const slope = (isleHalf(z + 0.2) - isleHalf(z - 0.2)) / 0.4;
        d.plant('trailing', way * (x + 0.08), GARDEN + 0.06, side * z, {
          angle: Math.atan2(-slope * side, way),
          scale,
          stretch: rng.range(0.4, 0.85),
          seed: rng.next(),
        });
      }
    }
  }
}
