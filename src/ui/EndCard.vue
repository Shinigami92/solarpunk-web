<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import type { GameHandle } from '../core/bridge.ts';
import type { Device } from './keys.ts';

/** Thanks the player once lights shine all around the earth. */
const props = defineProps<{ game: GameHandle; device: Device }>();

/** Long enough to read it twice and to look at the lights behind it. */
const STAYS = 18_000;
const shown = ref(false);
let timer = 0;

const stop = props.game.on('finished', () => {
  shown.value = true;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => (shown.value = false), STAYS);
});
onBeforeUnmount(() => {
  stop();
  window.clearTimeout(timer);
});
</script>

<template>
  <Transition name="end">
    <section v-if="shown" class="end" role="status">
      <h2>Thank you for playing</h2>
      <p>The city is awake, and it is yours. Explore it for as long as you like.</p>
      <p>
        Or start over in the menu <kbd>{{ device === 'gamepad' ? 'Menu' : 'Esc' }}</kbd> and wake it
        up once more.
      </p>
    </section>
  </Transition>
</template>
