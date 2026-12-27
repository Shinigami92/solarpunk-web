<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import type { GameHandle, Toast } from '../core/bridge.ts';

const props = defineProps<{ game: GameHandle }>();
const toasts = ref<(Toast & { id: number })[]>([]);
let next = 0;

const stop = props.game.on('toast', (toast) => {
  const id = next++;
  toasts.value = [...toasts.value.slice(-2), { ...toast, id }];
  setTimeout(
    () => (toasts.value = toasts.value.filter((entry) => entry.id !== id)),
    // Longer texts stay longer.
    toast.big ? 7000 : 3200 + toast.text.length * 40,
  );
});
onBeforeUnmount(stop);
</script>

<template>
  <TransitionGroup tag="div" name="toast" class="toasts" aria-live="polite">
    <div v-for="toast in toasts" :key="toast.id" :class="['toast', { 'toast--big': toast.big }]">
      <strong>{{ toast.title }}</strong>
      <span v-if="toast.text">{{ toast.text }}</span>
    </div>
  </TransitionGroup>
</template>
