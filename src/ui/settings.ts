import { useStorage } from '@vueuse/core';
import { defineStore } from 'pinia';
import type { Settings } from '../core/bridge.ts';

const DEFAULTS: Settings = {
  sensitivity: 1,
  fov: 72,
  invertY: false,
  volume: 0.8,
  music: 1,
  uiScale: 1,
  quality: 'high',
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
};

export const useSettings = defineStore('settings', () => {
  const values = useStorage<Settings>('solarpunk-city-settings', DEFAULTS, localStorage, {
    mergeDefaults: true,
    onError: () => {},
  });
  const reset = (): void => void (values.value = { ...DEFAULTS });
  return { values, reset };
});
