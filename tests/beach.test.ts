import { describe, expect, it } from 'vitest';
import { shoreAt } from '../src/world/plan/beach.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { grassGrowth } from '../src/world/vegetation/scatter.ts';

const plan = createPlan();
const xs = Array.from({ length: 90 }, (_, i) => -890 + i * 20);
/** Places where neither a street nor the river crosses the beach. */
const open = xs.filter(
  (x) => plan.water.edge.sample(x, 985) > 12 && plan.streetEdge.sample(x, 960) > 16,
);

describe('the beach', () => {
  it('runs flat into the sea', () => {
    expect(open.length).toBeGreaterThan(60);
    for (const x of open) {
      const shore = shoreAt(x);
      expect(Math.abs(plan.height.sample(x, shore))).toBeLessThan(0.15);
      expect(plan.height.sample(x, shore - 30)).toBeGreaterThan(0.7);
      expect(plan.height.sample(x, shore - 30)).toBeLessThan(2.6);
      // One can wade for a while before it gets deep.
      expect(plan.height.sample(x, shore + 20)).toBeGreaterThan(-1.1);
      expect(plan.height.sample(x, shore + 100)).toBeLessThan(-3);
    }
  });

  it('has no grass on the sand', () => {
    for (const x of open) expect(grassGrowth(x, shoreAt(x) - 20)).toBe(0);
  });

  it('keeps its things on dry sand and off the streets', () => {
    const kinds = new Set(['sunbeds', 'rowboat', 'driftwood', 'beachfire', 'sandcity']);
    const items = plan.furniture.filter(({ kind }) => kinds.has(kind));
    expect(new Set(items.map(({ kind }) => kind))).toEqual(kinds);
    for (const { x, y, z } of items) {
      expect(y).toBeGreaterThan(0.05);
      expect(y).toBeLessThan(3);
      expect(plan.streetEdge.sample(x, z)).toBeGreaterThan(2);
    }
  });
});
