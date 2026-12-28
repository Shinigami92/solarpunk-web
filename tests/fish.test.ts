import { beforeAll, describe, expect, it } from 'vitest';
import { Shoals } from '../src/world/life/fish.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

let plan: CityPlan;
beforeAll(() => {
  plan = createPlan();
});

/** Lets the fish swim and calls `check` with everyone that can be seen. */
function watch(
  player: { x: number; y: number; z: number },
  seconds: number,
  swims: boolean,
  check?: (fish: Shoals['critters']) => void,
): Shoals {
  const shoals = new Shoals(plan, 1);
  for (let t = 0; t < seconds; t += 1 / 30) {
    shoals.update(player, 1 / 30, swims);
    check?.(shoals.critters.filter(({ scale }) => scale > 0));
  }
  return shoals;
}

describe('fish', () => {
  it.each([
    ['river', -305, -93],
    ['canal', -262, 57],
    ['sea', 330, 1035],
  ])('swim between the bed and the surface of the %s', (_, x, z) => {
    let seen = 0;
    const wrong: string[] = [];
    watch({ x, y: 2, z }, 60, false, (fish) => {
      seen = Math.max(seen, fish.length);
      for (const { x: fx, y, z: fz } of fish) {
        const bed = plan.height.sample(fx, fz);
        if (y > -0.1 || y < bed || bed > -0.7) wrong.push(`${fx}, ${y}, ${fz} over ${bed}`);
      }
    });
    expect(seen).toBeGreaterThan(20);
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it('stay away from land', () => {
    expect(watch({ x: 372, y: 10, z: -534 }, 5, false).critters.every((c) => c.scale === 0)).toBe(
      true,
    );
  });

  it('flee from a diver', () => {
    const shoals = watch({ x: -305, y: 2, z: -93 }, 10, false);
    const one = shoals.critters.find(({ scale }) => scale > 0)!;
    const diver = { x: one.x + 1, y: one.y - 0.5, z: one.z };
    for (let t = 0; t < 1; t += 1 / 30) shoals.update(diver, 1 / 30, true);
    expect(Math.hypot(one.x - diver.x, one.z - diver.z)).toBeGreaterThan(1.8);
  });
});
