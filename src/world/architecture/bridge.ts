import { Random } from '../random.ts';
import { PLANT_SIZE, type PlantKind } from '../vegetation/kinds.ts';
import type { CityPlan } from '../plan/plan.ts';
import { lerp } from '../random.ts';
import type { SurfaceBuilder } from '../surface.ts';
import { drawPost, LIGHT, paint, use, type Paint } from './elements.ts';
import { Path, Pen, type Spot } from './pen.ts';

/** One bridge with its railings. The deck is the walkable surface of `forEachDeck`. */
export interface Bridge {
  /** Middle of the bridge. */
  x: number;
  z: number;
  /** Centre line with the height of the street at each point. */
  points: readonly (readonly [x: number, y: number, z: number])[];
  width: number;
  /** Wide bridges hang from arches. Small ones are arches themselves. */
  grand: boolean;
  timber: boolean;
}

/** Height of the deck above the street profile, as in `forEachDeck`. */
const DECK = 0.06;

/** Finds the parts of all streets that are carried by a bridge. */
export function planBridges({ streets }: Pick<CityPlan, 'streets'>): Bridge[] {
  const result: Bridge[] = [];
  for (const { line, bridge, y, width, kind } of streets) {
    const count = line.x.length;
    for (let i = 0; i < count; i++) {
      if (!bridge[i]) continue;
      let end = i;
      while (end < count - 1 && bridge[end]) end++;
      const points: [number, number, number][] = [];
      for (let k = Math.max(0, i - 1); k <= end; k++) {
        points.push([line.x[k]!, y[k]! + DECK, line.z[k]!]);
      }
      i = end;
      if (points.length < 2) continue;
      const middle = points[Math.floor(points.length / 2)]!;
      result.push({
        x: middle[0],
        z: middle[2],
        points,
        width,
        grand: kind === 'avenue',
        timber: kind === 'lane',
      });
    }
  }
  return result;
}

/** Follows one edge of the deck, seen from outside. */
interface Side {
  path: Path;
  /** Position along the side for a share of the centre line. */
  at: (t: number) => number;
}

export function buildBridge(out: SurfaceBuilder, bridge: Bridge, lod: 0 | 1 | 2 | 3): void {
  const { points, width, grand, timber } = bridge;
  const run: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    const [ax, , az] = points[i - 1]!;
    const [bx, , bz] = points[i]!;
    run.push(run[i - 1]! + Math.hypot(bx - ax, bz - az));
  }
  const length = run.at(-1)!;
  if (length < 1) return;
  const deck = (t: number): number => {
    const s = Math.min(1, Math.max(0, t)) * length;
    let i = 0;
    while (i < run.length - 2 && s > run[i + 1]!) i++;
    const k = (s - run[i]!) / (run[i + 1]! - run[i]! || 1);
    return lerp(points[i]![1], points[i + 1]![1], k);
  };
  const side = (hand: 1 | -1): Side => {
    const order = hand > 0 ? points : points.toReversed();
    const samples = order.map(([x, , z], i): [number, number, number, number] => {
      const a = order[Math.max(0, i - 1)]!;
      const b = order[Math.min(order.length - 1, i + 1)]!;
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const l = Math.hypot(dx, dz) || 1;
      return [x, z, -dz / l, dx / l];
    });
    const path = new Path(samples);
    return { path, at: (t) => (hand > 0 ? t : 1 - t) * length };
  };
  const half = width / 2;
  // Planted edges outside the railing make the bridge wider than its street.
  const green = grand ? 1 : 0.42;
  const shell: Paint = timber
    ? paint('timber', [1.1, 0.95, 0.8], 0.4)
    : paint(grand ? 'ceramic' : 'limestone', [1, 0.97, 0.91], 0.35);
  const columns = Math.max(3, Math.ceil(length / [1, 2.2, 5, 12][lod]!));
  // The belly is thin in the middle and grows towards the banks.
  const belly = (t: number): number => {
    const k = Math.abs(2 * t - 1);
    return grand ? 1 + 5.2 * k ** 3.2 : (timber ? 0.4 : 0.5) + 2.6 * k ** 2.4;
  };
  const section = (t: number): readonly (readonly [o: number, y: number])[] => {
    const b = belly(t);
    const w = half + green;
    return lod < 2
      ? [
          [0, -b],
          [half * 0.6, -b * 0.96],
          [w * 0.88, -b * 0.62 - 0.1],
          [w, -0.34],
          [w + 0.1, -0.06],
          [w + 0.06, 0.22],
          [w - 0.04, 0.3],
          [w - 0.14, 0.1],
        ]
      : [
          [0, -b],
          [w, -0.3],
          [w, 0.25],
        ];
  };
  const pen = new Pen(out, side(1).path);
  for (const hand of [1, -1] as const) {
    const { path } = side(hand);
    pen.on(path, () => {
      const share = (j: number): number => (hand > 0 ? j / columns : 1 - j / columns);
      const s = (j: number): number => (j / columns) * length;
      const level = (j: number): number => deck(share(j));
      const rows = section(0).length - 1;
      use(pen, shell, 0.95, 0.4);
      const parts = Array.from({ length: columns + 1 }, (_, j) => section(share(j)));
      pen.grid(
        rows,
        columns,
        (i, j): Spot => {
          const [o, y] = parts[j]![i]!;
          return [s(j), level(j) + y, o];
        },
        (i) => (i === 0 ? 0.35 : i === 1 ? 0.45 : i === 2 ? 0.7 : 1),
      );
      if (lod === 0) {
        // Closes both ends, which show from the water where the bank is low.
        for (const [j, facing] of [
          [0, -1],
          [columns, 1],
        ] as const) {
          const rim = parts[j]!.slice(0, -1);
          const [first, ...others] = [[0, 0] as const, ...rim].map(([o, y]) =>
            pen.v(s(j), level(j) + y, o, facing, 0, 0, o, y, 0.5),
          ) as [number, ...number[]];
          for (let i = 1; i < others.length; i++) {
            const [a, b] = [others[i - 1]!, others[i]!];
            if (facing < 0) pen.out.triangle(first, a, b);
            else pen.out.triangle(first, b, a);
          }
        }
      }
      // Half of the deck. Wide bridges have a timber walk on each side of the road.
      const walk = grand && lod < 2 ? half - 2.6 : 0;
      use(pen, paint(grand && lod > 1 ? 'paving' : 'timber', [1, 0.95, 0.9], 0.5), 0.95, 0.3);
      pen.grid(1, columns, (i, j): Spot => [s(j), level(j), i === 0 ? half + 0.06 : walk]);
      if (walk > 0) {
        use(pen, paint('paving', [1, 0.97, 0.92], 0.4), 0.95, 0.3);
        pen.grid(1, columns, (i, j): Spot => [s(j), level(j), i === 0 ? walk : 0]);
        use(pen, shell, 1, 0.2);
        pen.grid(1, columns, (i, j): Spot => [s(j), level(j) + 0.012, walk + 0.16 - 0.32 * i]);
        use(pen, LIGHT, 1, 0.5);
        pen.grid(1, columns, (i, j): Spot => [s(j), level(j) + 0.02, walk + 0.025 - 0.05 * i]);
      }
      if (grand) drawArch(pen, length, deck, hand, half + green, lod);
      if (lod === 3) return;
      const seed = points[0]![0] + hand;
      const grown = growOnEdge(pen, length, (t) => deck(share(t * columns)), half, green, seed);
      const soil = grown
        ? paint('earth', [0.62, 0.55, 0.5], 0.4)
        : paint('planter', [1, 1, 1], 0.5);
      use(pen, soil, 0.92, 0.5);
      const beds = lod === 0 ? 3 : 1;
      pen.grid(beds, columns, (i, j): Spot => {
        const wave = (grand ? 0.34 : 0.2) + 0.1 * Math.sin(j * 1.7 + i + seed);
        // Real plants stand in low soil.
        const mound = i === 0 ? 0.12 : i === beds ? -0.02 : grown ? 0.14 : wave;
        return [s(j), level(j) + mound, lerp(half + green - 0.12, half + 0.02, i / beds)];
      });
      drawParapet(pen, bridge, columns, s, level, half, lod);
      if (lod === 0) {
        if (!grown) drawTrails(pen, columns, s, level, half + green + 0.1, seed);
        use(pen, LIGHT, 1, 0.55);
        pen.grid(1, columns, (i, j): Spot => [
          s(j),
          level(j) - 0.2 + 0.035 * i,
          half + green + 0.055 + 0.012 * i,
        ]);
      }
    });
  }
}

/** Handrail with slim posts and panes of glass, or timber bars on small bridges. */
function drawParapet(
  pen: Pen,
  { grand, timber }: Bridge,
  columns: number,
  s: (j: number) => number,
  level: (j: number) => number,
  o: number,
  lod: number,
): void {
  const rail = 1.06;
  const line = Array.from({ length: columns + 1 }, (_, j): Spot => [s(j), level(j) + rail, o]);
  use(pen, timber ? paint('timber', [1.2, 1, 0.8], 0.3) : paint('brass', [1, 1, 1], 0.25), 0.95);
  pen.tube(line, timber ? 0.05 : 0.035, lod === 0 ? 6 : 3);
  if (lod > 0) return;
  use(pen, timber ? paint('timber') : paint('iron', [1, 1, 1], 0.3), 0.9);
  const bars = timber || !grand ? 5 : 1;
  for (let j = 0; j < columns; j++) {
    for (let k = 0; k < bars; k++) {
      const t = k / bars;
      const y = lerp(level(j), level(j + 1), t);
      drawPost(pen, lerp(s(j), s(j + 1), t), y, y + rail, o, k === 0 ? 0.026 : 0.012);
    }
  }
  if (!grand) return;
  use(pen, paint('glass', [1, 1, 1], 0.1), 0.95);
  pen.grid(1, columns, (i, j): Spot => [s(j), level(j) + 0.1 + 0.84 * i, o]);
  // The same panes as seen from the deck
  pen.grid(1, columns, (i, j): Spot => {
    const k = columns - j;
    return [s(k), level(k) + 0.1 + 0.84 * i, o - 0.01];
  });
}

/**
 * Low flowers and hanging plants along one side. `deck` gives the height from 0 to 1 along it.
 * Returns false where the caller has to model the plants.
 */
function growOnEdge(
  pen: Pen,
  length: number,
  deck: (t: number) => number,
  half: number,
  green: number,
  seed: number,
): boolean {
  const { plants } = pen.out;
  if (!plants) return false;
  const rng = new Random(Math.round(seed * 97) + 5381);
  const low = rng.pick([
    ['lavender', 'fern', 'daisy'],
    ['hydrangea', 'fern', 'lavender'],
    ['broom', 'daisy', 'fern'],
  ] as const satisfies readonly (readonly PlantKind[])[]);
  const put = (
    kind: PlantKind,
    s: number,
    y: number,
    o: number,
    high: number,
    turn: number,
  ): void => {
    pen.path.locate(s);
    const { px, pz, ax, az } = pen.path;
    const size = PLANT_SIZE[kind];
    // Rather many small plants than few that reach into the way.
    const scale = Math.min(1, Math.max(high / size.height, 0.36), (green * 1.5) / size.radius);
    plants.push({
      kind,
      x: px + ax * o,
      y: deck(s / length) + y,
      z: pz + az * o,
      yaw: Math.atan2(az, ax) + turn,
      scale,
      stretch: Math.min(1.6, high / (size.height * scale)),
      seed: rng.next(),
    });
  };
  for (let s = 0.4; s < length - 0.4; s += rng.range(0.22, 0.4)) {
    const drift = Math.sin(s * 0.55 + seed) + rng.range(-0.5, 0.5);
    const kind = low[drift > 0.35 ? 0 : drift > -0.4 ? 1 : 2];
    put(kind, s, 0.06, half + green * 0.52, rng.range(0.4, 0.66), rng.range(0, 6.28));
  }
  for (let s = 0.6; s < length - 0.6; s += rng.range(0.7, 1.5)) {
    const patch = Math.sin(s * 0.83 + seed) + 0.55 * Math.sin(s * 0.31 + seed * 3);
    if (patch < -0.35) continue;
    put(
      'trailing',
      s,
      0.14,
      half + green + 0.06,
      0.6 + 0.5 * patch + rng.range(0, 0.5),
      rng.range(-0.2, 0.2),
    );
  }
  return true;
}

/** Plants that hang over the edge in some places. */
function drawTrails(
  pen: Pen,
  columns: number,
  s: (j: number) => number,
  level: (j: number) => number,
  o: number,
  seed: number,
): void {
  use(pen, paint('planter', [1, 1, 1], 0.5), 0.95, 0.5);
  const fine = 3;
  const count = columns * fine;
  const fall = (j: number): number => {
    const t = j / fine;
    const patch = Math.sin(t * 0.83 + seed) + 0.55 * Math.sin(t * 2.1 + seed * 3);
    return Math.max(0, patch) * (0.38 + 0.3 * Math.sin(j * 2.4 + seed));
  };
  const spot = (j: number, y: number, out: number): Spot => {
    const i = Math.min(columns - 1, Math.floor(j / fine));
    const t = j / fine - i;
    return [lerp(s(i), s(i + 1), t), lerp(level(i), level(i + 1), t) + y, out];
  };
  for (let from = 0; from < count; from++) {
    if (fall(from + 1) === 0) continue;
    let to = from + 1;
    while (to < count && fall(to) > 0) to++;
    const start = from;
    pen.grid(3, to - from, (i, k): Spot => {
      const j = start + k;
      const drop = k === 0 || j === to ? 0.02 : fall(j);
      if (i === 3) return spot(j, 0.3, o - 0.3);
      if (i === 2) return spot(j, 0.34, o - 0.02);
      if (i === 1) return spot(j, 0.1 - drop * 0.4, o + 0.1);
      return spot(j, 0.08 - drop, o + 0.04);
    });
    from = to;
  }
}

/** Slender arch that leans over the street and holds the deck with thin cables. */
function drawArch(
  pen: Pen,
  length: number,
  deck: (t: number) => number,
  hand: number,
  edge: number,
  lod: number,
): void {
  const steps = [22, 12, 6, 5][lod]!;
  const base = Math.min(deck(0), deck(1)) - 2.2;
  const crown = deck(0.5) + 7.4;
  const point = (t: number): Spot => {
    const h = 1 - Math.abs(2 * t - 1) ** 2.1;
    return [length * (0.015 + 0.97 * t), base + (crown - base) * h, edge + 0.55 - 2.1 * h * h];
  };
  const line = Array.from({ length: steps + 1 }, (_, i) => point(i / steps));
  use(pen, paint('ceramic', [1, 0.98, 0.94], 0.2), 1, 0.2);
  pen.tube(line, lod === 0 ? 0.42 : 0.4, [9, 5, 5, 3][lod]!);
  if (lod >= 2) return;
  if (lod === 0) {
    use(pen, LIGHT, 1, 0.7);
    pen.tube(
      line.slice(3, -3).map(([s, y, o]): Spot => [s, y - 0.4, o - 0.12]),
      0.035,
      4,
    );
  }
  use(pen, paint('iron', [1.4, 1.4, 1.4], 0.1), 1);
  const cables = Math.round(length / 2.6);
  for (let i = 1; i < cables; i++) {
    const t = i / cables;
    const [s, y, o] = point(t);
    const low = deck(hand > 0 ? s / length : 1 - s / length) + 0.25;
    if (y - low < 1.2) continue;
    pen.tube(
      [
        [s, low, edge - 0.08],
        [s, y, o],
      ],
      0.022,
      3,
    );
  }
}
