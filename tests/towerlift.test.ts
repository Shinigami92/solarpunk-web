import { beforeAll, describe, expect, it } from 'vitest';
import { createTowerLifts, terracePlaces, type TowerLift } from '../src/gameplay/towers.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { describeTower } from '../src/world/towers/design.ts';
import { onWave, sailWalls, wavesOf } from '../src/world/towers/sails.ts';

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

  it('ends where the player can see the city and walk to the edge', async () => {
    const physics = await Physics.create(plan);
    const trapped: string[] = [];
    for (const { foot, roof } of lifts) {
      let ways = 0;
      // Two ways are enough, so the rest needs no test.
      for (let i = 0; i < 24 && ways < 2; i++) {
        const yaw = (i / 24) * Math.PI * 2;
        const player = new Player(physics);
        player.teleport(roof.x, roof.y + 0.1, roof.z);
        // Straight ahead without climbing: whoever leaves the roof falls.
        for (let t = 0; t < 5 && player.position.y > roof.y - 2; t += STEP) {
          player.step(STEP, { ...IDLE, moveZ: 1, sprint: true }, yaw, 0);
        }
        if (player.position.y <= roof.y - 2) ways++;
      }
      if (ways < 2) trapped.push(`lift at ${foot.x.toFixed(0)}, ${foot.z.toFixed(0)}: ${ways}`);
    }
    expect(trapped).toEqual([]);
  });

  it('has sails on the roofs that nobody walks through, and none where the lift ends', async () => {
    const physics = await Physics.create(plan);
    let waves = 0;
    for (const lot of plan.lots.filter(({ roof }) => roof === 'tower')) {
      const [c, s] = [Math.cos(lot.facing), Math.sin(lot.facing)];
      for (const wave of wavesOf(describeTower(lot))) {
        waves++;
        // Where the wave is as high as the eyes of somebody on the roof
        let t = 0;
        while (onWave(wave, 0, t)[1] < wave.y + 1.6) t += 0.01;
        const [x, y, z] = onWave(wave, 0, t);
        const at = (px: number): [number, number, number] => [
          lot.x + px * c - z * s,
          lot.y + y,
          lot.z + px * s + z * c,
        ];
        physics.surround(...([at(x)[0], at(x)[2]] as const));
        const hit = physics.ray(...at(x - wave.way * 4), wave.way * c, 0, wave.way * s, 6);
        expect(hit).toBeLessThan(5);
      }
      const { roof } = lifts.find(({ foot }) => Math.hypot(foot.x - lot.x, foot.z - lot.z) < 40)!;
      for (const v of sailWalls(lot)) {
        const [dx, dz] = [roof.x - v.x, roof.z - v.z];
        const along = Math.abs(dx * Math.cos(v.angle) + dz * Math.sin(v.angle)) - v.depth / 2;
        const across = Math.abs(dz * Math.cos(v.angle) - dx * Math.sin(v.angle)) - v.width / 2;
        const apart = Math.max(along, across, v.bottom - roof.y - 1.8, roof.y - v.top);
        expect(apart).toBeGreaterThan(0.35);
      }
    }
    expect(waves).toBeGreaterThan(10);
  });
});
