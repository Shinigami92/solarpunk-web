import { describe, expect, it } from 'vitest';
import { Basins, LightChain, Shunting } from '../src/gameplay/puzzles.ts';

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

describe('shunting at the tram stop', () => {
  /** Tracks where a lever is used, one pull and one push after the other. */
  const BEST = [0, 3, 0, 1, 3, 0, 3, 0, 1, 3, 2, 3, 0, 3, 0, 3];
  const LEVERS = [0, 1, 2, 3];

  /** Every state that can be reached, with the fewest uses of a lever. */
  const reach = (
    from: Shunting,
    allowed: (yard: Shunting) => boolean = () => true,
  ): Map<string, number> => {
    const steps = new Map([[from.places.join(), 0]]);
    for (const [state, count] of steps) {
      for (const lever of LEVERS) {
        const yard = new Shunting();
        yard.place(state.split(',').map(Number));
        if (!yard.use(lever) || !allowed(yard)) continue;
        const next = yard.places.join();
        if (!steps.has(next)) steps.set(next, count + 1);
      }
    }
    return steps;
  };
  const solved = (): Shunting => {
    const yard = new Shunting();
    yard.finish();
    return yard;
  };

  it('needs sixteen levers and never gets stuck', () => {
    const goal = solved().places.join();
    const all = reach(new Shunting());
    expect(all.get(goal)).toBe(16);
    // Every state that can be reached is also reached from the goal. Moves can be taken back.
    const back = reach(solved());
    expect(back.size).toBe(all.size);
    expect([...all.keys()].every((state) => back.has(state))).toBe(true);
    for (const state of all.keys()) {
      const yard = new Shunting();
      expect(yard.place(state.split(',').map(Number))).toBe(true);
      expect(LEVERS.some((lever) => yard.usable(lever))).toBe(true);
    }
    expect(Math.max(...back.values())).toBeLessThan(24);
  });

  it('can only be solved by whoever uses the exit track as a siding', () => {
    // Without a wagon on the exit track that doesn't belong there
    const tidy = reach(new Shunting(), (yard) => {
      const exit = yard.tracks[Shunting.EXIT]!;
      return yard.coupled === exit.length || exit.join() === '2';
    });
    expect(tidy.has(solved().places.join())).toBe(false);
  });

  it('forms the train', () => {
    const yard = new Shunting();
    for (const lever of BEST) {
      expect(yard.solved).toBe(false);
      expect(yard.use(lever)).toBe(true);
    }
    expect(yard.solved).toBe(true);
    expect(yard.coupled).toBe(4);
    expect(yard.pulls).toBe(16);
    yard.reset();
    expect(yard.places).toEqual(new Shunting().places);
  });

  it('refuses a full siding and an empty one', () => {
    const yard = new Shunting();
    expect(yard.usable(1)).toBe(false);
    expect(yard.use(1)).toBe(false);
    yard.use(0);
    expect(yard.next(2)).toBe(3);
    expect(yard.use(2)).toBe(false);
    expect(yard.table).toBe(3);
    expect(yard.pulls).toBe(1);
    // The way back is always free.
    expect(yard.use(0)).toBe(true);
    expect(yard.places).toEqual(new Shunting().places);
  });

  it('only accepts places where wagons can stand', () => {
    const yard = new Shunting();
    const before = yard.places;
    // Two on the same place, a gap, a full track, two on the turntable, and the switches of old saves
    for (const places of [
      [0, 0, 4, 12],
      [1, 4, 8, 12],
      [4, 5, 8, 12],
      [16, 16, 0, 4],
      [0, 1, 0, 0],
      [1, 0, 0, 1],
      [0, 1, 4],
    ])
      expect(yard.place(places)).toBe(false);
    expect(yard.places).toEqual(before);
    expect(yard.place([16, 0, 1, 12])).toBe(true);
    expect(yard.table).toBe(0);
  });
});
