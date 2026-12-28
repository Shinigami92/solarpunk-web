import {
  attribute,
  cameraPosition,
  clamp,
  cos,
  float,
  fract,
  mix,
  mx_noise_float,
  normalGeometry,
  normalWorld,
  positionGeometry,
  positionWorld,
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
  type BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LatheGeometry,
  Matrix4,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  MeshStandardNodeMaterial,
  NodeMaterial,
  Quaternion,
  TorusGeometry,
  Vector2,
  Vector3,
  type DataTexture,
  type Node,
  type TextureNode,
} from 'three/webgpu';
import type { Director } from '../gameplay/director.ts';
import { RING_RADIUS } from '../gameplay/rings.ts';
import { Random } from '../world/random.ts';
import { facing, lightMaterial, softDot, sprites } from './effects.ts';
import { merged, wing } from './kit.ts';
import { fieldsAt } from './paving.ts';
import { windDirection, windTime } from './wind.ts';

const TAU = Math.PI * 2;
const LANTERNS = 2600;
const MOTES = 26;
/** Ribbons of warm air per heart. */
const RIBBONS = 3;

function instanced(source: BufferGeometry, count: number): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.index = source.index;
  for (const [name, values] of Object.entries(source.attributes)) {
    geometry.setAttribute(name, values);
  }
  geometry.instanceCount = count;
  return geometry;
}

/** Everything of the game that floats in the air: rings, warm wind, water lifts and lanterns. */
export class SkyLife {
  readonly group = new Group();
  private readonly director: Director;
  private readonly fields: DataTexture;
  private readonly dusk: Node<'float'>;
  private readonly ringState: InstancedBufferAttribute;
  private readonly flashes: Float32Array;
  private readonly heat: { mesh: Mesh; hearts: InstancedBufferAttribute; shown: number };
  private readonly ribbons: { mesh: Mesh; hearts: InstancedBufferAttribute };
  private readonly fountains: Mesh;
  private readonly lanterns: Mesh;
  /** Seconds since the lanterns were released. */
  private readonly released = uniform(-1);
  private readonly power = uniform(0);

  constructor(director: Director, fields: DataTexture, dusk: Node<'float'>) {
    this.director = director;
    this.fields = fields;
    this.dusk = dusk;
    this.flashes = new Float32Array(director.rings.length);
    this.ringState = new InstancedBufferAttribute(new Float32Array(director.rings.length * 2), 2);
    this.heat = this.createHeat();
    this.ribbons = this.createRibbons();
    this.fountains = this.createFountains();
    this.lanterns = this.createLanterns();
    this.group.add(
      this.createRings(),
      this.heat.mesh,
      this.ribbons.mesh,
      this.fountains,
      this.lanterns,
    );
    this.refresh();
  }

  private ground(place: Node<'vec2'>): Node<'float'> {
    return (fieldsAt(this.fields, place) as unknown as TextureNode).level(float(0))
      .z as unknown as Node<'float'>;
  }

  /** Slim rings with a wreath of leaves. Golden until they are flown, then green. */
  private createRings(): Mesh {
    const { rings } = this.director;
    const leaves = Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * TAU;
      return wing(
        1.15,
        (t) => 0.34 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) ** 0.8,
        (t) => t * 0.7,
        (t) => t * t * 0.2,
        0.14,
        4,
      )
        .rotateZ(-0.9)
        .translate(0, RING_RADIUS + 0.1, 0)
        .rotateZ(angle);
    });
    const shape = merged(new TorusGeometry(RING_RADIUS, 0.075, 6, 72), ...leaves);
    const geometry = instanced(shape, rings.length);
    const matrix = new Matrix4();
    const rows = [0, 1, 2, 3].map(() => new Float32Array(rings.length * 4));
    rings.forEach(({ x, y, z, yaw, pitch }, i) => {
      matrix.compose(
        new Vector3(x, y, z),
        new Quaternion().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ')),
        new Vector3(1, 1, 1),
      );
      rows.forEach((row, column) => {
        for (let k = 0; k < 4; k++) row[i * 4 + k] = matrix.elements[column * 4 + k]!;
      });
    });
    rows.forEach((row, i) =>
      geometry.setAttribute(`column${i}`, new InstancedBufferAttribute(row, 4)),
    );
    geometry.setAttribute('state', this.ringState);
    const column = (i: number): Node<'vec4'> => attribute<'vec4'>(`column${i}`, 'vec4');
    const state = attribute<'vec2'>('state', 'vec2');
    const turn = windTime.mul(0.22).add(column(3).x);
    const away = cameraPosition.sub(column(3).xyz).length();
    // Thin lines flicker far away, so distant rings get thicker and then vanish.
    const thick = normalGeometry.mul(clamp(away.sub(25).mul(0.0014), 0, 0.24));
    const p = positionGeometry.add(thick);
    const spun = vec3(
      p.x.mul(cos(turn)).sub(p.y.mul(sin(turn))),
      p.x.mul(sin(turn)).add(p.y.mul(cos(turn))),
      p.z,
    )
      .mul(state.y.mul(0.35).add(1))
      .mul(smoothstep(230, 150, away));
    const placed = column(0)
      .xyz.mul(spun.x)
      .add(column(1).xyz.mul(spun.y))
      .add(column(2).xyz.mul(spun.z))
      .add(column(3).xyz);
    const material = new MeshStandardNodeMaterial({ roughness: 0.35, side: DoubleSide });
    material.positionNode = placed;
    const flown = varying(state.x);
    const flash = varying(state.y);
    const tint = mix(vec3(1, 0.62, 0.16), vec3(0.3, 1, 0.62), flown);
    material.colorNode = vec4(tint.mul(0.4), 1);
    const breathe = sin(windTime.mul(1.6).add(varying(column(3).z).mul(0.1)))
      .mul(0.25)
      .add(0.85);
    material.emissiveNode = tint
      .mul(breathe)
      .mul(mix(float(2.6), float(1.1), this.dusk))
      .mul(mix(float(1), float(0.45), flown))
      .add(tint.mul(flash).mul(9));
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Glowing motes that circle upwards over blooming hearts, where the glider can climb. */
  private createHeat(): { mesh: Mesh; hearts: InstancedBufferAttribute; shown: number } {
    const { hearts } = this.director.goals;
    const geometry = sprites(hearts.length * MOTES, 31);
    const places = new InstancedBufferAttribute(new Float32Array(hearts.length * MOTES * 4), 4);
    geometry.setAttribute('place', places);
    const place = attribute<'vec4'>('place', 'vec4');
    const seed = attribute<'vec4'>('seed', 'vec4');
    const life = fract(seed.x.add(windTime.mul(seed.y.mul(0.03).add(0.05))));
    const angle = seed.z.mul(TAU).add(life.mul(9)).add(windTime.mul(0.4));
    const radius = seed.w.mul(11).add(3).add(life.mul(5));
    const center = place.xyz.add(
      vec3(cos(angle).mul(radius), life.mul(88), sin(angle).mul(radius)),
    );
    const distance = center.sub(cameraPosition).length();
    const strength = place.w
      .mul(smoothstep(0, 0.12, life))
      .mul(smoothstep(1, 0.7, life))
      .mul(smoothstep(420, 260, distance))
      .mul(smoothstep(2, 7, distance));
    const material = lightMaterial();
    // Light that is only added disappears in front of a bright sky, so the motes cover it.
    material.blending = NormalBlending;
    material.vertexNode = facing(center, seed.y.mul(0.3).add(0.3).add(distance.mul(0.005)));
    const tint = mix(vec3(1, 0.5, 0.12), vec3(1, 0.78, 0.3), varying(seed.w)).mul(
      mix(float(1.5), float(2.4), this.dusk),
    );
    material.fragmentNode = vec4(tint, varying(strength).mul(softDot()).mul(0.95));
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 22;
    mesh.visible = false;
    return { mesh, hearts: places, shown: -1 };
  }

  /** Golden ribbons of warm air. They show from afar where the glider can climb. */
  private createRibbons(): { mesh: Mesh; hearts: InstancedBufferAttribute } {
    const { hearts } = this.director.goals;
    const count = hearts.length * RIBBONS;
    const geometry = instanced(new PlaneGeometry(1, 1, 1, 72), count);
    const places = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    geometry.setAttribute('place', places);
    const turns = new Float32Array(count).map((_, i) => (i % RIBBONS) / RIBBONS);
    geometry.setAttribute('turn', new InstancedBufferAttribute(turns, 1));
    const place = attribute<'vec4'>('place', 'vec4');
    const turn = attribute<'float'>('turn', 'float');
    const t = positionGeometry.y.add(0.5).toVar();
    const angle = turn
      .mul(TAU)
      .add(t.mul(TAU * 1.35))
      .add(windTime.mul(0.32));
    const radius = float(5)
      .add(t.mul(9))
      .add(sin(t.mul(9).add(windTime)).mul(0.6));
    const width = sin(t.mul(Math.PI)).mul(2.5).add(0.15);
    const material = new NodeMaterial();
    material.transparent = true;
    material.depthWrite = false;
    material.side = DoubleSide;
    material.fog = false;
    material.positionNode = vec3(
      place.x.add(cos(angle).mul(radius)),
      place.y.add(t.mul(88)).add(positionGeometry.x.mul(width)),
      place.z.add(sin(angle).mul(radius)),
    );
    const distance = positionWorld.sub(cameraPosition).length();
    // Bright parts travel upwards along the ribbon.
    const pulse = fract(uv().y.mul(2.2).sub(windTime.mul(0.2)).add(varying(turn).mul(0.7)));
    const flow = smoothstep(0, 0.75, pulse).mul(smoothstep(1, 0.86, pulse));
    const across = smoothstep(0.5, 0.05, uv().x.sub(0.5).abs());
    const ends = smoothstep(0, 0.1, uv().y).mul(smoothstep(1, 0.75, uv().y));
    const tint = mix(vec3(1, 0.42, 0.08), vec3(1, 0.7, 0.28), flow).mul(
      mix(float(1.35), float(2.2), this.dusk),
    );
    const alpha = flow
      .mul(0.75)
      .add(0.14)
      .mul(across)
      .mul(ends)
      .mul(varying(place.w))
      .mul(smoothstep(520, 330, distance))
      .mul(smoothstep(4, 14, distance));
    material.fragmentNode = vec4(tint, alpha);
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 19;
    mesh.visible = false;
    return { mesh, hearts: places };
  }

  /** Columns of rising water at the canals. */
  private createFountains(): Mesh {
    const { lifts } = this.director;
    const geometry = instanced(
      new CylinderGeometry(1, 1, 1, 28, 24, true).translate(0, 0.5, 0),
      lifts.length,
    );
    const places = new Float32Array(lifts.length * 4);
    lifts.forEach(({ x, y, z, top }, i) => places.set([x, y - 0.2, z, top - y + 1], i * 4));
    geometry.setAttribute('place', new InstancedBufferAttribute(places, 4));
    const place = attribute<'vec4'>('place', 'vec4');
    const t = positionGeometry.y;
    const height = place.w.mul(this.power);
    const twist = t.mul(5).add(windTime.mul(1.2));
    const wave = sin(t.mul(26).sub(windTime.mul(7)).add(place.x))
      .mul(0.08)
      .add(1);
    const width = mix(float(1.5), float(2.3), t.pow(3)).mul(wave);
    const p = positionGeometry;
    const material = new NodeMaterial();
    material.transparent = true;
    material.depthWrite = false;
    material.side = DoubleSide;
    material.blending = NormalBlending;
    material.positionNode = vec3(
      p.x
        .mul(cos(twist))
        .sub(p.z.mul(sin(twist)))
        .mul(width)
        .add(place.x),
      t.mul(height).add(place.y),
      p.x
        .mul(sin(twist))
        .add(p.z.mul(cos(twist)))
        .mul(width)
        .add(place.z),
    );
    const flow = uv().y.mul(place.w.mul(0.12)).sub(windTime.mul(1.5));
    const noise = (across: number, along: number): Node<'float'> =>
      mx_noise_float(vec2(uv().x.mul(across), flow.mul(along)))
        .mul(0.5)
        .add(0.5);
    // Long threads of clear water with foam where they meet.
    const threads = noise(26, 2.2).mul(0.6).add(noise(60, 5).mul(0.4)).toVar();
    const foam = smoothstep(0.58, 0.78, threads);
    const view = cameraPosition.sub(positionWorld).normalize();
    const rim = float(1).sub(normalWorld.dot(view).abs()).pow(2);
    const spray = smoothstep(0.78, 1, uv().y);
    const fade = smoothstep(1, 0.8, uv().y.add(threads.sub(0.5).mul(0.25)));
    const day = mix(vec3(0.05, 0.36, 0.42), vec3(0.82, 0.97, 1), foam.max(rim.mul(0.8)));
    const night = mix(vec3(0.02, 0.3, 0.34), vec3(0.42, 1.5, 1.35), foam.max(rim));
    const alpha = mix(float(0.34), float(0.86), foam.max(rim.mul(0.75)));
    material.fragmentNode = vec4(
      mix(day, night, this.dusk),
      alpha.mul(fade).mul(float(1).sub(spray.mul(0.4))),
    );
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 18;
    mesh.visible = false;
    return mesh;
  }

  /** Paper lanterns that rise from the whole city when it is awake again. */
  private createLanterns(): Mesh {
    const profile: [number, number][] = [
      [0.02, -0.42],
      [0.2, -0.42],
      [0.33, -0.12],
      [0.36, 0.14],
      [0.24, 0.42],
      [0.02, 0.5],
    ];
    const shape = new LatheGeometry(
      profile.map(([x, y]) => new Vector2(x, y)),
      10,
    );
    const geometry = instanced(shape, LANTERNS);
    const rng = new Random(88);
    const seeds = new Float32Array(LANTERNS * 4);
    for (let i = 0; i < LANTERNS; i++) {
      // More of them over the centre, so that they fly between the towers.
      const radius = rng.next() ** 0.8 * 880;
      const angle = rng.next() * TAU;
      seeds.set(
        [Math.cos(angle) * radius, Math.sin(angle) * radius, rng.next(), rng.next()],
        i * 4,
      );
    }
    geometry.setAttribute('seed', new InstancedBufferAttribute(seeds, 4));
    const seed = attribute<'vec4'>('seed', 'vec4');
    // The first ones start at the central tower and the others follow like a wave.
    const own = this.released.sub(seed.xy.length().mul(0.028)).sub(seed.z.mul(26)).toVar();
    const flying = own.max(0);
    const drift = vec2(windDirection).mul(flying.mul(seed.w.mul(0.5).add(0.5)));
    const swing = vec2(
      sin(flying.mul(0.5).add(seed.z.mul(TAU))),
      cos(flying.mul(0.43).add(seed.w.mul(TAU))),
    ).mul(1.6);
    const place = seed.xy.add(drift).add(swing);
    const rise = flying.mul(seed.w.mul(0.9).add(1.15));
    const height = this.ground(seed.xy).max(0).add(1).add(rise);
    const size = smoothstep(0, 1.5, own)
      .mul(smoothstep(280, 210, flying))
      .mul(seed.z.mul(0.7).add(1));
    const material = new MeshStandardNodeMaterial({ roughness: 0.8, side: DoubleSide });
    material.positionNode = positionGeometry.mul(size).add(vec3(place.x, height, place.y));
    const tint = mix(vec3(1, 0.42, 0.1), vec3(1, 0.66, 0.3), varying(seed.w));
    material.colorNode = vec4(tint.mul(0.5), 1);
    // The flame sits low, so the paper is brightest there.
    const glow = varying(smoothstep(0.55, -0.4, positionGeometry.y))
      .mul(2.4)
      .add(0.5);
    const flicker = sin(windTime.mul(5).add(varying(seed.z).mul(90)))
      .mul(0.12)
      .add(1);
    material.emissiveNode = tint.mul(glow).mul(flicker).mul(1.3);
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    return mesh;
  }

  /** Lights up a ring that was just flown through. */
  flash(id: number): void {
    this.flashes[id] = 1;
    this.refresh();
  }

  release(): void {
    this.released.value = 0;
    this.lanterns.visible = true;
  }

  /** The sky of a new game. */
  reset(): void {
    this.flashes.fill(0);
    for (let i = 0; i < this.flashes.length; i++) this.ringState.setY(i, 0);
    this.released.value = -1;
    this.lanterns.visible = false;
    this.power.value = 0;
    this.refresh();
  }

  /** Call after every change of the progress. */
  refresh(): void {
    const { progress, rings, goals } = this.director;
    for (const { id } of rings) this.ringState.setX(id, progress.rings.has(id) ? 1 : 0);
    this.ringState.needsUpdate = true;
    this.fountains.visible = progress.has('lifts');
    const { heat } = this;
    const count = progress.has('updrafts') ? progress.hearts.size : 0;
    if (heat.shown === count) return;
    heat.shown = count;
    heat.mesh.visible = this.ribbons.mesh.visible = count > 0;
    for (const { id, x, y, z } of goals.hearts) {
      const on = progress.hearts.has(id) ? 1 : 0;
      for (let i = 0; i < MOTES; i++) heat.hearts.setXYZW(id * MOTES + i, x, y, z, on);
      for (let i = 0; i < RIBBONS; i++) {
        this.ribbons.hearts.setXYZW(id * RIBBONS + i, x, y, z, on);
      }
    }
    heat.hearts.needsUpdate = this.ribbons.hearts.needsUpdate = true;
  }

  update(delta: number): void {
    let changed = false;
    this.flashes.forEach((value, i) => {
      if (value <= 0) return;
      this.flashes[i] = Math.max(0, value - delta * 1.1);
      this.ringState.setY(i, this.flashes[i]! ** 2);
      changed = true;
    });
    if (changed) this.ringState.needsUpdate = true;
    if (this.fountains.visible) this.power.value = Math.min(1, this.power.value + delta * 0.25);
    if (this.released.value >= 0) {
      this.released.value += delta;
      if (this.released.value > 340) {
        this.released.value = -1;
        this.lanterns.visible = false;
      }
    }
  }
}
