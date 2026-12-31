import { beforeAll, describe, expect, it } from 'vitest';
import { Director } from '../src/gameplay/director.ts';
import { createDrops } from '../src/gameplay/drops.ts';
import { createGoals, type Goals } from '../src/gameplay/goals.ts';
import { createTowerLifts } from '../src/gameplay/towers.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { chunkIndex } from '../src/world/chunks.ts';
import type { Lot } from '../src/world/plan/buildings.ts';
import { SITES } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { SpatialHash } from '../src/world/plan/raster.ts';
import { LIFT, outline } from '../src/world/sites/common.ts';
import { climbTo, gardenRoutes } from '../src/world/sites/garden.ts';
import { growthOf, planSites, SITE_KINDS } from '../src/world/sites/index.ts';
import {
  CLAMP,
  CLAMPS,
  HEAD_CONTROL,
  SOLAR_NODES,
  LEVER,
  LEVER_TURN,
  TRACK,
  tramRoutes,
  VALVES,
  waterRoutes,
  WIND_FROM,
} from '../src/world/sites/routes.ts';
import { PLATFORM, STAIRS } from '../src/world/sites/solar.ts';
import { buildFurniture, furnitureVolumes, type Furniture } from '../src/world/street/furniture.ts';
import { SURFACES, SurfaceBuilder, type SurfaceMesh } from '../src/world/surface.ts';
import type { Volume } from '../src/world/towers/volumes.ts';
import { scatterChunk } from '../src/world/vegetation/scatter.ts';

const LODS = [0, 1, 2, 3] as const;
type Point = readonly [x: number, z: number];

let plan: CityPlan;
let goals: Goals;
let sites: Furniture[];
let physics: Physics;
let player: Player;
let director: Director;

beforeAll(async () => {
  plan = createPlan();
  goals = createGoals(plan);
  sites = plan.furniture.filter(({ kind }) => (SITE_KINDS as readonly string[]).includes(kind));
  physics = await Physics.create(plan);
  player = new Player(physics);
  director = new Director(plan, goals, player, undefined, {});
});

const site = (id: string): Furniture => sites.find(({ kind }) => kind === `${id}site`)!;

const draw = (item: Furniture, lod: (typeof LODS)[number], real = false): SurfaceMesh => {
  const out = new SurfaceBuilder();
  if (real) out.plants = [];
  buildFurniture(out, item, lod);
  return out.build();
};

/** Distance on the ground from a point to a box. */
function gap({ x, z, angle, width, depth }: Volume, px: number, pz: number): number {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = px - x;
  const dz = pz - z;
  return Math.hypot(
    Math.max(0, Math.abs(dx * c + dz * s) - depth / 2),
    Math.max(0, Math.abs(dz * c - dx * s) - width / 2),
  );
}

function insideLot(lots: SpatialHash<Lot>, x: number, z: number): boolean {
  return lots.some(x, z, 28, (lot) => {
    const c = Math.cos(lot.facing);
    const s = Math.sin(lot.facing);
    const dx = x - lot.x;
    const dz = z - lot.z;
    return (
      lot.floors > 0 &&
      Math.abs(dx * c + dz * s) < lot.depth / 2 &&
      Math.abs(dz * c - dx * s) < lot.width / 2
    );
  });
}

const still = { moveX: 0, sprint: false, jumpHeld: false, jump: false };
const forward = { ...still, moveZ: 1, interact: false, bicycle: false, sense: false, hint: false };

/** Walks towards a point without any jumps. Returns the distance that remains. */
function walk(x: number, z: number, near = 0.35, seconds = 14): number {
  let rest = Infinity;
  let best = Infinity;
  let since = 0;
  for (let i = 0; i < seconds * 60; i++) {
    const dx = x - player.position.x;
    const dz = z - player.position.z;
    rest = Math.hypot(dx, dz);
    if (rest < near) return rest;
    since = rest < best - 0.01 ? 0 : since + 1;
    best = Math.min(best, rest);
    if (since > 50) return rest;
    player.step(1 / 60, forward, Math.atan2(-dx, -dz), 0);
  }
  return rest;
}

const stand = (x: number, z: number): void => player.teleport(x, plan.height.sample(x, z) + 0.4, z);

describe('plan of the sites', () => {
  it('has one terrace for each puzzle, always the same one', () => {
    expect(sites.map(({ kind }) => kind)).toEqual(SITES.map(({ id }) => `${id}site`));
    const { furniture: _, ...rest } = plan;
    const again = planSites(rest);
    // The things on the beach come after them.
    const first = plan.furniture.findIndex(({ kind }) => kind === again[0]!.kind);
    expect(plan.furniture.slice(first, first + again.length)).toEqual(again);
    // The plan travels to the worker as a message.
    expect(structuredClone(again)).toEqual(again);
    for (const { x, y, z } of sites) expect(y).toBeCloseTo(plan.height.sample(x, z), 5);
  });

  it('draws its lines exactly between the controls of the game', () => {
    const at = (place: string, index: number): Point => {
      const { x, z } = SITES.find(({ id }) => id === place)!;
      const control = director.controls.find(({ id }) => id === `${place}-${index}`)!;
      return [control.x - x, control.z - z];
    };
    const off = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const misses = [
      ...[0, 1, 2, 3].map((i) => off(at('solar', i), SOLAR_NODES[i + 1]!)),
      ...[0, 1, 2].map((i) => off(at('water', i), VALVES[i]!)),
      ...[0, 1, 2, 3].map((i) =>
        off(at('tram', i), [
          Math.cos(TRACK(i) + LEVER_TURN) * LEVER,
          Math.sin(TRACK(i) + LEVER_TURN) * LEVER,
        ]),
      ),
      ...CLAMPS.map((a, i) => off(at('wind', i), [Math.cos(a) * CLAMP, Math.sin(a) * CLAMP])),
      off(at('wind', 3), HEAD_CONTROL),
    ];
    expect(Math.max(...misses)).toBeLessThan(0.01);
    expect(WIND_FROM).toBeCloseTo((director.wind.wind / 8) * Math.PI * 2, 5);
    for (const route of [...waterRoutes, ...tramRoutes]) {
      const ground = route.points.every(([x, y, z]) => [x, y, z].every(Number.isFinite));
      expect(ground).toBe(true);
    }
  });

  it('leads the great vine to the first blossom', () => {
    const { x, y, z, cuts } = site('garden');
    const growth = growthOf(cuts!);
    const first = goals.vine[0]!;
    expect(y + growth.top).toBeCloseTo(first.y, 3);
    const { angle, length, deck } = climbTo(growth);
    const end: Point = [
      x + growth.stemX + Math.cos(angle) * length,
      z + growth.stemZ + Math.sin(angle) * length,
    ];
    const lots = new SpatialHash<Lot>(32);
    lots.add(
      first.x,
      first.z,
      plan.lots.find((lot) => lot.x === first.x && lot.z === first.z)!,
    );
    expect(insideLot(lots, ...end)).toBe(true);
    expect(deck - growth.top).toBeLessThan(0.45);
    // No other house stands in the way of the bridge.
    const others = new SpatialHash<Lot>(32);
    for (const lot of plan.lots) {
      if (
        lot.y + lot.floors * 3.4 + 0.6 > first.y - 0.6 &&
        !(lot.x === first.x && lot.z === first.z)
      )
        others.add(lot.x, lot.z, lot);
    }
    const blocked = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40;
      return insideLot(
        others,
        x + growth.stemX + Math.cos(angle) * (length - 2.6) * t,
        z + growth.stemZ + Math.sin(angle) * (length - 2.6) * t,
      );
    });
    expect(blocked).not.toContain(true);
  });

  it('keeps plants and drops out of the terraces', () => {
    const wrong: string[] = [];
    const inside = (x: number, z: number, margin: number): Furniture | undefined =>
      sites.find((item) => {
        const dx = x - item.x;
        const dz = z - item.z;
        return Math.hypot(dx, dz) < outline(item.cuts![0]!)(Math.atan2(dz, dx)) - margin;
      });
    const seen = new Set<string>();
    for (const { x, z } of sites) {
      for (const dx of [-34, 0, 34])
        for (const dz of [-34, 0, 34]) {
          const [cx, cz] = [chunkIndex(x + dx), chunkIndex(z + dz)];
          if (seen.has(`${cx} ${cz}`)) continue;
          seen.add(`${cx} ${cz}`);
          for (const plant of scatterChunk(plan, cx, cz, false)) {
            const place = inside(plant.x, plant.z, 0.3);
            if (place) wrong.push(`${plant.kind} in ${place.kind}`);
          }
        }
    }
    const volumes = sites.flatMap(furnitureVolumes);
    for (const { x, y, z } of createDrops(plan, goals, createTowerLifts(plan))) {
      const hit = volumes.some((v) => y > v.bottom - 0.3 && y < v.top + 0.3 && gap(v, x, z) < 0.3);
      if (hit) wrong.push(`drop at ${x}, ${y}, ${z}`);
    }
    expect(wrong).toEqual([]);
  });
});

describe('shapes of the sites', () => {
  it('has a floor without gaps between the rings of slabs', () => {
    // The others have basins and a turntable in the floor.
    for (const item of [site('solar'), site('wind'), site('garden')])
      for (const lod of [0, 1] as const) {
        const { position, index } = draw(item, lod);
        // Everything that lies flat, sorted into squares of one metre
        const cells = new Map<string, number[]>();
        for (let i = 0; i < index.length; i += 3) {
          const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
          const ys = [a, b, c].map((k) => position[k + 1]! - item.y);
          if (Math.min(...ys) < LIFT - 0.02 || Math.max(...ys) > LIFT + 0.05) continue;
          const xs = [a, b, c].map((k) => position[k]!);
          const zs = [a, b, c].map((k) => position[k + 2]!);
          for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++)
            for (let z = Math.floor(Math.min(...zs)); z <= Math.max(...zs); z++) {
              const key = `${x},${z}`;
              const list = cells.get(key) ?? [];
              if (list.length === 0) cells.set(key, list);
              list.push(i);
            }
        }
        const covered = (x: number, z: number): boolean =>
          (cells.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []).some((i) => {
            const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
            const side = (p: number, q: number): number =>
              (position[q]! - position[p]!) * (z - position[p + 2]!) -
              (position[q + 2]! - position[p + 2]!) * (x - position[p]!);
            const [u, v, w] = [side(a, b), side(b, c), side(c, a)];
            return (
              (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) || (u <= 1e-6 && v <= 1e-6 && w <= 1e-6)
            );
          });
        // Along every circle on which two rings may meet
        let open = 0;
        for (let r = 5; r < 17; r += 0.004) {
          const angle = r * 977;
          if (!covered(item.x + Math.cos(angle) * r, item.z + Math.sin(angle) * r)) open++;
        }
        expect(open, `${item.kind} ${lod}`).toBe(0);
      }
  });

  it('has only finite numbers, unit normals and known surfaces', () => {
    for (const item of sites) {
      for (const lod of LODS) {
        const mesh = draw(item, lod);
        for (const list of [mesh.position, mesh.normal, mesh.uv, mesh.color, mesh.surface]) {
          expect(list.every(Number.isFinite)).toBe(true);
        }
        let off = 0;
        for (let i = 0; i < mesh.normal.length; i += 3) {
          const l = Math.hypot(mesh.normal[i]!, mesh.normal[i + 1]!, mesh.normal[i + 2]!);
          off = Math.max(off, Math.abs(l - 1));
        }
        expect(off).toBeLessThan(0.02);
        expect(mesh.surface.every((id, i) => i % 4 > 0 || SURFACES[id] !== undefined)).toBe(true);
      }
    }
  });

  it('keeps to its number of triangles', () => {
    const most = [28_000, 7000, 1200, 700];
    const wrong = sites.flatMap((item) =>
      LODS.flatMap((lod) => {
        // Near sites have real plants, as in the game.
        const { index, fine: marks } = draw(item, lod, lod < 2);
        // Screws, gauges and hinges are drawn within 45 m only and have a budget of their own.
        const fine = marks?.reduce((sum, mark) => sum + mark, 0) ?? 0;
        const count = index.length / 3 - fine;
        return count > 100 && count <= most[lod]! && fine <= (lod ? 0 : 24_000)
          ? []
          : [`${item.kind} ${lod}: ${count} + ${fine}`];
      }),
    );
    expect(wrong).toEqual([]);
  });

  it('turns its triangles to the outside', () => {
    const wrong = sites.flatMap((item) => {
      const { position: p, normal: n, index } = draw(item, 0, true);
      let inside = 0;
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
        const u = [0, 1, 2].map((k) => p[b + k]! - p[a + k]!) as [number, number, number];
        const v = [0, 1, 2].map((k) => p[c + k]! - p[a + k]!) as [number, number, number];
        const x = u[1] * v[2] - u[2] * v[1];
        const y = u[2] * v[0] - u[0] * v[2];
        const z = u[0] * v[1] - u[1] * v[0];
        const sum = [0, 1, 2].map((k) => n[a + k]! + n[b + k]! + n[c + k]!);
        if (x * sum[0]! + y * sum[1]! + z * sum[2]! < 0) inside++;
      }
      const share = inside / (index.length / 3);
      return share > 0.02 ? [`${item.kind} ${share}`] : [];
    });
    expect(wrong).toEqual([]);
  });

  it('leaves streets, lots and water free up to the height of a tram', () => {
    const lots = new SpatialHash<Lot>(32);
    for (const lot of plan.lots) lots.add(lot.x, lot.z, lot);
    const wrong = new Map<string, number>();
    for (const item of sites) {
      const { position: p } = draw(item, 0, true);
      const check = (x: number, z: number, what: string): void => {
        const place =
          plan.streetEdge.sample(x, z) < -0.1
            ? 'street'
            : plan.water.edge.sample(x, z) < 0
              ? 'water'
              : insideLot(lots, x, z)
                ? 'lot'
                : '';
        if (place)
          wrong.set(`${item.kind}: ${what} in ${place}`, Math.hypot(x - item.x, z - item.z));
      };
      for (let i = 0; i < p.length; i += 3) {
        if (p[i + 1]! - item.y < 4) check(p[i]!, p[i + 2]!, 'shape');
      }
      for (const { x, z, angle, width, depth, bottom } of furnitureVolumes(item)) {
        if (bottom - item.y > 4) continue;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        for (const a of [-depth / 2, depth / 2])
          for (const b of [-width / 2, width / 2])
            check(x + a * c - b * s, z + a * s + b * c, 'box');
      }
    }
    expect([...wrong]).toEqual([]);
  });
});

describe('ways on the sites', () => {
  it('leaves enough room around each control', () => {
    const tight = sites.flatMap((item) => {
      const high = furnitureVolumes(item).filter(
        ({ bottom, top }) => top - item.y > LIFT + 0.45 && bottom - item.y < 2.2,
      );
      return director.controls
        .filter(({ site: id }) => `${id}site` === item.kind)
        .flatMap(({ id, x, z }) => {
          const free = Math.min(...high.map((volume) => gap(volume, x, z)));
          // The valves of the basins stand close together, below the arches of the aqueducts.
          // The buffers of the short sidings are low and end beside the levers.
          const least = item.kind === 'watersite' ? 1.4 : item.kind === 'tramsite' ? 2.2 : 3;
          return free < least ? [`${id} has ${free}`] : [];
        });
    });
    expect(tight).toEqual([]);
  });

  it('lets the player walk from the street to every control and on to the next one', () => {
    const lost: string[] = [];
    for (const { id, x, z, radius } of SITES) {
      const controls = director.controls.filter((control) => control.site === id);
      for (const [i, control] of controls.entries()) {
        // The closest places on the lane around the terrace
        const starts = Array.from({ length: 48 }, (_, k): Point => {
          const a = (k / 48) * Math.PI * 2;
          return [x + Math.cos(a) * radius, z + Math.sin(a) * radius];
        })
          .filter(([sx, sz]) => plan.streetEdge.sample(sx, sz) < -0.6)
          .toSorted(
            (a, b) =>
              Math.hypot(a[0] - control.x, a[1] - control.z) -
              Math.hypot(b[0] - control.x, b[1] - control.z),
          )
          // The closest ones may be on a bridge, where a railing is in the way.
          .slice(0, 12);
        const arrives = starts.some((start) => {
          stand(...start);
          return walk(control.x, control.z, 1.2) < 1.2;
        });
        if (!arrives) lost.push(`${control.id} from the street`);

        const next = controls[(i + 1) % controls.length]!;
        // Straight ahead, or around whatever stands in the middle
        const middle = Math.atan2(control.z + next.z - 2 * z, control.x + next.x - 2 * x);
        const detours: Point[][] = [
          [],
          ...[8, 11, 15, 22].flatMap((r) =>
            [0, 0.6, -0.6, 1.2, -1.2].map((turn): Point[] => [
              [x + Math.cos(middle + turn) * r, z + Math.sin(middle + turn) * r],
            ]),
          ),
        ];
        const passes = detours.some((way) => {
          stand(control.x, control.z);
          return [...way, [next.x, next.z] as Point].every(([px, pz]) => walk(px, pz, 1.2) < 1.2);
        });
        if (!passes) lost.push(`${next.id} from ${control.id}`);
      }
    }
    expect(lost).toEqual([]);
  });

  it('leads up to the platform of the solar tower', () => {
    const { x, y, z } = site('solar');
    const at = (k: number, r = 2.6): Point => {
      const a = STAIRS.from + STAIRS.step * k;
      return [x + STAIRS.x + Math.cos(a) * r, z + STAIRS.z + Math.sin(a) * r];
    };
    stand(...at(-2));
    for (let k = 0; k <= STAIRS.count + 2; k++) walk(...at(k), 0.3, 3);
    expect(player.position.y - y).toBeGreaterThan(PLATFORM - 0.1);
  });

  it('has railings that hold everybody on the winding stairs', () => {
    const garden = site('garden');
    const vine = climbTo(growthOf(garden.cuts!)).stairs;
    for (const [{ x, y, z }, stairs] of [
      [site('solar'), STAIRS],
      [garden, vine],
    ] as const) {
      for (let k = 3; k < stairs.count - 1; k += 2) {
        const a = stairs.from + stairs.step * k;
        const [cx, cz] = [x + stairs.x, z + stairs.z];
        const middle = (stairs.inner + stairs.outer) / 2;
        const top = y + stairs.y + (k + 1) * stairs.rise;
        player.teleport(cx + Math.cos(a) * middle, top + 0.3, cz + Math.sin(a) * middle);
        walk(cx + Math.cos(a) * 9, cz + Math.sin(a) * 9, 0.3, 1.2);
        const away = Math.hypot(player.position.x - cx, player.position.z - cz);
        expect(away, `step ${k}`).toBeLessThan(stairs.outer);
      }
    }
  });

  it('leads over the great vine to the first blossom', () => {
    const { x, y, z, cuts } = site('garden');
    const growth = growthOf(cuts!);
    const { stairs } = climbTo(growth);
    const [way, , bridge] = gardenRoutes(growth);
    const start = way!.points[0]!;
    stand(x + start[0], z + start[2]);
    for (const [px, , pz] of way!.points) walk(x + px, z + pz, 0.5, 3);
    for (let k = 0; k <= stairs.count + 1; k++) {
      const a = stairs.from + stairs.step * k;
      walk(x + stairs.x + Math.cos(a) * 2.7, z + stairs.z + Math.sin(a) * 2.7, 0.3, 3);
    }
    for (const [px, , pz] of bridge!.points) walk(x + px, z + pz, 0.5, 3);
    const first = goals.vine[0]!;
    const rest = walk(first.x, first.z, 0.5);
    expect(rest).toBeLessThan(1.5);
    expect(player.position.y).toBeGreaterThan(y + growth.top - 0.1);
  });
});
