import type { Vec3 } from '../surface.ts';
import type { DistrictId } from '../plan/layout.ts';
import { paint, tint, type Paint } from './elements.ts';
import type { Design } from './styles.ts';

/** Uneven positions from 0 to 1 that are the same on every level of detail. */
export const wobble = (seed: number, i: number): number => {
  const t = Math.sin(seed * 917.3 + i * 78.233) * 43758.5453;
  return t - Math.floor(t);
};

/**
 * What surrounds an opening.
 * soft: the shell swells around it
 * moulded: stepped lines of stone
 * stone: single stones of different length, with a keystone
 * tiles: a band of glazed tiles between two slim rims
 * timber: a flat casing with a head piece
 */
export type Trim = 'soft' | 'moulded' | 'stone' | 'tiles' | 'timber';
/** See `drawDoorSet`. */
export type DoorKind = 'panels' | 'whiplash' | 'sun' | 'boards' | 'porthole' | 'glazed';
export type HoodKind = 'leaf' | 'barrel' | 'slab' | 'none';
export type CorniceKind = 'roll' | 'stepped' | 'dentils' | 'tiles';

/** How the craftsmen finished one house. Neighbours share a street, but not a workshop. */
export interface Craft {
  trim: Trim;
  /** Stone, clay or wood of the surrounds, sills and cornices. */
  dressing: Paint;
  /** Glazed tiles for bands and small fields. */
  tiles: Paint;
  door: DoorKind;
  doorPaint: Paint;
  hood: HoodKind;
  cornice: CorniceKind;
  plinth: Paint;
  quoins: boolean;
  shutters: boolean;
  shutterPaint: Paint;
  boxes: boolean;
  laundry: boolean;
  /** A lower panel instead of glass down to the ground. */
  riser: boolean;
  number: number;
}

/** Mean colour of oiled wood, so that a tint can turn it into paint. */
const WOOD: Vec3 = [0.3, 0.155, 0.075];

/** Paint on wood keeps the boards and the grain. */
export function lacquer(hex: string, wear = 0.35): Paint {
  const [r, g, b] = tint(hex, 1);
  return paint('timber', [r / WOOD[0], g / WOOD[1], b / WOOD[2]], wear);
}

/** Paints of doors and shutters. */
const PAINTS: Record<DistrictId, readonly string[]> = {
  centre: ['#2f6f6c', '#8a3b2b', '#30506e', '#c8963e'],
  canals: ['#2f6a5f', '#a5412d', '#2f5573', '#d09a3f', '#6b3f56', '#5b7a4a'],
  terraces: ['#5d8073', '#b0623f', '#4b6a86', '#e0d3b4'],
  market: ['#8f3b2a', '#2f6a66', '#c48a35', '#3f5a40'],
  energy: ['#2f6b73', '#c58a3a', '#4a5a63'],
  wetlands: ['#4f7566', '#9c4a34', '#3f6276', '#d8c79c'],
};

const GLAZED: readonly Paint[] = [
  paint('ceramic', [0.16, 0.5, 0.5], 0.2),
  paint('terracotta', [1, 0.95, 0.9], 0.25),
  paint('mosaic', [1, 1, 1], 0.2),
  paint('terracotta', [0.45, 1.15, 1.5], 0.25),
  paint('mosaic', [1.1, 0.95, 0.8], 0.2),
  paint('terracotta', [1.2, 1.7, 0.9], 0.25),
];

const STONES: readonly Vec3[] = [
  [1, 0.96, 0.88],
  [1.12, 1.06, 0.96],
  [0.86, 0.82, 0.76],
  [1.1, 0.9, 0.72],
];

export function planCraft(d: Pick<Design, 'lot' | 'wall' | 'shell' | 'seed'>): Craft {
  const { seed, wall, shell } = d;
  const { district } = d.lot;
  const pick = <T>(list: readonly T[], salt: number): T =>
    list[Math.floor(wobble(seed, salt) * list.length)]!;
  const lime = paint('limestone', pick(STONES, 301), 0.5);
  const trims: Partial<Record<Paint['name'], readonly Trim[]>> = {
    plaster: ['moulded', 'stone', 'tiles', 'soft', 'stone', 'moulded'],
    brick: ['stone', 'moulded', 'tiles', 'stone'],
    limestone: ['moulded', 'stone', 'moulded'],
    timber: ['timber'],
    ceramic: ['soft', 'soft', 'tiles', 'moulded'],
  };
  const trim = pick(trims[wall.name] ?? (['soft'] as const), 302);
  const rural = district === 'wetlands' || district === 'terraces';
  const modern = district === 'energy' || (district === 'centre' && wall.name === 'ceramic');
  const doors: readonly DoorKind[] = modern
    ? ['glazed', 'whiplash', 'porthole', 'sun', 'glazed']
    : rural
      ? ['boards', 'sun', 'porthole', 'panels', 'boards']
      : ['panels', 'whiplash', 'sun', 'panels', 'porthole', 'boards', 'whiplash'];
  const wooden = wobble(seed, 303) < 0.3;
  const color = pick(PAINTS[district], 304);
  const light = wall.name === 'timber';
  return {
    trim,
    dressing:
      trim === 'timber'
        ? wobble(seed, 305) < 0.5
          ? lacquer(pick(PAINTS[district], 306), 0.5)
          : paint('timber', [1.5, 1.35, 1.15], 0.4)
        : trim === 'soft'
          ? shell
          : lime,
    tiles: pick(GLAZED, 307),
    door: pick(doors, 308),
    doorPaint: wooden
      ? paint(
          'timber',
          pick(
            [
              [1.1, 0.9, 0.7],
              [0.8, 0.7, 0.6],
              [1.35, 1.05, 0.8],
            ] as const,
            309,
          ),
          0.3,
        )
      : lacquer(color),
    hood: pick(
      modern
        ? (['leaf', 'slab', 'slab', 'leaf'] as const)
        : (['leaf', 'barrel', 'barrel', 'none', 'slab'] as const),
      310,
    ),
    cornice: pick(
      wall.name === 'ceramic'
        ? (['roll', 'roll', 'tiles', 'stepped'] as const)
        : (['stepped', 'tiles', 'dentils', 'roll', 'dentils'] as const),
      311,
    ),
    plinth: paint(
      'limestone',
      pick(
        [
          [0.72, 0.68, 0.62],
          [0.9, 0.86, 0.78],
          [0.6, 0.6, 0.58],
        ] as const,
        312,
      ),
      0.85,
    ),
    quoins: (wall.name === 'plaster' || wall.name === 'brick') && wobble(seed, 313) < 0.42,
    shutters: !modern && wobble(seed, 314) < (light ? 0.5 : 0.42),
    shutterPaint: lacquer(color, 0.6),
    boxes: wobble(seed, 315) < (rural ? 0.6 : 0.42),
    laundry: (district === 'canals' || district === 'market') && wobble(seed, 316) < 0.3,
    riser: wobble(seed, 317) < 0.62,
    number: 1 + Math.floor(wobble(seed, 318) * 98),
  };
}
