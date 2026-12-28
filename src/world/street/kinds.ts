import type { SurfaceName, Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';

export interface Kind {
  /** Half the space that the object takes on the ground, along its front direction and across. */
  hx: number;
  hz: number;
  /** Difference in height that its foot can hide. */
  rise: number;
}

/** Everything that stands in streets, squares and parks. Round objects scale with their size. */
export const KINDS = {
  floor: { hx: 0, hz: 0, rise: 9 },
  solartree: { hx: 1.75, hz: 1.75, rise: 0.3 },
  basin: { hx: 1, hz: 1, rise: 0.3 },
  amphitheatre: { hx: 1, hz: 1, rise: 0.3 },
  pavilion: { hx: 1, hz: 1, rise: 0.3 },
  orrery: { hx: 1, hz: 1, rise: 0.3 },
  ringbench: { hx: 1, hz: 1, rise: 0.25 },
  arcbench: { hx: 1.2, hz: 2.8, rise: 0.25 },
  canopy: { hx: 1.25, hz: 3.3, rise: 0.25 },
  stall: { hx: 1.05, hz: 1.4, rise: 0.2 },
  bench: { hx: 0.42, hz: 1.05, rise: 0.22 },
  planter: { hx: 0.55, hz: 0.55, rise: 0.3 },
  bikes: { hx: 0.88, hz: 1.35, rise: 0.12 },
  cafe: { hx: 0.45, hz: 1, rise: 0.12 },
  fountain: { hx: 0.4, hz: 0.4, rise: 0.25 },
  spinner: { hx: 0.28, hz: 0.28, rise: 0.3 },
  post: { hx: 0.2, hz: 0.3, rise: 0.3 },
  locker: { hx: 0.36, hz: 1.3, rise: 0.25 },
  bed: { hx: 0.55, hz: 1.5, rise: 0.35 },
  greenhouse: { hx: 3.6, hz: 2.1, rise: 0.5 },
  beehives: { hx: 0.5, hz: 1.7, rise: 0.3 },
  pergola: { hx: 1.4, hz: 2.9, rise: 0.4 },
  deck: { hx: 1.9, hz: 2.3, rise: 0.5 },
  island: { hx: 0.72, hz: 2.5, rise: 0.36 },
  library: { hx: 0.32, hz: 0.52, rise: 0.22 },
  notice: { hx: 0.24, hz: 0.75, rise: 0.22 },
  beehotel: { hx: 0.24, hz: 0.55, rise: 0.22 },
  birdbath: { hx: 0.36, hz: 0.36, rise: 0.22 },
  chess: { hx: 0.88, hz: 0.42, rise: 0.12 },
  crates: { hx: 0.4, hz: 0.62, rise: 0.15 },
  repair: { hx: 0.88, hz: 0.5, rise: 0.12 },
  pantry: { hx: 0.32, hz: 0.72, rise: 0.2 },
  bins: { hx: 0.26, hz: 0.74, rise: 0.18 },
  // Chalk on the paving, so the ground has to be flat.
  drawing: { hx: 0.8, hz: 1.05, rise: 0.02 },
  sunbeds: { hx: 1.25, hz: 1.7, rise: 0.4 },
  rowboat: { hx: 2.3, hz: 0.9, rise: 0.5 },
  driftwood: { hx: 2.3, hz: 1, rise: 0.5 },
  beachfire: { hx: 2.6, hz: 2.6, rise: 0.4 },
  sandcity: { hx: 1.9, hz: 1.9, rise: 0.4 },
  // Hangs between two houses, high above the street.
  garland: { hx: 0, hz: 0, rise: 9 },
  // The terraces of the puzzles. Pieces of ground below them keep plants and people away.
  solarsite: { hx: 0, hz: 0, rise: 0.3 },
  windsite: { hx: 0, hz: 0, rise: 0.3 },
  gardensite: { hx: 0, hz: 0, rise: 0.3 },
  watersite: { hx: 0, hz: 0, rise: 0.3 },
  tramsite: { hx: 0, hz: 0, rise: 0.3 },
  lightsite: { hx: 0, hz: 0, rise: 0.3 },
  plot: { hx: 4, hz: 4, rise: 0.3 },
  // The platforms of the trams. They keep their ground free themselves.
  station: { hx: 0, hz: 0, rise: 9 },
} as const satisfies Record<string, Kind>;

export type KindName = keyof typeof KINDS;

/** Height from which a solar tree gets a wider crown and foot. */
export const GREAT = 9.5;

/** Kinds with a round foot. Their size is its radius, except for trees. */
export const ROUND: ReadonlySet<string> = new Set<KindName>([
  'basin',
  'amphitheatre',
  'pavilion',
  'orrery',
  'ringbench',
  'solartree',
]);

export function footprint(kind: string, size = 1): Kind {
  const base: Kind = KINDS[kind as KindName] ?? KINDS.planter;
  if (kind === 'solartree' && size >= GREAT) return { hx: 2.65, hz: 2.65, rise: base.rise };
  if (kind === 'solartree' || !ROUND.has(kind)) return base;
  return { hx: size, hz: size, rise: base.rise };
}

type Paint = (d: Draft, seed?: number) => void;
const paint =
  (name: SurfaceName, color: Vec3, wear: number, fixed?: number): Paint =>
  (d, seed = 0) =>
    void d.use(name, color, wear, fixed ?? seed);

/** The few materials that all objects share, so that they look like one family. */
export const shell = paint('ceramic', [1, 1, 0.98], 0.08);
export const wood = paint('beam', [1.02, 0.86, 0.7], 0.12);
export const boards = paint('timber', [1.05, 0.9, 0.74], 0.12);
export const brass = paint('brass', [1, 0.86, 0.62], 0.12);
export const cells = paint('solar', [1, 1.05, 1.1], 0.05);
export const glow = paint('emissive', [1, 0.76, 0.46], 0, 0.8);
export const warmLine = paint('lightline', [1, 0.72, 0.4], 0);
export const coolLine = paint('lightline', [0.42, 1, 0.8], 0);
export const soil = paint('planter', [0.62, 0.66, 0.44], 0.4);
