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

/** Water channel: every sluice sends its water to one of two outlets. */
export class Sluices {
  static readonly BASINS = 3;
  /** Outlets of each gate: `g1` is another gate, `b0` a basin, `x` a drain. */
  private static readonly OUTLETS = [
    [
      ['g1', 'x'],
      ['g2', 'b0'],
    ],
    [
      ['b0', 'x'],
      ['b1', 'g3'],
    ],
    [
      ['x', 'b2'],
      ['g3', 'x'],
    ],
    [
      ['b1', 'x'],
      ['b2', 'b1'],
    ],
  ] as const;
  readonly gates = [0, 0, 0, 0];

  reset(): void {
    this.gates.fill(0);
  }

  turn(index: number): void {
    if (index in this.gates) this.gates[index] = 1 - this.gates[index]!;
  }

  /** Follows the water from the first gate. */
  flow(): { gates: Set<number>; basins: Set<number> } {
    const gates = new Set<number>();
    const basins = new Set<number>();
    const queue = [0];
    while (queue.length > 0) {
      const gate = queue.pop()!;
      if (gates.has(gate)) continue;
      gates.add(gate);
      for (const outlet of Sluices.OUTLETS[gate]![this.gates[gate]!]!) {
        if (outlet.startsWith('g')) queue.push(Number(outlet[1]));
        else if (outlet.startsWith('b')) basins.add(Number(outlet[1]));
      }
    }
    return { gates, basins };
  }

  get solved(): boolean {
    return this.flow().basins.size === Sluices.BASINS;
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
