import { beforeAll, describe, expect, it } from 'vitest';
import { bellPlaces } from '../src/gameplay/wishes/tune.ts';
import { Actors, SLOTS } from '../src/world/life/actors.ts';
import { buildAirLoops, buildDroneLanes, buildFlocks } from '../src/world/life/air.ts';
import { Crowd } from '../src/world/life/crowd.ts';
import { createLook, has } from '../src/world/life/people.ts';
import { bakeClips, step, STRIDE } from '../src/world/life/poses.ts';
import { along, isStation, toStation } from '../src/world/life/stations.ts';
import { emptySample, sampleRoute, type Route } from '../src/world/life/routes.ts';
import { Bikes, Boats } from '../src/world/life/traffic.ts';
import { mustWait, sampleTrack, Trams } from '../src/world/life/tram.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { Random } from '../src/world/random.ts';

const FAR = { x: 9999, y: 0, z: 9999 };
const FRAME = 1 / 60;
let plan: CityPlan;

beforeAll(() => {
  plan = createPlan();
});

/** Share of the points of all routes for which something is true. */
function share(
  routes: Iterable<Route>,
  test: (x: number, y: number, z: number) => boolean,
): number {
  let hits = 0;
  let total = 0;
  for (const { x, y, z } of routes) {
    for (let i = 0; i < x.length; i++) {
      total++;
      if (test(x[i]!, y[i]!, z[i]!)) hits++;
    }
  }
  return hits / total;
}

describe('poses', () => {
  it('keeps a foot in place while it stands on the ground', () => {
    // The body moves one stride per cycle, so a standing foot has to move back just as fast.
    for (let p = 0.12; p < 0.42; p += 0.02) {
      const a = step(p);
      const b = step(p + 0.01);
      expect(b.at[2] - a.at[2]).toBeCloseTo(-STRIDE * 0.01, 2);
    }
  });

  it('bakes finite numbers', () => {
    expect(bakeClips().every(Number.isFinite)).toBe(true);
  });
});

describe('actors', () => {
  it('hands out every slot once and takes them back', () => {
    const actors = new Actors();
    const look = createLook(new Random(1), 'walk');
    const slots = Array.from({ length: SLOTS }, () => actors.add(look));
    expect(new Set(slots).size).toBe(SLOTS);
    expect(actors.add(look)).toBe(-1);
    for (const slot of slots) actors.remove(slot);
    expect(actors.available).toBe(SLOTS);
    expect(actors.end).toBe(0);
  });
});

describe('crowd', () => {
  it('is the same after every start', () => {
    const places = (): string =>
      new Crowd(plan, new Actors(), 0.3).residents
        .map(({ x, z }) => `${x.toFixed(2)} ${z.toFixed(2)}`)
        .join();
    expect(places()).toBe(places());
  });

  it('walks on streets and never in the water', () => {
    const { residents } = new Crowd(plan, new Actors(), 1);
    const all = [...new Set(residents.flatMap(({ route }) => route ?? []))];
    // Without the beach and the short ways over the footbridges
    const routes = all.filter(({ z, length }) => z[0]! < 950 && length > 120);
    expect(routes.length).toBeGreaterThan(100);
    expect(share(routes, (x, _, z) => plan.streetEdge.sample(x, z) > 0.3)).toBeLessThan(0.005);
    expect(share(routes, (x, y, z) => plan.water.edge.sample(x, z) < 0 && y < 1)).toBeLessThan(
      0.0005,
    );
  });

  it('strolls along the surf and around everything that lies on the beach', () => {
    const { residents } = new Crowd(plan, new Actors(), 1);
    const strolls = [...new Set(residents.flatMap(({ route }) => route ?? []))].filter(
      ({ z }) => z[0]! >= 950,
    );
    expect(strolls).toHaveLength(3);
    // Wet feet are fine, swimming is not.
    expect(share(strolls, (_x, y) => y < -0.15 || y > 1.2)).toBe(0);
    const things = plan.furniture.filter(({ z }) => z > 950);
    expect(
      share(strolls, (x, _, z) =>
        things.some((thing) => Math.hypot(thing.x - x, thing.z - z) < 0.8),
      ),
    ).toBe(0);
    // Nobody jumps from one point to the next.
    for (const { x, z, step: gap } of strolls) {
      const far = Array.from(x, (at, i) => {
        const j = (i + 1) % x.length;
        return Math.hypot(x[j]! - at, z[j]! - z[i]!);
      });
      expect(Math.max(...far)).toBeLessThan(gap * 2.6);
    }
    const children = residents.filter(({ z, look }) => z > 950 && look.scale < 0.8);
    expect(children.length).toBeGreaterThanOrEqual(4);
  });

  it('is at least three times as large where the city blooms', () => {
    const count = (bloom: number): number => {
      const crowd = new Crowd(plan, new Actors(), 1);
      for (let i = 0; i < 40; i++) {
        crowd.update({ x: 0, y: 2, z: 0 }, FAR, FRAME, () => bloom);
      }
      return crowd.near.length;
    };
    const calm = count(0);
    expect(calm).toBeGreaterThan(30);
    expect(count(1)).toBeGreaterThan(calm * 3);
  });

  it('walks around the bells of Noor and whoever plays them', () => {
    const crowd = new Crowd(plan, new Actors(), 1);
    const noor = crowd.neighbours.find(({ id }) => id === 'noor')!;
    const bells = bellPlaces(noor);
    const player = {
      x: noor.x + Math.sin(noor.yaw) * 1.1,
      y: noor.y,
      z: noor.z + Math.cos(noor.yaw) * 1.1,
    };
    let nearest = Infinity;
    for (let i = 0; i < 90 * 20; i++) {
      crowd.update(player, player, 1 / 20, () => 1);
      for (const { x, z, neighbour } of crowd.near) {
        if (neighbour === 'noor') continue;
        for (const bell of bells) nearest = Math.min(nearest, Math.hypot(x - bell.x, z - bell.z));
      }
    }
    expect(nearest).toBeGreaterThan(1.2);
    // Somebody has to come by, or this says nothing.
    expect(nearest).toBeLessThan(6);
  });

  it('gives way to the player', () => {
    const crowd = new Crowd(plan, new Actors(), 1);
    const camera = { x: 0, y: 2, z: 0 };
    crowd.update(camera, FAR, FRAME, () => 1);
    for (let i = 0; i < 20; i++) crowd.update(camera, FAR, FRAME, () => 1);
    // Only those who are less than 40 m from the camera notice the player.
    const walker = crowd.near.find(
      ({ role, still, x, z }) => role === 'walk' && still < 0.01 && Math.hypot(x, z) < 30,
    )!;
    const { route, at, reverse } = walker;
    const ahead = sampleRoute(route!, at + (reverse ? -4 : 4), emptySample());
    const player = { x: ahead.x, y: ahead.y, z: ahead.z };
    let nearest = Infinity;
    for (let i = 0; i < 60 * 12; i++) {
      crowd.update(camera, player, FRAME, () => 1);
      nearest = Math.min(nearest, Math.hypot(walker.x - player.x, walker.z - player.z));
    }
    expect(nearest).toBeLessThan(3);
    expect(nearest).toBeGreaterThan(0.55);
  });

  it('has wheelchairs on gentle ways only, and people with canes who take their time', () => {
    const { residents } = new Crowd(plan, new Actors(), 1);
    const rolling = residents.filter(({ look }) => has(look, 'chair'));
    expect(rolling.length).toBeGreaterThan(10);
    for (const { route } of rolling) {
      if (!route) continue;
      const { y, step: gap } = route;
      const steepest = Math.max(...y.map((_, i) => Math.abs(y[(i + 2) % y.length]! - y[i]!)));
      expect(steepest / (gap * 2)).toBeLessThan(0.07);
    }
    const pace = (cane: boolean): number => {
      const some = residents.filter((r) => r.role === 'walk' && has(r.look, 'cane') === cane);
      return some.reduce((sum, { speed }) => sum + speed, 0) / some.length;
    };
    expect(pace(true)).toBeLessThan(pace(false) * 0.8);
  });

  it('celebrates when the light arrives, and goes on afterwards', () => {
    const actors = new Actors();
    const crowd = new Crowd(plan, actors, 1);
    const camera = { x: 0, y: 2, z: 0 };
    for (let i = 0; i < 30; i++) crowd.update(camera, FAR, FRAME, () => 1);
    const near = crowd.near.filter(({ x, z, role }) => Math.hypot(x, z) < 60 && role === 'walk');
    expect(near.length).toBeGreaterThan(5);
    crowd.celebrate(0, 0, 85, 38);
    for (let i = 0; i < 60 * 3.5; i++) crowd.update(camera, FAR, FRAME, () => 1);
    for (const { x, z, yaw, still } of near) {
      expect(still).toBeGreaterThan(0.95);
      expect(Math.sin(yaw) * -x + Math.cos(yaw) * -z).toBeGreaterThan(Math.hypot(x, z) * 0.8);
    }
    for (let i = 0; i < 60 * 6; i++) crowd.update(camera, FAR, FRAME, () => 1);
    expect(near.every(({ joy }) => joy === 0)).toBe(true);
    expect(near.filter(({ still }) => still < 0.1).length).toBeGreaterThan(near.length * 0.6);
  });
});

describe('trams', () => {
  it('run along both lines and stop at stations', () => {
    const sim = new Trams(plan);
    expect(sim.tracks).toHaveLength(2);
    expect(sim.trams.length).toBeGreaterThanOrEqual(2);
    const stopped = new Set<number>();
    for (let i = 0; i < 60 * 240; i++) {
      sim.update(FRAME, FAR);
      sim.trams.forEach(({ speed }, t) => speed < 0.01 && stopped.add(t));
    }
    expect(stopped.size).toBe(sim.trams.length);
  });

  it('brake for the player', () => {
    const sim = new Trams(plan);
    const tram = sim.trams[0]!;
    for (let i = 0; i < 60 * 60 && tram.speed < 5; i++) sim.update(FRAME, FAR);
    expect(tram.speed).toBeGreaterThan(4);
    const pose = { x: 0, y: 0, z: 0, dx: 0, dz: 0 };
    const place = tram.at + tram.direction * 32;
    const { x, y, z } = sampleTrack(tram.track, place, tram.direction, pose);
    for (let i = 0; i < 60 * 15; i++) sim.update(FRAME, { x, y, z });
    expect(tram.speed).toBeLessThan(0.1);
    // The front is still before the player.
    expect((place - tram.at) * tram.direction).toBeGreaterThan(1);
  });

  it('make people wait who are about to cross', () => {
    const tram = { x: 0, z: 0, angle: 0, length: 9, width: 2.5, speed: 6 };
    expect(mustWait([tram], 2.2, 12, -1, 0)).toBe(true);
    expect(mustWait([tram], 2.2, 12, 1, 0)).toBe(false);
    expect(mustWait([tram], 2.2, -12, -1, 0)).toBe(false);
    expect(mustWait([tram], 0.5, 12, -1, 0)).toBe(false);
  });
});

describe('traffic', () => {
  it('keeps bicycles on streets', () => {
    const { bikes } = new Bikes(plan, new Actors(), 38);
    expect(bikes).toHaveLength(38);
    const routes = new Set(bikes.map(({ route }) => route));
    expect(share(routes, (x, _, z) => plan.streetEdge.sample(x, z) > 0)).toBeLessThan(0.01);
  });

  it('keeps bicycles away from the open doors of the trams', () => {
    const { bikes } = new Bikes(plan, new Actors(), 38);
    const stations = plan.furniture.filter(isStation);
    const gaps: number[] = [];
    for (const { x, z } of new Set(bikes.map(({ route }) => route)))
      for (const station of stations)
        for (let i = 0; i < x.length; i++) {
          const [a, b] = toStation(station, x[i]!, z[i]!);
          const gap = along(station.edge, b) - a;
          // The end of the line is where some of them cross the track.
          if (Math.abs(b) < 8 && Math.abs(gap) < 3.7 && station.z < 300) gaps.push(gap);
        }
    expect(gaps.length).toBeGreaterThan(50);
    expect(Math.min(...gaps)).toBeGreaterThan(1);
  });

  it('keeps boats on the water', () => {
    const { boats } = new Boats(plan, new Actors(), 1);
    expect(boats.length).toBeGreaterThanOrEqual(15);
    for (const { route, kind } of boats) {
      const beam = kind === 'ferry' ? 1.4 : 0.6;
      expect(share([route], (x, _, z) => plan.water.edge.sample(x, z) > -beam)).toBe(0);
    }
  });

  it('gives slots back when nobody is near', () => {
    const actors = new Actors();
    const bikes = new Bikes(plan, actors, 38);
    const boats = new Boats(plan, actors, 1);
    const { x, z } = bikes.bikes[0]!;
    bikes.update({ x, y: 2, z }, FAR, FRAME, []);
    boats.update({ x, y: 2, z }, FRAME);
    expect(actors.available).toBeLessThan(SLOTS);
    bikes.update(FAR, FAR, FRAME, []);
    boats.update(FAR, FRAME);
    expect(actors.available).toBe(SLOTS);
  });
});

describe('sky', () => {
  it('leads airships around towers', () => {
    const towers = plan.lots.filter(({ roof, floors }) => roof === 'tower' && floors > 0);
    for (const loop of buildAirLoops(plan)) {
      for (const { x, y, z, floors, width, depth } of towers) {
        if (y + floors * 3.4 < loop.y[0]! - 12) continue;
        const radius = Math.min(width, depth) / 2;
        expect(share([loop], (a, _, b) => Math.hypot(a - x, b - z) < radius + 12)).toBe(0);
      }
    }
  });

  it('finds lanes for drones and open sky for birds', () => {
    expect(buildDroneLanes(plan, 130).length).toBeGreaterThanOrEqual(60);
    for (const { radius, y } of buildFlocks(plan, 6)) {
      expect(radius).toBeGreaterThanOrEqual(20);
      expect(y).toBeGreaterThan(20);
    }
  });
});
