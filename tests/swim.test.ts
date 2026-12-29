import { beforeAll, describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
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
let physics: Physics;
const spots: { x: number; z: number }[] = [];

beforeAll(async () => {
  plan = createPlan();
  physics = await Physics.create(plan);
  // Places in canals, river and lake, with deep water below and open sky above.
  for (let x = -960; x <= 960; x += 43) {
    for (let z = -960; z <= 960; z += 43) {
      // Streets cross the water on bridges.
      if (plan.height.sample(x, z) > -1.7 || plan.streetEdge.sample(x, z) < 4) continue;
      physics.surround(x, z);
      if (physics.ray(x, 40, z, 0, -1, 0, 41.2) === null) spots.push({ x, z });
    }
  }
});

describe('swimming', () => {
  it('keeps the head above the water after a fall', () => {
    expect(spots.length).toBeGreaterThan(20);
    const wrong: string[] = [];
    for (const { x, z } of spots) {
      let splashes = 0;
      const player = new Player(physics, { splash: () => splashes++ });
      player.teleport(x, 12, z);
      let lowest = Infinity;
      for (let t = 0; t < 4; t += STEP) {
        player.step(STEP, IDLE, 0, 0);
        lowest = Math.min(lowest, player.position.y);
      }
      const { position, mode } = player;
      const floats = Math.abs(position.y - CONFIG.swim.float) < 0.2;
      const drift = Math.hypot(position.x - x, position.z - z);
      if (mode !== 'swim' || splashes !== 1 || lowest < -1.83 || !floats || drift > 0.5) {
        wrong.push(`${x}, ${z}: ${mode} at ${position.y.toFixed(2)}, lowest ${lowest.toFixed(2)}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('leads out of the water at every bank', () => {
    const stuck: string[] = [];
    for (const { x, z } of spots) {
      const player = new Player(physics);
      player.teleport(x, 0.5, z);
      const e = plan.water.edge;
      let dry = false;
      for (let t = 0; t < 50 && !dry; t += STEP) {
        const { x: px, z: pz } = player.position;
        const gx = e.sample(px + 3, pz) - e.sample(px - 3, pz);
        const gz = e.sample(px, pz + 3) - e.sample(px, pz - 3);
        const yaw = Math.atan2(-gx, -gz);
        player.step(STEP, { ...IDLE, moveZ: 1, sprint: true }, yaw, 0);
        dry = player.grounded && player.position.y > 0.3;
      }
      const { position } = player;
      if (!dry) {
        stuck.push(
          `${x}, ${z}: ${player.mode} at ${position.x.toFixed(0)}, ${position.y.toFixed(1)}, ${position.z.toFixed(0)}`,
        );
      }
    }
    expect(stuck).toEqual([]);
  });

  it('is turned back by a current at the end of the world', () => {
    let edge: { x: number; z: number } | undefined;
    for (let x = -1000; x <= 1000 && !edge; x += 20) {
      if (plan.height.sample(x, 1090) < -1.6) edge = { x, z: 1040 };
    }
    expect(edge).toBeDefined();
    const player = new Player(physics);
    player.teleport(edge!.x, 0, edge!.z);
    for (let t = 0; t < 60; t += STEP) {
      player.step(STEP, { ...IDLE, moveZ: 1, sprint: true }, Math.PI, 0);
    }
    expect(Math.abs(player.position.z)).toBeLessThan(1110);
  });

  it('dives while looking down and comes up again', () => {
    const wrong: string[] = [];
    for (const { x, z } of spots) {
      const dives: boolean[] = [];
      const player = new Player(physics, { dive: (down) => dives.push(down) });
      player.teleport(x, 0, z);
      const run = (seconds: number, intent: Partial<typeof IDLE>, pitch: number): void => {
        for (let t = 0; t < seconds; t += STEP) player.step(STEP, { ...IDLE, ...intent }, 0, pitch);
      };
      run(1.5, {}, 0);
      run(1.2, { moveZ: 1 }, -1.2);
      const { y } = player.position;
      const under = player.diving && player.mode === 'swim' && y < CONFIG.swim.float - 0.2;
      // Without any key the water carries the diver up slowly.
      run(1.6, {}, 0);
      const rises = player.position.y > y;
      run(3, { jumpHeld: true }, 0);
      const back = !player.diving && Math.abs(player.position.y - CONFIG.swim.float) < 0.2;
      if (!under || !rises || !back || dives.join() !== 'true,false') {
        wrong.push(`${x}, ${z}: ${y.toFixed(2)} ${under} ${rises} ${back} ${dives.join()}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('never swims through the bed', () => {
    for (const { x, z } of spots) {
      const player = new Player(physics);
      player.teleport(x, 0, z);
      for (let t = 0; t < 6; t += STEP) {
        const yaw = Math.sin(t) * 2;
        player.step(STEP, { ...IDLE, moveZ: 1, sprint: true }, yaw, t < 1 ? 0 : -1.3);
        const { position } = player;
        const bed = plan.height.sample(position.x, position.z);
        expect(position.y).toBeGreaterThan(bed - 0.35);
      }
    }
  });
});
