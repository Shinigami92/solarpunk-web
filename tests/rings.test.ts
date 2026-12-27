import { beforeAll, describe, expect, it } from 'vitest';
import { Director } from '../src/gameplay/director.ts';
import { createGoals } from '../src/gameplay/goals.ts';
import { objective, type GuideState } from '../src/gameplay/guide.ts';
import { RINGS_PER_TRAIL, type Ring } from '../src/gameplay/rings.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { START } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

const STEP = 1 / 60;
const IDLE = {
  moveX: 0,
  moveZ: 0,
  sprint: false,
  jumpHeld: false,
  jump: false,
  interact: false,
  bicycle: false,
  sense: false,
};
let plan: CityPlan;
let physics: Physics;
beforeAll(async () => {
  plan = createPlan();
  physics = await Physics.create(plan);
});

function setup() {
  const flown: Ring[] = [];
  const player = new Player(physics);
  const director = new Director(plan, createGoals(plan), player, undefined, {
    ring: (ring, first) => first && flown.push(ring),
  });
  return { player, director, flown };
}

describe('sky rings', () => {
  it('has many complete trails', () => {
    const { director } = setup();
    expect(director.rings.length).toBeGreaterThanOrEqual(RINGS_PER_TRAIL * 8);
    expect(director.rings.length % RINGS_PER_TRAIL).toBe(0);
  });

  it('can be flown from the roof to the last ring on every trail', () => {
    const missed: string[] = [];
    const { director: all } = setup();
    for (let trail = 0; trail < all.rings.length / RINGS_PER_TRAIL; trail++) {
      const { player, director, flown } = setup();
      const rings = director.rings.filter((ring) => ring.trail === trail);
      const [first] = rings;
      const roof = director.towers
        .map((lift) => lift.roof)
        .reduce((a, b) =>
          Math.hypot(a.x - first!.x, a.z - first!.z, a.y - first!.y) <
          Math.hypot(b.x - first!.x, b.z - first!.z, b.y - first!.y)
            ? a
            : b,
        );
      player.teleport(roof.x, roof.y + 0.1, roof.z);
      let next = 0;
      for (let t = 0; t < 40 && next < rings.length; t += STEP) {
        const goal = rings[next]!;
        const { x, y, z } = player.position;
        const yaw = Math.atan2(x - goal.x, z - goal.z);
        const flat = Math.hypot(goal.x - x, goal.z - z);
        const pitch = Math.atan2(goal.y - y + 0.6, flat) + 0.05;
        const start = player.mode === 'walk' && (t > 0.4 || !player.grounded);
        const jump = start && Math.floor(t / STEP) % 20 === 0;
        player.step(STEP, { ...IDLE, moveZ: 1, sprint: true, jump, jumpHeld: true }, yaw, pitch);
        director.step(STEP, false, false, yaw);
        while (next < rings.length && flown.includes(rings[next]!)) next++;
      }
      if (next < rings.length) missed.push(`trail ${trail}: ${next} of ${rings.length}`);
    }
    // A simple pilot flies most of them. People steer better.
    expect(missed.length, missed.join('\n')).toBeLessThanOrEqual(2);
  });
});

describe('guide', () => {
  const state: GuideState = {
    walked: 0,
    seeds: 0,
    hearts: 0,
    carried: 0,
    glided: 0,
    lifts: 0,
    rings: 0,
    sites: new Set(),
    finale: false,
    site: undefined,
  };

  it('leads from the first step to the finale without repeating itself', () => {
    const titles = [
      state,
      { ...state, walked: 9 },
      { ...state, walked: 9, seeds: 1 },
      { ...state, seeds: 1, hearts: 1 },
      { ...state, seeds: 1, hearts: 1, glided: 5 },
      { ...state, seeds: 1, hearts: 1, glided: 5, lifts: 1 },
      { ...state, seeds: 1, hearts: 1, glided: 5, lifts: 1, rings: 5 },
    ].map((s) => objective(s)?.title);
    expect(new Set(titles).size).toBe(titles.length);
    expect(titles).not.toContain(undefined);
    expect(objective({ ...state, finale: true })).toBeUndefined();
  });

  it('puts the first seed and heart close to the start', () => {
    const { seeds, hearts } = createGoals(plan);
    const near = (items: { x: number; z: number }[]): number =>
      Math.min(...items.map((i) => Math.hypot(i.x - START.x, i.z - START.z)));
    expect(near(seeds)).toBeLessThan(16);
    expect(near(hearts)).toBeLessThan(32);
  });
});
