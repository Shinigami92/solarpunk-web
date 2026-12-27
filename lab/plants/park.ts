import { positionWorld } from 'three/tsl';
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Node,
  type PerspectiveCamera,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import { attribute, mix, vec3 } from 'three/tsl';
import type { PlantField } from '../../src/rendering/plants/field.ts';
import { GrassField, grassGroundColor } from '../../src/rendering/plants/grass.ts';
import { CHUNK_COUNT, chunkDistance, chunkKey } from '../../src/world/chunks.ts';
import { TERRAIN_HALF } from '../../src/world/plan/layout.ts';
import { createPlan } from '../../src/world/plan/plan.ts';
import { facadeHeight, scatterChunk } from '../../src/world/vegetation/scatter.ts';

/** The real plan with plain houses and a simple terrain, planted by `scatterChunk`. */
export function buildPark(options: {
  scene: Scene;
  renderer: WebGPURenderer;
  field: PlantField;
  awake: Node<'float'>;
  eye: Vector3;
  target: Vector3;
}): { grass: GrassField; plants: number; update(camera: PerspectiveCamera): void } {
  const { scene, renderer, field, awake, eye, target } = options;
  const query = new URLSearchParams(location.search);
  const plan = createPlan();

  const step = 4;
  const side = (2 * TERRAIN_HALF) / step + 1;
  const position = new Float32Array(side * side * 3);
  const paved = new Float32Array(side * side);
  for (let iz = 0; iz < side; iz++) {
    for (let ix = 0; ix < side; ix++) {
      const i = iz * side + ix;
      const x = ix * step - TERRAIN_HALF;
      const z = iz * step - TERRAIN_HALF;
      position.set([x, plan.height.sample(x, z), z], i * 3);
      paved[i] = 0.5 - plan.streetEdge.sample(x, z) / 3;
    }
  }
  const index = new Uint32Array((side - 1) ** 2 * 6);
  for (let iz = 0, o = 0; iz < side - 1; iz++) {
    for (let ix = 0; ix < side - 1; ix++, o += 6) {
      const a = iz * side + ix;
      index.set([a, a + side, a + 1, a + 1, a + side, a + side + 1], o);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('paved', new BufferAttribute(paved, 1));
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.computeVertexNormals();
  const soil = new MeshStandardNodeMaterial({ roughness: 1 });
  soil.colorNode = mix(
    grassGroundColor(positionWorld.xz as never, awake),
    vec3(0.62, 0.53, 0.4),
    attribute<'float'>('paved', 'float').clamp(),
  );
  const terrain = new Mesh(geometry, soil);
  terrain.receiveShadow = true;
  const water = new Mesh(
    new PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2),
    new MeshStandardNodeMaterial({ color: 0x3b6a70, roughness: 0.15 }),
  );
  water.receiveShadow = true;
  const houses = plan.lots.filter(({ floors }) => floors > 0);
  const boxes = new InstancedMesh(
    new BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new MeshStandardNodeMaterial({ color: 0xe0cfae, roughness: 0.9 }),
    houses.length,
  );
  const matrix = new Matrix4();
  const turn = new Quaternion();
  for (const [i, lot] of houses.entries()) {
    turn.setFromAxisAngle(new Vector3(0, 1, 0), -lot.facing);
    matrix.compose(
      new Vector3(lot.x, lot.y - 5, lot.z),
      turn,
      new Vector3(lot.depth, facadeHeight(lot.floors) + 5, lot.width),
    );
    boxes.setMatrixAt(i, matrix);
  }
  boxes.castShadow = boxes.receiveShadow = true;
  boxes.frustumCulled = false;
  scene.add(terrain, water, boxes);

  const x = Number(query.get('x') ?? 100);
  const z = Number(query.get('z') ?? 200);
  const yaw = Number(query.get('yaw') ?? 0);
  const up = Number(query.get('h') ?? 1.7);
  const y = plan.height.sample(x, z);
  eye.set(x, y + up, z);
  const pitch = Number(query.get('pitch') ?? 0.03);
  target.set(x + Math.cos(yaw) * 10, y + up + pitch * 10, z + Math.sin(yaw) * 10);

  const started = performance.now();
  for (let cz = 0; cz < CHUNK_COUNT; cz++) {
    for (let cx = 0; cx < CHUNK_COUNT; cx++) {
      const far = chunkDistance(cx, cz, x, z) > 240;
      field.setChunk(chunkKey(cx, cz), scatterChunk(plan, cx, cz, far));
    }
  }
  console.info('scatter', performance.now() - started);
  const grass = new GrassField(renderer, plan, { awake });
  if (!query.has('nograss')) scene.add(grass.group);
  return {
    grass,
    plants: field.count,
    update: (camera) => grass.update(camera, { x: eye.x + 100, y: eye.y - 1.7, z: eye.z }),
  };
}
