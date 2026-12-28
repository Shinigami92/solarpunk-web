import type { Vec3 } from '../surface.ts';
import { clamp } from '../random.ts';
import { CLUSTERS } from './growth.ts';
import { LAMPS } from './hall.ts';
import {
  BED,
  COLUMN,
  COLUMNS,
  CROWN,
  DOME,
  HALF,
  ISLES,
  LIFT,
  STONE_SPOTS,
  TOP,
  WELLS,
  type Round,
} from './layout.ts';
import { STONES } from './stones.ts';

/**
 * Light of the hall that can be calculated in advance, because nothing in it moves: which places
 * see which of the large lights, and the soft light of everything small.
 */

/** Height of one ring of light in a singing stone. */
export const RING = 0.3;
export const STONE_BASE = TOP + 0.5;

/** The large lights: the golden bud, the six stones, and the lantern of the lift. */
export const LIGHTS: readonly { x: number; y: number; z: number; size: number }[] = [
  { x: 0, y: TOP + 1.7, z: 0, size: 0.5 },
  ...STONES.map(({ rings }, i) => ({
    x: STONE_SPOTS[i]!.x,
    z: STONE_SPOTS[i]!.z,
    y: STONE_BASE + rings * RING * 0.6 + 0.2,
    size: 0.3,
  })),
  { x: LIFT.x, y: 2.7, z: LIFT.z, size: 0.35 },
];

export const SIGHT_SIZE = 384;
const BINS = 2048;
/** Places on the disc of a light. More of them make softer edges. */
const SAMPLES = 9;

const BLOCKERS: readonly Round[] = [
  ...COLUMNS.map(({ x, z }) => ({ x, z, r: COLUMN.radius + 0.03 })),
  ...ISLES.map(({ x, z }) => ({ x, z, r: 0.36 })),
];

/**
 * Seen from above: how much of each large light reaches a place, from 0 to 255. Columns reach from
 * the floor to the vault, so the height makes no difference. Eight values for each place.
 */
export function measureSight(): Uint8Array {
  const n = SIGHT_SIZE;
  const result = new Uint8Array(n * n * 8);
  const sum = new Float32Array(n * n);
  const far = new Float32Array(BINS);
  const who = new Int16Array(BINS);
  const inside = new Int16Array(n * n).fill(-1);
  const place = (i: number): number => ((i + 0.5) / n - 0.5) * 2 * HALF;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      inside[j * n + i] = BLOCKERS.findIndex(
        ({ x, z, r }) => Math.hypot(place(i) - x, place(j) - z) < r + 0.1,
      );
  LIGHTS.forEach((light, l) => {
    sum.fill(0);
    for (let s = 0; s < SAMPLES; s++) {
      const a = s * 2.39996;
      const d = light.size * Math.sqrt((s + 0.5) / SAMPLES);
      const lx = light.x + Math.cos(a) * d;
      const lz = light.z + Math.sin(a) * d;
      far.fill(Infinity);
      who.fill(-1);
      BLOCKERS.forEach(({ x, z, r }, b) => {
        const distance = Math.hypot(x - lx, z - lz);
        if (distance < r + 0.05) return;
        const angle = Math.atan2(z - lz, x - lx);
        const half = Math.asin(r / distance);
        const first = Math.ceil(((angle - half) / (Math.PI * 2)) * BINS);
        const last = Math.floor(((angle + half) / (Math.PI * 2)) * BINS);
        for (let k = first; k <= last; k++) {
          const bin = ((k % BINS) + BINS) % BINS;
          if (distance >= far[bin]!) continue;
          far[bin] = distance;
          who[bin] = b;
        }
      });
      for (let j = 0; j < n; j++) {
        const dz = place(j) - lz;
        for (let i = 0; i < n; i++) {
          const dx = place(i) - lx;
          const bin = Math.round((Math.atan2(dz, dx) / (Math.PI * 2)) * BINS + BINS) % BINS;
          const at = j * n + i;
          const free = Math.sqrt(dx * dx + dz * dz) < far[bin]! || who[bin] === inside[at];
          if (free) sum[at]!++;
        }
      }
    }
    for (let i = 0; i < sum.length; i++) result[i * 8 + l] = Math.round((sum[i]! / SAMPLES) * 255);
  });
  return result;
}

/** Cells of the volume with the soft light: across, up, across. */
export const VOLUME = { nx: 48, ny: 14, nz: 48 } as const;
/** Lowest and highest place in it. */
export const VOLUME_LOW: Vec3 = [-HALF - 1, BED - 0.4, -HALF - 1];
export const VOLUME_HIGH: Vec3 = [HALF + 1, CROWN + 6.4, HALF + 1];

interface Source {
  x: number;
  y: number;
  z: number;
  color: Vec3;
  power: number;
  /** Metres across which the light is spread out. */
  wide: number;
}

/**
 * Soft light in a grid of places, as four half-filled channels: red, green, blue and nothing.
 * `asleep` is the light before the riddle is solved, and `awake` is what comes on top.
 */
export function gatherLight(kind: 'asleep' | 'awake'): Float32Array {
  const { nx, ny, nz } = VOLUME;
  const result = new Float32Array(nx * ny * nz * 4);
  const sources: Source[] = CLUSTERS.map(({ x, y, z, color, power }) => ({
    x,
    y: y + 0.15,
    z,
    color,
    power: power * (kind === 'asleep' ? 0.5 : 0.75),
    wide: 0.55,
  }));
  if (kind === 'awake')
    for (const { x, y, z } of LAMPS)
      sources.push({ x, y, z, color: [1, 0.55, 0.2], power: 7, wide: 0.5 });
  else {
    // Daylight falls through the wells, and the water and the paving below throw it back.
    for (const { x, z, r, top } of WELLS) {
      sources.push(
        { x, y: 0.2, z, color: [0.36, 0.72, 0.78], power: r * 2.1, wide: r },
        { x, y: top - 0.8, z, color: [0.42, 0.7, 0.85], power: r * 2.6, wide: r },
      );
    }
    // Glow-worms make the dome as bright as a clear night.
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const r = DOME.half * 0.6;
      sources.push({
        x: Math.cos(a) * r,
        y: 14,
        z: Math.sin(a) * r,
        color: [0.12, 0.42, 0.9],
        power: 1.4,
        wide: 2,
      });
    }
  }
  const [x0, y0, z0] = VOLUME_LOW;
  const [x1, y1, z1] = VOLUME_HIGH;
  const at = (low: number, high: number, i: number, n: number): number =>
    low + ((high - low) * (i + 0.5)) / n;
  for (const { x, y, z, color, power, wide } of sources) {
    // Beyond this distance nobody sees the light any more.
    const reach = Math.min(24, Math.sqrt(power) * 9);
    const cell = (value: number, low: number, high: number, n: number): number =>
      clamp(Math.floor(((value - low) / (high - low)) * n), 0, n - 1);
    for (let k = cell(z - reach, z0, z1, nz); k <= cell(z + reach, z0, z1, nz); k++) {
      const dz = at(z0, z1, k, nz) - z;
      for (let j = 0; j < ny; j++) {
        const dy = at(y0, y1, j, ny) - y;
        for (let i = cell(x - reach, x0, x1, nx); i <= cell(x + reach, x0, x1, nx); i++) {
          const dx = at(x0, x1, i, nx) - x;
          const d2 = dx * dx + dy * dy + dz * dz;
          const edge = 1 - (d2 / (reach * reach)) ** 2;
          if (edge <= 0) continue;
          const light = (power * edge * edge) / (d2 + wide * wide + 0.35);
          const cellAt = (k * ny * nx + j * nx + i) * 4;
          result[cellAt]! += color[0] * light;
          result[cellAt + 1]! += color[1] * light;
          result[cellAt + 2]! += color[2] * light;
        }
      }
    }
  }
  return result;
}
