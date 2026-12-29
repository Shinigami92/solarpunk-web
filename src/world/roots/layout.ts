import { clamp, fbm2, lerp, noise2, smoothstep } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import { FLOOR_LEVEL, LIFT_PLATE, ROOTS } from '../towers/hall.ts';
import { ROOT_LEVELS } from './levels.ts';
import { islandsOf, type RootLevel } from './riddle.ts';

/**
 * The root hall below the Solar Lily. All places are in the frame of the hall: the origin lies below
 * the middle of the lily, y = 0 is the lake, and x and z point the same way as in the city.
 */

export interface Spot {
  x: number;
  z: number;
}
export interface Round extends Spot {
  r: number;
}

const TAU = Math.PI * 2;

/** Height of the floor in the hall of the lily above the lake. */
export const TOP = 66;
export const rootOrigin = (ground: number): { x: number; y: number; z: number } => ({
  x: 0,
  y: ground + FLOOR_LEVEL - TOP,
  z: 0,
});

/** Radius of the lake, and the ring of the shore that can be walked. */
export const LAKE = 26;
export const SHORE = { inner: 26.4, outer: 33 } as const;

/** Islands: how far one can walk from their middle, and how high they lie. */
export const ISLAND = { r: 1.75, y: 0.56, bud: 0.36 } as const;
/** Half the width of a living root for the feet, and how high it arches in its middle. */
export const ROOT = { half: 0.5, arch: 0.8, rise: 3.5 } as const;
/** A root begins to rise this far from the middle of its islands. */
const LEDGE = 1.35;

/** The great roots of the lily come down at these angles, right below the ones in the city. */
export const PILLARS = ROOTS;
/** Middle of a great root at each height, from the ceiling to the wall behind the shore. */
export const pillarLine = (k: number): Vec3[] =>
  (
    [
      [5.6, 31, -0.42],
      [6.6, 27.5, -0.34],
      [9.6, 22.8, -0.22],
      [14.4, 17.9, -0.11],
      [20, 12.9, -0.03],
      [25.3, 8, 0],
      [29.2, 4, 0],
      [31.6, 1.2, 0],
      [33.8, -0.5, 0.02],
      [36.5, -1.4, 0.04],
    ] as const
  ).map(([r, y, turn]): Vec3 => {
    const a = PILLARS[k]! + turn;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
export const pillarRadius = (y: number): number =>
  1.15 + 0.75 * smoothstep(17, 30, y) + 0.75 * smoothstep(7, 0, y);

/** Between two of the great roots. */
export const LAND_ANGLE = LIFT_PLATE.angle + TAU / 6;
const polar = (a: number, r: number): Spot => ({ x: Math.cos(a) * r, z: Math.sin(a) * r });
/** Where the plate of the lift lands. */
export const LANDING = { ...polar(LAND_ANGLE, 30), r: 0.74 } as const;
/** The stone with the plan of the level, on the left of whoever arrives and looks at the lake. */
export const STONE = { ...polar(LAND_ANGLE - 0.13, 28.1), angle: LAND_ANGLE - 0.13, r: 0.62 };

/** Height of the shore. It is the same for the feet and for the picture. */
export function shoreAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const flat =
    r < LAKE
      ? lerp(-3, -0.16, smoothstep(LAKE - 7, LAKE, r))
      : r < SHORE.outer
        ? -0.16 + 0.95 * smoothstep(LAKE - 0.8, 29.4, r) + 0.3 * smoothstep(29, 34, r)
        : 1.09 + (r - SHORE.outer) * 0.12;
  const calm = Math.min(1, Math.hypot(x - LANDING.x, z - LANDING.z) / 2.2) ** 2;
  return (
    flat + fbm2(x * 0.42, z * 0.42, 611, 3) * 0.26 * calm * smoothstep(LAKE - 2, LAKE + 1.5, r)
  );
}

/** The outline of the cavern, from the end of the shore up to the middle of the ceiling. */
const OUTLINE: readonly (readonly [r: number, y: number])[] = [
  [34, 1.2],
  [35.8, 2.2],
  [37.6, 4.6],
  [38.8, 8.2],
  [38.4, 12.4],
  [36, 17],
  [31.4, 21.4],
  [24.6, 25],
  [15, 27.2],
  [6, 28],
  [0, 28.1],
];
export const spline = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 *
  (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
/** `t` runs from 0 at the shore to 1 in the middle of the ceiling. */
export function outline(t: number): readonly [r: number, y: number] {
  const at = clamp(t, 0, 1) * (OUTLINE.length - 1);
  const i = Math.min(OUTLINE.length - 2, Math.floor(at));
  const pick = (k: number): readonly [number, number] => OUTLINE[clamp(k, 0, OUTLINE.length - 1)]!;
  const [a, b, c, d] = [pick(i - 1), pick(i), pick(i + 1), pick(i + 2)];
  return [spline(a[0], b[0], c[0], d[0], at - i), spline(a[1], b[1], c[1], d[1], at - i)];
}

/** A place on the wall or the ceiling. The stone hangs in folds, as if it had flowed. */
export function wallAt(angle: number, t: number): Vec3 {
  const [r, y] = outline(t);
  const x = Math.cos(angle) * 6;
  const z = Math.sin(angle) * 6;
  const up = y * 0.13;
  const wide = noise2(x * 0.62 + up, z * 0.62 - up * 0.7, 21);
  const fold = 1 - Math.abs(noise2(x * 1.9 + up * 0.35, z * 1.9 + up * 0.3, 22)) * 2;
  const small = fbm2(x * 3.1 + y * 0.5, z * 3.1 - y * 0.42, 23, 3);
  const strong = smoothstep(0, 0.16, t) * smoothstep(1.02, 0.84, t);
  const inward = strong * (wide * 2.6 + fold * 1.5 + small * 1.3);
  // The folds become blunt teeth where the ceiling begins.
  const hang = strong * smoothstep(0.45, 0.8, t) * Math.max(0, fold + small * 0.6) * 1.6;
  const s = Math.max(0, 1 - inward / Math.max(12, r));
  return [
    Math.cos(angle) * r * s,
    y - inward * smoothstep(0.35, 0.9, t) * 0.4 - hang,
    Math.sin(angle) * r * s,
  ];
}

/** The way of the lift: straight down at first, then in a wide bend over the lake to the shore. */
const RIDE: readonly Vec3[] = (() => {
  const { angle, r } = LIFT_PLATE;
  const at = (turn: number, far: number, y: number): Vec3 => {
    const { x, z } = polar(angle + turn, far);
    return [x, y, z];
  };
  return [
    at(0, r, TOP + 6),
    at(0, r, TOP),
    at(0, r, TOP - 7),
    at(0.02, r + 0.1, TOP - 15),
    at(0.2, r + 0.7, TOP - 24),
    at(0.42, r + 2.2, TOP - 32),
    at(0.55, r + 4.2, 26.5),
    at(0.68, 13, 19.6),
    at(0.85, 19.5, 12.8),
    at(0.99, 26, 6.4),
    at(1.045, 29.6, 2.3),
    [LANDING.x, shoreAt(LANDING.x, LANDING.z) + 0.05, LANDING.z],
    [LANDING.x, shoreAt(LANDING.x, LANDING.z) - 1.2, LANDING.z],
  ];
})();
/** Places along the way with equal distances, and how long it is. */
const ride = (() => {
  const places: Vec3[] = [];
  const far: number[] = [0];
  for (let i = 1; i < RIDE.length - 2; i++)
    for (let k = 0; k < 40; k++) {
      const [a, b, c, d] = [RIDE[i - 1]!, RIDE[i]!, RIDE[i + 1]!, RIDE[i + 2]!];
      const at = (q: 0 | 1 | 2): number => spline(a[q], b[q], c[q], d[q], k / 40);
      places.push([at(0), at(1), at(2)]);
    }
  places.push(RIDE.at(-2)!);
  for (let i = 1; i < places.length; i++) {
    const [a, b] = [places[i - 1]!, places[i]!];
    far.push(far[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { places, far };
})();
export const RIDE_LENGTH = ride.far.at(-1)!;

/** Place of the lift after some metres, from the hall of the lily down to the shore. */
export function rideAt(metres: number): Vec3 {
  const { places, far } = ride;
  const m = clamp(metres, 0, RIDE_LENGTH);
  let low = 0;
  let high = far.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (far[middle]! <= m) low = middle;
    else high = middle;
  }
  const t = (m - far[low]!) / (far[high]! - far[low]! || 1);
  const [a, b] = [places[low]!, places[high]!];
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
/** Metres of the way at which the plate comes out of the ceiling. */
export const EMERGE = (() => {
  let m = 0;
  while (rideAt(m)[1] > 27) m += 0.25;
  return m;
})();

/** A way that can be walked: a root of the riddle, or a jetty to the shore. */
export interface Way {
  kind: 'root' | 'jetty';
  /** Number of the root in the level, or of the jetty. */
  index: number;
  /** Island at each end. A jetty ends at the shore, which is -1. */
  a: number;
  b: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  length: number;
  /** Height at the second end. */
  end: number;
}

const segmentGap = (p: Spot, a: Spot, b: Spot): number => {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
};

/** Two jetties lead from the shore to islands. They cross nothing and keep away from the pillars. */
export function jettiesOf(level: RootLevel): { island: number; x: number; z: number }[] {
  const islands = islandsOf(level);
  const jetties: { island: number; x: number; z: number; angle: number }[] = [];
  const off = (a: number, b: number): number =>
    Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const find = (wish: number, far: number): void => {
    let best: (typeof jetties)[number] | undefined;
    let least = Infinity;
    islands.forEach((from, island) => {
      if (jetties.some((other) => other.island === island)) return;
      for (let k = 0; k < 120; k++) {
        const angle = (k / 120) * TAU;
        if (PILLARS.some((pillar) => off(angle, pillar) < 0.3)) continue;
        if (off(angle, STONE.angle) < 0.09) continue;
        if (jetties.some((other) => off(angle, other.angle) < 0.9)) continue;
        const to = polar(angle, SHORE.inner + 0.9);
        const length = Math.hypot(to.x - from.x, to.z - from.z);
        const cost = length + off(angle, wish) * far;
        if (cost >= least || length > 22) continue;
        // Steep to the lake, so that nobody confuses it with the shore
        if (off(Math.atan2(to.z - from.z, to.x - from.x), angle) > 0.75) continue;
        if (islands.some((other, i) => i !== island && segmentGap(other, from, to) < 3.6)) continue;
        const clear = level.roots.every(({ a, b }) => {
          const [p, q] = [islands[a]!, islands[b]!];
          const mine = a === island || b === island;
          for (let i = mine ? 5 : 0; i <= 20; i++) {
            const t = i / 20;
            const spot = { x: lerp(from.x, to.x, t), z: lerp(from.z, to.z, t) };
            if (segmentGap(spot, p, q) < Math.min(2, 1.5 + t)) return false;
          }
          return true;
        });
        if (!clear) continue;
        least = cost;
        best = { island, ...to, angle };
      }
    });
    if (best) jetties.push(best);
  };
  find(LAND_ANGLE + 0.12, 9);
  find(LAND_ANGLE + Math.PI, 1.5);
  return jetties.map(({ island, x, z }) => ({ island, x, z }));
}

/** Everything that can be walked in a level, apart from the shore. */
export interface Ground {
  islands: Spot[];
  /** First the roots of the level in their order, then the jetties. */
  ways: Way[];
}

export function groundOf(level: RootLevel): Ground {
  const islands = islandsOf(level);
  const way = (
    kind: Way['kind'],
    index: number,
    a: number,
    b: number,
    to: Spot,
    end: number,
  ): Way => {
    const { x, z } = islands[a]!;
    const length = Math.hypot(to.x - x, to.z - z);
    return { kind, index, a, b, ax: x, az: z, bx: to.x, bz: to.z, length, end };
  };
  return {
    islands,
    ways: [
      ...level.roots.map(({ a, b }, i) => way('root', i, a, b, islands[b]!, ISLAND.y)),
      ...jettiesOf(level).map((to, i) =>
        way('jetty', i, to.island, -1, to, shoreAt(to.x, to.z) + 0.04),
      ),
    ],
  };
}

export const GROUNDS: readonly Ground[] = ROOT_LEVELS.map(groundOf);

/** Share of the way between the two ledges, from 0 to 1. The shader calculates the same. */
export const between = (s: number, length: number, jetty: boolean): number =>
  clamp((s - LEDGE) / (length - LEDGE * (jetty ? 1.4 : 2)), 0, 1);
/** Height of a way that nobody has lit, some metres from its first island. */
export function wayHeight({ length, end, kind }: Way, s: number): number {
  const u = between(s, length, kind === 'jetty');
  const arch = ROOT.arch * (kind === 'jetty' ? 0.7 : 1);
  return lerp(ISLAND.y, end, u) + arch * Math.sin(Math.PI * u) ** 1.2;
}
