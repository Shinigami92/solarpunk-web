import type { Lot } from '../world/plan/buildings.ts';

/** A small wooden deck that closes the gap between two roofs. */
export interface RoofDeck {
  /** Middle of the deck, and its direction from the lower to the higher roof. */
  x: number;
  z: number;
  angle: number;
  length: number;
  width: number;
  top: number;
  /** Height of the lower roof, on which it stands. */
  base: number;
}

const WIDTH = 2.8;
/** The deck is a step that nobody has to jump on. */
const STEP = 0.42;
/** How far it stands on the lower roof. */
const ASHORE = 1.35;

/** Part of the way from `a` to `b` where a line leaves the walls of a house. */
function leaves(lot: Lot, a: Lot, b: Lot): number {
  const c = Math.cos(lot.facing);
  const s = Math.sin(lot.facing);
  const inside = (t: number): boolean => {
    const x = a.x + (b.x - a.x) * t - lot.x;
    const z = a.z + (b.z - a.z) * t - lot.z;
    return Math.abs(x * c + z * s) < lot.depth / 2 && Math.abs(z * c - x * s) < lot.width / 2;
  };
  let [low, high] = [0, 1];
  const home = inside(0);
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (inside(middle) === home) low = middle;
    else high = middle;
  }
  return low;
}

/**
 * Between two houses there is a slit that is wide enough to fall into, and too narrow to get out of
 * again. On the way of the great vine, everybody runs straight at the next bud and over that slit.
 */
export function roofDecks(lots: readonly Lot[], roof: (lot: Lot) => number): RoofDeck[] {
  return lots.slice(1).map((next, i) => {
    const [low, high] = roof(lots[i]!) < roof(next) ? [lots[i]!, next] : [next, lots[i]!];
    const far = Math.hypot(high.x - low.x, high.z - low.z);
    const from = leaves(low, low, high) * far - ASHORE;
    const to = leaves(high, low, high) * far + 0.1;
    const [dx, dz] = [(high.x - low.x) / far, (high.z - low.z) / far];
    const middle = (from + to) / 2;
    return {
      x: low.x + dx * middle,
      z: low.z + dz * middle,
      angle: Math.atan2(dz, dx),
      length: to - from,
      width: WIDTH,
      top: roof(low) + STEP,
      base: roof(low),
    };
  });
}
