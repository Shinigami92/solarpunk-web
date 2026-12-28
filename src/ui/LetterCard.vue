<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { onBeforeUnmount, shallowRef } from 'vue';
import type { GameHandle, LetterView } from '../core/bridge.ts';
import { readingTime } from '../gameplay/story.ts';

const props = defineProps<{ game: GameHandle }>();
const letter = shallowRef<LetterView>();
let timer = 0;
const stop = props.game.on('letter', (next) => {
  letter.value = next;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => (letter.value = undefined), readingTime(next) * 1000);
});
useEventListener(window, 'keydown', ({ code }) => {
  if (code === 'Enter') letter.value = undefined;
});
onBeforeUnmount(() => {
  stop();
  window.clearTimeout(timer);
});
</script>

<template>
  <Transition name="letter">
    <aside v-if="letter" :key="letter.id" class="letter" aria-live="polite">
      <strong>{{ letter.title }}</strong>
      <p>{{ letter.text }}</p>
      <small>Juna · Enter closes it. The pause menu keeps all letters.</small>
    </aside>
  </Transition>
</template>
