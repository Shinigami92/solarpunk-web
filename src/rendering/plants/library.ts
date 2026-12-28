import {
  attribute,
  float,
  Fn,
  instanceIndex,
  mix,
  mrt,
  normalize,
  positionGeometry,
  texture,
  uint,
  varying,
  varyingProperty,
  vec3,
  vec4,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NodeMaterial,
  NoColorSpace,
  OrthographicCamera,
  RenderTarget,
  Scene,
  StorageBufferAttribute,
  UnsignedByteType,
  type Node,
  type Texture,
  type WebGPURenderer,
} from 'three/webgpu';
import {
  PLANT_KINDS,
  PLANT_SIZE,
  TREE_KINDS,
  type PlantKind,
} from '../../world/vegetation/kinds.ts';
import { paintTextures, type LeafTextures } from './painter.ts';
import {
  buildShapes,
  QUAD_FLOATS,
  QUADS_PER_CLUSTER,
  VERTEX_FLOATS,
  type PlantShape,
  type QuadList,
} from './shapes.ts';
import { createSpeciesTable, type ClusterRange, type SpeciesTable } from './species.ts';

export const VERTICES_PER_CLUSTER = QUADS_PER_CLUSTER * 4;
export const VERTEX_ROWS = VERTEX_FLOATS / 4;
export const QUAD_ROWS = QUAD_FLOATS / 4;

/** Views of each tree around its axis, for two heights of the camera. */
export const IMPOSTOR = { azimuths: 8, rows: 2, tile: 192, elevations: [0.06, 0.66] } as const;

/** Space around the tree in its views, because twigs reach beyond the crown. */
export const IMPOSTOR_MARGIN = 1.16;

export interface PlantLibrary {
  /** How awake the city is at `positionWorld`, from 0 to 1. */
  readonly awake: Node<'float'>;
  readonly renderer: WebGPURenderer;
  readonly table: SpeciesTable;
  readonly textures: LeafTextures;
  readonly impostors: { shade: Texture; normal: Texture };
  readonly vertices: StorageBufferAttribute;
  readonly quads: StorageBufferAttribute;
  /** One cluster of quads. Every plant is drawn as many instances of it. */
  readonly clusterGeometry: BufferGeometry;
  readonly triangles: Record<PlantKind, { near: number; middle: number; shadow: number }>;
  readonly generationTime: number;
  dispose(): void;
}

/** Copies the quads of all levels into one buffer and remembers where each level starts. */
function pack(shapes: Record<PlantKind, PlantShape>) {
  const lists = PLANT_KINDS.flatMap((kind) => [
    shapes[kind].near,
    shapes[kind].middle,
    shapes[kind].shadow,
  ]);
  const clusters = lists.reduce((sum, { count }) => sum + Math.ceil(count / QUADS_PER_CLUSTER), 0);
  const vertices = new Float32Array(clusters * VERTICES_PER_CLUSTER * VERTEX_FLOATS);
  const quads = new Float32Array(clusters * QUADS_PER_CLUSTER * QUAD_FLOATS);
  let next = 0;
  const place = (list: QuadList, variants: number): [number, number] => {
    vertices.set(list.vertices, next * VERTICES_PER_CLUSTER * VERTEX_FLOATS);
    quads.set(list.quads, next * QUADS_PER_CLUSTER * QUAD_FLOATS);
    const first = next;
    const count = Math.ceil(list.count / QUADS_PER_CLUSTER);
    next += count;
    return [first, count / variants];
  };
  const ranges = Object.fromEntries(
    PLANT_KINDS.map((kind) => {
      const { near, middle, shadow, variants } = shapes[kind];
      return [
        kind,
        {
          variants,
          near: place(near, variants),
          middle: place(middle, variants),
          shadow: place(shadow, variants),
        } satisfies ClusterRange,
      ];
    }),
  ) as Record<PlantKind, ClusterRange>;
  return { vertices, quads, ranges };
}

export function quadIndex(count: number): BufferAttribute {
  const index = new Uint16Array(count * 6);
  for (let i = 0; i < count; i++) {
    index.set(
      [0, 1, 2, 0, 2, 3].map((v) => i * 4 + v),
      i * 6,
    );
  }
  return new BufferAttribute(index, 1);
}

/** Renders all views of all trees with one draw call into two atlases. */
function bakeImpostors(
  renderer: WebGPURenderer,
  shapes: Record<PlantKind, { near: QuadList }>,
  textures: LeafTextures,
): RenderTarget {
  const { azimuths, rows, tile, elevations } = IMPOSTOR;
  const columns = azimuths * rows;
  const target = new RenderTarget(columns * tile, TREE_KINDS.length * tile, {
    count: 2,
    type: UnsignedByteType,
    colorSpace: NoColorSpace,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    depthBuffer: true,
    samples: 1,
  });
  target.textures[0]!.name = 'output';
  target.textures[1]!.name = 'plantNormal';
  const total = TREE_KINDS.reduce((sum, kind) => sum + shapes[kind].near.count, 0);
  const position = new Float32Array(total * 4 * 3);
  const normal = new Float32Array(total * 4 * 4);
  const data = new Float32Array(total * 4 * 4);
  let v = 0;
  for (const [row, kind] of TREE_KINDS.entries()) {
    const { vertices, quads, count } = shapes[kind].near;
    for (let i = 0; i < count * 4; i++, v++) {
      const from = i * VERTEX_FLOATS;
      for (let k = 0; k < 3; k++) position[v * 3 + k] = vertices[from + k]!;
      for (let k = 0; k < 3; k++) normal[v * 4 + k] = vertices[from + 4 + k]!;
      normal[v * 4 + 3] = vertices[from + 3]!;
      data[v * 4] = vertices[from + 8]!;
      data[v * 4 + 1] = vertices[from + 9]!;
      data[v * 4 + 2] = quads[Math.floor(i / 4) * QUAD_FLOATS + 3]!;
      data[v * 4 + 3] = row;
    }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('surface', new BufferAttribute(normal, 4));
  geometry.setAttribute('leaf', new BufferAttribute(data, 4));
  const index = new Uint32Array(total * 6);
  for (let i = 0; i < total; i++)
    index.set(
      [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k),
      i * 6,
    );
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.instanceCount = columns;

  const leaf = attribute<'vec4'>('leaf', 'vec4');
  const surface = attribute<'vec4'>('surface', 'vec4');
  const positionInView = varyingProperty('vec3', 'vBakeCorner'); // place in the view, height
  const material = new NodeMaterial();
  material.side = DoubleSide;
  material.vertexNode = Fn(() => {
    const column = instanceIndex.mod(uint(columns));
    const azimuth = float(column.mod(uint(azimuths))).mul((Math.PI * 2) / azimuths);
    const steep = column.div(uint(azimuths)).greaterThan(uint(0));
    const elevation = steep.select(float(elevations[1]), float(elevations[0]));
    const row = leaf.w;
    const sizes = TREE_KINDS.map((kind) => PLANT_SIZE[kind]);
    let radius: Node<'float'> = float(sizes[0]!.radius);
    let height: Node<'float'> = float(sizes[0]!.height);
    for (const [i, size] of sizes.entries()) {
      const match = row.sub(i).abs().lessThan(0.5);
      radius = match.select(float(size.radius), radius);
      height = match.select(float(size.height), height);
    }
    radius = radius.mul(IMPOSTOR_MARGIN);
    height = height.mul(IMPOSTOR_MARGIN);
    // The camera looks from the azimuth down to the centre of the tree.
    const toward = vec3(azimuth.cos(), 0, azimuth.sin());
    const right = vec3(azimuth.sin().negate(), 0, azimuth.cos());
    const p = positionGeometry.sub(vec3(0, height.mul(0.5), 0));
    const x = p.dot(right).div(radius);
    const flat = p.dot(toward);
    const half = height.mul(0.5).mul(elevation.cos()).add(radius.mul(elevation.sin()));
    const y = p.y.mul(elevation.cos()).sub(flat.mul(elevation.sin())).div(half);
    const depth = flat.mul(elevation.cos()).add(p.y.mul(elevation.sin()));
    const u = float(column).add(x.mul(0.5).add(0.5)).div(columns);
    const w = row.add(y.mul(-0.5).add(0.5)).div(TREE_KINDS.length);
    positionInView.assign(vec3(x, y, positionGeometry.y));
    const near = depth.div(renderer.reversedDepthBuffer ? 64 : -64).add(0.5);
    return vec4(u.mul(2).sub(1), w.mul(-2).add(1), near, 1);
  })();
  const uv = varying(leaf.xy, 'vBakeUv');
  const layer = varying(leaf.z, 'vBakeLayer').setInterpolation('flat', 'first' as never);
  const soft = varying(surface, 'vBakeSurface');
  // Roots reach below the view of their tree and must not appear in the next one. In their own view
  // the buried ends would look like a flat foot.
  const texel = texture(textures.shade, uv).depth(
    layer.add(0.5).toInt(),
  ) as unknown as Node<'vec4'>;
  const color = Fn(() => {
    texel.a
      .lessThan(0.42)
      .or(positionInView.x.abs().max(positionInView.y.abs()).greaterThan(0.985))
      .or(positionInView.z.lessThan(-0.06))
      .discard();
    return vec4(texel.rgb.div(texel.a.max(0.01)).clamp(), 1);
  })();
  material.fragmentNode = mrt({
    output: color,
    plantNormal: vec4(normalize(soft.xyz).mul(0.5).add(0.5), mix(float(0.2), 1, soft.w)),
  }) as unknown as Node;

  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new Scene();
  scene.add(mesh);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const previous = renderer.getRenderTarget();
  const clearColor = renderer.getClearColor(new Color());
  const clearAlpha = renderer.getClearAlpha();
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, camera);
  renderer.setRenderTarget(previous);
  renderer.setClearColor(clearColor, clearAlpha);
  geometry.dispose();
  material.dispose();
  return target;
}

/** Grows all species, paints their textures and renders the views for the far distance. */
export async function createPlantLibrary(
  renderer: WebGPURenderer,
  options: { awake: Node<'float'> },
): Promise<PlantLibrary> {
  const started = performance.now();
  const shapes = buildShapes();
  const { vertices, quads, ranges } = pack(shapes);
  const textures = await paintTextures();
  const impostors = bakeImpostors(renderer, shapes, textures);

  const clusterGeometry = new BufferGeometry();
  // The real positions come from a storage buffer. This only tells how many vertices there are.
  clusterGeometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(VERTICES_PER_CLUSTER * 3), 3),
  );
  clusterGeometry.setIndex(quadIndex(QUADS_PER_CLUSTER));

  const triangles = Object.fromEntries(
    PLANT_KINDS.map((kind) => {
      const { near, middle, shadow, variants } = shapes[kind];
      const each = 2 / variants;
      return [
        kind,
        { near: near.count * each, middle: middle.count * each, shadow: shadow.count * each },
      ];
    }),
  ) as PlantLibrary['triangles'];

  return {
    awake: options.awake,
    renderer,
    table: createSpeciesTable(ranges),
    textures,
    impostors: { shade: impostors.textures[0]!, normal: impostors.textures[1]! },
    vertices: new StorageBufferAttribute(vertices, 4),
    quads: new StorageBufferAttribute(quads, 4),
    clusterGeometry,
    triangles,
    generationTime: performance.now() - started,
    dispose(): void {
      textures.shade.dispose();
      textures.slope.dispose();
      impostors.dispose();
      clusterGeometry.dispose();
    },
  };
}
