import { createHallData, type HallData } from '../../world/cistern/data.ts';

/** Builds the cistern next to the main thread, while the player is still above the ground. */
self.addEventListener('message', () => {
  const data: HallData = createHallData();
  const buffers = new Set<ArrayBufferLike>([
    data.sight.buffer,
    data.asleep.buffer,
    data.awake.buffer,
  ]);
  for (const mesh of Object.values(data.parts))
    for (const array of Object.values(mesh))
      if (ArrayBuffer.isView(array)) buffers.add(array.buffer);
  self.postMessage(data, { transfer: [...buffers] as ArrayBuffer[] });
});
