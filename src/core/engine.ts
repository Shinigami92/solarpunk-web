import { renderGroup, uniform } from 'three/tsl';
import { GPUTimer, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu';
import { CONFIG } from '../config.ts';
import { CameraRig } from '../player/camera.ts';
import { Input } from '../player/input.ts';
import { Physics } from '../player/physics.ts';
import { Player } from '../player/player.ts';
import { City } from '../world/city.ts';
import { Director } from '../gameplay/director.ts';
import { BLOOM_RADIUS, createGoals } from '../gameplay/goals.ts';
import { Progress, type Ability } from '../gameplay/state.ts';
import { answer } from '../gameplay/talk.ts';
import { arrivalAt } from '../gameplay/travel.ts';
import type { Resident } from '../world/life/crowd.ts';
import { Atmosphere } from '../rendering/atmosphere.ts';
import { BloomTexture } from '../rendering/bloom-texture.ts';
import { Gear } from '../rendering/gear.ts';
import { GoalView } from '../rendering/goal-view.ts';
import { NEAR_LAYER } from '../rendering/layers.ts';
import { qualityOf, ResolutionGuard } from '../rendering/quality.ts';
import { Motion } from '../rendering/motion.ts';
import { refreshStill, useStillObjects } from '../rendering/still.ts';
import { CityLife } from '../rendering/life/index.ts';
import { Movers } from '../player/movers.ts';
import { DROPS_PER_SEED } from '../gameplay/drops.ts';
import { DropView } from '../rendering/drops.ts';
import { createPrepass, Pipeline } from '../rendering/pipeline.ts';
import { Effects } from '../rendering/effects.ts';
import { SkyLife } from '../rendering/sky-life.ts';
import { createSpaceElevator } from '../rendering/elevator.ts';
import { createMaterialLibrary } from '../rendering/materials/index.ts';
import { LampLight } from '../rendering/lamp-light.ts';
import { PlantField } from '../rendering/plants/field.ts';
import { GRASS_LAYER, GrassField } from '../rendering/plants/grass.ts';
import { createPlantLibrary } from '../rendering/plants/library.ts';
import {
  createFieldTexture,
  createGreenTexture,
  createTerrainMaterial,
} from '../rendering/terrain.ts';
import { createWater } from '../rendering/water.ts';
import { createSignTexts } from '../rendering/sign-text.ts';
import { HillTurbines } from '../rendering/turbines.ts';
import { updateWind } from '../rendering/wind.ts';
import { DISTRICTS, SITES, START, type SiteId } from '../world/plan/layout.ts';
import { trunksOf } from '../world/vegetation/kinds.ts';
import type { CompassMark, FrameStats, GameEvents, GameHandle, Settings } from './bridge.ts';
import { DayCycle } from './day.ts';
import { createDebugApi, type DebugApi } from './debug.ts';
import { createMapPainter } from './map.ts';
import { BlossomSigns } from '../rendering/blossom-sign.ts';
import { Emitter } from './events.ts';
import { Soundscape } from './soundscape.ts';
import { FixedStepper } from './loop.ts';

declare global {
  interface Window {
    /** Not called `game`, because browsers expose the canvas with that id under the same name. */
    debugGame?: DebugApi;
  }
}

/** Colour of the wave that runs over the city when a site is restored. */
const SITE_LIGHT: Record<SiteId, number> = {
  solar: 0xffb648,
  wind: 0x8fd4ff,
  garden: 0x7dff8a,
  water: 0x4fe8e0,
  tram: 0xff9d80,
};

const ABILITY_TEXT: Record<Ability, string> = {
  sense: 'Press Q to see seeds nearby, even through walls.',
  updrafts:
    'It leads the others, and one after another they start on the hills. Golden ribbons of warm air rise over your flowers: circle in them to climb.',
  vines: 'Vines cover the houses that are awake. Walk against any of their walls to climb it.',
  lifts: 'Fountains in the canals lift you up to the roofs.',
  tram: 'Use any tram stop to travel between the districts.',
};

const CALLED: Record<Resident['role'], string> = {
  walk: 'Passer-by',
  talk: 'Neighbour',
  stand: 'Neighbour',
  sit: 'Somebody resting',
  tend: 'Gardener',
  ride: 'Cyclist',
  row: 'Rower',
};

/** Start of the ids of stone flowers as destinations. */
const FLOWER = 'flower-';
/** The same for restored sites. */
const SITE = 'site-';

export interface GameOptions {
  debug: boolean;
  settings: Settings;
}

/** Share of the city that has to be there before the game starts. The rest streams in. */
const START_CHUNKS = 90;

export async function createGame(
  canvas: HTMLCanvasElement,
  options: GameOptions,
  onProgress: (progress: GameEvents['progress']) => void,
): Promise<GameHandle> {
  const events = new Emitter<GameEvents>();

  let preset = qualityOf(options.settings);
  let { autoResolution } = options.settings;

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
  useStillObjects();

  onProgress({ value: 0.15, label: 'Laying out streets and canals' });
  const city = await City.create();
  onProgress({ value: 0.45, label: 'Building the ground to walk on' });
  const physics = await Physics.create(city.plan);

  const scene = new Scene();
  const camera = new PerspectiveCamera(CONFIG.camera.fov, 1, CONFIG.camera.near, CONFIG.camera.far);
  const atmosphere = new Atmosphere(renderer, scene, preset.shadowSize, 420);
  scene.add(city.group);

  const input = new Input(canvas);
  const rig = new CameraRig(camera);
  const player = new Player(physics, {
    land: (speed) => {
      rig.land(speed);
      sound.audio.land(speed / 20);
    },
    splash: () => {
      const { x, z } = player.position;
      motion.spark(x, 0.15, z, 0xd8f4ff, 1.1);
      sound.audio.splash();
    },
    stroke: () => sound.audio.stroke(),
    rescue: () => rig.cut(),
    jump: () => sound.audio.jump(),
    gust: () => {
      const { x, y, z } = player.position;
      motion.spark(x, y + 0.5, z, 0xc9ffd9, 1.4);
      motion.gust();
    },
    step: () => sound.step(player),
    mode: (mode) => sound.changeMode(mode),
  });
  player.teleport(START.x, city.plan.height.sample(START.x, START.z) + 0.1, START.z);
  input.yaw = START.yaw;
  input.pitch = -0.06;

  const goals = createGoals(city.plan);
  const toast = (title: string, text = '', big = false): void =>
    events.emit('toast', { title, text, big });
  const director = new Director(city.plan, goals, player, window.localStorage, {
    seed: ({ id, x, y, z }) => {
      effects.hideSeed(id);
      motion.spark(x, y + 1, z, 0xffb648);
      sound.audio.seed(director.progress.seeds.size);
      const { carried } = director.progress;
      toast(
        'Seed found',
        carried > 1 ? `You carry ${carried} now.` : 'Plant it at a stone flower.',
      );
    },
    drop: ({ id }, streak) => {
      drops.take(id);
      sound.audio.drop(streak);
      if (director.progress.drops.size === 1) {
        toast('Sun drop', `${DROPS_PER_SEED} of them grow into a seed.`);
      }
    },
    grown: () => {
      const { x, y, z } = player.position;
      motion.spark(x, y + 1.2, z, 0xffd27a, 0.6);
      sound.audio.seed(director.progress.grown);
      toast('A seed has grown', `You carry ${director.progress.carried} now.`);
    },
    needSeed: () => {
      sound.audio.needSeed();
      toast('You carry no seed', 'Look for a golden glow, or collect sun drops.');
    },
    heart: ({ x, y, z }) => {
      view.refresh();
      sky.refresh();
      effects.burst(x, y, z, BLOOM_RADIUS);
      sound.audio.plant({ x, y, z });
      atmosphere.pulse.send(x, z, 0x7dffb8, BLOOM_RADIUS * 1.25, 2.8, 0.5);
      life.crowd.celebrate(x, z, BLOOM_RADIUS, 38);
      toast('The block wakes up');
    },
    control: (control) => {
      view.refresh();
      sound.control(control);
    },
    solved: (site, ability) => {
      const place = SITES.find(({ id }) => id === site)!;
      atmosphere.pulse.send(place.x, place.z, SITE_LIGHT[site], 2000, 11, 1.25);
      life.crowd.celebrate(place.x, place.z, 260, 180);
      sound.audio.solved(site);
      view.refresh();
      sky.refresh();
      toast(`${place.name} restored`, ABILITY_TEXT[ability], true);
    },
    district: (_, name) => toast(name),
    districtBloomed: (id) => {
      sound.audio.bloomFull();
      const place = DISTRICTS.find((d) => d.id === id)!;
      atmosphere.pulse.send(place.x, place.z, 0xffa3d8, place.reach * 1.4, 7, 1.1);
      window.setTimeout(
        () => atmosphere.pulse.send(place.x, place.z, 0xffd27a, place.reach * 1.4, 7, 1.1),
        1400,
      );
      signs.show(director.progress.fullDistricts);
      life.crowd.celebrate(place.x, place.z, place.reach, 110);
      // Petals rise all over the district, not only at the last heart.
      for (const i of [0, 1, 2]) {
        const angle = (i / 3) * Math.PI * 2 + 0.6;
        const x = place.x + Math.cos(angle) * place.reach * 0.3;
        const z = place.z + Math.sin(angle) * place.reach * 0.3;
        window.setTimeout(
          () => effects.burst(x, city.plan.height.sample(x, z), z, BLOOM_RADIUS * 1.6),
          500 + i * 700,
        );
      }
      toast(place.name, 'The whole district is in bloom. Its flower opens in the sky.', true);
    },
    sense: (seeds) => {
      sound.audio.sense();
      if (seeds.length > 0) effects.sense.value = 1;
      toast(seeds.length > 0 ? `${seeds.length} seeds nearby` : 'No seeds nearby');
    },
    ring: ({ id, index, x, y, z }, first, complete) => {
      sky.flash(id);
      // The sparks run ahead a little, because the glider is fast.
      motion.spark(
        x + player.velocity.x * 0.5,
        y + player.velocity.y * 0.5,
        z + player.velocity.z * 0.5,
        first ? 0xffc25a : 0x6dffb0,
        3.4,
      );
      // Every ring of a trail sounds one note higher.
      sound.audio.seed(index + 1);
      if (complete) toast('Ring trail complete', 'The streets below you are awake.', true);
      else if (first) toast('The street below wakes up');
    },
    trail: (seconds, best) => {
      const time = `${seconds.toFixed(1)} s`;
      if (best === undefined) toast('All rings in one flight', `Your time: ${time}`);
      else if (seconds < best) {
        toast('A new record', `${time}, ${(best - seconds).toFixed(1)} s faster than before.`);
      } else toast('All rings in one flight', `${time}. Your best time is ${best.toFixed(1)} s.`);
    },
    finale: () => {
      day.finish();
      life.crowd.celebrate(0, 0, 1500, 125);
      // Three waves leave the central tower, one after the other.
      [0xffc062, 0x6dffb8, 0xff8fa8].forEach((color, i) => {
        window.setTimeout(() => atmosphere.pulse.send(0, 0, color, 1500, 12, 1.2), 2500 + i * 2600);
      });
      sky.release();
      sound.audio.finale();
      toast('The city is awake', 'Stay as long as you like.', true);
    },
    lift: () => sound.audio.tramBell(),
    travel: ({ x, z }) => {
      const here = DISTRICTS.find((d) => Math.hypot(d.x - x, d.z - z) < d.square * 1.5)?.id;
      events.emit(
        'travel',
        DISTRICTS.filter(({ id }) => id !== here).map(({ id, name }) => ({ id, name })),
      );
    },
  });
  const day = new DayCycle();
  const saved = director.restore();
  const sound = new Soundscape(city.plan, director);
  if (director.progress.finale) day.finish(true);
  const start = director.progress.position;
  if (start) {
    player.teleport(start[0], start[1] + 0.1, start[2]);
    input.yaw = start[3];
  }
  const bloom = new BloomTexture(director.bloom);
  // Even the sleeping city is green. Its bloom adds flowers, growth and light.
  const awake = bloom.node().mul(0.52).add(0.48);
  onProgress({ value: 0.48, label: 'Weaving stone, glass and moss' });
  /** The light lines of all towers glow by day once the solar array runs. */
  const gridPower = uniform(director.progress.sites.has('solar') ? 1 : 0).setGroup(renderGroup);
  const surfaces = await createMaterialLibrary(renderer, {
    size: preset.textureSize,
    anisotropy: 8,
  });
  const fields = createFieldTexture(city.plan);
  const greens = createGreenTexture(city.plan);
  city.setMaterials({
    terrain: createTerrainMaterial({
      surfaces,
      fields,
      greens,
      awake,
      dusk: atmosphere.dusk,
    }),
    structures: surfaces.createSurfaceMaterial({ awake, dusk: atmosphere.dusk, power: gridPower }),
  });
  onProgress({ value: 0.52, label: 'Growing trees and meadows' });
  const library = await createPlantLibrary(renderer, { awake });
  const plants = new PlantField(library, { detail: preset.plants });
  const grass = new GrassField(renderer, city.plan, {
    awake,
    density: preset.grass,
    fields,
    greens,
  });
  city.onPlants = (key, placements) => {
    plants.setChunk(key, placements);
    physics.setTrunks(key, trunksOf(placements));
  };
  const lamps = new LampLight(city.plan, fields, awake, atmosphere.dusk);
  scene.add(plants.group, grass.group, lamps, createSignTexts(city.plan.furniture));
  camera.layers.enable(GRASS_LAYER);
  camera.layers.enable(NEAR_LAYER);
  const view = new GoalView(director);
  const effects = new Effects(fields, (place) => bloom.at(place), atmosphere.dusk, goals.seeds);
  for (const id of director.progress.seeds) effects.hideSeed(id);
  const sky = new SkyLife(director, fields, atmosphere.dusk);
  const signs = new BlossomSigns(city.plan, atmosphere.dusk);
  signs.show(director.progress.fullDistricts, true);
  const drops = new DropView(director.drops, atmosphere.dusk);
  for (const id of director.progress.drops) if (director.drops[id]) drops.take(id, true);
  const gear = new Gear();
  const motion = new Motion();
  const turbines = new HillTurbines(city.plan);
  scene.add(
    sky.group,
    signs.mesh,
    effects.group,
    gear.group,
    motion.group,
    drops.mesh,
    turbines.group,
    createSpaceElevator(atmosphere),
  );
  const life = new CityLife(renderer, city.plan, {
    awake: (place) => bloom.at(place),
    dusk: atmosphere.dusk,
    amount: preset.life,
  });
  const movers = new Movers(physics, life.vehicles);
  // Every tram has three sections. The one in the middle carries the sound.
  sound.follow(life.vehicles.filter(({ kind }, i) => kind === 'tram' && i % 3 === 1));
  /** Trams start to run when their site is restored. */
  let power = director.progress.sites.has('tram') ? 1 : 0;
  let passenger = false;
  scene.add(life.group);
  const prepass = createPrepass(scene, camera);
  const water = createWater(atmosphere, { steps: 26, depth: prepass.depth as never, awake });
  scene.add(view.group, water);
  const off = new URLSearchParams(window.location.search).get('off')?.split(',') ?? [];
  const pipeline = new Pipeline(renderer, scene, camera, prepass, atmosphere, {
    occlusion: preset.occlusion && !off.includes('occlusion'),
    shafts: preset.shafts && !off.includes('shafts'),
    bloom: preset.bloom && !off.includes('bloom'),
    sharedDepth: !off.includes('depth'),
    effectScale: preset.effects,
  });

  /** Somebody the player could talk to now. */
  let resident: Resident | undefined;
  let talks = 0;
  const guard = new ResolutionGuard();
  const setDetail = (): void => {
    plants.setDetail(preset.plants * guard.detail);
    grass.setDensity(preset.grass * guard.detail);
  };
  const resize = (): void => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const share = Math.sqrt(preset.pixels / (width * height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, share) * guard.scale);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // The textures of the effects are new now.
    refreshStill();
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
      speed: Math.hypot(
        player.velocity.x,
        player.grounded ? 0 : player.velocity.y,
        player.velocity.z,
      ),
      position: [x, y, z],
    };
    events.emit('stats', stats);
    frames = 0;
    worstFrame = 0;
    statsAt = now;
  };

  let debug: DebugApi | undefined;
  let forcedDusk: number | undefined;
  /** 1 while the title is shown, then falling to 0 while the camera sinks to eye level. */
  let intro = 1;
  /** True once every part of the city has been shown. */
  let complete = false;
  let hudAt = 0;
  let hudKey = '';

  const publishHud = (now: number): void => {
    if (!running) return;
    const marks: CompassMark[] = director.hints().map(({ kind, x, z, distance }) => {
      const { x: px, z: pz } = player.position;
      const angle = input.yaw - Math.atan2(px - x, pz - z);
      return { kind, distance, bearing: Math.atan2(Math.sin(angle), Math.cos(angle)) };
    });
    events.emit('compass', { yaw: input.yaw, marks });
    if (now - hudAt < 100) return;
    hudAt = now;
    const { progress, target } = director;
    const prompt = director.prompt || (resident?.talk === 0 ? 'Say hello' : '');
    const passive =
      (target && !('site' in target) && progress.carried === 0) ||
      (target && 'site' in target && target.id === 'wind-3' && !director.wind.free) ||
      (target && 'site' in target && target.site === 'tower' && !director.liftRuns(target.index));
    const next = {
      prompt,
      usable: !passive,
      seeds: progress.seeds.size,
      carried: progress.carried,
      growth: progress.growth,
      hearts: progress.hearts.size,
      heartTotal: goals.hearts.length,
      sites: [...progress.sites],
      canSense: progress.has('sense'),
      rings: progress.rings.size,
      ringTotal: director.rings.length,
      run: director.run && {
        rings: director.run.rings,
        time: director.run.seconds.toFixed(1),
      },
      climbed: Math.floor(player.climbed),
      objective: director.objective,
    };
    const key = JSON.stringify(next);
    if (key === hudKey) return;
    hudKey = key;
    events.emit('hud', next);
  };

  const talk = (person: Resident): void => {
    const { x, z } = player.position;
    const { progress } = director;
    life.crowd.greet(person, player.position);
    sound.audio.uiClick();
    const line = answer(
      {
        hints: director.hints(),
        x,
        z,
        bloom: director.bloom.at(x, z),
        carried: progress.carried,
        glided: progress.learned.glided,
        updrafts: progress.has('updrafts'),
        finale: progress.finale,
      },
      person.seed + person.rank,
      talks++,
    );
    toast(CALLED[person.role], line);
  };

  const frame = (): void => {
    if (lost) return;
    const now = performance.now();
    const delta = now - last;
    last = now;
    frames++;
    worstFrame = Math.max(worstFrame, delta);

    const step = running ? Math.min(delta / 1000, 0.1) : 0;
    atmosphere.pulse.update(step);
    turbines.update(step, director.progress.sites.has('wind'));
    if (director.progress.sites.has('solar')) {
      gridPower.value = Math.min(1, gridPower.value + step / 5);
    }
    if (director.progress.sites.has('tram')) power = Math.min(1, power + step / 6);
    life.update(camera, player.position, step, power, (x, z) => director.bloom.at(x, z));
    if (running) input.yaw += movers.update(player);
    if (movers.riding === 'airship' && !passenger) {
      passenger = true;
      toast('Passenger of a sky whale', 'It circles above the city. Enjoy the view.', true);
    }

    const free = !director.target && player.grounded && player.mode === 'walk';
    resident = free ? life.crowd.inFront(player.position, input.yaw) : undefined;
    const { steps, alpha } = stepper.advance(running ? delta / 1000 : 0);
    for (let i = 0; i < steps; i++) {
      const intent = input.poll(CONFIG.loop.step);
      if (debug?.frozen) continue;
      player.step(CONFIG.loop.step, intent, input.yaw, input.pitch);
      director.step(CONFIG.loop.step, intent.interact, intent.sense, input.yaw);
      if (intent.interact && resident && resident.talk === 0) talk(resident);
    }
    rig.update(player, alpha, input.yaw, input.pitch, Math.min(delta / 1000, 0.1));
    if (intro > 0) {
      if (running) intro = Math.max(0, intro - delta / 2600);
      rig.rise(intro, now / 1000);
    }
    city.update(player.position.x, player.position.z);
    bloom.update();
    view.showCabin(
      camera.position.x,
      camera.position.y - CONFIG.camera.eyeHeight,
      camera.position.z,
      player.mode === 'lift',
    );
    gear.update(camera, player, input.yaw, Math.min(delta / 1000, 0.1));
    drops.update(step);
    motion.update(player, Math.min(delta / 1000, 0.1), rig.reducedMotion);
    sky.update(running ? Math.min(delta / 1000, 0.1) : 0);
    signs.update(running ? Math.min(delta / 1000, 0.1) : 0);
    effects.update(Math.min(delta / 1000, 0.1));
    view.update(running ? Math.min(delta / 1000, 0.1) : 0, camera.position.x, camera.position.z);
    publishHud(now);
    const dusk = day.update(
      running ? Math.min(delta / 1000, 0.1) : 0,
      director.progress.sites.size,
    );
    atmosphere.setDusk(forcedDusk ?? dusk);
    atmosphere.update(camera);
    if (complete) atmosphere.updateFarShadow();
    else if (city.loaded === city.total) {
      complete = true;
      atmosphere.updateFarShadow(true);
    }
    updateWind(Math.min(delta / 1000, 0.1));

    const measure = !timing;
    if (measure) {
      timing = true;
      timer.begin();
    }
    plants.update(camera, delta / 1000);
    grass.update(camera, player.position);
    pipeline.render();
    if (measure) {
      void timer.end().then((result) => {
        gpuTime = result?.delta ?? null;
        timing = false;
      });
    }
    // Pictures and measurements need a fixed size.
    if (!options.debug && autoResolution && running && guard.update(gpuTime, delta / 1000)) {
      setDetail();
      resize();
    }
    sound.update(
      player,
      input.yaw,
      input.pitch,
      atmosphere.dusk.value,
      running ? Math.min(delta / 1000, 0.1) : 0,
    );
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
    sound.audio.pause();
    input.release();
    // It stores the last safe place, so it is also right in the air and in a lift.
    director.save(input.yaw);
    events.emit('paused', undefined);
  };
  const resume = (): void => {
    stepper.reset();
    last = performance.now();
    running = true;
    input.activate();
    // This runs inside a click, which browsers require before any sound.
    void sound.audio.unlock();
    sound.audio.resume();
  };
  input.onPause = pause;
  input.onMap = () => events.emit('map', undefined);
  let told = false;
  input.onLockFailed = () => {
    if (told) return;
    told = true;
    toast('Hold the mouse button to look around', 'The browser keeps the mouse pointer.');
  };
  const onVisibility = (): void => {
    if (document.hidden) pause();
  };
  document.addEventListener('visibilitychange', onVisibility);

  while (city.loaded < START_CHUNKS) {
    city.update(player.position.x, player.position.z, 8);
    const share = city.loaded / START_CHUNKS;
    onProgress({ value: 0.55 + 0.35 * Math.min(1, share), label: 'Raising the houses' });
    await new Promise((resolve) => setTimeout(resolve, 4));
  }

  onProgress({ value: 0.92, label: 'Preparing materials' });
  rig.update(player, 1, input.yaw, input.pitch, 0);
  await renderer.compileAsync(scene, camera);
  pipeline.render();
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
      dusk: (value) => (forcedDusk = value),
      settled: () => city.settled(player.position.x, player.position.z),
      cut: () => {
        intro = 0;
        rig.cut();
      },
      release: () => sky.release(),
      vehicles: life.vehicles,
      people: () => life.actors.where(),
      audio: sound.audio,
    });
    window.debugGame = debug;
  }

  return {
    on: (type, listener) => events.on(type, listener),
    start: resume,
    pause,
    resume,
    apply(settings) {
      const { sensitivity, invertY, fov, reducedMotion, volume, music } = settings;
      sound.audio.setVolume(volume);
      sound.audio.setMusic(music);
      const next = qualityOf(settings);
      if (
        JSON.stringify(next) !== JSON.stringify(preset) ||
        settings.autoResolution !== autoResolution
      ) {
        // Resolution, grass and plants change at once, the rest after a reload.
        preset = next;
        ({ autoResolution } = settings);
        guard.reset();
        setDetail();
        resize();
      }
      input.sensitivity = sensitivity;
      input.invertY = invertY;
      rig.fov = fov;
      rig.reducedMotion = reducedMotion;
    },
    openMap: () => createMapPainter(city.plan, director, input.yaw),
    visited: () => [
      ...SITES.filter(({ id }) => director.progress.sites.has(id)).map(({ id, name, x, z }) => ({
        id: `${SITE}${id}`,
        name,
        x,
        z,
      })),
      ...goals.hearts
        .filter((heart) => director.progress.hearts.has(heart.id))
        .map(({ id, x, z, district }) => ({
          id: `${FLOWER}${id}`,
          name: `Stone flower, ${DISTRICTS.find((d) => d.id === district)?.name ?? ''}`,
          x,
          z,
        })),
    ],
    travelTo(id) {
      const { progress } = director;
      const heart = id.startsWith(FLOWER) && goals.hearts[Number(id.slice(FLOWER.length))];
      const site = SITES.find((place) => id === `${SITE}${place.id}`);
      const place = heart || site;
      if (place) {
        if (heart ? !progress.hearts.has(heart.id) : !progress.sites.has(site!.id)) return;
        const { x, y, z, yaw } = arrivalAt(city.plan, place);
        player.teleport(x, y, z);
        input.yaw = yaw;
        input.pitch = 0;
        rig.cut();
        return;
      }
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
      pipeline.dispose();
      lamps.dispose();
      plants.dispose();
      life.dispose();
      signs.dispose();
      grass.dispose();
      surfaces.dispose();
      atmosphere.dispose();
      physics.dispose();
      city.dispose();
      renderer.dispose();
    },
  };
}
