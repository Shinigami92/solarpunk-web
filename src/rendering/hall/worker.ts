import { createMiniature } from '../../world/miniature.ts';
import { createPlan } from '../../world/plan/plan.ts';

/** Builds the model of the city next to the main thread. */
self.addEventListener('message', () => {
  const model = createMiniature(createPlan());
  const { city, land, lines } = model;
  const buffers = [...Object.values(city), ...Object.values(land), lines].map(
    (array) => array.buffer as ArrayBuffer,
  );
  self.postMessage(model, { transfer: buffers });
});
