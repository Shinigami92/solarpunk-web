import { float, fract, positionWorld, uniformArray, vec3 } from 'three/tsl';
import { Color, type Node } from 'three/webgpu';
import { SURFACES, type SurfaceName } from '../world/surface.ts';
import type { SurfaceSampler } from './terrain.ts';

const COLORS: Partial<Record<SurfaceName, number>> = {
  grass: 0x5d7a36,
  planter: 0x55733a,
  earth: 0x6d5640,
  rock: 0x8a8272,
  paving: 0xc9bda6,
  cobble: 0xa39a8a,
  limestone: 0xd9cdb4,
  plaster: 0xe4d6bd,
  timber: 0xa8713f,
  ceramic: 0xeeebe2,
  curtain: 0x7f9aa0,
};

/** Plain colours per surface, used until the generated textures are ready. */
export function createFlatSurfaces(): SurfaceSampler {
  const colors = uniformArray(SURFACES.map((name) => new Color(COLORS[name] ?? 0xb8a88c)));
  return {
    sample: (layer) => ({
      albedo: colors.element(layer.toInt()) as unknown as Node<'vec3'>,
      normal: vec3(0, 0, 1),
      roughness: float(0.85),
      occlusion: float(1),
      height: fract(positionWorld.x.mul(0)),
    }),
  };
}
