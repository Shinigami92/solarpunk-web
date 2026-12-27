import { describe, expect, it } from 'vitest';
import { HELPERS, RECIPES } from '../src/rendering/materials/recipes.ts';
import {
  FRONT_VECTORS,
  FRONTS,
  frontTable,
  planLayers,
  surfaceTable,
  TRAITS,
  VECTORS,
} from '../src/rendering/materials/traits.ts';
import { SURFACES } from '../src/world/surface.ts';
import { FRONT_MARK } from '../src/world/towers/design.ts';

const near = (value: number): number => Math.abs(value - Math.round(value));

describe('material tables', () => {
  it('covers every surface exactly once', () => {
    expect(Object.keys(RECIPES).toSorted()).toEqual(SURFACES.toSorted());
    expect(Object.keys(TRAITS).toSorted()).toEqual(SURFACES.toSorted());
  });

  it('gives every surface and helper a layer and shares equal ones', () => {
    const plan = planLayers();
    const names = [...SURFACES, ...(Object.keys(HELPERS) as (keyof typeof HELPERS)[])];
    const recipes: Record<string, { code: string }> = { ...RECIPES, ...HELPERS };
    expect(names.map((name) => plan.recipes[plan.layerOf(name)]?.code)).toEqual(
      names.map((name) => recipes[name]?.code),
    );
    expect(new Set(plan.recipes.map(({ code }) => code)).size).toBe(plan.recipes.length);
    expect(plan.layerOf('window')).toBe(plan.layerOf('glass'));
    // Every layer costs 11 MB at a size of 1024.
    expect(plan.recipes.length).toBeLessThanOrEqual(32);
  });

  it('fills whole rows and blocks, so that patches tile and rows can be shuffled', () => {
    const wrong = Object.entries(RECIPES).filter(([, { period, rows }]) => {
      if (!rows) return false;
      const [along, across] = rows.vertical ? [period[1], period[0]] : period;
      const count = across / rows.pitch[1];
      const blocks = rows.pitch[0] > 0 ? along / rows.pitch[0] : 1;
      // Shifted rows only meet their neighbours again after an even number of them.
      const uneven = rows.bond > 0 && Math.round(count) % 2 !== 0;
      return near(count) > 1e-6 || near(blocks) > 1e-6 || uneven;
    });
    expect(wrong).toEqual([]);
  });

  it('writes one row of finite numbers per vector', () => {
    const table = surfaceTable(planLayers());
    expect(table).toHaveLength(SURFACES.length * VECTORS);
    expect(table.flat().every(Number.isFinite)).toBe(true);
  });

  it('has a glass front for the mark of every finish', () => {
    expect(Object.values(FRONT_MARK).map((mark) => Math.round(mark * 10))).toEqual(
      FRONTS.map((_, i) => i),
    );
    const table = frontTable();
    expect(table).toHaveLength(FRONTS.length * FRONT_VECTORS);
    expect(table.flat().every(Number.isFinite)).toBe(true);
    // Fins and slabs leave room for glass.
    expect(FRONTS.every((f) => f.fin < f.every / 2 && f.slab < 1.7)).toBe(true);
  });

  it('keeps shares between 0 and 1', () => {
    const wrong = Object.entries(TRAITS).filter(
      ([, { grain, grainStrength, ...shares }]) =>
        (grain === 'none') !== (grainStrength === 0) ||
        Object.values(shares).some((value) => value < 0 || value > 1),
    );
    expect(wrong).toEqual([]);
  });
});
