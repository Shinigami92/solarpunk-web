import { clamp } from '../world/random.ts';

/** What both sliders had until January 2027: far too loud, with all usual levels at the bottom. */
const OLD = { curve: 1.6, volume: 0.8, music: 1 };
/** At 40 % they give what 10 % of the volume and 20 % of the music gave before. */
const VOLUME_CURVE = 4;
const MUSIC_CURVE = 2.8;

export interface Sliders {
  volume: number;
  music: number;
}

export const DEFAULT_SLIDERS: Readonly<Sliders> = { volume: 0.4, music: 0.4 };

/** The limiter keeps loud moments in check, so the quiet city may come close to usual music. */
export const volumeGain = (slider: number): number => 4.4 * clamp(slider, 0, 1) ** VOLUME_CURVE;

export const musicGain = (slider: number): number => clamp(slider, 0, 1) ** MUSIC_CURVE;

/**
 * Sliders that were saved for the old curve. They sound the same as before, except for players who
 * never touched them: those get the new defaults.
 */
export function fromOldSliders({
  volume = OLD.volume,
  music = OLD.music,
}: Partial<Sliders>): Sliders {
  if (volume === OLD.volume && music === OLD.music) return { ...DEFAULT_SLIDERS };
  const convert = (slider: number, curve: number): number =>
    Math.round(clamp(slider, 0, 1) ** (OLD.curve / curve) * 100) / 100;
  return { volume: convert(volume, VOLUME_CURVE), music: convert(music, MUSIC_CURVE) };
}
