import { float, mix, uv, vec3 } from 'three/tsl';
import {
  AdditiveBlending,
  CircleGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  type Node,
} from 'three/webgpu';

/** Metres that a lamp lights around its foot. */
const REACH = 7.5;

/**
 * Warm light on the ground below lamps. Real lights would cost something in every street of the
 * city, because all materials share them.
 */
export function createPools(
  places: readonly { x: number; y: number; z: number; size: number }[],
  dusk: Node<'float'>,
): InstancedMesh {
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    // Paving and lawn are not perfectly flat.
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const out = uv().sub(0.5).length().mul(2);
  // Light falls off with the square of the way from a lamp that hangs above the ground.
  const near = float(1).div(out.mul(out).mul(9).add(1)).sub(0.1).max(0);
  material.colorNode = mix(vec3(1, 0.5, 0.2), vec3(1, 0.66, 0.36), near)
    .mul(near)
    .mul(dusk)
    .mul(0.42);
  const mesh = new InstancedMesh(
    new CircleGeometry(REACH, 24).rotateX(-Math.PI / 2),
    material,
    places.length,
  );
  const matrix = new Matrix4();
  places.forEach(({ x, y, z, size }, i) => {
    mesh.setMatrixAt(i, matrix.makeScale(size, 1, size).setPosition(x, y + 0.035, z));
  });
  mesh.computeBoundingSphere();
  mesh.renderOrder = 5;
  mesh.name = 'light pools';
  return mesh;
}
