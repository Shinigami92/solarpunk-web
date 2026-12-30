import { attribute, float, Fn, positionGeometry, positionPrevious, uniform, vec3 } from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Scene,
  Vector3,
  type Material,
  type Object3D,
  type PerspectiveCamera,
  type WebGPURenderer,
} from 'three/webgpu';
import type { RootPlan } from '../../core/bridge.ts';
import type { Roots } from '../../gameplay/roots.ts';
import { clamp, lerp, Random, smoothstep } from '../../world/random.ts';
import { beside, CAVE_MUSHROOMS, rideFrames } from '../../world/roots/cave.ts';
import type { RootsData } from '../../world/roots/data.ts';
import { PLAN, STONE_TURN, STRAND } from '../../world/roots/forms.ts';
import {
  EMERGE,
  ISLAND,
  LANDING,
  pillarLine,
  PILLARS,
  RIDE_LENGTH,
  rideAt,
  shoreAt,
  STONE,
} from '../../world/roots/layout.ts';
import { lay } from '../cistern/head.ts';
import { mushroomMaterial } from '../cistern/materials.ts';
import { HallPipeline } from '../cistern/pipeline.ts';
import type { MaterialLibrary } from '../materials/index.ts';
import type { PipelineOptions } from '../pipeline.ts';
import { Beam, createMotes, createThreads, Darts, Orb, Rise } from './air.ts';
import { Lake } from './lake.ts';
import { RootLight } from './light.ts';
import {
  BLUE,
  blossomMaterial,
  caveMaterial,
  flowerMaterial,
  GOLD,
  islandMaterial,
  planMaterial,
  plateMaterial,
  strandMaterial,
  veinMaterial,
} from './materials.ts';
import { PlanPicture } from './plan.ts';
import { crest, DOWN, ISLES, STRANDS, StrandState } from './strands.ts';

const UP = new Vector3(0, 1, 0);
const WARM = [1, 0.6, 0.24] as const;
/** Everything large that hides something, or is hidden, from near to far. */
const FAR = [
  'living roots',
  'islands',
  'great roots',
  'plan of the roots',
  'fine roots',
  'root cave',
];
/** Blossoms on one strand. */
const BLOSSOMS = 22;

/** Any typed arrays as the attributes of a geometry. */
function geometryOf(
  parts: Record<string, readonly [data: Float32Array, size: number]>,
  index: Uint32Array,
  count?: number,
): BufferGeometry {
  const geometry = count === undefined ? new BufferGeometry() : new InstancedBufferGeometry();
  for (const [name, [data, size]] of Object.entries(parts))
    geometry.setAttribute(name, new BufferAttribute(data, size));
  geometry.setIndex(new BufferAttribute(index, 1));
  if (geometry instanceof InstancedBufferGeometry) geometry.instanceCount = count!;
  return geometry;
}

/** Moves softly to a goal, in about `seconds`. */
const ease = (from: number, to: number, delta: number, seconds: number): number =>
  lerp(from, to, 1 - Math.exp((-3 * delta) / seconds));

/** The root hall: a scene of its own with its own light, which replaces the city below ground. */
export class RootsView {
  readonly scene = new Scene();
  readonly light: RootLight;
  readonly origin: { x: number; y: number; z: number };
  private readonly root = new Group();
  private readonly pipeline: HallPipeline;
  private readonly lake: Lake;
  private readonly state = new StrandState();
  private readonly plate = new Group();
  private readonly plan = new PlanPicture();
  private readonly orb: Orb;
  private readonly beam: Beam;
  private readonly sparks: Rise;
  private readonly darts: Darts;
  private readonly lotus: Mesh;
  private readonly bloom = uniform(0);
  private readonly blossoms: {
    mesh: Mesh;
    seats: InstancedBufferAttribute;
    strands: InstancedBufferAttribute;
  }[] = [];
  private readonly renderer: WebGPURenderer;
  private readonly camera: PerspectiveCamera;
  private readonly leader = rideFrames(0, RIDE_LENGTH, 1).map((frame) => beside(frame, 1.3, 1));
  private readonly ahead = new Vector3();
  private readonly wish = new Vector3();
  /** Strands that have drunk since the last frames, and how long ago. */
  private readonly since = new Float32Array(STRANDS).fill(99);
  private shown: unknown;
  private drip = 1;
  private readonly rng = new Random(31);
  private joyful = 0;
  private rising = 0;
  private last = 'play';

  constructor(
    renderer: WebGPURenderer,
    camera: PerspectiveCamera,
    surfaces: MaterialLibrary,
    origin: { x: number; y: number; z: number },
    data: RootsData,
    options: Pick<PipelineOptions, 'occlusion' | 'shafts' | 'bloom' | 'effectScale'>,
  ) {
    this.renderer = renderer;
    this.camera = camera;
    this.origin = origin;
    const { root, scene, state } = this;
    const light = (this.light = new RootLight(data.glow));
    light.origin.value.set(origin.x, origin.y, origin.z);
    root.position.set(origin.x, origin.y, origin.z);
    scene.add(root);
    scene.background = new Color(0x000000);
    const add = (geometry: BufferGeometry, material: Material, name: string): Mesh => {
      const mesh = new Mesh(geometry, material);
      mesh.name = name;
      mesh.frustumCulled = false;
      root.add(mesh);
      return mesh;
    };

    const { cave, pillars, fine, strand, island, frame } = data;
    add(
      geometryOf(
        {
          position: [cave.position, 3],
          normal: [cave.normal, 3],
          bed: [cave.bed, 2],
          shade: [cave.shade, 3],
        },
        cave.index,
      ),
      caveMaterial(light, surfaces),
      'root cave',
    );
    const veined = (mesh: typeof fine, count?: number): BufferGeometry =>
      geometryOf(
        {
          position: [mesh.position, 3],
          normal: [mesh.normal, 3],
          uv: [mesh.uv, 2],
          vein: [mesh.vein, 4],
        },
        mesh.index,
        count,
      );
    add(veined(pillars), veinMaterial(light, 1, 0.12), 'great roots');
    add(veined(fine), veinMaterial(light, 2.6, 0.5), 'fine roots');

    const numbers = (count: number): InstancedBufferAttribute =>
      new InstancedBufferAttribute(
        new Float32Array(count).map((_, i) => i),
        1,
      );
    const ways = veined(strand, STRANDS);
    ways.setAttribute('strand', numbers(STRANDS));
    add(ways, strandMaterial(light, state), 'living roots');
    const isles = veined(island, ISLES);
    isles.setAttribute('isle', numbers(ISLES));
    add(isles, islandMaterial(light, state), 'islands');

    const petals = ({ position, normal, uv, hinge, index }: typeof data.flower, count: number) =>
      geometryOf(
        { position: [position, 3], normal: [normal, 3], uv: [uv, 2], hinge: [hinge, 2] },
        index,
        count,
      );
    const flowers = petals(data.flower, ISLES);
    flowers.setAttribute('isle', numbers(ISLES));
    add(flowers, flowerMaterial(light, state), 'flowers');
    for (const color of [0, 1] as const) {
      const geometry = petals(color ? data.pointed : data.round, 0);
      const seats = new InstancedBufferAttribute(new Float32Array(STRANDS * BLOSSOMS * 4), 4);
      const strands = new InstancedBufferAttribute(new Float32Array(STRANDS * BLOSSOMS), 1);
      geometry.setAttribute('seat', seats);
      geometry.setAttribute('strand', strands);
      const mesh = add(geometry, blossomMaterial(light, state, color), `blossoms ${color}`);
      this.blossoms.push({ mesh, seats, strands });
    }

    const glowing = mushroomMaterial(light);
    const spot = new Vector3();
    const turn = new Quaternion();
    const lean = new Quaternion();
    const size = new Vector3();
    const side = new Vector3(0, 0, 1);
    data.mushrooms.forEach((shape, kind) => {
      const list = CAVE_MUSHROOMS.filter((one) => one.kind === kind);
      const mesh = new InstancedMesh(lay(shape), glowing, list.length);
      list.forEach(({ x, y, z, yaw, tilt, size: scale }, i) =>
        mesh.setMatrixAt(
          i,
          new Matrix4().compose(
            spot.set(x, y, z),
            turn.setFromAxisAngle(UP, yaw).multiply(lean.setFromAxisAngle(side, tilt)),
            size.set(scale, scale, scale),
          ),
        ),
      );
      mesh.geometry.setAttribute(
        'tone',
        new InstancedBufferAttribute(new Float32Array(list.flatMap(({ color }) => color)), 3),
      );
      mesh.geometry.setAttribute(
        'seed',
        new InstancedBufferAttribute(new Float32Array(list.map((_, i) => (i * 0.618034) % 1)), 1),
      );
      mesh.frustumCulled = false;
      root.add(mesh);
    });

    const stone = add(veined(frame), planMaterial(light, this.plan.texture), 'plan of the roots');
    stone.position.set(STONE.x, shoreAt(STONE.x, STONE.z), STONE.z);
    stone.rotation.y = STONE_TURN;

    this.plate.add(new Mesh(lay(data.plate), plateMaterial(light, surfaces)));
    root.add(this.plate);

    // The flower that carries the player is one from the islands, wide open.
    const carrier = flowerMaterial(light, state);
    const hinge = attribute<'vec2'>('hinge', 'vec2');
    carrier.positionNode = Fn(() => {
      const lift = hinge.y.mul(this.bloom).mul(1.12);
      const p = positionGeometry;
      const x = p.x.mul(lift.cos()).add(p.y.mul(lift.sin()));
      const y = p.y.mul(lift.cos()).sub(p.x.mul(lift.sin()));
      const a = hinge.x.add(light.time.mul(0.12));
      const place = vec3(
        x.mul(a.cos()).sub(p.z.mul(a.sin())),
        y,
        x.mul(a.sin()).add(p.z.mul(a.cos())),
      )
        .mul(this.bloom.mul(1.25).add(float(0.15)))
        .toVar();
      positionPrevious.assign(place);
      return place;
    })() as never;
    const single = petals(data.flower, 1);
    single.setAttribute('isle', new InstancedBufferAttribute(new Float32Array([ISLES - 1]), 1));
    this.lotus = add(single, carrier, 'flying flower');

    this.orb = new Orb(light);
    this.beam = new Beam(light);
    this.sparks = new Rise(light);
    this.darts = new Darts(light, state, STRANDS);
    this.lake = new Lake(light, origin.y);
    root.add(
      this.lake.mesh,
      createMotes(light, 900),
      ...createThreads(light, data.threads),
      this.darts.mesh,
      this.beam.mesh,
      this.sparks.mesh,
      ...this.orb.meshes,
    );
    // What is near comes first, so that nobody calculates the light on the rock behind it.
    for (const [i, name] of FAR.entries())
      for (const mesh of root.children) if (mesh.name === name) mesh.renderOrder = i - FAR.length;
    root.updateMatrixWorld(true);
    this.pipeline = new HallPipeline(renderer, scene, camera, light, options);
  }

  /** Builds everything for the GPU, so that nothing stutters when the hall comes into view. */
  async prepare(): Promise<void> {
    const { renderer, scene, camera, root } = this;
    // The camera is still in the city. What it doesn't see would not be prepared.
    const hidden: Object3D[] = [];
    const away: Object3D[] = [];
    root.traverse((object) => {
      if (object.frustumCulled) hidden.push(object);
      if (!object.visible) away.push(object);
      object.frustumCulled = false;
      object.visible = true;
    });
    await this.pipeline.prepare(renderer);
    await this.lake.prepare(renderer, scene, camera);
    for (const object of hidden) object.frustumCulled = true;
    for (const object of away) object.visible = false;
  }

  /** 0 is black, 1 is the normal picture. */
  set exposure(value: number) {
    this.pipeline.exposure.value = value;
  }

  /** Rings on the water, for example when something falls into it. */
  touch(x: number, z: number, strength: number): void {
    this.lake.touch(x, z, strength);
  }

  /** Puts new roots into the lake. */
  private lay(roots: Roots): void {
    const { state } = this;
    const { walk, paths } = roots;
    this.shown = walk;
    state.lay(walk.level, paths.ground);
    this.since.fill(99);
    const counts = [0, 0];
    state.strands.forEach(({ jetty, twin, half, color, length }, k) => {
      if (jetty) return;
      const { seats, strands } = this.blossoms[color]!;
      for (let n = 0; n < BLOSSOMS; n++) {
        const i = counts[color]!++;
        const left = n % 2 ? 1 : -1;
        // The strands of a twin root carry their buds outside.
        const side = twin && n % 4 > 0 ? (half ? 1 : -1) : left;
        const share = 0.19 + (0.62 * (n + 0.5 + this.rng.range(-0.3, 0.3))) / BLOSSOMS;
        // They grow on the slender roots along the edge, see `buildStrand`.
        const rail = 0.61 + 0.055 * Math.cos(share * STRAND * 2.1 + side);
        seats.setXYZW(
          i,
          share,
          side * rail,
          this.rng.range(0.6, 1.05) * (9 / Math.max(9, length)),
          this.rng.range(0, 6.28),
        );
        strands.setX(i, k);
      }
    });
    this.blossoms.forEach(({ mesh, seats, strands }, color) => {
      seats.needsUpdate = strands.needsUpdate = true;
      (mesh.geometry as InstancedBufferGeometry).instanceCount = counts[color]!;
      mesh.visible = counts[color]! > 0;
    });
    this.darts.lay(state.strands.flatMap(({ arrow }, k) => (arrow ? [k] : [])));
  }

  /** Shows a state at once, for a restored game or a new one. */
  settle(roots: Roots): void {
    this.lay(roots);
    this.move(100, roots);
  }

  /** Moves all roots and islands to where the riddle wants them. */
  private move(delta: number, roots: Roots): void {
    const { state, since } = this;
    const { walk, paths, drink, held, hint, sunk } = roots;
    const { ways } = paths.ground;
    const sinks = sunk > 0.02;
    state.strands.forEach(({ way, half, twin, jetty }, k) => {
      const one = ways[way]!;
      const root = one.index;
      const [d, s, m, f] = [state.drink[k]!, state.sign[k]!, state.more[k]!, state.form[k]!];
      const done = jetty ? 0 : walk.level.roots[root]!.strands - walk.left[root]!;
      const full = !jetty && done > half;
      const next = !jetty && done === half;
      since[k] = full ? since[k]! + delta : 0;
      const drinks = drink?.way === way && next;
      if (drinks) {
        d.w = one.a === walk.at ? 0 : 1;
        d.z = Math.max(0.004, ease(d.z, drink!.share, delta, 0.16));
      } else if (full) d.z = ease(d.z, 1, delta, 0.35);
      else d.z = d.z < 0.006 ? 0 : ease(d.z, 0, delta, 0.5);
      d.y = ease(d.y, full && since[k]! > 0.12 ? 1 : 0, delta, full ? 0.5 : 0.9);
      const rises = full && since[k]! > 0.4 && !sinks;
      d.x = ease(d.x, rises ? 1 : 0, delta, rises ? 2.6 : 1.8);
      // What is left of a twin moves to the middle.
      const alone = twin && done === 1 && half === 1;
      if (twin) {
        f.w = ease(f.w, alone ? 0 : half ? 0.36 : -0.36, delta, 1.2);
        m.x = ease(m.x, alone ? 1 : 0.56, delta, 1.2);
      }
      const touches = !jetty && walk.at !== undefined && walk.touches(root);
      let open = 0;
      if (!walk.asleep && !walk.solved && !jetty && !full)
        open = held && next && walk.refuses(root) === undefined ? 1 : touches && next ? -1 : -0.6;
      s.y = ease(s.y, open, delta, 0.6);
      if (open > 0) m.w = one.a === walk.at ? 0 : 1;
      m.y = ease(m.y, hint.root === root && next ? 1 : 0, delta, 0.5);
      // They come and go one after another.
      m.z = clamp(sunk * 1.35 - s.w * 0.35, 0, 1);
    });
    const reached = new Set<number>();
    if (!walk.asleep) {
      reached.add(walk.at!);
      for (const root of walk.way) {
        const { a, b } = walk.level.roots[root]!;
        reached.add(a).add(b);
      }
    }
    paths.ground.islands.forEach((_, i) => {
      const [isle, mark] = [state.isle[i]!, state.mark[i]!];
      const here = walk.at === i && !walk.solved;
      const open = walk.solved ? 1 : here ? 0.85 : reached.has(i) ? 0.55 : 0;
      isle.z = ease(isle.z, sinks ? 0 : open, delta, 1.6);
      isle.w = ease(isle.w, walk.solved ? 1 : here ? 0.8 : reached.has(i) ? 0.35 : 0, delta, 0.9);
      mark.x = ease(mark.x, hint.island === i ? 1 : 0, delta, 0.6);
      const deep = mark.y;
      mark.y = clamp(sunk * 1.35 - mark.w * 0.35, 0, 1);
      // The water closes over an island, or opens for it.
      if (deep > 0.13 !== mark.y > 0.13) this.lake.touch(isle.x, isle.y, 1.6);
      mark.z = ease(mark.z, here ? 1 : 0, delta, 0.5);
    });
  }

  /** Lamps of this frame, the strongest first. */
  private shine(roots: Roots): void {
    const { light, state, orb } = this;
    const { seen: feet, metres, place } = roots;
    light.clear();
    const { x, y, z } = orb.place;
    light.lamp(x, y, z, 1.1, WARM, orb.power.value * 4.6);
    if (place !== 'below') {
      // The leading root lights the shaft around the plate.
      for (const far of [1, -3, 5, 10, -8, 16]) {
        const m = metres + far;
        if (m < 0 || m > RIDE_LENGTH) continue;
        const [lx, ly, lz] = this.leader[Math.min(this.leader.length - 1, Math.round(m))]!;
        const fade = 1 - smoothstep(EMERGE - 2, EMERGE + 6, m) * 0.7;
        // Blue light from the side walls between the golden one of the leading root
        const blue = far === 5 || far === -8;
        light.lamp(lx, ly, lz, 0.9, blue ? BLUE : GOLD, (blue ? 3.4 : 1.7) * fade);
      }
      light.lamp(feet.x, feet.y + 0.25, feet.z, 0.6, WARM, 0.5);
    } else light.lamp(LANDING.x, shoreAt(LANDING.x, LANDING.z) + 0.3, LANDING.z, 0.6, WARM, 0.6);
    // Bloomed roots come before those that sleep.
    const lit = state.strands
      .map(({ color, jetty }, k) => ({
        k,
        color,
        jetty,
        power: state.drink[k]!.y * (1 - state.more[k]!.z),
      }))
      .filter(({ power, jetty }) => power > 0.02 && !jetty)
      .toSorted((a, b) => b.power - a.power);
    for (const { k, color, power } of lit) {
      const [lx, ly, lz] = crest(state, k, 0.5);
      light.lamp(
        lx,
        ly - 0.25,
        lz,
        1.5,
        color ? BLUE : GOLD,
        power * (color ? 5.5 : 4) * (1 + this.joyful * 0.35),
      );
    }
    roots.paths.ground.islands.forEach(({ x: ix, z: iz }, i) => {
      const [isle, mark] = [state.isle[i]!, state.mark[i]!];
      const power = (0.5 + isle.w * 2.6) * (1 - mark.y);
      light.lamp(ix, ISLAND.y + 0.95 - mark.y * DOWN, iz, 0.55, GOLD, power);
    });
    light.lamp(STONE.x * 0.975, shoreAt(STONE.x, STONE.z) + 1.9, STONE.z * 0.975, 0.6, WARM, 0.55);
    const { position } = this.camera;
    const { origin } = this;
    light.finish({ x: position.x - origin.x, y: position.y - origin.y, z: position.z - origin.z });
  }

  update(delta: number, roots: Roots, plan: RootPlan): void {
    const { light, orb, camera, origin, ahead, wish, state } = this;
    const { walk, held, seen: feet, phase, flying, time, metres } = roots;
    light.time.value += delta;
    if (this.shown !== walk) this.lay(roots);
    this.move(delta, roots);
    this.plan.show(plan);

    // The light hangs beside the right hand, or waits above the flower where it is.
    ahead.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const flat = Math.hypot(ahead.x, ahead.z) || 1;
    const [fx, fz] = [ahead.x / flat, ahead.z / flat];
    const t = light.time.value;
    const spot = walk.at === undefined ? undefined : roots.paths.ground.islands[walk.at]!;
    if (held) {
      wish.set(
        camera.position.x - origin.x + fx * 0.95 - fz * 0.5,
        camera.position.y - origin.y - 0.42 + Math.sin(t * 1.9) * 0.035 + ahead.y * 0.55,
        camera.position.z - origin.z + fz * 0.95 + fx * 0.5,
      );
    } else if (phase === 'joy' || walk.solved)
      wish.set(spot?.x ?? 0, ISLAND.y + 2 + clamp(time - 0.5, 0, 9) * 2.4, spot?.z ?? 0);
    else wish.set(spot?.x ?? 0, ISLAND.y + 1.55 + Math.sin(t * 1.3) * 0.08, spot?.z ?? 0);
    const jump = orb.power.value < 0.03 || orb.place.distanceTo(wish) > 12;
    if (jump) orb.place.copy(held ? wish.clone().setY(ISLAND.y + 1) : wish);
    else orb.place.lerp(wish, 1 - Math.exp(-delta * (held ? 11 : 3)));
    const glows = walk.at !== undefined && !walk.solved ? 1 : phase === 'joy' && time < 3 ? 1 : 0;
    orb.power.value = ease(orb.power.value, glows, delta, 0.7);
    for (const mesh of orb.meshes) mesh.visible = orb.power.value > 0.01;

    const island = roots.hint.island ?? -1;
    const hinted = roots.paths.ground.islands[island];
    this.beam.show(hinted?.x ?? 0, ISLAND.y, hinted?.z ?? 0, state.mark[Math.max(0, island)]!.x);

    const festive = walk.solved && (phase === 'joy' || (phase === 'carry' && time < 4.2));
    this.rising = ease(this.rising, festive ? 1 : 0, delta, 2.2);
    this.sparks.show(this.rising);
    if (phase === 'joy' && this.last !== 'joy')
      for (const { x: ix, z: iz } of roots.paths.ground.islands) this.lake.touch(ix, iz, 1.2);
    this.last = phase;
    this.joyful = ease(this.joyful, walk.solved ? (phase === 'play' ? 0.55 : 1) : 0, delta, 2.5);
    light.joy.value = this.joyful;
    // The light of a finished level runs over the walls to the great roots and up to the city.
    light.surge.value =
      phase === 'joy' || (phase === 'carry' && walk.solved)
        ? 78 - (time + (phase === 'carry' ? 5.6 : 0) - 0.6) * 15
        : -200;

    const fly = flying ?? 0;
    this.lotus.visible = flying !== undefined;
    this.bloom.value = smoothstep(0, 0.12, fly) * (1 - smoothstep(0.9, 1, fly));
    state.isle[ISLES - 1]!.set(0, 0, 1, 1);
    this.lotus.position.set(feet.x, feet.y - 0.52, feet.z);

    const [px, py, pz] = rideAt(metres);
    this.plate.position.set(px, py + 0.012, pz);
    this.shine(roots);

    // Now and then a drop falls from the ceiling.
    this.drip -= delta;
    if (this.drip < 0) {
      this.drip = this.rng.range(0.5, 2.2);
      const a = this.rng.range(0, 6.28);
      const r = 25 * Math.sqrt(this.rng.next());
      this.lake.touch(Math.cos(a) * r, Math.sin(a) * r, this.rng.range(0.25, 0.7));
    }
    this.lake.update(delta);
  }

  render(): void {
    this.lake.mirror(this.renderer, this.scene, this.camera, 0.5);
    this.pipeline.render();
  }

  dispose(): void {
    this.pipeline.dispose();
    this.lake.dispose();
    this.light.dispose();
    this.plan.texture.dispose();
  }
}

/** Places of the great roots at the height of the eyes, for pictures. */
export const pillarFeet = (): [number, number][] =>
  PILLARS.map((_, k) => [pillarLine(k)[6]![0], pillarLine(k)[6]![2]]);

/** Calculates the hall next to the main thread. */
export function loadRoots(): Promise<RootsData> {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    worker.addEventListener('message', ({ data }: MessageEvent<RootsData>) => {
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

/** Height of the middle of the plan, for whoever looks at it. */
export const PLAN_EYE = PLAN.y;
