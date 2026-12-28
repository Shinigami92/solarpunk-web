import {
  Fn,
  builtinAOContext,
  clamp,
  context,
  convertToTexture,
  dot,
  float,
  fract,
  luminance,
  max,
  mix,
  mrt,
  normalViewGeometry,
  positionViewDirection,
  select,
  pass,
  pow,
  renderOutput,
  rtt,
  screenUV,
  sin,
  smoothstep,
  time,
  uniform,
  vec2,
  vec3,
  vec4,
  velocity,
} from 'three/tsl';
import {
  AgXToneMapping,
  HalfFloatType,
  Layers,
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
import { NEAR_LAYER } from './layers.ts';
import type { Atmosphere } from './atmosphere.ts';
import { lerp } from '../world/random.ts';
import { lightShafts } from './shafts.ts';
import { throughWater } from './underwater.ts';

export interface PipelineOptions {
  occlusion: boolean;
  shafts: boolean;
  bloom: boolean;
  /** Starts the main pass with the depth of the prepass, so that nothing hidden gets shaded. */
  sharedDepth: boolean;
  /** Share of the full resolution for ambient occlusion and light shafts. */
  effectScale: number;
  /** How awake the city is, which decides how clear the water is. */
  awake: Node<'float'>;
}

/** Depth, normals and motion of everything solid, drawn before the main pass. */
export function createPrepass(scene: Scene, camera: PerspectiveCamera) {
  const before = pass(scene, camera);
  before.transparent = false;
  before.contextNode = context({ invariant: true });
  // The camera also sees the layer of the grass, which would cost its time twice.
  const solid = new Layers();
  solid.enable(NEAR_LAYER);
  before.setLayers(solid);
  // Thin cloth is seen from behind too. A normal that points away would count as fully occluded.
  const towards = normalViewGeometry.dot(positionViewDirection).lessThan(-0.15);
  const seen = select(towards, normalViewGeometry.negate(), normalViewGeometry);
  before.setMRT(mrt({ output: seen, velocity }));
  return {
    pass: before,
    depth: before.getTextureNode('depth'),
    normal: before.getTextureNode(),
    velocity: before.getTextureNode('velocity'),
  };
}

export type Prepass = ReturnType<typeof createPrepass>;

type Pass = ReturnType<typeof pass>;

/**
 * Copies the depth of one pass into another before that one is drawn. It has to be a copy, because
 * water reads the depth while the main pass writes its own.
 */
function shareDepth(renderer: WebGPURenderer, from: Pass, to: Pass): void {
  const backend = renderer.backend as unknown as {
    get(object: object): { texture?: GPUTexture };
  };
  const update = to.updateBefore.bind(to);
  to.updateBefore = (frame) => {
    const source = from.renderTarget.depthTexture!;
    const target = to.renderTarget.depthTexture!;
    const a = backend.get(source).texture;
    const b = backend.get(target).texture;
    // After a change of the size, one frame has to start with an empty depth.
    const fits = !!a && !!b && a.width === b.width && a.height === b.height;
    to.autoClearDepth = !fits;
    if (fits) renderer.copyTextureToTexture(source, target);
    return update(frame);
  };
}

/** Everything between the scene and the screen. */
export class Pipeline {
  readonly exposure = uniform(1);
  private readonly pipeline: RenderPipeline;
  private readonly disposables: { dispose(): void }[] = [];
  private readonly dusk: { readonly value: number };
  private glow: ReturnType<typeof bloom> | undefined;

  constructor(
    renderer: WebGPURenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    prepass: Prepass,
    atmosphere: Atmosphere,
    options: PipelineOptions,
  ) {
    const { depth, normal } = prepass;
    this.dusk = atmosphere.dusk;
    const main = pass(scene, camera);
    this.disposables.push(prepass.pass, main);

    if (options.occlusion) {
      const occlusion = ao(depth, normal, camera);
      occlusion.resolutionScale = options.effectScale;
      occlusion.radius.value = 0.9;
      occlusion.thickness.value = 1.2;
      occlusion.distanceExponent.value = 1.4;
      occlusion.scale.value = 1.15;
      occlusion.samples.value = 12;
      occlusion.useTemporalFiltering = true;
      main.contextNode = context(builtinAOContext(occlusion.getTextureNode().sample(screenUV).r), {
        invariant: true,
      });
      this.disposables.push(occlusion);
      // The occlusion guarantees that the prepass is finished before the main pass starts.
      if (options.sharedDepth) shareDepth(renderer, prepass.pass, main);
    }

    let color = main.getTextureNode() as unknown as Node<'vec4'>;
    if (options.shafts) {
      const shafts = rtt(lightShafts(depth as never, camera, atmosphere, 14), null, null, {
        type: HalfFloatType,
        depthBuffer: false,
        resolutionScale: options.effectScale,
      } as never);
      color = vec4(color.rgb.add((shafts as unknown as Node<'vec4'>).rgb), 1);
      this.disposables.push(shafts as unknown as { dispose(): void });
    }

    color = throughWater(color, depth as never, camera, atmosphere, options.awake);
    const resolved = traa(convertToTexture(color), depth, prepass.velocity, camera);
    this.disposables.push(resolved);
    let image = resolved as unknown as Node<'vec4'>;
    if (options.bloom) {
      const glow = bloom(image, 0.075, 0.6, 1.8);
      this.glow = glow;
      image = vec4(image.rgb.add((glow as unknown as Node<'vec4'>).rgb), 1);
      this.disposables.push(glow);
    }

    const mapped = rtt(
      renderOutput(vec4(image.rgb.mul(this.exposure), 1), AgXToneMapping, SRGBColorSpace),
      null,
      null,
      { type: UnsignedByteType, depthBuffer: false } as never,
    );
    const crisp = sharpen(mapped, 0.35);
    this.disposables.push(crisp as unknown as { dispose(): void });
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputColorTransform = false;
    this.pipeline.outputNode = grade(crisp as unknown as Node<'vec4'>, atmosphere.dusk);
  }

  render(): void {
    if (this.glow) {
      // Lamps and light lines shine more when the sky gets dark.
      this.glow.strength.value = lerp(0.075, 0.2, this.dusk.value);
      this.glow.threshold.value = lerp(1.8, 0.95, this.dusk.value);
    }
    this.pipeline.render();
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
    this.pipeline.dispose();
  }
}

/** Colour grading in display space: warm lights, teal shadows, a little more contrast. */
const grade = (image: Node<'vec4'>, dusk: Node<'float'>): Node<'vec4'> =>
  Fn(() => {
    const color = clamp(image.rgb, 0, 1).toVar();
    const light = luminance(color).toVar();
    // AgX is soft and pale. This brings back contrast and colour without clipping.
    const curve = color.mul(color).mul(vec3(3).sub(color.mul(2)));
    // Dark tones get less of it, so that lawns and leaves in the shade stay green.
    color.assign(mix(color, curve, mix(float(0.2), float(0.58), smoothstep(0.03, 0.42, light))));
    const saturation = mix(float(1.34), float(1.22), dusk);
    color.assign(max(mix(vec3(luminance(color)), color, saturation), 0));
    const shade = float(1).sub(smoothstep(0, 0.5, light));
    const glow = smoothstep(0.45, 1, light);
    const cool = mix(vec3(0.965, 1.005, 1.03), vec3(0.93, 0.98, 1.09), dusk);
    color.mulAssign(mix(vec3(1), cool, shade));
    color.mulAssign(mix(vec3(1), vec3(1.025, 1.0, 0.955), glow));
    const edge = screenUV.sub(0.5).mul(vec2(1, 0.86));
    color.mulAssign(float(1).sub(pow(dot(edge, edge).mul(1.55), 1.5).mul(0.55)));
    const grain = fract(
      sin(dot(screenUV.add(fract(time)), vec2(12.9898, 78.233))).mul(43758.5453),
    ).sub(0.5);
    color.addAssign(grain.mul(0.014));
    return vec4(color, 1);
  })();
