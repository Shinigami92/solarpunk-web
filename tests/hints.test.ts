import { describe, expect, it } from 'vitest';
import {
  firstMove,
  solarStep,
  stoneStep,
  tramStep,
  waterStep,
  windStep,
} from '../src/gameplay/hints.ts';
import { Basins, LightChain, Shunting, WindRings } from '../src/gameplay/puzzles.ts';
import { Choir, STONES } from '../src/world/cistern/stones.ts';

/** Does what the hints say until there are none, and returns how many it took. */
function follow(next: () => string, act: (text: string) => void): number {
  for (let count = 0; count < 60; count++) {
    const text = next();
    if (!text) return count;
    act(text);
  }
  return Infinity;
}

describe('hints', () => {
  it('finds a shortest way, and none where there is none', () => {
    const step = (n: number) => [['+3', n + 3] as const, ['-2', n - 2] as const];
    const near = (moves: typeof step) => (n: number) =>
      moves(n).filter(([, to]) => to > -9 && to < 9);
    expect(firstMove(0, near(step), (n) => n === 4)).toEqual({ move: '+3', left: 3 });
    expect(firstMove(4, near(step), (n) => n === 4)).toBeUndefined();
    expect(firstMove(0, near(step), (n) => n === 100)).toBeUndefined();
  });

  it('leads through the mirrors', () => {
    const chain = new LightChain();
    const names = ['first', 'second', 'third', 'fourth'];
    const count = follow(
      () => solarStep(chain),
      (text) => chain.turn(names.findIndex((name) => text.includes(`${name} mirror`))),
    );
    expect(chain.trace().solved).toBe(true);
    expect(count).toBeLessThan(20);
  });

  it('leads through the rings of the wind turbine, also from the middle of a wrong way', () => {
    const wind = new WindRings();
    const act = (text: string): void =>
      wind.pull(
        [0, 1, 2].find((winch) => text.includes(WindRings.pairName(winch)))!,
        text.includes('back'),
      );
    expect(follow(() => windStep(wind), act)).toBe(6);
    expect(wind.solved).toBe(true);
    wind.restart();
    for (const winch of [2, 2, 0, 1, 2]) wind.pull(winch);
    expect(follow(() => windStep(wind), act)).toBeLessThanOrEqual(9);
    expect(wind.solved).toBe(true);
  });

  it('leads through the basins, even with a valve that is open', () => {
    const water = new Basins();
    water.use(0);
    water.use(2);
    water.use(1);
    const names = Basins.NAMES;
    const act = (text: string): void => {
      for (const [, name] of text.matchAll(/(great|middle|small) (?:basin|one)/g)) {
        water.use(names.indexOf(name as (typeof names)[number]));
      }
    };
    expect(follow(() => waterStep(water), act)).toBeLessThan(12);
    expect(water.solved).toBe(true);
  });

  it('leads the wagons behind the tram', () => {
    const yard = new Shunting();
    const act = (text: string): void => {
      const has = (track: number, name: string): boolean =>
        yard.tracks[track]!.at(-1) === Shunting.NAMES.findIndex((n) => n === name);
      const [, pulled] = /Pull the (\w+)/.exec(text) ?? [];
      const track = pulled
        ? [0, 1, 2, 3].find((i) => has(i, pulled))
        : text.includes('track of the tram')
          ? 3
          : text.includes('short')
            ? [1, 2].find((i) => yard.usable(i))
            : 0;
      expect(yard.use(track!)).toBe(true);
    };
    expect(follow(() => tramStep(yard), act)).toBe(16);
    expect(yard.solved).toBe(true);
  });

  it('leads through the singing stones, and says when a new start is shorter', () => {
    const choir = new Choir();
    let starts = 0;
    const act = (text: string): void => {
      if (text.includes('bud')) {
        starts++;
        choir.reset();
        return;
      }
      choir.touch(STONES.findIndex(({ name }) => text.includes(`the ${name} stone`)));
    };
    expect(follow(() => stoneStep(choir), act)).toBe(10);
    expect(choir.solved).toBe(true);
    choir.reset();
    for (const i of STONES.keys()) choir.touch(i);
    expect(follow(() => stoneStep(choir), act)).toBeLessThanOrEqual(11);
    expect(choir.solved).toBe(true);
    expect(starts).toBeLessThanOrEqual(1);
  });
});
