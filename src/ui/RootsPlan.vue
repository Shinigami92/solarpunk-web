<script setup lang="ts">
import { computed } from 'vue';
import type { RootPlan } from '../core/bridge.ts';

const props = defineProps<{ plan: RootPlan }>();

/** Half the side of the picture. All places come as numbers from -1 to 1. */
const SIZE = 100;
const COLORS = ['#ffb545', '#5ea4ff'];
/** Free space around the middle of an island. */
const GAP = 7.5;

/** Strands as lines along x, turned to their place. */
const ways = computed(() =>
  props.plan.ways.map(({ from, to, strands, left, oneWay, color, open, hinted }, key) => {
    const [dx, dy] = [(to.x - from.x) * SIZE, (to.y - from.y) * SIZE];
    const length = Math.hypot(dx, dy);
    return {
      key,
      place: `translate(${from.x * SIZE} ${from.y * SIZE}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`,
      jetty: strands === 0,
      end: strands === 0 ? length : length - GAP,
      middle: length / 2,
      lines: Array.from({ length: strands }, (_, k) => ({
        k,
        y: strands === 2 ? (k ? 2.6 : -2.6) : 0,
        lit: k < strands - left,
      })),
      signs: props.plan.turns ? [0.27, 0.73].map((t) => t * length) : [],
      oneWay,
      color,
      tone: COLORS[color],
      open,
      hinted,
      spent: left === 0,
    };
  }),
);
const player = computed(() => {
  const { x, y, turn } = props.plan.player;
  return `translate(${x * SIZE} ${y * SIZE}) rotate(${turn})`;
});
</script>

<template>
  <aside class="plan roots-plan" aria-hidden="true">
    <svg viewBox="-102 -102 204 204">
      <circle r="90" class="roots-plan__lake" />
      <g v-for="way in ways" :key="way.key" :transform="way.place">
        <line v-if="way.jetty" :x1="GAP" :x2="way.end" class="roots-plan__jetty" />
        <g v-else :class="{ open: way.open, hinted: way.hinted, asleep: plan.asleep }">
          <line
            v-for="{ k, y, lit } in way.lines"
            :key="k"
            :x1="GAP"
            :x2="way.end"
            :y1="y"
            :y2="y"
            :stroke="way.tone"
            class="roots-plan__strand"
            :class="{ lit }"
          />
          <template v-for="x in way.signs" :key="x">
            <circle v-if="way.color === 0" :cx="x" r="2.6" :fill="way.tone" />
            <path
              v-else
              :transform="`translate(${x} 0)`"
              d="M0 -4.6L2 0L0 4.6L-2 0Z"
              :fill="way.tone"
            />
          </template>
          <path
            v-if="way.oneWay"
            :transform="`translate(${way.middle} 0)`"
            d="M6 0L-4 5L-1.6 0L-4 -5Z"
            class="roots-plan__arrow"
          />
        </g>
      </g>
      <g v-for="(island, i) in plan.islands" :key="i">
        <circle
          v-if="island.hinted"
          :cx="island.x * 100"
          :cy="island.y * 100"
          r="11"
          class="plan__hinted"
        />
        <circle
          :cx="island.x * 100"
          :cy="island.y * 100"
          r="5.6"
          class="roots-plan__island"
          :class="{ light: island.light }"
        />
      </g>
      <path :transform="player" d="M0 -8L5.4 6.6L0 3.6L-5.4 6.6Z" class="plan__player" />
    </svg>
  </aside>
</template>

<style>
.plan.roots-plan {
  padding: 0.55rem;
  border-radius: 50%;
}
.roots-plan__lake {
  fill: rgb(6 14 20 / 45%);
  stroke: rgb(140 200 190 / 30%);
}
.roots-plan__jetty {
  stroke: rgb(170 200 195 / 55%);
  stroke-width: 1.4;
  stroke-dasharray: 1.4 4;
  stroke-linecap: round;
}
.roots-plan__strand {
  stroke-width: 1.9;
  stroke-linecap: round;
  opacity: 0.45;
  transition:
    stroke 0.6s,
    stroke-width 0.6s,
    opacity 0.6s;
}
.asleep .roots-plan__strand,
.open .roots-plan__strand {
  opacity: 0.95;
}
.open .roots-plan__strand {
  stroke-width: 2.6;
}
.roots-plan__strand.lit {
  stroke: #fff4d4;
  stroke-width: 4;
  opacity: 1;
}
.hinted .roots-plan__strand:not(.lit) {
  stroke: #fff;
  opacity: 1;
  animation: hinted 0.6s ease-in-out infinite alternate;
}
.roots-plan__arrow {
  fill: #fff;
  stroke: rgb(var(--night));
  stroke-width: 1;
}
.roots-plan__island {
  fill: #0e1f22;
  stroke: #a9d8cb;
  stroke-width: 1.5;
  transition: fill 0.4s;
}
.roots-plan__island.light {
  fill: #ffd27a;
  stroke: #fff4d4;
}
</style>
