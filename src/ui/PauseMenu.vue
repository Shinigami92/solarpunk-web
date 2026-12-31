<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { ref } from 'vue';
import type { GameHandle } from '../core/bridge.ts';
import ControlsList from './ControlsList.vue';
import FullscreenButton from './FullscreenButton.vue';
import GameIcon from './GameIcon.vue';
import GraphicsPanel from './GraphicsPanel.vue';
import LetterPanel from './LetterPanel.vue';
import PostcardPanel from './PostcardPanel.vue';
import RepoLink from './RepoLink.vue';
import { useSettings } from './settings.ts';
import SettingsPanel from './SettingsPanel.vue';

const props = defineProps<{ game: GameHandle }>();
const emit = defineEmits<{ resume: []; reset: []; skills: [] }>();
const learning = props.game.learning();
function skip(): void {
  props.game.skipLessons();
  emit('resume');
}
function repeat(): void {
  props.game.repeatLessons();
  emit('resume');
}
const confirming = ref(false);
const { crystals } = props.game.skills();
const { values } = storeToRefs(useSettings());
</script>

<template>
  <main class="screen screen--menu">
    <h1>Paused</h1>
    <div class="actions">
      <button type="button" autofocus @click="$emit('resume')">Continue</button>
      <button type="button" class="button--ghost" @click="$emit('skills')">
        Skill tree
        <span v-if="crystals > 0" class="crystals"><GameIcon name="riddle" />{{ crystals }}</span>
      </button>
      <FullscreenButton />
      <button v-if="learning" type="button" class="button--ghost" @click="skip">
        Skip the lessons
      </button>
    </div>
    <PostcardPanel v-if="!learning" :game="game" />
    <LetterPanel :game="game" />
    <div class="columns">
      <SettingsPanel />
      <GraphicsPanel v-if="values.quality === 'custom'" />
      <ControlsList />
    </div>
    <div v-if="!confirming" class="actions">
      <button v-if="!learning" type="button" class="button--quiet" @click="repeat">
        Repeat the lessons
      </button>
      <button type="button" class="button--quiet" @click="confirming = true">Start over</button>
    </div>
    <div v-else class="actions actions--question">
      <p>
        This puts the whole city back to sleep. Flowers, crystals, skills, letters and postcards are
        gone for good.
      </p>
      <button type="button" class="button--quiet" @click="$emit('reset')">Yes, start over</button>
      <button type="button" class="button--quiet" @click="confirming = false">Keep my city</button>
    </div>
    <RepoLink />
  </main>
</template>
