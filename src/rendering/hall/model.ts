import {
  attribute,
  color,
  float,
  fract,
  mix,
  normalLocal,
  positionLocal,
  sin,
  smoothstep,
  texture,
  uniform,
  varying,
  vec3,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  OctahedronGeometry,
  Quaternion,
  RGFormat,
  SphereGeometry,
  UnsignedByteType,
  Vector3,
  type Node,
} from 'three/webgpu';
import type { Goals } from '../../gameplay/goals.ts';
import { LINE_REACH, LINES, REACH, SCALE, TALL, type Miniature } from '../../world/miniature.ts';
import { SITES } from '../../world/plan/layout.ts';
import { TABLE } from '../../world/towers/hall.ts';
import type { BloomTexture } from '../bloom-texture.ts';
import { NEAR_LAYER } from '../layers.ts';

const UP = new Vector3(0, 1, 0);
const luminance = (rgb: Node<'vec3'>): Node<'float'> => rgb.dot(vec3(0.21, 0.72, 0.07));

interface Moving {
  kind: string;
  x: number;
  y: number;
  z: number;
  angle: number;
  body?: number;
  length: number;
}

/** What the model shows of the game. */
export interface ModelState {
  hearts: ReadonlySet<number>;
  seeds: ReadonlySet<number>;
  sites: ReadonlySet<string>;
  goal: { x: number; z: number } | undefined;
  vehicles: readonly Moving[];
}

/** The model of the city on the table of the hall. It sleeps and wakes together with the city. */
export class CityModel {
  readonly group = new Group();
  /** How much of the hidden seeds is shown, from 0 to 1. */
  readonly reveal = uniform(0);
  private readonly time = uniform(0);
  private readonly goals: Goals;
  private readonly hearts: InstancedMesh;
  private readonly awake: InstancedBufferAttribute;
  private readonly seeds: InstancedMesh;
  private readonly sites: InstancedMesh;
  private readonly traffic: InstancedMesh;
  private readonly beam: Mesh;
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly spot = new Vector3();
  private readonly size = new Vector3();

  constructor(data: Miniature, goals: Goals, bloom: BloomTexture, dusk: Node<'float'>) {
    this.goals = goals;
    const land = new BufferGeometry();
    land.setAttribute('position', new BufferAttribute(data.land.position, 3));
    land.setAttribute('normal', new BufferAttribute(data.land.normal, 3));
    land.setIndex(new BufferAttribute(data.land.index, 1));
    const city = new BufferGeometry();
    city.setAttribute('position', new BufferAttribute(data.city.position, 3));
    city.setAttribute('normal', new BufferAttribute(data.city.normal, 4, true));
    city.setAttribute('tone', new BufferAttribute(data.city.tone, 4, true));
    city.setIndex(new BufferAttribute(data.city.index, 1));
    for (const [geometry, material] of [
      [land, this.landMaterial(data.lines, bloom, dusk)],
      [city, this.cityMaterial(bloom, dusk)],
    ] as const) {
      const mesh = new Mesh(geometry, material);
      mesh.layers.set(NEAR_LAYER);
      this.group.add(mesh);
    }

    // Stone flowers: a pale bud that turns into a green light
    const heart = new MeshStandardNodeMaterial({ roughness: 0.4 });
    const lit = attribute<'float'>('lit', 'float');
    heart.colorNode = mix(vec3(0.8, 0.78, 0.7), vec3(0.1, 0.5, 0.3), lit).mul(
      this.shaded(),
    ) as never;
    heart.emissiveNode = vec3(0.16, 1, 0.52).mul(lit).mul(1.7).mul(this.dimmed()) as never;
    this.hearts = this.instanced(new SphereGeometry(0.017, 12, 8), heart, goals.hearts.length);
    this.awake = new InstancedBufferAttribute(new Float32Array(goals.hearts.length), 1);
    this.hearts.geometry.setAttribute('lit', this.awake);
    goals.hearts.forEach((heartAt, i) =>
      this.hearts.setMatrixAt(i, this.matrix.setPosition(this.place(heartAt, 0.016))),
    );

    const spark = new MeshStandardNodeMaterial({ color: 0x201408, roughness: 0.4 });
    spark.emissiveNode = vec3(1, 0.36, 0.03).mul(2.6) as never;
    this.seeds = this.instanced(new SphereGeometry(0.017, 10, 8), spark, goals.seeds.length);

    const sign = new MeshStandardNodeMaterial({ roughness: 0.3 });
    this.sites = this.instanced(new OctahedronGeometry(0.035), sign, SITES.length);
    sign.emissiveNode = attribute<'vec3'>('tint', 'vec3').mul(1.5).mul(this.dimmed()) as never;
    this.sites.geometry.setAttribute(
      'tint',
      new InstancedBufferAttribute(new Float32Array(SITES.length * 3), 3),
    );

    const body = new MeshStandardNodeMaterial({ color: 0xf4efe2, roughness: 0.35 });
    body.emissiveNode = vec3(1, 0.8, 0.5).mul(mix(float(0.12), 0.8, dusk)) as never;
    this.traffic = this.instanced(
      new CapsuleGeometry(0.5, 1, 4, 10).rotateX(Math.PI / 2),
      body,
      160,
    );

    const ray = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    ray.colorNode = color(0xffc45e).mul(1.6);
    ray.opacityNode = positionLocal.y.oneMinus().max(0).pow(1.6).mul(0.55);
    this.beam = new Mesh(
      new CylinderGeometry(0.016, 0.022, 1, 14, 1, true).translate(0, 0.5, 0),
      ray,
    );
    this.beam.scale.y = 0.75;
    this.beam.layers.set(NEAR_LAYER);
    this.group.add(this.beam);
  }

  /** Where something of the city is on the table. The corners of the city are pins on its rim. */
  private place({ x, y, z }: { x: number; y: number; z: number }, up: number): Vector3 {
    const away = Math.hypot(x, z);
    if (away < REACH) return this.spot.set(x * SCALE, y * TALL + up, z * SCALE);
    const r = (TABLE.model + TABLE.r) / 2 / away;
    return this.spot.set(x * r, TABLE.rim - TABLE.top + up, z * r);
  }

  /** While the seeds are shown, everything else steps back. */
  private dimmed(): Node<'float'> {
    return this.reveal.mul(0.82).oneMinus();
  }

  /** Daylight on the model fades too, as if somebody drew the curtains. */
  private shaded(): Node<'float'> {
    return this.reveal.mul(0.72).oneMinus();
  }

  private instanced(
    geometry: BufferGeometry,
    material: MeshStandardNodeMaterial,
    count: number,
  ): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.layers.set(NEAR_LAYER);
    this.group.add(mesh);
    return mesh;
  }

  private landMaterial(
    lines: Uint8Array,
    bloom: BloomTexture,
    dusk: Node<'float'>,
  ): MeshStandardNodeMaterial {
    const map = new DataTexture(lines, LINES, LINES, RGFormat, UnsignedByteType);
    map.minFilter = map.magFilter = LinearFilter;
    map.needsUpdate = true;
    const material = new MeshStandardNodeMaterial();
    const place = positionLocal.xz.div(SCALE);
    const edges = texture(map, place.div(2 * REACH).add(0.5));
    const metres = (value: Node<'float'>): Node<'float'> => value.sub(0.5).mul(2 * LINE_REACH);
    const shore = metres(edges.r as Node<'float'>).toVar();
    const street = metres(edges.g as Node<'float'>).toVar();
    const awake = smoothstep(0.08, 0.6, bloom.at(place)).toVar();
    // Thin lines of equal height, as on an old map
    const height = positionLocal.y.div(TALL);
    const step = height.div(8);
    const line = smoothstep(0.09, 0.03, fract(step).sub(0.5).abs().oneMinus().sub(0.5).abs());
    const slope = normalLocal.y.oneMinus().mul(2.2).clamp(0, 1);
    const asleep = mix(
      vec3(0.4, 0.35, 0.27),
      vec3(0.3, 0.25, 0.19),
      line.mul(0.55).add(slope.mul(0.3)),
    );
    const meadow = mix(
      vec3(0.13, 0.27, 0.07),
      vec3(0.24, 0.34, 0.1),
      sin(place.x.mul(0.021))
        .mul(sin(place.y.mul(0.017)))
        .mul(0.5)
        .add(0.5),
    );
    const green = mix(meadow, vec3(0.08, 0.17, 0.05), line.mul(0.4).add(slope.mul(0.3)));
    const paved = smoothstep(0.6, -0.6, street);
    const ground = mix(
      mix(asleep, green, awake),
      mix(vec3(0.52, 0.46, 0.37), vec3(0.72, 0.63, 0.47), awake),
      paved,
    );
    const wet = smoothstep(0.8, -0.8, shore);
    const ripple = sin(place.x.mul(0.31).add(this.time.mul(1.1)))
      .mul(sin(place.y.mul(0.27).sub(this.time.mul(0.8))))
      .mul(0.5)
      .add(0.5);
    const water = mix(vec3(0.1, 0.14, 0.15), vec3(0.01, 0.16, 0.22), awake);
    material.colorNode = mix(ground, water, wet).mul(this.shaded()) as never;
    material.roughnessNode = mix(float(0.75), 0.12, wet) as never;
    material.metalnessNode = float(0) as never;
    // A golden thread runs through awake streets, and awake water glitters.
    const thread = smoothstep(-1.4, -2.6, street).mul(smoothstep(0.4, 1.6, shore));
    const bank = smoothstep(2.4, 0.4, shore.abs());
    material.emissiveNode = vec3(1, 0.62, 0.26)
      .mul(thread)
      .mul(mix(float(0.16), 0.55, dusk))
      .add(vec3(0.05, 0.6, 0.66).mul(wet).mul(ripple.pow(3).mul(0.4).add(0.06)))
      .add(vec3(0.1, 0.75, 0.7).mul(bank).mul(0.16))
      .mul(awake)
      .mul(this.dimmed()) as never;
    return material;
  }

  private cityMaterial(bloom: BloomTexture, dusk: Node<'float'>): MeshStandardNodeMaterial {
    const material = new MeshStandardNodeMaterial();
    const tone = attribute<'vec4'>('tone', 'vec4');
    const place = positionLocal.xz.div(SCALE);
    const awake = varying(smoothstep(0.08, 0.6, bloom.at(place)));
    const paint = tone.xyz.mul(tone.xyz).toVar();
    const piece = tone.w;
    const is = (value: number): Node<'float'> =>
      smoothstep(0.1, 0.02, piece.sub(value).abs()) as Node<'float'>;
    const [green, glass, light] = [is(1 / 3), is(2 / 3), is(1)];
    // Asleep, everything is made of pale clay.
    const clay = vec3(0.62, 0.55, 0.45).mul(luminance(paint).mul(0.75).add(0.42));
    const sleeping = mix(clay, vec3(0.34, 0.28, 0.2), green.mul(0.8));
    material.colorNode = mix(sleeping, paint, awake).mul(this.shaded()) as never;
    material.roughnessNode = mix(float(0.7), 0.25, glass) as never;
    material.metalnessNode = float(0) as never;
    // Windows light up one after the other in the evening. By day they only shimmer.
    const cell = positionLocal.mul(vec3(83, 61, 97)).floor();
    const chance = fract(sin(cell.dot(vec3(12.99, 78.23, 37.72))).mul(43758.5));
    const lamps = smoothstep(0.35, 0.6, chance).mul(glass);
    material.emissiveNode = vec3(1, 0.64, 0.3)
      .mul(lamps.mul(mix(float(0.1), 0.42, dusk)).add(light.mul(mix(float(0.35), 0.8, dusk))))
      .add(paint.mul(0.1))
      .mul(awake)
      .mul(this.dimmed()) as never;
    return material;
  }

  update(delta: number, state: ModelState): void {
    const { matrix, turn, spot, size, goals } = this;
    this.time.value += delta;
    const now = this.time.value;
    let changed = false;
    goals.hearts.forEach(({ id }, i) => {
      const wanted = state.hearts.has(id) ? 1 : 0;
      const old = this.awake.getX(i);
      if (old === wanted) return;
      this.awake.setX(
        i,
        Math.abs(wanted - old) < 0.01 ? wanted : old + (wanted - old) * Math.min(1, delta * 2),
      );
      changed = true;
    });
    if (changed) this.awake.needsUpdate = true;

    const show = this.reveal.value;
    this.seeds.visible = show > 0.01;
    if (this.seeds.visible) {
      let count = 0;
      for (const { id, x, y, z } of goals.seeds) {
        if (state.seeds.has(id)) continue;
        const beat = 1 + 0.35 * Math.sin(now * 3.1 + id * 1.7);
        this.seeds.setMatrixAt(
          count++,
          matrix.compose(
            this.place({ x, y, z }, 0.012 + show * 0.02),
            turn.identity(),
            size.setScalar(show * beat),
          ),
        );
      }
      this.seeds.count = count;
      this.seeds.instanceMatrix.needsUpdate = true;
    }

    const tint = this.sites.geometry.getAttribute('tint') as InstancedBufferAttribute;
    const paint = new Color();
    SITES.forEach(({ id, x, z }, i) => {
      paint.set(state.sites.has(id) ? 0x3fe09a : 0xffa63a).toArray(tint.array, i * 3);
      turn.setFromAxisAngle(UP, now * 0.7 + i);
      spot.set(x * SCALE, 0.24 + Math.sin(now * 1.3 + i) * 0.012, z * SCALE);
      this.sites.setMatrixAt(i, matrix.compose(spot, turn, size.set(0.72, 1.15, 0.72)));
    });
    tint.needsUpdate = this.sites.instanceMatrix.needsUpdate = true;

    let count = 0;
    for (const { kind, x, y, z, angle, body, length } of state.vehicles) {
      // Bicycles and boats would be smaller than a grain of sand.
      if (count >= 160 || length < 6 || Math.hypot(x, z) > REACH || kind === 'bike') continue;
      const flies = kind === 'airship';
      const long = Math.max(0.03, length * SCALE * (flies ? 1 : 1.4));
      const wide = long * (flies ? 0.26 : 0.22);
      turn.setFromAxisAngle(UP, body ?? angle);
      spot.set(x * SCALE, y * TALL + wide * 0.6, z * SCALE);
      size.set(wide, wide, long / 2);
      this.traffic.setMatrixAt(count++, matrix.compose(spot, turn, size));
    }
    this.traffic.count = count;
    this.traffic.instanceMatrix.needsUpdate = true;

    this.beam.visible = state.goal !== undefined && Math.hypot(state.goal.x, state.goal.z) < REACH;
    if (state.goal) this.beam.position.set(state.goal.x * SCALE, 0, state.goal.z * SCALE);
  }
}
