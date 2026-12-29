import type { District } from '../plan/layout.ts';
import type { PlannedStreet } from '../plan/plan.ts';
import { districtAt } from '../plan/streets.ts';

type DistrictId = District['id'];

/** Streets with a place in the plan of the city have names that never change. */
const FIXED: Record<string, string> = {
  'sun-avenue': 'Sun Avenue',
  'garden-road': 'Garden Road',
  'wind-road': 'Wind Road',
  'farm-road': 'Farm Road',
  'east-ring': 'East Ring',
  'west-ring': 'West Ring',
  'ring-square-centre': 'Lily Square',
  'ring-square-canals': 'Ferry Square',
  'ring-square-terraces': 'Blossom Square',
  'ring-square-market': 'Market Square',
  'ring-square-energy': 'Breeze Square',
  'ring-square-wetlands': 'Heron Square',
  'ring-start': 'Morning Square',
};

/** Ways along the water. A canal may consist of several parts. */
const WALKS: readonly [start: string, name: string][] = [
  ['river--1', 'Alder Bank'],
  ['river-1', 'Willow Bank'],
  ['canal-outer--1', 'Kingfisher Walk'],
  ['canal-outer-1', 'Dragonfly Walk'],
  ['canal-cross--1', 'Duck Walk'],
  ['canal-cross-1', 'Otter Walk'],
  ['canal-link--1', 'Water Lily Walk'],
  ['canal-link-1', 'Pike Walk'],
];

/** Names for the streets of each district, from the longest to the shortest. */
const NAMES: Record<DistrictId, readonly string[]> = {
  centre: [
    'Skyline Street',
    'Lantern Street',
    'Orchid Street',
    'Cloud Street',
    'Glasshouse Street',
    'Swift Street',
    'Comet Street',
    'Moss Street',
    'Prism Street',
    'Hummingbird Lane',
    'Moonflower Lane',
    'Fern Lane',
    'Aurora Lane',
    'Feather Lane',
    'Echo Lane',
    'Ivy Steps',
    'Star Steps',
    'Dew Steps',
  ],
  canals: [
    'Mill Street',
    'Lock Street',
    'Ropemaker Street',
    'Lighthouse Street',
    'Boatbuilder Street',
    'Pearl Street',
    'Herring Street',
    'Bridge Street',
    'Sluice Lane',
    'Anchor Lane',
    'Paddle Lane',
    'Net Lane',
    'Pebble Lane',
    'Mussel Lane',
    'Ripple Lane',
    'Heron Lane',
    'Raft Lane',
    'Eel Lane',
    'Drizzle Lane',
    'Ladle Lane',
  ],
  terraces: [
    'Orchard Road',
    'Wisteria Street',
    'Vine Street',
    'Cherry Street',
    'Lavender Lane',
    'Magnolia Lane',
    'Thyme Lane',
    'Fig Lane',
    'Sage Lane',
    'Honey Lane',
    'Juniper Lane',
    'Rosemary Steps',
  ],
  market: [
    'Weaver Street',
    'Carpenter Street',
    'Potter Street',
    'Saffron Street',
    'Baker Street',
    'Dyer Street',
    'Tinker Street',
    'Cinnamon Street',
    'Clockmaker Street',
    'Lemon Street',
    'Glazier Street',
    'Kite Street',
    'Bicycle Street',
    'Pepper Street',
    'Bell Street',
    'Copper Street',
    'Basket Street',
    'Ginger Street',
    'Button Street',
    'Marble Street',
    'Teapot Lane',
    'Cobbler Lane',
    'Nutmeg Lane',
    'Ribbon Lane',
    'Apricot Lane',
    'Whistle Lane',
    'Spoon Lane',
    'Thimble Lane',
    'Candle Lane',
    'Olive Lane',
    'Biscuit Lane',
    'Needle Lane',
    'Parsley Lane',
    'Clay Lane',
  ],
  energy: ['Zephyr Lane', 'Sail Lane', 'Kestrel Lane', 'Whirl Lane'],
  wetlands: [
    'Cattail Road',
    'Barley Road',
    'Stork Street',
    'Beehive Street',
    'Clover Lane',
    'Meadow Lane',
    'Pumpkin Lane',
    'Frog Lane',
    'Sorrel Lane',
  ],
};

/** Enamel of the plates, so that the colour tells the district from far away. */
export const ENAMEL: Record<DistrictId, string> = {
  centre: '#12565a',
  canals: '#1f4a82',
  terraces: '#6b3a78',
  market: '#a5432b',
  energy: '#8a5a12',
  wetlands: '#3d6130',
};

export interface StreetName {
  street: PlannedStreet;
  name: string;
  district: DistrictId;
}

/** Shorter pieces only link two streets, and nobody would look for them. */
const SHORTEST = 60;

/** The names of all streets, by their id. Rings around the sites are part of the site. */
export function nameStreets(streets: readonly PlannedStreet[]): Map<string, StreetName> {
  const names = new Map<string, StreetName>();
  const open = new Map<DistrictId, PlannedStreet[]>();
  for (const street of streets) {
    const { id, line } = street;
    const middle = line.x.length >> 1;
    const district = districtAt(line.x[middle]!, line.z[middle]!).id;
    const name = FIXED[id] ?? WALKS.find(([start]) => id.startsWith(`${start}-`))?.[1];
    if (name) names.set(id, { street, name, district });
    else if (id.startsWith('street-') && line.length > SHORTEST) {
      const list = open.get(district) ?? [];
      list.push(street);
      open.set(district, list);
    }
  }
  for (const [district, list] of open) {
    const sorted = list.toSorted((a, b) => b.line.length - a.line.length);
    for (const [i, street] of sorted.entries()) {
      const name = NAMES[district][i];
      if (name) names.set(street.id, { street, name, district });
    }
  }
  return names;
}

/** A plate on top of a signpost. */
export interface Plate {
  name: string;
  district: DistrictId;
  /** The plate runs along (cos angle, sin angle), like its street. */
  angle: number;
  /** Height of the middle above the foot of the post. */
  height: number;
}

export const PLATE = { half: 0.62, high: 0.1, thick: 0.027, first: 3.14, step: 0.23 };
/** How far the edge of a street may be away from the post. */
const REACH = 12;

/** The streets that meet at a post, the nearest one first. */
export function platesOf(
  post: { x: number; z: number },
  names: Iterable<StreetName>,
): readonly Plate[] {
  const near: (Omit<Plate, 'height'> & { away: number })[] = [];
  for (const { street, name, district } of names) {
    const { x, z } = street.line;
    let best = Infinity;
    let at = 0;
    for (let i = 0; i < x.length; i++) {
      const away = Math.hypot(x[i]! - post.x, z[i]! - post.z);
      if (away >= best) continue;
      best = away;
      at = i;
    }
    const away = best - street.width / 2;
    if (away > REACH) continue;
    const a = Math.max(0, at - 1);
    const b = Math.min(x.length - 1, at + 1);
    near.push({ name, district, away, angle: Math.atan2(z[b]! - z[a]!, x[b]! - x[a]!) });
  }
  const plates: Plate[] = [];
  for (const { name, district, angle } of near.toSorted((a, b) => a.away - b.away)) {
    // A street that only goes on under another name would need a plate in the same direction.
    if (plates.some((p) => p.name === name || Math.abs(Math.sin(p.angle - angle)) < 0.35)) continue;
    plates.push({ name, district, angle, height: PLATE.first + plates.length * PLATE.step });
    if (plates.length === 2) break;
  }
  return plates;
}
