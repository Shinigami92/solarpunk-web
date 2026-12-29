import { beforeAll, describe, expect, it } from 'vitest';
import { createGoals, type Goals } from '../src/gameplay/goals.ts';
import { Hall, keeperLine } from '../src/gameplay/hall.ts';
import { Progress } from '../src/gameplay/state.ts';
import { Actors } from '../src/world/life/actors.ts';
import { Crowd } from '../src/world/life/crowd.ts';
import type { Volume } from '../src/world/towers/volumes.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import {
  COLUMNS,
  DOORS,
  doorAt,
  GLASS,
  jarPlaces,
  KEEPER,
  TABLE,
} from '../src/world/towers/hall.ts';
import { landmarkVolumes } from '../src/world/towers/landmark.ts';

let plan: CityPlan;
let goals: Goals;
let walls: Volume[];

beforeAll(() => {
  plan = createPlan();
  goals = createGoals(plan);
  // Everything that somebody between knee and head can bump into
  walls = landmarkVolumes(0, true).filter(({ bottom, top }) => bottom < 1.85 && top > 0.45);
}, 60_000);

const bumps = (x: number, z: number, radius: number): boolean =>
  walls.some((wall) => {
    const c = Math.cos(wall.angle);
    const s = Math.sin(wall.angle);
    const [dx, dz] = [x - wall.x, z - wall.z];
    return (
      Math.abs(dx * c + dz * s) < wall.depth / 2 + radius &&
      Math.abs(dz * c - dx * s) < wall.width / 2 + radius
    );
  });

describe('the hall of the lily', () => {
  it('lets people in through three doors, and nowhere else', () => {
    for (const door of DOORS) {
      const way = Array.from({ length: 40 }, (_, i) => 4.1 + i * 0.12);
      expect(way.filter((r) => bumps(Math.cos(door) * r, Math.sin(door) * r, 0.36))).toEqual([]);
      expect(doorAt(door)).toBeGreaterThan(2.5);
    }
    const closed = Array.from({ length: 360 }, (_, i) => (i / 360) * Math.PI * 2).filter(
      (a) => doorAt(a) === 0 && !bumps(Math.cos(a) * GLASS, Math.sin(a) * GLASS, 0.02),
    );
    expect(closed).toEqual([]);
    expect(COLUMNS.length % DOORS.length).toBe(0);
  });

  it('has a solid table and room for its keeper', () => {
    expect(bumps(0, 2.9, 0.01)).toBe(true);
    expect(bumps(KEEPER.x, KEEPER.z, 0.25)).toBe(false);
    expect(Math.hypot(KEEPER.x, KEEPER.z)).toBeGreaterThan(TABLE.r + 0.3);
  });

  it('keeps a jar for every seed', () => {
    const jars = jarPlaces(goals.seeds.length);
    expect(jars).toHaveLength(goals.seeds.length);
    const crowded = jars.filter((a, i) =>
      jars.some((b, k) => k > i && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.15),
    );
    expect(crowded).toEqual([]);
  });

  it('is never crossed by people or bicycles on their way', () => {
    const { residents } = new Crowd(plan, new Actors(), 1);
    const routes = new Set(residents.flatMap(({ route }) => route ?? []));
    let crossing = 0;
    for (const { x, z } of routes)
      for (let i = 0; i < x.length; i++) if (Math.hypot(x[i]!, z[i]!) < GLASS + 0.8) crossing++;
    expect(routes.size).toBeGreaterThan(100);
    expect(crossing).toBe(0);
  });

  it('shows hidden seeds for a while to whoever touches the table', () => {
    const hall = new Hall(5);
    expect(hall.step(0.1, { x: 12, y: 5, z: 0 }, Math.PI / 2)).toBeUndefined();
    expect(hall.use()).toBe(false);
    expect(hall.step(0.1, { x: 4, y: 5, z: 0 }, Math.PI / 2)).toBe('first');
    expect(hall.prompt).not.toBe('');
    expect(hall.use()).toBe(true);
    expect([hall.reveal, hall.prompt]).toEqual([1, '']);
    // Looking away from the table
    hall.step(60, { x: 4, y: 5, z: 0 }, -Math.PI / 2);
    expect([hall.reveal, hall.prompt]).toEqual([0, '']);
    // Above the ceiling is not inside.
    hall.step(0.1, { x: 4, y: 14, z: 0 }, Math.PI / 2);
    expect(hall.step(0.1, { x: 4, y: 5, z: 0 }, Math.PI / 2)).toBe('enters');
  });

  it('has a keeper who knows what is left', () => {
    const progress = new Progress(goals);
    const all = { hearts: goals.hearts.length, seeds: goals.seeds.length };
    const says = (): string[] => [0, 1, 2, 3].map((talk) => keeperLine(progress, all, talk));
    expect(says().join(' ')).toContain('asleep');
    progress.hearts.add(0);
    expect(says()[0]).toContain(`1 green light, and ${all.hearts - 1} flowers`);
    expect(new Set(says()).size).toBe(4);
  });
});
