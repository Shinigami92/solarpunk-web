import { describe, expect, it } from 'vitest';
import { answer, directionName, type TalkState } from '../src/gameplay/talk.ts';
import { Actors } from '../src/world/life/actors.ts';
import { Crowd } from '../src/world/life/crowd.ts';
import { createPlan } from '../src/world/plan/plan.ts';

const FRAME = 1 / 60;
const state: TalkState = {
  hints: [
    { kind: 'seed', x: 60, z: -60, distance: 85 },
    { kind: 'heart', x: -100, z: 0, distance: 100 },
    { kind: 'wind', x: 0, z: 500, distance: 500 },
  ],
  x: 0,
  z: 0,
  bloom: 0,
  carried: 0,
  glided: 0,
  updrafts: false,
  finale: false,
};

const said = (from: TalkState): Set<string> =>
  new Set(Array.from({ length: 400 }, (_, i) => answer(from, (i % 20) / 20, i)));

describe('talking to residents', () => {
  it('names directions as the compass does', () => {
    expect(directionName(0, -5)).toBe('north');
    expect(directionName(5, 0)).toBe('east');
    expect(directionName(-3, 3)).toBe('south-west');
    expect(directionName(-5, -0.1)).toBe('west');
  });

  it('gives hints that are true and many different answers', () => {
    const lines = said(state);
    expect(lines.size).toBeGreaterThan(7);
    expect(lines).toContain('I saw a golden glow, about 90 m to the north-east.');
    expect(
      [...lines].some((line) => line.includes('rings of sails') && line.includes('south.')),
    ).toBe(true);
    // Flowers matter only to those who carry a seed.
    expect([...lines].some((line) => line.includes('carry a seed'))).toBe(false);
    const carrying = said({ ...state, carried: 2 });
    expect([...carrying].some((line) => line.includes('100 m to the west'))).toBe(true);
  });

  it('has something to say when nothing is left to do', () => {
    const lines = said({ ...state, hints: [], bloom: 1, finale: true, updrafts: true });
    expect(lines.size).toBeGreaterThan(5);
    expect(lines).not.toContain(undefined);
  });

  it('lets people tell about their quarter and their goods', () => {
    const market = said({ ...state, quarter: 'market' });
    const wetlands = said({ ...state, quarter: 'wetlands' });
    expect([...market].some((line) => line.includes('kettle'))).toBe(true);
    expect([...wetlands].some((line) => line.includes('kettle'))).toBe(false);
    const seller = said({ ...state, quarter: 'market', sells: true });
    expect([...seller].some((line) => line.includes('Nobody pays'))).toBe(true);
    expect([...market].some((line) => line.includes('Nobody pays'))).toBe(false);
  });

  it('puts somebody behind the counter of every stall', () => {
    const plan = createPlan();
    const { residents } = new Crowd(plan, new Actors(), 1);
    const stalls = plan.furniture.filter(({ kind }) => kind === 'stall');
    const sellers = residents.filter(({ sells }) => sells);
    expect(sellers).toHaveLength(stalls.length);
    stalls.forEach(({ x, z, angle }, i) => {
      const { x: px, z: pz, yaw } = sellers[i]!;
      const front = (px - x) * Math.cos(angle) + (pz - z) * Math.sin(angle);
      expect(front).toBeLessThan(0);
      expect(Math.hypot(px - x, pz - z)).toBeLessThan(0.7);
      // They look over the counter to the street.
      expect(Math.sin(yaw) * Math.cos(angle) + Math.cos(yaw) * Math.sin(angle)).toBeGreaterThan(
        0.95,
      );
    });
  });

  it('makes a walker stop and turn, and go on afterwards', () => {
    const crowd = new Crowd(createPlan(), new Actors(), 1);
    const camera = { x: 0, y: 2, z: 0 };
    const far = { x: 5000, y: 0, z: 5000 };
    for (let i = 0; i < 30; i++) crowd.update(camera, far, FRAME, () => 1);
    const walker = crowd.near.find(({ role, still }) => role === 'walk' && still < 0.01)!;
    // The player comes from the side.
    const player = {
      x: walker.x + Math.cos(walker.yaw) * 1.6,
      y: walker.y,
      z: walker.z - Math.sin(walker.yaw) * 1.6,
    };
    const yaw = Math.atan2(player.x - walker.x, player.z - walker.z);
    const person = crowd.inFront(player, yaw)!;
    expect(person).toBeDefined();
    expect(Math.hypot(person.x - player.x, person.z - player.z)).toBeLessThan(2);
    expect(crowd.inFront(player, yaw + Math.PI)).not.toBe(person);
    crowd.greet(walker, player);
    for (let i = 0; i < 120; i++) crowd.update(camera, player, FRAME, () => 1);
    expect(walker.still).toBeGreaterThan(0.95);
    const away = Math.hypot(player.x - walker.x, player.z - walker.z);
    const facing =
      Math.sin(walker.yaw) * (player.x - walker.x) + Math.cos(walker.yaw) * (player.z - walker.z);
    expect(facing).toBeGreaterThan(away * 0.8);
    for (let i = 0; i < 60 * 7; i++) crowd.update(camera, far, FRAME, () => 1);
    expect(walker.still).toBeLessThan(0.1);
  });
});
