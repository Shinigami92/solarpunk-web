import {
  attribute,
  cameraPosition,
  cameraWorldMatrix,
  float,
  Fn,
  fract,
  int,
  mix,
  positionGeometry,
  positionWorld,
  sin,
  smoothstep,
  uniform,
  uniformArray,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  Vector4,
  type MeshBasicNodeMaterial,
  type Node,
} from 'three/webgpu';
import { WORM_SIZE, WORMS } from '../../world/cistern/growth.ts';
import { CROWN, HALF, WATER } from '../../world/cistern/layout.ts';
import { Random } from '../../world/random.ts';
import type { HallLight } from './light.ts';
import { shining, wormMaterial } from './materials.ts';

type Vec3Node = Node<'vec3'>;
type FloatNode = Node<'float'>;

function quads(count: number): InstancedBufferGeometry {
  const plane = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  for (const name of ['position', 'normal', 'uv'])
    geometry.setAttribute(name, plane.getAttribute(name));
  geometry.instanceCount = count;
  return geometry;
}

function randoms(geometry: InstancedBufferGeometry, seed: number): void {
  const rng = new Random(seed);
  const values = new Float32Array(geometry.instanceCount * 4).map(() => rng.next());
  geometry.setAttribute('random', new InstancedBufferAttribute(values, 4));
}

const right = (): Vec3Node => cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz;
const upwards = (): Vec3Node => cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz;

/** A quad that looks at the camera. */
const towards = (centre: Vec3Node, size: FloatNode): Vec3Node =>
  centre
    .add(right().mul(positionGeometry.x.mul(size)))
    .add(upwards().mul(positionGeometry.y.mul(size)));

const mesh = (geometry: InstancedBufferGeometry, material: MeshBasicNodeMaterial, name: string) => {
  const result = new Mesh(geometry, material);
  result.name = name;
  result.frustumCulled = false;
  return result;
};

/** Threads of the glow-worms, and a small light at the end of each. */
export function createWorms(light: HallLight): Mesh[] {
  const count = WORMS.length / WORM_SIZE;
  const threads = quads(count);
  const places = new Float32Array(count * 4);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 4; c++) places[i * 4 + c] = WORMS[i * WORM_SIZE + c]!;
    seeds[i] = WORMS[i * WORM_SIZE + 4]!;
  }
  const dots = quads(count);
  for (const geometry of [threads, dots]) {
    geometry.setAttribute('place', new InstancedBufferAttribute(places, 4));
    geometry.setAttribute('seed', new InstancedBufferAttribute(seeds, 1));
  }
  const place = attribute<'vec4'>('place', 'vec4');
  const seed = attribute<'float'>('seed', 'float');
  const sway = (down: FloatNode): Vec3Node => {
    const t = light.time.mul(0.7).add(place.x.add(place.z).mul(0.8));
    return vec3(sin(t), 0, sin(t.mul(0.83).add(1.3))).mul(down.mul(down).mul(0.035));
  };
  const material = wormMaterial(light);
  material.positionNode = Fn(() => {
    const down = float(0.5).sub(positionGeometry.y).mul(place.w);
    const middle = place.xyz
      .sub(vec3(0, down, 0))
      .add(sway(down))
      .toVar();
    const far = middle.add(light.origin).sub(cameraPosition).length();
    // Never thinner than a pixel, because thin lines flicker.
    return middle.add(right().mul(positionGeometry.x.mul(far.mul(0.0011).max(0.009))));
  })();

  const middle = place.xyz.sub(vec3(0, place.w, 0)).add(sway(place.w));
  const far = middle.add(light.origin).sub(cameraPosition).length();
  const size = seed.mul(0.05).add(0.075).max(far.mul(0.0052));
  const glow = Fn(() => {
    const r = uv().sub(0.5).length().mul(2);
    const here = varying(place.xyz) as unknown as Vec3Node;
    const s = varying(seed) as unknown as FloatNode;
    const blink = sin(light.time.mul(s.mul(0.8).add(0.25)).add(s.mul(60)))
      .mul(0.35)
      .add(0.75);
    const shape = smoothstep(1, 0, r)
      .pow(3.4)
      .mul(1.5)
      .add(smoothstep(0.26, 0.1, r).mul(3));
    const tone = mix(vec3(0.1, 0.5, 1), vec3(0.2, 1, 0.85), s);
    const wave = light.wave(here);
    return vec4(tone.mul(shape).mul(blink).mul(wave.mul(1.1).add(0.75)), 1);
  })();
  const lights = shining(glow, 'glow-worms');
  lights.positionNode = towards(middle, size as unknown as FloatNode) as never;
  return [mesh(threads, material, 'glow-worm threads'), mesh(dots, lights, 'glow-worms')];
}

/** Spores that drift around the camera. They shine in every light that they cross. */
export function createSpores(light: HallLight, count: number): Mesh {
  const geometry = quads(count);
  randoms(geometry, 77);
  const random = attribute<'vec4'>('random', 'vec4');
  const box = vec3(26, 9, 26);
  const eye = cameraPosition.sub(light.origin);
  const drift = vec3(0.05, 0.035, -0.04).mul(light.time.mul(random.w.add(0.5)));
  const curl = vec3(
    sin(light.time.mul(0.31).add(random.y.mul(30))),
    sin(light.time.mul(0.23).add(random.z.mul(30))),
    sin(light.time.mul(0.27).add(random.x.mul(30))),
  ).mul(0.35);
  const wish = random.xyz.mul(box).add(drift).add(curl);
  const place = fract(wish.sub(eye).div(box)).sub(0.5).mul(box).add(eye) as unknown as Vec3Node;
  const far = place.sub(eye).length();
  const size = random.w.mul(0.012).add(0.012).max(far.mul(0.0024));
  const color = Fn(() => {
    const here = varying(place).toVar();
    const w = varying(random.w);
    const distance = varying(far);
    const r = uv().sub(0.5).length().mul(2);
    const shape = smoothstep(1, 0.1, r).pow(2);
    const fade = smoothstep(13, 8, distance).mul(smoothstep(0.35, 1.1, distance));
    const inside = smoothstep(WATER, 0.1, here.y).mul(
      smoothstep(HALF, HALF - 1, here.x.abs().max(here.z.abs())),
    );
    const beam = light.beams(here).mul(light.day);
    const wave = light.wave(here);
    const lit = light
      .soft(here)
      .mul(0.5)
      .add(light.dayColor.mul(beam).mul(1.6))
      .add(vec3(1, 0.62, 0.24).mul(wave.mul(w).mul(0.55)));
    return vec4((lit as Vec3Node).mul(shape).mul(fade).mul(inside).mul(w.add(0.4)), 1);
  })();
  const material = shining(color, 'spores');
  material.positionNode = towards(place, size as unknown as FloatNode) as never;
  return mesh(geometry, material, 'spores');
}

const DROPS = 12;
const GRAVITY = 9.8;

/** Water that falls from the vaults, now and then a drop, and never far from the player. */
export class HallDrops {
  readonly mesh: Mesh;
  /** Place, and speed. A drop that waits has a speed below 0, its seconds. */
  private readonly drops = Array.from({ length: DROPS }, (_, i) => new Vector4(0, -5, 0, -i * 0.5));
  private readonly rng = new Random(4040);
  private readonly fallen: (x: number, z: number, strength: number) => void;

  constructor(light: HallLight, fallen: (x: number, z: number, strength: number) => void) {
    this.fallen = fallen;
    const geometry = quads(DROPS);
    const ids = new Float32Array(DROPS).map((_, i) => i);
    geometry.setAttribute('drop', new InstancedBufferAttribute(ids, 1));
    const drops = uniformArray<'vec4'>(this.drops, 'vec4');
    const drop = drops.element(int(attribute<'float'>('drop', 'float'))) as unknown as Node<'vec4'>;
    const long = drop.w.max(0).mul(0.034).add(0.02);
    const here = varying(drop.xyz) as unknown as Vec3Node;
    const color = Fn(() => {
      const at = uv().sub(0.5).mul(2);
      const shape = smoothstep(1, 0.2, at.x.abs()).mul(smoothstep(1, 0.3, at.y.abs()));
      const beam = light.beams(here).mul(light.day);
      return vec4(
        light.soft(here).mul(0.8).add(light.dayColor.mul(beam)).add(0.03).mul(shape).mul(0.7),
        1,
      );
    })();
    const material = shining(color, 'drops');
    const far = drop.xyz.add(light.origin).sub(cameraPosition).length();
    material.positionNode = drop.xyz
      .add(right().mul(positionGeometry.x.mul(far.mul(0.0012).max(0.008))))
      .add(vec3(0, positionGeometry.y.mul(long), 0)) as never;
    this.mesh = mesh(geometry, material, 'drops');
  }

  /** `near` is the player. `open` tells whether there is water at a place. */
  update(delta: number, near: { x: number; z: number }, open: (x: number, z: number) => boolean) {
    const { rng } = this;
    for (const drop of this.drops) {
      if (drop.w < 0) {
        drop.w += delta;
        if (drop.w < 0) continue;
        const a = rng.range(0, Math.PI * 2);
        const r = 2 + 13 * rng.next() ** 0.7;
        const x = near.x + Math.cos(a) * r;
        const z = near.z + Math.sin(a) * r;
        if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 3 || !open(x, z)) {
          drop.w = -0.1;
          continue;
        }
        drop.set(x, CROWN - 0.6, z, 0.01);
        continue;
      }
      drop.w += GRAVITY * delta;
      drop.y -= drop.w * delta;
      if (drop.y > WATER) continue;
      this.fallen(drop.x, drop.z, rng.range(0.7, 1));
      drop.set(0, -5, 0, -rng.range(0.4, 4.5));
    }
  }
}

/** Soft ball of light around something, for the bud and the seeds. */
export function createHalo(light: HallLight, size: number) {
  const power = uniform(0);
  const color = Fn(() => {
    const r = uv().sub(0.5).length().mul(2);
    const breath = sin(light.time.mul(1.3)).mul(0.08).add(1);
    // Whoever stands in front of the light wants to see the thing itself.
    const far = smoothstep(1.5, 9, cameraPosition.sub(positionWorld).length()).mul(0.8).add(0.2);
    const soft = smoothstep(1, 0, r).pow(3).mul(power).mul(breath).mul(far);
    return vec4(vec3(1, 0.58, 0.2).mul(soft), 1);
  })();
  const material = shining(color, 'halo');
  material.positionNode = right()
    .mul(positionGeometry.x.mul(size))
    .add(upwards().mul(positionGeometry.y.mul(size))) as never;
  const result = new Mesh(new PlaneGeometry(1, 1), material);
  result.frustumCulled = false;
  return { mesh: result, power };
}
