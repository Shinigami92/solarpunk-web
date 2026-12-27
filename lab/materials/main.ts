/**
 * Shows every surface as a wall, a column and a slab, plus a street corner and a tower.
 *
 * ?view=limestone&d=3&wear=0.5&awake=1&dusk=0&tint=e8cfae
 */
import {
  AgXToneMapping,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  GPUTimer,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  Vector3,
  WebGPURenderer,
  type Node,
} from 'three/webgpu';
import {
  float,
  mix,
  mx_fractal_noise_float,
  positionLocal,
  positionWorld,
  smoothstep,
  transformNormalToView,
  uniform,
  vec3,
} from 'three/tsl';
import { createMaterialLibrary, type MaterialSample } from '../../src/rendering/materials/index.ts';
import {
  SURFACES,
  surfaceId,
  SurfaceBuilder,
  type SurfaceName,
  type Vec3,
} from '../../src/world/surface.ts';

const query = new URLSearchParams(location.search);
const number = (name: string, fallback: number): number => Number(query.get(name) ?? fallback);
const size = number('size', 1024) as 512 | 1024;

const renderer = new WebGPURenderer({
  antialias: query.get('msaa') !== '0',
  reversedDepthBuffer: true,
});
await renderer.init();
renderer.toneMapping = AgXToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
// The game grades its picture after AgX. This comes close to it.
renderer.domElement.style.filter = 'contrast(1.18) saturate(1.14)';
document.body.append(renderer.domElement);

const library = await createMaterialLibrary(renderer, { size, anisotropy: 8 });
const awake = uniform(number('awake', 1));
const dusk = uniform(number('dusk', 0));
const material = library.createSurfaceMaterial({ awake, dusk });

const scene = new Scene();
const sun = new DirectionalLight(0xffe0bd, 5);
const sunDirection = new Vector3(0.62, 0.52, 0.59).normalize();
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 260 });
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// A plain sky with clouds, warm at the horizon. It lights the scene and is reflected.
const skyMaterial = new MeshBasicNodeMaterial({ side: BackSide, fog: false, depthWrite: false });
{
  const way = positionLocal.normalize();
  const high = smoothstep(-0.02, 0.75, way.y);
  const day = mix(vec3(1.05, 0.88, 0.68), vec3(0.2, 0.42, 0.85), high.pow(0.55));
  const night = mix(vec3(0.42, 0.2, 0.13), vec3(0.025, 0.045, 0.11), high.pow(0.4));
  const clouds = smoothstep(
    0.02,
    0.5,
    mx_fractal_noise_float(
      vec3(way.x.div(way.y.abs().add(0.25)), way.z.div(way.y.abs().add(0.25)), 1.7).mul(1.6),
      4,
    ),
  );
  const sky = mix(
    mix(day, vec3(1.35, 1.2, 1.05), clouds.mul(0.65)),
    mix(night, vec3(0.34, 0.19, 0.17), clouds.mul(0.35)),
    dusk,
  );
  const glow = way.dot(vec3(sunDirection)).max(0).pow(24).mul(dusk.oneMinus()).mul(1.6);
  const ground = mix(vec3(0.3, 0.25, 0.18), vec3(0.03, 0.028, 0.03), dusk);
  skyMaterial.colorNode = mix(
    ground,
    sky.add(vec3(1, 0.75, 0.45).mul(glow)),
    smoothstep(-0.03, 0.01, way.y),
  );
}
const sky = new Mesh(new SphereGeometry(4000, 48, 32), skyMaterial);
scene.add(sky);
const skyOnly = new Scene();
skyOnly.add(new Mesh(new SphereGeometry(50, 48, 32), skyMaterial));
const generator = new PMREMGenerator(renderer);

const camera = new PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 9000);

function light(): void {
  scene.environment = generator.fromScene(skyOnly, 0, 0.1, 100).texture;
  scene.environmentIntensity = 0.9;
  sun.intensity = 6 * (1 - dusk.value * 0.97);
}

/** Colours that buildings would really use. */
const TINTS: Partial<Record<SurfaceName, Vec3>> = {
  plaster: [0.86, 0.62, 0.42],
  fabric: [0.78, 0.36, 0.2],
  lightline: [0.55, 0.95, 0.85],
};
let spread = number('wear', 0.5);

function addMesh(builder: SurfaceBuilder): Mesh {
  const data = builder.build();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(data.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(data.normal, 3));
  geometry.setAttribute('uv', new BufferAttribute(data.uv, 2));
  geometry.setAttribute('color', new BufferAttribute(data.color, 3));
  geometry.setAttribute('surface', new BufferAttribute(data.surface, 4));
  geometry.setIndex(new BufferAttribute(data.index, 1));
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  scene.add(mesh);
  return mesh;
}

function wall(b: SurfaceBuilder, x: number, y: number, z: number, w: number, h: number): void {
  b.quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z]);
}
function side(
  b: SurfaceBuilder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  sign: 1 | -1,
): void {
  if (sign > 0) b.quad([x, y, z], [x, y, z - w], [x, y + h, z - w], [x, y + h, z]);
  else b.quad([x, y, z - w], [x, y, z], [x, y + h, z], [x, y + h, z - w]);
}
function floorAt(b: SurfaceBuilder, x: number, y: number, z: number, w: number, d: number): void {
  b.quad([x, y, z], [x + w, y, z], [x + w, y, z - d], [x, y, z - d]);
}
function box(
  b: SurfaceBuilder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
): void {
  wall(b, x, y, z + d, w, h);
  side(b, x + w, y, z + d, d, h, 1);
  side(b, x, y, z + d, d, h, -1);
  floorAt(b, x, y + h, z + d, w, d);
  b.quad([x, y, z], [x + w, y, z], [x + w, y, z + d], [x, y, z + d]);
}
function tube(
  b: SurfaceBuilder,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  bulge = 0,
): void {
  const n = 40;
  const rows = 12;
  const start = b.vertices;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const t = j / rows;
      const radius = r + Math.sin(t * Math.PI) * bulge;
      const slope = (-Math.cos(t * Math.PI) * Math.PI * bulge) / h;
      const l = Math.hypot(1, slope);
      b.vertex(
        x + Math.sin(a) * radius,
        y + t * h,
        z + Math.cos(a) * radius,
        Math.sin(a) / l,
        slope / l,
        Math.cos(a) / l,
        a * r,
        t * h,
      );
    }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) {
      const a = start + j * (n + 1) + i;
      b.triangle(a, a + 1, a + n + 2);
      b.triangle(a, a + n + 2, a + n + 1);
    }
}

const built: Mesh[] = [];
const spots = new Map<string, { look: Vector3; from: Vector3 }>();
function build(): void {
  for (const mesh of built.splice(0)) {
    scene.remove(mesh);
    mesh.geometry.dispose();
  }
  for (const [i, name] of SURFACES.entries()) {
    const b = new SurfaceBuilder();
    const x = i * 60;
    b.use(name, {
      color: TINTS[name] ?? [1, 1, 1],
      wear: spread,
      occlusion: 1,
      seed: (i * 0.618 + 0.13) % 1,
    });
    // A wall with darker corners below a ledge and above the ground, as the builders bake it.
    const w = 20;
    const rows: [number, number, number, number][] = [
      [0, 0.5, 0.55, 0.95],
      [0.5, 3.6, 0.95, 1],
      [3.6, 4.6, 1, 0.45],
    ];
    if (name === 'window') {
      for (let k = 0; k < 7; k++) {
        b.brush.seed = (k * 0.377 + 0.21) % 1;
        wall(b, x - 5 + k * 1.7, 1, 0, 1.3, 1.9);
        wall(b, x - 5 + k * 1.7, 4, 0, 1.3, 1.9);
      }
      b.use('limestone', { wear: spread });
      wall(b, x - 10, 0, -0.12, 20, 7);
      for (let k = 0; k < 8; k++) box(b, x - 5.4 + k * 1.7, 0.8, -0.1, 0.4, 2.3, 0.16);
    } else {
      for (const [y0, y1, o0, o1] of rows) {
        const at = b.vertices;
        for (const [px, py, o] of [
          [0, y0, o0],
          [w, y0, o0],
          [w, y1, o1],
          [0, y1, o1],
        ] as const)
          b.vertex(x - w / 2 + px, py, 0, 0, 0, 1, px, py, o);
        b.triangle(at, at + 1, at + 2);
        b.triangle(at, at + 2, at + 3);
      }
    }
    b.use(name, { color: TINTS[name] ?? [1, 1, 1], wear: spread, occlusion: 1 });
    tube(b, x + 2.6, 0.1, 1.3, 0.55, 2.6, 0.12);
    box(b, x - 2.2, 0, 0.5, 0.9, 0.55, 0.9);
    b.use('ceramic', { color: [1, 1, 1], wear: 0.2 });
    box(b, x - 10.3, 4.6, 0, 20.6, 0.3, 0.6);
    b.use(
      ['cobble', 'gravel', 'grass', 'earth', 'paving', 'planter', 'rock'].includes(name)
        ? name
        : 'paving',
      { wear: spread },
    );
    floorAt(b, x - 20, 0, 24, 40, 24.2);
    built.push(addMesh(b));
    spots.set(name, { look: new Vector3(x, 1.6, 0), from: new Vector3(x - 0.6, 1.75, 1) });
    spots.set(`${name}-floor`, {
      look: new Vector3(x + 0.5, 0, 3.2),
      from: new Vector3(x - 0.2, 1.5, 5),
    });
  }
  built.push(...corner(-200));
  built.push(...towers());
}

/** A street corner with shops, awnings, a planter roof and a paved square. */
function corner(x: number): Mesh[] {
  const b = new SurfaceBuilder();
  const white: Vec3 = [1, 1, 1];
  const base = { wear: spread, occlusion: 1, seed: 0.3, color: white };
  b.use('cobble', { ...base, color: white });
  floorAt(b, x - 25, 0, 30, 50, 24);
  b.use('paving', base);
  floorAt(b, x - 25, 0.12, 6, 50, 6);
  b.use('limestone', base);
  wall(b, x - 25, 0, 6, 50, 0.12);
  // House with a stone ground floor and plaster above.
  for (let k = 0; k < 6; k++) {
    const at = x - 12 + k * 3.4;
    b.use('limestone', base);
    box(b, at, 0.12, -0.4, 0.8, 3.4, 0.55);
    wall(b, at + 0.8, 0.12, 0, 2.6, 0.7);
    wall(b, at + 0.8, 2.9, 0, 2.6, 0.62);
    b.use('window', { ...base, seed: (k * 0.41 + 0.07) % 1 });
    wall(b, at + 0.9, 0.82, -0.12, 2.4, 2.1);
    b.use('timber', base);
    for (const w of [0.8, 2.05, 3.3]) box(b, at + w - 0.02, 0.82, -0.14, 0.09, 2.1, 0.12);
    b.use('beam', base);
    box(b, at + 0.8, 2.3, -0.14, 2.6, 0.07, 0.1);
    b.use('plaster', { ...base, color: [0.86, 0.6, 0.4] });
    wall(b, at, 3.8, 0, 0.95, 5.4);
    wall(b, at + 2.35, 3.8, 0, 1.05, 5.4);
    for (const y of [3.8, 6.4]) {
      wall(b, at + 0.95, y, 0, 1.4, 0.75);
      b.use('window', { ...base, seed: (k * 0.29 + y * 0.13) % 1 });
      wall(b, at + 0.95, y + 0.75, -0.16, 1.4, 1.85);
      b.use('limestone', base);
      box(b, at + 0.85, y + 0.66, -0.1, 1.6, 0.1, 0.22);
      b.use('timber', base);
      box(b, at + 1.61, y + 0.75, -0.18, 0.07, 1.85, 0.08);
      b.use('beam', base);
      box(b, at + 0.95, y + 1.95, -0.18, 1.4, 0.06, 0.08);
      b.use('timber', base);
      box(b, at + 0.93, y + 0.75, -0.18, 0.07, 1.85, 0.16);
      box(b, at + 2.3, y + 0.75, -0.18, 0.07, 1.85, 0.16);
      b.use('plaster', { ...base, color: [0.86, 0.6, 0.4] });
    }
    wall(b, at + 0.95, 9, 0, 1.4, 0.2);
  }
  b.use('limestone', { ...base, occlusion: 0.9 });
  box(b, x - 12.2, 3.5, -0.3, 20.8, 0.3, 0.6);
  b.use('copper', { ...base, wear: 0.75 });
  box(b, x - 12.3, 9.2, -0.4, 21, 0.28, 0.95);
  b.use('rooftile', base);
  b.quad([x - 12.3, 9.48, 0.5], [x + 8.7, 9.48, 0.5], [x + 8.7, 13, -4.5], [x - 12.3, 13, -4.5]);
  b.use('fabric', { ...base, color: [0.75, 0.34, 0.18], seed: 0.4 });
  b.quad([x - 7.9, 2.75, 1.9], [x - 1.8, 2.75, 1.9], [x - 1.8, 3.45, 0.1], [x - 7.9, 3.45, 0.1]);
  b.use('fabric', { ...base, color: [0.3, 0.42, 0.28], seed: 0.4 });
  b.quad([x + 2.2, 2.75, 1.9], [x + 5.2, 2.75, 1.9], [x + 5.2, 3.45, 0.1], [x + 2.2, 3.45, 0.1]);
  // A curved corner tower in brick with a solar collar.
  b.use('brick', base);
  tube(b, x + 11.5, 0.12, -0.6, 2.6, 8);
  b.use('terracotta', base);
  tube(b, x + 11.5, 8.12, -0.6, 2.75, 0.8);
  b.use('solar', base);
  tube(b, x + 11.5, 8.92, -0.6, 2.7, 1.6, 0.2);
  b.use('mosaic', base);
  tube(b, x + 11.5, 3.2, -0.6, 2.66, 0.6);
  b.use('ceramic', base);
  tube(b, x + 17.5, 0.12, -1.5, 2.4, 14, 0.5);
  b.use('lightline', { ...base, color: [0.6, 0.95, 0.85] });
  tube(b, x + 17.5, 4, -1.5, 2.72, 0.06);
  // Bench, planter and lamp in front.
  b.use('beam', base);
  box(b, x - 3, 0.52, 3.2, 2.2, 0.08, 0.5);
  b.use('iron', base);
  box(b, x - 2.8, 0.12, 3.3, 0.08, 0.4, 0.3);
  box(b, x - 1.2, 0.12, 3.3, 0.08, 0.4, 0.3);
  b.use('limestone', base);
  box(b, x + 1, 0.12, 3, 3.2, 0.6, 1.4);
  b.use('planter', base);
  floorAt(b, x + 1.12, 0.74, 4.28, 2.96, 1.16);
  b.use('iron', base);
  tube(b, x + 6, 0.12, 3.6, 0.05, 3.2);
  b.use('emissive', { ...base, seed: 0.8 });
  tube(b, x + 6, 3.32, 3.6, 0.11, 0.42, 0.08);
  b.use('brass', base);
  tube(b, x + 6, 3.72, 3.6, 0.14, 0.07);
  spots.set('roof', { look: new Vector3(x - 2, 10.6, -1), from: new Vector3(x - 5, 12.5, 3.5) });
  spots.set('corner', { look: new Vector3(x - 0.5, 2.9, 0), from: new Vector3(x - 6.5, 1.7, 11) });
  spots.set('corner-near', {
    look: new Vector3(x - 4.6, 1.9, 0),
    from: new Vector3(x - 3, 1.65, 3.2),
  });
  spots.set('corner-right', {
    look: new Vector3(x + 9.5, 3.4, 0),
    from: new Vector3(x + 5.5, 1.7, 8.5),
  });
  return [addMesh(b)];
}

/** Pearl, timber, clay, bronze and verdant, as in src/world/towers/design.ts. */
const FRONT_TINTS: readonly Vec3[] = [
  [1, 1, 0.98],
  [0.83, 0.45, 0.16],
  [0.9, 0.42, 0.2],
  [0.5, 0.31, 0.17],
  [1, 0.96, 0.86],
];

/** Towers of different width, to judge the glass facade near and far. */
function towers(): Mesh[] {
  const b = new SurfaceBuilder();
  const z = -600;
  const seeds = [0.13, 0.44, 0.71, 0.92, 0.27];
  for (const [k, seed] of seeds.entries()) {
    const x = -500 + k * 62;
    const h = [150, 245, 190, 220, 120][k]!;
    const w = [30, 36, 28, 32, 40][k]!;
    // The wear of a glass front is the mark of its finish.
    b.use('curtain', { color: FRONT_TINTS[k]!, wear: (k + 1) / 10, seed, occlusion: 1 });
    if (k % 2 === 0) {
      wall(b, x, 0, z, w, h);
      side(b, x + w, 0, z, w, h, 1);
      side(b, x, 0, z, w, h, -1);
    } else tube(b, x + w / 2, 0, z - w / 2, w / 2, h);
    b.use('ceramic', { wear: 0.3 });
    box(b, x - 1, h, z - w - 1, w + 2, 4, w + 2);
    if (k % 2 === 0) {
      box(b, x - 0.8, 0, z - 0.8, 1.6, h, 1.8);
      box(b, x + w - 0.8, 0, z - 0.8, 1.6, h, 1.8);
      b.use('lightline', { color: [0.6, 0.95, 0.85] });
      box(b, x - 0.1, 0, z + 1, 0.2, h, 0.06);
    }
  }
  b.use('paving', { color: [1, 1, 1], wear: 0.3 });
  floorAt(b, -900, 0, 1600, 1600, 1480);
  floorAt(b, -900, 0, -500, 1200, 300);
  spots.set('tower-3', { look: new Vector3(-486, 5.6, z), from: new Vector3(-488, 5.2, z + 3) });
  spots.set('tower-12', { look: new Vector3(-484, 9, z), from: new Vector3(-490, 4.5, z + 12) });
  spots.set('tower-40', { look: new Vector3(-470, 34, z), from: new Vector3(-500, 2, z + 42) });
  spots.set('tower-150', { look: new Vector3(-400, 95, z), from: new Vector3(-440, 3, z + 190) });
  spots.set('tower-500', { look: new Vector3(-370, 110, z), from: new Vector3(-420, 30, z + 520) });
  spots.set('tower-1500', {
    look: new Vector3(-370, 110, z),
    from: new Vector3(-420, 60, z + 1500),
  });
  return [addMesh(b)];
}

/** The way the terrain uses the library: several layers mixed in another material. */
function terrain(): void {
  const ground = new MeshStandardNodeMaterial();
  const place = positionWorld.xz;
  const parts = (['grass', 'earth', 'gravel', 'rock'] as const).map((name) =>
    library.sample(float(surfaceId(name)), place),
  );
  const steps = parts.map((_, i) =>
    i === 0 ? float(1) : smoothstep(i * 6 - 1, i * 6 + 1, positionWorld.x.sub(-320)),
  );
  const blend = <T extends 'vec3' | 'float'>(pick: (part: MaterialSample) => Node<T>): Node<T> =>
    parts
      .slice(1)
      .reduce(
        (sum, part, i) =>
          mix(
            sum as unknown as Node<'vec3'>,
            pick(part) as unknown as Node<'vec3'>,
            steps[i + 1]!,
          ) as unknown as Node<T>,
        pick(parts[0]!),
      );
  ground.colorNode = blend((part) => part.albedo);
  ground.roughnessNode = blend((part) => part.roughness);
  ground.aoNode = blend((part) => part.occlusion);
  const slope = blend((part) => part.normal);
  ground.normalNode = transformNormalToView(vec3(slope.x, slope.z, slope.y).normalize());
  const mesh = new Mesh(new PlaneGeometry(30, 30).rotateX(-Math.PI / 2), ground);
  mesh.position.set(-308, 0, 0);
  mesh.receiveShadow = true;
  scene.add(mesh);
  spots.set('terrain', { look: new Vector3(-309, 0, -1), from: new Vector3(-311, 5.5, 9) });
}

build();
terrain();
light();

const timer = new GPUTimer(renderer);
/** The same lights without any of the textures, to measure what the library costs. */
const simple = new MeshStandardNodeMaterial({ color: 0xc8b89a, roughness: 0.8 });
interface Lab {
  spots(): string[];
  set(values: { wear?: number; awake?: number; dusk?: number }): void;
  view(name: string, distance?: number): Promise<void>;
  measure(plain?: boolean): Promise<{ pass: number }>;
  shader(): Promise<string>;
  shift(metres: number): Promise<void>;
  info: { generation: number; megabytes: number };
}
declare global {
  interface Window {
    lab?: Lab;
  }
}

const frame = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      sky.position.copy(camera.position);
      renderer.render(scene, camera);
      resolve();
    });
  });

const lab: Lab = {
  spots: () => [...spots.keys()],
  set(values) {
    if (values.awake !== undefined) awake.value = values.awake;
    if (values.dusk !== undefined) {
      dusk.value = values.dusk;
      light();
    }
    if (values.wear !== undefined && values.wear !== spread) {
      spread = values.wear;
      build();
    }
  },
  async view(name, distance) {
    const { look, from } = spots.get(name)!;
    camera.position.copy(from);
    if (distance !== undefined && distance > 0) {
      const way = from.clone().sub(look).setY(0).normalize();
      const turn = distance < 10 ? 0.35 : 0.15;
      way.applyAxisAngle(new Vector3(0, 1, 0), turn);
      camera.position.copy(look).addScaledVector(way, distance);
      camera.position.y = distance < 1 ? 1.6 : distance > 10 ? 2.6 : 1.7;
    }
    camera.lookAt(look);
    camera.updateMatrixWorld();
    const target = name.startsWith('tower') ? camera.position : look;
    sun.target.position.copy(target);
    sun.position.copy(target).addScaledVector(sunDirection, 120);
    await frame();
    await frame();
  },
  async measure(plain = false) {
    const times: number[] = [];
    for (const mesh of built) mesh.material = plain ? simple : material;
    timer.begin();
    renderer.render(scene, camera);
    await timer.end();
    // Many frames in a row, because an idle GPU lowers its clock and looks slow.
    const burst = 24;
    for (let i = 0; i < 8; i++) {
      timer.begin();
      for (let k = 0; k < burst; k++) renderer.render(scene, camera);
      const result = await timer.end();
      if (result) times.push(result.delta / burst);
    }
    for (const mesh of built) mesh.material = material;
    times.sort((a, b) => a - b);
    return { pass: times[Math.floor(times.length / 2)] ?? -1 };
  },
  async shader() {
    const { fragmentShader } = await renderer.debug.getShaderAsync(scene, camera, built[0]!);
    return fragmentShader ?? '';
  },
  async shift(metres) {
    camera.translateX(metres);
    camera.updateMatrixWorld();
    await frame();
    await frame();
  },
  info: { generation: library.generationTime, megabytes: library.gpuBytes / 1048576 },
};
await lab.view(query.get('view') ?? 'corner', query.has('d') ? number('d', 3) : undefined);
window.lab = lab;
console.info(
  `materials: ${lab.info.generation.toFixed(0)} ms, ${lab.info.megabytes.toFixed(0)} MB`,
);
