<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { ref } from 'vue';
import ControlsList from './ControlsList.vue';
import FullscreenButton from './FullscreenButton.vue';
import GraphicsPanel from './GraphicsPanel.vue';
import RepoLink from './RepoLink.vue';
import { useSettings } from './settings.ts';
import SettingsPanel from './SettingsPanel.vue';

defineEmits<{ resume: []; reset: [] }>();
const confirming = ref(false);
const { values } = storeToRefs(useSettings());
</script>

<template>
  <main class="screen screen--menu">
    <h1>Paused</h1>
    <div class="actions">
      <button type="button" autofocus @click="$emit('resume')">Continue</button>
      <FullscreenButton />
    </div>
    <div class="columns">
      <SettingsPanel />
      <GraphicsPanel v-if="values.quality === 'custom'" />
      <ControlsList />
    </div>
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
