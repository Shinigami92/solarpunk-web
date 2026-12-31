import type { Crossing } from '../plan/crossings.ts';
import { lerp, type Random } from '../random.ts';
import { brass, glow, shell, warmLine } from '../street/kinds.ts';
import { ball, bulb, lathe, pole } from '../street/shapes.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { type Cut, drawDoorsteps, fine, loft, mirror, steps } from './craft.ts';
import { moonRadius, RING, share, wayAt } from './shape.ts';

const STONE: Vec3 = [1.02, 1, 0.96];
/** Height and half the thickness of the parapet. */
const HIGH = 0.72;
const WALL = 0.13;
/** Around the opening. Wall and ceiling have the same corners, so that no gap opens between them. */
const STONES = 23;

/** A steep bridge of stone. Its arch and the picture in the water make a full moon. */
export function buildMoon(d: Draft, rng: Random, c: Crossing): void {
  const half = c.width / 2;
  const out = half + 2 * WALL;
  const level = (x: number): number => wayAt(c, x);
  stairs(d, c, half);
  const xs = steps(c.start, c.end, d.by(28, 14, 7, 4));

  for (const side of [1, -1] as const) {
    const turn = (cuts: readonly Cut[]): readonly Cut[] => (side > 0 ? cuts : mirror(cuts));
    wall(d, c, side, out);
    // The parapet: glazed pieces on both sides below a soft white rail.
    const high = (x: number): number => HIGH + 0.1 * Math.cos(share(c, x) * Math.PI * 2);
    d.use('mosaic', [0.62, 0.92, 1.12], 0.1, c.seed);
    loft(
      d,
      xs,
      (x) =>
        turn([
          [half, -0.12],
          [half, high(x) - 0.1],
        ]),
      level,
    );
    loft(
      d,
      xs,
      (x) =>
        turn([
          [out, high(x) - 0.1],
          [out, 0.06],
        ]),
      level,
    );
    shell(d, c.seed);
    const m = (half + out) / 2;
    const w = WALL + 0.06;
    loft(
      d,
      xs,
      (x) => {
        const h = high(x);
        return turn(
          d.lod > 1
            ? [
                [m - w, h - 0.1],
                [m, h + 0.06],
                [m + w, h - 0.1],
              ]
            : [
                [m - WALL, h - 0.12],
                [m - w, h - 0.08],
                [m - w * 0.85, h],
                [m - w * 0.4, h + 0.05],
                [m + w * 0.4, h + 0.05],
                [m + w * 0.85, h],
                [m + w, h - 0.08],
                [m + WALL, h - 0.12],
              ],
        );
      },
      level,
    );
    // A band of stone on the outside marks the walkway.
    loft(
      d,
      xs,
      () =>
        turn([
          [out, 0.09],
          [out + 0.05, 0.05],
          [out + 0.05, -0.05],
          [out, -0.09],
        ]),
      level,
    );
    fine(d, () => {
      warmLine(d);
      loft(
        d,
        xs,
        () =>
          turn([
            [out + 0.03, -0.075],
            [out + 0.005, -0.1],
          ]),
        level,
      );
    });
    ends(d, c, side * m, high(c.end));
  }
  barrel(d, c, out);
  drawDoorsteps(d, c, [0.62, 0.92, 1.12]);
  ring(d, c);
  if (d.lod > 1 || !d.out.plants) return;
  // A rose climbs over the ring, and shoots hang from the rail.
  for (const side of [1, -1]) {
    for (let k = 0; k < 10; k++) {
      const a = lerp(-0.5, 1.3, Math.floor(k / 2) / 4 + rng.range(-0.04, 0.04)) * side;
      const scale = rng.range(0.34, 0.46);
      const front = k % 2 ? 1 : -1;
      d.plant(
        'trailing',
        front * 0.12,
        level(0) + RING.up + Math.cos(a) * (RING.radius + 0.1),
        Math.sin(a) * (RING.radius + 0.12),
        {
          angle: front > 0 ? 0 : Math.PI,
          scale,
          // Shorter in the middle, where people walk through
          stretch: lerp(0.3, 0.75, Math.min(1, Math.abs(a))) * rng.range(0.85, 1.15),
          seed: rng.next(),
        },
      );
    }
    for (let x = c.start + 1.2; x < c.end - 1; x += rng.range(0.8, 1.6)) {
      if (rng.chance(0.4)) continue;
      const scale = rng.range(0.24, 0.34);
      d.plant('trailing', x, level(x) + HIGH - 0.02, side * (out - 0.04), {
        angle: (side * Math.PI) / 2,
        scale,
        stretch: rng.range(0.35, 0.75),
        seed: rng.next(),
      });
    }
  }
}

/** Low steps with rounded edges, one stone after the other. */
function stairs(d: Draft, c: Crossing, half: number): void {
  if (d.lod > 1) {
    d.use('paving', STONE, 0.2, c.seed);
    const xs = steps(c.start, c.end, d.by(10, 10, 8, 4));
    return loft(
      d,
      xs,
      () => [
        [-half, 0],
        [half, 0],
      ],
      (x) => wayAt(c, x),
    );
  }
  const count = d.by(30, 14, 8, 4);
  const xs = steps(c.start, c.end, count);
  d.use('paving', STONE, 0.2, c.seed);
  for (let i = 0; i < count; i++) {
    const [a, b] = [xs[i]!, xs[i + 1]!];
    const y = (wayAt(c, a) + wayAt(c, b)) / 2;
    const next = i + 1 < count ? (wayAt(c, b) + wayAt(c, xs[i + 2]!)) / 2 : c.to;
    d.use('paving', i % 2 ? STONE : [0.95, 0.92, 0.87], 0.2, (i * 0.37) % 1);
    d.quad([a, y, half], [b, y, half], [b, y, -half], [a, y, -half], i * 0.7);
    // The front of the higher one of both steps
    d.use('limestone', STONE, 0.15, 0.4);
    if (next > y) d.quad([b, y, -half], [b, y, half], [b, next, half], [b, next, -half]);
    else d.quad([b, next, half], [b, next, -half], [b, y, -half], [b, y, half]);
  }
}

/** Stone between the arch and the walkway, with a ring of long stones around the opening. */
function wall(d: Draft, c: Crossing, side: 1 | -1, out: number): void {
  const r = moonRadius(c);
  const n = d.by(STONES, 14, 8, 5);
  const z = side * out;
  // Columns of the wall run from the opening to the walkway.
  const flat = (from: number, to: number, count: number, low: (x: number) => number): void => {
    d.use('limestone', [1.06, 1.02, 0.95], 0.2, c.seed);
    d.grid(count, 1, false, (i, j, p) => {
      const x = lerp(from, to, i / count) * side;
      p[0] = x;
      p[1] = j ? wayAt(c, x) : low(x);
      p[2] = z;
      p[3] = x;
      p[4] = p[1];
    });
  };
  const arch = (x: number): number => Math.sqrt(Math.max(0, r * r - x * x));
  // Even steps around the circle keep the edge round.
  d.use('limestone', [1.06, 1.02, 0.95], 0.2, c.seed);
  d.grid(n, 1, false, (i, j, p) => {
    const x = -Math.cos((i / n) * Math.PI) * r * side;
    p[0] = x;
    p[1] = j ? wayAt(c, x) : arch(x);
    p[2] = z;
    p[3] = x;
    p[4] = p[1];
  });
  flat(-c.end, -r, 2, () => -0.6);
  flat(r, c.end, 2, () => -0.6);
  if (d.lod > 2) return;
  // Long stones around the opening, light and dark in turn
  const stones = d.by(STONES, STONES, 11, 5);
  const wide = 0.34;
  for (let k = 0; k < stones; k++) {
    const key = k === stones >> 1;
    d.use('limestone', k % 2 ? [1.25, 1.2, 1.1] : [0.86, 0.76, 0.64], 0.12, (k * 0.31) % 1);
    const [a, b] = [k / stones, (k + 1) / stones];
    const deep = 0.045 + (key ? 0.05 : 0);
    const at = (t: number, s: number, o: number): Vec3 => {
      const angle = Math.PI * (1 - t);
      const x = Math.cos(angle) * s;
      const y = Math.sin(angle) * s;
      return [x, Math.min(y, wayAt(c, x) - 0.02), z + side * o];
    };
    const [p, q, u, v] = [
      at(a, r, deep),
      at(b, r, deep),
      at(b, r + wide, deep),
      at(a, r + wide, deep),
    ];
    if (side < 0) d.quad(p, v, u, q);
    else d.quad(p, q, u, v);
    if (d.lod > 0) continue;
    // Their lower and upper edges
    const [p0, q0, u0, v0] = [at(a, r, 0), at(b, r, 0), at(b, r + wide, 0), at(a, r + wide, 0)];
    if (side < 0) {
      d.quad(p0, p, q, q0);
      d.quad(v, v0, u0, u);
    } else {
      d.quad(p, p0, q0, q);
      d.quad(v0, v, u, u0);
    }
  }
}

/** The round ceiling above the water. */
function barrel(d: Draft, c: Crossing, out: number): void {
  const r = moonRadius(c);
  const n = d.by(STONES, 12, 8, 5);
  d.use('limestone', [1.02, 0.98, 0.92], 0.35, c.seed, 0.72);
  d.grid(1, n + 1, false, (i, j, p) => {
    // It goes on below the water.
    const a = Math.PI * Math.min(1, j / n);
    p[0] = Math.cos(a) * r;
    p[1] = j > n ? -0.7 : Math.sin(a) * r;
    p[2] = i ? out : -out;
    p[3] = i * out * 2;
    p[4] = (j / n) * Math.PI * r;
  });
  d.quad([r, -0.7, -out], [r, -0.7, out], [r, 0, out], [r, 0, -out]);
}

/** Round posts with a lamp where the parapet ends. */
function ends(d: Draft, c: Crossing, z: number, high: number): void {
  const n = d.by(12, 6, 4, 3);
  for (const x of [c.start + 0.12, c.end - 0.12]) {
    const y = wayAt(c, x);
    shell(d);
    lathe(
      d,
      x,
      z,
      d.lod > 1
        ? [
            [0.24, y - 0.3],
            [0.2, y + high + 0.1],
            [0, y + high + 0.2],
          ]
        : [
            [0.27, y - 0.3],
            [0.27, y + 0.08],
            [0.2, y + 0.16],
            [0.185, y + high * 0.75],
            [0.26, y + high],
            [0.27, y + high + 0.06],
            [0.2, y + high + 0.12],
            [0.05, y + high + 0.14],
          ],
      n,
      { plain: true },
    );
    if (d.lod > 1) continue;
    brass(d);
    lathe(
      d,
      x,
      z,
      [
        [0.1, y + high + 0.13],
        [0.11, y + high + 0.17],
        [0.07, y + high + 0.19],
      ],
      n,
    );
    glow(d);
    if (d.lod === 0) ball(d, x, y + high + 0.31, z, 0.14, 10);
    else bulb(d, x, y + high + 0.31, z, 0.14);
  }
}

/** The ring to walk through at the highest point. */
function ring(d: Draft, c: Crossing): void {
  const y = wayAt(c, 0) + RING.up;
  const n = d.by(36, 18, 10, 6);
  const sides = d.by(10, 6, 4, 3);
  // It starts and ends inside of the walkway.
  const open = Math.acos(-Math.min(1, (RING.up + 0.1) / RING.radius));
  const points = steps(-open, open, n).map((a): Vec3 => [
    0,
    y + Math.cos(a) * RING.radius,
    Math.sin(a) * RING.radius,
  ]);
  shell(d);
  pole(d, points, RING.thick, sides);
  if (d.lod > 1) return;
  warmLine(d);
  const inner = RING.radius - RING.thick + 0.004;
  d.grid(n, 1, false, (i, j, p) => {
    const a = lerp(-open, open, i / n);
    p[0] = j ? -0.022 : 0.022;
    p[1] = y + Math.cos(a) * inner;
    p[2] = Math.sin(a) * inner;
    p[3] = a;
    p[4] = j;
  });
}
