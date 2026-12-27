import type { InstancedMesh } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { cloudPattern } from '../src/rendering/cloud-shade.ts';
import { CityPulse } from '../src/rendering/pulse.ts';
import { HillTurbines, hillTops } from '../src/rendering/turbines.ts';
import { HALF, SITES, TERRAIN_HALF } from '../src/world/plan/layout.ts';
import { createPlan } from '../src/world/plan/plan.ts';

const plan = createPlan();

describe('hill turbines', () => {
  it('stand on hills outside of the city with space between them', () => {
    const places = hillTops(plan);
    expect(places.length).toBeGreaterThanOrEqual(10);
    for (const { x, z } of places) {
      const edge = Math.max(Math.abs(x), Math.abs(z));
      expect(edge).toBeGreaterThan(HALF);
      expect(edge).toBeLessThan(TERRAIN_HALF);
    }
    const close = places.filter((a, i) =>
      places.some((b, j) => j > i && Math.hypot(a.x - b.x, a.z - b.z) < 150),
    );
    expect(close).toEqual([]);
  });

  it('start one after another when the wind site runs, the nearest first', () => {
    const turbines = new HillTurbines(plan);
    const rotors = turbines.group.children[1] as InstancedMesh;
    const matrices = (): number[][] =>
      hillTops(plan).map((_, i) =>
        Array.from(rotors.instanceMatrix.array.slice(i * 16, i * 16 + 16)),
      );
    const start = matrices();
    expect(start.flat().every(Number.isFinite)).toBe(true);
    turbines.update(0.1, false);
    expect(matrices()).toEqual(start);

    const site = SITES.find(({ id }) => id === 'wind')!;
    const began = new Map<number, number>();
    for (let step = 0; step < 400; step++) {
      turbines.update(0.05, true);
      matrices().forEach((matrix, i) => {
        if (!began.has(i) && matrix.some((v, k) => v !== start[i]![k])) began.set(i, step);
      });
    }
    const order = hillTops(plan)
      .map(({ x, z }, i) => ({ away: Math.hypot(x - site.x, z - site.z), at: began.get(i)! }))
      .toSorted((a, b) => a.away - b.away)
      .map(({ at }) => at);
    expect(order).not.toContain(undefined);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    expect(order.at(-1)! - order[0]!).toBeGreaterThan(60);
  });
});

describe('city pulse', () => {
  it('runs outwards and ends by itself', () => {
    const pulse = new CityPulse();
    pulse.send(10, 20, 0xffffff, 1000, 4);
    const waves = (): number[][] =>
      (pulse as unknown as { slots: { wave: { value: { toArray(): number[] } } }[] }).slots.map(
        ({ wave }) => wave.value.toArray(),
      );
    let last = 0;
    for (let t = 0; t < 3.9; t += 0.1) {
      pulse.update(0.1);
      const radius = Math.max(...waves().map(([, , r]) => r!));
      expect(radius).toBeGreaterThan(last);
      last = radius;
    }
    for (let t = 0; t < 1; t += 0.1) pulse.update(0.1);
    expect(waves().every(([, , , strength]) => strength === 0)).toBe(true);
  });
});

describe('cloud shadows', () => {
  it('come from a pattern without a seam', () => {
    const size = 64;
    const values = cloudPattern(size);
    let steps = 0;
    let seam = 0;
    for (let y = 0; y < size; y++) {
      seam += Math.abs(values[y * size]! - values[y * size + size - 1]!);
      for (let x = 1; x < size; x++) {
        steps += Math.abs(values[y * size + x]! - values[y * size + x - 1]!) / (size - 1);
      }
    }
    expect(seam).toBeLessThan(steps * 2);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThanOrEqual(1);
  });
});
