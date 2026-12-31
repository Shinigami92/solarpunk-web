import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three/webgpu';
import {
  boardGeometry,
  deskGeometry,
  pavingGeometry,
  REACH,
  tableGeometry,
  wagonGeometry,
  wheelGeometry,
} from '../src/rendering/wagons.ts';

const WIRE = 3.3;
const triangles = (geometry: BufferGeometry): number => geometry.index!.count / 3;
const models: Record<string, BufferGeometry> = {
  ...Object.fromEntries(
    [0, 1, 2, 3, 4].flatMap((which) =>
      [true, false].map((fine) => [
        `wagon ${which} ${fine ? 'near' : 'far'}`,
        wagonGeometry(which, fine, WIRE),
      ]),
    ),
  ),
  wheels: wheelGeometry(),
  table: tableGeometry(2.05, 0.45),
  board: boardGeometry(2.7, 1.3),
  desk: deskGeometry(),
  paving: pavingGeometry(
    [0, 1, 2, 3].map((x) => ({ x, z: 0, outward: 1 })),
    [{ x: 5, z: 0, toward: [0.6, -0.8] }],
  ),
};

describe('models of the little train', () => {
  it('have only finite numbers, unit normals and front sides that look outwards', () => {
    const wrong: string[] = [];
    for (const [name, geometry] of Object.entries(models)) {
      const p = geometry.getAttribute('position').array;
      const n = geometry.getAttribute('normal').array;
      const index = geometry.index!.array;
      if (![...p, ...n].every(Number.isFinite)) wrong.push(`${name} has no finite numbers`);
      let bad = 0;
      let inside = 0;
      for (let i = 0; i < n.length; i += 3)
        if (Math.abs(Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) - 1) > 0.02) bad++;
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
        const u = [0, 1, 2].map((k) => p[b + k]! - p[a + k]!) as [number, number, number];
        const v = [0, 1, 2].map((k) => p[c + k]! - p[a + k]!) as [number, number, number];
        const x = u[1] * v[2] - u[2] * v[1];
        const y = u[2] * v[0] - u[0] * v[2];
        const z = u[0] * v[1] - u[1] * v[0];
        if (x * n[a]! + y * n[a + 1]! + z * n[a + 2]! < -1e-9) inside++;
      }
      if (bad > 0) wrong.push(`${name} has ${bad} bad normals`);
      if (inside / (index.length / 3) > 0.02)
        wrong.push(`${name} has ${inside} of ${index.length / 3} inside out`);
    }
    expect(wrong).toEqual([]);
  });

  it('stay between their buffers and on their number of triangles', () => {
    let near = 0;
    let far = 0;
    for (const which of [0, 1, 2, 3, 4]) {
      const fine = models[`wagon ${which} near`]!;
      fine.computeBoundingBox();
      const { min, max } = fine.boundingBox!;
      // Buffers touch, and nothing else reaches farther.
      expect(max.z, `wagon ${which}`).toBeCloseTo(REACH, 1);
      expect(min.z, `wagon ${which}`).toBeCloseTo(-REACH, 1);
      expect(Math.max(max.x, -min.x)).toBeLessThan(0.8);
      expect(min.y).toBeGreaterThan(0.1);
      near += triangles(fine);
      far += triangles(models[`wagon ${which} far`]!);
    }
    expect(near).toBeLessThan(45_000);
    expect(far).toBeLessThan(12_000);
    expect(triangles(models.wheels!) * 20).toBeLessThan(15_000);
  });
});
