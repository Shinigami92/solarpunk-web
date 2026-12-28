import {
  attribute,
  float,
  Fn,
  mix,
  normalWorld,
  sin,
  smoothstep,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
  type Material,
  type Object3D,
  type PerspectiveCamera,
  type WebGPURenderer,
} from 'three/webgpu';
import type { HallData, PartName } from '../../world/cistern/data.ts';
import { FERNS, MUSHROOMS } from '../../world/cistern/growth.ts';
import { LAMPS } from '../../world/cistern/hall.ts';
import { BUD_FOOT, CABIN, PETALS } from '../../world/cistern/heart.ts';
import { BAY, BED, COLUMNS, floorAt, hallOrigin, LIFT, WELLS } from '../../world/cistern/layout.ts';
import { CHANNELS, Choir, STONES } from '../../world/cistern/stones.ts';
import { clamp, lerp, smoothstep as soft } from '../../world/random.ts';
import type { SurfaceMesh } from '../../world/surface.ts';
import type { MaterialLibrary } from '../materials/index.ts';
import type { PipelineOptions } from '../pipeline.ts';
import { buildSeed } from '../seed.ts';
import { lay } from './head.ts';
import { HallLight } from './light.ts';
import {
  channelMaterial,
  crystalMaterial,
  fernMaterial,
  glassMaterial,
  goldMaterial,
  mosaicMaterial,
  mushroomMaterial,
  orbMaterial,
  petalMaterial,
  skyMaterial,
  StoneState,
  stoneMaterial,
} from './materials.ts';
import { paintDome, paintPictures } from './murals.ts';
import { HallPipeline } from './pipeline.ts';
import { createHalo, createSpores, createWorms, HallDrops } from './sparks.ts';
import { HallWater } from './water.ts';

/** Metres per second of the wave that wakes the hall. */
const WAVE = 8.5;
/** The wave stops here, far behind the last corner. */
const AWAKE = 62;
/** Seconds: the seeds rise, then one after another flies to the player. */
const RISE = 3.4;
const FLIGHT = 1.1;
const SEEDS = 3;

const GOLD = new Color(1, 0.58, 0.2);
const LANTERN = new Color(1, 0.72, 0.42);

export interface HallViewEvents {
  /** A drop falls into the water, in the frame of the hall. */
  drop(x: number, z: number): void;
  /** A seed arrives at the player. */
  seed(index: number): void;
}

/** Repeats a petal around the axis. The hinge turns in the shader. */
function wreath(data: SurfaceMesh, count: number, shift: number): BufferGeometry {
  const n = data.position.length / 3;
  const geometry = new BufferGeometry();
  const repeat = (from: ArrayLike<number>, size: number): BufferAttribute => {
    const to = new Float32Array(from.length * count);
    for (let k = 0; k < count; k++) to.set(from, k * from.length);
    return new BufferAttribute(to, size);
  };
  geometry.setAttribute('position', repeat(data.position, 3));
  geometry.setAttribute('normal', repeat(data.normal, 3));
  geometry.setAttribute('uv', repeat(data.uv, 2));
  const surface = new Float32Array(n * count * 4);
  const turn = new Float32Array(n * count);
  const index = new Uint32Array(data.index.length * count);
  for (let k = 0; k < count; k++) {
    surface.set(data.surface, k * n * 4);
    turn.fill(((k + shift) / count) * Math.PI * 2, k * n, (k + 1) * n);
    for (let i = 0; i < data.index.length; i++)
      index[k * data.index.length + i] = data.index[i]! + k * n;
  }
  geometry.setAttribute('surface', new BufferAttribute(surface, 4));
  geometry.setAttribute('turn', new BufferAttribute(turn, 1));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

const spot = new Vector3();
const turn = new Quaternion();
const lean = new Quaternion();
const size = new Vector3();
const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(0, 0, 1);

/** The old cistern: a scene of its own with its own light, which replaces the city below ground. */
export class HallView {
  readonly scene = new Scene();
  readonly light: HallLight;
  readonly origin: { x: number; y: number; z: number };
  private readonly root = new Group();
  private readonly pipeline: HallPipeline;
  private readonly water: HallWater;
  private readonly drops: HallDrops;
  private readonly state = new StoneState();
  private readonly cabin = new Group();
  private readonly seeds: Mesh[] = [];
  private readonly halo: ReturnType<typeof createHalo>;
  private readonly open = uniform(0);
  private readonly renderer: WebGPURenderer;
  private readonly camera: PerspectiveCamera;
  private readonly events: HallViewEvents;
  private reward = Number.POSITIVE_INFINITY;
  private given = SEEDS;
  private ripple = 0;
  private readonly last = { x: 0, z: 0 };

  constructor(
    renderer: WebGPURenderer,
    camera: PerspectiveCamera,
    surfaces: MaterialLibrary,
    ground: number,
    data: HallData,
    options: Pick<PipelineOptions, 'occlusion' | 'shafts' | 'bloom' | 'effectScale'>,
    events: HallViewEvents,
  ) {
    this.renderer = renderer;
    this.camera = camera;
    this.events = events;
    this.origin = hallOrigin(ground);
    const { origin, root, scene, state } = this;
    const light = (this.light = new HallLight(data));
    light.origin.value.set(origin.x, origin.y, origin.z);
    root.position.set(origin.x, origin.y, origin.z);
    scene.add(root);
    scene.background = new Color(0x000000);

    const stone = stoneMaterial(light, surfaces);
    const geometry = (name: PartName): BufferGeometry => lay(data.parts[name]);
    const add = (name: PartName, material: Material): Mesh => {
      const mesh = new Mesh(geometry(name), material);
      mesh.name = `cistern ${name}`;
      root.add(mesh);
      return mesh;
    };
    add('hall', stone);
    add('roots', stone);
    add('pictures', mosaicMaterial(light, paintDome(), paintPictures()));

    const scatter = (name: PartName, material: Material, places: readonly Matrix4[]) => {
      if (places.length === 0) return undefined;
      const mesh = new InstancedMesh(geometry(name), material, places.length);
      places.forEach((place, i) => mesh.setMatrixAt(i, place));
      mesh.name = `cistern ${name}`;
      mesh.computeBoundingSphere();
      root.add(mesh);
      return mesh;
    };
    const at = (x: number, y: number, z: number, yaw = 0, scale = 1): Matrix4 =>
      new Matrix4().compose(
        spot.set(x, y, z),
        turn.setFromAxisAngle(UP, yaw),
        size.set(scale, scale, scale),
      );

    // Neighbours always have different capitals.
    for (const kind of [0, 1, 2, 3] as const)
      scatter(
        `column${kind}`,
        stone,
        COLUMNS.filter(({ x, z }) => {
          const [i, k] = [Math.round(x / BAY + 3.5), Math.round(z / BAY + 3.5)];
          return (i + 2 * k + (k >> 1)) % 4 === kind;
        }).map(({ x, z }, i) => at(x, 0, z, ((i * 7) % 4) * (Math.PI / 2))),
      );
    const arches: Matrix4[] = [];
    for (let line = -3.5; line <= 3.5; line++)
      for (let i = -4; i <= 4; i++) {
        // The dome stands free above the middle.
        if (Math.abs(line) === 0.5 && Math.abs(i) <= 1) continue;
        arches.push(at(i * BAY, 0, line * BAY), at(line * BAY, 0, i * BAY, Math.PI / 2));
      }
    scatter('arch', stone, arches);
    const bays: Record<'vault' | 'well' | 'shaft', Matrix4[]> = { vault: [], well: [], shaft: [] };
    for (let i = -4; i <= 4; i++)
      for (let k = -4; k <= 4; k++) {
        if (Math.max(Math.abs(i), Math.abs(k)) < 2) continue;
        const [x, z] = [i * BAY, k * BAY];
        const kind =
          x === LIFT.x && z === LIFT.z
            ? 'shaft'
            : WELLS.some((well) => well.x === x && well.z === z)
              ? 'well'
              : 'vault';
        bays[kind].push(at(x, 0, z, (((i * 5 + k * 3) & 3) * Math.PI) / 2));
      }
    for (const kind of ['vault', 'well', 'shaft'] as const) scatter(kind, stone, bays[kind]);

    // A round piece of sky closes every well.
    const sky = new InstancedMesh(
      new CircleGeometry(1, 40).rotateX(Math.PI / 2),
      skyMaterial(light),
      WELLS.length,
    );
    WELLS.forEach(({ x, z, r, top }, i) => sky.setMatrixAt(i, at(x, top + 5.6, z, 0, r)));
    sky.computeBoundingSphere();
    root.add(sky);

    scatter(
      'lamp',
      stone,
      LAMPS.map(({ x, y, z }, i) => at(x, y, z, i)),
    );
    const orbs = new InstancedMesh(
      new SphereGeometry(0.2, 24, 16),
      orbMaterial(light),
      LAMPS.length,
    );
    LAMPS.forEach(({ x, y, z }, i) => orbs.setMatrixAt(i, at(x, y, z)));
    orbs.computeBoundingSphere();
    root.add(orbs);

    const glowing = mushroomMaterial(light);
    for (const kind of [0, 1, 2, 3] as const) {
      const list = MUSHROOMS.filter((one) => one.kind === kind);
      const mesh = scatter(
        `mushroom${kind}`,
        glowing,
        list.map(({ x, y, z, yaw, tilt, size: scale }) =>
          new Matrix4().compose(
            spot.set(x, y, z),
            turn.setFromAxisAngle(UP, yaw).multiply(lean.setFromAxisAngle(SIDE, tilt)),
            size.set(scale, scale, scale),
          ),
        ),
      );
      if (!mesh) continue;
      const tones = new Float32Array(list.flatMap(({ color }) => color));
      const seeds = new Float32Array(list.map((_, i) => (i * 0.618034) % 1));
      mesh.geometry.setAttribute('tone', new InstancedBufferAttribute(tones, 3));
      mesh.geometry.setAttribute('seed', new InstancedBufferAttribute(seeds, 1));
    }
    scatter(
      'fern',
      fernMaterial(light),
      FERNS.map(({ x, y, z, yaw, size: scale }) => at(x, y, z, yaw, scale)),
    );

    add('stones', crystalMaterial(light, state));
    add('collars', goldMaterial(light));
    add('channels', channelMaterial(light, state));
    PETALS.forEach((row, k) => {
      const mesh = new Mesh(
        wreath(data.parts[`petal${k as 0 | 1 | 2}`], row.count, k * 0.5),
        petalMaterial(light, this.open, row),
      );
      mesh.position.y = BUD_FOOT;
      mesh.frustumCulled = false;
      root.add(mesh);
    });
    const heart = new Mesh(new SphereGeometry(0.2, 32, 24), this.heartMaterial());
    heart.position.y = BUD_FOOT + 0.62;
    this.halo = createHalo(light, 4.6);
    this.halo.mesh.position.copy(heart.position);
    root.add(heart, this.halo.mesh);

    this.cabin.position.set(LIFT.x, 0, LIFT.z);
    const glass = new Mesh(geometry('glass'), glassMaterial(light));
    glass.renderOrder = 3;
    this.cabin.add(new Mesh(geometry('cabin'), stone), glass);
    root.add(this.cabin);

    const seed = this.seedMaterial();
    const shape = buildSeed();
    for (let i = 0; i < SEEDS; i++) {
      const mesh = new Mesh(shape, seed);
      mesh.visible = false;
      this.seeds.push(mesh);
      root.add(mesh);
    }

    this.water = new HallWater(light, surfaces, origin.y);
    this.drops = new HallDrops(light, (x, z, strength) => {
      this.water.touch(x, z, strength);
      events.drop(x, z);
    });
    root.add(this.water.mesh, this.drops.mesh, createSpores(light, 520), ...createWorms(light));
    root.updateMatrixWorld(true);
    this.pipeline = new HallPipeline(renderer, scene, camera, light, options);
  }

  /** Builds everything for the GPU, so that nothing stutters when the hall comes into view. */
  async prepare(): Promise<void> {
    const { renderer, scene, camera, root } = this;
    // The camera is still in the city. What it doesn't see would not be prepared.
    const hidden: Object3D[] = [];
    root.traverse((object) => {
      if (object.frustumCulled) hidden.push(object);
      object.frustumCulled = false;
    });
    // The seeds come later, but they must not stop the wave of light with their first picture.
    for (const seed of this.seeds) seed.visible = true;
    await this.pipeline.prepare(renderer);
    await this.water.prepare(renderer, scene, camera);
    for (const object of hidden) object.frustumCulled = true;
    for (const seed of this.seeds) seed.visible = false;
  }

  private heartMaterial(): MeshBasicNodeMaterial {
    const material = new MeshBasicNodeMaterial();
    material.colorNode = Fn(() => {
      const facing = normalWorld
        .dot(vec3(0, 1, 0))
        .mul(0.2)
        .add(0.9);
      return vec4(vec3(1, 0.62, 0.22).mul(facing).mul(this.halo.power.mul(2.2).add(0.7)), 1);
    })() as never;
    return material;
  }

  private seedMaterial(): MeshBasicNodeMaterial {
    const material = new MeshBasicNodeMaterial({ side: 2 });
    material.colorNode = Fn(() => {
      const leaf = attribute<'float'>('leaf', 'float');
      const place = this.light.place.toVar();
      const pulse = sin(this.light.time.mul(3).add(place.y.mul(6)))
        .mul(0.2)
        .add(0.9);
      const lit = this.light.shade(
        { albedo: vec3(0.9, 0.6, 0.25), normal: normalWorld, roughness: float(0.3) },
        place,
      );
      const inside = mix(vec3(1, 0.5, 0.1), vec3(0.45, 1, 0.3), smoothstep(0.01, 0.2, leaf));
      return vec4(lit.mul(0.5).add(inside.mul(pulse).mul(2.4)), 1);
    })() as never;
    return material;
  }

  /** 0 is black, 1 is the normal picture. */
  set exposure(value: number) {
    this.pipeline.exposure.value = value;
  }

  /** Lets a stone flash, and its sound run along the channels. */
  strike(index: number, sings: boolean): void {
    this.state.strikes[index] = sings ? 1 : 0.25;
    if (!sings) return;
    CHANNELS.forEach(([a, b], k) => {
      if (a !== index && b !== index) return;
      const channel = this.state.channels[k]!;
      channel.y = a === index ? 1 : -1;
      channel.z = 1;
      channel.w = -0.1;
    });
  }

  /** The hall wakes up in a wave from the middle, and gives its seeds. */
  wake(): void {
    this.light.front.value = 0;
    this.reward = 0;
    this.given = 0;
  }

  /** Shows a state at once, for a restored game or a new one. */
  settle(choir: Choir): void {
    this.light.front.value = choir.solved ? AWAKE : -10;
    this.reward = Number.POSITIVE_INFINITY;
    this.given = SEEDS;
    this.open.value = choir.solved ? 1 : 0;
    STONES.forEach((_, i) => (this.state.levels[i] = choir.left[i]!));
  }

  /** Seeds that are still on their way to the player. */
  get waiting(): number {
    return SEEDS - this.given;
  }

  /** A foot that touches the water. */
  wade(x: number, z: number, strength: number): void {
    this.water.touch(x, z, strength);
  }

  /** `lift` is the height of the cabin, and `player` the place of the feet in the hall. */
  update(
    delta: number,
    choir: Choir,
    lift: number,
    player: { x: number; y: number; z: number },
    dusk: number,
  ): void {
    const { light, state, open } = this;
    const time = (light.time.value += delta);
    const share = 1 - Math.exp(-delta * 5);
    STONES.forEach(({ rings, color }, i) => {
      const left = choir.left[i]!;
      const level = state.levels[i]!;
      // Light rushes in from below and drains slowly.
      state.levels[i] =
        left > level
          ? Math.min(left, level + delta * Math.max(6, rings * 2.2))
          : Math.max(left, level - delta * 1.7);
      const strike = (state.strikes[i] = Math.max(0, state.strikes[i]! - delta * 1.5));
      const answers = !choir.solved && choir.answers(i) && choir.left[i]! < rings ? 1 : 0;
      state.ready[i] = lerp(state.ready[i]!, answers, share);
      const full = state.levels[i]! / rings;
      light.colors[1 + i]!.setHex(color).multiplyScalar(
        (full > 0 ? 2.5 + 8 * full : 0) * (1 + strike * 1.6) + strike * 4,
      );
    });
    CHANNELS.forEach(([a, b], k) => {
      const channel = state.channels[k]!;
      const { last } = choir;
      const flows = !choir.solved && last !== undefined && (a === last || b === last);
      if (flows) channel.y = a === last ? 1 : -1;
      channel.x = lerp(channel.x, flows ? 1 : 0, share);
      channel.z = Math.max(0, channel.z - delta * 0.75);
      channel.w += delta * 1.15;
    });

    const { front } = light;
    if (front.value >= 0 && front.value < AWAKE) front.value += WAVE * delta;
    const awake = clamp(front.value / 14, 0, 1);
    const hope = choir.sounding / STONES.length;
    // The bud loosens a little with every stone that sings.
    const wide = choir.solved ? soft(0, 1, clamp(front.value / 20, 0, 1)) : 0.03 + hope * 0.17;
    open.value = lerp(open.value, wide, 1 - Math.exp(-delta * (choir.solved ? 1.6 : 2.5)));
    const breath = 1 + 0.06 * Math.sin(time * 1.3);
    light.colors[0]!.copy(GOLD).multiplyScalar((9 + hope * 5 + awake * 11) * breath);
    this.halo.power.value = 0.1 + hope * 0.08 + awake * 0.16;

    this.cabin.position.y = lift;
    light.lantern.value = lift + CABIN + 0.06;
    // The walls of the shaft are close, so little light is enough there.
    const shaft = soft(2.5, 8, lift);
    light.colors[7]!.copy(LANTERN).multiplyScalar(lerp(13, 2.6, shaft));
    light.day.value = lerp(1, 0.32, dusk);
    light.dayColor.value.setRGB(lerp(0.78, 0.5, dusk), lerp(0.95, 0.68, dusk), 1);

    this.updateSeeds(delta, time, player);
    const { last } = this;
    const moved = Math.hypot(player.x - last.x, player.z - last.z);
    if (player.y < -0.2 && moved > 0.01) {
      this.ripple += moved;
      if (this.ripple > 0.55) {
        this.ripple = 0;
        this.water.touch(player.x, player.z, 0.85);
      }
    }
    last.x = player.x;
    last.z = player.z;
    this.drops.update(delta, player, (x, z) => floorAt(x, z) === BED);
    this.water.update(delta, time, player);
  }

  private updateSeeds(delta: number, time: number, player: { x: number; y: number; z: number }) {
    if (this.given >= SEEDS) return;
    this.reward += delta;
    this.seeds.forEach((seed, i) => {
      const since = this.reward - 1.2;
      const rise = soft(0, 1, clamp(since / RISE, 0, 1));
      const flight = clamp((since - RISE - 1.2 - i * 0.75) / FLIGHT, 0, 1);
      const a = time * 0.9 + (i / SEEDS) * Math.PI * 2;
      const r = 0.25 + rise * 0.75;
      seed.visible = since > 0 && flight < 1;
      const eased = flight * flight;
      seed.position.set(
        lerp(Math.cos(a) * r, player.x, eased),
        lerp(BUD_FOOT + 0.5 + rise * 1.5 + Math.sin(time * 2 + i) * 0.06, player.y + 1.1, eased),
        lerp(Math.sin(a) * r, player.z, eased),
      );
      seed.rotation.y = time * 1.4 + i;
      seed.scale.setScalar((0.4 + 0.8 * rise) * (1 - 0.6 * eased));
      if (flight >= 1 && i === this.given) {
        this.given++;
        this.events.seed(i);
      }
    });
  }

  render(): void {
    this.water.mirror(this.renderer, this.scene, this.camera, 0.5);
    this.pipeline.render();
  }

  dispose(): void {
    this.pipeline.dispose();
    this.water.dispose();
    this.light.dispose();
  }
}

/** Calculates the geometry and the light of the hall next to the main thread. */
export function loadHall(): Promise<HallData> {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    worker.addEventListener('message', ({ data }: MessageEvent<HallData>) => {
      worker.terminate();
      resolve(data);
    });
    worker.addEventListener('error', (event) => {
      worker.terminate();
      reject(new Error(event.message));
    });
    worker.postMessage(0);
  });
}
