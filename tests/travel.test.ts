import { describe, expect, it } from 'vitest';
import { createGoals } from '../src/gameplay/goals.ts';
import { arrivalAt } from '../src/gameplay/travel.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { chunkIndex, chunkKey } from '../src/world/chunks.ts';
import { SITES } from '../src/world/plan/layout.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { trunksOf } from '../src/world/vegetation/kinds.ts';
import { scatterChunk } from '../src/world/vegetation/scatter.ts';

const plan = createPlan();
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

describe('travelling', () => {
  it('ends on free ground next to every flower and site, with a way to go on', async () => {
    const physics = await Physics.create(plan);
    const wrong: string[] = [];
    for (const heart of [...createGoals(plan).hearts, ...SITES]) {
      const { x, y, z, yaw } = arrivalAt(plan, heart);
      const cx = chunkIndex(x);
      const cz = chunkIndex(z);
      physics.setTrunks(chunkKey(cx, cz), trunksOf(scatterChunk(plan, cx, cz, true)));
      const player = new Player(physics);
      player.teleport(x, y, z);
      for (let i = 0; i < 30; i++) player.step(1 / 60, IDLE, yaw, 0);
      const { position } = player;
      const name = `${heart.x.toFixed(0)}, ${heart.z.toFixed(0)}`;
      if (Math.hypot(position.x - x, position.z - z) > 0.3) wrong.push(`${name}: pushed away`);
      if (!player.grounded || Math.abs(position.y - y) > 0.6) wrong.push(`${name}: not on ground`);
      let far = 0;
      for (let i = 0; i < 8 && far < 6; i++) {
        player.teleport(x, y, z);
        for (let t = 0; t < 2; t += 1 / 60) {
          player.step(1 / 60, { ...IDLE, moveZ: 1, sprint: true }, (i / 8) * Math.PI * 2, 0);
        }
        far = Math.max(far, Math.hypot(player.position.x - x, player.position.z - z));
      }
      if (far < 6) wrong.push(`${name}: no way out`);
    }
    expect(wrong).toEqual([]);
  });
});
