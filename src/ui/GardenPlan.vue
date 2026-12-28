<script setup lang="ts">
import { computed } from 'vue';
import type { RiddlePlan } from '../core/bridge.ts';
import { keysOf, type Device } from './keys.ts';

const props = defineProps<{ plan: RiddlePlan; device: Device }>();

/** Light by its bits. The sign on each flower tells the colour without seeing it. */
const COLORS = ['', '#ff6a55', '#5dee74', '#ffd34a', '#6f95ff', '#ff72dd', '#4fe6ff', '#fff3d8'];
const NAMES = ['', 'R', 'G', 'Y', 'B', 'M', 'C', 'W'];
const SIGNS = ['#ffb03a', '#b78bff', '#4fd8ff', '#7dff9a', '#ff7a9a'];
const DASHES = ['none', '3 2.4', '1 2.6', 'none', '3 2.4'];
const CELL = 20;
const at = (cell: number): number => (cell + 0.5) * CELL;

const rays = computed(() =>
  props.plan.rays.map(({ x, z, axis, color }) => {
    const place = axis === 0 ? x : z;
    const from = place < 0 ? 0.5 : 0;
    const to = place === props.plan.size - 1 ? 0.5 : 1;
    return {
      key: `${x},${z},${axis}`,
      x1: at(x + (axis === 0 ? from : 0)),
      x2: at(x + (axis === 0 ? to : 0)),
      y1: at(z + (axis === 1 ? from : 0)),
      y2: at(z + (axis === 1 ? to : 0)),
      stroke: COLORS[color],
    };
  }),
);
const side = computed(() => props.plan.size * CELL);
const arrow = computed(() => {
  const { x, z, yaw } = props.plan.player;
  return `translate(${at(x)} ${at(z)}) rotate(${(-yaw * 180) / Math.PI})`;
});
const coloured = computed(() =>
  props.plan.pieces.some(({ kind, color }) => kind === 'flower' && color !== 7),
);
/** Signs that this level needs an explanation for. */
const legend = computed(() => {
  const kinds = new Set(props.plan.pieces.map(({ kind }) => kind));
  return [
    ['crystal', 'splits light'],
    ['prism', 'red left, blue right'],
    ['glass', 'filters light'],
    ['bud', 'opens the gate'],
  ].filter(([kind]) => kinds.has(kind!));
});
</script>

<template>
  <aside class="plan" :class="{ 'plan--solved': plan.solved }">
    <header>
      <strong>{{ plan.name }}</strong>
      <span v-if="plan.extra">{{ plan.extra }} of {{ plan.extras }}</span>
      <span v-else class="plan__levels">
        <i v-for="n in plan.levels" :key="n" :class="{ done: n <= plan.level }" />
      </span>
    </header>
    <svg :viewBox="`-4 -4 ${side + 8} ${side + 8}`" aria-hidden="true">
      <rect x="0" y="0" :width="side" :height="side" rx="5" class="plan__floor" />
      <path
        v-for="n in plan.size - 1"
        :key="n"
        :d="`M${n * CELL} 0V${side}M0 ${n * CELL}H${side}`"
        class="plan__grid"
      />
      <line v-for="{ key, ...ray } in rays" :key="key" v-bind="ray" class="plan__ray" />
      <g
        v-for="piece in plan.pieces"
        :key="`${piece.x},${piece.z}`"
        :transform="`translate(${at(piece.x)} ${at(piece.z)})`"
      >
        <circle v-if="piece.target" r="10.5" class="plan__target" />
        <circle v-if="piece.hinted" r="11" class="plan__hinted" />
        <circle
          v-if="piece.sign >= 0"
          r="8.6"
          class="plan__sign"
          :stroke="SIGNS[piece.sign]"
          :stroke-dasharray="DASHES[piece.sign]"
        />
        <g v-if="piece.kind === 'mirror'" class="plan__mirror">
          <line
            x1="-6.4"
            y1="0"
            x2="6.4"
            y2="0"
            :style="{ rotate: piece.turn ? '45deg' : '-45deg' }"
          />
        </g>
        <g v-else-if="piece.kind === 'crystal'" :transform="`rotate(${piece.turn ? 45 : -45})`">
          <rect x="-7" y="-2.4" width="14" height="4.8" rx="1.2" class="plan__glass" />
        </g>
        <path
          v-else-if="piece.kind === 'lantern'"
          :transform="`rotate(${piece.way * 90})`"
          d="M-6 -6H1L7 0L1 6H-6Z"
          :fill="COLORS[piece.color]"
        />
        <path v-else-if="piece.kind === 'prism'" d="M0 -7L6.6 5H-6.6Z" class="plan__glass" />
        <circle
          v-else-if="piece.kind === 'glass'"
          r="6"
          :fill="COLORS[piece.color]"
          class="plan__filter"
        />
        <circle
          v-else-if="piece.kind === 'bud'"
          r="5"
          :fill="SIGNS[piece.sign]"
          :opacity="piece.lit ? 1 : 0.35"
        />
        <path
          v-else-if="piece.kind === 'gate'"
          :d="piece.lit ? 'M-6 -6v12M6 -6v12' : 'M-6 -6v12M6 -6v12M-6 0h12M-6 -4h12M-6 4h12'"
          class="plan__gate"
          :stroke="SIGNS[piece.sign]"
        />
        <template v-else>
          <circle
            r="7"
            class="plan__flower"
            :class="{ lit: piece.lit }"
            :stroke="COLORS[piece.color]"
            :fill="COLORS[piece.color]"
          />
          <text v-if="coloured" y="3.4" :class="{ lit: piece.lit }">{{ NAMES[piece.color] }}</text>
        </template>
      </g>
      <path :transform="arrow" d="M0 -6L4 5L0 2.8L-4 5Z" class="plan__player" />
    </svg>
    <p v-if="!plan.solved" class="plan__goal">
      Bring light to every flower{{ coloured ? ', in the colour of its letter' : '' }}.
    </p>
    <p v-if="plan.solved" class="plan__hint">All flowers are open.</p>
    <p v-else class="plan__hint">{{ plan.hint }}</p>
    <p v-if="plan.helps" class="plan__help">
      <kbd>{{ keysOf(device, 'sense')[0] }}</kbd> shows a mirror that has to turn
    </p>
    <ul v-if="legend.length" class="plan__legend">
      <li v-for="[kind, text] in legend" :key="kind">
        <svg viewBox="-9 -9 18 18" aria-hidden="true">
          <rect
            v-if="kind === 'crystal'"
            x="-7"
            y="-2.4"
            width="14"
            height="4.8"
            rx="1.2"
            class="plan__glass"
            transform="rotate(-45)"
          />
          <path v-else-if="kind === 'prism'" d="M0 -7L6.6 5H-6.6Z" class="plan__glass" />
          <circle v-else r="5.5" :class="kind === 'glass' ? 'plan__filter' : ''" fill="#7dff9a" />
        </svg>
        {{ text }}
      </li>
    </ul>
  </aside>
</template>
