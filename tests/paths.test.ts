import { beforeAll, describe, expect, it } from 'vitest';
import { createGoals } from '../src/gameplay/goals.ts';
import type { Intent } from '../src/player/input.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { Actors } from '../src/world/life/actors.ts';
import { Crowd } from '../src/world/life/crowd.ts';
import { planStations } from '../src/world/life/stations.ts';
import { Ways } from '../src/world/life/ways.ts';
import { LIGHT_GARDENS, SITES } from '../src/world/plan/layout.ts';
import { beforePaths, STEEPEST_PATH } from '../src/world/plan/paths.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { findCrossings } from '../src/world/plan/streets.ts';
import { footprint } from '../src/world/street/kinds.ts';
import { STOPS } from '../src/world/street/place.ts';

const STEP = 1 / 60;
const PLACES = [...SITES, ...LIGHT_GARDENS];
let plan: CityPlan;
let ways: Ways;

const intent = (changes: Partial<Intent> = {}): Intent => ({
  moveX: 0,
  moveZ: 0,
  sprint: false,
  jumpHeld: false,
  jump: false,
  interact: false,
  bicycle: false,
  sense: false,
  hint: false,
  ...changes,
});

interface Place {
  x: number;
  z: number;
}

const gap = (a: Place, b: Place): number => Math.hypot(a.x - b.x, a.z - b.z);
const closest = <T extends Place>(items: readonly T[], to: Place): T =>
  items.reduce((a, b) => (gap(a, to) < gap(b, to) ? a : b));

/** Steepest five metres of the last hundred metres up to the lane around a place. */
function approach(
  from: Place,
  to: Place & { radius: number },
): { length: number; steepest: number } {
  const { points } = ways.find(from, to)!;
  // Some ways end on the lane and never come closer than its radius.
  const end = points.findIndex((point) => gap(point, to) < to.radius + 1);
  if (end < 0) throw new Error('The way does not lead there');
  const last = points.slice(Math.max(0, end - 100), end + 1);
  const land = last.map(({ x, y, z }) => y - plan.height.sample(x, z) < 0.1);
  let steepest = 0;
  for (let i = 5; i < last.length; i++) {
    // The land falls to the water at both ends of a bridge, but its deck hides that.
    if (land.slice(Math.max(0, i - 11), i + 7).includes(false)) continue;
    steepest = Math.max(steepest, Math.abs(last[i]!.y - last[i - 5]!.y) / 5);
  }
  return { length: end, steepest };
}

beforeAll(() => {
  plan = createPlan();
  ways = new Ways(plan);
});

describe('ways to the places with a riddle', () => {
  it('lead there from the closest street without a steep slope', () => {
    const streets = plan.streets.filter(
      ({ id, line }) => !id.startsWith('ring-') && line.length > 45,
    );
    const points = streets.flatMap(({ line }) =>
      Array.from(line.x, (x, i) => ({ x, z: line.z[i]! })),
    );
    const steep = PLACES.map((place) => ({
      id: place.id,
      steepest: approach(closest(points, place), place).steepest,
    })).filter(({ steepest }) => steepest > 0.115);
    expect(PLACES).toHaveLength(8);
    expect(steep).toEqual([]);
  });

  it('lead there from the closest square and tram stop, without a long way round', () => {
    const bad = PLACES.flatMap((place) =>
      [closest(STOPS, place), closest(planStations(plan), place)].flatMap((from) => {
        const { length, steepest } = approach(from, place);
        const far = gap(from, place);
        // The solar array was two kilometres away from the square below it.
        const round = far < 160 && length > far * 3.5;
        return steepest > 0.115 || round ? [{ id: place.id, far, length, steepest }] : [];
      }),
    );
    expect(bad).toEqual([]);
  });
});

describe('footpaths', () => {
  it('start and end on a street', () => {
    const all = [...plan.streets, ...plan.paths];
    const crossings = findCrossings(all);
    const loose = plan.paths.filter(({ id, line }) => {
      const at = crossings.flatMap(({ a, b, atA, atB }) =>
        all[a]!.id === id ? [atA] : all[b]!.id === id ? [atB] : [],
      );
      return !(Math.min(...at) < 2 && Math.max(...at) > line.length - 2);
    });
    expect(plan.paths).toHaveLength(4);
    expect(loose.map(({ id }) => id)).toEqual([]);
  });

  it('rise gently and lie on the ground, which falls away on both sides without a step', () => {
    const before = beforePaths(plan);
    const problems: string[] = [];
    for (const { id, line, y, width } of plan.paths) {
      for (let i = 1; i < line.x.length - 1; i++) {
        const run = line.at[i]! - line.at[i - 1]!;
        const [x, z] = [line.x[i]!, line.z[i]!];
        const [dx, dz] = [(line.x[i + 1]! - x) / run, (line.z[i + 1]! - z) / run];
        const across = (side: number): number => plan.height.sample(x - dz * side, z + dx * side);
        const old = (side: number): number => before.height.sample(x - dz * side, z + dx * side);
        const check = (good: boolean, what: string): void => {
          if (!good) problems.push(`${id} at ${i} ${what}`);
        };
        check(Math.abs(y[i]! - y[i - 1]!) / run < STEEPEST_PATH + 0.002, 'is steep');
        check(Math.abs(across(0) - y[i]!) < 0.12, 'floats or is buried');
        for (const side of [-1, 1]) {
          check(Math.abs(across((side * width) / 2) - y[i]!) < 0.3, 'leans to one side');
          for (let out = width / 2; out < 14; out += 1) {
            const fall = Math.abs(across(side * (out + 1)) - across(side * out));
            const slope = Math.abs(old(side * (out + 1)) - old(side * out));
            // Some of the land was steeper than a bank before the path came.
            check(fall < Math.max(0.7, slope + 0.05), `has a step ${out} m beside it`);
          }
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('are free from furniture, lamps, people, seeds and stone flowers', () => {
    const { seeds, hearts } = createGoals(plan);
    // Plots only keep plants off a site. Nothing stands there, and its lane crosses them as well.
    const furniture = plan.furniture.filter(
      ({ kind, size }) => kind !== 'plot' && footprint(kind, size).hx > 0,
    );
    const people = new Crowd(plan, new Actors(), 1).residents.filter(({ route }) => !route);
    const things = [...furniture, ...plan.lamps, ...people, ...seeds, ...hearts];
    const onPath = plan.paths.flatMap(({ id, line, width }) =>
      things
        .filter((thing) =>
          line.x.some((x, i) => Math.hypot(x - thing.x, line.z[i]! - thing.z) < width / 2 + 0.2),
        )
        .map(({ x, z }) => ({ id, x, z })),
    );
    expect(people.length).toBeGreaterThan(1000);
    expect(onPath).toEqual([]);
  });

  it('leave everything beyond their banks as it was', () => {
    const before = beforePaths(plan);
    const changed = plan.height.data.filter((y, cell) => y !== before.height.data[cell]).length;
    expect(changed).toBeGreaterThan(300);
    expect(changed).toBeLessThan(2500);
    expect(beforePaths({ ...plan, paths: [] }).height).toBe(plan.height);
  });

  it('can be walked from one end to the other, in both directions', async () => {
    const physics = await Physics.create(plan);
    const walks = plan.paths.flatMap(({ id, line }) => {
      const points = Array.from(line.x, (x, i) => ({ x, z: line.z[i]! }));
      return [points, points.toReversed()].map((way) => {
        const player = new Player(physics);
        const [start, end] = [way[0]!, way.at(-1)!];
        player.teleport(start.x, plan.height.sample(start.x, start.z) + 0.1, start.z);
        let next = 0;
        let steps = 0;
        for (; steps < 60 * 60 && gap(player.position, end) > 1.5; steps++) {
          while (next < way.length - 1 && gap(player.position, way[next]!) < 2) next++;
          const { x, z } = way[next]!;
          const yaw = Math.atan2(player.position.x - x, player.position.z - z);
          player.step(STEP, intent({ moveZ: 1 }), yaw, 0);
        }
        // Whoever hangs somewhere needs longer.
        return { id, arrives: steps * STEP < (line.length / 4) * 1.4 };
      });
    });
    expect(walks).toHaveLength(8);
    expect(walks.filter(({ arrives }) => !arrives)).toEqual([]);
  });
});
