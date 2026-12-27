import { SURFACES, type SurfaceName } from '../../world/surface.ts';
import { HELPERS, RECIPES, type HelperName, type Recipe } from './recipes.ts';

/** How a surface ages and what is mixed into it. All values are 0 to 1, except the grain. */
export interface Traits {
  /** Fine relief up close: which grain, and how strong. */
  grain: 'stone' | 'wood' | 'none';
  grainStrength: number;
  /** Difference in tone from block to block. */
  blocks: number;
  /** Slow change of tone over several metres. */
  macro: number;
  /** Moss in joints and on upward faces. */
  moss: number;
  /** Dust and bleaching of a dormant place. */
  dust: number;
  /** Rain streaks. */
  streaks: number;
  /** Brighter worn edges. */
  edges: number;
  /** Plants: they turn to straw when the place is dormant. */
  living: number;
}

const traits = (
  grain: Traits['grain'],
  grainStrength: number,
  blocks: number,
  macro: number,
  moss: number,
  dust: number,
  streaks: number,
  edges: number,
  living = 0,
): Traits => ({ grain, grainStrength, blocks, macro, moss, dust, streaks, edges, living });

export const TRAITS: Record<SurfaceName, Traits> = {
  limestone: traits('stone', 1.2, 0.16, 1, 0.75, 0.7, 0.9, 0.5),
  plaster: traits('stone', 0.8, 0, 0.9, 0.35, 0.7, 1, 0.2),
  brick: traits('stone', 1, 0.24, 0.8, 0.65, 0.7, 0.7, 0.4),
  terracotta: traits('stone', 0.2, 0.18, 0.5, 0.3, 0.5, 0.4, 0.3),
  timber: traits('wood', 1, 0.24, 0.6, 0.25, 0.8, 0.7, 0.4),
  beam: traits('wood', 0.8, 0.12, 0.5, 0.15, 0.6, 0.4, 0.4),
  copper: traits('stone', 0.15, 0.06, 0.5, 0.1, 0.4, 0.6, 0.2),
  brass: traits('none', 0, 0, 0.3, 0, 0.5, 0.2, 0.3),
  iron: traits('stone', 0.4, 0, 0.4, 0.15, 0.6, 0.3, 0.6),
  rooftile: traits('stone', 0.8, 0.13, 0.9, 0.5, 0.6, 0.3, 0.4),
  slate: traits('stone', 0.6, 0.2, 0.8, 0.6, 0.6, 0.3, 0.4),
  planter: traits('none', 0, 0, 0.8, 0, 0.15, 0, 0, 1),
  solar: traits('none', 0, 0.12, 0, 0, 0.35, 0, 0),
  window: traits('none', 0, 0, 0, 0, 0.2, 0, 0),
  glass: traits('none', 0, 0, 0, 0, 0.3, 0.2, 0),
  fabric: traits('none', 0, 0, 0.5, 0, 0.7, 0.2, 0),
  cobble: traits('stone', 0.8, 0.16, 0.8, 0.9, 0.6, 0, 0.4),
  paving: traits('stone', 0.8, 0.14, 0.8, 0.75, 0.6, 0, 0.4),
  gravel: traits('stone', 0.5, 0, 0.9, 0.3, 0.6, 0, 0),
  grass: traits('none', 0, 0, 1, 0, 0.15, 0, 0, 1),
  earth: traits('stone', 0.7, 0, 0.8, 0.6, 0.7, 0, 0),
  rock: traits('stone', 1.8, 0, 1, 0.8, 0.5, 0.6, 0.3),
  mosaic: traits('none', 0, 0, 0.3, 0.1, 0.6, 0.2, 0),
  emissive: traits('none', 0, 0, 0, 0, 0.2, 0, 0),
  ceramic: traits('stone', 0.3, 0.075, 0.35, 0.5, 0.45, 0.45, 0),
  curtain: traits('none', 0, 0, 0, 0, 0, 0, 0),
  lightline: traits('none', 0, 0, 0, 0, 0, 0, 0),
};

/** Surfaces with the same recipe share one layer of the texture arrays. */
export interface LayerPlan {
  recipes: Recipe[];
  layerOf(name: SurfaceName | HelperName): number;
}

export function planLayers(): LayerPlan {
  const all: Record<string, Recipe> = { ...RECIPES, ...HELPERS };
  const recipes: Recipe[] = [];
  const layers = new Map<string, number>();
  for (const [name, recipe] of Object.entries(all)) {
    let layer = recipes.findIndex(({ code }) => code === recipe.code);
    if (layer < 0) layer = recipes.push(recipe) - 1;
    layers.set(name, layer);
  }
  return { recipes, layerOf: (name) => layers.get(name)! };
}

/** Numbers per surface for the shader, five vectors each. */
export const VECTORS = 5;

export function surfaceTable(plan: LayerPlan): [number, number, number, number][] {
  return SURFACES.flatMap((name): [number, number, number, number][] => {
    const { period, rows, fixed, metalness = 0 } = RECIPES[name];
    const t = TRAITS[name];
    const mode = rows ? 0 : fixed ? 2 : 1;
    const grain =
      t.grain === 'none' ? 0 : plan.layerOf(t.grain === 'wood' ? 'grainWood' : 'grainStone');
    return [
      [1 / period[0], 1 / period[1], rows?.pitch[0] ?? 0, rows?.pitch[1] ?? 1],
      [rows?.bond ?? 0, rows?.vertical ? 1 : 0, mode, plan.layerOf(name)],
      [metalness, grain, t.grainStrength, t.blocks],
      [t.moss, t.dust, t.streaks, t.edges],
      [t.macro, t.living, 0, 0],
    ];
  });
}

/** The glass front of a tower. Lengths are metres. */
export interface Front {
  /** Height of the slab edges and how far they stand out. */
  slab: number;
  ledge: number;
  /** Fins in front of the glass: distance, width and how far they stand out. */
  every: number;
  fin: number;
  deep: number;
  /** Share of solar panes in their fields. */
  solar: number;
  /** Mean height of the plants on every slab, 0 for none. */
  green: number;
  /** Fins of metal. */
  metal: number;
  /** Whether its lines of light are amber or teal. */
  amber: boolean;
  /** Colour of reflections, and how strong they are when seen straight on. */
  glass: readonly [number, number, number];
  gloss: number;
  /** Colour of the slab edges relative to the fins. */
  edge: readonly [number, number, number];
  /** Share of floors that are lit from wall to wall. */
  lit: number;
}

/** In the order of `FRONT_MARK` in src/world/towers/design.ts. */
export const FRONTS: readonly Front[] = [
  // The landmark: slim, white and full of light
  {
    slab: 0.4,
    ledge: 0.3,
    every: 6,
    fin: 0.16,
    deep: 0.2,
    solar: 0.3,
    green: 0,
    metal: 0,
    amber: true,
    glass: [0.86, 1, 1],
    gloss: 0.22,
    edge: [1, 1, 1],
    lit: 0.7,
  },
  // White ceramic with clear glass
  {
    slab: 0.5,
    ledge: 0.35,
    every: 9,
    fin: 0.22,
    deep: 0.25,
    solar: 0.8,
    green: 0,
    metal: 0,
    amber: false,
    glass: [0.78, 0.96, 1.02],
    gloss: 0.2,
    edge: [1, 1, 1],
    lit: 0.32,
  },
  // Timber lamellas with cream slabs and warm glass
  {
    slab: 0.42,
    ledge: 0.45,
    every: 1.5,
    fin: 0.13,
    deep: 0.42,
    solar: 0,
    green: 0,
    metal: 0,
    amber: true,
    glass: [0.94, 0.88, 0.76],
    gloss: 0.18,
    edge: [1.1, 1.85, 3.3],
    lit: 0.38,
  },
  // Dense fins of fired clay
  {
    slab: 0.62,
    ledge: 0.3,
    every: 1.5,
    fin: 0.34,
    deep: 0.5,
    solar: 0,
    green: 0,
    metal: 0,
    amber: true,
    glass: [0.8, 0.86, 0.84],
    gloss: 0.15,
    edge: [1, 1, 1],
    lit: 0.34,
  },
  // Bronze fins and slab edges with patina, dark glass
  {
    slab: 0.6,
    ledge: 0.3,
    every: 3,
    fin: 0.16,
    deep: 0.36,
    solar: 0,
    green: 0,
    metal: 0.6,
    amber: false,
    glass: [0.5, 0.68, 0.7],
    gloss: 0.18,
    edge: [0.55, 1.75, 2.5],
    lit: 0.28,
  },
  // Planted troughs on every floor
  {
    slab: 0.46,
    ledge: 0.8,
    every: 6,
    fin: 0.24,
    deep: 0.5,
    solar: 0,
    green: 1.5,
    metal: 0,
    amber: true,
    glass: [0.8, 0.95, 0.84],
    gloss: 0.16,
    edge: [1, 1, 1],
    lit: 0.32,
  },
];

/** Numbers per finish for the shader, four vectors each. */
export const FRONT_VECTORS = 4;

export const frontTable = (): [number, number, number, number][] =>
  FRONTS.flatMap((f): [number, number, number, number][] => [
    [f.slab, f.ledge, f.every, f.fin],
    // The last value holds two: from 0.5 the light is amber, the rest is half of the metal.
    [f.deep, f.solar, f.green, (f.amber ? 0.5 : 0) + f.metal / 2],
    [...f.glass, f.gloss],
    [...f.edge, f.lit],
  ]);
