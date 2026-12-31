<script setup lang="ts">
import ControlsList from './ControlsList.vue';
import FullscreenButton from './FullscreenButton.vue';
import RepoLink from './RepoLink.vue';
import SeedMark from './SeedMark.vue';

defineProps<{ saved: boolean; awake: boolean }>();
defineEmits<{ start: [] }>();
</script>

<template>
  <main class="screen screen--start">
    <header>
      <SeedMark :value="1" />
      <h1>Solarpunk City</h1>
      <p v-if="awake">The city is awake. Welcome back.</p>
      <p v-else>
        The city has fallen asleep. Find its glowing seeds, plant them and wake it up again.
      </p>
    </header>
    <div class="actions">
      <button type="button" autofocus @click="$emit('start')">
        {{ saved ? 'Continue' : 'Start exploring' }}
      </button>
      <FullscreenButton />
    </div>
    <ControlsList />
    <RepoLink />
  </main>
</template>
