<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import type { GameHandle, Toast } from '../core/bridge.ts';

const props = defineProps<{ game: GameHandle }>();
type Entry = Toast & { id: number };
const toasts = ref<Entry[]>([]);
const queue: Entry[] = [];
let next = 0;

/** Big messages stand alone. Small ones share the place, but never more than two of them. */
function pump(): void {
  const first = queue[0];
  if (!first || toasts.value.some(({ big }) => big)) return;
  if (toasts.value.length >= (first.big ? 1 : 2)) return;
  queue.shift();
  toasts.value = [...toasts.value, first];
  setTimeout(
    () => {
      toasts.value = toasts.value.filter(({ id }) => id !== first.id);
      pump();
    },
    // Longer texts stay longer, but not while others wait.
    (first.big ? 5600 : 2600 + first.text.length * 38) * (queue.length > 1 ? 0.6 : 1),
  );
  pump();
}

const stop = props.game.on('toast', (toast) => {
  // The same message twice in a row is enough once.
  if (
    [...toasts.value, ...queue].some(
      ({ title, text }) => title === toast.title && text === toast.text,
    )
  ) {
    return;
  }
  queue.push({ ...toast, id: next++ });
  // What could not be said in time is old news.
  while (queue.length > 4)
    queue.splice(
      Math.max(
        0,
        queue.findIndex(({ big }) => !big),
      ),
      1,
    );
  pump();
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
