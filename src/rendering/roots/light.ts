import {
  cameraPosition,
  exp,
  float,
  Fn,
  fract,
  getViewPosition,
  interleavedGradientNoise,
  Loop,
  max,
  min,
  mix,
  normalize,
  positionWorld,
  pow,
  screenCoordinate,
  smoothstep,
  texture3D,
  uniform,
  uniformArray,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  Data3DTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
  Vector3,
  Vector4,
  type Node,
  type PerspectiveCamera,
} from 'three/webgpu';
import { VOLUME, VOLUME_HIGH, VOLUME_LOW } from '../../world/roots/glow.ts';
import { smoothstep as smooth } from '../../world/random.ts';
import type { Skin } from '../cistern/light.ts';
import type { OwnAir } from '../cistern/pipeline.ts';
import { noise4Sharp } from '../noise-map.ts';

type Vec3Node = Node<'vec3'>;
type FloatNode = Node<'float'>;

/** Lamps that can shine at the same time, and how many of them also light the mist. */
const LAMPS = 12;
const MISTY = 4;
const STEPS = 13;
const REACH = 62;

/** Turns a loop with a number of rounds that the game changes into something readable. */
const each = (count: Node<'int'>, body: (i: Node<'int'>) => void): void => {
  Loop({ start: 0, end: count as never, type: 'int', condition: '<' }, ({ i }) => body(i as never));
};

interface Lamp {
  x: number;
  y: number;
  z: number;
  wide: number;
  color: readonly number[];
  power: number;
  /** How much it matters for what the player sees. */
  worth: number;
}

/**
 * The light of the root hall. A volume knows what the great roots, the fine ones and the mushrooms
 * give, and a short list of lamps follows the riddle: buds, blooming arches and the light in the
 * player's hand.
 */
export class RootLight implements OwnAir {
  readonly origin = uniform(new Vector3());
  readonly time = uniform(0);
  /** Metres to the lily that the light of a finished level has reached, far away without one. */
  readonly surge = uniform(-100);
  /** How festive the hall is, from 0 to 1. */
  readonly joy = uniform(0);
  private readonly places = Array.from({ length: LAMPS }, () => new Vector4(0, 0, 0, 1));
  private readonly colors = Array.from({ length: LAMPS }, () => new Vector4(0, 0, 0, 0));
  private readonly placeNode = uniformArray<'vec4'>(this.places, 'vec4');
  private readonly colorNode = uniformArray<'vec4'>(this.colors, 'vec4');
  private readonly count = uniform(0, 'int');
  private readonly misty = uniform(0, 'int');
  private readonly volume: Data3DTexture;
  /** All lamps of this frame. The shaders get those that matter most. */
  private readonly wanted: Lamp[] = [];

  constructor(glow: Float32Array) {
    const half = new Uint16Array(glow.length);
    for (let i = 0; i < glow.length; i++) half[i] = DataUtils.toHalfFloat(glow[i]!);
    const map = new Data3DTexture(half, VOLUME.nx, VOLUME.ny, VOLUME.nz);
    map.format = RGBAFormat;
    map.type = HalfFloatType;
    map.magFilter = map.minFilter = LinearFilter;
    map.needsUpdate = true;
    this.volume = map;
  }

  /** Forgets all lamps. Call it before the first `lamp` of a frame. */
  clear(): void {
    this.wanted.length = 0;
  }

  /** Adds a lamp. `wide` is its size in metres, and `power` its strength. */
  lamp(
    x: number,
    y: number,
    z: number,
    wide: number,
    color: readonly number[],
    power: number,
  ): void {
    if (power > 0.01) this.wanted.push({ x, y, z, wide, color, power, worth: 0 });
  }

  /** Call after the last lamp, with the place of the eyes in the frame of the hall. */
  finish(eye: { x: number; y: number; z: number }): void {
    const { wanted, places, colors } = this;
    for (const lamp of wanted) {
      const [dx, dy, dz] = [lamp.x - eye.x, lamp.y - eye.y, lamp.z - eye.z];
      lamp.worth = lamp.power / (dx * dx + dy * dy + dz * dz + 40);
    }
    wanted.sort((a, b) => b.worth - a.worth);
    // Whoever is about to lose its place has no light left by then, so nothing jumps.
    const cut = (place: number): number => wanted[place]?.worth ?? 0;
    const fade = (worth: number, last: number): number =>
      last === 0 ? 1 : smooth(1, 1.5, worth / last);
    const count = Math.min(LAMPS, wanted.length);
    for (let i = 0; i < count; i++) {
      const { x, y, z, wide, color, power, worth } = wanted[i]!;
      const p = power * fade(worth, cut(LAMPS));
      places[i]!.set(x, y, z, wide * wide);
      colors[i]!.set(color[0]! * p, color[1]! * p, color[2]! * p, fade(worth, cut(MISTY)));
    }
    this.count.value = count;
    this.misty.value = Math.min(MISTY, count);
  }

  /** Place in the frame of the hall. */
  get place(): Vec3Node {
    return positionWorld.sub(this.origin);
  }

  /** How awake a place is. Mushrooms shine brighter in a festive hall. */
  wave(_place: Vec3Node): FloatNode {
    return this.joy.mul(0.8).add(0.35);
  }

  edge(place: Vec3Node): FloatNode {
    return this.rush(float(44).add(place.xz.length().sub(26).abs()));
  }

  /** Light of a finished level that runs up all roots. */
  rush(metres: FloatNode): FloatNode {
    const d = metres.sub(this.surge).toVar();
    // A sharp front, and a long glowing tail behind it
    return exp(d.max(0).mul(0.13).negate()).mul(smoothstep(-2.4, 0, d));
  }

  /** Light from everything that never moves, at a place in the air. */
  soft(place: Vec3Node): Vec3Node {
    const low = vec3(...VOLUME_LOW);
    const at = place.sub(low).div(vec3(...VOLUME_HIGH).sub(low));
    const read = (
      texture3D(this.volume, at) as unknown as { level(level: FloatNode): Node<'vec4'> }
    ).level(float(0)).rgb;
    // The shaft above the ceiling has only its leading root.
    // Dark corners stay dark, so that all that glows can be seen.
    const strong = read.dot(vec3(0.3, 0.5, 0.2)).toVar();
    return read
      .mul(strong.div(strong.add(1.1)))
      .mul(smoothstep(31, 27.5, place.y))
      .mul(this.joy.mul(0.3).add(0.62))
      .mul(vec3(0.72, 0.72, 1.3))
      .add(vec3(0.0025, 0.008, 0.021));
  }

  /** Colour of a surface in the light of the hall. */
  shade(skin: Skin, place: Vec3Node): Vec3Node {
    const normal = skin.normal.toVar();
    const albedo = skin.albedo.toVar();
    const roughness = skin.roughness.clamp(0.07, 1).toVar();
    const metalness = (skin.metalness ?? float(0)).toVar();
    const occlusion = (skin.occlusion ?? float(1)).toVar();
    const view = cameraPosition.sub(positionWorld).normalize().toVar();
    const facing = normal.dot(view).clamp(0.02, 1).toVar();
    const mirror = mix(vec3(0.04), albedo, metalness).toVar();
    const alpha = roughness.mul(roughness).toVar();
    const alpha2 = alpha.mul(alpha).toVar();
    const diffuse = vec3(0).toVar();
    const shine = vec3(0).toVar();
    each(this.count as never, (i) => {
      const lamp = (this.placeNode.element(i) as unknown as Node<'vec4'>).toVar();
      const color = (this.colorNode.element(i) as unknown as Node<'vec4'>).rgb;
      const way = lamp.xyz.sub(place).toVar();
      const d2 = way.dot(way).toVar();
      const light = way.div(d2.add(1e-4).sqrt()).toVar();
      const strength = color.div(d2.add(lamp.w)).toVar();
      const slope = normal.dot(light).toVar();
      // Every lamp is wide, so its light reaches a little around the corner.
      const lit = slope.add(0.18).div(1.18).max(0).toVar();
      diffuse.addAssign(
        strength.mul(skin.through ? lit.add(slope.negate().max(0).mul(skin.through)) : lit),
      );
      const nh = normal.dot(light.add(view).normalize()).max(0).toVar();
      const spread = nh.mul(nh).mul(alpha2.sub(1)).add(1);
      const peak = alpha2.div(spread.mul(spread)).min(60);
      shine.addAssign(strength.mul(peak).mul(slope.max(0)));
    });
    shine.mulAssign(mirror.add(pow(facing.oneMinus(), 5).mul(0.3)).mul(0.3));
    // More of the soft light reaches a surface that looks towards it.
    const around = this.soft(place.add(normal.mul(1.3))).toVar();
    diffuse.addAssign(around);
    const bounce = view.negate().reflect(normal).toVar();
    const far = this.soft(place.add(bounce.mul(mix(float(6), 1.5, roughness)))).toVar();
    const rim = mirror.add(
      max(vec3(roughness.oneMinus()), mirror).sub(mirror).mul(pow(facing.oneMinus(), 5)),
    );
    shine.addAssign(far.mul(rim).mul(1.2));
    return albedo
      .mul(metalness.oneMinus())
      .mul(diffuse)
      .mul(occlusion)
      .add(shine.mul(occlusion.mul(0.75).add(0.25)));
  }

  /** Colours fade into the dark. The light in the mist itself comes later. */
  haze(color: Vec3Node): Vec3Node {
    return color.mul(exp(cameraPosition.sub(positionWorld).length().mul(-0.009)));
  }

  /** Mist over the lake, and the glow around everything bright. */
  air(depth: { sample(uv: Node<'vec2'>): Node<'vec4'> }, camera: PerspectiveCamera): Node<'vec4'> {
    const inverse = uniform(camera.projectionMatrixInverse);
    const world = uniform(camera.matrixWorld);
    const frame = uniform(0).onFrameUpdate(({ frameId }) => frameId % 64);
    return Fn(() => {
      const view = getViewPosition(uv(), depth.sample(uv()).r, inverse);
      // This runs on a flat quad with a camera of its own, so the real one comes from its matrix.
      const eye = world.mul(vec4(0, 0, 0, 1)).xyz.toVar();
      const ray = world.mul(vec4(view, 1)).xyz.sub(eye).toVar();
      const reach = min(ray.length(), REACH).toVar();
      const direction = normalize(ray).toVar();
      const start = eye.sub(this.origin).toVar();
      const noise = fract(interleavedGradientNoise(screenCoordinate.xy).add(frame.mul(0.618034)));
      const sum = vec3(0).toVar();
      Loop({ start: 0, end: STEPS, type: 'int', condition: '<' }, ({ i }) => {
        const t = float(i).add(noise).div(STEPS).toVar();
        const distance = t.mul(t).mul(reach).toVar();
        const width = t.mul(2).mul(reach).div(STEPS);
        const place = start.add(direction.mul(distance)).toVar();
        const low = exp(place.y.max(0).mul(-0.5)).toVar();
        const drift = noise4Sharp(
          place.xz
            .mul(0.11)
            .add(vec2(this.time.mul(0.02), place.y.mul(0.16).sub(this.time.mul(0.013)))),
        ).x;
        const density = low
          .mul(drift.mul(2.4).add(0.75).max(0.04))
          .mul(0.75)
          .add(drift.mul(0.3).add(0.26).max(0.04))
          .toVar();
        // The mist itself is cool. Gold belongs to what the light touches.
        const lit = this.soft(place)
          .mul(vec3(0.44, 0.36, 0.66))
          .toVar();
        each(this.misty as never, (k) => {
          const lamp = (this.placeNode.element(k) as unknown as Node<'vec4'>).toVar();
          const color = (this.colorNode.element(k) as unknown as Node<'vec4'>).toVar();
          const way = lamp.xyz.sub(place).toVar();
          lit.addAssign(color.rgb.mul(color.a.mul(0.09)).div(way.dot(way).add(lamp.w).add(1.2)));
        });
        sum.addAssign(lit.mul(density).mul(width));
      });
      const mist = sum.mul(0.034).toVar();
      return vec4(mist.div(mist.dot(vec3(0.33)).mul(2.2).add(1)), 1);
    })();
  }

  dispose(): void {
    this.volume.dispose();
  }
}
