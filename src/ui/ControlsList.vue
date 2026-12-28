<script setup lang="ts">
const CONTROLS = [
  ['Mouse', 'Look around'],
  ['W A S D', 'Walk'],
  ['Shift', 'Run'],
  ['Space', 'Jump, again in the air to glide, or come up from a dive'],
  ['E', 'Use'],
  ['B', 'Bicycle'],
  ['Q', 'Sense seeds, once the solar array runs'],
  ['M', 'Map'],
  ['F', 'Fullscreen'],
  ['P', 'Photo mode'],
  ['H', 'Hide the interface'],
  ['Esc', 'Pause'],
] as const;
</script>

<template>
  <dl class="controls">
    <div v-for="[key, action] in CONTROLS" :key="key">
      <dt>
        <kbd>{{ key }}</kbd>
      </dt>
      <dd>{{ action }}</dd>
    </div>
  </dl>
</template>
