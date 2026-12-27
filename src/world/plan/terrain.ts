import { clamp, fbm2, lerp, smoothstep } from '../random.ts';
import { HALF } from './layout.ts';

const SEED = 7301;

const hill = (x: number, z: number, cx: number, cz: number, radius: number): number =>
  Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (radius * radius));

/** Height of the land before rivers and streets are cut into it. */
export function naturalHeight(x: number, z: number): number {
  const canals = hill(x, z, -470, 280, 330);
  const south = smoothstep(420, 860, z);
  let h =
    9 +
    66 * hill(x, z, 560, -760, 470) +
    50 * hill(x, z, -560, -820, 400) +
    9 * hill(x, z, 20, -40, 230) +
    6 * hill(x, z, 520, 330, 300);
  const rough = clamp((h - 8) / 40, 0.12, 1);
  h += fbm2(x / 260, z / 260, SEED, 4) * (6 + 16 * rough);
  // The canal quarter lies low, so that one sees its water from the street.
  h = lerp(h, 1.9 + fbm2(x / 90, z / 90, SEED + 9, 2) * 0.35, clamp(canals * 1.5, 0, 1));
  h = lerp(h, 1.7 + fbm2(x / 70, z / 70, SEED + 17, 3) * 1.8, south * 0.92);

  // Wooded hills close the horizon in the north, east and west. The south opens to a lake.
  const outside = Math.max(Math.abs(x), -z) - (HALF - 60);
  if (outside > 0) {
    const ridge = 46 + 60 * (0.5 + fbm2(x / 210, z / 210, SEED + 31, 4));
    // The river comes through a wide valley in the west, otherwise it would cut a gorge.
    const valley = x < 0 ? smoothstep(20, 90, outside) * Math.exp(-(((z + 285) / 190) ** 2)) : 0;
    h += smoothstep(0, 280, outside) * ridge * (1 - smoothstep(700, 1100, z) * 0.8) * (1 - valley);
  }
  h = Math.max(h, 1.1);
  return lerp(h, -5, smoothstep(HALF - 40, HALF + 60, z + fbm2(x / 120, 3, SEED + 47, 2) * 60));
}
