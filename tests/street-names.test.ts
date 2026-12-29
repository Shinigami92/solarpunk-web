import { describe, expect, it } from 'vitest';
import { createPlan } from '../src/world/plan/plan.ts';
import { nameStreets, platesOf } from '../src/world/street/names.ts';

describe('street names', () => {
  const plan = createPlan();
  const names = nameStreets(plan.streets);

  it('belong to every street that is long enough, and to one street each', () => {
    const streets = [...names.values()];
    const without = plan.streets.filter(
      ({ id, line }) => id.startsWith('street-') && line.length > 60 && !names.has(id),
    );
    expect(without.map(({ id }) => id)).toEqual([]);
    const own = streets.filter(({ street }) => street.id.startsWith('street-'));
    expect(new Set(own.map(({ name }) => name)).size).toBe(own.length);
    expect(streets.filter(({ street }) => street.kind === 'avenue')).toHaveLength(6);
  });

  it('stand on most signposts, along the street that they name', () => {
    const posts = plan.furniture.filter(({ kind }) => kind === 'post');
    const plates = posts.map((post) => platesOf(post, names.values()));
    expect(plates.filter((list) => list.length > 0).length / posts.length).toBeGreaterThan(0.85);
    expect(plates.filter((list) => list.length === 2).length).toBeGreaterThan(40);
    expect(new Set(plates.flat().map(({ name }) => name)).size).toBeGreaterThan(50);
  });
});
