import {
  Fn,
  Discard,
  attribute,
  cameraFar,
  cameraNear,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  dot,
  exp,
  float,
  floor,
  fract,
  max,
  mix,
  mod,
  normalize,
  perspectiveDepthToViewZ,
  positionGeometry,
  pow,
  screenSize,
  screenUV,
  select,
  sin,
  smoothstep,
  step,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  Color,
  ColorManagement,
  Mesh,
  NodeMaterial,
  NoToneMapping,
  NormalBlending,
  Scene,
  Vector3,
  type Node,
  type PerspectiveCamera,
  type WebGPURenderer,
} from 'three/webgpu';
import { facing, sprites } from '../effects.ts';
import { windTime } from '../wind.ts';
import type { RoofMap } from './roofs.ts';

/** Boxes of falling drops around the camera: a small one with large drops, and a wide one. */
const NEAR_BOX = [15, 11, 15] as const;
const WIDE_BOX = [52, 26, 52] as const;
const DROPS = 12000;
/** Share of the drops in the small box. */
const NEAR_SHARE = 0.4;
/** Metres per second. Summer drops are large and fast. */
const FALL = 8.6;
/** Seconds of the way that a picture shows. */
const EXPOSURE = 1 / 38;
const SPLASHES = 1100;
const SPLASH_BOX = 24;
/** Seconds that one splash lasts. */
const SPLASH_TIME = 0.3;

interface Depth {
  sample(place: Node<'vec2'>): Node<'vec4'>;
}

/**
 * Falling drops and their splashes. They are drawn over the finished picture, because the
 * antialiasing would wipe away everything that is only seen for a single frame.
 */
export class RainFront {
  private readonly scene = new Scene();
  private readonly amount = uniform(0);
  private readonly wind = uniform(new Vector3());
  /** Way of the drops against that of the camera, which gives the streaks their direction. */
  private readonly speed = uniform(new Vector3(0, -FALL, 0));
  private readonly nearFall = uniform(new Vector3());
  private readonly wideFall = uniform(new Vector3());
  private readonly tint = uniform(new Color());
  private readonly gold = uniform(0);
  /** Height of the picture at a distance of one metre, as a factor for pixels. */
  private readonly zoom = uniform(1);
  /** No drop falls closer to the camera than this, for example in a tram. */
  private readonly shelter = uniform(0);
  private readonly before = new Vector3();
  private readonly eye = new Vector3();
  private readonly sun: Node<'vec3'>;
  private readonly depth: Depth;

  constructor(roofs: RoofMap, depth: Depth, sun: Node<'vec3'>) {
    this.sun = sun;
    this.depth = depth;
    this.scene.add(this.createStreaks(roofs), this.createSplashes(roofs));
  }

  /** 1 where nothing solid stands in front of a place with this depth. */
  private free(z: Node<'float'>): Node<'float'> {
    const solid = perspectiveDepthToViewZ(
      this.depth.sample(screenUV).r,
      cameraNear,
      cameraFar,
    ) as unknown as Node<'float'>;
    return step(solid, z);
  }

  private material(): NodeMaterial {
    const material = new NodeMaterial();
    material.transparent = true;
    material.depthTest = material.depthWrite = false;
    material.fog = false;
    material.blending = NormalBlending;
    return material;
  }

  private createStreaks(roofs: RoofMap): Mesh {
    const seed = attribute<'vec4'>('seed', 'vec4');
    const close = seed.w.lessThan(NEAR_SHARE);
    const box = select(close, vec3(...NEAR_BOX), vec3(...WIDE_BOX));
    const fall = select(close, this.nearFall, this.wideFall);
    const start = mod(seed.xyz.mul(box).add(fall).sub(cameraPosition), box)
      .sub(box.div(2))
      .add(cameraPosition)
      .toVar();
    const heavy = fract(seed.w.mul(57.3)).toVar();
    const end = start.sub(this.speed.mul(EXPOSURE).mul(heavy.mul(0.7).add(0.6)));
    const a = cameraViewMatrix.mul(vec4(start, 1)).xyz.toVar();
    const b = cameraViewMatrix.mul(vec4(end, 1)).xyz.toVar();
    const away = start.sub(cameraPosition).toVar();
    const far = away.length().toVar();

    // A quad around the line from one end to the other, a few pixels wide.
    const p = cameraProjectionMatrix.mul(vec4(a, 1)).toVar();
    const q = cameraProjectionMatrix.mul(vec4(b, 1)).toVar();
    const across = p.xy.div(p.w).sub(q.xy.div(q.w)).mul(screenSize).toVar();
    const side = normalize(vec2(across.y.negate(), across.x).add(vec2(0.0001, 0)));
    // Millimetres become pixels. Less than a pixel gets fainter instead of thinner.
    const pixels = this.zoom
      .mul(screenSize.y)
      .div(far.mul(2))
      .mul(heavy.mul(0.0016).add(0.0012))
      .toVar();
    const width = max(pixels, 1.15).mul(1.7).toVar();
    const tip = positionGeometry.y.add(0.5);
    const middle = mix(p, q, tip).toVar();
    const inFront = step(a.z.max(b.z), -0.12);
    const aside = side.mul(positionGeometry.x).mul(width).mul(2).div(screenSize).mul(middle.w);
    const clip = vec4(middle.xy.add(aside), middle.z, middle.w);
    const reach = select(close, NEAR_BOX[0] / 2, WIDE_BOX[0] / 2);
    const open = step(roofs.height(start.xz), start.y);
    const falls = step(fract(seed.w.mul(311.7)), this.amount);
    const fade = smoothstep(reach, reach.mul(0.6), far)
      .mul(smoothstep(0.3, 1.1, far))
      .mul(step(this.shelter, far))
      .mul(open)
      .mul(falls)
      .mul(inFront);
    // Looking towards the sun, each drop is a small lens.
    const towards = max(dot(normalize(away), this.sun), 0);
    const lens = pow(towards, 5).mul(this.gold).toVar();
    const strength = varying(
      fade.mul(pow(pixels.div(1.15).min(1), 0.5)).mul(lens.mul(1.2).add(0.42)),
    );
    const material = this.material();
    material.vertexNode = select(fade.greaterThan(0), clip, vec4(0, 0, -5, 1)) as never;
    const z = varying(mix(a.z, b.z, tip));
    const color = varying(mix(this.tint, vec3(1, 0.93, 0.76), lens.min(1)) as Node<'vec3'>);
    material.fragmentNode = Fn(() => {
      const line = uv().x.sub(0.5).mul(2).toVar();
      const soft = exp(line.mul(line).mul(-3.2));
      const ends = smoothstep(0, 0.35, uv().y).mul(smoothstep(1, 0.55, uv().y));
      const alpha = soft.mul(ends).mul(strength).mul(this.free(z)).toVar();
      Discard(alpha.lessThan(0.004));
      return vec4(color, alpha);
    })();
    const mesh = new Mesh(sprites(DROPS, 71), material);
    mesh.frustumCulled = false;
    return mesh;
  }

  private createSplashes(roofs: RoofMap): Mesh {
    const seed = attribute<'vec4'>('seed', 'vec4');
    const clock = windTime.div(seed.z.mul(0.12).add(SPLASH_TIME)).add(seed.w.mul(40)).toVar();
    const turn = floor(clock).toVar();
    const age = fract(clock).toVar();
    // Every round it falls somewhere else, but stays there until it is over.
    const spot = fract(seed.xy.add(vec2(0.7548, 0.5698).mul(mod(turn, 1024))));
    const place = mod(spot.mul(SPLASH_BOX).sub(cameraPosition.xz), SPLASH_BOX)
      .sub(SPLASH_BOX / 2)
      .add(cameraPosition.xz)
      .toVar();
    const height = roofs.height(place).max(0).toVar();
    const size = seed.z.mul(0.045).add(0.05).toVar();
    const centre = vec3(place.x, height.add(size.mul(0.42)), place.y).toVar();
    const far = centre.sub(cameraPosition).length().toVar();
    const falls = step(fract(seed.w.mul(91.7)), this.amount);
    const strength = varying(
      falls
        .mul(smoothstep(SPLASH_BOX / 2, SPLASH_BOX / 4, far))
        // Right before the eyes they would look like beads.
        .mul(smoothstep(0.7, 2.4, far))
        .mul(step(this.shelter, far))
        .mul(step(0, height.add(50)))
        .mul(0.62),
    );
    const material = this.material();
    material.vertexNode = facing(centre, size);
    const z = varying(cameraViewMatrix.mul(vec4(centre, 1)).z.add(0.06));
    const own = varying(vec2(age, seed.x.mul(61)));
    material.fragmentNode = Fn(() => {
      const at = vec2(uv().x.sub(0.5).mul(2), uv().y).toVar();
      const light = float(0).toVar();
      // A crown of small drops that fly up and fall back.
      for (let i = 0; i < 6; i++) {
        const way = fract(sin(own.y.add(i * 12.98)).mul(43758.5));
        const high = fract(sin(own.y.add(i * 78.23)).mul(23421.6))
          .mul(0.55)
          .add(0.35);
        const t = own.x;
        const x = (i / 5 - 0.5) * 1.7;
        const drop = vec2(
          t.mul(x).mul(way.mul(0.5).add(0.7)),
          t.mul(t.oneMinus()).mul(4).mul(high).add(0.05),
        );
        const blob = way.mul(0.035).add(0.035);
        light.addAssign(smoothstep(blob, blob.mul(0.3), at.sub(drop).length()));
      }
      // The ring on the ground, seen from the side.
      const ring = vec2(at.x, at.y.sub(0.07).mul(4.2)).length();
      const wide = own.x.mul(0.75).add(0.12);
      light.addAssign(smoothstep(0.13, 0.03, ring.sub(wide).abs()).mul(own.x.oneMinus()).mul(0.55));
      const alpha = light
        .min(1)
        .mul(smoothstep(1, 0.7, own.x))
        .mul(strength)
        .mul(this.free(z))
        .toVar();
      Discard(alpha.lessThan(0.006));
      return vec4(this.tint, alpha);
    })();
    const mesh = new Mesh(sprites(SPLASHES, 83), material);
    mesh.frustumCulled = false;
    return mesh;
  }

  /**
   * `amount` from 0 to 1. `gold` tells how much sun falls into the rain, and `shelter` how far away
   * the first drops may fall.
   */
  update(
    camera: PerspectiveCamera,
    delta: number,
    state: { amount: number; dusk: number; gold: number; shelter: number; calm: boolean },
    wind: { x: number; y: number },
  ): void {
    this.amount.value = state.amount * (state.calm ? 0.55 : 1);
    if (state.amount === 0) return;
    this.gold.value = state.gold;
    this.zoom.value = camera.projectionMatrix.elements[5]!;
    this.shelter.value = state.shelter;
    const { wind: air, speed, before, eye } = this;
    air.value.set(wind.x * 2.4, -FALL, wind.y * 2.4);
    eye.copy(camera.position);
    const time = Math.max(delta, 1e-3);
    speed.value.copy(eye).sub(before).divideScalar(time);
    // A jump of the camera is no speed.
    if (speed.value.length() > 45) speed.value.set(0, 0, 0);
    // The whole way of the camera would turn a ride into a tunnel of lines.
    speed.value.multiplyScalar(state.calm ? 0 : -0.7).add(air.value);
    before.copy(eye);
    for (const [fall, box] of [
      [this.nearFall.value, NEAR_BOX],
      [this.wideFall.value, WIDE_BOX],
    ] as const) {
      fall.addScaledVector(air.value, delta);
      fall.set(fall.x % box[0], fall.y % box[1], fall.z % box[2]);
    }
    // Colours of the finished picture, not of the light in the scene.
    const evening = state.dusk;
    this.tint.value.setRGB(
      0.8 - 0.42 * evening,
      0.85 - 0.42 * evening,
      0.9 - 0.32 * evening,
      ColorManagement.workingColorSpace,
    );
  }

  /** Draws the rain over the picture on the canvas. */
  render(renderer: WebGPURenderer, camera: PerspectiveCamera): void {
    if (this.amount.value < 0.01) return;
    const { autoClear, toneMapping, outputColorSpace } = renderer;
    renderer.autoClear = false;
    renderer.toneMapping = NoToneMapping;
    renderer.outputColorSpace = ColorManagement.workingColorSpace;
    renderer.render(this.scene, camera);
    Object.assign(renderer, { autoClear, toneMapping, outputColorSpace });
  }

  /** Builds the shaders before the first drop falls. */
  async compile(renderer: WebGPURenderer, camera: PerspectiveCamera): Promise<void> {
    const { toneMapping, outputColorSpace } = renderer;
    renderer.toneMapping = NoToneMapping;
    renderer.outputColorSpace = ColorManagement.workingColorSpace;
    const done = renderer.compileAsync(this.scene, camera);
    Object.assign(renderer, { toneMapping, outputColorSpace });
    await done;
  }
}
