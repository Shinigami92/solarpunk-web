import type { BufferGeometry } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import {
  bud,
  cage,
  claws,
  heart,
  HIGH,
  lantern,
  mirrorFrame,
  paneFrame,
  prismFrame,
  stand,
} from '../src/rendering/light-pieces.ts';

const SHAPES = { bud, cage, claws, heart, lantern, mirrorFrame, paneFrame, prismFrame, stand };

const points = (geometry: BufferGeometry): [x: number, y: number, z: number][] => {
  const p = geometry.getAttribute('position');
  return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]);
};

describe('pieces of the light gardens', () => {
  it('have finite points and few triangles', () => {
    const wrong = Object.entries(SHAPES).flatMap(([name, shape]) => {
      const geometry = shape();
      const count = (geometry.index ?? geometry.getAttribute('position')).count / 3;
      const finite =
        points(geometry).flat().every(Number.isFinite) &&
        Array.from(geometry.getAttribute('normal').array).every(Number.isFinite);
      return finite && count > 100 && count < 5000 ? [] : [`${name} ${count} ${finite}`];
    });
    expect(wrong).toEqual([]);
  });

  it('leave the way of the light free', () => {
    // It crosses a gate along both axes, and the frames of mirrors and crystals along x.
    const clear = (shape: () => BufferGeometry, axes: readonly (0 | 2)[]): boolean =>
      points(shape()).every((p) =>
        axes.every((axis) => Math.hypot(p[1] - HIGH, p[axis === 0 ? 2 : 0]!) > 0.14),
      );
    expect(clear(cage, [0, 2])).toBe(true);
    expect(clear(mirrorFrame, [0])).toBe(true);
    expect(clear(paneFrame, [0])).toBe(true);
  });

  it('stand on the floor inside their cell', () => {
    for (const shape of [stand, lantern, cage]) {
      const all = points(shape());
      expect(Math.min(...all.map(([, y]) => y))).toBeCloseTo(0, 2);
      expect(Math.max(...all.map(([x, , z]) => Math.hypot(x, z)))).toBeLessThan(0.85);
    }
  });
});
