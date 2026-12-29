import { beforeAll, describe, expect, it } from 'vitest';
import { createGoals } from '../src/gameplay/goals.ts';
import { createTowerLifts } from '../src/gameplay/towers.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { buildChunk } from '../src/world/chunk-builder.ts';
import { chunkIndex, chunkKey } from '../src/world/chunks.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { trunksOf } from '../src/world/vegetation/kinds.ts';
import { unpackPlants } from '../src/world/vegetation/packing.ts';
import { scatterChunk } from '../src/world/vegetation/scatter.ts';

const WALK = {
  moveX: 0,
  moveZ: 1,
  sprint: true,
  jumpHeld: false,
  jump: false,
  interact: false,
  bicycle: false,
  sense: false,
  hint: false,
};
let plan: CityPlan;
beforeAll(() => {
  plan = createPlan();
});

describe('tree trunks', () => {
  it('stop the player, also when they arrive after the ground', async () => {
    const physics = await Physics.create(plan);
    const player = new Player(physics);
    const x = -560;
    const z = 40;
    const y = plan.height.sample(x, z - 3);
    /** Smallest distance to the place of the trunk while walking over it. */
    const walk = (): number => {
      let least = Infinity;
      player.teleport(x, plan.height.sample(x, z) + 0.1, z);
      for (let t = 0; t < 1.5; t += 1 / 60) {
        player.step(1 / 60, WALK, 0, 0);
        least = Math.min(least, Math.hypot(player.position.x - x, player.position.z - z + 3));
      }
      return least;
    };
    expect(walk()).toBeLessThan(0.1);
    physics.setTrunks(chunkKey(chunkIndex(x), chunkIndex(z)), [
      { x, y, z: z - 3, radius: 0.4, height: 4 },
    ]);
    expect(walk()).toBeGreaterThan(0.6);
  });

  it('keep away from flowers and seeds', () => {
    const goals = createGoals(plan);
    const blocked: string[] = [];
    for (const [name, room, spots] of [
      ['heart', 1.9, goals.hearts],
      ['seed', 0.5, goals.seeds],
    ] as const) {
      for (const { x, z } of spots) {
        for (const trunk of trunksOf(scatterChunk(plan, chunkIndex(x), chunkIndex(z), true))) {
          const gap = Math.hypot(trunk.x - x, trunk.z - z) - trunk.radius;
          if (gap < room) blocked.push(`${name} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
        }
      }
    }
    expect(blocked).toEqual([]);
  });

  it('leave room in front of the lifts on the roofs', () => {
    const blocked: string[] = [];
    // One in four towers is enough, because a whole chunk takes a while.
    for (const { roof } of createTowerLifts(plan).filter((_, i) => i % 4 === 2)) {
      const chunk = buildChunk(plan, chunkKey(chunkIndex(roof.x), chunkIndex(roof.z)), 1);
      for (const trunk of trunksOf(unpackPlants(chunk.plants))) {
        const near = Math.hypot(trunk.x - roof.x, trunk.z - roof.z) - trunk.radius < 0.9;
        if (near && Math.abs(trunk.y - roof.y) < 3) {
          blocked.push(`${roof.x.toFixed(0)}, ${roof.z.toFixed(0)}`);
        }
      }
    }
    expect(blocked).toEqual([]);
  });
});
