import type { Lot } from '../plan/buildings.ts';
import { DISTRICTS, START, type District, type DistrictId } from '../plan/layout.ts';
import type { CityPlan, PlannedStreet } from '../plan/plan.ts';
import { SpatialHash } from '../plan/raster.ts';
import { CLEARINGS, districtAt } from '../plan/streets.ts';
import { fbm2, hash, Random } from '../random.ts';
import { planStations } from '../life/stations.ts';
import { footprint, ROUND, type KindName } from './kinds.ts';
import type { Furniture } from './furniture.ts';

const SEED = 88211;
export type Ground = Omit<CityPlan, 'furniture'>;

interface Segment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** Distance to the middle of the street that stays free. */
  clear: number;
}

/** Half the width of the way that stays free in the middle of a street. */
export const CLEAR: Record<PlannedStreet['kind'], number> = {
  avenue: 3.7,
  promenade: 1.8,
  street: 1.8,
  lane: 0.95,
};
const LOT_CELL = 24;
/** Free space around hearts, doors and controls. */
const HEART = 2.55;
const DOOR = 3.05;
const CONTROL = 3.05;
/** Beside the avenue that crosses a square, its paving and the pieces on it start here. */
const AISLE = 4.6;

interface Post {
  x: number;
  z: number;
  radius: number;
}

function toSegment(x: number, z: number, s: Segment): number {
  const dx = s.bx - s.ax;
  const dz = s.bz - s.az;
  const t = Math.min(
    1,
    Math.max(0, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)),
  );
  return Math.hypot(x - s.ax - dx * t, z - s.az - dz * t);
}

/** Tram stops, where the player calls a tram. */
export const STOPS = DISTRICTS.map(({ x, z, square }) => ({ x: x + square * 0.6, z: z + 4 }));

/** Knows what the city needs for itself and hands out the rest. */
class FreeGround {
  readonly items: Furniture[] = [];
  readonly plan: Ground;
  private readonly segments = new SpatialHash<Segment>(16);
  /** Every lot is in all cells that it touches, so one cell answers a question. */
  private readonly lots = new SpatialHash<Lot>(LOT_CELL);
  /** Everything round that keeps a distance: hearts, doors, lamps and controls. */
  private readonly posts = new SpatialHash<Post>(16);
  private readonly taken = new SpatialHash<{ x: number; z: number; r: number }>(16);

  constructor(plan: Ground) {
    this.plan = plan;
    for (const { line, kind, bridge, closed, width } of plan.streets) {
      const { x, z } = line;
      for (let i = 1; i < x.length; i++) {
        const carried = bridge[i - 1] || bridge[i];
        const clear = carried ? width / 2 + 0.3 : CLEAR[kind];
        const s = { ax: x[i - 1]!, az: z[i - 1]!, bx: x[i]!, bz: z[i]!, clear };
        this.segments.add((s.ax + s.bx) / 2, (s.az + s.bz) / 2, s);
      }
      if (closed) continue;
      // Hearts may stand at every third point of a street, on both sides.
      for (let i = 3; i < x.length - 3; i += 3) {
        // None of them stands close to an open place.
        const open = CLEARINGS.some(
          (c) =>
            Math.abs(c.x - x[i]!) < 60 && Math.hypot(c.x - x[i]!, c.z - z[i]!) <= c.radius + 12,
        );
        if (bridge[i] || open) continue;
        const dx = x[i + 1]! - x[i - 1]!;
        const dz = z[i + 1]! - z[i - 1]!;
        const l = Math.hypot(dx, dz) || 1;
        const offset = width / 2 + 1.3;
        for (const side of [-offset, offset])
          this.keep(x[i]! - (dz / l) * side, z[i]! + (dx / l) * side, HEART);
      }
    }
    for (const lot of plan.lots) {
      const c = Math.cos(lot.facing);
      const s = Math.sin(lot.facing);
      const margin = lot.floors > 0 ? 3.6 : 0.2;
      const [a, b] = [lot.depth / 2 + margin, lot.width / 2 + margin];
      const [hx, hz] = [Math.abs(a * c) + Math.abs(b * s), Math.abs(a * s) + Math.abs(b * c)];
      const cell = (v: number): number => Math.floor(v / LOT_CELL);
      for (let ix = cell(lot.x - hx); ix <= cell(lot.x + hx); ix++)
        for (let iz = cell(lot.z - hz); iz <= cell(lot.z + hz); iz++)
          this.lots.add((ix + 0.5) * LOT_CELL, (iz + 0.5) * LOT_CELL, lot);
      if (lot.floors === 0) continue;
      const front = lot.depth / 2;
      this.keep(lot.x + c * front, lot.z + s * front, DOOR);
      // The lift of a tower starts a step in front of its door.
      if (lot.roof === 'tower')
        this.keep(lot.x + c * (front + 1.15), lot.z + s * (front + 1.15), DOOR);
    }
    for (const lamp of plan.lamps) this.keep(lamp.x, lamp.z, 0.45);
    for (const stop of STOPS) this.keep(stop.x, stop.z, CONTROL);
    // Platforms take the whole pavement beside the tracks.
    for (const { x, z, angle } of planStations(plan)) {
      for (let b = -16; b <= 16; b += 2) {
        this.keep(x - b * Math.sin(angle), z + b * Math.cos(angle), 2.3);
      }
    }
    // The first heart and the first seed lie on the way from the start.
    const fx = -Math.sin(START.yaw);
    const fz = -Math.cos(START.yaw);
    for (const [distance, side] of [
      [13, 0.6],
      [27, -4.5],
    ] as const)
      this.keep(
        START.x + fx * distance - fz * side,
        START.z + fz * distance + fx * side,
        HEART + 0.5,
      );
  }

  private keep(x: number, z: number, radius: number): void {
    this.posts.add(x, z, { x, z, radius });
  }

  /** Distance to the middle of the closest street, less what that street needs. */
  aside(x: number, z: number, reach = 12): number {
    let best = reach;
    this.segments.some(x, z, reach + 2, (s) => {
      best = Math.min(best, toSegment(x, z, s) - s.clear);
      return false;
    });
    return best;
  }

  /** Height for an object, or nothing if it doesn't fit there. */
  fit(kind: KindName, x: number, z: number, angle: number, size = 1): number | undefined {
    const { hx, hz, rise } = footprint(kind, size);
    const { height, water } = this.plan;
    const reach = Math.hypot(hx, hz);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    if (Math.hypot(x - START.x, z - START.z) < START.radius + reach + 1) return undefined;
    if (water.edge.sample(x, z) < reach + 0.6) return undefined;
    const round = ROUND.has(kind);
    const near = (px: number, pz: number, radius: number): boolean => {
      const dx = px - x;
      const dz = pz - z;
      if (round) return Math.hypot(dx, dz) < hx + radius;
      const a = Math.max(0, Math.abs(dx * c + dz * s) - hx);
      const b = Math.max(0, Math.abs(dz * c - dx * s) - hz);
      return a * a + b * b < radius * radius;
    };
    if (this.posts.some(x, z, reach + 3.2, (p) => near(p.x, p.z, p.radius))) return undefined;
    if (
      this.taken.some(
        x,
        z,
        reach + 9,
        (t) => Math.hypot(t.x - x, t.z - z) < t.r + reach * 0.5 && near(t.x, t.z, t.r),
      )
    ) {
      return undefined;
    }
    let low = Infinity;
    let high = -Infinity;
    const long = Math.max(1, Math.ceil(hz / 1.2));
    const deep = Math.max(1, Math.ceil(hx / 1.2));
    for (let i = -deep; i <= deep; i++) {
      for (let j = -long; j <= long; j++) {
        let a = (i / deep) * hx;
        let b = (j / long) * hz;
        if (round) {
          // Moves the points of the square onto a disc.
          const l = Math.max(Math.abs(a), Math.abs(b)) / (Math.hypot(a, b) || 1);
          a *= l;
          b *= l;
        }
        const px = x + a * c - b * s;
        const pz = z + a * s + b * c;
        const h = height.sample(px, pz);
        low = Math.min(low, h);
        high = Math.max(high, h);
        if (high - low > rise) return undefined;
        if (this.aside(px, pz, 4) < 0 || this.inLot(px, pz)) return undefined;
      }
    }
    return high - Math.min(0.04, high - low);
  }

  private inLot(x: number, z: number): boolean {
    return this.lots.some(x, z, 0, (lot) => {
      const c = Math.cos(lot.facing);
      const s = Math.sin(lot.facing);
      const dx = x - lot.x;
      const dz = z - lot.z;
      const margin = lot.floors > 0 ? 0.75 : 0.12;
      return (
        Math.abs(dx * c + dz * s) < lot.depth / 2 + margin &&
        Math.abs(dz * c - dx * s) < lot.width / 2 + margin
      );
    });
  }

  /** Whether a house stands right behind a place. */
  housed(x: number, z: number): boolean {
    return this.lots.some(x, z, 0, (lot) => {
      if (lot.floors === 0) return false;
      const dx = x - lot.x;
      const dz = z - lot.z;
      const c = Math.cos(lot.facing);
      const s = Math.sin(lot.facing);
      return (
        Math.abs(dx * c + dz * s) < lot.depth / 2 + 3.5 && Math.abs(dz * c - dx * s) < lot.width / 2
      );
    });
  }

  /** Distance to the front of a house in a direction, if it is high enough to hold a cable. */
  wall(x: number, z: number, nx: number, nz: number, from: number): number | undefined {
    for (let t = from; t < from + 4.6; t += 0.2) {
      const px = x + nx * t;
      const pz = z + nz * t;
      let found: Lot | undefined;
      this.lots.some(px, pz, 0, (lot) => {
        if (lot.floors === 0) return false;
        const a = (px - lot.x) * Math.cos(lot.facing) + (pz - lot.z) * Math.sin(lot.facing);
        const b = (pz - lot.z) * Math.cos(lot.facing) - (px - lot.x) * Math.sin(lot.facing);
        if (Math.abs(a) > lot.depth / 2 || Math.abs(b) > lot.width / 2 - 0.8) return false;
        found = lot;
        return true;
      });
      if (found) return found.floors > 1 && found.roof !== 'tower' ? t + 0.1 : undefined;
    }
    return undefined;
  }

  crowded(x: number, z: number, distance: number): boolean {
    return this.taken.some(x, z, distance, (t) => Math.hypot(t.x - x, t.z - z) < distance);
  }

  put(kind: KindName, x: number, z: number, angle: number, rng: Random, size = 1): boolean {
    const y = this.fit(kind, x, z, angle, size);
    if (y === undefined) return false;
    this.items.push({ kind, x, y, z, angle, seed: rng.next(), size });
    const { hx, hz } = footprint(kind, size);
    // Long objects are kept as a row of circles.
    const count = Math.max(1, Math.round(hz / hx));
    for (let k = 0; k < count; k++) {
      const b = ((k + 0.5) / count - 0.5) * 2 * hz;
      this.taken.add(x - b * Math.sin(angle), z + b * Math.cos(angle), {
        x: x - b * Math.sin(angle),
        z: z + b * Math.cos(angle),
        r: hx + 0.2,
      });
    }
    return true;
  }
}

/** One wish for a square: what, how many, how much room it wants and needs at least. */
type Wish = readonly [
  kind: KindName,
  count: number,
  room: number,
  least: number,
  /** Size for a given room. */
  size?: (room: number) => number,
];

const own = (room: number): number => room;
const tall =
  (h: number) =>
  (room: number): number =>
    Math.min(h, h * 0.8 + room * 0.4);

const SQUARES: Record<DistrictId, readonly Wish[]> = {
  centre: [
    ['solartree', 5, 3.4, 2.2, tall(8.4)],
    ['ringbench', 3, 2.3, 1.9, own],
    ['arcbench', 4, 2.9, 2.6],
    ['cafe', 4, 1.3, 1.2],
    ['spinner', 5, 0.8, 0.6],
    ['planter', 8, 0.9, 0.7],
    ['post', 2, 0.6, 0.5],
    ['bikes', 2, 1.8, 1.6],
    ['chess', 2, 1.4, 1.05],
    ['library', 1, 0.9, 0.65],
    ['notice', 1, 0.95, 0.8],
    ['birdbath', 1, 0.7, 0.5],
    ['bins', 1, 0.95, 0.8],
    ['drawing', 1, 1.6, 1.3],
  ],
  canals: [
    ['basin', 1, 9, 5, own],
    ['solartree', 2, 3, 2, tall(7.6)],
    ['arcbench', 4, 2.9, 2.6],
    ['ringbench', 1, 2.3, 1.9, own],
    ['stall', 3, 1.9, 1.75],
    ['cafe', 4, 1.3, 1.2],
    ['bikes', 1, 1.8, 1.6],
    ['fountain', 1, 0.8, 0.6],
    ['planter', 5, 0.9, 0.7],
    ['post', 1, 0.6, 0.5],
    ['library', 1, 0.9, 0.65],
    ['notice', 1, 0.95, 0.8],
    ['chess', 1, 1.4, 1.05],
    ['bins', 1, 0.95, 0.8],
    ['birdbath', 1, 0.7, 0.5],
    ['drawing', 1, 1.6, 1.3],
  ],
  terraces: [
    ['amphitheatre', 1, 6.4, 4.4, own],
    ['solartree', 2, 3, 2, tall(7.6)],
    ['ringbench', 2, 2.3, 1.9, own],
    ['arcbench', 2, 2.9, 2.6],
    ['cafe', 3, 1.3, 1.2],
    ['bed', 2, 1.7, 1.55],
    ['bikes', 1, 1.8, 1.6],
    ['fountain', 1, 0.8, 0.6],
    ['planter', 4, 0.9, 0.7],
    ['post', 1, 0.6, 0.5],
    ['beehotel', 1, 0.8, 0.6],
    ['chess', 1, 1.4, 1.05],
    ['library', 1, 0.9, 0.65],
    ['crates', 1, 0.9, 0.75],
    ['bins', 1, 0.95, 0.8],
  ],
  market: [
    ['solartree', 1, 4.4, 3, () => 11.5],
    ['basin', 1, 6, 4.6, own],
    ['stall', 18, 1.95, 1.75],
    ['solartree', 1, 3, 2, tall(8)],
    ['ringbench', 3, 2.4, 1.9, own],
    ['arcbench', 3, 2.9, 2.6],
    ['cafe', 7, 1.3, 1.2],
    ['bikes', 2, 1.8, 1.6],
    ['locker', 1, 1.6, 1.4],
    ['fountain', 2, 0.8, 0.6],
    ['planter', 7, 0.9, 0.7],
    ['post', 2, 0.6, 0.5],
    ['pantry', 1, 0.95, 0.8],
    ['notice', 1, 0.95, 0.8],
    ['crates', 3, 0.9, 0.75],
    ['repair', 1, 1.3, 1.05],
    ['bins', 2, 0.95, 0.8],
    ['drawing', 1, 1.6, 1.3],
  ],
  energy: [
    ['orrery', 1, 4.2, 3.2, own],
    ['solartree', 4, 3.2, 2, tall(8.8)],
    ['arcbench', 3, 2.9, 2.6],
    ['ringbench', 2, 2.3, 1.9, own],
    ['spinner', 9, 0.95, 0.7],
    ['stall', 2, 1.9, 1.75],
    ['cafe', 3, 1.3, 1.2],
    ['bikes', 1, 1.8, 1.6],
    ['planter', 5, 0.9, 0.7],
    ['post', 1, 0.6, 0.5],
    ['repair', 1, 1.3, 1.05],
    ['notice', 1, 0.95, 0.8],
    ['library', 1, 0.9, 0.65],
    ['bins', 1, 0.95, 0.8],
    ['drawing', 1, 1.6, 1.3],
  ],
  wetlands: [
    ['pavilion', 1, 4.8, 3.2, own],
    ['solartree', 1, 3, 2, tall(7.4)],
    ['ringbench', 1, 2.3, 1.9, own],
    ['arcbench', 2, 2.9, 2.6],
    ['stall', 3, 1.9, 1.75],
    ['bed', 2, 1.7, 1.55],
    ['cafe', 2, 1.3, 1.2],
    ['bikes', 1, 1.8, 1.6],
    ['fountain', 1, 0.8, 0.6],
    ['planter', 4, 0.9, 0.7],
    ['post', 1, 0.6, 0.5],
    ['beehotel', 2, 0.8, 0.6],
    ['crates', 2, 0.9, 0.75],
    ['pantry', 1, 0.95, 0.8],
    ['birdbath', 1, 0.7, 0.5],
    ['library', 1, 0.9, 0.65],
  ],
};

/** The landmark, the rails around its northern side and the ring of the square leave a belt. */
const BELT = { inner: 16.6, outer: 24.6 };

/** Radius of the stone floor of a square. Between it and the street around it lies a lawn. */
export const floorRadius = ({ id, square }: District): number =>
  id === 'centre' ? BELT.outer : square - 4.9;

interface Cell {
  x: number;
  z: number;
  /** Radius of the free space around it. */
  room: number;
  /** Distance to the closest object of the same kind. */
  gap: number;
  luck: number;
}

function furnishSquare(free: FreeGround, index: number): void {
  const district = DISTRICTS[index]!;
  const { id, x, z, square } = district;
  const rng = new Random(hash(SEED, index));
  const centre = id === 'centre';
  const crossing = free.plan.streets.filter(
    ({ line, closed }) =>
      !closed && line.x.some((px, i) => Math.hypot(px - x, line.z[i]! - z) < square + 4),
  );
  // Paving first, so that it lies below everything
  const outer = floorRadius(district);
  const cuts = crossing.map(({ line, width, kind }) => {
    const cut = [kind === 'avenue' ? AISLE - 0.3 : width / 2 + 0.1];
    for (let i = 0; i < line.x.length; i++) {
      if (Math.hypot(line.x[i]! - x, line.z[i]! - z) < square + 8)
        cut.push(line.x[i]! - x, line.z[i]! - z);
    }
    return cut;
  });
  free.items.push({
    kind: 'floor',
    x,
    y: free.plan.height.sample(x, z),
    z,
    angle: 0,
    seed: index / DISTRICTS.length,
    size: outer,
    inner: centre ? 15.2 : 0,
    cuts,
  });

  const segments: Segment[] = [];
  for (const { line, width, kind } of crossing)
    for (let i = 1; i < line.x.length; i++) {
      if (Math.hypot(line.x[i]! - x, line.z[i]! - z) > square + 8) continue;
      segments.push({
        ax: line.x[i - 1]!,
        az: line.z[i - 1]!,
        bx: line.x[i]!,
        bz: line.z[i]!,
        clear: kind === 'avenue' ? AISLE : width / 2 + 0.2,
      });
    }
  const stop = STOPS[index]!;
  const lamps = free.plan.lamps.filter((l) => Math.hypot(l.x - x, l.z - z) < square + 4);
  const cells: Cell[] = [];
  const add = (px: number, pz: number): void => {
    const r = Math.hypot(px - x, pz - z);
    let room = outer - r + 0.3;
    if (centre) room = Math.min(room, r - BELT.inner);
    for (const s of segments) {
      if (room < 0.5) return;
      room = Math.min(room, toSegment(px, pz, s) - s.clear);
    }
    room = Math.min(room, Math.hypot(px - stop.x, pz - stop.z) - CONTROL);
    for (const l of lamps) room = Math.min(room, Math.hypot(l.x - px, l.z - pz) - 0.5);
    if (room < 0.5) return;
    cells.push({ x: px, z: pz, room, gap: 99, luck: (hash(px * 8, pz * 8) % 97) / 97 });
  };
  const step = 1.1;
  const n = Math.ceil(outer / step);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) add(x + i * step, z + j * step);

  const block = (px: number, pz: number, r: number, gap: number): void => {
    for (const cell of cells) {
      const dx = cell.x - px;
      const dz = cell.z - pz;
      const distance = Math.sqrt(dx * dx + dz * dz);
      cell.room = Math.min(cell.room, distance - r - gap);
      cell.gap = Math.min(cell.gap, distance);
    }
  };

  let heart: { x: number; z: number } | undefined;
  const [first, ...others] = SQUARES[id];
  const wish = ([kind, count, wide, least, sized]: Wish): void => {
    const small = wide < 2;
    const gathers = kind === 'stall' || kind === 'cafe';
    for (const cell of cells) cell.gap = 99;
    let start: { x: number; z: number } | undefined;
    for (let k = 0; k < count; k++) {
      let pick: Cell | undefined;
      let score = -Infinity;
      for (const cell of cells) {
        if (cell.room < least) continue;
        let value = Math.min(cell.room, wide) * 3 + cell.luck;
        if (start) {
          // Stalls and tables gather, trees and islands spread out.
          if (gathers) value -= Math.abs(cell.gap - wide * 2.2) * 0.8;
          else value += Math.min(cell.gap, small ? 9 : 16) * 0.35;
        } else if (heart && small) {
          value -= Math.hypot(heart.x - cell.x, heart.z - cell.z) * 0.12;
        }
        if (value > score) {
          score = value;
          pick = cell;
        }
      }
      if (!pick) break;
      const { x: px, z: pz } = pick;
      const size = sized?.(Math.min(pick.room, wide)) ?? 1;
      let target = { x, z };
      if (kind === 'stall' && start) target = start;
      else if (heart && Math.hypot(heart.x - px, heart.z - pz) < 15) target = heart;
      let angle = Math.atan2(target.z - pz, target.x - px);
      if (kind === 'cafe' || kind === 'planter') angle = rng.range(0, Math.PI * 2);
      const real = kind === 'spinner' ? rng.range(0.85, 1.35) : size;
      if (!free.put(kind, px, pz, angle, rng, real)) {
        pick.room = 0;
        k--;
        continue;
      }
      start ??= { x: px, z: pz };
      heart ??= start;
      const { hx, hz } = footprint(kind, real);
      const reach = hz / hx < 1.2 ? hx : Math.hypot(hx, hz) * 0.92;
      block(px, pz, reach, kind === 'stall' || wide < 1.4 ? 0.5 : 1.1);
    }
  };
  // Small squares have few places for the tram stop, so there it comes before the main piece.
  const small = square <= 20;
  if (!small) wish(first!);

  // The tram stop looks at the control from the side with the most space.
  let best: { x: number; z: number; angle: number; room: number } | undefined;
  for (const distance of [1.4, 2.4, 3.8, 5.4, 7, 9]) {
    for (let k = 0; k < 96; k++) {
      const around = ((k >> 1) / 48) * Math.PI * 2;
      const px = stop.x - Math.cos(around) * (CONTROL + distance);
      const pz = stop.z - Math.sin(around) * (CONTROL + distance);
      // Every second one looks at the middle of the square instead.
      const angle = k % 2 ? Math.atan2(z - pz, x - px) : around;
      let room = 3;
      for (const b of [-3.2, -1.6, 0, 1.6, 3.2]) {
        const qx = px - Math.sin(angle) * b;
        const qz = pz + Math.cos(angle) * b;
        const r = Math.hypot(qx - x, qz - z);
        room = Math.min(room, outer - r - 0.6, centre ? r - BELT.inner - 1 : 3);
        for (const s of segments) room = Math.min(room, toSegment(qx, qz, s) - s.clear + 0.4);
      }
      if (room < 0.9) continue;
      // Riders sit with their back to the houses and look into the square.
      const inward = (Math.cos(angle) * (x - px) + Math.sin(angle) * (z - pz)) / square;
      room = Math.min(room, 2.2) + inward * 0.8;
      if (best && room <= best.room) continue;
      if (free.fit('canopy', px, pz, angle) !== undefined) best = { x: px, z: pz, angle, room };
    }
    if (best) break;
  }
  if (best && free.put('canopy', best.x, best.z, best.angle, rng)) {
    for (const b of [-2.4, 0, 2.4])
      block(best.x - Math.sin(best.angle) * b, best.z + Math.cos(best.angle) * b, 1.4, 0.9);
  }
  if (small) wish(first!);
  for (const other of others) wish(other);
}

/**
 * Two more parts of the market, by hand: tables between stalls in the west, and a smaller row in
 * the south. Goods look to the streets, and every way between them is at least two steps wide.
 * Positions count from the middle of the square.
 */
const MARKET: readonly (readonly [
  kind: KindName,
  x: number,
  z: number,
  angle: number,
  size?: number,
])[] = [
  ['stall', -13, 6.6, 0.43],
  ['stall', -14.5, 9.9, 0.43],
  ['stall', -16, 13.2, 0.43],
  ['stall', -27.8, 8.8, 0.05],
  ['stall', -26.9, 12.5, -0.2],
  ['cafe', -19.2, 6.3, 0.9],
  ['cafe', -22.8, 8.4, 2.2],
  ['cafe', -19.4, 10, 0.2],
  ['cafe', -22.4, 12.2, 1.2],
  ['planter', -16.6, 6.2, 0.4],
  ['planter', -17.3, 16.6, 1.1],
  ['bins', -25, 15.6, -0.7],
  ['spinner', -13.7, 17.4, 0, 1.2],
  ['spinner', -14.5, 18.9, 0, 0.95],
  ['stall', -0.2, 21.4, -2.71],
  ['stall', -1.7, 24.7, -2.71],
  ['stall', 8.6, 20.2, 2.75],
  ['stall', 9.6, 16.6, 2.75],
  ['cafe', 4.2, 21.2, 0.5],
  ['cafe', 4.6, 24.8, 1.9],
  ['crates', 1.9, 23.2, 0.43],
  ['planter', 0.9, 19.2, 0.2],
  ['planter', 11.8, 21.6, 0.8],
  ['bins', 9.6, 23.2, 2.75],
  ['stall', 21.6, -22, 1.72],
  ['stall', 25, -20.2, 2.08],
  ['crates', 23.4, -23.6, 1.8],
  ['cafe', 27.6, -16.4, 1.1],
  ['planter', 18.9, -23, 0.5],
];

function extendMarket(free: FreeGround): void {
  const { x, z } = DISTRICTS.find(({ id }) => id === 'market')!;
  const rng = new Random(hash(SEED + 9, 1));
  for (const [kind, a, b, angle, size] of MARKET) free.put(kind, x + a, z + b, angle, rng, size);
}

/** A group along a street: kind, place along it, distance from the curb to the middle. */
type Scene = readonly (readonly [kind: KindName, along: number, size?: number])[];

const REST: readonly Scene[] = [
  [
    ['bench', 0],
    ['planter', 1.85],
    ['planter', -1.85],
  ],
  [
    ['bench', -1.2],
    ['bench', 1.2],
    ['post', 2.7],
  ],
  [
    ['planter', 0],
    ['bench', 1.8],
    ['fountain', -1.4],
  ],
];
const GREEN: readonly Scene[] = [
  [
    ['bed', -1.65],
    ['bed', 1.65],
  ],
  [
    ['bed', 0.9],
    ['bench', -1.8],
  ],
];
const WIND: readonly Scene[] = [
  [
    ['spinner', -1.9, 1],
    ['spinner', -0.6, 1.3],
    ['spinner', 0.8, 0.9],
    ['planter', 2.2],
  ],
];
const CAFE: readonly Scene[] = [
  [
    ['cafe', -2.3],
    ['cafe', 0],
    ['cafe', 2.3],
  ],
  [
    ['cafe', -1.7],
    ['planter', 0],
    ['cafe', 1.7],
  ],
];
const RIDE: readonly Scene[] = [
  [
    ['bikes', 0],
    ['planter', 2.2],
    ['post', -1.95],
  ],
  [
    ['locker', -1],
    ['bikes', 1.9],
  ],
  [
    ['locker', 0],
    ['planter', 2.1],
    ['spinner', -1.9, 1],
  ],
];
const TRADE: readonly Scene[] = [
  [
    ['stall', -1.6],
    ['stall', 1.6],
  ],
  [
    ['stall', -1.5],
    ['planter', 0.75],
    ['bench', 2.4],
  ],
];

const ISLES: readonly Scene[] = [
  [['island', 0]],
  [
    ['island', -1.1],
    ['bench', 2.6],
  ],
  [
    ['island', 1.1],
    ['cafe', -2.6],
  ],
];

const CHANCE: Record<PlannedStreet['kind'], number> = {
  avenue: 0.92,
  promenade: 0.76,
  street: 0.7,
  lane: 0.36,
};

function furnishStreets(free: FreeGround): void {
  const { streets, water } = free.plan;
  for (const [index, { line, width, kind, bridge, closed }] of streets.entries()) {
    if (closed) continue;
    for (let i = 4; i + 1 < line.x.length - 1; i += 2) {
      if (bridge[i] || bridge[i + 1]) continue;
      const rng = new Random(hash(SEED + 1, index, i));
      const x = (line.x[i]! + line.x[i + 1]!) / 2;
      const z = (line.z[i]! + line.z[i + 1]!) / 2;
      const { id, x: cx, z: cz, reach } = districtAt(x, z);
      // Quarters are lively around their square and calm at their rim.
      const near = Math.max(0, 1 - Math.hypot(cx - x, cz - z) / reach);
      const lively = 0.55 + near * 1.5 + (id === 'market' || id === 'centre' ? 0.25 : 0);
      if (!rng.chance(CHANCE[kind] * lively)) continue;
      if (CLEARINGS.some((c) => Math.hypot(c.x - x, c.z - z) < c.radius + 5)) continue;
      const dx = line.x[i + 1]! - line.x[i]!;
      const dz = line.z[i + 1]! - line.z[i]!;
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l;
      const nz = dx / l;
      let side = rng.chance(0.5) ? 1 : -1;
      if (kind === 'promenade') {
        // Benches stand on the land side and look over the water.
        const probe = width / 2 + 2;
        side =
          water.edge.sample(x + nx * probe, z + nz * probe) >
          water.edge.sample(x - nx * probe, z - nz * probe)
            ? 1
            : -1;
      }
      if (free.crowded(x + nx * side * 3, z + nz * side * 3, kind === 'promenade' ? 15 : 8))
        continue;
      const housed = free.housed(x + nx * side * (width / 2), z + nz * side * (width / 2));
      const roll = rng.next();
      const sets =
        kind === 'promenade'
          ? roll < 0.6
            ? REST
            : roll < 0.8
              ? WIND
              : RIDE
          : roll < 0.4 && kind !== 'lane'
            ? ISLES
            : housed && roll < 0.58
              ? CAFE
              : id === 'market' && kind === 'avenue' && roll < 0.74
                ? TRADE
                : roll < 0.76
                  ? REST
                  : roll < 0.84
                    ? GREEN
                    : roll < 0.93
                      ? RIDE
                      : WIND;
      const angle = Math.atan2(-nz * side, -nx * side);
      for (const [what, along, size] of rng.pick(sets)) {
        const { hx } = footprint(what);
        const offset = (width / 2 - 0.08 - hx) * side;
        // Follows the bend of the street.
        const px = x + (dx / l) * along + nx * offset;
        const pz = z + (dz / l) * along + nz * offset;
        free.put(what, px, pz, angle, rng, size);
      }
    }
  }
}

/** What neighbours put up for each other. It fills gaps between the other scenes. */
const STORIES: readonly Scene[] = [
  [
    ['library', 0],
    ['bench', 1.8],
  ],
  [
    ['notice', 0],
    ['planter', 1.55],
  ],
  [
    ['beehotel', 0],
    ['planter', 1.3],
    ['crates', -1.4],
  ],
  [
    ['pantry', 0],
    ['crates', 1.6],
  ],
  [
    ['chess', 0],
    ['birdbath', 1.5],
  ],
  [
    ['birdbath', 0],
    ['bench', 1.7],
  ],
  [
    ['bins', 0],
    ['notice', 1.8],
  ],
  [
    ['repair', 0],
    ['bikes', 2.2],
  ],
  [
    ['bins', 0],
    ['crates', 1.7],
  ],
];

function furnishStories(free: FreeGround): void {
  for (const [index, { line, width, kind, bridge, closed }] of free.plan.streets.entries()) {
    if (closed) continue;
    // Like the other scenes at even points, because hearts lie between them.
    for (let i = 4; i + 1 < line.x.length - 1; i += 2) {
      if (bridge[i] || bridge[i + 1]) continue;
      const rng = new Random(hash(SEED + 7, index, i));
      if (!rng.chance(CHANCE[kind] * 0.26)) continue;
      const x = (line.x[i]! + line.x[i + 1]!) / 2;
      const z = (line.z[i]! + line.z[i + 1]!) / 2;
      if (CLEARINGS.some((c) => Math.hypot(c.x - x, c.z - z) < c.radius + 5)) continue;
      const dx = line.x[i + 1]! - line.x[i]!;
      const dz = line.z[i + 1]! - line.z[i]!;
      const l = Math.hypot(dx, dz) || 1;
      const side = rng.chance(0.5) ? 1 : -1;
      const nx = (-dz / l) * side;
      const nz = (dx / l) * side;
      if (free.crowded(x + nx * 3, z + nz * 3, 5)) continue;
      const angle = Math.atan2(-nz, -nx);
      for (const [what, along] of rng.pick(STORIES)) {
        const offset = width / 2 - 0.08 - footprint(what).hx;
        free.put(
          what,
          x + (dx / l) * along + nx * offset,
          z + (dz / l) * along + nz * offset,
          angle,
          rng,
        );
      }
    }
  }
}

/** Share of the streets with cables from house to house. */
const FESTIVE: Record<DistrictId, number> = {
  centre: 0.5,
  canals: 0.62,
  market: 0.66,
  terraces: 0.4,
  energy: 0.3,
  wetlands: 0.3,
};

/** Garlands hang in groups, so that some streets feel like a festival and others are calm. */
function hangGarlands(free: FreeGround): void {
  for (const [index, { line, width, bridge, closed }] of free.plan.streets.entries()) {
    if (closed) continue;
    for (let i = 3; i + 1 < line.x.length - 2; i += 2) {
      const x = line.x[i]!;
      const z = line.z[i]!;
      const { id } = districtAt(x, z);
      const group = hash(SEED + 5, index, i >> 3) / 4294967296;
      if (bridge[i] || group > FESTIVE[id]) continue;
      if (CLEARINGS.some((c) => Math.hypot(c.x - x, c.z - z) < c.radius + 4)) continue;
      const dx = line.x[i + 1]! - line.x[i - 1]!;
      const dz = line.z[i + 1]! - line.z[i - 1]!;
      const l = Math.hypot(dx, dz) || 1;
      const right = free.wall(x, z, -dz / l, dx / l, width / 2);
      const left = free.wall(x, z, dz / l, -dx / l, width / 2);
      if (right === undefined || left === undefined) continue;
      const rng = new Random(hash(SEED + 6, index, i));
      free.items.push({
        kind: 'garland',
        x,
        y: free.plan.height.sample(x, z),
        z,
        angle: Math.atan2(dx, -dz),
        // One group has one style.
        seed: Math.min(0.999, (group / FESTIVE[id]) * 0.94 + rng.next() * 0.05),
        size: right,
        inner: left,
      });
    }
  }
}

/** Greenhouses, hives, pergolas and decks on open land. */
function furnishParks(free: FreeGround): void {
  const { streetEdge, water, height } = free.plan;
  for (let ix = 0; ix < 104; ix++) {
    for (let iz = 0; iz < 104; iz++) {
      const roll = hash(SEED + 2, ix, iz) / 4294967296;
      if (roll > 0.3) continue;
      const rng = new Random(hash(SEED + 3, ix, iz));
      // Hidden seeds lie on a grid of nine metres, so the middle of its cells is free.
      const x = -930 + (ix * 2 + 0.5) * 9;
      const z = -930 + (iz * 2 + 0.5) * 9;
      const edge = streetEdge.sample(x, z);
      if (edge < 3.2 || edge > 42 || x > 930 || z > 900) continue;
      if (CLEARINGS.some((c) => Math.hypot(c.x - x, c.z - z) < c.radius + 7)) continue;
      const wet = water.edge.sample(x, z);
      const district = districtAt(x, z).id;
      const patch = fbm2(x / 150, z / 150, 52713, 2);
      // Dense woods belong to the trees.
      if (patch > 0.16) continue;
      const rural = district === 'wetlands' || district === 'energy' || district === 'terraces';
      let kind: KindName;
      if (wet > 3 && wet < 22 && height.sample(x, z) > 0.9) kind = 'deck';
      else if (rural)
        kind = rng.pick(['greenhouse', 'beehives', 'greenhouse', 'pergola', 'beehives']);
      else kind = rng.pick(['pergola', 'pergola', 'beehives', 'deck']);
      if (free.crowded(x, z, 34)) continue;
      let angle = rng.range(0, Math.PI * 2);
      const gx = water.edge.sample(x + 2, z) - water.edge.sample(x - 2, z);
      const gz = water.edge.sample(x, z + 2) - water.edge.sample(x, z - 2);
      if (kind === 'deck' && wet < 60) angle = Math.atan2(-gz, -gx);
      if (!free.put(kind, x, z, angle, rng)) continue;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const beside = (what: KindName, a: number, b: number): void => {
        free.put(what, x + a * c - b * s, z + a * s + b * c, angle, rng);
      };
      if (kind === 'greenhouse') {
        beside('bed', 0.4, 3.9);
        beside('bed', 0.4, -3.9);
        beside('bed', 2, 3.9);
      } else if (kind === 'beehives') {
        beside('bed', 1.9, 1.7);
        beside('bench', 2.2, -1.6);
      } else if (kind === 'pergola') beside('planter', 2.2, 2.3);
      else beside('planter', 1.2, 3);
    }
  }
}

export function placeAll(plan: Ground): Furniture[] {
  const free = new FreeGround(plan);
  free.items.push(...planStations(plan));
  for (let i = 0; i < DISTRICTS.length; i++) furnishSquare(free, i);
  furnishParks(free);
  furnishStreets(free);
  furnishStories(free);
  hangGarlands(free);
  // Last, so that nothing else in the city moves.
  extendMarket(free);
  return free.items;
}
