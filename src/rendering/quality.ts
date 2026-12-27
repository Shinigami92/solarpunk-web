import type { Settings } from '../core/bridge.ts';

export interface Quality {
  /** Most pixels that are drawn. Larger screens get a scaled picture. */
  pixels: number;
  /** Share of the resolution for ambient occlusion and light shafts. */
  effects: number;
  shadowSize: number;
  textureSize: 1024 | 512;
  grass: number;
  /** Factor for the distances at which plants lose detail. */
  plants: number;
  /** Share of the people, animals and vehicles. */
  life: number;
}

export const QUALITY: Record<Settings['quality'], Quality> = {
  high: {
    pixels: 2560 * 1440,
    effects: 0.5,
    shadowSize: 2048,
    textureSize: 1024,
    grass: 1,
    plants: 1,
    life: 1,
  },
  medium: {
    pixels: 1920 * 1080,
    effects: 0.5,
    shadowSize: 1536,
    textureSize: 1024,
    grass: 0.65,
    plants: 0.75,
    life: 0.7,
  },
  low: {
    pixels: 1280 * 720,
    effects: 0.4,
    shadowSize: 1024,
    textureSize: 512,
    grass: 0.35,
    plants: 0.5,
    life: 0.4,
  },
};

const STEPS = [1, 0.88, 0.77, 0.67];
/** The picture gets smaller above the first value and larger again below the second one. */
const TOO_SLOW = 15.2;
const FAST = 8.5;

/** Lowers the resolution a little when the graphics chip can't keep up with 60 pictures a second. */
export class ResolutionGuard {
  private step = 0;
  private time = 0;
  private slow = 0;
  private fast = 0;

  get scale(): number {
    return STEPS[this.step]!;
  }

  reset(): void {
    this.step = this.time = this.slow = this.fast = 0;
  }

  /** Returns true when the resolution has to change. */
  update(gpuTime: number | null, delta: number): boolean {
    if (gpuTime === null) return false;
    this.time += delta;
    if (gpuTime > TOO_SLOW) this.slow += delta;
    else if (gpuTime < FAST) this.fast += delta;
    if (this.time < 3) return false;
    const { step } = this;
    if (this.slow > this.time * 0.7) this.step = Math.min(STEPS.length - 1, step + 1);
    // Going back needs a longer calm phase, so that the picture doesn't jump to and fro.
    else if (this.fast > this.time * 0.9 && this.time > 12) this.step = Math.max(0, step - 1);
    else if (this.time < 12) return false;
    this.time = this.slow = this.fast = 0;
    return this.step !== step;
  }
}
