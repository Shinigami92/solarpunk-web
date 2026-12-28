/** Average height of one bed of rock on the steep banks, in metres. */
export const BED_HEIGHT = 1.45;
/** Each bed ends in a ledge. This share of its height, at its top, is the ledge. */
export const LEDGE_SHARE = 0.24;

/**
 * Number of the bed at a place on a steep bank. The fraction runs from 0 at the foot of the bed to
 * 1 at the back of its ledge. The shader of the terrain draws the same beds, see `rockBeds`, so
 * that plants stand on the ledges.
 */
export const bedAt = (x: number, y: number, z: number): number =>
  y / BED_HEIGHT +
  // Thick and thin beds take turns.
  0.26 * Math.sin(y * 1.55 + x * 0.043 - z * 0.037) +
  0.55 * Math.sin(x * 0.071 + 1.3 * Math.sin(z * 0.043)) +
  0.35 * Math.sin(z * 0.093 + x * 0.031) +
  0.1 * Math.sin(x * 0.61 + z * 0.47);
