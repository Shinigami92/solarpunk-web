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
  /** Soft shadows in corners, light between towers and trees, and glow around bright things. */
  occlusion: boolean;
  shafts: boolean;
  bloom: boolean;
}

const ALL_EFFECTS = { occlusion: true, shafts: true, bloom: true };

const QUALITY: Record<Exclude<Settings['quality'], 'custom'>, Quality> = {
  high: {
    pixels: 2560 * 1440,
    effects: 0.5,
    shadowSize: 2048,
    textureSize: 1024,
    grass: 1,
    plants: 1,
    life: 1,
    ...ALL_EFFECTS,
  },
  medium: {
    pixels: 1920 * 1080,
    effects: 0.5,
    shadowSize: 1536,
    textureSize: 1024,
    grass: 0.65,
    plants: 0.75,
    life: 0.7,
    ...ALL_EFFECTS,
  },
  low: {
    pixels: 1280 * 720,
    effects: 0.4,
    shadowSize: 1024,
    textureSize: 512,
    grass: 0.35,
    plants: 0.5,
    life: 0.4,
    ...ALL_EFFECTS,
  },
};

export function qualityOf({ quality, custom }: Pick<Settings, 'quality' | 'custom'>): Quality {
  if (quality !== 'custom') return QUALITY[quality];
  const { lines, shadows, textures, grass, plants, life, occlusion, shafts, bloom } = custom;
  return {
    pixels: (lines * lines * 16) / 9,
    effects: 0.5,
    shadowSize: shadows,
    textureSize: textures > 512 ? 1024 : 512,
    grass,
    plants,
    life,
    occlusion,
    shafts,
    bloom,
  };
}

/** Whether a change of the quality needs a new start, because it is built in while loading. */
export function needsReload(from: Quality, to: Quality): boolean {
  const late = [
    'effects',
    'shadowSize',
    'textureSize',
    'life',
    'occlusion',
    'shafts',
    'bloom',
  ] as const;
  return late.some((key) => from[key] !== to[key]);
}

/** Each step draws fewer pixels. The last ones also thin out plants and grass. */
const STEPS = [
  { scale: 1, detail: 1 },
  { scale: 0.88, detail: 1 },
  { scale: 0.77, detail: 0.85 },
  { scale: 0.67, detail: 0.65 },
] as const;
/** Seconds that are judged together. */
const WINDOW = 3;
/** Fewer pictures than this share of what is wanted are too few. */
const TARGET = 0.9;
/** Share of the time for one picture. Below this, the graphics chip isn't the one that is late. */
const BUSY = 0.66;
/** Seconds without trouble before a step back up is tried, and the longest wait after failures. */
const CALM = 20;
const LONGEST = 320;

/**
 * Makes the picture a little coarser when the graphics chip can't keep up with 60 pictures a second,
 * or with the limit that the player has set.
 * It looks at pictures that really come late: a chip that has time to spare lowers its clock, so its
 * working time alone says little.
 */
export class ResolutionGuard {
  /** Pictures a second that the player wants. */
  rate = 60;
  private step = 0;
  private time = 0;
  private frames = 0;
  private work = 0;
  private calm = 0;
  private wait = CALM;
  /** Seconds since the last step up. */
  private tried = Infinity;

  get scale(): number {
    return STEPS[this.step]!.scale;
  }

  /** Factor for the density and the distances of plants. */
  get detail(): number {
    return STEPS[this.step]!.detail;
  }

  reset(): void {
    this.step = this.time = this.frames = this.work = this.calm = 0;
    this.wait = CALM;
    this.tried = Infinity;
  }

  /** Returns true when the resolution has to change. */
  update(gpuTime: number | null, delta: number): boolean {
    // Long gaps come from loading or from another tab.
    if (gpuTime === null || delta > 0.25) return false;
    this.time += delta;
    this.tried += delta;
    this.frames++;
    this.work += gpuTime;
    if (this.time < WINDOW) return false;
    const { step, time, frames, work } = this;
    this.time = this.frames = this.work = 0;
    const { rate } = this;
    if (frames / time < rate * TARGET && work / frames > (1000 / rate) * BUSY) {
      this.calm = 0;
      // The last step up was too much. The next try comes later.
      if (this.tried < CALM) this.wait = Math.min(LONGEST, this.wait * 2);
      this.step = Math.min(STEPS.length - 1, step + 1);
    } else {
      this.calm += time;
      if (this.calm < this.wait || step === 0) return false;
      this.calm = this.tried = 0;
      this.step = step - 1;
    }
    return this.step !== step;
  }
}
