<script setup lang="ts">
import { ref } from 'vue';
import RepoLink from './RepoLink.vue';
import SettingsPanel from './SettingsPanel.vue';

defineEmits<{ resume: []; reset: [] }>();
const confirming = ref(false);
</script>

<template>
  <main class="screen screen--menu">
    <h1>Paused</h1>
    <button type="button" autofocus @click="$emit('resume')">Continue</button>
    <SettingsPanel />
    <button v-if="!confirming" type="button" class="button--quiet" @click="confirming = true">
      Start over
    </button>
    <p v-else>
      This puts the whole city back to sleep.
      <button type="button" class="button--quiet" @click="$emit('reset')">Yes, start over</button>
      <button type="button" class="button--quiet" @click="confirming = false">Keep my city</button>
    </p>
    <RepoLink />
  </main>
</template>
