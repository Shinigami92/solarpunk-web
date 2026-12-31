import type { Random } from '../../random.ts';
import { orb, slab } from '../../street/craft.ts';
import { face, TAU, type Profile } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';

/** Pools of any outline: their rims, their tiles, the water in them and how it falls. */

/** Height of a rim. It is as high as a seat, and low enough to step on it. */
export const RIM = 0.45;
export const LEVEL = 0.375;
/** Floor below the water. Whoever steps in only gets wet feet, and gets out again everywhere. */
const BED = 0.12;

/** Point of a closed outline with the direction that leads out of it. */
export interface Edge {
  x: number;
  z: number;
  nx: number;
  nz: number;
}
export type Ring = readonly Edge[];

/** Around a point, or something close to a circle if `shape` says so. */
export function circle(r: number, n: number, shape: (a: number) => number = () => 1): Ring {
  const at = (a: number): readonly [number, number] => {
    const q = r * shape(a);
    return [Math.cos(a) * q, Math.sin(a) * q];
  };
  return Array.from({ length: n }, (_, i) => {
    const a = (-i / n) * TAU;
    const [x, z] = at(a);
    const [ax, az] = at(a + 0.01);
    const [bx, bz] = at(a - 0.01);
    const l = Math.hypot(ax - bx, az - bz);
    return { x, z, nx: (az - bz) / l, nz: (bx - ax) / l };
  });
}

/** Rectangle with round corners. Its straight sides have a point every metre. */
export function rounded(hx: number, hz: number, r: number, bends = 6): Ring {
  const ring: Edge[] = [];
  for (const [k, [sx, sz]] of [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].entries()) {
    const from = Math.PI / 2 - (k * Math.PI) / 2;
    for (let i = 0; i <= bends; i++) {
      const a = from - (i / bends) * (Math.PI / 2);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      ring.push({ x: sx! * (hx - r) + c * r, z: sz! * (hz - r) + s * r, nx: c, nz: s });
    }
    const long = (k % 2 ? hx : hz) * 2 - r * 2;
    const last = ring.at(-1)!;
    const parts = Math.max(1, Math.round(long));
    for (let i = 1; i < parts; i++) {
      const go = (i / parts) * long;
      ring.push({ ...last, x: last.x + last.nz * go, z: last.z - last.nx * go });
    }
  }
  return ring;
}

/** Moves a cross-section once around an outline. All its edges stay sharp. */
export function around(d: Draft, ring: Ring, profile: Profile): void {
  const n = ring.length;
  const run = [0];
  for (let i = 0; i < n; i++) {
    const [a, b] = [ring[i]!, ring[(i + 1) % n]!];
    run.push(run[i]! + Math.hypot(b.x - a.x, b.z - a.z));
  }
  let from = 0;
  for (let k = 0; k < profile.length - 1; k++) {
    const [a, b] = [profile[k]!, profile[k + 1]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const start = from;
    d.grid(n, 1, true, (i, j, p) => {
      const e = ring[i % n]!;
      const [o, y] = j ? b : a;
      p[0] = e.x + e.nx * o;
      p[1] = y;
      p[2] = e.z + e.nz * o;
      p[3] = run[i]!;
      p[4] = start + j * long;
    });
    from += long;
  }
}

/** Rows of glazed tiles around the outside of an outline. */
export function tileBand(
  d: Draft,
  ring: Ring,
  out: number,
  [low, high]: readonly [number, number],
  size: number,
  glaze: (column: number, row: number) => Vec3 | undefined,
): void {
  const n = ring.length;
  const spots = ring.map((e) => ({ ...e, x: e.x + e.nx * out, z: e.z + e.nz * out }));
  const run = [0];
  for (let i = 0; i < n; i++) {
    const [a, b] = [spots[i]!, spots[(i + 1) % n]!];
    run.push(run[i]! + Math.hypot(b.x - a.x, b.z - a.z));
  }
  const total = run[n]!;
  // An even number, so that a pattern of two colours closes.
  const columns = Math.round(total / size / 4) * 4;
  const rows = Math.round((high - low) / size);
  const [w, h] = [total / columns, (high - low) / rows];
  const at = (s: number): Edge => {
    const q = ((s % total) + total) % total;
    let k = 0;
    while (k < n - 1 && run[k + 1]! < q) k++;
    const [a, b] = [spots[k]!, spots[(k + 1) % n]!];
    const t = (q - run[k]!) / (run[k + 1]! - run[k]! || 1);
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      nx: a.nx + (b.nx - a.nx) * t,
      nz: a.nz + (b.nz - a.nz) * t,
    };
  };
  const gap = size * 0.035;
  for (let i = 0; i < columns; i++) {
    const [a, b] = [at(i * w + gap), at((i + 1) * w - gap)];
    for (let j = 0; j < rows; j++) {
      const tint = glaze(i, j);
      if (!tint) continue;
      d.use('ceramic', tint, 0.05, 0.3);
      const [y0, y1] = [low + j * h + gap, low + (j + 1) * h - gap];
      const o = 0.004;
      d.quad(
        [a.x + a.nx * o, y0, a.z + a.nz * o],
        [b.x + b.nx * o, y0, b.z + b.nz * o],
        [b.x + b.nx * o, y1, b.z + b.nz * o],
        [a.x + a.nx * o, y1, a.z + a.nz * o],
        0.5,
        1.5,
      );
    }
  }
}

export interface Water {
  tint?: Vec3;
  /** Radius of the pool that the material draws, with a ring of springs at half of it. */
  r: number;
  /** Middle of this pool. */
  x?: number;
  z?: number;
  rows?: number;
}

/** The surface of a pool, which hides what lies below it. */
export function water(
  d: Draft,
  ring: Ring,
  inset: number,
  y: number,
  { tint = [1, 1, 1], r, x = 0, z = 0, rows = 3 }: Water,
): void {
  const n = ring.length;
  d.use('window', tint, 0, 8 + r, 0.5);
  d.grid(n, rows, true, (i, j, p) => {
    const e = ring[i % n]!;
    const t = 1 - j / rows;
    p[0] = (e.x - e.nx * inset) * t;
    p[1] = y;
    p[2] = (e.z - e.nz * inset) * t;
    p[3] = p[0] - x;
    p[4] = p[2] - z;
  });
}

type Boxes = NonNullable<Piece['more']>[number][];

/** What a round pool is made of, for the feet of the player: a rim to walk on, and its bed. */
export function roundPool(r: number, wide: number, top = RIM): Boxes {
  const parts = 12;
  const half = Math.tan(Math.PI / parts) * r;
  return [
    ...Array.from({ length: parts }, (_, k) => {
      const a = (k / parts) * TAU;
      const q = r - wide / 2;
      return {
        x: Math.cos(a) * q,
        z: Math.sin(a) * q,
        turn: a,
        hx: wide / 2,
        hz: half - 0.02,
        top,
        walkable: true,
      };
    }),
    ...[0, 1].map((k) => ({
      x: 0,
      z: 0,
      turn: (k * Math.PI) / 4,
      hx: r * 0.9 - wide,
      hz: r * 0.9 - wide,
      top: BED,
      walkable: true,
    })),
  ];
}

/** The same for a rectangle. */
export function squarePool(hx: number, hz: number, wide: number, top = RIM): Boxes {
  const w = wide / 2;
  return [
    { x: hx - w, z: 0, hx: w, hz, top, walkable: true },
    { x: w - hx, z: 0, hx: w, hz, top, walkable: true },
    { x: 0, z: hz - w, hx: hx - wide, hz: w, top, walkable: true },
    { x: 0, z: w - hz, hx: hx - wide, hz: w, top, walkable: true },
    { x: 0, z: 0, hx: hx - wide, hz: hz - wide, top: BED, walkable: true },
  ];
}

const PALE: Vec3 = [0.86, 0.95, 0.95];

/**
 * Water that runs over an edge, as many strands beside each other. They start at `from`, bend over
 * and end on the water below. It falls along x, and `half` is half the width of the edge.
 */
export function overflow(
  d: Draft,
  rng: Random,
  [x, y, z]: Vec3,
  half: number,
  low: number,
  { reach = 0.1, strands = Math.round(half * 34) } = {},
): void {
  const pitch = (half * 2) / strands;
  for (let k = 0; k < strands; k++) {
    const b = z - half + pitch * (k + 0.5) + rng.range(-0.3, 0.3) * pitch;
    const long = rng.range(0.85, 1);
    const out = reach * rng.range(0.75, 1.15);
    const light = rng.next();
    const drop = y - low;
    const wide = pitch * rng.range(0.32, 0.62);
    const sway = rng.range(-0.012, 0.012);
    const at = [0, 0.12, 0.3, 0.62, 1];
    const bright = 0.75 + 0.25 * light;
    // The material lets it run down, see `fcFall`. Two strands never look the same.
    d.use('window', [1, 1, 1], 0, 60 + light, 0.5);
    for (const way of [1, -1])
      d.grid(
        1,
        at.length - 1,
        false,
        (i, j, p) => {
          const t = at[j]!;
          const across = wide * (1 - 0.35 * t) * (i * 2 - 1) * way;
          p[0] = x + (j === 0 ? -0.05 : out * Math.sqrt(t));
          p[1] = y + 0.004 - (j === 0 ? 0 : drop * t ** 1.35 * long + 0.004 * (k % 2));
          p[2] = b + sway * t + across;
          p[3] = k * pitch + across;
          p[4] = drop * t;
        },
        () => [bright, bright, bright],
      );
  }
}

/** White water where a strand meets the pool: bubbles, and rings that run away from them. */
export function foam(
  d: Draft,
  rng: Random,
  y: number,
  spots: number,
  at: (t: number) => readonly [x: number, z: number],
  size = 0.05,
): void {
  for (let k = 0; k < spots; k++) {
    const [x, z] = at((k + rng.range(0.2, 0.8)) / spots);
    const tone = rng.range(0.82, 1);
    d.use('ceramic', [PALE[0] * tone, PALE[1] * tone, PALE[2] * tone], 0, 0.3);
    orb(
      d,
      x + rng.range(-0.8, 0.8) * size,
      y,
      z + rng.range(-0.5, 0.5) * size,
      size * rng.range(0.35, 0.95),
      { tall: 0.42, sides: 6, rows: 3 },
    );
  }
}

/** Ring on the water, one flat band with a soft edge. */
export function ripple(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  tint: Vec3 = [0.5, 0.74, 0.76],
): void {
  const n = 20;
  d.use('ceramic', tint, 0, 0.3);
  d.grid(n, 1, true, (i, j, p) => {
    const a = (-(i % n) / n) * TAU;
    const q = r - j * 0.007;
    p[0] = x + Math.cos(a) * q;
    p[1] = y + 0.002;
    p[2] = z + Math.sin(a) * q;
    p[3] = 0.55;
    p[4] = 1.5;
  });
}

/** Broad steps of stone in front of a rim, so that children get up as well. */
export function step(d: Draft, x: number, z: number, hx: number, hz: number, tint: Vec3): void {
  d.use('limestone', tint, 0.1, 0.3);
  slab(d, x, 0, z, hx, 0.215, hz, 0, { bevel: 0.02 });
}

/** Flower heads or slices that swim on the water. */
export function floating(
  d: Draft,
  rng: Random,
  y: number,
  count: number,
  at: () => readonly [x: number, z: number],
  r: number,
  petal: Vec3,
  heart: Vec3,
): void {
  for (let k = 0; k < count; k++) {
    const [x, z] = at();
    const size = r * rng.range(0.8, 1.2);
    const turn = rng.range(0, TAU);
    const n = 9;
    d.use('plaster', petal, 0.05, 0.4);
    face(
      d,
      Array.from({ length: n * 2 }, (_, i): Vec3 => {
        const a = turn + (i / (n * 2)) * TAU;
        const q = size * (i % 2 ? 1 : 0.52);
        return [x + Math.cos(a) * q, y + 0.005, z + Math.sin(a) * q];
      }),
      0,
      1,
      0,
    );
    d.use('plaster', heart, 0.05, 0.4);
    orb(d, x, y + 0.006, z, size * 0.4, { tall: 0.6, sides: 6, rows: 3 });
  }
}
