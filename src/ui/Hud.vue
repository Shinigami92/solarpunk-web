<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import type { GameHandle, HudState } from '../core/bridge.ts';

const props = defineProps<{ game: GameHandle; state: HudState | undefined }>();

const compass = useTemplateRef<HTMLElement>('compass');
const SYMBOLS: Record<string, string> = {
  seed: '✦',
  heart: '♥',
  solar: '☀',
  wind: '✢',
  garden: '❀',
  water: '≈',
  tram: '⇄',
};
const kinds = ref(Object.keys(SYMBOLS));
let stop: (() => void) | undefined;

onMounted(() => {
  // The compass moves on every frame, so it writes styles directly instead of reactive state.
  const marks = new Map<string, HTMLElement>();
  for (const element of compass.value?.querySelectorAll<HTMLElement>('[data-kind]') ?? []) {
    marks.set(element.dataset.kind!, element);
  }
  stop = props.game.on('compass', (goals) => {
    const seen = new Set<string>();
    for (const { kind, bearing, distance } of goals) {
      const element = marks.get(kind);
      if (!element) continue;
      seen.add(kind);
      const edge = Math.min(1, Math.abs(bearing) / 1.15);
      const x = Math.max(-1, Math.min(1, bearing / 1.15)) * 47;
      element.style.transform = `translateX(${x}cqw) translateX(-50%)`;
      element.style.opacity = String(edge === 1 ? 0.3 : 1 - edge * 0.45);
      const text =
        distance > 995 ? `${(distance / 1000).toFixed(1)} km` : `${Math.round(distance / 5) * 5} m`;
      const label = element.lastElementChild!;
      if (label.textContent !== text) label.textContent = text;
    }
    for (const [kind, element] of marks) element.hidden = !seen.has(kind);
  });
});
onBeforeUnmount(() => stop?.());
</script>

<template>
  <div class="hud">
    <div ref="compass" class="compass" aria-hidden="true">
      <span
        v-for="kind in kinds"
        :key="kind"
        :data-kind="kind"
        :class="`mark mark--${kind}`"
        hidden
      >
        <b>{{ SYMBOLS[kind] }}</b>
        <small />
      </span>
    </div>
    <div v-if="state" class="bag">
      <span title="Seeds in your bag"><b>✦</b> {{ state.carried }}</span>
      <span title="Blooming green hearts"
        ><b>♥</b> {{ state.hearts }} / {{ state.heartTotal }}</span
      >
    </div>
    <div class="reticle" />
    <p v-if="state?.prompt" class="prompt" aria-live="polite">
      <kbd v-if="state.usable">E</kbd>
      {{ state.prompt }}
    </p>
  </div>
</template>
