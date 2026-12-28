<script setup lang="ts">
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
      <small>Juna · You find all letters in the pause menu</small>
    </aside>
  </Transition>
</template>
