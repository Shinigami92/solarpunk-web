import type { CityPlan } from '../plan/plan.ts';
import { START } from '../plan/layout.ts';
import { hash, Random } from '../random.ts';
import type { Look } from './actors.ts';
import { createLook, has, wearing } from './people.ts';
import type { FreeSpace } from './places.ts';
import { FLOOR_LEVEL, KEEPER } from '../towers/hall.ts';

export type NeighbourId =
  | 'tilda'
  | 'noor'
  | 'oskar'
  | 'ilse'
  | 'jun'
  | 'ada'
  | 'lea'
  | 'emil'
  | 'mira';

/** Somebody with a name who always stands at the same place and has a small wish. */
export interface Neighbour {
  id: NeighbourId;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  look: Look;
  /** The free space in front of somebody who stands at its edge. */
  middle?: { x: number; y: number; z: number };
  /** Where they and the player play together. Passers-by walk around it. */
  stage?: Stage;
}

export interface Stage {
  x: number;
  z: number;
  r: number;
}

interface Spec {
  id: NeighbourId;
  name: string;
  /** The place is searched from here outwards. */
  near: readonly [x: number, z: number];
  /** Free space around the place. */
  room: number;
  /** All of the free space lies on paving, as in the middle of a square. */
  open?: boolean;
  /** Stands so far away from the middle of the free space, and looks at it. */
  edge?: number;
  /** Metres to the middle of the stage in front of them, and its radius. */
  stage?: readonly [ahead: number, r: number];
  fits(look: Look): boolean;
  /** Stands in a building, where nobody has to search for a free place. */
  inside?: { x: number; z: number; up: number; yaw: number };
}

const grown = (look: Look): boolean => look.scale > 0.9 && look.stoop === 0;
const old = (look: Look): boolean => look.stoop > 0;

/** New ones only at the end, so that nobody gets another face. */
const SPECS: readonly Spec[] = [
  {
    id: 'tilda',
    name: 'Tilda',
    near: [START.x - 2, START.z - 16],
    room: 1.1,
    fits: ({ scale }) => scale < 0.8,
  },
  {
    id: 'noor',
    name: 'Noor',
    near: [6.5, 24.5],
    room: 4.4,
    open: true,
    // Her bells hang in a half circle around the player.
    stage: [2.2, 4.8],
    fits: grown,
  },
  { id: 'oskar', name: 'Oskar', near: [400, 246], room: 1, fits: grown },
  { id: 'ilse', name: 'Ilse', near: [560, 400], room: 1, fits: old },
  { id: 'jun', name: 'Jun', near: [-418, -572], room: 1.4, fits: grown },
  { id: 'ada', name: 'Ada', near: [-200, 348], room: 1, fits: old },
  { id: 'lea', name: 'Lea', near: [40, 498], room: 6.5, open: true, edge: 6, fits: grown },
  { id: 'emil', name: 'Emil', near: [-58, 60], room: 1.2, fits: (look) => has(look, 'chair') },
  {
    id: 'mira',
    name: 'Mira',
    near: [0, 0],
    room: 0,
    fits: (look) => grown(look) && look.beard === 0,
    inside: { ...KEEPER, up: FLOOR_LEVEL, yaw: Math.atan2(-KEEPER.x, -KEEPER.z) },
  },
];

/** So that nobody else gets the same name. */
export const NAMES: readonly string[] = SPECS.map(({ name }) => name);

function lookFor(spec: Spec, seed: number): Look {
  const rng = new Random(seed);
  for (let i = 0; i < 4000; i++) {
    // Only somebody who walks can be a child.
    const look = createLook(rng, 'walk');
    if (spec.fits(look) && (spec.id === 'emil' || !has(look, 'chair'))) return look;
  }
  throw new Error(`Nobody looks like ${spec.name}.`);
}

/** Finds a place for each of them, and keeps everybody else away from it. */
export function planNeighbours(plan: CityPlan, free: FreeSpace): Neighbour[] {
  const { height, streetEdge } = plan;
  return SPECS.map((spec) => {
    if (spec.inside) {
      const { x, z, up, yaw } = spec.inside;
      const look = lookFor(spec, hash(SPECS.indexOf(spec), 9191));
      look.wears &= ~wearing('parasol', 'basket');
      return { id: spec.id, name: spec.name, x, y: height.sample(0, 0) + up, z, yaw, look };
    }
    const fits = (x: number, z: number): boolean => {
      const edge = streetEdge.sample(x, z);
      // Only on paving, because nothing here knows where trees and bushes grow.
      const place = spec.open ? edge < -spec.room : edge < -0.7 && edge > -1.7;
      return place && free.isFree(x, z, spec.room) && free.slope(x, z) < 0.06;
    };
    for (let ring = 0; ring < 60; ring++) {
      const count = Math.max(1, ring * 5);
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + ring;
        const x = spec.near[0] + Math.cos(a) * ring * 1.3;
        const z = spec.near[1] + Math.sin(a) * ring * 1.3;
        if (!fits(x, z)) continue;
        free.take(x, z, spec.room + 0.6);
        // They look to the street, because somebody may come by.
        const step = 3;
        const dx = streetEdge.sample(x + step, z) - streetEdge.sample(x - step, z);
        const dz = streetEdge.sample(x, z + step) - streetEdge.sample(x, z - step);
        const look = lookFor(spec, hash(SPECS.indexOf(spec), 9191));
        look.wears &= ~wearing('parasol', 'basket');
        const { id, name, edge } = spec;
        const yaw = Math.atan2(-dx, -dz);
        if (!edge) {
          const one: Neighbour = { id, name, x, y: height.sample(x, z), z, yaw, look };
          if (spec.stage) {
            const [ahead, r] = spec.stage;
            one.stage = { x: x + Math.sin(yaw) * ahead, z: z + Math.cos(yaw) * ahead, r };
          }
          return one;
        }
        const [px, pz] = [x - Math.sin(yaw) * edge, z - Math.cos(yaw) * edge];
        const middle = { x, y: height.sample(x, z), z };
        return { id, name, x: px, y: height.sample(px, pz), z: pz, yaw, look, middle };
      }
    }
    throw new Error(`There is no place for ${spec.name}.`);
  });
}
