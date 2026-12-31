import { beforeAll, describe, expect, it } from 'vitest';
import { createGoals } from '../src/gameplay/goals.ts';
import { Progress, type Storage } from '../src/gameplay/state.ts';
import { Hide, HIDERS, hidingPlaces } from '../src/gameplay/wishes/hide.ts';
import { WISHES, Wishes, type Body, type Spot, type WishId } from '../src/gameplay/wishes/index.ts';
import { SUN } from '../src/gameplay/wishes/landing.ts';
import { Race } from '../src/gameplay/wishes/race.ts';
import { Soup } from '../src/gameplay/wishes/soup.ts';
import { BELLS, Tune } from '../src/gameplay/wishes/tune.ts';
import { Watch } from '../src/gameplay/wishes/watch.ts';
import { Actors } from '../src/world/life/actors.ts';
import { Couriers } from '../src/world/life/couriers.ts';
import { Crowd } from '../src/world/life/crowd.ts';
import type { NeighbourId } from '../src/world/life/neighbours.ts';
import { FreeSpace } from '../src/world/life/places.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

const STEP = 1 / 60;
let plan: CityPlan;
let crowd: Crowd;
let free: FreeSpace;
let couriers: Couriers;

beforeAll(() => {
  plan = createPlan();
  free = new FreeSpace(plan);
  crowd = new Crowd(plan, new Actors(), 1, free);
  couriers = new Couriers(plan, free);
}, 120_000);

const memory = (): Storage => {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
};

function begin(who: NeighbourId, progress = new Progress(createGoals(plan))) {
  const log: string[] = [];
  const wishes = new Wishes(
    plan,
    free,
    crowd.neighbours,
    progress,
    (from, to) => couriers.wayTo(from, to),
    {
      cue: (kind) => log.push(kind),
      say: (title) => log.push(title),
      begun: (id) => log.push(`begun ${id}`),
      granted: (id, _, __, first) => log.push(`granted ${id} ${first}`),
    },
  );
  const person = wishes.of(who);
  const body: Body = { ...person, vx: 0, vy: 0, vz: 0, mode: 'walk', grounded: true, yaw: 0 };
  const step = (more: Partial<Body> = {}, seconds = STEP): void => {
    Object.assign(body, more);
    for (let t = 0; t < seconds; t += STEP) wishes.step(STEP, body);
  };
  /** Moves in a straight line at a steady speed. */
  const go = (to: Spot, speed: number, more: Partial<Body> = {}): void => {
    Object.assign(body, more);
    for (let i = 0; i < 60_000 && wishes.task; i++) {
      const [dx, dz] = [to.x - body.x, to.z - body.z];
      const away = Math.hypot(dx, dz);
      if (away < 0.5) return;
      Object.assign(body, { vx: (dx / away) * speed, vz: (dz / away) * speed, y: to.y });
      body.x += body.vx * STEP;
      body.z += body.vz * STEP;
      wishes.step(STEP, body);
    }
  };
  wishes.talk(person);
  return { wishes, progress, person, body, step, go, log };
}

describe('neighbours with a wish', () => {
  it('stand at places where nobody else is, all over the city', () => {
    expect(crowd.neighbours).toHaveLength(9);
    const others = crowd.residents.filter(({ neighbour, rank }) => !neighbour && rank <= 1);
    // Mira stands on the floor of the hall, which tests/hall.test.ts looks at.
    const outside = crowd.neighbours.filter(({ id }) => id !== 'mira');
    const wrong = outside.filter(({ x, y, z }) => {
      const ground = Math.abs(plan.height.sample(x, z) - y) < 1e-5 && y > 0.5;
      const crowded = others.some(
        (other) => other.role !== 'walk' && Math.hypot(other.x - x, other.z - z) < 0.9,
      );
      return !ground || crowded;
    });
    expect(wrong).toEqual([]);
    expect(new Set(WISHES.map(({ who }) => who)).size).toBe(WISHES.length);
  });

  it('hides children behind houses, and each one can be found', () => {
    const { wishes, step, log } = begin('tilda');
    const { task } = wishes;
    expect(task).toBeInstanceOf(Hide);
    const { hiders } = task as Hide;
    expect(hiders).toHaveLength(HIDERS);
    expect(hidingPlaces(plan, free, wishes.of('tilda')).length).toBeGreaterThan(12);
    step({}, 8);
    expect(log.filter((entry) => entry === 'giggle').length).toBeGreaterThan(1);
    task!.help!({
      ...wishes.of('tilda'),
      vx: 0,
      vy: 0,
      vz: 0,
      mode: 'walk',
      grounded: true,
      yaw: 0,
    });
    expect(task!.text).toMatch(/whispers.* m to the /);
    for (const { x, y, z } of hiders) step({ x, y, z });
    expect(log.at(-1)).toBe('granted hide true');
  });

  it('lets Noor play tunes that have to be repeated', () => {
    const { wishes, step, log } = begin('noor');
    const tune = wishes.task as Tune;
    expect(wishes.bells).toHaveLength(BELLS);
    /** Stands in front of a bell and looks at it. */
    const touch = (bell: number): void => {
      const { x, y, z } = wishes.bells[bell]!;
      const noor = wishes.of('noor');
      const [dx, dz] = [x - noor.x, z - noor.z];
      const far = Math.hypot(dx, dz);
      step({
        x: x + (dx / far) * 1.2,
        y,
        z: z + (dz / far) * 1.2,
        yaw: Math.atan2(dx, dz),
      });
      expect(tune.prompt).toMatch(/^Ring the .* bell$/);
      expect(tune.use()).toBe(true);
    };
    // The bells stand behind somebody who talks to Noor, so the first tune waits.
    const { x, y, z, yaw } = wishes.of('noor');
    const place = { x: x + Math.sin(yaw) * 1.5, y, z: z + Math.cos(yaw) * 1.5 };
    for (let i = 0; i < 300; i++) step({ ...place, yaw });
    expect(tune.text).toMatch(/^Turn around/);
    step({ ...place, yaw: yaw + Math.PI });
    const listen = (): void => {
      for (let i = 0; i < 900 && !tune.text.startsWith('Your turn'); i++) step();
      expect(tune.text).toMatch(/^Your turn/);
    };
    listen();
    touch((tune.tune[0]! + 1) % BELLS);
    expect(log.at(-1)).toBe('wrong');
    for (let round = 0; round < 3; round++) {
      listen();
      for (const bell of tune.tune.slice()) touch(bell);
      step({}, 1);
    }
    expect(log.at(-1)).toBe('granted tune true');
  });

  it('rings the bell that the player looks at, not the closest one', () => {
    const { wishes, step, log } = begin('noor');
    const tune = wishes.task as Tune;
    const noor = wishes.of('noor');
    step({ x: noor.x, y: noor.y, z: noor.z, yaw: noor.yaw + Math.PI });
    for (let i = 0; i < 900 && !tune.text.startsWith('Your turn'); i++) step();
    const [near, meant] = [wishes.bells[3]!, wishes.bells[4]!];
    // One metre in front of the blue bell
    const x = near.x + (noor.x - near.x) * 0.3;
    const z = near.z + (noor.z - near.z) * 0.3;
    step({ x, y: near.y, z, yaw: Math.atan2(x - meant.x, z - meant.z) });
    expect(tune.prompt).toBe('Ring the violet bell');
    expect(log).not.toContain('wrong');
  });

  it('keeps soup in the bowl for somebody who moves gently, but not for a hurry', () => {
    const calm = begin('oskar');
    const soup = calm.wishes.task as Soup;
    const start = calm.wishes.of('oskar');
    const way = couriers.wayTo(start, soup.goal)!;
    expect(way.run.at(-1)!).toBeGreaterThan(180);
    // Gently up to a good speed
    for (let speed = 0; speed < 8; speed += 0.1) calm.step({ vx: speed });
    for (const spot of way.path) {
      const { vx, vz } = calm.body;
      calm.step({ ...spot, y: soup.goal.y, vx, vz }, 0.12);
    }
    expect(soup.full).toBeGreaterThan(90);
    calm.step({ x: soup.goal.x - 1, y: soup.goal.y, z: soup.goal.z });
    expect(calm.log.at(-1)).toBe('granted soup true');

    const wild = begin('oskar');
    for (let i = 0; i < 40 && wild.wishes.task; i++) wild.step({ vx: i % 2 ? 13 : -13 }, 0.4);
    expect(wild.log).toContain('spill');
    expect(wild.log.at(-1)).toBe('Too little is left');

    // The soup stays warm for somebody who still reads.
    const slow = begin('oskar');
    slow.step({}, 200);
    expect(slow.wishes.task).toBeInstanceOf(Soup);
    slow.step({ x: slow.body.x + 4 });
    slow.step({}, 200);
    expect(slow.log.at(-1)).toBe('The soup is cold');
  });

  it('races on the ground only, and a good rider can win', () => {
    const good = begin('jun');
    const race = good.wishes.task as Race;
    const way = couriers.wayTo(good.person, { ...race.goal })!;
    good.step({ mode: 'ride' }, 3.2);
    for (const spot of way.path) if (good.wishes.task) good.go(spot, 12.5);
    expect(good.log).toContain('go');
    expect(good.log.at(-1)).toBe('granted race true');

    const slow = begin('jun');
    slow.step({ mode: 'ride' }, 120);
    expect(slow.log.at(-1)).toBe('The drone was faster');
    const cheat = begin('jun');
    cheat.step({ mode: 'ride' }, 4);
    cheat.step({ mode: 'glide' });
    expect(cheat.log.at(-1)).toBe('That does not count');
  });

  it('lets the player dive for the watch and bring it back', () => {
    const { wishes, step, log } = begin('ada');
    const { lost } = wishes.task as Watch;
    expect(plan.height.sample(lost!.x, lost!.z)).toBeLessThan(-2.4);
    const { x, y, z } = lost!;
    step({ x, y: -1.3, z, mode: 'swim', grounded: false }, 1);
    const above = (wishes.task as Watch).lost;
    // From the surface it can't be reached where the water is deep.
    expect(above === undefined).toBe(-1.3 + 0.6 - y < 2.1);
    step({ y });
    expect((wishes.task as Watch).lost).toBeUndefined();
    step({ ...wishes.of('ada') });
    expect(log.at(-1)).toBe('granted watch true');
  });

  it('counts only landings on the sun that end a flight', () => {
    const { wishes, step, log } = begin('lea');
    const { sun } = wishes;
    step({ ...sun, mode: 'walk', grounded: true }, 1);
    expect(wishes.task).toBeDefined();
    step({ x: sun.x + SUN + 5, y: sun.y + 40, z: sun.z, mode: 'glide', grounded: false }, 6);
    step({ y: sun.y, mode: 'walk', grounded: true });
    expect(log.at(-1)).toBe('Almost');
    step({ x: sun.x, y: sun.y + 40, mode: 'glide', grounded: false }, 6);
    step({ x: sun.x + 2, y: sun.y, mode: 'walk', grounded: true });
    expect(log.at(-1)).toBe('granted landing true');
  });

  it('steps back at riddles, and leaves the screen when nothing is urgent', () => {
    const progress = new Progress(createGoals(plan));
    const { wishes, person } = begin('emil', progress);
    wishes.talk(person);
    const far = { x: person.x + 300, z: person.z };
    expect(wishes.shown(person, false)).toBe(wishes.task);
    expect(wishes.shown(person, true)).toBeUndefined();
    expect(wishes.shown(far, false)).toBeUndefined();
    // With the picture in the bag, there is a way to go.
    progress.cards.add('ducks');
    expect(wishes.shown(far, false)).toBe(wishes.task);
    expect(wishes.shown(far, true)).toBeUndefined();

    // Soup gets cold, riddles do not.
    const cook = WISHES.find(({ id }) => id === 'soup')!;
    const soup = begin(cook.who);
    soup.wishes.talk(soup.person);
    expect(soup.wishes.task).toBeInstanceOf(Soup);
    expect(soup.wishes.shown(soup.person, true)).toBe(soup.wishes.task);
  });

  it('gives a seed for each wish, once, and remembers it', () => {
    const progress = new Progress(createGoals(plan));
    const { wishes, log, person } = begin('emil', progress);
    expect(wishes.talk(person)).toMatch(/wait/);
    progress.cards.add('ducks');
    const before = progress.carried;
    wishes.talk(person);
    expect(log.at(-1)).toBe('granted card true');
    expect(progress.carried).toBe(before + 1);
    expect(wishes.waiting).toHaveLength(WISHES.length - 1);
    expect(wishes.talk(person)).toMatch(/four/);
    const storage = memory();
    progress.save(storage);
    const next = new Progress(createGoals(plan));
    next.load(storage);
    expect([...next.wishes]).toEqual<WishId[]>(['card']);
    next.clear();
    expect(next.wishes.size).toBe(0);
  });
});
