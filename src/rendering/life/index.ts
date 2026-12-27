import { Group, type Node, type PerspectiveCamera, type WebGPURenderer } from 'three/webgpu';
import type { CityPlan } from '../../world/plan/plan.ts';
import { Actors } from '../../world/life/actors.ts';
import { Crowd } from '../../world/life/crowd.ts';
import { FreeSpace } from '../../world/life/places.ts';
import { RoutePlanner } from '../../world/life/routes.ts';
import { Bikes, Boats } from '../../world/life/traffic.ts';
import { Trams } from '../../world/life/tram.ts';
import { BikeView } from './bikes.ts';
import { BoatView } from './boats.ts';
import { PeopleView } from './people.ts';
import { SkyView } from './sky.ts';
import { TramView } from './tram.ts';

export interface CityLifeOptions {
  /** How awake a place of the city is, from 0 to 1. */
  awake(place: Node<'vec2'>): Node<'float'>;
  /** 0 is a golden afternoon, 1 is blue hour. */
  dusk: Node<'float'>;
  /** Share of all people and vehicles, for quality presets. */
  amount?: number;
}

/** Something with wheels, wings or a keel, for sound and collision. */
export interface Vehicle {
  kind: string;
  x: number;
  y: number;
  z: number;
  /** Direction of travel, 0 is +z and grows towards +x. */
  angle: number;
  length: number;
  width: number;
  speed: number;
}

/** Everybody and everything that moves through the city. */
export class CityLife {
  readonly group = new Group();
  readonly crowd: Crowd;
  private readonly actors = new Actors();
  private readonly people: PeopleView;
  /** Trams come first, one entry for each of their sections. */
  readonly vehicles: readonly Vehicle[];
  private readonly trams: TramView;
  private readonly sky: SkyView;
  private readonly bikes: Bikes;
  private readonly bikeView: BikeView;
  private readonly boats: Boats;
  private readonly boatView: BoatView;
  private readonly eye = { x: 0, y: 0, z: 0 };

  constructor(renderer: WebGPURenderer, plan: CityPlan, options: CityLifeOptions) {
    const { dusk, amount = 1 } = options;
    const free = new FreeSpace(plan);
    const planner = new RoutePlanner(plan);
    const trams = new Trams(plan);
    for (const { x, z } of trams.tracks) {
      for (let i = 0; i < x.length; i++) free.take(x[i]!, z[i]!, 3.9);
    }
    this.trams = new TramView(trams, dusk);
    this.sky = new SkyView(plan, dusk, amount);
    // Riders and boats come first, so that they always find a place among the people.
    this.bikes = new Bikes(plan, this.actors, Math.round(38 * amount), planner);
    this.bikeView = new BikeView(this.bikes, dusk);
    this.boats = new Boats(plan, this.actors, amount);
    this.boatView = new BoatView(this.boats, dusk);
    this.vehicles = [
      ...this.trams.vehicles,
      ...this.sky.vehicles,
      ...this.boatView.vehicles,
      ...this.bikeView.vehicles,
    ];
    this.crowd = new Crowd(plan, this.actors, amount, free, planner);
    this.crowd.hazards = this.trams.vehicles;
    this.bikes.hazards = this.trams.vehicles;
    this.people = new PeopleView(renderer, this.actors, dusk);
    this.group.add(
      this.people.group,
      this.trams.group,
      this.sky.group,
      this.bikeView.mesh,
      this.boatView.group,
    );
  }

  /**
   * Call once per frame before rendering. `power` is 0 while the trams stand still, and `bloomAt`
   * tells how awake a place is, from 0 to 1.
   */
  update(
    camera: PerspectiveCamera,
    player: { x: number; y: number; z: number },
    delta: number,
    power: number,
    bloomAt: (x: number, z: number) => number,
  ): void {
    camera.updateMatrixWorld();
    const { elements } = camera.matrixWorld;
    this.eye.x = elements[12]!;
    this.eye.y = elements[13]!;
    this.eye.z = elements[14]!;
    this.trams.update(delta * power, player);
    this.sky.update(delta);
    this.bikes.update(this.eye, player, delta, this.crowd.near);
    this.bikeView.update();
    this.boats.update(this.eye, delta);
    this.boatView.update(delta);
    this.crowd.update(this.eye, player, delta, bloomAt);
    this.people.update(camera, delta);
  }

  dispose(): void {
    this.people.dispose();
    this.trams.dispose();
    this.sky.dispose();
    this.bikeView.dispose();
    this.boatView.dispose();
    this.group.clear();
  }
}
