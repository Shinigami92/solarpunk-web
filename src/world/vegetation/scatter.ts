import { paintedWalls } from '../architecture/building.ts';
import { designBuilding, type Design } from '../architecture/styles.ts';
import type { Quay } from '../architecture/quay.ts';
import { CHUNK_SIZE, chunkOrigin } from '../chunks.ts';
import type { Lot } from '../plan/buildings.ts';
import { sandAt, shoreAt } from '../plan/beach.ts';
import { HALF, START, TERRAIN_HALF, WATER_LEVEL, type DistrictId } from '../plan/layout.ts';
import { createGoals } from '../../gameplay/goals.ts';
import { createTowerLifts } from '../../gameplay/towers.ts';
import type { CityPlan } from '../plan/plan.ts';
import { SpatialHash } from '../plan/raster.ts';
import { CLEARINGS, districtAt } from '../plan/streets.ts';
import { clamp, fbm2, hash, lerp, noise2, Random, smoothstep } from '../random.ts';
import { footprint } from '../street/kinds.ts';
import { PORT } from '../life/skyport.ts';
import { isStation, nearPlatform, type Station } from '../life/stations.ts';
import { buildTracks } from '../life/tram.ts';
import type { Furniture } from '../street/furniture.ts';
import { MOST_LEAN, PLANT_SIZE, TREE_KINDS, type PlantKind, type PlantPlacement } from './kinds.ts';
import { bedAt, BED_HEIGHT, LEDGE_SHARE } from './ledges.ts';

const SEED = 52711;
const ON_WALLS: ReadonlySet<PlantKind> = new Set(['ivy', 'bougainvillea', 'trailing']);

/** Height of a facade. Must match the generator of the buildings. */
export const facadeHeight = (floors: number): number => floors * 3.4 + 0.6;

/** Half of the width that a front door needs. */
const DOOR = 0.95;

/** Space that a plant keeps to its surroundings, measured from its root in metres. */
interface Space {
  street: number;
  building: number;
  water: number;
}

/** Answers questions about one place. Built once per plan and then shared by all chunks. */
class Site {
  readonly plan: CityPlan;
  private readonly lots = new SpatialHash<Lot>(32);
  private readonly objects = new SpatialHash<Furniture>(16);
  private readonly rails = new SpatialHash<{ x: number; z: number }>(8);
  /** Places that the player walks up to: hearts, seeds and lifts. */
  private readonly goals = new SpatialHash<{ x: number; z: number }>(8);
  private readonly stations: readonly Station[];

  constructor(plan: CityPlan) {
    this.plan = plan;
    for (const lot of plan.lots) this.lots.add(lot.x, lot.z, lot);
    for (const item of plan.furniture) {
      if (item.kind !== 'paving') this.objects.add(item.x, item.z, item);
    }
    this.stations = plan.furniture.filter(isStation);
    const { hearts, seeds } = createGoals(plan);
    const low = seeds.filter(({ place }) => place === 'street' || place === 'hidden');
    const feet = createTowerLifts(plan).map(({ foot }) => foot);
    for (const goal of [...hearts, ...low, ...feet]) this.goals.add(goal.x, goal.z, goal);
    for (const { x, z } of buildTracks(plan)) {
      for (let i = 0; i < x.length; i++) this.rails.add(x[i]!, z[i]!, { x: x[i]!, z: z[i]! });
    }
  }

  /** Distance to the closest lot within the radius. Negative inside. */
  lotDistance(x: number, z: number, radius: number, gardens = false): number {
    let best = radius;
    // The corners of the largest lots are 24 m away from their middle.
    this.lots.some(x, z, radius + 25, (lot) => {
      if (lot.floors === 0 && !gardens) return false;
      best = Math.min(best, distanceToLot(lot, x, z));
      return false;
    });
    return best;
  }

  /** Whether furniture, a tram track or a goal of the player already takes this place. */
  taken(x: number, z: number, kind: PlantKind): boolean {
    const tree = TREE_KINDS.includes(kind);
    const wide = tree ? 2.6 : 1.7;
    const clear = tree ? 4.2 : PLANT_SIZE[kind].height > 0.7 ? 1.9 : 0;
    return (
      // Crowns would grow through the glass roofs of the tram stops.
      (tree && nearPlatform(this.stations, x, z, 2.6)) ||
      this.goals.some(x, z, clear, (g) => Math.hypot(g.x - x, g.z - z) < clear) ||
      this.rails.some(x, z, wide + 1.5, (r) => Math.hypot(r.x - x, r.z - z) < wide) ||
      this.objects.some(x, z, 14, ({ kind: object, size, angle, x: fx, z: fz }) => {
        const { hx, hz } = footprint(object, size);
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const dx = x - fx;
        const dz = z - fz;
        return Math.abs(dx * c + dz * s) < hx && Math.abs(dz * c - dx * s) < hz;
      })
    );
  }

  slope(x: number, z: number): number {
    const { height } = this.plan;
    return (
      Math.hypot(
        height.sample(x + 2, z) - height.sample(x - 2, z),
        height.sample(x, z + 2) - height.sample(x, z - 2),
      ) / 4
    );
  }

  free(x: number, z: number, space: Space, gardens = false): boolean {
    if (this.plan.streetEdge.sample(x, z) < space.street) return false;
    const shore = this.plan.water.edge.sample(x, z);
    if (shore < space.water) return false;
    if (shore < STRIP_REACH && distanceToQuay(this.plan.quays, x, z) < 0.15) return false;
    if (this.plan.height.sample(x, z) < WATER_LEVEL + 0.25) return false;
    for (const c of CLEARINGS) {
      if (Math.abs(c.x - x) < c.radius + 3 && Math.hypot(c.x - x, c.z - z) < c.radius + 1) {
        return false;
      }
    }
    return this.lotDistance(x, z, space.building + 0.01, gardens) >= space.building;
  }
}

export function distanceToLot(lot: Lot, x: number, z: number): number {
  const fx = Math.cos(lot.facing);
  const fz = Math.sin(lot.facing);
  const dx = x - lot.x;
  const dz = z - lot.z;
  const a = Math.abs(dx * fx + dz * fz) - lot.depth / 2;
  const b = Math.abs(dz * fx - dx * fz) - lot.width / 2;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b));
}

const sites = new WeakMap<CityPlan, Site>();
function siteOf(plan: CityPlan): Site {
  let site = sites.get(plan);
  if (!site) {
    site = new Site(plan);
    sites.set(plan, site);
  }
  return site;
}

type Biome = 'forest' | 'park' | 'grove' | 'terrace' | 'meadow' | 'farm' | 'wood';

/** What grows on open land. Large patches, so that every walk passes several of them. */
function biomeAt(x: number, z: number, district: DistrictId): Biome {
  const outside = Math.max(Math.abs(x), Math.abs(z)) - (HALF - 70);
  if (outside + noise2(x / 60, z / 60, SEED + 1) * 45 > 0) return 'forest';
  const patch = fbm2(x / 150, z / 150, SEED + 2, 2);
  switch (district) {
    case 'wetlands':
      return patch > 0.24 ? 'wood' : patch < -0.3 ? 'meadow' : 'farm';
    case 'terraces':
      return patch > 0.2 ? 'grove' : patch < -0.28 ? 'wood' : 'terrace';
    case 'energy':
      return patch > 0.16 ? 'wood' : patch < -0.2 ? 'grove' : 'meadow';
    case 'market':
      return patch > 0.12 ? 'grove' : 'park';
    default:
      return patch > 0.3 ? 'wood' : 'park';
  }
}

interface TreeChoice {
  kind: PlantKind;
  scale: number;
}

function forestTree(rng: Random, x: number, z: number, height: number): TreeChoice {
  const stand = noise2(x / 55, z / 55, SEED + 3);
  const cool = height > 45 ? 0.35 : 0;
  if (stand + cool > 0.22)
    return { kind: rng.chance(0.82) ? 'pine' : 'cypress', scale: rng.range(0.85, 1.3) };
  if (stand < -0.3)
    return { kind: rng.chance(0.75) ? 'olive' : 'cypress', scale: rng.range(0.9, 1.5) };
  return { kind: rng.chance(0.8) ? 'plane' : 'pine', scale: rng.range(0.7, 1.15) };
}

/** Collects the plants of one chunk. Each layer has its own random numbers. */
class Scatter {
  readonly plants: PlantPlacement[] = [];
  readonly site: Site;
  readonly x0: number;
  readonly z0: number;
  readonly cx: number;
  readonly cz: number;
  /** Trees of this chunk by position, so that they keep a distance. */
  readonly trees = new SpatialHash<{ x: number; z: number; r: number }>(16);

  constructor(site: Site, cx: number, cz: number) {
    this.site = site;
    this.cx = cx;
    this.cz = cz;
    this.x0 = chunkOrigin(cx);
    this.z0 = chunkOrigin(cz);
  }

  owns(x: number, z: number): boolean {
    return x >= this.x0 && x < this.x0 + CHUNK_SIZE && z >= this.z0 && z < this.z0 + CHUNK_SIZE;
  }

  add(
    kind: PlantKind,
    x: number,
    z: number,
    rng: Random,
    changes: Partial<PlantPlacement> = {},
  ): void {
    if (!this.owns(x, z)) return;
    this.plants.push({
      kind,
      x,
      y: this.site.plan.height.sample(x, z) - 0.03,
      z,
      yaw: rng.range(0, Math.PI * 2),
      scale: 1,
      stretch: rng.range(0.9, 1.12),
      seed: rng.next(),
      ...changes,
    });
  }

  /** Trees grow with some distance to each other. The crown may touch a neighbour a little. */
  tree(kind: PlantKind, x: number, z: number, scale: number, rng: Random, overlap = 0.35): boolean {
    if (!this.owns(x, z)) return false;
    const { radius, height } = PLANT_SIZE[kind];
    const r = radius * scale;
    // Walls have windows, so crowns keep a distance.
    const gap = Math.max(kind === 'citrus' ? 1.5 : 2.2, r * 0.6);
    if (this.site.lotDistance(x, z, 6) < gap) return false;
    if (
      this.trees.some(x, z, 16, (t) => Math.hypot(t.x - x, t.z - z) < (t.r + r) * (1 - overlap))
    ) {
      return false;
    }
    if (blocksFirstView(this.site, x, z, height * scale)) return false;
    this.trees.add(x, z, { x, z, r });
    this.add(kind, x, z, rng, { scale });
    return true;
  }

  /** Calls back for each cell of a jittered grid in this chunk. */
  grid(count: number, layer: number, visit: (x: number, z: number, rng: Random) => void): void {
    const size = CHUNK_SIZE / count;
    for (let iz = 0; iz < count; iz++) {
      for (let ix = 0; ix < count; ix++) {
        const rng = new Random(hash(SEED + layer, this.cx * count + ix, this.cz * count + iz));
        visit(
          this.x0 + (ix + rng.range(0.08, 0.92)) * size,
          this.z0 + (iz + rng.range(0.08, 0.92)) * size,
          rng,
        );
      }
    }
  }
}

/** The view after the start screen goes over the river and the city. Trees must not hide it. */
function blocksFirstView(site: Site, x: number, z: number, height: number): boolean {
  const dx = x - START.x;
  const dz = z - START.z;
  const distance = Math.hypot(dx, dz);
  if (distance > 170 || distance < 0.1) return false;
  const forward = (-Math.sin(START.yaw) * dx - Math.cos(START.yaw) * dz) / distance;
  if (forward < 0.72) return false;
  const { sample } = { sample: (a: number, b: number) => site.plan.height.sample(a, b) };
  const eye = sample(START.x, START.z) + 1.7;
  return sample(x, z) + height > eye - distance * 0.03;
}

/** Species of the rows along each avenue. Every avenue can be recognised by its trees. */
const AVENUE_TREES: Record<string, readonly PlantKind[]> = {
  'sun-avenue': ['plane'],
  'garden-road': ['jacaranda'],
  'wind-road': ['pine'],
  'farm-road': ['cherry'],
  'east-ring': ['plane', 'plane', 'jacaranda'],
  'west-ring': ['plane', 'cherry'],
};

function streetTrees(s: Scatter): void {
  const { plan } = s.site;
  for (const [index, street] of plan.streets.entries()) {
    const { line, width, kind, id, closed, bridge } = street;
    if (kind === 'lane' && !closed) continue;
    if (closed) continue;
    const spacing = kind === 'avenue' ? 11 : kind === 'promenade' ? 17 : 14;
    const wanted = AVENUE_TREES[id];
    let at = spacing / 2;
    let n = 0;
    for (let i = 1; i < line.x.length; i++) {
      const ax = line.x[i - 1]!;
      const az = line.z[i - 1]!;
      const bx = line.x[i]!;
      const bz = line.z[i]!;
      while (at <= line.at[i]!) {
        const length = line.at[i]! - line.at[i - 1]! || 1;
        const t = (at - line.at[i - 1]!) / length;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        n++;
        at += spacing;
        if (bridge[i] || !near(s, x, z, 24)) continue;
        const nx = -(bz - az) / length;
        const nz = (bx - ax) / length;
        for (const side of [-1, 1]) {
          const rng = new Random(hash(SEED + 10, index * 2 + (side + 1) / 2, n));
          if (kind === 'street' && rng.chance(0.25)) continue;
          const offset = width / 2 + 0.75;
          const px = x + nx * offset * side;
          const pz = z + nz * offset * side;
          if (
            !s.owns(px, pz) ||
            !s.site.free(px, pz, { street: 0.3, building: 0.45, water: 0.9 })
          ) {
            continue;
          }
          const room = s.site.lotDistance(px, pz, 6);
          // Doors and windows need light. Narrow strips in front of a house only get bushes.
          if (room < 2.3) continue;
          const district = districtAt(px, pz).id;
          const main = wanted ? wanted[n % wanted.length]! : streetSpecies(district, index);
          const choice = fitting([main, n % 3 ? 'citrus' : 'cypress', 'cypress'], room, rng);
          if (choice) s.tree(choice.kind, px, pz, choice.scale, rng, 0.45);
        }
      }
    }
  }
}

function streetSpecies(district: DistrictId, index: number): PlantKind {
  const pick = hash(SEED + 11, index) % 3;
  if (district === 'terraces') return (['cypress', 'olive', 'jacaranda'] as const)[pick]!;
  if (district === 'wetlands') return (['cherry', 'citrus', 'olive'] as const)[pick]!;
  if (district === 'energy') return (['pine', 'olive', 'plane'] as const)[pick]!;
  if (district === 'canals') return (['cherry', 'citrus', 'jacaranda'] as const)[pick]!;
  return (['cherry', 'jacaranda', 'citrus'] as const)[pick]!;
}

/** The first species whose crown fits between the street and the next wall. */
function fitting(kinds: readonly PlantKind[], room: number, rng: Random): TreeChoice | undefined {
  for (const kind of kinds) {
    const { radius } = PLANT_SIZE[kind];
    const size = rng.range(0.82, 1.08);
    if (radius * size * 0.72 <= room) return { kind, scale: size };
    // A young tree is better than none.
    const small = room / (radius * 0.72);
    if (small > 0.62) return { kind, scale: small };
  }
  return undefined;
}

const near = (s: Scatter, x: number, z: number, margin: number): boolean =>
  x > s.x0 - margin &&
  x < s.x0 + CHUNK_SIZE + margin &&
  z > s.z0 - margin &&
  z < s.z0 + CHUNK_SIZE + margin;

/** Point in the coordinates of a lot: `out` towards the street, `side` along the facade. */
function onLot(lot: Lot, out: number, side: number): [number, number] {
  const fx = Math.cos(lot.facing);
  const fz = Math.sin(lot.facing);
  return [lot.x + fx * out - fz * side, lot.z + fz * out + fx * side];
}

function garden(s: Scatter, lot: Lot): void {
  const rng = new Random(hash(SEED + 20, lot.seed));
  const w = lot.width / 2;
  const d = lot.depth / 2;
  const theme = rng.int(0, 3);
  const put = (
    kind: PlantKind,
    out: number,
    side: number,
    changes: Partial<PlantPlacement> = {},
  ) => {
    const [x, z] = onLot(lot, out, side);
    const { trunk } = PLANT_SIZE[kind];
    if (s.site.plan.streetEdge.sample(x, z) < Math.min(0.5, trunk)) return;
    if (!s.site.free(x, z, { street: 0.35, building: 0.3, water: 0.8 })) return;
    if (PLANT_SIZE[kind].height > 3) s.tree(kind, x, z, changes.scale ?? 1, rng, 0.5);
    else s.add(kind, x, z, rng, changes);
  };
  // A hedge at the back and the sides, with gaps, so that no garden looks fenced in.
  const hedge: PlantKind = theme === 1 ? 'hydrangea' : theme === 2 ? 'lavender' : 'laurel';
  const step = PLANT_SIZE[hedge].radius * 1.35;
  for (let side = -w + 0.7; side <= w - 0.7; side += step) {
    if (rng.chance(0.88)) put(hedge, -d + 0.8, side, { scale: rng.range(0.7, 0.95) });
  }
  for (let out = -d + 1.6; out <= d - 1.4; out += step) {
    for (const side of [-w + 0.7, w - 0.7]) {
      if (rng.chance(0.72)) put(hedge, out, side, { scale: rng.range(0.6, 0.85) });
    }
  }
  if (theme === 0) {
    put(rng.pick(['cherry', 'olive', 'jacaranda']), -d * 0.15, rng.range(-0.3, 0.3) * w, {
      scale: rng.range(0.7, 0.9),
    });
    for (let i = 0; i < 7; i++) {
      put(
        rng.pick(['hydrangea', 'daisy', 'lavender', 'fern']),
        rng.range(-0.75, 0.6) * d,
        rng.range(-0.8, 0.8) * w,
        {
          scale: rng.range(0.7, 1),
        },
      );
    }
  } else if (theme === 1) {
    for (const side of [-0.5, 0.5])
      put('citrus', -d * 0.1, side * w, { scale: rng.range(0.75, 0.95) });
    for (let i = 0; i < 9; i++) {
      put(
        rng.pick(['oleander', 'daisy', 'poppy', 'broom']),
        rng.range(-0.7, 0.7) * d,
        rng.range(-0.8, 0.8) * w,
        {
          scale: rng.range(0.6, 0.85),
        },
      );
    }
  } else {
    // Kitchen garden: beds across the lot with a path in the middle.
    const beds: PlantKind[] = ['lettuce', 'bean', 'lettuce', 'lavender', 'bean'];
    let row = 0;
    for (let out = -d + 2.2; out <= d - 1.4; out += 1.25, row++) {
      const kind = beds[(row + theme) % beds.length]!;
      const length = kind === 'lavender' ? 1.05 : 3;
      for (let side = -w + 2.2; side <= w - 2; side += length) {
        if (Math.abs(side) < 0.9) continue;
        put(kind, out, side, { yaw: lot.facing, scale: kind === 'lavender' ? 0.85 : 0.98 });
      }
    }
  }
}

/**
 * Plants that share a bed at the foot of a house. The first one has leaves all year, so that the
 * bed is never bare, and the second one brings colour when the quarter wakes up. The last two grow
 * tall and would hide the windows towards the street.
 */
const BEDS: readonly (readonly [PlantKind, PlantKind])[] = [
  ['fern', 'lavender'],
  ['hydrangea', 'fern'],
  ['fern', 'poppy'],
  ['hydrangea', 'lavender'],
  ['fern', 'daisy'],
  ['laurel', 'fern'],
  ['oleander', 'fern'],
];

/**
 * Place of the front door along the front, in the coordinates of `onLot`. Must match the bays of
 * the buildings. Fronts of glass run around round corners, so their bays do as well.
 */
export function doorAt(d: Design): number {
  const [left, right, back] = d.corners;
  const glass = d.kind === 'waves' || d.kind === 'lattice';
  const front = 2 * d.hw - left - right;
  const quarter = Math.PI / 2;
  const from =
    d.trellis < 0 ? 1.95 - left : left < 0.6 ? 0.15 : glass ? 0.2 - left * quarter : -left * 0.45;
  const beyond = right * quarter + Math.min(2.2, (2 * d.hd - right - back) * 0.35);
  const to =
    front + (d.trellis > 0 ? right - 1.95 : right < 0.6 ? -0.15 : glass ? beyond : right * 0.45);
  let { bays, door } = d;
  if (glass) {
    bays = Math.max(3, Math.round((to - from) / (d.kind === 'waves' ? 1.75 : 1.8)));
    door = Math.min(bays - 2, Math.max(1, Math.round((d.door / d.bays) * bays)));
  }
  const at = from + ((to - from) * (door + 0.5)) / bays;
  const along =
    at < 0
      ? left * Math.sin(Math.max(-quarter, at / left))
      : at > front
        ? front + right * Math.sin(Math.min(quarter, (at - front) / right))
        : at;
  // Bays count from the left, seen from the street. `side` grows to the left.
  return d.hw - left - along;
}

/** How far the edge of the roof lies behind the straight front: round corners and bends. */
export function frontInset(d: Design, side: number): number {
  const u = -side;
  const [left, right] = d.corners;
  const corner = (r: number, over: number): number =>
    over > 0 ? r - Math.sqrt(Math.max(0, r * r - over * over)) : 0;
  const [depth, waves] = d.bend;
  const u0 = -d.hw + Math.max(left, d.trellis < 0 ? 2 : 0);
  const u1 = d.hw - Math.max(right, d.trellis > 0 ? 2 : 0);
  const t = clamp((u - u0) / (u1 - u0), 0, 1);
  const bent = depth * (0.5 - 0.5 * Math.cos(Math.PI * 2 * waves * t));
  return bent + corner(left, left - d.hw - u) + corner(right, u - d.hw + right);
}

/** Vines on the walls, plants that hang from flat roofs and bushes at the foot of the house. */
function facade(s: Scatter, lot: Lot): void {
  const rng = new Random(hash(SEED + 30, lot.seed));
  const top = facadeHeight(lot.floors);
  const { plan } = s.site;
  const lush = {
    centre: 0.4,
    canals: 0.5,
    terraces: 0.62,
    market: 0.42,
    energy: 0.35,
    wetlands: 0.5,
  }[lot.district];
  const walls = [
    { angle: 0, half: lot.depth / 2, span: lot.width / 2 },
    { angle: Math.PI / 2, half: lot.width / 2, span: lot.depth / 2 },
    { angle: Math.PI, half: lot.depth / 2, span: lot.width / 2 },
    { angle: -Math.PI / 2, half: lot.width / 2, span: lot.depth / 2 },
  ];
  const painted = paintedWalls(lot);
  const design = lot.roof === 'tower' ? undefined : designBuilding(lot);
  const door = design ? doorAt(design) : 0;
  const [left, right, back] = design?.corners ?? [0, 0, 0];
  /** Radius of the corners at both ends of each wall, for the lower and the higher `side`. */
  const ends = [
    [right, left],
    [left, back],
    [back, back],
    [back, right],
  ] as const;
  for (const [i, { angle, half, span }] of walls.entries()) {
    const yaw = lot.facing + angle;
    // Nothing climbs over a mural, and the bed in front of it stays low.
    const mural = (i === 1 && painted.left) || (i === 3 && painted.right);
    const place = (out: number, side: number): [number, number] => [
      lot.x + Math.cos(yaw) * (half + out) - Math.sin(yaw) * side,
      lot.z + Math.sin(yaw) * (half + out) + Math.cos(yaw) * side,
    ];
    // The front of these houses has bands that swing in front of glass, with plants of their own.
    const swings = i === 0 && design?.kind === 'waves';
    // The street side keeps its doors and windows free, so vines only climb at its corners.
    // Towers stand on columns there, so vines would climb in the air.
    const count =
      !mural && lot.roof !== 'tower' && !swings && rng.chance(lush * (i === 0 ? 0.55 : 1))
        ? i === 0
          ? 1
          : Math.max(1, Math.round(span / 3))
        : 0;
    for (let k = 0; k < count; k++) {
      const flowering = rng.chance(0.4);
      const kind: PlantKind = flowering ? 'bougainvillea' : 'ivy';
      const { height, radius } = PLANT_SIZE[kind];
      const scale = rng.range(0.7, 1.05) * (i === 0 ? 0.72 : 1);
      // Vines need a flat wall. In front of a round corner they would hang in the air.
      const [low, high] = ends[i]!.map((r) =>
        Math.max(0, span - Math.max(radius * scale * 0.95, r * 0.8 + 1.1 * scale)),
      ) as [number, number];
      let side = i === 0 ? (rng.chance(0.5) ? high : -low) : rng.range(-low, high);
      if (i === 0) {
        // Its leaves reach 2 m to both sides. The other corner may be free if there is a door here.
        const wide = 2 * scale + DOOR;
        if (Math.abs(side - door) < wide) side = side > 0 ? -low : high;
        if (Math.abs(side - door) < wide) continue;
      }
      const [x, z] = place(0.02, side);
      const [ox, oz] = place(0.9, side);
      // A wall right next to the neighbour gets no light.
      if (s.site.lotDistance(ox, oz, 1) < 0.35 || plan.water.edge.sample(x, z) < 0.3) continue;
      const wall = Math.max(2.2, top * rng.range(0.5, 0.96));
      s.add(kind, x, z, rng, {
        yaw,
        scale,
        stretch: clamp(wall / (height * scale), 0.5, 2.2),
        y: Math.min(plan.height.sample(x, z), lot.y + 0.4) - 0.1,
      });
    }
    if (lot.roof === 'terrace' && i % 2 === 0 && !swings && rng.chance(lush)) {
      for (let side = -span + 1.2; side <= span - 1.2; side += 2.1) {
        // Longer stretches with and without plants, not single gaps.
        if (noise2(lot.seed % 977, side / 3.1 + i * 7, SEED + 31) < -0.12) continue;
        const inset = i === 0 && design ? frontInset(design, side) : 0;
        const [x, z] = place(0.04 - inset, side);
        s.add('trailing', x, z, rng, {
          yaw,
          y: lot.y + top + 0.02,
          scale: rng.range(0.8, 1.15),
          stretch: rng.range(0.7, 1.5),
        });
      }
    }
    // Beds at the wall, where there is ground between house and street. Somebody planned them:
    // two kinds take turns in longer drifts, and the door stays free.
    const bed = BEDS[Math.floor(rng.next() * (i === 0 ? BEDS.length - 2 : BEDS.length))]!;
    const [fx, fz] = place(1.4, 0);
    const tended = i === 0 || plan.streetEdge.sample(fx, fz) < 2.5 ? 0.92 : 0.34;
    let side = -span + 0.7;
    while (side <= span - 0.7) {
      const kind = bed[noise2(lot.seed % 991, side / 2.6 + i * 5, SEED + 32) > -0.12 ? 0 : 1];
      // The strip is narrow, so plants get as wide as it is and stand in its middle.
      const [wx, wz] = place(0.02, side);
      const strip = clamp(plan.streetEdge.sample(wx, wz), 0.5, i === 0 ? 1.5 : 1.3);
      const { radius, height } = PLANT_SIZE[kind];
      const full = clamp((strip * 0.62) / radius, 0.42, 0.82) * rng.range(0.85, 1.12);
      const scale = mural ? Math.max(0.37, full * 0.62) : full;
      const r = radius * scale;
      const spot = side + rng.range(-0.1, 0.1);
      side += Math.max(0.5, r * 1.3);
      if (!rng.chance(tended) || (i === 0 && Math.abs(spot - door) < DOOR + 0.25 + r * 0.6)) {
        continue;
      }
      const [x, z] = place(strip * 0.46, spot);
      if (!s.site.free(x, z, { street: 0.26, building: 0.22, water: 0.6 })) continue;
      // In front of windows nothing gets higher than about 65 cm.
      const stretch = i === 0 ? clamp(0.65 / (height * scale), 0.6, 1) : 1;
      s.add(kind, x, z, rng, { scale, stretch });
    }
  }
}

/** Trailing plants that hang over the walls of the canals and the river, and reeds below them. */
function quayside(s: Scatter): void {
  for (const { x, z, samples, seed, stairs, river } of s.site.plan.quays) {
    if (!near(s, x, z, 30)) continue;
    const rng = new Random(hash(SEED + 45, Math.floor(seed * 1e6)));
    let at = 0;
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1]!;
      const b = samples[i]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; at < length; at += rng.range(0.75, 1.15)) {
        const t = at / length;
        const [px, pz, nx, nz, top] = a.map((value, k) => lerp(value, b[k]!, t)) as [
          number,
          number,
          number,
          number,
          number,
        ];
        const scale = rng.range(0.55, 0.8);
        const share = rng.range(0.45, 0.95);
        // Stretches with plants take turns with bare stone. Stairs stay free.
        if (stairs || noise2(px / 5.5, pz / 5.5, SEED + 46) < 0.08) continue;
        const wx = px + nx * 0.33;
        const wz = pz + nz * 0.33;
        if (!s.owns(wx, wz)) continue;
        const drop = Math.max(0.5, top - 0.25) * share;
        s.add('trailing', wx, wz, rng, {
          yaw: Math.atan2(nz, nx),
          y: top + 0.05,
          scale,
          stretch: clamp(drop / (PLANT_SIZE.trailing.height * scale), 0.42, 1.4),
        });
      }
      at -= length;
    }
    if (!stairs) reedBed(s, samples, river, seed);
  }
}

/** Reeds stand in the water in front of the walls. The ground behind them is paved. */
function reedBed(s: Scatter, samples: Quay['samples'], river: boolean, seed: number): void {
  const { streetEdge } = s.site.plan;
  const rng = new Random(hash(SEED + 47, Math.floor(seed * 1e6)));
  for (let i = 1; i < samples.length; i++) {
    const [ax, az, nx, nz] = samples[i - 1]!;
    const [bx, bz] = samples[i]!;
    const count = Math.round(Math.hypot(bx - ax, bz - az) / (river ? 0.9 : 1.1));
    for (let k = 0; k < count; k++) {
      const t = (k + rng.next()) / count;
      // The boats need the rest of the width.
      const out = river ? rng.range(0.45, 1.05) : rng.range(0.4, 0.85);
      const scale = rng.range(0.7, 1.1) * (river ? 1 : 0.62);
      const x = lerp(ax, bx, t) + nx * out;
      const z = lerp(az, bz, t) + nz * out;
      // Beds end softly, and no reed grows through a bridge.
      const bed = noise2(x / 17, z / 17, SEED + 6) - rng.range(0, 0.12);
      if (bed < (river ? 0.12 : 0.24) || streetEdge.sample(x, z) < 1.5) continue;
      // Where two waters meet, the wall of the other one can be in the way.
      if ((beforeQuay(s.site.plan.quays, x, z) ?? 1) < 0.4) continue;
      const ground = s.site.plan.height.sample(x, z);
      if (ground > WATER_LEVEL - 0.15) continue;
      // The bed lies deep right in front of a wall. The blades run down to it, or a diver would see
      // them hang in the water. They still reach as high above the water as in a shallow place.
      const y = ground - 0.12;
      const high = PLANT_SIZE.reed.height * scale;
      const extra = Math.max(0, WATER_LEVEL - 0.57 - y);
      s.add('reed', x, z, rng, { scale, y, stretch: Math.min(2.5, 1 + extra / high) });
    }
  }
}

/** No paved strip of a wall reaches further inland than this from the bank line. */
const STRIP_REACH = 3.6;

/** Distance to the paved strip on top of the next wall, negative on it. */
export function distanceToQuay(quays: readonly Quay[], x: number, z: number): number {
  let best = Infinity;
  for (const quay of quays) {
    if (Math.abs(quay.x - x) > 30 || Math.abs(quay.z - z) > 30) continue;
    for (let i = 1; i < quay.samples.length; i++) {
      const [ax, az, nx, nz, , shelf] = quay.samples[i - 1]!;
      const [bx, bz, , , , next] = quay.samples[i]!;
      const length = Math.hypot(bx - ax, bz - az) || 1;
      const t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length ** 2;
      const beyond = Math.max(0, -t, t - 1) * length;
      const out = (x - ax) * nx + (z - az) * nz;
      const across = Math.max(out, -out - lerp(shelf, next, clamp(t, 0, 1)));
      best = Math.min(best, beyond > 0 ? Math.max(across, beyond) : across);
    }
  }
  return best;
}

/** How far a place lies in front of the next wall. Undefined where the bank has no wall. */
export function beforeQuay(quays: readonly Quay[], x: number, z: number): number | undefined {
  let best = 8;
  let result: number | undefined;
  for (const quay of quays) {
    if (Math.abs(quay.x - x) > 30 || Math.abs(quay.z - z) > 30) continue;
    for (const [px, pz, nx, nz] of quay.samples) {
      const distance = Math.hypot(px - x, pz - z);
      if (distance >= best) continue;
      best = distance;
      result = (x - px) * nx + (z - pz) * nz;
    }
  }
  return result;
}

/** A few trees around the squares, inside of their ring street. The middle stays open. */
function squares(s: Scatter): void {
  for (const [index, { id, x, z, radius }] of CLEARINGS.entries()) {
    if (id === 'start' || !near(s, x, z, radius)) continue;
    const kind = (['cherry', 'jacaranda', 'citrus', 'plane', 'olive'] as const)[index % 5]!;
    const count = Math.round((radius * Math.PI * 2) / (PLANT_SIZE[kind].radius * 2.6));
    for (let i = 0; i < count; i++) {
      const rng = new Random(hash(SEED + 40, index, i));
      if (rng.chance(id.startsWith('site-') ? 0.45 : 0.2)) continue;
      const angle = (i / count) * Math.PI * 2;
      const r = radius - 3.1;
      const px = x + Math.cos(angle) * r;
      const pz = z + Math.sin(angle) * r;
      if (!s.owns(px, pz) || s.site.plan.streetEdge.sample(px, pz) < 0.35) continue;
      if (s.site.lotDistance(px, pz, 2.5) < 2.4) continue;
      s.tree(kind, px, pz, rng.range(0.62, 0.8), rng, 0.45);
    }
  }
}

function waterside(s: Scatter): void {
  const { water, height, streetEdge } = s.site.plan;
  for (const [index, { line, halfWidth, kind }] of s.site.plan.waters.entries()) {
    const river = kind === 'river';
    const step = river ? 3 : 4;
    for (let i = 1; i < line.x.length - 1; i += step) {
      const x = line.x[i]!;
      const z = line.z[i]!;
      if (!near(s, x, z, 40)) continue;
      const dx = line.x[i + 1]! - line.x[i - 1]!;
      const dz = line.z[i + 1]! - line.z[i - 1]!;
      const length = Math.hypot(dx, dz) || 1;
      for (const side of [-1, 1]) {
        const rng = new Random(hash(SEED + 50, index * 2 + (side + 1) / 2, i));
        // Willows stand in groups between the bank and the promenade.
        if (noise2(x / 45, z / 45 + side * 9, SEED + 17) < -0.12 || rng.chance(0.2)) continue;
        const scale = river ? rng.range(0.78, 1.15) : rng.range(0.55, 0.72);
        for (const distance of river ? [2.6, 13.5, 16] : [3.2, 9.6]) {
          const offset = (halfWidth + distance + rng.range(-0.3, 0.6)) * side;
          const px = x - (dz / length) * offset;
          const pz = z + (dx / length) * offset;
          if (
            !s.site.free(px, pz, { street: 0.55, building: 2.6 * scale, water: river ? 1.5 : 0.6 })
          ) {
            continue;
          }
          if (s.tree('willow', px, pz, scale, rng, 0.35)) break;
        }
      }
    }
  }
  s.grid(72, 51, (x, z, rng) => {
    const edge = water.edge.sample(x, z);
    if (edge > 0.9 || edge < -9) return;
    const index = water.index[cellOf(x, z)]!;
    if (index < 0) return;
    const river = s.site.plan.waters[index]!.kind === 'river';
    const bed = noise2(x / 17, z / 17, SEED + 6);
    const y = height.sample(x, z);
    if (streetEdge.sample(x, z) < 0.5) return;
    const before = beforeQuay(s.site.plan.quays, x, z);
    // Banks can be steep walls. Reeds only stand where the ground meets the water.
    const flat = y < WATER_LEVEL + 0.35 && s.site.slope(x, z) < 1.35;
    if (
      flat &&
      before === undefined &&
      y > -0.75 &&
      edge > (river ? -3.6 : -2.4) &&
      edge < 0.7 &&
      bed > (river ? -0.1 : 0.16)
    ) {
      if (rng.chance(river ? 0.85 : 0.6)) {
        s.add('reed', x, z, rng, {
          scale: rng.range(0.65, 1.1) * (river ? 1 : 0.7),
          y: Math.min(y, WATER_LEVEL + 0.05) - 0.12,
        });
      }
      return;
    }
    const lilies = noise2(x / 13 + 40, z / 13, SEED + 7);
    if (before !== undefined && before < 1.2) return;
    if (edge < (river ? -2.8 : -1.5) && y < -0.5 && lilies > 0.22 && rng.chance(0.3)) {
      s.add('lily', x, z, rng, { y: WATER_LEVEL + 0.02, scale: rng.range(0.7, 1.15), stretch: 1 });
    }
  });
}

function cellOf(x: number, z: number): number {
  const side = (2 * TERRAIN_HALF) / 2 + 1;
  const ix = clamp(Math.round((x + TERRAIN_HALF) / 2), 0, side - 1);
  const iz = clamp(Math.round((z + TERRAIN_HALF) / 2), 0, side - 1);
  return iz * side + ix;
}

/** Fields of the farms: blocks with one crop each, turned like the streets of the district. */
const FIELD = { angle: -0.35, width: 34, length: 46, path: 2.6 } as const;
const CROPS: readonly PlantKind[] = [
  'wheat',
  'lettuce',
  'citrus',
  'bean',
  'wheat',
  'cherry',
  'lettuce',
  'poppy',
];

function farms(s: Scatter): void {
  const cos = Math.cos(FIELD.angle);
  const sin = Math.sin(FIELD.angle);
  // The chunk covers this range in the coordinates of the fields.
  const corners = [0, CHUNK_SIZE].flatMap((a) =>
    [0, CHUNK_SIZE].map((b) => {
      const x = s.x0 + a;
      const z = s.z0 + b;
      return [x * cos + z * sin, z * cos - x * sin] as const;
    }),
  );
  if (districtAt(s.x0 + CHUNK_SIZE / 2, s.z0 + CHUNK_SIZE / 2).id !== 'wetlands') {
    const edge = [0.1, 0.9].some((a) =>
      [0.1, 0.9].some(
        (b) => districtAt(s.x0 + a * CHUNK_SIZE, s.z0 + b * CHUNK_SIZE).id === 'wetlands',
      ),
    );
    if (!edge) return;
  }
  const u0 = Math.min(...corners.map(([u]) => u));
  const u1 = Math.max(...corners.map(([u]) => u));
  const v0 = Math.min(...corners.map(([, v]) => v));
  const v1 = Math.max(...corners.map(([, v]) => v));
  for (let iu = Math.floor(u0 / FIELD.width); iu <= Math.floor(u1 / FIELD.width); iu++) {
    for (let iv = Math.floor(v0 / FIELD.length); iv <= Math.floor(v1 / FIELD.length); iv++) {
      const block = hash(SEED + 60, iu, iv);
      const crop = CROPS[block % CROPS.length]!;
      const orchard = crop === 'citrus' || crop === 'cherry';
      const rows = orchard
        ? 5.4
        : crop === 'wheat'
          ? 2.3
          : crop === 'bean'
            ? 1.7
            : crop === 'poppy'
              ? 1.6
              : 1.05;
      const step = orchard ? 5 : crop === 'wheat' ? 2.3 : crop === 'poppy' ? 1.6 : 2.95;
      for (let u = FIELD.path; u < FIELD.width - FIELD.path / 2; u += rows) {
        for (let v = FIELD.path; v < FIELD.length - FIELD.path / 2; v += step) {
          const gu = iu * FIELD.width + u;
          const gv = iv * FIELD.length + v;
          const x = gu * cos - gv * sin;
          const z = gv * cos + gu * sin;
          if (!s.owns(x, z)) continue;
          const rng = new Random(hash(block, Math.round(u * 10), Math.round(v * 10)));
          const district = districtAt(x, z).id;
          if (biomeAt(x, z, district) !== 'farm' || s.site.slope(x, z) > 0.16) continue;
          const { trunk, radius } = PLANT_SIZE[crop];
          const space = orchard ? radius * 0.6 : trunk;
          if (
            !s.site.free(
              x,
              z,
              { street: Math.max(0.6, space), building: space + 0.5, water: 1.5 },
              true,
            )
          ) {
            continue;
          }
          if (orchard) s.tree(crop, x, z, rng.range(0.78, 0.98), rng, 0.4);
          else if (!rng.chance(0.04)) {
            // Rows run along the length of the field, which is the local z axis.
            s.add(crop, x, z, rng, { yaw: FIELD.angle, stretch: rng.range(0.9, 1.08), scale: 1 });
          }
        }
      }
      // Hedgerows and single trees between the fields.
      for (let v = 1.5; v < FIELD.length; v += 1.7) {
        const gu = iu * FIELD.width + 0.4;
        const gv = iv * FIELD.length + v;
        const x = gu * cos - gv * sin;
        const z = gv * cos + gu * sin;
        if (!s.owns(x, z)) continue;
        const rng = new Random(hash(block, 7, Math.round(v * 10)));
        if (biomeAt(x, z, districtAt(x, z).id) !== 'farm' || noise2(gv / 14, iu, SEED + 8) < -0.12)
          continue;
        if (!s.site.free(x, z, { street: 1.1, building: 1.4, water: 1 }, true)) continue;
        if (rng.chance(0.1))
          s.tree(rng.pick(['olive', 'plane', 'cherry']), x, z, rng.range(0.55, 0.85), rng);
        else
          s.add(
            rng.pick<PlantKind>(['laurel', 'laurel', 'broom', 'oleander', 'daisy']),
            x,
            z,
            rng,
            { scale: rng.range(0.7, 1.05) },
          );
      }
    }
  }
}

/** Trees on open land. */
function openTrees(s: Scatter): void {
  const { height } = s.site.plan;
  s.grid(16, 70, (x, z, rng) => {
    // Behind the dunes, now and then a tree leaves the view to the sea open.
    if (z > 900 && (sandAt(x, z + 9) > 0 || (z > 925 && !rng.chance(0.4)))) return;
    const district = districtAt(x, z).id;
    const biome = biomeAt(x, z, district);
    const y = height.sample(x, z);
    if (biome === 'farm' || y < 0.6) return;
    const cluster = fbm2(x / 38, z / 38, SEED + 4, 2);
    let choice: TreeChoice;
    if (biome === 'forest') {
      const rim = Math.max(Math.abs(x), Math.abs(z)) - HALF;
      if (cluster < (rim > 40 ? -0.6 : -0.25)) return;
      choice = forestTree(rng, x, z, y);
    } else if (biome === 'wood') {
      if (cluster < -0.18) return;
      choice = rng.chance(0.62)
        ? { kind: 'plane', scale: rng.range(0.6, 1.05) }
        : { kind: rng.pick(['pine', 'olive', 'cherry', 'cypress']), scale: rng.range(0.75, 1.1) };
    } else if (biome === 'park') {
      // Groups of the same species with lawn in between.
      if (cluster < 0.1) return;
      const group = noise2(x / 47, z / 47, SEED + 5);
      const kinds: readonly PlantKind[] =
        group > 0.22
          ? ['cherry']
          : group > -0.05
            ? ['plane', 'plane', 'cypress']
            : group > -0.3
              ? ['jacaranda']
              : ['pine', 'olive'];
      choice = { kind: rng.pick(kinds), scale: rng.range(0.72, 1.12) };
    } else if (biome === 'grove') {
      if (cluster < -0.1) return;
      choice = {
        kind: rng.pick(['olive', 'olive', 'olive', 'cypress', 'pine']),
        scale: rng.range(0.8, 1.2),
      };
    } else if (biome === 'terrace') {
      if (cluster < 0.02) return;
      choice = {
        kind: rng.pick(['olive', 'citrus', 'cypress', 'jacaranda', 'cypress']),
        scale: rng.range(0.8, 1.15),
      };
    } else {
      if (cluster < 0.26) return;
      choice = { kind: rng.pick(['pine', 'olive', 'plane']), scale: rng.range(0.7, 1.15) };
    }
    const { radius } = PLANT_SIZE[choice.kind];
    const crown = radius * choice.scale;
    if (s.site.slope(x, z) > 0.95) return;
    if (
      !s.site.free(x, z, { street: 0.9, building: Math.max(1.2, crown * 0.72), water: 1.6 }, true)
    )
      return;
    s.tree(
      choice.kind,
      x,
      z,
      choice.scale,
      rng,
      biome === 'forest' ? 0.56 : biome === 'wood' ? 0.42 : 0.2,
    );
  });
}

/** Terraced beds: rows of lavender and shrubs that follow the contour lines. */
function terraces(s: Scatter): void {
  const { height } = s.site.plan;
  s.grid(58, 80, (x, z, rng) => {
    const district = districtAt(x, z).id;
    if (district !== 'terraces') return;
    const biome = biomeAt(x, z, district);
    if (biome !== 'terrace' && biome !== 'grove') return;
    const patch = noise2(x / 34, z / 34, SEED + 9);
    if (patch < -0.12) return;
    // One row per 0.9 m of height, or per 2.4 m of distance on flat ground.
    const slope = s.site.slope(x, z);
    if (slope < 0.05 || slope > 0.7) return;
    const gap = Math.max(0.45, slope * 2.3);
    const y = height.sample(x, z);
    const row = Math.round(y / gap);
    const shift = row * gap - y;
    // Move along the slope onto the contour line of the row.
    const gx = (height.sample(x + 1.5, z) - height.sample(x - 1.5, z)) / 3;
    const gz = (height.sample(x, z + 1.5) - height.sample(x, z - 1.5)) / 3;
    const g2 = gx * gx + gz * gz + 1e-6;
    const px = x + (gx / g2) * shift;
    const pz = z + (gz / g2) * shift;
    if (Math.hypot(px - x, pz - z) > 2.2 || !rng.chance(0.62)) return;
    const section = noise2(x / 21, z / 21, SEED + 12);
    const kind: PlantKind =
      section > 0.12
        ? 'lavender'
        : section > -0.15
          ? 'bean'
          : section > -0.32
            ? 'daisy'
            : 'oleander';
    if (!s.site.free(px, pz, { street: 0.9, building: 0.9, water: 1 }, true)) return;
    s.add(kind, px, pz, rng, {
      scale: kind === 'oleander' ? 0.7 : rng.range(0.85, 1.15),
      yaw: kind === 'bean' ? Math.atan2(gz, gx) : rng.range(0, 7),
      stretch: kind === 'bean' ? 0.8 : 1,
    });
  });
}

/** Shrubs in drifts, mostly at the edges of woods, and flowers on lawns and meadows. */
function undergrowth(s: Scatter): void {
  const { height, streetEdge } = s.site.plan;
  s.grid(44, 90, (x, z, rng) => {
    const district = districtAt(x, z).id;
    const biome = biomeAt(x, z, district);
    const y = height.sample(x, z);
    if (y < 0.5 || biome === 'farm' || sandAt(x, z) > 0.2) return;
    const rim = Math.max(Math.abs(x), Math.abs(z)) - HALF;
    if (rim > 20) return;
    const drift = fbm2(x / 19, z / 19, SEED + 13, 2);
    const verge = 1 - smoothstep(1.5, 9, streetEdge.sample(x, z));
    const wild = biome === 'wood' || biome === 'forest';
    const limit = wild ? 0.12 : biome === 'meadow' ? 0.3 : 0.24 - verge * 0.1;
    if (drift < limit) {
      flowers(s, x, z, rng, biome, drift);
      return;
    }
    const tone = noise2(x / 31, z / 31, SEED + 14);
    let kinds: readonly PlantKind[];
    if (wild) kinds = tone > 0 ? ['fern', 'fern', 'laurel'] : ['laurel', 'fern', 'broom'];
    else if (biome === 'meadow')
      kinds = tone > 0 ? ['broom', 'broom', 'lavender'] : ['oleander', 'laurel'];
    else if (biome === 'grove' || biome === 'terrace')
      kinds = tone > 0 ? ['lavender', 'broom'] : ['oleander', 'laurel', 'lavender'];
    else if (tone > 0.18) kinds = ['hydrangea', 'hydrangea', 'fern'];
    else if (tone > -0.15) kinds = ['laurel', 'oleander', 'laurel'];
    else kinds = ['lavender', 'lavender', 'broom'];
    if (!rng.chance(0.72)) return;
    if (!s.site.free(x, z, { street: 1.05, building: 0.9, water: 0.8 }, true)) return;
    if (s.site.slope(x, z) > 0.8) return;
    s.add(rng.pick(kinds), x, z, rng, { scale: rng.range(0.72, 1.2) });
  });
}

function flowers(s: Scatter, x: number, z: number, rng: Random, biome: Biome, drift: number): void {
  const field = noise2(x / 24 + 9, z / 24, SEED + 15);
  const share =
    biome === 'meadow' ? 0.62 : biome === 'park' ? 0.34 : biome === 'forest' ? 0.06 : 0.2;
  if (field < (biome === 'meadow' ? -0.2 : 0.14) || !rng.chance(share) || drift < -0.5) return;
  if (!s.site.free(x, z, { street: 0.75, building: 0.8, water: 0.7 }, true)) return;
  const kind: PlantKind = noise2(x / 41, z / 41, SEED + 16) > 0 ? 'poppy' : 'daisy';
  s.add(kind, x, z, rng, { scale: rng.range(0.8, 1.25) });
}

/**
 * The first thing that players see: drifts of flowers on both sides of a free way that leads to
 * the first seed and the first heart, with blossoming trees at the edges of the picture.
 */
function welcome(s: Scatter): void {
  if (!near(s, START.x, START.z, 40)) return;
  const { plan } = s.site;
  const fx = -Math.sin(START.yaw);
  const fz = -Math.cos(START.yaw);
  const place = (ahead: number, side: number): [number, number] => [
    START.x + fx * ahead - fz * side,
    START.z + fz * ahead + fx * side,
  ];
  const rng = new Random(hash(SEED, 404, 1));
  const trees: [PlantKind, number, number, number][] = [
    ['cherry', 8.2, -9, 1.15],
    ['cherry', 2.5, -13.5, 1],
    ['citrus', 5.4, 6.4, 1],
    ['jacaranda', -7, 9, 0.9],
    ['cherry', -9, -7, 1.1],
  ];
  for (const [kind, ahead, side, scale] of trees) {
    const [x, z] = place(ahead, side);
    if (plan.streetEdge.sample(x, z) > 0.6) s.tree(kind, x, z, scale, rng);
  }
  for (let ahead = -9; ahead < 25; ahead += 0.62) {
    // The way bends from the seed to the heart.
    const bend = ahead < 13 ? (ahead / 13) * 0.6 : 0.6 - ((ahead - 13) / 14) * 5.1;
    for (let side = -13; side < 13; side += 0.62) {
      const a = ahead + rng.range(-0.3, 0.3);
      const b = side + rng.range(-0.3, 0.3);
      const seed = rng.next();
      const away = Math.abs(b - bend);
      const [x, z] = place(a, b);
      const drift = noise2(x / 5.5, z / 5.5, SEED + 60);
      if (away < 1.5 + Math.max(0, drift) || Math.hypot(a, b) < 1.9) continue;
      if (plan.streetEdge.sample(x, z) < 0.8 || s.site.lotDistance(x, z, 2) < 1) continue;
      const tone = noise2(x / 4.2 + 30, z / 4.2, SEED + 61);
      let kind: PlantKind;
      let share: number;
      if (tone > 0.24) [kind, share] = ['lavender', 0.62];
      else if (tone > -0.02) [kind, share] = [drift > 0 ? 'poppy' : 'daisy', 0.7];
      else if (tone < -0.34 && away > 4.5) [kind, share] = ['hydrangea', 0.4];
      else [kind, share] = ['daisy', 0.16];
      if (seed > share) continue;
      const scale = kind === 'hydrangea' ? rng.range(0.6, 0.9) : rng.range(0.85, 1.25);
      s.add(kind, x, z, rng, { scale });
    }
  }
}

/** Tufts of beach grass hold the dunes together. */
function dunes(s: Scatter): void {
  const { height, streetEdge, water } = s.site.plan;
  s.grid(38, 47, (x, z, rng) => {
    if (z < 900 || water.edge.sample(x, z) < 9) return;
    const up = shoreAt(x) - z;
    if (up < 33 || up > 64 || streetEdge.sample(x, z) < 1.2) return;
    const drift = noise2(x / 9, z / 9, SEED + 71) + smoothstep(33, 46, up) * 0.45;
    if (drift < 0.22 || !rng.chance(0.75)) return;
    if (s.site.lotDistance(x, z, 1) < 0.8) return;
    s.add('reed', x, z, rng, { scale: rng.range(0.36, 0.54), y: height.sample(x, z) - 0.06 });
  });
}

/** Way up the slope at a place, as a direction and the rise per metre. */
function uphill(plan: CityPlan, x: number, z: number): [dx: number, dz: number, slope: number] {
  const { height } = plan;
  const gx = (height.sample(x + 1, z) - height.sample(x - 1, z)) / 2;
  const gz = (height.sample(x, z + 1) - height.sample(x, z - 1)) / 2;
  const slope = Math.hypot(gx, gz) || 1e-6;
  return [gx / slope, gz / slope, slope];
}

/** Lays a vine on a slope. `length` is how far it climbs, or hangs down if it is negative. */
function drape(
  plan: CityPlan,
  x: number,
  z: number,
  length: number,
): Pick<PlantPlacement, 'x' | 'y' | 'z' | 'yaw' | 'lean'> | undefined {
  const { height } = plan;
  const [ux, uz, slope] = uphill(plan, x, z);
  const way = Math.sign(length);
  const y = height.sample(x, z);
  // The ground is bent, so the vine follows the straight line to its end and stays above it.
  let flat = Math.abs(length) / Math.hypot(1, slope);
  for (let i = 0; i < 3; i++) {
    const rise = Math.abs(height.sample(x + ux * way * flat, z + uz * way * flat) - y);
    flat *= Math.abs(length) / Math.max(0.1, Math.hypot(rise, flat));
  }
  const end = height.sample(x + ux * way * flat, z + uz * way * flat);
  const lean = Math.atan2(flat, Math.abs(end - y));
  if (lean > MOST_LEAN * 0.8) return undefined;
  let buried = 0;
  for (const t of [0.25, 0.5, 0.75]) {
    const ground = height.sample(x + ux * way * flat * t, z + uz * way * flat * t);
    buried = Math.max(buried, (ground - lerp(y, end, t)) * Math.sin(lean));
  }
  if (buried > 0.45) return undefined;
  const out = buried + 0.04;
  return {
    x: x - ux * out * Math.cos(lean),
    y: y + out * Math.sin(lean),
    z: z - uz * out * Math.cos(lean),
    yaw: Math.atan2(-uz, -ux),
    lean,
  };
}

/** Banks steeper than this show rock, see `createTerrainMaterial`. */
const ROCKY = 0.95;

/**
 * Plants on the rock of the steep banks: ferns, flowers and small shrubs on its ledges, ivy that
 * climbs from its foot and vines that hang from its upper edge. Long stretches stay bare.
 */
function banks(s: Scatter): void {
  const { plan } = s.site;
  const { height, water, streetEdge, quays } = plan;
  const BLOCK = 8;
  const CELL = 1;
  const free = (x: number, z: number): boolean =>
    streetEdge.sample(x, z) > 0.8 &&
    distanceToQuay(quays, x, z) > 0.2 &&
    s.site.lotDistance(x, z, 1.5) > 1.2;
  for (let bz = 0; bz < CHUNK_SIZE; bz += BLOCK) {
    for (let bx = 0; bx < CHUNK_SIZE; bx += BLOCK) {
      const middle = water.edge.sample(s.x0 + bx + BLOCK / 2, s.z0 + bz + BLOCK / 2);
      if (middle < -14 || middle > 14) continue;
      for (let i = 0; i < (BLOCK / CELL) ** 2; i++) {
        const cx = s.x0 + bx + (i % (BLOCK / CELL)) * CELL;
        const cz = s.z0 + bz + Math.floor(i / (BLOCK / CELL)) * CELL;
        if (height.sample(cx, cz) < WATER_LEVEL + 1) continue;
        const [ux, uz, slope] = uphill(plan, cx, cz);
        if (slope < ROCKY) continue;
        const rng = new Random(hash(SEED + 100, Math.round(cx * 4), Math.round(cz * 4)));
        const x = cx + rng.next() * CELL;
        const z = cz + rng.next() * CELL;
        const y = height.sample(x, z);
        if (!free(x, z) || y < WATER_LEVEL + 1.6) continue;
        const lush = noise2(x / 15, z / 15, SEED + 101);
        const above = height.sample(x + ux * 2.6, z + uz * 2.6);
        if (above - y < 1.5) {
          // The upper edge, with curtains of different length and gaps between them.
          if (lush < -0.26 || !rng.chance(0.8)) continue;
          const scale = rng.range(0.85, 1.3);
          const drop = rng.range(1.1, 1.7 + (lush + 0.26) * 3.2);
          const place = drape(plan, x, z, -drop);
          if (place) {
            const stretch = clamp(drop / (PLANT_SIZE.trailing.height * scale), 0.42, 1.6);
            s.add('trailing', place.x, place.z, rng, { ...place, scale, stretch });
          }
          continue;
        }
        const foot = y < WATER_LEVEL + 4;
        if (foot && lush > -0.06 && rng.chance(0.17)) {
          const scale = rng.range(0.62, 0.95);
          const length = rng.range(2.6, 5.2);
          const place = drape(plan, x, z, length);
          if (!place || !free(place.x, place.z)) continue;
          const kind: PlantKind = rng.chance(0.16) ? 'bougainvillea' : 'ivy';
          const stretch = clamp(length / (PLANT_SIZE[kind].height * scale), 0.5, 1.5);
          s.add(kind, place.x, place.z, rng, { ...place, scale, stretch });
          continue;
        }
        if (!rng.chance(0.46 + lush * 0.75)) continue;
        // Up or down to the next ledge.
        const bed = bedAt(x, y, z);
        const shift = (1 - LEDGE_SHARE * 0.6 - (bed - Math.floor(bed))) * BED_HEIGHT;
        const px = x + (ux * shift) / slope;
        const pz = z + (uz * shift) / slope;
        if (Math.abs(shift) > 1 || !free(px, pz)) continue;
        const tone = noise2(x / 7, z / 7, SEED + 102) + rng.range(-0.25, 0.25);
        const kind: PlantKind =
          tone > 0.3
            ? 'lavender'
            : tone > 0.12
              ? 'plume'
              : tone > -0.14
                ? 'fern'
                : tone > -0.3
                  ? rng.pick(['daisy', 'poppy'])
                  : rng.pick(['broom', 'laurel', 'fern']);
        const ground = height.sample(px, pz);
        if (ground < WATER_LEVEL + 1.6) continue;
        s.add(kind, px - ux * 0.12, pz - uz * 0.12, rng, {
          y: ground - 0.08,
          scale:
            kind === 'laurel' || kind === 'broom' ? rng.range(0.42, 0.7) : rng.range(0.5, 0.95),
        });
      }
    }
  }
}

/** Distance between the groups on open lawns. */
const GLADE = 23;
const GLADE_SHRUBS: readonly (readonly [tall: PlantKind, low: PlantKind])[] = [
  ['laurel', 'fern'],
  ['hydrangea', 'fern'],
  ['oleander', 'plume'],
  ['broom', 'lavender'],
  ['laurel', 'daisy'],
];

/**
 * Something to walk to on large lawns: high grass with flowers, groups of shrubs, young trees and
 * stones. Between them the lawn stays open.
 */
function glades(s: Scatter): void {
  const { plan } = s.site;
  const { height, streetEdge } = plan;
  const first = (origin: number): number => Math.floor((origin - 14) / GLADE);
  const last = (origin: number): number => Math.floor((origin + CHUNK_SIZE + 14) / GLADE);
  for (let iz = first(s.z0); iz <= last(s.z0); iz++) {
    for (let ix = first(s.x0); ix <= last(s.x0); ix++) {
      const cell = hash(SEED + 110, ix, iz);
      const dice = new Random(cell);
      const x = (ix + dice.range(0.2, 0.8)) * GLADE;
      const z = (iz + dice.range(0.2, 0.8)) * GLADE;
      const type = dice.next();
      const size = dice.range(0.7, 1.15);
      const turn = dice.range(0, Math.PI);
      const pair = dice.pick(GLADE_SHRUBS);
      const flower: PlantKind = dice.chance(0.5) ? 'poppy' : 'daisy';
      if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 30 || z > 880) continue;
      const biome = biomeAt(x, z, districtAt(x, z).id);
      if (biome === 'farm' || biome === 'forest' || biome === 'wood') continue;
      if (streetEdge.sample(x, z) < 5.5 || height.sample(x, z) < 1) continue;
      if (Math.hypot(x - START.x, z - START.z) < 34 || s.site.slope(x, z) > 0.45) continue;
      // The sky port stands on open lawn. Its place was chosen because nothing grew there.
      if (Math.hypot(x - PORT.x, z - PORT.z) < 34) continue;
      if (type > (biome === 'park' ? 0.86 : 0.94)) continue;
      /** Every plant has its own dice, so that all chunks agree on a group at their border. */
      const put = (
        index: number,
        kind: PlantKind,
        px: number,
        pz: number,
        scale: number,
        changes: Partial<PlantPlacement> = {},
      ): void => {
        if (!s.owns(px, pz)) return;
        const rng = new Random(hash(cell, index));
        const tall = PLANT_SIZE[kind].height > 1;
        const space = { street: tall ? 2.2 : 1.2, building: 1.4, water: 1.2 };
        if (!s.site.free(px, pz, space, true)) return;
        if (PLANT_SIZE[kind].height > 3) {
          s.tree(kind, px, pz, scale, rng, 0.1);
          return;
        }
        // Not into the trunks of trees.
        if (s.trees.some(px, pz, 2, (t) => Math.hypot(t.x - px, t.z - pz) < 1)) return;
        s.add(kind, px, pz, rng, { scale, ...changes });
      };
      const around = (rng: Random, reach: number): [number, number] => {
        const angle = rng.range(0, Math.PI * 2);
        const r = reach * Math.sqrt(rng.next());
        return [x + Math.cos(angle) * r, z + Math.sin(angle) * r];
      };
      if (type < 0.34) {
        // High grass, dense in the middle and loose at its ragged rim, with flowers of one kind.
        const a = 9.5 * size;
        const b = a * dice.range(0.45, 0.75);
        const count = Math.round(a * b * 0.95);
        for (let i = 0; i < count; i++) {
          const r = Math.sqrt((i + 0.5) / count);
          const angle = i * 2.39996 + dice.range(-0.4, 0.4);
          const u = Math.cos(angle) * r * a;
          const v = Math.sin(angle) * r * b;
          const px = x + u * Math.cos(turn) - v * Math.sin(turn);
          const pz = z + u * Math.sin(turn) + v * Math.cos(turn);
          const patch = noise2(px / 3.4, pz / 3.4, SEED + 111);
          const keep = dice.next();
          const scale = dice.range(0.85, 1.45) * (1.08 - r * 0.42);
          if (patch < r * r * 0.75 - 0.42 || keep < 0.08) continue;
          const kind = patch > 0.2 - r * 0.25 ? flower : 'plume';
          put(i, kind, px, pz, kind === 'plume' ? scale : clamp(scale * 1.1, 0.8, 1.3));
        }
      } else if (type < 0.57) {
        const count = dice.int(3, 7);
        for (let i = 0; i < count; i++) {
          const angle = turn + i * 2.39996;
          const r = 1.15 * Math.sqrt(i) * PLANT_SIZE[pair[0]].radius * size;
          const grown = dice.range(0.72, 1.15) * (1.1 - i * 0.05);
          put(i, pair[0], x + Math.cos(angle) * r, z + Math.sin(angle) * r, grown);
        }
        for (let i = 0; i < count + 4; i++) {
          const angle = dice.range(0, Math.PI * 2);
          const r = 1.2 * Math.sqrt(count) * PLANT_SIZE[pair[0]].radius * size + dice.range(0, 0.8);
          const px = x + Math.cos(angle) * r;
          const pz = z + Math.sin(angle) * r;
          put(20 + i, pair[1], px, pz, dice.range(0.55, 0.95));
        }
      } else if (type < 0.74) {
        // Young trees, planted by the neighbours, with flowers below.
        const kind = dice.pick(['cherry', 'olive', 'citrus', 'jacaranda'] as const);
        const count = dice.int(2, 4);
        for (let i = 0; i < count; i++) {
          const angle = turn + (i / count) * Math.PI * 2 + dice.range(-0.4, 0.4);
          const r = dice.range(3, 5.5);
          const px = x + Math.cos(angle) * r;
          const pz = z + Math.sin(angle) * r;
          put(i, kind, px, pz, dice.range(0.46, 0.72) * (kind === 'citrus' ? 1.3 : 1));
          for (let k = 0; k < 3; k++) {
            const [fx, fz] = [dice.range(-1.1, 1.1), dice.range(-1.1, 1.1)];
            put(10 + i * 3 + k, k ? flower : 'plume', px + fx, pz + fz, dice.range(0.6, 0.9));
          }
        }
      } else {
        const count = dice.int(2, 4);
        for (let i = 0; i < count; i++) {
          const r = i === 0 ? 0 : dice.range(1.5, 2.6);
          const angle = turn + i * 2.2 + dice.range(-0.3, 0.3);
          const scale = i === 0 ? dice.range(1.1, 1.55) : dice.range(0.45, 0.95);
          const px = x + Math.cos(angle) * r;
          const pz = z + Math.sin(angle) * r;
          put(i, 'boulder', px, pz, scale, { y: height.sample(px, pz) - 0.12 * scale });
        }
        for (let i = 0; i < 9; i++) {
          const [px, pz] = around(dice, 3.4);
          const kind = dice.pick(['plume', 'fern', 'plume', flower, 'lavender'] as const);
          put(20 + i, kind, px, pz, dice.range(0.55, 0.95));
        }
      }
    }
  }
}

/** How high grass grows at a place: 0 is bare soil between crops, 1 is a wild meadow. */
export function grassGrowth(x: number, z: number): number {
  if (z > 900 && sandAt(x, z) > 0.5) return 0;
  const biome = biomeAt(x, z, districtAt(x, z).id);
  return { forest: 0.55, park: 0.32, grove: 0.62, terrace: 0.5, meadow: 1, farm: 0.12, wood: 0.5 }[
    biome
  ];
}

/**
 * All plants of a chunk. Pure and deterministic, so it can run in a worker in any order.
 * With `far` the result has only the plants that can be seen from more than 200 m: trees and vines.
 * They are the same ones as in the full result.
 */
export function scatterChunk(
  plan: CityPlan,
  cx: number,
  cz: number,
  far = false,
): PlantPlacement[] {
  const site = siteOf(plan);
  const s = new Scatter(site, cx, cz);
  streetTrees(s);
  squares(s);
  waterside(s);
  quayside(s);
  for (const lot of plan.lots) {
    if (!near(s, lot.x, lot.z, 24)) continue;
    if (lot.floors === 0) garden(s, lot);
    else facade(s, lot);
  }
  farms(s);
  welcome(s);
  openTrees(s);
  terraces(s);
  undergrowth(s);
  dunes(s);
  // After everything else, so that nothing that players know has moved.
  banks(s);
  glades(s);
  const plants = s.plants.filter(({ kind, x, z }) => ON_WALLS.has(kind) || !site.taken(x, z, kind));
  return far ? plants.filter(({ kind }) => PLANT_SIZE[kind].height > 3) : plants;
}
