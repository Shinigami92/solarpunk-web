/** Everything that grows in the city. Plain data, so that the worker can use it as well. */
export const PLANT_KINDS = [
  // Trees
  'plane',
  'olive',
  'cypress',
  'cherry',
  'jacaranda',
  'willow',
  'pine',
  'citrus',
  // Shrubs
  'laurel',
  'hydrangea',
  'oleander',
  'lavender',
  'fern',
  'broom',
  // Vines and hanging plants
  'ivy',
  'bougainvillea',
  'trailing',
  // Water
  'reed',
  'lily',
  // Fields
  'lettuce',
  'bean',
  'wheat',
  // Meadow
  'daisy',
  'poppy',
  'plume',
  // Not a plant, but it lies between them, has moss and is drawn in the same way.
  'boulder',
] as const;

export type PlantKind = (typeof PLANT_KINDS)[number];

export const TREE_KINDS = PLANT_KINDS.slice(0, 8);

export interface PlantPlacement {
  kind: PlantKind;
  x: number;
  /** Height of the root. */
  y: number;
  z: number;
  /**
   * Turns the local x axis to the direction (cos yaw, sin yaw) in the xz plane, like `Lot.facing`.
   * Vines grow on the local yz plane and look along x. Crop rows run along z.
   */
  yaw: number;
  scale: number;
  /** Extra factor for the height. */
  stretch: number;
  /** Random value from 0 to 1 for colour, age and timing. */
  seed: number;
  /**
   * For vines on a slope instead of a wall: how far their wall leans back, in radians. Up to
   * `MOST_LEAN`.
   */
  lean?: number;
}

export const MOST_LEAN = 1.4;

/** Size at scale 1 in metres. The radius of trees is that of the crown. */
export const PLANT_SIZE: Record<PlantKind, { radius: number; height: number; trunk: number }> = {
  plane: { radius: 5.4, height: 14.5, trunk: 0.5 },
  olive: { radius: 2.9, height: 5.4, trunk: 0.4 },
  cypress: { radius: 1.25, height: 12.5, trunk: 0.5 },
  cherry: { radius: 3.7, height: 6.4, trunk: 0.3 },
  jacaranda: { radius: 4.9, height: 9.6, trunk: 0.35 },
  willow: { radius: 5, height: 9.6, trunk: 0.5 },
  pine: { radius: 5, height: 13.5, trunk: 0.4 },
  citrus: { radius: 1.8, height: 3.9, trunk: 0.2 },
  laurel: { radius: 1, height: 1.7, trunk: 0.8 },
  hydrangea: { radius: 0.95, height: 1.35, trunk: 0.7 },
  oleander: { radius: 1.25, height: 2.6, trunk: 0.8 },
  lavender: { radius: 0.62, height: 0.85, trunk: 0.4 },
  fern: { radius: 0.85, height: 0.75, trunk: 0.4 },
  broom: { radius: 1.05, height: 1.6, trunk: 0.6 },
  ivy: { radius: 2, height: 6, trunk: 2 },
  bougainvillea: { radius: 2, height: 5, trunk: 2 },
  trailing: { radius: 1.1, height: 2.6, trunk: 1.1 },
  reed: { radius: 0.95, height: 2.3, trunk: 0.6 },
  lily: { radius: 1.5, height: 0.3, trunk: 1.5 },
  lettuce: { radius: 1.5, height: 0.4, trunk: 1.5 },
  bean: { radius: 1.5, height: 1.9, trunk: 1.5 },
  wheat: { radius: 1.4, height: 1.05, trunk: 1.4 },
  daisy: { radius: 0.95, height: 0.6, trunk: 0.5 },
  poppy: { radius: 0.95, height: 0.7, trunk: 0.5 },
  plume: { radius: 0.75, height: 1.25, trunk: 0.35 },
  boulder: { radius: 0.95, height: 0.9, trunk: 0.8 },
};

const TREES: ReadonlySet<PlantKind> = new Set(TREE_KINDS);

/** The crowns of the trees among these plants, as balls that hide what is behind them. */
export const crownsOf = (
  plants: readonly PlantPlacement[],
): { x: number; y: number; z: number; radius: number }[] =>
  plants
    .filter(({ kind }) => TREES.has(kind))
    .map(({ kind, x, y, z, scale, stretch }) => {
      const { radius, height } = PLANT_SIZE[kind];
      const high = height * scale * stretch;
      return { x, y: y + high * 0.68, z, radius: Math.min(radius * scale * 0.8, high * 0.32) };
    });

/** The trunks and stones among these plants. Crowns and shrubs stay soft. */
export const trunksOf = (
  plants: readonly PlantPlacement[],
): { x: number; y: number; z: number; radius: number; height: number }[] =>
  plants
    .filter(({ kind }) => TREES.has(kind) || kind === 'boulder')
    .map(({ kind, x, y, z, scale, stretch }) => {
      const height = PLANT_SIZE[kind].height * scale * stretch;
      return {
        x,
        y,
        z,
        radius: PLANT_SIZE[kind].trunk * scale * (kind === 'boulder' ? 0.95 : 0.7),
        // Trunks are too high to climb on, but low enough to glide through the crown.
        height: kind === 'boulder' ? height * 0.92 : Math.min(4.5, Math.max(2.8, height * 0.5)),
      };
    });
