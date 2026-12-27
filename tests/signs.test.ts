import { describe, expect, it } from 'vitest';
import { DISTRICTS, SITES } from '../src/world/plan/layout.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { armsOf, distanceLabel } from '../src/world/street/signs.ts';

describe('signposts', () => {
  it('point to real places in different directions', () => {
    const posts = createPlan().furniture.filter(({ kind }) => kind === 'post');
    expect(posts.length).toBeGreaterThan(100);
    for (const { x, z } of posts) {
      const arms = armsOf(x, z);
      expect(arms.length).toBeGreaterThanOrEqual(1);
      expect(new Set(arms.map(({ name }) => name)).size).toBe(arms.length);
      for (const { name, distance, angle } of arms) {
        const place = [...SITES, ...DISTRICTS].find((p) => p.name === name)!;
        expect(x + Math.cos(angle) * distance).toBeCloseTo(place.x, 6);
        expect(z + Math.sin(angle) * distance).toBeCloseTo(place.z, 6);
      }
    }
  });

  it('round distances to a few labels', () => {
    expect([48, 260, 349, 940, 980, 1234].map(distanceLabel)).toEqual([
      '50 m',
      '250 m',
      '300 m',
      '900 m',
      '1.0 km',
      '1.2 km',
    ]);
    const labels = new Set(Array.from({ length: 2000 }, (_, i) => distanceLabel(i)));
    // The picture with all words has room for 24.
    expect(labels.size).toBeLessThanOrEqual(24);
  });
});
