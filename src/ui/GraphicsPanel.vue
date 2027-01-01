<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { percent, useSettings } from './settings.ts';

const { values } = storeToRefs(useSettings());
</script>

<template>
  <form class="settings settings--graphics" @submit.prevent>
    <label>
      Resolution <span class="value">{{ values.custom.lines }}p</span>
      <input v-model.number="values.custom.lines" type="range" min="540" max="2160" step="90" />
    </label>
    <label>
      Shadows
      <select v-model.number="values.custom.shadows">
        <option :value="1024">Coarse</option>
        <option :value="1536">Medium</option>
        <option :value="2048">Fine</option>
      </select>
    </label>
    <label>
      Textures
      <select v-model.number="values.custom.textures">
        <option :value="512">Coarse</option>
        <option :value="1024">Fine</option>
      </select>
    </label>
    <label>
      Grass <span class="value">{{ percent(values.custom.grass) }}</span>
      <input v-model.number="values.custom.grass" type="range" min="0.1" max="1" step="0.05" />
    </label>
    <label>
      Plant details <span class="value">{{ percent(values.custom.plants) }}</span>
      <input v-model.number="values.custom.plants" type="range" min="0.3" max="1" step="0.05" />
    </label>
    <label>
      Residents <span class="value">{{ percent(values.custom.life) }}</span>
      <input v-model.number="values.custom.life" type="range" min="0.1" max="1" step="0.05" />
    </label>
    <label><input v-model="values.custom.occlusion" type="checkbox" /> Soft shade in corners</label>
    <label><input v-model="values.custom.shafts" type="checkbox" /> Light shafts</label>
    <label><input v-model="values.custom.bloom" type="checkbox" /> Glow of bright lights</label>
    <label>
      <input v-model="values.autoResolution" type="checkbox" /> Lower the resolution when it
      stutters
    </label>
    <p class="quiet">When the game stutters, try a lower resolution first.</p>
  </form>
</template>
