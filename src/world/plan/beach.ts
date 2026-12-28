import { fbm2, lerp, noise2, Random, smoothstep } from '../random.ts';
import type { Furniture } from '../street/furniture.ts';
import { footprint } from '../street/kinds.ts';
import type { Lot } from './buildings.ts';
import { TERRAIN_HALF } from './layout.ts';
import { CELL, type Raster, SIDE } from './raster.ts';

const SEED = 6151;
/** Width of the dry sand, and how high the beach rises over it. */
const WIDTH = 44;
const TOP = 1.55;

/** The line where the sea touches the land in the south, as z for every x. */
export function shoreAt(x: number): number {
  return 1000 + fbm2(x / 170, 3, SEED, 2) * 34 + noise2(x / 37, 9, SEED + 1) * 5;
}

/** From 0 on the meadow to 1 on the sand. */
export function sandAt(x: number, z: number): number {
  const inland = z - shoreAt(x) + noise2(x / 11, z / 11, SEED + 2) * 7;
  return smoothstep(-WIDTH - 15, -WIDTH - 5, inland);
}

/** Height of the beach: a low dune, flat sand, and shallow water in front of it. */
function profile(x: number, z: number, out: number): number {
  const dry = TOP * Math.min(1, Math.max(0, -out) / WIDTH) ** 0.9;
  const dune =
    (0.75 + noise2(x / 21, z / 40, SEED + 3) * 0.9) * Math.exp(-(((out + WIDTH + 6) / 7.5) ** 2));
  const wet = out > 0 ? lerp(-0.042 * out, -5, smoothstep(22, 105, out)) : 0;
  return dry + Math.max(0, dune) + wet;
}

interface Taken {
  water: Raster;
  street: Raster;
  lots: readonly Lot[];
}

/** Lets the land run out into the sea. Streets, houses and the bed of the river keep their height. */
export function layBeach(height: Raster, { water, street, lots }: Taken): void {
  const houses = lots.filter(({ z }) => z > 850);
  for (let iz = Math.floor((880 + TERRAIN_HALF) / CELL); iz < SIDE; iz++) {
    const z = iz * CELL - TERRAIN_HALF;
    for (let ix = 0; ix < SIDE; ix++) {
      const x = ix * CELL - TERRAIN_HALF;
      // Hills at the sides of the city need a longer way down than the meadow.
      const hills = 130 * smoothstep(930, 1100, Math.abs(x));
      const out = z - shoreAt(x);
      if (out < -WIDTH - 24 - hills) continue;
      const cell = iz * SIDE + ix;
      let share = smoothstep(-WIDTH - 24 - hills, -WIDTH + 2, out);
      share *= smoothstep(1, 14, street.data[cell]!);
      for (const lot of houses) {
        const gap = Math.hypot(lot.x - x, lot.z - z) - Math.hypot(lot.width, lot.depth) / 2;
        share *= smoothstep(1, 12, gap);
      }
      const land = height.data[cell]!;
      const beach = profile(x, z, out);
      const river = smoothstep(4, -4, water.data[cell]!);
      height.data[cell] = lerp(land, lerp(beach, Math.min(land, beach), river), share);
    }
  }
}

interface Ground {
  height: Raster;
  streetEdge: Raster;
  water: { edge: Raster };
  lots: readonly Lot[];
}

/** Things that people leave on the beach: seats, boats, driftwood, a fire and a city of sand. */
export function planBeach(
  { height, streetEdge, water, lots }: Ground,
  others: readonly Furniture[],
): Furniture[] {
  const rng = new Random(SEED);
  const items: Furniture[] = [];
  const near = others.filter(({ z }) => z > 900);
  const reachOf = ({ kind, size }: Pick<Furniture, 'kind' | 'size'>): number => {
    const { hx, hz } = footprint(kind, size);
    return Math.hypot(hx, hz);
  };
  /** `up` counts from the waterline towards the land. The front looks to the sea. */
  const put = (kind: string, x: number, up: number, turn = 0, size?: number): void => {
    const z = shoreAt(x) - up;
    const seed = rng.next();
    const reach = reachOf({ kind, ...(size !== undefined && { size }) });
    if (streetEdge.sample(x, z) < reach + 1 || water.edge.sample(x, z) < reach + 4) return;
    const hit = (spot: { x: number; z: number }, gap: number): boolean =>
      Math.hypot(spot.x - x, spot.z - z) < gap;
    if ([...near, ...items].some((item) => hit(item, reachOf(item) + reach + 0.6))) return;
    if (lots.some((lot) => hit(lot, Math.hypot(lot.width, lot.depth) / 2 + reach + 1))) return;
    const angle = Math.PI / 2 + turn;
    const { hx, hz } = footprint(kind, size);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    // The foot of every object is deep enough to stand on its highest corner.
    let y = height.sample(x, z);
    for (const a of [-hx, 0, hx]) {
      for (const b of [-hz, 0, hz]) {
        y = Math.max(y, height.sample(x + a * c - b * s, z + a * s + b * c));
      }
    }
    items.push({ kind, x, y, z, angle, seed, ...(size !== undefined && { size }) });
  };
  // The liveliest part lies where the space elevator stands straight ahead.
  put('sandcity', 331, 9.5, 0.2);
  put('beachfire', 356, 26);
  for (const [x, up] of [
    [268, 21],
    [281, 24],
    [294, 20.5],
    [307, 23],
    [374, 21],
    [387, 23.5],
    [401, 20],
    [519, 22],
    [534, 20],
    [165, 21],
    [150, 23],
  ] as const) {
    put('sunbeds', x, up, rng.range(-0.16, 0.16));
  }
  for (const [x, up, turn] of [
    [236, 12, 0.35],
    [241.5, 12.8, 0.2],
    [452, 11.5, -0.5],
    [-120, 12, 0.6],
  ] as const) {
    put('rowboat', x, up, turn);
  }
  for (const x of [250, 322, 344, 420, 480, 560, 90, -40, -210]) {
    put('bench', x, 34, rng.range(-0.1, 0.1));
  }
  for (let x = -880; x < 900; x += rng.range(34, 90)) {
    if (x > 255 && x < 410) continue;
    put('driftwood', x, rng.range(5, 17), rng.range(-1, 1) + Math.PI / 2, rng.range(0.7, 1.35));
  }
  return items;
}
