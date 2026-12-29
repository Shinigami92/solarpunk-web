import { describe, expect, it } from 'vitest';
import { ROOT_LEVELS } from '../src/world/roots/levels.ts';
import { analyse, islandsOf, RootWalk, solve, SPACING } from '../src/world/roots/riddle.ts';

describe('roots of the Solar Lily', () => {
  it('get harder, and nobody solves the later levels by chance', () => {
    const all = ROOT_LEVELS.map(analyse);
    expect(all.every(({ ways }) => ways > 0)).toBe(true);
    expect(all.map(({ starts }) => starts.length).every((n) => n <= 2)).toBe(true);
    expect(all[0]!.luck).toBeGreaterThan(0.15);
    expect(all.slice(1).every(({ luck }) => luck < 0.08)).toBe(true);
    expect(all.slice(4).every(({ luck }) => luck < 0.005)).toBe(true);
    expect(all.at(-1)!.ways).toBe(1);
  });

  it('are as long as the distance between their islands, and all fit into the lake', () => {
    for (const level of ROOT_LEVELS) {
      const islands = islandsOf(level);
      for (const { a, b } of level.roots) {
        const [from, to] = [islands[a]!, islands[b]!];
        expect(Math.hypot(from.x - to.x, from.z - to.z)).toBeCloseTo(SPACING);
      }
      for (const { x, z } of islands) expect(Math.hypot(x, z)).toBeLessThan(21);
      // Two roots between the same islands would lie in each other.
      const pairs = level.roots.map(({ a, b }) => [a, b].toSorted((p, q) => p - q).join());
      expect(new Set(pairs).size).toBe(pairs.length);
    }
  });

  it('can be solved by following the help, from the start and from the middle', () => {
    for (const level of ROOT_LEVELS) {
      const walk = new RootWalk(level);
      const { start } = solve(walk)!;
      walk.begin(start);
      while (!walk.solved) expect(walk.cross(solve(walk)!.way[0]!)).toBe(true);
      expect(walk.stuck).toBe(false);
    }
  });

  it('tell why a root can not be walked', () => {
    const [, arrows, twins, colours] = ROOT_LEVELS;
    const walk = new RootWalk(arrows!);
    const arrow = arrows!.roots.findIndex(({ oneWay }) => oneWay);
    walk.begin(arrows!.roots[arrow]!.b);
    expect(walk.refuses(arrow)).toBe('against');
    walk.begin(arrows!.roots[arrow]!.a);
    expect(walk.cross(arrow)).toBe(true);
    expect(walk.refuses(arrow)).toBe('spent');

    const twin = twins!.roots.findIndex(({ strands }) => strands === 2);
    const pair = new RootWalk(twins!);
    pair.begin(twins!.roots[twin]!.a);
    expect([pair.cross(twin), pair.cross(twin), pair.cross(twin)]).toEqual([true, true, false]);

    const two = new RootWalk(colours!);
    two.begin(0);
    two.cross(0);
    const same = colours!.roots.findIndex(
      ({ a, b, color }, i) => i > 0 && (a === two.at || b === two.at) && color === 0,
    );
    expect(same < 0 || two.refuses(same) === 'colour').toBe(true);
  });

  it('go on after a break, but not with a save of another level', () => {
    const [level] = ROOT_LEVELS;
    const { start, way } = solve(new RootWalk(level!))!;
    const walk = new RootWalk(level!);
    expect(walk.replay(start, way.slice(0, 3))).toBe(true);
    expect(walk.way).toEqual(way.slice(0, 3));
    expect(walk.replay(start, [99])).toBe(false);
    expect(walk.asleep).toBe(true);
  });
});
