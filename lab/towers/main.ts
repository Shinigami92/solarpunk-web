import {
  AgXToneMapping,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Mesh,
  MeshBasicNodeMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  Vector3,
  WebGPURenderer,
} from 'three/webgpu';
import {
  exp,
  float,
  fog,
  mix,
  mx_fractal_noise_float,
  positionLocal,
  positionView,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import { createMaterialLibrary } from '../../src/rendering/materials/index.ts';
import { lotHeight } from '../../src/world/greybox.ts';
import type { Lot } from '../../src/world/plan/buildings.ts';
import { createPlan } from '../../src/world/plan/plan.ts';
import { SurfaceBuilder } from '../../src/world/surface.ts';
import { describeTower, FAMILIES, familyOf } from '../../src/world/towers/design.ts';
import { buildLandmark } from '../../src/world/towers/landmark.ts';
import { buildSkybridge, planSkybridges } from '../../src/world/towers/skybridge.ts';
import { buildTower } from '../../src/world/towers/tower.ts';

type Lod = 0 | 1 | 2 | 3;
interface View {
  from: [number, number, number];
  to: [number, number, number];
  fov?: number;
  /** Half the width of the area with shadows. */
  reach?: number;
  scene?: 'city' | 'line';
}

declare global {
  interface Window {
    towerLab?: {
      show: (view: View) => Promise<Record<string, number>>;
      view: (name: string) => Promise<Record<string, number>>;
      views: () => string[];
      force: (lod: Lod | null) => void;
      lots: Lot[];
      ground: (x: number, z: number) => number;
    };
  }
}

const query = new URLSearchParams(location.search);
const renderer = new WebGPURenderer({ antialias: true, reversedDepthBuffer: true });
await renderer.init();
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.toneMapping = AgXToneMapping;
// The game grades its picture after AgX. This comes close to it.
renderer.domElement.style.filter = 'contrast(1.2) saturate(1.18)';
document.body.append(renderer.domElement);

const dusk = uniform(Number(query.get('dusk') ?? 0));
const library = await createMaterialLibrary(renderer, { size: 1024, anisotropy: 8 });
const material = library.createSurfaceMaterial({ awake: uniform(1), dusk });

const sun = new Vector3(-0.66, 0.36, 0.5).normalize();
const scene = new Scene();
const camera = new PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 9000);
const key = new DirectionalLight(new Color('#ffd2a0'), 6 * (1 - dusk.value * 0.97));
key.castShadow = true;
key.shadow.mapSize.set(4096, 4096);
key.shadow.normalBias = 0.2;
key.shadow.radius = 2;
scene.add(key, key.target);

const skyMaterial = new MeshBasicNodeMaterial({ side: BackSide, fog: false, depthWrite: false });
{
  const way = positionLocal.normalize();
  const high = smoothstep(-0.02, 0.75, way.y);
  const day = mix(vec3(1.0, 0.78, 0.55), vec3(0.17, 0.38, 0.8), high.pow(0.5));
  const night = mix(vec3(0.42, 0.2, 0.13), vec3(0.025, 0.045, 0.11), high.pow(0.4));
  const clouds = smoothstep(
    0.02,
    0.5,
    mx_fractal_noise_float(
      vec3(way.x.div(way.y.abs().add(0.25)), way.z.div(way.y.abs().add(0.25)), 1.7).mul(1.6),
      4,
    ),
  );
  const color = mix(
    mix(day, vec3(1.35, 1.1, 0.9), clouds.mul(0.5)),
    mix(night, vec3(0.34, 0.19, 0.17), clouds.mul(0.35)),
    dusk,
  );
  const glow = way.dot(vec3(sun)).max(0).pow(18).mul(dusk.oneMinus()).mul(1.5);
  const ground = mix(vec3(0.3, 0.25, 0.18), vec3(0.03, 0.028, 0.03), dusk);
  skyMaterial.colorNode = mix(
    ground,
    color.add(vec3(1, 0.7, 0.4).mul(glow)),
    smoothstep(-0.03, 0.01, way.y),
  );
}
scene.add(new Mesh(new SphereGeometry(7000, 48, 32), skyMaterial));
{
  const only = new Scene();
  only.add(new Mesh(new SphereGeometry(50, 48, 32), skyMaterial));
  scene.environment = new PMREMGenerator(renderer).fromScene(only, 0, 0.1, 100).texture;
  scene.environmentIntensity = 0.85;
}
const haze = mix(vec3(0.78, 0.66, 0.56), vec3(0.16, 0.1, 0.1), dusk);
scene.fogNode = fog(
  haze,
  float(1)
    .sub(exp(positionView.z.div(3400)))
    .clamp(0, 0.7),
);

function toMesh(builder: SurfaceBuilder): Mesh {
  const data = builder.build();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(data.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(data.normal, 3));
  geometry.setAttribute('uv', new BufferAttribute(data.uv, 2));
  geometry.setAttribute('color', new BufferAttribute(data.color, 3));
  geometry.setAttribute('surface', new BufferAttribute(data.surface, 4));
  geometry.setIndex(new BufferAttribute(data.index, 1));
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

interface Item {
  x: number;
  z: number;
  size: number;
  build: (out: SurfaceBuilder, lod: Lod) => void;
  meshes: Partial<Record<Lod, Mesh>>;
  shown?: Mesh;
}

const plan = createPlan();
const ground = (x: number, z: number): number => plan.height.sample(x, z);
const towers = plan.lots.filter(({ roof }) => roof === 'tower');
const city: Item[] = towers.map((lot) => ({
  x: lot.x,
  z: lot.z,
  size: 1,
  build: (out, lod) => buildTower(out, lot, lod, ground),
  meshes: {},
}));
city.push({
  x: 0,
  z: 0,
  size: 2,
  build: (out, lod) => buildLandmark(out, lod, ground(0, 0)),
  meshes: {},
});
for (const bridge of planSkybridges(plan.lots))
  city.push({
    x: (bridge.from.x + bridge.to.x) / 2,
    z: (bridge.from.z + bridge.to.z) / 2,
    size: 0.8,
    build: (out, lod) => buildSkybridge(out, bridge, lod),
    meshes: {},
  });

// All families side by side, twice: slender and wide.
const line: Item[] = [];
FAMILIES.forEach((family, i) => {
  [0, 1].forEach((row) => {
    const wide = row === 1;
    const lot: Lot = {
      x: 4000 + i * (wide ? 62 : 52),
      z: wide ? 130 : 0,
      y: 0,
      facing: -Math.PI / 2 + 0.25,
      width: wide ? 32 : 23,
      depth: wide ? 29 : 21.4,
      floors: wide ? 30 : 50 + (i % 3) * 5,
      district: 'centre',
      roof: 'tower',
      seed: 1234 + i * 77 + row * 5,
    };
    line.push({
      x: lot.x,
      z: lot.z,
      size: 1,
      build: (out, lod) => buildTower(out, lot, lod, () => 0, family),
      meshes: {},
    });
  });
});

// Terrain, water and plain boxes for everything else
{
  const builder = new SurfaceBuilder();
  const cells = 300;
  const size = 8;
  const at = (i: number): number => (i - cells / 2) * size;
  for (let iz = 0; iz <= cells; iz++)
    for (let ix = 0; ix <= cells; ix++) {
      const x = at(ix);
      const z = at(iz);
      const y = ground(x, z);
      const paved = plan.streetEdge.sample(x, z) < 0.5;
      builder.use(paved ? 'paving' : 'grass');
      const nx = ground(x - 4, z) - ground(x + 4, z);
      const nz = ground(x, z - 4) - ground(x, z + 4);
      const l = Math.hypot(nx, 8, nz);
      builder.vertex(x, y, z, nx / l, 8 / l, nz / l, x, z, 1);
    }
  for (let iz = 0; iz < cells; iz++)
    for (let ix = 0; ix < cells; ix++) {
      const a = iz * (cells + 1) + ix;
      builder.triangle(a, a + cells + 1, a + 1);
      builder.triangle(a + 1, a + cells + 1, a + cells + 2);
    }
  for (const lot of plan.lots) {
    if (lot.floors === 0 || lot.roof === 'tower') continue;
    const c = Math.cos(lot.facing);
    const s = Math.sin(lot.facing);
    const p = (a: number, y: number, b: number): [number, number, number] => [
      lot.x + (a * c * lot.depth) / 2 - (b * s * lot.width) / 2,
      y,
      lot.z + (a * s * lot.depth) / 2 + (b * c * lot.width) / 2,
    ];
    const top = lot.y + lotHeight(lot.floors);
    const y0 = lot.y - 6;
    builder.use('plaster', { color: [1, 0.86, 0.68], occlusion: 1 });
    builder.quad(p(1, y0, 1), p(1, y0, -1), p(1, top, -1), p(1, top, 1));
    builder.quad(p(-1, y0, -1), p(-1, y0, 1), p(-1, top, 1), p(-1, top, -1));
    builder.quad(p(1, y0, -1), p(-1, y0, -1), p(-1, top, -1), p(1, top, -1));
    builder.quad(p(-1, y0, 1), p(1, y0, 1), p(1, top, 1), p(-1, top, 1));
    builder.use('planter', { color: [1, 1, 1] });
    builder.quad(p(1, top, 1), p(1, top, -1), p(-1, top, -1), p(-1, top, 1));
  }
  scene.add(toMesh(builder));
  const floor = new SurfaceBuilder();
  floor.use('paving', { color: [0.9, 0.9, 0.85] });
  floor.quad([3400, 0, 700], [5200, 0, 700], [5200, 0, -700], [3400, 0, -700]);
  scene.add(toMesh(floor));
  const water = new Mesh(
    new BufferGeometry(),
    new MeshBasicNodeMaterial({ color: new Color('#5d8f92') }),
  );
  water.geometry.setAttribute(
    'position',
    new BufferAttribute(
      new Float32Array([-2500, 0, 2500, 2500, 0, 2500, 2500, 0, -2500, -2500, 0, -2500]),
      3,
    ),
  );
  water.geometry.setIndex([0, 1, 2, 0, 2, 3]);
  water.geometry.computeVertexNormals();
  scene.add(water);
}

let forced: Lod | null = null;
const target = new Vector3();

async function show(view: View): Promise<Record<string, number>> {
  camera.position.set(...view.from);
  camera.fov = view.fov ?? 60;
  camera.updateProjectionMatrix();
  target.set(...view.to);
  camera.lookAt(target);
  const reach = view.reach ?? 160;
  const forward = target.clone().sub(camera.position).setY(0).normalize();
  key.target.position
    .copy(camera.position)
    .setY(0)
    .addScaledVector(forward, reach * 0.75);
  key.position.copy(key.target.position).addScaledVector(sun, 1500);
  const cam = key.shadow.camera;
  cam.left = cam.bottom = -reach;
  cam.right = cam.top = reach;
  cam.near = 100;
  cam.far = 3200;
  cam.updateProjectionMatrix();
  let triangles = 0;
  for (const item of [...city, ...line]) {
    const distance = Math.hypot(item.x - camera.position.x, item.z - camera.position.z) / item.size;
    const lod: Lod = forced ?? (distance < 170 ? 0 : distance < 380 ? 1 : distance < 900 ? 2 : 3);
    const inLine = line.includes(item);
    const visible = inLine === ((view.scene ?? 'city') === 'line');
    if (item.shown) item.shown.visible = false;
    if (!visible) continue;
    let mesh = item.meshes[lod];
    if (!mesh) {
      const builder = new SurfaceBuilder();
      item.build(builder, lod);
      mesh = toMesh(builder);
      scene.add(mesh);
      item.meshes[lod] = mesh;
    }
    mesh.visible = true;
    item.shown = mesh;
    triangles += mesh.geometry.index!.count / 3;
  }
  for (let i = 0; i < 3; i++) {
    renderer.render(scene, camera);
    await new Promise((done) => requestAnimationFrame(done));
  }
  return { triangles };
}

/** The tower that fits best for a close look. */
const near = (x: number, z: number): Lot =>
  towers.toSorted((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]!;
const streetView = (x: number, z: number, out: number, side: number, up: number): View => {
  const lot = near(x, z);
  const fx = Math.cos(lot.facing);
  const fz = Math.sin(lot.facing);
  const px = lot.x + fx * (lot.depth / 2 + out) - fz * side;
  const pz = lot.z + fz * (lot.depth / 2 + out) + fx * side;
  return {
    from: [px, ground(px, pz) + 1.7, pz],
    to: [lot.x, lot.y + up, lot.z],
    fov: 75,
    reach: 110,
  };
};
const bridges = planSkybridges(plan.lots);
const views: Record<string, () => View> = {
  skyline: () => ({ from: [-900, 120, 760], to: [40, 105, 0], fov: 40, reach: 620 }),
  east: () => ({ from: [1150, 90, -420], to: [120, 100, 40], fov: 40, reach: 620 }),
  near: () => ({ from: [-420, 95, 330], to: [0, 125, 0], fov: 55, reach: 400 }),
  line: () => ({ from: [4160, 95, -270], to: [4160, 92, 0], fov: 62, reach: 330, scene: 'line' }),
  wide: () => ({ from: [4190, 60, 330], to: [4190, 58, 130], fov: 72, reach: 330, scene: 'line' }),
  street: () => streetView(-90, 20, 16, 17, 26),
  walk: () => streetView(70, -98, 11, -12, 7),
  door: () => streetView(-62, -109, 10, 3, 5),
  terrace: () => {
    // On a terrace beside the start of a bridge, about as high as an eye
    const { from, to } = bridges.find(({ from: { lot } }) => familyOf(plan.lots[lot]!) === 'pods')!;
    const l = Math.hypot(to.x - from.x, to.z - from.z);
    const ux = (to.x - from.x) / l;
    const uz = (to.z - from.z) / l;
    return {
      from: [from.x - ux * 2.5 - uz * 6.5, from.y + 1.7, from.z - uz * 2.5 + ux * 6.5],
      to: [from.x + ux * 9 + uz * 9, from.y + 1.4, from.z + uz * 9 - ux * 9],
      fov: 75,
      reach: 170,
    };
  },
  garden: () => {
    // Along the edge of a sky garden of the same tower
    const lot =
      plan.lots[bridges.find(({ from }) => familyOf(plan.lots[from.lot]!) === 'exo')!.from.lot]!;
    const { y, outline } = describeTower(lot).terraces[1]!;
    const at = (x: number, up: number, z: number): [number, number, number] => [
      lot.x + x * Math.cos(lot.facing) - z * Math.sin(lot.facing),
      lot.y + y + up,
      lot.z + x * Math.sin(lot.facing) + z * Math.cos(lot.facing),
    ];
    return {
      from: at(outline.x + outline.hx + 13, 4.5, outline.z - outline.hz - 9),
      to: at(outline.x, 2.5, outline.z),
      fov: 62,
      reach: 170,
    };
  },
  walkway: () => {
    const { from, to } = bridges[0]!;
    const at = (t: number, up: number): [number, number, number] => [
      from.x + (to.x - from.x) * t,
      from.y + up,
      from.z + (to.z - from.z) * t,
    ];
    return { from: at(0.35, 2.7), to: at(1, 4), fov: 80, reach: 170 };
  },
  bridge: () => {
    const { from, to } = bridges[7]!;
    const mx = (from.x + to.x) / 2;
    const mz = (from.z + to.z) / 2;
    const l = Math.hypot(to.x - from.x, to.z - from.z);
    return {
      from: [mx - ((to.z - from.z) / l) * 34, from.y + 7, mz + ((to.x - from.x) / l) * 34],
      to: [mx, from.y, mz],
      fov: 65,
      reach: 170,
    };
  },
  landmark: () => ({ from: [-52, ground(-52, 24) + 2, 24], to: [0, 110, 0], fov: 85, reach: 200 }),
  ring: () => ({ from: [-46, 92, 44], to: [0, 78, 0], fov: 65, reach: 170 }),
  far: () => ({ from: [-1000, 60, 1050], to: [0, 130, 0], fov: 26, reach: 620 }),
  above: () => ({
    from: [4085, 262, -78],
    to: [4150, 185, 10],
    fov: 70,
    reach: 260,
    scene: 'line',
  }),
  above2: () => ({
    from: [4330, 250, -85],
    to: [4250, 185, 10],
    fov: 70,
    reach: 260,
    scene: 'line',
  }),
  helix: () => family(0),
  wave: () => family(1),
  exo: () => family(2),
  blades: () => family(3),
  pods: () => family(4),
  lily: () => family(5),
  sail: () => family(6),
};
const family = (i: number): View => ({
  from: [4000 + i * 52 - 38, 122, -50],
  to: [4000 + i * 52, 104, 0],
  fov: 75,
  reach: 220,
  scene: 'line',
});

window.towerLab = {
  show,
  view: (name) => show(views[name]!()),
  views: () => Object.keys(views),
  force: (lod) => {
    forced = lod;
  },
  lots: towers,
  ground,
};
await show({ from: [900, 160, 900], to: [0, 120, 0] });
