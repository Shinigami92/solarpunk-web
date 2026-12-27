<script setup lang="ts">
/** The mark of the game: a flower of thin petals that opens with `value`. */
defineProps<{ value: number }>();
</script>

<template>
  <svg class="seed-mark" viewBox="-50 -50 100 100" aria-hidden="true">
    <circle r="46" />
    <path
      v-for="i in 12"
      :key="i"
      d="M0 0C8 -12 8 -28 0 -40C-8 -28 -8 -12 0 0Z"
      :style="{
        opacity: Math.min(1, Math.max(0.08, value * 12 - i + 1)),
        transform: `rotate(${i * 30}deg) scale(${0.35 + 0.65 * Math.min(1, Math.max(0, value * 12 - i + 1))})`,
      }"
    />
  </svg>
</template>
