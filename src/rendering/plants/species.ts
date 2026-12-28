import { Color, Vector4 } from 'three/webgpu';
import { uniformArray } from 'three/tsl';
import type { Node } from 'three/webgpu';
import {
  PLANT_KINDS,
  PLANT_SIZE,
  TREE_KINDS,
  type PlantKind,
} from '../../world/vegetation/kinds.ts';

interface Look {
  leaf: readonly [dark: number, light: number];
  /** Leaves in a dormant place. */
  dry: number;
  flower: readonly [first: number, second: number];
  /** Share of plants that mix all accent colours instead of their own two. */
  mixed?: number;
  /** Hearts of the flowers are dark instead of yellow. */
  darkHeart?: boolean;
  bark: readonly [dark: number, light: number];
  /** How much light shines through. */
  through: number;
  roughness: number;
  /** Movement of the tip in metres in a fresh breeze. */
  wind: number;
  /** Distances at which the middle level and the far level begin. */
  reach: readonly [middle: number, far: number];
  shadow: number;
}

const LOOKS: Record<PlantKind, Look> = {
  plane: {
    leaf: [0x2c471c, 0x7c993f],
    dry: 0x9a8352,
    flower: [0xffffff, 0xffffff],
    bark: [0x6f6249, 0xc9bc97],
    through: 1,
    roughness: 0.62,
    wind: 0.75,
    reach: [42, 135],
    shadow: 170,
  },
  olive: {
    leaf: [0x3f4f33, 0x8e9d73],
    dry: 0x8f8463,
    flower: [0xf4f0d8, 0xffffff],
    bark: [0x4a4034, 0x94866f],
    through: 0.55,
    roughness: 0.55,
    wind: 0.32,
    reach: [32, 115],
    shadow: 130,
  },
  cypress: {
    leaf: [0x1f3520, 0x587244],
    dry: 0x6c6442,
    flower: [0xffffff, 0xffffff],
    bark: [0x5a4a39, 0x8d7a62],
    through: 0.35,
    roughness: 0.72,
    wind: 0.55,
    reach: [36, 130],
    shadow: 170,
  },
  cherry: {
    leaf: [0x35572a, 0x7f9f4e],
    dry: 0x9b7d55,
    flower: [0xe58f9c, 0xffeae6],
    bark: [0x4d352c, 0x8f6f5e],
    through: 1.4,
    roughness: 0.66,
    wind: 0.4,
    reach: [36, 125],
    shadow: 140,
  },
  jacaranda: {
    leaf: [0x38602c, 0x86a852],
    dry: 0x94834f,
    flower: [0x6f55b5, 0xc3b0ee],
    bark: [0x54473a, 0x97866f],
    through: 1,
    roughness: 0.62,
    wind: 0.5,
    reach: [40, 130],
    shadow: 150,
  },
  willow: {
    leaf: [0x3d5524, 0x869a4c],
    dry: 0xa4915a,
    flower: [0xffffff, 0xffffff],
    bark: [0x4c4234, 0x8d7d66],
    through: 0.82,
    roughness: 0.6,
    wind: 0.8,
    reach: [42, 135],
    shadow: 150,
  },
  pine: {
    leaf: [0x274325, 0x7c9850],
    dry: 0x857a4c,
    flower: [0xffffff, 0xffffff],
    bark: [0x54402f, 0x97765a],
    through: 0.5,
    roughness: 0.66,
    wind: 0.55,
    reach: [40, 135],
    shadow: 170,
  },
  citrus: {
    leaf: [0x274a1d, 0x7a9f3e],
    dry: 0x918150,
    flower: [0xe07a1c, 0xffb347],
    bark: [0x5d5140, 0xa1927a],
    through: 0.75,
    roughness: 0.42,
    wind: 0.2,
    reach: [30, 105],
    shadow: 110,
  },
  laurel: {
    leaf: [0x2b4a22, 0x86a54a],
    dry: 0x8a7a4b,
    flower: [0xffffff, 0xffffff],
    bark: [0x4d4234, 0x85765f],
    through: 0.65,
    roughness: 0.45,
    wind: 0.1,
    reach: [18, 105],
    shadow: 60,
  },
  hydrangea: {
    leaf: [0x30522a, 0x86a853],
    dry: 0x8f7d50,
    flower: [0x9c8fd6, 0xf6f1ea],
    bark: [0x4d4234, 0x85765f],
    through: 0.8,
    roughness: 0.55,
    wind: 0.08,
    reach: [18, 105],
    shadow: 50,
  },
  oleander: {
    leaf: [0x35532c, 0x8ca760],
    dry: 0x8f8154,
    flower: [0xd9543f, 0xf5a592],
    bark: [0x4d4234, 0x85765f],
    through: 0.7,
    roughness: 0.5,
    wind: 0.18,
    reach: [20, 115],
    shadow: 70,
  },
  lavender: {
    leaf: [0x5d6e52, 0xb4c09c],
    dry: 0x8c8261,
    flower: [0x6b4596, 0xbb9fe0],
    bark: [0x6a7050, 0x8f9a70],
    through: 0.6,
    roughness: 0.75,
    wind: 0.12,
    reach: [16, 85],
    shadow: 0,
  },
  fern: {
    leaf: [0x36561f, 0x93b14b],
    dry: 0x94763f,
    flower: [0xffffff, 0xffffff],
    bark: [0x5a5a30, 0x86804a],
    through: 1,
    roughness: 0.6,
    wind: 0.09,
    reach: [18, 70],
    shadow: 30,
  },
  broom: {
    leaf: [0x46602c, 0x96ad58],
    dry: 0x8f8252,
    flower: [0xcf9a00, 0xffdc2e],
    bark: [0x4d5c2c, 0x7c8c48],
    through: 0.9,
    roughness: 0.65,
    wind: 0.2,
    reach: [18, 100],
    shadow: 0,
  },
  ivy: {
    leaf: [0x25421d, 0x7c9a45],
    dry: 0x84714a,
    flower: [0xffffff, 0xffffff],
    bark: [0x52453a, 0x85725d],
    through: 0.6,
    roughness: 0.42,
    wind: 0.06,
    reach: [24, 230],
    shadow: 60,
  },
  bougainvillea: {
    leaf: [0x34541f, 0x8aa648],
    dry: 0x8b7650,
    flower: [0xc93f74, 0xf79a9e],
    bark: [0x52453a, 0x85725d],
    through: 1.1,
    roughness: 0.6,
    wind: 0.08,
    reach: [24, 230],
    shadow: 60,
  },
  trailing: {
    leaf: [0x33542a, 0x7f9f50],
    dry: 0x8d7b4f,
    flower: [0xf4efe6, 0xc8b5ee],
    bark: [0x5e6a38, 0x87904f],
    through: 0.75,
    roughness: 0.55,
    wind: 0.28,
    reach: [20, 170],
    shadow: 0,
  },
  reed: {
    leaf: [0x4d6128, 0xaeb562],
    dry: 0xab935c,
    flower: [0x7a5638, 0xc9a982],
    bark: [0x7c7a42, 0xa79c5c],
    through: 0.95,
    roughness: 0.6,
    wind: 0.42,
    reach: [18, 130],
    shadow: 0,
  },
  lily: {
    leaf: [0x35582b, 0x86a552],
    dry: 0x83754a,
    flower: [0xf09db4, 0xfff4ee],
    bark: [0x5a5a30, 0x86804a],
    through: 0.4,
    roughness: 0.32,
    wind: 0.02,
    reach: [30, 120],
    shadow: 0,
  },
  lettuce: {
    leaf: [0x44682a, 0x9cbb5e],
    dry: 0x97834f,
    flower: [0xffffff, 0xffffff],
    bark: [0x6b6040, 0x9a8a60],
    through: 0.9,
    roughness: 0.5,
    wind: 0.01,
    reach: [16, 75],
    shadow: 0,
  },
  bean: {
    leaf: [0x315220, 0x799a44],
    dry: 0x94804f,
    flower: [0xc4301c, 0xf07040],
    bark: [0x8a7452, 0xbda57c],
    through: 0.72,
    roughness: 0.6,
    wind: 0.08,
    reach: [18, 95],
    shadow: 40,
  },
  wheat: {
    leaf: [0x7f7a2a, 0xcfae4a],
    dry: 0xa48f5c,
    flower: [0xa8741c, 0xeec04e],
    bark: [0xa38c48, 0xc9ae66],
    through: 1.05,
    roughness: 0.62,
    wind: 0.3,
    reach: [20, 125],
    shadow: 0,
  },
  daisy: {
    leaf: [0x50702a, 0x8fab4a],
    dry: 0xa08a55,
    flower: [0xf7efe0, 0xffffff],
    mixed: 0.45,
    bark: [0x5c7030, 0x8c9c50],
    through: 1,
    roughness: 0.65,
    wind: 0.16,
    reach: [16, 75],
    shadow: 0,
  },
  poppy: {
    leaf: [0x50702a, 0x8fab4a],
    dry: 0xa08a55,
    flower: [0xc81e0c, 0xf4512e],
    mixed: 0.4,
    darkHeart: true,
    bark: [0x5c7030, 0x8c9c50],
    through: 1,
    roughness: 0.65,
    wind: 0.16,
    reach: [16, 75],
    shadow: 0,
  },
  plume: {
    leaf: [0x51652a, 0xb0b866],
    dry: 0xb09c60,
    flower: [0xb98f66, 0xf0e0bc],
    bark: [0x7c7a42, 0xb3a566],
    through: 1.05,
    roughness: 0.62,
    wind: 0.36,
    reach: [18, 120],
    shadow: 0,
  },
  boulder: {
    leaf: [0x3c5a24, 0x84a044],
    dry: 0x8a7f5c,
    flower: [0xffffff, 0xffffff],
    bark: [0x6b6355, 0xc4b9a2],
    through: 0,
    roughness: 0.9,
    // Never 0, because the shader divides by it.
    wind: 0.001,
    reach: [22, 140],
    shadow: 70,
  },
};

/** Rows of four values per species in the table that all shaders read. */
export const ROW = {
  leafDark: 0, // w: light that shines through
  leafLight: 1, // w: roughness
  dry: 2, // w: wind
  flowerA: 3, // w: share of mixed colours
  flowerB: 4, // w: 1 if single plants have copper leaves
  barkDark: 5, // w: 1 if the hearts of the flowers are dark instead of yellow
  barkLight: 6,
  reach: 7, // middle level begins, its fade, far level begins, its fade
  size: 8, // radius, height, shadow distance, impostor row or -1
  clusters: 9, // first and count of the near level, first and count of the middle level
  casters: 10, // first and count of the shadow level, shapes to choose from, 1 for climbers
} as const;
export const ROWS = 11;

/** Clusters of the first shape of a species. Its other shapes follow with the same count. */
export interface ClusterRange {
  variants: number;
  near: [first: number, count: number];
  middle: [first: number, count: number];
  shadow: [first: number, count: number];
}

/** Their plants grow into each other, so their colours change with the place and not per plant. */
const CLIMBERS: ReadonlySet<PlantKind> = new Set(['ivy', 'bougainvillea', 'trailing']);

/** Trees and shrubs that turn copper here and there. Copper herbs look like holes in a lawn. */
const COPPER: ReadonlySet<PlantKind> = new Set([
  ...TREE_KINDS,
  'hydrangea',
  'ivy',
  'bougainvillea',
  'trailing',
]);

export function createSpeciesTable(ranges: Record<PlantKind, ClusterRange>) {
  const rows: Vector4[] = [];
  const color = new Color();
  const tint = (hex: number, w = 0): Vector4 => {
    color.setHex(hex);
    return new Vector4(color.r, color.g, color.b, w);
  };
  for (const kind of PLANT_KINDS) {
    const look = LOOKS[kind];
    const { near, middle, shadow, variants } = ranges[kind];
    const { radius, height } = PLANT_SIZE[kind];
    const [from, far] = look.reach;
    rows.push(
      tint(look.leaf[0], look.through),
      tint(look.leaf[1], look.roughness),
      tint(look.dry, look.wind),
      tint(look.flower[0], look.mixed ?? 0),
      tint(look.flower[1], COPPER.has(kind) ? 1 : 0),
      tint(look.bark[0], look.darkHeart ? 1 : 0),
      tint(look.bark[1]),
      new Vector4(from, from * 0.22, far, far * 0.18),
      new Vector4(radius, height, look.shadow, TREE_KINDS.indexOf(kind)),
      new Vector4(near[0], near[1], middle[0], middle[1]),
      new Vector4(shadow[0], shadow[1], variants, CLIMBERS.has(kind) ? 1 : 0),
    );
  }
  return uniformArray(rows, 'vec4');
}

export type SpeciesTable = ReturnType<typeof createSpeciesTable>;

export const speciesRow = (table: SpeciesTable, species: Node<'uint'>, row: number): Node<'vec4'> =>
  table.element(species.mul(ROWS).add(row)) as unknown as Node<'vec4'>;
