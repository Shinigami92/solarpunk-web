import { beforeAll, describe, expect, it } from 'vitest';
import { createGoals, type Goals } from '../src/gameplay/goals.ts';
import { createTowerLifts } from '../src/gameplay/towers.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { buildTracks, sampleTrack } from '../src/world/life/tram.ts';
import type { Lot } from '../src/world/plan/buildings.ts';
import { DISTRICTS, SITES, START } from '../src/world/plan/layout.ts';
import { beforePaths } from '../src/world/plan/paths.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { SpatialHash } from '../src/world/plan/raster.ts';
import { LIGHT_KIND, SITE_KINDS } from '../src/world/sites/index.ts';
import {
  buildFurniture,
  furnitureVolumes,
  planFurniture,
  type Furniture,
} from '../src/world/street/furniture.ts';
import { footprint, KINDS, ROUND } from '../src/world/street/kinds.ts';
import { SURFACES, SurfaceBuilder, type SurfaceMesh } from '../src/world/surface.ts';

const LODS = [0, 1, 2, 3] as const;
type Lod = (typeof LODS)[number];

/** Centrepieces of squares may have more triangles. */
const GREAT: ReadonlySet<string> = new Set([
  'solartree',
  'basin',
  'amphitheatre',
  'pavilion',
  'orrery',
]);
/** Kinds that would leave a visible gap in the skyline of a square. */
const FAR: ReadonlySet<string> = new Set([
  'floor',
  'solartree',
  'pavilion',
  'orrery',
  'canopy',
  'greenhouse',
]);

/** Tram stops are as long as a tram and have their own test in `ride.test.ts`. */
const SITES_ONLY: ReadonlySet<string> = new Set([...SITE_KINDS, LIGHT_KIND, 'plot', 'station']);

let plan: CityPlan;
let goals: Goals;
/** Everything except for the terraces of the puzzles and tram stops, which have their own tests. */
let all: Furniture[];
/** The same without the paving on the ground and the garlands above the street. */
let items: Furniture[];
let near: SpatialHash<Furniture>;

beforeAll(() => {
  plan = createPlan();
  goals = createGoals(plan);
  all = plan.furniture.filter(({ kind }) => !SITES_ONLY.has(kind));
  items = all.filter(({ kind }) => kind !== 'floor' && kind !== 'garland');
  near = new SpatialHash<Furniture>(16);
  for (const item of items) near.add(item.x, item.z, item);
});

const draw = (item: Furniture, lod: Lod, real = false): SurfaceMesh => {
  const out = new SurfaceBuilder();
  if (real) out.plants = [];
  buildFurniture(out, item, lod);
  return out.build();
};

/** Distance from a point to the foot of an object. */
function gap(item: Furniture, x: number, z: number): number {
  const { hx, hz } = footprint(item.kind, item.size);
  const dx = x - item.x;
  const dz = z - item.z;
  if (ROUND.has(item.kind)) return Math.max(0, Math.hypot(dx, dz) - hx);
  const c = Math.cos(item.angle);
  const s = Math.sin(item.angle);
  return Math.hypot(
    Math.max(0, Math.abs(dx * c + dz * s) - hx),
    Math.max(0, Math.abs(dz * c - dx * s) - hz),
  );
}

/** Distance from a point to the closest object, up to 12 m. */
function closest(x: number, z: number): number {
  let best = 12;
  near.some(x, z, 24, (item) => {
    best = Math.min(best, gap(item, x, z));
    return false;
  });
  return best;
}

/** Points on the outline of an object and inside of it. */
function samples(item: Furniture): [number, number][] {
  const { hx, hz } = footprint(item.kind, item.size);
  const c = Math.cos(item.angle);
  const s = Math.sin(item.angle);
  const result: [number, number][] = [];
  for (let i = -4; i <= 4; i++) {
    for (let j = -4; j <= 4; j++) {
      const a = (i / 4) * hx;
      const b = (j / 4) * hz;
      if (ROUND.has(item.kind) && Math.hypot(a, b) > hx) continue;
      result.push([item.x + a * c - b * s, item.z + a * s + b * c]);
    }
  }
  return result;
}

const variety = (): Furniture[] => {
  const seen = new Map<string, number>();
  return all.filter(({ kind }) => {
    const count = seen.get(kind) ?? 0;
    seen.set(kind, count + 1);
    return count < 12;
  });
};

describe('places', () => {
  it('fills the city with every kind of furniture', () => {
    expect(all.length).toBeGreaterThan(900);
    // Small things of the neighbours, such as book shelves and bird baths, are part of it.
    expect(all.length).toBeLessThanOrEqual(4600);
    expect(new Set(plan.furniture.map(({ kind }) => kind))).toEqual(new Set(Object.keys(KINDS)));
  });

  it('gives each square its own composition with paving and a tram stop', () => {
    const themes = DISTRICTS.map(({ x, z, square }) => {
      const here = plan.furniture.filter((item) => Math.hypot(item.x - x, item.z - z) < square);
      const kinds = here.map(({ kind }) => kind);
      expect(here.length).toBeGreaterThan(12);
      expect(kinds.filter((kind) => kind === 'floor')).toHaveLength(1);
      const stop = here.find(({ kind }) => kind === 'canopy')!;
      expect(stop).toBeDefined();
      expect(Math.hypot(stop.x - x - square * 0.6, stop.z - z - 4)).toBeLessThan(12.5);
      return ['amphitheatre', 'pavilion', 'orrery', 'basin', 'stall', 'solartree'].map(
        (kind) => kinds.filter((other) => other === kind).length,
      );
    });
    expect(new Set(themes.map(String)).size).toBe(DISTRICTS.length);
    const market = DISTRICTS.find(({ id }) => id === 'market')!;
    const stalls = items.filter(
      ({ kind, x, z }) =>
        kind === 'stall' && Math.hypot(x - market.x, z - market.z) < market.square,
    );
    expect(stalls.length).toBeGreaterThan(11);
  });

  it('fills the large market square and leaves ways through it', () => {
    const { x, z, square } = DISTRICTS.find(({ id }) => id === 'market')!;
    const here = items.filter((item) => Math.hypot(item.x - x, item.z - z) < square);
    const count = (kind: string): number => here.filter((item) => item.kind === kind).length;
    expect(count('stall')).toBeGreaterThan(24);
    expect(count('cafe')).toBeGreaterThan(10);

    // Spreads over half metres that are free for a person, from one side of the square.
    const solid = here.filter((item) => furnitureVolumes(item).length > 0);
    const side = Math.ceil(square) * 4 + 1;
    const free = Array.from({ length: side * side }, (_, i) => {
      const a = x + ((i % side) - (side - 1) / 2) / 2;
      const b = z + (Math.floor(i / side) - (side - 1) / 2) / 2;
      return Math.hypot(a - x, b - z) < square && solid.every((item) => gap(item, a, b) > 0.45);
    });
    const start = free.indexOf(true);
    const reached = new Set([start]);
    for (const i of reached)
      for (const next of [i - 1, i + 1, i - side, i + side]) if (free[next]) reached.add(next);
    // Only gaps between and behind the stalls may stay out of reach.
    expect(reached.size / free.filter(Boolean).length).toBeGreaterThan(0.97);
  });

  it('leaves hearts, seeds and climbing plants accessible', () => {
    for (const { x, z } of goals.hearts) expect(closest(x, z)).toBeGreaterThanOrEqual(2.5);
    const low = goals.seeds.filter(({ place }) => place === 'street' || place === 'hidden');
    for (const { x, z } of low) expect(closest(x, z)).toBeGreaterThan(0.8);
    for (const { x, z, facing } of goals.trellises) {
      expect(closest(x + Math.cos(facing) * 0.4, z + Math.sin(facing) * 0.4)).toBeGreaterThan(0.25);
    }
  });

  it('leaves controls and the start free', () => {
    for (const { x, z, square } of DISTRICTS) {
      expect(closest(x + square * 0.6, z + 4)).toBeGreaterThanOrEqual(3);
    }
    for (const { foot } of createTowerLifts(plan)) {
      expect(closest(foot.x, foot.z)).toBeGreaterThanOrEqual(2.5);
    }
    // All puzzles stand inside of their site.
    for (const item of items) {
      for (const { x, z, radius } of SITES) expect(gap(item, x, z)).toBeGreaterThan(radius);
      expect(gap(item, START.x, START.z)).toBeGreaterThan(START.radius);
    }
  });

  it('leaves doors and lamps free and stays out of all lots', () => {
    const lots = new SpatialHash<Lot>(32);
    for (const lot of plan.lots) lots.add(lot.x, lot.z, lot);
    for (const lot of plan.lots.filter(({ floors }) => floors > 0)) {
      const x = lot.x + (Math.cos(lot.facing) * lot.depth) / 2;
      const z = lot.z + (Math.sin(lot.facing) * lot.depth) / 2;
      expect(closest(x, z)).toBeGreaterThanOrEqual(3);
    }
    for (const { x, z } of plan.lamps) expect(closest(x, z)).toBeGreaterThan(0.3);
    for (const item of items) {
      for (const [x, z] of samples(item)) {
        const inside = lots.some(x, z, 28, (lot) => {
          const c = Math.cos(lot.facing);
          const s = Math.sin(lot.facing);
          const dx = x - lot.x;
          const dz = z - lot.z;
          return (
            Math.abs(dx * c + dz * s) < lot.depth / 2 && Math.abs(dz * c - dx * s) < lot.width / 2
          );
        });
        expect(inside).toBe(false);
      }
    }
  });

  it('keeps the middle of every street, bridges and rails free', () => {
    const blocked: string[] = [];
    const half = { avenue: 3, promenade: 1.75, street: 1.75, lane: 4.2 * 0.2 };
    for (const { line, kind, bridge, width } of plan.streets) {
      for (let i = 1; i < line.x.length; i++) {
        const carried = bridge[i - 1] || bridge[i];
        for (let t = 0; t < 1; t += 0.25) {
          const x = line.x[i - 1]! + (line.x[i]! - line.x[i - 1]!) * t;
          const z = line.z[i - 1]! + (line.z[i]! - line.z[i - 1]!) * t;
          const free = closest(x, z);
          if (free < half[kind]) blocked.push(`${kind} at ${x}, ${z} has only ${free} m`);
          if (carried && free < width / 2) blocked.push(`bridge at ${x}, ${z} has ${free} m`);
        }
      }
    }
    const pose = { x: 0, y: 0, z: 0, dx: 1, dz: 0 };
    for (const track of buildTracks(plan)) {
      for (const direction of [1, -1]) {
        for (let at = 0; at < track.length; at += 1) {
          sampleTrack(track, at, direction, pose);
          const free = closest(pose.x, pose.z);
          if (free < 1.5) blocked.push(`rails at ${pose.x}, ${pose.z} have only ${free} m`);
        }
      }
    }
    expect(blocked).toEqual([]);
  });

  it('stands on dry ground, also on slopes', () => {
    for (const item of items) {
      const ground = samples(item).map(([x, z]) => {
        expect(plan.water.edge.sample(x, z)).toBeGreaterThan(0.3);
        return plan.height.sample(x, z);
      });
      const low = Math.min(...ground);
      const high = Math.max(...ground);
      expect(item.y).toBeGreaterThanOrEqual(high - 0.06);
      expect(item.y).toBeLessThanOrEqual(high + 0.06);
      expect(high - low).toBeLessThan(footprint(item.kind, item.size).rise + 0.05);
    }
  });

  it('never puts two objects into each other', () => {
    const mixed: string[] = [];
    for (const item of items) {
      const own = samples(item);
      near.some(item.x, item.z, 24, (other) => {
        if (other === item) return false;
        if (own.some(([x, z]) => gap(other, x, z) === 0)) {
          mixed.push(`${item.kind} in ${other.kind} at ${item.x}, ${item.z}`);
        }
        return false;
      });
    }
    expect(mixed).toEqual([]);
  });

  it('is the same on every run and fast', () => {
    const LIMIT = 600;
    // Other programs may slow down single runs. The limit leaves room for the slow computers that
    // deploy the page. A fast one needs about 60 ms.
    let fastest = Infinity;
    for (let i = 0; i < 40 && fastest >= LIMIT; i++) {
      const start = performance.now();
      planFurniture(plan);
      fastest = Math.min(fastest, performance.now() - start);
    }
    // The footpaths came later and changed the ground beside some of it.
    const again = planFurniture({ ...plan, ...beforePaths(plan) });
    const inland = plan.furniture.slice(0, again.length);
    expect(again).toEqual(inland);
    expect(fastest).toBeLessThan(LIMIT);
    // The plan travels to the worker as a message.
    expect(structuredClone(plan.furniture)).toEqual(plan.furniture);
  });
});

describe('shapes', () => {
  it('has only finite numbers, unit normals and known surfaces', () => {
    for (const item of variety()) {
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
        const known = mesh.surface.every((id, i) => i % 4 > 0 || SURFACES[id] !== undefined);
        expect(known).toBe(true);
      }
    }
  });

  it('keeps to its number of triangles', () => {
    const wrong = variety().flatMap((item) => {
      const great = GREAT.has(item.kind);
      // In the game real plants replace the modelled ones up close.
      const mesh = draw(item, 0, true);
      // Fine parts are drawn within 45 m only, so they have a budget of their own.
      const fine = mesh.fine?.reduce((sum, mark) => sum + mark, 0) ?? 0;
      const coarse = mesh.index.length / 3 - fine;
      const [medium, small, last] = ([1, 2, 3] as const).map(
        (lod) => draw(item, lod).index.length / 3,
      );
      const good =
        coarse + fine > 100 &&
        coarse <= (great ? 9000 : 2900) &&
        fine <= 15_000 &&
        medium! <= (great ? 2160 : 600) &&
        small! < 60 &&
        last! < 40 &&
        last! > 0 === FAR.has(item.kind);
      return good ? [] : [[item.kind, coarse, fine, medium, small, last].join(' ')];
    });
    expect(wrong).toEqual([]);
  });

  it('turns its triangles to the outside', () => {
    const wrong = variety().filter((item) => {
      const { position: p, normal: n, index } = draw(item, 0);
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
      return inside / (index.length / 3) > 0.02;
    });
    expect(wrong.map(({ kind }) => kind)).toEqual([]);
  });

  it('stays within its foot up to the height of a person', () => {
    const wide = variety().flatMap((item) => {
      if (item.kind === 'floor') return [];
      const { position } = draw(item, 0, true);
      let most = 0;
      for (let i = 0; i < position.length; i += 3) {
        const up = position[i + 1]! - item.y;
        if (up < 0.05 || up > 1.9) continue;
        most = Math.max(most, gap(item, position[i]!, position[i + 2]!));
      }
      return most < 0.3 ? [] : [`${item.kind} by ${most}`];
    });
    expect(wide).toEqual([]);
  });

  it('is the same on every run', () => {
    for (const item of variety().slice(0, 40)) {
      expect(draw(item, 0)).toEqual(draw(item, 0));
      expect(furnitureVolumes(item)).toEqual(furnitureVolumes(item));
    }
  });
});

describe('volumes', () => {
  const LOW: ReadonlySet<string> = new Set(['bench', 'ringbench', 'basin', 'amphitheatre', 'deck']);
  const NONE: ReadonlySet<string> = new Set([
    'floor',
    'garland',
    'spinner',
    'post',
    'fountain',
    'drawing',
  ]);

  it('stops the player at everything that is large', () => {
    for (const item of variety()) {
      const volumes = furnitureVolumes(item);
      expect([item.kind, volumes.length > 0]).toEqual([item.kind, !NONE.has(item.kind)]);
      for (const { x, z, width, depth, bottom, top } of volumes) {
        expect([x, z, bottom, top].every(Number.isFinite)).toBe(true);
        expect(Math.min(width, depth, top - bottom)).toBeGreaterThan(0.05);
        expect(gap(item, x, z)).toBeLessThan(0.05);
      }
    }
  });

  it('lets the player step onto low and flat things', () => {
    for (const item of variety().filter(({ kind }) => LOW.has(kind))) {
      const steps = furnitureVolumes(item)
        .filter(({ walkable }) => walkable)
        .map(({ top }) => top - item.y);
      expect(steps.length).toBeGreaterThan(0);
      expect(Math.min(...steps)).toBeLessThanOrEqual(0.46);
    }
  });

  it('works for a walking player', async () => {
    const physics = await Physics.create(plan);
    const player = new Player(physics);
    const still = { moveX: 0, sprint: false, jumpHeld: false, jump: false };
    const intent = {
      ...still,
      moveZ: 1,
      interact: false,
      bicycle: false,
      sense: false,
      hint: false,
    };
    /** Walks towards the middle for two seconds and returns the distance that remains. */
    const walk = (item: Furniture): number => {
      const c = Math.cos(item.angle);
      const s = Math.sin(item.angle);
      const from = footprint(item.kind, item.size).hx + 1.2;
      const x = item.x + c * from;
      const z = item.z + s * from;
      player.teleport(x, plan.height.sample(x, z) + 0.05, z);
      for (let i = 0; i < 120; i++) player.step(1 / 60, intent, Math.atan2(c, s), 0);
      return (player.position.x - item.x) * c + (player.position.z - item.z) * s;
    };
    for (const kind of ['stall', 'locker', 'greenhouse', 'beehives', 'cafe']) {
      const item = items.find((other) => other.kind === kind)!;
      expect(walk(item)).toBeGreaterThan(0.4);
    }
    // Thin things don't take the place of a sun drop, but their pole stops the player.
    const spinner = items.find(({ kind }) => kind === 'spinner')!;
    expect(furnitureVolumes(spinner)).toEqual([]);
    expect(walk(spinner)).toBeGreaterThan(0.3);
    physics.dispose();
  });
});

describe('fine parts', () => {
  const size = (item: Furniture, fine: boolean): number[] => {
    const { position, index, fine: marks } = draw(item, 0, true);
    const low = [Infinity, Infinity, Infinity];
    const high = [-Infinity, -Infinity, -Infinity];
    index.forEach((vertex, i) => {
      if (!fine && marks?.[Math.floor(i / 3)]) return;
      for (let k = 0; k < 3; k++) {
        low[k] = Math.min(low[k]!, position[vertex * 3 + k]!);
        high[k] = Math.max(high[k]!, position[vertex * 3 + k]!);
      }
    });
    return high.map((value, k) => value - low[k]!);
  };

  it('leave the outline of an object as it is when they disappear', () => {
    const wrong = variety().flatMap((item) => {
      // Chalk on the ground and tools beside a crate only matter to people who stand there.
      if (item.kind === 'drawing' || item.kind === 'crates') return [];
      const far = size(item, false);
      const lost = Math.max(...size(item, true).map((wide, k) => wide - far[k]!));
      return lost > 0.3 ? [`${item.kind} loses ${lost.toFixed(2)} m`] : [];
    });
    expect([...new Set(wrong)]).toEqual([]);
  });
});

describe('garlands', () => {
  it('hang from house to house, high above the street', () => {
    const garlands = plan.furniture.filter(({ kind }) => kind === 'garland');
    expect(garlands.length).toBeGreaterThan(200);
    const houses = new SpatialHash<Lot>(32);
    for (const lot of plan.lots) if (lot.floors > 1) houses.add(lot.x, lot.z, lot);
    const loose: string[] = [];
    for (const item of garlands) {
      const ends = [item.size!, -item.inner!].map((t) => [
        item.x + Math.cos(item.angle) * t,
        item.z + Math.sin(item.angle) * t,
      ]);
      for (const [x, z] of ends) {
        const held = houses.some(x!, z!, 30, (lot) => {
          const c = Math.cos(lot.facing);
          const s = Math.sin(lot.facing);
          const a = Math.abs((x! - lot.x) * c + (z! - lot.z) * s) - lot.depth / 2;
          const b = Math.abs((z! - lot.z) * c - (x! - lot.x) * s) - lot.width / 2;
          return a < 0.3 && b < 0.3;
        });
        if (!held) loose.push(`${x}, ${z}`);
      }
      const mesh = draw(item, 0);
      let low = Infinity;
      for (let i = 1; i < mesh.position.length; i += 3) low = Math.min(low, mesh.position[i]!);
      expect(low - item.y).toBeGreaterThan(3.2);
      expect(furnitureVolumes(item)).toEqual([]);
    }
    expect(loose).toEqual([]);
  });
});
