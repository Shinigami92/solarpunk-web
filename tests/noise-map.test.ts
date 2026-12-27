import { describe, expect, it } from 'vitest';
import { bakeNoise, CELLS } from '../src/rendering/noise-map.ts';

describe('noise map', () => {
  const values = bakeNoise();
  const size = Math.sqrt(values.length / 4);
  const at = (x: number, y: number, channel: number): number =>
    values[(((y + size) % size) * size + ((x + size) % size)) * 4 + channel]!;

  it('has values around zero in the range that the shaders expect', () => {
    for (let channel = 0; channel < 4; channel++) {
      let sum = 0;
      let square = 0;
      let most = 0;
      for (let i = channel; i < values.length; i += 4) {
        sum += values[i]!;
        square += values[i]! ** 2;
        most = Math.max(most, Math.abs(values[i]!));
      }
      const count = values.length / 4;
      expect(Math.abs(sum / count)).toBeLessThan(0.02);
      expect(Math.sqrt(square / count)).toBeGreaterThan(0.18);
      expect(Math.sqrt(square / count)).toBeLessThan(0.36);
      expect(most).toBeLessThanOrEqual(1);
    }
  });

  it('repeats without a seam', () => {
    // Neighbours across the border differ no more than neighbours inside.
    const steepest = (CELLS / size) * 4;
    for (let i = 0; i < size; i++) {
      for (let channel = 0; channel < 4; channel++) {
        expect(Math.abs(at(0, i, channel) - at(-1, i, channel))).toBeLessThan(steepest);
        expect(Math.abs(at(i, 0, channel) - at(i, -1, channel))).toBeLessThan(steepest);
      }
    }
  });
});
