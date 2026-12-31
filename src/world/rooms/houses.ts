import type { Lot } from '../plan/buildings.ts';
import type { Raster } from '../plan/raster.ts';
import { CELL } from '../plan/raster.ts';
import { TERRAIN_HALF } from '../plan/layout.ts';

/** What a house that everybody can enter is used for. Each kind has a file in `kinds/`. */
export type RoomKind =
  | 'cafe'
  | 'library'
  | 'bakery'
  | 'pottery'
  | 'workshop'
  | 'music'
  | 'seeds'
  | 'study'
  | 'home'
  | 'school'
  | 'kitchen'
  | 'herbs'
  | 'bath'
  | 'theatre'
  | 'sails'
  | 'farm'
  | 'stars'
  | 'glass'
  | 'swap'
  | 'print'
  | 'radio'
  | 'toys';

/** Names for the map. */
export const ROOM_NAMES: Record<RoomKind, string> = {
  cafe: 'Café',
  library: 'Library',
  bakery: 'Bakery',
  pottery: 'Pottery',
  workshop: 'Repair workshop',
  music: 'Instrument maker',
  seeds: 'Seed house',
  study: 'Wetland study',
  home: 'Open home',
  school: 'School',
  kitchen: 'Shared kitchen',
  herbs: 'Herb room',
  bath: 'Bath house',
  theatre: 'Puppet theatre',
  sails: 'Sail loft',
  farm: 'Indoor farm',
  stars: 'Star room',
  glass: 'Glass workshop',
  swap: 'Swap shop',
  print: 'Print shop',
  radio: 'Radio station',
  toys: 'Toy maker',
};

export interface OpenHouse {
  kind: RoomKind;
  /** The house that stands here becomes the open one. */
  near: readonly [x: number, z: number];
  /** Raises the house, where the ground is a little higher than its floor. */
  lift?: number;
}

/** A house is found this close to its place in the list. */
const REACH = 8;

/** Close to where the player comes by, and only where the ground below the house is flat. */
export const OPEN_HOUSES: readonly OpenHouse[] = [
  { kind: 'cafe', near: [445, -601] },
  { kind: 'library', near: [-31, 27] },
  { kind: 'cafe', near: [-292, 345] },
  { kind: 'bakery', near: [12, 113] },
  { kind: 'pottery', near: [529, 289] },
  { kind: 'workshop', near: [378, 174] },
  { kind: 'music', near: [-449, 108] },
  { kind: 'seeds', near: [129, -474] },
  { kind: 'study', near: [-18, 484] },
  { kind: 'bakery', near: [350, -527] },
  { kind: 'cafe', near: [80, -59] },
  { kind: 'music', near: [82, 34] },
  { kind: 'workshop', near: [-117, 56] },
  { kind: 'pottery', near: [-495, 250] },
  { kind: 'bakery', near: [-440, 349] },
  { kind: 'cafe', near: [-277, 738] },
  { kind: 'workshop', near: [-666, -143] },
  { kind: 'home', near: [367, -559] },
  { kind: 'home', near: [-505, 220] },
  { kind: 'home', near: [-147, 595] },
  { kind: 'home', near: [-77, 109] },
  { kind: 'home', near: [493, 482] },
  { kind: 'home', near: [492, -644] },
  { kind: 'school', near: [125, 200] },
  { kind: 'school', near: [660, 280] },
  { kind: 'kitchen', near: [299, -7] },
  { kind: 'kitchen', near: [-557, 264] },
  { kind: 'herbs', near: [513, -565] },
  { kind: 'herbs', near: [-451, 193] },
  { kind: 'bath', near: [-366, 260] },
  { kind: 'bath', near: [-559, 624] },
  { kind: 'theatre', near: [59, 93] },
  { kind: 'theatre', near: [596, 494] },
  { kind: 'sails', near: [-398, -747], lift: 0.18 },
  { kind: 'sails', near: [-545, 436] },
  { kind: 'farm', near: [746, 22] },
  { kind: 'farm', near: [-494, 822] },
  { kind: 'stars', near: [427, -166] },
  { kind: 'stars', near: [198, -159] },
  { kind: 'glass', near: [-731, 299] },
  { kind: 'glass', near: [414, 733] },
  { kind: 'swap', near: [-192, -133] },
  { kind: 'swap', near: [134, 342] },
  { kind: 'print', near: [-56, 324] },
  { kind: 'print', near: [-668, 102] },
  { kind: 'radio', near: [-249, 23] },
  { kind: 'radio', near: [860, 201] },
  { kind: 'toys', near: [754, 458] },
  { kind: 'toys', near: [-377, -84] },
];

/** Number of an open house among those of its kind, in the order of the list. */
export function houseNumber({ room, x, z }: Pick<Lot, 'room' | 'x' | 'z'>): number {
  return OPEN_HOUSES.filter(({ kind }) => kind === room).findIndex(
    ({ near }) => Math.hypot(near[0] - x, near[1] - z) < REACH,
  );
}

/** The ground inside sinks by this, so that no earth shows above the floor. */
const SINK = 0.4;

/** Gives the open houses their use and removes the ground from their rooms. */
export function openHouses(lots: readonly Lot[], height: Raster): void {
  for (const { kind, near, lift = 0 } of OPEN_HOUSES) {
    let best: Lot | undefined;
    let least = REACH;
    for (const lot of lots) {
      if (lot.floors === 0 || lot.roof === 'tower') continue;
      const away = Math.hypot(lot.x - near[0], lot.z - near[1]);
      if (away >= least) continue;
      least = away;
      best = lot;
    }
    if (!best) throw new Error(`There is no house for the ${kind} at ${near.join(', ')}.`);
    best.room = kind;
    best.y += lift;
    sink(best, height);
  }
}

/** Only corners of the ground whose neighbours are inside too, so that nothing changes outside. */
function sink(lot: Lot, height: Raster): void {
  const c = Math.cos(lot.facing);
  const s = Math.sin(lot.facing);
  const reach = Math.hypot(lot.width, lot.depth) / 2;
  const side = Math.sqrt(height.data.length);
  const first = (value: number): number => Math.ceil((value - reach + TERRAIN_HALF) / CELL);
  const last = (value: number): number => Math.floor((value + reach + TERRAIN_HALF) / CELL);
  const margin = CELL * Math.SQRT2;
  for (let iz = first(lot.z); iz <= last(lot.z); iz++) {
    for (let ix = first(lot.x); ix <= last(lot.x); ix++) {
      const dx = ix * CELL - TERRAIN_HALF - lot.x;
      const dz = iz * CELL - TERRAIN_HALF - lot.z;
      if (Math.abs(dx * c + dz * s) > lot.depth / 2 - margin) continue;
      if (Math.abs(dz * c - dx * s) > lot.width / 2 - margin) continue;
      const cell = iz * side + ix;
      height.data[cell] = Math.min(height.data[cell]!, lot.y - SINK);
    }
  }
}
