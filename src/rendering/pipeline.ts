import {
  Fn,
  builtinAOContext,
  clamp,
  context,
  dot,
  exp2,
  float,
  fract,
  ivec2,
  luminance,
  max,
  min,
  mix,
  mrt,
  normalViewGeometry,
  packNormalToRGB,
  positionViewDirection,
  select,
  pass,
  pow,
  renderOutput,
  rtt,
  sample,
  screenCoordinate,
  screenUV,
  sin,
  smoothstep,
  textureLoad,
  time,
  uniform,
  unpackRGBToNormal,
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
  RGFormat,
  SRGBColorSpace,
  UnsignedByteType,
  type Node,
  type PerspectiveCamera,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { NEAR_LAYER } from './layers.ts';
import { allowShapeOnly } from './shape-only.ts';
import type { Atmosphere } from './atmosphere.ts';
import { lerp } from '../world/random.ts';
import { lightShafts } from './shafts.ts';
import { throughWater } from './underwater.ts';
import { everyKind } from './warm-up.ts';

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
  // Half precision for both would double the memory that every frame writes and reads.
  const before = pass(scene, camera, { type: UnsignedByteType } as never);
  const motion = before.getTexture('velocity');
  motion.type = HalfFloatType;
  motion.format = RGFormat;
  before.transparent = false;
  allowShapeOnly();
  before.contextNode = context({ invariant: true, shapeOnly: true });
  // The camera also sees the layer of the grass, which would cost its time twice.
  const solid = new Layers();
  solid.enable(NEAR_LAYER);
  before.setLayers(solid);
  // Thin cloth is seen from behind too. A normal that points away would count as fully occluded.
  const towards = normalViewGeometry.dot(positionViewDirection).lessThan(-0.15);
  const seen = select(towards, normalViewGeometry.negate(), normalViewGeometry);
  before.setMRT(mrt({ output: packNormalToRGB(seen), velocity }));
  const normal = before.getTextureNode();
  return {
    pass: before,
    solid,
    depth: before.getTextureNode('depth'),
    normal: sample((uv) => unpackRGBToNormal((normal.sample(uv) as unknown as Node<'vec4'>).rgb)),
    velocity: before.getTextureNode('velocity'),
  };
}

export type Prepass = ReturnType<typeof createPrepass>;

/** `compileAsync` of a pass ignores its layers, and that it leaves out what is transparent. */
function compilePrepass(renderer: WebGPURenderer, prepass: Prepass): Promise<void> {
  const { camera } = prepass.pass;
  const { mask } = camera.layers;
  const { transparent } = renderer;
  camera.layers.mask = prepass.solid.mask;
  renderer.transparent = false;
  // It lists the objects at once and compiles them later.
  const done = prepass.pass.compileAsync(renderer);
  camera.layers.mask = mask;
  renderer.transparent = transparent;
  return done;
}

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

/**
 * Every material that reads the occlusion sets it up again, and each time three.js compiles its
 * shader anew, although nothing about it has changed.
 */
function setUpOnce(occlusion: ReturnType<typeof ao>): void {
  const node = occlusion as unknown as { setup(builder: unknown): unknown };
  const setup = node.setup.bind(occlusion);
  let result: unknown;
  node.setup = (builder) => (result ??= setup(builder));
}

/** Everything between the scene and the screen. */
export class Pipeline {
  readonly exposure = uniform(1);
  private readonly pipeline: RenderPipeline;
  private readonly main: Pass;
  private readonly prepass: Prepass;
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
    this.prepass = prepass;
    const main = (this.main = pass(scene, camera));
    this.disposables.push(prepass.pass, main);

    if (options.occlusion) {
      const occlusion = ao(depth, normal as never, camera);
      occlusion.resolutionScale = options.effectScale;
      occlusion.radius.value = 0.9;
      occlusion.thickness.value = 1.2;
      occlusion.distanceExponent.value = 1.4;
      occlusion.scale.value = 1.15;
      occlusion.samples.value = 12;
      occlusion.useTemporalFiltering = true;
      setUpOnce(occlusion);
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
    // `convertToTexture` would add a depth buffer that nobody reads.
    const beauty = rtt(color, null, null, { type: HalfFloatType, depthBuffer: false } as never);
    this.disposables.push(beauty as unknown as { dispose(): void });
    const resolved = traa(beauty, depth, prepass.velocity, camera);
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
    this.disposables.push(mapped as unknown as { dispose(): void });
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputColorTransform = false;
    this.pipeline.outputNode = grade(crisp(mapped as never, 0.35), atmosphere.dusk);
  }

  /**
   * Compiles the shaders of both passes while the loading screen still shows. The first item of the
   * main pass draws the prepass, which would compile its shaders one after another. `onProgress`
   * hears the share that is ready.
   */
  async compile(renderer: WebGPURenderer, onProgress: (share: number) => void): Promise<void> {
    await compilePrepass(renderer, this.prepass);
    // The pass doesn't hand on the progress. It lists its objects at once and compiles them later.
    renderer.compileAsync = (scene, camera) => {
      Reflect.deleteProperty(renderer, 'compileAsync');
      return renderer.compileAsync(scene, camera, null, ({ loaded, total }) =>
        onProgress(loaded / total),
      );
    };
    await this.main.compileAsync(renderer);
  }

  /**
   * Compiles in the background what the first view doesn't show. Call it again after something new
   * came into the scene, because what is ready already costs nothing.
   */
  async compileRest(renderer: WebGPURenderer): Promise<void> {
    await everyKind(this.main.scene, () => compilePrepass(renderer, this.prepass));
    await everyKind(this.main.scene, () => this.main.compileAsync(renderer));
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

/**
 * Sharpens without halos, as RCAS of AMD FidelityFX does. The node of three.js draws the same into a
 * texture of its own first, which costs one more pass over the whole picture.
 */
const crisp = (image: Node<'vec4'>, softness: number): Node<'vec3'> =>
  Fn(() => {
    const pixel = ivec2(screenCoordinate.xy).toVar();
    const at = (x: number, y: number): Node<'vec3'> =>
      (
        textureLoad(image as never, pixel.add(ivec2(x, y))) as unknown as Node<'vec4'>
      ).rgb.toVar() as unknown as Node<'vec3'>;
    const middle = at(0, 0);
    const [up, left, right, down] = [at(0, -1), at(-1, 0), at(1, 0), at(0, 1)] as const;
    const least = min(min(up, left), min(right, down)).toVar();
    const most = max(max(up, left), max(right, down)).toVar();
    // How much each colour can take before it would clip.
    const low = min(least, middle).div(most.mul(4));
    const high = vec3(1).sub(max(most, middle)).div(least.mul(4).sub(4));
    const lobes = max(low.negate(), high).toVar();
    const lobe = max(float(-0.1875), min(max(lobes.r, max(lobes.g, lobes.b)), 0))
      .mul(exp2(float(-softness)))
      .toVar();
    return up.add(left).add(right).add(down).mul(lobe).add(middle).div(lobe.mul(4).add(1));
  })() as unknown as Node<'vec3'>;

/** Colour grading in display space: warm lights, teal shadows, a little more contrast. */
const grade = (image: Node<'vec3'>, dusk: Node<'float'>): Node<'vec4'> =>
  Fn(() => {
    const color = clamp(image, 0, 1).toVar();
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
