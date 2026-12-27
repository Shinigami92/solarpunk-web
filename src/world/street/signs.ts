import { DISTRICTS, SITES } from '../plan/layout.ts';

/** One arm of a signpost. */
export interface Arm {
  name: string;
  /** Metres as the crow flies. */
  distance: number;
  /** The tip points along (cos angle, sin angle) in the xz plane. */
  angle: number;
  /** Height of the middle above the foot of the post. */
  height: number;
}

/** Outline of an arm: from its back end to the tip, and half of its height and thickness. */
export const ARM = { back: -0.16, neck: 1.22, tip: 1.36, half: 0.112, thick: 0.085, side: 0.02 };

const PLACES = [...SITES, ...DISTRICTS].map(({ name, x, z }) => ({ name, x, z }));

/** The nearest places in different directions, so that the arms spread around the post. */
export function armsOf(x: number, z: number): Arm[] {
  const arms: Arm[] = [];
  const near = PLACES.map((place) => ({
    name: place.name,
    distance: Math.hypot(place.x - x, place.z - z),
    angle: Math.atan2(place.z - z, place.x - x),
  })).toSorted((a, b) => a.distance - b.distance);
  for (const place of near) {
    if (arms.length === 3) break;
    // Whoever stands there needs no sign.
    if (place.distance < 45) continue;
    if (arms.some(({ angle }) => Math.cos(angle - place.angle) > 0.75)) continue;
    arms.push({ ...place, height: 2.74 - arms.length * 0.25 });
  }
  return arms;
}

/** "350 m" or "1.2 km". Rounded, so that a few labels are enough for the whole city. */
export function distanceLabel(metres: number): string {
  if (metres > 975) return `${(Math.max(1000, metres) / 1000).toFixed(1)} km`;
  const step = metres < 300 ? 50 : 100;
  return `${Math.max(50, Math.min(900, Math.round(metres / step) * step))} m`;
}
