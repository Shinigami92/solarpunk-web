import { designBuilding } from '../world/architecture/styles.ts';
import { lotHeight } from '../world/greybox.ts';
import { lotsOverlap, type Lot } from '../world/plan/buildings.ts';
import { DISTRICTS, HALF, SITES, START, type DistrictId } from '../world/plan/layout.ts';
import { beforePaths } from '../world/plan/paths.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { measureRoom, type Room } from '../world/rooms/room.ts';
import { SpatialHash } from '../world/plan/raster.ts';
import { CLEARINGS, districtAt } from '../world/plan/streets.ts';
import { Random } from '../world/random.ts';
import { roofDecks, type RoofDeck } from './roof-decks.ts';
import { terracePlaces } from './towers.ts';

const SEED = 6021;

/** Radius that blooms around a green heart. */
export const BLOOM_RADIUS = 85;
export const SEEDS_PER_DISTRICT = 11;
export const HEARTS_PER_DISTRICT = 10;
/** Where the rings of the first flight end. */
const LANDING = { x: 151, z: -309 };
/** Number of roofs that the vine crosses. */
export const VINE_LENGTH = 6;

/** Seeds on towers lie on terraces of skyscrapers, reached by lift and glider. */
export type SeedPlace = 'street' | 'roof' | 'hidden' | 'tower';

export interface Seed {
  id: number;
  district: DistrictId;
  place: SeedPlace;
  x: number;
  y: number;
  z: number;
}

/** A dormant planter. A seed makes the block around it bloom. */
export interface Heart {
  id: number;
  district: DistrictId;
  x: number;
  y: number;
  z: number;
}

/** A wooden lattice on a front wall that leads to the roof. */
export interface Trellis {
  /** Foot of the trellis at the wall. */
  x: number;
  z: number;
  bottom: number;
  top: number;
  /** Direction from the wall to the street. */
  facing: number;
}

export interface Goals {
  seeds: Seed[];
  hearts: Heart[];
  trellises: Trellis[];
  /** Blossoms on the roofs around the garden site, in the order of the vine. */
  vine: { x: number; y: number; z: number }[];
  /** Decks between these roofs. */
  decks: RoofDeck[];
}

interface Spot {
  x: number;
  y: number;
  z: number;
}

/** Picks spots one by one, each time the best of several random candidates with enough distance. */
function spread(
  rng: Random,
  candidates: readonly Spot[],
  count: number,
  taken: Spot[],
  gap: number,
): Spot[] {
  const result: Spot[] = [];
  for (let distance = gap; result.length < count && distance > 8; distance *= 0.8) {
    for (let attempt = 0; attempt < 400 && result.length < count; attempt++) {
      if (candidates.length === 0) return result;
      const spot = rng.pick(candidates);
      if (taken.some((t) => Math.hypot(t.x - spot.x, t.z - spot.z) < distance)) continue;
      taken.push(spot);
      result.push(spot);
    }
  }
  return result;
}

const outsideClearings = (x: number, z: number, margin: number): boolean =>
  CLEARINGS.every((c) => Math.hypot(c.x - x, c.z - z) > c.radius + margin);

function inside(lot: Lot, x: number, z: number, margin: number): boolean {
  const fx = Math.cos(lot.facing);
  const fz = Math.sin(lot.facing);
  const dx = x - lot.x;
  const dz = z - lot.z;
  return (
    Math.abs(dx * fx + dz * fz) < lot.depth / 2 + margin &&
    Math.abs(dz * fx - dx * fz) < lot.width / 2 + margin
  );
}

export function createGoals(plan: CityPlan): Goals {
  const rng = new Random(SEED);
  const buildings = plan.lots.filter(({ floors }) => floors > 0);
  const terraces = buildings.filter(({ roof }) => roof === 'terrace');
  const near = new SpatialHash<Lot>(32);
  for (const lot of buildings) near.add(lot.x, lot.z, lot);
  const free = (x: number, z: number, margin: number): boolean =>
    plan.water.edge.sample(x, z) > 2 && !near.some(x, z, 24, (lot) => inside(lot, x, z, margin));

  const spots = new Map<DistrictId, Record<SeedPlace | 'heart', Spot[]>>(
    DISTRICTS.map(({ id }) => [id, { street: [], roof: [], hidden: [], tower: [], heart: [] }]),
  );
  const put = (kind: SeedPlace | 'heart', x: number, y: number, z: number): void => {
    spots.get(districtAt(x, z).id)![kind].push({ x, y, z });
  };

  const { height, streetEdge } = beforePaths(plan);
  for (const { line, y, width, bridge, closed } of plan.streets) {
    if (closed) continue;
    for (let i = 3; i < line.x.length - 3; i += 3) {
      const x = line.x[i]!;
      const z = line.z[i]!;
      if (bridge[i] || !outsideClearings(x, z, 12)) continue;
      put('street', x, y[i]!, z);
      // Hearts stand at the roadside, where everybody passes them.
      const dx = line.x[i + 1]! - line.x[i - 1]!;
      const dz = line.z[i + 1]! - line.z[i - 1]!;
      const length = Math.hypot(dx, dz) || 1;
      for (const side of [-1, 1]) {
        const offset = (width / 2 + 1.3) * side;
        const hx = x - (dz / length) * offset;
        const hz = z + (dx / length) * offset;
        if (free(hx, hz, 1.4) && streetEdge.sample(hx, hz) > 0.6) {
          put('heart', hx, plan.height.sample(hx, hz), hz);
        }
      }
    }
  }
  for (const lot of terraces) {
    if (lot.floors <= 4) put('roof', lot.x, lot.y + lotHeight(lot.floors), lot.z);
  }
  for (const lot of buildings) {
    if (lot.roof !== 'tower') continue;
    for (const { x, y, z } of terracePlaces(lot)) if (y > lot.y + 24) put('tower', x, y, z);
  }
  for (let x = -HALF + 70; x < HALF - 70; x += 9) {
    for (let z = -HALF + 70; z < HALF - 90; z += 9) {
      const edge = streetEdge.sample(x, z);
      if (edge < 15 || edge > 46 || !free(x, z, 2) || !outsideClearings(x, z, 6)) continue;
      const slope = Math.hypot(
        height.sample(x + 2, z) - height.sample(x - 2, z),
        height.sample(x, z + 2) - height.sample(x, z - 2),
      );
      if (height.sample(x, z) > 0.8 && slope < 2) put('hidden', x, plan.height.sample(x, z), z);
    }
  }

  const seeds: Seed[] = [];
  const hearts: Heart[] = [];
  const takenSeeds: Spot[] = [];
  const takenHearts: Spot[] = [];
  for (const { id: district, reach } of DISTRICTS) {
    const options = spots.get(district)!;
    for (const spot of spread(rng, options.heart, HEARTS_PER_DISTRICT, takenHearts, reach * 0.36)) {
      hearts.push({ id: hearts.length, district, ...spot });
    }
    const high = options.tower.length >= 8 ? 3 : 0;
    const counts: [SeedPlace, number][] = [
      ['street', 4],
      ['tower', high],
      ['roof', 4 - Math.min(high, 2)],
      ['hidden', SEEDS_PER_DISTRICT - 8 - Math.max(0, high - 2)],
    ];
    for (const [place, count] of counts) {
      for (const spot of spread(rng, options[place], count, takenSeeds, reach * 0.34)) {
        seeds.push({ id: seeds.length, district, place, ...spot });
      }
    }
  }
  // The first seed and the first heart lie on the way that the player sees at the start.
  const ahead = (distance: number, side: number): Spot => {
    const fx = -Math.sin(START.yaw);
    const fz = -Math.cos(START.yaw);
    const x = START.x + fx * distance - fz * side;
    const z = START.z + fz * distance + fx * side;
    return { x, y: plan.height.sample(x, z), z };
  };
  const nearest = <T extends Spot & { district: DistrictId }>(items: readonly T[]): T => {
    const home = districtAt(START.x, START.z).id;
    const distance = (item: T): number => Math.hypot(item.x - START.x, item.z - START.z);
    return items
      .filter((item) => item.district === home)
      .reduce((a, b) => (distance(a) < distance(b) ? a : b));
  };
  const firstSeed = nearest(seeds.filter(({ place }) => place === 'street'));
  const firstHeart = nearest(hearts);
  Object.assign(firstSeed, ahead(13, -0.8));
  Object.assign(firstHeart, ahead(27, -4.5));
  // The next pair waits at the skyscraper where the first flight ends.
  const landing = buildings
    .filter(({ roof }) => roof === 'tower')
    .reduce((a, b) =>
      Math.hypot(a.x - LANDING.x, a.z - LANDING.z) < Math.hypot(b.x - LANDING.x, b.z - LANDING.z)
        ? a
        : b,
    );
  const front = {
    x: landing.x + Math.cos(landing.facing) * (landing.depth / 2 + 4),
    z: landing.z + Math.sin(landing.facing) * (landing.depth / 2 + 4),
  };
  const area = spots.get(districtAt(front.x, front.z).id)!;
  const bring = <T extends Seed | Heart>(items: readonly T[], places: readonly Spot[]): void => {
    const gap = (spot: Spot): number => Math.hypot(spot.x - front.x, spot.z - front.z);
    const closest = <S extends Spot>(list: readonly S[]): S =>
      list.reduce((a, b) => (gap(a) < gap(b) ? a : b));
    const spot = closest(places.filter((place) => gap(place) > 7));
    Object.assign(closest(items), spot);
  };
  const home = districtAt(front.x, front.z).id;
  bring(
    hearts.filter((heart) => heart.district === home && heart !== firstHeart),
    area.heart,
  );
  bring(
    seeds.filter((seed) => seed.district === home && seed.place === 'street' && seed !== firstSeed),
    area.street,
  );

  // Nobody plants a flower around a lamp. Each one moves a few steps along the street.
  const lamps = new SpatialHash<Spot>(16);
  for (const lamp of plan.lamps) lamps.add(lamp.x, lamp.z, lamp);
  const lit = ({ x, z }: Spot, margin: number): boolean =>
    lamps.some(x, z, margin, (lamp) => Math.hypot(lamp.x - x, lamp.z - z) < margin);
  const stepAside = (items: readonly Spot[], kind: 'heart' | 'street', margin: number): void => {
    for (const item of items) {
      if (!lit(item, margin)) continue;
      const gap = (spot: Spot): number => Math.hypot(spot.x - item.x, spot.z - item.z);
      const others = spots.get(districtAt(item.x, item.z).id)![kind];
      const open = others.filter((spot) => gap(spot) < 30 && !lit(spot, margin));
      if (open.length > 0)
        Object.assign(
          item,
          open.reduce((x, y) => (gap(x) < gap(y) ? x : y)),
        );
    }
  };
  stepAside(hearts, 'heart', 2.8);
  stepAside(
    seeds.filter(({ place }) => place === 'street'),
    'street',
    1.6,
  );

  // Its lift leads to a sky garden, where the next seed waits.
  const garden = terracePlaces(landing).at(-1);
  const high = seeds.filter(({ place }) => place === 'tower');
  if (garden && !high.some(({ x, z }) => x === garden.x && z === garden.z)) {
    const gap = (seed: Seed): number => Math.hypot(seed.x - garden.x, seed.z - garden.z);
    const own = high.filter(({ district }) => district === home);
    if (own.length > 0)
      Object.assign(
        own.reduce((a, b) => (gap(a) < gap(b) ? a : b)),
        garden,
      );
  }

  const vineLots = findRoofTrail(terraces);
  const access = new Set<Lot>([vineLots[0]!]);
  for (const seed of seeds) {
    if (seed.place !== 'roof') continue;
    const lot = buildings.find(({ x, z }) => x === seed.x && z === seed.z);
    if (lot) access.add(lot);
  }
  for (const lot of terraces) if (lot.seed % 4 === 0) access.add(lot);
  const trellises = [...access].map((lot): Trellis => {
    const side = (lot.width / 2 - 1.1) * (lot.seed % 2 === 0 ? 1 : -1);
    const fx = Math.cos(lot.facing);
    const fz = Math.sin(lot.facing);
    const x = lot.x + (fx * lot.depth) / 2 - fz * side;
    const z = lot.z + (fz * lot.depth) / 2 + fx * side;
    const bottom = plan.height.sample(x + fx * 0.4, z + fz * 0.4);
    return { x, z, bottom, top: lot.y + lotHeight(lot.floors), facing: lot.facing };
  });
  const vine = vineLots.map((lot) => ({ x: lot.x, y: lot.y + lotHeight(lot.floors), z: lot.z }));
  const decks = roofDecks(vineLots, (lot) => lot.y + lotHeight(lot.floors));
  return { seeds, hearts, trellises, vine, decks };
}

/** A chain of neighbouring roofs near the garden site that can be walked, jumped and climbed. */
function findRoofTrail(buildings: readonly Lot[]): Lot[] {
  const site = SITES.find(({ id }) => id === 'garden')!;
  const roof = (lot: Lot): number => lot.y + lotHeight(lot.floors);
  const close = buildings.filter((lot) => Math.hypot(lot.x - site.x, lot.z - site.z) < 130);
  const next = (lot: Lot, used: readonly Lot[]): Lot[] =>
    close.filter(
      (other) =>
        !used.includes(other) &&
        lotsOverlap(lot, other, 2.6) &&
        roof(other) - roof(lot) < 3.5 &&
        roof(lot) - roof(other) < 7.5,
    );
  const byDistance = close.toSorted(
    (a, b) => Math.hypot(a.x - site.x, a.z - site.z) - Math.hypot(b.x - site.x, b.z - site.z),
  );
  let best: Lot[] = [];
  const extend = (trail: Lot[]): void => {
    if (trail.length > best.length) best = trail;
    if (best.length >= VINE_LENGTH) return;
    for (const lot of next(trail.at(-1)!, trail)) {
      extend([...trail, lot]);
      if (best.length >= VINE_LENGTH) return;
    }
  };
  for (const lot of byDistance.slice(0, 24)) {
    extend([lot]);
    if (best.length >= VINE_LENGTH) break;
  }
  return best;
}

/** Creates the lookup that tells the player whether a trellis is within reach. */
export function ladderTest(
  trellises: readonly Trellis[],
): (x: number, y: number, z: number, yaw: number) => boolean {
  const cells = new SpatialHash<Trellis>(16);
  for (const trellis of trellises) cells.add(trellis.x, trellis.z, trellis);
  return (x, y, z, yaw) =>
    cells.some(x, z, 2, (t) => {
      if (y < t.bottom - 1 || y > t.top) return false;
      // Whoever only walks along the wall stays on the ground.
      const away = -Math.sin(yaw) * Math.cos(t.facing) - Math.cos(yaw) * Math.sin(t.facing);
      if (away > -0.3) return false;
      const dx = x - t.x;
      const dz = z - t.z;
      const out = dx * Math.cos(t.facing) + dz * Math.sin(t.facing);
      const side = dz * Math.cos(t.facing) - dx * Math.sin(t.facing);
      return out > -0.2 && out < 1 && Math.abs(side) < 0.9;
    });
}

/** Reach of the hands in front of a wall. */
const WALL_REACH = 0.85;

/** Up to this height nobody climbs beside an open door, but walks in. */
const OPEN_DOOR = 2.9;

/** Creates the lookup for walls that can be climbed anywhere, when the player faces them. */
export function wallTest(
  lots: readonly Lot[],
): (x: number, y: number, z: number, yaw: number) => Lot | undefined {
  const cells = new SpatialHash<Lot>(32);
  const doors = new Map<Lot, Room['door']>();
  for (const lot of lots) {
    if (lot.floors === 0 || lot.roof === 'tower') continue;
    cells.add(lot.x, lot.z, lot);
    if (lot.room) doors.set(lot, measureRoom(designBuilding(lot)).door);
  }
  return (x, y, z, yaw) => {
    let found: Lot | undefined;
    cells.some(x, z, 40, (lot) => {
      if (y < lot.y - 2 || y > lot.y + lotHeight(lot.floors)) return false;
      const c = Math.cos(lot.facing);
      const s = Math.sin(lot.facing);
      const along = (x - lot.x) * c + (z - lot.z) * s;
      const side = (z - lot.z) * c - (x - lot.x) * s;
      const front = Math.abs(along) - lot.depth / 2;
      const flank = Math.abs(side) - lot.width / 2;
      const gap = Math.max(front, flank);
      if (gap < -0.3 || gap > WALL_REACH) return false;
      const door = doors.get(lot);
      if (door && along > 0 && y < lot.y + OPEN_DOOR && Math.abs(side - door.z) < door.half + 0.35)
        return false;
      const lookX = -Math.sin(yaw);
      const lookZ = -Math.cos(yaw);
      const inward =
        front > flank
          ? -Math.sign(along) * (lookX * c + lookZ * s)
          : -Math.sign(side) * (lookZ * c - lookX * s);
      if (inward < 0.7) return false;
      found = lot;
      return true;
    });
    return found;
  };
}
