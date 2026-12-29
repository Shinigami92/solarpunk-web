import {
  Fn,
  If,
  acos,
  asin,
  atan,
  cameraPosition,
  clamp,
  cos,
  dot,
  exp,
  float,
  fog,
  max,
  min,
  mix,
  normalize,
  positionWorld,
  pow,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  BackSide,
  Color,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  NodeMaterial,
  PMREMGenerator,
  QuadMesh,
  RenderTarget,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  Vector3,
  type Camera,
  type Node,
  type WebGPURenderer,
} from 'three/webgpu';
import { refreshStill } from './still.ts';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { SunLightNode } from 'three/addons/lights/SunLightNode.js';
import { SkyMesh, SkyNode } from 'three/addons/objects/SkyMesh.js';
import { clamp as clampNumber, lerp } from '../world/random.ts';

import { CloudShade, rainCover } from './cloud-shade.ts';
import { FarShadow } from './far-shadow.ts';
import { HeapClouds } from './heap-clouds.ts';
import { CityPulse } from './pulse.ts';
import { windDirection, windTime } from './wind.ts';
import { COARSE_SHADOW_LAYER, NEAR_LAYER } from './layers.ts';
import { RainDeck } from './weather/deck.ts';
import { PLANT_SHADOW_LAYER } from './plants/field.ts';
SunLight.registerNode(SunLightNode);

const TAU = Math.PI * 2;
/** Direction the sun comes from, measured from +x towards +z. */
const SUN_AZIMUTH = 3.45;
/** High enough to reach the ground between the houses, low enough for long shadows. */
const DAY_ELEVATION = 0.5;
const DUSK_ELEVATION = 0.045;
const DUSK_STEPS = 500;
/** The weather changes the light in steps as well. */
const WEATHER_STEPS = 90;
/** How much thicker the haze gets while it rains, and how much of it the rain washes away. */
const RAIN_HAZE = 6.5;
const WASHED = 0.45;

type SkySettings = Pick<
  SkyNode,
  | 'rayleigh'
  | 'mieCoefficient'
  | 'mieDirectionalG'
  | 'cloudCoverage'
  | 'cloudDensity'
  | 'cloudElevation'
  | 'cloudScale'
  | 'cloudSpeed'
  | 'sunPosition'
  | 'showSunDisc'
>;

/** What a shower does to the light. All numbers go from 0 to 1. */
export interface ShowerLight {
  overcast: number;
  /** The clouds leave with the wind. */
  leaving: boolean;
  /** Share of the sunlight that the clouds take away. */
  shade: number;
  rain: number;
  fresh: number;
}

/** Sky, sun, ambient light and haze. Everything follows one value for the time of day. */
export class Atmosphere {
  readonly sun = new SunLight(0xffffff, 1);
  readonly sky = new SkyMesh();
  /** 0 is a golden afternoon, 1 is blue hour with all lamps lit. */
  readonly dusk = uniform(0);
  readonly sunDirection = uniform(new Vector3(0, 1, 0));
  readonly sunColor = uniform(new Color());
  /** Light scattered back by the city itself, seen from below. */
  private readonly groundColor = uniform(new Color());
  private readonly haze = uniform(0.00019);
  private readonly renderer: WebGPURenderer;
  private readonly scene: Scene;
  private readonly map: RenderTarget;
  private readonly mapSky: SkyNode;
  private readonly mapQuad: QuadMesh;
  private readonly pmrem: PMREMGenerator;
  private readonly surroundings = new Scene();
  private environment: RenderTarget | undefined;
  private readonly farShadow: FarShadow;
  private readonly clouds = new CloudShade();
  /** Grey clouds of a shower. */
  private readonly deck = new RainDeck();
  private readonly overcast = uniform(0);
  /** `shade` of the shower when the light of the sky was made. */
  private readonly veiled = uniform(0);
  private readonly heaps = new HeapClouds(this.dusk, this.sunDirection, [
    SUN_AZIMUTH,
    DAY_ELEVATION,
    DUSK_ELEVATION,
  ]);
  /** Waves of light that run through the whole city. */
  readonly pulse = new CityPulse();
  private readonly shadowDirection = new Vector3();
  private readonly directSun = uniform(new Color());
  private shown = -1;
  /** Time of day of the light that comes from the sky. */
  private lit = -1;
  /** Sunlight and haze of the hour, without any shower. */
  private readonly clearSun = new Color();
  private readonly clearGround = new Color();
  private clearHaze = 0;
  private readonly shower: ShowerLight = {
    overcast: 0,
    leaving: false,
    shade: 0,
    rain: 0,
    fresh: 0,
  };
  private showerKey = '';
  private litOvercast = 0;

  constructor(renderer: WebGPURenderer, scene: Scene, shadowSize: number, shadowDistance: number) {
    this.renderer = renderer;
    this.scene = scene;
    this.sky.scale.setScalar(9000);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    this.sun.shadow.camera.far = shadowDistance;
    this.sun.shadow.normalBias = 0.06;
    // Plants have their own simpler shape for shadows, in a layer that only the sun sees.
    for (const view of [
      this.sun.shadow.camera,
      this.sun.shadow.getCamera(0),
      this.sun.shadow.getCamera(1),
    ]) {
      view.layers.enable(PLANT_SHADOW_LAYER);
      view.layers.enable(NEAR_LAYER);
    }
    const distant = this.sun.shadow.getCamera(1).layers;
    distant.disable(NEAR_LAYER);
    distant.enable(COARSE_SHADOW_LAYER);
    this.sun.shadow.radius = 1.6;
    const view = normalize(positionWorld.sub(cameraPosition)).toVar();
    const sky = (this.sky.skyNode as unknown as Node<'vec4'>).rgb;
    const clear = this.heaps.over(this.grade(sky, view), view);
    this.sky.material.colorNode = vec4(this.deck.over(clear, view, this.sunDirection), 1);
    scene.add(this.sky, this.sun);
    this.farShadow = new FarShadow(renderer, scene);
    (this.sun as unknown as { colorNode: Node }).colorNode = this.directSun.mul(
      this.farShadow
        .node(shadowDistance * 0.8, shadowDistance * 0.97)
        .mul(this.clouds.node(this.dusk)),
    );

    this.map = new RenderTarget(512, 256, {
      type: HalfFloatType,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
    });
    this.map.texture.wrapS = RepeatWrapping;
    const longitude = uv().x.sub(0.5).mul(TAU);
    const latitude = uv().y.sub(0.5).mul(Math.PI);
    const around = vec3(
      cos(latitude).mul(cos(longitude)),
      sin(latitude),
      cos(latitude).mul(sin(longitude)),
    );
    this.mapSky = new SkyNode(around);
    const below = this.deck.over(
      (this.mapSky as unknown as Node<'vec4'>).rgb.min(6),
      around,
      this.sunDirection,
      // `grade` makes clouds darker by this factor.
      { pixel: TAU / 512, gain: 1 / 0.74 },
    );
    const material = new NodeMaterial();
    // Below the horizon lies the city, a warm surface in half shade.
    const above = smoothstep(-0.03, 0.01, sin(latitude));
    material.fragmentNode = vec4(mix(this.groundColor, below, above), 1);
    this.mapQuad = new QuadMesh(material);

    this.pmrem = new PMREMGenerator(renderer);
    const dome = new MeshBasicNodeMaterial({ side: BackSide, fog: false });
    // The pure sky makes every shadow deep blue. Dust and bright walls soften that in a real city.
    const light = this.radiance(normalize(positionWorld), float(0));
    const soft = vec3(1.08, 1, 0.9).mul(dot(light, vec3(0.2126, 0.7152, 0.0722)));
    // A grey sky is darker to the eye than a blue one, but it lights the streets from all sides.
    // That ends when the sun is back, although some clouds are still there.
    dome.colorNode = mix(light, soft, mix(float(0.32), float(0), this.dusk)).mul(
      this.veiled.mul(1.9).add(1),
    );
    this.surroundings.add(new Mesh(new SphereGeometry(10, 48, 24), dome));

    scene.fogNode = this.createFog();
    this.setDusk(0);
  }

  /**
   * How the sky looks in the picture. Reflections and far haze use it as well, so that they match.
   * It turns the white hole around the sun into gold: brightness bends towards a limit, so that the
   * sky keeps its colours there, and only a small core stays blinding. `sunny` is less than 1 where
   * clouds hide the sun.
   */
  grade(sky: Node<'vec3'>, view: Node<'vec3'>, sunny: Node<'float'> = float(1)): Node<'vec3'> {
    // The real sun disc is so bright that bloom would flood the picture with it.
    const bright = sky.min(vec3(6, 5.4, 4.6)).toVar();
    // A camera that shows sunlit walls well would burn out the sky, so it gets darker by day.
    const grey = dot(bright, vec3(0.2126, 0.7152, 0.0722));
    // Clouds have hardly any colour. They stay white, or the sky would look like rain.
    const most = max(bright.x, max(bright.y, bright.z));
    const least = min(bright.x, min(bright.y, bright.z));
    const angle = max(dot(view, this.sunDirection), 0).toVar();
    // The pale glow around the sun has no colour either, but it isn't a cloud.
    const cloud = smoothstep(0.42, 0.12, most.sub(least).div(max(most, 0.001))).mul(
      pow(angle, 5).mul(0.85).oneMinus(),
    );
    const deep = mix(vec3(grey), bright, 1.25)
      .max(0)
      .mul(mix(0.5, 0.74, cloud));
    const color = mix(deep, bright, smoothstep(0.4, 0.95, this.dusk)).toVar();
    const light = max(dot(color, vec3(0.2126, 0.7152, 0.0722)), 0.0001).toVar();
    // Towards the sun even less is enough, everywhere else clouds have to stay white.
    const wide = pow(angle, 4).toVar();
    const knee = mix(float(0.6), float(0.4), wide);
    const room = mix(mix(float(0.62), float(0.4), wide), float(1.1), smoothstep(0.6, 1, this.dusk));
    const over = max(light.sub(knee), 0);
    const bent = min(light, knee).add(exp(over.div(room).negate()).oneMinus().mul(room));
    // Mixed and not multiplied, because blue times gold is green.
    const halo = pow(angle, 14).mul(0.4).add(pow(angle, 60).mul(0.4)).mul(sunny);
    const gold = mix(vec3(1.36, 0.92, 0.42), vec3(1.6, 0.78, 0.3), this.dusk);
    const core = pow(angle, 260).mul(0.5).add(pow(angle, 1800).mul(3)).mul(sunny);
    const rich = mix(vec3(light), color, wide.mul(0.7).add(1)).max(0);
    return mix(rich.mul(bent.div(light)), gold.mul(bent), clamp(halo, 0, 1)).add(
      vec3(1, 0.8, 0.5).mul(core),
    );
  }

  /** The sky as a mirror shows it, with its clouds. */
  mirrored(direction: Node<'vec3'>): Node<'vec3'> {
    const clear = this.overcast.oneMinus();
    const sky = this.grade(this.radiance(direction, float(1)), direction, clear);
    return this.heaps.over(sky, direction, 2, clear);
  }

  /** Colour of the sky in a direction. Higher levels are blurrier. */
  radiance(direction: Node<'vec3'>, level: Node<'float'>): Node<'vec3'> {
    const place = vec2(
      atan(direction.z, direction.x).div(TAU).add(0.5),
      asin(clamp(direction.y, -1, 1))
        .div(Math.PI)
        .add(0.5),
    );
    return texture(this.map.texture, place).level(level).rgb;
  }

  /** Forward scattering of sunlight in hazy air. */
  sunGlow(direction: Node<'vec3'>): Node<'float'> {
    const angle = max(dot(direction, this.sunDirection), 0);
    return pow(angle, 6).mul(0.35).add(pow(angle, 48).mul(0.5));
  }

  private createFog(): Node {
    const ray = positionWorld.sub(cameraPosition);
    const distance = ray.length();
    const direction = ray.div(max(distance, 0.001));
    // Exponential height fog, integrated along the view ray. It is thickest over the water.
    const scale = float(1 / 90);
    const rise = ray.y.mul(scale);
    const slope = rise
      .abs()
      .lessThan(0.002)
      .select(
        float(1).sub(rise.mul(0.5)),
        float(1)
          .sub(exp(rise.negate()))
          .div(rise.abs().lessThan(0.002).select(float(1), rise)),
      );
    const depth = distance
      .mul(this.haze)
      .mul(exp(max(cameraPosition.y, -4).mul(scale).negate()))
      .mul(clamp(slope, 0, 12));
    const amount = float(1).sub(exp(depth.negate()));
    // Far away, haze has to end in the very colour of the sky behind it.
    const last = smoothstep(0.5, 0.95, amount);
    const lowest = mix(float(0.05), float(0.006), last);
    const flat = normalize(vec3(direction.x, max(direction.y, lowest), direction.z));
    // Haze never gets as bright as the sky around the sun, or it would swallow the skyline.
    // By day the air between the towers is blue. At dusk it takes the colours of the sky.
    const most = mix(vec3(0.56, 0.7, 0.88), vec3(1.05, 1.08, 1.1), this.dusk);
    const sky = Fn(() => {
      const plain = this.radiance(flat, mix(float(4), float(1), last)).toVar();
      // Most of the picture is close, where this makes no difference.
      If(last.greaterThan(0), () => {
        plain.assign(mix(plain, this.grade(plain, flat, this.overcast.oneMinus()), last));
      });
      return plain;
    })();
    const air = min(sky, most).add(
      this.sunColor.mul(this.sunGlow(direction)).mul(last.oneMinus().mul(0.03)),
    );
    return this.pulse.over(fog(air, amount) as unknown as Node<'vec4'>);
  }

  setDusk(value: number): void {
    // Steps too small to see, because every change refreshes all the chunks.
    const dusk = Math.round(clampNumber(value, 0, 1) * DUSK_STEPS) / DUSK_STEPS;
    if (dusk === this.shown) return;
    this.shown = dusk;
    refreshStill();
    this.dusk.value = dusk;
    const elevation = lerp(DAY_ELEVATION, DUSK_ELEVATION, dusk ** 0.8);
    const direction = this.sunDirection.value.set(
      Math.cos(elevation) * Math.cos(SUN_AZIMUTH),
      Math.sin(elevation),
      Math.cos(elevation) * Math.sin(SUN_AZIMUTH),
    );
    this.sun.position.copy(direction);
    const low = dusk ** 1.4;
    this.sun.color.setRGB(1, lerp(0.76, 0.42, low), lerp(0.48, 0.2, low));
    // The sun stays strong and shadows stay dark until shortly before it sets.
    this.sun.intensity = lerp(7.4, 0.85, dusk ** 1.8);
    this.clearSun.copy(this.sun.color).multiplyScalar(this.sun.intensity);
    this.directSun.value.copy(this.clearSun);
    this.clearGround.setRGB(
      lerp(0.36, 0.035, dusk),
      lerp(0.29, 0.032, dusk),
      lerp(0.19, 0.045, dusk),
    );
    this.clearHaze = lerp(0.00015, 0.00045, dusk);
    this.scene.environmentIntensity = lerp(0.33, 1.8, dusk ** 1.7);
    for (const sky of [this.sky as SkySettings, this.mapSky as SkySettings]) {
      sky.rayleigh.value = lerp(1.35, 2.1, dusk);
      sky.mieCoefficient.value = lerp(0.0009, 0.006, dusk);
      sky.mieDirectionalG.value = lerp(0.87, 0.8, dusk);
      sky.cloudCoverage.value = lerp(0.27, 0.36, dusk);
      sky.cloudDensity.value = 0.42;
      sky.cloudElevation.value = 0.5;
      sky.cloudScale.value = 0.00018;
      // Negative, so that the clouds drift with the wind and with their shadows on the ground.
      sky.cloudSpeed.value = -0.000007;
      sky.sunPosition.value.copy(direction);
    }
    this.mapSky.showSunDisc.value = 0;
    this.dimForShower();
    this.updateDeck();
    // The light from the sky is expensive to filter and changes slowly, so it follows in steps.
    const finished = dusk === 0 || dusk === 1;
    if (Math.abs(dusk - this.lit) > 0.03 || (finished && dusk !== this.lit)) {
      this.lit = dusk;
      this.renderSurroundings();
    }
  }

  /** Clouds of a shower in front of the sky, and what they do to the light. Call on every frame. */
  setShower(shower: ShowerLight): void {
    const { overcast, leaving, shade, rain, fresh } = shower;
    if (overcast + this.shower.overcast + rain + fresh + this.shower.fresh === 0) return;
    Object.assign(this.shower, { overcast, leaving, shade, rain, fresh });
    this.updateDeck();
    // Chunks keep these values for themselves, so they change in steps that nobody can see.
    const key = [shade, rain, fresh].map((value) => Math.round(value * WEATHER_STEPS)).join(' ');
    if (key !== this.showerKey) {
      this.showerKey = key;
      this.dimForShower();
      refreshStill();
    }
    const settled = overcast === 0 || overcast === 1;
    const change = Math.max(
      Math.abs(overcast - this.litOvercast),
      Math.abs(shade - this.veiled.value) * 0.8,
    );
    if (change > 0.05 || (settled && change > 0)) {
      this.litOvercast = overcast;
      this.overcast.value = overcast;
      this.veiled.value = shade;
      this.renderSurroundings();
    }
  }

  private updateDeck(): void {
    const { overcast, leaving } = this.shower;
    this.deck.update(overcast, leaving, this.dusk.value, windTime.value);
  }

  private dimForShower(): void {
    const { shade, rain, fresh } = this.shower;
    rainCover.value = shade;
    // Haze and water glow where the sun shines through them.
    this.sunColor.value.copy(this.clearSun).multiplyScalar(1 - 0.95 * shade);
    this.groundColor.value.copy(this.clearGround).multiplyScalar(1 - 0.5 * shade);
    this.haze.value = this.clearHaze * (1 + RAIN_HAZE * rain) * (1 - WASHED * fresh * (1 - rain));
  }

  /** Draws the map of the sky and the light that comes from it. */
  private renderSurroundings(): void {
    const target = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.map);
    this.mapQuad.render(this.renderer);
    this.renderer.setRenderTarget(target);
    // A new texture would make every material compile again.
    this.environment = this.pmrem.fromScene(this.surroundings, 0, 0.1, 100, {
      renderTarget: this.environment ?? null,
    } as never) as unknown as RenderTarget;
    this.scene.environment = this.environment.texture;
  }

  /** Draws the shadows of the skyline when the sun has moved. Needs the city to be loaded. */
  updateFarShadow(force = false): void {
    if (!force && this.shadowDirection.angleTo(this.sunDirection.value) < 0.008) return;
    this.shadowDirection.copy(this.sunDirection.value);
    this.farShadow.render(this.shadowDirection);
    refreshStill();
  }

  update(camera: Camera): void {
    this.sky.position.copy(camera.position);
    this.clouds.update(windTime.value, this.sunDirection.value, windDirection.value);
  }

  dispose(): void {
    this.farShadow.dispose();
    this.clouds.dispose();
    this.heaps.dispose();
    this.map.dispose();
    this.environment?.dispose();
    this.pmrem.dispose();
    this.sun.dispose();
  }
}

/** Angle between two unit vectors, for effects around the sun. */
export const angleBetween = (a: Node<'vec3'>, b: Node<'vec3'>): Node<'float'> =>
  acos(clamp(dot(a, b), -1, 1));
