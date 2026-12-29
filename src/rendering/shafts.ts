import {
  Fn,
  If,
  Loop,
  exp,
  float,
  mix,
  fract,
  getViewPosition,
  int,
  interleavedGradientNoise,
  max,
  min,
  normalize,
  screenCoordinate,
  select,
  step,
  texture,
  uniform,
  uv,
  vec3,
  vec4,
  smoothstep,
} from 'three/tsl';
import type { DepthTexture, Node, PerspectiveCamera } from 'three/webgpu';
import type { Atmosphere } from './atmosphere.ts';
import { rainCover } from './cloud-shade.ts';

const REACH = 170;

/** Sunlight in hazy air, marched through both shadow cascades of the sun. */
export function lightShafts(
  depth: { sample(uv: Node<'vec2'>): Node<'vec4'> },
  camera: PerspectiveCamera,
  atmosphere: Atmosphere,
  steps: number,
): Node<'vec4'> {
  const projectionInverse = uniform(camera.projectionMatrixInverse);
  const world = uniform(camera.matrixWorld);
  const frame = uniform(0).onFrameUpdate(({ frameId }) => frameId % 64);
  const { sun } = atmosphere;
  const matrices = [0, 1].map((i) =>
    uniform(sun.shadow.getMatrix(i)).onRenderUpdate(() => sun.shadow.getMatrix(i)),
  );
  const strength = uniform(1);

  return Fn(() => {
    // The shadow map exists only after the first shadow pass, so it is looked up while building.
    const map = sun.shadow.map?.depthTexture as DepthTexture | undefined;
    if (!map) return vec4(0);
    const view = getViewPosition(uv(), depth.sample(uv()).r, projectionInverse).toVar();
    // This pass has a camera of its own, so the eye comes from the matrix of the real one.
    const eye = world.mul(vec4(0, 0, 0, 1)).xyz.toVar();
    const end = world.mul(vec4(view, 1)).xyz.toVar();
    const ray = end.sub(eye).toVar();
    const reach = min(ray.length(), REACH).toVar();
    const direction = normalize(ray).toVar();
    const noise = fract(
      interleavedGradientNoise(screenCoordinate.xy).add(frame.mul(0.618034)),
    ).toVar();
    const lit = float(0).toVar();
    const all = float(0).toVar();
    // Shower clouds hide the sun. A march through its shadows would find almost nothing.
    const count = select(rainCover.lessThan(0.97), int(steps), int(0));
    Loop({ start: 0, end: count, type: 'int', condition: '<' }, ({ i }) => {
      const t = float(i).add(noise).div(steps).toVar();
      // More samples close to the camera, where shafts have the most detail.
      const distance = t.mul(t).mul(reach).toVar();
      const width = t.mul(2).mul(reach).div(steps);
      const place = eye.add(direction.mul(distance)).toVar();
      const visible = float(1).toVar();
      const inside = (coord: Node<'vec3'>, from: number): Node<'bool'> =>
        coord.x
          .greaterThan(from + 0.002)
          .and(coord.x.lessThan(from + 0.498))
          .and(coord.y.greaterThan(0.002))
          .and(coord.y.lessThan(0.998))
          .and(coord.z.greaterThan(0))
          .and(coord.z.lessThan(1));
      const project = (matrix: (typeof matrices)[number]): Node<'vec3'> => {
        const p = matrix.mul(vec4(place, 1));
        return vec3(p.x, p.y.oneMinus(), p.z);
      };
      const near = project(matrices[0]!).toVar();
      const far = project(matrices[1]!).toVar();
      const compare = (coord: Node<'vec3'>): Node<'float'> =>
        (texture(map, coord.xy) as unknown as { compare(z: Node<'float'>): Node<'float'> })
          .compare(coord.z)
          .toVar();
      If(inside(near, 0), () => {
        visible.assign(compare(near));
      }).ElseIf(inside(far, 0.5), () => {
        visible.assign(compare(far));
      });
      const density = exp(max(place.y, 0).div(-55)).mul(step(-0.5, place.y));
      lit.addAssign(visible.mul(density).mul(width));
      all.addAssign(density.mul(width));
    });
    // Without any shade there are no shafts, only a veil that takes the colours away.
    const open = smoothstep(0.55, 1, lit.div(max(all, 0.001)));
    const glow = atmosphere.sunGlow(direction).add(0.02);
    return vec4(
      atmosphere.sunColor
        .mul(lit)
        .mul(mix(float(1), 0.24, open))
        .mul(glow)
        .mul(strength)
        .mul(mix(float(0.0016), float(0.0009), atmosphere.dusk)),
      1,
    );
  })();
}
