<script setup lang="ts">
defineEmits<{ start: [] }>();
</script>

<template>
  <main class="screen">
    <h1>Solarpunk City</h1>
    <p>Five of the city's systems have fallen asleep. Walk its streets and wake them up.</p>
    <button type="button" autofocus @click="$emit('start')">Start exploring</button>
    <p class="quiet">Best with sound and a mouse</p>
  </main>
</template>
