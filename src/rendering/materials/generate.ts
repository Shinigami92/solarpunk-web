import {
  ExternalTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  type WebGPURenderer,
} from 'three/webgpu';
import { NOISE } from './noise.ts';
import type { Recipe } from './recipes.ts';

export interface TextureSet {
  /** Square root of the linear albedo, and height. */
  color: ExternalTexture;
  /** Tangent space normal xy, roughness and occlusion. */
  detail: ExternalTexture;
  bytes: number;
  dispose(): void;
}

const FORMAT = 'rgba8unorm';

// The DOM library of TypeScript has the WebGPU types, but not these constants.
const BINDING = 0x04;
const STORAGE = 0x08;
const COPY_TO_BUFFER = 0x08;
const UNIFORM_BUFFER = 0x40;
const COMPUTE = 0x4;

/** Colour goes straight into the array. Height and roughness are kept in full precision. */
const paintShader = (recipe: Recipe, size: number): string => /* wgsl */ `
const PERIOD = vec2f(${recipe.period[0].toFixed(5)}, ${recipe.period[1].toFixed(5)});
@group(0) @binding(0) var colorOut: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(1) var heightOut: texture_storage_2d<rg32float, write>;
${NOISE}
fn surface(uv: vec2f, m: vec2f) -> Px {${recipe.code}
}
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let uv = (vec2f(id.xy) + 0.5) / ${size}.0;
  let px = surface(uv, uv * PERIOD);
  let albedo = sqrt(clamp(px.albedo, vec3f(0.0), vec3f(1.0)));
  textureStore(colorOut, id.xy, vec4f(albedo, sat(px.height)));
  textureStore(heightOut, id.xy, vec4f(px.height, sat(px.rough), 0.0, 0.0));
}`;

/** Normal, roughness and occlusion all come from the same height. */
const deriveShader = (size: number): string => /* wgsl */ `
struct Scale { texel: vec2f, relief: f32, unused: f32 }
@group(0) @binding(0) var heightIn: texture_2d<f32>;
@group(0) @binding(1) var detailOut: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(2) var<uniform> scale: Scale;
const MASK = ${size - 1};
fn h(p: vec2i) -> f32 { return textureLoad(heightIn, p & vec2i(MASK), 0).x; }
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  let here = textureLoad(heightIn, p, 0).xy;
  let a = h(p + vec2i(-1, -1)); let b = h(p + vec2i(0, -1)); let c = h(p + vec2i(1, -1));
  let d = h(p + vec2i(-1, 0)); let e = h(p + vec2i(1, 0));
  let f = h(p + vec2i(-1, 1)); let g = h(p + vec2i(0, 1)); let i = h(p + vec2i(1, 1));
  let slope = vec2f(c + 2.0 * e + i - a - 2.0 * d - f, f + 2.0 * g + i - a - 2.0 * b - c)
    / 8.0 * scale.relief / scale.texel;
  let normal = normalize(vec3f(-slope, 1.0));
  // The horizon in twelve directions, near and far.
  var open = 0.0;
  for (var k = 0; k < 12; k++) {
    let angle = f32(k) * 0.5235988 + 0.2;
    let way = vec2f(cos(angle), sin(angle));
    var horizon = 0.0;
    var reach = 1.5;
    for (var j = 0; j < 6; j++) {
      let o = way * reach;
      let rise = (h(p + vec2i(round(o))) - here.x) * scale.relief;
      let t = rise / length(o * scale.texel);
      horizon = max(horizon, t / sqrt(1.0 + t * t) * (1.0 - f32(j) * 0.09));
      reach *= 1.9;
    }
    open += 1.0 - horizon;
  }
  let occlusion = pow(open / 12.0, 1.25);
  textureStore(detailOut, p, vec4f(normal.xy * 0.5 + 0.5, here.y, occlusion));
}`;

/**
 * Colour is averaged in linear light. Averaging normals shortens them: the lost length is the
 * roughness that the smaller image can't show as bumps any more, so it is added there.
 */
const SHRINK = /* wgsl */ `
@group(0) @binding(0) var colorIn: texture_2d<f32>;
@group(0) @binding(1) var detailIn: texture_2d<f32>;
@group(0) @binding(2) var colorOut: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(3) var detailOut: texture_storage_2d<rgba8unorm, write>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(colorOut);
  if (id.x >= size.x || id.y >= size.y) { return; }
  var color = vec4f(0.0);
  var normal = vec3f(0.0);
  var gloss = 0.0;
  var occlusion = 0.0;
  for (var i = 0u; i < 4u; i++) {
    let p = id.xy * 2u + vec2u(i & 1u, i >> 1u);
    let c = textureLoad(colorIn, p, 0);
    let d = textureLoad(detailIn, p, 0);
    color += vec4f(c.rgb * c.rgb, c.a);
    let xy = d.xy * 2.0 - 1.0;
    normal += vec3f(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
    let alpha = d.z * d.z;
    gloss += alpha * alpha;
    occlusion += d.w;
  }
  color *= 0.25;
  normal *= 0.25;
  let r = clamp(length(normal), 0.3, 1.0);
  let spread = min((1.0 - r * r) / (r * (3.0 - r * r)), 0.25);
  let alpha2 = min(gloss * 0.25 + spread, 1.0);
  textureStore(colorOut, id.xy, vec4f(sqrt(color.rgb), color.a));
  textureStore(detailOut, id.xy, vec4f(normalize(normal).xy * 0.5 + 0.5, pow(alpha2, 0.25), occlusion * 0.25));
}`;

function wrap(source: GPUTexture, anisotropy: number): ExternalTexture {
  const texture = new ExternalTexture(source);
  // The type only knows flat external textures, the renderer binds arrays just as well.
  Object.assign(texture, { isArrayTexture: true });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = NoColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

export async function generateTextures(
  renderer: WebGPURenderer,
  recipes: readonly Recipe[],
  size: number,
  anisotropy: number,
): Promise<TextureSet> {
  const { device } = renderer.backend as unknown as { device?: GPUDevice };
  if (!device) throw new Error('The material library needs WebGPU.');

  const mipLevelCount = Math.log2(size) + 1;
  const layers = recipes.length;
  const array = (label: string): GPUTexture =>
    device.createTexture({
      label,
      size: [size, size, layers],
      format: FORMAT,
      mipLevelCount,
      usage: BINDING | STORAGE,
    });
  const color = array('material color and height');
  const detail = array('material normal, roughness and occlusion');
  const height = device.createTexture({
    label: 'material height',
    size: [size, size],
    format: 'rg32float',
    usage: BINDING | STORAGE,
  });

  const store = (binding: number, format: GPUTextureFormat): GPUBindGroupLayoutEntry => ({
    binding,
    visibility: COMPUTE,
    storageTexture: { access: 'write-only', format },
  });
  const read = (binding: number): GPUBindGroupLayoutEntry => ({
    binding,
    visibility: COMPUTE,
    texture: { sampleType: 'unfilterable-float' },
  });
  const paintLayout = device.createBindGroupLayout({
    entries: [store(0, FORMAT), store(1, 'rg32float')],
  });
  const deriveLayout = device.createBindGroupLayout({
    entries: [
      read(0),
      store(1, FORMAT),
      { binding: 2, visibility: COMPUTE, buffer: { type: 'uniform' } },
    ],
  });
  const shrinkLayout = device.createBindGroupLayout({
    entries: [read(0), read(1), store(2, FORMAT), store(3, FORMAT)],
  });
  const pipeline = (
    label: string,
    layout: GPUBindGroupLayout,
    code: string,
  ): Promise<GPUComputePipeline> =>
    device.createComputePipelineAsync({
      label,
      layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
      compute: { module: device.createShaderModule({ label, code }) },
    });

  const [derive, shrink, ...paint] = await Promise.all([
    pipeline('derive', deriveLayout, deriveShader(size)),
    pipeline('shrink', shrinkLayout, SHRINK),
    ...recipes.map((recipe, i) => pipeline(`surface ${i}`, paintLayout, paintShader(recipe, size))),
  ]);

  const view = (texture: GPUTexture, layer: number, level: number): GPUTextureView =>
    texture.createView({
      dimension: '2d',
      baseArrayLayer: layer,
      arrayLayerCount: 1,
      baseMipLevel: level,
      mipLevelCount: 1,
    });
  const flat = height.createView();
  const uniforms: GPUBuffer[] = [];
  for (const [layer, recipe] of recipes.entries()) {
    const scale = device.createBuffer({
      size: 16,
      usage: UNIFORM_BUFFER | COPY_TO_BUFFER,
    });
    device.queue.writeBuffer(
      scale,
      0,
      new Float32Array([recipe.period[0] / size, recipe.period[1] / size, recipe.relief, 0]),
    );
    uniforms.push(scale);
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    const run = (
      program: GPUComputePipeline,
      layout: GPUBindGroupLayout,
      resources: GPUBindingResource[],
      side: number,
    ): void => {
      const entries = resources.map((resource, binding) => ({ binding, resource }));
      pass.setPipeline(program);
      pass.setBindGroup(0, device.createBindGroup({ layout, entries }));
      pass.dispatchWorkgroups(Math.ceil(side / 8), Math.ceil(side / 8));
    };
    run(paint[layer]!, paintLayout, [view(color, layer, 0), flat], size);
    run(derive, deriveLayout, [flat, view(detail, layer, 0), { buffer: scale }], size);
    for (let level = 1; level < mipLevelCount; level++) {
      const from = [view(color, layer, level - 1), view(detail, layer, level - 1)];
      const to = [view(color, layer, level), view(detail, layer, level)];
      run(shrink, shrinkLayout, [...from, ...to], size >> level);
    }
    pass.end();
    device.queue.submit([encoder.finish()]);
  }
  await device.queue.onSubmittedWorkDone();
  height.destroy();
  for (const buffer of uniforms) buffer.destroy();

  let bytes = 0;
  for (let level = 0; level < mipLevelCount; level++) bytes += (size >> level) ** 2 * 8 * layers;
  const textures = { color: wrap(color, anisotropy), detail: wrap(detail, anisotropy) };
  return {
    ...textures,
    bytes,
    dispose() {
      textures.color.dispose();
      textures.detail.dispose();
      color.destroy();
      detail.destroy();
    },
  };
}
