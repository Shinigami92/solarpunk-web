import { grassGroundColor } from './plants/grass.ts';
import {
  abs,
  clamp,
  dot,
  floor,
  float,
  fract,
  mix,
  mod,
  mx_noise_float,
  normalWorldGeometry,
  normalize,
  positionWorld,
  pow,
  select,
  sin,
  smoothstep,
  step,
  texture,
  time,
  transformNormalToView,
  vec2,
  vec3,
} from 'three/tsl';
import {
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  MeshStandardNodeMaterial,
  RGBAFormat,
  type Node,
} from 'three/webgpu';
import { TERRAIN_HALF } from '../world/plan/layout.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { CELL, SIDE } from '../world/plan/raster.ts';
import { districtAt } from '../world/plan/streets.ts';
import { surfaceId } from '../world/surface.ts';

export interface SurfaceSample {
  albedo: Node<'vec3'>;
  /** Tangent space, z points away from the surface. */
  normal: Node<'vec3'>;
  roughness: Node<'float'>;
  occlusion: Node<'float'>;
  height: Node<'float'>;
}

export interface SurfaceSampler {
  sample(layer: Node<'float'>, uv: Node<'vec2'>): SurfaceSample;
}

/** Street edge, water edge, height and kind of paving for the whole terrain. */
export function createFieldTexture(plan: CityPlan): DataTexture {
  const data = new Uint16Array(SIDE * SIDE * 4);
  const half = (value: number): number => DataUtils.toHalfFloat(value);
  const limit = (value: number): number => half(Math.min(60, Math.max(-60, value)));
  for (let iz = 0; iz < SIDE; iz++) {
    for (let ix = 0; ix < SIDE; ix++) {
      const cell = iz * SIDE + ix;
      const { id } = districtAt(ix * CELL - TERRAIN_HALF, iz * CELL - TERRAIN_HALF);
      const paving = id === 'centre' ? 0 : id === 'canals' || id === 'market' ? 1 : 2;
      data[cell * 4] = limit(plan.streetEdge.data[cell]!);
      data[cell * 4 + 1] = limit(plan.water.edge.data[cell]!);
      data[cell * 4 + 2] = half(plan.height.data[cell]!);
      data[cell * 4 + 3] = half(paving);
    }
  }
  const map = new DataTexture(data, SIDE, SIDE, RGBAFormat, HalfFloatType);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** Reads the fields at a place in the world. */
export const fieldsAt = (map: DataTexture, place: Node<'vec2'>): Node<'vec4'> =>
  texture(map, place.add(TERRAIN_HALF + CELL / 2).div(SIDE * CELL));

const hash = (p: Node<'vec2'>): Node<'float'> =>
  fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));

/** Hexagonal slabs. Returns the distance to the joint and a random value per slab. */
function hexagons(place: Node<'vec2'>, size: number) {
  const ratio = vec2(1, 1.7320508);
  const p = place.div(size);
  const a = mod(p, ratio).sub(ratio.mul(0.5));
  const b = mod(p.sub(ratio.mul(0.5)), ratio).sub(ratio.mul(0.5));
  const local = select(dot(a, a).lessThan(dot(b, b)), a, b);
  const id = p.sub(local);
  const q = abs(local);
  const toEdge = float(0.5).sub(q.x.max(dot(q, vec2(0.5, 0.8660254))));
  return { joint: toEdge.mul(size), random: hash(floor(id.mul(2).add(0.5))) };
}

export interface TerrainOptions {
  surfaces: SurfaceSampler;
  fields: DataTexture;
  awake: Node<'float'>;
  dusk: Node<'float'>;
}

export function createTerrainMaterial(options: TerrainOptions): MeshStandardNodeMaterial {
  const { surfaces, fields, awake, dusk } = options;
  const place = positionWorld.xz;
  const field = fieldsAt(fields, place).toVar();
  const wobble = mx_noise_float(place.mul(0.9))
    .mul(0.5)
    .add(mx_noise_float(place.mul(3.1)).mul(0.2));
  const street = field.x;
  const shore = field.y;
  const paving = field.w;
  const steep = float(1).sub(normalWorldGeometry.y);

  // Open ground: lawn, soil near water, rock on steep slopes.
  const patches = mx_noise_float(place.mul(0.045))
    .mul(0.6)
    .add(mx_noise_float(place.mul(0.17)).mul(0.4));
  const lawn = surfaces.sample(float(surfaceId('grass')), place);
  const rough = smoothstep(0.17, 0.31, steep.add(wobble.mul(0.06)));
  const bank = smoothstep(1.6, -0.6, shore.add(wobble));
  // Seen from above, rock on a slope would be stretched, so it gets its texture from the side.
  const across = normalWorldGeometry.x.abs().greaterThan(normalWorldGeometry.z.abs());
  const cliff = vec2(select(across, place.y, place.x), positionWorld.y.mul(1.15)).mul(0.62);
  const second = surfaces.sample(
    select(rough.greaterThan(0.3), float(surfaceId('rock')), float(surfaceId('earth'))),
    mix(place.mul(0.8), cliff, step(0.12, steep)),
  );
  // Layers of stone and moss break up large walls.
  const strata = mx_noise_float(vec3(place.mul(0.05), positionWorld.y.mul(0.9)));
  const stone = mix(vec3(0.8, 0.82, 0.74), vec3(1.16, 1.06, 0.92), strata.mul(0.5).add(0.5));
  const mossy = smoothstep(0.1, 0.5, mx_noise_float(place.mul(0.33)).add(strata.mul(0.5)))
    .mul(rough)
    .mul(0.75);
  const bare = clamp(
    rough.max(bank).max(smoothstep(0.25, 0.7, patches.mul(0.8).sub(awake.mul(0.7)))),
    0,
    1,
  );
  const groundMix = smoothstep(0.35, 0.65, bare.add(second.height.sub(lawn.height).mul(0.3)));
  // The same colour as the blades that stand on it, with a little of the texture as relief.
  const turf = grassGroundColor(place, awake).mul(lawn.height.mul(0.5).add(0.75));

  // Streets. Each district group has its own paving, and grid streets have aligned slabs.
  const turn = select(place.x.lessThan(0), float(0.22), float(0.62));
  const c = turn.cos();
  const s = turn.sin();
  const aligned = vec2(place.x.mul(c).add(place.y.mul(s)), place.y.mul(c).sub(place.x.mul(s)));
  const isHex = step(paving, 0.5);
  const isGravel = step(1.5, paving);
  const curb = smoothstep(-0.42, -0.36, street).mul(smoothstep(0.03, -0.03, street));
  const gutter = smoothstep(-0.62, -0.58, street).mul(smoothstep(-0.4, -0.44, street));
  const layer = select(
    curb.greaterThan(0.5),
    float(surfaceId('limestone')),
    select(
      isGravel.greaterThan(0.5),
      float(surfaceId('cobble')),
      select(isHex.greaterThan(0.5), float(surfaceId('plaster')), float(surfaceId('paving'))),
    ),
  );
  const road = surfaces.sample(layer, mix(aligned, place, isHex.max(isGravel)));
  const hex = hexagons(place, 1.15);
  const joint = float(1)
    .sub(smoothstep(0.012, 0.032, hex.joint))
    .mul(isHex);
  const slab = mix(vec3(1), vec3(0.6, 0.6, 0.585).mul(hex.random.mul(0.3).add(0.88)), isHex);
  const planted = step(0.955, hex.random)
    .mul(isHex)
    .mul(smoothstep(0.05, 0.08, hex.joint));
  const roadColor = mix(
    mix(road.albedo.mul(slab), vec3(0.09, 0.1, 0.07), joint.mul(0.8)),
    turf,
    planted,
  ).mul(float(1).sub(gutter.mul(0.55)));

  // The lawn grows over the edge of the paving a little.
  const onStreet = smoothstep(0.06, -0.04, street.add(wobble.mul(0.12)).sub(road.height.mul(0.05)));
  const wet = smoothstep(0.75, 0.05, positionWorld.y).mul(smoothstep(6, 1, shore));
  const dusty = mix(vec3(1.06, 0.98, 0.86), vec3(1), awake);
  const ground = mix(
    turf,
    mix(second.albedo.mul(mix(vec3(1), stone, rough)), turf.mul(0.8), mossy),
    groundMix,
  );
  const color = mix(ground, roadColor, onStreet)
    .mul(dusty)
    .mul(float(1).sub(wet.mul(0.45)));

  const flatNormal = mix(mix(lawn.normal, second.normal, groundMix), road.normal, onStreet);
  const relief = vec3(flatNormal.x, 0, flatNormal.y.negate());
  const material = new MeshStandardNodeMaterial();
  material.colorNode = color;
  material.normalNode = transformNormalToView(normalize(normalWorldGeometry.add(relief)));
  material.roughnessNode = mix(
    mix(mix(lawn.roughness, second.roughness, groundMix), road.roughness, onStreet),
    float(0.22),
    wet.mul(0.7),
  );
  material.aoNode = mix(mix(lawn.occlusion, second.occlusion, groundMix), road.occlusion, onStreet);
  // At night, waves of light run through the joints of the paving where the quarter is awake.
  const ripple = sin(
    place.x
      .mul(0.11)
      .add(place.y.mul(0.07))
      .add(mx_noise_float(place.mul(0.03)).mul(5))
      .sub(time),
  );
  const wave = pow(ripple.mul(0.5).add(0.5), 9);
  material.emissiveNode = vec3(0.3, 1, 0.72)
    .mul(joint.mul(onStreet))
    .mul(
      wave
        .mul(smoothstep(0.55, 0.95, awake))
        .mul(dusk)
        .mul(0.75),
    );
  return material;
}
