import { describe, expect, it } from 'vitest';
import { DayCycle } from '../src/core/day.ts';

describe('day cycle', () => {
  it('moves slowly towards evening with every restored site', () => {
    const day = new DayCycle();
    let value = 0;
    for (let t = 0; t < 60; t += 0.5) value = day.update(0.5, 4);
    expect(value).toBeCloseTo(0.22, 2);
  });

  it('falls into dusk without a jump and returns to day', () => {
    const day = new DayCycle();
    let last = 0;
    for (let t = 0; t < 60; t += 0.5) last = day.update(0.5, 5);
    day.finish();
    let highest = 0;
    let lowest = 1;
    let biggest = 0;
    for (let t = 0; t < 1400; t += 0.5) {
      const value = day.update(0.5, 5);
      biggest = Math.max(biggest, Math.abs(value - last));
      last = value;
      highest = Math.max(highest, value);
      if (t > 100) lowest = Math.min(lowest, value);
    }
    expect(highest).toBeCloseTo(1, 3);
    expect(lowest).toBeCloseTo(0, 3);
    expect(biggest).toBeLessThan(0.03);
  });

  it('is evening at once after loading a finished game', () => {
    const day = new DayCycle();
    day.finish(true);
    expect(day.update(0.1, 5)).toBeCloseTo(1, 3);
  });
});
