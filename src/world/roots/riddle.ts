/**
 * Rules of the riddle below the Solar Lily, without any rendering. Islands in a dark lake are joined
 * by roots. Whoever carries the light walks over every root exactly as often as it has strands.
 */

/** A root between two islands, by their index. */
export interface Root {
  a: number;
  b: number;
  /** Strands that each take the light once. A twin root has to be walked twice. */
  strands: 1 | 2;
  /** True when the light only flows from `a` to `b`. */
  oneWay: boolean;
  /** 0 is gold and 1 is blue. In levels with two colours, they take turns. */
  color: 0 | 1;
}

export interface RootLevel {
  hint: string;
  /** Places on the triangular grid, see `placeOf`. */
  islands: readonly (readonly [q: number, r: number])[];
  roots: readonly Root[];
  /** True when gold and blue roots have to take turns. */
  turns: boolean;
}

/** Metres between neighbouring islands. */
export const SPACING = 9;

/** Middle of an island in the frame of the hall. All roots have the same length and never cross. */
export function placeOf([q, r]: readonly [number, number]): { x: number; z: number } {
  return { x: (q + r / 2) * SPACING, z: ((r * Math.sqrt(3)) / 2) * SPACING };
}

/** Places of all islands of a level, moved so that the level lies in the middle of the lake. */
export function islandsOf({ islands }: RootLevel): { x: number; z: number }[] {
  const places = islands.map(placeOf);
  const middle = (axis: 'x' | 'z'): number => {
    const all = places.map((place) => place[axis]);
    return (Math.min(...all) + Math.max(...all)) / 2;
  };
  const [mx, mz] = [middle('x'), middle('z')];
  return places.map(({ x, z }) => ({ x: x - mx, z: z - mz }));
}

/** Why a root can't be walked now. */
export type Refusal = 'spent' | 'against' | 'colour';

/** The light on its way through one level. */
export class RootWalk {
  readonly level: RootLevel;
  /** Island that the light has reached, or undefined while it sleeps. */
  at: number | undefined;
  /** Strands of each root that are still dark. */
  readonly left: number[];
  /** Roots in the order in which they were walked. */
  readonly way: number[] = [];

  constructor(level: RootLevel) {
    this.level = level;
    this.left = level.roots.map(({ strands }) => strands);
  }

  get solved(): boolean {
    return this.left.every((strands) => strands === 0);
  }

  /** The light sleeps, and all roots can be walked freely. */
  get asleep(): boolean {
    return this.at === undefined;
  }

  /** True when the light can't go on, although some roots are dark. */
  get stuck(): boolean {
    return (
      !this.asleep &&
      !this.solved &&
      this.level.roots.every((_, i) => this.refuses(i) !== undefined)
    );
  }

  /** Takes the light at an island. */
  begin(island: number): void {
    this.rest();
    this.at = island;
  }

  /** Lets the light go. All roots are dark again. */
  rest(): void {
    this.at = undefined;
    this.way.length = 0;
    this.level.roots.forEach(({ strands }, i) => (this.left[i] = strands));
  }

  /** Whether a root touches the island with the light. */
  touches(root: number): boolean {
    const { a, b } = this.level.roots[root]!;
    return this.at === a || this.at === b;
  }

  /** Undefined when the light may go over this root from where it is. */
  refuses(root: number): Refusal | undefined {
    const { a, color, oneWay } = this.level.roots[root]!;
    if (this.left[root] === 0) return 'spent';
    if (!this.touches(root) || (oneWay && this.at !== a)) return 'against';
    const last = this.way.at(-1);
    if (this.level.turns && last !== undefined && this.level.roots[last]!.color === color) {
      return 'colour';
    }
    return undefined;
  }

  /** The light has crossed a root. Returns false if it was not allowed to. */
  cross(root: number): boolean {
    if (this.refuses(root)) return false;
    const { a, b } = this.level.roots[root]!;
    this.left[root]!--;
    this.way.push(root);
    this.at = this.at === a ? b : a;
    return true;
  }

  /** Goes on with a walk from a save. Returns false if it doesn't fit to the level. */
  replay(start: number, way: readonly number[]): boolean {
    this.begin(start);
    if (this.level.islands[start] && way.every((root) => this.left[root] && this.cross(root))) {
      return true;
    }
    this.rest();
    return false;
  }
}

/**
 * A way from here to the end, as roots in their order, or undefined if there is none. While the light
 * sleeps, the answer begins at the island in `start`.
 */
export function solve(walk: RootWalk): { start: number; way: number[] } | undefined {
  const { level } = walk;
  const starts = walk.asleep ? level.islands.map((_, i) => i) : [walk.at!];
  // Many orders lead to the same place with the same dark roots.
  const dead = new Set<string>();
  const search = (state: RootWalk, way: number[]): number[] | undefined => {
    if (state.solved) return way;
    const last = level.turns && state.way.length > 0 ? level.roots[state.way.at(-1)!]!.color : 2;
    const key = `${state.at} ${last} ${state.left.join('')}`;
    if (dead.has(key)) return undefined;
    for (let root = 0; root < level.roots.length; root++) {
      if (state.refuses(root)) continue;
      const { at } = state;
      state.cross(root);
      const found = search(state, [...way, root]);
      state.left[root]!++;
      state.way.pop();
      state.at = at;
      if (found) return found;
    }
    dead.add(key);
    return undefined;
  };
  for (const start of starts) {
    const state = new RootWalk(level);
    state.at = start;
    if (!walk.asleep) {
      state.way.push(...walk.way);
      walk.left.forEach((strands, i) => (state.left[i] = strands));
    }
    const way = search(state, []);
    if (way) return { start, way };
  }
  return undefined;
}

export interface RootAnalysis {
  /** Islands from which the level can be solved. */
  starts: number[];
  /** Chance of somebody who begins anywhere and takes any open root without thinking. */
  luck: number;
  /** Different ways that solve it. */
  ways: number;
}

/** Tries every way through a level. */
export function analyse(level: RootLevel): RootAnalysis {
  const known = new Map<string, readonly [luck: number, ways: number]>();
  const state = new RootWalk(level);
  const visit = (): readonly [luck: number, ways: number] => {
    if (state.solved) return [1, 1];
    const last = level.turns && state.way.length > 0 ? level.roots[state.way.at(-1)!]!.color : 2;
    const key = `${state.at} ${last} ${state.left.join('')}`;
    const seen = known.get(key);
    if (seen) return seen;
    let luck = 0;
    let ways = 0;
    let open = 0;
    for (let root = 0; root < level.roots.length; root++) {
      if (state.refuses(root)) continue;
      const { at } = state;
      open++;
      state.cross(root);
      const [l, w] = visit();
      luck += l;
      ways += w;
      state.left[root]!++;
      state.way.pop();
      state.at = at;
    }
    const result = [open === 0 ? 0 : luck / open, ways] as const;
    known.set(key, result);
    return result;
  };
  const starts: number[] = [];
  let luck = 0;
  let ways = 0;
  level.islands.forEach((_, island) => {
    state.begin(island);
    const [l, w] = visit();
    if (w > 0) starts.push(island);
    luck += l / level.islands.length;
    ways += w;
  });
  return { starts, luck, ways };
}
