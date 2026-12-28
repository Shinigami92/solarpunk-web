import { beforeAll, describe, expect, it } from 'vitest';
import { createGoals } from '../src/gameplay/goals.ts';
import { createTowerLifts } from '../src/gameplay/towers.ts';
import { designBuilding } from '../src/world/architecture/styles.ts';
import { CHUNK_COUNT, chunkIndex } from '../src/world/chunks.ts';
import { DISTRICTS, HALF, START, WATER_LEVEL } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { CLEARINGS } from '../src/world/plan/streets.ts';
import { footprint } from '../src/world/street/kinds.ts';
import { PLANT_KINDS, PLANT_SIZE, TREE_KINDS } from '../src/world/vegetation/kinds.ts';
import type { PlantKind, PlantPlacement } from '../src/world/vegetation/kinds.ts';
import {
  beforeQuay,
  distanceToLot,
  distanceToQuay,
  doorAt,
  facadeHeight,
  frontInset,
  scatterChunk,
} from '../src/world/vegetation/scatter.ts';

const WALL = new Set<PlantKind>(['ivy', 'bougainvillea', 'trailing']);
const WATER = new Set<PlantKind>(['reed', 'lily']);
const isTree = (kind: PlantKind): boolean => TREE_KINDS.includes(kind);

let plan: CityPlan;
let chunks: PlantPlacement[][];
let all: PlantPlacement[];
let rooted: PlantPlacement[];
beforeAll(() => {
  plan = createPlan();
  chunks = [];
  for (let cz = 0; cz < CHUNK_COUNT; cz++) {
    for (let cx = 0; cx < CHUNK_COUNT; cx++) chunks.push(scatterChunk(plan, cx, cz));
  }
  all = chunks.flat();
  rooted = all.filter(({ kind }) => !WALL.has(kind));
});

describe('vegetation', () => {
  it('is the same on every run, in any order and for a fresh plan', () => {
    const fresh = createPlan();
    for (const [cx, cz] of [
      [13, 5],
      [6, 16],
      [9, 9],
      [0, 0],
    ] as const) {
      expect(scatterChunk(fresh, cx, cz)).toEqual(chunks[cz * CHUNK_COUNT + cx]);
    }
  });

  it('keeps every plant in the chunk that owns it', () => {
    const strangers = chunks.flatMap((plants, key) =>
      plants.filter(({ x, z }) => chunkIndex(z) * CHUNK_COUNT + chunkIndex(x) !== key),
    );
    expect(strangers).toEqual([]);
  });

  it('gives usable values', () => {
    const kinds = new Set<PlantKind>(PLANT_KINDS);
    const wrong = all.filter(
      ({ kind, x, y, z, yaw, scale, stretch, seed }) =>
        !kinds.has(kind) ||
        ![x, y, z, yaw].every(Number.isFinite) ||
        scale < 0.35 ||
        scale > 1.6 ||
        stretch < 0.4 ||
        stretch > 2.5 ||
        seed < 0 ||
        seed >= 1,
    );
    expect(wrong).toEqual([]);
  });

  it('keeps streets free', () => {
    const blocking = rooted.filter(({ x, z }) => plan.streetEdge.sample(x, z) < 0.25);
    expect(blocking).toEqual([]);
  });

  it('keeps water free, except for reeds and lilies', () => {
    const wet = rooted.filter(
      ({ kind, x, z }) => !WATER.has(kind) && plan.water.edge.sample(x, z) < 0.5,
    );
    expect(wet).toEqual([]);
    const lilies = all.filter(({ kind }) => kind === 'lily');
    expect(lilies.length).toBeGreaterThan(200);
    for (const { x, z } of lilies) expect(plan.water.edge.sample(x, z)).toBeLessThan(0);
  });

  it('stays out of the houses', () => {
    const houses = plan.lots.filter(({ floors }) => floors > 0);
    const inside = rooted.filter(({ x, z }) =>
      houses.some(
        (lot) =>
          Math.abs(lot.x - x) < 25 && Math.abs(lot.z - z) < 25 && distanceToLot(lot, x, z) < 0.2,
      ),
    );
    expect(inside).toEqual([]);
  });

  it('grows vines on walls and not above the roof', () => {
    const houses = plan.lots.filter(({ floors }) => floors > 0);
    const vines = all.filter(({ kind }) => kind === 'ivy' || kind === 'bougainvillea');
    expect(vines.length).toBeGreaterThan(2000);
    for (const vine of vines) {
      const wall = houses.find((lot) => Math.abs(distanceToLot(lot, vine.x, vine.z)) < 0.1);
      expect(wall).toBeDefined();
      const top = vine.y + PLANT_SIZE[vine.kind].height * vine.scale * vine.stretch;
      expect(top).toBeLessThan(wall!.y + facadeHeight(wall!.floors) + 0.6);
    }
  });

  it('keeps trees away from doors and windows', () => {
    const houses = plan.lots.filter(({ floors }) => floors > 0);
    const blocking = all.filter(
      ({ kind, x, z }) =>
        isTree(kind) &&
        houses.some(
          (lot) =>
            Math.abs(lot.x - x) < 25 && Math.abs(lot.z - z) < 25 && distanceToLot(lot, x, z) < 1.5,
        ),
    );
    expect(blocking).toEqual([]);
  });

  it('keeps front doors free and lets plants hang from the real edge of the roof', () => {
    const houses = plan.lots.filter(({ floors, roof }) => floors > 0 && roof !== 'tower');
    const blocked: string[] = [];
    const floating: string[] = [];
    for (const lot of houses) {
      const design = designBuilding(lot);
      const door = doorAt(design);
      expect(Math.abs(door)).toBeLessThan(lot.width / 2);
      const fx = Math.cos(lot.facing);
      const fz = Math.sin(lot.facing);
      const key = chunkIndex(lot.z) * CHUNK_COUNT + chunkIndex(lot.x);
      for (const { kind, x, y, z, yaw, scale } of chunks[key]!) {
        const dx = x - lot.x;
        const dz = z - lot.z;
        const out = dx * fx + dz * fz - lot.depth / 2;
        const side = dz * fx - dx * fz;
        if (out < -1.5 || out > 1.6 || Math.abs(side) > lot.width / 2) continue;
        if (Math.abs(Math.sin(yaw - lot.facing)) > 0.01 && WALL.has(kind)) continue;
        if (kind === 'trailing') {
          if (y < lot.y + facadeHeight(lot.floors) - 0.1 || out < -design.hd) continue;
          if (design.kind === 'waves') floating.push(design.kind);
          else if (Math.abs(out - 0.04 + frontInset(design, side)) > 0.01) floating.push('edge');
        } else if (WALL.has(kind) && out > 0 && out < 0.05) {
          if (Math.abs(side - door) < 2 * scale + 0.9) blocked.push(kind);
        } else if (out > 0.05 && Math.abs(side - door) < 0.95) blocked.push(kind);
      }
    }
    expect(floating).toEqual([]);
    expect(blocked).toEqual([]);
  });

  it('lets reeds stand at the water and not on the walls above it', () => {
    // On the dunes of the beach the same plant holds the sand.
    const reeds = all.filter(({ kind, z }) => kind === 'reed' && z < 890);
    expect(reeds.filter(({ y }) => y > WATER_LEVEL + 0.1)).toEqual([]);
    // Behind the walls lies paving, and they would grow through it.
    const wet = all.filter(({ kind }) => kind === 'reed' || kind === 'lily');
    expect(wet.filter(({ x, z }) => (beforeQuay(plan.quays, x, z) ?? 1) < 0.3)).toEqual([]);
  });

  it('keeps the paved strips along the water free', () => {
    const blocking = rooted.filter(
      ({ kind, x, z }) =>
        kind !== 'reed' &&
        kind !== 'lily' &&
        plan.water.edge.sample(x, z) < 6 &&
        distanceToQuay(plan.quays, x, z) < 0,
    );
    expect(blocking).toEqual([]);
  });

  it('leaves the way from the start to the first seed open', () => {
    const fx = -Math.sin(START.yaw);
    const fz = -Math.cos(START.yaw);
    const flowers = rooted.filter(
      ({ x, z }) => Math.hypot(x - START.x, z - START.z) < START.radius,
    );
    expect(flowers.length).toBeGreaterThan(100);
    const blocking = flowers.filter(({ x, z }) => {
      const ahead = (x - START.x) * fx + (z - START.z) * fz;
      const side = (z - START.z) * fx - (x - START.x) * fz;
      return ahead > 0 && ahead < 13 && Math.abs(side - ahead * 0.046) < 1;
    });
    expect(blocking).toEqual([]);
  });

  it('keeps furniture, hearts and lifts free of trees and shrubs', () => {
    const feet = createTowerLifts(plan).map(({ foot }) => foot);
    const places = [...createGoals(plan).hearts, ...feet];
    const trees = rooted.filter(({ kind }) => isTree(kind));
    const close = places.filter((p) =>
      trees.some(({ x, z }) => Math.abs(x - p.x) < 4 && Math.hypot(x - p.x, z - p.z) < 4),
    );
    expect(close).toEqual([]);
    const inside = plan.furniture.filter(({ kind, size, angle, x, z }) => {
      if (kind === 'paving') return false;
      const { hx, hz } = footprint(kind, size);
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      return rooted.some((plant) => {
        const dx = plant.x - x;
        const dz = plant.z - z;
        if (Math.abs(dx) > 12 || Math.abs(dz) > 12) return false;
        return Math.abs(dx * c + dz * s) < hx - 0.01 && Math.abs(dz * c - dx * s) < hz - 0.01;
      });
    });
    expect(inside.map(({ kind }) => kind)).toEqual([]);
  });

  it('leaves the middle of all other clearings open', () => {
    for (const { id, x, z, radius } of CLEARINGS) {
      if (id === 'start') continue;
      const middle = rooted.filter((p) => Math.hypot(p.x - x, p.z - z) < radius * 0.6);
      expect(middle).toEqual([]);
    }
  });

  it('does not hide the first view', () => {
    const eye = plan.height.sample(START.x, START.z) + 1.7;
    const hiding = all.filter(({ kind, x, y, z, scale }) => {
      const dx = x - START.x;
      const dz = z - START.z;
      const distance = Math.hypot(dx, dz);
      const forward = (-Math.sin(START.yaw) * dx - Math.cos(START.yaw) * dz) / distance;
      return (
        isTree(kind) &&
        distance < 120 &&
        forward > 0.8 &&
        y + PLANT_SIZE[kind].height * scale > eye + 1
      );
    });
    expect(hiding).toEqual([]);
  });

  it('plants enough of everything, but not more than can be drawn', () => {
    expect(all.length).toBeGreaterThan(150_000);
    expect(all.length).toBeLessThan(393_216);
    const rare = PLANT_KINDS.filter(
      (kind) => all.filter((plant) => plant.kind === kind).length < 200,
    );
    expect(rare).toEqual([]);
    const trees = all.filter(({ kind }) => isTree(kind));
    expect(
      trees.filter(({ x, z }) => Math.abs(x) < HALF && Math.abs(z) < HALF).length,
    ).toBeGreaterThan(8000);
    const bare = DISTRICTS.filter(
      ({ x, z }) => trees.filter((tree) => Math.hypot(tree.x - x, tree.z - z) < 200).length < 40,
    );
    expect(bare).toEqual([]);
  });

  it('can leave out what is too small to be seen from far away', () => {
    const far = scatterChunk(plan, 13, 5, true);
    const full = chunks[5 * CHUNK_COUNT + 13]!;
    expect(far.length).toBeLessThan(full.length / 2);
    expect(full).toEqual(expect.arrayContaining(far));
  });
});
