/** Rules of the site puzzles, without any rendering. Every puzzle can always be solved. */

/** Directions in steps of 45 degrees, starting at +x and turning towards +z. */
const STEPS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
] as const;

/**
 * Light chain: mirrors on a grid pass the sunbeam on. The value of a mirror is the direction in
 * which it sends the light. Each mirror also turns the one before it. So whoever follows the light
 * destroys what they have just set, and has to find out that the chain is solved from its end.
 */
export class LightChain {
  static readonly SIZE = 7;
  readonly source = { x: 0, z: 3, direction: 0 };
  readonly target = { x: 6, z: 1 };
  private static readonly START = [5, 3, 1, 5] as const;
  readonly mirrors = [
    { x: 2, z: 3, turn: 5 },
    { x: 2, z: 6, turn: 3 },
    { x: 5, z: 6, turn: 1 },
    { x: 5, z: 2, turn: 5 },
  ];
  /** Turns since the player began. */
  turns = 0;

  turn(index: number): void {
    if (!(index in this.mirrors)) return;
    this.turns++;
    for (const mirror of this.mirrors.slice(Math.max(0, index - 1), index + 1)) {
      mirror.turn = (mirror.turn + 1) % 8;
    }
  }

  reset(): void {
    this.turns = 0;
    LightChain.START.forEach((turn, i) => (this.mirrors[i]!.turn = turn));
  }

  /** Cells that the beam passes, from the source to where it leaves the grid or hits the target. */
  trace(): { path: { x: number; z: number }[]; solved: boolean } {
    let { x, z, direction } = this.source;
    const path = [{ x, z }];
    const used = new Set<number>();
    for (let i = 0; i < 64; i++) {
      const [dx, dz] = STEPS[direction]!;
      x += dx;
      z += dz;
      if (x < 0 || z < 0 || x >= LightChain.SIZE || z >= LightChain.SIZE) break;
      path.push({ x, z });
      if (x === this.target.x && z === this.target.z) {
        return { path, solved: used.size === this.mirrors.length };
      }
      const hit = this.mirrors.findIndex((mirror) => mirror.x === x && mirror.z === z);
      if (hit < 0) continue;
      if (used.has(hit)) break;
      used.add(hit);
      direction = this.mirrors[hit]!.turn;
    }
    return { path, solved: false };
  }
}

/** Wind turbine: open all clamps, then turn the head until it faces the wind. */
export class WindHead {
  static readonly STEPS = 8;
  readonly wind = 5;
  readonly clamps = [false, false, false];
  heading = 1;

  reset(): void {
    this.clamps.fill(false);
    this.heading = 1;
  }

  open(index: number): void {
    if (index in this.clamps) this.clamps[index] = true;
  }

  get free(): boolean {
    return this.clamps.every(Boolean);
  }

  turn(): void {
    if (this.free) this.heading = (this.heading + 1) % WindHead.STEPS;
  }

  get solved(): boolean {
    return this.free && this.heading === this.wind;
  }
}

/**
 * Water channel: three basins of different size share all the water. Whoever opens one and then
 * another lets the water run until the first is empty or the second is full. There is nothing to
 * measure with except the basins themselves, so that an even share needs a plan.
 */
export class Basins {
  static readonly SIZES = [8, 5, 3] as const;
  static readonly GOAL = [4, 4, 0] as const;
  static readonly NAMES = ['great', 'middle', 'small'] as const;
  readonly levels: number[] = [8, 0, 0];
  /** The basin whose water is about to run. */
  open: number | undefined;
  /** Pours since the player began. */
  pours = 0;

  static valid(levels: readonly number[]): boolean {
    return (
      levels.length === Basins.SIZES.length &&
      levels.every(
        (level, i) => Number.isInteger(level) && level >= 0 && level <= Basins.SIZES[i]!,
      ) &&
      levels.reduce((sum, level) => sum + level, 0) === Basins.SIZES[0]
    );
  }

  reset(): void {
    this.set([Basins.SIZES[0], 0, 0]);
    this.pours = 0;
  }

  set(levels: readonly number[]): void {
    levels.forEach((level, i) => (this.levels[i] = level));
    this.open = undefined;
  }

  /** Whether the valve of a basin would do anything now. */
  usable(index: number): boolean {
    if (this.open === index) return true;
    if (this.open === undefined) return this.levels[index]! > 0;
    return this.levels[index]! < Basins.SIZES[index]!;
  }

  /** Opens a basin, closes it again, or lets the water of the open one run into this one. */
  use(index: number): boolean {
    const { levels, open } = this;
    if (!(index in levels) || !this.usable(index)) return false;
    if (open === undefined) this.open = index;
    else {
      this.open = undefined;
      if (open === index) return true;
      const amount = Math.min(levels[open]!, Basins.SIZES[index]! - levels[index]!);
      levels[open]! -= amount;
      levels[index]! += amount;
      this.pours++;
    }
    return true;
  }

  get solved(): boolean {
    return this.levels.every((level, i) => level === Basins.GOAL[i]);
  }
}

/** Tram stop: switches that connect the overhead line from the depot to the stop. */
export class Switches {
  /** Where each switch leads for both of its positions. */
  private static readonly NEXT = [
    ['s1', 's2'],
    ['end', 's3'],
    ['s3', 'end'],
    ['end', 'stop'],
  ] as const;
  readonly points = [0, 0, 0, 0];

  reset(): void {
    this.points.fill(0);
  }

  turn(index: number): void {
    if (index in this.points) this.points[index] = 1 - this.points[index]!;
  }

  /** Switches that carry power, in order. */
  route(): { powered: number[]; solved: boolean } {
    const powered: number[] = [];
    let at = 0;
    for (;;) {
      powered.push(at);
      const next = Switches.NEXT[at]![this.points[at]!]!;
      if (next === 'stop') return { powered, solved: true };
      if (next === 'end') return { powered, solved: false };
      at = Number(next[1]);
    }
  }
}

/** Rooftop garden: a vine follows the player from blossom to blossom, in any pace. */
export class VineTrail {
  reached = 0;
  readonly count: number;

  constructor(count: number) {
    this.count = count;
  }

  /** Returns true when the vine grew. Only the next blossom counts. */
  touch(index: number): boolean {
    if (index !== this.reached || this.solved) return false;
    this.reached++;
    return true;
  }

  get solved(): boolean {
    return this.reached >= this.count;
  }
}
