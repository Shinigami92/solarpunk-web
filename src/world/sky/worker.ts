import { bakeHeaps, planHeaps } from './heaps.ts';

/** The direction of the sun, then its height in the afternoon and in the evening. */
export type HeapRequest = readonly [azimuth: number, day: number, dusk: number];

addEventListener('message', ({ data }: MessageEvent<HeapRequest>) => {
  const [azimuth, day, dusk] = data;
  const pixels = bakeHeaps(planHeaps(azimuth), azimuth, [day, dusk]);
  postMessage(pixels, { transfer: [pixels.buffer] });
});
