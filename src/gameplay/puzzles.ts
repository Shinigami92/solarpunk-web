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

/**
 * Wind turbine: three rings of sails around the mast keep the wind away. Each has one gate, and every
 * winch turns two of them by one step. So nobody can set one ring after the other, but has to find
 * out how often each winch must pull. Positions are directions like those of the mirrors.
 */
export class WindRings {
  static readonly STEPS = 8;
  /** Rings that each winch turns. 0 is the outer one. */
  static readonly PAIRS = [
    [0, 1],
    [1, 2],
    [2, 0],
  ] as const;
  static readonly NAMES = ['outer', 'middle', 'inner'] as const;
  static readonly START = [2, 0, 1] as const;
  /** Direction that the wind comes from. */
  readonly wind = 5;
  readonly rings: number[] = [...WindRings.START];
  /** Pulls since the start or since the last time the player was successful. */
  pulls = 0;

  reset(): void {
    this.set(WindRings.START);
    this.pulls = 0;
  }

  set(rings: readonly number[]): void {
    rings.forEach((turn, i) => (this.rings[i] = turn % WindRings.STEPS));
  }

  pull(winch: number): void {
    const pair = WindRings.PAIRS[winch];
    if (!pair) return;
    this.pulls++;
    for (const ring of pair) this.rings[ring] = (this.rings[ring]! + 1) % WindRings.STEPS;
  }

  isOpen(ring: number): boolean {
    return this.rings[ring] === this.wind;
  }

  /** How many rings the wind passes before it meets a closed one. */
  get open(): number {
    const closed = this.rings.findIndex((turn) => turn !== this.wind);
    return closed < 0 ? this.rings.length : closed;
  }

  get solved(): boolean {
    return this.open === this.rings.length;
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

/**
 * Tram stop: wagons around a turntable have to form one train. Only the wagon next to the turntable
 * can leave a track, and the short sidings hardly have any room. So the exit track, where the train
 * shall stand in the end, has to serve as a siding for a while. Every move can be taken back.
 */
export class Shunting {
  /** Wagons that fit on each track. The last one is the exit track with the engine at its end. */
  static readonly SIZES = [2, 1, 1, 4] as const;
  static readonly EXIT = 3;
  /** Signs of the wagons, in the order in which they follow the engine. */
  static readonly NAMES = ['sun', 'wave', 'leaf', 'blossom'] as const;
  private static readonly START = [[0, 3], [], [1], [2]] as const;
  private static readonly GOAL = [[], [], [], [0, 1, 2, 3]] as const;
  /** Stands for the turntable in a list of places. */
  private static readonly TABLE = 16;
  /** Wagons on each track, from its far end to the turntable. */
  tracks: number[][] = Shunting.START.map((wagons) => [...wagons]);
  /** The wagon on the turntable. */
  table: number | undefined;
  /** The track that the turntable looks to. */
  facing: number = Shunting.EXIT;
  /** How often the player has used a lever. */
  pulls = 0;

  reset(): void {
    this.lay(Shunting.START);
    this.facing = Shunting.EXIT;
    this.pulls = 0;
  }

  finish(): void {
    this.lay(Shunting.GOAL);
  }

  private lay(tracks: readonly (readonly number[])[]): void {
    this.tracks = tracks.map((wagons) => [...wagons]);
    this.table = undefined;
  }

  /** Place of each wagon as a number, for saving. */
  get places(): number[] {
    const places = Shunting.NAMES.map(() => Shunting.TABLE);
    this.tracks.forEach((wagons, track) =>
      wagons.forEach((wagon, i) => (places[wagon] = track * 4 + i)),
    );
    return places;
  }

  /** Puts all wagons to the given places. Returns false if they can't stand like that. */
  place(places: readonly number[]): boolean {
    const tracks: number[][] = Shunting.SIZES.map(() => []);
    let table: number | undefined;
    if (places.length !== Shunting.NAMES.length) return false;
    // From the ends of the tracks to the turntable
    for (const [wagon, place] of [...places.entries()].toSorted((a, b) => a[1] - b[1])) {
      const track = Math.floor(place / 4);
      if (place === Shunting.TABLE && table === undefined) table = wagon;
      else if (tracks[track]?.length === place % 4 && place % 4 < Shunting.SIZES[track]!)
        tracks[track]!.push(wagon);
      else return false;
    }
    this.tracks = tracks;
    this.table = table;
    return true;
  }

  /** The wagon that the lever of a track would move now. */
  next(track: number): number | undefined {
    return this.table ?? this.tracks[track]?.at(-1);
  }

  /** Whether the lever of a track would do anything now. */
  usable(track: number): boolean {
    const wagons = this.tracks[track];
    if (!wagons) return false;
    return this.table === undefined ? wagons.length > 0 : wagons.length < Shunting.SIZES[track]!;
  }

  /** Pulls the next wagon onto the turntable, or pushes the one that stands there onto the track. */
  use(track: number): boolean {
    if (!this.usable(track)) return false;
    const wagons = this.tracks[track]!;
    if (this.table === undefined) this.table = wagons.pop();
    else {
      wagons.push(this.table);
      this.table = undefined;
    }
    this.facing = track;
    this.pulls++;
    return true;
  }

  /** How many wagons behind the engine already stand where they belong. */
  get coupled(): number {
    const wrong = this.tracks[Shunting.EXIT]!.findIndex((wagon, i) => wagon !== i);
    return wrong < 0 ? this.tracks[Shunting.EXIT]!.length : wrong;
  }

  get solved(): boolean {
    return this.coupled === Shunting.NAMES.length;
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
