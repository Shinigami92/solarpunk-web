import { describe, expect, it } from 'vitest';
import { LightChain } from '../src/gameplay/puzzles.ts';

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
