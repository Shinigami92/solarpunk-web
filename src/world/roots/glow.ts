import { clamp, lerp } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import { CAVE_MUSHROOMS } from './cave.ts';
import { EMERGE, pillarLine, PILLARS, RIDE_LENGTH, rideAt, wallAt } from './layout.ts';
import { smoothLine } from './tubes.ts';

/** Cells of the volume with the soft light of the cavern, and its lowest and highest place. */
export const VOLUME = { nx: 52, ny: 22, nz: 52 } as const;
export const VOLUME_LOW: Vec3 = [-41, -2, -41];
export const VOLUME_HIGH: Vec3 = [41, 30, 41];

const GOLD: Vec3 = [1, 0.52, 0.17];
const BLUE: Vec3 = [0.12, 0.42, 1];

interface Source {
  at: Vec3;
  color: Vec3;
  power: number;
  /** Metres across which the light is spread out. */
  wide: number;
}

function sources(): Source[] {
  const list: Source[] = [];
  PILLARS.forEach((_, k) => {
    for (const at of smoothLine(pillarLine(k), 3))
      if (at[1] > 0) list.push({ at, color: GOLD, power: 5.6, wide: 1.9 });
  });
  for (let m = EMERGE; m < RIDE_LENGTH; m += 3)
    list.push({ at: rideAt(m), color: GOLD, power: 1.1, wide: 1 });
  // The finest roots on ceiling and walls shine blue all together.
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 30; i++) {
      const t = 0.08 + j * 0.105;
      const angle = ((i + (j % 2) / 2) / 30) * Math.PI * 2;
      const [x, y, z] = wallAt(angle, t);
      const warm = clamp((t - 0.55) * 1.6, 0, 0.75);
      const color = [0, 1, 2].map((q) => lerp(BLUE[q]!, GOLD[q]!, warm)) as unknown as Vec3;
      list.push({ at: [x * 0.94, y - 0.8, z * 0.94], color, power: 0.75, wide: 1.8 });
    }
  for (const { x, y, z, size, color } of CAVE_MUSHROOMS)
    list.push({
      at: [x * 0.99, y + size * 0.7, z * 0.99],
      color,
      power: size ** 1.5 * 0.62,
      wide: 0.5 + size * 0.3,
    });
  return list;
}

/** Soft light in a grid of places, as four channels: red, green, blue and nothing. */
export function gatherGlow(): Float32Array {
  const { nx, ny, nz } = VOLUME;
  const result = new Float32Array(nx * ny * nz * 4);
  const [x0, y0, z0] = VOLUME_LOW;
  const [x1, y1, z1] = VOLUME_HIGH;
  const place = (low: number, high: number, i: number, n: number): number =>
    low + ((high - low) * (i + 0.5)) / n;
  const cell = (value: number, low: number, high: number, n: number): number =>
    clamp(Math.floor(((value - low) / (high - low)) * n), 0, n - 1);
  for (const { at, color, power, wide } of sources()) {
    const [x, y, z] = at;
    const reach = Math.min(26, 5 + Math.sqrt(power) * 9);
    for (let k = cell(z - reach, z0, z1, nz); k <= cell(z + reach, z0, z1, nz); k++) {
      const dz = place(z0, z1, k, nz) - z;
      for (let j = cell(y - reach, y0, y1, ny); j <= cell(y + reach, y0, y1, ny); j++) {
        const dy = place(y0, y1, j, ny) - y;
        for (let i = cell(x - reach, x0, x1, nx); i <= cell(x + reach, x0, x1, nx); i++) {
          const dx = place(x0, x1, i, nx) - x;
          const d2 = dx * dx + dy * dy + dz * dz;
          const edge = 1 - (d2 / (reach * reach)) ** 2;
          if (edge <= 0) continue;
          const light = (power * edge * edge) / (d2 + wide * wide + 0.4);
          const n = (k * ny * nx + j * nx + i) * 4;
          for (let q = 0; q < 3; q++) result[n + q]! += color[q]! * light;
        }
      }
    }
  }
  return result;
}
