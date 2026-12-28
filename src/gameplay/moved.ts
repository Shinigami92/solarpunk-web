/**
 * Seeds and stone flowers of the first public city, as pairs of x and z. Its saves knew them only
 * by their numbers, and the streets have moved since then.
 */
export const FIRST_CITY = {
  seeds: [
    -132, 281, 9, -162, -135, -1, -228, -106, -216, -264, -286, 28, -26, -267, 147, 144, -71, 198,
    -327, -156, 51, -21, -603, 127, -698, -97, -492, 389, -817, -44, -890, 172, -534, 44, -388, 264,
    -716, 351, -795, 447, -714, 519, -597, 294, 726, -487, 366, -522, 690, -361, 140, -304, 293,
    -170, 144, -285, 46, -345, 615, -191, 403, -599, 177, -678, 501, -849, 896, 766, 632, 499, 629,
    863, 415, 18, 269, 316, 328, -56, 489, 274, 454, 915, 574, 764, 735, 438, 51, 393, -542, -499,
    -637, -200, -800, -184, -419, -726, -420, -511, -125, -366, -491, -887, -634, -337, -264, -390,
    -552, -714, -516, -201, -479, 848, -498, 665, -197, 676, 325, 805, 165, 785, -787, 735, -84,
    562, -167, 445, -300, 537, -714, 906, -840, 609,
  ],
  hearts: [
    -263, -88, -108, -14, -139, 269, 204, 62, 189, -106, 295, -49, -75, 168, -233, 25, 38, -309,
    -84, -341, -705, 36, -888, -82, -814, 538, -527, 303, -493, -125, -581, 170, -738, 320, -469,
    398, -518, 19, -439, 140, 316, -841, 468, -826, 128, -301, 703, -444, 609, -208, 554, -525, 776,
    -167, 331, -229, 365, -508, 105, -650, 418, 44, 806, 143, 298, 700, 789, 880, 878, 408, 690,
    644, 494, 530, 284, 410, 173, 180, 672, 115, -658, -158, -421, -788, -822, -194, -698, -280,
    -402, -536, -306, -383, -536, -493, -620, -379, -517, -882, -447, -658, -143, 503, 43, 491, 113,
    678, -473, 632, 263, 896, -741, 869, -255, 631, -42, 651, 115, 834, -371, 509,
  ],
} as const;

interface Point {
  readonly x: number;
  readonly z: number;
}

/**
 * Finds the places of a save in the city of today. Every old place gets the nearest new one that is
 * still free, so that nobody loses a seed or a flower. Returns the numbers of the new places.
 */
export function follow(old: readonly Point[], places: readonly Point[]): number[] {
  const pairs = old.flatMap((a, from) =>
    places.map((b, to) => ({ from, to, away: Math.hypot(a.x - b.x, a.z - b.z) })),
  );
  const found = new Map<number, number>();
  const taken = new Set<number>();
  for (const { from, to } of pairs.toSorted((a, b) => a.away - b.away)) {
    if (found.has(from) || taken.has(to)) continue;
    found.set(from, to);
    taken.add(to);
  }
  return old.flatMap((_, i) => found.get(i) ?? []);
}

/** Reads pairs of x and z. Anything else gives an empty list. */
export function pointsOf(value: unknown): Point[] {
  if (!Array.isArray(value) || value.length % 2 !== 0 || value.length > 1000) return [];
  if (!value.every((n) => Number.isFinite(n))) return [];
  return Array.from({ length: value.length / 2 }, (_, i) => ({
    x: value[i * 2] as number,
    z: value[i * 2 + 1] as number,
  }));
}
