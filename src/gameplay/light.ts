/**
 * Rules of the light gardens, without any rendering. Light runs along a grid from lanterns to
 * flowers. Mirrors have two sides and two positions, so that one turn changes several beams.
 */

/** Directions on the grid: 0 is +x, 1 is +z, 2 is -x and 3 is -z. */
export type Way = 0 | 1 | 2 | 3;

/** Colours of light as bits, so that they can be mixed. */
export const RED = 1;
export const GREEN = 2;
export const BLUE = 4;
export const WHITE = 7;

interface Cell {
  x: number;
  z: number;
}

export type Piece = Cell &
  (
    | { kind: 'lantern'; way: Way; color: number }
    /** Opens when it gets exactly this colour. */
    | { kind: 'flower'; color: number }
    /** `turn` 0 lies from the lower left to the upper right when seen from above, 1 the other way. */
    | { kind: 'mirror'; turn: 0 | 1; link?: number }
    /** Lets one half of the light through and reflects the other one. It never turns. */
    | { kind: 'crystal'; turn: 0 | 1 }
    /** Sends red to the left, green straight on and blue to the right. */
    | { kind: 'prism' }
    /** Coloured glass. */
    | { kind: 'glass'; color: number }
    /** A bud that opens all gates with the same number while light shines on it. */
    | { kind: 'bud'; gate: number }
    | { kind: 'gate'; gate: number }
  );

export type PieceOf<K extends Piece['kind']> = Extract<Piece, { kind: K }>;

export interface Level {
  size: number;
  pieces: readonly Piece[];
}

/** A straight piece of light between two cells. The last cell may lie outside of the grid. */
export interface Beam {
  from: Cell;
  to: Cell;
  color: number;
}

export interface Traced {
  beams: Beam[];
  /** Colour that reaches each piece, by its index in the level. */
  light: number[];
  open: ReadonlySet<number>;
  solved: boolean;
}

const STEPS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

/** Direction after a mirror. */
export const reflect = (way: Way, turn: 0 | 1): Way => (turn === 0 ? 3 - way : way ^ 1) as Way;

/** Follows all light through a level. `turns` holds the position of each mirror in order. */
export function trace({ size, pieces }: Level, turns: readonly number[]): Traced {
  const at = new Map<number, number>();
  pieces.forEach(({ x, z }, i) => at.set(z * size + x, i));
  const turnOf = new Map<number, 0 | 1>();
  let mirror = 0;
  pieces.forEach((piece, i) => {
    if (piece.kind === 'mirror') turnOf.set(i, (turns[mirror++] ?? piece.turn) as 0 | 1);
  });

  let open = new Set<number>();
  // An open gate only ever adds light, so this ends after a few rounds.
  for (;;) {
    const beams: Beam[] = [];
    const light = pieces.map(() => 0);
    const seen = new Set<number>();
    const queue: { x: number; z: number; way: Way; color: number }[] = [];
    const send = (cell: Cell, way: Way, color: number): void => {
      // Each colour is followed on its own, so that loops of light come to an end.
      let fresh = 0;
      for (const bit of [RED, GREEN, BLUE]) {
        const key = ((cell.z * size + cell.x) * 4 + way) * 8 + bit;
        if ((color & bit) === 0 || seen.has(key)) continue;
        seen.add(key);
        fresh |= bit;
      }
      if (fresh > 0) queue.push({ x: cell.x, z: cell.z, way, color: fresh });
    };
    for (const piece of pieces) if (piece.kind === 'lantern') send(piece, piece.way, piece.color);

    for (let head = 0; head < queue.length; head++) {
      const { x: fx, z: fz, way, color } = queue[head]!;
      const [dx, dz] = STEPS[way];
      let x = fx + dx;
      let z = fz + dz;
      const inside = (): boolean => x >= 0 && z >= 0 && x < size && z < size;
      let hit = -1;
      while (inside()) {
        hit = at.get(z * size + x) ?? -1;
        if (hit >= 0) break;
        x += dx;
        z += dz;
      }
      beams.push({ from: { x: fx, z: fz }, to: { x, z }, color });
      if (hit < 0) continue;
      light[hit]! |= color;
      const piece = pieces[hit]!;
      if (piece.kind === 'mirror') send(piece, reflect(way, turnOf.get(hit)!), color);
      else if (piece.kind === 'crystal') {
        send(piece, way, color);
        send(piece, reflect(way, piece.turn), color);
      } else if (piece.kind === 'prism') {
        send(piece, ((way + 3) % 4) as Way, color & RED);
        send(piece, way, color & GREEN);
        send(piece, ((way + 1) % 4) as Way, color & BLUE);
      } else if (piece.kind === 'glass') send(piece, way, color & piece.color);
      else if (piece.kind === 'gate' && open.has(piece.gate)) send(piece, way, color);
    }

    const next = new Set<number>();
    pieces.forEach((piece, i) => {
      if (piece.kind === 'bud' && light[i]! > 0) next.add(piece.gate);
    });
    if (next.size === open.size) {
      const solved = pieces.every(
        (piece, i) => piece.kind !== 'flower' || light[i] === piece.color,
      );
      return { beams, light, open, solved };
    }
    open = next;
  }
}

/** Light between two neighbouring cells. The lower one may be -1, where light leaves the grid. */
export interface Ray extends Cell {
  /** 0 runs along x and 1 along z. */
  axis: 0 | 1;
  color: number;
}

/** All light as short pieces. Beams on the same way are mixed. */
export function raysOf({ beams }: Traced, size: number): Ray[] {
  const rays = new Map<string, Ray>();
  for (const { from, to, color } of beams) {
    const dx = Math.sign(to.x - from.x);
    const dz = Math.sign(to.z - from.z);
    const steps = Math.abs(to.x - from.x) + Math.abs(to.z - from.z);
    for (let i = 0; i < steps; i++) {
      const x = Math.min(from.x + dx * i, from.x + dx * (i + 1));
      const z = Math.min(from.z + dz * i, from.z + dz * (i + 1));
      const axis = dx === 0 ? 1 : 0;
      const key = `${x},${z},${axis}`;
      const ray = rays.get(key);
      if (ray) ray.color |= color;
      else if (Math.max(x, z) < size) rays.set(key, { x, z, axis, color });
    }
  }
  return [...rays.values()];
}

/** One level that is being played. */
export class LightRiddle {
  readonly level: Level;
  readonly mirrors: readonly PieceOf<'mirror'>[];
  readonly turns: number[];

  constructor(level: Level, turns?: readonly number[]) {
    this.level = level;
    this.mirrors = level.pieces.filter((piece) => piece.kind === 'mirror');
    this.turns = this.mirrors.map((mirror, i) => (turns?.[i] ?? mirror.turn) & 1);
  }

  /** Turns a mirror, together with all others that are linked to it. */
  turn(index: number): void {
    const mirror = this.mirrors[index];
    if (!mirror) return;
    this.mirrors.forEach((other, i) => {
      const together = mirror.link !== undefined && other.link === mirror.link;
      if (i === index || together) this.turns[i]! ^= 1;
    });
  }

  trace(): Traced {
    return trace(this.level, this.turns);
  }
}

export interface Analysis {
  /** Positions of all mirrors that solve the level. */
  solutions: number[][];
  /** Fewest turns from the start to a solution. */
  distance: number;
  /** Flowers that are open at the start. */
  lit: number;
  /** True when somebody who only makes turns that open more flowers gets stuck. */
  trap: boolean;
  /** Share of all positions from which every turn makes it worse or no better. */
  dead: number;
  /** Mirrors that light touches on both sides in the solution. */
  shared: number;
  /** True when the solution needs every mirror and crystal. */
  tight: boolean;
}

/** Tries all positions of a level. */
export function analyse(level: Level): Analysis {
  const start = new LightRiddle(level);
  // Linked mirrors count as one, because they only turn together.
  const handles = start.mirrors
    .map((_, i) => i)
    .filter((i) => {
      const { link } = start.mirrors[i]!;
      return link === undefined || start.mirrors.findIndex((other) => other.link === link) === i;
    });
  const total = 2 ** handles.length;
  const flowers = level.pieces.flatMap((piece, i) => (piece.kind === 'flower' ? [i] : []));
  const states: { turns: number[]; lit: number; solved: boolean }[] = [];
  for (let code = 0; code < total; code++) {
    const riddle = new LightRiddle(level);
    handles.forEach((mirror, bit) => (code >> bit) & 1 && riddle.turn(mirror));
    const { light, solved } = riddle.trace();
    const lit = flowers.filter(
      (i) => light[i] === (level.pieces[i] as PieceOf<'flower'>).color,
    ).length;
    states.push({ turns: riddle.turns, lit, solved });
  }
  const bits = (code: number): number => code.toString(2).replaceAll('0', '').length;
  const solved = states.flatMap((state, code) => (state.solved ? [code] : []));
  const better = (code: number): number[] =>
    handles
      .map((_, bit) => code ^ (1 << bit))
      .filter((next) => states[next]!.lit > states[code]!.lit);
  // Everything that can be reached by turns that each open one more flower.
  const reached = new Set([0]);
  for (const code of reached) for (const next of better(code)) reached.add(next);
  let shared = 0;
  let tight = false;
  if (solved.length === 1) {
    const { turns } = states[solved[0]!]!;
    const { beams } = trace(level, turns);
    const sides = new Map<string, Set<string>>();
    for (const { from, to } of beams) {
      const key = `${to.x},${to.z}`;
      const way = `${Math.sign(to.x - from.x)},${Math.sign(to.z - from.z)}`;
      (sides.get(key) ?? sides.set(key, new Set()).get(key)!).add(way);
    }
    const used = (piece: Cell): number => sides.get(`${piece.x},${piece.z}`)?.size ?? 0;
    shared = start.mirrors.filter((mirror) => used(mirror) > 1).length;
    tight = level.pieces.every((piece) => piece.kind === 'lantern' || used(piece) > 0);
  }
  return {
    solutions: solved.map((code) => states[code]!.turns),
    distance: Math.min(...solved.map(bits)),
    lit: states[0]!.lit,
    trap: !solved.some((code) => reached.has(code)),
    dead: states.filter((state, code) => !state.solved && better(code).length === 0).length / total,
    shared,
    tight,
  };
}
