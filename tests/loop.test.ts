import { describe, expect, it } from 'vitest';
import { FixedStepper } from '../src/core/loop.ts';

describe('FixedStepper', () => {
  it('simulates the same number of steps at any frame rate', () => {
    for (const fps of [24, 60, 120, 144]) {
      const stepper = new FixedStepper(1 / 60, 5);
      let steps = 0;
      for (let i = 0; i < fps * 10; i++) steps += stepper.advance(1 / fps).steps;
      expect(Math.abs(steps - 600)).toBeLessThanOrEqual(1);
    }
  });

  it('drops time after a long stall instead of catching up', () => {
    const stepper = new FixedStepper(1 / 60, 5);
    expect(stepper.advance(10).steps).toBe(5);
    expect(stepper.advance(1 / 60).steps).toBe(1);
  });

  it('keeps alpha between 0 and 1 and ignores negative time', () => {
    const stepper = new FixedStepper(1 / 60, 5);
    for (const delta of [0.001, 0.02, -1, 0.5, 0.0166]) {
      const { alpha } = stepper.advance(delta);
      expect(alpha).toBeGreaterThanOrEqual(0);
      expect(alpha).toBeLessThanOrEqual(1);
    }
  });
});
