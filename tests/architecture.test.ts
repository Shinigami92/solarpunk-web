import { beforeAll, describe, expect, it } from 'vitest';
import { buildBuilding, type PlantAnchor } from '../src/world/architecture/building.ts';
import { lotHeight } from '../src/world/greybox.ts';
import type { Lot } from '../src/world/plan/buildings.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { SurfaceBuilder, SURFACES, type SurfaceMesh } from '../src/world/surface.ts';

type Lod = 0 | 1 | 2 | 3;
const LODS: readonly Lod[] = [0, 1, 2, 3];

let plan: CityPlan;
let lots: Lot[];
beforeAll(() => {
  plan = createPlan();
  const all = plan.lots.filter(({ floors, roof }) => floors > 0 && roof !== 'tower');
  // An even sample, with all rare roofs of every district.
  const seen = new Map<string, number>();
  lots = all.filter((lot, i) => {
    const key = `${lot.district} ${lot.roof}`;
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    return count < 4 || i % 19 === 0;
  });
});

function build(lot: Lot, lod: Lod): SurfaceMesh {
  const out = new SurfaceBuilder();
  buildBuilding(out, lot, lod, (x, z) => plan.height.sample(x, z));
  return out.build();
}

/** Position relative to the lot: right as seen from the street, up, and towards the street. */
function local(lot: Lot, { position }: SurfaceMesh, i: number): [number, number, number] {
  const fx = Math.cos(lot.facing);
  const fz = Math.sin(lot.facing);
  const dx = position[i * 3]! - lot.x;
  const dz = position[i * 3 + 2]! - lot.z;
  return [dx * fz - dz * fx, position[i * 3 + 1]! - lot.y, dx * fx + dz * fz];
}

const name = (mesh: SurfaceMesh, i: number): string => SURFACES[mesh.surface[i * 4]!]!;

describe('buildings', () => {
  it('are the same on every run', () => {
    for (const lot of lots.slice(0, 12)) expect(build(lot, 0)).toEqual(build(lot, 0));
  });

  it('leave gardens and towers empty', () => {
    const [lot] = lots as [Lot];
    expect(build({ ...lot, floors: 0 }, 0).index.length).toBe(0);
    expect(build({ ...lot, roof: 'tower' }, 0).index.length).toBe(0);
  });

  it('have finite vertices, unit normals and valid indices on all levels', () => {
    const problems: string[] = [];
    for (const lot of lots) {
      for (const lod of LODS) {
        const mesh = build(lot, lod);
        const count = mesh.position.length / 3;
        const finite = [mesh.position, mesh.normal, mesh.uv, mesh.color, mesh.surface].every(
          (array) => array.every(Number.isFinite),
        );
        expect(finite).toBe(true);
        expect(mesh.index.every((i) => i < count)).toBe(true);
        expect(mesh.index.length % 3).toBe(0);
        let worst = 0;
        for (let i = 0; i < count; i++) {
          const l = Math.hypot(
            mesh.normal[i * 3]!,
            mesh.normal[i * 3 + 1]!,
            mesh.normal[i * 3 + 2]!,
          );
          worst = Math.max(worst, Math.abs(l - 1));
        }
        expect(worst).toBeLessThan(0.02);
        for (let i = 0; i < count; i++) {
          const id = mesh.surface[i * 4]!;
          const occlusion = mesh.surface[i * 4 + 1]!;
          if (!SURFACES[id] || occlusion < 0 || occlusion > 1)
            problems.push(`surface ${id} with occlusion ${occlusion}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('wind their triangles to match the normals', () => {
    let wrong = 0;
    let total = 0;
    for (const lot of lots) {
      for (const lod of LODS) {
        const { position: p, normal: n, index } = build(lot, lod);
        for (let i = 0; i < index.length; i += 3) {
          const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
          const u = [0, 1, 2].map((k) => p[b + k]! - p[a + k]!) as [number, number, number];
          const w = [0, 1, 2].map((k) => p[c + k]! - p[a + k]!) as [number, number, number];
          const cross = [
            u[1] * w[2] - u[2] * w[1],
            u[2] * w[0] - u[0] * w[2],
            u[0] * w[1] - u[1] * w[0],
          ];
          const area = Math.hypot(...cross);
          if (area < 1e-3) continue;
          total++;
          const dot = cross.reduce((sum, x, k) => sum + x * (n[a + k]! + n[b + k]! + n[c + k]!), 0);
          if (dot / area < 0) wrong++;
        }
      }
    }
    expect(wrong / total).toBeLessThan(0.0005);
  });

  it('keep the triangle budgets', () => {
    const limits: Record<Lod, [average: number, most: number]> = {
      // A quarter more than before the walls got their details, seen from up to 80 m.
      0: [8250, 16250],
      1: [1100, 2300],
      2: [220, 420],
      3: [40, 80],
    };
    for (const lod of LODS) {
      const counts = lots.map((lot) => build(lot, lod).index.length / 3);
      const average = counts.reduce((sum, count) => sum + count, 0) / counts.length;
      expect(average).toBeLessThan(limits[lod][0]);
      expect(Math.max(...counts)).toBeLessThan(limits[lod][1]);
    }
  });

  it('stay inside their footprint, apart from relief, balconies and awnings', () => {
    const problems: string[] = [];
    for (const lot of lots) {
      for (const lod of LODS) {
        const mesh = build(lot, lod);
        for (let i = 0; i < mesh.position.length / 3; i++) {
          const [side, y, front] = local(lot, mesh, i);
          const out = Math.max(Math.abs(side) - lot.width / 2, Math.abs(front) - lot.depth / 2);
          const surface = name(mesh, i);
          const awning = ['fabric', 'solar'].includes(surface) || (y > 2.5 && y < 3.5);
          const limit = y > 2.98 || awning ? 1.22 : 0.4;
          if (out > limit) problems.push(`${surface} is ${out} m outside at ${y} m, level ${lod}`);
        }
      }
    }
    expect(problems.slice(0, 5)).toEqual([]);
  });

  it('keep the strip for the trellis flat', () => {
    const problems: string[] = [];
    for (const lot of lots) {
      if (lot.roof !== 'terrace') continue;
      const mesh = build(lot, 0);
      const centre = (lot.width / 2 - 1.1) * (lot.seed % 2 === 0 ? -1 : 1);
      for (let i = 0; i < mesh.position.length / 3; i++) {
        const [side, y, front] = local(lot, mesh, i);
        const height = lotHeight(lot.floors);
        if (Math.abs(side - centre) > 0.78 || y < 0 || y > height || front < 0) continue;
        const out = front - lot.depth / 2;
        if (out > 0.125) problems.push(`${name(mesh, i)} is ${out} m out at ${y} m, ${side}`);
      }
    }
    expect(problems.slice(0, 5)).toEqual([]);
  });

  it('carry a free, walkable roof at the right height', () => {
    const problems: string[] = [];
    for (const lot of lots) {
      if (lot.roof !== 'terrace') continue;
      for (const lod of LODS) {
        const mesh = build(lot, lod);
        const top = lotHeight(lot.floors);
        let floor = false;
        for (let i = 0; i < mesh.position.length / 3; i++) {
          const [side, y, front] = local(lot, mesh, i);
          const middle = Math.hypot(side, front) < 2.5;
          if (Math.abs(y - top) < 0.001 && mesh.normal[i * 3 + 1]! > 0.99) floor = true;
          if (middle && y > top + 0.02) problems.push(`${name(mesh, i)} at ${y - top} m`);
        }
        expect(floor).toBe(true);
      }
    }
    expect(problems.slice(0, 5)).toEqual([]);
  });

  it('do not rise higher than their roof allows and reach into the ground', () => {
    for (const lot of lots) {
      for (const lod of LODS) {
        const mesh = build(lot, lod);
        let low = Infinity;
        let high = -Infinity;
        for (let i = 0; i < mesh.position.length / 3; i++) {
          const y = mesh.position[i * 3 + 1]! - lot.y;
          low = Math.min(low, y);
          high = Math.max(high, y);
        }
        expect(high).toBeLessThan(lotHeight(lot.floors) + 7.6);
        expect(low).toBeLessThan(lod === 3 ? -2.9 : -5.9);
      }
    }
  });

  it('tell the vegetation where plants can grow', () => {
    const anchors: PlantAnchor[] = [];
    const out = new SurfaceBuilder();
    for (const lot of lots.slice(0, 20)) buildBuilding(out, lot, 0, () => 0, anchors);
    expect(anchors.length).toBeGreaterThan(20);
    expect(anchors.every(({ x, y, z, length }) => Number.isFinite(x + y + z + length))).toBe(true);
  });
});
