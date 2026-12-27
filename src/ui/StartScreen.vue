<script setup lang="ts">
defineProps<{ saved: boolean }>();
defineEmits<{ start: [] }>();

const CONTROLS = [
  ['W A S D', 'Walk'],
  ['Shift', 'Run'],
  ['Space', 'Jump, again in the air to glide'],
  ['B', 'Bicycle'],
  ['E', 'Use'],
  ['M', 'Map'],
] as const;
</script>

<template>
  <main class="screen screen--start">
    <h1>Solarpunk City</h1>
    <p>The city has fallen asleep. Find its glowing seeds, plant them and wake it up again.</p>
    <button type="button" autofocus @click="$emit('start')">
      {{ saved ? 'Continue' : 'Start exploring' }}
    </button>
    <dl class="controls">
      <template v-for="[key, action] in CONTROLS" :key="key">
        <dt>
          <kbd>{{ key }}</kbd>
        </dt>
        <dd>{{ action }}</dd>
      </template>
    </dl>
  </main>
</template>
