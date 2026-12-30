import {
  attribute,
  cameraPosition,
  mix,
  normalWorld,
  positionWorld,
  positionLocal,
  uniform,
  vec3,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Node,
} from 'three/webgpu';
import type { Goals } from '../../gameplay/goals.ts';
import type { Miniature } from '../../world/miniature.ts';
import { CEILING, doorAt, GLASS, jarPlaces, TABLE } from '../../world/towers/hall.ts';
import type { BloomTexture } from '../bloom-texture.ts';
import { ceramic, glowing, merged, metal, turned, wing } from '../kit.ts';
import { NEAR_LAYER } from '../layers.ts';
import { CityModel, type ModelState } from './model.ts';

const UP = new Vector3(0, 1, 0);
const TAU = Math.PI * 2;
/** Metres from the middle at which the model is built, and up to which parts are drawn. */
const BUILD = 260;
const SEEN = 230;
const CLOSE = 90;
/** The model has 350,000 triangles. From further away nobody sees more than its glow. */
const MODEL = 55;

function loadModel(): Promise<Miniature> {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    worker.addEventListener('message', ({ data }: MessageEvent<Miniature>) => {
      worker.terminate();
      resolve(data);
    });
    worker.addEventListener('error', (event) => {
      worker.terminate();
      reject(new Error(event.message));
    });
    worker.postMessage('build');
  });
}

/** Clear glass that mirrors only at flat angles. */
export function clearGlass(base: number, edge: number): MeshStandardNodeMaterial {
  const glass = new MeshStandardNodeMaterial({
    roughness: 0.04,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  glass.colorNode = vec3(0.03, 0.08, 0.075) as never;
  const facing = normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().clamp(0, 1);
  glass.opacityNode = facing.oneMinus().pow(3.4).mul(edge).add(base) as never;
  return glass;
}

/** The glass around the hall, with an opening for each door. */
function walls(): BufferGeometry {
  const sides = 720;
  const position = new Float32Array((sides + 1) * 6);
  const normal = new Float32Array(position.length);
  const index: number[] = [];
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    position.set(
      [c * GLASS, doorAt(a) || 0.34, s * GLASS, c * GLASS, CEILING - 0.02, s * GLASS],
      i * 6,
    );
    normal.set([c, 0, s, c, 0, s], i * 6);
    if (i === sides) break;
    const at = i * 2;
    index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Everything in the hall of the lily that changes: the model, the jars of the seeds and the lamp. */
export class HallView {
  readonly group = new Group();
  private readonly near = new Group();
  private readonly goals: Goals;
  private readonly bloom: BloomTexture;
  private readonly dusk: Node<'float'>;
  private readonly grains: InstancedMesh;
  private readonly full: InstancedBufferAttribute;
  private readonly mobile = new Group();
  private readonly warm = uniform(0);
  private model: CityModel | undefined;
  private loading = false;
  private time = 0;
  private reveal = 0;

  constructor(y: number, goals: Goals, bloom: BloomTexture, dusk: Node<'float'>) {
    this.goals = goals;
    this.bloom = bloom;
    this.dusk = dusk;
    this.group.name = 'hall of the lily';
    this.group.position.y = y;
    const add = (
      geometry: BufferGeometry,
      material: MeshStandardNodeMaterial,
      to = this.near,
    ): Mesh => {
      const mesh = new Mesh(geometry, material);
      mesh.layers.set(NEAR_LAYER);
      to.add(mesh);
      return mesh;
    };
    const panes = add(walls(), clearGlass(0.045, 0.5), this.group);
    panes.renderOrder = 2;

    // The plate that carries the model
    add(
      new CylinderGeometry(TABLE.model + 0.03, TABLE.model + 0.03, 0.04, 96).translate(
        0,
        TABLE.top - 0.024,
        0,
      ),
      ceramic(0x2a2420),
    ).receiveShadow = true;

    const places = jarPlaces(goals.seeds.length);
    const jar = turned(
      [
        [0.001, 0.002],
        [0.052, 0.002],
        [0.062, 0.012],
        [0.064, 0.13],
        [0.058, 0.158],
        [0.043, 0.174],
        [0.043, 0.192],
        [0.047, 0.196],
      ],
      20,
    );
    const glass = clearGlass(0.1, 0.75);
    const lids = merged(
      new CylinderGeometry(0.041, 0.037, 0.034, 16).translate(0, 0.205, 0),
      new TorusGeometry(0.046, 0.004, 6, 18).rotateX(Math.PI / 2).translate(0, 0.166, 0),
    );
    const grain = new MeshStandardNodeMaterial({ roughness: 0.35 });
    const found = attribute<'float'>('found', 'float');
    grain.colorNode = mix(vec3(0.12, 0.1, 0.08), vec3(0.5, 0.26, 0.05), found) as never;
    grain.emissiveNode = vec3(1, 0.58, 0.16)
      .mul(found)
      .mul(positionLocal.y.mul(9).add(1.3)) as never;
    // A seed that lies on a little moss
    this.grains = new InstancedMesh(
      new SphereGeometry(0.03, 14, 12).scale(0.72, 1.25, 0.72).translate(0, 0.066, 0),
      grain,
      places.length,
    );
    this.full = new InstancedBufferAttribute(new Float32Array(places.length), 1);
    this.grains.geometry.setAttribute('found', this.full);
    const moss = new MeshStandardNodeMaterial({ color: 0x3f5a24, roughness: 0.95 });
    const cork = new MeshStandardNodeMaterial({ color: 0xa9793f, roughness: 0.8 });
    const jars = [
      new InstancedMesh(jar, glass, places.length),
      new InstancedMesh(lids, cork, places.length),
      new InstancedMesh(
        new SphereGeometry(0.054, 14, 6, 0, TAU, 0, Math.PI / 2)
          .scale(1, 0.62, 1)
          .translate(0, 0.006, 0),
        moss,
        places.length,
      ),
      this.grains,
    ];
    jars[0]!.renderOrder = 3;
    const matrix = new Matrix4();
    const turn = new Quaternion();
    places.forEach(({ x, y: high, z, angle }, i) => {
      turn.setFromAxisAngle(UP, -angle + i * 2.4);
      matrix.compose(new Vector3(x, high, z), turn, new Vector3(1.25, 1.25, 1.25));
      for (const mesh of jars) mesh.setMatrixAt(i, matrix);
    });
    for (const mesh of jars) {
      mesh.frustumCulled = false;
      mesh.layers.set(NEAR_LAYER);
      this.near.add(mesh);
    }
    this.lamp(add);
    this.group.add(this.near, this.mobile);
  }

  /** A lily that hangs from the ceiling, with small bells of light around it. */
  private lamp(
    add: (geometry: BufferGeometry, material: MeshStandardNodeMaterial, to?: Group) => Mesh,
  ): void {
    const top = CEILING - 0.05;
    const petal = (length: number, width: number, open: number, turnBy: number): BufferGeometry[] =>
      Array.from({ length: 6 }, (_, k) =>
        wing(
          length,
          (t) => width * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.13)) ** 0.8 + 0.01,
          () => 0,
          (t) => open * t ** 1.7 * length,
          0.035,
          18,
        )
          .rotateX(Math.PI)
          .rotateY(turnBy + (k / 6) * TAU),
      );
    const shade = new MeshStandardNodeMaterial({ roughness: 0.45, side: DoubleSide });
    shade.colorNode = vec3(0.9, 0.86, 0.78) as never;
    // Light shines through the petals, most of all close to the bulb.
    const down = positionLocal.y.negate().div(1.9).clamp(0, 1);
    shade.emissiveNode = mix(vec3(1, 0.62, 0.3), vec3(1, 0.42, 0.26), down)
      .mul(down.oneMinus().mul(0.75).add(0.16))
      .mul(this.warm) as never;
    const flower = new Group();
    flower.position.y = top - 0.55;
    add(merged(...petal(1.9, 0.86, 0.62, 0), ...petal(1.55, 0.74, 0.34, TAU / 12)), shade, flower);
    const bulb = new MeshStandardNodeMaterial({ color: 0x20160c });
    bulb.emissiveNode = vec3(1, 0.7, 0.38).mul(this.warm).mul(3.6) as never;
    add(
      merged(
        new SphereGeometry(0.17, 24, 16).scale(1, 1.5, 1).translate(0, -0.55, 0),
        ...Array.from({ length: 6 }, (_, k) =>
          new SphereGeometry(0.04, 10, 8).translate(
            Math.cos((k / 6) * TAU) * 0.2,
            -1.12 - (k % 2) * 0.1,
            Math.sin((k / 6) * TAU) * 0.2,
          ),
        ),
      ),
      bulb,
      flower,
    );
    add(
      merged(
        new CylinderGeometry(0.035, 0.035, 0.6, 10).translate(0, 0.25, 0),
        turned(
          [
            [0.001, 0.06],
            [0.2, 0.02],
            [0.24, -0.06],
            [0.16, -0.12],
            [0.001, -0.13],
          ],
          28,
        ),
        turned(
          [
            [0.001, 0.52],
            [0.42, 0.5],
            [0.46, 0.55],
            [0.001, 0.58],
          ],
          36,
        ),
        ...Array.from({ length: 6 }, (_, k) =>
          new CylinderGeometry(0.006, 0.006, 0.9, 5).translate(
            Math.cos((k / 6) * TAU) * 0.2,
            -0.65,
            Math.sin((k / 6) * TAU) * 0.2,
          ),
        ),
      ),
      metal(),
      flower,
    );
    this.near.add(flower);

    // Bells on threads of different lengths turn slowly around the flower.
    const bell = turned(
      [
        [0.001, 0.055],
        [0.03, 0.05],
        [0.052, 0.015],
        [0.06, -0.03],
        [0.082, -0.06],
        [0.078, -0.062],
        [0.052, -0.03],
        [0.001, 0.02],
      ],
      18,
    );
    const cups: BufferGeometry[] = [];
    const lights: BufferGeometry[] = [];
    const threads: BufferGeometry[] = [];
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4;
      const r = 1.35 + (k % 4) * 0.27;
      const drop = 1.1 + ((k * 7) % 5) * 0.34;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      cups.push(bell.clone().translate(x, top - drop, z));
      lights.push(new SphereGeometry(0.024, 10, 8).translate(x, top - drop - 0.045, z));
      threads.push(new CylinderGeometry(0.0035, 0.0035, drop, 4).translate(x, top - drop / 2, z));
    }
    add(merged(...cups), ceramic(0xf6e7d2), this.mobile);
    add(merged(...lights), glowing(0xffc074, 3.2), this.mobile);
    add(merged(...threads), metal(), this.mobile);
    this.near.add(this.mobile);
    add(
      new TorusGeometry(TABLE.model + 0.012, 0.007, 6, 120)
        .rotateX(Math.PI / 2)
        .translate(0, TABLE.top + 0.004, 0),
      metal(),
    );
  }

  update(
    delta: number,
    eye: { x: number; z: number },
    reveal: number,
    power: number,
    state: ModelState,
  ): void {
    const away = Math.hypot(eye.x, eye.z);
    if (away < BUILD && !this.loading) {
      this.loading = true;
      void loadModel().then((data) => {
        this.model = new CityModel(data, this.goals, this.bloom, this.dusk);
        this.model.group.position.y = TABLE.top;
        this.near.add(this.model.group);
      });
    }
    this.group.visible = away < SEEN;
    this.near.visible = away < CLOSE;
    if (!this.near.visible) return;
    this.time += delta;
    this.mobile.rotation.y = this.time * 0.05;
    this.warm.value = power;
    this.reveal += (reveal - this.reveal) * (1 - Math.exp(-3 * delta));
    let changed = false;
    // Every seed gets the next free jar, in the order of the shelf.
    for (let i = 0; i < this.full.count; i++) {
      const wanted = i < state.seeds.size ? 1 : 0;
      if (this.full.getX(i) === wanted) continue;
      this.full.setX(i, wanted);
      changed = true;
    }
    if (changed) this.full.needsUpdate = true;
    if (!this.model) return;
    this.model.group.visible = away < MODEL;
    if (!this.model.group.visible) return;
    this.model.reveal.value = this.reveal < 0.005 ? 0 : this.reveal;
    this.model.update(delta, state);
  }
}
