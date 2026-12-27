import type { Lot } from '../plan/buildings.ts';
import { hash, Random } from '../random.ts';
import type { SurfaceBuilder, Vec3 } from '../surface.ts';
import { describeTower, type Palette } from './design.ts';
import { Draft } from './draft.ts';
import { bush, vine } from './foliage.ts';
import { distanceTo } from './shape.ts';
import { designVolumes, type Volume } from './volumes.ts';

export interface BridgeEnd {
  x: number;
  y: number;
  z: number;
  /** Index of the tower in the list of lots. */
  lot: number;
}

/** A green bridge between two terraces. The walkway rises a little towards the middle. */
export interface Skybridge {
  from: BridgeEnd;
  to: BridgeEnd;
  width: number;
  rise: number;
  seed: number;
}

const SLOPE = 0.145;
/** The walkway lies on top of the lips of both terraces. */
const STEP = 0.3;
const INSIDE = 0.9;
const MOST = 24;

export const bridgeLength = ({ from, to }: Skybridge): number =>
  Math.hypot(to.x - from.x, to.z - from.z);

/** Height of the walkway, for a share of the way from 0 to 1. */
export const bridgeHeight = ({ from, to, rise }: Skybridge, t: number): number =>
  from.y + (to.y - from.y) * t + rise * 4 * t * (1 - t);

interface Place {
  lot: number;
  x: number;
  y: number;
  z: number;
  distance: (x: number, z: number) => number;
  core: (x: number, z: number) => number;
}

/** Whether a point with some space around it is inside a volume. */
function hits(v: Volume, x: number, y0: number, y1: number, z: number, space: number): boolean {
  if (v.top < y0 || v.bottom > y1) return false;
  const dx = x - v.x;
  const dz = z - v.z;
  const c = Math.cos(v.angle);
  const s = Math.sin(v.angle);
  return (
    Math.abs(dx * c + dz * s) < v.depth / 2 + space &&
    Math.abs(-dx * s + dz * c) < v.width / 2 + space
  );
}

export function planSkybridges(lots: readonly Lot[]): Skybridge[] {
  const places: Place[] = [];
  const volumes = new Map<number, Volume[]>();
  lots.forEach((lot, index) => {
    if (lot.roof !== 'tower' || lot.floors === 0) return;
    const design = describeTower(lot);
    volumes.set(index, designVolumes(design, lot.x, lot.y, lot.z, lot.facing));
    const c = Math.cos(lot.facing);
    const s = Math.sin(lot.facing);
    const into =
      (shape: Parameters<typeof distanceTo>[0]) =>
      (x: number, z: number): number =>
        distanceTo(
          shape,
          (x - lot.x) * c + (z - lot.z) * s,
          -(x - lot.x) * s + (z - lot.z) * c,
        );
    for (const { y, outline, core } of design.terraces) {
      if (y < 30 || y > 120) continue;
      places.push({
        lot: index,
        x: lot.x + outline.x * c - outline.z * s,
        y: lot.y + y,
        z: lot.z + outline.x * s + outline.z * c,
        distance: into(outline),
        core: core ? into(core) : () => 99,
      });
    }
  });

  const found: { score: number; bridge: Skybridge; a: number; b: number }[] = [];
  places.forEach((a, i) => {
    places.forEach((b, j) => {
      if (j <= i || a.lot === b.lot) return;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const far = Math.hypot(dx, dz);
      if (far > 105 || Math.abs(b.y - a.y) > 8) return;
      const ux = dx / far;
      const uz = dz / far;
      const edge = (place: Place, way: number): number => {
        let t = 0;
        while (t < 24 && place.distance(place.x + ux * way * t, place.z + uz * way * t) < -INSIDE)
          t += 0.25;
        return t;
      };
      const ta = edge(a, 1);
      const tb = edge(b, -1);
      const length = far - ta - tb;
      if (length < 20 || length > 68) return;
      const drop = Math.abs(b.y - a.y);
      if (drop / length > SLOPE - 0.02) return;
      const from: BridgeEnd = { x: a.x + ux * ta, y: a.y + STEP, z: a.z + uz * ta, lot: a.lot };
      const to: BridgeEnd = { x: b.x - ux * tb, y: b.y + STEP, z: b.z - uz * tb, lot: b.lot };
      // There must be room to walk on at both ends.
      if (a.core(from.x - ux * 2.2, from.z - uz * 2.2) < 1.2) return;
      if (b.core(to.x + ux * 2.2, to.z + uz * 2.2) < 1.2) return;
      if (Math.hypot(a.x, a.z) < 30 || Math.hypot(b.x, b.z) < 30) return;
      const bridge: Skybridge = {
        from,
        to,
        width: 4.6 + (hash(i, j) % 100) / 100,
        rise: Math.min(1.3, (SLOPE * length - drop) / 4),
        seed: hash(i, j, 77),
      };
      for (let t = 0; t <= 1; t += 1.5 / length) {
        const x = from.x + (to.x - from.x) * t;
        const z = from.z + (to.z - from.z) * t;
        const y = bridgeHeight(bridge, t);
        if (Math.hypot(x, z) < 24) return;
        for (const [index, list] of volumes) {
          const lot = lots[index]!;
          if (Math.hypot(lot.x - x, lot.z - z) > 45) continue;
          const own = index === a.lot || index === b.lot;
          const near = own && (t * length < 4 || (1 - t) * length < 4);
          if (
            list.some((v) =>
              hits(v, x, y - (near ? 0.2 : own ? 0.7 : 3), y + 4.4, z, near ? 1.6 : own ? 2.6 : 4.2),
            )
          )
            return;
        }
      }
      const score = Math.abs(length - 34) * 0.6 + drop * 2 + Math.abs(a.y + b.y - 130) * 0.04;
      found.push({ score, bridge, a: i, b: j });
    });
  });
  found.sort((p, q) => p.score - q.score || p.a - q.a || p.b - q.b);

  const result: Skybridge[] = [];
  const used = new Set<number>();
  const perLot = new Map<number, number>();
  for (const { bridge, a, b } of found) {
    if (result.length >= MOST) break;
    const la = perLot.get(bridge.from.lot) ?? 0;
    const lb = perLot.get(bridge.to.lot) ?? 0;
    if (used.has(a) || used.has(b) || la > 1 || lb > 1) continue;
    if (result.some((other) => tooClose(bridge, other))) continue;
    result.push(bridge);
    used.add(a);
    used.add(b);
    perLot.set(bridge.from.lot, la + 1);
    perLot.set(bridge.to.lot, lb + 1);
  }
  return result;
}

/** Bridges must not touch each other. */
function tooClose(a: Skybridge, b: Skybridge): boolean {
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = a.from.x + (a.to.x - a.from.x) * t;
    const y = bridgeHeight(a, t);
    const z = a.from.z + (a.to.z - a.from.z) * t;
    for (let j = 0; j <= 12; j++) {
      const u = j / 12;
      if (
        Math.hypot(
          b.from.x + (b.to.x - b.from.x) * u - x,
          b.from.z + (b.to.z - b.from.z) * u - z,
        ) < 9 &&
        Math.abs(bridgeHeight(b, u) - y) < 10
      )
        return true;
    }
  }
  return false;
}

const LOOK: Palette = {
  shell: [1, 0.99, 0.96],
  accent: [0.95, 0.88, 0.76],
  glass: [1, 1, 1],
  light: [1, 0.72, 0.4],
};

export function buildSkybridge(out: SurfaceBuilder, bridge: Skybridge, lod: 0 | 1 | 2 | 3): void {
  const { from, to } = bridge;
  const length = bridgeLength(bridge);
  const d = new Draft(out, lod, from.x, 0, from.z, Math.atan2(to.z - from.z, to.x - from.x));
  const rng = new Random(bridge.seed);
  const rows = Math.max(2, Math.round(length / d.by(2.4, 4.5, 11, 24)));
  // The walkway is widest in the middle, like a leaf.
  const half = (t: number): number => bridge.width / 2 + 0.75 * Math.sin(t * Math.PI);
  const height = (t: number): number => bridgeHeight(bridge, t);

  // Hull: from the left rim under the walkway to the right rim
  const hull: readonly (readonly [number, number])[] = d.by(
    [
      [-0.94, 0.12],
      [-1.02, 0.05],
      [-0.96, -0.35],
      [-0.4, -0.95],
      [0.4, -0.95],
      [0.96, -0.35],
      [1.02, 0.05],
      [0.94, 0.12],
    ],
    [
      [-0.96, 0.12],
      [-1, -0.2],
      [-0.4, -0.95],
      [0.4, -0.95],
      [1, -0.2],
      [0.96, 0.12],
    ],
    [
      [-1, 0.1],
      [0, -1.1],
      [1, 0.1],
    ],
    [
      [-1, 0.1],
      [0, -1.1],
      [1, 0.1],
    ],
  );
  d.use('ceramic', LOOK.shell, 0.15, 0.5);
  d.grid(hull.length - 1, rows, false, (i, j, p) => {
    const t = j / rows;
    const [side, up] = hull[i]!;
    p[0] = t * length;
    p[1] = height(t) + up;
    p[2] = side * half(t);
    p[3] = i * 0.8;
    p[4] = p[0]!;
    p[5] = up < -0.5 ? 0.7 : 1;
  });
  const strip = (z0: number, z1: number, up: number): void =>
    d.grid(1, rows, false, (i, j, p) => {
      const t = j / rows;
      p[0] = t * length;
      p[1] = height(t) + up;
      p[2] = (i ? z0 : z1) * half(t);
      p[3] = p[2]!;
      p[4] = p[0]!;
    });
  d.use('timber', [1, 0.92, 0.8], 0.25, 0.4);
  strip(-0.7, 0.7, 0);
  d.use('planter', [0.95, 1.15, 0.7], 0.4, 0.3, 0.9);
  strip(-0.95, -0.7, 0.1);
  strip(0.7, 0.95, 0.1);
  if (lod < 2) {
    d.use('lightline', LOOK.light, 0, 0.8);
    for (const side of [-1, 1]) {
      const line: Vec3[] = [];
      for (let j = 0; j <= rows; j++) {
        const t = j / rows;
        line.push([t * length, height(t) - 0.12, side * (half(t) * 1.02 + 0.03)]);
      }
      d.tube(line, 0.06, 3);
    }
  }

  // Rings lean in turn and carry glass on one shoulder.
  const count = Math.max(2, Math.round(length / d.by(5.2, 5.2, 10, 20)));
  const steps = d.by(20, 12, 7, 5);
  const ring = (k: number, a: number): Vec3 => {
    const t = (k + 0.5) / count;
    const lean = Math.sin(a) * 1.1 * (k % 2 ? 1 : -1);
    const c = Math.cos(a);
    const n = Math.sin(a);
    return [
      t * length + lean,
      height(t) + 1.35 + n * 2.75,
      Math.sign(c) * Math.abs(c) ** 0.85 * (half(t) + 0.55),
    ];
  };
  for (let k = 0; k < count; k++) {
    const line: Vec3[] = [];
    for (let i = 0; i <= steps; i++) line.push(ring(k, (i / steps) * Math.PI * 2));
    d.use('ceramic', LOOK.shell, 0.12, 0.5);
    d.tube(line, d.by(0.13, 0.14, 0.2, 0.3), d.by(5, 3, 3, 3));
  }
  if (lod < 3)
    for (let k = 0; k + 1 < count; k++) {
      const shoulder = k % 2 ? 0.32 : 1.55;
      const across = d.by(5, 3, 1, 1);
      d.sheet(
        across,
        1,
        0.04,
        (i, j, p) => {
          const a = shoulder + (i / across) * 1.28;
          const v = ring(k, a);
          const w = ring(k + 1, a);
          p[0] = v[0] + (w[0] - v[0]) * j;
          p[1] = v[1] + (w[1] - v[1]) * j + 0.06;
          p[2] = v[2] + (w[2] - v[2]) * j;
          p[3] = i * 0.9;
          p[4] = j * 5;
        },
        () => d.use(k % 3 === 1 ? 'solar' : 'glass', [1, 1, 1], 0.05, 0.5),
        () => d.use(k % 3 === 1 ? 'solar' : 'glass', [1, 1, 1], 0.05, 0.5),
      );
    }

  const beds = Math.round(length / d.by(1.5, 2.6, 7, 14));
  for (const side of [-1, 1])
    for (let i = 0; i < beds; i++) {
      const t = (i + 0.5) / beds;
      if (t * length < 2 || (1 - t) * length < 2) continue;
      const z = side * half(t) * 0.86;
      const size = rng.range(0.38, 0.62) * d.by(1, 1.25, 1.9, 2.4);
      bush(d, rng, t * length, height(t) + 0.1, z, size * 1.25, size, size, 0.75);
      if (rng.chance(0.55))
        vine(
          d,
          rng,
          t * length,
          height(t) + 0.12,
          side * half(t) * 1.0,
          0,
          side,
          d.by(1.5, 2.4, 6, 12),
          rng.range(1.2, 3.6),
        );
    }
}

/** Flat steps that a walking person climbs without jumping. */
export function skybridgeVolumes(bridge: Skybridge): Volume[] {
  const { from, to, width } = bridge;
  const length = bridgeLength(bridge);
  const angle = Math.atan2(to.z - from.z, to.x - from.x);
  const count = Math.ceil(length / 1.7);
  const result: Volume[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const top = bridgeHeight(bridge, t);
    result.push({
      x: from.x + (to.x - from.x) * t,
      z: from.z + (to.z - from.z) * t,
      angle,
      width: width + 1.3 * Math.sin(t * Math.PI),
      depth: length / count + 0.02,
      bottom: top - 0.9,
      top,
      walkable: true,
    });
  }
  return result;
}
