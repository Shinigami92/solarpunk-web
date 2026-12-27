import { describe, expect, it } from 'vitest';
import { buildChunk } from '../src/world/chunk-builder.ts';
import {
  CHUNK_COUNT,
  chunkDistance,
  chunkIndex,
  chunkKey,
  chunkLod,
  chunkOrigin,
  LOD_COUNT,
} from '../src/world/chunks.ts';
import { createPlan } from '../src/world/plan/plan.ts';

describe('chunks', () => {
  it('covers the terrain with whole chunks', () => {
    expect(Number.isInteger(CHUNK_COUNT)).toBe(true);
    expect(chunkIndex(chunkOrigin(3) + 0.1)).toBe(3);
    expect(chunkDistance(3, 3, chunkOrigin(3) + 5, chunkOrigin(3) + 5)).toBe(0);
  });

  it('gets coarser with distance and tolerates small movements', () => {
    const levels = [0, 200, 500, 900].map((distance) => chunkLod(distance));
    expect(levels).toEqual([0, 1, 2, LOD_COUNT - 1]);
    expect(chunkLod(160, 0)).toBe(0);
    expect(chunkLod(160, 1)).toBe(1);
    expect(chunkLod(190, 0)).toBe(1);
  });

  it('builds valid geometry in every level of detail', () => {
    const plan = createPlan();
    const key = chunkKey(chunkIndex(0), chunkIndex(0));
    const sizes = Array.from({ length: LOD_COUNT }, (_, lod) => {
      const { terrain, structures } = buildChunk(plan, key, lod);
      for (const { position, normal, index } of [terrain, structures]) {
        expect(position.every(Number.isFinite)).toBe(true);
        expect(normal.length).toBe(position.length);
        expect(index.reduce((max, i) => Math.max(max, i), 0)).toBeLessThan(position.length / 3);
      }
      const vertices = structures.position.length / 3;
      expect(structures.uv.length).toBe(vertices * 2);
      expect(structures.color.length).toBe(vertices * 3);
      expect(structures.surface.length).toBe(vertices * 4);
      return terrain.index.length + structures.index.length;
    });
    expect(sizes).toEqual(sizes.toSorted((a, b) => b - a));
  });
});
