<script setup lang="ts">
import SeedMark from './SeedMark.vue';

defineProps<{ value: number; label: string }>();
</script>

<template>
  <main class="screen screen--solid">
    <div class="growing">
      <i />
      <SeedMark :value="value" />
    </div>
    <h1>Solarpunk City</h1>
    <progress :value="value" max="1" :aria-label="label" />
    <p class="quiet" aria-live="polite">{{ label }}</p>
  </main>
</template>
