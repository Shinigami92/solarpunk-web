import { PerspectiveCamera } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { goalMark } from '../src/core/goal-mark.ts';

const camera = new PerspectiveCamera(70, 16 / 9, 0.1, 1000);
camera.updateMatrixWorld();

describe('the mark of the goal', () => {
  it('is on its goal as long as that is in the picture', () => {
    const mark = goalMark(camera, { x: 0, y: -2.3, z: -20 }, -1.7)!;
    expect(mark.visible).toBe(true);
    expect(Math.hypot(mark.x, mark.y)).toBeLessThan(1e-6);
  });

  it('never covers the lessons and the seeds at the lower edge', () => {
    for (let i = 0; i < 72; i++) {
      const angle = (i / 72) * Math.PI * 2;
      for (const y of [-60, -10, 0, 40]) {
        const goal = { x: Math.sin(angle) * 50, y, z: -Math.cos(angle) * 50 };
        const mark = goalMark(camera, goal, 0)!;
        if (mark.visible) continue;
        expect(mark.y).toBeGreaterThanOrEqual(-0.541);
        expect(Math.abs(mark.x)).toBeLessThanOrEqual(0.861);
        expect(mark.y).toBeLessThanOrEqual(0.721);
        // It is always on the edge, never somewhere in the middle.
        const tall = mark.y < 0 ? 0.54 : 0.72;
        expect(Math.max(Math.abs(mark.x) / 0.86, Math.abs(mark.y) / tall)).toBeGreaterThan(0.99);
      }
    }
  });
});
