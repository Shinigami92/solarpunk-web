<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import type { PhotoState } from '../core/bridge.ts';
import type { Device } from './keys.ts';

const props = defineProps<{ photo: PhotoState; device: Device }>();
const hidden = ref(false);
useEventListener(window, 'keydown', ({ code, repeat }) => {
  if (code === 'KeyU' && !repeat) hidden.value = !hidden.value;
});
const KEYS: Record<Device, readonly (readonly [string, string])[]> = {
  keyboard: [
    ['W A S D', 'Fly'],
    ['E / Q', 'Up and down'],
    ['Shift', 'Faster'],
    ['Wheel', 'Lens'],
    ['T', 'Light'],
    ['U', 'Hide this'],
    ['P', 'Leave'],
  ],
  gamepad: [
    ['Left stick', 'Fly'],
    ['RB / LB', 'Up and down'],
    ['D-pad ◀ ▶', 'Lens'],
    ['Y', 'Light'],
    ['D-pad ▲', 'Leave'],
  ],
};
const keys = computed(() => KEYS[props.device]);
const flash = ref(false);
let timer = 0;
watch(
  () => props.photo.taken,
  () => {
    flash.value = true;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => (flash.value = false), 60);
  },
);
onBeforeUnmount(() => window.clearTimeout(timer));
</script>

<template>
  <Transition name="flash">
    <div v-if="flash" class="flash" />
  </Transition>
  <Transition name="motif">
    <p v-if="photo.motif && !hidden" class="motif" :class="{ 'motif--fresh': photo.motif.fresh }">
      <strong>{{ photo.motif.title }}</strong>
      <span>{{ photo.motif.fresh ? 'A new postcard' : 'You have this postcard' }}</span>
    </p>
  </Transition>
  <aside v-if="!hidden" class="photo">
    <p class="photo__state">
      <strong>{{ photo.lens }} mm</strong>
      <span>{{ photo.light }}</span>
      <span class="photo__snap">
        <kbd>{{ device === 'gamepad' ? 'X' : 'Click' }}</kbd> Save the picture
      </span>
    </p>
    <ul>
      <li v-for="[key, action] in keys" :key="key"><kbd>{{ key }}</kbd> {{ action }}</li>
    </ul>
  </aside>
</template>
