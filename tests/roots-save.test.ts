import { beforeEach, describe, expect, it } from 'vitest';
import { melodyOf } from '../src/audio/roots.ts';
import type { Goals } from '../src/gameplay/goals.ts';
import { NO_ROOTS, Roots } from '../src/gameplay/roots.ts';
import { Progress, type SaveData, type Storage } from '../src/gameplay/state.ts';
import type { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { rootPlan } from '../src/rendering/roots/from-above.ts';
import { crest, STRANDS, StrandState } from '../src/rendering/roots/strands.ts';
import { GROUNDS, LANDING, wayHeight } from '../src/world/roots/layout.ts';
import { MAIN_ROOTS, ROOT_LEVELS } from '../src/world/roots/levels.ts';
import { RootWalk, solve } from '../src/world/roots/riddle.ts';
import { rootsRay } from '../src/world/roots/walk.ts';

const KEY = 'solarpunk-city';
const items = new Map<string, string>();
const storage: Storage = {
  getItem: (key: string) => items.get(key) ?? null,
  setItem: (key: string, value: string) => void items.set(key, value),
} as Storage;
/** Three stone flowers and no other goals. */
const goals = {
  seeds: [],
  hearts: [0, 1, 2].map((id) => ({ id, x: id * 100, y: 0, z: 50, district: 'spire' })),
} as unknown as Goals;

/** Loads a save of today, with some of its parts changed. */
function load(data: Record<string, unknown>): Progress {
  const base: Partial<SaveData> = { version: 2, sites: [], finale: false, position: null };
  items.set(KEY, JSON.stringify({ ...base, ...data }));
  const progress = new Progress(goals);
  expect(progress.load(storage)).toBe(true);
  return progress;
}

beforeEach(() => items.clear());

describe('the roots in a save', () => {
  it('are missing in older saves, which load as before', () => {
    const progress = load({ sites: ['garden', 'solar'], cistern: { solved: true, stones: [] } });
    expect(progress.roots).toEqual(NO_ROOTS);
    expect([...progress.sites].toSorted()).toEqual(['garden', 'solar']);
    // Two sites and the cistern, whose bud gives three seeds
    expect([progress.earned, progress.carried]).toEqual([3, 3]);
  });

  it('come back with the current walk', () => {
    const progress = load({});
    const { start, way } = solve(new RootWalk(ROOT_LEVELS[2]!))!;
    progress.roots = { solved: 2, start, way: way.slice(0, 5) };
    progress.save(storage);
    const again = new Progress(goals);
    again.load(storage);
    expect(again.roots).toEqual(progress.roots);
    again.clear();
    expect(again.roots).toEqual(NO_ROOTS);
  });

  it('never break loading when they are broken', () => {
    const broken = [
      null,
      7,
      'roots',
      [],
      { solved: -1 },
      { solved: 99, start: 0, way: [] },
      { solved: 1.5 },
      { solved: '4' },
      { solved: { a: 1 }, start: null, way: {} },
    ];
    for (const roots of broken) {
      const progress = load({ roots, sites: ['garden'] });
      expect(progress.roots).toEqual(NO_ROOTS);
      expect(progress.sites.has('garden')).toBe(true);
    }
    // A walk that is not possible is forgotten, the levels stay.
    for (const way of [[0, 0, 0], [99], ['a'], 'way', [-1]])
      expect(load({ roots: { solved: 3, start: 0, way } }).roots).toEqual({
        solved: 3,
        start: 0,
        way: [],
      });
  });

  it('bring one crystal after four levels, and a seed for each one after that', () => {
    const got = ROOT_LEVELS.map((_, i) => load({ roots: { solved: i + 1, start: 0, way: [] } }));
    expect(got.map(({ earned }) => earned)).toEqual([0, 0, 0, 1, 1, 1, 1, 1]);
    expect(got.map(({ carried }) => carried)).toEqual([0, 0, 0, 0, 1, 2, 3, 4]);
    const source = got.map(({ sources }) => sources.find(({ id }) => id === 'roots')!);
    expect(source.map((one) => one.got)).toEqual([0, 0, 0, 1, 1, 1, 1, 1]);
    for (const { title, text, of } of source) {
      expect(of).toBe(1);
      expect(title.length + text.length).toBeGreaterThan(20);
    }
  });

  it('keep flowers that were planted with their seeds', () => {
    const places = { seeds: [], hearts: [0, 50, 100, 50] };
    expect(load({ places, roots: { solved: 6, start: 0, way: [] } }).hearts.size).toBe(2);
    expect(load({ places, roots: { solved: 4, start: 0, way: [] } }).hearts.size).toBe(0);
  });
});

describe('what a level looks and sounds like', () => {
  it('plays a melody that comes home', () => {
    ROOT_LEVELS.forEach(({ roots }, level) => {
      const count = roots.reduce((sum, { strands }) => sum + strands, 0);
      const song = melodyOf(level, count);
      expect(song.length).toBe(count);
      expect(song.at(-1)).toBe(74);
      for (const midi of song) expect([2, 4, 6, 7, 9, 11, 1]).toContain(midi % 12);
      // Nothing is repeated right away.
      for (let i = 1; i < count; i++) expect(song[i]).not.toBe(song[i - 1]);
    });
  });

  it('has all its islands and roots on the plan', () => {
    const physics = new Proxy({}, { get: () => () => undefined }) as Physics;
    const roots = new Roots(
      5,
      new Player(physics),
      () => true,
      () => undefined,
    );
    ROOT_LEVELS.forEach((level, i) => {
      roots.load({ solved: i, start: 0, way: [] });
      roots.visit();
      const plan = rootPlan(roots, 0);
      expect(plan.islands.length).toBe(level.islands.length);
      expect(plan.ways.filter(({ strands }) => strands > 0).length).toBe(level.roots.length);
      expect(plan.turns).toBe(level.turns);
      for (const { x, y } of [...plan.islands, ...plan.ways.flatMap(({ from, to }) => [from, to])])
        expect(Math.hypot(x, y)).toBeLessThan(1);
      // Whoever has just arrived is at the lower edge.
      expect(plan.player.y).toBeGreaterThan(0.9);
      expect(Math.abs(plan.player.x)).toBeLessThan(0.2);
    });
  });

  it('draws the roots where feet walk', () => {
    const state = new StrandState();
    ROOT_LEVELS.forEach((level, i) => {
      const ground = GROUNDS[i]!;
      state.lay(level, ground);
      expect(state.strands.length).toBeLessThanOrEqual(STRANDS);
      state.strands.forEach(({ way, length }, k) => {
        for (const t of [0.25, 0.4, 0.5, 0.7]) {
          const y = crest(state, k, t)[1];
          expect(Math.abs(y - wayHeight(ground.ways[way]!, t * length))).toBeLessThan(0.02);
        }
      });
    });
  });

  it('keeps the camera of the photo mode inside', () => {
    const from = [LANDING.x, 2, LANDING.z] as const;
    expect(rootsRay([...from], [0, 1, 0], 40)!).toBeLessThan(17);
    const out = Math.hypot(LANDING.x, LANDING.z);
    expect(rootsRay([...from], [LANDING.x / out, 0, LANDING.z / out], 40)!).toBeLessThan(4);
    expect(rootsRay([...from], [-LANDING.x / out, 0, -LANDING.z / out], 12)).toBeNull();
    expect(MAIN_ROOTS).toBe(4);
  });
});
