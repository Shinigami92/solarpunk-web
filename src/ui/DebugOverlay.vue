<script setup lang="ts">
import type { FrameStats } from '../core/bridge.ts';

defineProps<{ stats: FrameStats }>();
</script>

<template>
  <dl class="debug">
    <dt>FPS</dt>
    <dd>{{ stats.fps.toFixed(0) }}</dd>
    <dt>Worst frame</dt>
    <dd>{{ stats.worstFrame.toFixed(1) }} ms</dd>
    <dt>GPU</dt>
    <dd>{{ stats.gpuTime === null ? 'n/a' : `${stats.gpuTime.toFixed(2)} ms` }}</dd>
    <dt>Draw calls</dt>
    <dd>{{ stats.drawCalls }}</dd>
    <dt>Triangles</dt>
    <dd>{{ stats.triangles.toLocaleString('en') }}</dd>
    <dt>Chunks</dt>
    <dd>{{ stats.chunks.join(' / ') }}</dd>
    <dt>GPU memory</dt>
    <dd>{{ stats.memory.toFixed(0) }} MB</dd>
    <dt>Movement</dt>
    <dd>{{ stats.mode }}, {{ stats.speed.toFixed(1) }} m/s</dd>
    <dt>Position</dt>
    <dd>{{ stats.position.map((value) => value.toFixed(1)).join(', ') }}</dd>
  </dl>
</template>
