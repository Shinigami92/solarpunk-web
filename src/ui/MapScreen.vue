<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue';
import type { Destination, GameHandle } from '../core/bridge.ts';

const props = defineProps<{ game: GameHandle; destinations: Destination[] }>();
defineEmits<{ close: []; travel: [id: string] }>();

const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const SIZE = 900;

onMounted(() => {
  const context = canvas.value?.getContext('2d');
  if (context) props.game.drawMap(context, SIZE);
});
</script>

<template>
  <main class="screen screen--map">
    <canvas ref="canvas" :width="SIZE" :height="SIZE" aria-label="Map of the city" role="img" />
    <aside>
      <template v-if="destinations.length > 0">
        <h2>Where to?</h2>
        <button
          v-for="{ id, name } in destinations"
          :key="id"
          type="button"
          class="button--quiet"
          @click="$emit('travel', id)"
        >
          {{ name }}
        </button>
      </template>
      <template v-else>
        <h2>Your city</h2>
        <p>
          Green dots bloom already. White dots wait for a seed, and the large golden ones mark the
          five sites. The pale blocks are skyscrapers with a lift.
        </p>
      </template>
      <button type="button" autofocus @click="$emit('close')">Back to the city</button>
    </aside>
  </main>
</template>
