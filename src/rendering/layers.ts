/**
 * Things that the far shadow cascade leaves out: details around the player, people and vehicles.
 * That cascade shows only shadows that are more than 90 m away, with 40 cm per pixel.
 */
export const NEAR_LAYER = 6;
/** Simple shapes that only the far shadow cascade draws, in place of the detailed ones. */
export const COARSE_SHADOW_LAYER = 7;
