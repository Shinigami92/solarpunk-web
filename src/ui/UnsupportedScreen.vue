<script setup lang="ts">
import { computed } from 'vue';
import type { GpuSupport } from '../core/gpu.ts';

const props = defineProps<{ support: GpuSupport | undefined }>();

const explanation = computed(() => {
  if (!props.support || props.support.ok) return '';
  if (props.support.reason === 'no-api') return "This browser doesn't offer WebGPU yet.";
  if (props.support.reason === 'software')
    return 'WebGPU only runs in software here, which is too slow for this city.';
  return 'This browser knows WebGPU, but found no graphics device it can use.';
});
</script>

<template>
  <main class="screen screen--solid">
    <h1>This city needs WebGPU</h1>
    <p>{{ explanation }}</p>
    <ul>
      <li>Use a current version of Chrome, Edge, Safari or Firefox.</li>
      <li>Turn on hardware acceleration in the browser settings.</li>
      <li>Update your operating system and graphics driver.</li>
    </ul>
  </main>
</template>
