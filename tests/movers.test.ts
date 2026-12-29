import { beforeAll, describe, expect, it } from 'vitest';
import type { Intent } from '../src/player/input.ts';
import { Movers, type Moving } from '../src/player/movers.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

const STEP = 1 / 60;
const IDLE: Intent = {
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
beforeAll(async () => {
  plan = createPlan();
  physics = await Physics.create(plan);
});

/** Lets something travel in a curve high above the fields with the player on its back. */
function travel(vehicle: Moving, above: number, seconds: number) {
  const player = new Player(physics);
  const movers = new Movers(physics, [vehicle]);
  player.teleport(vehicle.x, vehicle.y + above, vehicle.z);
  let turned = 0;
  const step = (moves: boolean): void => {
    if (moves) {
      vehicle.angle += 0.2 * STEP;
      vehicle.x += Math.sin(vehicle.angle) * 6 * STEP;
      vehicle.z += Math.cos(vehicle.angle) * 6 * STEP;
      vehicle.y += 0.3 * STEP;
    }
    turned += movers.update(player);
    player.step(STEP, IDLE, 0, 0);
  };
  for (let i = 0; i < 60; i++) step(false);
  for (let t = 0; t < seconds; t += STEP) step(true);
  return { player, movers, turned };
}

describe('moving vehicles', () => {
  it.each([
    { kind: 'tram', length: 9.2, width: 2.5, above: 3.6 },
    { kind: 'airship', length: 54, width: 16, above: 6 },
  ])('carries the player on a $kind', ({ above, ...rest }) => {
    const vehicle = { ...rest, x: -120, y: 90, z: 560, angle: 0.4 };
    const { player, movers, turned } = travel(vehicle, above, 6);
    expect(movers.riding).toBe(rest.kind);
    expect(player.grounded).toBe(true);
    expect(Math.hypot(player.position.x - vehicle.x, player.position.z - vehicle.z)).toBeLessThan(
      0.6,
    );
    expect(player.position.y - vehicle.y).toBeGreaterThan(2.9);
    expect(turned).toBeCloseTo(1.2, 1);
    // Whoever falls off returns to where the ride began, not into empty air.
    expect(player.safe).toEqual({ x: -120, y: 90 + above, z: 560 });
  });

  it('is solid from the side', () => {
    // A flat street without furniture, because the roof can be climbed from a slope.
    const x = 470;
    const z = 290;
    const y = plan.height.sample(x, z);
    const vehicle = { kind: 'tram', length: 9.2, width: 2.5, x, y, z, angle: 0 };
    const player = new Player(physics);
    const movers = new Movers(physics, [vehicle]);
    player.teleport(x + 4, plan.height.sample(x + 4, z) + 0.1, z);
    for (let i = 0; i < 180; i++) {
      movers.update(player);
      player.step(STEP, { ...IDLE, moveZ: 1 }, Math.PI / 2, 0);
    }
    expect(player.position.x - x).toBeGreaterThan(1.4);
    expect(player.position.x - x).toBeLessThan(2);
  });

  it.each([
    { name: 'pushes the player gently aside', wall: false, least: 0.9, most: 1.2 },
    { name: 'passes through somebody who has no room', wall: true, least: 0.3, most: 0.6 },
  ])('of the turntable $name', async ({ wall, least, most }) => {
    // The vehicles of the other tests still stand in their world.
    const empty = await Physics.create(plan);
    const x = 470;
    const z = 290;
    const y = plan.height.sample(x, z);
    const wagon = { kind: 'wagon', length: 2.62, width: 1.44, x, y, z: z - 5, angle: 0 };
    // A tram stands so close that nobody fits between it and the wagon.
    const tram = { kind: 'tram', length: 9.2, width: 2.5, x: x + 2.05, y, z, angle: 0 };
    const player = new Player(empty);
    const movers = new Movers(empty, wall ? [wagon, tram] : [wagon]);
    player.teleport(x + 0.35, plan.height.sample(x + 0.35, z) + 0.1, z);
    for (let i = 0; i < 30; i++) {
      movers.update(player);
      player.step(STEP, IDLE, 0, 0);
    }
    let fastest = 0;
    for (let i = 0; i < 150; i++) {
      wagon.z += 4 * STEP;
      const before = { ...player.position };
      movers.update(player);
      player.step(STEP, IDLE, 0, 0);
      const { x: px, y: py, z: pz } = player.position;
      fastest = Math.max(fastest, Math.hypot(px - before.x, py - before.y, pz - before.z));
    }
    expect(fastest).toBeLessThan(0.12);
    expect(Math.abs(player.position.y - y)).toBeLessThan(0.3);
    const aside = player.position.x - x;
    expect(aside).toBeGreaterThan(least);
    expect(aside).toBeLessThan(most);
    // Nobody is stuck afterwards.
    const from = player.position.z;
    for (let i = 0; i < 60; i++) {
      movers.update(player);
      player.step(STEP, { ...IDLE, moveZ: 1 }, 0, 0);
    }
    expect(Math.abs(player.position.z - from)).toBeGreaterThan(2);
  });
});
