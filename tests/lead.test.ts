import { beforeAll, describe, expect, it } from 'vitest';
import { Lead } from '../src/gameplay/lead.ts';
import { Ways } from '../src/world/life/ways.ts';
import { DISTRICTS, SITES, START } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { GLASS } from '../src/world/towers/hall.ts';

let plan: CityPlan;
let ways: Ways;

beforeAll(() => {
  plan = createPlan();
  ways = new Ways(plan);
}, 60_000);

const spot = (x: number, z: number) => ({ x, y: plan.height.sample(x, z), z });

describe('ways through the city', () => {
  it('lead from every district to every site without a gap', () => {
    const missing: string[] = [];
    let jump = 0;
    let wet = 0;
    for (const from of DISTRICTS)
      for (const to of SITES) {
        const way = ways.find(from, to);
        if (!way) {
          missing.push(`${from.id} to ${to.id}`);
          continue;
        }
        way.points.forEach((point, i) => {
          const next = way.points[i + 1];
          if (next) jump = Math.max(jump, Math.hypot(next.x - point.x, next.z - point.z));
          // Over water only on bridges, which are above it
          if (point.y < 0.2) wet++;
        });
        const last = way.points.at(-1)!;
        expect(Math.hypot(last.x - to.x, last.z - to.z)).toBeLessThan(45);
      }
    expect(missing).toEqual([]);
    expect(jump).toBeLessThan(1.6);
    expect(wet).toBe(0);
  });

  it('go around the hall of the lily', () => {
    const way = ways.find({ x: -60, z: 2 }, { x: 60, z: -2 })!;
    const nearest = Math.min(...way.points.map(({ x, z }) => Math.hypot(x, z)));
    expect(nearest).toBeGreaterThan(GLASS + 1);
  });

  it('are found fast enough for a frame', () => {
    const start = performance.now();
    for (let i = 0; i < 20; i++) ways.find(START, SITES[i % SITES.length]!);
    expect((performance.now() - start) / 20).toBeLessThan(40);
  });
});

describe('light that leads to the goal', () => {
  const STEP = 0.1;
  const walk = (lead: Lead, seconds: number, speed: number, goal = spot(62, 62)): number => {
    let shone = 0;
    for (let t = 0; t < seconds; t += STEP) {
      lead.step(STEP, spot(START.x, START.z), speed, goal, false, true);
      if (lead.shines) shone += STEP;
    }
    return shone;
  };

  it('starts when somebody asks, and ends by itself', () => {
    const lead = new Lead(ways, plan);
    expect(lead.step(STEP, spot(START.x, START.z), 0, spot(62, 62), true, true)).toBe(true);
    expect(lead.shines).toBe(true);
    expect(lead.way!.points.length).toBeGreaterThan(50);
    walk(lead, 14, 4);
    expect(lead.shines).toBe(false);
  });

  it('helps whoever stands still, but not all the time', () => {
    const lead = new Lead(ways, plan);
    // The first light greets a new goal, afterwards it rests.
    expect(walk(lead, 25, 4)).toBeLessThan(13);
    expect(walk(lead, 60, 0)).toBeGreaterThan(8);
    expect(walk(new Lead(ways, plan), 200, 0)).toBeLessThan(70);
  });

  it('keeps quiet in the air, close to the goal and without one', () => {
    const lead = new Lead(ways, plan);
    const here = spot(START.x, START.z);
    expect(lead.step(STEP, here, 0, spot(62, 62), true, false)).toBe(false);
    expect(lead.step(STEP, here, 0, spot(START.x + 9, START.z), true, true)).toBe(false);
    expect(lead.step(STEP, here, 0, undefined, true, true)).toBe(false);
    expect(lead.shines).toBe(false);
  });
});
