import { beforeAll, describe, expect, it } from 'vitest';
import { Director } from '../src/gameplay/director.ts';
import { createGoals, type Goals } from '../src/gameplay/goals.ts';
import { LESSONS, type LessonId } from '../src/gameplay/lessons.ts';
import type { Storage } from '../src/gameplay/state.ts';
import type { Intent } from '../src/player/input.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { START } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

const STEP = 1 / 60;
const REST: Intent = {
  moveX: 0,
  moveZ: 0,
  sprint: false,
  jump: false,
  jumpHeld: false,
  interact: false,
  bicycle: false,
  sense: false,
  hint: false,
};

let plan: CityPlan;
let goals: Goals;
let physics: Physics;

beforeAll(async () => {
  plan = createPlan();
  goals = createGoals(plan);
  physics = await Physics.create(plan);
});

function memory(data = new Map<string, string>()): Storage {
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

function game(storage = memory()) {
  const player = new Player(physics);
  const learned: LessonId[] = [];
  const gifts: string[] = [];
  const missing: string[] = [];
  const director = new Director(plan, goals, player, storage, {
    lesson: (id) => learned.push(id),
    gear: (gear) => gifts.push(gear),
  });
  player.teleport(START.x, plan.height.sample(START.x, START.z) + 0.1, START.z);
  let yaw: number = START.yaw;
  let pitch = -0.05;
  const step = (intent: Partial<Intent> = {}): void => {
    const all = { ...REST, ...intent };
    player.step(STEP, all, yaw, pitch);
    director.step(STEP, all.interact, false, false, yaw);
  };
  const look = (to: number, up = -0.05): void => {
    yaw = to;
    pitch = up;
  };
  const face = ({ x, y, z }: { x: number; y: number; z: number }, up = 0): void => {
    const { position } = player;
    const far = Math.hypot(x - position.x, z - position.z);
    look(
      Math.atan2(position.x - x, position.z - z),
      Math.atan2(y - position.y + up, Math.max(1, far)),
    );
  };
  const current = (): LessonId | undefined => director.lessons.current?.id;
  /** Repeats something until the lesson is over. Returns the seconds that it took. */
  const until = (id: LessonId, action: (time: number) => void, limit = 60): number => {
    expect(current()).toBe(id);
    let time = 0;
    for (; current() === id && time < limit; time += STEP) action(time);
    expect(current()).not.toBe(id);
    return time;
  };
  return { player, director, learned, gifts, missing, step, look, face, current, until };
}

describe('lessons', () => {
  it('lead a new player to the first flight, one after the other', () => {
    const { player, director, learned, gifts, step, look, face, until } = game();
    until('look', (t) => {
      look(START.yaw + Math.sin(t * 2) * 0.8);
      step();
    });
    const goal = (): { x: number; y: number; z: number } => director.lessonGoal!;
    until('walk', () => {
      face(goal());
      step({ moveZ: 1 });
    });
    // Whoever is quick may pick up the seed before that is the lesson.
    until('run', (t) => {
      if (director.lessonGoal) face(goal());
      step({ moveZ: 1, sprint: true, jump: t > 0.5 && t < 0.52 });
    });
    until('seed', () => {
      if (director.lessonGoal) face(goal());
      step({ moveZ: 1 });
    });
    expect(player.gear.has('bicycle')).toBe(false);
    step({ bicycle: true });
    expect(player.mode).toBe('walk');
    until('plant', () => {
      if (!director.lessonGoal) return step();
      face(goal());
      const { x, z } = player.position;
      const near = Math.hypot(goal().x - x, goal().z - z) < 1.8;
      step(near ? { interact: true } : { moveZ: 1 });
    });
    expect(gifts).toEqual(['bicycle']);

    step({ bicycle: true });
    expect(player.mode).toBe('ride');
    until('ride', () => {
      face(goal());
      step({ moveZ: 1, sprint: true });
    });
    until('map', () => {
      director.lessons.practice.maps = 1;
      step();
    });
    // The way to the skyscraper needs no wing.
    const seed = goal();
    expect(Math.hypot(seed.x - START.x, seed.z - START.z)).toBeLessThan(420);
    expect(Math.abs(seed.y - plan.height.sample(seed.x, seed.z))).toBeLessThan(1);
    until('next', () => {
      player.teleport(seed.x, seed.y + 0.1, seed.z);
      step();
    });
    const { heart, tower } = director.school;
    expect(goal()).toMatchObject({ x: heart.x, z: heart.z });
    player.teleport(heart.x + 1.4, heart.y + 0.1, heart.z);
    until('tower', (t) => step({ interact: t > 0.1 && t < 0.13 }));
    expect(goal()).toMatchObject({ x: tower.foot.x, z: tower.foot.z });
    player.teleport(tower.foot.x, tower.foot.y + 0.1, tower.foot.z);
    expect(player.gear.has('glider')).toBe(false);
    until('lift', (t) => step({ interact: t > 0.1 && t < 0.13 }), 20);
    expect(gifts).toEqual(['bicycle', 'glider']);
    expect(player.position.y).toBeGreaterThan(tower.foot.y + 60);

    // Whoever lands too early hears about the lift.
    const { x: rx, y: ry, z: rz } = player.position;
    expect(director.landed).toBe(false);
    player.teleport(heart.x + 3, heart.y + 0.1, heart.z);
    expect(director.landed).toBe(true);
    expect(goal()).toMatchObject({ x: tower.foot.x, z: tower.foot.z });
    player.teleport(rx, ry, rz);

    let ring = goal();
    until('fly', (t) => {
      if (player.mode !== 'glide') face(ring);
      step({ moveZ: 1, sprint: true, jump: t > 0.6 && player.mode === 'walk' && !player.grounded });
    });
    until('dive', () => {
      face(ring);
      look(Math.atan2(player.position.x - ring.x, player.position.z - ring.z), -0.8);
      step({ moveZ: 1 });
    });
    until('climb', () => {
      look(Math.atan2(player.position.x - ring.x, player.position.z - ring.z), 0.5);
      step({ moveZ: 1 });
    });
    until(
      'ring',
      () => {
        // Back to the roof whenever the flight has ended.
        if (player.mode !== 'glide') {
          const { x, y, z } = tower.roof;
          player.teleport(x, y + 25, z);
          for (let i = 0; i < 20; i++) step();
          step({ jump: true });
        }
        ring = goal();
        face(ring);
        step({ moveZ: 1 });
      },
      90,
    );
    expect(learned).toEqual(LESSONS.map(({ id }) => id));
    expect(director.lessons.finished).toBe(true);
    expect(director.lessonGoal).toBeUndefined();
  });

  it('can be skipped, and then the player owns everything', () => {
    const { director, player, step } = game();
    director.skipLessons();
    expect(director.lessons.finished).toBe(true);
    for (let i = 0; i < 30; i++) step();
    step({ bicycle: true });
    expect(player.mode).toBe('ride');
  });

  it('are saved, and older saves know everything', () => {
    const data = new Map<string, string>();
    const { director } = game(memory(data));
    director.lessons.step = 6;
    director.give('bicycle');
    director.save(0);
    const next = game(memory(data)).director;
    next.restore();
    expect(next.lessons.current?.id).toBe('map');
    expect([...next.progress.gear]).toEqual(['bicycle']);

    const save = JSON.parse(data.get('solarpunk-city')!) as Record<string, unknown>;
    delete save.gear;
    delete save.lessons;
    data.set('solarpunk-city', JSON.stringify({ ...save, seeds: [1, 2] }));
    const old = game(memory(data)).director;
    old.restore();
    expect(old.lessons.finished).toBe(true);
    expect([...old.progress.gear].toSorted()).toEqual(['bicycle', 'glider']);
  });

  it('count only new deeds when they are repeated', () => {
    const { director, step } = game();
    for (const id of [1, 2, 3]) director.progress.collect(id);
    director.progress.plant(5);
    director.skipLessons();
    director.repeatLessons();
    step();
    expect(director.lessons.current?.id).toBe('look');
    expect(director.lessons.practice.hearts).toBe(0);
    expect(director.progress.gear.size).toBe(2);
  });
});
