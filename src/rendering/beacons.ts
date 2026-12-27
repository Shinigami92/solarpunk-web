import {
  attribute,
  cameraPosition,
  cross,
  float,
  fract,
  normalize,
  positionGeometry,
  positionWorld,
  smoothstep,
  uniform,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  type Node,
} from 'three/webgpu';
import { lightMaterial } from './effects.ts';
import { windTime } from './wind.ts';

const HEIGHT = 38;

/** Soft pillars of light above sleeping stone flowers. They call while the player has a seed. */
export class Beacons {
  readonly mesh: Mesh;
  private readonly places: InstancedBufferAttribute;
  private readonly call = uniform(0);

  constructor(spots: readonly { x: number; y: number; z: number }[]) {
    const plane = new PlaneGeometry(1, 1, 1, 8);
    const geometry = new InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('uv', plane.getAttribute('uv'));
    geometry.instanceCount = spots.length;
    this.places = new InstancedBufferAttribute(new Float32Array(spots.length * 4), 4);
    spots.forEach(({ x, y, z }, i) => this.places.setXYZW(i, x, y, z, 1));
    geometry.setAttribute('place', this.places);

    const place = attribute<'vec4'>('place', 'vec4');
    const foot = place.xyz;
    const away = cameraPosition.sub(foot);
    const side = normalize(cross(vec3(0, 1, 0), vec3(away.x, 0, away.z)));
    // From far away the pillar gets wider, so that it doesn't break up into dots.
    const width = away.length().div(110).clamp(1, 4.5).mul(1.1);
    const material = lightMaterial();
    // Light that only adds up would vanish in front of the bright sky.
    material.blending = NormalBlending;
    const t = positionGeometry.y.add(0.5);
    material.positionNode = foot
      .add(side.mul(positionGeometry.x.mul(width)))
      .add(vec3(0, t.mul(HEIGHT).add(1.1), 0)) as unknown as Node<'vec3'>;
    const distance = positionWorld.sub(cameraPosition).length();
    const up = uv().y;
    const across = smoothstep(0.5, 0, uv().x.sub(0.5).abs()).pow(1.6);
    // Bright parts rise slowly, which leads the eye down to the flower.
    const pulse = fract(up.mul(1.6).sub(windTime.mul(0.16)).add(varying(place.x)));
    const flow = smoothstep(0, 0.6, pulse).mul(smoothstep(1, 0.7, pulse));
    const alpha = across
      .mul(float(1).sub(up).pow(1.3))
      .mul(flow.mul(0.45).add(0.4))
      .mul(varying(place.w))
      .mul(this.call)
      .mul(smoothstep(4, 14, distance))
      .mul(smoothstep(640, 420, distance));
    material.fragmentNode = vec4(vec3(0.3, 1.75, 1.05), alpha.mul(0.9));
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'beacons';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
    this.mesh.visible = false;
  }

  /** A flower that blooms doesn't call any more. */
  set(index: number, sleeping: boolean): void {
    this.places.setW(index, sleeping ? 1 : 0);
    this.places.needsUpdate = true;
  }

  update(delta: number, calling: boolean): void {
    const { value } = this.call;
    this.call.value = value + ((calling ? 1 : 0) - value) * (1 - Math.exp(-1.6 * delta));
    this.mesh.visible = this.call.value > 0.01;
  }
}
