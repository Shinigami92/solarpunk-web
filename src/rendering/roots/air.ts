import {
  attribute,
  cameraPosition,
  cameraWorldMatrix,
  exp,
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
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  Vector3,
  Vector4,
  type MeshBasicNodeMaterial,
  type Node,
} from 'three/webgpu';
import { Random } from '../../world/random.ts';
import { THREAD_SIZE } from '../../world/roots/cave.ts';
import { shining } from '../cistern/materials.ts';
import type { RootLight } from './light.ts';
import { BLUE, GOLD } from './materials.ts';
import type { StrandState } from './strands.ts';

type Vec3Node = Node<'vec3'>;
type FloatNode = Node<'float'>;

const gold = vec3(...GOLD);
const blue = vec3(...BLUE);

const right = (): Vec3Node => cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz;
const upwards = (): Vec3Node => cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz;
/** A quad that looks at the camera. */
const towards = (centre: Vec3Node, size: FloatNode): Vec3Node =>
  centre
    .add(right().mul(positionGeometry.x.mul(size)))
    .add(upwards().mul(positionGeometry.y.mul(size)));

function quads(count: number): InstancedBufferGeometry {
  const plane = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  for (const name of ['position', 'normal', 'uv'])
    geometry.setAttribute(name, plane.getAttribute(name));
  geometry.instanceCount = count;
  return geometry;
}

const mesh = (geometry: BufferGeometry, material: MeshBasicNodeMaterial, name: string): Mesh => {
  const result = new Mesh(geometry, material);
  result.name = name;
  result.frustumCulled = false;
  result.renderOrder = 4;
  return result;
};

/** Drops of light that rise slowly through the whole cavern, wherever the camera is. */
export function createMotes(light: RootLight, count: number): Mesh {
  const geometry = quads(count);
  const rng = new Random(77);
  const values = new Float32Array(count * 4).map(() => rng.next());
  geometry.setAttribute('random', new InstancedBufferAttribute(values, 4));
  const random = attribute<'vec4'>('random', 'vec4');
  const box = vec3(34, 13, 34);
  const eye = cameraPosition.sub(light.origin);
  const t = light.time;
  const rise = vec3(0.04, 0.16, -0.05).mul(t.mul(random.w.add(0.35)));
  const curl = vec3(
    sin(t.mul(0.33).add(random.y.mul(30))),
    sin(t.mul(0.21).add(random.z.mul(30))).mul(0.5),
    sin(t.mul(0.29).add(random.x.mul(30))),
  ).mul(0.5);
  const wish = random.xyz.mul(box).add(rise).add(curl);
  const place = fract(wish.sub(eye).div(box)).sub(0.5).mul(box).add(eye) as unknown as Vec3Node;
  const far = place.sub(eye).length();
  const size = random.w.mul(random.w).mul(0.05).add(0.024).max(far.mul(0.0032));
  const color = Fn(() => {
    const here = varying(place).toVar();
    const w = varying(random).toVar();
    const distance = varying(far);
    const r = uv().sub(0.5).length().mul(2);
    const shape = exp(r.mul(r).mul(-5))
      .sub(0.007)
      .max(0)
      .add(smoothstep(0.3, 0.05, r).mul(1.2));
    const fade = smoothstep(17, 10, distance).mul(smoothstep(0.5, 1.4, distance));
    const inside = smoothstep(0.02, 0.4, here.y).mul(smoothstep(35, 32, here.xz.length()));
    const blink = sin(t.mul(w.y.add(0.4)).add(w.x.mul(50)))
      .mul(0.4)
      .add(0.6);
    const tone = mix(gold, blue, smoothstep(0.52, 0.62, w.z));
    const power = w.w.mul(0.75).add(0.16).mul(light.joy.mul(2.4).add(1));
    return vec4(tone.mul(shape).mul(fade).mul(inside).mul(blink).mul(power), 1);
  })();
  const material = shining(color, 'drops of light');
  material.positionNode = towards(place, size as unknown as FloatNode) as never;
  return mesh(geometry, material, 'drops of light');
}

/** Fine threads from the ceiling with a drop of light at the end of each. */
export function createThreads(light: RootLight, data: Float32Array): Mesh[] {
  const count = data.length / THREAD_SIZE;
  const places = new Float32Array(count * 4);
  const kinds = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    places.set(data.subarray(i * THREAD_SIZE, i * THREAD_SIZE + 4), i * 4);
    kinds.set(data.subarray(i * THREAD_SIZE + 4, i * THREAD_SIZE + 6), i * 2);
  }
  const threads = quads(count);
  const drops = quads(count);
  for (const geometry of [threads, drops]) {
    geometry.setAttribute('place', new InstancedBufferAttribute(places, 4));
    geometry.setAttribute('kind', new InstancedBufferAttribute(kinds, 2));
  }
  const place = attribute<'vec4'>('place', 'vec4');
  const kind = attribute<'vec2'>('kind', 'vec2');
  const sway = (down: FloatNode): Vec3Node => {
    const a = light.time.mul(0.5).add(place.x.add(place.z).mul(0.6));
    return vec3(sin(a), 0, sin(a.mul(0.83).add(1.3))).mul(down.mul(down).mul(0.004)) as never;
  };
  const tone = (k: Node<'vec2'>): Vec3Node => mix(gold, blue, smoothstep(0.35, 0.65, k.x)) as never;
  // Light slides down every thread before its drop begins to shine.
  const glow = (k: Node<'vec2'>, late: FloatNode | number): FloatNode => {
    const phase = fract(light.time.mul(0.09).add(k.y).sub(late));
    return exp(phase.sub(0.5).div(0.1).pow2().negate());
  };
  const line = shining(
    Fn(() => {
      const k = varying(kind) as unknown as Node<'vec2'>;
      const at = uv().toVar();
      const side = at.x.sub(0.5).abs().mul(2);
      const down = at.y.oneMinus();
      const bead = exp(
        down
          .sub(fract(light.time.mul(0.09).add(k.y)).mul(2))
          .div(0.07)
          .pow2()
          .negate(),
      );
      return vec4(
        tone(k)
          .mul(smoothstep(1, 0.2, side))
          .mul(down.mul(0.07).add(0.035).add(bead.mul(0.6)))
          .mul(light.joy.add(1)),
        1,
      );
    })(),
    'threads',
  );
  line.positionNode = Fn(() => {
    const down = float(0.5).sub(positionGeometry.y).mul(place.w);
    const middle = place.xyz
      .sub(vec3(0, down, 0))
      .add(sway(down))
      .toVar();
    const far = middle.add(light.origin).sub(cameraPosition).length();
    return middle.add(right().mul(positionGeometry.x.mul(far.mul(0.0011).max(0.01))));
  })() as never;
  const middle = place.xyz.sub(vec3(0, place.w, 0)).add(sway(place.w));
  const far = middle.add(light.origin).sub(cameraPosition).length();
  const dot = shining(
    Fn(() => {
      const k = varying(kind) as unknown as Node<'vec2'>;
      const r = uv().sub(0.5).length().mul(2);
      const shape = smoothstep(1, 0, r)
        .pow(3.2)
        .mul(0.8)
        .add(smoothstep(0.28, 0.1, r).mul(2.2));
      return vec4(tone(k).mul(shape).mul(glow(k, 0.12).mul(0.9).add(0.3)).mul(light.joy.add(1)), 1);
    })(),
    'hanging drops',
  );
  dot.positionNode = towards(
    middle as never,
    kind.y.mul(0.08).add(0.12).max(far.mul(0.0062)) as unknown as FloatNode,
  ) as never;
  return [mesh(threads, line, 'threads'), mesh(drops, dot, 'hanging drops')];
}

/** Darts of light that fly along the roots with only one way. */
const DARTS = 4;
export class Darts {
  readonly mesh: Mesh;
  private readonly seats: InstancedBufferAttribute;
  private readonly geometry: InstancedBufferGeometry;

  constructor(light: RootLight, state: StrandState, most: number) {
    // One flat sheet and one that stands upright, so that the arrows are seen from any side
    const geometry = (this.geometry = new InstancedBufferGeometry());
    const position: number[] = [];
    const sheet: number[] = [];
    const index: number[] = [];
    for (const upright of [0, 1]) {
      const first = position.length / 3;
      for (const [side, ahead] of [
        [-0.27, 0.36],
        [0.27, 0.36],
        [0.27, -0.6],
        [-0.27, -0.6],
      ] as const) {
        position.push(upright ? 0 : side, upright ? side * 0.7 : 0, ahead);
        sheet.push(side, ahead);
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute(
      'normal',
      new BufferAttribute(new Float32Array(position.length).fill(0.577), 3),
    );
    geometry.setAttribute('sheet', new BufferAttribute(new Float32Array(sheet), 2));
    geometry.setIndex(index);
    this.seats = new InstancedBufferAttribute(new Float32Array(most * DARTS * 2), 2);
    geometry.setAttribute('seat', this.seats);
    geometry.instanceCount = 0;
    const seat = attribute<'vec2'>('seat', 'vec2');
    const t = fract(seat.y.add(light.time.mul(0.105))).toVar();
    const k = (): Node<'int'> => int(seat.x.add(0.5)) as never;
    const color = Fn(() => {
      const own = varying(Fn(() => state.signOf(k()))()) as unknown as Node<'vec4'>;
      const share = varying(t);
      const ends = smoothstep(0.17, 0.27, share).mul(smoothstep(0.83, 0.73, share));
      const tone = mix(gold, blue, own.x);
      const shut = own.y.negate().max(0);
      // They fade in front of the eyes, where they would only be in the way.
      const near = smoothstep(0.9, 3, cameraPosition.sub(positionWorld).length());
      // Two chevrons of light with sharp fronts. Behind them the light fades like a wake.
      const at = varying(attribute<'vec2'>('sheet', 'vec2')).toVar();
      const v = at.y.add(at.x.abs().mul(1.25)).toVar();
      const front = (place: number, wake: number) =>
        smoothstep(place, place - 0.035, v).mul(exp(v.sub(place).mul(wake)));
      const shape = front(0.33, 11)
        .add(front(0.05, 11).mul(0.55))
        .mul(smoothstep(0.26, 0.19, at.x.abs()))
        .mul(smoothstep(-0.6, -0.3, at.y));
      const heat = mix(tone, vec3(1, 0.86, 0.62), shape.mul(0.3));
      return vec4(heat.mul(ends).mul(near).mul(shape).mul(shut.mul(-0.35).add(1)).mul(3.4), 1);
    })();
    const material = shining(color, 'darts of light');
    material.side = 2;
    material.positionNode = Fn(() => {
      const { place, side, up, ahead } = state.frame(
        k(),
        t as never,
        float(0) as never,
        float(0.42) as never,
      );
      const gone = state.drinkOf(k()).y.oneMinus();
      return place
        .add(side.mul(positionGeometry.x.mul(gone)))
        .add(up.mul(positionGeometry.y.mul(gone)))
        .add(ahead.mul(positionGeometry.z.mul(gone)));
    })() as never;
    this.mesh = mesh(geometry, material, 'darts of light');
  }

  /** Puts darts on the strands with one way only. */
  lay(strands: readonly number[]): void {
    const { seats, geometry } = this;
    strands.forEach((strand, i) => {
      for (let n = 0; n < DARTS; n++) seats.setXY(i * DARTS + n, strand, n / DARTS);
    });
    seats.needsUpdate = true;
    geometry.instanceCount = strands.length * DARTS;
    this.mesh.visible = strands.length > 0;
  }
}

/** The light that the player carries: a small sun with sparks around it. */
export class Orb {
  readonly meshes: Mesh[];
  readonly place = new Vector3();
  private readonly at = uniform(this.place);
  readonly power = uniform(0);

  constructor(light: RootLight) {
    const glow = shining(
      Fn(() => {
        const r = uv().sub(0.5).length().mul(2).toVar();
        const breath = sin(light.time.mul(2.1)).mul(0.06).add(1);
        const heart = smoothstep(0.15, 0.06, r).mul(3);
        const soft = exp(r.mul(r).mul(-11))
          .mul(0.85)
          .add(exp(r.mul(-4.4)).mul(0.3));
        const edge = smoothstep(1, 0.6, r);
        return vec4(
          mix(vec3(1, 0.5, 0.13), vec3(1, 0.88, 0.6), smoothstep(0.35, 0, r))
            .mul(heart.add(soft).mul(edge))
            .mul(breath)
            .mul(this.power),
          1,
        );
      })(),
      'light in the hand',
    );
    glow.positionNode = towards(this.at as never, float(0.56) as never) as never;
    const count = 22;
    const geometry = quads(count);
    const rng = new Random(9);
    geometry.setAttribute(
      'random',
      new InstancedBufferAttribute(
        new Float32Array(count * 4).map(() => rng.next()),
        4,
      ),
    );
    const random = attribute<'vec4'>('random', 'vec4');
    const a = light.time.mul(random.x.mul(1.3).add(0.5)).add(random.y.mul(6.3));
    const b = light.time.mul(random.z.mul(0.9).add(0.3)).add(random.w.mul(6.3));
    const far = random.w.mul(0.2).add(0.1);
    const spot = vec3(a.cos().mul(b.cos()), b.sin(), a.sin().mul(b.cos())).mul(far).add(this.at);
    const sparks = shining(
      Fn(() => {
        const r = uv().sub(0.5).length().mul(2);
        return vec4(
          vec3(1, 0.7, 0.32)
            .mul(smoothstep(1, 0, r).pow(2))
            .mul(this.power)
            .mul(1.4),
          1,
        );
      })(),
      'sparks of the light',
    );
    sparks.positionNode = towards(spot as never, random.x.mul(0.012).add(0.009) as never) as never;
    this.meshes = [
      mesh(new PlaneGeometry(1, 1), glow, 'light in the hand'),
      mesh(geometry, sparks, 'sparks of the light'),
    ];
  }
}

/** Sparks that fly up from the lake to the city in a wide spiral, when a level is done. */
export class Rise {
  readonly mesh: Mesh;
  private readonly power = uniform(0);

  constructor(light: RootLight) {
    const count = 900;
    const geometry = quads(count);
    const rng = new Random(404);
    geometry.setAttribute(
      'random',
      new InstancedBufferAttribute(
        new Float32Array(count * 4).map(() => rng.next()),
        4,
      ),
    );
    const random = attribute<'vec4'>('random', 'vec4');
    const t = fract(light.time.mul(random.z.mul(0.09).add(0.13)).add(random.x));
    const turn = random.y.mul(6.283).add(t.mul(2.6)).add(light.time.mul(0.12));
    // Wide over the water, narrow where the great roots leave the cavern
    const wide = mix(random.w.mul(15).add(6), random.w.mul(3).add(3.5), smoothstep(0.1, 1, t));
    const place = vec3(turn.cos().mul(wide), t.mul(t).mul(29).add(0.3), turn.sin().mul(wide));
    const eye = cameraPosition.sub(light.origin);
    const far = place.sub(eye).length();
    const color = Fn(() => {
      const w = varying(random).toVar();
      const share = varying(t);
      const r = uv().sub(0.5).length().mul(2);
      const shape = smoothstep(1, 0, r)
        .pow(3)
        .add(smoothstep(0.3, 0.1, r).mul(1.6));
      const fade = smoothstep(0, 0.08, share).mul(smoothstep(1, 0.86, share));
      const tone = mix(gold, blue, smoothstep(0.66, 0.72, w.x));
      return vec4(
        tone
          .mul(shape)
          .mul(fade)
          .mul(this.power)
          .mul(varying(smoothstep(1, 3, far)))
          .mul(2.4),
        1,
      );
    })();
    const material = shining(color, 'sparks for the city');
    material.positionNode = towards(
      place as never,
      random.x.mul(0.16).add(0.13).max(far.mul(0.009)) as unknown as FloatNode,
    ) as never;
    this.mesh = mesh(geometry, material, 'sparks for the city');
  }

  show(power: number): void {
    this.power.value = power;
    this.mesh.visible = power > 0.01;
  }
}

/** A soft column of white light over an island: here the light should begin. */
export class Beam {
  readonly mesh: Mesh;
  private readonly spot = new Vector4();
  private readonly node = uniform(this.spot);

  constructor(light: RootLight) {
    const node = this.node as unknown as Node<'vec4'>;
    const color = Fn(() => {
      const at = uv().toVar();
      const side = at.x.sub(0.5).abs().mul(2);
      const run = sin(at.y.mul(26).sub(light.time.mul(3)))
        .mul(0.18)
        .add(0.82);
      const shape = smoothstep(1, 0, side).pow(2.6).mul(at.y.oneMinus().pow(1.6));
      const near = smoothstep(1, 5, cameraPosition.sub(positionWorld).length());
      return vec4(vec3(1, 0.93, 0.8).mul(shape).mul(run).mul(near).mul(node.w).mul(0.75), 1);
    })();
    const material = shining(color, 'beam of help');
    material.positionNode = node.xyz
      .add(right().mul(positionGeometry.x.mul(1.5)))
      .add(vec3(0, positionGeometry.y.add(0.5).mul(13), 0)) as never;
    this.mesh = mesh(new PlaneGeometry(1, 1), material, 'beam of help');
  }

  show(x: number, y: number, z: number, power: number): void {
    this.spot.set(x, y, z, power);
    this.mesh.visible = power > 0.01;
  }
}
