import type { Vec3 } from '../surface.ts';
import { lotHeight } from '../greybox.ts';
import type { Lot } from '../plan/buildings.ts';
import type { DistrictId } from '../plan/layout.ts';
import { Random } from '../random.ts';
import { storeysOf } from '../rooms/room.ts';
import { planCraft, type Craft } from './craft.ts';
import { paint, tint, type Glazing, type Paint, type RailingKind } from './elements.ts';
import type { ArchKind } from './pen.ts';

/**
 * How a facade is made.
 * waves: bands of planted balconies that swing in front of glass floors
 * cells: a shell with deep rounded openings
 * ribs: slender ribs that part and close as tall arches over several floors
 * lattice: crossing timber arches in front of glass
 */
export type FacadeKind = 'waves' | 'cells' | 'ribs' | 'lattice';

export interface Design {
  lot: Lot;
  kind: FacadeKind;
  /** World height of the walkable roof. */
  top: number;
  hw: number;
  hd: number;
  /** Side of the front that stays flat for a trellis: -1 left, 1 right, 0 none. */
  trellis: -1 | 0 | 1;
  /** Corner radii: front left, front right, back. */
  corners: readonly [number, number, number];
  /** Depth and number of the bends in the front wall. */
  bend: readonly [number, number];
  wall: Paint;
  ground: Paint;
  shell: Paint;
  accent: Paint;
  soffit: Paint;
  frame: Paint;
  metal: Paint;
  deck: Paint;
  roof: Paint;
  glow: boolean;
  bays: number;
  opening: ArchKind;
  groundOpening: ArchKind;
  glazing: Glazing;
  railing: RailingKind;
  /** Width of the openings as a share of the bay. */
  open: number;
  loose: boolean;
  /** Bay with the front door. */
  door: number;
  /** Bay with a pod, or -1. */
  pod: number;
  balconies: 'none' | 'column' | 'stagger' | 'row';
  awnings: readonly [Vec3, Vec3] | undefined;
  /** Glass galleries with planted ledges at the back instead of single windows. */
  gallery: boolean;
  /** Attached houses show little of their sides. */
  attached: boolean;
  waves: readonly [amplitude: number, frequency: number, phase: number, shift: number];
  roofStyle: 'canopy' | 'sheds' | 'shell' | 'boat' | 'glass' | 'dome';
  seed: number;
  craft: Craft;
}

const CERAMIC: readonly Vec3[] = [
  [1, 0.98, 0.94],
  [1, 0.94, 0.86],
  [0.95, 0.97, 0.98],
  [1, 0.9, 0.8],
  [0.87, 0.93, 0.84],
];
const PLASTER: Record<DistrictId, readonly string[]> = {
  centre: ['#f1e3cb', '#ecd2ae', '#e8c6ac', '#dcd9c2'],
  canals: [
    '#e6ae62',
    '#dd8f6c',
    '#e2aa9b',
    '#adbd92',
    '#9dbcc0',
    '#f1dfb8',
    '#cf7d60',
    '#c9b3c0',
    '#e9c98c',
  ],
  terraces: ['#f5ecda', '#f1dfc4', '#ecd3b4', '#e6dfcb'],
  market: ['#e6b87a', '#dfa07a', '#ecd6ae', '#cfcaa8'],
  energy: ['#eeebdf', '#dfe4da'],
  wetlands: ['#ecdcb9', '#d9b58c', '#c3c6a4'],
};
const TIMBER: readonly Vec3[] = [
  [1.1, 1, 0.9],
  [1.25, 1.05, 0.85],
  [0.85, 0.75, 0.68],
  [1.2, 0.9, 0.66],
];
const CLOTH: readonly (readonly [string, string])[] = [
  ['#f4e6c8', '#d98a4e'],
  ['#f4e6c8', '#c65f45'],
  ['#f3ead6', '#6f9a86'],
  ['#f6e7c4', '#e0b04c'],
  ['#efe4d0', '#5d8a98'],
];
const MOSAIC: readonly Vec3[] = [
  [1, 1, 1],
  [0.8, 1.05, 1],
  [1.1, 0.95, 0.8],
];

const KINDS: Record<DistrictId, readonly (readonly [FacadeKind, number])[]> = {
  centre: [
    ['waves', 0.46],
    ['ribs', 0.3],
    ['cells', 0.24],
  ],
  canals: [
    ['cells', 0.68],
    ['ribs', 0.2],
    ['waves', 0.12],
  ],
  terraces: [
    ['waves', 0.62],
    ['cells', 0.38],
  ],
  market: [
    ['lattice', 0.36],
    ['ribs', 0.34],
    ['cells', 0.3],
  ],
  energy: [
    ['lattice', 0.6],
    ['ribs', 0.4],
  ],
  wetlands: [
    ['cells', 0.7],
    ['lattice', 0.3],
  ],
};

const BAY: Record<DistrictId, number> = {
  centre: 2.7,
  canals: 2.3,
  terraces: 3,
  market: 3.4,
  energy: 3.6,
  wetlands: 2.9,
};

/** Decides everything about a building that all levels of detail share. */
/** Open houses have single windows in a straight front, so that a real room fits behind them. */
function open(design: Omit<Design, 'craft'>): void {
  design.kind = 'cells';
  design.corners = [0.24, 0.24, 0.3];
  design.bend = [0, 0];
  design.pod = -1;
  design.loose = false;
  if (design.balconies === 'column' || storeysOf(design.lot) > 1) design.balconies = 'none';
  const inner = design.lot.width - (design.trellis === 0 ? 0 : 1.9);
  design.bays = Math.max(3, Math.round(inner / 3.7));
  design.door = design.bays >> 1;
  if (design.groundOpening === 'cell') design.groundOpening = 'basket';
}

export function designBuilding(lot: Lot): Design {
  const rng = new Random(lot.seed);
  const { district } = lot;
  const hw = lot.width / 2;
  const hd = lot.depth / 2;
  const flat = lot.roof === 'terrace';
  const trellis = flat ? (lot.seed % 2 === 0 ? -1 : 1) : 0;
  let kind: FacadeKind = 'cells';
  let chance = rng.next();
  for (const [name, share] of KINDS[district]) {
    kind = name;
    chance -= share;
    if (chance < 0) break;
  }
  if (lot.floors === 1 && kind === 'waves') kind = 'cells';

  const ceramic = paint('ceramic', rng.pick(CERAMIC), 0.2);
  const plaster = paint('plaster', tint(rng.pick(PLASTER[district])), 0.35);
  const timber = paint('timber', rng.pick(TIMBER), 0.3);
  const limestone = paint('limestone', [1, 0.96, 0.88], 0.4);
  const mosaic = paint('mosaic', rng.pick(MOSAIC), 0.2);
  const terracotta = paint('terracotta', [1, 0.95, 0.9], 0.3);
  const brick = paint('brick', [1.05, 0.95, 0.88], 0.35);
  const copper = paint('copper', [1, 1, 1], rng.range(0.3, 0.9));
  const warm = rng.next();
  const cloth = rng.pick(CLOTH);

  let wall: Paint = ceramic;
  let ground: Paint = ceramic;
  let shell: Paint = ceramic;
  let accent: Paint = timber;
  let roof: Paint = paint('ceramic', ceramic.color, 0.4);
  switch (district) {
    case 'centre':
      wall = kind === 'cells' && warm < 0.55 ? (warm < 0.3 ? limestone : plaster) : ceramic;
      ground = kind === 'cells' ? limestone : ceramic;
      accent = rng.pick([timber, timber, mosaic, limestone]);
      roof = rng.pick([ceramic, copper, paint('solar')]);
      break;
    case 'canals':
      wall = plaster;
      shell = warm < 0.5 ? ceramic : plaster;
      ground = warm < 0.35 ? limestone : plaster;
      accent = rng.pick([timber, terracotta, mosaic]);
      roof = rng.pick([paint('rooftile'), paint('rooftile'), paint('slate'), copper]);
      break;
    case 'terraces':
      wall = warm < 0.5 ? plaster : ceramic;
      ground = warm < 0.7 ? limestone : ceramic;
      accent = rng.pick([timber, limestone]);
      roof = rng.pick([ceramic, paint('solar'), paint('planter')]);
      break;
    case 'market':
      wall = warm < 0.45 ? brick : warm < 0.8 ? plaster : ceramic;
      ground = wall;
      shell = kind === 'lattice' ? timber : ceramic;
      accent = rng.pick([terracotta, timber, brick]);
      roof = rng.pick([paint('solar'), copper]);
      break;
    case 'energy':
      wall = warm < 0.5 ? ceramic : timber;
      ground = ceramic;
      accent = timber;
      roof = paint('solar');
      break;
    case 'wetlands':
      wall = warm < 0.62 ? timber : plaster;
      ground = wall;
      shell = warm < 0.62 ? timber : ceramic;
      accent = timber;
      roof = rng.pick([paint('planter'), paint('slate'), paint('planter')]);
      break;
  }

  const roofs: Record<DistrictId, readonly Design['roofStyle'][]> = {
    centre: ['canopy', 'shell'],
    canals: ['boat'],
    terraces: ['canopy', 'boat'],
    market: ['sheds', 'sheds', 'boat'],
    energy: ['sheds', 'canopy'],
    wetlands: ['boat'],
  };
  const roofStyle =
    lot.roof === 'dome' ? 'dome' : lot.roof === 'vault' ? 'glass' : rng.pick(roofs[district]);
  // Gables and sheds need the full width of the front.
  const soft = flat || roofStyle === 'canopy' || roofStyle === 'dome' || roofStyle === 'shell';

  // Generous corners make the buildings flow. The one at the trellis stays tight.
  const round = (): number => {
    const reach = district === 'canals' ? 0.9 : district === 'wetlands' ? 1 : 2.6;
    return Math.min(rng.range(reach * 0.55, reach), hw * 0.4, hd * 0.55);
  };
  const corners = [
    trellis < 0 || !soft ? 0.24 : round(),
    trellis > 0 || !soft ? 0.24 : round(),
    soft ? Math.min(rng.range(0.7, 1.7), hd * 0.3) : 0.3,
  ] as const;
  const inner = lot.width - (trellis === 0 ? 0 : 1.9);
  const roomy = kind === 'cells' && lot.floors > 3 ? 1.18 : 1;
  const bays = Math.max(2, Math.round(inner / (BAY[district] * roomy * rng.range(0.92, 1.12))));
  const canBend = flat && district !== 'wetlands' && (kind === 'cells' || kind === 'ribs');
  const openings: Record<DistrictId, readonly ArchKind[]> = {
    centre: ['cell', 'cell', 'basket', 'round'],
    canals: ['round', 'cell', 'cell', 'basket'],
    terraces: ['cell', 'round', 'basket'],
    market: ['cell', 'basket', 'round'],
    energy: ['cell', 'basket'],
    wetlands: ['cell', 'disc', 'round', 'basket'],
  };
  const opening = rng.pick(openings[district]);
  const frames: readonly Paint[] = [
    timber,
    timber,
    paint('iron', [1, 1, 1], 0.2),
    paint('ceramic', [0.95, 0.93, 0.88], 0.2),
  ];
  const design: Omit<Design, 'craft'> = {
    lot,
    kind,
    top: lot.y + lotHeight(lot.floors),
    hw,
    hd,
    trellis,
    corners,
    bend: canBend && rng.chance(0.6) ? [rng.range(0.18, 0.33), rng.int(1, 3)] : [0, 0],
    wall,
    ground,
    shell,
    accent,
    soffit: paint('timber', rng.pick(TIMBER), 0.2),
    frame: rng.pick(frames),
    metal: rng.chance(0.5) ? paint('brass', [0.9, 0.9, 0.9], 0.4) : paint('iron', [1, 1, 1], 0.3),
    deck: rng.pick([
      paint('timber', [0.95, 0.9, 0.85], 0.5),
      paint('paving', [1, 0.97, 0.92], 0.4),
      paint('ceramic', [0.95, 0.9, 0.8], 0.4),
    ]),
    roof,
    glow: district === 'centre' || rng.chance(0.4),
    bays,
    opening,
    groundOpening: rng.pick(['basket', 'cell', 'round', 'basket'] as const),
    glazing: rng.pick(
      district === 'canals' || district === 'wetlands'
        ? (['tee', 'stem', 'grid', 'split'] as const)
        : (['split', 'stem', 'plain', 'split'] as const),
    ),
    railing:
      district === 'wetlands'
        ? 'timber'
        : rng.pick(
            district === 'canals'
              ? (['fins', 'glass'] as const)
              : (['glass', 'fins', 'glass'] as const),
          ),
    open: rng.range(0.6, 0.76),
    loose: kind === 'cells' && opening === 'cell' && rng.chance(0.7),
    door: rng.int(0, bays - 1),
    pod: lot.floors >= 2 && kind === 'cells' && rng.chance(0.62) ? rng.int(0, bays - 1) : -1,
    balconies: rng.pick(['column', 'stagger', 'stagger', 'row', 'none'] as const),
    awnings:
      (district === 'market' || (district === 'canals' && rng.chance(0.3))) && rng.chance(0.75)
        ? [tint(cloth[0]), tint(cloth[1])]
        : undefined,
    gallery:
      kind === 'waves' || kind === 'lattice' || (district !== 'canals' && district !== 'wetlands'),
    attached: district === 'centre' || district === 'canals' || district === 'market',
    waves: [
      rng.range(0.55, 0.85) * (district === 'terraces' ? 1.1 : 1),
      rng.range(0.32, 0.62),
      rng.range(0, 6.28),
      rng.pick([0.55, 0.9, 1.6, 3.14]),
    ],
    roofStyle,
    seed: rng.next(),
  };
  if (lot.room) open(design);
  return { ...design, craft: planCraft(design) };
}
