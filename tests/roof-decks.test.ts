import { beforeAll, describe, expect, it } from 'vitest';
import { createGoals, type Goals } from '../src/gameplay/goals.ts';
import { addDecks } from '../src/player/decks.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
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
  hint: false,
};
let plan: CityPlan;
let goals: Goals;
let physics: Physics;

beforeAll(async () => {
  plan = createPlan();
  goals = createGoals(plan);
  physics = await Physics.create(plan);
  addDecks(physics, goals.decks);
}, 120_000);

/** Runs straight at the next bud. Returns the lowest place of the feet, and how close it gets. */
function run(from: number, sprint: boolean, aside: number): { low: number; close: number } {
  const [a, b] = [goals.vine[from]!, goals.vine[from + 1]!];
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  const [nx, nz] = [-(b.z - a.z) / far, (b.x - a.x) / far];
  const player = new Player(physics);
  physics.surround(a.x, a.z);
  player.teleport(a.x + nx * aside, a.y + 0.1, a.z + nz * aside);
  let low = Infinity;
  let close = Infinity;
  let stuck = 0;
  for (let time = 0; time < 14 && close > 2; time += STEP) {
    const { x, z } = player.position;
    const yaw = Math.atan2(x - b.x, z - b.z);
    // Whoever stands before a wall jumps.
    const jump = stuck > 0.25;
    if (jump) stuck = 0;
    player.step(STEP, { ...IDLE, moveZ: 1, sprint, jump, jumpHeld: false }, yaw, 0);
    const after = player.position;
    stuck = Math.hypot(after.x - x, after.z - z) < 1.5 * STEP ? stuck + STEP : 0;
    low = Math.min(low, after.y);
    close = Math.min(close, Math.hypot(after.x - b.x, after.z - b.z));
  }
  return { low, close };
}

describe('decks between the roofs of the great vine', () => {
  it('close every slit on the straight way', () => {
    expect(goals.decks).toHaveLength(goals.vine.length - 1);
    for (let i = 0; i < goals.vine.length - 1; i++)
      for (const sprint of [false, true])
        for (const aside of [-0.8, 0, 0.8]) {
          const { low, close } = run(i, sprint, aside);
          const floor = Math.min(goals.vine[i]!.y, goals.vine[i + 1]!.y);
          expect(low, `bud ${i + 1}, ${aside} m aside`).toBeGreaterThan(floor - 0.6);
          expect(close, `bud ${i + 1}, ${aside} m aside`).toBeLessThan(2);
        }
  });
});
