/** One of the six stones that sing in the middle of the cistern. */
export interface Stone {
  name: string;
  /** For how many touches it rings, its own one included. It is as tall as it rings long. */
  rings: number;
  midi: number;
  color: number;
}

/** Around the middle, against the clock. Together they are the chord of the hall. */
export const STONES: readonly Stone[] = [
  { name: 'violet', rings: 5, midi: 66, color: 0x9d6bff },
  { name: 'blue', rings: 10, midi: 50, color: 0x3f7dff },
  { name: 'green', rings: 8, midi: 57, color: 0x35e08a },
  { name: 'white', rings: 2, midi: 76, color: 0xd8f6ff },
  { name: 'rose', rings: 7, midi: 62, color: 0xff6fae },
  { name: 'turquoise', rings: 4, midi: 69, color: 0x2fe6e6 },
];

/** Channels in the floor. Two triangles, and one bridge between them. */
export const CHANNELS: readonly (readonly [number, number])[] = [
  [0, 1],
  [0, 2],
  [1, 2],
  [2, 3],
  [3, 4],
  [3, 5],
  [4, 5],
];

export type Touch = 'sings' | 'mute' | 'done';

/**
 * The riddle of the singing stones. A touched stone rings, and with every further touch the light
 * in all other stones sinks by one ring. Sound only travels along the channels, so the next stone
 * has to be a neighbour of the last one. All six have to ring at once.
 */
export class Choir {
  /** Rings of light that are left in each stone. */
  readonly left: number[] = STONES.map(() => 0);
  /** The stone that was touched last. */
  last: number | undefined;
  /** Touches since the last silence, and all of them. */
  touches = 0;
  tries = 0;
  solved = false;

  static neighbours(index: number): number[] {
    return CHANNELS.flatMap(([a, b]) => (a === index ? [b] : b === index ? [a] : []));
  }

  get silent(): boolean {
    return this.left.every((left) => left === 0);
  }

  get sounding(): number {
    return this.left.filter((left) => left > 0).length;
  }

  /** Whether a stone would answer now. */
  answers(index: number): boolean {
    if (this.solved) return false;
    return this.last === undefined || Choir.neighbours(this.last).includes(index);
  }

  touch(index: number): Touch {
    if (this.solved) return 'done';
    if (!STONES[index] || !this.answers(index)) return 'mute';
    this.left.forEach((left, i) => (this.left[i] = Math.max(0, left - 1)));
    this.left[index] = STONES[index]!.rings;
    this.last = index;
    this.touches++;
    this.tries++;
    if (this.left.every((left) => left > 0)) this.finish();
    return 'sings';
  }

  /** The bud in the middle takes all sound back, so that any stone may begin again. */
  hush(): void {
    if (this.solved) return;
    this.left.fill(0);
    this.last = undefined;
    this.touches = 0;
  }

  /** From now on they sing for ever. */
  finish(): void {
    this.solved = true;
    STONES.forEach(({ rings }, i) => (this.left[i] = rings));
  }

  reset(): void {
    this.solved = false;
    this.hush();
    this.tries = 0;
  }

  /** As a list of numbers for the save: the last stone, or -1, and then the rings that are left. */
  save(): number[] {
    return [this.last ?? -1, ...this.left];
  }

  load(value: unknown): void {
    if (!Array.isArray(value) || value.length !== STONES.length + 1) return;
    const [last, ...left] = value as number[];
    const fits = (n: unknown, low: number, high: number): boolean =>
      Number.isInteger(n) && (n as number) >= low && (n as number) <= high;
    if (!fits(last, 0, STONES.length - 1)) return;
    if (!left.every((n, i) => fits(n, 0, STONES[i]!.rings))) return;
    if (left[last!] !== STONES[last!]!.rings) return;
    this.last = last;
    left.forEach((n, i) => (this.left[i] = n));
    this.touches = this.sounding;
  }
}
