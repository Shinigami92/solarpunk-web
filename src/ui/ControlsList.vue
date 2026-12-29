<script setup lang="ts">
const CONTROLS = [
  ['Mouse', 'Look around'],
  ['W A S D', 'Walk'],
  ['Shift', 'Run'],
  ['Space', 'Jump, glide in the air, rise in the water'],
  ['E', 'Use'],
  ['B', 'Bicycle'],
  ['Q', 'Light to the next goal, later also to seeds'],
  ['H', 'A hint, wherever there is a riddle'],
  ['M', 'Map'],
  ['K', 'Skill tree'],
  ['R', 'Vine rope, once learned'],
  ['F', 'Fullscreen'],
  ['P', 'Photo mode'],
  ['U', 'Hide the interface'],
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
