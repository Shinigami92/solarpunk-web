import { RECIPES, renderRecipe } from './bank.ts';

/** Calculates all sounds away from the main thread, so that the game keeps its frame rate. */
self.addEventListener('message', ({ data }: MessageEvent<number>) => {
  RECIPES.forEach((recipe, index) => {
    for (let variant = 0; variant < recipe.variants; variant++) {
      const channels = renderRecipe(recipe, variant, data);
      const buffers = channels.map((channel) => channel.buffer);
      self.postMessage({ index, variant, channels }, { transfer: buffers });
    }
  });
  self.postMessage(null);
});
