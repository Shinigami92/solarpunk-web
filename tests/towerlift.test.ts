import { beforeAll, describe, expect, it } from 'vitest';
import { createTowerLifts, terracePlaces, type TowerLift } from '../src/gameplay/towers.ts';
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
};
let plan: CityPlan;
let lifts: TowerLift[];
beforeAll(() => {
  plan = createPlan();
  lifts = createTowerLifts(plan);
});

describe('tower lifts', () => {
  it('gives every skyscraper a lift and several terraces', () => {
    const towers = plan.lots.filter(({ roof }) => roof === 'tower');
    expect(lifts).toHaveLength(towers.length);
    for (const lot of towers) expect(terracePlaces(lot).length).toBeGreaterThanOrEqual(2);
  });

  it('starts at a place where the player can stand', () => {
    for (const { foot } of lifts) expect(plan.water.edge.sample(foot.x, foot.z)).toBeGreaterThan(0);
  });

  it('ends on firm ground high above the street', async () => {
    const physics = await Physics.create(plan);
    const wrong: string[] = [];
    for (const { foot, roof, path } of lifts) {
      const player = new Player(physics);
      player.teleport(foot.x, foot.y + 0.1, foot.z);
      player.carry(path, 4);
      for (let t = 0; t < 6; t += STEP) player.step(STEP, IDLE, 0, 0);
      const { x, y, z } = player.position;
      const off = Math.hypot(x - roof.x, z - roof.z);
      if (player.mode !== 'walk' || !player.grounded || Math.abs(y - roof.y) > 0.4 || off > 0.5) {
        wrong.push(
          `${player.mode} ${off.toFixed(1)} m off, ${y.toFixed(1)} instead of ${roof.y.toFixed(1)}`,
        );
      }
    }
    expect(wrong).toEqual([]);
  });
});
