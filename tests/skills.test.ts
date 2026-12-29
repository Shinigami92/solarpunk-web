import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  CARD_STEPS,
  earnedBy,
  sourcesOf,
  WISH_STEPS,
  TRAIL_STEPS,
  trailsOf,
} from '../src/gameplay/crystals.ts';
import { Director, type DirectorEvents } from '../src/gameplay/director.ts';
import { DROPS_PER_SEED, QUICK_DROPS } from '../src/gameplay/drops.ts';
import { createGoals, type Goals } from '../src/gameplay/goals.ts';
import { WISHES } from '../src/gameplay/wishes/index.ts';
import { MOTIFS } from '../src/gameplay/postcards.ts';
import { RINGS_PER_TRAIL } from '../src/gameplay/rings.ts';
import { arc, SeedThrow, THROW } from '../src/gameplay/seed-throw.ts';
import {
  canLearn,
  costOf,
  cutWith,
  grow,
  offer,
  SKILLS,
  skillOf,
  wayTo,
  type SkillId,
} from '../src/gameplay/skills.ts';
import { Progress, type SaveData, type Storage } from '../src/gameplay/state.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { LIGHT_GARDENS, SITES } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

const STEP = 1 / 60;
const KEY = 'solarpunk-city';
/** The nine skills of the live version, in an order in which they could be learned there. */
const OLD: SkillId[] = [
  'wings',
  'turns',
  'gust',
  'wheels',
  'strokes',
  'spring',
  'sense',
  'growth',
  'bloom',
];

let plan: CityPlan;
let goals: Goals;
let physics: Physics;

beforeAll(async () => {
  plan = createPlan();
  goals = createGoals(plan);
  physics = await Physics.create(plan);
  player = new Player(physics);
  director = new Director(plan, goals, player, storage, {
    crystal: (...news) => events.crystal?.(...news),
    drop: (...news) => events.drop?.(...news),
  });
});

beforeEach(() => {
  events = {};
});

const FULL_GARDENS = Object.fromEntries(
  LIGHT_GARDENS.map(({ id }) => [id, { solved: 4, turns: [] }]),
);

const items = new Map<string, string>();
const storage: Storage = {
  getItem: (key) => items.get(key) ?? null,
  setItem: (key, value) => void items.set(key, value),
  removeItem: (key) => void items.delete(key),
};
let events: Partial<DirectorEvents> = {};
let player: Player;
let director: Director;

/** Starts a game from a save, or a new one. The city is the same each time, because it is slow. */
function begin(data?: Partial<SaveData>): void {
  director.reset();
  if (data) items.set(KEY, JSON.stringify({ version: 2, sites: [], finale: false, ...data }));
  director.restore();
}

/** Saves the game and loads it again. */
function reload(): void {
  director.save(0);
  const save = items.get(KEY)!;
  director.reset();
  items.set(KEY, save);
  director.restore();
}

const everything = {
  gardens: FULL_GARDENS,
  sites: new Set(SITES.map(({ id }) => id)),
  rings: new Set(Array.from({ length: 12 * RINGS_PER_TRAIL }, (_, i) => i)),
  cards: new Set(MOTIFS.map(({ id }) => id)),
  wishes: new Set(WISHES.map(({ id }) => id)),
  cistern: { solved: true },
  finale: true,
};

describe('the skill tree', () => {
  it('hangs together, branches and joins', () => {
    const ids = new Set(SKILLS.map(({ id }) => id));
    expect(ids.size).toBe(SKILLS.length);
    expect(grow(ids, Infinity).size).toBe(SKILLS.length);
    expect(SKILLS.filter(({ after }) => after.length === 0).length).toBe(3);
    expect(SKILLS.filter(({ after }) => after.length > 1).length).toBeGreaterThan(5);
    for (const { after, use, text } of SKILLS) {
      for (const before of after) expect(ids.has(before)).toBe(true);
      expect(text.length).toBeLessThan(110);
      for (const [, action] of (use ?? '').matchAll(/\{(\w+)\}/g)) {
        expect(['jump', 'run', 'use', 'sense', 'reach']).toContain(action);
      }
    }
    // Moves that change how one plays come with an explanation.
    expect(SKILLS.filter(({ use }) => use).length).toBeGreaterThanOrEqual(9);
  });

  it('costs more than anybody can earn, and no single skill is out of reach', () => {
    const all = earnedBy(everything);
    const total = costOf(SKILLS.map(({ id }) => id));
    expect(all).toBeLessThan(total * 0.7);
    expect(all).toBeGreaterThan(total * 0.5);
    for (const { id } of SKILLS) expect(costOf(wayTo(id, new Set()))).toBeLessThan(10);
  });

  it('opens a bud when one of its branches has reached it', () => {
    const none = new Set<SkillId>();
    expect(offer('wings', none, 1)).toBe('free');
    expect(offer('wings', none, 0)).toBe('costly');
    expect(offer('gust', none, 9)).toBe('locked');
    expect(offer('leap', new Set<SkillId>(['wings']), 2)).toBe('free');
    expect(offer('leap', new Set<SkillId>(['wheels']), 2)).toBe('free');
    expect(offer('wings', new Set<SkillId>(['wings']), 1)).toBe('taken');
    expect(canLearn(none, 0)).toBe(false);
    expect(canLearn(none, 1)).toBe(true);
    // Only the expensive ones are left.
    expect(
      canLearn(new Set<SkillId>(['wheels', 'wings', 'sense', 'strokes', 'turns', 'growth']), 1),
    ).toBe(false);
  });

  it('knows the cheapest way to every bud', () => {
    expect(wayTo('gust', new Set())).toEqual(['wings', 'turns', 'gust']);
    expect(wayTo('gust', new Set<SkillId>(['wheels', 'leap']))).toEqual(['gust']);
    expect(wayTo('wings', new Set<SkillId>(['wings']))).toEqual([]);
  });

  it('is cut without leaving loose branches', () => {
    const taken = new Set<SkillId>([
      'wings',
      'turns',
      'falcon',
      'wheels',
      'leap',
      'gust',
      'petals',
    ]);
    expect(cutWith('falcon', taken)).toEqual(['falcon']);
    // The strong gust still holds on to the wheel leap, and the petals hold on to the gust.
    expect(cutWith('turns', taken)).toEqual(['turns', 'falcon']);
    expect(cutWith('wings', taken)).toEqual(['wings', 'turns', 'falcon']);
    expect(new Set(cutWith('wheels', new Set(['wheels', 'strokes', 'spring'])))).toEqual(
      new Set(['wheels', 'strokes', 'spring']),
    );
    expect(cutWith('bloom', taken)).toEqual([]);
  });

  it('grows from a list in any order, as far as the crystals go', () => {
    expect([...grow(['falcon', 'turns', 'wings'], 9)]).toEqual(['wings', 'turns', 'falcon']);
    expect([...grow(['falcon', 'turns', 'wings'], 3)]).toEqual(['wings', 'turns']);
    expect(grow(['falcon', 'turns'], 9).size).toBe(0);
  });
});

describe('light crystals', () => {
  it('come from the gardens and from great deeds', () => {
    const progress = new Progress(goals);
    expect(progress.earned).toBe(0);
    progress.restore('wind');
    expect(progress.earned).toBe(1);
    for (let i = 0; i < RINGS_PER_TRAIL - 1; i++) progress.rings.add(i);
    expect([trailsOf(progress.rings), progress.earned]).toEqual([0, 1]);
    progress.rings.add(RINGS_PER_TRAIL - 1);
    expect([trailsOf(progress.rings), progress.earned]).toEqual([1, 2]);
    for (const { id } of MOTIFS.slice(0, CARD_STEPS[0])) progress.cards.add(id);
    progress.cistern = { solved: true, stones: [] };
    expect(progress.earned).toBe(4);
    for (const { id } of WISHES.slice(0, WISH_STEPS[0])) progress.wishes.add(id);
    expect(progress.earned).toBe(5);
    for (const { got, of, text, title } of sourcesOf(everything)) {
      expect(got).toBe(of);
      expect(text.length + title.length).toBeGreaterThan(8);
    }
    expect(TRAIL_STEPS.at(-1)!).toBeLessThanOrEqual(12);
  });

  it('are announced once, and the very first one as such', () => {
    const told: [string, boolean][] = [];
    begin();
    events.crystal = ({ id }, first) => told.push([id, first]);
    const wait = (): void => {
      for (let i = 0; i < 20; i++) director.step(STEP, false, false, false, 0);
    };
    wait();
    expect(told).toEqual([]);
    director.finish('solar');
    wait();
    expect(told).toEqual([['sites', true]]);
    director.finish('wind');
    wait();
    wait();
    expect(told).toEqual([
      ['sites', true],
      ['sites', false],
    ]);
  });

  it('reach players who have done all this before, without a word', () => {
    const told: string[] = [];
    events.crystal = ({ id }) => told.push(id);
    begin({
      gardens: { mirrors: { solved: 1, turns: [] } },
      sites: ['solar', 'tram'],
      rings: [0, 1, 2, 3, 4],
      cards: MOTIFS.slice(0, 11).map(({ id }) => id),
      cistern: { solved: true, stones: [] },
    });
    expect(director.progress.crystals).toBe(1 + 2 + 1 + 2 + 1);
    for (let i = 0; i < 20; i++) director.step(STEP, false, false, false, 0);
    expect(told).toEqual([]);
  });
});

describe('saved skills', () => {
  it('of the live version all come back, and cost what they did', () => {
    begin({ gardens: FULL_GARDENS, skills: OLD });
    expect(new Set(director.progress.skills)).toEqual(new Set(OLD));
    expect(costOf(OLD)).toBe(12);
    expect(director.progress.crystals).toBe(0);
    // Every order that was possible there is possible here.
    for (const row of [OLD.slice(0, 3), OLD.slice(3, 6), OLD.slice(6)]) {
      expect(grow(row, 4).size).toBe(3);
    }
  });

  it('survive cutting, growing and loading in any order', () => {
    begin({ gardens: FULL_GARDENS });
    for (const id of ['wings', 'turns', 'gust', 'wheels', 'leap']) {
      expect(director.learn(id)).toBe(true);
    }
    expect(director.prune('turns')).toBe(true);
    expect(director.prune('turns')).toBe(false);
    expect([...director.progress.skills]).toEqual(['wings', 'gust', 'wheels', 'leap']);
    expect(director.progress.crystals).toBe(12 - 6);
    reload();
    expect(new Set(director.progress.skills)).toEqual(new Set(['wings', 'gust', 'wheels', 'leap']));
  });

  it('never take back a seed that has grown', () => {
    begin({ gardens: FULL_GARDENS });
    const { progress } = director;
    const drops = (count: number): void => {
      for (let i = 0; i < count; i++) progress.drops.add(progress.drops.size);
    };
    director.learn('sense');
    director.learn('growth');
    drops(QUICK_DROPS * 4 + 5);
    expect(progress.grown).toBe(4);
    for (let i = 0; i < 4; i++) expect(progress.plant(i)).toBe(true);
    director.prune('growth');
    expect([progress.grown, progress.carried]).toEqual([4, 0]);
    expect(progress.growth).toBeCloseTo(5 / DROPS_PER_SEED);
    drops(DROPS_PER_SEED - 5);
    expect(progress.grown).toBe(5);
    director.learn('growth');
    expect(progress.grown).toBe(5);
    reload();
    expect([progress.grown, progress.hearts.size]).toEqual([5, 4]);
  });

  it('ignore a broken count of seeds', () => {
    for (const sprouts of [{ seeds: 9, drops: 10 }, { seeds: -1, drops: 0 }, 7, null]) {
      begin({ drops: [1, 2, 3], sprouts: sprouts as never });
      expect(director.progress.grown).toBe(0);
    }
  });
});

describe('seed throw', () => {
  it('finds the flower in view, but not behind a wall, not awake and not too far', () => {
    const seeds = new SeedThrow();
    const heart = { ...goals.hearts[0]!, x: 0, y: 0, z: -30 };
    const feet = { x: 0, y: 0, z: 0 };
    const free = (): boolean => true;
    expect(seeds.aim(feet, 0, 0, [heart], new Set(), free)).toBe(heart);
    expect(seeds.aim(feet, 0, 0, [heart], new Set(), () => false)).toBeUndefined();
    expect(seeds.aim(feet, 0, 0, [heart], new Set([heart.id]), free)).toBeUndefined();
    expect(seeds.aim(feet, 0.4, 0, [heart], new Set(), free)).toBeUndefined();
    expect(seeds.aim({ ...feet, z: THROW.far }, 0, 0, [heart], new Set(), free)).toBeUndefined();
    const flight = seeds.throw(feet, heart);
    expect(seeds.aim(feet, 0, 0, [heart], new Set(), free)).toBeUndefined();
    expect(arc(flight, 0)).toEqual(flight.from);
    expect(arc(flight, 1).z).toBe(-30);
    expect(arc(flight, 0.5).y).toBeGreaterThan(2);
    expect(seeds.update(flight.duration / 2)).toEqual([]);
    expect(seeds.update(flight.duration)).toEqual([heart]);
    expect(seeds.flights).toEqual([]);
  });

  it('plants from afar and costs one seed', () => {
    begin({ gardens: FULL_GARDENS });
    for (const id of ['sense', 'growth', 'throw']) director.learn(id);
    const heart = goals.hearts[12]!;
    player.teleport(heart.x, heart.y + 0.1, heart.z + 24);
    const step = (use = false): void => director.step(STEP, use, false, false, 0, 0);
    step();
    expect(director.prompt).toBe('');
    director.progress.collect(0);
    step();
    expect(director.prompt).toBe('Throw a seed');
    const { carried } = director.progress;
    step(true);
    expect(director.seedThrow.flights.map((flight) => flight.heart)).toEqual([heart]);
    for (let i = 0; i < 90; i++) step();
    expect(director.progress.hearts.has(heart.id)).toBe(true);
    expect(director.progress.carried).toBe(carried - 1);
  });
});

describe('friends of the city', () => {
  it('call the sun drops around, one after another', () => {
    let taken = 0;
    begin();
    events.drop = () => taken++;
    const drop = director.drops[40]!;
    player.teleport(drop.x, drop.y + 3, drop.z);
    const count = director.gather();
    expect(count).toBeGreaterThan(2);
    for (let i = 0; i < 40; i++) director.step(STEP, false, false, false, 0);
    expect(taken).toBeGreaterThan(0);
    expect(taken).toBeLessThan(count);
    for (let i = 0; i < 200; i++) director.step(STEP, false, false, false, 0);
    expect(taken).toBe(count);
  });

  it('are thrown up by flowers that bloom', () => {
    begin({ gardens: FULL_GARDENS });
    const heart = goals.hearts[3]!;
    director.progress.collect(0);
    director.plantAt(heart);
    player.teleport(heart.x + 1.4, heart.y + 0.1, heart.z);
    const rest = { moveX: 0, moveZ: 0, sprint: false, jump: false, jumpHeld: false };
    const idle = { ...rest, interact: false, bicycle: false, sense: false, hint: false };
    const walk = (use = false): void => {
      player.step(STEP, idle, 0, 0);
      director.step(STEP, use, false, false, 0);
    };
    for (let i = 0; i < 40; i++) walk();
    expect(director.prompt).toBe('');
    for (const id of ['sense', 'growth', 'throw', 'catapult']) director.learn(id);
    walk();
    expect(director.prompt).toContain('throw you');
    expect(director.works).toBe(true);
    const from = player.position.y;
    walk(true);
    let top = 0;
    for (let i = 0; i < 160; i++) {
      walk();
      top = Math.max(top, player.position.y - from);
    }
    expect(top).toBeGreaterThan(20);
  });

  it('can give the wide bloom back', () => {
    begin({ gardens: FULL_GARDENS });
    director.progress.collect(0);
    director.plantAt(goals.hearts[5]!);
    for (let i = 0; i < 600; i++) director.bloom.update(STEP);
    const sum = (): number => director.bloom.data.reduce((all, value) => all + value, 0);
    const before = sum();
    for (const id of ['sense', 'growth', 'bloom']) director.learn(id);
    for (let i = 0; i < 600; i++) director.bloom.update(STEP);
    expect(sum()).toBeGreaterThan(before);
    director.prune('bloom');
    expect(Math.abs(sum() - before) / before).toBeLessThan(0.02);
  });
});

it('every skill has a name that fits into the tree', () => {
  for (const { id } of SKILLS) expect(skillOf(id).name.length).toBeLessThanOrEqual(16);
});
