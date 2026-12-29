import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  clamp,
  cos,
  float,
  fract,
  mix,
  mod,
  positionGeometry,
  sin,
  smoothstep,
  step,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  AdditiveBlending,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NodeMaterial,
  PlaneGeometry,
  Vector3,
  type DataTexture,
  type Node,
  type TextureNode,
} from 'three/webgpu';
import { Random } from '../world/random.ts';
import { fieldsAt } from './paving.ts';
import { windDirection, windTime } from './wind.ts';

const TAU = Math.PI * 2;

/** Quads with four random numbers each. Shaders place them. */
export function sprites(count: number, seed: number): InstancedBufferGeometry {
  const random = new Random(seed);
  const plane = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  const values = new Float32Array(count * 4).map(() => random.next());
  geometry.setAttribute('seed', new InstancedBufferAttribute(values, 4));
  geometry.instanceCount = count;
  return geometry;
}

export const facing = (center: Node<'vec3'>, size: Node<'float'>): Node<'vec4'> => {
  const view = cameraViewMatrix.mul(vec4(center, 1)) as unknown as Node<'vec4'>;
  return cameraProjectionMatrix.mul(
    vec4(view.xyz.add(vec3(positionGeometry.xy.mul(size), 0)), 1),
  ) as unknown as Node<'vec4'>;
};

export function lightMaterial(): NodeMaterial {
  const material = new NodeMaterial();
  material.transparent = true;
  material.depthWrite = false;
  material.blending = AdditiveBlending;
  material.fog = false;
  return material;
}

/** Soft round dot with a bright middle. */
export const softDot = (): Node<'float'> => {
  const distance = uv().sub(0.5).length().mul(2);
  return smoothstep(1, 0, distance).pow(2.4);
};

interface Burst {
  mesh: Mesh;
  origin: { value: Vector3 };
  reach: { value: number };
  age: { value: number };
}

/** Light effects of the game: pollen in the air, waves of life and beams over seeds. */
export class Effects {
  readonly group = new Group();
  readonly pollen: Mesh;
  /** 1 right after the sun sense was used, then fading. */
  readonly sense = uniform(0);
  /** Metres up to which the sun sense shows seeds. */
  readonly senseReach = uniform(200);
  private readonly fields: DataTexture;
  private readonly bursts: Burst[];
  private next = 0;

  constructor(
    fields: DataTexture,
    awakeAt: (place: Node<'vec2'>) => Node<'float'>,
    dusk: Node<'float'>,
    seeds: readonly { x: number; y: number; z: number }[],
  ) {
    this.fields = fields;
    this.bursts = [0, 1, 2].map((slot) => this.createBurst(slot));
    this.pollen = this.createPollen(awakeAt, dusk);
    this.group.add(this.pollen, this.createBeams(seeds, dusk));
    this.group.add(...this.bursts.map(({ mesh }) => mesh));
  }

  private ground(place: Node<'vec2'>): Node<'float'> {
    return (fieldsAt(this.fields, place) as unknown as TextureNode).level(float(0))
      .z as unknown as Node<'float'>;
  }

  /** Floating seeds by day and fireflies at dusk, only where the city is awake. */
  private createPollen(awakeAt: (place: Node<'vec2'>) => Node<'float'>, dusk: Node<'float'>): Mesh {
    const seed = attribute<'vec4'>('seed', 'vec4');
    const box = 56;
    const drift = vec2(windDirection).mul(windTime.mul(seed.w.mul(0.5).add(0.35)));
    const wander = vec2(
      sin(windTime.mul(0.9).add(seed.z.mul(40))),
      cos(windTime.mul(0.7).add(seed.x.mul(40))),
    ).mul(0.8);
    const place = mod(seed.xy.mul(box).add(drift).add(wander).sub(cameraPosition.xz), box)
      .sub(box / 2)
      .add(cameraPosition.xz)
      .toVar();
    const height = this.ground(place)
      .max(0)
      .add(seed.z.pow(1.6).mul(9))
      .add(sin(windTime.mul(0.8).add(seed.w.mul(30))).mul(0.4))
      .add(0.4);
    const center = vec3(place.x, height, place.y);
    const distance = center.sub(cameraPosition).length();
    const blink = sin(windTime.mul(seed.x.mul(2).add(1.2)).add(seed.y.mul(50)))
      .mul(0.5)
      .add(0.5);
    const strength = awakeAt(place)
      .mul(smoothstep(box / 2, box / 3, distance))
      .mul(smoothstep(0.6, 2, distance))
      .mul(mix(float(0.55), blink.pow(3).mul(5), dusk));
    const material = lightMaterial();
    material.vertexNode = facing(center, mix(float(0.028), 0.09, dusk).mul(seed.w.add(0.6)));
    const color = mix(vec3(1, 0.93, 0.72), vec3(0.75, 1, 0.35), dusk.mul(step(0.35, seed.y)));
    material.fragmentNode = vec4(varying(color.mul(strength)).mul(softDot()), 1);
    const mesh = new Mesh(sprites(1100, 3), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 20;
    return mesh;
  }

  /** Petals and light that rise where the wave of life passes. */
  private createBurst(slot: number): Burst {
    const origin = uniform(new Vector3());
    const reach = uniform(1);
    const age = uniform(100);
    const seed = attribute<'vec4'>('seed', 'vec4');
    const born = seed.y.mul(4.2);
    const own = age.sub(born).toVar();
    const angle = seed.x.mul(TAU);
    const radius = float(1)
      .sub(float(1).sub(seed.y).pow(2))
      .mul(reach)
      .mul(seed.z.mul(0.25).add(0.8));
    const swirl = angle.add(own.mul(0.35).mul(seed.w.sub(0.5)));
    const place = origin.xz.add(vec2(cos(swirl), sin(swirl)).mul(radius)).toVar();
    const height = this.ground(place)
      .max(0)
      .add(clamp(own, 0, 5).pow(0.8).mul(seed.w.mul(3.2).add(1.2)))
      .add(sin(own.mul(2.4).add(seed.z.mul(20))).mul(0.3));
    const life = smoothstep(0, 0.35, own).mul(smoothstep(4.6, 1.4, own));
    const material = lightMaterial();
    const center = vec3(place.x, height, place.y);
    material.vertexNode = facing(center, life.mul(seed.z.mul(0.2).add(0.09)));
    const tint = mix(
      mix(vec3(1, 0.72, 0.28), vec3(1, 0.42, 0.45), step(0.45, seed.w)),
      vec3(0.5, 1, 0.45),
      step(0.75, seed.w),
    );
    material.fragmentNode = vec4(varying(tint.mul(life).mul(2.2)).mul(softDot()), 1);
    const mesh = new Mesh(sprites(1500, 11 + slot), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 21;
    mesh.visible = false;
    return { mesh, origin, reach, age };
  }

  /** Columns of light over seeds, visible through walls while the sun sense is active. */
  private createBeams(
    seeds: readonly { x: number; y: number; z: number }[],
    dusk: Node<'float'>,
  ): Mesh {
    const geometry = sprites(seeds.length, 5);
    const places = new Float32Array(seeds.length * 4);
    seeds.forEach(({ x, y, z }, i) => places.set([x, y, z, 1], i * 4));
    this.beams = new InstancedBufferAttribute(places, 4);
    geometry.setAttribute('place', this.beams);
    const place = attribute<'vec4'>('place', 'vec4');
    const away = cameraPosition.sub(place.xyz);
    const distance = away.length();
    const side = vec3(away.z, 0, away.x.negate()).div(vec2(away.x, away.z).length().max(0.1));
    const width = float(0.5).add(distance.mul(0.013));
    const point = place.xyz
      .add(side.mul(positionGeometry.x.mul(width)))
      .add(vec3(0, positionGeometry.y.add(0.5).mul(distance.mul(0.1).max(26)), 0));
    // Added light needs more strength in front of a sunny city.
    const bright = mix(float(3.4), float(1.3), dusk);
    const strength = varying(
      place.w
        .mul(this.sense)
        .mul(bright)
        .mul(smoothstep(this.senseReach, this.senseReach.mul(0.85), distance)),
    );
    const material = lightMaterial();
    material.depthTest = false;
    material.vertexNode = cameraProjectionMatrix.mul(
      cameraViewMatrix.mul(vec4(point, 1)) as never,
    ) as never;
    const across = smoothstep(0.5, 0, uv().x.sub(0.5).abs()).pow(3);
    const pulse = fract(uv().y.mul(2).sub(windTime.mul(0.6)))
      .mul(0.5)
      .add(0.6);
    material.fragmentNode = vec4(
      vec3(1, 0.72, 0.25).mul(across).mul(uv().y.oneMinus().pow(1.5)).mul(pulse).mul(strength),
      1,
    );
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 30;
    return mesh;
  }

  private beams!: InstancedBufferAttribute;

  /** Removes the beam of a collected seed. */
  hideSeed(id: number): void {
    if (this.beams.getW(id) === 0) return;
    this.beams.setW(id, 0);
    this.beams.needsUpdate = true;
  }

  /** All seeds can be found again. */
  showSeeds(): void {
    for (let id = 0; id < this.beams.count; id++) this.beams.setW(id, 1);
    this.beams.needsUpdate = true;
  }

  burst(x: number, y: number, z: number, reach: number): void {
    const burst = this.bursts[this.next++ % this.bursts.length]!;
    burst.origin.value.set(x, y, z);
    burst.reach.value = reach;
    burst.age.value = 0;
    burst.mesh.visible = true;
  }

  update(delta: number): void {
    this.sense.value = Math.max(0, this.sense.value - delta / 9);
    for (const burst of this.bursts) {
      burst.age.value += delta;
      if (burst.age.value > 9.5) burst.mesh.visible = false;
    }
  }
}
