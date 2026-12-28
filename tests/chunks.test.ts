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
import { DISTRICTS } from '../src/world/plan/layout.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { buildFurniture } from '../src/world/street/furniture.ts';
import { SurfaceBuilder, surfaceId } from '../src/world/surface.ts';
import type { PlantPlacement } from '../src/world/vegetation/kinds.ts';
import { unpackPlants } from '../src/world/vegetation/packing.ts';

describe('chunks', () => {
  it('covers the terrain with whole chunks', () => {
    expect(Number.isInteger(CHUNK_COUNT)).toBe(true);
    expect(chunkIndex(chunkOrigin(3) + 0.1)).toBe(3);
    expect(chunkDistance(3, 3, chunkOrigin(3) + 5, chunkOrigin(3) + 5)).toBe(0);
  });

  it('gets coarser with distance and tolerates small movements', () => {
    const levels = [0, 150, 450, 900].map((distance) => chunkLod(distance));
    expect(levels).toEqual([0, 1, 2, LOD_COUNT - 1]);
    expect(chunkLod(90, 0)).toBe(0);
    expect(chunkLod(90, 1)).toBe(1);
    expect(chunkLod(120, 0)).toBe(1);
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

  it('delivers the plants in the planters and beds of every square', () => {
    const plan = createPlan();
    const name = ({ kind, x, y, z }: PlantPlacement): string =>
      [kind, ...[x, y, z].map(Math.fround)].join(' ');
    for (const { id, x, z } of DISTRICTS) {
      const [cx, cz] = [chunkIndex(x), chunkIndex(z)];
      const out = new SurfaceBuilder();
      out.plants = [];
      for (const item of plan.furniture)
        if (chunkIndex(item.x) === cx && chunkIndex(item.z) === cz) buildFurniture(out, item, 0);
      expect([id, out.plants.length > 20]).toEqual([id, true]);
      const there = new Set(unpackPlants(buildChunk(plan, chunkKey(cx, cz), 0).plants).map(name));
      expect([id, out.plants.filter((plant) => !there.has(name(plant)))]).toEqual([id, []]);
    }
  });

  it('show water only in round pools, never behind a window', () => {
    const plan = createPlan();
    const pane = surfaceId('window');
    let pools = 0;
    for (const { x, z } of DISTRICTS)
      for (const lod of [0, 2]) {
        const key = chunkKey(chunkIndex(x), chunkIndex(z));
        const { surface, normal, uv } = buildChunk(plan, key, lod).structures;
        for (let i = 0; i < surface.length / 4; i++) {
          const [id, , wear, seed] = surface.subarray(i * 4, i * 4 + 4) as unknown as number[];
          // The material adds 4 to the seed of panes with full wear, see `surface-material.ts`.
          const mark = seed! + (wear! > 0.9 ? 4 : 0);
          if (id !== pane || mark < 8) continue;
          pools++;
          expect(normal[i * 3 + 1]).toBeCloseTo(1, 3);
          expect(Math.hypot(uv[i * 2]!, uv[i * 2 + 1]!)).toBeLessThan(mark - 8 + 0.01);
        }
      }
    expect(pools).toBeGreaterThan(100);
  }, 30_000);
});
