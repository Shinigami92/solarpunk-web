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
