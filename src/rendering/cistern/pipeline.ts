import {
  clamp,
  convertToTexture,
  dot,
  exp,
  float,
  Fn,
  fract,
  getViewPosition,
  interleavedGradientNoise,
  Loop,
  luminance,
  max,
  min,
  mix,
  mrt,
  normalize,
  normalView,
  output,
  pass,
  pow,
  renderOutput,
  rtt,
  screenCoordinate,
  screenUV,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
  velocity,
} from 'three/tsl';
import {
  AgXToneMapping,
  BlendMode,
  HalfFloatType,
  MaterialBlending,
  RenderPipeline,
  SRGBColorSpace,
  UnsignedByteType,
  type Node,
  type PerspectiveCamera,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { sharpen } from 'three/addons/tsl/display/SharpenNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { LIGHTS } from '../../world/cistern/light.ts';
import { noise4Sharp } from '../noise-map.ts';
import type { PipelineOptions } from '../pipeline.ts';
import type { HallLight } from './light.ts';

/** Another hall that brings light in its air of its own. */
export interface OwnAir {
  time: HallLight['time'];
  /** Light between the eye and what `depth` shows, for each place of the screen. */
  air(depth: { sample(uv: Node<'vec2'>): Node<'vec4'> }, camera: PerspectiveCamera): Node<'vec4'>;
}

const STEPS = 18;
/** The haze ends at the walls. */
const REACH = 58;

/** Light that hangs in the damp air: shafts below the wells, and long shadows of the columns. */
const damp = (
  depth: { sample(uv: Node<'vec2'>): Node<'vec4'> },
  camera: PerspectiveCamera,
  light: HallLight,
): Node<'vec4'> => {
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
    const start = eye.sub(light.origin).toVar();
    const noise = fract(interleavedGradientNoise(screenCoordinate.xy).add(frame.mul(0.618034)));
    const sum = vec3(0).toVar();
    Loop({ start: 0, end: STEPS, type: 'int', condition: '<' }, ({ i }) => {
      const t = float(i).add(noise).div(STEPS).toVar();
      const distance = t.mul(t).mul(reach).toVar();
      const width = t.mul(2).mul(reach).div(STEPS);
      const place = start.add(direction.mul(distance)).toVar();
      // Mist lies on the water and drifts slowly.
      const low = exp(place.y.max(-0.2).mul(-0.62)).toVar();
      const drift = noise4Sharp(
        place.xz
          .mul(0.17)
          .add(vec2(light.time.mul(0.022), place.y.mul(0.21).sub(light.time.mul(0.012)))),
      ).x;
      const density = low
        .mul(drift.mul(2.1).add(0.72).max(0.05))
        .mul(0.5)
        .add(drift.mul(0.22).add(0.24).max(0.05))
        .toVar();
      const sight = light.sight(place);
      const lit = light.soft(place).mul(0.34).toVar();
      LIGHTS.forEach((_, k) => {
        const way = light.lampAt(k).sub(place).toVar();
        // The lift stands next to the eyes, where its glow would hide everything behind it.
        const share = k === 7 ? 0.05 : k === 0 ? 0.045 : 0.17;
        lit.addAssign(light.color(k).mul(sight[k]!).div(way.dot(way).add(1.6)).mul(share));
      });
      const beam = light.beams(place, 0.22).mul(light.day);
      lit.addAssign(light.dayColor.mul(beam).mul(drift.mul(1.4).add(0.95)).mul(1.15));
      sum.addAssign(lit.mul(density).mul(width));
    });
    // Bright mist stays thin, or the awakened hall would drown in milk.
    const mist = sum.mul(0.052).toVar();
    return vec4(mist.div(mist.dot(vec3(0.33)).mul(2.6).add(1)), 1);
  })();
};

/** Everything between the hall and the screen. It has its own look: deep shadows, clear colours. */
export class HallPipeline {
  /** 0 is black, 1 is the normal picture. */
  readonly exposure = uniform(1);
  private readonly pipeline: RenderPipeline;
  private readonly main: ReturnType<typeof pass>;
  private readonly disposables: { dispose(): void }[] = [];

  constructor(
    renderer: WebGPURenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    light: HallLight | OwnAir,
    options: Pick<PipelineOptions, 'occlusion' | 'shafts' | 'bloom' | 'effectScale'>,
  ) {
    const main = (this.main = pass(scene, camera));
    const targets = mrt({ output, normal: normalView, velocity });
    // Additive light adds nothing to normals and motion, so it has to blend there too.
    for (const name of ['normal', 'velocity'])
      targets.setBlendMode(name, new BlendMode(MaterialBlending));
    main.setMRT(targets);
    this.disposables.push(main);
    const depth = main.getTextureNode('depth');
    let color = main.getTextureNode() as unknown as Node<'vec4'>;
    if (options.occlusion) {
      const occlusion = ao(depth, main.getTextureNode('normal'), camera);
      occlusion.resolutionScale = options.effectScale;
      occlusion.radius.value = 0.8;
      occlusion.thickness.value = 1.1;
      occlusion.distanceExponent.value = 1.5;
      occlusion.scale.value = 1.2;
      occlusion.samples.value = 12;
      occlusion.useTemporalFiltering = true;
      this.disposables.push(occlusion);
      const open = (occlusion.getTextureNode().sample(screenUV) as unknown as Node<'vec4'>).r;
      // Whatever shines by itself has no shadow on it.
      const bright = smoothstep(0.5, 2.2, luminance(color.rgb));
      color = vec4(color.rgb.mul(mix(open.mul(0.92).add(0.08), float(1), bright)), 1);
    }
    if (options.shafts) {
      const mist =
        'air' in light ? light.air(depth as never, camera) : damp(depth as never, camera, light);
      const air = rtt(mist, null, null, {
        type: HalfFloatType,
        depthBuffer: false,
        resolutionScale: options.effectScale,
      } as never);
      color = vec4(color.rgb.add((air as unknown as Node<'vec4'>).rgb), 1);
      this.disposables.push(air as unknown as { dispose(): void });
    }
    const resolved = traa(convertToTexture(color), depth, main.getTextureNode('velocity'), camera);
    this.disposables.push(resolved);
    let image = resolved as unknown as Node<'vec4'>;
    if (options.bloom) {
      const glow = bloom(image, 0.2, 0.72, 0.72);
      image = vec4(image.rgb.add((glow as unknown as Node<'vec4'>).rgb), 1);
      this.disposables.push(glow);
    }
    const mapped = rtt(
      renderOutput(vec4(image.rgb.mul(this.exposure.mul(1.25)), 1), AgXToneMapping, SRGBColorSpace),
      null,
      null,
      { type: UnsignedByteType, depthBuffer: false } as never,
    );
    const crisp = sharpen(mapped, 0.3);
    this.disposables.push(crisp as unknown as { dispose(): void });
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputColorTransform = false;
    this.pipeline.outputNode = grade(
      crisp as unknown as Node<'vec4'>,
      light.time,
      this.exposure as unknown as Node<'float'>,
    );
  }

  /** Builds the materials of the hall in small pieces, while the game goes on. */
  async prepare(renderer: WebGPURenderer): Promise<void> {
    await this.main.compileAsync(renderer);
  }

  render(): void {
    this.pipeline.render();
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
    this.pipeline.dispose();
  }
}

/** Teal and violet in the shadows, gold in the lights, and black that stays black. */
const grade = (image: Node<'vec4'>, time: Node<'float'>, open: Node<'float'>): Node<'vec4'> =>
  Fn(() => {
    const color = clamp(image.rgb, 0, 1).toVar();
    const light = luminance(color).toVar();
    const curve = color.mul(color).mul(vec3(3).sub(color.mul(2)));
    color.assign(mix(color, curve, mix(float(0.3), 0.55, smoothstep(0.02, 0.4, light))));
    color.assign(max(mix(vec3(luminance(color)), color, 1.38), 0));
    const shade = float(1).sub(smoothstep(0, 0.45, light));
    color.mulAssign(mix(vec3(1), vec3(0.88, 1.0, 1.08), shade));
    color.mulAssign(mix(vec3(1), vec3(1.03, 1.0, 0.95), smoothstep(0.45, 1, light)));
    const edge = screenUV.sub(0.5).mul(vec2(1, 0.86));
    color.mulAssign(float(1).sub(pow(dot(edge, edge).mul(1.55), 1.4).mul(0.7)));
    const grain = fract(
      sin(dot(screenUV.add(fract(time)), vec2(12.9898, 78.233))).mul(43758.5453),
    ).sub(0.5);
    color.addAssign(grain.mul(0.016));
    // Tone mapping leaves a grey veil on a dark picture, which the fade has to hide.
    return vec4(color.mul(smoothstep(0, 0.35, open)), 1);
  })();
