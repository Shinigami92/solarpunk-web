<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import type { GameHandle } from '../core/bridge.ts';
import { BRANCHES, offer, type SkillId } from '../gameplay/skills.ts';

const props = defineProps<{ game: GameHandle }>();
const state = shallowRef(props.game.skills());
const taken = computed(() => new Set(state.value.taken as SkillId[]));

function learn(id: SkillId): void {
  props.game.learn(id);
  state.value = props.game.skills();
}
const LABELS = { taken: 'Learned', free: '', costly: '', locked: 'Needs the one above' } as const;
</script>

<template>
  <section class="skills">
    <header>
      <h2>Light crystals</h2>
      <span class="skills__count">{{ state.crystals }}</span>
    </header>
    <p>Every level of a light garden gives one. Choose what you would like to be better at.</p>
    <div class="skills__branches">
      <div v-for="branch in BRANCHES" :key="branch.name">
        <h3>{{ branch.name }}</h3>
        <button
          v-for="skill in branch.skills"
          :key="skill.id"
          type="button"
          class="skill"
          :class="`skill--${offer(skill.id, taken, state.crystals)}`"
          :disabled="offer(skill.id, taken, state.crystals) !== 'free'"
          @click="learn(skill.id)"
        >
          <strong>{{ skill.name }}</strong>
          <span>{{ skill.text }}</span>
          <small>
            {{ LABELS[offer(skill.id, taken, state.crystals)] || '◆'.repeat(skill.cost) }}
          </small>
        </button>
      </div>
    </div>
  </section>
</template>
