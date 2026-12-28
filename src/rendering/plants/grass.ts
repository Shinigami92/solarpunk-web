import {
  abs,
  atan,
  atomicAdd,
  atomicLoad,
  atomicStore,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  cos,
  cross,
  dot,
  float,
  floor,
  Fn,
  fract,
  hash,
  If,
  instanceIndex,
  int,
  ivec2,
  length,
  Loop,
  max,
  min,
  mix,
  normalize,
  positionPrevious,
  positionWorld,
  Return,
  select,
  sin,
  smoothstep,
  storage,
  texture,
  textureLoad,
  uint,
  uniform,
  uniformArray,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DataUtils,
  DoubleSide,
  FloatType,
  Frustum,
  Group,
  HalfFloatType,
  IndirectStorageBufferAttribute,
  LinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  RedFormat,
  RGFormat,
  StorageBufferAttribute,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  type Node,
  type PerspectiveCamera,
  type WebGPURenderer,
} from 'three/webgpu';
import { DISTRICTS, TERRAIN_HALF } from '../../world/plan/layout.ts';
import type { CityPlan } from '../../world/plan/plan.ts';
import { CELL, SIDE, stampSegment } from '../../world/plan/raster.ts';
import { PORT } from '../../world/life/skyport.ts';
import { buildTracks, GAUGE, TRACK } from '../../world/life/tram.ts';
import { CLEARINGS } from '../../world/plan/streets.ts';
import { floorRadius } from '../../world/street/place.ts';
import { offShore } from '../surf.ts';
import { fieldsAt, HEX_SIZE, hexagons, PLANTED_HEX } from '../paving.ts';
import { distanceToLot, distanceToQuay, grassGrowth } from '../../world/vegetation/scatter.ts';
import { sway } from '../wind.ts';
import { growthOf, LeafMaterial, setLeafLight } from './shading.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
type U = Node<'uint'>;

/** Average colours of grass seen from a distance, in linear space. */
export const GRASS_AWAKE = /* @__PURE__ */ new Color(0x587a2b);
/** Green, but still asleep. */
export const GRASS_SLEEPING = /* @__PURE__ */ new Color(0x647440);
export const GRASS_DORMANT = /* @__PURE__ */ new Color(0x9c8751);

const linear = ({ r, g, b }: Color): V3 => vec3(r, g, b) as unknown as V3;

/** Large soft patches with a warmer or cooler tint, so that no lawn has a single green. */
const patch = Fn(([place]: [V2]) => {
  const a = sin(place.x.mul(0.083).add(sin(place.y.mul(0.061)).mul(1.9)));
  const b = sin(place.y.mul(0.107).add(sin(place.x.mul(0.047)).mul(2.3)));
  const c = sin(place.x.add(place.y).mul(0.31)).mul(sin(place.x.sub(place.y.mul(0.8)).mul(0.27)));
  return a.mul(b).mul(0.36).add(c.mul(0.14)).add(0.5);
});

/**
 * Squares, sites and the terrace of the sky port are floors on top of the lawn. The grass below them
 * must stay so short that it is hidden.
 */
const FLOORS = [...CLEARINGS, { x: PORT.x, z: PORT.z, radius: 12 }];

/** 0 on and close to a floor, 1 on open ground. */
const besideFloors = (place: V2): F =>
  smoothstep(
    1,
    7,
    FLOORS.reduce<F>(
      (nearest, { x, z, radius }) =>
        min(nearest, length(place.sub(vec2(x, z))).sub(radius)) as unknown as F,
      float(99) as unknown as F,
    ),
  ) as unknown as F;

/**
 * Islands of high grass on large lawns, with mown paths that wind through them. 1 is high grass,
 * -1 is a path, and 0 is the usual lawn.
 */
const highGrass = Fn(([place]: [V2]) => {
  const { x, y } = place;
  const island = sin(x.mul(0.043).add(sin(y.mul(0.029)).mul(1.9))).mul(
    sin(y.mul(0.039).add(sin(x.mul(0.033).add(2)).mul(1.7))),
  );
  const line = x.mul(0.05).add(sin(y.mul(0.047)).mul(1.5));
  const beside = abs(fract(line).sub(0.5)).mul(20);
  const ragged = sin(x.mul(1.7).add(sin(y.mul(2.1)))).mul(0.02);
  return smoothstep(0.08, 0.15, island.add(ragged)).mul(
    smoothstep(0.75, 1.05, beside).mul(2).sub(1),
  );
});

/** Average colour of grass at a place, without the shade between the blades. */
const grassTone = Fn(([place, awake]: [V2, F]) => {
  const tone = patch(place);
  const green = mix(linear(GRASS_SLEEPING), linear(GRASS_AWAKE), smoothstep(0.5, 1, awake))
    .mul(mix(vec3(0.8, 0.92, 0.86), vec3(1.22, 1.08, 0.9), tone))
    .toVar();
  // From above, meadows show wide fields of clover, dry and fresh grass.
  const wide = place.add(vec2(sin(place.y.mul(0.019)), sin(place.x.mul(0.023))).mul(23)).toVar();
  const field = sin(wide.x.mul(0.031))
    .mul(sin(wide.y.mul(0.027).add(1.3)))
    .toVar();
  green.mulAssign(mix(vec3(1), vec3(0.62, 0.8, 0.78), smoothstep(0.12, 0.62, field)));
  green.mulAssign(mix(vec3(1), vec3(1.3, 1.12, 0.74), smoothstep(-0.1, -0.7, field)));
  // High grass has seeds and is drier than the mown lawn around it.
  const high = highGrass(place);
  green.mulAssign(
    mix(vec3(1), vec3(1.24, 1.07, 0.8), max(high, 0)).mul(
      mix(vec3(1), vec3(0.94, 1.04, 0.92), max(high.negate(), 0)),
    ),
  );
  const straw = linear(GRASS_DORMANT).mul(mix(vec3(0.84, 0.86, 0.9), vec3(1.12, 1.08, 1), tone));
  return mix(straw, green, smoothstep(0.03, 0.42, awake));
});

/**
 * Colour of the ground below the grass. Terrain that uses it as its albedo blends with the blades
 * without a visible border. `awake` is the value from the bloom map.
 */
export const grassGroundColor = Fn(([place, awake]: [V2, F]) => {
  // Close to the camera the ground lies in the shade of the blades above it. It must not get much
  // darker than their feet, otherwise it shows between them.
  const shade = smoothstep(7, 32, length(place.sub(cameraPosition.xz)))
    .mul(0.4)
    .add(0.6);
  // Leaf light is warmer than light on earth, see LeafLighting. This is its average.
  return grassTone(place, awake)
    .mul(vec3(0.94, 1.04, 0.5))
    .mul(shade);
});

export interface GrassFieldOptions {
  awake: Node<'float'>;
  /** Share of the blades that are drawn, from 0 to 1. */
  density?: number;
  /** Lets grass grow in the open slabs of the paving. See `createFieldTexture`. */
  fields?: DataTexture;
  /** Lets grass grow between the rails. See `createGreenTexture`. */
  greens?: DataTexture;
}

interface Layer {
  /** Cells per side of the square around the camera. */
  side: number;
  spacing: number;
  capacity: number;
  /** Distances for fading in and out. */
  fade: readonly [number, number, number, number];
  width: number;
}

const LAYERS: readonly Layer[] = [
  { side: 416, spacing: 0.035, capacity: 80000, fade: [-2, -1, 4, 7.2], width: 0.0042 },
  { side: 512, spacing: 0.074, capacity: 80000, fade: [3, 6.6, 12, 18.8], width: 0.0074 },
  { side: 400, spacing: 0.305, capacity: 80000, fade: [10.5, 18, 40, 61], width: 0.014 },
  { side: 176, spacing: 0.62, capacity: 16000, fade: [-2, -1, 34, 54], width: 0.02 },
];
const FLOWER_LAYER = 3;
/** Blades are never thinner than about a pixel, so that they don't flicker in the distance. */
const PIXEL = 0.00062;
/** GPUs are slow with very small instances, so one instance draws several blades. */
const BLADES_PER_INSTANCE = 8;
/** Blades grow in small tufts of this size. */
const TUFT = 0.23;
const FLOATS_PER_BLADE = 12;

/** Calls back for all cells of the terrain around a place. */
function stamp(
  x: number,
  z: number,
  radius: number,
  visit: (cell: number, x: number, z: number) => void,
): void {
  const from = (value: number): number =>
    Math.max(0, Math.floor((value - radius + TERRAIN_HALF) / CELL));
  const to = (value: number): number =>
    Math.min(SIDE - 1, Math.ceil((value + radius + TERRAIN_HALF) / CELL));
  for (let iz = from(z); iz <= to(z); iz++) {
    for (let ix = from(x); ix <= to(x); ix++) {
      visit(iz * SIDE + ix, ix * CELL - TERRAIN_HALF, iz * CELL - TERRAIN_HALF);
    }
  }
}

/** Height and distance to streets and water as one texture for the GPU. */
function groundTexture(plan: CityPlan): DataTexture {
  const data = new Float32Array(SIDE * SIDE * 2);
  const { height, streetEdge, water } = plan;
  for (let i = 0; i < SIDE * SIDE; i++) {
    data[i * 2] = height.data[i]!;
    data[i * 2 + 1] = Math.min(20, streetEdge.data[i]! - 0.15, water.edge.data[i]! - 0.7);
  }
  // The walls along the water have a paved strip on top, and blades would grow through it.
  for (const quay of plan.quays) {
    stamp(quay.x, quay.z, 24, (cell, x, z) => {
      const shore = water.edge.data[cell]!;
      if (shore < -1 || shore > 6) return;
      data[cell * 2 + 1] = Math.min(data[cell * 2 + 1]!, distanceToQuay([quay], x, z) - 0.05);
    });
  }
  const result = new DataTexture(data, SIDE, SIDE, RGFormat, FloatType);
  result.minFilter = result.magFilter = NearestFilter;
  result.needsUpdate = true;
  return result;
}

/** Half the width of the stone in which a rail lies. */
const BED = 0.17;
/** The floor of a square covers this much of the edges of an avenue that runs through it. */
const FLOOR_OVERLAP = 3.3;
/** Width of the floor around the landmark, whose base covers the rest of the avenues. */
const FLOOR_RING = 9.2;

/**
 * Distance to the middle between the two tracks of a street, with a sign for the side, and the
 * distance to the next house or floor of a square. The values run straight through rails and walls.
 * The smallest of several distances would have a bend in narrow strips, which a cell of 2 m can't
 * show. Houses and floors share a value because they never stand close to each other.
 */
function edgeTexture(plan: CityPlan): DataTexture {
  const reach = 8;
  const track = new Float32Array(SIDE * SIDE).fill(reach);
  const house = new Float32Array(SIDE * SIDE).fill(reach);
  for (const line of buildTracks(plan)) {
    for (let i = 0; i < line.x.length - 1; i++) {
      const ax = line.x[i]!;
      const az = line.z[i]!;
      const dx = line.x[i + 1]! - ax;
      const dz = line.z[i + 1]! - az;
      stampSegment(line, i, reach, (cell, distance) => {
        if (distance >= Math.abs(track[cell]!)) return;
        const x = (cell % SIDE) * CELL - TERRAIN_HALF - ax;
        const z = Math.floor(cell / SIDE) * CELL - TERRAIN_HALF - az;
        track[cell] = dx * z - dz * x < 0 ? -distance : distance;
      });
    }
  }
  for (const lot of plan.lots) {
    if (lot.floors === 0) continue;
    stamp(lot.x, lot.z, Math.hypot(lot.width, lot.depth) / 2 + 5, (cell, x, z) => {
      house[cell] = Math.min(house[cell]!, distanceToLot(lot, x, z));
    });
  }
  for (const district of DISTRICTS) {
    const radius = floorRadius(district);
    stamp(district.x, district.z, radius + reach, (cell, x, z) => {
      const distance = Math.hypot(x - district.x, z - district.z) - radius;
      house[cell] = Math.min(house[cell]!, distance);
    });
  }
  const data = new Uint16Array(SIDE * SIDE * 2);
  for (let i = 0; i < SIDE * SIDE; i++) {
    data[i * 2] = DataUtils.toHalfFloat(track[i]!);
    data[i * 2 + 1] = DataUtils.toHalfFloat(house[i]!);
  }
  const result = new DataTexture(data, SIDE, SIDE, RGFormat, HalfFloatType);
  result.minFilter = result.magFilter = LinearFilter;
  result.needsUpdate = true;
  return result;
}

const GROWTH_SIDE = 256;

function growthTexture(): DataTexture {
  const data = new Uint8Array(GROWTH_SIDE * GROWTH_SIDE);
  const size = (2 * TERRAIN_HALF) / GROWTH_SIDE;
  for (let iz = 0; iz < GROWTH_SIDE; iz++) {
    for (let ix = 0; ix < GROWTH_SIDE; ix++) {
      const value = grassGrowth((ix + 0.5) * size - TERRAIN_HALF, (iz + 0.5) * size - TERRAIN_HALF);
      data[iz * GROWTH_SIDE + ix] = value * 255;
    }
  }
  const result = new DataTexture(data, GROWTH_SIDE, GROWTH_SIDE, RedFormat, UnsignedByteType);
  result.minFilter = result.magFilter = LinearFilter;
  result.needsUpdate = true;
  return result;
}

/** A blade as a strip that ends in a point. x is the side, y the height, both without unit. */
function bladeGeometry(segments: number): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  for (let blade = 0; blade < BLADES_PER_INSTANCE; blade++) {
    const first = position.length / 3;
    for (let i = 0; i < segments; i++) {
      const t = (i / segments) ** 0.85;
      position.push(-1, t, blade, 1, t, blade);
      if (i === 0) continue;
      const a = first + i * 2;
      index.push(a - 2, a - 1, a + 1, a - 2, a + 1, a);
    }
    position.push(0, 1, blade);
    const tip = first + segments * 2;
    index.push(tip - 2, tip - 1, tip);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  return geometry;
}

/** A small flower on a stem. z tells petals (1) and the heart (2) from the stem (0). */
function flowerGeometry(): BufferGeometry {
  const position: number[] = [-1, 0, 0, 1, 0, 0, 0, 0, 0.5];
  const index = [0, 1, 2];
  const petals = 6;
  const centre = position.length / 3;
  position.push(0, 0, 2);
  const steps = petals * 2;
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const r = i % 2 ? 1 : 0.5;
    position.push(Math.cos(angle) * r, Math.sin(angle) * r, 1);
    if (i > 0) index.push(centre, centre + i, centre + i + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  return geometry;
}

/** Grass has its own layer, so that the depth pass can leave it out. It is too fine for that. */
export const GRASS_LAYER = 5;

/** Dense grass around the camera. The GPU places all blades again in every frame. */
export class GrassField {
  readonly group = new Group();
  private readonly renderer: WebGPURenderer;
  private readonly kernels: Node[] = [];
  private readonly eye = uniform(new Vector3());
  private readonly player = uniform(new Vector3(0, -1000, 0));
  private readonly density = uniform(1);
  private readonly ahead = uniform(new Vector2());
  private readonly planes = Array.from({ length: 6 }, () => new Vector4());
  private readonly frustum = new Frustum();
  private readonly matrix = new Matrix4();
  private readonly args: IndirectStorageBufferAttribute;
  private readonly disposables: { dispose(): void }[] = [];
  private readonly cells = LAYERS.map(() => uniform(new Vector2()));

  constructor(renderer: WebGPURenderer, plan: CityPlan, options: GrassFieldOptions) {
    this.renderer = renderer;
    this.density.value = options.density ?? 1;
    const ground = groundTexture(plan);
    const growth = growthTexture();
    const edges = edgeTexture(plan);
    this.disposables.push(ground, growth, edges);
    const geometries = [bladeGeometry(4), bladeGeometry(3), bladeGeometry(1), flowerGeometry()];
    const args = new Uint32Array(LAYERS.length * 5);
    for (const [i, geometry] of geometries.entries()) args[i * 5] = geometry.index!.count;
    this.args = new IndirectStorageBufferAttribute(args, 1);
    const counters = storage(this.args, 'uint').toAtomic();
    this.kernels.push(
      Fn(() => {
        for (let i = 0; i < LAYERS.length; i++) atomicStore(counters.element(i * 5 + 1), uint(0));
      })().compute(1, [1]),
    );
    const buffers: StorageBufferAttribute[] = [];
    for (const [i, layer] of LAYERS.entries()) {
      const blades = new StorageBufferAttribute(
        new Float32Array(layer.capacity * FLOATS_PER_BLADE),
        4,
      );
      buffers.push(blades);
      this.kernels.push(this.placeKernel(i, layer, blades, { ground, growth, edges }, options));
      const geometry = geometries[i]!;
      geometry.setIndirect(this.args, i * 5 * 4);
      const material =
        i === FLOWER_LAYER ? this.flowerMaterial(blades) : this.bladeMaterial(blades);
      const mesh = new Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = true;
      mesh.layers.set(GRASS_LAYER);
      this.group.add(mesh);
      this.disposables.push(geometry, material);
    }
    this.kernels.push(
      Fn(() => {
        for (const [i, { capacity }] of LAYERS.entries()) {
          const counter = counters.element(i * 5 + 1);
          const count = (atomicLoad(counter) as unknown as U).toVar();
          count.assign(select(count.greaterThan(uint(capacity)), uint(capacity), count));
          if (i === FLOWER_LAYER) {
            atomicStore(counter, count);
            continue;
          }
          // The last instance may not be full. Its other blades go far below the ground.
          const out = storage(buffers[i]!, 'vec4');
          for (let k = 0; k < BLADES_PER_INSTANCE; k++) {
            const spare = count.add(uint(k)).toVar();
            If(spare.lessThan(uint(capacity)), () => {
              out.element(spare.mul(uint(3))).assign(vec4(0, -1e5, 0, 0));
            });
          }
          atomicStore(
            counter,
            count.add(uint(BLADES_PER_INSTANCE - 1)).div(uint(BLADES_PER_INSTANCE)),
          );
        }
      })().compute(1, [1]),
    );
  }

  private placeKernel(
    index: number,
    layer: Layer,
    blades: StorageBufferAttribute,
    { ground, growth, edges }: Record<'ground' | 'growth' | 'edges', DataTexture>,
    { awake, fields, greens }: GrassFieldOptions,
  ): Node {
    const { side, spacing, capacity, fade, width } = layer;
    const counters = storage(this.args, 'uint').toAtomic();
    const out = storage(blades, 'vec4');
    const planes = uniformArray(this.planes, 'vec4');
    const origin = this.cells[index]!;
    const load = (cell: Node<'ivec2'>): V2 => textureLoad(ground, cell).rg as unknown as V2;
    return Fn(() => {
      const cell = vec2(instanceIndex.mod(uint(side)), instanceIndex.div(uint(side)))
        .add(origin)
        .toVar();
      // The random numbers belong to the cell in the world, so blades stay where they are.
      const id = uint(cell.x.add(32768))
        .mul(uint(65536))
        .add(uint(cell.y.add(32768)))
        .toVar();
      const random = (n: number): F => hash(id.add(uint(n * 7919))) as unknown as F;
      const r0 = random(1).toVar();
      const r1 = random(2).toVar();
      const place = cell.add(vec2(r0, r1)).mul(spacing).toVar() as unknown as V2;
      // Most cells are out of reach, behind the camera or not used by this layer.
      const from = place.sub(this.eye.xz).toVar();
      const early = length(from).toVar();
      const chosen = random(5);
      If(
        early
          .greaterThan(fade[3] + TUFT)
          .or(early.lessThan(fade[0] - TUFT))
          .or(dot(from, this.ahead).lessThan(-2.5))
          .or(chosen.greaterThan(this.density)),
        () => {
          Return();
        },
      );
      // Turned and warped, so that the tufts don't stand in rows.
      const bent = place.add(
        vec2(
          sin(place.y.mul(5.3).add(place.x.mul(1.9))),
          sin(place.x.mul(4.7).sub(place.y.mul(2.3))),
        ).mul(0.075),
      );
      const turned = vec2(
        bent.x.mul(0.819).sub(bent.y.mul(0.574)),
        bent.x.mul(0.574).add(bent.y.mul(0.819)),
      ).toVar();
      const tuft = floor(turned.div(TUFT)).toVar();
      const tuftId = uint(tuft.x.add(32768))
        .mul(uint(65536))
        .add(uint(tuft.y.add(32768)))
        .toVar();
      const heart = tuft
        .add(
          vec2(hash(tuftId), hash(tuftId.add(uint(77))))
            .mul(0.7)
            .add(0.15),
        )
        .mul(TUFT);
      const apart = turned.sub(heart).toVar();
      const spread = vec2(
        apart.x.mul(0.819).add(apart.y.mul(0.574)),
        apart.y.mul(0.819).sub(apart.x.mul(0.574)),
      ).toVar();
      const fromHeart = clamp(length(spread).div(TUFT * 0.75), 0, 1).toVar();
      if (index !== FLOWER_LAYER) place.subAssign(spread.mul(0.2));
      const offset = place.sub(this.eye.xz);
      const d = length(offset).toVar();
      If(d.greaterThan(fade[3]).or(d.lessThan(fade[0])), () => {
        Return();
      });
      const grid = place.add(TERRAIN_HALF).div(CELL).toVar();
      const base = floor(grid).toVar();
      const f = grid.sub(base);
      const corner = ivec2(base).toVar() as unknown as Node<'ivec2'>;
      const g00 = load(corner);
      const g10 = load(corner.add(ivec2(1, 0)) as unknown as Node<'ivec2'>);
      const g01 = load(corner.add(ivec2(0, 1)) as unknown as Node<'ivec2'>);
      const g11 = load(corner.add(ivec2(1, 1)) as unknown as Node<'ivec2'>);
      const a = g00.toVar();
      const b = g10.toVar();
      const c = g01.toVar();
      const e = g11.toVar();
      const here = mix(mix(a, b, f.x), mix(c, e, f.x), f.y).toVar();
      const edge = texture(edges, place.div(CELL * SIDE).add(0.5)).rg.toVar();
      const clear = here.y.min(edge.y.sub(0.06)).toVar();
      const ragged = random(3).toVar();
      if (fields && greens) {
        // A slab is open if nothing but the street keeps the grass away.
        If(clear.lessThan(-0.4), () => {
          const field = fieldsAt(fields, place).toVar();
          const crossing = field.x.lessThan(-FLOOR_OVERLAP).and(edge.y.greaterThan(-FLOOR_RING));
          const paved = here.y
            .greaterThan(field.x.sub(0.3))
            .and(edge.y.greaterThan(0.06).or(crossing))
            .toVar();
          // It must not cover the rails.
          const beside = edge.x.abs().sub(TRACK).abs().sub(GAUGE).abs().toVar();
          const hex = hexagons(place, HEX_SIZE);
          const open = hex.random
            .greaterThan(PLANTED_HEX)
            .and(hex.joint.greaterThan(0.085))
            .and(field.w.lessThan(0.5))
            .and(beside.greaterThan(BED * 1.4))
            .and(paved);
          If(open, () => {
            clear.assign(0.75);
          });
          // It is mown, so that the rails stay visible.
          const lawn = fieldsAt(greens, place).xy.toVar();
          const grows = lawn.x.lessThan(ragged.mul(-0.08)).and(beside.greaterThan(BED));
          If(grows.and(paved), () => {
            clear.assign(0.31);
          });
        });
      }
      If(clear.lessThan(ragged.mul(0.3)).or(here.x.lessThan(0.35)), () => {
        Return();
      });
      // Lawns thin out towards the sand of the beach.
      If(place.y.greaterThan(900), () => {
        If(offShore(place).add(ragged.mul(12)).greaterThan(-49), () => {
          Return();
        });
      });
      const slope = vec2(b.x.sub(a.x).add(e.x.sub(c.x)), c.x.sub(a.x).add(e.x.sub(b.x))).div(
        2 * CELL,
      );
      const steep = length(slope);
      If(steep.greaterThan(1.2), () => {
        Return();
      });
      const position = vec3(place.x, here.x, place.y).toVar();
      const visible = float(1).toVar();
      Loop({ start: int(0), end: int(5), type: 'int', condition: '<' }, ({ i }) => {
        const plane = planes.element(i as unknown as Node<'int'>) as unknown as V4;
        If(dot(plane.xyz, position).add(plane.w).lessThan(-0.8), () => {
          visible.assign(0);
        });
      });
      If(visible.lessThan(0.5), () => {
        Return();
      });

      const wild = texture(growth, place.div(2 * TERRAIN_HALF).add(0.5)).r.toVar();
      const grown = growthOf(
        (awake as unknown as { overrideNode(node: Node, value: () => Node): F }).overrideNode(
          positionWorld,
          () => position,
        ),
        random(4),
      ).toVar();
      const tone = patch(place).toVar();
      const clump = sin(place.x.mul(1.9).add(sin(place.y.mul(1.3)).mul(1.7)))
        .mul(sin(place.y.mul(2.3).add(sin(place.x.mul(1.1)))))
        .mul(0.5)
        .add(0.5)
        .toVar();
      // Mown next to the paths, higher in the open.
      const lush = smoothstep(0, 1.5, clear).mul(0.45).add(0.55);
      const thin = smoothstep(fade[0], fade[1], d)
        .mul(smoothstep(fade[3], fade[2], d))
        .toVar();
      const keep = random(5).toVar();
      const share = this.density
        .mul(mix(0.45, 1, smoothstep(0, 0.5, grown)))
        .mul(mix(0.7, 1, smoothstep(0.02, 0.12, wild)));
      const high = mix(0.15, 0.4, wild)
        .mul(mix(0.7, 1.25, clump))
        .mul(mix(0.65, 1.15, random(6)))
        .mul(lush)
        .mul(mix(0.6, 1, grown))
        .mul(mix(1.12, 0.78, fromHeart))
        .mul(mix(0.88, 1.12, hash(tuftId.add(uint(5)))))
        .toVar();
      const island = highGrass(place)
        .mul(smoothstep(4, 8, clear))
        .mul(besideFloors(place))
        .toVar();
      high.mulAssign(
        island.greaterThan(0).select(
          island
            .mul(0.8)
            .mul(smoothstep(0.15, 0.28, wild))
            .add(1),
          island.mul(0.42).add(1),
        ),
      );
      if (index === FLOWER_LAYER) {
        // Flowers grow in drifts of one colour.
        const drift = sin(place.x.mul(0.19).add(tone.mul(5))).mul(
          sin(place.y.mul(0.23).sub(tone.mul(3))),
        );
        const chance = smoothstep(0, 0.75, drift)
          .mul(0.62)
          .add(0.05)
          .mul(smoothstep(0.1, 0.3, wild));
        If(keep.greaterThan(chance.mul(share)).or(grown.lessThan(0.55)), () => {
          Return();
        });
        high.assign(
          high
            .mul(1.12)
            .add(0.05)
            .mul(smoothstep(0.52, 0.9, grown)),
        );
      } else {
        // Layers replace each other blade by blade, so that no ring is visible.
        const last = index === FLOWER_LAYER - 1;
        const present = last ? smoothstep(fade[0], fade[1], d) : thin;
        If(keep.greaterThan(share).or(random(11).greaterThan(present)), () => {
          Return();
        });
      }
      const slot = (atomicAdd(counters.element(index * 5 + 1), uint(1)) as unknown as U).toVar();
      If(slot.greaterThanEqual(uint(capacity)), () => {
        Return();
      });
      const at = slot.mul(3).toVar();
      // Mown grass is broad and dense, so that no ground shows between its short blades.
      const wide = float(width)
        .mul(mix(0.75, 1.3, random(10)))
        .mul(index === FLOWER_LAYER ? float(1) : mix(1.75, 1, smoothstep(0.08, 0.3, high)));
      const shrink = index >= FLOWER_LAYER - 1 ? smoothstep(fade[3], fade[2], d) : float(1);
      out.element(at).assign(vec4(position, high.mul(shrink)));
      out.element(at.add(1)).assign(
        vec4(
          // Blades lean away from the middle of their tuft.
          atan(spread.y, spread.x).add(random(7).sub(0.5).mul(2.6)),
          random(8),
          grown,
          mix(0.3, 1.05, random(9)).mul(mix(0.7, 1.2, fromHeart)),
        ),
      );
      out.element(at.add(2)).assign(vec4(slope, tone, max(wide, d.mul(PIXEL))));
    })().compute(side * side, [64]);
  }

  /** Data of the blade that is drawn: root and height, angle and state, slope and size. */
  private blade(blades: StorageBufferAttribute, index: U): [V4, V4, V4] {
    const list = storage(blades, 'vec4').toReadOnly();
    const at = index.mul(uint(3)).toVar();
    return [0, 1, 2].map((i) => list.element(at.add(i)).toVar()) as unknown as [V4, V4, V4];
  }

  /** Moves a point of a blade with the wind and away from the player. `t` is 1 at the tip. */
  private bend(root: V3, point: V3, t: F, high: F, phase: F): V3 {
    const moved = (
      sway(t, float(0.12) as unknown as F, phase) as unknown as {
        overrideNode(node: Node, value: () => Node): V3;
      }
    ).overrideNode(positionWorld, () => root);
    const away = root.xz.sub(this.player.xz);
    const reach = length(away);
    const level = smoothstep(1.6, 0.4, root.y.sub(this.player.y).abs());
    const push = smoothstep(0.95, 0.12, reach).mul(level).mul(t);
    const side = away.div(max(reach, 0.05)).mul(push).mul(high.mul(0.85));
    return point
      .add(moved.mul(high.mul(0.95)))
      .add(vec3(side.x, push.mul(high).mul(-0.6), side.y)) as unknown as V3;
  }

  private bladeMaterial(blades: StorageBufferAttribute): LeafMaterial {
    const vColor = varyingProperty('vec3', 'grassColor');
    const vThrough = varyingProperty('vec3', 'grassThrough');
    const vNormal = varyingProperty('vec3', 'grassNormal');
    const material = new LeafMaterial();
    material.side = DoubleSide;
    const shape = attribute<'vec3'>('position', 'vec3');
    material.positionNode = Fn(() => {
      const [a, b, c] = this.blade(
        blades,
        instanceIndex.mul(uint(BLADES_PER_INSTANCE)).add(uint(shape.z)) as unknown as U,
      );
      const root = a.xyz as unknown as V3;
      const high = a.w;
      const t = shape.y;
      const forward = vec3(cos(b.x), 0, sin(b.x)).toVar();
      const view = normalize(vec3(this.eye.x.sub(root.x), 0, this.eye.z.sub(root.z)));
      const own = vec3(forward.z.negate(), 0, forward.x);
      // Blades seen from the edge turn a little, so that the lawn never looks thin.
      const flat = vec3(view.z.negate(), 0, view.x);
      const sideways = normalize(own.add(flat.mul(dot(own, flat).sign()).mul(0.7)));
      const lean = b.w;
      const half = c.w
        .mul(t.pow(1.8).oneMinus().mul(0.8).add(0.2))
        .mul(select(t.greaterThan(0.99), 0, 1));
      // The upper part bends over, so that the tips hang instead of standing like thorns.
      const reach = lean.mul(high).mul(t.pow(2.1)).mul(0.85);
      const rise = high.mul(t).mul(float(1).sub(lean.mul(t.mul(t)).mul(0.42)));
      const point = root
        .add(forward.mul(reach))
        .add(vec3(0, rise, 0))
        .add(sideways.mul(shape.x.mul(half)));
      const place = this.bend(root, point as unknown as V3, t as unknown as F, high, b.y);

      const d = length(root.xz.sub(this.eye.xz));
      const far = smoothstep(14, 46, d).toVar();
      const ground = grassTone(root.xz as unknown as V2, b.z).toVar();
      const vary = mix(vec3(0.78, 0.9, 0.7), vec3(1.3, 1.16, 0.92), b.y);
      const tip = mix(vec3(1.2, 1.12, 0.92), vec3(1.42, 1.4, 1.05), b.z);
      const blade = ground.mul(vary).mul(mix(vec3(0.46, 0.52, 0.4), tip, t.pow(0.85)));
      // Single dry blades make the green look natural.
      const straw = mix(
        blade,
        vec3(0.5, 0.4, 0.2).mul(t.mul(0.8).add(0.3)),
        b.y.greaterThan(0.93).select(0.7, 0),
      );
      vColor.assign(mix(straw, ground, far));
      vThrough.assign(
        straw
          .mul(vec3(1.25, 1.15, 0.5))
          .mul(t)
          .mul(far.oneMinus().mul(0.8)),
      );
      const soil = normalize(vec3(c.x.negate(), 1, c.y.negate()));
      const round = own.mul(shape.x.mul(0.45)).add(forward.mul(0.35));
      vNormal.assign(normalize(soil.add(round.mul(far.oneMinus()))));
      positionPrevious.assign(place);
      return place;
    })();
    material.colorNode = Fn(() => {
      setLeafLight(vThrough as unknown as V3, float(1) as unknown as F);
      return vColor;
    })() as unknown as V3;
    material.normalNode = cameraViewMatrix.transformDirection(normalize(vNormal)) as unknown as V3;
    material.roughnessNode = float(0.72) as unknown as F;
    material.metalnessNode = float(0) as unknown as F;
    return material;
  }

  private flowerMaterial(blades: StorageBufferAttribute): LeafMaterial {
    const vColor = varyingProperty('vec3', 'bloomColor');
    const vNormal = varyingProperty('vec3', 'bloomNormal');
    const material = new LeafMaterial();
    material.side = DoubleSide;
    const shape = attribute<'vec3'>('position', 'vec3');
    material.positionNode = Fn(() => {
      const [a, b, c] = this.blade(blades, instanceIndex as unknown as U);
      const root = a.xyz as unknown as V3;
      const high = a.w;
      const petal = shape.z.greaterThan(0.75);
      const heart = shape.z.greaterThan(1.5);
      const forward = vec3(cos(b.x), 0, sin(b.x)).toVar();
      const top = root
        .add(vec3(0, high, 0))
        .add(forward.mul(high.mul(0.22)))
        .toVar();
      const up = normalize(vec3(forward.x.mul(0.5), 1, forward.z.mul(0.5))).toVar();
      const right = normalize(cross(up, vec3(0.1, 0, 1))).toVar();
      const front = cross(right, up);
      // Farther flowers are a bit larger, so that they still make dots of colour.
      const d = length(root.xz.sub(this.eye.xz));
      const size = c.w.mul(d.mul(0.035).add(1));
      const disc = top
        .add(right.mul(shape.x.mul(size)))
        .add(front.mul(shape.y.mul(size)))
        .add(up.mul(select(heart, size.mul(-0.12), size.mul(0.16))));
      const stem = select(
        shape.z.greaterThan(0.25),
        top,
        root.add(vec3(shape.x.mul(0.004), 0, shape.x.mul(0.004))),
      );
      const point = select(petal, disc, stem);
      const t = select(shape.z.greaterThan(0.25), float(1), float(0));
      const place = this.bend(root, point as unknown as V3, t as unknown as F, high, b.y);
      const pick = fract(c.z.mul(2.3).add(b.y.mul(0.16)));
      const white = vec3(0.92, 0.88, 0.8);
      const coral = vec3(0.86, 0.24, 0.15);
      const violet = vec3(0.36, 0.23, 0.7);
      const yellow = vec3(0.92, 0.6, 0.08);
      const color = select(
        pick.lessThan(0.4),
        white,
        select(pick.lessThan(0.58), coral, select(pick.lessThan(0.78), violet, yellow)),
      );
      const middle = select(pick.lessThan(0.4), yellow, color.mul(0.5));
      const green = vec3(0.12, 0.2, 0.05);
      vColor.assign(select(petal, select(heart, middle, color.mul(mix(0.85, 1.1, b.y))), green));
      vNormal.assign(up);
      positionPrevious.assign(place);
      return place;
    })();
    material.colorNode = Fn(() => {
      setLeafLight(vColor.mul(0.7) as unknown as V3, float(0) as unknown as F);
      return vColor;
    })() as unknown as V3;
    material.normalNode = cameraViewMatrix.transformDirection(normalize(vNormal)) as unknown as V3;
    material.roughnessNode = float(0.7) as unknown as F;
    material.metalnessNode = float(0) as unknown as F;
    return material;
  }

  /** Call once per frame before rendering. The grass bends away from the feet of the player. */
  update(camera: PerspectiveCamera, player: { x: number; y: number; z: number }): void {
    camera.updateMatrixWorld();
    this.eye.value.setFromMatrixPosition(camera.matrixWorld);
    this.player.value.set(player.x, player.y, player.z);
    const { elements } = camera.matrixWorld;
    // Looking straight up or down there is no direction, and nothing is behind.
    this.ahead.value.set(-elements[8]!, -elements[10]!);
    if (this.ahead.value.length() < 0.35) this.ahead.value.set(0, 0);
    else this.ahead.value.normalize();
    const { x, z } = this.eye.value;
    for (const [i, { side, spacing }] of LAYERS.entries()) {
      this.cells[i]!.value.set(
        Math.floor(x / spacing) - side / 2,
        Math.floor(z / spacing) - side / 2,
      );
    }
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(
      this.matrix,
      camera.coordinateSystem,
      (camera as unknown as { reversedDepth: boolean }).reversedDepth,
    );
    for (const [i, { normal, constant }] of this.frustum.planes.entries()) {
      this.planes[i]!.set(normal.x, normal.y, normal.z, constant);
    }
    this.renderer.compute(this.kernels as never);
  }

  /** Share of the blades that are drawn, from 0 to 1. */
  setDensity(value: number): void {
    this.density.value = Math.min(1, Math.max(0, value));
  }

  /** Blades and flowers that the last frame drew. Slow, only for tests and debugging. */
  async measure(): Promise<number[]> {
    const data = new Uint32Array(await this.renderer.getArrayBufferAsync(this.args));
    return LAYERS.map((_, i) => data[i * 5 + 1]! * (i === FLOWER_LAYER ? 1 : BLADES_PER_INSTANCE));
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
    this.group.clear();
  }
}
