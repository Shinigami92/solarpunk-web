<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { needsReload, qualityOf } from '../rendering/quality.ts';
import { percent, useLoadedQuality, useSettings } from './settings.ts';

const { values } = storeToRefs(useSettings());
/** Quality that the running game was built with. */
const loaded = useLoadedQuality();
const reload = computed(() => needsReload(loaded, qualityOf(values.value)));
</script>

<template>
  <form class="settings" @submit.prevent>
    <label>
      Graphics
      <select v-model="values.quality">
        <option value="low">Low</option>
        <option value="medium">Medium</option>
        <option value="high">High</option>
        <option value="custom">Custom</option>
      </select>
    </label>
    <p v-if="reload" class="quiet">
      Shadows, textures, residents and light effects follow when you reload the page.
    </p>
    <label>
      Frames per second
      <select v-model.number="values.maxFps">
        <option :value="0">No limit</option>
        <option :value="60">At most 60</option>
        <option :value="30">At most 30</option>
      </select>
    </label>
    <label>
      Time of day
      <select v-model="values.time">
        <option value="story">Follows the story</option>
        <option value="cycle">Day and night</option>
        <option value="day">Always afternoon</option>
        <option value="evening">Always evening</option>
      </select>
    </label>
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
      Volume <span class="value">{{ percent(values.volume) }}</span>
      <input v-model.number="values.volume" type="range" min="0" max="1" step="0.01" />
    </label>
    <label>
      Music <span class="value">{{ percent(values.music) }}</span>
      <input v-model.number="values.music" type="range" min="0" max="1" step="0.01" />
    </label>
    <label><input v-model="values.invertY" type="checkbox" /> Invert vertical look</label>
    <label><input v-model="values.reducedMotion" type="checkbox" /> Reduce camera motion</label>
    <label><input v-model="values.showers" type="checkbox" /> Rain showers</label>
    <label><input v-model="values.showFps" type="checkbox" /> Show frames per second</label>
  </form>
</template>
