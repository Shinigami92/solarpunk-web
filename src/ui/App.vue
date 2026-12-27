<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import type { FrameStats, GameHandle } from '../core/bridge.ts';
import { probeGpu, type GpuSupport } from '../core/gpu.ts';
import DebugOverlay from './DebugOverlay.vue';
import LoadingScreen from './LoadingScreen.vue';
import MessageScreen from './MessageScreen.vue';
import PauseMenu from './PauseMenu.vue';
import StartScreen from './StartScreen.vue';
import UnsupportedScreen from './UnsupportedScreen.vue';

type Phase = 'loading' | 'unsupported' | 'start' | 'playing' | 'paused' | 'failed';

const phase = ref<Phase>('loading');
const progress = ref({ value: 0, label: 'Looking for a graphics device' });
const support = shallowRef<GpuSupport>();
const stats = shallowRef<FrameStats>();
const failure = ref('');
const debug = new URLSearchParams(location.search).has('debug');
let game: GameHandle | undefined;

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
    game = await createGame(canvas, { debug }, (next) => (progress.value = next));
    game.on('paused', () => (phase.value = 'paused'));
    game.on('deviceLost', ({ message }) => {
      failure.value = message || 'The graphics device stopped responding.';
      phase.value = 'failed';
    });
    if (debug) game.on('stats', (next) => (stats.value = next));
    phase.value = 'start';
  } catch (error) {
    console.error(error);
    failure.value = error instanceof Error ? error.message : String(error);
    phase.value = 'failed';
  }
});

onBeforeUnmount(() => game?.dispose());

function play(): void {
  if (phase.value === 'start') game?.start();
  else game?.resume();
  phase.value = 'playing';
}

function reload(): void {
  location.reload();
}
</script>

<template>
  <LoadingScreen v-if="phase === 'loading'" :value="progress.value" :label="progress.label" />
  <UnsupportedScreen v-else-if="phase === 'unsupported'" :support="support" />
  <StartScreen v-else-if="phase === 'start'" @start="play" />
  <PauseMenu v-else-if="phase === 'paused'" @resume="play" />
  <MessageScreen
    v-else-if="phase === 'failed'"
    title="The game had to stop"
    :text="failure"
    action="Reload the game"
    @action="reload"
  />
  <DebugOverlay v-if="debug && stats" :stats="stats" />
</template>
