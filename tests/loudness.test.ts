import { describe, expect, it } from 'vitest';
import { DEFAULT_SLIDERS, fromOldSliders, musicGain, volumeGain } from '../src/audio/loudness.ts';

const decibels = (gain: number, other: number): number => 20 * Math.log10(gain / other);
const oldVolume = (slider: number): number => 4.4 * slider ** 1.6;
const oldMusic = (slider: number): number => slider ** 1.6;

describe('loudness', () => {
  it('sounds at 40 % like 10 % of the volume and 20 % of the music did before', () => {
    expect(Math.abs(decibels(volumeGain(0.4), oldVolume(0.1)))).toBeLessThan(0.25);
    expect(Math.abs(decibels(musicGain(0.4), oldMusic(0.2)))).toBeLessThan(0.25);
  });

  it('is silent at 0 and as loud as before at the top', () => {
    expect([volumeGain(0), musicGain(0)]).toEqual([0, 0]);
    expect([volumeGain(1), musicGain(1)]).toEqual([oldVolume(1), oldMusic(1)]);
  });

  it('gives the new defaults to players who never touched the sliders', () => {
    expect(fromOldSliders({ volume: 0.8, music: 1 })).toEqual(DEFAULT_SLIDERS);
    // From the time before there was a slider for the music.
    expect(fromOldSliders({ volume: 0.8 })).toEqual(DEFAULT_SLIDERS);
    expect(fromOldSliders({})).toEqual(DEFAULT_SLIDERS);
  });

  it('keeps what other players had chosen', () => {
    expect(fromOldSliders({ volume: 0.1, music: 0.2 })).toEqual({ volume: 0.4, music: 0.4 });
    expect(fromOldSliders({ volume: 0, music: 1 })).toEqual({ volume: 0, music: 1 });
    for (const slider of [0.15, 0.3, 0.5, 0.9]) {
      const { volume, music } = fromOldSliders({ volume: slider, music: slider });
      expect(Math.abs(decibels(volumeGain(volume), oldVolume(slider)))).toBeLessThan(0.5);
      expect(Math.abs(decibels(musicGain(music), oldMusic(slider)))).toBeLessThan(0.5);
    }
  });
});
