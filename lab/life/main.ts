import { float } from 'three/tsl';
import { GPUTimer, PerspectiveCamera, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import { Atmosphere } from '../../src/rendering/atmosphere.ts';
import { createPrepass, Pipeline } from '../../src/rendering/pipeline.ts';
import { updateWind } from '../../src/rendering/wind.ts';
import { createLabCity } from './city.ts';
import { createLineup } from './lineup.ts';

/**
 * ?scene=city shows the real city, otherwise all people stand in a row.
 * dusk=0..1, bloom=0..1, noplants, nolife, noglow
 */
declare global {
  interface Window {
    lifeLab?: {
      /** Heights are above the ground in the city. */
      look(eye: number[], target: number[], fov?: number): Promise<void>;
      /** Moves along with a vehicle. Offsets are to its left, up and ahead. */
      follow(index: number, eye: number[], target: number[], fov?: number): Promise<void>;
      stats(): Record<string, number>;
      life?: unknown;
    };
  }
}

const query = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;
const renderer = new WebGPURenderer({ canvas, antialias: false, reversedDepthBuffer: true });
await renderer.init();
renderer.shadowMap.enabled = true;
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight, false);
const scene = new Scene();
const camera = new PerspectiveCamera(50, innerWidth / innerHeight, 0.08, 20000);
const atmosphere = new Atmosphere(renderer, scene, 2048, 420);
atmosphere.setDusk(Number(query.get('dusk') ?? 0));
const prepass = createPrepass(scene, camera);
const city =
  query.get('scene') === 'city'
    ? await createLabCity(renderer, scene, atmosphere, prepass, query)
    : undefined;
const lineup = city ? undefined : createLineup(renderer, scene, atmosphere);
const pipeline = new Pipeline(renderer, scene, camera, prepass, atmosphere, {
  occlusion: true,
  shafts: false,
  bloom: city !== undefined && !query.has('noglow'),
  sharedDepth: true,
  awake: float(1),
  effectScale: 0.5,
});

const eye = new Vector3(0, 1.6, 9);
const target = new Vector3(0, 1, 0);
const player = new Vector3();
const gpu: number[] = [];
const cpu: number[] = [];
let timing = false;
const timer = new GPUTimer(renderer);
let last = performance.now();
/** Index of the vehicle that the camera follows, or -1. */
let followed = -1;
let offsets: number[][] = [[], []];
const middle = (values: number[]): number =>
  values.toSorted((a, b) => a - b)[values.length >> 1] ?? 0;

const frame = (): void => {
  const now = performance.now();
  const delta = Math.min(0.05, (now - last) / 1000);
  last = now;
  updateWind(delta);
  const vehicle = city?.life.vehicles[followed];
  if (vehicle) {
    const c = Math.cos(vehicle.angle);
    const n = Math.sin(vehicle.angle);
    const place = (from: Vector3, [x = 0, y = 0, z = 0]: number[]): Vector3 =>
      from.set(vehicle.x + x * c + z * n, vehicle.y + y, vehicle.z - x * n + z * c);
    place(eye, offsets[0]!);
    place(target, offsets[1]!);
  }
  camera.position.copy(eye);
  camera.lookAt(target);
  atmosphere.update(camera);
  const measure = !timing;
  if (measure) {
    timing = true;
    timer.begin();
  }
  if (city) cpu.push(city.update(camera, player, delta));
  else lineup!(camera, delta);
  pipeline.render();
  if (cpu.length > 120) cpu.shift();
  if (measure) {
    void timer.end().then((result) => {
      if (result?.delta) gpu.push(result.delta);
      if (gpu.length > 60) gpu.shift();
      timing = false;
    });
  }
};

window.lifeLab = {
  life: city?.life,
  async follow(index, from, to, fov = 50) {
    const { x, z } = city!.life.vehicles[index]!;
    await window.lifeLab!.look([x, 2, z], [x + 1, 2, z], fov);
    offsets = [from, to];
    followed = index;
  },
  async look(from, to, fov = 50) {
    followed = -1;
    eye.fromArray(from);
    target.fromArray(to);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    player.copy(eye);
    if (city) {
      eye.y += city.ground(eye.x, eye.z);
      target.y += city.ground(target.x, target.z);
      player.set(eye.x, city.ground(eye.x, eye.z), eye.z);
      const end = performance.now() + 25000;
      while (!city.load(eye.x, eye.z) && performance.now() < end) {
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
    }
    gpu.length = 0;
    cpu.length = 0;
  },
  stats: () => ({
    gpu: Number(middle(gpu).toFixed(2)),
    cpu: Number(middle(cpu).toFixed(3)),
    worst: Number(Math.max(0, ...cpu).toFixed(2)),
    calls: renderer.info.render.drawCalls,
    triangles: renderer.info.render.triangles,
  }),
};
await renderer.setAnimationLoop(frame);
