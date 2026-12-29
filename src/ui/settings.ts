import { useStorage } from '@vueuse/core';
import { defineStore } from 'pinia';
import type { Settings } from '../core/bridge.ts';
import { qualityOf, type Quality } from '../rendering/quality.ts';

const DEFAULTS: Settings = {
  sensitivity: 1,
  fov: 72,
  invertY: false,
  volume: 0.8,
  music: 1,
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
  const values = useStorage<Settings>('solarpunk-city-settings', DEFAULTS, localStorage, {
    mergeDefaults: (stored, defaults) => ({
      ...defaults,
      ...stored,
      custom: { ...defaults.custom, ...stored.custom },
    }),
    onError: () => {},
  });
  const reset = (): void => void (values.value = { ...DEFAULTS });
  return { values, reset };
});

let loaded: Quality | undefined;

/** The first caller is the app, right before it loads the game. */
export const useLoadedQuality = (): Quality => (loaded ??= qualityOf(useSettings().values));
