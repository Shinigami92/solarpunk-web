import { describe, expect, it } from 'vitest';
import { ResolutionGuard } from '../src/rendering/quality.ts';

const run = (guard: ResolutionGuard, gpu: number | null, seconds: number): number => {
  let changes = 0;
  for (let t = 0; t < seconds; t += 1 / 60) if (guard.update(gpu, 1 / 60)) changes++;
  return changes;
};

describe('ResolutionGuard', () => {
  it('keeps the full resolution while the graphics chip is fast enough', () => {
    const guard = new ResolutionGuard();
    expect(run(guard, 12, 30)).toBe(0);
    expect(guard.scale).toBe(1);
  });

  it('gets smaller step by step under load and stops at a limit', () => {
    const guard = new ResolutionGuard();
    expect(run(guard, 25, 40)).toBe(3);
    expect(guard.scale).toBeCloseTo(0.67);
  });

  it('ignores a short stall', () => {
    const guard = new ResolutionGuard();
    run(guard, 12, 2);
    run(guard, 40, 0.8);
    expect(run(guard, 12, 20)).toBe(0);
  });

  it('returns to the full resolution after a calm phase', () => {
    const guard = new ResolutionGuard();
    run(guard, 25, 3.2);
    expect(guard.scale).toBeLessThan(1);
    expect(run(guard, 6, 13)).toBe(1);
    expect(guard.scale).toBe(1);
  });

  it('does nothing without measurements', () => {
    expect(run(new ResolutionGuard(), null, 20)).toBe(0);
  });
});
