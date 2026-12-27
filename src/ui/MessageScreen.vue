<script setup lang="ts">
defineProps<{ title: string; text: string; action: string }>();
defineEmits<{ action: [] }>();
</script>

<template>
  <main class="screen screen--solid" role="alert">
    <h1>{{ title }}</h1>
    <p>{{ text }}</p>
    <button type="button" @click="$emit('action')">{{ action }}</button>
  </main>
</template>
