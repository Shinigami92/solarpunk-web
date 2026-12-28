import { describe, expect, it } from 'vitest';
import { buildChunk } from '../src/world/chunk-builder.ts';
import { CHUNK_SIZE, chunkIndex, chunkKey, chunkOrigin } from '../src/world/chunks.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { NearPlaces } from '../src/rendering/near-instances.ts';
import { PART, showsFine, splitMesh } from '../src/world/split.ts';
import { SurfaceBuilder } from '../src/world/surface.ts';

const triangles = (index: Uint32Array): string[] =>
  Array.from({ length: index.length / 3 }, (_, t) => index.subarray(t * 3, t * 3 + 3).join());

describe('splitting a block', () => {
  const cx = chunkIndex(0);
  const cz = chunkIndex(0);
  const { structures, parts, shade } = buildChunk(createPlan(), chunkKey(cx, cz), 0);

  it('covers every triangle exactly once', () => {
    let next = 0;
    for (let i = 0; i < parts.length; i += PART) {
      expect(parts[i]).toBe(next);
      next += parts[i + 1]!;
    }
    expect(next).toBe(structures.index.length);
  });

  it('puts a sphere around each part', () => {
    const { position, index } = structures;
    for (let i = 0; i < parts.length; i += PART) {
      const [start, count, x, y, z, radius] = parts.subarray(i, i + PART);
      let most = 0;
      for (let k = start!; k < start! + count!; k++) {
        const at = index[k]! * 3;
        most = Math.max(
          most,
          Math.hypot(position[at]! - x!, position[at + 1]! - y!, position[at + 2]! - z!),
        );
      }
      expect(most).toBeLessThanOrEqual(radius!);
      expect(radius!).toBeLessThan(most + 0.1);
    }
  });

  it('only changes the order of the triangles', () => {
    const index = structures.index.slice(0, 30_000);
    const before = triangles(index).toSorted();
    splitMesh(structures.position, index, chunkOrigin(cx), chunkOrigin(cz), CHUNK_SIZE, 4);
    expect(triangles(index).toSorted()).toEqual(before);
  });

  it('keeps the small details behind everything that is seen from afar', () => {
    const out = new SurfaceBuilder();
    // Triangles all over the block. Every third one is a detail.
    for (let i = 0; i < 600; i++) {
      const x = (i * 37) % 128;
      const z = (i * 61) % 128;
      const draw = (): void => {
        const a = out.vertex(x, 0, z, 0, 1, 0, 0, 0);
        out.vertex(x, i % 3 === 0 ? 1 : 2, z, 0, 1, 0, 0, 0);
        out.vertex(x, 0, z, 0, 1, 0, 0, 0);
        out.triangle(a, a + 1, a + 2);
      };
      if (i % 3 === 0) out.detail(draw);
      else draw();
    }
    const { position, index, fine } = out.build();
    expect(fine!.reduce((sum, mark) => sum + mark, 0)).toBe(200);
    const before = triangles(index).toSorted();
    const cells = splitMesh(position, index, 0, 0, 128, 4, fine);
    expect(triangles(index).toSorted()).toEqual(before);
    let coarseTotal = 0;
    for (let i = 0; i < cells.length; i += PART) {
      const start = cells[i]!;
      const coarse = cells[i + 6]!;
      coarseTotal += coarse;
      for (let k = 0; k < cells[i + 1]!; k += 3) {
        const isDetail = position[index[start + k + 1]! * 3 + 1] === 1;
        expect(isDetail).toBe(k >= coarse);
      }
    }
    expect(coarseTotal).toBe(400 * 3);
  });

  it('marks nothing as fine unless a generator asks for it', () => {
    const out = new SurfaceBuilder();
    out.quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]);
    expect(out.build().fine).toBeUndefined();
    const { position, index } = out.build();
    const cells = splitMesh(position, index, 0, 0, 128, 4);
    expect(cells[6]).toBe(cells[1]);
  });

  it('switches small details with a gap, so that they never flicker', () => {
    expect(showsFine(30, false)).toBe(true);
    expect(showsFine(50, false)).toBe(false);
    expect(showsFine(50, true)).toBe(true);
    expect(showsFine(60, true)).toBe(false);
  });

  it('comes with a much simpler shape for distant shadows', () => {
    expect(shade!.index.length).toBeGreaterThan(0);
    expect(shade!.index.length).toBeLessThan(structures.index.length / 2);
  });
});

describe('near places', () => {
  it('lists what is in reach and changes only after some steps', () => {
    const near = new NearPlaces(
      [
        { x: 0, z: 0 },
        { x: 100, z: 0 },
        { x: 0, z: 300 },
      ],
      150,
    );
    expect(near.update(0, 0)).toBe(true);
    expect(near.shown).toEqual([0, 1]);
    expect(near.update(1, 1)).toBe(false);
    expect(near.update(0, 200)).toBe(true);
    expect(near.shown).toEqual([2]);
  });
});
