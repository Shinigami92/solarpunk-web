<script setup lang="ts">
import { useDevicePixelRatio, useElementSize, useEventListener } from '@vueuse/core';
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue';
import type { Destination, GameHandle, MapView, VisitedPlace } from '../core/bridge.ts';
import { storeToRefs } from 'pinia';
import { clampView } from '../core/map.ts';
import { useSettings } from './settings.ts';

const props = defineProps<{ game: GameHandle; destinations: Destination[] }>();
const emit = defineEmits<{ close: []; travel: [id: string] }>();

const { values: settings } = storeToRefs(useSettings());
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const { width } = useElementSize(canvas);
const { pixelRatio } = useDevicePixelRatio();
const size = computed(() => Math.min(2400, Math.round(width.value * pixelRatio.value)));
const view = ref<MapView>({ x: 0, z: 0, zoom: 1 });
const paint = props.game.openMap();
const visited = props.game.visited();
/** Place under the pointer that the player can travel to. */
const aim = shallowRef<VisitedPlace>();
let dragged = 0;

let frame = 0;
let settle = 0;
function draw(sharp: boolean): void {
  const context = canvas.value?.getContext('2d');
  if (context && size.value > 0) {
    paint(context, size.value, view.value, sharp, settings.value.showWay);
  }
}
watch(
  [view, size, () => settings.value.showWay],
  () => {
    window.cancelAnimationFrame(frame);
    window.clearTimeout(settle);
    frame = window.requestAnimationFrame(() => draw(false));
    // The streets get their full detail as soon as the map rests.
    settle = window.setTimeout(() => draw(true), 180);
  },
  { flush: 'post' },
);
onBeforeUnmount(() => {
  window.cancelAnimationFrame(frame);
  window.clearTimeout(settle);
});

/** Metres that one pixel of the page covers. */
const metres = (zoom: number): number => {
  const whole = clampView({ x: Infinity, z: 0, zoom: 2 }).x * 4;
  return whole / zoom / Math.max(1, width.value);
};

/** Zooms so that the place under the pointer stays where it is. */
function zoomBy(factor: number, clientX?: number, clientY?: number): void {
  const { x, z, zoom } = view.value;
  const box = canvas.value?.getBoundingClientRect();
  const dx = box && clientX !== undefined ? clientX - box.left - box.width / 2 : 0;
  const dy = box && clientY !== undefined ? clientY - box.top - box.height / 2 : 0;
  const next = clampView({ x, z, zoom: zoom * factor }).zoom;
  const change = metres(zoom) - metres(next);
  view.value = clampView({ x: x + dx * change, z: z + dy * change, zoom: next });
}

useEventListener(
  canvas,
  'wheel',
  (event) => {
    event.preventDefault();
    // A pinch on the trackpad arrives as a wheel with the control key and small steps.
    const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    const limited = Math.max(-60, Math.min(60, step));
    zoomBy(Math.exp(-limited * (event.ctrlKey ? 0.012 : 0.004)), event.clientX, event.clientY);
  },
  { passive: false },
);
useEventListener(canvas, 'pointerdown', (event) => {
  canvas.value?.setPointerCapture(event.pointerId);
  dragged = 0;
});

function placeAt({ clientX, clientY }: MouseEvent): VisitedPlace | undefined {
  const box = canvas.value?.getBoundingClientRect();
  if (!box) return undefined;
  const { x, z, zoom } = view.value;
  const step = metres(zoom);
  const px = x + (clientX - box.left - box.width / 2) * step;
  const pz = z + (clientY - box.top - box.height / 2) * step;
  const away = (place: VisitedPlace): number => Math.hypot(place.x - px, place.z - pz) / step;
  const near = visited.filter((place) => away(place) < 14);
  return near.toSorted((a, b) => away(a) - away(b))[0];
}

useEventListener(canvas, 'click', (event) => {
  const place = placeAt(event);
  if (place && dragged < 6) emit('travel', place.id);
});
useEventListener(canvas, 'pointermove', (event) => {
  aim.value = placeAt(event);
  if (event.buttons !== 1) return;
  dragged += Math.abs(event.movementX) + Math.abs(event.movementY);
  const { x, z, zoom } = view.value;
  const step = metres(zoom);
  view.value = clampView({ x: x - event.movementX * step, z: z - event.movementY * step, zoom });
});
useEventListener(canvas, 'dblclick', (event) => zoomBy(2, event.clientX, event.clientY));
useEventListener(window, 'keydown', ({ key, metaKey, ctrlKey }) => {
  if (metaKey || ctrlKey) return;
  if (key === '+' || key === '=') zoomBy(1.4);
  if (key === '-') zoomBy(1 / 1.4);
});
</script>

<template>
  <main class="screen screen--map">
    <canvas
      ref="canvas"
      :width="size"
      :height="size"
      :class="{ zoomed: view.zoom > 1, aimed: aim }"
      aria-label="Map of the city"
      role="img"
    />
    <aside>
      <template v-if="destinations.length > 0">
        <h2>Where to?</h2>
        <button
          v-for="{ id, name } in destinations"
          :key="id"
          type="button"
          class="button--quiet"
          @click="$emit('travel', id)"
        >
          {{ name }}
        </button>
      </template>
      <template v-else>
        <h2>Your city</h2>
        <p>
          Green dots bloom already. White dots wait for a seed, and the large golden ones mark the
          five sites. Blue diamonds are light gardens with riddles, and the pale blocks are
          skyscrapers with a lift. The whale marks the port of the airships.
        </p>
        <p>Scroll or pinch to zoom, drag to move.</p>
        <p v-if="visited.length > 0" class="aim">
          {{ aim ? `Travel here: ${aim.name}` : 'Click a green dot to travel there.' }}
        </p>
      </template>
      <label class="way">
        <input v-model="settings.showWay" type="checkbox" />
        <span>
          Show my way: <i>on foot</i>, <i class="way--ride">by bicycle</i>,
          <i class="way--glide">in the air</i> and <i class="way--swim">in the water</i>
        </span>
      </label>
      <button type="button" autofocus @click="$emit('close')">Back to the city</button>
    </aside>
  </main>
</template>
