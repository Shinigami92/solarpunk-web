import {
  BoxGeometry,
  Color,
  DirectionalLight,
  GPUTimer,
  HemisphereLight,
  Mesh,
  MeshStandardNodeMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGPURenderer,
} from 'three/webgpu';
import { CONFIG } from '../config.ts';
import type { GameEvents, GameHandle } from './bridge.ts';
import { Emitter } from './events.ts';
import { FixedStepper } from './loop.ts';

export async function createGame(
  canvas: HTMLCanvasElement,
  onProgress: (progress: GameEvents['progress']) => void,
): Promise<GameHandle> {
  const events = new Emitter<GameEvents>();

  onProgress({ value: 0.1, label: 'Waking the renderer' });
  const renderer = new WebGPURenderer({
    canvas,
    antialias: false,
    reversedDepthBuffer: true,
    powerPreference: 'high-performance',
  });
  await renderer.init();
  if (!('isWebGPUBackend' in renderer.backend)) {
    renderer.dispose();
    throw new Error('The renderer did not start with WebGPU.');
  }
  renderer.shadowMap.enabled = true;

  onProgress({ value: 0.5, label: 'Laying out the city' });
  const scene = new Scene();
  scene.background = new Color(0xf0d9b0);
  const camera = new PerspectiveCamera(CONFIG.camera.fov, 1, CONFIG.camera.near, CONFIG.camera.far);
  camera.position.set(0, CONFIG.camera.eyeHeight, 12);

  const sun = new DirectionalLight(0xffd9a0, 4);
  sun.position.set(30, 40, 20);
  sun.castShadow = true;
  scene.add(sun, new HemisphereLight(0xcfe4ff, 0x9a8462, 1.2));
  const ground = new Mesh(
    new PlaneGeometry(200, 200).rotateX(-Math.PI / 2),
    new MeshStandardNodeMaterial({ color: 0xb9a582, roughness: 0.9 }),
  );
  ground.receiveShadow = true;
  const block = new Mesh(
    new BoxGeometry(3, 3, 3).translate(0, 1.5, 0),
    new MeshStandardNodeMaterial({ color: 0xe8d8b8, roughness: 0.7 }),
  );
  block.castShadow = true;
  scene.add(ground, block);

  const resize = (): void => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const stepper = new FixedStepper(CONFIG.loop.step, CONFIG.loop.maxSteps);
  const timer = new GPUTimer(renderer);
  let timing = false;
  let gpuTime: number | null = null;
  let running = false;
  let lost = false;
  let last = performance.now();
  let frames = 0;
  let worstFrame = 0;
  let statsAt = last;

  const publishStats = (now: number): void => {
    const elapsed = now - statsAt;
    if (elapsed < 1000 / CONFIG.stats.updatesPerSecond) return;
    const { x, y, z } = camera.position;
    events.emit('stats', {
      fps: (frames * 1000) / elapsed,
      worstFrame,
      gpuTime,
      drawCalls: renderer.info.render.drawCalls,
      triangles: renderer.info.render.triangles,
      position: [x, y, z],
    });
    frames = 0;
    worstFrame = 0;
    statsAt = now;
  };

  const frame = (): void => {
    if (lost) return;
    const now = performance.now();
    const delta = now - last;
    last = now;
    frames++;
    worstFrame = Math.max(worstFrame, delta);

    const { steps } = stepper.advance(running ? delta / 1000 : 0);
    for (let i = 0; i < steps; i++) block.rotation.y += CONFIG.loop.step * 0.3;

    const measure = !timing;
    if (measure) {
      timing = true;
      timer.begin();
    }
    renderer.render(scene, camera);
    if (measure) {
      void timer.end().then((result) => {
        gpuTime = result?.delta ?? null;
        timing = false;
      });
    }
    publishStats(now);
  };

  renderer.onDeviceLost = (info: { message?: string }) => {
    lost = true;
    void renderer.setAnimationLoop(null);
    events.emit('deviceLost', { message: info.message ?? '' });
  };

  const pause = (): void => {
    if (!running) return;
    running = false;
    events.emit('paused', undefined);
  };
  const resume = (): void => {
    stepper.reset();
    last = performance.now();
    running = true;
  };
  const onVisibility = (): void => {
    if (document.hidden) pause();
  };
  document.addEventListener('visibilitychange', onVisibility);

  onProgress({ value: 0.8, label: 'Preparing materials' });
  await renderer.compileAsync(scene, camera);
  await renderer.setAnimationLoop(frame);
  onProgress({ value: 1, label: 'Ready' });

  return {
    on: (type, listener) => events.on(type, listener),
    start: resume,
    pause,
    resume,
    dispose() {
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      void renderer.setAnimationLoop(null);
      events.clear();
      renderer.dispose();
    },
  };
}
