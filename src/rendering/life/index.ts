import {
  Group,
  MeshStandardNodeMaterial,
  type Material,
  type Node,
  type PerspectiveCamera,
  type WebGPURenderer,
} from 'three/webgpu';
import type { CityPlan } from '../../world/plan/plan.ts';
import { Actors } from '../../world/life/actors.ts';
import { Airline } from '../../world/life/airline.ts';
import { Birds } from '../../world/life/birds.ts';
import { Crew } from '../../world/life/crew.ts';
import { Couriers } from '../../world/life/couriers.ts';
import { Butterflies, Ducks } from '../../world/life/critters.ts';
import { Shoals } from '../../world/life/fish.ts';
import { Crowd } from '../../world/life/crowd.ts';
import { FreeSpace } from '../../world/life/places.ts';
import { RoutePlanner } from '../../world/life/routes.ts';
import { Bikes, Boats } from '../../world/life/traffic.ts';
import { Passengers, Waiting } from '../../world/life/passengers.ts';
import { PORT, portGround } from '../../world/life/skyport.ts';
import { planStations } from '../../world/life/stations.ts';
import { Trams } from '../../world/life/tram.ts';
import { BikeView } from './bikes.ts';
import { BirdView } from './birds.ts';
import { CourierView } from './couriers.ts';
import { CritterView } from './critters.ts';
import { FishView } from './fish.ts';
import { lookFrom } from './moving.ts';
import { BoatView } from './boats.ts';
import { PeopleView } from './people.ts';
import { SkyView } from './sky.ts';
import { PortView } from './skyport.ts';
import { createStationArt } from './stations.ts';
import { TramView } from './tram.ts';
import { WindWheels } from './wind-wheels.ts';

export interface CityLifeOptions {
  /** How awake a place of the city is, from 0 to 1. */
  awake(place: Node<'vec2'>): Node<'float'>;
  /** 0 is a golden afternoon, 1 is blue hour. */
  dusk: Node<'float'>;
  /** The material of all buildings, for the sky port. The lab does without it. */
  structures?: Material;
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
  /** Where the front of the body is, if it may differ from the direction of travel. */
  body?: number;
  length: number;
  width: number;
  speed: number;
}

/** Everybody and everything that moves through the city. */
export class CityLife {
  readonly group = new Group();
  readonly crowd: Crowd;
  readonly actors = new Actors();
  private readonly people: PeopleView;
  /** Trams come first, one entry for each of their sections. */
  readonly vehicles: readonly Vehicle[];
  /** The trams themselves, for whoever wants to ride in one. */
  readonly trams: Trams;
  private readonly tramView: TramView;
  private readonly passengers: Passengers;
  private readonly waiting: Waiting;
  /** Airships that moor at the sky port, for whoever wants to fly along. */
  readonly airline: Airline;
  readonly port: PortView;
  private readonly crew: Crew;
  private readonly sky: SkyView;
  private readonly bikes: Bikes;
  private readonly bikeView: BikeView;
  private readonly boats: Boats;
  private readonly boatView: BoatView;
  private readonly windWheels: WindWheels;
  /** Small birds near the player. */
  readonly birds: Birds;
  private readonly birdView: BirdView;
  readonly butterflies: Butterflies;
  readonly ducks: Ducks;
  private readonly critterView: CritterView;
  readonly shoals: Shoals;
  private readonly fish: FishView;
  /** Drones that lead the player to seeds. */
  readonly couriers: Couriers;
  private readonly courierView: CourierView;
  /** Where nothing stands yet, for whoever wants to add something. */
  readonly free: FreeSpace;
  /** Whether a seed has been found. Set by the game. */
  found: (seed: number) => boolean = () => false;
  private readonly eye = { x: 0, y: 0, z: 0 };

  constructor(renderer: WebGPURenderer, plan: CityPlan, options: CityLifeOptions) {
    const { dusk, amount = 1 } = options;
    const structures = options.structures ?? new MeshStandardNodeMaterial({ vertexColors: true });
    const free = new FreeSpace(plan);
    const planner = new RoutePlanner(plan);
    const trams = new Trams(plan);
    for (const { x, z } of trams.tracks) {
      for (let i = 0; i < x.length; i++) free.take(x[i]!, z[i]!, 3.9);
    }
    for (const station of planStations(plan)) {
      const c = Math.cos(station.angle);
      const s = Math.sin(station.angle);
      // Groups and gardeners don't settle on platforms.
      for (let b = -15; b <= 15; b += 3) free.take(station.x - b * s, station.z + b * c, 2.4);
    }
    this.trams = trams;
    this.tramView = new TramView(trams, dusk);
    this.passengers = new Passengers(trams, this.actors);
    this.waiting = new Waiting(planStations(plan), this.actors);
    this.airline = new Airline(plan);
    this.port = new PortView(portGround(plan), structures, dusk);
    this.crew = new Crew(this.airline, this.actors, portGround(plan));
    free.take(PORT.x, PORT.z, 10.5);
    this.sky = new SkyView(plan, this.airline, dusk, amount);
    // Riders and boats come first, so that they always find a place among the people.
    this.bikes = new Bikes(plan, this.actors, Math.round(38 * amount), planner);
    this.bikeView = new BikeView(this.bikes, dusk);
    this.boats = new Boats(plan, this.actors, amount);
    this.boatView = new BoatView(this.boats, dusk);
    this.windWheels = new WindWheels(plan, dusk);
    this.vehicles = [
      ...this.tramView.vehicles,
      ...this.sky.vehicles,
      ...this.boatView.vehicles,
      ...this.bikeView.vehicles,
    ];
    this.crowd = new Crowd(plan, this.actors, amount, free, planner);
    this.crowd.hazards = this.tramView.vehicles;
    this.bikes.hazards = this.tramView.vehicles;
    this.people = new PeopleView(renderer, this.actors, dusk);
    this.birds = new Birds(plan, free, amount);
    this.birdView = new BirdView(this.birds);
    this.butterflies = new Butterflies(plan, free, amount);
    this.ducks = new Ducks(plan, amount);
    this.critterView = new CritterView(this.butterflies, this.ducks);
    this.shoals = new Shoals(plan, amount);
    this.fish = new FishView(this.shoals);
    this.couriers = new Couriers(plan, free);
    this.free = free;
    this.courierView = new CourierView(this.couriers, dusk);
    this.group.add(
      this.people.group,
      this.tramView.group,
      createStationArt(planStations(plan), dusk),
      this.sky.group,
      this.port.group,
      this.bikeView.group,
      this.boatView.group,
      this.windWheels.mesh,
      this.birdView.mesh,
      this.critterView.group,
      this.fish.mesh,
      this.courierView.mesh,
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
    lookFrom(elements);
    this.tramView.update(delta * power, player);
    this.passengers.update(delta, player);
    this.waiting.update(delta, player);
    this.airline.update(delta);
    this.crew.update(delta, player);
    this.port.update(delta, this.eye, Math.max(...this.airline.ships.map(({ gate }) => gate)));
    this.sky.update(delta, this.eye);
    this.bikes.update(this.eye, player, delta, this.crowd.near);
    this.bikeView.update();
    this.boats.update(this.eye, delta);
    this.boatView.update(delta);
    this.windWheels.update(delta);
    this.crowd.update(this.eye, player, delta, bloomAt);
    this.people.update(camera, delta);
    this.birds.update(player, delta, this.crowd.near);
    this.birdView.update();
    this.butterflies.update(player, delta, bloomAt);
    this.ducks.update(player, delta);
    this.critterView.update();
    this.shoals.update(player, delta, player.y < -0.5);
    this.fish.update();
    this.couriers.update(player, delta, this.found);
    this.courierView.update(player);
  }

  dispose(): void {
    this.people.dispose();
    this.tramView.dispose();
    this.sky.dispose();
    this.port.dispose();
    this.bikeView.dispose();
    this.boatView.dispose();
    this.windWheels.dispose();
    this.birdView.dispose();
    this.critterView.dispose();
    this.fish.dispose();
    this.courierView.dispose();
    this.group.clear();
  }
}
