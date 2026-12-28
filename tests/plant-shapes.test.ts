import { beforeAll, describe, expect, it } from 'vitest';
import { LAYERS } from '../src/rendering/plants/painter.ts';
import {
  buildShapes,
  QUAD_FLOATS,
  QUADS_PER_CLUSTER,
  VERTEX_FLOATS,
  WOOD,
  type PlantShape,
  type QuadList,
} from '../src/rendering/plants/shapes.ts';
import {
  PLANT_KINDS,
  PLANT_SIZE,
  TREE_KINDS,
  type PlantKind,
} from '../src/world/vegetation/kinds.ts';

let shapes: Record<PlantKind, PlantShape>;
beforeAll(() => {
  shapes = buildShapes();
});

/** Calls back for every corner that is drawn, with the kind and the layer of its quad. */
function corners(
  list: QuadList,
  visit: (vertex: readonly number[], kind: number, layer: number) => void,
): void {
  for (let i = 0; i < list.count * 4; i++) {
    const quad = Math.floor(i / 4) * QUAD_FLOATS;
    const vertex = list.vertices.slice(i * VERTEX_FLOATS, (i + 1) * VERTEX_FLOATS);
    // Clusters are filled up with quads that have no size.
    if (vertex.every((value) => value === 0)) continue;
    visit(vertex, list.quads[quad + 4]!, list.quads[quad + 3]!);
  }
}

describe('plant shapes', () => {
  it('has usable numbers in all levels of detail', () => {
    const wrong = new Set<string>();
    for (const kind of PLANT_KINDS) {
      for (const level of ['near', 'middle', 'shadow'] as const) {
        const list = shapes[kind][level];
        if (![...list.vertices, ...list.quads].every(Number.isFinite)) wrong.add(`${kind} NaN`);
        corners(list, (v, _, layer) => {
          if (Math.abs(Math.hypot(v[4]!, v[5]!, v[6]!) - 1) > 0.01) wrong.add(`${kind} normal`);
          if (v[3]! < 0 || v[3]! > 1) wrong.add(`${kind} occlusion`);
          if (LAYERS[layer] === undefined) wrong.add(`${kind} layer`);
        });
      }
    }
    expect([...wrong]).toEqual([]);
  });

  it('is the same on every start', () => {
    const again = buildShapes();
    for (const kind of PLANT_KINDS) {
      expect(again[kind].near.vertices).toEqual(shapes[kind].near.vertices);
    }
  });

  it('stays within the triangles that the GPU can afford', () => {
    const limits = { tree: [70, 16, 3], other: [14, 3, 1] } as const;
    const over = PLANT_KINDS.flatMap((kind) => {
      const { near, middle, shadow, variants } = shapes[kind];
      const limit = TREE_KINDS.includes(kind) ? limits.tree : limits.other;
      return [near, middle, shadow]
        .map(({ count }) => Math.ceil(count / QUADS_PER_CLUSTER) / variants)
        .flatMap((clusters, i) => (clusters > limit[i]! ? [`${kind} ${i}: ${clusters}`] : []));
    });
    expect(over).toEqual([]);
  });

  it('keeps trees as large as the plan thinks they are', () => {
    const wrong = TREE_KINDS.flatMap((kind) => {
      const { radius, height } = PLANT_SIZE[kind];
      let wide = 0;
      let high = 0;
      corners(shapes[kind].near, ([x, y, z]) => {
        wide = Math.max(wide, Math.hypot(x!, z!) / radius);
        high = Math.max(high, y! / height);
      });
      // Single twigs reach out. The pictures of far trees have room for 16 % more.
      const fits = wide > 0.85 && wide < 1.45 && high > 0.9 && high < 1.16;
      return fits ? [] : [`${kind} ${wide.toFixed(2)} ${high.toFixed(2)}`];
    });
    expect(wrong).toEqual([]);
  });

  it('gives every tree a solid trunk that stands in the ground', () => {
    const wrong = TREE_KINDS.flatMap((kind) => {
      let low = 1;
      let foot = 0;
      corners(shapes[kind].near, ([x, y, z], type) => {
        if (type !== WOOD) return;
        low = Math.min(low, y!);
        if (y! < 0.5) foot = Math.max(foot, Math.hypot(x!, z!));
      });
      // Streets are sloped, so the wood has to go deeper than the lowest side of the trunk.
      const stands = low < -0.25 && foot > 0.1 && foot < PLANT_SIZE[kind].trunk * 3.6;
      return stands ? [] : [`${kind} ${low.toFixed(2)} ${foot.toFixed(2)}`];
    });
    expect(wrong).toEqual([]);
  });
});
