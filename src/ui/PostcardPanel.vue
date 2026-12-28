<script setup lang="ts">
import type { GameHandle } from '../core/bridge.ts';

const props = defineProps<{ game: GameHandle }>();
const cards = props.game.postcards();
const found = cards.filter(({ taken }) => taken).length;
</script>

<template>
  <details class="letters cards" :open="found > 0">
    <summary>Postcards, {{ found }} of {{ cards.length }}</summary>
    <p v-if="found < cards.length" class="cards__how">
      Press P for photo mode. It tells you when a motif is in the picture. Every new postcard brings
      you a seed.
    </p>
    <div>
      <article
        v-for="{ id, title, text, hint, taken, picture } in cards"
        :key="id"
        :class="{ card: taken }"
      >
        <template v-if="taken">
          <img v-if="picture" :src="picture" :alt="title" />
          <strong>{{ title }}</strong>
          <p>{{ text }}</p>
        </template>
        <p v-else>{{ hint }}</p>
      </article>
    </div>
  </details>
</template>
