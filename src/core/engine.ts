import {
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
  WebGPURenderer,
} from 'three/webgpu';
import { attribute, luminance, mix, vec3 } from 'three/tsl';
import { CONFIG } from '../config.ts';
import { CameraRig } from '../player/camera.ts';
import { Input } from '../player/input.ts';
import { Physics } from '../player/physics.ts';
import { Player } from '../player/player.ts';
import { City } from '../world/city.ts';
import { Director } from '../gameplay/director.ts';
import { createGoals } from '../gameplay/goals.ts';
import { Progress, type Ability } from '../gameplay/state.ts';
import { BloomTexture } from '../rendering/bloom-texture.ts';
import { GoalView } from '../rendering/goal-view.ts';
import { DISTRICTS, SITES, START } from '../world/plan/layout.ts';
import type { CompassMark, FrameStats, GameEvents, GameHandle } from './bridge.ts';
import { createDebugApi, type DebugApi } from './debug.ts';
import { drawMap } from './map.ts';
import { Emitter } from './events.ts';
import { FixedStepper } from './loop.ts';

declare global {
  interface Window {
    /** Not called `game`, because browsers expose the canvas with that id under the same name. */
    debugGame?: DebugApi;
  }
}

const ABILITY_TEXT: Record<Ability, string> = {
  sense: 'Press Q to see seeds nearby, even through walls.',
  updrafts: 'Warm air now rises over blooming hearts. Glide into it to climb.',
  vines: 'Vines grow on more walls. Climb them to reach the roofs.',
  lifts: 'Fountains in the canals lift you up to the roofs.',
  tram: 'Use any tram stop to travel between the districts.',
};

export interface GameOptions {
  debug: boolean;
}

/** Share of the city that has to be there before the game starts. The rest streams in. */
const START_CHUNKS = 90;

export async function createGame(
  canvas: HTMLCanvasElement,
  options: GameOptions,
  onProgress: (progress: GameEvents['progress']) => void,
): Promise<GameHandle> {
  const events = new Emitter<GameEvents>();

  onProgress({ value: 0.05, label: 'Waking the renderer' });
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

  onProgress({ value: 0.15, label: 'Laying out streets and canals' });
  const city = await City.create();
  onProgress({ value: 0.45, label: 'Building the ground to walk on' });
  const physics = await Physics.create(city.plan);

  const scene = new Scene();
  const haze = new Color(0xefd2a4);
  scene.background = haze;
  scene.fog = new FogExp2(haze, 0.00085);
  const camera = new PerspectiveCamera(CONFIG.camera.fov, 1, CONFIG.camera.near, CONFIG.camera.far);
  const sun = new DirectionalLight(0xffd29a, 5);
  const sunOffset = { x: -150, y: 95, z: 90 };
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -110;
  sun.shadow.camera.right = sun.shadow.camera.top = 110;
  sun.shadow.camera.far = 420;
  sun.shadow.normalBias = 0.25;
  const water = new Mesh(
    new PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2),
    new MeshStandardNodeMaterial({ color: 0x2f6f7c, roughness: 0.12, metalness: 0.1 }),
  );
  scene.add(sun, sun.target, new HemisphereLight(0xbcd8ff, 0x8d7350, 1.5), city.group, water);

  const input = new Input(canvas);
  const rig = new CameraRig(camera);
  const player = new Player(physics, { land: (speed) => rig.land(speed), splash: () => rig.cut() });
  player.teleport(START.x, city.plan.height.sample(START.x, START.z) + 0.1, START.z);
  input.yaw = START.yaw;
  input.pitch = -0.06;

  const goals = createGoals(city.plan);
  const toast = (title: string, text = '', big = false): void =>
    events.emit('toast', { title, text, big });
  const director = new Director(city.plan, goals, player, window.localStorage, {
    seed: () => toast('Seed found'),
    needSeed: () => toast('Your bag is empty', 'Look for a golden glow.'),
    heart: () => {
      view.refresh();
      toast('The block wakes up');
    },
    control: () => view.refresh(),
    solved: (site, ability) => {
      view.refresh();
      toast(`${SITES.find(({ id }) => id === site)!.name} restored`, ABILITY_TEXT[ability], true);
    },
    district: (_, name) => toast(name),
    districtBloomed: (id) =>
      toast(DISTRICTS.find((d) => d.id === id)!.name, 'The whole district is in bloom.', true),
    sense: (seeds) => toast(seeds.length > 0 ? `${seeds.length} seeds nearby` : 'No seeds nearby'),
    finale: () => toast('The city is awake', 'Stay as long as you like.', true),
    travel: ({ x, z }) => {
      const here = DISTRICTS.find((d) => Math.hypot(d.x - x, d.z - z) < d.square * 1.5)?.id;
      events.emit(
        'travel',
        DISTRICTS.filter(({ id }) => id !== here).map(({ id, name }) => ({ id, name })),
      );
    },
  });
  const saved = director.restore();
  const start = director.progress.position;
  if (start) {
    player.teleport(start[0], start[1] + 0.1, start[2]);
    input.yaw = start[3];
  }
  const bloom = new BloomTexture(director.bloom);
  const awake = bloom.node();
  const albedo = attribute<'vec3'>('color', 'vec3');
  const grey = luminance(albedo);
  city.material.colorNode = mix(mix(vec3(grey), albedo, 0.35).mul(0.8), albedo.mul(1.15), awake);
  const view = new GoalView(director);
  scene.add(view.group);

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
  let stats: FrameStats = {
    fps: 0,
    worstFrame: 0,
    gpuTime: null,
    drawCalls: 0,
    triangles: 0,
    chunks: [0, city.total],
    memory: 0,
    mode: player.mode,
    speed: 0,
    position: [0, 0, 0],
  };

  const publishStats = (now: number): void => {
    const elapsed = now - statsAt;
    if (elapsed < 1000 / CONFIG.stats.updatesPerSecond) return;
    const { x, y, z } = player.position;
    stats = {
      fps: (frames * 1000) / elapsed,
      worstFrame,
      gpuTime,
      drawCalls: renderer.info.render.drawCalls,
      triangles: renderer.info.render.triangles,
      chunks: [city.loaded, city.total],
      memory: renderer.info.memory.total / 1048576,
      mode: player.mode,
      speed: Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z),
      position: [x, y, z],
    };
    events.emit('stats', stats);
    frames = 0;
    worstFrame = 0;
    statsAt = now;
  };

  let debug: DebugApi | undefined;
  let hudAt = 0;
  let hudKey = '';

  const publishHud = (now: number): void => {
    if (!running) return;
    const marks: CompassMark[] = director.hints().map(({ kind, x, z, distance }) => {
      const { x: px, z: pz } = player.position;
      const angle = input.yaw - Math.atan2(px - x, pz - z);
      return { kind, distance, bearing: Math.atan2(Math.sin(angle), Math.cos(angle)) };
    });
    events.emit('compass', marks);
    if (now - hudAt < 100) return;
    hudAt = now;
    const { progress, prompt, target } = director;
    const passive =
      (target && !('site' in target) && progress.carried === 0) ||
      (target && 'site' in target && target.id === 'wind-3' && !director.wind.free);
    const next = {
      prompt,
      usable: !passive,
      seeds: progress.seeds.size,
      carried: progress.carried,
      hearts: progress.hearts.size,
      heartTotal: goals.hearts.length,
      sites: [...progress.sites],
      canSense: progress.has('sense'),
    };
    const key = JSON.stringify(next);
    if (key === hudKey) return;
    hudKey = key;
    events.emit('hud', next);
  };

  const frame = (): void => {
    if (lost) return;
    const now = performance.now();
    const delta = now - last;
    last = now;
    frames++;
    worstFrame = Math.max(worstFrame, delta);

    const { steps, alpha } = stepper.advance(running ? delta / 1000 : 0);
    for (let i = 0; i < steps; i++) {
      const intent = input.poll(CONFIG.loop.step);
      if (debug?.frozen) continue;
      player.step(CONFIG.loop.step, intent, input.yaw, input.pitch);
      director.step(CONFIG.loop.step, intent.interact, intent.sense, input.yaw);
    }
    rig.update(player, alpha, input.yaw, input.pitch, Math.min(delta / 1000, 0.1));
    city.update(player.position.x, player.position.z);
    bloom.update();
    view.update(running ? Math.min(delta / 1000, 0.1) : 0);
    publishHud(now);
    // Whole texel steps keep the shadow edges still while the player moves.
    const snap = 220 / 2048;
    sun.target.position.set(
      Math.round(player.position.x / snap) * snap,
      Math.round(player.position.y),
      Math.round(player.position.z / snap) * snap,
    );
    sun.position.copy(sun.target.position).add(sunOffset);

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
    input.release();
    if (player.grounded) director.save(input.yaw);
    events.emit('paused', undefined);
  };
  const resume = (): void => {
    stepper.reset();
    last = performance.now();
    running = true;
    input.activate();
  };
  input.onPause = pause;
  input.onMap = () => events.emit('map', undefined);
  const onVisibility = (): void => {
    if (document.hidden) pause();
  };
  document.addEventListener('visibilitychange', onVisibility);

  while (city.loaded < START_CHUNKS) {
    city.update(player.position.x, player.position.z, 8);
    const share = city.loaded / START_CHUNKS;
    onProgress({ value: 0.5 + 0.4 * Math.min(1, share), label: 'Raising the houses' });
    await new Promise((resolve) => setTimeout(resolve, 4));
  }

  onProgress({ value: 0.92, label: 'Preparing materials' });
  rig.update(player, 1, input.yaw, input.pitch, 0);
  await renderer.compileAsync(scene, camera);
  last = performance.now();
  await renderer.setAnimationLoop(frame);
  onProgress({ value: 1, label: 'Ready' });

  if (options.debug) {
    debug = createDebugApi({
      input,
      player,
      director,
      start: resume,
      ground: (x, z) => city.plan.height.sample(x, z),
      stats: () => stats,
      settled: () => city.settled(player.position.x, player.position.z),
      cut: () => rig.cut(),
    });
    window.debugGame = debug;
  }

  return {
    on: (type, listener) => events.on(type, listener),
    start: resume,
    pause,
    resume,
    apply({ sensitivity, invertY, fov, reducedMotion }) {
      input.sensitivity = sensitivity;
      input.invertY = invertY;
      rig.fov = fov;
      rig.reducedMotion = reducedMotion;
    },
    drawMap: (context, size) => drawMap(context, size, city.plan, director, input.yaw),
    travelTo(id) {
      const stop = DISTRICTS.find((district) => district.id === id);
      if (!stop || !director.progress.has('tram')) return;
      const x = stop.x + stop.square * 0.6 + 2;
      const z = stop.z + 6;
      player.teleport(x, city.plan.height.sample(x, z) + 0.1, z);
      rig.cut();
    },
    hasSave: () => saved,
    resetSave: () => Progress.clear(window.localStorage),
    dispose() {
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      void renderer.setAnimationLoop(null);
      events.clear();
      input.dispose();
      physics.dispose();
      city.dispose();
      renderer.dispose();
    },
  };
}
