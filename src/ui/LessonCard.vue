<script setup lang="ts">
import type { LessonCard } from '../core/bridge.ts';
import { keysOf, type Device } from './keys.ts';

defineProps<{ lesson: LessonCard; device: Device }>();
</script>

<template>
  <section class="lesson" :class="{ 'lesson--done': lesson.progress === 1 }" aria-live="polite">
    <div class="lesson__keys">
      <span v-for="(key, i) in lesson.keys" :key="i" class="lesson__group">
        <kbd v-for="name in keysOf(device, key)" :key="name">{{ name }}</kbd>
      </span>
    </div>
    <div class="lesson__text">
      <strong>{{ lesson.title }}</strong>
      <span>{{ lesson.text }}</span>
    </div>
    <svg class="lesson__check" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.6 4.6L19.5 7" pathLength="1" />
    </svg>
    <i class="lesson__bar" :style="{ scale: `${lesson.progress} 1` }" />
    <small>{{ lesson.step + 1 }} of {{ lesson.steps }} · You can skip this in the pause menu</small>
  </section>
</template>
