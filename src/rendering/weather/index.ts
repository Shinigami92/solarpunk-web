import {
  Group,
  type DataTexture,
  type PerspectiveCamera,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import type { Weather } from '../../gameplay/weather.ts';
import type { Atmosphere } from '../atmosphere.ts';
import type { Prepass } from '../pipeline.ts';
import { windDirection, windStrength } from '../wind.ts';
import { bowPlaces, Rainbow } from './rainbow.ts';
import { rainFall } from './ripples.ts';
import { RoofMap } from './roofs.ts';
import { RainFront } from './streaks.ts';
import { WetGround } from './wet.ts';

/** The usual breeze, and how much stronger it gets below the clouds. */
const BREEZE = windStrength.value;
const GUSTY = 0.3;

export interface ShowerMoment {
  delta: number;
  /** Metres around the camera in which no drop falls, because a tram or a lift keeps it dry. */
  shelter: number;
  reducedMotion: boolean;
}

/** Everything that a summer shower shows. While it is dry, `update` returns at once. */
export class WeatherView {
  readonly group = new Group();
  private readonly renderer: WebGPURenderer;
  private readonly atmosphere: Atmosphere;
  private readonly roofs: RoofMap;
  private readonly front: RainFront;
  private readonly ground: WetGround;
  private readonly bow = new Rainbow();
  private strength = 0;
  private idle = true;

  constructor(
    renderer: WebGPURenderer,
    scene: Scene,
    atmosphere: Atmosphere,
    prepass: Prepass,
    fields: DataTexture,
  ) {
    this.renderer = renderer;
    this.atmosphere = atmosphere;
    this.roofs = new RoofMap(renderer, scene);
    this.front = new RainFront(
      this.roofs,
      prepass.depth as never,
      atmosphere.sunDirection as never,
    );
    this.ground = new WetGround(atmosphere, prepass, this.roofs, fields);
    this.group.add(this.ground.mesh, this.bow.mesh);
  }

  /** Call on every frame after the time of day is set, before the picture is drawn. */
  update(weather: Weather, camera: PerspectiveCamera, moment: ShowerMoment): void {
    if (weather.clear && this.idle) return;
    this.idle = weather.clear;
    const { overcast, leaving, shade, rain, wet, puddles, fresh } = weather;
    const { delta, shelter, reducedMotion } = moment;
    const { atmosphere } = this;
    const dusk = atmosphere.dusk.value;
    atmosphere.setShower({ overcast, leaving, shade, rain, fresh });
    windStrength.value = BREEZE + GUSTY * shade;
    if (wet + puddles + rain > 0) {
      this.roofs.update(camera.position.x, camera.position.z, delta);
    }
    const sunny = (1 - shade) * (1 - 0.6 * dusk);
    rainFall.value = rain;
    this.ground.update({ wet, puddles, sunny });
    this.front.update(
      camera,
      delta,
      { amount: rain, dusk, gold: sunny, shelter, calm: reducedMotion },
      windDirection.value,
    );
    // The last light of the evening is too weak for a bow.
    this.strength = weather.rainbow * Math.min(1, Math.max(0, (0.93 - dusk) / 0.25));
    this.bow.update(this.strength * (0.5 - 0.22 * dusk), atmosphere.sunDirection.value);
  }

  /** Prepares the falling rain, or the first shower would make the game stop for a moment. */
  compile(camera: PerspectiveCamera): Promise<void> {
    return this.front.compile(this.renderer, camera);
  }

  /** Draws the falling rain over the finished picture. */
  render(camera: PerspectiveCamera): void {
    this.front.render(this.renderer, camera);
  }

  /** Places of the bow for a postcard, as long as it can be seen. */
  bowPlaces(eye: {
    x: number;
    y: number;
    z: number;
  }): Iterable<{ x: number; y: number; z: number }> {
    return this.strength < 0.45 ? [] : bowPlaces(this.atmosphere.sunDirection.value, eye);
  }

  dispose(): void {
    this.roofs.dispose();
  }
}
