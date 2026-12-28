import { lerp, smoothstep } from '../random.ts';
import { TERRAIN_HALF, type StreetKind } from './layout.ts';
import { CELL, type Raster, SIDE } from './raster.ts';
import type { Street } from './streets.ts';

/** Steepest rise of each kind of street, in metres per metre. */
export const STEEPEST: Record<StreetKind, number> = {
  avenue: 0.08,
  promenade: 0.08,
  street: 0.11,
  lane: 0.12,
};
/** Steepest rise of a bridge, on the way up its arch. */
export const STEEPEST_BRIDGE = 0.1;
/** Streets closer than this meet at the same height. */
const MEET = 5;
const ROUNDS = 600;
/** Every correction goes too far on purpose, which settles much faster. */
const OVERSHOOT = 1.75;
/** Aims lower than the limit, because the rounds only come close to it. */
const AIM = 0.93;
/** Share of a gap that a ring gives way. It moves as a whole, so many streets pull at it. */
const GIVE = 0.12;

/** A street with the height of its surface at each point. */
export interface Rising extends Street {
  y: Float32Array;
}

/** Pairs of points where streets cross or join. */
function crossings(streets: readonly Rising[]): [a: number, i: number, b: number, j: number][] {
  const cells = new Map<string, [street: number, point: number][]>();
  const key = (x: number, z: number): string => `${x},${z}`;
  const pairs: [number, number, number, number][] = [];
  streets.forEach(({ line: { x, z } }, s) => {
    for (let i = 0; i < x.length; i++) {
      const cx = Math.floor(x[i]! / MEET);
      const cz = Math.floor(z[i]! / MEET);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          for (const [other, j] of cells.get(key(cx + dx, cz + dz)) ?? []) {
            if (other === s) continue;
            const { line } = streets[other]!;
            if (Math.hypot(line.x[j]! - x[i]!, line.z[j]! - z[i]!) < MEET) {
              pairs.push([s, i, other, j]);
            }
          }
        }
      }
    }
    for (let i = 0; i < x.length; i++) {
      const cell = key(Math.floor(x[i]! / MEET), Math.floor(z[i]! / MEET));
      const list = cells.get(cell);
      if (list) list.push([s, i]);
      else cells.set(cell, [[s, i]]);
    }
  });
  return pairs;
}

/**
 * Makes steep streets gentle by moving both ends of every steep piece half of the way towards each
 * other, again and again. Cuts and banks grow where the land is steeper than the street.
 */
export function limitSlopes(streets: readonly Rising[]): void {
  const pairs = crossings(streets);
  for (let round = 0; round < ROUNDS; round++) {
    let worst = 0;
    for (const [a, i, b, j] of pairs) {
      const first = streets[a]!;
      const second = streets[b]!;
      const gap = second.y[j]! - first.y[i]!;
      worst = Math.max(worst, Math.abs(gap) - 0.05);
      // A ring around a square has one level all around.
      if (first.closed && second.closed) {
        first.y.fill(first.y[0]! + gap * GIVE);
        second.y.fill(second.y[0]! - gap * GIVE);
      } else if (first.closed) {
        first.y.fill(first.y[0]! + gap * GIVE);
        second.y[j]! -= gap * (1 - GIVE);
      } else if (second.closed) {
        second.y.fill(second.y[0]! - gap * GIVE);
        first.y[i]! += gap * (1 - GIVE);
      } else {
        first.y[i]! += gap / 2;
        second.y[j]! -= gap / 2;
      }
    }
    for (const { kind, closed, y, line } of streets) {
      if (closed) continue;
      const limit = STEEPEST[kind] * AIM;
      const fix = (i: number): void => {
        const run = line.at[i]! - line.at[i - 1]!;
        const rise = y[i]! - y[i - 1]!;
        const extra = Math.abs(rise) - run * limit;
        if (extra <= 0) return;
        worst = Math.max(worst, extra);
        const move = Math.sign(rise) * extra * (OVERSHOOT / 2);
        y[i - 1]! += move;
        y[i]! -= move;
      };
      // Both directions in turn, so that no end of the street is preferred.
      if (round % 2 === 0) for (let i = 1; i < y.length; i++) fix(i);
      else for (let i = y.length - 1; i > 0; i--) fix(i);
    }
    if (worst < 0.01) return;
  }
}

/** Cells of the coarse grid that carries the change of the land. */
const COARSE = 10;
/** So far from a street the land still follows its change, in metres. */
const REACH = 65;

/**
 * Raises and lowers the land around streets that were changed, so that a street in a cut or on a
 * bank doesn't stand between steep walls. `before` holds the heights that the land would give them.
 */
export function followStreets(
  natural: Raster,
  streets: readonly Rising[],
  before: readonly Float32Array[],
): void {
  const side = Math.ceil((TERRAIN_HALF * 2) / COARSE) + 1;
  const sums = new Float32Array(side * side);
  const weights = new Float32Array(side * side);
  const strongest = new Float32Array(side * side);
  const reach = Math.ceil(REACH / COARSE);
  streets.forEach(({ line, y }, s) => {
    for (let i = 0; i < y.length; i++) {
      const change = y[i]! - before[s]![i]!;
      const px = (line.x[i]! + TERRAIN_HALF) / COARSE;
      const pz = (line.z[i]! + TERRAIN_HALF) / COARSE;
      for (let iz = Math.max(0, Math.ceil(pz) - reach); iz < Math.min(side, pz + reach); iz++) {
        for (let ix = Math.max(0, Math.ceil(px) - reach); ix < Math.min(side, px + reach); ix++) {
          const near = 1 - (Math.hypot(ix - px, iz - pz) * COARSE) / REACH;
          if (near <= 0) continue;
          const cell = iz * side + ix;
          const weight = near ** 4;
          sums[cell]! += change * weight;
          weights[cell]! += weight;
          strongest[cell] = Math.max(strongest[cell]!, near);
        }
      }
    }
  });
  const shift = sums.map((sum, i) =>
    weights[i]! > 0 ? (sum / weights[i]!) * smoothstep(0, 0.7, strongest[i]!) : 0,
  );
  for (let iz = 0; iz < SIDE; iz++) {
    const cz = Math.min(side - 1.001, (iz * CELL) / COARSE);
    const z = Math.floor(cz);
    for (let ix = 0; ix < SIDE; ix++) {
      const cx = Math.min(side - 1.001, (ix * CELL) / COARSE);
      const x = Math.floor(cx);
      const a = lerp(shift[z * side + x]!, shift[z * side + x + 1]!, cx - x);
      const b = lerp(shift[(z + 1) * side + x]!, shift[(z + 1) * side + x + 1]!, cx - x);
      natural.data[iz * SIDE + ix]! += lerp(a, b, cz - z);
    }
  }
}
