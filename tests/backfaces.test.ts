import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Director } from '../src/gameplay/director.ts';
import { createGoals } from '../src/gameplay/goals.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { GoalView } from '../src/rendering/goal-view.ts';
import { buildBicycle, CITY_BIKE, LOADS, OWN_BIKE } from '../src/rendering/life/bicycle.ts';
import { buildCanoe, buildFerry, FREIGHTS } from '../src/rendering/life/boat-model.ts';
import { PART } from '../src/rendering/life/tram-kit.ts';
import { buildDetailed } from '../src/rendering/life/tram-model.ts';
import { buildSection } from '../src/rendering/life/tram.ts';
import type { WeaveMesh } from '../src/rendering/life/weave.ts';
import { deskGeometry, wagonGeometry, wheelGeometry } from '../src/rendering/wagons.ts';
import { crossingVolumes, halfAt, isleHalf, wayAt } from '../src/world/crossings/shape.ts';
import { buildCrossing } from '../src/world/crossings/index.ts';
import { CABIN, isFree } from '../src/world/life/cabin.ts';
import { EDGE, FOOT, HIGH, onPort, PORT, portSolids, TERRACE } from '../src/world/life/skyport.ts';
import { buildPort } from '../src/world/life/skyport-model.ts';
import { SECTION } from '../src/world/life/tram.ts';
import { toCity, toCrossing, type Crossing } from '../src/world/plan/crossings.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { Random } from '../src/world/random.ts';
import { LIGHT_KIND, SITE_KINDS } from '../src/world/sites/index.ts';
import { buildFurniture, furnitureVolumes, type Furniture } from '../src/world/street/furniture.ts';
import { SurfaceBuilder, type SurfaceMesh } from '../src/world/surface.ts';
import type { Volume } from '../src/world/towers/volumes.ts';
import { floors, look, pieces, Soup, type Looks, type Vec } from './soup.ts';

/** Share of the looks that may meet a back, such as the end of a thin tube. */
const FEW = 0.005;
const EYES = 1.68;
const TAU = Math.PI * 2;
const rng = new Random(91);
const random = (): number => rng.next();
const plan = createPlan();
const ground = (x: number, z: number): number => plan.height.sample(x, z);

/** As in the game, where real plants grow in the beds. */
function draw(paint: (out: SurfaceBuilder) => void): SurfaceMesh {
  const out = new SurfaceBuilder();
  out.plants = [];
  paint(out);
  return out.build();
}

const furniture = (item: Furniture): SurfaceMesh => draw((out) => buildFurniture(out, item, 0));

/** Somebody who stands on the ground or on a thing around a place. */
const standing =
  (x: number, z: number, reach: number, volumes: readonly Volume[]) => (): Vec | undefined => {
    const a = random() * TAU;
    const r = reach * random() ** 0.7;
    const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
    const all = floors(volumes, ground, px, pz);
    const floor = all[Math.floor(random() * all.length)];
    // Some are small or sit.
    return floor === undefined ? undefined : [px, floor + (random() < 0.8 ? EYES : 0.9), pz];
  };

/** Somebody around a vehicle that stands at 0. `x` and `z` are the half sizes of the vehicle. */
const passing =
  (far: number, low: number, high: number, x = 0, z = 0) =>
  (): Vec => {
    const a = random() * TAU;
    const r = far * random() ** 1.6 + 0.3;
    return [Math.cos(a) * (r + x), low + (high - low) * random(), Math.sin(a) * (r + z)];
  };

/** Names of models with holes or flickering faces. */
function faults(name: string, soup: Soup, looks: Partial<Looks> & Pick<Looks, 'eye'>): string[] {
  const { hits, backs, flicker } = look(soup, { random, rays: 2000, ...looks });
  const list = flicker.map((pair) => `${name}: ${pair} lie in one plane`);
  if (hits < 1000) list.push(`${name}: only ${hits} looks`);
  if (backs > hits * FEW) list.push(`${name}: ${backs} of ${hits} looks meet a back`);
  return list;
}

/** Everything has to hold on to something. The number of triangles helps to find a loose part. */
const loose = (name: string, soup: Soup): string[] =>
  pieces(soup)
    .slice(1)
    .map((part) => `${name}: ${part.length} triangles at ${soup.corner(part[0]!, 0).join()} float`);

/** Kind of the material and its colour. Leaves may lie in each other. */
const paintOf =
  ({ extra: { look: kind, kind: code, tint } }: WeaveMesh) =>
  (v: number): string => {
    const { data, size } = (kind ?? code)!;
    if (kind && data[v * size] === PART.garden) return 'garden';
    const color = tint?.data.subarray(v * tint.size, v * tint.size + 3) ?? [];
    return `${data[v * size]} ${[...color].map((n) => n.toFixed(2)).join()}`;
  };

describe('street furniture', () => {
  it('shows no holes where only the back of a surface would be seen', () => {
    const kinds = new Map<string, Furniture[]>();
    for (const item of plan.furniture) {
      const list = kinds.get(item.kind) ?? [];
      if (list.length < 2) list.push(item);
      kinds.set(item.kind, list);
    }
    const open: string[] = [];
    for (const [kind, items] of kinds) {
      if (kind.endsWith('site')) continue;
      for (const item of items) {
        const mesh = furniture(item);
        const soup = new Soup().city(mesh).build();
        const reach = Math.max(
          ...mesh.position.filter((_, i) => i % 3 === 0).map((x) => Math.abs(x - item.x)),
        );
        const eye = standing(item.x, item.z, reach + 8, furnitureVolumes(item));
        const { hits, backs } = look(soup, { random, rays: 500, ground, eye });
        if (backs > hits * 0.012) open.push(`${kind}: ${backs} of ${hits}`);
      }
    }
    expect(open).toEqual([]);
  });
});

/** Somebody on a crossing, on a bank or in the water below. */
function besideWater(c: Crossing, volumes: readonly Volume[]): Vec | undefined {
  if (random() < 0.35) {
    if (c.kind === 'pads') {
      const pad = c.pads[Math.floor(random() * c.pads.length)]!;
      const [x, z] = toCity(c, pad.x + (random() - 0.5) * pad.r, pad.z + (random() - 0.5) * pad.r);
      return [x, pad.y + EYES, z];
    }
    const along = c.start + (c.end - c.start) * random();
    const [x, z] = toCity(c, along, (random() * 2 - 1) * (halfAt(c, along) - 0.35));
    const floor = wayAt(c, along);
    const free = floors(
      volumes.filter(({ walkable }) => !walkable),
      () => floor,
      x,
      z,
    );
    return free.length > 0 ? [x, floor + EYES, z] : undefined;
  }
  const a = random() * TAU;
  const r = (c.end - c.start) / 2 + 20 * random();
  const [x, z] = [c.x + Math.cos(a) * r * random(), c.z + Math.sin(a) * r * random()];
  const [along, side] = toCrossing(c, x, z);
  const low = ground(x, z);
  const below = Math.abs(along) < c.end + 0.3 && Math.abs(side) < halfAt(c, along) + 0.7;
  if (low > -0.4)
    return below || floors(volumes, ground, x, z)[0] !== low ? undefined : [x, low + EYES, z];
  if (below && (c.kind === 'pads' || Math.abs(along) > c.face - 0.7)) return undefined;
  if (c.kind === 'isle' && Math.abs(along) < isleHalf(side) + 0.45) return undefined;
  if (volumes.some((v) => Math.hypot(v.x - x, v.z - z) < Math.hypot(v.width, v.depth) / 2))
    return undefined;
  return [x, random() < 0.7 ? 0.15 : Math.max(low + 0.3, -random() * 1.4), z];
}

describe('crossings and stations', () => {
  it('are closed on all sides, and all their parts hold together', () => {
    const wrong: string[] = [];
    for (const c of plan.crossings) {
      const name = `${c.kind} at ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`;
      const soup = new Soup().city(draw((out) => buildCrossing(out, c, 0))).build();
      const volumes = crossingVolumes(c);
      wrong.push(...faults(name, soup, { ground, eye: () => besideWater(c, volumes) }));
      // Pads stand in the water one by one.
      if (c.kind !== 'pads') wrong.push(...loose(name, soup));
    }
    for (const item of plan.furniture.filter(({ kind }) => kind === 'station').slice(0, 2)) {
      const soup = new Soup().city(furniture(item)).build();
      const eye = standing(item.x, item.z, 24, furnitureVolumes(item));
      wrong.push(...faults('station', soup, { ground, eye }), ...loose('station', soup));
    }
    expect(wrong).toEqual([]);
  });
});

describe('vehicles', () => {
  it('trams have no holes, from the street, from a balcony and from a seat', () => {
    const ends = buildDetailed(0);
    const middle = buildDetailed(1);
    const near = new Soup();
    const far = new Soup();
    for (const [i, turned] of [false, false, true].entries()) {
      const move = ([x, y, z]: Vec): Vec =>
        turned ? [-x, y, -z - i * SECTION] : [x, y, z - i * SECTION];
      const { shell, parts } = i === 1 ? middle : ends;
      for (const mesh of [shell, parts]) near.add(mesh, { move, paint: paintOf(mesh) });
      const section = buildSection(i !== 1);
      far.add(section, { move, paint: paintOf(section) });
    }
    const street = (): Vec => {
      const away = random() ** 1.6 * 24;
      const side = random() < 0.5 ? -1 : 1;
      return [side * (1.5 + away), EYES, (random() - 0.5) * (30 + away) - SECTION];
    };
    const above = (): Vec => [
      (random() - 0.5) * 24,
      3.6 + random() * 9,
      (random() - 0.5) * 44 - SECTION,
    ];
    const inside = (): Vec | undefined => {
      const i = Math.floor(random() * 2);
      const [x, z] = [(random() * 2 - 1) * CABIN.half, (random() - 0.5) * SECTION];
      return isFree(i, x, z, 0) ? [x, CABIN.floor + EYES, z - i * SECTION] : undefined;
    };
    near.build();
    far.build();
    const floor = (): number => 0;
    expect([
      ...faults('tram from the street', near, { ground: floor, eye: street }),
      ...faults('tram from above', near, { ground: floor, eye: above }),
      ...faults('tram from inside', near, { eye: inside }),
      ...faults('tram far away', far, {
        ground: floor,
        eye: passing(40, 1.7, 1.7, 3, 25),
        far: 60,
      }),
      ...loose('tram', new Soup().add(ends.shell).add(ends.parts).build()),
    ]).toEqual([]);
  });

  it('boats and bicycles have no holes, whatever they carry', () => {
    const wrong: string[] = [];
    const add = (
      name: string,
      mesh: WeaveMesh,
      load: (code: number) => boolean,
      looks: Partial<Looks> & Pick<Looks, 'eye'>,
    ): void => {
      const { data } = mesh.extra.tint!;
      const only = (v: number): boolean => load(data[v * 4 + 3]!);
      const soup = new Soup().add(mesh, { only, paint: paintOf(mesh) }).build();
      wrong.push(...faults(name, soup, looks));
    };
    for (const [name, build, x, z] of [
      ['canoe', buildCanoe, 0.6, 3],
      ['ferry', buildFerry, 1.4, 4.6],
    ] as const) {
      const near = build(true);
      const eye = (): Vec => {
        const [ex, , ez] = passing(16, 0, 1, x, z)();
        // From the water, from a bank or from a bridge
        return [ex, random() < 0.35 ? 0.15 : 1.2 + random() * 5, ez];
      };
      const water = (): number => 0.02;
      for (let load = 1; load <= FREIGHTS; load++)
        add(
          `${name} with load ${load}`,
          near,
          (code) => code > -0.5 || Math.abs(code + load) < 0.5,
          { ground: water, eye },
        );
      const wide = passing(30, 1.5, 6, 20, 20);
      add(`${name} far away`, build(false), () => true, { ground: water, eye: wide, far: 60 });
      wrong.push(...loose(name, new Soup().add(near).build()));
    }
    const street = (): number => 0;
    const bicycle = buildBicycle(CITY_BIKE, true);
    for (let load = 1; load <= LOADS; load++)
      add(
        `bicycle with load ${load}`,
        bicycle,
        (code) => [0, load].includes(Math.floor((code + 0.5) / 10)),
        { ground: street, eye: passing(10, 0.9, 1.7) },
      );
    wrong.push(...loose('bicycle', new Soup().add(bicycle).build()));
    const all = (): boolean => true;
    add('bicycle far away', buildBicycle(CITY_BIKE, false), all, {
      ground: street,
      eye: passing(30, 1.7, 2, 12, 12),
      far: 60,
    });
    add('bicycle of the player', buildBicycle(OWN_BIKE, true), all, {
      ground: street,
      eye: () => [(random() - 0.5) * 0.1, 1.72, -0.65 - random() * 0.1],
    });
    expect(wrong).toEqual([]);
  });

  it('the little train has no holes', () => {
    const wrong: string[] = [];
    const add = (
      name: string,
      { attributes, index }: ReturnType<typeof wheelGeometry>,
      looks: Pick<Looks, 'eye' | 'far'>,
      whole = false,
    ): void => {
      const tint = attributes.tint!;
      const soup = new Soup()
        .add(
          { position: attributes.position!.array, index: index!.array },
          { paint: (v) => [0, 1, 2].map((k) => tint.getComponent(v, k).toFixed(2)).join() },
        )
        .build();
      wrong.push(...faults(name, soup, { ground: () => -0.2, ...looks }));
      if (whole) wrong.push(...loose(name, soup));
    };
    for (let which = 0; which < 5; which++) {
      const near = passing(14, 1, 1.7, 0.8, 1.4);
      add(`wagon ${which}`, wagonGeometry(which, true, 3.6), { eye: near }, true);
      const wide = passing(30, 1, 6, 20, 20);
      add(`wagon ${which} far away`, wagonGeometry(which, false, 3.6), { eye: wide, far: 60 });
    }
    add('wheel', wheelGeometry(), { eye: passing(6, 0.5, 1.7) }, true);
    add('desk', deskGeometry(), { eye: passing(8, 0.6, 1.7) });
    expect(wrong).toEqual([]);
  });
});

describe('sites, lifts and stone flowers', () => {
  let view: GoalView;
  let director: Director;

  beforeAll(async () => {
    const goals = createGoals(plan);
    director = new Director(plan, goals, new Player(await Physics.create(plan)), undefined, {});
    view = new GoalView(director);
  });

  const around = (x: number, z: number, reach: number): Soup => {
    view.update(0.1, x, z);
    return new Soup().scene(view.group, x, z, reach);
  };

  it('show no holes to players in front of the machines', () => {
    const wrong: string[] = [];
    const kinds = [...SITE_KINDS, LIGHT_KIND];
    for (const kind of kinds) {
      const item = plan.furniture.find((other) => other.kind === kind)!;
      const size = item.size!;
      const soup = around(item.x, item.z, size).city(furniture(item)).build();
      const eye = standing(item.x, item.z, size + 12, furnitureVolumes(item));
      const free = (): Vec | undefined => {
        const at = eye();
        const inside = view.shunting.bodies.some(
          ({ x, z, length }) => at && Math.hypot(at[0] - x, at[2] - z) < length / 2 + 0.3,
        );
        return inside ? undefined : at;
      };
      wrong.push(...faults(kind, soup, { ground, eye: free }));
    }
    expect(wrong).toEqual([]);
  });

  it('lifts and stone flowers have no holes', () => {
    const flower = director.goals.hearts[3]!;
    const { foot } = director.towers[0]!;
    const near = (x: number, y: number, z: number, from: number) => (): Vec => {
      const a = random() * TAU;
      const r = from + 12 * random() ** 2;
      return [x + Math.cos(a) * r, y + 1.3 + random() * 1.4, z + Math.sin(a) * r];
    };
    const wrong = faults('stone flower', around(flower.x, flower.z, 3).build(), {
      eye: near(flower.x, flower.y, flower.z, 1.4),
    });
    // The lifts run as soon as the city has power.
    vi.spyOn(director, 'liftRuns').mockReturnValue(true);
    wrong.push(
      ...faults('lift that waits', around(foot.x, foot.z, 2.5).build(), {
        eye: near(foot.x, foot.y, foot.z, 1.5),
      }),
    );
    expect(wrong).toEqual([]);
  });

  it('nothing at the sky port shows its back, from below and on its deck', () => {
    const low = ground(PORT.x, PORT.z);
    const soup = new Soup().city(buildPort(low, 0).mesh).build();
    const solids = portSolids();
    const eye = (): Vec | undefined => {
      const above = random() < 0.6;
      const a = random() * TAU;
      const r = (above ? EDGE - 0.6 : 40) * Math.sqrt(random());
      const [px, pz] = [Math.cos(a) * r, Math.sin(a) * r];
      const floor = above ? HIGH : r < TERRACE ? FOOT : 0;
      const free = solids.every((solid) => {
        if (solid.kind === 'hull') return above || r > TERRACE + 1.5 || r < TERRACE - 0.3;
        if (solid.top < floor + 0.4 || solid.bottom > floor + 1.7) return true;
        const [dx, dz] = [px - solid.x, pz - solid.z];
        if (solid.kind === 'round') return Math.hypot(dx, dz) > solid.radius + 0.3;
        const [c, s] = [Math.cos(solid.turn), Math.sin(solid.turn)];
        return (
          Math.abs(dx * c - dz * s) > solid.hx + 0.3 || Math.abs(dx * s + dz * c) > solid.hz + 0.3
        );
      });
      if (!free) return undefined;
      const { x, y, z } = onPort(low, px, floor + EYES, pz);
      return [x, floor > 0 ? y : ground(x, z) + EYES, z];
    };
    expect(faults('sky port', soup, { ground, eye })).toEqual([]);
  });
});
