import { GULLS } from '../world/life/air.ts';
import { sandAt } from '../world/plan/beach.ts';
import { AudioEngine, type AudioState, type ControlKind, type Surface } from '../audio/engine.ts';
import type { SourceHandle } from '../audio/engine.ts';
import type { Control, Director } from '../gameplay/director.ts';
import { indoors, openHousesOf, type House } from '../gameplay/indoors.ts';
import type { Mode, Player } from '../player/player.ts';
import type { Vehicle } from '../rendering/life/index.ts';
import { windStrength } from '../rendering/wind.ts';
import { SITES } from '../world/plan/layout.ts';
import { shoreAt } from '../world/plan/beach.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { districtAt } from '../world/plan/streets.ts';
import { clamp } from '../world/random.ts';

const SLOW_INTERVAL = 0.4;

const KIND: Record<string, ControlKind> = {
  solar: 'mirror',
  water: 'sluice',
  tram: 'switch',
  garden: 'vine',
};

/** Translates the state of the game for the audio engine. */
export class Soundscape {
  readonly audio = new AudioEngine();
  private readonly plan: CityPlan;
  private readonly director: Director;
  private readonly state: AudioState = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    speed: 0,
    mode: 'walk',
    grounded: true,
    carried: 0,
    height: 1.7,
    district: '',
    waterDistance: 1000,
    surf: 0,
    waterX: 1,
    waterZ: 0,
    bloom: 0,
    city: 0,
    wind: 0.5,
    dusk: 0,
    openness: 0.6,
  };
  private readonly sources: { handle: SourceHandle; level: () => number }[] = [];
  private readonly houses: readonly House[];
  private readonly moving: { handle: SourceHandle; vehicle: Vehicle }[] = [];
  private slow = SLOW_INTERVAL;
  private mode: Mode = 'walk';

  constructor(plan: CityPlan, director: Director) {
    this.plan = plan;
    this.director = director;
    this.houses = openHousesOf(plan.lots);
    this.audio.setSites(director.progress.sites.size);
    void this.audio.prepare();
    const add = (
      kind: Parameters<AudioEngine['addSource']>[0],
      x: number,
      z: number,
      up: number,
      level: () => number,
    ): void => {
      const handle = this.audio.addSource(kind, x, plan.height.sample(x, z) + up, z);
      this.sources.push({ handle, level });
    };
    for (const { id, x, z } of director.goals.hearts) {
      add(id % 5 === 4 ? 'windchime' : 'birds', x, z, 6, () => director.bloom.at(x, z));
    }
    for (const { id, x, z } of SITES) {
      if (id === 'wind') add('turbine', x, z, 40, () => (director.progress.sites.has(id) ? 1 : 0));
      if (id === 'tram') add('market', x, z, 2, () => director.bloom.at(x, z));
    }
    add('gulls', GULLS.x, GULLS.z, GULLS.up, () => 1);
    for (const { x, z } of director.lifts) {
      add('fountain', x, z, 1, () => (director.progress.has('lifts') ? 0.8 : 0));
    }
  }

  /** Gives sound to things that move. The level follows their speed. */
  follow(vehicles: readonly Vehicle[]): void {
    for (const vehicle of vehicles) {
      const handle = this.audio.addSource('tram', vehicle.x, vehicle.y, vehicle.z);
      this.moving.push({ handle, vehicle });
    }
  }

  /** What lies under the feet. */
  private surface(player: Player): Surface {
    const { x, y, z } = player.position;
    const { house: near } = this.audio;
    if (near && near.inside > 0) return near.house.floor;
    if (y - this.plan.height.sample(x, z) > 1.2) return 'stone';
    if (this.plan.water.edge.sample(x, z) < 1) return 'wood';
    const edge = this.plan.streetEdge.sample(x, z);
    if (z > 850 && sandAt(x, z) > 0.5) return 'sand';
    if (edge > 0.4) return 'grass';
    const { id } = districtAt(x, z);
    return id === 'wetlands' || id === 'energy' ? 'gravel' : 'stone';
  }

  step(player: Player): void {
    this.audio.footstep(this.surface(player), clamp(player.groundSpeed / 8.5, 0.3, 1));
  }

  changeMode(mode: Mode): void {
    if (mode === 'glide') this.audio.glideStart();
    else if (this.mode === 'glide') this.audio.glideEnd();
    if (mode === 'ride') this.audio.bicycleBell();
    this.mode = mode;
  }

  control({ site, index, x, y, z }: Control): void {
    const kind = site === 'wind' ? (index < 3 ? 'clamp' : 'turbine') : KIND[site];
    if (kind) this.audio.control(kind, index, { x, y, z });
  }

  update(player: Player, yaw: number, pitch: number, dusk: number, delta: number): void {
    const { audio, director, plan, state } = this;
    const { x, y, z } = player.position;
    state.x = x;
    state.y = y + 1.68;
    state.z = z;
    state.yaw = yaw;
    state.pitch = pitch;
    state.mode = player.mode === 'lift' || player.mode === 'swim' ? 'walk' : player.mode;
    state.speed =
      player.mode === 'lift' || player.grounded
        ? player.groundSpeed
        : Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z);
    state.grounded = player.grounded;
    state.carried = player.carried;
    audio.house = indoors(this.houses, player.position);
    state.dusk = dusk;
    this.slow += delta;
    if (this.slow > SLOW_INTERVAL) {
      this.slow = 0;
      const { edge } = plan.water;
      const sea = shoreAt(x) - z;
      const inland = edge.sample(x, z);
      const distance = Math.min(inland, sea);
      const gx = edge.sample(x - 4, z) - edge.sample(x + 4, z);
      const gz = edge.sample(x, z - 4) - edge.sample(x, z + 4);
      const length = Math.hypot(gx, gz);
      state.waterDistance = Math.max(0, distance);
      const south = sea < inland;
      state.waterX = south ? 0 : length > 0.01 ? gx / length : 1;
      state.waterZ = south ? 1 : length > 0.01 ? gz / length : 0;
      state.surf = clamp(1 - Math.max(0, sea) / 90, 0, 1);
      state.height = state.y - plan.height.sample(x, z);
      state.district = districtAt(x, z).id;
      state.bloom = director.bloom.at(x, z);
      const { finale, hearts, sites } = director.progress;
      state.city = finale
        ? 1
        : (hearts.size / director.goals.hearts.length) * 0.5 + (sites.size / SITES.length) * 0.5;
      state.wind = clamp(windStrength.value * (0.6 + state.height / 160), 0, 1);
      let walls = 0;
      for (const lot of plan.lots) {
        if (lot.floors > 0 && Math.abs(lot.x - x) < 32 && Math.abs(lot.z - z) < 32) walls++;
      }
      state.openness = clamp(1 - walls / 9 + state.height / 60, 0, 1);
      for (const { handle, level } of this.sources) handle.setLevel(level());
    }
    for (const { handle, vehicle } of this.moving) {
      handle.move(vehicle.x, vehicle.y + 1, vehicle.z);
      handle.setLevel(clamp(vehicle.speed / 8, 0, 1));
    }
    audio.update(state, delta);
  }
}
