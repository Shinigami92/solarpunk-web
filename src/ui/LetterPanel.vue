<script setup lang="ts">
import type { GameHandle } from '../core/bridge.ts';

const props = defineProps<{ game: GameHandle }>();
const letters = props.game.letters();
const found = letters.filter(({ text }) => text).length;
</script>

<template>
  <details v-if="found > 0" class="letters">
    <summary>Letters from Juna, {{ found }} of {{ letters.length }}</summary>
    <div>
      <article v-for="{ id, title, text, where } in letters" :key="id" :class="{ letter: text }">
        <template v-if="text">
          <strong>{{ title }}</strong>
          <p>{{ text }}</p>
        </template>
        <p v-else>{{ where }}</p>
      </article>
    </div>
  </details>
</template>
