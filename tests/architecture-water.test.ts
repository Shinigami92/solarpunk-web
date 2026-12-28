import { beforeAll, describe, expect, it } from 'vitest';
import { buildBridge, planBridges, type Bridge } from '../src/world/architecture/bridge.ts';
import { buildQuay, planQuays, type Quay } from '../src/world/architecture/quay.ts';
import { CHUNK_COUNT } from '../src/world/chunks.ts';
import { forEachDeck } from '../src/world/greybox.ts';
import { WATER_LEVEL } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { stampSegment } from '../src/world/plan/raster.ts';
import { SurfaceBuilder, type SurfaceMesh } from '../src/world/surface.ts';

const LODS = [0, 1, 2, 3] as const;

let plan: CityPlan;
let bridges: Bridge[];
let quays: Quay[];
beforeAll(() => {
  plan = createPlan();
  bridges = planBridges(plan);
  quays = planQuays(plan);
});

function build<T>(
  draw: (out: SurfaceBuilder, item: T, lod: 0 | 1 | 2 | 3) => void,
  item: T,
  lod: 0 | 1 | 2 | 3,
): SurfaceMesh {
  const out = new SurfaceBuilder();
  draw(out, item, lod);
  return out.build();
}

/** Lists what is wrong with a mesh, and counts triangles that face away from their normals. */
function inspect({ position: p, normal: n, index }: SurfaceMesh): {
  problems: string[];
  wrong: number;
} {
  const problems: string[] = [];
  if (index.length === 0) problems.push('empty');
  if (!p.every(Number.isFinite)) problems.push('position');
  if (!index.every((i) => i < p.length / 3)) problems.push('index');
  for (let i = 0; i < n.length; i += 3) {
    if (!(Math.abs(Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) - 1) < 0.02)) problems.push('normal');
  }
  let wrong = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
    const [ux, uy, uz] = [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!];
    const [wx, wy, wz] = [p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!];
    const cross = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    if (Math.hypot(...cross) < 1e-3) continue;
    const dot = cross.reduce((sum, x, k) => sum + x * (n[a + k]! + n[b + k]! + n[c + k]!), 0);
    if (dot < 0) wrong++;
  }
  return { problems, wrong };
}

describe('bridges', () => {
  it('carry every deck of the streets', () => {
    const missing: string[] = [];
    for (let cz = 0; cz < CHUNK_COUNT; cz++) {
      for (let cx = 0; cx < CHUNK_COUNT; cx++) {
        forEachDeck(plan, cx, cz, ({ x, y, z }) => {
          const carried = bridges.some(({ points }) =>
            points.some(([ax, ay, az], i) => {
              const next = points[i + 1];
              if (!next) return false;
              const [bx, by, bz] = next;
              const near = Math.hypot((ax + bx) / 2 - x, (az + bz) / 2 - z) < 0.01;
              return near && Math.abs((ay + by) / 2 - y) < 0.01;
            }),
          );
          if (!carried) missing.push(`${x} ${z}`);
        });
      }
    }
    expect(bridges.length).toBeGreaterThan(10);
    expect(missing).toEqual([]);
  });

  it('are sound meshes within their budgets', () => {
    const limits = [7000, 1800, 450, 120];
    for (const bridge of bridges) {
      for (const lod of LODS) {
        const mesh = build(buildBridge, bridge, lod);
        expect(inspect(mesh)).toEqual({ problems: [], wrong: 0 });
        expect(mesh.index.length / 3).toBeLessThan(limits[lod]!);
      }
    }
  });
});

describe('quays', () => {
  it('are the same on every run', () => {
    expect(planQuays(plan)).toEqual(quays);
    expect(build(buildQuay, quays[0]!, 0)).toEqual(build(buildQuay, quays[0]!, 0));
  });

  it('stand in water with their back in the land', () => {
    let dry = 0;
    let loose = 0;
    let total = 0;
    for (const { samples } of quays) {
      for (const [x, z, nx, nz, top, shelf] of samples) {
        total++;
        if (plan.height.sample(x + nx * 0.4, z + nz * 0.4) > 0) dry++;
        if (plan.height.sample(x - nx * shelf, z - nz * shelf) < top - 1.2) loose++;
      }
    }
    expect(dry / total).toBeLessThan(0.02);
    expect(loose / total).toBeLessThan(0.02);
  });

  it('leave the other waters open', () => {
    const blocked: string[] = [];
    for (const { samples } of quays) {
      for (const [x, z] of samples) {
        for (const { line, halfWidth, kind } of plan.waters) {
          const reach = halfWidth - (kind === 'river' ? 5.2 : 0.5) - 0.3;
          for (let i = 0; i < line.x.length; i++) {
            if (Math.hypot(line.x[i]! - x, line.z[i]! - z) < reach) blocked.push(`${x} ${z}`);
          }
        }
      }
    }
    expect(blocked).toEqual([]);
  });

  it('have no earth in front of them and no strip over a canal, also at the mouths', () => {
    const earth: string[] = [];
    const slabs: string[] = [];
    for (const { kind, line, halfWidth } of plan.waters) {
      if (kind === 'river') continue;
      for (let i = 0; i < line.x.length - 1; i++) {
        stampSegment(line, i, halfWidth - 1, (cell) => {
          if (plan.height.data[cell]! > WATER_LEVEL - 0.5) earth.push(`${kind} ${cell}`);
        });
        for (const { samples, river } of quays) {
          if (!river) continue;
          for (const [x, z, nx, nz, , shelf] of samples) {
            const [bx, bz] = [x - nx * shelf, z - nz * shelf];
            const away = Math.hypot(line.x[i]! - bx, line.z[i]! - bz);
            if (away < halfWidth - 1) slabs.push(`${bx.toFixed(1)}, ${bz.toFixed(1)}`);
          }
        }
      }
    }
    expect(earth).toEqual([]);
    expect(slabs).toEqual([]);
  });

  it('are sound meshes within their budgets', () => {
    const limits = [1000, 90, 30, 16];
    let wrong = 0;
    for (const quay of quays) {
      for (const lod of LODS) {
        const mesh = build(buildQuay, quay, lod);
        const result = inspect(mesh);
        expect(result.problems).toEqual([]);
        wrong += result.wrong;
        expect(mesh.index.length / 3).toBeLessThan(limits[lod]!);
      }
    }
    expect(wrong).toBe(0);
  });
});
