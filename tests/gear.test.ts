import { describe, expect, it } from 'vitest';
import { gripsOn } from '../src/rendering/gear.ts';

describe('bicycle', () => {
  it('keeps both wheels on the ground of every slope', () => {
    for (const slope of [-0.35, -0.1, 0, 0.1, 0.35]) {
      for (const along of [-0.66, 1.06]) {
        // A point of the ground in the frame of the bicycle, turned with it. -z is ahead.
        const y = gripsOn(slope) - 1.28 * Math.cos(slope) - along * Math.sin(slope);
        const z = -0.7 - 1.28 * Math.sin(slope) + along * Math.cos(slope);
        // The ground passes 1.72 m below the eyes and rises ahead.
        expect(y).toBeCloseTo(-1.72 - z * Math.tan(slope), 5);
      }
    }
  });
});
