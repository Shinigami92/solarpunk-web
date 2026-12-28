import { describe, expect, it } from 'vitest';
import type { ChunkData } from '../src/world/chunk-builder.ts';
import { Random } from '../src/world/random.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { LIFT } from '../src/world/sites/common.ts';
import { LIGHT_KIND, SITE_KINDS } from '../src/world/sites/index.ts';
import { buildFurniture, furnitureVolumes } from '../src/world/street/furniture.ts';
import { SurfaceBuilder } from '../src/world/surface.ts';

type Mesh = ChunkData['structures'];
type Vec = [number, number, number];

/** Where a ray meets the mesh first, as a share of its direction, and whether it is the back. */
function meets(
  { position, index }: Mesh,
  [ex, ey, ez]: Vec,
  [dx, dy, dz]: Vec,
): { at: number; back: boolean } {
  let nearest = Infinity;
  let back = false;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i]! * 3;
    const b = index[i + 1]! * 3;
    const c = index[i + 2]! * 3;
    const ax = position[a]!;
    const ay = position[a + 1]!;
    const az = position[a + 2]!;
    const ux = position[b]! - ax;
    const uy = position[b + 1]! - ay;
    const uz = position[b + 2]! - az;
    const vx = position[c]! - ax;
    const vy = position[c + 1]! - ay;
    const vz = position[c + 2]! - az;
    const px = dy * vz - dz * vy;
    const py = dz * vx - dx * vz;
    const pz = dx * vy - dy * vx;
    const det = ux * px + uy * py + uz * pz;
    if (Math.abs(det) < 1e-10) continue;
    const tx = ex - ax;
    const ty = ey - ay;
    const tz = ez - az;
    const u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = ty * uz - tz * uy;
    const qy = tz * ux - tx * uz;
    const qz = tx * uy - ty * ux;
    const v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (vx * qx + vy * qy + vz * qz) / det;
    if (t < 0.03 || t >= nearest) continue;
    nearest = t;
    back = det < 0;
  }
  return { at: nearest, back };
}

describe('street furniture', () => {
  it('shows no holes where only the back of a surface would be seen', () => {
    const plan = createPlan();
    const rng = new Random(91);
    const kinds = new Map<string, (typeof plan.furniture)[number][]>();
    for (const item of plan.furniture) {
      const list = kinds.get(item.kind) ?? [];
      if (list.length < 3) list.push(item);
      kinds.set(item.kind, list);
    }
    const open: string[] = [];
    for (const [kind, items] of kinds) {
      let backs = 0;
      let hits = 0;
      for (const item of items) {
        const out = new SurfaceBuilder();
        // As in the game, where real plants grow in the beds.
        out.plants = [];
        buildFurniture(out, item, 0);
        const mesh = out.build();
        const low: Vec = [Infinity, Infinity, Infinity];
        const high: Vec = [-Infinity, -Infinity, -Infinity];
        mesh.position.forEach((value, i) => {
          low[i % 3] = Math.min(low[i % 3]!, value);
          high[i % 3] = Math.max(high[i % 3]!, value);
        });
        const reach = Math.hypot(high[0] - low[0], high[2] - low[2]) / 2;
        for (let i = 0; i < 240; i++) {
          const angle = rng.range(0, Math.PI * 2);
          const away = reach + rng.range(1, 6);
          const x = (low[0] + high[0]) / 2 + Math.cos(angle) * away;
          const z = (low[2] + high[2]) / 2 + Math.sin(angle) * away;
          const y = plan.height.sample(x, z) + 1.7;
          const to = low.map((from, k) => rng.range(from, high[k]!)) as Vec;
          const ray: Vec = [to[0] - x, to[1] - y, to[2] - z];
          const { at, back } = meets(mesh, [x, y, z], ray);
          if (at === Infinity) continue;
          // The ground hides everything below it.
          const covered = Array.from({ length: 20 }, (_, k) => ((k + 1) / 20) * at).some(
            (t) => y + ray[1] * t < plan.height.sample(x + ray[0] * t, z + ray[2] * t) + 0.02,
          );
          if (covered) continue;
          hits++;
          if (back) backs++;
        }
      }
      if (backs > hits * 0.015) open.push(`${kind}: ${backs} of ${hits}`);
    }
    expect(open).toEqual([]);
  });
});

describe('sites', () => {
  it('show no holes to players who stand in front of the machines', () => {
    const plan = createPlan();
    const rng = new Random(5);
    const seen = new Set<string>();
    const open: string[] = [];
    for (const item of plan.furniture) {
      if (!item.kind.endsWith('site') || seen.has(item.kind)) continue;
      seen.add(item.kind);
      const out = new SurfaceBuilder();
      out.plants = [];
      buildFurniture(out, item, 0);
      const mesh = out.build();
      const { position, index } = mesh;
      const floor = item.y + LIFT;
      const walls = furnitureVolumes(item).filter(({ top }) => top > floor + 0.3);
      const free = (x: number, z: number): boolean =>
        !walls.some((wall) => {
          const c = Math.cos(wall.angle);
          const s = Math.sin(wall.angle);
          const a = Math.abs((x - wall.x) * c + (z - wall.z) * s) - wall.width / 2;
          const b = Math.abs((z - wall.z) * c - (x - wall.x) * s) - wall.depth / 2;
          return a < 0.35 && b < 0.35;
        });
      let hits = 0;
      let backs = 0;
      for (let i = 0; i < 12_000 && hits < 700; i++) {
        const angle = rng.range(0, Math.PI * 2);
        const away = item.size! * 0.96 * Math.sqrt(rng.next());
        const x = item.x + Math.cos(angle) * away;
        const z = item.z + Math.sin(angle) * away;
        const y = floor + 1.65;
        // Looks at a random corner of the model, so that small parts count as much as floors.
        const to = index[rng.int(0, index.length - 1)]! * 3;
        const ray = [x, y, z].map((from, k) => position[to + k]! - from) as Vec;
        const far = Math.hypot(...ray);
        if (far < 0.6 || far > 14 || !free(x, z)) continue;
        const { at, back } = meets(
          mesh,
          [x, y, z],
          ray.map((v) => v + rng.range(-0.05, 0.05)) as Vec,
        );
        if (at === Infinity) continue;
        hits++;
        if (back) backs++;
      }
      expect(hits).toBeGreaterThan(400);
      if (backs > hits * 0.015) open.push(`${item.kind}: ${backs} of ${hits}`);
    }
    expect([...seen].toSorted()).toEqual([...SITE_KINDS, LIGHT_KIND].toSorted());
    expect(open).toEqual([]);
  });
});
