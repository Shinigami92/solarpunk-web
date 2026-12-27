import { positionWorld, smoothstep, uniform } from 'three/tsl';
import {
  AgXToneMapping,
  Color,
  DirectionalLight,
  FogExp2,
  GPUTimer,
  HemisphereLight,
  Mesh,
  MeshStandardNodeMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
  WebGPURenderer,
  type Node,
} from 'three/webgpu';
import { buildPark } from './park.ts';
import { castPlantShadows, PlantField } from '../../src/rendering/plants/field.ts';
import { createPlantLibrary } from '../../src/rendering/plants/library.ts';
import { updateWind } from '../../src/rendering/wind.ts';
import { PLANT_KINDS, PLANT_SIZE, type PlantPlacement } from '../../src/world/vegetation/kinds.ts';

declare global {
  interface Window {
    plantLab?: {
      look(eye: number[], target: number[]): void;
      /** Draws only some parts, to measure them. `layers` are those of the grass. */
      show(plants: boolean, grass: boolean, layers?: readonly number[]): void;
      awake(value: number): void;
      stats(): unknown;
    };
  }
}

const query = new URLSearchParams(location.search);
const number = (name: string, fallback: number): number => Number(query.get(name) ?? fallback);
if (query.has('shot')) document.body.classList.add('shot');

const canvas = document.querySelector('canvas')!;
const renderer = new WebGPURenderer({ canvas, antialias: false, reversedDepthBuffer: true });
await renderer.init();
renderer.shadowMap.enabled = true;
renderer.toneMapping = AgXToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.setPixelRatio(1);

const scene = new Scene();
const haze = new Color(0xf0d9b4);
scene.background = new Color(0xb9cfdc);
scene.fog = new FogExp2(haze, 0.0007);
const camera = new PerspectiveCamera(number('fov', 60), 1, 0.08, 6000);
const sun = new DirectionalLight(0xffd3a0, 6.5);
sun.castShadow = !query.has('noshadow');
sun.shadow.mapSize.set(4096, 4096);
const reach = number('shadow', 70);
sun.shadow.camera.left = sun.shadow.camera.bottom = -reach;
sun.shadow.camera.right = sun.shadow.camera.top = reach;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 420;
sun.shadow.normalBias = 0.12;
sun.shadow.bias = 0.0004;
castPlantShadows(sun);
scene.add(sun, sun.target, new HemisphereLight(0xbdd7f2, 0x8a7a4e, 1.7));

const awakeValue = uniform(number('awake', 1));
/** With `wave=1` the value falls from left to right, to show the growth in one picture. */
const awake = query.has('wave')
  ? smoothstep(60, -60, positionWorld.x)
  : (awakeValue as unknown as Node<'float'>);

const library = await createPlantLibrary(renderer, { awake: awake as Node<'float'> });
const field = new PlantField(library, { detail: number('detail', 1) });
if (!query.has('noplants')) scene.add(field.group);

const eye = new Vector3(0, 2, 12);
const target = new Vector3(0, 3, 0);
const sunDirection = new Vector3(-0.72, 0.42, -0.32).normalize();

let park: ReturnType<typeof buildPark> | undefined;
if (query.get('scene') === 'park') {
  park = buildPark({ scene, renderer, field, awake: awake as Node<'float'>, eye, target });
} else {
  const ground = new Mesh(
    new PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2),
    new MeshStandardNodeMaterial({ color: 0x8d8a5a, roughness: 1 }),
  );
  ground.receiveShadow = true;
  scene.add(ground);
  const placements: PlantPlacement[] = [];
  let x = 0;
  const only = query.get('kind')?.split(',');
  const kinds = only ? PLANT_KINDS.filter((kind) => only.includes(kind)) : PLANT_KINDS;
  const xs: number[] = [];
  for (const kind of kinds) {
    const { radius } = PLANT_SIZE[kind];
    x += radius + 0.7;
    xs.push(x);
    x += radius + 0.7;
  }
  // `row=5` shows one kind several times, to see its shapes and colours side by side.
  const row = number('row', 0);
  for (let i = 0; i < row; i++) {
    const wall = ['ivy', 'bougainvillea', 'trailing'].includes(kinds[0]!);
    const gap = PLANT_SIZE[kinds[0]!].radius * 2 + number('gap', 0.6);
    placements.push({
      kind: kinds[0]!,
      x: (i - (row - 1) / 2) * gap,
      y: kinds[0] === 'trailing' ? 3 : 0,
      z: 0,
      yaw: wall ? Math.PI / 2 : i,
      scale: 1,
      stretch: 1,
      seed: ((i + 0.5) / row + i * 0.0137) % 1,
    });
  }
  for (const [i, kind] of row ? [] : kinds.entries()) {
    const wall = ['ivy', 'bougainvillea', 'trailing'].includes(kind);
    for (const z of only ? [0] : [0, -70, -190]) {
      placements.push({
        kind,
        x: xs[i]! - x / 2,
        y: kind === 'trailing' ? 3 : 0,
        z,
        yaw: wall ? Math.PI / 2 : i,
        scale: 1,
        stretch: 1,
        seed: (i * 0.37 + 0.12) % 1,
      });
    }
    if (wall) {
      const block = new Mesh(
        new PlaneGeometry(4.4, 7).translate(0, 3.5, 0),
        new MeshStandardNodeMaterial({ color: 0xd9c8a6, roughness: 0.9 }),
      );
      block.position.set(xs[i]! - x / 2, 0, -0.02);
      block.receiveShadow = true;
      scene.add(block);
    }
  }
  field.setChunk(0, placements);
  const wide = number('dist', only ? 9 : 34);
  eye.set(number('x', 0), number('h', 1.7), wide);
  target.set(number('x', 0), number('ty', only ? 3 : 4), 0);
}

const resize = (): void => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
};
resize();
window.addEventListener('resize', resize);

const slider = document.querySelector<HTMLInputElement>('#awake')!;
slider.value = String(awakeValue.value);
slider.addEventListener('input', () => {
  awakeValue.value = Number(slider.value);
});

const timer = new GPUTimer(renderer);
let timing = false;
const samples: number[] = [];
let last = performance.now();
let frames = 0;

await renderer.setAnimationLoop(() => {
  const now = performance.now();
  const delta = Math.min(0.1, (now - last) / 1000);
  last = now;
  frames++;
  updateWind(delta);
  camera.position.copy(eye);
  camera.lookAt(target);
  const middle = new Vector3()
    .copy(target)
    .sub(eye)
    .setY(0)
    .normalize()
    .multiplyScalar(reach * 0.6)
    .add(eye);
  sun.target.position.copy(middle);
  sun.position.copy(middle).addScaledVector(sunDirection, 200);
  const measure = !timing;
  if (measure) {
    timing = true;
    timer.begin();
  }
  if (field.group.visible) field.update(camera, delta);
  if (park?.grass.group.visible) park.update(camera);
  renderer.render(scene, camera);
  if (measure) {
    void timer.end().then((result) => {
      timing = false;
      if (result?.delta) samples.push(result.delta);
      if (samples.length > 60) samples.shift();
    });
  }
});

window.plantLab = {
  look(from, to) {
    eye.fromArray(from);
    target.fromArray(to);
    samples.length = 0;
  },
  show(plants, grass, layers = [0, 1, 2, 3]) {
    field.group.visible = plants;
    if (park) {
      park.grass.group.visible = grass;
      for (const [i, mesh] of park.grass.group.children.entries())
        mesh.visible = layers.includes(i);
    }
    samples.length = 0;
  },
  awake(value) {
    awakeValue.value = value;
  },
  stats: async () => ({
    drawn: query.has('noplants') ? undefined : await field.measure(),
    grass: query.has('nograss') ? undefined : await park?.grass.measure(),
    gpu: samples.toSorted((a, b) => a - b)[Math.floor(samples.length / 2)],
    frames,
    calls: renderer.info.render.drawCalls,
    triangles: renderer.info.render.triangles,
    memory: renderer.info.memory.total / 1048576,
    generation: library.generationTime,
    geometry: (library.vertices.array.byteLength + library.quads.array.byteLength) / 1048576,
    plants: field.count,
    levels: library.triangles,
  }),
};
