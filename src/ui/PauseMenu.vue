<script setup lang="ts">
defineEmits<{ resume: [] }>();
</script>

<template>
  <main class="screen">
    <h1>Paused</h1>
    <button type="button" autofocus @click="$emit('resume')">Continue</button>
  </main>
</template>
