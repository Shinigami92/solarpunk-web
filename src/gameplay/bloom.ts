import { TERRAIN_HALF } from '../world/plan/layout.ts';
import { clamp, smoothstep } from '../world/random.ts';
import { BLOOM_RADIUS } from './goals.ts';

export const BLOOM_SIDE = 256;
const CELL = (2 * TERRAIN_HALF) / BLOOM_SIDE;
/** Seconds that the wave needs from the green heart to its edge. */
const WAVE_TIME = 4.5;

interface Wave {
  x: number;
  z: number;
  radius: number;
  time: number;
  duration: number;
}

/** How awake each place in the city is, as a small map from 0 (dormant) to 255 (blooming). */
export class BloomField {
  readonly data = new Uint8Array(BLOOM_SIDE * BLOOM_SIDE);
  /** Grows with every change, so that the renderer knows when to upload the map. */
  version = 0;
  private waves: Wave[] = [];

  /** Starts a wave. Without a duration the area blooms at once, for example after loading. */
  add(x: number, z: number, radius = BLOOM_RADIUS, duration = WAVE_TIME): void {
    const wave = { x, z, radius, duration, time: 0 };
    if (duration > 0) this.waves.push(wave);
    else this.paint(wave, 1);
  }

  /** Everything sleeps again. */
  clear(): void {
    this.data.fill(0);
    this.waves = [];
    this.version++;
  }

  get active(): boolean {
    return this.waves.length > 0;
  }

  update(delta: number): void {
    if (this.waves.length === 0) return;
    for (const wave of this.waves) {
      wave.time += delta;
      this.paint(wave, clamp(wave.time / wave.duration, 0, 1));
    }
    this.waves = this.waves.filter(({ time, duration }) => time < duration);
  }

  private paint({ x, z, radius }: Wave, progress: number): void {
    const front = radius * (1 - (1 - progress) ** 2) + 12 * progress;
    const from = (value: number): number =>
      Math.max(0, Math.floor((value - front + TERRAIN_HALF) / CELL));
    const to = (value: number): number =>
      Math.min(BLOOM_SIDE - 1, Math.ceil((value + front + TERRAIN_HALF) / CELL));
    for (let iz = from(z); iz <= to(z); iz++) {
      for (let ix = from(x); ix <= to(x); ix++) {
        const cx = (ix + 0.5) * CELL - TERRAIN_HALF;
        const cz = (iz + 0.5) * CELL - TERRAIN_HALF;
        const distance = Math.hypot(cx - x, cz - z);
        const value =
          255 *
          (1 - smoothstep(front - 14, front, distance)) *
          (1 - 0.75 * smoothstep(radius * 0.72, radius, distance));
        const cell = iz * BLOOM_SIDE + ix;
        if (value > this.data[cell]!) this.data[cell] = value;
      }
    }
    this.version++;
  }

  /** From 0 to 1. */
  at(x: number, z: number): number {
    const ix = clamp(Math.floor((x + TERRAIN_HALF) / CELL), 0, BLOOM_SIDE - 1);
    const iz = clamp(Math.floor((z + TERRAIN_HALF) / CELL), 0, BLOOM_SIDE - 1);
    return this.data[iz * BLOOM_SIDE + ix]! / 255;
  }
}
