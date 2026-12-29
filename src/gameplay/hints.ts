import { Choir, STONES } from '../world/cistern/stones.ts';
import { Basins, LightChain, Shunting, WindRings } from './puzzles.ts';

/** A move and the position to which it leads. */
type Step<M, S> = readonly [move: M, state: S];
type Places = readonly number[];

/**
 * The first move of a shortest way to the goal, and how many moves it takes. All riddles are small
 * enough to look at every position. Undefined if the goal is reached already or can't be reached.
 */
export function firstMove<M, S>(
  start: S,
  moves: (state: S) => Iterable<Step<M, S>>,
  solved: (state: S) => boolean,
): { move: M; left: number } | undefined {
  if (solved(start)) return undefined;
  const known = new Set([JSON.stringify(start)]);
  let layer: { state: S; first?: M }[] = [{ state: start }];
  for (let left = 1; layer.length > 0; left++) {
    const next: typeof layer = [];
    for (const { state, first } of layer) {
      for (const [move, reached] of moves(state)) {
        const key = JSON.stringify(reached);
        if (known.has(key)) continue;
        known.add(key);
        if (solved(reached)) return { move: first ?? move, left };
        next.push({ state: reached, first: first ?? move });
      }
    }
    layer = next;
  }
  return undefined;
}

const after = (left: number, name: string): string =>
  left === 1 ? 'That is the last one.' : `Then ${left - 1} more ${name}${left === 2 ? '' : 's'}.`;

const PLACES = ['first', 'second', 'third', 'fourth'] as const;

export function solarStep(chain: LightChain): string {
  const at = (turns: readonly number[]): LightChain => {
    const copy = new LightChain();
    turns.forEach((turn, i) => (copy.mirrors[i]!.turn = turn));
    return copy;
  };
  const found = firstMove<number, Places>(
    chain.mirrors.map(({ turn }) => turn),
    function* (turns) {
      for (const i of turns.keys()) {
        const copy = at(turns);
        copy.turn(i);
        yield [i, copy.mirrors.map(({ turn }) => turn)] as const;
      }
    },
    (turns) => at(turns).trace().solved,
  );
  if (!found) return '';
  return `Turn the ${PLACES[found.move]} mirror, counted from where the light begins. ${after(found.left, 'turn')}`;
}

export function windStep(wind: WindRings): string {
  const at = (rings: readonly number[]): WindRings => {
    const copy = new WindRings();
    copy.set(rings);
    return copy;
  };
  const found = firstMove<{ winch: number; back: boolean }, Places>(
    [...wind.rings],
    function* (rings) {
      for (const winch of WindRings.PAIRS.keys()) {
        for (const back of [false, true]) {
          const copy = at(rings);
          copy.pull(winch, back);
          yield [{ winch, back }, [...copy.rings]] as const;
        }
      }
    },
    (rings) => at(rings).solved,
  );
  if (!found) return '';
  const { winch, back } = found.move;
  return `Turn the ${WindRings.pairName(winch)} ring one step ${back ? 'back' : 'forwards'}. ${after(found.left, 'pull')}`;
}

export function waterStep(water: Basins): string {
  const names = Basins.NAMES;
  const found = firstMove<{ from: number; to: number }, Places>(
    [...water.levels],
    function* (levels) {
      for (const from of levels.keys()) {
        for (const to of levels.keys()) {
          if (from === to) continue;
          const copy = new Basins();
          copy.set(levels);
          if (!copy.use(from) || !copy.use(to)) continue;
          yield [{ from, to }, [...copy.levels]] as const;
        }
      }
    },
    (levels) => levels.every((level, i) => level === Basins.GOAL[i]),
  );
  if (!found) return '';
  const { from, to } = found.move;
  const more = after(found.left, 'pour');
  if (water.open === from) return `Now let the water run into the ${names[to]} basin. ${more}`;
  const close = water.open === undefined ? '' : `Close the ${names[water.open]} basin first. `;
  return `${close}Open the ${names[from]} basin, then the ${names[to]} one. ${more}`;
}

export function tramStep(tram: Shunting): string {
  const at = (places: readonly number[]): Shunting => {
    const copy = new Shunting();
    copy.place(places);
    return copy;
  };
  const found = firstMove<number, Places>(
    tram.places,
    function* (places) {
      for (const track of Shunting.SIZES.keys()) {
        const copy = at(places);
        if (copy.use(track)) yield [track, copy.places] as const;
      }
    },
    (places) => at(places).solved,
  );
  if (!found) return '';
  const name = Shunting.NAMES[tram.next(found.move)!];
  const more = after(found.left, 'pull');
  if (tram.table === undefined) return `Pull the ${name} wagon onto the turntable. ${more}`;
  const wagons = tram.tracks[found.move]!;
  const first = Shunting.NAMES[wagons.at(-1)!];
  const where =
    found.move === Shunting.EXIT
      ? 'the track of the tram'
      : Shunting.SIZES[found.move] === 1
        ? 'an empty short siding'
        : first
          ? `the long siding, in front of the ${first} wagon`
          : 'the long siding';
  return `Push the ${name} wagon onto ${where}. ${more}`;
}

export function stoneStep(choir: Choir): string {
  const at = (save: readonly number[]): Choir => {
    const copy = new Choir();
    if (save[0] !== -1) copy.load([...save]);
    return copy;
  };
  const found = firstMove<number | 'bud', Places>(
    choir.save(),
    function* (save) {
      for (const stone of STONES.keys()) {
        const copy = at(save);
        if (copy.touch(stone) === 'sings') yield [stone, copy.save()] as const;
      }
      if (save[0] !== -1) yield ['bud', new Choir().save()] as const;
    },
    (save) => save.slice(1).every((left) => left > 0),
  );
  if (!found) return '';
  if (found.move === 'bud') return 'From here a new start is shorter. Touch the bud in the middle.';
  return `Touch the ${STONES[found.move]!.name} stone. ${after(found.left, 'touch').replace('touchs', 'touches')}`;
}
