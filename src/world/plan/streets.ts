import {
  offsetLine,
  resample,
  smoothLine,
  toPolyline,
  type Points,
  type Polyline,
} from '../polyline.ts';
import { Random } from '../random.ts';
import {
  AVENUES,
  DISTRICTS,
  HALF,
  LIGHT_GARDENS,
  SITES,
  START,
  STREET_WIDTH,
  WATERS,
  type District,
  type StreetKind,
} from './layout.ts';
import { nearestCell, Raster, SpatialHash, stampSegment } from './raster.ts';
import { naturalHeight } from './terrain.ts';

const SEED = 4242;
const STEP = 4;

export interface Street {
  id: string;
  kind: StreetKind;
  tram: boolean;
  closed: boolean;
  width: number;
  line: Polyline;
}

export interface Water {
  id: string;
  kind: 'river' | 'canal';
  halfWidth: number;
  bed: number;
  line: Polyline;
}

/** An open place that streets and buildings stay out of. */
export interface Clearing {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export const CLEARINGS: readonly Clearing[] = [
  ...DISTRICTS.map(({ id, x, z, square }) => ({ id: `square-${id}`, x, z, radius: square })),
  ...SITES.map(({ id, x, z, radius }) => ({ id: `site-${id}`, x, z, radius })),
  { id: 'start', x: START.x, z: START.z, radius: START.radius },
  ...LIGHT_GARDENS.map(({ id, x, z, radius }) => ({ id: `garden-${id}`, x, z, radius })),
];

export function districtAt(x: number, z: number): District {
  let best = DISTRICTS[0]!;
  let score = Infinity;
  for (const district of DISTRICTS) {
    const value = Math.hypot(x - district.x, z - district.z) / district.reach;
    if (value < score) {
      score = value;
      best = district;
    }
  }
  return best;
}

export function buildWaters(): Water[] {
  return WATERS.map(({ id, kind, halfWidth, bed, control }) => ({
    id,
    kind,
    halfWidth,
    bed,
    line: smoothLine(control, STEP),
  }));
}

export interface WaterField {
  /** Distance to the nearest bank. Negative values are in the water. */
  edge: Raster;
  /** Index of the nearest water line, or -1. */
  index: Int8Array;
  /** Direction of the nearest water line. */
  angle: Float32Array;
}

export function buildWaterField(waters: readonly Water[]): WaterField {
  const edge = Raster.far();
  const index = new Int8Array(edge.data.length).fill(-1);
  const angle = new Float32Array(edge.data.length);
  waters.forEach((water, w) => {
    const { line, halfWidth } = water;
    for (let s = 0; s < line.x.length - 1; s++) {
      const direction = Math.atan2(line.z[s + 1]! - line.z[s]!, line.x[s + 1]! - line.x[s]!);
      stampSegment(line, s, halfWidth + 70, (cell, distance) => {
        const value = distance - halfWidth;
        if (value >= edge.data[cell]!) return;
        edge.data[cell] = value;
        index[cell] = w;
        angle[cell] = direction;
      });
    }
  });
  return { edge, index, angle };
}

interface Marker {
  x: number;
  z: number;
  dx: number;
  dz: number;
  line: number;
}

/** Splits a line into the parts where the test holds. */
function keepWhere(points: Points, test: (x: number, z: number) => boolean): Points[] {
  const parts: (readonly [number, number])[][] = [];
  let current: (readonly [number, number])[] = [];
  for (const point of points) {
    if (test(point[0], point[1])) current.push(point);
    else {
      if (current.length > 1) parts.push(current);
      current = [];
    }
  }
  if (current.length > 1) parts.push(current);
  return parts;
}

const inCity = (x: number, z: number, margin: number): boolean =>
  Math.abs(x) < HALF - margin && Math.abs(z) < HALF - margin;

class StreetTracer {
  readonly streets: Street[] = [];
  private readonly markers = new SpatialHash<Marker>(32);
  private readonly rng = new Random(SEED);
  private readonly water: WaterField;

  constructor(water: WaterField) {
    this.water = water;
  }

  add(id: string, kind: StreetKind, line: Polyline, tram = false, closed = false): void {
    const index = this.streets.length;
    this.streets.push({ id, kind, tram, closed, width: STREET_WIDTH[kind], line });
    const { x, z } = line;
    for (let i = 0; i < x.length; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(x.length - 1, i + 1);
      const length = Math.hypot(x[b]! - x[a]!, z[b]! - z[a]!) || 1;
      this.markers.add(x[i]!, z[i]!, {
        x: x[i]!,
        z: z[i]!,
        dx: (x[b]! - x[a]!) / length,
        dz: (z[b]! - z[a]!) / length,
        line: index,
      });
    }
  }

  /** True when a street with a similar direction runs closer than the given distance. */
  private crowded(x: number, z: number, dx: number, dz: number, distance: number): boolean {
    return this.markers.some(
      x,
      z,
      distance,
      (m) =>
        Math.hypot(m.x - x, m.z - z) < distance && Math.abs(m.dx * dx + m.dz * dz) > Math.SQRT1_2,
    );
  }

  /** Main street direction as an angle. The second family of streets runs across it. */
  private angleAt(x: number, z: number): number {
    let c = 0;
    let s = 0;
    const blend = (angle: number, weight: number): void => {
      c += Math.cos(2 * angle) * weight;
      s += Math.sin(2 * angle) * weight;
    };
    for (const { x: cx, z: cz, reach, streets } of DISTRICTS) {
      const distance = Math.hypot(x - cx, z - cz);
      const weight = Math.exp(-2 * (distance / reach) ** 2) + 1e-4;
      if (streets.kind === 'grid') blend(streets.angle, weight);
      else if (streets.kind === 'radial') blend(Math.atan2(z - cz, x - cx), weight);
      else {
        const gx = naturalHeight(x + 12, z) - naturalHeight(x - 12, z);
        const gz = naturalHeight(x, z + 12) - naturalHeight(x, z - 12);
        const slope = Math.min(1, Math.hypot(gx, gz) / 2);
        blend(Math.atan2(gz, gx) + Math.PI / 2, weight * slope);
        blend(0.3, weight * (1 - slope));
      }
    }
    const cell = nearestCell(x, z);
    const edge = this.water.edge.data[cell]!;
    if (edge < 70) blend(this.water.angle[cell]!, 1.4 * Math.exp(-((edge / 45) ** 2)));
    this.markers.some(x, z, 40, (m) => {
      if (this.streets[m.line]!.kind !== 'avenue') return false;
      const distance = Math.hypot(m.x - x, m.z - z);
      if (distance < 40) blend(Math.atan2(m.dz, m.dx), 0.25 * Math.exp(-((distance / 25) ** 2)));
      return false;
    });
    return Math.atan2(s, c) / 2;
  }

  private walk(x: number, z: number, across: boolean, sign: number): [number, number][] {
    const points: [number, number][] = [];
    let dx = 0;
    let dz = 0;
    for (let i = 0; i < 170; i++) {
      const angle = this.angleAt(x, z) + (across ? Math.PI / 2 : 0);
      let nx = Math.cos(angle);
      let nz = Math.sin(angle);
      if (i === 0) {
        nx *= sign;
        nz *= sign;
      } else if (nx * dx + nz * dz < 0) {
        nx = -nx;
        nz = -nz;
      }
      // Keep the turn per step small, so that streets bend instead of folding.
      if (i > 0) {
        nx = dx * 0.6 + nx * 0.4;
        nz = dz * 0.6 + nz * 0.4;
        const length = Math.hypot(nx, nz) || 1;
        nx /= length;
        nz /= length;
      }
      dx = nx;
      dz = nz;
      x += dx * STEP;
      z += dz * STEP;
      if (!inCity(x, z, 45)) break;
      if (this.crowded(x, z, dx, dz, districtAt(x, z).spacing * 0.5)) {
        points.push([x, z]);
        break;
      }
      points.push([x, z]);
      const cell = nearestCell(x, z);
      const water = this.water.index[cell]!;
      if (water >= 0) {
        const edge = this.water.edge.data[cell]!;
        const isRiver = WATERS[water]!.kind === 'river';
        const waterAngle = this.water.angle[cell]!;
        const along = Math.abs(dx * Math.cos(waterAngle) + dz * Math.sin(waterAngle));
        if (edge < (isRiver ? 5 : 2) && (isRiver || along > 0.6)) break;
      }
      if (CLEARINGS.some((c) => Math.hypot(c.x - x, c.z - z) < c.radius - 6)) break;
      const slope = Math.abs(naturalHeight(x + dx * 10, z + dz * 10) - naturalHeight(x, z)) / 10;
      if (slope > 0.24) break;
    }
    return points;
  }

  trace(): void {
    const seeds: [number, number][] = [];
    for (let x = -HALF + 60; x < HALF - 50; x += 22) {
      for (let z = -HALF + 60; z < HALF - 50; z += 22) {
        seeds.push([x + this.rng.range(-9, 9), z + this.rng.range(-9, 9)]);
      }
    }
    // Dense districts first, then outwards, so that their pattern dominates.
    seeds.sort((a, b) => remoteness(a) - remoteness(b));
    let count = 0;
    for (const [x, z] of seeds) {
      for (const across of [false, true]) {
        const cell = nearestCell(x, z);
        if (this.water.edge.data[cell]! < 9) continue;
        if (CLEARINGS.some((c) => Math.hypot(c.x - x, c.z - z) < c.radius + 8)) continue;
        const angle = this.angleAt(x, z) + (across ? Math.PI / 2 : 0);
        const spacing = districtAt(x, z).spacing * (across ? 1.35 : 1);
        if (this.crowded(x, z, Math.cos(angle), Math.sin(angle), spacing)) continue;
        const points = [
          ...this.walk(x, z, across, -1).toReversed(),
          [x, z] as [number, number],
          ...this.walk(x, z, across, 1),
        ];
        const line = toPolyline(points);
        if (line.length < 44) continue;
        this.add(`street-${count++}`, line.length > 190 ? 'street' : 'lane', line);
      }
    }
  }
}

function remoteness([x, z]: readonly [number, number]): number {
  const district = districtAt(x, z);
  return (Math.hypot(x - district.x, z - district.z) / district.reach) * 10 + district.spacing / 12;
}

export interface Crossing {
  a: number;
  b: number;
  /** Distance along each line. */
  atA: number;
  atB: number;
  x: number;
  z: number;
}

export function findCrossings(streets: readonly Street[]): Crossing[] {
  const segments = new SpatialHash<[line: number, segment: number]>(16);
  const crossings: Crossing[] = [];
  streets.forEach(({ line }, a) => {
    for (let i = 0; i < line.x.length - 1; i++) {
      const ax = line.x[i]!;
      const az = line.z[i]!;
      const bx = line.x[i + 1]! - ax;
      const bz = line.z[i + 1]! - az;
      segments.some(ax + bx / 2, az + bz / 2, 10, ([b, j]) => {
        if (a === b) return false;
        const other = streets[b]!.line;
        const cx = other.x[j]!;
        const cz = other.z[j]!;
        const dx = other.x[j + 1]! - cx;
        const dz = other.z[j + 1]! - cz;
        const det = bx * dz - bz * dx;
        if (Math.abs(det) < 1e-9) return false;
        const t = ((cx - ax) * dz - (cz - az) * dx) / det;
        const u = ((cx - ax) * bz - (cz - az) * bx) / det;
        if (t < -0.02 || t > 1.02 || u < -0.02 || u > 1.02) return false;
        crossings.push({
          a,
          b,
          atA: line.at[i]! + t * (line.at[i + 1]! - line.at[i]!),
          atB: other.at[j]! + u * (other.at[j + 1]! - other.at[j]!),
          x: ax + bx * t,
          z: az + bz * t,
        });
        return false;
      });
    }
    for (let i = 0; i < line.x.length - 1; i++) {
      segments.add((line.x[i]! + line.x[i + 1]!) / 2, (line.z[i]! + line.z[i + 1]!) / 2, [a, i]);
    }
  });
  return crossings;
}

function cut(line: Polyline, from: number, to: number): Polyline {
  const points: [number, number][] = [];
  const at = (distance: number): [number, number] => {
    let i = 1;
    while (i < line.at.length - 1 && line.at[i]! < distance) i++;
    const t = (distance - line.at[i - 1]!) / (line.at[i]! - line.at[i - 1]! || 1);
    return [
      line.x[i - 1]! + (line.x[i]! - line.x[i - 1]!) * t,
      line.z[i - 1]! + (line.z[i]! - line.z[i - 1]!) * t,
    ];
  };
  points.push(at(from));
  for (let i = 0; i < line.at.length; i++) {
    if (line.at[i]! > from + 0.5 && line.at[i]! < to - 0.5) points.push([line.x[i]!, line.z[i]!]);
  }
  points.push(at(to));
  return toPolyline(points);
}

/** Longest lane that is added to join two separate parts of the network. */
const MAX_LINK = 150;

function groupsOf(streets: readonly Street[]): (index: number) => number {
  const parent = streets.map((_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  for (const { a, b } of findCrossings(streets)) parent[root(a)] = root(b);
  return root;
}

/** Joins separate parts of the network with the shortest lanes that stay dry and walkable. */
function link(streets: readonly Street[], field: WaterField): Street[] {
  const root = groupsOf(streets);
  const markers = new SpatialHash<Marker>(32);
  streets.forEach(({ line }, index) => {
    for (let i = 0; i < line.x.length; i++) {
      markers.add(line.x[i]!, line.z[i]!, {
        x: line.x[i]!,
        z: line.z[i]!,
        dx: 0,
        dz: 0,
        line: index,
      });
    }
  });
  const walkable = (ax: number, az: number, bx: number, bz: number): boolean => {
    const steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 6));
    let last = naturalHeight(ax, az);
    for (let i = 1; i <= steps; i++) {
      const x = ax + ((bx - ax) * i) / steps;
      const z = az + ((bz - az) * i) / steps;
      const h = naturalHeight(x, z);
      if (field.edge.sample(x, z) < 2 || Math.abs(h - last) > 2) return false;
      last = h;
    }
    return true;
  };
  const best = new Map<string, { a: number; b: number; distance: number; line: Polyline }>();
  streets.forEach(({ line }, a) => {
    for (let i = 0; i < line.x.length; i += 3) {
      const x = line.x[i]!;
      const z = line.z[i]!;
      const near = new Map<number, { distance: number; marker: Marker }>();
      markers.some(x, z, MAX_LINK, (marker) => {
        const group = root(marker.line);
        if (group === root(a)) return false;
        const distance = Math.hypot(marker.x - x, marker.z - z);
        if (distance < (near.get(group)?.distance ?? MAX_LINK))
          near.set(group, { distance, marker });
        return false;
      });
      for (const [group, { distance, marker }] of near) {
        const key = [root(a), group].toSorted((m, n) => m - n).join();
        if (distance >= (best.get(key)?.distance ?? Infinity)) continue;
        if (!walkable(x, z, marker.x, marker.z)) continue;
        const dx = (marker.x - x) / (distance || 1);
        const dz = (marker.z - z) / (distance || 1);
        const ends: Points = [
          [x - dx, z - dz],
          [marker.x + dx, marker.z + dz],
        ];
        best.set(key, { a, b: marker.line, distance, line: resample(toPolyline(ends), STEP) });
      }
    }
  });
  const joined = new Map<number, number>();
  const find = (i: number): number => {
    while (joined.has(i)) i = joined.get(i)!;
    return i;
  };
  const links: Street[] = [];
  for (const { a, b, line } of [...best.values()].toSorted((m, n) => m.distance - n.distance)) {
    const from = find(root(a));
    const to = find(root(b));
    if (from === to) continue;
    joined.set(from, to);
    links.push({
      id: `link-${links.length}`,
      kind: 'lane',
      tram: false,
      closed: false,
      width: STREET_WIDTH.lane,
      line,
    });
  }
  return [...streets, ...links];
}

/** Removes loose ends and everything that can't be reached from the first street. */
function tidy(streets: Street[]): Street[] {
  let current = streets;
  for (let round = 0; round < 4; round++) {
    const crossings = findCrossings(current);
    const first = new Map<number, number>();
    const last = new Map<number, number>();
    const root = groupsOf(current);
    const mark = (line: number, at: number): void => {
      first.set(line, Math.min(first.get(line) ?? Infinity, at));
      last.set(line, Math.max(last.get(line) ?? -Infinity, at));
    };
    for (const { a, b, atA, atB } of crossings) {
      mark(a, atA);
      mark(b, atB);
    }
    const main = root(0);
    current = current.flatMap((street, i) => {
      if (root(i) !== main) return [];
      if (street.kind === 'avenue' || street.closed) return [street];
      const from = first.get(i)!;
      const to = last.get(i)!;
      const { length } = street.line;
      if (street.kind === 'promenade') {
        // Promenades may end at a viewpoint, but not far from the last junction.
        const a = from > 60 ? from : 0;
        const b = length - to > 60 ? to : length;
        return b - a < 12 ? [] : [{ ...street, line: cut(street.line, a, b) }];
      }
      // Links are short on purpose. Other stubs would only clutter the map.
      if (!street.id.startsWith('link-') && to - from < 24) return [];
      if (to - from < 1) return [];
      return [{ ...street, line: cut(street.line, from, to) }];
    });
  }
  return current;
}

export function buildStreets(waters: readonly Water[], field: WaterField): Street[] {
  const tracer = new StreetTracer(field);
  for (const { id, tram, control } of AVENUES) {
    tracer.add(id, 'avenue', smoothLine(control, STEP), tram);
  }
  for (const { id, x, z, radius } of CLEARINGS) {
    const ring: [number, number][] = [];
    const count = Math.ceil((Math.PI * 2 * radius) / STEP);
    for (let i = 0; i <= count; i++) {
      const angle = (i / count) * Math.PI * 2;
      ring.push([x + Math.cos(angle) * radius, z + Math.sin(angle) * radius]);
    }
    tracer.add(`ring-${id}`, 'lane', toPolyline(ring), false, true);
  }
  for (const { id, kind, halfWidth, line } of waters) {
    const distance = halfWidth + (kind === 'river' ? 8 : 4.6);
    for (const side of [-1, 1]) {
      const parts = keepWhere(
        offsetLine(line, distance * side),
        (x, z) => inCity(x, z, 45) && field.edge.sample(x, z) > (kind === 'river' ? 6 : 3.6),
      );
      parts.forEach((part, i) => {
        const smooth = resample(toPolyline(part), STEP);
        if (smooth.length > 30) tracer.add(`${id}-${side}-${i}`, 'promenade', smooth);
      });
    }
  }
  tracer.trace();
  return tidy(link(tracer.streets, field));
}
