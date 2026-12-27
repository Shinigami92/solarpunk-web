<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { useSettings } from './settings.ts';

const { values } = storeToRefs(useSettings());
const loaded = values.value.quality;
</script>

<template>
  <form class="settings" @submit.prevent>
    <label>
      Graphics
      <select v-model="values.quality">
        <option value="low">Low</option>
        <option value="medium">Medium</option>
        <option value="high">High</option>
      </select>
    </label>
    <p v-if="values.quality !== loaded" class="quiet">
      Shadows and textures follow when you reload the page.
    </p>
    <label>
      Mouse sensitivity
      <input v-model.number="values.sensitivity" type="range" min="0.2" max="3" step="0.05" />
    </label>
    <label>
      Field of view
      <input v-model.number="values.fov" type="range" min="55" max="100" step="1" />
    </label>
    <label>
      Text size
      <input v-model.number="values.uiScale" type="range" min="0.8" max="1.6" step="0.05" />
    </label>
    <label>
      Volume
      <input v-model.number="values.volume" type="range" min="0" max="1" step="0.01" />
    </label>
    <label>
      Music
      <input v-model.number="values.music" type="range" min="0" max="1" step="0.05" />
    </label>
    <label><input v-model="values.invertY" type="checkbox" /> Invert vertical look</label>
    <label><input v-model="values.reducedMotion" type="checkbox" /> Reduce camera motion</label>
  </form>
</template>
