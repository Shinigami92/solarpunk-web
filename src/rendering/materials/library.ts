import { SURFACES } from '../../world/surface.ts';
import { Vector4, type Node, type WebGPURenderer } from 'three/webgpu';
import {
  Fn,
  If,
  float,
  floor,
  fract,
  int,
  mat4,
  mix,
  select,
  smoothstep,
  texture,
  uniform,
  uniformArray,
  vec2,
  vec3,
  vec4,
  wgslFn,
} from 'three/tsl';
import { generateTextures } from './generate.ts';
import { HELPERS } from './recipes.ts';
import { createMaterial, type SurfaceMaterialOptions } from './surface-material.ts';
import { FRONT_VECTORS, frontTable, planLayers, surfaceTable, VECTORS } from './traits.ts';

export interface MaterialLibraryOptions {
  size: 512 | 1024;
  anisotropy?: number;
}

export interface MaterialSample {
  /** Linear colour. */
  albedo: Node<'vec3'>;
  /** Tangent space, x along u, y along v, z out of the surface. */
  normal: Node<'vec3'>;
  roughness: Node<'float'>;
  occlusion: Node<'float'>;
  height: Node<'float'>;
  metalness: Node<'float'>;
}

/** What the shaders share. */
export interface Sampler {
  /** One of the vectors of `surfaceTable`. */
  trait(id: Node<'int'>, vector: number): Node<'vec4'>;
  /** One of the vectors of `frontTable`, by the finish of a tower. */
  front(finish: Node<'int'>, vector: number): Node<'vec4'>;
  /**
   * Both textures of a surface without visible repetition. `drift` is any slowly changing value
   * from 0 to 1 that chooses between shifted copies.
   * Columns: colour and height, normal xy + roughness + occlusion, random values of the block.
   */
  surface(
    id: Node<'int'>,
    uv: Node<'vec2'>,
    dx: Node<'vec2'>,
    dy: Node<'vec2'>,
    drift: Node<'float'>,
    seed: Node<'float'>,
  ): Node<'mat4'>;
  color(
    layer: Node<'int'> | number,
    uv: Node<'vec2'>,
    dx: Node<'vec2'>,
    dy: Node<'vec2'>,
  ): Node<'vec4'>;
  detail(
    layer: Node<'int'> | number,
    uv: Node<'vec2'>,
    dx: Node<'vec2'>,
    dy: Node<'vec2'>,
  ): Node<'vec4'>;
  /** Four masks from 0 to 1. `uv` is in metres, `pixel` is the size of a pixel in metres. */
  macro(uv: Node<'vec2'>, pixel: Node<'float'>): Node<'vec4'>;
  mossLayer: number;
  mossPeriod: number;
}

export interface MaterialLibrary {
  /** `dx` and `dy` are the steps of `uv` to the next pixels. Reads inside of a branch need them. */
  sample(
    layer: Node<'float'>,
    uv: Node<'vec2'>,
    dx?: Node<'vec2'>,
    dy?: Node<'vec2'>,
  ): MaterialSample;
  createSurfaceMaterial(options: SurfaceMaterialOptions): ReturnType<typeof createMaterial>;
  /**
   * Light that falls into rooms by day, as a factor. 1 fits a sun of intensity 5.
   * Set it when the exposure of the scene is very different.
   */
  readonly daylight: { value: number };
  /** Strength of lamps, windows and light lines, as a factor. */
  readonly lamplight: { value: number };
  readonly generationTime: number;
  readonly gpuBytes: number;
  dispose(): void;
}

// Float only, because integer products are slow on many GPUs.
const randomOf = wgslFn<[Node<'vec2'>, Node<'float'>]>(/* wgsl */ `
fn materialHash(q: vec2f, s: f32) -> vec4f {
  var p = fract(vec4f(q, q.x, s) * vec4f(0.1031, 0.1030, 0.0973, 0.1099) + vec4f(0.0, 0.0, s * 0.0371, 0.0));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw) * p.zywx);
}`);

/** The types of matrices don't know that columns can be read. */
export const column = (matrix: Node<'mat4'>, index: number): Node<'vec4'> =>
  (matrix as unknown as { element(index: number): Node<'vec4'> }).element(index);

const hash = (p: Node<'vec2'>, s: Node<'float'>): Node<'vec4'> => randomOf(p, s) as Node<'vec4'>;

export async function createMaterialLibrary(
  renderer: WebGPURenderer,
  options: MaterialLibraryOptions,
): Promise<MaterialLibrary> {
  const started = performance.now();
  const plan = planLayers();
  const textures = await generateTextures(
    renderer,
    plan.recipes,
    options.size,
    options.anisotropy ?? 8,
  );
  const generationTime = performance.now() - started;

  const table = uniformArray<'vec4'>(
    surfaceTable(plan).map((row) => new Vector4(...row)),
    'vec4',
  );
  const fronts = uniformArray<'vec4'>(
    frontTable().map((row) => new Vector4(...row)),
    'vec4',
  );
  const macroLayer = plan.layerOf('macro');
  const macroPeriod = HELPERS.macro.period[0];

  const read =
    (source: typeof textures.color): Sampler['color'] =>
    (layer, uv, dx, dy) =>
      texture(source, uv)
        .depth(typeof layer === 'number' ? int(layer) : layer)
        .grad(dx, dy) as unknown as Node<'vec4'>;
  const color = read(textures.color);
  const detail = read(textures.detail);
  const trait: Sampler['trait'] = (id, vector) =>
    table.element(id.mul(VECTORS).add(vector)) as unknown as Node<'vec4'>;
  const macro: Sampler['macro'] = (uv, pixel) =>
    texture(textures.color, uv.div(macroPeriod))
      .depth(int(macroLayer))
      .level(
        pixel
          .mul(options.size / macroPeriod)
          .max(1)
          .log2(),
      ) as unknown as Node<'vec4'>;

  const surface = Fn(
    ([id, uv, dx, dy, drift, seed]: [
      Node<'int'>,
      Node<'vec2'>,
      Node<'vec2'>,
      Node<'vec2'>,
      Node<'float'>,
      Node<'float'>,
    ]) => {
      const a = trait(id, 0).toVar();
      const b = trait(id, 1).toVar();
      const layer = int(b.w.add(0.5)).toVar();
      const gx = dx.mul(a.xy).toVar();
      const gy = dy.mul(a.xy).toVar();
      const shift = vec2(0).toVar();
      const other = vec2(0).toVar();
      const blend = float(0).toVar();
      const random = vec4(0.5).toVar();
      If(b.z.lessThan(0.5), () => {
        // Rows of blocks: take each row from another place in the patch.
        const upright = b.y.greaterThan(0.5);
        const p = select(upright, uv.yx, uv).toVar();
        const period = select(upright, a.yx, a.xy).reciprocal().toVar();
        const row = floor(p.y.div(a.w)).toVar();
        const odd = row.mod(2).toVar();
        const variety = floor(seed.mul(61));
        const r = hash(vec2(row, 3), variety).toVar();
        const free = a.z.lessThan(0.001);
        const pitch = select(free, float(1), a.z).toVar();
        const along = select(
          free,
          r.x.mul(period.x),
          floor(r.x.mul(period.x).div(pitch).add(0.001)).mul(pitch),
        );
        const rows = period.y.div(a.w).round().toVar();
        const paired = select(b.x.greaterThan(0), float(2), float(1));
        const target = floor(r.y.mul(rows).div(paired).add(0.001))
          .mul(paired)
          .add(select(b.x.greaterThan(0), odd, float(0)));
        const jump = vec2(along, target.sub(row).mul(a.w)).toVar();
        shift.assign(select(upright, jump.yx, jump).mul(a.xy));
        const block = select(free, float(0), floor(p.x.div(pitch).sub(b.x.mul(odd))));
        random.assign(hash(vec2(row, block.add(100)), variety));
      }).ElseIf(b.z.lessThan(1.5), () => {
        // Everything else: blend two shifted copies along a slowly changing value.
        const k = drift.mul(7).toVar();
        const i = floor(k).toVar();
        shift.assign(hash(vec2(i, 9), float(1)).xy);
        other.assign(hash(vec2(i.add(1), 9), float(1)).xy);
        blend.assign(smoothstep(0.3, 0.7, fract(k)));
      });
      const st = uv.mul(a.xy).toVar();
      const c = color(layer, st.add(shift), gx, gy).toVar();
      const d = detail(layer, st.add(shift), gx, gy).toVar();
      If(blend.greaterThan(0.004), () => {
        const c2 = color(layer, st.add(other), gx, gy).toVar();
        const d2 = detail(layer, st.add(other), gx, gy).toVar();
        // The higher copy wins, so that stones and leaves keep their outline.
        const w = blend.add(c2.w.sub(c.w).mul(1.6).mul(blend.mul(blend.oneMinus()).mul(4)));
        const sharp = smoothstep(0.25, 0.75, w).toVar();
        c.assign(mix(c, c2, sharp));
        d.assign(mix(d, d2, sharp));
      });
      return mat4(c, d, random, vec4(0));
    },
  );

  const sampler: Sampler = {
    trait,
    front: (finish, vector) =>
      fronts.element(finish.mul(FRONT_VECTORS).add(vector)) as unknown as Node<'vec4'>,
    surface: (...args) => surface(...args) as unknown as Node<'mat4'>,
    color,
    detail,
    macro,
    mossLayer: plan.layerOf('moss'),
    mossPeriod: HELPERS.moss.period[0],
  };

  const daylight = uniform(1);
  const lamplight = uniform(1);

  return {
    sample(layer, uv, dx = uv.dFdx(), dy = uv.dFdy()) {
      const id = int(layer.add(0.5).clamp(0, SURFACES.length - 1));
      const drift = macro(uv.mul(0.61), dx.length().max(dy.length())).x;
      const all = sampler.surface(id, uv, dx, dy, drift, float(0)).toVar();
      const c = column(all, 0);
      const d = column(all, 1);
      const xy = d.xy.mul(2).sub(1);
      return {
        albedo: c.xyz.mul(c.xyz),
        normal: vec3(xy, xy.dot(xy).oneMinus().max(0.02).sqrt()),
        roughness: d.z,
        occlusion: d.w,
        height: c.w,
        metalness: trait(id, 2).x,
      };
    },
    createSurfaceMaterial: (settings) =>
      createMaterial(sampler, { ...settings, daylight, lamplight }),
    daylight,
    lamplight,
    generationTime,
    gpuBytes: textures.bytes,
    dispose: () => textures.dispose(),
  };
}
