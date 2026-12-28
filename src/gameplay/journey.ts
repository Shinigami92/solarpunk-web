import type { Mode } from '../player/player.ts';

/** How the player moved: on foot, by bicycle, with the wing, or in the water. */
export type Travel = 0 | 1 | 2 | 3;
const TRAVEL: Partial<Record<Mode, Travel>> = { ride: 1, glide: 2, swim: 3 };
/** Added to the first point of a new line, for example after travelling with the map. */
const BREAK = 4;
/** Metres between two points, for each kind of travel. */
const GAP = [7, 10, 14, 7] as const;
const LEAP = 70;
const LIMIT = 2400;

export interface Leg {
  travel: Travel;
  points: [x: number, z: number][];
}

/** The way that the player took through the city, for the map. */
export class Journey {
  /** Groups of three whole numbers: x, z and the kind of travel. */
  private data: number[] = [];

  get length(): number {
    return this.data.length / 3;
  }

  add(x: number, z: number, mode: Mode): void {
    const { data } = this;
    const travel = TRAVEL[mode] ?? 0;
    const n = data.length;
    const distance = n === 0 ? Infinity : Math.hypot(data[n - 3]! - x, data[n - 2]! - z);
    if (distance < GAP[travel]) return;
    data.push(Math.round(x), Math.round(z), travel + (distance > LEAP ? BREAK : 0));
    if (this.length > LIMIT) this.thin();
  }

  /** Points that change the line the least go first, so that a long game needs no more room. */
  private thin(): void {
    const { data } = this;
    const cost: { at: number; off: number }[] = [];
    for (let i = 3; i < data.length - 3; i += 3) {
      const plain = data[i + 2] === data[i + 5] && data[i + 2]! < BREAK;
      if (!plain) continue;
      const [ax, az, bx, bz] = [data[i - 3]!, data[i - 2]!, data[i + 3]!, data[i + 4]!];
      const long = Math.hypot(bx - ax, bz - az) || 1;
      const side = Math.abs((data[i]! - ax) * (bz - az) - (data[i + 1]! - az) * (bx - ax)) / long;
      // Very long gaps would look wrong as soon as the player comes back to the same street.
      cost.push({ at: i, off: side + long * 0.02 });
    }
    const drop = new Set<number>();
    for (const { at } of cost.toSorted((a, b) => a.off - b.off)) {
      if (drop.size >= LIMIT / 4) break;
      if (!drop.has(at - 3) && !drop.has(at + 3)) drop.add(at);
    }
    this.data = data.filter((_, i) => !drop.has(i - (i % 3)));
  }

  /** Lines of one kind of travel. Neighbours share a point, so that nothing is missing between. */
  legs(): Leg[] {
    const { data } = this;
    const legs: Leg[] = [];
    for (let i = 0; i < data.length; i += 3) {
      const [x, z, kind] = [data[i]!, data[i + 1]!, data[i + 2]!];
      const travel = (kind % BREAK) as Travel;
      const last = legs.at(-1);
      if (!last || kind >= BREAK) legs.push({ travel, points: [[x, z]] });
      else if (last.travel === travel) last.points.push([x, z]);
      else legs.push({ travel, points: [last.points.at(-1)!, [x, z]] });
    }
    return legs;
  }

  save(): number[] {
    return [...this.data];
  }

  load(value: unknown): void {
    if (!Array.isArray(value) || value.length % 3 !== 0 || value.length > (LIMIT + 1) * 3) return;
    const valid = value.every(
      (n, i) =>
        Number.isInteger(n) &&
        (i % 3 === 2 ? n >= 0 && n < BREAK * 2 : Math.abs(n as number) < 2000),
    );
    if (valid) this.data = value as number[];
  }

  clear(): void {
    this.data = [];
  }
}
