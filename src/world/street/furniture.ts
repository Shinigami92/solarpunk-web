import type { Volume } from '../towers/volumes.ts';
import type { CityPlan } from '../plan/plan.ts';
import { hash, Random } from '../random.ts';
import type { SurfaceBuilder } from '../surface.ts';
import { buildStation, shapeStation } from '../life/station-model.ts';
import { buildSite, LIGHT_KIND, shapeSite, SITE_KINDS } from '../sites/index.ts';
import { Draft } from '../towers/draft.ts';
import { beachFire, driftwood, rowboat, sandCity, sunbeds } from './beach.ts';
import {
  amphitheatre,
  arcBench,
  basin,
  basinStones,
  beehives,
  canopy,
  deck,
  floor,
  greenhouse,
  orrery,
  pavilion,
  pergola,
  ringBench,
  solarTree,
} from './centre.ts';
import { GREAT, type KindName } from './kinds.ts';
import { CLOCKWORK } from './landmarks.ts';
import { garland, island } from './overhead.ts';
import { placeAll } from './place.ts';
import { Boxes, TAU } from './shapes.ts';
import { bed, bench, bikes, cafe, fountain, locker, planter, post, spinner } from './small.ts';
import { stall } from './stall.ts';
import {
  beeHotel,
  bins,
  birdBath,
  chess,
  crates,
  drawing,
  library,
  notice,
  pantry,
  repair,
} from './stories.ts';

/** One object that stands in a street, square or park. */
export interface Furniture {
  kind: string;
  x: number;
  y: number;
  z: number;
  /** Direction in which the front looks, like `Lot.facing`. */
  angle: number;
  /** From 0 to 1. */
  seed: number;
  /** Radius, height or scale, depending on the kind. */
  size?: number;
  /**
   * Only for the paving of a square: where it starts and which streets run through. Terraces of
   * puzzles keep their outline here. For garlands, the length of the other half.
   */
  inner?: number;
  cuts?: number[][];
}

/** Places all furniture of the city. */
export function planFurniture(plan: Omit<CityPlan, 'furniture'>): Furniture[] {
  return placeAll(plan);
}

type Builder = (d: Draft, rng: Random, seed: number, size: number, item: Furniture) => void;

const site: Builder = (d, rng, _seed, _size, item) => buildSite(d, rng, item);

const BUILDERS: Record<KindName, Builder> = {
  floor: (d, _rng, seed, size, { inner = 0, cuts = [] }) =>
    floor(d, Math.round(seed * 6), inner, size, cuts),
  solartree: solarTree,
  basin,
  amphitheatre,
  pavilion,
  orrery,
  ringbench: ringBench,
  arcbench: arcBench,
  canopy,
  stall,
  bench,
  planter,
  bikes,
  cafe,
  fountain,
  spinner,
  post,
  locker,
  bed,
  island,
  garland: (d, rng, seed, size, { inner = size }) => garland(d, rng, seed, size, inner),
  greenhouse,
  beehives,
  pergola,
  deck,
  solarsite: site,
  windsite: site,
  gardensite: site,
  watersite: site,
  tramsite: site,
  lightsite: site,
  library,
  notice,
  beehotel: beeHotel,
  birdbath: birdBath,
  chess,
  crates,
  repair,
  pantry,
  bins,
  drawing,
  sunbeds,
  rowboat,
  driftwood,
  beachfire: beachFire,
  sandcity: sandCity,
  plot: () => {},
  station: (d, rng, _seed, _size, item) => buildStation(d, rng, item),
};

/** Kinds that are large enough to be seen from far away. */
const FAR: ReadonlySet<string> = new Set<KindName>([
  'floor',
  'solartree',
  'pavilion',
  'orrery',
  'canopy',
  'greenhouse',
  ...SITE_KINDS,
  LIGHT_KIND,
  'station',
]);

export function buildFurniture(out: SurfaceBuilder, item: Furniture, lod: 0 | 1 | 2 | 3): void {
  if (lod === 3 && !FAR.has(item.kind)) return;
  const build = BUILDERS[item.kind as KindName];
  if (!build) return;
  const d = new Draft(out, lod, item.x, item.y, item.z, item.angle);
  const rng = new Random(hash(Math.floor(item.seed * 1e9), 77));
  build(d, rng, item.seed, item.size ?? 1, item);
}

type Shaper = (boxes: Boxes, size: number, item: Furniture) => void;

const shape: Shaper = (boxes, _size, item) => shapeSite(boxes, item);

const SHAPES: Partial<Record<KindName, Shaper>> = {
  solarsite: shape,
  windsite: shape,
  gardensite: shape,
  watersite: shape,
  tramsite: shape,
  lightsite: shape,
  station: (boxes, _size, item) => shapeStation(boxes, item),
  solartree: (b, h) => {
    const great = h >= GREAT;
    const base = great ? 2.6 : 1.7;
    b.ring(0, 0, base - 0.4, 0.4, 0, TAU, great ? 12 : 8, -0.4, 0.46, true);
    b.add(0, 0, h * 0.075, h * 0.075, 0, h * 0.6);
  },
  basin: (b, r) => {
    b.ring(0, 0, r - 0.3, 0.3, 0, TAU, 20, -0.4, 0.44, true);
    for (const [x, z, size] of basinStones(r))
      b.add(x, z, size * 0.86, size * 0.86, -0.4, 0.42, true);
    b.add(0, 0, 0.4, 0.4, 0, 1.2);
  },
  amphitheatre: (b, r) => {
    const first = r - 3 * 0.95 - 0.55;
    for (let k = 0; k < 3; k++)
      b.ring(
        0,
        0,
        first + k * 0.95 + 0.48,
        0.475,
        Math.PI - 1.85,
        Math.PI + 1.85,
        9,
        -0.4,
        (k + 1) * 0.4 + 0.04,
        true,
      );
    b.ring(0, 0, r - 0.28, 0.28, Math.PI - 1.85, Math.PI + 1.85, 9, -0.4, 1.62, true);
    const stage = Math.min(first - 0.75, 2.1);
    b.add(0.35, 0, stage * 0.86, stage * 0.5, -0.4, 0.17, true);
    b.add(0.35, 0, stage * 0.5, stage * 0.86, -0.4, 0.17, true);
  },
  pavilion: (b, r) => {
    for (let k = 0; k < 3; k++)
      b.add(0, 0, (r - 0.75) * 0.93, (r - 0.75) * 0.52, -0.4, 3, false, (k * Math.PI) / 3);
    b.add(0, 0, (r - 0.75) * 0.6, (r - 0.75) * 0.6, 3, 4.3);
  },
  orrery: (b, r) => {
    b.ring(0, 0, r - 0.37, 0.35, 0, TAU, 14, -0.4, 0.44, true);
    // The chart of the sky inside the ring lies higher than the square.
    for (let k = 0; k < 3; k++)
      b.add(0, 0, (r - 0.7) * 0.93, (r - 0.7) * 0.52, -0.4, 0.3, true, (k * Math.PI) / 3);
    b.add(0, 0, 0.6, 0.6, 0, 4.2);
    for (const [x, z] of CLOCKWORK) b.add(x, z, 0.2, 0.2, 0, 1.1);
  },
  ringbench: (b, r) => {
    b.ring(0, 0, r - 0.37, 0.36, 0, TAU, 10, -0.4, 0.45, true);
    for (let k = 0; k < 2; k++)
      b.add(0, 0, r - 0.76, (r - 0.72) * 0.45, -0.4, 0.66, true, (k * Math.PI) / 2);
  },
  arcbench: (b) => {
    b.ring(4.55, 0, 4.62, 0.28, Math.PI - 0.53, Math.PI + 0.53, 4, -0.4, 0.45, true);
    b.ring(4.55, 0, 5.45, 0.33, Math.PI - 0.53, Math.PI + 0.53, 4, -0.4, 0.95);
  },
  canopy: (b) => {
    b.add(-0.55, 0, 0.27, 1.6, -0.3, 0.46, true);
    for (const z of [-1.97, 1.97]) b.add(-0.95, z, 0.14, 0.14, 0, 2.6);
    b.add(-0.5, 2.95, 0.06, 0.2, 0, 2.1);
    b.add(-0.55, -2.7, 0.4, 0.4, 0, 1);
    b.add(0.1, 0, 1.2, 2.6, 3.1, 3.3, true);
  },
  stall: (b) => {
    b.add(0.6, 0, 0.36, 1.24, -0.3, 1.05);
    b.add(-0.72, -0.62, 0.24, 0.42, -0.2, 0.45, true);
    b.add(-0.74, 0.5, 0.22, 0.34, -0.2, 0.36, true);
    b.add(0.1, 0, 1.1, 1.45, 2.45, 2.62, true);
  },
  sunbeds: (b) => {
    for (const z of [-0.95, 0.95]) b.add(0, z, 0.9, 0.3, -0.3, 0.34, true);
    b.add(-0.35, 0, 0.05, 0.05, 0, 2.1);
  },
  rowboat: (b) => b.add(0, 0, 1.9, 0.55, -0.3, 0.5, true),
  driftwood: (b, size) => b.add(0, 0, 1.5 * size, 0.14 * size, -0.3, 0.26 * size, true),
  beachfire: (b) => {
    for (const a of [0.5, 2.1, 3.7, 5.3])
      b.add(Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0.17, 0.75, -0.2, 0.36, true, a);
    b.add(0, 0, 0.35, 0.35, -0.2, 0.4);
  },
  sandcity: (b) => b.add(0, 0, 0.75, 0.75, -0.3, 0.7, true),
  bench: (b) => b.add(0.03, 0, 0.27, 1.02, -0.3, 0.45, true),
  planter: (b) => b.add(0, 0, 0.44, 0.44, -0.3, 0.62, true, Math.PI / 4),
  bikes: (b) => b.add(0.1, 0, 0.72, 1.25, 0, 0.9),
  cafe: (b) => b.add(0, 0, 0.32, 0.32, 0, 0.75, true),
  locker: (b) => b.add(0, 0, 0.3, 1.2, -0.3, 1.72, true),
  library: (b) => b.add(0, 0, 0.17, 0.44, 0, 1.6),
  notice: (b) => b.add(0, 0, 0.06, 0.68, 0, 1.8),
  beehotel: (b) => b.add(0, 0, 0.12, 0.48, 0, 1.8),
  birdbath: (b) => b.add(0, 0, 0.24, 0.24, -0.2, 0.86, true),
  chess: (b) => {
    b.add(0, 0, 0.32, 0.32, -0.2, 0.74, true);
    for (const x of [-0.66, 0.66]) b.add(x, 0, 0.15, 0.15, -0.2, 0.47, true);
  },
  crates: (b) => {
    b.add(-0.12, -0.25, 0.2, 0.29, -0.15, 0.32, true);
    b.add(0.02, 0.33, 0.2, 0.18, -0.1, 0.24, true);
  },
  repair: (b) => {
    b.add(-0.2, -0.22, 0.18, 0.1, 0, 1.45);
    b.add(0, 0.2, 0.8, 0.14, 0, 1.25);
  },
  pantry: (b) => b.add(0, 0, 0.2, 0.63, 0, 1.8),
  bins: (b) => b.add(0, 0, 0.22, 0.7, -0.2, 0.9, true),
  bed: (b) => b.add(0, 0, 0.53, 1.43, -0.4, 0.52, true),
  island: (b) => {
    b.add(0, 0, 0.7, 2.1, -0.4, 0.45, true);
    b.add(0, 0, 0.12, 0.12, 0.4, 2.2);
  },
  greenhouse: (b) => {
    b.add(0, 0, 3.35, 1.9, -0.5, 1.9);
    b.add(0, 0, 3.35, 1.2, 1.9, 2.75, true);
  },
  beehives: (b) => b.add(0, 0, 0.32, 1.6, -0.3, 1.1),
  pergola: (b) => {
    for (const x of [-1.27, 1.27]) for (const z of [-2.5, 0, 2.5]) b.add(x, z, 0.08, 0.08, 0, 2);
    b.add(-0.75, 0, 0.25, 1.7, -0.3, 0.45, true);
    b.add(0, 0, 0.8, 2.7, 2.55, 2.75, true);
  },
  deck: (b) => {
    b.add(0, 0, 1.8, 2.2, -0.6, 0.26, true);
    for (const z of [-0.95, 0.95]) b.add(0.3, z, 0.9, 0.28, 0.2, 0.62, true);
  },
};

/** Boxes that stop the player. Flat ones can be stood on. */
export function furnitureVolumes(item: Furniture): Volume[] {
  const fill = SHAPES[item.kind as KindName];
  if (!fill) return [];
  const boxes = new Boxes(item.x, item.y, item.z, item.angle);
  fill(boxes, item.size ?? 1, item);
  return boxes.list;
}
