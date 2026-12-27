import { fwidth, mix, mx_noise_float, smoothstep, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';

type V3 = Node<'vec3'>;

/**
 * Colour of small bushes: light and dark leaves with a few blossoms. `scale` is the number of
 * leaves per metre. Far away the pattern fades to its average, so that it doesn't flicker.
 */
export function foliage(p: V3, scale: number, blossom: V3, amount = 0.5): V3 {
  const at = p.mul(scale);
  const far = smoothstep(0.25, 0.9, fwidth(at.x).max(fwidth(at.y)).max(fwidth(at.z)));
  const leaves = mx_noise_float(at.mul(vec3(1, 1.7, 1)));
  const clumps = mx_noise_float(at.mul(0.23));
  const light = mix(leaves.mul(1.3).add(0.5), 0.5, far).add(clumps.mul(0.45)).clamp(0, 1);
  const green = mix(vec3(0.022, 0.07, 0.014), vec3(0.2, 0.34, 0.06), light);
  const flowers = smoothstep(0.42, 0.5, mx_noise_float(at.mul(0.8).add(17)))
    .mul(smoothstep(0, 0.35, clumps.add(0.1)))
    .mul(far.oneMinus().mul(0.7).add(0.3))
    .mul(amount);
  return mix(green, blossom, flowers) as unknown as V3;
}
