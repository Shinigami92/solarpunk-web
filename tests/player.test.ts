import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Intent } from '../src/player/input.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { START } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { Random } from '../src/world/random.ts';

const STEP = 1 / 60;
let plan: CityPlan;
let physics: Physics;

const intent = (changes: Partial<Intent> = {}): Intent => ({
  moveX: 0,
  moveZ: 0,
  sprint: false,
  jumpHeld: false,
  jump: false,
  interact: false,
  bicycle: false,
  sense: false,
  hint: false,
  ...changes,
});

function spawn(x: number = START.x, z: number = START.z, above = 0.1): Player {
  const player = new Player(physics);
  player.teleport(x, plan.height.sample(x, z) + above, z);
  const settle = above < 1 ? 30 : 0;
  for (let i = 0; i < settle; i++) player.step(STEP, intent(), 0, 0);
  return player;
}

/** Height of a jump. */
const peak = (held: boolean): number => {
  const player = spawn();
  const from = player.position.y;
  let top = 0;
  for (let i = 0; i < 60; i++) {
    player.step(STEP, intent({ jump: i === 0, jumpHeld: held }), 0, 0);
    top = Math.max(top, player.position.y - from);
  }
  return top;
};

/** Top speed within six seconds. */
const fastest = (bicycle: boolean): number => {
  const player = spawn(-300, 12);
  let speed = 0;
  for (let i = 0; i < 360; i++) {
    player.step(
      STEP,
      intent({ moveZ: 1, sprint: true, bicycle: bicycle && i === 0 }),
      Math.PI / 2,
      0,
    );
    speed = Math.max(speed, player.groundSpeed);
  }
  return speed;
};

beforeAll(async () => {
  plan = createPlan();
  physics = await Physics.create(plan);
});

describe('player', () => {
  it('stands still on the ground', () => {
    const player = spawn();
    const { x, z } = player.position;
    for (let i = 0; i < 120; i++) player.step(STEP, intent(), 0, 0);
    expect(player.grounded).toBe(true);
    expect(Math.hypot(player.position.x - x, player.position.z - z)).toBeLessThan(0.05);
    expect(Math.abs(player.position.y - plan.height.sample(x, z))).toBeLessThan(0.15);
  });

  it('jumps about one and a half metres high, and lower on a short press', () => {
    expect(peak(true)).toBeGreaterThan(1.3);
    expect(peak(true)).toBeLessThan(1.8);
    expect(peak(false)).toBeLessThan(peak(true) * 0.75);
  });

  it('keeps the bicycle out of walls, but lets it slip along them', () => {
    const [x, z] = [-300, 12];
    const y = plan.height.sample(x, z);
    const wall = physics.addMover(ColliderDesc.cuboid(0.2, 3, 60).setTranslation(x - 12, y + 2, z));
    const far = (player: Player): number => player.position.x - (x - 11.8);
    const player = spawn(x, z);
    for (let i = 0; i < 300; i++)
      player.step(STEP, intent({ moveZ: 1, bicycle: i === 0 }), Math.PI / 2, 0);
    expect(far(player)).toBeGreaterThan(0.95);
    expect(far(player)).toBeLessThan(1.3);
    const from = player.position.z;
    for (let i = 0; i < 180; i++) player.step(STEP, intent({ moveZ: 1 }), Math.PI / 6, 0);
    expect(from - player.position.z).toBeGreaterThan(6);
    wall.setTranslation({ x, y: -500, z });
  });

  it('glides far for somebody who just looks ahead, and stalls when it looks up', () => {
    const glide = (pitch: number): { way: number; drop: number } => {
      const player = spawn(-400, 200, 700);
      for (let i = 0; i < 20; i++) player.step(STEP, intent(), 0, pitch);
      player.step(STEP, intent({ jump: true }), 0, pitch);
      const { x, y, z } = player.position;
      for (let i = 0; i < 16 * 60; i++) player.step(STEP, intent(), 0, pitch);
      const { position } = player;
      return { way: Math.hypot(position.x - x, position.z - z), drop: y - position.y };
    };
    const level = glide(0);
    expect(level.way).toBeGreaterThan(110);
    expect(level.drop).toBeLessThan(20);
    expect(glide(0.5).drop).toBeGreaterThan(50);
  });

  it('rides faster than it runs', () => {
    expect(fastest(false)).toBeCloseTo(7.6, 0);
    expect(fastest(true)).toBeGreaterThan(11);
  });

  it('glides far from a high place and lands safely', () => {
    // Over the fields in the south, where no skyscraper stands in the way.
    const player = spawn(-120, 560, 45);
    const { x, z } = player.position;
    let time = 0;
    for (; time < 90 && !(player.grounded && time > 1); time += STEP) {
      const jump = Math.abs(time - 0.3) < STEP / 2;
      player.step(STEP, intent({ jump, moveZ: 1 }), Math.PI / 2, -0.08);
    }
    expect(player.mode).toBe('walk');
    expect(Math.hypot(player.position.x - x, player.position.z - z)).toBeGreaterThan(150);
  });

  it('climbs in warm air, wherever the player looks', () => {
    for (const pitch of [-0.1, 0, 0.17, 0.35, 0.8]) {
      for (const moveZ of [0, 1]) {
        const player = new Player(physics);
        player.updraft = () => 6;
        player.teleport(-200, 160, 420);
        for (let i = 0; i < 20; i++) player.step(STEP, intent(), 0, 0);
        player.step(STEP, intent({ jump: true, jumpHeld: true }), 0, 0);
        expect(player.mode).toBe('glide');
        const { y } = player.position;
        for (let t = 0; t < 8; t += STEP) player.step(STEP, intent({ moveZ }), t, pitch);
        expect(player.position.y).toBeGreaterThan(y + 12);
      }
    }
  });

  it('is drawn gently to the middle of warm air, and counts the metres', () => {
    /** Distance to the middle after three seconds of flying past it, and the climbed metres. */
    const pass = (warm: boolean): { gap: number; climbed: number; carried: number } => {
      const player = new Player(physics);
      const middle = { x: -190, z: 400 };
      player.teleport(-200, 160, 420);
      for (let i = 0; i < 20; i++) player.step(STEP, intent(), 0, 0);
      player.step(STEP, intent({ jump: true, jumpHeld: true }), 0, 0);
      const air = (x: number, z: number): number =>
        Math.max(0, 9 * (1 - (Math.hypot(x - middle.x, z - middle.z) / 24) ** 2));
      // The same lift without a middle shows how the glider would fly without the pull.
      player.updraft = (x, _, z) => (warm ? air(x, z) : air(player.position.x, player.position.z));
      for (let t = 0; t < 2; t += STEP) player.step(STEP, intent(), 0, 0);
      const { climbed, carried } = player;
      return { gap: Math.abs(player.position.x - middle.x), climbed, carried };
    };
    const warm = pass(true);
    const still = pass(false);
    expect(still.gap - warm.gap).toBeGreaterThan(1.5);
    expect(still.gap - warm.gap).toBeLessThan(6);
    expect(warm.climbed).toBeGreaterThan(5);
    expect(warm.carried).toBeGreaterThan(0.5);

    const player = new Player(physics);
    player.updraft = () => 6;
    player.teleport(-200, 160, 420);
    for (let i = 0; i < 20; i++) player.step(STEP, intent(), 0, 0);
    player.step(STEP, intent({ jump: true, jumpHeld: true }), 0, 0);
    for (let t = 0; t < 2; t += STEP) player.step(STEP, intent(), 0, 0);
    expect(player.climbed).toBeGreaterThan(5);
    player.updraft = () => 0;
    for (let t = 0; t < 2.5; t += STEP) player.step(STEP, intent(), 0, 0);
    expect(player.climbed).toBe(0);
  });

  it('is lifted once by a gust where the city is awake', () => {
    const highest = (awake: number): number => {
      const player = spawn(-120, 560);
      player.awake = () => awake;
      const ground = player.position.y;
      let top = 0;
      let time = 0;
      for (; time < 12; time += STEP) {
        // Closing and opening the glider again in the air must not give a second gust.
        const jump = [0.3, 0.7, 2.6, 2.8].some((at) => Math.abs(time - at) < STEP / 2);
        player.step(STEP, intent({ jump, jumpHeld: true, moveZ: 1 }), Math.PI / 2, 0);
        top = Math.max(top, player.position.y - ground);
      }
      return top;
    };
    expect(highest(0)).toBeLessThan(4);
    expect(highest(1)).toBeGreaterThan(12);
    expect(highest(1)).toBeLessThan(22);
  });

  it('returns to the last safe place after falling out of the world', () => {
    const player = spawn(-160, 0);
    const safe = { ...player.safe };
    player.position.y = -45;
    physics.place(-160, -45, 0);
    for (let i = 0; i < 10; i++) player.step(STEP, intent(), 0, 0);
    expect(Math.hypot(player.position.x - safe.x, player.position.z - safe.z)).toBeLessThan(1);
    expect(player.position.y).toBeGreaterThan(0);
  });

  it('stands on the quays of the river and the canals', () => {
    const sunk: string[] = [];
    for (const [i, { samples }] of plan.quays.entries()) {
      if (i % 9 !== 0) continue;
      const [x, z, nx, nz, top, shelf] = samples[Math.floor(samples.length / 2)]!;
      const px = x - nx * shelf * 0.4;
      const pz = z - nz * shelf * 0.4;
      const player = new Player(physics);
      player.teleport(px, top + 0.4, pz);
      for (let step = 0; step < 40; step++) player.step(STEP, intent(), 0, 0);
      // Higher is fine, because some quays run below the deck of a bridge.
      if (player.position.y < top - 0.2) {
        sunk.push(`${i}: ${px.toFixed(1)}, ${pz.toFixed(1)} is ${player.position.y} not ${top}`);
      }
    }
    expect(sunk.slice(0, 5)).toEqual([]);
  });

  it('walks up every step below half a metre without losing speed', () => {
    // A track outside of the city, where nothing else is in the way.
    const ground = 90;
    physics.addMover(ColliderDesc.cuboid(120, 1, 60).setTranslation(-1500, ground - 1, 0));
    const heights = [0.12, 0.2, 0.28, 0.34, 0.4, 0.44];
    heights.forEach((height, i) => {
      physics.addMover(ColliderDesc.cuboid(3, height, 9).setTranslation(-1580 + i * 16, ground, 0));
    });
    physics.refresh();
    const failed: string[] = [];
    for (const [i, height] of heights.entries()) {
      const edge = -1583 + i * 16;
      for (const angle of [0, 0.4, 0.9]) {
        for (let n = 0; n < 12; n++) {
          const back = 4 + n * 0.011;
          const player = new Player(physics);
          player.teleport(edge - back, ground + 0.02, -Math.tan(angle) * back);
          const yaw = Math.atan2(-Math.cos(angle), -Math.sin(angle));
          let slowest = Infinity;
          for (let f = 0; f < 200 && player.position.x < edge + 0.5; f++) {
            player.step(STEP, intent({ moveZ: 1 }), yaw, 0);
            if (player.position.x > edge - 1) slowest = Math.min(slowest, player.groundSpeed);
          }
          const up = player.position.y > ground + height - 0.04;
          if (!up || slowest < 3)
            failed.push(
              `${height} m, angle ${angle}, from ${back.toFixed(3)} m: ${slowest.toFixed(1)} m/s`,
            );
        }
      }
    }
    expect(failed).toEqual([]);
  });

  it('never falls through the world on random walks', () => {
    const rng = new Random(5);
    const lost: string[] = [];
    for (let run = 0; run < 8; run++) {
      const street = rng.pick(plan.streets.filter(({ bridge }) => !bridge.includes(1)));
      const player = spawn(street.line.x[2], street.line.z[2]);
      let yaw = rng.range(0, 6);
      for (let i = 0; i < 1500; i++) {
        if (i % 80 === 0) yaw += rng.range(-2, 2);
        const jump = rng.chance(0.02);
        const bicycle = rng.chance(0.004);
        player.step(
          STEP,
          intent({ moveZ: 1, sprint: true, jump, jumpHeld: jump, bicycle }),
          yaw,
          0,
        );
        const { x, y, z } = player.position;
        if (y < plan.height.sample(x, z) - 0.6)
          lost.push(`run ${run}, step ${i}: ${x}, ${y}, ${z}`);
      }
    }
    expect(lost.slice(0, 5)).toEqual([]);
  });
});
