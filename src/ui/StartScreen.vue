<script setup lang="ts">
import RepoLink from './RepoLink.vue';
import SeedMark from './SeedMark.vue';

defineProps<{ saved: boolean }>();
defineEmits<{ start: [] }>();

const CONTROLS = [
  ['Mouse', 'Look around'],
  ['W A S D', 'Walk'],
  ['Shift', 'Run'],
  ['Space', 'Jump, again in the air to glide'],
  ['B', 'Bicycle'],
  ['E', 'Use'],
  ['M', 'Map'],
  ['H', 'Hide the interface'],
] as const;
</script>

<template>
  <main class="screen screen--start">
    <header>
      <SeedMark :value="1" />
      <h1>Solarpunk City</h1>
      <p>The city has fallen asleep. Find its glowing seeds, plant them and wake it up again.</p>
    </header>
    <button type="button" autofocus @click="$emit('start')">
      {{ saved ? 'Continue' : 'Start exploring' }}
    </button>
    <dl class="controls">
      <div v-for="[key, action] in CONTROLS" :key="key">
        <dt>
          <kbd>{{ key }}</kbd>
        </dt>
        <dd>{{ action }}</dd>
      </div>
    </dl>
    <RepoLink />
  </main>
</template>
