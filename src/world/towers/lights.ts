import type { Draft, Tint } from './draft.ts';

/**
 * Thin strips of light on the towers. Anything narrower than a pixel breaks into rows of dots while
 * the player flies, so strips get wider with every level of detail and glow less in return.
 */
const WIDTH = [0.15, 0.27, 0.55, 0.9] as const;
/** Share of its light that a strip of each level loses. */
const DIM = [0.25, 0.42, 0.5, 0.5] as const;

/** Takes the light and tells how wide a strip has to be, in metres. */
export function lightStrip(d: Draft, tint: Tint, seed: number): number {
  // Light has no use for wear, so the material reads it as a dimmer.
  d.use('lightline', tint, d.by(...DIM), seed);
  return d.by(...WIDTH);
}

/** The same for tubes with three sides. Gives their radius. */
export const lightTube = (d: Draft, tint: Tint, seed: number): number =>
  lightStrip(d, tint, seed) * 0.6;
