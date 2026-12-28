<script setup lang="ts">
defineProps<{ name: string }>();

/** Line icons on a grid of 24. Drawn here, because the game loads nothing from elsewhere. */
const PATHS: Record<string, string> = {
  seed: 'M12 3c4.6 4.2 6 8 6 11a6 6 0 0 1-12 0c0-3 1.4-6.8 6-11Zm0 6v9',
  heart:
    'M12 20c-1-5-7-5.5-7-10.5C5 6.5 7 5 9 5c1.5 0 2.5.9 3 2 .5-1.1 1.5-2 3-2 2 0 4 1.5 4 4.5C19 14.5 13 15 12 20Z',
  solar:
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2',
  wind: 'M12 12V21m0-9c-1-3-.5-6.5 1.5-9 1.5 3 1 6.5-1.5 9Zm0 0c3-1 6.5 0 8.5 2.5-3 1-6.5.5-8.5-2.5Zm0 0c-2.2 2.2-5.7 3-8.5 2C5 12 8.5 11 12 12Z',
  garden:
    'M12 21V10m0 4c-4 0-6.5-2-7-6 4 0 6.5 2 7 6Zm0-3c0-4.5 2.5-7 7-7.5 0 4.5-2.5 7-7 7.5ZM7 21h10',
  water:
    'M3 8c2 0 2 1.5 4.5 1.5S10 8 12 8s2 1.5 4.5 1.5S19 8 21 8M3 13c2 0 2 1.5 4.5 1.5S10 13 12 13s2 1.5 4.5 1.5S19 13 21 13M3 18c2 0 2 1.5 4.5 1.5S10 18 12 18s2 1.5 4.5 1.5S19 18 21 18',
  tram: 'M7 5h10a2 2 0 0 1 2 2v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V7a2 2 0 0 1 2-2Zm-2 6h14M9 2h6M12 2v3M8 18l-2 3m10-3 2 3M8.5 14.5h.01m6.99 0h.01',
  lift: 'M7 21V4h10v17M4 21h16M9.5 11 12 8.5l2.5 2.5M9.5 14 12 16.5l2.5-2.5',
  goal: 'M12 3l8 9-8 9-8-9Zm0 5.5 3.2 3.5L12 15.5 8.8 12Z',
  riddle: 'M12 2.5 18 9l-6 12.5L6 9Zm-6 6.5h12M12 2.5 9.5 9 12 21.5 14.5 9Z',
  ring: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0-3v3m0 16v3M1 12h3m16 0h3',
};
</script>

<template>
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="PATHS[name]" /></svg>
</template>
