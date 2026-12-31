import { describe, expect, it } from 'vitest';
import { DayCycle } from '../src/core/day.ts';

describe('day cycle', () => {
  it('moves slowly towards evening with every restored site', () => {
    const day = new DayCycle();
    let value = 0;
    for (let t = 0; t < 60; t += 0.5) value = day.update(0.5, 2);
    expect(value).toBeCloseTo(0.32, 2);
    for (let t = 0; t < 60; t += 0.5) value = day.update(0.5, 4);
    expect(value).toBeCloseTo(0.7, 2);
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
    expect(biggest).toBeLessThan(0.05);
  });

  it('gets dark while the camera of the finale flies over the city', () => {
    for (const sites of [0, 4]) {
      const day = new DayCycle();
      for (let t = 0; t < 300; t += 0.5) day.update(0.5, sites);
      day.finish();
      const values = Array.from({ length: 28 }, () => day.update(1, 5));
      expect(values[13]).toBeGreaterThan(0.98);
      expect(values.every((value, i) => i === 0 || value >= values[i - 1]!)).toBe(true);
    }
  });

  it('is evening at once after loading a finished game', () => {
    const day = new DayCycle();
    day.finish(true);
    expect(day.update(0.1, 5)).toBeCloseTo(1, 3);
  });
});

describe('time of day as a setting', () => {
  it('stays in the afternoon or evening, and changes without a jump', () => {
    const day = new DayCycle();
    let last = day.update(0.1, 0, 'story');
    let biggest = 0;
    for (const [time, goal] of [
      ['evening', 1],
      ['day', 0],
      ['evening', 1],
      ['story', 0],
    ] as const) {
      for (let t = 0; t < 40; t += 0.1) {
        const value = day.update(0.1, 0, time);
        biggest = Math.max(biggest, Math.abs(value - last));
        last = value;
      }
      expect(last).toBeCloseTo(goal, 3);
    }
    expect(biggest).toBeLessThan(0.02);
  });

  it('lets day and night take turns from the beginning', () => {
    const day = new DayCycle();
    const values = Array.from({ length: 1300 }, () => day.update(1, 0, 'cycle'));
    expect(values[60]).toBe(0);
    expect(values[300]).toBeCloseTo(1, 3);
    expect(values.slice(400, 900).some((value) => value === 0)).toBe(true);
    expect(values.slice(800).some((value) => value > 0.999)).toBe(true);
  });

  it('begins again in the afternoon', () => {
    const day = new DayCycle();
    day.finish(true);
    day.reset();
    expect(day.update(0.1, 0)).toBe(0);
  });
});
