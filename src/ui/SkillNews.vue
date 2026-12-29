<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { CrystalNews, GameHandle } from '../core/bridge.ts';
import { skillOf, type SkillId } from '../gameplay/skills.ts';
import { keysOf, type Device } from './keys.ts';
import { FLOWERS, SKILL_ICONS } from './skill-art.ts';
import { helpOf, tips } from './skill-tips.ts';

/** A crystal that arrives, and how to use the skills that were just learned. */
const props = defineProps<{ game: GameHandle; device: Device }>();

const FIRST = 15_000;
const LATER = 5200;
const TIP = 13_000;

const crystal = ref<CrystalNews>();
const tip = ref<SkillId>();
let timer = 0;

/** One card after the other. A crystal goes first. */
function next(): void {
  window.clearTimeout(timer);
  // Skills without a new move explain themselves in the tree.
  tips.value = tips.value.filter((id) => skillOf(id).use);
  tip.value = tips.value[0];
  if (!tip.value) return;
  timer = window.setTimeout(() => {
    tips.value = tips.value.slice(1);
    next();
  }, TIP);
}

const stop = props.game.on('crystal', (news) => {
  tip.value = undefined;
  // A quick second crystal doesn't take the big moment of the first one away.
  crystal.value = { ...news, first: news.first || (crystal.value?.first ?? false) };
  window.clearTimeout(timer);
  timer = window.setTimeout(
    () => {
      crystal.value = undefined;
      next();
    },
    crystal.value.first ? FIRST : LATER,
  );
});
onMounted(next);
onBeforeUnmount(() => {
  stop();
  window.clearTimeout(timer);
});
</script>

<template>
  <Transition name="news" mode="out-in">
    <section
      v-if="crystal"
      key="crystal"
      class="news news--crystal"
      :class="{ 'news--first': crystal.first }"
      aria-live="polite"
    >
      <svg viewBox="-40 -50 80 100" aria-hidden="true" class="gem">
        <g class="gem__rays">
          <path v-for="n in 8" :key="n" d="M0-34V-46" :style="{ rotate: `${n * 45}deg` }" />
        </g>
        <path d="M0-30 18-10 0 32-18-10Z" class="gem__body" />
        <path d="M0-30 7-10 0 32-7-10Z" class="gem__light" />
        <path d="M-18-10H18M0-30-7-10 0 32 7-10Z" class="gem__line" />
      </svg>
      <div>
        <small>{{ crystal.title }}</small>
        <strong>{{ crystal.first ? 'Your first light crystal' : 'A light crystal' }}</strong>
        <span v-if="crystal.first">
          The city gives you some of its light. Let a new skill grow with it: moves for you, your
          wing and your bicycle.
        </span>
        <p>
          <kbd>{{ keysOf(device, 'skills')[0] }}</kbd>
          {{ crystal.first ? 'Open your skill tree' : 'Skill tree' }}
        </p>
      </div>
    </section>
    <section
      v-else-if="tip"
      :key="tip"
      class="news"
      :style="{ '--outer': FLOWERS[tip].outer, '--inner': FLOWERS[tip].inner }"
      aria-live="polite"
    >
      <svg viewBox="-46 -46 92 92" aria-hidden="true" class="news__flower">
        <path
          v-for="n in FLOWERS[tip].count"
          :key="n"
          :d="FLOWERS[tip].petal"
          :transform="`rotate(${(n / FLOWERS[tip].count) * 360})`"
        />
        <circle r="16" />
        <path :d="SKILL_ICONS[tip]" class="news__icon" transform="translate(-10 -10) scale(.83)" />
      </svg>
      <div>
        <strong>{{ skillOf(tip).name }}</strong>
        <span>
          <template v-for="(part, i) in helpOf(tip, device)" :key="i">
            <kbd v-if="part.key">{{ part.text }}</kbd>
            <template v-else>{{ part.text }}</template>
          </template>
        </span>
      </div>
      <i class="news__bar" />
    </section>
  </Transition>
</template>
