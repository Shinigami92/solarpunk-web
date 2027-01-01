import { useStorage } from '@vueuse/core';
import { defineStore } from 'pinia';
import { DEFAULT_SLIDERS, fromOldSliders } from '../audio/loudness.ts';
import type { Settings } from '../core/bridge.ts';
import { qualityOf, type Quality } from '../rendering/quality.ts';

interface StoredSettings extends Settings {
  /** Curve that the two sliders for the sound were saved for. The first one had no number. */
  soundCurve: number;
}

const SOUND_CURVE = 2;

const DEFAULTS: StoredSettings = {
  sensitivity: 1,
  fov: 72,
  invertY: false,
  ...DEFAULT_SLIDERS,
  soundCurve: SOUND_CURVE,
  uiScale: 1,
  quality: 'high',
  custom: {
    lines: 1440,
    shadows: 2048,
    textures: 1024,
    grass: 1,
    plants: 1,
    life: 1,
    occlusion: true,
    shafts: true,
    bloom: true,
  },
  autoResolution: true,
  showFps: false,
  maxFps: 0,
  time: 'story',
  showWay: true,
  showers: true,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
};

export const useSettings = defineStore('settings', () => {
  const values = useStorage<StoredSettings>('solarpunk-city-settings', DEFAULTS, localStorage, {
    mergeDefaults: (stored, defaults) => ({
      ...defaults,
      ...stored,
      custom: { ...defaults.custom, ...stored.custom },
      ...(stored.soundCurve === SOUND_CURVE ? {} : fromOldSliders(stored)),
      soundCurve: SOUND_CURVE,
    }),
    onError: () => {},
  });
  const reset = (): void => void (values.value = { ...DEFAULTS });
  return { values, reset };
});

export const percent = (share: number): string => `${Math.round(share * 100)} %`;

let loaded: Quality | undefined;

/** The first caller is the app, right before it loads the game. */
export const useLoadedQuality = (): Quality => (loaded ??= qualityOf(useSettings().values));
