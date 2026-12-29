import { smoothstep } from '../random.ts';
import type { Vec3 } from '../surface.ts';

const TAU = Math.PI * 2;
/** Height of the flower of the Solar Lily, where its lines of light end. */
export const SIGN_TOP = 264;

/** Places of the lines of light on the back of the lily's strands, as `landmark.ts` builds them. */
export function lilyLine(k: number, y: number): Vec3 {
  let r = 7.6 + 6 * Math.exp(-Math.max(0, y) / 26) - 1.3 * smoothstep(60, 240, y);
  for (const ring of [62, 116, 168, 217]) r += 2.6 * Math.exp(-(((y - ring - 5.5) / 10) ** 2));
  r += 3.4 * smoothstep(228, 262, y) + 0.67 + 0.4 * Math.exp(-y / 40);
  const a = (k / 3) * TAU + (y / SIGN_TOP) * 1.35 * TAU;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
}
