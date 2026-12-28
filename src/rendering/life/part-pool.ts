import { StorageBufferAttribute } from 'three/webgpu';
import type { PartRequest, PartResponse } from './figure-worker.ts';
import { lodTile } from './figure.ts';
import { tileVertices, VERTEX_FLOATS } from './pieces.ts';

/** Vertices that fit into the pool. 48 bytes each. */
export const POOL_VERTICES = 560_000;

/** `first` of a part that had to leave the pool. */
export const GONE = -2;

export interface Part {
  lod: number;
  /** First vertex in the pool, -1 while the worker still builds it, or `GONE`. */
  first: number;
  vertices: number;
  tiles: number;
  /** Frame in which it was drawn last. */
  used: number;
}

/** Free and used ranges of a long list. */
export class Ranges {
  /** Sorted pairs of start and end. */
  readonly free: [number, number][];

  constructor(size: number) {
    this.free = [[0, size]];
  }

  take(count: number): number {
    for (let i = 0; i < this.free.length; i++) {
      const range = this.free[i]!;
      if (range[1] - range[0] < count) continue;
      const start = range[0];
      range[0] += count;
      if (range[0] === range[1]) this.free.splice(i, 1);
      return start;
    }
    return -1;
  }

  give(start: number, count: number): void {
    const { free } = this;
    let i = 0;
    while (i < free.length && free[i]![0] < start) i++;
    free.splice(i, 0, [start, start + count]);
    for (const k of [i, i - 1]) {
      const a = free[k];
      const b = free[k + 1];
      if (a && b && a[1] === b[0]) {
        a[1] = b[1];
        free.splice(k + 1, 1);
      }
    }
  }
}

/** Vertices of all parts that somebody near the player wears. A worker builds them on demand. */
export class PartPool {
  readonly buffer = new StorageBufferAttribute(new Float32Array(POOL_VERTICES * VERTEX_FLOATS), 4);
  frame = 0;
  private readonly parts = new Map<string, Part>();
  private readonly waiting = new Map<number, Part>();
  private readonly arrived: PartResponse[] = [];
  private readonly ranges = new Ranges(POOL_VERTICES);
  private readonly worker: Worker;
  private next = 0;

  constructor() {
    this.worker = new Worker(new URL('./figure-worker.ts', import.meta.url), { type: 'module' });
    this.worker.addEventListener('message', ({ data }: MessageEvent<PartResponse>) =>
      this.arrived.push(data),
    );
  }

  /** Asks for a part. It is ready when `first` is not negative. */
  get(name: string, lod: number): Part {
    const key = `${lod} ${name}`;
    let part = this.parts.get(key);
    if (!part) {
      part = { lod, first: -1, vertices: 0, tiles: 0, used: this.frame };
      this.parts.set(key, part);
      const id = this.next++;
      this.waiting.set(id, part);
      this.worker.postMessage({ id, name, lod } satisfies PartRequest);
    }
    part.used = this.frame;
    return part;
  }

  /**
   * Copies finished parts into the pool. Call it once per frame. `drawn` tells whether somebody was
   * visible in the last frame, because only then the changes have reached the GPU.
   */
  update(drawn: boolean): void {
    this.frame++;
    if (drawn) this.buffer.clearUpdateRanges();
    // A few parts per frame, so that uploads stay short.
    for (let budget = 40_000; budget > 0 && this.arrived.length > 0;) {
      const { id, data } = this.arrived.shift()!;
      const part = this.waiting.get(id)!;
      this.waiting.delete(id);
      part.vertices = data.length / VERTEX_FLOATS;
      part.tiles = part.vertices / tileVertices(lodTile(part.lod));
      budget -= part.vertices;
      part.first = part.vertices === 0 ? 0 : this.reserve(part.vertices);
      if (part.first < 0) {
        // No room at all: forget it, somebody will ask again.
        for (const [key, value] of this.parts) if (value === part) this.parts.delete(key);
        part.first = GONE;
        continue;
      }
      if (part.vertices === 0) continue;
      const start = part.first * VERTEX_FLOATS;
      (this.buffer.array as Float32Array).set(data, start);
      this.buffer.addUpdateRange(start, data.length);
      this.buffer.needsUpdate = true;
    }
  }

  private reserve(count: number): number {
    let first = this.ranges.take(count);
    while (first < 0) {
      // Throw away what nobody has worn for the longest time.
      let oldest = '';
      let since = this.frame - 30;
      for (const [key, { used, first: at, vertices }] of this.parts) {
        if (at < 0 || vertices === 0 || used >= since) continue;
        since = used;
        oldest = key;
      }
      if (!oldest) return -1;
      const part = this.parts.get(oldest)!;
      this.parts.delete(oldest);
      this.ranges.give(part.first, part.vertices);
      part.first = GONE;
      first = this.ranges.take(count);
    }
    return first;
  }

  dispose(): void {
    this.worker.terminate();
  }
}
