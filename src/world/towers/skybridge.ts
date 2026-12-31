import type { Lot } from '../plan/buildings.ts';
import { hash, Random } from '../random.ts';
import type { SurfaceBuilder, Vec3 } from '../surface.ts';
import { describeTower, type Palette } from './design.ts';
import { hasDoor } from './skins.ts';
import { Draft } from './draft.ts';
import { bush, vine } from './foliage.ts';
import { lightTube } from './lights.ts';
import { distanceTo, locate, spot } from './shape.ts';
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

/** A side of a terrace that has a gap in its planting. */
interface Place {
  lot: number;
  terrace: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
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
  const at = spot();
  let terraces = 0;
  const volumes = new Map<number, Volume[]>();
  lots.forEach((lot, index) => {
    if (lot.roof !== 'tower' || lot.floors === 0) return;
    const design = describeTower(lot);
    volumes.set(index, designVolumes(design, lot.x, lot.y, lot.z, lot.facing));
    const c = Math.cos(lot.facing);
    const s = Math.sin(lot.facing);
    for (const { y, outline, core } of design.terraces) {
      if (y < 30 || y > 120 || !hasDoor(design, y)) continue;
      terraces++;
      for (const q of [0.5, 2.5, 4.5, 6.5]) {
        const { x, z, nx, nz } = locate(outline, q, -INSIDE, at);
        // There must be room to walk on.
        if (core && distanceTo(core, x - nx * 2.6, z - nz * 2.6) < 1.2) continue;
        places.push({
          lot: index,
          terrace: terraces,
          x: lot.x + x * c - z * s,
          y: lot.y + y,
          z: lot.z + x * s + z * c,
          nx: nx * c - nz * s,
          nz: nx * s + nz * c,
        });
      }
    }
  });

  const found: { score: number; bridge: Skybridge; a: number; b: number }[] = [];
  places.forEach((a, i) => {
    places.forEach((b, j) => {
      if (j <= i || a.lot === b.lot) return;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = Math.hypot(dx, dz);
      if (length < 20 || length > 69) return;
      const drop = Math.abs(b.y - a.y);
      if (drop / length > SLOPE - 0.015) return;
      const straight = Math.min(a.nx * dx + a.nz * dz, -b.nx * dx - b.nz * dz) / length;
      if (straight < 0.62) return;
      const from: BridgeEnd = { x: a.x, y: a.y + STEP, z: a.z, lot: a.lot };
      const to: BridgeEnd = { x: b.x, y: b.y + STEP, z: b.z, lot: b.lot };
      const bridge: Skybridge = {
        from,
        to,
        width: 4.4 + (hash(i, j) % 80) / 100,
        rise: Math.min(1.3, (SLOPE * length - drop) / 4),
        seed: hash(i, j, 77),
      };
      for (let t = 0; t <= 1; t += 1.5 / length) {
        const x = from.x + dx * t;
        const z = from.z + dz * t;
        const y = bridgeHeight(bridge, t);
        if (Math.hypot(x, z) < 31) return;
        for (const [index, list] of volumes) {
          const lot = lots[index]!;
          if (Math.hypot(lot.x - x, lot.z - z) > 45) continue;
          const own = index === a.lot || index === b.lot;
          const near = own && (t * length < 4 || (1 - t) * length < 4);
          const low = near ? 0.2 : own ? 0.7 : 3;
          const space = near ? 1.6 : own ? 2.6 : 4.2;
          if (list.some((v) => hits(v, x, y - low, y + 4.4, z, space))) return;
        }
      }
      const score =
        Math.abs(length - 34) * 0.5 +
        drop * 2 +
        (1 - straight) * 24 +
        Math.abs(a.y + b.y - 130) * 0.05;
      found.push({ score, bridge, a: a.terrace, b: b.terrace });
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
        Math.hypot(b.from.x + (b.to.x - b.from.x) * u - x, b.from.z + (b.to.z - b.from.z) * u - z) <
          9 &&
        Math.abs(bridgeHeight(b, u) - y) < 10
      )
        return true;
    }
  }
  return false;
}

const LOOK: Pick<Palette, 'shell' | 'accent' | 'light' | 'glow'> = {
  shell: [1, 0.99, 0.96],
  accent: [0.95, 0.88, 0.76],
  light: [1, 0.72, 0.4],
  glow: [1, 0.62, 0.28],
};

const halfWidth = ({ width }: Skybridge, t: number): number =>
  width / 2 + 0.75 * Math.sin(t * Math.PI);

/** Distance between two rings around the walkway. */
const RING_GAP = 5.2;
const ringCount = (length: number, gap: number): number => Math.max(2, Math.round(length / gap));

/** A point on a ring, along the bridge, up and across. It goes once around with `a`. */
function ringPoint(bridge: Skybridge, length: number, count: number, k: number, a: number): Vec3 {
  const t = (k + 0.5) / count;
  const c = Math.cos(a);
  const n = Math.sin(a);
  return [
    t * length + n * 1.1 * (k % 2 ? 1 : -1),
    bridgeHeight(bridge, t) + 1.35 + n * 2.75,
    Math.sign(c) * Math.abs(c) ** 0.85 * (halfWidth(bridge, t) + 0.55),
  ];
}

export function buildSkybridge(out: SurfaceBuilder, bridge: Skybridge, lod: 0 | 1 | 2 | 3): void {
  const { from, to } = bridge;
  const length = bridgeLength(bridge);
  const d = new Draft(out, lod, from.x, 0, from.z, Math.atan2(to.z - from.z, to.x - from.x));
  const rng = new Random(bridge.seed);
  const rows = Math.max(2, Math.round(length / d.by(2.4, 4.5, 11, 24)));
  // The walkway is widest in the middle, like a leaf.
  const half = (t: number): number => halfWidth(bridge, t);
  const height = (t: number): number => bridgeHeight(bridge, t);

  // Hull: from one rim under the walkway to the other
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
    p[2] = -side * half(t);
    p[3] = i * 0.8;
    p[4] = p[0]!;
    p[5] = up < -0.5 ? 0.7 : 1;
  });
  // Both ends of the hull are closed.
  for (const [j, way] of [
    [0, -1],
    [1, 1],
  ] as const) {
    const middle = d.vertex(j * length, height(j), 0, way, 0, 0, 0, 0, 0.8);
    for (const [side, up] of hull)
      d.vertex(j * length, height(j) + up, -side * half(j), way, 0, 0, side * half(j), up, 0.8);
    for (let i = 1; i < hull.length; i++)
      if (way > 0) out.triangle(middle, middle + i, middle + i + 1);
      else out.triangle(middle, middle + i + 1, middle + i);
  }
  // Lines across the walkway: side as a share of half the width, and height
  const strip = (line: readonly (readonly [number, number])[]): void =>
    d.grid(line.length - 1, rows, false, (i, j, p) => {
      const t = j / rows;
      const [side, up] = line[i]!;
      p[0] = t * length;
      p[1] = height(t) + up;
      p[2] = side * half(t);
      p[3] = p[2]! + up;
      p[4] = p[0]!;
    });
  const both = (line: readonly (readonly [number, number])[]): void => {
    strip(line);
    strip(line.map(([side, up]) => [-side, up] as const).toReversed());
  };
  d.use('timber', [1, 0.92, 0.8], 0.25, 0.4);
  strip([
    [-0.74, 0],
    [0.74, 0],
  ]);
  if (lod < 2) {
    // A curb holds the soil of the beds.
    d.use('ceramic', LOOK.accent, 0.2, 0.5);
    both([
      [0.72, -0.02],
      [0.725, 0.1],
      [0.76, 0.12],
    ]);
  }
  d.use('planter', [1.15, 1.3, 0.75], 0.4, 0.3, 0.9);
  both(
    lod < 2
      ? [
          [0.75, 0.1],
          [0.88, 0.3],
          [0.99, 0.08],
        ]
      : [
          [0.7, 0.1],
          [0.98, 0.1],
        ],
  );
  if (lod < 2) {
    const thin = lightTube(d, LOOK.light, 0.8);
    for (const side of [-1, 1]) {
      const line: Vec3[] = [];
      for (let j = 0; j <= rows; j++) {
        const t = j / rows;
        line.push([t * length, height(t) - 0.12, side * (half(t) * 1.02 + 0.03)]);
      }
      d.tube(line, thin, 3);
    }
  }

  // Rings lean in turn and carry glass on one shoulder.
  const count = ringCount(length, d.by(RING_GAP, RING_GAP, 10, 20));
  const steps = d.by(20, 12, 8, 6);
  const ring = (k: number, a: number): Vec3 => ringPoint(bridge, length, count, k, a);
  for (let k = 0; k < count; k++) {
    const line: Vec3[] = [];
    for (let i = 0; i <= steps; i++) line.push(ring(k, (i / steps) * Math.PI * 2));
    d.use('ceramic', LOOK.shell, 0.12, 0.5);
    d.tube(line, d.by(0.13, 0.14, 0.2, 0.3), d.by(5, 3, 3, 3));
  }
  const pane = (name: 'ceramic' | 'glass' | 'solar'): void => {
    d.use(name, [1, 1, 1], 0.05, 0.5);
  };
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
          // Only climbing plants reach this height in the greenhouse surface.
          p[3] = (k + j) * 5;
          p[4] = 5.5 + i * 0.9;
        },
        // Seen from the walkway, the solar shells are pale like the rings.
        () => pane(k % 3 === 1 ? 'ceramic' : 'glass'),
        () => pane(k % 3 === 1 ? 'solar' : 'glass'),
      );
    }

  const beds = Math.round(length / d.by(1.35, 2.4, 7, 14));
  for (const side of [-1, 1])
    for (let i = 0; i < beds; i++) {
      const t = (i + 0.5) / beds;
      if (t * length < 2 || (1 - t) * length < 2) continue;
      const z = side * half(t) * 0.87;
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

/** The rings around a bridge, as short posts one above the other. */
export function skybridgeRings(bridge: Skybridge): Volume[] {
  const { from, to } = bridge;
  const length = bridgeLength(bridge);
  const angle = Math.atan2(to.z - from.z, to.x - from.x);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const count = ringCount(length, RING_GAP);
  const result: Volume[] = [];
  const steps = 5;
  for (let k = 0; k < count; k++)
    for (const side of [0, Math.PI])
      for (let i = 0; i < steps; i++) {
        // From the walkway to above the head of a player
        const at = (share: number): Vec3 => {
          const a = -0.56 + share * 1.0;
          return ringPoint(bridge, length, count, k, side ? Math.PI - a : a);
        };
        const low = at(i / steps);
        const high = at((i + 1) / steps);
        const along = (low[0] + high[0]) / 2;
        const across = (low[2] + high[2]) / 2;
        result.push({
          x: from.x + along * cos - across * sin,
          z: from.z + along * sin + across * cos,
          angle,
          depth: 0.24 + Math.abs(high[0] - low[0]),
          width: 0.24 + Math.abs(high[2] - low[2]),
          bottom: low[1],
          top: high[1],
          walkable: false,
        });
      }
  return result;
}
