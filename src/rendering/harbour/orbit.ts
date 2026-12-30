import { float, uniform, vec3 } from 'three/tsl';
import {
  DirectionalLight,
  Group,
  HalfFloatType,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  PMREMGenerator,
  PointLight,
  Scene,
  TorusGeometry,
  type PerspectiveCamera,
  RenderTarget,
  type WebGPURenderer,
} from 'three/webgpu';
import type { Harbour } from '../../gameplay/harbour.ts';
import type { SkyData } from '../../world/harbour/data.ts';
import { moved, SKY_PLANTS } from '../../world/harbour/gardens.ts';
import {
  CLIMBER,
  dockAt,
  ELEVATOR,
  lampsOf,
  orbitAt,
  RIDE,
  SKY,
  SKY_HIGH,
} from '../../world/harbour/layout.ts';
import { Actors } from '../../world/life/actors.ts';
import type { CityPlan } from '../../world/plan/plan.ts';
import { clamp, lerp, smoothstep as soft } from '../../world/random.ts';
import { PeopleView } from '../life/people.ts';
import type { MaterialLibrary } from '../materials/index.ts';
import type { PipelineOptions } from '../pipeline.ts';
import { castPlantShadows, PlantField } from '../plants/field.ts';
import type { PlantLibrary } from '../plants/library.ts';
import { Earth } from './earth.ts';
import { LastFlower } from './flower.ts';
import { Folk } from './folk.ts';
import { Mist } from './mist.ts';
import { ClimberModel, createClearGlass, place } from './parts.ts';
import { SkyPipeline } from './pipeline.ts';

/** Direction to the sun at the end of the tether, measured from +x towards +z. */
const SUN = 3.02;
/** Its height above the horizontal. The edge of the earth lies much lower, so evening never ends. */
const LOW_SUN = -0.055;
const LAMPS = 7;
/** Kilometres per second at which the answer of the towns runs along the coast. */
const ANSWER = 125;
const BANDS = 14;
const BAND_STEP = 46;

export interface OrbitOptions {
  occlusion: boolean;
  bloom: boolean;
  effectScale: number;
  shadows: number;
  plants: number;
}

/** Everything above the clouds: a scene of its own with the earth, the stars and the garden. */
export class OrbitView {
  readonly scene = new Scene();
  private readonly renderer: WebGPURenderer;
  private readonly camera: PerspectiveCamera;
  private readonly harbour: Harbour;
  private readonly pipeline: SkyPipeline;
  private readonly earth: Earth;
  private readonly sun = new DirectionalLight(0xffffff, 1);
  private readonly shine = new HemisphereLight(0x223355, 0x4477aa, 1);
  private readonly garden = new Group();
  /** Lamps never leave the scene, because every material would need another shader without them. */
  private readonly glow = new Group();
  private readonly climber: ClimberModel;
  private readonly mist: Mist;
  private readonly plants: PlantField;
  private readonly actors = new Actors();
  private readonly people: PeopleView;
  private readonly folk: Folk;
  private readonly flower = new LastFlower();
  private readonly flowerLight = new PointLight(0xffc070, 0, 16, 1.6);
  private readonly lamps: { light: PointLight; at: { x: number; y: number; z: number } }[];
  private readonly places = lampsOf('sky');
  private readonly bands: InstancedMesh;
  private readonly bandsPower = uniform(0);
  private readonly dusk = uniform(1);
  private readonly pmrem: PMREMGenerator;
  private readonly surroundings = new Scene();
  private readonly surroundEarth: Earth;
  private environment: RenderTarget | undefined;
  private lit = -99;
  private run = 0;
  /** Light of the day when the climber left the sea, 0 for the afternoon and 1 for the evening. */
  private began = 0;
  /** Clouds have the same colour on both sides of the change from the city to the sky. */
  private readonly cloudDusk = uniform(0);

  constructor(
    renderer: WebGPURenderer,
    camera: PerspectiveCamera,
    surfaces: MaterialLibrary,
    library: PlantLibrary,
    plan: CityPlan,
    harbour: Harbour,
    data: SkyData,
    options: OrbitOptions,
  ) {
    this.renderer = renderer;
    this.camera = camera;
    this.harbour = harbour;
    const { scene, garden, sun } = this;
    const structures = surfaces.createSurfaceMaterial({
      awake: float(1),
      dusk: this.dusk,
      power: float(1),
    });
    this.earth = new Earth(plan);
    scene.add(this.earth.mesh);
    const glass = createClearGlass(0xbfe4ff, 0.018, 0.24);
    place(data.garden, structures, garden);
    const panes = place(data.glass, glass, garden, false);
    panes.renderOrder = 12;
    this.climber = new ClimberModel(
      { climber: data.climber, glass: data.shell, doors: data.doors },
      structures,
      createClearGlass(),
    );
    this.mist = new Mist(this.cloudDusk);
    this.climber.group.add(this.mist.mesh);
    const tether = place(data.tether, structures, garden, false);
    tether.frustumCulled = false;
    const origin = { x: ELEVATOR.x, y: SKY_HIGH, z: ELEVATOR.z };
    this.climber.group.position.set(origin.x + CLIMBER.x, origin.y + 0.1, origin.z + CLIMBER.z);
    garden.position.set(origin.x, origin.y, origin.z);
    this.glow.position.copy(garden.position);

    // Rings of light run down along the tether while the climber moves.
    const ring = new MeshBasicNodeMaterial({ fog: false });
    ring.colorNode = vec3(0.3, 1, 0.9).mul(this.bandsPower) as never;
    this.bands = new InstancedMesh(
      new TorusGeometry(1.75, 0.05, 6, 40).rotateX(Math.PI / 2),
      ring,
      BANDS,
    );
    this.bands.frustumCulled = false;

    this.plants = new PlantField(
      { ...library, awake: float(1) as never },
      { capacity: 8192, detail: options.plants, distance: 400 },
    );
    this.plants.setChunk(0, moved(SKY_PLANTS, origin.x, origin.y, origin.z));
    this.people = new PeopleView(renderer, this.actors, this.dusk);
    this.folk = new Folk(this.actors, 'sky', origin);
    this.flower.group.position.set(SKY.bed.x, 0.4, SKY.bed.z);
    this.flowerLight.position.set(SKY.bed.x, 1.9, SKY.bed.z);
    garden.add(this.flower.group);
    this.glow.add(this.flowerLight);
    this.lamps = Array.from({ length: LAMPS }, (_, i) => {
      const light = new PointLight(0xffb060, 0, 9, 1.7);
      this.glow.add(light);
      return { light, at: this.places[i % this.places.length]! };
    });

    sun.castShadow = options.shadows > 0;
    sun.shadow.mapSize.set(options.shadows || 1024, options.shadows || 1024);
    Object.assign(sun.shadow.camera, {
      left: -52,
      right: 52,
      top: 40,
      bottom: -30,
      near: 10,
      far: 260,
    });
    sun.shadow.normalBias = 0.05;
    sun.shadow.radius = 2;
    castPlantShadows(sun);
    sun.target.position.set(origin.x, origin.y, origin.z);
    scene.add(
      garden,
      this.glow,
      this.climber.group,
      this.bands,
      this.plants.group,
      this.people.group,
      sun,
      sun.target,
      this.shine,
    );

    this.pmrem = new PMREMGenerator(renderer);
    this.surroundEarth = new Earth(plan);
    this.surroundEarth.glare.value = 0;
    this.surroundEarth.mesh.scale.setScalar(50);
    this.surroundings.add(this.surroundEarth.mesh);

    this.pipeline = new SkyPipeline(renderer, scene, camera, {
      occlusion: options.occlusion,
      bloom: options.bloom,
      effectScale: options.effectScale,
    } as Pick<PipelineOptions, 'occlusion' | 'bloom' | 'effectScale'>);
  }

  async prepare(): Promise<void> {
    this.light(RIDE.clouds);
    // The picture for the reflections has the format of the main one, so both share their shaders.
    const { renderer, surroundings, camera } = this;
    const target = new RenderTarget(16, 16, { type: HalfFloatType });
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    const ready = renderer.compileAsync(surroundings, camera);
    renderer.setRenderTarget(before);
    await ready;
    target.dispose();
    this.reflect();
    await this.pipeline.prepare(this.renderer);
  }

  set exposure(value: number) {
    this.pipeline.exposure.value = value;
  }

  /** The ride begins in this light. */
  start(dusk: number): void {
    this.began = this.cloudDusk.value = dusk;
    this.lit = -99;
  }

  /** Shows the garden as it is in the saved game. */
  settle(planted: boolean): void {
    if (planted) this.flower.plant(true);
    else this.flower.reset();
    this.earth.answer.value = planted ? 4000 : 0;
  }

  plant(): void {
    this.flower.plant();
    this.earth.answer.value = 0;
  }

  /** Sun and earth for a moment of the ride. */
  private light(time: number): number {
    const { earth, sun, surroundEarth } = this;
    const share = clamp((time - RIDE.clouds) / (RIDE.up - RIDE.clouds), 0, 1);
    const high = lerp(this.began > 0.5 ? 0.1 : 0.46, LOW_SUN, soft(0.05, 0.85, share));
    const turn = lerp(3.45, SUN, soft(0, 0.9, share));
    const flat = Math.cos(high);
    earth.sun.value.set(Math.cos(turn) * flat, Math.sin(high), Math.sin(turn) * flat);
    earth.height.value = orbitAt(time) / 1000;
    surroundEarth.sun.value.copy(earth.sun.value);
    surroundEarth.height.value = earth.height.value;
    // Shadows from exactly the side would lie over everything, so the lamp stands a little higher.
    const lamp = Math.max(high, 0.075);
    const { target, position } = sun;
    position.set(
      target.position.x + Math.cos(turn) * Math.cos(lamp) * 130,
      target.position.y + Math.sin(lamp) * 130,
      target.position.z + Math.sin(turn) * Math.cos(lamp) * 130,
    );
    const warm = soft(0.4, 0.02, high);
    sun.color.setRGB(1, lerp(0.94, 0.62, warm), lerp(0.86, 0.34, warm));
    sun.intensity = lerp(6, 3.4, warm);
    this.shine.color.setRGB(0.1, 0.16, 0.34);
    this.shine.groundColor.setRGB(0.12, 0.26, 0.5);
    this.shine.intensity = lerp(1.6, 0.85, soft(0.1, 1, share));
    this.dusk.value = soft(0.25, 0.8, share) * 0.9;
    return share;
  }

  /** Renders the light that comes from the earth and the sky. */
  private reflect(): void {
    this.environment = this.pmrem.fromScene(this.surroundings, 0, 0.1, 100, {
      renderTarget: this.environment ?? null,
    } as never) as unknown as RenderTarget;
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = 0.9;
  }

  update(delta: number): void {
    const { harbour, camera, earth, garden, flower, climber } = this;
    const riding = harbour.place === 'climber';
    const time = riding ? harbour.time : RIDE.up;
    this.light(time);
    if (Math.abs(time - this.lit) > (this.lit < 0 ? 0 : 1.6) || (!riding && this.lit !== RIDE.up)) {
      this.lit = time;
      this.reflect();
    }
    const up = dockAt(time);
    garden.position.y = this.glow.position.y = SKY_HIGH + up;
    garden.visible = up < 4800;
    const near = up < 60;
    this.plants.group.visible = this.people.group.visible = near;
    // Trees and people come down together with the garden.
    this.plants.group.position.y = this.people.group.position.y = up;
    earth.time.value += delta;
    earth.pixel.value = ((camera.fov * Math.PI) / 180 / Math.max(1, window.innerHeight)) as number;
    earth.mesh.position.copy(camera.position);
    if (harbour.save.planted && flower.since < 0) this.plant();
    if (harbour.save.planted && earth.answer.value < 4000 && flower.since > 5.2)
      earth.answer.value += delta * lerp(18, ANSWER, clamp((flower.since - 5.2) / 7, 0, 1));
    flower.update(delta);
    this.flowerLight.intensity = flower.glow * 26;

    // The climber stands still in this scene. Everything around it moves.
    const pace = riding
      ? harbour.way * lerp(58, 260, soft(RIDE.clouds, 60, time)) * soft(0, 6, RIDE.up - time)
      : 0;
    this.run += pace * delta;
    this.bandsPower.value = riding ? 2.2 * soft(0, 4, RIDE.up - time) : 0;
    this.bands.visible = riding;
    const matrix = new Matrix4();
    for (let i = 0; i < BANDS; i++) {
      const long = BANDS * BAND_STEP;
      const y = (((i * BAND_STEP - this.run) % long) + long) % long;
      this.bands.setMatrixAt(
        i,
        matrix.makeTranslation(ELEVATOR.x, SKY_HIGH + y - long / 2, ELEVATOR.z),
      );
    }
    this.bands.instanceMatrix.needsUpdate = true;
    climber.update(delta, !riding);
    this.mist.update(harbour.mist, this.run);
    this.lampLight(harbour);

    if (near) {
      this.folk.update(delta, camera.position, true);
      this.people.update(camera, delta);
      this.plants.update(camera, delta);
    }
    this.exposure = harbour.exposure;
  }

  /** The closest lamps really light the garden. They fade before one takes the place of another. */
  private lampLight({ feet, place: where }: Harbour): void {
    const at = where === 'sky' ? feet : { x: CLIMBER.x, z: CLIMBER.z };
    const sorted = this.places
      .map((lamp) => ({ lamp, d: Math.hypot(lamp.x - at.x, lamp.z - at.z) }))
      .toSorted((a, b) => a.d - b.d);
    const limit = sorted[LAMPS]?.d ?? 60;
    this.lamps.forEach(({ light }, i) => {
      const { lamp, d } = sorted[i]!;
      light.position.set(lamp.x, 1.25, lamp.z);
      light.intensity = 7 * soft(limit, limit * 0.72, d);
    });
  }

  render(delta: number): void {
    this.pipeline.render(delta);
  }
}
