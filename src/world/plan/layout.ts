import type { Points } from '../polyline.ts';

/** Authored skeleton of the city. Everything between these lines is generated. */

/** The playable city reaches from -HALF to +HALF on both axes. */
export const HALF = 1000;
/** The heightmap continues beyond the city, so that hills hide the border. */
export const TERRAIN_HALF = 1280;
export const WATER_LEVEL = 0;

export type DistrictId = 'centre' | 'canals' | 'terraces' | 'market' | 'energy' | 'wetlands';

export interface District {
  id: DistrictId;
  name: string;
  x: number;
  z: number;
  /** Reach of the district when it competes with its neighbours for a place. */
  reach: number;
  /** How streets run: along a fixed direction, around the centre, or along the contour lines. */
  streets: { kind: 'grid'; angle: number } | { kind: 'radial' } | { kind: 'contour' };
  /** Distance between parallel streets. */
  spacing: number;
  lot: { width: [number, number]; depth: [number, number]; gap: [number, number] };
  floors: [number, number];
  /** Share of the frontage that gets a building. The rest becomes gardens. */
  density: number;
  square: number;
}

export const DISTRICTS: readonly District[] = [
  {
    id: 'centre',
    name: 'Spire Quarter',
    x: 0,
    z: 0,
    reach: 300,
    streets: { kind: 'radial' },
    spacing: 52,
    lot: { width: [10, 18], depth: [11, 15], gap: [0, 1.5] },
    floors: [3, 6],
    density: 0.94,
    square: 34,
  },
  {
    id: 'canals',
    name: 'Canal Quarter',
    x: -470,
    z: 270,
    reach: 300,
    streets: { kind: 'grid', angle: 0.22 },
    spacing: 56,
    lot: { width: [8, 14], depth: [10, 14], gap: [0, 2.5] },
    floors: [2, 4],
    density: 0.88,
    square: 24,
  },
  {
    id: 'terraces',
    name: 'Terrace Gardens',
    x: 400,
    z: -560,
    reach: 380,
    streets: { kind: 'contour' },
    spacing: 74,
    lot: { width: [11, 18], depth: [10, 14], gap: [5, 14] },
    floors: [2, 3],
    density: 0.68,
    square: 24,
  },
  {
    id: 'market',
    name: 'Market and Workshops',
    x: 430,
    z: 270,
    reach: 330,
    streets: { kind: 'grid', angle: 0.62 },
    spacing: 66,
    lot: { width: [13, 26], depth: [13, 20], gap: [0.5, 5] },
    floors: [2, 4],
    density: 0.86,
    square: 38,
  },
  {
    id: 'energy',
    name: 'Energy Park',
    x: -440,
    z: -600,
    reach: 350,
    streets: { kind: 'contour' },
    spacing: 104,
    lot: { width: [14, 26], depth: [12, 20], gap: [10, 30] },
    floors: [1, 3],
    density: 0.42,
    square: 28,
  },
  {
    id: 'wetlands',
    name: 'Wetlands and Farms',
    x: -300,
    z: 770,
    reach: 380,
    streets: { kind: 'grid', angle: -0.35 },
    spacing: 112,
    lot: { width: [10, 18], depth: [9, 14], gap: [12, 36] },
    floors: [1, 2],
    density: 0.36,
    square: 20,
  },
];

export interface WaterLine {
  id: string;
  kind: 'river' | 'canal';
  halfWidth: number;
  /** Height of the bed. */
  bed: number;
  control: Points;
}

export const WATERS: readonly WaterLine[] = [
  {
    id: 'river',
    kind: 'river',
    halfWidth: 17,
    bed: -3.4,
    control: [
      [-1300, -330],
      [-980, -250],
      [-620, -170],
      [-300, -90],
      [-195, 90],
      [-225, 300],
      [-190, 480],
      [-60, 660],
      [90, 860],
      [120, 1080],
      [120, 1300],
    ],
  },
  {
    id: 'canal-outer',
    kind: 'canal',
    halfWidth: 4.5,
    bed: -1.9,
    control: [
      [-197, 60],
      [-350, 60],
      [-540, 110],
      [-655, 260],
      [-600, 430],
      [-430, 500],
      [-200, 450],
    ],
  },
  {
    id: 'canal-cross',
    kind: 'canal',
    halfWidth: 4,
    bed: -1.9,
    control: [
      [-650, 290],
      [-540, 320],
      [-410, 285],
      [-222, 270],
    ],
  },
  {
    id: 'canal-link',
    kind: 'canal',
    halfWidth: 3.5,
    bed: -1.9,
    control: [
      [-400, 68],
      [-385, 170],
      [-410, 285],
      [-385, 400],
      [-395, 498],
    ],
  },
];

export type StreetKind = 'avenue' | 'promenade' | 'street' | 'lane';

export const STREET_WIDTH: Record<StreetKind, number> = {
  avenue: 15,
  promenade: 7,
  street: 7.5,
  lane: 4.2,
};

export const AVENUES: readonly { id: string; tram: boolean; control: Points }[] = [
  {
    id: 'sun-avenue',
    tram: true,
    control: [
      [-960, 20],
      [-760, 10],
      [-560, 30],
      [-360, 10],
      [-160, 0],
      [0, 0],
      [170, 50],
      [310, 170],
      [430, 270],
      [640, 330],
      [960, 330],
    ],
  },
  {
    id: 'garden-road',
    tram: false,
    control: [
      [0, 0],
      [70, -150],
      [70, -310],
      [190, -420],
      [330, -430],
      [400, -560],
      [330, -690],
      [420, -800],
      [600, -840],
    ],
  },
  {
    id: 'wind-road',
    tram: false,
    control: [
      [0, 0],
      [-70, -170],
      [-190, -300],
      [-330, -420],
      [-440, -600],
      [-420, -760],
      [-520, -900],
    ],
  },
  {
    id: 'farm-road',
    tram: true,
    control: [
      [0, 0],
      [40, 190],
      [20, 390],
      [-100, 560],
      [-210, 690],
      [-300, 770],
      [-520, 860],
      [-760, 880],
    ],
  },
  {
    id: 'east-ring',
    tram: false,
    control: [
      [400, -560],
      [560, -420],
      [600, -200],
      [560, 20],
      [430, 270],
      [330, 480],
      [170, 560],
      [-10, 470],
    ],
  },
  {
    id: 'west-ring',
    tram: false,
    control: [
      [-440, -600],
      [-600, -430],
      [-690, -230],
      [-700, -60],
      [-730, 160],
      [-740, 400],
      [-620, 600],
      [-440, 690],
      [-300, 770],
    ],
  },
];

export type SiteId = 'solar' | 'wind' | 'garden' | 'water' | 'tram';

export interface SiteSpec {
  id: SiteId;
  name: string;
  district: DistrictId;
  x: number;
  z: number;
  /** Open space kept free of generated buildings. */
  radius: number;
}

export const SITES: readonly SiteSpec[] = [
  { id: 'solar', name: 'Solar Array', district: 'terraces', x: 455, z: -640, radius: 30 },
  { id: 'wind', name: 'Wind Turbine', district: 'energy', x: -500, z: -690, radius: 34 },
  { id: 'garden', name: 'Rooftop Garden', district: 'centre', x: 62, z: 62, radius: 22 },
  { id: 'water', name: 'Water Channel', district: 'canals', x: -432, z: 318, radius: 24 },
  { id: 'tram', name: 'Tram Stop', district: 'market', x: 385, z: 205, radius: 20 },
];

export type GardenId = 'mirrors' | 'colours' | 'gates';

export interface LightGardenSpec extends Omit<SiteSpec, 'id'> {
  id: GardenId;
}

/** Riddles for people who like to think. Nothing else in the city needs them. */
export const LIGHT_GARDENS: readonly LightGardenSpec[] = [
  { id: 'mirrors', name: 'Garden of Mirrors', district: 'terraces', x: 144, z: -496, radius: 17 },
  { id: 'colours', name: 'Garden of Colours', district: 'market', x: 304, z: 304, radius: 17 },
  { id: 'gates', name: 'Garden of Gates', district: 'wetlands', x: -128, z: 368, radius: 17 },
];

export interface PathSpec {
  id: string;
  /** From the middle of a street up to the middle of the lane around the place. */
  control: Points;
  /** Level places with a bench, in metres along the path. */
  rests: readonly number[];
  /** Side of the benches: 1 is to the right on the way up. */
  seats: 1 | -1;
}

/** Footpaths to places that can be seen from a square or a stop, but that no street reaches there. */
export const PATHS: readonly PathSpec[] = [
  {
    id: 'path-solar',
    control: [
      [423.1, -565.7],
      [434, -564.5],
      [449, -566],
      [460, -573],
      [461, -583],
      [451, -587.5],
      [439, -586.5],
      [431.5, -593],
      [430.5, -603],
      [435.6, -617.3],
    ],
    rests: [42],
    seats: 1,
  },
  {
    id: 'path-wind',
    control: [
      [-460, -619],
      [-470, -620],
      [-480, -621.5],
      [-487, -626],
      [-484, -633],
      [-480, -639],
      [-484, -645],
      [-493, -647.2],
      [-502, -648.2],
      [-507.3, -651.5],
      [-508.8, -657.2],
    ],
    rests: [31],
    seats: -1,
  },
  {
    id: 'path-mirrors',
    control: [
      [177.5, -413.2],
      [174, -426],
      [166, -438],
      [161, -449],
      [153, -459],
      [149, -469],
      [147.1, -479.4],
    ],
    rests: [38],
    seats: 1,
  },
  {
    // A gap between two houses, from the tram to the garden behind them
    id: 'path-garden',
    control: [
      [15.8, 65.4],
      [25, 62.95],
      [36, 60.05],
      [40.6, 58.8],
    ],
    rests: [],
    seats: 1,
  },
];

/**
 * Sites whose lane gets an even rise from end to end. The ground beside a wide road keeps the height
 * of the road, so that the lane would have to climb all at once behind it.
 */
export const EVEN_LANES: readonly SiteId[] = ['wind'];

/** The game opens on this terrace, looking over the river towards the evening sun. */
export const START = { x: 372, z: -534, yaw: 2.72, radius: 15 } as const;
