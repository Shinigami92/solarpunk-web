import { beforeAll, describe, expect, it } from 'vitest';
import { terracePlaces } from '../src/gameplay/towers.ts';
import { lotHeight } from '../src/world/greybox.ts';
import type { Lot } from '../src/world/plan/buildings.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { SURFACES, SurfaceBuilder, type SurfaceMesh } from '../src/world/surface.ts';
import {
  describeTower,
  FAMILIES,
  familyOf,
  FINISHES,
  finishOf,
} from '../src/world/towers/design.ts';
import { buildLandmark, landmarkVolumes } from '../src/world/towers/landmark.ts';
import {
  bridgeHeight,
  bridgeLength,
  buildSkybridge,
  planSkybridges,
  skybridgeVolumes,
  type Skybridge,
} from '../src/world/towers/skybridge.ts';
import { lobbyOf } from '../src/world/towers/lobby-list.ts';
import { buildTower } from '../src/world/towers/tower.ts';
import { towerVolumes, type Volume } from '../src/world/towers/volumes.ts';

const LODS = [0, 1, 2, 3] as const;
type Lod = (typeof LODS)[number];

let plan: CityPlan;
let towers: Lot[];
let bridges: Skybridge[];
const meshes = new Map<string, SurfaceMesh>();
const ground = (x: number, z: number): number => plan.height.sample(x, z);

const draw = (build: (out: SurfaceBuilder) => void): SurfaceMesh => {
  const out = new SurfaceBuilder();
  build(out);
  return out.build();
};
const tower = (lot: Lot, lod: Lod): SurfaceMesh =>
  draw((out) => {
    // As in the chunk builder: near towers carry real plants.
    if (lod < 2) out.plants = [];
    buildTower(out, lot, lod, ground);
  });

beforeAll(() => {
  plan = createPlan();
  towers = plan.lots.filter(({ roof }) => roof === 'tower');
  bridges = planSkybridges(plan.lots);
  for (const lod of LODS) {
    towers.forEach((lot, i) =>
      meshes.set(`tower ${i} ${familyOf(lot)} lod ${lod}`, tower(lot, lod)),
    );
    meshes.set(
      `landmark lod ${lod}`,
      draw((out) => buildLandmark(out, lod, 17)),
    );
    bridges.forEach((bridge, i) =>
      meshes.set(
        `bridge ${i} lod ${lod}`,
        draw((out) => buildSkybridge(out, bridge, lod)),
      ),
    );
  }
}, 60000);

/** Names of all meshes that fail a check. */
const failing = (check: (mesh: SurfaceMesh) => boolean): string[] =>
  [...meshes].filter(([, mesh]) => !check(mesh)).map(([name]) => name);

const contains = (v: Volume, x: number, z: number, grow = 0): boolean => {
  const c = Math.cos(v.angle);
  const s = Math.sin(v.angle);
  const dx = x - v.x;
  const dz = z - v.z;
  return (
    Math.abs(dx * c + dz * s) <= v.depth / 2 + grow &&
    Math.abs(-dx * s + dz * c) <= v.width / 2 + grow
  );
};

describe('tower geometry', () => {
  it('has only finite positions, normals, colours and texture coordinates', () => {
    expect(
      failing(({ position, normal, uv, color, surface }) =>
        [position, normal, uv, color, surface].every((data) => data.every(Number.isFinite)),
      ),
    ).toEqual([]);
  });

  it('has unit normals', () => {
    expect(
      failing(({ normal }) => {
        for (let i = 0; i < normal.length; i += 3) {
          const l = Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!);
          if (Math.abs(l - 1) > 0.02) return false;
        }
        return true;
      }),
    ).toEqual([]);
  });

  it('has valid indices, surfaces and shading values', () => {
    expect(
      failing(({ index, position, surface }) => {
        const count = position.length / 3;
        if (index.length % 3 !== 0 || index.some((i) => i >= count)) return false;
        for (let i = 0; i < surface.length; i += 4) {
          if (!SURFACES[surface[i]!]) return false;
          // In open halls, occlusion from 2 on is the daylight of the room, and wear its lamps.
          const indoors = surface[i + 1]! >= 2;
          if (indoors && surface[i + 1]! <= 3 && surface[i + 2]! >= 0 && surface[i + 2]! <= 4)
            continue;
          for (let k = 1; k < 4; k++) {
            // The seed of a window from 8 on is the water of a pool, see `windowRoom`.
            const isPool = k === 3 && SURFACES[surface[i]!] === 'window' && surface[i + 3]! > 8;
            if (surface[i + k]! < 0 || surface[i + k]! > (isPool ? 12 : 1)) return false;
          }
        }
        return true;
      }),
    ).toEqual([]);
  });

  it('winds triangles to the side of their normals', () => {
    const share = ({ index, position: p, normal: n }: SurfaceMesh): number => {
      let wrong = 0;
      for (let t = 0; t < index.length; t += 3) {
        const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3];
        const ux = p[b]! - p[a]!;
        const uy = p[b + 1]! - p[a + 1]!;
        const uz = p[b + 2]! - p[a + 2]!;
        const vx = p[c]! - p[a]!;
        const vy = p[c + 1]! - p[a + 1]!;
        const vz = p[c + 2]! - p[a + 2]!;
        const dot =
          (uy * vz - uz * vy) * (n[a]! + n[b]! + n[c]!) +
          (uz * vx - ux * vz) * (n[a + 1]! + n[b + 1]! + n[c + 1]!) +
          (ux * vy - uy * vx) * (n[a + 2]! + n[b + 2]! + n[c + 2]!);
        if (dot < 0) wrong++;
      }
      return wrong / (index.length / 3);
    };
    expect(failing((mesh) => share(mesh) < 0.01)).toEqual([]);
  });

  it('is the same on every run and differs between families', () => {
    for (const lot of towers.slice(0, 6)) {
      expect(tower(lot, 0)).toEqual(tower(lot, 0));
      expect(towerVolumes(lot)).toEqual(towerVolumes(lot));
    }
    expect(new Set(towers.map((lot) => familyOf(lot))).size).toBeGreaterThanOrEqual(6);
    expect(FAMILIES.length).toBeGreaterThanOrEqual(6);
  });

  it('mixes the finishes, so that no two neighbours in three look alike', () => {
    const finishes = towers.map((lot) => finishOf(lot));
    for (const finish of FINISHES)
      expect(finishes.filter((f) => f === finish).length).toBeGreaterThanOrEqual(8);
    let same = 0;
    towers.forEach((a, i) => {
      let nearest = -1;
      let least = Infinity;
      towers.forEach((b, j) => {
        const away = Math.hypot(a.x - b.x, a.z - b.z);
        if (j !== i && away < least) [nearest, least] = [j, away];
      });
      if (finishes[i] === finishes[nearest]) same++;
    });
    expect(same / towers.length).toBeLessThan(1 / 3);
  });

  it('keeps the form of a tower, whatever it is made of', () => {
    const lot = towers[0]!;
    const forms = FINISHES.map((finish) => {
      const { palette: _, ...form } = describeTower(lot, familyOf(lot), finish);
      return JSON.stringify(form);
    });
    expect(new Set(forms).size).toBe(1);
  });

  it('stays inside the budgets', () => {
    const count = (lod: Lod): number[] =>
      towers.map(
        (lot, i) => meshes.get(`tower ${i} ${familyOf(lot)} lod ${lod}`)!.index.length / 3,
      );
    const mean = (values: number[]): number =>
      values.reduce((sum, value) => sum + value, 0) / values.length;
    const [zero, one, two, three] = LODS.map(count) as [number[], number[], number[], number[]];
    // What only shows within 45 m is counted apart, because it casts no shadow far away.
    const small = towers.map((lot, i) =>
      Array.from(meshes.get(`tower ${i} ${familyOf(lot)} lod 0`)!.fine ?? []).reduce(
        (sum, value) => sum + value,
        0,
      ),
    );
    // Three towers have a furnished hall in their foot, see `lobbies.test.ts`.
    const extra = towers.map((lot) => (lobbyOf(lot) ? 1 : 0));
    const large = zero.map((value, i) => value - small[i]!);
    expect(Math.max(...zero.map((value, i) => value - extra[i]! * 80000))).toBeLessThanOrEqual(
      39000,
    );
    expect(Math.max(...large.map((value, i) => value - extra[i]! * 52000))).toBeLessThanOrEqual(
      24000,
    );
    expect(mean(large)).toBeLessThan(16000);
    expect(mean(one)).toBeLessThan(5000);
    expect(mean(two)).toBeLessThan(1500);
    expect(mean(three)).toBeLessThan(500);
  });

  it('stays on its plot at street level and close to it above', () => {
    const outside: string[] = [];
    towers.forEach((lot, i) => {
      const c = Math.cos(lot.facing);
      const s = Math.sin(lot.facing);
      for (const lod of LODS) {
        const { position: p } = meshes.get(`tower ${i} ${familyOf(lot)} lod ${lod}`)!;
        let low = 0;
        let high = 0;
        for (let k = 0; k < p.length; k += 3) {
          const dx = p[k]! - lot.x;
          const dz = p[k + 2]! - lot.z;
          const over = Math.max(
            Math.abs(dx * c + dz * s) - lot.depth / 2,
            Math.abs(-dx * s + dz * c) - lot.width / 2,
          );
          if (p[k + 1]! < lot.y + 12) low = Math.max(low, over);
          else high = Math.max(high, over);
        }
        // Leaves may reach a little further than walls.
        if (low > 0.1 || high > 3.4)
          outside.push(`${i} ${familyOf(lot)} lod ${lod}: ${low.toFixed(2)} ${high.toFixed(2)}`);
      }
    });
    expect(outside).toEqual([]);
  });

  it('reaches into the ground and keeps its crown low', () => {
    towers.forEach((lot, i) => {
      const { position: p } = meshes.get(`tower ${i} ${familyOf(lot)} lod 0`)!;
      let low = Infinity;
      let high = -Infinity;
      for (let k = 1; k < p.length; k += 3) {
        low = Math.min(low, p[k]!);
        high = Math.max(high, p[k]!);
      }
      expect(low).toBeCloseTo(lot.y - 6, 3);
      expect(high - lot.y).toBeLessThan(lotHeight(lot.floors) * 1.25 + 8);
      expect(high - lot.y).toBeGreaterThan(lotHeight(lot.floors));
    });
  });
});

describe('tower volumes', () => {
  it('are few, upright and reach the roof', () => {
    for (const lot of towers) {
      // The furniture and the thin glass of an open hall are tested with the hall.
      const volumes = towerVolumes(lot).filter((v) => !lobbyOf(lot) || v.top > lot.y + 7);
      // The petals around the roof of a lily tower are walls of their own.
      expect(volumes.length).toBeLessThanOrEqual(familyOf(lot) === 'lily' ? 21 : 14);
      for (const v of volumes) {
        expect(Object.values(v).every((x) => typeof x === 'boolean' || Number.isFinite(x))).toBe(
          true,
        );
        expect(v.top).toBeGreaterThan(v.bottom);
        expect(Math.min(v.width, v.depth)).toBeGreaterThan(1);
      }
      const roof = Math.max(...volumes.filter((v) => v.walkable).map((v) => v.top));
      expect(roof).toBeCloseTo(lot.y + lotHeight(lot.floors), 3);
    }
  });

  it('have the terraces at the height where they are drawn', () => {
    for (const lot of towers) {
      const tops = towerVolumes(lot)
        .filter((v) => v.walkable)
        .map((v) => v.top - lot.y);
      for (const { y } of describeTower(lot).terraces)
        expect(tops.some((top) => Math.abs(top - y) < 0.01)).toBe(true);
    }
  });

  it('follow the glass walls', () => {
    const curtain = SURFACES.indexOf('curtain');
    const off: string[] = [];
    towers.forEach((lot, i) => {
      const volumes = towerVolumes(lot);
      const { position: p, surface } = meshes.get(`tower ${i} ${familyOf(lot)} lod 0`)!;
      let total = 0;
      let far = 0;
      for (let k = 0; k < surface.length / 4; k++) {
        if (surface[k * 4] !== curtain) continue;
        const y = p[k * 3 + 1]!;
        total++;
        const near = volumes.some(
          (v) =>
            y >= v.bottom - 0.1 && y <= v.top + 0.1 && contains(v, p[k * 3]!, p[k * 3 + 2]!, 0.9),
        );
        if (!near) far++;
      }
      if (far / total > 0.03)
        off.push(`${i} ${familyOf(lot)} ${((far / total) * 100).toFixed(0)} %`);
    });
    expect(off).toEqual([]);
  });

  it('offer at least three places to land', () => {
    const poor: string[] = [];
    towers.forEach((lot, i) => {
      const volumes = towerVolumes(lot);
      const heights = new Set<number>();
      for (const v of volumes) {
        if (!v.walkable || v.top < lot.y + 10) continue;
        const c = Math.cos(v.angle);
        const s = Math.sin(v.angle);
        // Looks for a free square of 5 m on this top.
        const blocked = (a: number, b: number): boolean => {
          for (const da of [-2.5, 0, 2.5])
            for (const db of [-2.5, 0, 2.5]) {
              const x = v.x + (a + da) * c - (b + db) * s;
              const z = v.z + (a + da) * s + (b + db) * c;
              // The square may lie on several boxes with the same top.
              if (
                !volumes.some(
                  (o) => o.walkable && Math.abs(o.top - v.top) < 0.01 && contains(o, x, z),
                )
              )
                return true;
              if (
                volumes.some(
                  (o) => o.top > v.top + 0.1 && o.bottom < v.top + 5 && contains(o, x, z),
                )
              )
                return true;
            }
          return false;
        };
        let free = false;
        for (let a = -v.depth / 2; a <= v.depth / 2 && !free; a += 0.25)
          for (let b = -v.width / 2; b <= v.width / 2 && !free; b += 0.25) free = !blocked(a, b);
        if (free) heights.add(Math.round(v.top * 10));
      }
      if (heights.size < 3) poor.push(`${i} ${familyOf(lot)} ${heights.size}`);
    });
    expect(poor).toEqual([]);
  });
});

describe('landmark', () => {
  it('keeps to its plot and its height', () => {
    const { position: p } = meshes.get('landmark lod 0')!;
    let foot = 0;
    let top = 0;
    for (let k = 0; k < p.length; k += 3) {
      if (p[k + 1]! < 17 + 12) foot = Math.max(foot, Math.hypot(p[k]!, p[k + 2]!));
      top = Math.max(top, p[k + 1]!);
    }
    expect(foot).toBeLessThan(16);
    expect(top).toBeCloseTo(17 + 330, 0);
  });

  it('has walkable garden rings', () => {
    const walkable = landmarkVolumes(17).filter((v) => v.walkable && v.top > 40);
    expect(new Set(walkable.map((v) => Math.round(v.top))).size).toBeGreaterThanOrEqual(4);
  });
});

describe('sky bridges', () => {
  it('connect a good number of different terraces', () => {
    expect(bridges.length).toBeGreaterThanOrEqual(12);
    expect(bridges.length).toBeLessThanOrEqual(25);
    expect(planSkybridges(plan.lots)).toEqual(bridges);
    for (const bridge of bridges) {
      const length = bridgeLength(bridge);
      expect(length).toBeGreaterThanOrEqual(20);
      expect(length).toBeLessThanOrEqual(70);
      for (const end of [bridge.from, bridge.to]) {
        const near = towerVolumes(plan.lots[end.lot]!).some(
          (v) =>
            v.walkable && Math.abs(v.top + 0.3 - end.y) < 0.02 && contains(v, end.x, end.z, 1.2),
        );
        expect(near).toBe(true);
      }
    }
  });

  it('are never steep and have low steps', () => {
    for (const bridge of bridges) {
      const length = bridgeLength(bridge);
      for (let t = 0; t < 1; t += 0.02) {
        const slope = (bridgeHeight(bridge, t + 0.02) - bridgeHeight(bridge, t)) / (0.02 * length);
        expect(Math.abs(slope)).toBeLessThanOrEqual(0.15);
      }
      const steps = skybridgeVolumes(bridge);
      for (let i = 1; i < steps.length; i++)
        expect(Math.abs(steps[i]!.top - steps[i - 1]!.top)).toBeLessThan(0.3);
    }
  });

  it('stay clear of all other towers', () => {
    for (const bridge of bridges) {
      const length = bridgeLength(bridge);
      towers.forEach((lot) => {
        const index = plan.lots.indexOf(lot);
        if (index === bridge.from.lot || index === bridge.to.lot) return;
        for (const v of towerVolumes(lot))
          for (let t = 0; t <= 1; t += 1 / length) {
            const y = bridgeHeight(bridge, t);
            if (v.top < y - 1 || v.bottom > y + 3) continue;
            const x = bridge.from.x + (bridge.to.x - bridge.from.x) * t;
            const z = bridge.from.z + (bridge.to.z - bridge.from.z) * t;
            expect(contains(v, x, z, 3)).toBe(false);
          }
      });
    }
  });
});

describe('sky gardens', () => {
  it('keep the places free where people arrive', () => {
    const blocked: string[] = [];
    let furnished = 0;
    towers.forEach((lot, i) => {
      const { position: p, index, fine } = meshes.get(`tower ${i} ${familyOf(lot)} lod 0`)!;
      if (fine?.some((mark) => mark > 0)) furnished++;
      for (const place of terracePlaces(lot)) {
        // Benches, pots and tables are marked as small details, floors and walls are not. Rugs may
        // lie there, and the curb of a bed may be close.
        const near = index.some((v, k) => {
          if (!fine?.[Math.floor(k / 3)]) return false;
          const up = p[v * 3 + 1]! - place.y;
          const away = Math.hypot(p[v * 3]! - place.x, p[v * 3 + 2]! - place.z);
          return up > 0.42 && up < 1.8 && away < 0.6;
        });
        if (near) blocked.push(`tower ${i} ${familyOf(lot)} at ${place.x}, ${place.y}, ${place.z}`);
      }
    });
    expect(furnished).toBe(towers.length);
    expect(blocked).toEqual([]);
  });

  it('grow real plants that stay close to their tower', () => {
    const wrong: string[] = [];
    towers.forEach((lot, i) => {
      const out = new SurfaceBuilder();
      out.plants = [];
      buildTower(out, lot, 0, ground);
      if (out.plants.length < 20) wrong.push(`tower ${i} has ${out.plants.length} plants`);
      for (const { kind, x, y, z, yaw, scale, stretch } of out.plants) {
        const away = Math.hypot(x - lot.x, z - lot.z);
        const finite = [x, y, z, yaw, scale, stretch].every(Number.isFinite);
        if (!finite || away > 40 || y < lot.y - 3 || scale <= 0 || stretch <= 0) {
          wrong.push(`tower ${i}: ${kind} at ${x}, ${y}, ${z}`);
        }
      }
    });
    expect(wrong.slice(0, 5)).toEqual([]);
  });
});
