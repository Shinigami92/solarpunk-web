import {
  attribute,
  cameraPosition,
  float,
  fract,
  mix,
  sin,
  smoothstep,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NodeMaterial,
  PlaneGeometry,
  type Node,
} from 'three/webgpu';
import type { Lot } from '../world/plan/buildings.ts';
import { Random } from '../world/random.ts';
import { roomSteam } from '../world/rooms/index.ts';
import { facing } from './effects.ts';
import { windTime } from './wind.ts';

/** Nobody sees steam from farther away than this. */
const REACH = 30;

/** Steam over the baths, the pots and the coffee machines of all open houses, in one draw call. */
export class Steam {
  readonly mesh: Mesh;
  private readonly spots: readonly { x: number; z: number }[];

  constructor(lots: readonly Lot[], dusk: Node<'float'>) {
    const spots = lots.filter(({ room }) => room).flatMap(roomSteam);
    this.spots = spots;
    const rng = new Random(0x57ea);
    const places: number[] = [];
    const shapes: number[] = [];
    for (const { x, y, z, over, wide, tall } of spots) {
      const count = Math.round(6 + Math.min(over, 2) * 7);
      for (let i = 0; i < count; i++) {
        const angle = rng.range(0, Math.PI * 2);
        const away = Math.sqrt(rng.next()) * over;
        places.push(x + Math.cos(angle) * away, y, z + Math.sin(angle) * away, wide);
        shapes.push(tall * rng.range(0.7, 1.1), (i + rng.next() * 0.6) / count, rng.next(), over);
      }
    }
    const plane = new PlaneGeometry(1, 1);
    const geometry = new InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('uv', plane.getAttribute('uv'));
    geometry.setAttribute('place', new InstancedBufferAttribute(Float32Array.from(places), 4));
    geometry.setAttribute('shape', new InstancedBufferAttribute(Float32Array.from(shapes), 4));
    geometry.instanceCount = places.length / 4;
    this.mesh = new Mesh(geometry, createMaterial(dusk));
    this.mesh.frustumCulled = false;
  }

  update({ x, z }: { x: number; z: number }): void {
    this.mesh.visible = this.spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < REACH);
  }
}

function createMaterial(dusk: Node<'float'>): NodeMaterial {
  const place = attribute<'vec4'>('place', 'vec4');
  const shape = attribute<'vec4'>('shape', 'vec4');
  // Small clouds are gone sooner than those over a pool.
  const age = fract(windTime.mul(float(0.2).div(shape.x.add(0.45))).add(shape.y)).toVar();
  const sway = sin(windTime.mul(0.5).add(shape.z.mul(40)).add(age.mul(4)));
  const center = place.xyz
    .add(vec3(sway.mul(place.w).mul(age).mul(0.4), age.mul(shape.x), sway.mul(age).mul(-0.05)))
    .toVar();
  const away = center.sub(cameraPosition).length();
  const material = new NodeMaterial();
  material.transparent = true;
  material.depthWrite = false;
  material.fog = false;
  material.vertexNode = facing(center, place.w.mul(age.mul(0.9).add(0.45)));
  // Torn at its edge, and never the same.
  const p = uv().sub(0.5).mul(2);
  const drift = shape.z.mul(30).add(windTime.mul(0.35));
  const torn = sin(
    p.x
      .mul(3.1)
      .add(drift)
      .add(sin(p.y.mul(4.3).sub(drift))),
  )
    .add(sin(p.y.mul(3.7).sub(drift.mul(0.8)).add(p.x.mul(2))))
    .mul(0.11);
  const soft = smoothstep(1, 0.05, vec2(p).length().add(torn));
  const strength = smoothstep(0, 0.22, age)
    .mul(smoothstep(1, 0.4, age))
    // Close to the eye it would only be a pale film.
    .mul(smoothstep(0.35, 1.3, away))
    .mul(smoothstep(REACH, REACH * 0.7, away))
    .mul(0.17);
  material.colorNode = mix(vec3(0.62, 0.6, 0.56), vec3(0.66, 0.56, 0.44), dusk);
  material.opacityNode = soft.mul(strength);
  return material;
}
