<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { useEventListener } from '@vueuse/core';
import type { GameHandle, GoalMark, HudState } from '../core/bridge.ts';
import GameIcon from './GameIcon.vue';
import GardenPlan from './GardenPlan.vue';
import { keysOf } from './keys.ts';
import LessonCard from './LessonCard.vue';
import LetterCard from './LetterCard.vue';
import RootsPlan from './RootsPlan.vue';
import SkillNews from './SkillNews.vue';

const props = defineProps<{ game: GameHandle; state: HudState | undefined }>();

const compass = useTemplateRef<HTMLElement>('compass');
const caption = useTemplateRef<HTMLElement>('caption');
const marker = useTemplateRef<HTMLElement>('marker');
const NAMES = {
  seed: 'Glowing seed',
  heart: 'Sleeping stone flower',
  lift: 'Glass lift',
  solar: 'Solar array',
  wind: 'Wind turbine',
  garden: 'Rooftop garden',
  water: 'Water channel',
  tram: 'Tram stop',
  riddle: 'Light garden',
  goal: 'Your next step',
  mark: 'Your mark',
  wish: 'Somebody with a wish',
};
const KINDS = Object.keys(NAMES) as (keyof typeof NAMES)[];
/** Half of the horizontal angle that the compass shows. */
const VIEW = 1.15;
const POINTS = [
  { name: 'N', bearing: 0 },
  { name: 'E', bearing: Math.PI / 2 },
  { name: 'S', bearing: Math.PI },
  { name: 'W', bearing: -Math.PI / 2 },
];
let stop: (() => void) | undefined;

onMounted(() => {
  // The compass moves on every frame, so it writes styles directly instead of reactive state.
  const marks = new Map<string, HTMLElement>();
  for (const element of compass.value?.querySelectorAll<HTMLElement>('[data-kind]') ?? []) {
    marks.set(element.dataset.kind!, element);
  }
  const place = (element: HTMLElement, bearing: number, row: number): void => {
    const share = Math.max(-1, Math.min(1, bearing / VIEW));
    element.style.transform = `translate(${share * 47}cqw, ${row * 2.35}rem) translateX(-50%)`;
    element.style.setProperty(
      '--clear',
      String(Math.abs(share) === 1 ? 0.35 : 1 - Math.abs(share) * 0.4),
    );
  };
  const point = (goal: GoalMark | undefined): void => {
    const element = marker.value;
    if (!element) return;
    element.hidden = !goal || (goal.visible && goal.distance < 4);
    if (!goal) return;
    element.style.transform = `translate(${goal.x * 50}vw, ${-goal.y * 50}vh) translate(-50%, -50%)`;
    element.classList.toggle('marker--away', !goal.visible);
    element.classList.toggle('marker--own', goal.own === true);
    element.style.setProperty('--turn', `${Math.atan2(goal.x, goal.y)}rad`);
    const text = `${Math.round(goal.distance)} m`;
    const label = element.lastElementChild!;
    if (label.textContent !== text) label.textContent = text;
  };
  stop = props.game.on('compass', ({ yaw, marks: goals, goal }) => {
    point(goal);
    for (const { name, bearing } of POINTS) {
      const element = marks.get(name)!;
      const angle = Math.atan2(Math.sin(bearing + yaw), Math.cos(bearing + yaw));
      element.hidden = Math.abs(angle) > VIEW;
      place(element, angle, 0);
    }
    const seen = new Set<string>();
    let name = '';
    let closest = 0.14;
    // Marks that would cover each other move into the next row.
    const ends: number[] = [];
    for (const { kind, bearing, distance } of goals.toSorted((a, b) => a.bearing - b.bearing)) {
      const element = marks.get(kind);
      if (!element) continue;
      const x = Math.max(-1, Math.min(1, bearing / VIEW));
      let row = 0;
      while (ends[row] !== undefined && x - ends[row]! < 0.17) row++;
      // Goals behind the player pile up at the edges. Two rows say enough.
      if (row > 1) continue;
      seen.add(kind);
      ends[row] = x;
      place(element, bearing, row);
      // The mark in the middle tells what it stands for.
      if (Math.abs(bearing) < closest) {
        closest = Math.abs(bearing);
        name = NAMES[kind as keyof typeof NAMES];
      }
      const text =
        distance > 995 ? `${(distance / 1000).toFixed(1)} km` : `${Math.round(distance / 5) * 5} m`;
      const label = element.lastElementChild!;
      if (label.textContent !== text) label.textContent = text;
    }
    for (const kind of KINDS) marks.get(kind)!.hidden = !seen.has(kind);
    if (caption.value && caption.value.textContent !== name) caption.value.textContent = name;
  });
});
onBeforeUnmount(() => stop?.());

// The explanation steps back after a while. The title stays.
const explained = ref(true);
let timer = 0;
/** The text in the corner. In a light garden it belongs to the plan. */
const task = computed(() => {
  const { riddle, objective } = props.state ?? {};
  if (!riddle) return objective;
  const { name, solved, hint, helps, pieces } = riddle;
  const coloured = pieces.some(({ kind, color }) => kind === 'flower' && color !== 7);
  const goal = `Bring light to every flower${coloured ? ', in the colour of its letter' : ''}.`;
  return {
    title: solved ? 'All flowers are open' : name,
    text: solved ? '' : `${goal} ${hint}`,
    goal: undefined,
    stays: true,
    state: undefined,
    help: helps,
  };
});
watch(
  () => task.value?.title,
  () => {
    explained.value = true;
    window.clearTimeout(timer);
    // The rules of a riddle stay until it is solved.
    if (task.value?.stays) return;
    timer = window.setTimeout(() => (explained.value = false), 16000);
  },
  { immediate: true },
);
onBeforeUnmount(() => window.clearTimeout(timer));

// For quiet walks and pictures.
const hidden = ref(false);
useEventListener(window, 'keydown', ({ code, repeat }) => {
  if (code === 'KeyU' && !repeat) hidden.value = !hidden.value;
});

const bloom = computed(() =>
  props.state ? (props.state.hearts / Math.max(1, props.state.heartTotal)) * 100 : 0,
);
</script>

<template>
  <div class="hud" :class="{ 'hud--hidden': hidden || state?.scene }">
    <Transition name="scene">
      <div v-if="state?.scene" class="scene" />
    </Transition>
    <div
      v-show="!state?.deep"
      ref="compass"
      class="compass"
      :class="{ 'compass--free': !state?.objective?.goal }"
      aria-hidden="true"
    >
      <i class="compass__shade" />
      <span v-for="{ name } in POINTS" :key="name" :data-kind="name" class="point">{{ name }}</span>
      <span
        v-for="kind in KINDS"
        :key="kind"
        :data-kind="kind"
        :class="`mark mark--${kind}`"
        hidden
      >
        <GameIcon :name="kind" />
        <small />
      </span>
      <span ref="caption" class="compass__name" />
    </div>
    <Transition name="objective" mode="out-in">
      <div v-if="state && task" :key="task.title" class="objective">
        <strong>{{ task.title }} <i v-if="task.state">{{ task.state }}</i></strong>
        <span :class="{ gone: !explained }">{{ task.text }}</span>
        <small v-if="task.help"><kbd>{{ keysOf(state.device, 'hint')[0] }}</kbd> Hint</small>
      </div>
    </Transition>
    <div v-if="state" class="bag">
      <span v-if="state.rings > 0" title="Sky rings">
        <GameIcon name="ring" /> {{ state.rings }}<i>/{{ state.ringTotal }}</i>
      </span>
      <span
        v-if="state.crystals > 0"
        title="Light crystals to spend"
        class="crystals"
        :class="{ 'crystals--ready': state.learnable }"
      >
        <template v-if="state.learnable">
          <kbd>{{ keysOf(state.device, 'skills')[0] }}</kbd> <small>Skill tree</small>
        </template>
        <GameIcon name="riddle" /> <b :key="state.crystals">{{ state.crystals }}</b>
      </span>
      <span title="Seeds you carry" class="bag__seeds">
        <svg viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="17" />
          <circle
            cx="20"
            cy="20"
            r="17"
            pathLength="100"
            :stroke-dasharray="`${state.growth * 100} 100`"
          />
        </svg>
        <GameIcon name="seed" />
        <b :key="state.carried" class="bag__count">{{ state.carried }}</b>
        <small>{{ state.carried === 1 ? 'seed' : 'seeds' }}</small>
      </span>
      <span title="Stone flowers in bloom" class="bag__hearts">
        <svg viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="17" />
          <circle cx="20" cy="20" r="17" pathLength="100" :stroke-dasharray="`${bloom} 100`" />
        </svg>
        <GameIcon name="heart" /> {{ state.hearts }}<i>/{{ state.heartTotal }}</i>
      </span>
    </div>
    <Transition name="objective">
      <div v-if="state?.run" class="run">
        <i v-for="n in 5" :key="n" :class="{ done: n <= state.run.rings }" />
        <span>{{ state.run.time }}</span>
      </div>
      <div v-else-if="state && state.climbed > 1" class="run run--climb">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 11l6-6 6 6M4 17l6-6 6 6" /></svg>
        <span>{{ state.climbed }} m</span>
      </div>
    </Transition>
    <LetterCard :game="game" />
    <div ref="marker" class="marker" :class="{ 'marker--quiet': !state?.lesson }" hidden>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 9-8 9-8-9z" /></svg>
      <small />
    </div>
    <Transition name="lesson" mode="out-in">
      <LessonCard
        v-if="state?.lesson"
        :key="state.lesson.id"
        :lesson="state.lesson"
        :device="state.device"
      />
    </Transition>
    <Transition name="plan">
      <GardenPlan v-if="state?.riddle" :plan="state.riddle" />
    </Transition>
    <Transition name="plan">
      <RootsPlan v-if="state?.roots" :plan="state.roots" />
    </Transition>
    <SkillNews :game="game" :device="state?.device ?? 'keyboard'" />
    <div class="reticle" />
    <p
      v-if="state?.offer && !state.prompt"
      class="offer"
      :class="{ 'offer--spent': !state.offer.ready }"
    >
      <kbd>{{ keysOf(state.device, state.offer.action)[0] }}</kbd> {{ state.offer.text }}
    </p>
    <p v-if="state?.prompt" class="prompt" aria-live="polite">
      <kbd v-if="state.usable">{{ keysOf(state.device, 'use')[0] }}</kbd>
      {{ state.prompt }}
      <span v-if="state.second" class="prompt__second">
        <kbd>{{ keysOf(state.device, 'sense')[0] }}</kbd> {{ state.second }}
      </span>
    </p>
  </div>
</template>
