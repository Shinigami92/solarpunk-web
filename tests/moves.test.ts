import { beforeAll, describe, expect, it } from 'vitest';
import type { SkillId } from '../src/gameplay/skills.ts';
import type { Intent } from '../src/player/input.ts';
import {
  findEdge,
  MOVES,
  PetalWhirl,
  throwSpeed,
  VineRide,
  type Move,
} from '../src/player/moves.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { lotHeight } from '../src/world/greybox.ts';
import { START } from '../src/world/plan/layout.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';

const STEP = 1 / 60;
let plan: CityPlan;
let physics: Physics;

beforeAll(async () => {
  plan = createPlan();
  physics = await Physics.create(plan);
});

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

function create(...skills: SkillId[]): { player: Player; moves: Move[] } {
  const moves: Move[] = [];
  const player = new Player(physics, { move: (move) => moves.push(move) });
  player.skills = new Set(skills);
  return { player, moves };
}

/** A player with an open wing, high above the start. */
function flying(up: number, ...skills: SkillId[]): { player: Player; moves: Move[] } {
  const { player, moves } = create(...skills);
  player.teleport(START.x, plan.height.sample(START.x, START.z) + up, START.z);
  for (let i = 0; i < 15; i++) player.step(STEP, intent(), 0, 0);
  player.step(STEP, intent({ jump: true }), 0, 0);
  expect(player.mode).toBe('glide');
  return { player, moves };
}

/** Falls with the look down for some seconds, then pulls up until the way up ends. */
function swoop(player: Player, sprint: boolean): { lost: number; back: number; top: number } {
  const from = player.position.y;
  let top = 0;
  for (let i = 0; i < 60 * 2.4; i++) {
    player.step(STEP, intent({ sprint }), 0, -1.2);
    top = Math.max(top, Math.hypot(player.groundSpeed, player.velocity.y));
  }
  let low = player.position.y;
  let high = low;
  for (let i = 0; i < 60 * 8; i++) {
    player.step(STEP, intent(), 0, 0.5);
    low = Math.min(low, player.position.y);
    if (player.position.y > high || high === low) high = Math.max(high, player.position.y);
  }
  return { lost: from - low, back: high - low, top };
}

describe('falcon dive', () => {
  it('is much faster than a normal dive, and gives most of the height back', () => {
    const plain = swoop(flying(190).player, false);
    const { player, moves } = flying(190, 'falcon');
    player.step(STEP, intent(), 0, 0);
    const fold = swoop(player, true);
    expect(moves).toEqual(['fold', 'unfold']);
    expect(fold.top).toBeGreaterThan(plain.top * 1.3);
    expect(fold.back / fold.lost).toBeGreaterThan(plain.back / plain.lost);
    // It never pays to dive without end.
    expect(fold.back).toBeLessThan(fold.lost);
  });

  it('does not begin by itself when somebody jumps off while running', () => {
    const { player, moves } = flying(120, 'falcon');
    for (let i = 0; i < 60; i++) player.step(STEP, intent({ sprint: true }), 0, 0);
    expect(player.folded).toBe(false);
    player.step(STEP, intent(), 0, 0);
    player.step(STEP, intent({ sprint: true }), 0, 0);
    expect(player.folded).toBe(true);
    expect(moves).toEqual(['fold']);
  });
});

describe('petal wind', () => {
  it('lifts the glider once per flight, and again after a ring', () => {
    const { player, moves } = flying(90, 'petals');
    for (let i = 0; i < 90; i++) player.step(STEP, intent(), 0, 0);
    const from = player.position.y;
    expect(player.callPetals()).toBe(true);
    expect(player.callPetals()).toBe(false);
    let top = from;
    for (let i = 0; i < 240; i++) {
      player.step(STEP, intent(), 0, 0);
      top = Math.max(top, player.position.y);
    }
    expect(top - from).toBeGreaterThan(18);
    player.petalsReady = true;
    expect(player.callPetals()).toBe(true);
    expect(moves).toEqual(['petals', 'petals']);
  });

  it('needs the skill and the wing', () => {
    expect(flying(60).player.callPetals()).toBe(false);
    expect(create('petals').player.callPetals()).toBe(false);
  });

  it('leaves a whirl that carries for a while', () => {
    const whirl = new PetalWhirl({ x: 0, y: 50, z: 0 });
    expect(whirl.at(0, 55, 0)).toBeGreaterThan(8);
    expect(whirl.at(MOVES.petals.radius + 1, 55, 0)).toBe(0);
    expect(whirl.at(0, 100, 0)).toBe(0);
    whirl.age = MOVES.petals.life + 1;
    expect(whirl.at(0, 55, 0)).toBe(0);
  });
});

/** Rides for a second and jumps, with the key held for some steps. */
function hop(held: number, ...skills: SkillId[]): number {
  const { player } = create(...skills);
  player.teleport(-300, plan.height.sample(-300, 12) + 0.1, 12);
  for (let i = 0; i < 30; i++) player.step(STEP, intent(), 0, 0);
  player.step(STEP, intent({ bicycle: true }), Math.PI / 2, 0);
  for (let i = 0; i < 60; i++) player.step(STEP, intent({ moveZ: 1 }), Math.PI / 2, 0);
  let top = 0;
  for (let i = 0; i < held + 150; i++) {
    const ground = plan.height.sample(player.position.x, player.position.z);
    player.step(STEP, intent({ moveZ: 1, jump: i === 0, jumpHeld: i < held }), Math.PI / 2, 0);
    top = Math.max(top, player.position.y - ground);
  }
  return top;
}

describe('wheel leap', () => {
  it('grows with the time that the key is held', () => {
    const [plain, short, long] = [hop(4), hop(4, 'leap'), hop(60, 'leap')];
    expect(Math.abs(short - plain)).toBeLessThan(0.5);
    expect(long).toBeGreaterThan(6);
    expect(long).toBeLessThan(10);
  });
});

describe('flower catapult', () => {
  it('throws as high as promised, without any key', () => {
    const { player } = create();
    player.teleport(START.x, plan.height.sample(START.x, START.z) + 0.1, START.z);
    for (let i = 0; i < 20; i++) player.step(STEP, intent(), 0, 0);
    const from = player.position.y;
    expect(player.headroom(50)).toBe(50);
    player.launch(MOVES.catapult.height);
    expect(player.velocity.y).toBeCloseTo(throwSpeed(MOVES.catapult.height, 23));
    let top = 0;
    for (let i = 0; i < 180; i++) {
      player.step(STEP, intent(), 0, 0);
      top = Math.max(top, player.position.y - from);
    }
    expect(top).toBeGreaterThan(MOVES.catapult.height - 2);
    expect(top).toBeLessThan(MOVES.catapult.height + 1);
  });
});

/** Middle of a piece of open water. */
function water(): { x: number; z: number; yaw: number } {
  const river = plan.waters.find(({ kind }) => kind === 'river')!;
  const i = Math.floor(river.line.x.length / 2);
  const [x, z] = [river.line.x[i]!, river.line.z[i]!];
  const yaw = Math.atan2(x - river.line.x[i + 4]!, z - river.line.z[i + 4]!);
  return { x, z, yaw };
}

describe('lily steps', () => {
  it('carry a runner over the river, and nobody who stands still', () => {
    const { x, z, yaw } = water();
    const { player, moves } = create('lilies');
    player.teleport(x, 1.2, z);
    player.velocity.x = -Math.sin(yaw) * 7;
    player.velocity.z = -Math.cos(yaw) * 7;
    for (let i = 0; i < 120; i++) {
      player.step(STEP, intent({ moveZ: 1, sprint: true }), yaw, 0);
      expect(player.mode).toBe('walk');
    }
    expect(player.floating).toBe(true);
    expect(moves.length).toBeGreaterThan(6);
    expect(player.position.y).toBeCloseTo(MOVES.lilies.height);
    for (let i = 0; i < 90; i++) player.step(STEP, intent(), yaw, 0);
    expect(player.mode).toBe('swim');
  });

  it('let the runner jump off the water', () => {
    const { x, z, yaw } = water();
    const { player } = create('lilies');
    player.teleport(x, 0.6, z);
    player.velocity.x = -Math.sin(yaw) * 7;
    player.velocity.z = -Math.cos(yaw) * 7;
    let top = 0;
    for (let i = 0; i < 60; i++) {
      player.step(
        STEP,
        intent({ moveZ: 1, sprint: true, jump: i === 30, jumpHeld: i >= 30 }),
        yaw,
        0,
      );
      if (i >= 30) top = Math.max(top, player.position.y);
    }
    expect(top).toBeGreaterThan(1.2);
  });

  it('lift a swimmer out of the water', () => {
    const { x, z, yaw } = water();
    const { player } = create('lilies');
    player.teleport(x, 0.2, z);
    for (let i = 0; i < 60; i++) player.step(STEP, intent({ moveZ: 1 }), yaw, 0);
    expect(player.mode).toBe('swim');
    for (let i = 0; i < 80; i++) {
      player.step(STEP, intent({ moveZ: 1, sprint: true, jump: i === 10 }), yaw, 0);
    }
    expect(player.mode).toBe('walk');
    expect(player.floating).toBe(true);
  });
});

describe('dolphin leap', () => {
  const leap = (...skills: SkillId[]): { top: number; moves: Move[] } => {
    const { x, z, yaw } = water();
    const { player, moves } = create(...skills);
    player.teleport(x, 0.5, z);
    for (let i = 0; i < 60; i++) player.step(STEP, intent({ moveZ: 1 }), yaw, 0);
    for (let i = 0; i < 45; i++) player.step(STEP, intent({ moveZ: 1, sprint: true }), yaw, -0.8);
    let top = -9;
    for (let i = 0; i < 150; i++) {
      player.step(STEP, intent({ moveZ: 1, sprint: true }), yaw, 0.8);
      top = Math.max(top, player.position.y);
    }
    return { top, moves };
  };

  it('ends in the air', () => {
    const { top, moves } = leap('dolphin');
    expect(moves).toEqual(['dolphin']);
    expect(top).toBeGreaterThan(2);
    expect(leap().top).toBeLessThan(0);
  });
});

describe('vine rope', () => {
  /** Houses with a free front, seen from the street. */
  const fronts = (): { x: number; y: number; z: number; yaw: number; top: number }[] =>
    plan.lots
      .filter(({ floors, roof }) => floors >= 2 && floors <= 4 && roof !== 'tower')
      .map((lot) => {
        const out = lot.depth / 2 + 6;
        const x = lot.x + Math.cos(lot.facing) * out;
        const z = lot.z + Math.sin(lot.facing) * out;
        return {
          x,
          z,
          y: plan.height.sample(x, z),
          yaw: Math.atan2(x - lot.x, z - lot.z),
          top: lot.y + lotHeight(lot.floors),
        };
      })
      .slice(0, 60);

  it('finds the edge of most roofs above the street, and leads there', () => {
    let found = 0;
    const all = fronts();
    for (const { x, y, z, yaw, top } of all) {
      const { player, moves } = create('vine');
      player.teleport(x, y + 0.1, z);
      const pitch = Math.atan2(top - 1.2 - (y + 1.6), 6);
      const edge = findEdge(physics, player.position, yaw, pitch);
      if (!edge || Math.abs(edge.y - top) > 1.5) continue;
      found++;
      player.step(STEP, intent({ reach: true }), yaw, pitch);
      expect(player.rope).toBeDefined();
      for (let i = 0; i < 150 && player.rope; i++) player.step(STEP, intent(), yaw, pitch);
      for (let i = 0; i < 30; i++) player.step(STEP, intent(), yaw, pitch);
      expect(moves).toEqual(['vine', 'release']);
      expect(player.position.y).toBeGreaterThan(edge.y - 0.6);
    }
    expect(found).toBeGreaterThan(all.length * 0.6);
  });

  it('never leads through the wall', () => {
    for (const flat of [0.5, 2, 6, 25]) {
      const ride = new VineRide({ x: 0, y: 0, z: 0 }, { x: flat, y: 12, z: 0 });
      const feet = { x: 0, y: 0, z: 0 };
      let low = Infinity;
      while (!ride.step(STEP, feet)) {
        if (feet.x > Math.max(0.01, flat - 0.7)) low = Math.min(low, feet.y);
      }
      expect(low).toBeGreaterThan(11.4);
      expect(feet).toEqual({ x: flat, y: 12, z: 0 });
      expect(ride.duration).toBeLessThan(2);
    }
  });

  it('can be let go on the way, with the speed of the swing', () => {
    const [front] = fronts();
    const { player } = create('vine');
    player.teleport(front!.x, front!.y + 0.1, front!.z);
    player.rope = new VineRide(player.position, {
      x: front!.x + 14,
      y: front!.y + 16,
      z: front!.z,
    });
    for (let i = 0; i < 35; i++) player.step(STEP, intent(), 0, 0);
    player.step(STEP, intent({ jump: true }), 0, 0);
    expect(player.rope).toBeUndefined();
    expect(player.velocity.y).toBeGreaterThan(6);
    player.step(STEP, intent({ jump: true }), 0, 0);
    expect(player.mode).toBe('glide');
  });
});
