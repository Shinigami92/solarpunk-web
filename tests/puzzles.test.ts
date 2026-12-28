import { describe, expect, it } from 'vitest';
import { Basins, LightChain } from '../src/gameplay/puzzles.ts';

/** Directions of the mirrors when the light reaches the tower. */
const GOAL = [2, 0, 6, 7];

/** Turns each mirror once until it stands right, in the given order. */
function setAll(order: readonly number[]): LightChain {
  const chain = new LightChain();
  for (const index of order) {
    while (chain.mirrors[index]!.turn !== GOAL[index]) chain.turn(index);
  }
  return chain;
}

describe('mirrors of the solar array', () => {
  it('turn together with the one before', () => {
    const chain = new LightChain();
    const before = chain.mirrors.map(({ turn }) => turn);
    chain.turn(2);
    const turned = chain.mirrors.map(({ turn }, i) => (turn - before[i]! + 8) % 8);
    expect(turned).toEqual([0, 1, 1, 0]);
  });

  it('can only be set from the end of the light', () => {
    expect(setAll([0, 1, 2, 3]).trace().solved).toBe(false);
    const chain = setAll([3, 2, 1, 0]);
    expect(chain.trace().solved).toBe(true);
    expect(chain.turns).toBe(10);
  });

  it('start in the same way again', () => {
    const chain = setAll([3, 2, 1, 0]);
    chain.reset();
    expect(chain.mirrors).toEqual(new LightChain().mirrors);
    expect(chain.turns).toBe(0);
  });
});

describe('basins of the water channel', () => {
  const pour = (basins: Basins, from: number, to: number): boolean =>
    basins.use(from) && basins.use(to);

  it('stop when one is empty or the other is full', () => {
    const basins = new Basins();
    pour(basins, 0, 1);
    expect(basins.levels).toEqual([3, 5, 0]);
    pour(basins, 1, 2);
    expect(basins.levels).toEqual([3, 2, 3]);
    pour(basins, 2, 1);
    expect(basins.levels).toEqual([3, 5, 0]);
    expect(basins.pours).toBe(3);
  });

  it('do nothing with an empty or a full basin, and close again', () => {
    const basins = new Basins();
    expect(basins.use(1)).toBe(false);
    expect(basins.use(0)).toBe(true);
    expect(basins.use(0)).toBe(true);
    expect(basins.open).toBeUndefined();
    pour(basins, 0, 1);
    basins.use(0);
    expect(basins.usable(1)).toBe(false);
    expect(basins.use(1)).toBe(false);
    expect(basins.open).toBe(0);
  });

  it('need seven pours, and never get stuck', () => {
    const ways = [0, 1, 2].flatMap((a) => [0, 1, 2].filter((b) => b !== a).map((b) => [a, b]));
    /** Fewest pours to an even share. */
    const fewest = (start: readonly number[]): number => {
      const seen = new Map([[start.join(), 0]]);
      for (const [state, pours] of seen) {
        const basins = new Basins();
        basins.set(state.split(',').map(Number));
        if (basins.solved) return pours;
        for (const [from, to] of ways) {
          basins.set(state.split(',').map(Number));
          pour(basins, from!, to!);
          const next = basins.levels.join();
          if (!seen.has(next)) seen.set(next, pours + 1);
        }
      }
      return Infinity;
    };
    expect(fewest([8, 0, 0])).toBe(7);
    for (const state of [
      [0, 5, 3],
      [5, 0, 3],
      [2, 3, 3],
      [7, 1, 0],
      [4, 1, 3],
    ])
      expect(fewest(state)).toBeLessThan(9);
  });
});
