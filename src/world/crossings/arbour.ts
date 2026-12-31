import type { Crossing } from '../plan/crossings.ts';
import { lerp, type Random } from '../random.ts';
import { grow } from '../street/green.ts';
import { boards, brass, glow, shell, soil, wood } from '../street/kinds.ts';
import { ball, bulb, curve, lathe, line, pole, shut } from '../street/shapes.ts';
import { slats } from '../street/small.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { PLANT_SIZE } from '../vegetation/kinds.ts';
import { type Cut, fine, loft, mirror, rib, steps } from './craft.ts';
import { SEAT, SEATS, share, wayAt } from './shape.ts';

/** Half the width of the roof, and its height above the walkway. */
const EAVES = 1.98;
const RIDGE = 3.25;
/** The posts stand on the outer sides of the walkway. */
const POST = 1.42;

/** A wooden bridge under a glazed roof, with benches to watch the boats and flowers all around. */
export function buildArbour(d: Draft, rng: Random, c: Crossing): void {
  const level = (x: number): number => wayAt(c, x);
  const half = c.width / 2;
  const xs = steps(c.start, c.end, d.by(12, 6, 3, 1));
  const copper = c.seed > 0.55;

  boards(d, c.seed);
  loft(
    d,
    xs,
    () => [
      [-half - 0.12, 0],
      [half + 0.12, 0],
    ],
    level,
    { turn: true },
  );
  wood(d, c.seed);
  // Two deep beams below the edges, and boards between them.
  for (const side of [1, -1] as const) {
    const cuts: Cut[] = [
      [half + 0.12, 0],
      [half + 0.14, -0.05],
      [half + 0.1, -0.4],
      [half - 0.14, -0.4],
      [half - 0.14, -0.1],
    ];
    loft(d, xs, () => (side > 0 ? cuts : mirror(cuts)), level, { sharp: d.lod === 0, turn: true });
  }
  if (d.lod < 2) {
    // The beams end behind a board.
    const wide = half + 0.12;
    for (const [x, way] of [
      [c.start, -1],
      [c.end, 1],
    ] as const) {
      const y = level(x);
      const z = way * wide;
      d.quad([x, y - 0.4, z], [x, y - 0.4, -z], [x, y, -z], [x, y, z]);
    }
  }
  if (d.lod < 3) {
    d.use('timber', [0.7, 0.58, 0.46], 0.2, c.seed, 0.45);
    loft(
      d,
      xs,
      () => [
        [half - 0.12, -0.12],
        [-half + 0.12, -0.12],
      ],
      level,
      { turn: true },
    );
  }

  const inner = c.end - 1.15;
  const count = c.end > 5 ? 5 : 4;
  const frames = steps(-inner, inner, count - 1);
  for (const x of frames) drawFrame(d, c, x);
  roof(d, c, copper);
  for (const side of [1, -1] as const) balustrade(d, c, side, frames);
  for (const [x, side, long] of SEATS) {
    const z = side * (half - SEAT.deep);
    // The front of a seat lies on the outer side of its line.
    const path = line(x + side * long, z + side * SEAT.deep, x - side * long, z + side * SEAT.deep);
    const y = level(x) + SEAT.high;
    slats(d, path, 1, 0.02, SEAT.deep, y, c.seed);
    if (d.lod > 1) continue;
    shell(d);
    for (const foot of [-1, 1]) {
      d.block(x + foot * (long - 0.2), level(x), z + side * 0.21, 0.035, y - 0.05, 0.16);
    }
  }
  // Lanterns under the ridge
  for (let i = 1; i < frames.length; i++) {
    const x = (frames[i - 1]! + frames[i]!) / 2;
    const y = level(x) + 2.52;
    if (d.lod > 1) continue;
    glow(d);
    if (d.lod === 0) ball(d, x, y, 0, 0.13, 10, 1.15);
    else bulb(d, x, y, 0, 0.13, 1.15);
    brass(d);
    lathe(
      d,
      x,
      0,
      [
        // Closed below, and long enough to hang from the ridge
        [0.08, y + 0.115],
        [0.1, y + 0.11],
        [0.07, y + 0.16],
        [0.008, y + 0.2],
        [0.006, level(x) + lift(c, x) + RIDGE - 0.05],
      ],
      d.by(8, 4, 3, 3),
    );
  }
  if (d.lod < 2 && d.out.plants) flowers(d, rng, c, frames);
}

/** One bent frame: two posts that lean out and close to a pointed arch. */
function drawFrame(d: Draft, c: Crossing, x: number): void {
  const y = wayAt(c, x);
  const top = lift(c, x);
  // The upper half follows the roof closely, so that it carries it.
  const below = (z: number): Vec3 => [0, y + top + RIDGE - drop(z / EAVES) - 0.17, z];
  const way = curve(
    [
      [0, y - 0.34, POST - 0.04],
      [0, y + 0.8, POST + 0.06],
      [0, y + 1.7, POST + 0.04],
      below(1.12),
      below(0.55),
      below(0),
    ],
    d.by(15, 6, 3, 2),
  );
  wood(d, (c.seed + x * 0.13 + 9) % 1);
  for (const side of [1, -1]) {
    rib(
      d,
      x,
      way.map(([, h, z]): Cut => [side * z, h]),
      0.055,
      (t) => 0.15 - 0.05 * t,
    );
  }
  if (d.lod > 1) return;
  // A tie of brass holds both sides.
  fine(d, () => {
    brass(d);
    const h = y + 2.5 + top * 0.6;
    d.tube(
      [
        [x, h, -POST + 0.45],
        [x, h, POST - 0.45],
      ],
      0.014,
      4,
    );
  });
}

/** How far the roof falls from the ridge. s is 1 at the eaves. */
const drop = (s: number): number => 0.32 * s + 0.74 * s ** 0.62;

/** Both ends of the roof swing up. */
const lift = (c: Crossing, x: number): number => 0.42 * Math.abs(share(c, x)) ** 2.6;

function roof(d: Draft, c: Crossing, copper: boolean): void {
  const end = c.end - 0.35;
  const xs = steps(-end, end, d.by(16, 8, 4, 2));
  // The end of the roof reaches further out at the ridge than at the eaves.
  const level = (x: number): number => wayAt(c, x) + lift(c, x);
  const cut = (off: number, rows: number) => (): Cut[] =>
    steps(1, -1, rows * 2).map((s): Cut => [s * EAVES, RIDGE + off - drop(Math.abs(s))]);
  const rows = d.by(5, 3, 2, 1);
  const half = cut(0, rows)().length >> 1;
  for (const side of [0, 1]) {
    if (copper) d.use('copper', [1, 1, 1], 0.62, c.seed);
    else d.use('rooftile', [0.42, 1.08, 1.35], 0.12, c.seed);
    // Both slopes meet in a sharp ridge.
    const slope = (): Cut[] => {
      const all = cut(0, rows)();
      return side ? all.slice(half) : all.slice(0, half + 1);
    };
    loft(d, xs, () => slope().toReversed(), level, { turn: true });
    d.use('timber', [1.1, 0.95, 0.78], 0.1, c.seed, 0.7);
    if (d.lod < 3) {
      loft(
        d,
        xs,
        () => {
          const all = cut(-0.07, rows)();
          return side ? all.slice(half) : all.slice(0, half + 1);
        },
        level,
      );
    }
  }
  // Rims along the eaves and both gables, and the ridge with its curled ends.
  const sides = d.by(6, 4, 3, 3);
  shell(d);
  const eave = RIDGE - drop(1) - 0.03;
  // Nobody sees from afar that they are hollow.
  const rod = (points: Vec3[]): ReturnType<typeof shut> =>
    d.lod ? [points, () => 0.05] : shut(points, 0.05);
  for (const z of [-EAVES, EAVES]) {
    pole(d, ...rod(xs.map((x): Vec3 => [x, level(x) + eave, z])), sides, [0, 0, 1]);
  }
  for (const x of [-end, end]) {
    pole(d, ...rod(cut(-0.03, rows)().map(([z, y]): Vec3 => [x, level(x) + y, z])), sides);
  }
  const curl = d.lod > 1 ? [] : steps(0, 1, d.by(15, 5, 1, 1)).slice(1);
  const horn = (side: 1 | -1): Vec3[] =>
    curl.map((t): Vec3 => {
      const a = t * 4.6;
      const r = 0.3 * (1 - 0.72 * t);
      return [
        side * (end + 0.02 + Math.sin(a) * r),
        level(end) + RIDGE + 0.33 - Math.cos(a) * r,
        0,
      ];
    });
  pole(
    d,
    [...horn(-1).toReversed(), ...xs.map((x): Vec3 => [x, level(x) + RIDGE + 0.03, 0]), ...horn(1)],
    // Both horns end in a tip.
    (t) => (t % 1 === 0 && curl.length > 0 ? 0 : lerp(0.085, 0.045, Math.abs(t * 2 - 1) ** 6)),
    d.by(8, 5, 3, 3),
    [0, 0, 1],
  );
}

/** Handrail on slim crossed rods between the frames. */
function balustrade(d: Draft, c: Crossing, side: 1 | -1, frames: readonly number[]): void {
  const z = side * (c.width / 2 + 0.08);
  const ends = [c.start + 0.12, c.end - 0.12] as const;
  const at = steps(ends[0], ends[1], d.by(12, 6, 3, 1));
  const rail = (y: number, r: number, wide: number): Cut[] => {
    const cuts: Cut[] = [
      [z - wide, y - r],
      [z - wide, y + r],
      [z + wide, y + r],
      [z + wide, y - r],
      [z - wide, y - r],
    ];
    return cuts;
  };
  wood(d, c.seed);
  loft(
    d,
    at,
    () => rail(1.02, 0.028, 0.06),
    (x) => wayAt(c, x),
    { sharp: true, turn: true },
  );
  if (d.lod > 2) return;
  loft(
    d,
    at,
    () => rail(0.16, 0.022, 0.03),
    (x) => wayAt(c, x),
    { sharp: true, turn: true },
  );
  for (const x of ends) {
    const y = wayAt(c, x);
    wood(d, c.seed);
    rib(
      d,
      x,
      [
        [z, y - 0.3],
        [z, y + 1.16],
      ],
      0.07,
      () => 0.14,
    );
    if (d.lod > 1) continue;
    brass(d);
    lathe(
      d,
      x,
      z,
      [
        [0.06, y + 1.15],
        [0.09, y + 1.15],
        [0.095, y + 1.19],
        [0.03, y + 1.22],
      ],
      d.by(8, 4, 3, 3),
    );
    glow(d);
    if (d.lod === 0) ball(d, x, y + 1.29, z, 0.075, 8);
    else bulb(d, x, y + 1.29, z, 0.075);
  }
  fine(d, () => {
    const posts = [ends[0], ...frames, ends[1]];
    d.use('beam', [1.25, 1.05, 0.85], 0.1, c.seed);
    for (let i = 1; i < posts.length; i++) {
      const [a, b] = [posts[i - 1]! + 0.06, posts[i]! - 0.06];
      const n = Math.max(1, Math.round((b - a) / 0.42));
      for (let k = 0; k < n; k++) {
        const [p, q] = [lerp(a, b, k / n), lerp(a, b, (k + 1) / n)];
        for (const [s, t] of [
          [p, q],
          [q, p],
        ] as const) {
          pole(
            d,
            [
              [s, wayAt(c, s) + 0.17, z],
              [t, wayAt(c, t) + 1, z],
            ],
            0.013,
            3,
            [0, 0, 1],
          );
        }
      }
    }
  });
}

/** Boxes with flowers outside of the rails, vines at the corners and shoots along the eaves. */
function flowers(d: Draft, rng: Random, c: Crossing, frames: readonly number[]): void {
  // They hang on the rods of the rail.
  const z0 = c.width / 2 + 0.105;
  const deep = 0.34;
  for (const side of [1, -1] as const) {
    for (let i = 1; i < frames.length; i++) {
      const [a, b] = [frames[i - 1]! + 0.14, frames[i]! - 0.14];
      const mid = (a + b) / 2;
      const y = wayAt(c, mid);
      const box: Cut[] = [
        [z0, y + 0.42],
        [z0 + deep, y + 0.42],
        [z0 + deep - 0.05, y + 0.1],
        [z0 + 0.05, y + 0.06],
      ];
      shell(d);
      const ring = (cuts: readonly Cut[]): readonly Cut[] => (side > 0 ? cuts : mirror(cuts));
      loft(
        d,
        [a, b],
        // All sides but the top, where the soil is
        () => ring([...box.slice(1), box[0]!]),
        () => 0,
        { sharp: true },
      );
      soil(d, rng.next());
      loft(
        d,
        [a, b],
        () =>
          ring([
            // Almost up to the edge, or the open inner sides would show
            [z0, y + 0.417],
            [z0 + deep, y + 0.417],
          ]),
        () => 0,
      );
      shell(d);
      for (const [x, way] of [
        [a, -1],
        [b, 1],
      ] as const) {
        const corners = box.map(([z, h]): Vec3 => [x, h, side * z]);
        const [p, q, r, s] = (side * way > 0 ? corners : corners.toReversed()) as [
          Vec3,
          Vec3,
          Vec3,
          Vec3,
        ];
        d.quad(p, q, r, s);
      }
      const kinds = i % 2 ? (['daisy', 'lavender'] as const) : (['poppy', 'fern'] as const);
      for (let x = a + 0.14; x < b; x += 0.3) {
        const kind = kinds[rng.chance(0.6) ? 0 : 1];
        const { radius, height } = PLANT_SIZE[kind];
        const scale = 0.3 / radius;
        const tall = rng.range(0.34, 0.5) / (height * scale);
        grow(d, rng, kind, x, y + 0.42, side * (z0 + deep / 2), scale, Math.min(1.5, tall));
      }
      const scale = rng.range(0.36, 0.46);
      d.plant('trailing', mid + rng.range(-0.3, 0.3), y + 0.44, side * (z0 + deep + 0.02), {
        angle: (side * Math.PI) / 2,
        scale,
        stretch: rng.range(0.55, 0.85),
        seed: rng.next(),
      });
    }
    // Vines climb at two opposite corners. The other ones stay open for the view.
    const corner = side * (frames.at(-1)! - 0.1);
    d.plant('bougainvillea', corner, wayAt(c, corner) - 0.2, side * (POST + 0.16), {
      angle: (side * Math.PI) / 2,
      scale: 0.5,
      stretch: 1.02,
      seed: rng.next(),
    });
    for (let x = -c.end + 0.8; x < c.end - 0.7; x += rng.range(0.7, 1.15)) {
      if (Math.sin(x * 1.1 + c.seed * 9 + side) < -0.1) continue;
      const scale = rng.range(0.32, 0.44);
      d.plant('trailing', x, wayAt(c, x) + lift(c, x) + RIDGE - 0.98, side * (EAVES + 0.03), {
        angle: (side * Math.PI) / 2,
        scale,
        stretch: rng.range(0.3, 0.62),
        seed: rng.next(),
      });
    }
  }
}
