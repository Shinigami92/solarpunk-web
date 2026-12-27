/** Keeps the number of sounds that play at once below a limit. Times are in seconds. */
export class VoiceLimiter {
  readonly capacity: number;
  private readonly ends: Float64Array;
  private readonly starts: Float64Array;
  private readonly priorities: Float64Array;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.ends = new Float64Array(capacity).fill(-Infinity);
    this.starts = new Float64Array(capacity);
    this.priorities = new Float64Array(capacity);
  }

  /**
   * Returns a slot for a new voice or -1. When everything is in use, the least important and
   * oldest voice has to go, unless all voices matter more than the new one.
   */
  acquire(start: number, duration: number, priority: number): number {
    let slot = -1;
    let weakest = -1;
    for (let i = 0; i < this.capacity; i++) {
      if (this.ends[i]! <= start) {
        slot = i;
        break;
      }
      const rank = this.priorities[i]!;
      if (rank > priority) continue;
      const least = weakest < 0 ? Infinity : this.priorities[weakest]!;
      const older = weakest >= 0 && this.starts[i]! < this.starts[weakest]!;
      if (rank < least || (rank === least && older)) weakest = i;
    }
    if (slot < 0) slot = weakest;
    if (slot < 0) return -1;
    this.starts[slot] = start;
    this.ends[slot] = start + duration;
    this.priorities[slot] = priority;
    return slot;
  }

  release(slot: number): void {
    this.ends[slot] = -Infinity;
  }

  active(now: number): number {
    let count = 0;
    for (const end of this.ends) if (end > now) count++;
    return count;
  }
}
