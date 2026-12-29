import {
  atan,
  atomicAdd,
  atomicLoad,
  atomicStore,
  cameraViewMatrix,
  clamp,
  cos,
  cross,
  dot,
  float,
  Fn,
  floor,
  fract,
  If,
  instanceIndex,
  int,
  length,
  Loop,
  max,
  mix,
  normalize,
  positionPrevious,
  positionWorld,
  select,
  sin,
  smoothstep,
  sqrt,
  storage,
  texture,
  uint,
  uniform,
  uniformArray,
  varyingProperty,
  vec2,
  vec3,
  vec4,
  vertexIndex,
  Return,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Frustum,
  Group,
  IndirectStorageBufferAttribute,
  Matrix4,
  Mesh,
  StorageBufferAttribute,
  Vector3,
  Vector4,
  type DirectionalLight,
  type Node,
  type PerspectiveCamera,
} from 'three/webgpu';
import { TREE_KINDS, type PlantPlacement } from '../../world/vegetation/kinds.ts';
import { kindCode, LEAN_CODE } from '../../world/vegetation/packing.ts';
import { sway } from '../wind.ts';
import {
  IMPOSTOR,
  IMPOSTOR_MARGIN,
  quadIndex,
  QUAD_ROWS,
  VERTEX_ROWS,
  VERTICES_PER_CLUSTER,
  type PlantLibrary,
} from './library.ts';
import {
  bumpedNormal,
  cardFacing,
  coverageBoost,
  crossFade,
  growthOf,
  heartColor,
  LeafMaterial,
  leafShadowPosition,
  openness,
  plantColors,
  setLeafLight,
  surfaceColor,
} from './shading.ts';
import { FLOWER, LEAF, QUADS_PER_CLUSTER } from './shapes.ts';
import { ROW, speciesRow } from './species.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
type U = Node<'uint'>;

/** Only shadow cameras draw this layer. See `castPlantShadows`. */
export const PLANT_SHADOW_LAYER = 3;

export interface PlantFieldOptions {
  /** Most plants that can be placed at the same time. */
  capacity?: number;
  /** Factor for all distances at which the detail changes. */
  detail?: number;
  /** Farthest distance at which trees are drawn. */
  distance?: number;
  shadows?: boolean;
}

/** Plants are stored in pages, so that chunks can come and go without moving the others. */
const PAGE = 32;
const FLOATS = 8;
/** Bits of an entry in the draw lists: the lower ones are the plant, the upper ones the cluster. */
const PLANT_BITS = 19;
/**
 * Leaves of near trees shade each other. Far ones have no shadows, so they get less sun instead,
 * otherwise they would be yellow. The values are fitted to pictures of both, see lab/plants.
 */
const FAR_SUN = 0.54;
const FAR_GLOW = 0.15;
const LIST_SIZE = 65536;
const SHADOW_LIST_SIZE = 32768;
const DRAWS = 3;
/** Lower than every ground. Shadows end there at the latest. */
const SHADOW_FLOOR = -12;
/** GPUs are slow with very small instances, so one instance draws several far trees. */
const TREES_PER_INSTANCE = 8;
/** Marks the unused places of the last instance. */
const NO_TREE = 0xffffffff;

/** Lets the shadows of a light include the plants. Call it once for every light with shadows. */
export function castPlantShadows(light: DirectionalLight): void {
  light.shadow.camera.layers.enable(0);
  light.shadow.camera.layers.enable(PLANT_SHADOW_LAYER);
}

/** Draws all plants of the loaded chunks with one call per pass. The GPU chooses what is visible. */
export class PlantField {
  readonly group = new Group();
  private readonly library: PlantLibrary;
  private readonly capacity: number;
  private readonly data: Float32Array;
  private readonly plants: StorageBufferAttribute;
  private readonly freePages: number[] = [];
  private readonly chunkPages = new Map<number, number[]>();
  private usedPages = 0;
  private readonly args: IndirectStorageBufferAttribute;
  private readonly kernels: Node[] = [];
  private readonly eye = uniform(new Vector3());
  private readonly planes = Array.from({ length: 6 }, () => new Vector4());
  /** Points to the sun. With zeros, all plants in reach throw shadows, seen or not. */
  readonly sun = uniform(new Vector3(0, 0, 0));
  private readonly limit = uniform(0, 'uint');
  private readonly detail = uniform(1);
  private readonly distance = uniform(1600);
  private readonly frustum = new Frustum();
  private readonly matrix = new Matrix4();
  private readonly disposables: { dispose(): void }[] = [];
  private plantCount = 0;

  constructor(library: PlantLibrary, options: PlantFieldOptions = {}) {
    const { capacity = 393216, detail = 1, distance = 1600, shadows = true } = options;
    this.library = library;
    this.capacity = Math.ceil(capacity / PAGE) * PAGE;
    this.detail.value = detail;
    this.distance.value = distance;
    this.data = new Float32Array(this.capacity * FLOATS);
    this.plants = new StorageBufferAttribute(this.data, 4);
    for (let page = this.capacity / PAGE - 1; page >= 0; page--) this.freePages.push(page);

    // Indexed draws: index count, instance count, first index, base vertex, first instance.
    const args = new Uint32Array(DRAWS * 5);
    args[0] = args[5] = QUADS_PER_CLUSTER * 6;
    args[10] = TREES_PER_INSTANCE * 6;
    this.args = new IndirectStorageBufferAttribute(args, 1);

    const mainList = new StorageBufferAttribute(new Uint32Array(LIST_SIZE), 1);
    const shadowList = new StorageBufferAttribute(new Uint32Array(SHADOW_LIST_SIZE), 1);
    const treeList = new StorageBufferAttribute(new Uint32Array(this.capacity), 1);
    this.createKernels(mainList, shadowList, treeList);

    const main = this.addDraw(library.clusterGeometry, 0, this.clusterMaterial(mainList));
    main.receiveShadow = true;
    if (shadows) {
      const caster = this.addDraw(
        library.clusterGeometry,
        1,
        this.clusterMaterial(shadowList, true),
      );
      caster.castShadow = true;
      caster.layers.set(PLANT_SHADOW_LAYER);
    }
    const card = new BufferGeometry();
    card.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(TREES_PER_INSTANCE * 12), 3),
    );
    card.setIndex(quadIndex(TREES_PER_INSTANCE));
    const far = this.addDraw(card, 2, this.impostorMaterial(treeList));
    far.receiveShadow = false;
  }

  /** Plants that are placed now. */
  get count(): number {
    return this.plantCount;
  }

  private addDraw(source: BufferGeometry, draw: number, material: LeafMaterial): Mesh {
    const geometry = source.clone();
    geometry.setIndirect(this.args, draw * 5 * 4);
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    this.disposables.push(geometry, material);
    return mesh;
  }

  /** The kernels that fill the draw lists for the current camera. */
  private createKernels(
    mainList: StorageBufferAttribute,
    shadowList: StorageBufferAttribute,
    treeList: StorageBufferAttribute,
  ): void {
    const { table } = this.library;
    const plants = storage(this.plants, 'vec4').toReadOnly();
    const args = storage(this.args, 'uint').toAtomic();
    const main = storage(mainList, 'uint');
    const shadow = storage(shadowList, 'uint');
    const trees = storage(treeList, 'uint');
    const planes = uniformArray(this.planes, 'vec4');
    const counter = (draw: number): U => args.element(draw * 5 + 1) as unknown as U;

    const reset = Fn(() => {
      atomicStore(counter(0), uint(0));
      atomicStore(counter(1), uint(0));
      atomicStore(counter(2), uint(0));
    })().compute(1, [1]);

    const cull = Fn(() => {
      const id = instanceIndex;
      If(id.greaterThanEqual(this.limit), () => {
        Return();
      });
      const a = plants.element(id.mul(2)).toVar() as unknown as V4;
      const scale = a.w;
      If(scale.lessThanEqual(0), () => {
        Return();
      });
      const b = plants.element(id.mul(2).add(1)).toVar() as unknown as V4;
      const species = uint(b.w).toVar() as unknown as U;
      const reach = speciesRow(table, species, ROW.reach).toVar() as unknown as V4;
      const size = speciesRow(table, species, ROW.size).toVar() as unknown as V4;
      const clusters = speciesRow(table, species, ROW.clusters).toVar() as unknown as V4;
      const casters = speciesRow(table, species, ROW.casters).toVar() as unknown as V4;
      const tree = size.w.greaterThanEqual(0);
      const height = size.y.mul(scale).mul(b.y);
      const centre = a.xyz.add(vec3(0, height.mul(0.5), 0)).toVar();
      const radius = length(vec2(height.mul(0.55), size.x.mul(scale).mul(1.2))).toVar();
      const d = plantDistance(a.xyz as unknown as V3, this.eye as unknown as V3)
        .div(this.detail)
        .toVar() as unknown as F;
      const seed = b.z;
      const toMiddle = crossFade(d, reach.x, reach.y, seed).toVar();
      const toFar = crossFade(d, reach.z, reach.w, seed).toVar();
      const beyond = select(tree, d.greaterThan(this.distance), toFar.greaterThanEqual(1));
      If(beyond, () => {
        Return();
      });
      // Species that grow side by side have several shapes.
      const variant = floor(fract(seed.mul(11.7)).mul(casters.z)).toVar() as unknown as F;

      const emit = (
        draw: number,
        list: typeof main,
        capacity: number,
        first: F,
        count: F,
      ): void => {
        const amount = uint(count).toVar();
        const start = atomicAdd(counter(draw), amount).toVar() as unknown as U;
        Loop({ start: uint(0), end: amount, type: 'uint', condition: '<' }, ({ i }) => {
          const at = start.add(i as unknown as U);
          If(at.lessThan(uint(capacity)), () => {
            const cluster = uint(first).add(i as unknown as U);
            list.element(at).assign(id.bitOr(cluster.shiftLeft(uint(PLANT_BITS))));
          });
        });
      };

      const visible = float(1).toVar();
      // A shadow is a long capsule. It lies outside if both of its ends lie behind the same plane.
      const shaded = float(1).toVar();
      const sun = this.sun as unknown as V3;
      const low = sun.y.lessThan(0.01).toVar();
      const fall = centre.y.add(radius).sub(SHADOW_FLOOR).max(0).div(sun.y.max(0.01)).toVar();
      Loop({ start: int(0), end: int(6), type: 'int', condition: '<' }, ({ i }) => {
        const plane = planes.element(i as unknown as Node<'int'>) as unknown as V4;
        const inside = dot(plane.xyz, centre).add(plane.w).add(radius).toVar();
        If(inside.lessThan(0), () => {
          visible.assign(0);
          // A metre more, because shadow maps are soft and biased.
          If(low.not().and(inside.sub(dot(plane.xyz, sun).mul(fall)).lessThan(-1)), () => {
            shaded.assign(0);
          });
        });
      });
      If(d.mul(this.detail).lessThan(size.z).and(shaded.greaterThan(0.5)), () => {
        emit(1, shadow, SHADOW_LIST_SIZE, casters.x.add(variant.mul(casters.y)), casters.y);
      });
      If(visible.lessThan(0.5), () => {
        Return();
      });
      If(toMiddle.lessThan(1), () => {
        emit(0, main, LIST_SIZE, clusters.x.add(variant.mul(clusters.y)), clusters.y);
      });
      If(toMiddle.greaterThan(0).and(toFar.lessThan(1)), () => {
        emit(0, main, LIST_SIZE, clusters.z.add(variant.mul(clusters.w)), clusters.w);
      });
      If(tree.and(toFar.greaterThan(0)), () => {
        const at = atomicAdd(counter(2), uint(1)) as unknown as U;
        trees.element(at).assign(id);
      });
    })().compute(this.capacity, [64]);

    // The counters can run past the end of the lists in extreme views.
    const finish = Fn(() => {
      const trim = (draw: number, size: number): void => {
        const count = atomicLoad(counter(draw)) as unknown as U;
        atomicStore(
          counter(draw),
          select(count.greaterThan(uint(size)), uint(size), count) as unknown as U,
        );
      };
      trim(0, LIST_SIZE);
      trim(1, SHADOW_LIST_SIZE);
      const count = (atomicLoad(counter(2)) as unknown as U).toVar();
      for (let k = 0; k < TREES_PER_INSTANCE; k++) {
        const spare = count.add(uint(k)).toVar();
        If(spare.lessThan(uint(this.capacity)), () => {
          trees.element(spare).assign(uint(NO_TREE));
        });
      }
      atomicStore(
        counter(2),
        count.add(uint(TREES_PER_INSTANCE - 1)).div(uint(TREES_PER_INSTANCE)) as unknown as U,
      );
    })().compute(1, [1]);
    this.kernels.push(reset, cull, finish);
  }

  /** How far this plant has woken up. Each one starts a little later or earlier. */
  private grown(root: V3, seed: F): F {
    const awake = (
      this.library.awake as unknown as { overrideNode(node: Node, value: () => Node): F }
    ).overrideNode(positionWorld, () => root);
    return growthOf(awake, fract(seed.mul(7.13))) as unknown as F;
  }

  private clusterMaterial(listAttribute: StorageBufferAttribute, shadow = false): LeafMaterial {
    const { library, detail } = this;
    const { table, textures } = library;
    const list = storage(listAttribute, 'uint').toReadOnly();
    const plants = storage(this.plants, 'vec4').toReadOnly();
    const vertices = storage(library.vertices, 'vec4').toReadOnly();
    const quads = storage(library.quads, 'vec4').toReadOnly();

    const vUv = varyingProperty('vec2', 'plantUv');
    const vLayer = varyingProperty('float', 'plantLayer');
    const vNormal = varyingProperty('vec3', 'plantNormal');
    const vSurface = varyingProperty('vec4', 'plantSurface'); // occlusion, kind, through, roughness
    const vOpen = varyingProperty('vec2', 'plantOpen'); // open flowers, dark hearts
    const vColors = Array.from({ length: 6 }, (_, i) => varyingProperty('vec3', `plantColor${i}`));

    const material = new LeafMaterial();
    material.side = DoubleSide;
    material.receivedShadowPositionNode = leafShadowPosition;
    material.positionNode = Fn(() => {
      const entry = list.element(instanceIndex).toVar() as unknown as U;
      const id = entry.bitAnd(uint(2 ** PLANT_BITS - 1));
      const cluster = entry.shiftRight(uint(PLANT_BITS)).toVar() as unknown as U;
      const vertex = cluster.mul(VERTICES_PER_CLUSTER).add(vertexIndex).mul(VERTEX_ROWS).toVar();
      const quad = cluster
        .mul(QUADS_PER_CLUSTER)
        .add(vertexIndex.div(uint(4)))
        .mul(QUAD_ROWS)
        .toVar();
      const a = plants.element(id.mul(2)).toVar() as unknown as V4;
      const b = plants.element(id.mul(2).add(1)).toVar() as unknown as V4;
      const v0 = vertices.element(vertex).toVar() as unknown as V4;
      const v1 = vertices.element(vertex.add(1)).toVar() as unknown as V4;
      const v2 = vertices.element(vertex.add(2)).toVar() as unknown as V4;
      const q0 = quads.element(quad).toVar() as unknown as V4;
      const q1 = quads.element(quad.add(1)).toVar() as unknown as V4;
      const species = uint(b.w) as unknown as U;
      const root = a.xyz as unknown as V3;
      const seed = b.z;
      const grown = this.grown(root, seed).toVar() as unknown as F;
      const kind = q1.x;

      // Leaves unfold one after the other, with a little swing at the end.
      const t = clamp(grown.sub(q1.y).add(0.12).div(0.3), 0, 1).sub(1).toVar();
      const unfold = t.mul(t).mul(t).mul(2.1).add(t.mul(t).mul(1.1)).add(1);
      // Twigs that will flower carry leaves first. They close, and open again as flowers.
      const sleeping = v2.w.greaterThan(0.5);
      const turnover = clamp(grown.sub(q1.y).add(0.1).div(0.2), 0, 1).toVar();
      const budding = turnover.mul(2).sub(1).abs().mul(0.62).add(0.38);
      const early = smoothstep(q1.w.mul(0.4), q1.w.mul(0.4).add(0.1), grown);
      const chained = v2.w.lessThan(-0.5);
      const leafSize = select(sleeping, budding.mul(early), max(unfold, 0))
        .mul(select(chained, float(1), mix(0.8, 1, grown)))
        .toVar();
      const wood = kind.lessThan(LEAF - 0.5);
      const pivot = q0.xyz;
      const out = v0.xyz
        .sub(pivot)
        .mul(select(wood, float(1), leafSize))
        .toVar();
      // Dry leaves hang down.
      const hang = smoothstep(0.55, 0, grown).mul(select(wood, float(0), float(0.42)));
      out.y.subAssign(length(out).mul(hang));
      const local = pivot.add(out).toVar();

      const size = a.w.mul(mix(0.86, 1, smoothstep(0, 0.9, grown))).toVar();
      const turn = vec2(cos(b.x), sin(b.x)).toVar();
      // Vines on a slope lean back with it.
      const back = max(fract(b.w).sub(LEAN_CODE.zero), 0).div(LEAN_CODE.scale);
      const lean = vec2(cos(back), sin(back)).toVar();
      const rotate = (p: V3): V3 => {
        const level = p.x.mul(lean.x).sub(p.y.mul(lean.y));
        return vec3(
          level.mul(turn.x).sub(p.z.mul(turn.y)),
          p.x.mul(lean.y).add(p.y.mul(lean.x)),
          level.mul(turn.y).add(p.z.mul(turn.x)),
        ) as unknown as V3;
      };
      // Round flower heads turn to the camera instead of showing their edge.
      const ball = v2.z.mul(leafSize).mul(size);
      const stem = select(v2.z.greaterThan(0), pivot, local);
      const place = root.add(rotate(stem.mul(vec3(1, b.y, 1)) as unknown as V3).mul(size)).toVar();
      const look = normalize(this.eye.sub(place)).toVar();
      const right = normalize(vec3(look.z.negate(), 0, look.x)).toVar();
      const over = cross(right, look);
      place.addAssign(
        right
          .mul(v2.x.sub(0.5))
          .add(over.mul(float(0.5).sub(v2.y)))
          .mul(ball.mul(2)),
      );

      const dry = speciesRow(table, species, ROW.dry);
      const flutter = q1.z.mul(length(out)).mul(1.6).div(dry.w);
      const phase = fract(seed.add(select(wood, float(0), q1.w.mul(0.23))));
      const moved = (
        sway(sqrt(v1.w), flutter, phase) as unknown as {
          overrideNode(node: Node, value: () => Node): V3;
        }
      ).overrideNode(positionWorld, () => place);
      const windy = place.add(moved.mul(dry.w)).toVar();

      vUv.assign(v2.xy);
      vLayer.assign(select(sleeping.and(turnover.lessThan(0.5)), v2.w.sub(1), q0.w));
      vNormal.assign(rotate(v1.xyz as unknown as V3));
      if (!shadow) {
        const near = speciesRow(table, species, ROW.reach);
        const climber = speciesRow(table, species, ROW.casters).w;
        const colors = plantColors(table, species, seed, grown, root.xz as unknown as V2, {
          share: climber,
          at: root.add(rotate(pivot).mul(size)) as unknown as V3,
          own: q1.w,
        });
        // Every twig has a green of its own.
        const twig = mix(vec3(0.84, 0.91, 0.8), vec3(1.17, 1.09, 1.04), fract(q1.w.mul(7.7)));
        vColors[0]!.assign(colors.dark.mul(twig));
        vColors[1]!.assign(colors.light.mul(twig));
        vColors[2]!.assign(colors.flower);
        vColors[3]!.assign(colors.flowerLight);
        vColors[4]!.assign(colors.barkDark);
        vColors[5]!.assign(colors.barkLight);
        vSurface.assign(
          vec4(
            v0.w,
            kind,
            speciesRow(table, species, ROW.leafDark).w,
            // Wood is always rough, so it brings its moss instead.
            select(wood, v2.w.mul(2), speciesRow(table, species, ROW.leafLight).w),
          ),
        );
        const d = plantDistance(root, this.eye as unknown as V3).div(detail);
        const middle = crossFade(d as unknown as F, near.x, near.y, seed);
        const far = crossFade(d as unknown as F, near.z, near.w, seed);
        const isNear = float(cluster).lessThan(speciesRow(table, species, ROW.clusters).z);
        vOpen.assign(vec2(openness(grown), speciesRow(table, species, ROW.barkDark).w));
        // Twigs of both levels take turns. Those that are not shown have no size.
        const rank = select(wood, float(0.5), fract(q1.w.mul(13.7)).mul(0.98).add(0.01));
        const shown = select(
          isNear,
          rank.greaterThanEqual(middle),
          rank.lessThan(middle).and(rank.greaterThanEqual(far)),
        );
        windy.assign(select(shown, windy, root));
      }
      positionPrevious.assign(windy);
      return windy;
    })();

    const uv = vUv as unknown as V2;
    const layer = vLayer.add(0.5).toInt();
    const texel = (texture(textures.shade, uv) as unknown as { depth(layer: Node): V4 }).depth(
      layer,
    );

    if (shadow) {
      material.maskShadowNode = texel.a.greaterThan(0.42);
      material.colorNode = vec3(0);
      return material;
    }

    const surface = vSurface as unknown as V4;
    const isCard = surface.y.greaterThan(LEAF - 0.5);
    const open = vOpen.x as unknown as F;
    material.maskNode = Fn(() => {
      // The boost must not bring back cards that are seen from the edge.
      const cover = texel.a
        .mul(coverageBoost(uv, 512))
        .min(1)
        .mul(mix(0.3, 1, cardFacing()));
      // Closed flowers are not there yet. Their random value lets them open one by one.
      const petal = texel.b.greaterThan(texel.a.mul(0.5));
      const closed = petal.and(open.lessThanEqual(texel.g.div(max(texel.a, 0.01)).mul(0.9)));
      const flowering = surface.y.greaterThan(FLOWER - 0.5);
      return isCard.not().or(cover.greaterThan(0.42).and(closed.not().or(flowering)));
    })();
    const color = Fn(() => {
      const plain = texel.rgb.div(max(texel.a, 0.01)).clamp();
      const [dark, light, flower, flowerLight, barkDark, barkLight] = vColors.map(
        (c) => c as unknown as V3,
      ) as [V3, V3, V3, V3, V3, V3];
      const mixed = surfaceColor(
        plain.x,
        plain.y,
        plain.z,
        dark,
        light,
        flower,
        flowerLight,
        // Twigs between the leaves are young and green, otherwise they look like scratches.
        select(isCard, mix(barkDark, dark, 0.8).mul(0.9), barkDark) as unknown as V3,
        select(isCard, mix(barkLight, dark, 0.8).mul(0.9), barkLight) as unknown as V3,
      ).toVar();
      // Moss fills the furrows of the bark first.
      const moss = smoothstep(
        0.42,
        0.7,
        surface.w.add(plain.y.sub(0.5).mul(0.5)).sub(plain.x.mul(2.2)).add(0.12),
      );
      const green = mix(dark, light, plain.y.mul(0.7)).mul(vec3(0.95, 0.98, 0.7));
      mixed.assign(mix(mixed, green, select(isCard, float(0), moss.mul(0.8))));
      const heart = smoothstep(0.94, 0.98, plain.y).mul(smoothstep(0.5, 0.7, plain.z));
      const knob = plain.x.sub(0.3).div(0.6).clamp() as unknown as F;
      mixed.assign(mix(mixed, heartColor(vOpen.y as unknown as F, knob), heart));
      const through = mix(vec3(1.25, 1.12, 0.42), vec3(1.05, 0.95, 0.95), plain.z);
      const leaf = select(isCard, plain.z.oneMinus(), float(0)) as unknown as F;
      setLeafLight(
        mixed
          .mul(through)
          .mul(surface.z)
          .mul(select(isCard, surface.x, float(0))) as unknown as V3,
        leaf,
      );
      return mixed.mul(mix(0.5, 1, surface.x));
    });
    material.colorNode = color() as unknown as V3;
    material.roughnessNode = select(isCard, surface.w, float(0.9)) as unknown as F;
    material.metalnessNode = float(0) as unknown as F;
    material.aoNode = surface.x as unknown as F;
    const slope = (texture(textures.slope, uv) as unknown as { depth(layer: Node): V4 })
      .depth(layer)
      .xy.mul(2)
      .sub(1);
    material.normalNode = bumpedNormal(
      normalize(vNormal) as unknown as V3,
      slope as unknown as V2,
      uv,
      select(isCard, float(0.85), float(0.9)) as unknown as F,
    );
    return material;
  }

  private impostorMaterial(listAttribute: StorageBufferAttribute): LeafMaterial {
    const { library, detail } = this;
    const { table, impostors } = library;
    const { azimuths, rows, elevations } = IMPOSTOR;
    const columns = azimuths * rows;
    const list = storage(listAttribute, 'uint').toReadOnly();
    const plants = storage(this.plants, 'vec4').toReadOnly();
    const vCard = varyingProperty('vec2', 'treeCard');
    const vView = varyingProperty('vec4', 'treeView'); // first view, blend, elevation, species row
    const vTurn = varyingProperty('vec4', 'treeTurn'); // rotation, fade, grown
    const vColors = Array.from({ length: 6 }, (_, i) => varyingProperty('vec3', `treeColor${i}`));
    const material = new LeafMaterial();
    material.side = DoubleSide;
    material.receivedShadowPositionNode = leafShadowPosition;
    material.positionNode = Fn(() => {
      const slot = instanceIndex.mul(uint(TREES_PER_INSTANCE)).add(vertexIndex.div(uint(4)));
      const entry = list.element(slot).toVar() as unknown as U;
      const missing = entry.equal(uint(NO_TREE)).toVar();
      const id = select(missing, uint(0), entry).toVar() as unknown as U;

      const a = plants.element(id.mul(2)).toVar() as unknown as V4;
      const b = plants.element(id.mul(2).add(1)).toVar() as unknown as V4;
      const species = uint(b.w) as unknown as U;
      const root = a.xyz as unknown as V3;
      const grown = this.grown(root, b.z).toVar() as unknown as F;
      const size = speciesRow(table, species, ROW.size);
      const scale = a.w.mul(mix(0.86, 1, smoothstep(0, 0.9, grown)));
      const radius = size.x.mul(scale).mul(IMPOSTOR_MARGIN);
      const height = size.y.mul(scale).mul(b.y).mul(IMPOSTOR_MARGIN);
      // The views were centred on half of the enlarged height.
      const centre = root.add(vec3(0, height.mul(0.5), 0)).toVar();
      const view = this.eye.sub(centre).toVar() as unknown as V3;
      const flat = max(length(view.xz), 0.001);
      const elevation = clamp(atan(view.y, flat), 0, 1.2).toVar();
      const forward = normalize(vec3(view.x, flat.mul(elevation.tan()), view.z)).toVar();
      const right = normalize(vec3(view.z.negate(), 0, view.x)).toVar();
      const up = cross(right, forward).negate().toVar();
      const half = height
        .mul(0.5)
        .mul(cos(elevation))
        .add(radius.mul(sin(elevation)));
      const corner = vertexIndex.bitAnd(uint(3));
      const x = select(corner.equal(uint(1)).or(corner.equal(uint(2))), float(1), float(-1));
      const y = select(corner.greaterThan(uint(1)), float(1), float(-1));
      vCard.assign(vec2(x, y));
      const facing = select(up.y.lessThan(0), up.negate(), up);
      const azimuth = fract(
        atan(view.z, view.x)
          .sub(b.x)
          .div(Math.PI * 2),
      ).mul(azimuths);
      const steep = clamp(elevation.sub(elevations[0]).div(elevations[1] - elevations[0]), 0, 1);
      vView.assign(vec4(floor(azimuth), fract(azimuth), steep, size.w));
      const reach = speciesRow(table, species, ROW.reach);
      const d = plantDistance(root, this.eye as unknown as V3).div(detail);
      const fade = crossFade(d as unknown as F, reach.z, reach.w, b.z as unknown as F);
      vTurn.assign(vec4(cos(b.x), sin(b.x), fade, grown));
      const colors = plantColors(table, species, b.z, grown, root.xz as unknown as V2);
      vColors[0]!.assign(colors.dark);
      vColors[1]!.assign(colors.light);
      vColors[2]!.assign(colors.flower);
      vColors[3]!.assign(colors.flowerLight);
      vColors[4]!.assign(colors.barkDark);
      vColors[5]!.assign(colors.barkLight);
      const place = centre
        .add(right.mul(x).mul(radius))
        .add(facing.mul(y).mul(half))
        .sub(vec3(0, select(missing, float(1e5), float(0)), 0))
        .toVar();
      positionPrevious.assign(place);
      return place;
    })();

    const card = vCard as unknown as V2;
    const view = vView as unknown as V4;
    const turn = vTurn as unknown as V4;
    const species = floor(view.w.add(0.5));
    // Read next to the border only, so that mipmaps don't mix with the neighbour.
    const inside = card.mul(0.5).add(0.5).clamp(0.012, 0.988);
    const uvOf = (azimuth: F, row: number): V2 =>
      vec2(
        azimuth
          .mod(azimuths)
          .add(row * azimuths)
          .add(inside.x)
          .div(columns),
        species.add(inside.y.oneMinus()).div(TREE_KINDS.length),
      ) as unknown as V2;
    const first = floor(view.x.add(0.5)) as unknown as F;
    const sample = (map: typeof impostors.shade): V4 => {
      const read = (azimuth: F, row: number): V4 =>
        texture(map, uvOf(azimuth, row)).grad(
          card.dFdx().mul(vec2(0.5 / columns, 0.5 / TREE_KINDS.length)),
          card.dFdy().mul(vec2(0.5 / columns, 0.5 / TREE_KINDS.length)),
        ) as unknown as V4;
      const blend = smoothstep(0.3, 0.7, view.y);
      const low = mix(read(first, 0), read(first.add(1) as unknown as F, 0), blend);
      const high = mix(read(first, 1), read(first.add(1) as unknown as F, 1), blend);
      return mix(low, high, view.z) as unknown as V4;
    };
    const texel = sample(impostors.shade).toVar() as unknown as V4;
    const relief = sample(impostors.normal).toVar() as unknown as V4;
    const plain = texel.rgb.div(max(texel.a, 0.01)).clamp();
    material.maskNode = Fn(() => {
      // The leaves appear one by one while those of the near tree go.
      const noise = plain.y.mul(0.98);
      // Dormant trees keep only a part of their leaves.
      const bare = mix(0.5, 1.05, smoothstep(0, 0.45, turn.w));
      const leafless = plain.x.greaterThan(0.18).and(plain.y.greaterThan(bare));
      return noise.lessThan(turn.z).and(texel.a.greaterThan(0.4)).and(leafless.not());
    })();
    const occlusion = relief.w.div(max(texel.a, 0.01)).clamp();
    material.colorNode = Fn(() => {
      const [dark, light, flower, flowerLight, barkDark, barkLight] = vColors.map(
        (c) => c as unknown as V3,
      ) as [V3, V3, V3, V3, V3, V3];
      // Twigs in the crown are as green as those of near trees. Only trunk and limbs are brown.
      const inCrown = smoothstep(-0.15, 0.2, card.y).mul(0.8);
      // Flowering twigs are green until they open.
      const open = openness(turn.w as unknown as F).greaterThan(plain.y.mul(0.9).add(0.02));
      const mixed = surfaceColor(
        plain.x,
        plain.y,
        select(open, plain.z, float(0)) as unknown as F,
        dark,
        light,
        flower,
        flowerLight,
        mix(barkDark, dark, inCrown) as unknown as V3,
        mix(barkLight, dark, inCrown) as unknown as V3,
      ).toVar();
      const leaf = smoothstep(0.15, 0.185, plain.x).mul(select(open, plain.z, float(0)).oneMinus());
      setLeafLight(
        mixed
          .mul(vec3(1.2, 1.1, 0.5))
          .mul(FAR_GLOW)
          .mul(occlusion)
          .mul(smoothstep(0.15, 0.185, plain.x)) as unknown as V3,
        leaf as unknown as F,
        FAR_SUN,
      );
      return mixed.mul(mix(0.5, 1, occlusion));
    })() as unknown as V3;
    material.roughnessNode = float(0.8) as unknown as F;
    material.metalnessNode = float(0) as unknown as F;
    material.aoNode = occlusion as unknown as F;
    const baked = relief.xyz.div(max(texel.a, 0.01)).mul(2).sub(1);
    const world = vec3(
      baked.x.mul(turn.x).sub(baked.z.mul(turn.y)),
      baked.y,
      baked.x.mul(turn.y).add(baked.z.mul(turn.x)),
    );
    material.normalNode = cameraViewMatrix.transformDirection(world) as unknown as V3;
    return material;
  }

  /** Shows the plants of a chunk, or removes them. */
  setChunk(key: number, placements: readonly PlantPlacement[] | null): void {
    const pages = this.chunkPages.get(key) ?? [];
    const needed = placements ? Math.ceil(placements.length / PAGE) : 0;
    while (pages.length < needed) {
      const page = this.freePages.pop();
      if (page === undefined) break;
      pages.push(page);
      this.usedPages = Math.max(this.usedPages, page + 1);
    }
    const touched = pages.slice();
    for (const page of pages.splice(needed)) this.freePages.push(page);
    if (pages.length > 0) this.chunkPages.set(key, pages);
    else this.chunkPages.delete(key);
    for (const [i, page] of touched.entries()) {
      const start = page * PAGE * FLOATS;
      for (let slot = 0; slot < PAGE; slot++) {
        const at = start + slot * FLOATS;
        const plant = i < needed ? placements![i * PAGE + slot] : undefined;
        if (this.data[at + 3]! > 0) this.plantCount--;
        if (!plant) {
          this.data[at + 3] = 0;
          continue;
        }
        this.plantCount++;
        this.data[at] = plant.x;
        this.data[at + 1] = plant.y;
        this.data[at + 2] = plant.z;
        this.data[at + 3] = plant.scale;
        this.data[at + 4] = plant.yaw;
        this.data[at + 5] = plant.stretch;
        this.data[at + 6] = plant.seed;
        this.data[at + 7] = kindCode(plant);
      }
      this.plants.addUpdateRange(start, PAGE * FLOATS);
    }
    if (touched.length > 0) this.plants.needsUpdate = true;
    this.limit.value = this.usedPages * PAGE;
  }

  /** Scales the distances of the levels of detail: 1 is full detail, 0.5 switches at half of them. */
  setDetail(value: number): void {
    this.detail.value = Math.max(0.05, value);
  }

  /** Clusters and far trees that the last frame drew. Slow, only for tests and debugging. */
  async measure(): Promise<{ clusters: number; casters: number; farTrees: number }> {
    const data = new Uint32Array(await this.library.renderer.getArrayBufferAsync(this.args));
    return { clusters: data[1]!, casters: data[6]!, farTrees: data[11]! * TREES_PER_INSTANCE };
  }

  /** Call once per frame before rendering. */
  update(camera: PerspectiveCamera, _delta: number): void {
    camera.updateMatrixWorld();
    this.eye.value.setFromMatrixPosition(camera.matrixWorld);
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(
      this.matrix,
      camera.coordinateSystem,
      (camera as unknown as { reversedDepth: boolean }).reversedDepth,
    );
    for (const [i, { normal, constant }] of this.frustum.planes.entries()) {
      this.planes[i]!.set(normal.x, normal.y, normal.z, constant);
    }
    this.library.renderer.compute(this.kernels as never);
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
    this.group.clear();
    this.chunkPages.clear();
  }
}

/** Distance that chooses the level of detail. Height counts less, for views from the roofs. */
function plantDistance(root: V3, eye: V3): F {
  const offset = root.sub(eye);
  return length(offset.mul(vec3(1, 0.6, 1))) as unknown as F;
}
