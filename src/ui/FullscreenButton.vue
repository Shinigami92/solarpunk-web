<script setup lang="ts">
import { useGameScreen } from './fullscreen.ts';

const { isFullscreen, isSupported, toggle } = useGameScreen();
</script>

<template>
  <button v-if="isSupported" type="button" class="button--quiet" @click="toggle">
    {{ isFullscreen ? 'Leave fullscreen' : 'Fullscreen' }}
  </button>
</template>
