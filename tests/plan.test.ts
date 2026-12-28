import { beforeAll, describe, expect, it } from 'vitest';
import { lotsOverlap } from '../src/world/plan/buildings.ts';
import { DISTRICTS, HALF, SITES, START } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { STEEPEST, STEEPEST_BRIDGE } from '../src/world/plan/slopes.ts';
import { findCrossings } from '../src/world/plan/streets.ts';

let plan: CityPlan;
beforeAll(() => {
  plan = createPlan();
});

/** Indices of all streets that can be walked to from the start. */
function reachable(): Set<number> {
  const neighbours = new Map<number, number[]>();
  for (const { a, b } of findCrossings(plan.streets)) {
    neighbours.set(a, [...(neighbours.get(a) ?? []), b]);
    neighbours.set(b, [...(neighbours.get(b) ?? []), a]);
  }
  const first = plan.streets.findIndex(({ id }) => id === 'ring-start');
  const seen = new Set([first]);
  const queue = [first];
  while (queue.length > 0) {
    for (const next of neighbours.get(queue.pop()!) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

describe('city plan', () => {
  it('is identical on every run', () => {
    const again = createPlan();
    expect(again.lots).toEqual(plan.lots);
    expect(again.streets.map(({ id }) => id)).toEqual(plan.streets.map(({ id }) => id));
    expect(again.height.sample(123.4, -321.9)).toBe(plan.height.sample(123.4, -321.9));
  });

  it('connects every street, site and district square with the start', () => {
    const seen = reachable();
    expect(seen.size).toBe(plan.streets.length);
    const ids = new Set(plan.streets.map(({ id }) => id));
    for (const { id } of SITES) expect(ids).toContain(`ring-site-${id}`);
    for (const { id } of DISTRICTS) expect(ids).toContain(`ring-square-${id}`);
  });

  it('keeps streets walkable and dry', () => {
    const flooded: string[] = [];
    const steep: string[] = [];
    for (const { id, kind, line, y, bridge } of plan.streets) {
      for (let i = 0; i < y.length; i++) {
        if (y[i]! < 0.8) flooded.push(`${id} at ${i}`);
        const run = i > 0 ? line.at[i]! - line.at[i - 1]! : 0;
        const limit = bridge[i] || bridge[i - 1] ? STEEPEST_BRIDGE * 1.6 : STEEPEST[kind] * 1.4;
        if (run > 1 && Math.abs(y[i]! - y[i - 1]!) / run > limit) steep.push(`${id} at ${i}`);
      }
    }
    expect(flooded).toEqual([]);
    expect(steep).toEqual([]);
  });

  it('places buildings without overlaps, on dry land and off the streets', () => {
    const overlapping = plan.lots.filter((lot, i) =>
      plan.lots.some(
        (other, j) =>
          j > i && Math.hypot(lot.x - other.x, lot.z - other.z) < 45 && lotsOverlap(lot, other, 0),
      ),
    );
    const misplaced = plan.lots.filter(
      ({ x, z }) => plan.water.edge.sample(x, z) <= 0 || plan.streetEdge.sample(x, z) <= 0,
    );
    expect(overlapping).toEqual([]);
    expect(misplaced).toEqual([]);
  });

  it('puts all sites and the start inside the city, each site in its own district', () => {
    for (const { x, z } of [...SITES, START]) {
      expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(HALF);
      expect(plan.height.sample(x, z)).toBeGreaterThan(1);
    }
    expect(new Set(SITES.map(({ district }) => district)).size).toBe(SITES.length);
  });
});
