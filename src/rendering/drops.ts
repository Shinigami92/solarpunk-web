import {
  attribute,
  cameraPosition,
  float,
  max,
  mix,
  sin,
  smoothstep,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  InstancedBufferAttribute,
  Mesh,
  NodeMaterial,
  NormalBlending,
  type Node,
} from 'three/webgpu';
import type { Drop } from '../gameplay/drops.ts';
import { facing, sprites } from './effects.ts';
import { windTime } from './wind.ts';

const NEVER = 1e9;
/** Seconds that a drop needs to fly to the player. */
const FLIGHT = 0.26;

/** Small golden drops of light. A taken one flies to the player. */
export class DropView {
  readonly mesh: Mesh;
  private readonly taken: InstancedBufferAttribute;
  private readonly time = uniform(0);

  constructor(drops: readonly Drop[], dusk: Node<'float'>) {
    const geometry = sprites(drops.length, 19);
    const places = new Float32Array(drops.length * 3);
    for (const { id, x, y, z } of drops) places.set([x, y, z], id * 3);
    geometry.setAttribute('place', new InstancedBufferAttribute(places, 3));
    this.taken = new InstancedBufferAttribute(new Float32Array(drops.length).fill(NEVER), 1);
    geometry.setAttribute('taken', this.taken);

    const place = attribute<'vec3'>('place', 'vec3');
    const seed = attribute<'vec4'>('seed', 'vec4');
    const flight = this.time
      .sub(attribute<'float'>('taken', 'float'))
      .div(FLIGHT)
      .clamp(0, 1)
      .toVar();
    const bob = sin(windTime.mul(1.7).add(place.x.add(place.z).mul(0.6))).mul(0.09);
    const goal = cameraPosition.sub(vec3(0, 0.55, 0));
    const centre = mix(place.add(vec3(0, bob, 0)), goal, flight.mul(flight));
    const distance = centre.sub(cameraPosition).length();
    const near = smoothstep(130, 95, distance).mul(smoothstep(1, 0.75, flight));
    const size = float(0.62).add(distance.mul(0.006)).mul(near);
    const material = new NodeMaterial();
    material.transparent = true;
    material.depthWrite = false;
    material.blending = NormalBlending;
    material.fog = false;
    material.vertexNode = facing(centre as unknown as Node<'vec3'>, size as Node<'float'>);

    const p = uv().sub(0.5).mul(2).toVar();
    const r = p.length().toVar();
    const core = smoothstep(0.36, 0.3, r);
    const twinkle = sin(windTime.mul(3).add(varying(seed.x).mul(40)))
      .mul(0.18)
      .add(1);
    const halo = float(1).sub(r).clamp(0, 1).pow(2.6).mul(0.55).mul(twinkle);
    // A small ball of glass: a bright rim, a dark heart and a point of light.
    const rim = smoothstep(0.1, 0.34, r);
    const shine = smoothstep(0.13, 0.03, p.sub(vec2(-0.11, 0.12)).length());
    const ball = mix(vec3(1, 0.5, 0.08), vec3(1.25, 0.86, 0.3), rim).add(shine.mul(1.6));
    const tint = mix(vec3(1, 0.66, 0.2), ball, core).mul(mix(float(1.25), float(1.9), dusk));
    material.fragmentNode = vec4(tint, max(core, halo).mul(varying(near)));

    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 24;
  }

  /** Lets a drop fly to the player, or hides it at once. */
  take(id: number, now = false): void {
    this.taken.setX(id, now ? -NEVER : this.time.value);
    if (!now) this.taken.addUpdateRange(id, 1);
    this.taken.needsUpdate = true;
  }

  /** All drops are back. */
  reset(): void {
    (this.taken.array as Float32Array).fill(NEVER);
    this.taken.clearUpdateRanges();
    this.taken.needsUpdate = true;
  }

  update(delta: number): void {
    this.time.value += delta;
  }
}
