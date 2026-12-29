<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { computed, nextTick, ref, shallowRef, useTemplateRef } from 'vue';
import type { GameHandle } from '../core/bridge.ts';
import {
  BRANCH_NAMES,
  costOf,
  cutWith,
  offer,
  skillOf,
  SKILLS,
  wayTo,
  type SkillId,
} from '../gameplay/skills.ts';
import GameIcon from './GameIcon.vue';
import type { Device } from './keys.ts';
import { FLOWERS, LEAF, PLACES, SEED, SHEET, SKILL_ICONS, stemOf, type Stem } from './skill-art.ts';
import { helpOf, tips } from './skill-tips.ts';

const props = defineProps<{ game: GameHandle; device: Device }>();
defineEmits<{ close: [] }>();

const LINKS = SKILLS.flatMap(({ id, after }): [SkillId | undefined, SkillId][] =>
  after.length === 0 ? [[undefined, id]] : after.map((from) => [from, id]),
);
const STEMS: readonly Stem[] = LINKS.map(([from, to], i) => stemOf(from, to, i));

/** Seeds of light that rise through the picture. The same ones every time. */
const MOTES = Array.from({ length: 26 }, (_, i) => ({
  x: (i * 379) % SHEET.width,
  y: 140 + ((i * 223) % 700),
  r: 1.1 + ((i * 5) % 7) * 0.35,
  late: -((i * 1.7) % 14),
  time: 11 + ((i * 3) % 8),
}));

const state = shallowRef(props.game.skills());
const taken = computed(() => new Set(state.value.taken as SkillId[]));
const crystals = computed(() => state.value.crystals);
const total = computed(() => state.value.sources.reduce((sum, { of }) => sum + of, 0));
const found = computed(() => state.value.sources.reduce((sum, { got }) => sum + got, 0));
const offerOf = (id: SkillId): ReturnType<typeof offer> => offer(id, taken.value, crystals.value);

const selected = ref<SkillId>(
  SKILLS.find(({ id }) => offerOf(id) === 'free')?.id ??
    (state.value.taken.at(-1) as SkillId | undefined) ??
    'wings',
);
const hovered = ref<SkillId>();
/** The skill that was just learned, for its short moment of light. */
const fresh = ref<SkillId>();
const shown = computed(() => skillOf(hovered.value ?? selected.value));
const status = computed(() => offerOf(shown.value.id));
/** Skills that go together with the shown one, and those that are still missing below it. */
const falls = computed(() =>
  cutWith(shown.value.id, taken.value).filter((id) => id !== shown.value.id),
);
const way = computed(() => wayTo(shown.value.id, taken.value));
const names = (ids: readonly SkillId[], word: string): string => {
  const all = ids.map((id) => skillOf(id).name);
  return all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} ${word} ${all.at(-1)}`;
};

const stemState = ({ from, to }: Stem): string => {
  const rooted = !from || taken.value.has(from);
  if (rooted && taken.value.has(to)) return 'grown';
  const onWay = way.value.includes(to) && (rooted || way.value.includes(from!));
  return onWay && (way.value.length > 1 || rooted) ? 'way' : 'dry';
};

/** The branches from the seed to the new flower, in the order in which the light runs. */
const run = computed(() => {
  const stems: Stem[] = [];
  let id = fresh.value;
  while (id && stems.length < 8) {
    const next = STEMS.find(({ from, to }) => to === id && (!from || taken.value.has(from)));
    if (!next) break;
    stems.unshift(next);
    id = next.from;
  }
  return stems;
});

const buds = useTemplateRef<HTMLButtonElement[]>('buds');
const action = useTemplateRef<HTMLButtonElement>('action');
const budOf = (id: SkillId): HTMLButtonElement | undefined =>
  buds.value?.find(({ dataset }) => dataset.id === id);
let timer = 0;

/** Branches that grow or wither at this moment. Only they need a mask, which is slow to draw. */
const moving = shallowRef<readonly Stem[]>([]);
let settling = 0;
function refresh(): void {
  const before = STEMS.map((stem) => stemState(stem) === 'grown');
  state.value = props.game.skills();
  moving.value = STEMS.filter((stem, i) => (stemState(stem) === 'grown') !== before[i]);
  window.clearTimeout(settling);
  settling = window.setTimeout(() => (moving.value = []), 850);
}

function learn(id: SkillId): void {
  if (offerOf(id) !== 'free' || !props.game.learn(id)) return;
  refresh();
  fresh.value = undefined;
  void nextTick(() => (fresh.value = id));
  window.clearTimeout(timer);
  timer = window.setTimeout(() => (fresh.value = undefined), 2600);
  tips.value = [...tips.value.filter((other) => other !== id), id];
}

function prune(id: SkillId): void {
  const gone = cutWith(id, taken.value);
  if (!props.game.prune(id)) return;
  refresh();
  fresh.value = undefined;
  tips.value = tips.value.filter((other) => !gone.includes(other));
  budOf(id)?.focus();
}

/** The mouse may rest on another bud while the keys choose. */
function focus(id: SkillId): void {
  selected.value = id;
  hovered.value = undefined;
}

/** A press on a bud learns it. A flower only shows its button, so that nobody prunes by accident. */
function press(id: SkillId): void {
  const before = offerOf(id);
  selected.value = id;
  if (before === 'free') learn(id);
  else if (before === 'taken') void nextTick(() => action.value?.focus());
}

/** Arrows lead to the closest bud in their direction. */
const WAYS: Record<string, readonly [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};
useEventListener(window, 'keydown', (event: KeyboardEvent) => {
  const direction = WAYS[event.code];
  if (!direction) return;
  const [dx, dy] = direction;
  const active = document.activeElement as HTMLElement | null;
  const id = active?.dataset.id as SkillId | undefined;
  if (!id) {
    // From the panel, only the arrow to the left leads back into the tree.
    if (active?.closest('.tree-info') && dx >= 0) return;
    event.preventDefault();
    budOf(selected.value)?.focus();
    return;
  }
  event.preventDefault();
  const [x, y] = PLACES[id];
  let best: SkillId | undefined;
  let least = Infinity;
  for (const { id: other } of SKILLS) {
    const [ox, oy] = PLACES[other];
    const along = (ox - x) * dx + (oy - y) * dy;
    const across = Math.abs((ox - x) * dy) + Math.abs((oy - y) * dx);
    // Sideways, the row matters more than the distance.
    const far = along + across * (dx === 0 ? 1.1 : 3);
    if (along < 20 || far >= least || (dx !== 0 && across > 90)) continue;
    best = other;
    least = far;
  }
  if (best) budOf(best)?.focus();
  else if (dx > 0) action.value?.focus();
});

const share = (value: number, of: number): string => `${(value / of) * 100}%`;
</script>

<template>
  <main class="screen tree-screen">
    <section class="tree" aria-label="Skill tree">
      <svg :viewBox="`0 0 ${SHEET.width} ${SHEET.height}`" class="tree__art" aria-hidden="true">
        <defs>
          <radialGradient id="tree-glow">
            <stop offset="0" stop-color="#ffe7a6" stop-opacity="0.85" />
            <stop offset="0.35" stop-color="#ffd27a" stop-opacity="0.28" />
            <stop offset="1" stop-color="#ffd27a" stop-opacity="0" />
          </radialGradient>
          <linearGradient
            id="tree-stem"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="830"
            x2="0"
            y2="90"
          >
            <stop offset="0" stop-color="#6d8f3f" />
            <stop offset="0.35" stop-color="#4fae6a" />
            <stop offset="1" stop-color="#8fe6a8" />
          </linearGradient>
          <linearGradient id="tree-leaf" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stop-color="#2f8f5b" />
            <stop offset="1" stop-color="#a4ecab" />
          </linearGradient>
          <linearGradient id="tree-earth" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#3c6b46" stop-opacity="0.95" />
            <stop offset="0.3" stop-color="#2a4a3a" stop-opacity="0.75" />
            <stop offset="1" stop-color="#12262a" stop-opacity="0" />
          </linearGradient>
          <radialGradient
            v-for="{ id } in SKILLS"
            :id="`petal-${id}`"
            :key="id"
            gradientUnits="userSpaceOnUse"
            cx="0"
            cy="0"
            r="46"
          >
            <stop offset="0.3" :stop-color="FLOWERS[id].deep" />
            <stop offset="0.6" :stop-color="FLOWERS[id].outer" />
            <stop offset="1" :stop-color="FLOWERS[id].inner" />
          </radialGradient>
          <radialGradient v-for="{ id } in SKILLS" :id="`halo-${id}`" :key="`halo-${id}`">
            <stop offset="0.1" :stop-color="FLOWERS[id].outer" stop-opacity="0.9" />
            <stop offset="0.55" :stop-color="FLOWERS[id].outer" stop-opacity="0.32" />
            <stop offset="1" :stop-color="FLOWERS[id].outer" stop-opacity="0" />
          </radialGradient>
          <mask
            v-for="stem in moving"
            :id="`grow-${stem.id}`"
            :key="stem.id"
            maskUnits="userSpaceOnUse"
            v-bind="stem.box"
          >
            <path
              :d="stem.line"
              pathLength="1"
              class="stem__mask"
              :class="{ 'stem__mask--dry': stemState(stem) !== 'grown' }"
            />
          </mask>
        </defs>

        <g class="motes">
          <circle
            v-for="(mote, i) in MOTES"
            :key="i"
            :cx="mote.x"
            :cy="mote.y"
            :r="mote.r"
            :style="{ animationDelay: `${mote.late}s`, animationDuration: `${mote.time}s` }"
          />
        </g>

        <path
          class="earth"
          d="M150 900C270 856 400 834 500 826C560 818 640 818 700 826C800 834 930 856 1050 900Z"
        />
        <g class="roots">
          <path
            d="M600 826C588 846 552 850 512 874M600 826C608 848 598 866 604 892M600 826C618 846 656 852 694 878"
          />
        </g>
        <circle :cx="SEED.x" :cy="SEED.y" r="112" fill="url(#tree-glow)" class="seed__glow" />

        <g v-for="stem in STEMS" :key="stem.id" class="stem" :class="`stem--${stemState(stem)}`">
          <path :d="stem.line" class="stem__dry" />
          <path
            v-if="stemState(stem) === 'grown' || moving.includes(stem)"
            :d="stem.outline"
            fill="url(#tree-stem)"
            :mask="moving.includes(stem) ? `url(#grow-${stem.id})` : undefined"
          />
          <path
            v-for="(leaf, i) in stem.leaves"
            :key="i"
            :d="LEAF"
            class="leaf"
            :style="{
              '--at': `translate(${leaf.x}px, ${leaf.y}px) rotate(${leaf.turn}deg)`,
              '--size': leaf.size,
              '--late': `${leaf.late}s`,
            }"
          />
          <path :d="stem.line" pathLength="1" class="stem__light" />
        </g>

        <path
          v-for="(stem, i) in run"
          :key="`${fresh}-${stem.id}`"
          :d="stem.line"
          pathLength="1"
          class="stem__run"
          :style="{ animationDelay: `${i * 0.26}s` }"
        />

        <g :transform="`translate(${SEED.x} ${SEED.y})`" class="seed">
          <path d="M0-30C13-17 18-6 18 5a18 18 0 0 1-36 0C-18-6-13-17 0-30Z" />
          <path d="M0-14V22M0 2C5-1 8-5 9-10M0 10C-5 7-8 3-9-2" />
        </g>

        <g
          v-for="{ id } in SKILLS"
          :key="id"
          class="flower"
          :class="[
            `flower--${offerOf(id)}`,
            { 'flower--shown': shown.id === id, 'flower--fresh': fresh === id },
          ]"
          :style="{
            '--outer': FLOWERS[id].outer,
            '--inner': FLOWERS[id].inner,
            '--petal': `url('#petal-${id}')`,
            '--halo': `url('#halo-${id}')`,
          }"
          :transform="`translate(${PLACES[id][0]} ${PLACES[id][1]}) scale(1.16)`"
        >
          <circle r="84" class="flower__halo" />
          <circle r="46" class="flower__ring" />
          <g class="flower__sway">
            <g class="bud">
              <path d="M0 27C-24 22-25-4 0-34C25-4 24 22 0 27Z" class="bud__body" />
              <path d="M0 27C-8 8-6-14 0-34C6-14 8 8 0 27Z" class="bud__fold" />
              <path
                d="M0 31C-16 28-23 15-21 1C-12 6-4 14 0 31C4 14 12 6 21 1C23 15 16 28 0 31Z"
                class="bud__sepal"
              />
            </g>
            <g class="petals">
              <path
                v-for="n in FLOWERS[id].count"
                :key="n"
                :d="FLOWERS[id].petal"
                class="petal"
                :style="{
                  '--turn': `${(n / FLOWERS[id].count) * 360}deg`,
                  '--late': `${n * 0.03}s`,
                }"
              />
              <path
                v-for="n in FLOWERS[id].count"
                :key="`inner-${n}`"
                :d="FLOWERS[id].petal"
                class="petal petal--inner"
                :style="{
                  '--turn': `${((n + 0.5) / FLOWERS[id].count) * 360}deg`,
                  '--late': `${0.18 + n * 0.03}s`,
                }"
              />
              <circle r="15.5" class="heart" />
            </g>
            <path :d="SKILL_ICONS[id]" class="flower__icon" />
          </g>
          <g v-if="fresh === id" class="burst">
            <path
              v-for="n in 14"
              :key="n"
              :d="FLOWERS[id].petal"
              :style="{
                '--turn': `${n * 25.7 + (n % 3) * 9}deg`,
                '--far': `${70 + ((n * 37) % 60)}px`,
                '--late': `${0.5 + (n % 5) * 0.05}s`,
              }"
            />
          </g>
        </g>
      </svg>

      <button
        v-for="{ id, name, cost } in SKILLS"
        :key="id"
        ref="buds"
        type="button"
        class="node"
        :class="[`node--${offerOf(id)}`, { 'node--shown': shown.id === id }]"
        :data-id="id"
        :autofocus="id === selected"
        :aria-label="`${name}, ${offerOf(id) === 'taken' ? 'learned' : `${cost} light crystals`}`"
        :style="{
          left: share(PLACES[id][0], SHEET.width),
          top: share(PLACES[id][1], SHEET.height),
        }"
        @mousemove="hovered = id"
        @mouseleave="hovered = undefined"
        @focus="focus(id)"
        @click="press(id)"
      >
        <span class="node__name">
          {{ name }}
          <i v-if="offerOf(id) !== 'taken'">{{ cost }}◆</i>
        </span>
      </button>
      <p class="tree-note">
        {{ total }} crystals can be found, and all skills cost
        {{ costOf(SKILLS.map(({ id }) => id)) }}. Choose what you like. Pruning gives them back.
      </p>
    </section>

    <aside class="tree-info">
      <header>
        <h1>Skill tree</h1>
        <p class="tree-info__count">
          <GameIcon name="riddle" />
          <b :key="crystals">{{ crystals }}</b>
          <span>light {{ crystals === 1 ? 'crystal' : 'crystals' }} to spend</span>
        </p>
      </header>

      <section class="tree-card" :style="{ '--outer': FLOWERS[shown.id].outer }" aria-live="polite">
        <small>{{ BRANCH_NAMES[shown.branch] }}</small>
        <h2>{{ shown.name }}</h2>
        <p>{{ shown.text }}</p>
        <p v-if="shown.use" class="tree-card__use">
          <template v-for="(part, i) in helpOf(shown.id, device)" :key="i">
            <kbd v-if="part.key">{{ part.text }}</kbd>
            <template v-else>{{ part.text }}</template>
          </template>
        </p>
        <div class="tree-card__foot">
          <button
            v-if="status === 'taken'"
            ref="action"
            type="button"
            class="button--ghost"
            @click="prune(shown.id)"
          >
            Prune, and get {{ costOf([shown.id, ...falls]) }} back
          </button>
          <button
            v-else
            ref="action"
            type="button"
            :disabled="status !== 'free'"
            @click="learn(shown.id)"
          >
            Learn for {{ shown.cost }}◆
          </button>
          <span v-if="status === 'taken' && falls.length > 0">
            {{ names(falls, 'and') }} {{ falls.length === 1 ? 'goes' : 'go' }} with it.
          </span>
          <span v-else-if="status === 'taken'">Learned. Pruning is free.</span>
          <span v-else-if="status === 'costly'">
            {{ shown.cost - crystals }} more
            {{ shown.cost - crystals === 1 ? 'crystal' : 'crystals' }}
            needed.
          </span>
          <span v-else-if="status === 'locked'">
            Grows out of {{ names(shown.after, 'or') }}. {{ costOf(way) }} crystals from here.
          </span>
        </div>
      </section>

      <section class="tree-sources">
        <h3>Where crystals come from <span>{{ found }} of {{ total }}</span></h3>
        <ul>
          <li
            v-for="source in state.sources"
            :key="source.id"
            :class="{ done: source.got === source.of }"
          >
            <strong>{{ source.title }}</strong>
            <b>{{ source.got === source.of ? '✓' : `${source.got} of ${source.of}` }}</b>
            <span v-if="source.got < source.of">{{ source.text }}</span>
          </li>
        </ul>
      </section>

      <footer>
        <button type="button" class="button--quiet" @click="$emit('close')">
          Back to the city <kbd>{{ device === 'gamepad' ? 'B' : 'K' }}</kbd>
        </button>
      </footer>
    </aside>
  </main>
</template>
