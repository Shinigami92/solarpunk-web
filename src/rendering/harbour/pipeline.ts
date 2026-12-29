import {
  clamp,
  convertToTexture,
  dot,
  float,
  Fn,
  fract,
  luminance,
  mix,
  mrt,
  normalView,
  output,
  pass,
  pow,
  renderOutput,
  rtt,
  screenUV,
  sin,
  smoothstep,
  uniform,
  vec2,
  vec3,
  vec4,
  velocity,
} from 'three/tsl';
import {
  AgXToneMapping,
  BlendMode,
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
import type { PipelineOptions } from '../pipeline.ts';
import { everyKind } from '../warm-up.ts';

/** From the scene in the sky to the screen: black that stays black, and lights that glow. */
export class SkyPipeline {
  /** 0 is black, 1 is the normal picture. */
  readonly exposure = uniform(1);
  private readonly time = uniform(0);
  private readonly pipeline: RenderPipeline;
  private readonly main: ReturnType<typeof pass>;
  private readonly disposables: { dispose(): void }[] = [];

  constructor(
    renderer: WebGPURenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    options: Pick<PipelineOptions, 'occlusion' | 'bloom' | 'effectScale'>,
  ) {
    const main = (this.main = pass(scene, camera));
    const targets = mrt({ output, normal: normalView, velocity });
    for (const name of ['normal', 'velocity'])
      targets.setBlendMode(name, new BlendMode(MaterialBlending));
    main.setMRT(targets);
    this.disposables.push(main);
    const depth = main.getTextureNode('depth');
    let color = main.getTextureNode() as unknown as Node<'vec4'>;
    if (options.occlusion) {
      const occlusion = ao(depth, main.getTextureNode('normal'), camera);
      occlusion.resolutionScale = options.effectScale;
      occlusion.radius.value = 0.7;
      occlusion.thickness.value = 1;
      occlusion.distanceExponent.value = 1.5;
      occlusion.samples.value = 10;
      occlusion.useTemporalFiltering = true;
      this.disposables.push(occlusion);
      const open = (occlusion.getTextureNode().sample(screenUV) as unknown as Node<'vec4'>).r;
      const bright = smoothstep(0.5, 2.2, luminance(color.rgb));
      color = vec4(color.rgb.mul(mix(open.mul(0.85).add(0.15), float(1), bright)), 1);
    }
    const resolved = traa(convertToTexture(color), depth, main.getTextureNode('velocity'), camera);
    this.disposables.push(resolved);
    let image = resolved as unknown as Node<'vec4'>;
    if (options.bloom) {
      const glow = bloom(image, 0.24, 0.78, 0.85);
      image = vec4(image.rgb.add((glow as unknown as Node<'vec4'>).rgb), 1);
      this.disposables.push(glow);
    }
    const mapped = rtt(
      renderOutput(vec4(image.rgb.mul(this.exposure.mul(1.2)), 1), AgXToneMapping, SRGBColorSpace),
      null,
      null,
      { type: UnsignedByteType, depthBuffer: false } as never,
    );
    const crisp = sharpen(mapped, 0.3);
    this.disposables.push(crisp as unknown as { dispose(): void });
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputColorTransform = false;
    this.pipeline.outputNode = this.grade(crisp as unknown as Node<'vec4'>);
  }

  private grade(image: Node<'vec4'>): Node<'vec4'> {
    return Fn(() => {
      const color = clamp(image.rgb, 0, 1).toVar();
      const light = luminance(color).toVar();
      const curve = color.mul(color).mul(vec3(3).sub(color.mul(2)));
      color.assign(mix(color, curve, 0.42));
      color.assign(mix(vec3(luminance(color)), color, 1.3).max(0));
      color.mulAssign(mix(vec3(0.94, 0.99, 1.07), vec3(1.02, 1, 0.97), smoothstep(0, 0.5, light)));
      const edge = screenUV.sub(0.5).mul(vec2(1, 0.86));
      color.mulAssign(float(1).sub(pow(dot(edge, edge).mul(1.5), 1.5).mul(0.5)));
      const grain = fract(
        sin(dot(screenUV.add(fract(this.time)), vec2(12.9898, 78.233))).mul(43758.5453),
      ).sub(0.5);
      color.addAssign(grain.mul(0.012));
      return vec4(color.mul(smoothstep(0, 0.35, this.exposure)), 1);
    })() as unknown as Node<'vec4'>;
  }

  async prepare(renderer: WebGPURenderer): Promise<void> {
    await everyKind(this.main.scene, () => this.main.compileAsync(renderer));
  }

  render(delta: number): void {
    this.time.value += delta;
    this.pipeline.render();
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
    this.pipeline.dispose();
  }
}
