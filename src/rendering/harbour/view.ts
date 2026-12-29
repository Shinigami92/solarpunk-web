import { Group, type Material, type Mesh, type Node } from 'three/webgpu';
import type { Harbour } from '../../gameplay/harbour.ts';
import type { Actors } from '../../world/life/actors.ts';
import { ISLAND_PLANTS, moved } from '../../world/harbour/gardens.ts';
import {
  CLIMBER,
  DECK,
  ELEVATOR,
  ISLAND,
  lampsOf,
  LINE,
  PIER,
  PIER_LAMPS,
} from '../../world/harbour/layout.ts';
import type { PlantField } from '../plants/field.ts';
import { FAR_SHADOW_LAYER } from '../far-shadow.ts';
import { seaReach } from '../water.ts';
import { Folk } from './folk.ts';
import { Mist } from './mist.ts';
import { createOutland } from './outland.ts';
import { createPools } from './pools.ts';
import { SeaTrain } from './train.ts';
import {
  ClimberModel,
  createBoard,
  createClearGlass,
  loadPart,
  place,
  placeRound,
} from './parts.ts';

/** Key of the plants of the island. No chunk of the city has it, and the sky port uses -1. */
const PLANTS = -2;
/** The pier is drawn when somebody is this close to the beach. */
const PIER_NEAR = 620;
/** It is built from here on, or after some seconds of the game, so that nobody notices it. */
const PIER_SOON = 1000;
const PIER_WAIT = 9;

export interface HarbourScene {
  structures: Material;
  dusk: Node<'float'>;
  plants: PlantField;
  actors: Actors;
  /** The elevator as it is seen from the city. */
  far: Group;
  water: Mesh;
  /** Height of the ground in the city. */
  ground(x: number, z: number): number;
  /** Compiles the shaders of what is new in the scene, also while it is hidden. */
  prepare(): Promise<void>;
}

/** Everything on the way that belongs to the world of the city: pier, sea line, island and tower. */
export class HarbourView {
  readonly group = new Group();
  private readonly harbour: Harbour;
  private readonly scene: HarbourScene;
  private readonly beach = new Group();
  private readonly sea = new Group();
  private readonly folk: Folk;
  private train: SeaTrain | undefined;
  private climber: ClimberModel | undefined;
  private land: Mesh | undefined;
  private readonly mist: Mist;
  private asked = { beach: false, sea: false };
  private ready = { beach: false, sea: false };
  private waited = 0;
  private planted = false;

  constructor(harbour: Harbour, scene: HarbourScene) {
    this.harbour = harbour;
    harbour.built = false;
    this.scene = scene;
    this.mist = new Mist(scene.dusk);
    this.group.name = 'harbour';
    this.group.add(this.beach, this.sea);
    this.beach.visible = this.sea.visible = false;
    this.folk = new Folk(scene.actors, 'island', { x: ELEVATOR.x, y: 0, z: ELEVATOR.z });
  }

  private async buildBeach(): Promise<void> {
    this.asked.beach = true;
    const { structures, dusk } = this.scene;
    const data = await loadPart('pier');
    place(data.pier, structures, this.beach);
    const name = createBoard('Southern Pier', 'Sea line to the space elevator', 3.5, 0.76, dusk);
    name.position.set(PIER.x, 3.86, PIER.start + 3 - 0.075);
    name.rotation.y = Math.PI;
    const back = createBoard('Welcome home', 'The city is glad that you are back', 3.5, 0.76, dusk);
    back.position.set(PIER.x, 3.86, PIER.start + 3 + 0.075);
    this.beach.add(name, back);
    this.train = new SeaTrain(this.harbour.line, data, structures);
    this.beach.add(this.train.group);
    // On the narrow boardwalk the light ends at the rail, or it would hang above the water.
    const pools = PIER_LAMPS.map(({ x, y, z, way }, i) => ({
      x: x + way * (i > 5 ? 2.2 : 2),
      y: y + 0.02,
      z,
      size: i > 5 ? 0.29 : 0.25,
    }));
    this.beach.add(createPools(pools, dusk));
    this.train.update();
    // Hidden until its shaders are ready, or the game would stand still at the first sight of it.
    await this.scene.prepare();
    this.ready.beach = true;
  }

  private async buildSea(): Promise<void> {
    this.asked.sea = true;
    const { structures, dusk } = this.scene;
    const data = await loadPart('sea');
    const { sea } = this;
    for (const piece of data.causeway) place(piece, structures, sea);
    const island = new Group();
    island.position.set(ELEVATOR.x, 0, ELEVATOR.z);
    placeRound(data.island, structures, island, 9, 27);
    const tower = place(data.tower, structures, island);
    tower.layers.enable(FAR_SHADOW_LAYER);
    place(data.tether, structures, island, false).frustumCulled = false;
    const glass = createClearGlass();
    this.climber = new ClimberModel(
      { climber: data.climber, glass: data.glass, doors: data.doors },
      structures,
      glass,
    );
    this.climber.group.add(this.mist.mesh);
    island.add(this.climber.group);
    const sign = createBoard('Space Elevator', 'Sea line to the city', 3.6, 0.8, dusk);
    sign.position.set(-90.98, DECK + 3.32, 0);
    sign.rotation.y = -Math.PI / 2;
    island.add(sign);
    const back = createBoard('To the city', 'Sea line to the Southern Pier', 3.6, 0.8, dusk);
    back.position.set(-90.88, DECK + 3.32, 0);
    back.rotation.y = Math.PI / 2;
    island.add(back);
    this.land = createOutland((x, z) => this.scene.ground(x, z), dusk);
    sea.add(island, this.land);
    // The light of a lamp falls below its head. At an edge it must not float over the lower ground.
    const pools = lampsOf('island').map(({ x, y, z }) => {
      const out = Math.hypot(x, z);
      return {
        x: x - (x / out) * 0.66,
        y,
        z: z - (z / out) * 0.66,
        size: out > 90 ? 0.56 : out > 70 ? 0.4 : 1,
      };
    });
    island.add(createPools(pools, dusk));
    await this.scene.prepare();
    this.ready.sea = this.harbour.built = true;
  }

  /** Call once per frame, also while the player is far away. */
  update(delta: number, eye: { x: number; y: number; z: number }): void {
    const { harbour, scene, asked, sea, beach } = this;
    const { ready } = this;
    this.waited += delta;
    const coming = eye.z > PIER.z - PIER_NEAR && Math.abs(eye.x - LINE.x) < 900;
    const soon = eye.z > PIER.z - PIER_SOON || this.waited > PIER_WAIT;
    if ((soon || harbour.inside) && !asked.beach) void this.buildBeach();
    // The island is built while the player walks along the pier, or while they wait for the train.
    const near = harbour.wanted || harbour.inside;
    if (near && !asked.sea) void this.buildSea();
    beach.visible = ready.beach && (coming || harbour.inside);
    sea.visible = ready.sea && (harbour.inside || harbour.wanted);
    const close = ready.sea && harbour.inside && eye.z > LINE.from + 900;
    scene.far.visible = !close;
    this.reach(eye);
    if (beach.visible) this.train?.update();
    if (!sea.visible) {
      if (this.planted) {
        scene.plants.setChunk(PLANTS, null);
        this.planted = false;
        this.folk.clear();
      }
      return;
    }
    this.land!.visible = harbour.inside;
    // Trees and flowers are only there while somebody can walk among them.
    if (harbour.inside !== this.planted) {
      this.planted = harbour.inside;
      const here = moved(ISLAND_PLANTS, ELEVATOR.x, 0, ELEVATOR.z);
      scene.plants.setChunk(PLANTS, this.planted ? here : null);
    }
    this.folk.update(delta, eye, harbour.inside);
    const { climber } = this;
    if (!climber) return;
    climber.group.position.set(CLIMBER.x, ISLAND.stageHigh + 0.1 + harbour.lift, CLIMBER.z);
    climber.update(delta, harbour.place !== 'climber' && harbour.ready);
    this.mist.update(harbour.mist, harbour.lift);
  }

  /** The sea around the player reaches farther when they are out there or high above. */
  private reach(eye: { x: number; y: number; z: number }): void {
    const { water } = this.scene;
    const { inside } = this.harbour;
    const wide = inside ? Math.min(9, 1 + Math.max(0, eye.y - 8) / 60) : 1;
    seaReach.value = wide;
    const out = inside ? Math.max(0, eye.z - 900) : 0;
    water.position.set(0, 0, Math.round(out / 40) * 40);
    water.scale.set(wide > 1 ? 8 : 1, 1, wide > 1 ? 8 : 1);
  }
}
