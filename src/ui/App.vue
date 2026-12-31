<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { storeToRefs } from 'pinia';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import type { Destination, FrameStats, GameHandle, HudState, PhotoState } from '../core/bridge.ts';
import { probeGpu, type GpuSupport } from '../core/gpu.ts';
import DebugOverlay from './DebugOverlay.vue';
import EndCard from './EndCard.vue';
import { useFullscreenKey } from './fullscreen.ts';
import { useGamepadMenu } from './gamepad-menu.ts';
import Hud from './Hud.vue';
import LoadingScreen from './LoadingScreen.vue';
import MapScreen from './MapScreen.vue';
import MessageScreen from './MessageScreen.vue';
import PauseMenu from './PauseMenu.vue';
import PhotoBar from './PhotoBar.vue';
import { useLoadedQuality, useSettings } from './settings.ts';
import SkillScreen from './SkillScreen.vue';
import StartScreen from './StartScreen.vue';
import ToastList from './ToastList.vue';
import UnsupportedScreen from './UnsupportedScreen.vue';

type Phase =
  | 'loading'
  | 'unsupported'
  | 'start'
  | 'playing'
  | 'paused'
  | 'map'
  | 'skills'
  | 'failed';

const phase = ref<Phase>('loading');
const progress = ref({ value: 0, label: 'Looking for a graphics device' });
const support = shallowRef<GpuSupport>();
const stats = shallowRef<FrameStats>();
const failure = ref('');
const debug = new URLSearchParams(location.search).has('debug');
const hud = shallowRef<HudState>();
const photo = shallowRef<PhotoState>();
const destinations = shallowRef<Destination[]>([]);
const game = shallowRef<GameHandle>();
const { values: settings } = storeToRefs(useSettings());
watch([settings, game], () => game.value?.apply({ ...settings.value }), { deep: true });
watch(
  () => settings.value.uiScale,
  (scale) => document.documentElement.style.setProperty('--ui-scale', String(scale)),
  { immediate: true },
);
useLoadedQuality();
useFullscreenKey();
// A pinch on the trackpad would enlarge the whole page. Cmd and + still work.
useEventListener(window, 'wheel', (event) => event.ctrlKey && event.preventDefault(), {
  passive: false,
});
useEventListener(window, 'gesturestart' as 'wheel', (event) => event.preventDefault());

onMounted(async () => {
  support.value = await probeGpu();
  if (!support.value.ok) {
    phase.value = 'unsupported';
    return;
  }
  try {
    const canvas = document.querySelector<HTMLCanvasElement>('#game');
    if (!canvas) throw new Error('The game canvas is missing.');
    const { createGame } = await import('../core/engine.ts');
    const created = await createGame(
      canvas,
      { debug, settings: { ...settings.value } },
      (next) => (progress.value = next),
    );
    created.on('paused', () => {
      pausedAt = performance.now();
      phase.value = 'paused';
    });
    created.on('hud', (next) => (hud.value = next));
    created.on('photo', (next) => (photo.value = next));
    created.on('map', () => openMap([]));
    created.on('travel', openMap);
    created.on('skills', openSkills);
    created.on('deviceLost', ({ message }) => {
      failure.value = message || 'The graphics device stopped responding.';
      phase.value = 'failed';
    });
    created.on('stats', (next) => {
      if (debug || settings.value.showFps) stats.value = next;
    });
    game.value = created;
    phase.value = 'start';
  } catch (error) {
    console.error(error);
    failure.value = error instanceof Error ? error.message : String(error);
    phase.value = 'failed';
  }
});

onBeforeUnmount(() => game.value?.dispose());

function play(): void {
  if (phase.value === 'start') game.value?.start();
  else game.value?.resume();
  phase.value = 'playing';
}

function openMap(stops: Destination[]): void {
  destinations.value = stops;
  game.value?.pause();
  phase.value = 'map';
}

function openSkills(): void {
  game.value?.pause(true);
  phase.value = 'skills';
}

/** Where the browser does not lock the mouse, the same press of Escape arrives here as well. */
let pausedAt = 0;
// The key that opens a menu also closes it. The game itself ignores all keys while it rests.
useEventListener(window, 'keydown', (event) => {
  if (event.repeat) return;
  if (phase.value === 'paused' && event.code === 'KeyK') {
    event.stopImmediatePropagation();
    openSkills();
    return;
  }
  const leaves =
    (phase.value === 'map' && (event.code === 'KeyM' || event.code === 'Escape')) ||
    (phase.value === 'skills' && (event.code === 'KeyK' || event.code === 'Escape')) ||
    (phase.value === 'paused' && event.code === 'Escape' && event.timeStamp > pausedAt + 120);
  if (!leaves) return;
  // Otherwise the game, which listens again from now on, would open it with the same key.
  event.stopImmediatePropagation();
  play();
});

const veiled = ref(false);

/** A short veil of light instead of a hard cut. */
function behindVeil(change: () => void): void {
  if (veiled.value) return;
  veiled.value = true;
  window.setTimeout(() => {
    change();
    play();
    window.setTimeout(() => (veiled.value = false), 200);
  }, 240);
}

const travel = (id: string): void => behindVeil(() => game.value?.travelTo(id));
/** Counts the games, so that no words of the old one stay on the screen. */
const round = ref(0);
const startOver = (): void =>
  behindVeil(() => {
    round.value++;
    game.value?.startOver();
  });

useGamepadMenu(
  computed(() => ['start', 'paused', 'map', 'skills', 'failed'].includes(phase.value)),
  () => {
    if (['paused', 'map', 'skills'].includes(phase.value)) play();
  },
);

function reload(): void {
  location.reload();
}
</script>

<template>
  <LoadingScreen v-if="phase === 'loading'" :value="progress.value" :label="progress.label" />
  <UnsupportedScreen v-else-if="phase === 'unsupported'" :support="support" />
  <StartScreen
    v-else-if="phase === 'start'"
    :saved="game?.hasSave() ?? false"
    :awake="game?.finished() ?? false"
    @start="play"
  />
  <PauseMenu
    v-else-if="phase === 'paused' && game"
    :game="game"
    @resume="play"
    @reset="startOver"
    @skills="openSkills"
  />
  <SkillScreen
    v-else-if="phase === 'skills' && game"
    :game="game"
    :device="hud?.device ?? 'keyboard'"
    @close="play"
  />
  <MapScreen
    v-else-if="phase === 'map' && game"
    :game="game"
    :destinations="destinations"
    @close="play"
    @travel="travel"
  />
  <MessageScreen
    v-else-if="phase === 'failed'"
    title="The game had to stop"
    :text="failure"
    action="Reload the game"
    @action="reload"
  />
  <Hud v-if="phase === 'playing' && game" v-show="!photo" :game="game" :state="hud" />
  <PhotoBar v-if="photo" :photo="photo" :device="hud?.device ?? 'keyboard'" />
  <Transition name="veil">
    <div v-if="veiled" class="veil" />
  </Transition>
  <ToastList v-if="game" :key="`words-${round}`" :game="game" />
  <EndCard
    v-if="game"
    :key="`end-${round}`"
    v-show="phase === 'playing' && !photo"
    :game="game"
    :device="hud?.device ?? 'keyboard'"
  />
  <DebugOverlay v-if="debug && stats" :stats="stats" />
  <p v-else-if="settings.showFps && stats && phase === 'playing'" class="fps">
    {{ stats.fps.toFixed(0) }} FPS
    <span v-if="stats.gpuTime !== null">{{ stats.gpuTime.toFixed(1) }} ms</span>
  </p>
</template>
