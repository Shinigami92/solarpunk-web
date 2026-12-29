import { describe, expect, it } from 'vitest';
import { buildChunk } from '../src/world/chunk-builder.ts';
import { CHUNK_SIZE, chunkIndex, chunkKey, chunkLod, chunkOrigin } from '../src/world/chunks.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { NearPlaces } from '../src/rendering/near-instances.ts';
import { gatherGroups, PART, showsFine, showsFull, splitMesh } from '../src/world/split.ts';
import { SurfaceBuilder } from '../src/world/surface.ts';

const triangles = (index: Uint32Array): string[] =>
  Array.from({ length: index.length / 3 }, (_, t) => index.subarray(t * 3, t * 3 + 3).join());

describe('splitting a block', () => {
  const cx = chunkIndex(0);
  const cz = chunkIndex(0);
  const { structures, parts, shade, swaps } = buildChunk(createPlan(), chunkKey(cx, cz), 0);
  const { full, simple, areas } = swaps!;

  it('covers every triangle exactly once', () => {
    let next = 0;
    for (const list of [parts, full, simple]) {
      for (let i = 0; i < list.length; i += PART) {
        expect(list[i]).toBe(next);
        next += list[i + 1]!;
      }
    }
    expect(next).toBe(structures.index.length);
  });

  it('puts a sphere around each part', () => {
    const { position, index } = structures;
    const all = [...parts, ...full, ...simple];
    for (let i = 0; i < all.length; i += PART) {
      const [start, count, x, y, z, radius] = all.slice(i, i + PART);
      if (count === 0) continue;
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

  it('has two shapes for the houses of each cell, and the simple one is much simpler', () => {
    const sum = (list: Float32Array): number =>
      list.reduce((all, value, i) => all + (i % PART === 1 ? value : 0), 0);
    expect(sum(simple)).toBeGreaterThan(0);
    expect(sum(simple)).toBeLessThan(sum(full) / 3);
    for (let cell = 0; cell < areas.length / 4; cell++) {
      // A house that is there from afar must not be missing nearby, and the other way round.
      expect(simple[cell * PART + 1]! > 0).toBe(full[cell * PART + 1]! > 0);
    }
  });

  it('knows the area of the houses of each cell', () => {
    const { position, index } = structures;
    for (let cell = 0; cell < areas.length / 4; cell++) {
      const [x0, z0, x1, z1] = areas.subarray(cell * 4, cell * 4 + 4);
      for (const list of [full, simple]) {
        const start = list[cell * PART]!;
        let outside = 0;
        for (let i = start; i < start + list[cell * PART + 1]!; i++) {
          const x = position[index[i]! * 3]!;
          const z = position[index[i]! * 3 + 2]!;
          if (x < x0! || x > x1! || z < z0! || z > z1!) outside++;
        }
        expect(outside).toBe(0);
      }
    }
  });

  it('never shows a detail on a simple shape, and changes no house closer than a block', () => {
    const across = Math.hypot(CHUNK_SIZE / 4, CHUNK_SIZE / 4);
    const distances = Array.from({ length: 200 }, (_, i) => i);
    const wrong = distances.filter(
      (d) =>
        (showsFine(d, false) && !showsFull(d + across, false)) ||
        (showsFine(d, true) && !showsFull(d + across, true)) ||
        (chunkLod(d) === 0 && !showsFull(d, false)),
    );
    expect(wrong).toEqual([]);
    // The gap keeps houses from changing to and fro.
    expect(showsFull(100, false)).toBe(false);
    expect(showsFull(100, true)).toBe(true);
  });

  it('shows full shapes everywhere as soon as somebody looks over the roofs', () => {
    // The farthest corner of a block that is still drawn in the most detailed level.
    const farthest = 80 + 24 + Math.hypot(CHUNK_SIZE, CHUNK_SIZE);
    expect(showsFull(farthest, false, 20)).toBe(true);
    // Neither a jump nor a bicycle changes anything.
    expect(showsFull(100, false, 4)).toBe(false);
  });

  it('gathers the triangles of a group and leaves out those without one', () => {
    const position = Float32Array.from({ length: 12 * 3 }, (_, i) => i);
    const index = Uint32Array.from({ length: 12 }, (_, i) => i);
    const sorted = gatherGroups(position, { index, group: Int8Array.from([1, -1, 0, 1]) }, 3);
    expect([...sorted.index]).toEqual([6, 7, 8, 0, 1, 2, 9, 10, 11]);
    expect([...sorted.parts].filter((_, i) => i % PART < 2)).toEqual([0, 3, 3, 6, 9, 0]);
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
