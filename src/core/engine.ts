import type { Ability } from '../gameplay/state.ts';
import { float, renderGroup, uniform } from 'three/tsl';
import { GPUTimer, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu';
import { CONFIG } from '../config.ts';
import { CameraRig } from '../player/camera.ts';
import { Input } from '../player/input.ts';
import { Physics } from '../player/physics.ts';
import { Player } from '../player/player.ts';
import { Cinema, freeWay } from '../player/cinema.ts';
import { PhotoCamera } from '../player/photo.ts';
import { addLiftHead } from '../player/lift-head.ts';
import { PortSolids } from '../player/port.ts';
import { City } from '../world/city.ts';
import { Director } from '../gameplay/director.ts';
import { BLOOM_RADIUS, createGoals } from '../gameplay/goals.ts';
import { siteName } from '../gameplay/guide.ts';
import { answer } from '../gameplay/talk.ts';
import { Chatter } from '../gameplay/chatter.ts';
import { throatOf } from '../audio/speech.ts';
import { BODIES } from '../world/life/people.ts';
import { Random } from '../world/random.ts';
import { LETTERS, readingTime, type Letter } from '../gameplay/story.ts';
import { LANDED, LESSONS } from '../gameplay/lessons.ts';
import { Ride } from '../gameplay/ride.ts';
import { Voyage } from '../gameplay/voyage.ts';
import { Cistern } from '../gameplay/cistern.ts';
import { Harbour } from '../gameplay/harbour.ts';
import { Roots } from '../gameplay/roots.ts';
import { Gaze } from '../player/gaze.ts';
import { POST } from '../gameplay/riddles.ts';
import { arrivalAt } from '../gameplay/travel.ts';
import {
  motifIn,
  MOTIFS,
  type Motif,
  type MotifId,
  type Place,
  type Subjects,
} from '../gameplay/postcards.ts';
import { Album } from './album.ts';
import type { ShipPose } from '../world/life/airline.ts';
import type { Courier } from '../world/life/couriers.ts';
import type { Resident } from '../world/life/crowd.ts';
import { portGround } from '../world/life/skyport.ts';
import { planStations } from '../world/life/stations.ts';
import { DEPTH, floorAt, LIFT_HEAD, WATER } from '../world/cistern/layout.ts';
import { STONES } from '../world/cistern/stones.ts';
import { hallRay } from '../world/cistern/walk.ts';
import { LiftHead } from '../rendering/cistern/head.ts';
import { HallView, loadHall } from '../rendering/cistern/view.ts';
import { rootPlan } from '../rendering/roots/from-above.ts';
import { RootsHead } from '../rendering/roots/head.ts';
import { LilySign } from '../rendering/roots/sign.ts';
import { loadRoots, RootsView } from '../rendering/roots/view.ts';
import { ISLAND, shoreAt } from '../world/roots/layout.ts';
import { MAIN_ROOTS, ROOT_LEVELS } from '../world/roots/levels.ts';
import { rootsRay } from '../world/roots/walk.ts';
import { FLOOR_LEVEL } from '../world/towers/hall.ts';
import { Atmosphere } from '../rendering/atmosphere.ts';
import { districtAt } from '../world/plan/streets.ts';
import {
  CLAMP,
  CLAMPS,
  DESKS,
  HEAD_CONTROL,
  LEVERS,
  SOLAR_NODES,
  VALVES,
} from '../world/sites/routes.ts';
import { BloomTexture } from '../rendering/bloom-texture.ts';
import { Gear } from '../rendering/gear.ts';
import { GoalView } from '../rendering/goal-view.ts';
import { NEAR_LAYER } from '../rendering/layers.ts';
import { qualityOf, ResolutionGuard } from '../rendering/quality.ts';
import { Motion } from '../rendering/motion.ts';
import { refreshStill, useStillObjects } from '../rendering/still.ts';
import { CityLife } from '../rendering/life/index.ts';
import { Movers } from '../player/movers.ts';
import { DropView } from '../rendering/drops.ts';
import { createPrepass, Pipeline } from '../rendering/pipeline.ts';
import { Effects } from '../rendering/effects.ts';
import { Steam } from '../rendering/steam.ts';
import { MoveView } from '../rendering/moves.ts';
import { SkyLife } from '../rendering/sky-life.ts';
import { createSpaceElevator } from '../rendering/elevator.ts';
import { ELEVATOR } from '../world/harbour/layout.ts';
import { OrbitView } from '../rendering/harbour/orbit.ts';
import { loadPart } from '../rendering/harbour/parts.ts';
import { HarbourView } from '../rendering/harbour/view.ts';
import { addDecks } from '../player/decks.ts';
import { addPier } from '../player/pier.ts';
import { createMaterialLibrary } from '../rendering/materials/index.ts';
import { LampLight } from '../rendering/lamp-light.ts';
import { PlantField } from '../rendering/plants/field.ts';
import { SHADOW_REACH, ShadowCull } from '../rendering/shadow-cull.ts';
import { GRASS_LAYER, GrassField } from '../rendering/plants/grass.ts';
import { createPlantLibrary } from '../rendering/plants/library.ts';
import {
  createFieldTexture,
  createGreenTexture,
  createTerrainMaterial,
} from '../rendering/terrain.ts';
import { Underwater } from '../rendering/underwater.ts';
import { Wake } from '../rendering/wake.ts';
import { createWater } from '../rendering/water.ts';
import { createSignTexts } from '../rendering/sign-text.ts';
import { createStreetPlates } from '../rendering/street-plates.ts';
import { HillTurbines } from '../rendering/turbines.ts';
import { updateWind } from '../rendering/wind.ts';
import { DISTRICTS, SITES, START, type SiteId } from '../world/plan/layout.ts';
import { crownsOf, trunksOf } from '../world/vegetation/kinds.ts';
import type {
  CompassMark,
  FrameStats,
  GameEvents,
  GameHandle,
  HudState,
  Settings,
} from './bridge.ts';
import { DayCycle } from './day.ts';
import { createDebugApi, type DebugApi } from './debug.ts';
import { createMapPainter } from './map.ts';
import { goalMark } from './goal-mark.ts';
import { riddlePlan } from './riddle-plan.ts';
import { Beacon } from '../rendering/beacon.ts';
import { RiddleView } from '../rendering/riddle-view.ts';
import { BlossomSigns } from '../rendering/blossom-sign.ts';
import { Emitter } from './events.ts';
import { canLearn } from '../gameplay/skills.ts';
import { Soundscape } from './soundscape.ts';
import { FixedStepper } from './loop.ts';
import { bodyOf, Neighbourhood } from './wishes.ts';
import { Hall, keeperLine } from '../gameplay/hall.ts';
import { hostLine, hostOf } from '../gameplay/hosts.ts';
import { Weather } from '../gameplay/weather.ts';
import { WeatherView } from '../rendering/weather/index.ts';
import { Lead } from '../gameplay/lead.ts';
import { LeadLight } from '../rendering/lead-light.ts';
import { Ways } from '../world/life/ways.ts';
import { HallView as LilyView } from '../rendering/hall/view.ts';
import { RoomGlass } from '../rendering/room-glass.ts';
import { LobbyGlass } from '../world/towers/lobby-glass.ts';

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
  lifts:
    'Fountains in the canals lift you up to the roofs. And behind the basins, an old lift wakes up.',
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
/** Seconds between a restored site and the letter that lies there. */
const LETTER_WAIT = 7;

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
  // A worker plans the city. In the meantime this thread paints stone, leaves and trees.
  const painted = (async () => {
    const surfaces = await createMaterialLibrary(renderer, {
      size: preset.textureSize,
      anisotropy: 8,
    });
    return { surfaces, growing: await createPlantLibrary(renderer, { awake: float(1) }) };
  })();
  // An error shows up below, where the result is needed.
  painted.catch(() => {});
  const city = await City.create();
  onProgress({ value: 0.45, label: 'Building the ground to walk on' });
  const physics = await Physics.create(city.plan);

  const scene = new Scene();
  const camera = new PerspectiveCamera(CONFIG.camera.fov, 1, CONFIG.camera.near, CONFIG.camera.far);
  const atmosphere = new Atmosphere(renderer, scene, preset.shadowSize, SHADOW_REACH);
  scene.add(city.group);

  const input = new Input(canvas);
  const rig = new CameraRig(camera);
  const gaze = new Gaze();
  let swims = 0;
  /** Gates of the wind turbine that stood in the wind after the last pull. */
  let gates = 0;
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
    dive: (down) => {
      const { x, z } = player.position;
      motion.spark(x, 0.1, z, 0xd8f4ff, down ? 0.8 : 0.6);
      sound.audio.splash();
    },
    rescue: () => rig.cut(),
    jump: () => sound.audio.jump(),
    gust: () => {
      const { x, y, z } = player.position;
      motion.spark(x, y + 0.5, z, 0xc9ffd9, 1.4);
      motion.gust();
    },
    step: () => sound.step(player),
    mode: (mode) => {
      sound.changeMode(mode);
      if (mode !== 'swim' || !director.lessons.finished || swims++ > 0) return;
      toast('Look down and swim to dive', 'The key for jumping brings you up again.');
    },
    missing: (gear) => {
      const now = performance.now();
      if (now - missedAt < 20000) return;
      missedAt = now;
      if (gear === 'bicycle') toast('No bicycle yet', 'Wake the first stone flower.');
      else toast('No wing yet', 'It waits in the sky garden of the first skyscraper.');
    },
    move: (move, place) => {
      moves.show(move, place, player.velocity);
      if (move === 'fold') motion.gust();
      if (move === 'dolphin') motion.spark(place.x, 0.3, place.z, 0xc4f1ff, 1.2);
      pads = move === 'lily' ? pads + 1 : 0;
      sound.audio.move(move, pads);
    },
    noEdge: () => {
      sound.audio.move('nothing');
      toast(
        'No edge in reach',
        'Look at the edge of a roof or a terrace above you, up to 30 m away.',
      );
    },
  });
  /** Lily pads one after the other, for the melody. */
  let pads = 0;
  let missedAt = -Infinity;
  /** Letters wait until the messages about the same event are gone. */
  const letters: { letter: Letter; wait: number }[] = [];
  /** Seconds in which no letter arrives, because something else can be read. */
  let hush = 0;
  player.teleport(START.x, city.plan.height.sample(START.x, START.z) + 0.1, START.z);
  input.yaw = START.yaw;
  input.pitch = -0.06;

  const goals = createGoals(city.plan);
  const toast = (title: string, text = '', big = false): void =>
    events.emit('toast', { title, text, big });
  const celebrate = (site: SiteId, ability: Ability): void => {
    const place = SITES.find(({ id }) => id === site)!;
    atmosphere.pulse.send(place.x, place.z, SITE_LIGHT[site], 2000, 11, 1.25);
    life.crowd.celebrate(place.x, place.z, 260, 180);
    sound.audio.solved(site);
    view.refresh();
    sky.refresh();
    toast(`${siteName(site)} restored`, ABILITY_TEXT[ability], true);
  };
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
        toast('Sun drop', `${director.progress.dropsPerSeed} of them grow into a seed.`);
      }
    },
    grown: () => {
      const { x, y, z } = player.position;
      motion.spark(x, y + 1.2, z, 0xffd27a, 0.6);
      sound.audio.seed(director.progress.grown);
      toast('A seed has grown', `You carry ${director.progress.carried} now.`);
    },
    numb: () => {
      const now = performance.now();
      if (now - missedAt < 20000) return;
      missedAt = now;
      if (aim) {
        toast(
          'Follow the light',
          'It runs to your next goal. Once the solar array is awake, it finds seeds too.',
        );
      } else
        toast(
          'You sense nothing yet',
          'Wake the solar array first. Its light finds seeds for you.',
        );
    },
    needSeed: () => {
      sound.audio.needSeed();
      toast('You carry no seed', 'Look for a golden glow, or collect sun drops.');
    },
    heart: ({ x, y, z }) => {
      view.refresh();
      sky.refresh();
      effects.burst(x, y, z, director.bloomRadius);
      sound.audio.plant({ x, y, z });
      atmosphere.pulse.send(x, z, 0x7dffb8, director.bloomRadius * 1.25, 2.8, 0.5);
      life.crowd.celebrate(x, z, director.bloomRadius, 38);
      toast('The block wakes up');
    },
    control: (control) => {
      view.refresh();
      sound.control(control);
      const open = director.wind.rings.filter((_, ring) => director.wind.isOpen(ring)).length;
      if (control.site === 'wind' && open > gates) {
        // Each gate that comes to stand in the wind answers with a higher note.
        window.setTimeout(() => sound.audio.seed(open * 2), 900);
      }
      gates = open;
    },
    solved: (site, ability) => {
      // The rings of the turbine have to come to rest first.
      if (site === 'wind') window.setTimeout(() => celebrate(site, ability), 1500);
      else celebrate(site, ability);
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
      const count = seeds.length;
      toast(count > 0 ? `${count} ${count === 1 ? 'seed' : 'seeds'} nearby` : 'No seeds nearby');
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
      weather.rest(240);
      if (!rig.reducedMotion) cinema.start(freeWay(player.position, high));
      life.crowd.celebrate(0, 0, 1500, 125);
      // Three waves leave the central tower, one after the other.
      [0xffc062, 0x6dffb8, 0xff8fa8].forEach((color, i) => {
        window.setTimeout(() => atmosphere.pulse.send(0, 0, color, 1500, 12, 1.2), 2500 + i * 2600);
      });
      sky.release();
      sound.audio.finale();
      toast('The city is awake', 'Stay as long as you like.', true);
    },
    mirror: (garden, { x, z }, solved) => {
      riddles.update(0, x, z);
      sound.audio.control('mirror', garden.traced.open.size, { x, y: garden.y + 1.5, z });
      if (!solved) return;
      const { spec, done, extra, over } = garden;
      sound.audio.bloomFull();
      atmosphere.pulse.send(spec.x, spec.z, 0x9fe8ff, done ? 420 : 160, done ? 6 : 3.5, 0.9);
      effects.burst(spec.x, garden.y, spec.z, 40);
      life.crowd.celebrate(spec.x, spec.z, 90, 40);
      // The crystal of the first riddles has a message of its own.
      if (over) toast('Nothing left to solve', `The ${spec.name} bows to you.`, true);
      else if (extra > 0) toast('Solved', 'The garden thanks you with a seed.');
      else if (done) toast(`${spec.name} shines`, 'Harder riddles follow, if you like.', true);
    },
    helped: (garden, mirror) => {
      if (mirror === undefined) {
        toast('Take your time', 'The garden shows you a mirror when you have tried for a while.');
        return;
      }
      toast('Turn this one', 'It sparkles, and a dashed blue ring marks it on the plan.');
      const { x, z } = garden.place(garden.riddle.mirrors[mirror]!);
      motion.spark(x, garden.y + 1.7, z, 0xffd27a, 1.4);
      sound.audio.seed(2);
    },
    rearranged: ({ id, spec: { x, z } }) => {
      setPosts(id);
      sound.audio.control('turbine', 0, { x, y: player.position.y, z });
    },
    learned: () => sound.audio.move('learn'),
    pruned: () => sound.audio.move('prune'),
    crystal: ({ title }, first) => {
      const { crystals } = director.progress;
      const { x, y, z } = player.position;
      motion.spark(x, y + 1.3, z, 0x9fe8ff, first ? 1.8 : 1);
      sound.audio.move('crystal');
      events.emit('crystal', { title, crystals, first });
      hush = first ? 14 : 8;
    },
    thrown: (flight) => {
      moves.throw(flight);
      sound.audio.move('throw');
    },
    whistle: () => {
      sound.audio.move('whistle');
      const seeds = goals.seeds.filter(
        ({ id, x, y, z }) =>
          !director.progress.seeds.has(id) && y - city.plan.height.sample(x, z) < 1.6,
      );
      if (!life.couriers.call(player.position, input.yaw, seeds)) {
        toast('No answer', 'Another drone is already on its way with you.');
      }
    },
    blocked: () => {
      sound.audio.move('nothing');
      toast('No way up here', 'Something hangs over this flower.');
    },
    lesson: (_, last) => {
      sound.audio.seed(last ? 6 : 2);
      if (last)
        toast(
          'The city is yours',
          'The golden mark suggests what to do next. Or go wherever you like.',
          true,
        );
    },
    gear: (gear) => {
      sound.audio.bloomFull();
      const { x, y, z } = player.position;
      motion.spark(x, y + 1.2, z, 0xffd27a, 1.6);
      // The next lesson tells whose bicycle it is.
      if (gear === 'glider') toast('Your wing', 'It has waited up here for somebody who dares.');
    },
    lift: () => sound.audio.tramBell(),
    letter: (letter) => letters.push({ letter, wait: LETTER_WAIT }),
    travel: ({ x, z }) => {
      const here = DISTRICTS.find((d) => Math.hypot(d.x - x, d.z - z) < d.square * 1.5)?.id;
      events.emit(
        'travel',
        DISTRICTS.filter(({ id }) => id !== here).map(({ id, name }) => ({ id, name })),
      );
    },
  });
  /** Pieces of a light garden stop the player. Nobody may stand where a new one grows. */
  const setPosts = (id: string): void => {
    const garden = director.gardens.list.find((other) => other.id === id)!;
    const posts = garden.posts();
    physics.setPosts(id, posts, POST);
    const { x, y, z } = player.position;
    for (const post of posts) {
      const dx = x - post.x;
      const dz = z - post.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 0.9 || Math.abs(y - post.y) > 2) continue;
      const share = distance > 0.01 ? 0.95 / distance - 1 : 0;
      player.shift(distance > 0.01 ? dx * share : 0.95, 0, dz * share);
    }
  };
  const day = new DayCycle();
  let { time } = options.settings;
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
  onProgress({ value: 0.48, label: 'Weaving stone, leaves and moss' });
  city.request(player.position.x, player.position.z, START_CHUNKS);
  /** The light lines of all towers glow by day once the solar array runs. */
  const gridPower = uniform(director.progress.sites.has('solar') ? 1 : 0).setGroup(renderGroup);
  const { surfaces, growing } = await painted;
  const library = { ...growing, awake };
  const fields = createFieldTexture(city.plan);
  const greens = createGreenTexture(city.plan);
  const structures = surfaces.createSurfaceMaterial({
    awake,
    dusk: atmosphere.dusk,
    power: gridPower,
  });
  city.setMaterials({
    terrain: createTerrainMaterial({
      surfaces,
      fields,
      greens,
      awake,
      dusk: atmosphere.dusk,
    }),
    structures,
  });
  const plants = new PlantField(library, { detail: preset.plants });
  plants.sun.value = atmosphere.sunDirection.value;
  const shadowCull = new ShadowCull(camera, atmosphere.sunDirection.value, SHADOW_REACH);
  const grass = new GrassField(renderer, city.plan, {
    awake,
    density: preset.grass,
    fields,
    greens,
  });
  /** Crowns of the trees in each chunk. They hide the motifs of postcards. */
  const crowns = new Map<number, ReturnType<typeof crownsOf>>();
  city.onPlants = (key, placements) => {
    plants.setChunk(key, placements);
    crowns.set(key, crownsOf(placements));
    physics.setTrunks(key, trunksOf(placements));
  };
  const lamps = new LampLight(city.plan, fields, awake, atmosphere.dusk);
  scene.add(plants.group, grass.group, lamps);
  scene.add(createSignTexts(city.plan.furniture), createStreetPlates(city.plan));
  camera.layers.enable(GRASS_LAYER);
  camera.layers.enable(NEAR_LAYER);
  const view = new GoalView(director);
  const effects = new Effects(fields, (place) => bloom.at(place), atmosphere.dusk, goals.seeds);
  for (const id of director.progress.seeds) effects.hideSeed(id);
  const riddles = new RiddleView(director.gardens);
  for (const { id } of director.gardens.list) setPosts(id);
  const sky = new SkyLife(director, fields, atmosphere.dusk);
  const signs = new BlossomSigns(city.plan, atmosphere.dusk);
  signs.show(director.progress.fullDistricts, true);
  const drops = new DropView(director.drops, atmosphere.dusk);
  for (const id of director.progress.drops) if (director.drops[id]) drops.take(id, true);
  const gear = new Gear(atmosphere.dusk);
  const motion = new Motion();
  const moves = new MoveView(atmosphere.dusk);
  const turbines = new HillTurbines(city.plan);
  const elevator = createSpaceElevator(atmosphere);
  const steam = new Steam(city.plan.lots, atmosphere.dusk);
  scene.add(
    sky.group,
    signs.mesh,
    effects.group,
    steam.mesh,
    gear.group,
    motion.group,
    moves.group,
    drops.mesh,
    turbines.group,
    elevator,
  );
  const life = new CityLife(renderer, city.plan, {
    awake: (place) => bloom.at(place),
    dusk: atmosphere.dusk,
    structures,
    amount: preset.life,
  });
  // The sky port is no part of a chunk, so its plants get a key that no chunk has.
  plants.setChunk(-1, life.port.plants);
  director.sees = (from, to) => {
    const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const far = Math.hypot(dx, dy, dz) || 1;
    return physics.ray(from.x, from.y, from.z, dx / far, dy / far, dz / far, far - 1) === null;
  };
  life.couriers.onVisit = (leads) => {
    sound.audio.drop(leads ? 7 : 0);
    if (leads) toast('Follow the drone', 'It heard you, and knows a seed that nobody has found.');
    else
      toast('The drone shakes its head', 'It knows no seeds around here. Whistle somewhere else.');
  };
  const neighbourhood = new Neighbourhood({
    plan: city.plan,
    free: life.free,
    crowd: life.crowd,
    couriers: life.couriers,
    progress: director.progress,
    motion,
    play: (kind, place, value) => sound.audio.wish(kind, place, value),
    toast,
    granted: (_, all) => {
      director.save(input.yaw);
      if (all) toast('A friend of the whole city', 'Everybody knows your name now.', true);
    },
  });
  const { wishes } = neighbourhood;
  scene.add(neighbourhood.things);
  /** The room in the foot of the Solar Lily, with the model of the city. */
  const lily = new Hall(city.plan.height.sample(0, 0));
  const lilyView = new LilyView(city.plan.height.sample(0, 0), goals, bloom, atmosphere.dusk);
  scene.add(lilyView.group);
  const roomGlass = new RoomGlass(city.plan.lots);
  const lobbyGlass = new LobbyGlass(city.plan.lots);
  scene.add(roomGlass.group, lobbyGlass.group);
  /** The place that the compass points at, and the light that runs there. */
  let aim: { x: number; y: number; z: number } | undefined;
  /** A place that the player has marked on the map. */
  let mark: { x: number; y: number; z: number } | undefined;
  const lead = new Lead(new Ways(city.plan), city.plan);
  const leadLight = new LeadLight();
  scene.add(leadLight.group);
  life.birds.onScare = (place, count) => sound.audio.flutter(place, count);
  // Nobody walks through what carries the levers and wheels of the riddles.
  const solid = (id: SiteId, places: readonly { x: number; z: number }[], radius: number): void => {
    const { x, z } = SITES.find((site) => site.id === id)!;
    const y = city.plan.height.sample(x, z);
    physics.setPosts(
      `posts-${id}`,
      places.map((place) => ({ x: x + place.x, y, z: z + place.z })),
      radius,
    );
  };
  solid('tram', [...DESKS, ...LEVERS], 0.2);
  solid(
    'solar',
    SOLAR_NODES.slice(1, 5).map(([x, z]) => ({ x, z })),
    0.16,
  );
  solid(
    'wind',
    [
      ...CLAMPS.map((angle) => ({ x: Math.cos(angle) * CLAMP, z: Math.sin(angle) * CLAMP })),
      { x: HEAD_CONTROL[0], z: HEAD_CONTROL[1] },
    ],
    0.3,
  );
  solid(
    'water',
    VALVES.map(([x, z]) => ({ x, z })),
    0.3,
  );
  view.shunting.onRoll = (place, seconds) => sound.audio.wagonRolls(place, seconds);
  view.shunting.onStop = (place, touches, right) => {
    sound.audio.wagonStops(place, touches ? 0.5 : 0.22);
    if (right) sound.audio.seed(director.tram.coupled * 2, place);
  };
  /** The way to the space elevator, which opens after the finale. */
  const harbour: Harbour = new Harbour(
    player,
    () => ({ awake: director.progress.sites.size, finale: director.progress.finale }),
    (x, z) => physics.surround(x, z),
    {
      train: (event, inside) => {
        if (event === 'close' || (event === 'depart' && !inside)) sound.audio.tramBell();
      },
      climb: () => sound.audio.tramBell(),
      clear: () => sound.audio.heights?.arrive(),
      arrive: (place, first) => {
        if (place === 'pier') toast('Southern Pier', 'The city has kept your lamps on.');
        else if (place === 'island')
          toast('Space Elevator', first ? 'The end of the sea line, and the first step up.' : '');
        else {
          director.keepElevator({ ...harbour.save }, input.yaw);
          if (first) toast('The garden in the sky', 'Somebody has waited for you.', true);
          else toast('The garden in the sky');
        }
      },
      planted: () => {
        sound.audio.heights?.plant();
        director.keepElevator({ ...harbour.save }, input.yaw);
        toast('The last seed is planted', 'Now look down.', true);
        hush = 60;
      },
      answered: () => events.emit('finished', undefined),
      say: (name, text) => {
        sound.audio.uiClick();
        toast(name, text);
      },
      far: () =>
        toast(
          'Too far to swim',
          director.progress.finale
            ? 'The sea line runs again. It starts at the Southern Pier, at the beach behind you.'
            : 'The sea line goes there, once all five sites are awake. It starts at the Southern Pier.',
        ),
      step: (surface) => sound.audio.footstep(surface, 0.35),
      jump: () => sound.audio.footstep('stone', 0.3),
      land: () => sound.audio.footstep('stone', 0.5),
      leap: () => rig.cut(),
    },
  );
  harbour.load(director.progress.elevator);
  sound.audio.journey = harbour.sound;
  addPier(physics);
  addDecks(physics, goals.decks);
  const movers = new Movers(physics, [
    ...life.vehicles,
    ...view.shunting.bodies,
    ...harbour.bodies,
  ]);
  const ride = new Ride(
    life.trams,
    planStations(city.plan),
    player,
    (x, z) => physics.surround(x, z),
    {
      tram: (event, _place, inside) => {
        if (event === 'close' || (event === 'depart' && !inside)) sound.audio.tramBell();
      },
      // The prompt already names the next stop on the way.
      next: (name, arrived) => {
        if (arrived) toast(name);
      },
      footstep: () => sound.audio.footstep('wood', 0.35),
    },
  );
  const portSolids = new PortSolids(physics, portGround(city.plan));
  let flights = 0;
  const voyage = new Voyage(
    life.airline,
    portGround(city.plan),
    player,
    (x, z) => physics.surround(x, z),
    {
      ship: (event) => {
        if (event === 'arrive' || event === 'depart') sound.audio.tramBell();
      },
      board: (on) => {
        if (on && flights++ === 0) {
          toast('Welcome on board', 'A round over the city takes about six minutes.', true);
        }
      },
      sight: ({ title, text }) => toast(title, text),
      lift: () => sound.audio.tramBell(),
      footstep: () => sound.audio.footstep('wood', 0.35),
    },
  );
  const waterSite = SITES.find(({ id }) => id === 'water')!;
  const cistern = new Cistern(
    city.plan.height.sample(waterSite.x, waterSite.z),
    player,
    () => director.progress.sites.has('water'),
    (x, z) => physics.surround(x, z),
    {
      lift: () => sound.audio.tramBell(),
      arrive: (down) => {
        if (down && !cistern.choir.solved && cistern.choir.tries === 0)
          toast('The old cistern', 'It is older than the city above it.', true);
      },
      touch: (stone, result, dark) => {
        const { midi, rings } = STONES[stone]!;
        const place = cistern.placeOf(stone);
        hall?.strike(stone, result === 'sings');
        if (result === 'sings') sound.audio.cave?.stone(midi, rings, place);
        else sound.audio.cave?.mute(midi, place);
        if (result === 'sings') director.keepCistern(cistern.save(), input.yaw);
        for (const i of dark) {
          window.setTimeout(() => sound.audio.cave?.mute(STONES[i]!.midi, cistern.placeOf(i)), 700);
          toast(`The ${STONES[i]!.name} stone has gone dark`);
        }
      },
      hush: () => {
        sound.audio.cave?.hush();
        director.keepCistern(cistern.save(), input.yaw);
      },
      solved: () => {
        hall?.wake();
        sound.audio.cave?.chord(STONES.map(({ midi }) => midi));
        toast('All six glow at once', 'The hall remembers its song.', true);
        // The letter waits until the seeds have arrived.
        for (const letter of letters) letter.wait += LETTER_WAIT;
      },
      step: (surface) =>
        sound.audio.cave?.step(surface === 'water', Math.min(1, player.groundSpeed / 8)),
      splash: () => {
        hall?.wade(cistern.feet.x, cistern.feet.z, 1);
        sound.audio.cave?.step(true, 1);
      },
      jump: () => sound.audio.jump(),
      land: (speed) => {
        rig.land(speed);
        sound.audio.land(speed / 20);
      },
    },
  );
  cistern.load(director.progress.cistern);
  addLiftHead(physics, cistern.ground);
  const liftHead = new LiftHead(cistern.ground, structures, atmosphere.dusk);
  scene.add(liftHead.group);
  /** The hall is built when somebody comes near its lift, because most of the time nobody needs it. */
  let hall: HallView | undefined;
  let digging = false;
  const dig = async (): Promise<void> => {
    digging = true;
    const built = new HallView(
      renderer,
      camera,
      surfaces,
      cistern.ground,
      await loadHall(),
      {
        occlusion: preset.occlusion,
        shafts: preset.shafts,
        bloom: preset.bloom,
        effectScale: preset.effects,
      },
      {
        drop: (x, z) =>
          sound.audio.cave?.drop({
            x: cistern.origin.x + x,
            y: cistern.origin.y,
            z: cistern.origin.z + z,
          }),
        seed: (index) => {
          sound.audio.seed(index + 1);
          if (index === 2)
            toast('Three seeds from the bud', `You carry ${director.progress.carried} now.`);
        },
      },
    );
    await built.prepare();
    built.settle(cistern.choir);
    hall = built;
    // The effects are built with the first picture. The lift is in complete darkness then.
    cistern.ready = true;
  };

  /** The hall of living roots, far below the Solar Lily. */
  const lilyGround = city.plan.height.sample(0, 0);
  /** A place of the root hall in the world, for sounds. */
  const amid = (x: number, y: number, z: number): Place => ({
    x: roots.origin.x + x,
    y: roots.origin.y + y,
    z: roots.origin.z + z,
  });
  const atIsland = (island: number): Place => {
    const { x, z } = roots.paths.ground.islands[island]!;
    return amid(x, ISLAND.y + 1, z);
  };
  const roots: Roots = new Roots(
    lilyGround,
    player,
    () => director.progress.sites.has('garden'),
    (x, z) => physics.surround(x, z),
    {
      lift: (down) => sound.audio.roots?.lift(down),
      arrive: (down) => {
        if (down && roots.solved === 0 && roots.walk.asleep)
          toast(
            'The roots of the Lily',
            'All that the Lily gives the city begins down here.',
            true,
          );
      },
      take: (island) => sound.audio.roots?.take(atIsland(island)),
      rest: () => sound.audio.roots?.rest(),
      cross: (root, step, of) => {
        const { a, b } = roots.walk.level.roots[root]!;
        const [from, to] = [atIsland(a), atIsland(b)];
        sound.audio.roots?.bloom(roots.level, step, of, {
          x: (from.x + to.x) / 2,
          y: from.y + 2,
          z: (from.z + to.z) / 2,
        });
      },
      stuck: () => sound.audio.roots?.stuck(),
      solved: (level, first) => {
        const strands = ROOT_LEVELS[level]!.roots.reduce((sum, root) => sum + root.strands, 0);
        sound.audio.roots?.finale(level, strands);
        if (!first) return;
        if (level + 1 === MAIN_ROOTS)
          toast(
            'The Lily drinks again',
            'One light crystal for you. From now on, light runs up the Lily in the city.',
            true,
          );
        else if (level >= MAIN_ROOTS) {
          sound.audio.seed(level - MAIN_ROOTS + 1);
          toast('All roots bloom', 'A seed was hidden in the last bud.', true);
        } else toast('All roots bloom', 'Their light runs up to the city.', true);
      },
      carry: () => sound.audio.roots?.carry(),
      rise: () => sound.audio.roots?.rise(),
      keep: () => director.keepRoots(roots.save(), input.yaw),
      step: (surface) => {
        const strength = Math.min(1, player.groundSpeed / 8);
        if (surface === 'wood') sound.audio.roots?.step(strength);
        else sound.audio.cave?.step(false, strength);
      },
      jump: () => sound.audio.jump(),
      land: (speed) => {
        rig.land(speed);
        sound.audio.land(speed / 20);
        const { x, z } = roots.feet;
        rootsView?.touch(x, z, 0.8);
      },
    },
  );
  roots.load(director.progress.roots);
  const rootsHead = new RootsHead(lilyGround + FLOOR_LEVEL, structures);
  /** Waves of light on the lily for whoever has woken its roots. */
  const lilySign = new LilySign(lilyGround);
  scene.add(rootsHead.group, lilySign.mesh);
  /** Built when somebody comes near the plate, like the old cistern. */
  let rootsView: RootsView | undefined;
  let sinking = false;
  const sink = async (): Promise<void> => {
    sinking = true;
    const built = new RootsView(renderer, camera, surfaces, roots.origin, await loadRoots(), {
      occlusion: preset.occlusion,
      shafts: preset.shafts,
      bloom: preset.bloom,
      effectScale: preset.effects,
    });
    await built.prepare();
    built.settle(roots);
    rootsView = built;
    roots.ready = true;
  };

  /** Trams, airships and the lift of the cistern take turns with the player. */
  const carrier = (): Ride | Voyage | Cistern | Harbour =>
    harbour.inside || (harbour.prompt !== '' && !ride.inside && !voyage.inside && !cistern.inside)
      ? harbour
      : groundCarrier();
  const groundCarrier = (): Ride | Voyage | Cistern =>
    cistern.inside || (!ride.inside && !voyage.inside && cistern.prompt !== '')
      ? cistern
      : cityCarrier();
  const cityCarrier = (): Ride | Voyage =>
    voyage.inside || (!ride.inside && voyage.prompt !== '') ? voyage : ride;
  player.cabin = {
    get inside() {
      return ride.inside || voyage.inside || cistern.inside || harbour.inside || roots.inside;
    },
    step: (delta, intent, yaw) =>
      roots.step(delta, intent, yaw) ||
      harbour.step(delta, intent, yaw) ||
      cistern.step(delta, intent, yaw) ||
      ride.step(delta, intent, yaw) ||
      voyage.step(delta, intent, yaw),
  };
  // Every tram has three sections. The one in the middle carries the sound.
  sound.follow(life.vehicles.filter(({ kind }, i) => kind === 'tram' && i % 3 === 1));
  /** Trams start to run when their site is restored. */
  let power = director.progress.sites.has('tram') ? 1 : 0;
  let passenger = false;
  scene.add(life.group);
  const prepass = createPrepass(scene, camera);
  const wake = new Wake();
  const water = createWater(atmosphere, {
    steps: 26,
    depth: prepass.depth as never,
    awake,
    wake,
  });
  const underwater = new Underwater(city.plan, atmosphere, prepass.depth as never, awake);
  scene.add(underwater.group);
  const beacon = new Beacon();
  scene.add(view.group, riddles.group, beacon.group, water);
  const harbourView = new HarbourView(harbour, {
    structures,
    dusk: atmosphere.dusk,
    plants,
    actors: life.actors,
    far: elevator,
    water,
    ground: (x, z) => city.plan.height.sample(x, z),
    prepare: () => pipeline.compileRest(renderer),
  });
  scene.add(harbourView.group);
  /** The garden above the clouds is built on the way over the sea. */
  let orbit: OrbitView | undefined;
  let raising = false;
  const raise = async (): Promise<void> => {
    raising = true;
    const built = new OrbitView(
      renderer,
      camera,
      surfaces,
      library,
      city.plan,
      harbour,
      await loadPart('sky'),
      {
        occlusion: preset.occlusion,
        bloom: preset.bloom,
        effectScale: preset.effects,
        shadows: preset.shadowSize,
        plants: preset.plants,
      },
    );
    await built.prepare();
    built.settle(harbour.save.planted);
    orbit = built;
    harbour.ready = true;
  };
  const off = new URLSearchParams(window.location.search).get('off')?.split(',') ?? [];
  const pipeline = new Pipeline(renderer, scene, camera, prepass, atmosphere, {
    occlusion: preset.occlusion && !off.includes('occlusion'),
    shafts: preset.shafts && !off.includes('shafts'),
    bloom: preset.bloom && !off.includes('bloom'),
    sharedDepth: !off.includes('depth'),
    effectScale: preset.effects,
    awake,
  });

  /** Summer showers, and what they look like. */
  const weather = new Weather(Date.now());
  weather.enabled = options.settings.showers;
  const weatherView = new WeatherView(renderer, scene, atmosphere, prepass, fields);
  scene.add(weatherView.group);
  let roofAt = 0;
  /** No shower disturbs the lessons, a riddle, a wish or the ways out of the city. */
  const mayRain = (): boolean =>
    lessonsOver() &&
    intro === 0 &&
    !photo.on &&
    !cinema.running &&
    !cistern.inside &&
    !harbour.away &&
    !roots.inside &&
    !wishes.shown(player.position, false) &&
    !director.puzzling;

  /** Somebody the player could talk to now. */
  let resident: Resident | undefined;
  /** A messenger drone that waits in front of the player. */
  let courier: Courier | undefined;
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

  const cinema = new Cinema();
  /** What the camera has to fly around when it rises. */
  const high = city.plan.lots
    .filter(({ floors }) => floors > 5)
    .map(({ x, y, z, width, depth }) => ({ x, y, z, reach: Math.hypot(width, depth) / 2 }));
  const lessonsOver = (): boolean => director.lessons.finished;
  let debug: DebugApi | undefined;
  let forcedDusk: number | undefined;
  const photo = new PhotoCamera({
    ground: (x, z) => {
      if (harbour.away) return harbour.floor(x, z);
      if (roots.deep)
        return roots.origin.y + Math.max(0.1, shoreAt(x - roots.origin.x, z - roots.origin.z));
      const height = city.plan.height.sample(x, z);
      // A diver takes pictures below the surface.
      if (!cistern.deep) return player.diving ? height : Math.max(0, height);
      const { origin } = cistern;
      return origin.y + Math.max(WATER, floorAt(x - origin.x, z - origin.z));
    },
    ray: (x, y, z, dx, dy, dz, max) => {
      if (harbour.away) return null;
      if (roots.deep) {
        const { x: ox, y: oy, z: oz } = roots.origin;
        return rootsRay([x - ox, y - oy, z - oz], [dx, dy, dz], max);
      }
      if (!cistern.deep) return physics.ray(x, y, z, dx, dy, dz, max);
      const { origin } = cistern;
      const from = { x: x - origin.x, y: y - origin.y, z: z - origin.z };
      return hallRay(from, { x: dx, y: dy, z: dz }, max);
    },
  });
  let shade = 0;
  let blending = false;
  /** True until the next frame has been drawn and can be saved. */
  let snap = false;
  let taken = 0;
  let photoKey = '';
  const album = new Album(window.localStorage);
  let motif: Motif | undefined;
  const pose: ShipPose = { x: 0, y: 0, z: 0, yaw: 0 };
  const solarTower = SITES.find(({ id }) => id === 'solar')!;
  const windTower = SITES.find(({ id }) => id === 'wind')!;
  const above = ({ x, z }: { x: number; z: number }, up: number): Place => ({
    x,
    y: city.plan.height.sample(x, z) + up,
    z,
  });
  /** What postcards can show, and where it is right now. */
  const subjects: Subjects = {
    elevator: () => [{ x: ELEVATOR.x, y: 430, z: ELEVATOR.z }],
    *whale() {
      for (const ship of life.airline.ships) yield life.airline.pose(ship, pose);
    },
    drone: () => life.couriers.drones,
    ducks: () => life.ducks.critters.filter(({ species }) => species === 2),
    // The grass hides those that fly low.
    butterfly: () =>
      life.butterflies.critters.filter(({ x, y, z }) => y - city.plan.height.sample(x, z) > 0.75),
    bridge: () =>
      city.plan.crossings.filter(({ kind }) => kind === 'moon').map((place) => above(place, 3)),
    ring: () => director.rings,
    tram: () =>
      life.vehicles
        .filter(({ kind, speed }) => kind.startsWith('tram') && Math.abs(speed) > 1)
        .map(({ x, y, z }) => ({ x, y: y + 1.6, z })),
    lotus: () =>
      director.progress.sites.has('solar')
        ? [above({ x: solarTower.x + 19.5, z: solarTower.z - 13 }, 17)]
        : [],
    turbine: () => (director.progress.sites.has('wind') ? [above(windTower, 46)] : []),
    city: () => [{ x: 0, y: 190, z: 0 }],
    evening: () => [{ x: 0, y: 130, z: 0 }],
    fish: () => life.shoals.critters.filter(({ scale }) => scale > 0),
    sand: () =>
      city.plan.furniture.filter(({ kind }) => kind === 'sandcity').map((it) => above(it, 0.4)),
    hall: () => [cistern.origin],
    rainbow: () => weatherView.bowPlaces(camera.position),
  };
  /** Walls and earth hide the whole city from the hall below it. */
  const hallOnly = {
    ...(Object.fromEntries(MOTIFS.map(({ id }) => [id, () => []])) as unknown as Subjects),
    hall: subjects.hall,
  };
  /** Distance to the first crown of a tree on the way, or null. */
  const crownBetween = (from: Place, way: Place, far: number): number | null => {
    let first: number | null = null;
    for (const trees of crowns.values()) {
      for (const { x, y, z, radius } of trees) {
        const [dx, dy, dz] = [x - from.x, y - from.y, z - from.z];
        const along = dx * way.x + dy * way.y + dz * way.z;
        if (along < 0 || along > (first ?? far)) continue;
        if (dx * dx + dy * dy + dz * dz - along * along < radius * radius) first = along;
      }
    }
    return first;
  };
  const findMotif = (): Motif | undefined =>
    motifIn(
      {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        yaw: camera.rotation.y,
        pitch: camera.rotation.x,
        fov: (camera.fov * Math.PI) / 180,
        aspect: camera.aspect,
        dusk: atmosphere.dusk.value,
      },
      cistern.deep ? hallOnly : subjects,
      director.progress.cards,
      (from, to, distance) => {
        const x = (to.x - from.x) / distance;
        const y = (to.y - from.y) / distance;
        const z = (to.z - from.z) / distance;
        const wall = physics.ray(from.x, from.y, from.z, x, y, z, Math.min(distance, 400));
        return wall ?? crownBetween(from, { x, y, z }, Math.min(distance, 150));
      },
    );
  let lookIn = 0;
  let seenFor = 0;
  let tipIn = 45;
  const suggested = new Set<MotifId>();
  /** Looks for motifs a few times per second, and now and then tells players without a camera. */
  const watchMotifs = (delta: number): void => {
    tipIn -= delta;
    if ((lookIn -= delta) > 0) return;
    lookIn = 0.25;
    const next =
      photo.on || (tipIn <= 0 && lessonsOver() && !cinema.running && !director.busy)
        ? findMotif()
        : undefined;
    seenFor = next && next === motif ? seenFor + 0.25 : 0;
    motif = next;
    if (photo.on || !motif || director.progress.cards.has(motif.id) || seenFor < 0.75) return;
    // Once is enough for each motif. Whoever didn't want it then doesn't want to hear it again.
    if (suggested.has(motif.id)) return;
    suggested.add(motif.id);
    tipIn = 200;
    toast(`A good motif: ${motif.title}`, 'Press P for photo mode and take a postcard.');
  };
  const takeCard = (): void => {
    const { cards } = director.progress;
    // Whoever turns quickly may have lost it since the last look.
    motif = findMotif();
    if (!motif || cards.has(motif.id)) return;
    cards.add(motif.id);
    album.keep(motif.id, canvas);
    director.save(input.yaw);
    sound.audio.bloomFull();
    if (cards.size === MOTIFS.length) {
      toast('The album is full', 'Your pictures hang in every kitchen of the city now.', true);
    } else
      toast(`Postcard: ${motif.title}`, 'Somebody will be happy about it, and sends you a seed.');
  };
  const publishPhoto = (): void => {
    const state = photo.on
      ? {
          lens: photo.lens,
          light: photo.lightName,
          taken,
          motif: motif && { title: motif.title, fresh: !director.progress.cards.has(motif.id) },
        }
      : undefined;
    const key = JSON.stringify(state) ?? '';
    if (key === photoKey) return;
    photoKey = key;
    events.emit('photo', state);
  };
  /** Only right after drawing the canvas still holds the picture. */
  const savePicture = (): void => {
    snap = false;
    taken++;
    takeCard();
    sound.audio.shutter();
    canvas.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `solarpunk-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.png`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    });
  };
  const closePhoto = (): void => {
    if (!photo.on) return;
    photo.close();
    blending = true;
    rig.cut();
    publishPhoto();
  };
  /** 1 while the title is shown, then falling to 0 while the camera sinks to eye level. */
  let intro = 1;
  /** True once every part of the city has been shown. */
  let complete = false;
  let hudAt = 0;
  let hudKey = '';

  /** Moves from the skill tree that need the right moment. */
  const offerNow = (): HudState['offer'] => {
    if (player.edge(input.yaw, input.pitch)) return { action: 'reach', text: 'Vine', ready: true };
    if (player.mode !== 'glide' || !director.progress.skills.has('petals')) return undefined;
    return { action: 'use', text: 'Petals', ready: player.petalsReady };
  };

  const publishHud = (now: number): void => {
    if (!running) return;
    const { lessons } = director;
    /** Below the ground or out at sea, nothing of the city matters. */
    const apart = cistern.inside || harbour.inside || roots.inside;
    const wish =
      apart || !lessons.finished ? undefined : wishes.shown(player.position, director.busy);
    const call = apart || wish ? undefined : harbour.invitation;
    const own = apart || wish || !lessons.finished ? undefined : mark;
    if (own && Math.hypot(own.x - player.position.x, own.z - player.position.z) < 9) {
      mark = undefined;
      sound.audio.uiClick();
      toast('Your mark', 'You are there.');
    }
    const goal = apart
      ? harbour.goal
      : own
        ? own
        : wish
          ? wish.goal
          : (director.goal ?? (director.objective ? undefined : call?.place));
    aim = goal;
    const { x: px, y: py, z: pz } = player.position;
    // One goal is enough while the player learns.
    const hints: { kind: string; x: number; z: number; distance: number }[] = [
      ...(goal
        ? [{ kind: own ? 'mark' : 'goal', ...goal, distance: Math.hypot(goal.x - px, goal.z - pz) }]
        : []),
      // One goal is enough while the player learns.
      ...(lessons.finished && !apart
        ? director.hints().filter(({ x, z }) => !goal || Math.hypot(x - goal.x, z - goal.z) > 1)
        : []),
      ...(lessons.finished && !apart ? neighbourhood.near(player.position) : []),
    ];
    const marks: CompassMark[] = hints.map(({ kind, x, z, distance }) => {
      const angle = input.yaw - Math.atan2(px - x, pz - z);
      return { kind, distance, bearing: Math.atan2(Math.sin(angle), Math.cos(angle)) };
    });
    events.emit('compass', {
      yaw: input.yaw,
      marks,
      goal: goalMark(camera, goal, py, own !== undefined),
    });
    if (now - hudAt < 100) return;
    hudAt = now;
    const { progress } = director;
    const cabin = roots.inside || roots.prompt !== '' ? roots : carrier();
    const guide = cabin.inside ? cabin.prompt : director.prompt || cabin.prompt;
    const prompt =
      guide ||
      wish?.prompt ||
      (courier
        ? 'Ask the drone for a seed'
        : listens(resident)
          ? 'Say hello'
          : apart
            ? ''
            : lily.prompt);
    const passive =
      (guide === cabin.prompt && guide !== '' && !cabin.usable) ||
      (guide === director.prompt && !director.works);
    const riddle = apart ? undefined : riddlePlan(director, input.yaw);
    // The tasks of the city wait outside.
    const indoors = (sound.audio.house?.inside ?? 0) > 0.5;
    const lesson = apart ? undefined : lessons.current;
    const landed = director.landed && player.grounded && lessons.progress < 1;
    const next = {
      prompt,
      usable: !passive,
      second: guide === director.prompt && !apart ? director.second : '',
      seeds: progress.seeds.size,
      carried: progress.carried - (hall?.waiting ?? 0),
      growth: progress.growth,
      hearts: progress.hearts.size,
      heartTotal: goals.hearts.length,
      sites: [...progress.sites],
      canSense: progress.has('sense'),
      deep: cistern.deep || roots.deep,
      rings: progress.rings.size,
      ringTotal: director.rings.length,
      run: director.run && {
        rings: director.run.rings,
        time: director.run.seconds.toFixed(1),
      },
      climbed: Math.floor(player.climbed),
      // The plan of a light garden brings its own hint.
      objective: roots.inside
        ? roots.objective
        : cistern.inside
          ? cistern.objective
          : harbour.inside
            ? harbour.objective
            : riddle || !lessons.finished
              ? undefined
              : wish
                ? {
                    title: wish.title,
                    text: wish.text,
                    state: wish.state,
                    stays: true,
                    help: wish.help !== undefined && wish.silent !== true,
                  }
                : indoors
                  ? undefined
                  : (director.objective ?? call),
      lesson: lesson && {
        id: lesson.id,
        title: lesson.title,
        text: landed ? LANDED : lesson.text,
        keys: landed ? ['use'] : [...lesson.keys],
        progress: Math.round(lessons.progress * 50) / 50,
        step: lessons.step,
        steps: LESSONS.length,
      },
      scene: cinema.running,
      device: input.device,
      crystals: progress.crystals,
      learnable: !cistern.inside && !roots.inside && canLearn(progress.skills, progress.crystals),
      offer: cistern.inside || roots.inside ? undefined : offerNow(),
      riddle,
      roots: roots.place === 'below' ? rootPlan(roots, input.yaw) : undefined,
    };
    const key = JSON.stringify(next);
    if (key === hudKey) return;
    hudKey = key;
    events.emit('hud', next);
  };

  life.found = (seed) => director.progress.seeds.has(seed);
  const follow = (drone: Courier): void => {
    // Only seeds that can be reached on foot, because the drone leads along the ground.
    const seeds = goals.seeds.filter(
      ({ id, x, y, z }) =>
        !director.progress.seeds.has(id) && y - city.plan.height.sample(x, z) < 1.6,
    );
    const leads = life.couriers.ask(drone, seeds);
    sound.audio.drop(leads ? 7 : 0);
    if (leads)
      toast('Follow the drone', 'It knows a seed that nobody has picked up. It waits for you.');
    else toast('The drone shakes its head', 'It knows no more seeds around here. Ask another one.');
  };
  /** How often the player has talked to the host of an open house. */
  const visits = new Map<Resident, number>();
  /** Hosts have more to say, so nobody waits until they are done with waving. */
  const listens = (r: Resident | undefined): boolean =>
    r !== undefined && (r.talk === 0 || (r.host !== undefined && r.talk < 3.6));
  /** People who have given all their sun drops. */
  const thanked = new Set<Resident>();
  /** Lets somebody say a text with their own voice. */
  const utter = ({ look, seed, x, y, z }: Resident, text: string, level = 1): void => {
    const throat = throatOf(BODIES[look.body] ?? 'lean', look.stoop > 0, seed);
    sound.audio.speak(text, throat, { x, y: y + 1.55 * look.scale, z }, seed, level);
  };
  const chatter = new Chatter(new Random(311));
  const talk = (person: Resident): void => {
    const { x, z } = player.position;
    const { progress } = director;
    life.crowd.greet(person, player.position);
    if (person.neighbour === 'mira') {
      const all = { hearts: goals.hearts.length, seeds: goals.seeds.length };
      const words = keeperLine(progress, all, talks++);
      utter(person, words);
      toast('Mira, keeper of the model', words);
      return;
    }
    if (person.host) {
      const { kind, index } = person.host;
      const times = visits.get(person) ?? 0;
      visits.set(person, times + 1);
      const host = hostOf(kind, index);
      const { sites } = director.progress;
      const { title, words } = hostLine(host, times, director.bloom.at(x, z), sites);
      utter(person, words);
      toast(title, words);
      return;
    }
    const wished = lessonsOver() ? neighbourhood.talk(person) : undefined;
    if (wished) {
      if (wished.line) {
        utter(person, wished.line);
        toast(wished.name, wished.line);
      } else sound.audio.uiClick();
      return;
    }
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
        quarter: districtAt(x, z).id,
        sells: person.sells,
      },
      person.seed + person.rank,
      talks++,
    );
    utter(person, line);
    toast(person.sells ? 'At the market stall' : CALLED[person.role], line);
    if (!progress.skills.has('friends') || thanked.has(person)) return;
    const gifts = director.gather();
    if (gifts === 0) return;
    thanked.add(person);
    sound.audio.move('thanks');
    toast('Good neighbour', `${gifts} sun ${gifts === 1 ? 'drop flies' : 'drops fly'} to you.`);
  };

  const deliverLetters = (step: number): void => {
    hush = Math.max(0, hush - step);
    // Nobody reads in the air, or next to other news.
    const calm = hush === 0 && (player.grounded || player.cabin?.inside);
    if (calm && letters[0] && (letters[0].wait -= step) <= 0) {
      const { id, title, text, where } = letters.shift()!.letter;
      if (letters[0]) letters[0].wait = readingTime({ text });
      events.emit('letter', { id, title, text, where });
    }
  };

  let wasDeep = false;
  /** A frame in the old cistern. The whole city above it rests in the meantime. */
  const belowGround = (below: HallView, now: number, delta: number, step: number): void => {
    const { steps, alpha } = stepper.advance(running ? delta / 1000 : 0);
    for (let i = 0; i < steps; i++) {
      const intent = input.poll(CONFIG.loop.step);
      if (debug?.frozen) continue;
      if (photo.on) {
        photo.steer(intent, input.flight, input.yaw, input.pitch);
        if (input.device === 'gamepad' && intent.interact) input.onCamera('snap');
        continue;
      }
      player.step(CONFIG.loop.step, intent, input.yaw, input.pitch);
      if (intent.hint) cistern.help();
    }
    if (running && !rig.reducedMotion) input.yaw += gaze.update(false, input.yaw, step, () => 0);
    // Something that was in view before the ride must not count here.
    if (motif?.id !== 'hall') motif = undefined;
    watchMotifs(running ? step : 0);
    rig.update(player, alpha, input.yaw, input.pitch, Math.min(delta / 1000, 0.1));
    if (photo.on) {
      photo.update(camera, player.position, input.yaw, input.pitch, step);
      publishPhoto();
    }
    const dusk = day.update(step, director.progress.sites.size, time);
    cistern.behind = (1 - alpha) * CONFIG.loop.step;
    below.update(step, cistern.choir, cistern.lift, cistern.feet, forcedDusk ?? photo.dusk ?? dusk);
    below.exposure = cistern.exposure;
    publishHud(now);
    deliverLetters(step);
    const measure = !timing;
    if (measure) {
      timing = true;
      timer.begin();
    }
    below.render();
    if (snap) savePicture();
    if (measure) {
      void timer.end().then((result) => {
        gpuTime = result?.delta ?? null;
        timing = false;
      });
    }
    sound.update(player, input.yaw, input.pitch, 0, step);
    publishStats(now);
  };

  /** A frame among the living roots. Here, too, the city rests. */
  const amongRoots = (below: RootsView, now: number, delta: number, step: number): void => {
    const { steps, alpha } = stepper.advance(running ? delta / 1000 : 0);
    for (let i = 0; i < steps; i++) {
      const intent = input.poll(CONFIG.loop.step);
      if (debug?.frozen) continue;
      if (photo.on) {
        photo.steer(intent, input.flight, input.yaw, input.pitch);
        if (input.device === 'gamepad' && intent.interact) input.onCamera('snap');
        continue;
      }
      player.step(CONFIG.loop.step, intent, input.yaw, input.pitch);
      if (intent.hint) roots.help();
    }
    const wish = roots.look();
    if (wish !== undefined && !rig.reducedMotion) gaze.toward(input.yaw, wish);
    if (running && !rig.reducedMotion) input.yaw += gaze.update(false, input.yaw, step, () => 0);
    motif = undefined;
    rig.update(player, alpha, input.yaw, input.pitch, Math.min(delta / 1000, 0.1));
    if (photo.on) {
      photo.update(camera, player.position, input.yaw, input.pitch, step);
      publishPhoto();
    }
    roots.behind = (1 - alpha) * CONFIG.loop.step;
    below.update(step, roots, rootPlan(roots, input.yaw));
    below.exposure = roots.exposure;
    publishHud(now);
    deliverLetters(step);
    const measure = !timing;
    if (measure) {
      timing = true;
      timer.begin();
    }
    below.render();
    if (snap) savePicture();
    if (measure) {
      void timer.end().then((result) => {
        gpuTime = result?.delta ?? null;
        timing = false;
      });
    }
    sound.update(player, input.yaw, input.pitch, 0, step);
    publishStats(now);
  };

  let wasAbove = false;
  /** A frame above the clouds. The city far below rests in the meantime. */
  const aboveClouds = (space: OrbitView, now: number, delta: number, step: number): void => {
    const { steps, alpha } = stepper.advance(running ? delta / 1000 : 0);
    for (let i = 0; i < steps; i++) {
      const intent = input.poll(CONFIG.loop.step);
      if (debug?.frozen) continue;
      if (photo.on) {
        photo.steer(intent, input.flight, input.yaw, input.pitch);
        if (input.device === 'gamepad' && intent.interact) input.onCamera('snap');
        continue;
      }
      player.step(CONFIG.loop.step, intent, input.yaw, input.pitch);
    }
    motif = undefined;
    rig.update(player, alpha, input.yaw, input.pitch, Math.min(delta / 1000, 0.1));
    if (photo.on) {
      photo.update(camera, player.position, input.yaw, input.pitch, step);
      publishPhoto();
    }
    space.update(step);
    publishHud(now);
    deliverLetters(step);
    const measure = !timing;
    if (measure) {
      timing = true;
      timer.begin();
    }
    space.render(step);
    if (snap) savePicture();
    if (measure) {
      void timer.end().then((result) => {
        gpuTime = result?.delta ?? null;
        timing = false;
      });
    }
    sound.update(player, input.yaw, input.pitch, 1, step);
    publishStats(now);
  };

  /** Limit of the player for pictures a second, and when the next one may come. */
  let maxFps = 0;
  let due = 0;
  const frame = (): void => {
    if (lost) return;
    const now = performance.now();
    if (maxFps > 0) {
      // The screen may be a little early.
      if (now < due - 2) return;
      due = Math.max(due, now - 2) + 1000 / maxFps;
    }
    const delta = now - last;
    last = now;
    frames++;
    worstFrame = Math.max(worstFrame, delta);

    const step = running ? Math.min(delta / 1000, 0.1) : 0;
    // First of all, because it decides whether this frame shows the city or the sky.
    if (running && !cistern.deep && !roots.deep) input.yaw += harbour.update(step);
    cistern.update();
    if (cistern.deep !== wasDeep) {
      wasDeep = cistern.deep;
      // The door of the lift looks to the east, in the hall and in the city.
      if (cistern.place === 'down' || cistern.place === 'up') gaze.toward(input.yaw, -Math.PI / 2);
    }
    if (cistern.wanted && !digging) void dig();
    director.entrance = cistern.inside ? LIFT_HEAD : undefined;
    pipeline.exposure.value = cistern.deep ? 0 : Math.min(cistern.exposure, harbour.exposure);
    sound.audio.depth.inside = cistern.inside ? Math.min(1, (DEPTH - cistern.lift) / 2) : 0;
    sound.audio.depth.ride = cistern.inside && cistern.place !== 'below' ? 1 : 0;
    sound.audio.depth.awake = cistern.choir.solved;
    // Neither the hall below the ground nor the sky above the clouds hears the shower.
    if (cistern.deep || harbour.above)
      Object.assign(sound.audio.shower, { clouds: 0, rain: 0, wet: 0 });
    roots.update();
    if (roots.wanted && !sinking) void sink();
    if (roots.inside) {
      const { metres, deep } = roots;
      pipeline.exposure.value = deep ? 0 : roots.exposure;
      Object.assign(sound.audio.depth, {
        inside: Math.min(1, metres / 5),
        ride: roots.place === 'below' ? 0 : 1,
        awake: roots.solved >= MAIN_ROOTS || roots.walk.solved,
      });
      Object.assign(sound.audio.shower, { clouds: 0, rain: 0, wet: 0 });
      director.entrance = { x: 0, z: 0 };
    }
    if (roots.deep && rootsView) {
      amongRoots(rootsView, now, delta, step);
      return;
    }
    if (cistern.deep && hall) {
      belowGround(hall, now, delta, step);
      return;
    }
    if (harbour.inside && !raising) void raise();
    if (harbour.above !== wasAbove) {
      wasAbove = harbour.above;
      if (wasAbove && harbour.way > 0) orbit?.start(atmosphere.dusk.value);
    }
    if (harbour.above && orbit) {
      aboveClouds(orbit, now, delta, step);
      return;
    }
    lilySign.update(step, roots.solved >= MAIN_ROOTS);
    atmosphere.pulse.update(step);
    turbines.update(step, director.progress.sites.has('wind'));
    if (director.progress.sites.has('solar')) {
      gridPower.value = Math.min(1, gridPower.value + step / 5);
    }
    if (director.progress.sites.has('tram')) power = Math.min(1, power + step / 6);
    life.update(camera, player.position, step, power, (x, z) => director.bloom.at(x, z));
    if (!photo.on) {
      chatter.step(step, camera.position, life.crowd.near, sound.audio.speaking, utter);
    }
    portSolids.setOpen(
      life.airline.ships.some(({ gate }) => gate > 0.9),
      player.position,
    );
    if (running) input.yaw += movers.update(player);
    if (running) input.yaw += ride.update(step, director.progress.sites.has('tram'));
    if (running) input.yaw += voyage.update(step);
    harbourView.update(step, camera.position);
    if (running && !rig.reducedMotion) {
      const { x, y, z } = player.position;
      input.yaw += gaze.update(
        player.mode === 'lift',
        input.yaw,
        step,
        (yaw) => physics.ray(x, y + 1.6, z, -Math.sin(yaw), 0, -Math.cos(yaw), 200) ?? 200,
      );
    }
    if (movers.riding === 'airship' && !passenger) {
      passenger = true;
      toast('Passenger of a sky whale', 'It circles above the city. Enjoy the view.', true);
    }

    const free =
      !photo.on &&
      !player.cabin?.inside &&
      !voyage.usable &&
      !cistern.usable &&
      !roots.usable &&
      !director.target &&
      player.grounded &&
      player.mode === 'walk';
    courier = free ? life.couriers.inFront(player.position, input.yaw) : undefined;
    resident = free && !courier ? life.crowd.inFront(player.position, input.yaw) : undefined;
    director.occupied = Boolean(
      courier || resident || voyage.usable || cistern.usable || roots.usable,
    );
    const { steps, alpha } = stepper.advance(running ? delta / 1000 : 0);
    for (let i = 0; i < steps; i++) {
      const intent = input.poll(CONFIG.loop.step);
      if (debug?.frozen) continue;
      if (photo.on) {
        photo.steer(intent, input.flight, input.yaw, input.pitch);
        if (input.device === 'gamepad' && intent.interact) input.onCamera('snap');
        if (input.device === 'gamepad' && intent.bicycle) input.onCamera('light');
        continue;
      }
      if (cinema.running) {
        if (intent.interact || intent.jump) cinema.skip();
        continue;
      }
      player.step(CONFIG.loop.step, intent, input.yaw, input.pitch);
      if (cistern.inside || harbour.away || roots.inside) continue;
      director.step(
        CONFIG.loop.step,
        intent.interact && !player.cabin?.inside,
        intent.sense,
        intent.hint && !wishes.task?.help,
        input.yaw,
        input.pitch,
      );
      const body = bodyOf(player, input.yaw);
      neighbourhood.step(CONFIG.loop.step, body);
      if (intent.hint) wishes.task?.help?.(body);
      if (intent.interact && wishes.task?.use?.()) continue;
      const { x: vx, z: vz } = player.velocity;
      const onFoot = (player.mode === 'walk' || player.mode === 'ride') && !player.cabin?.inside;
      if (
        lead.step(
          CONFIG.loop.step,
          player.position,
          Math.hypot(vx, vz),
          aim,
          intent.sense,
          onFoot && player.grounded,
        ) &&
        !director.progress.has('sense')
      )
        sound.audio.sense();
      const visit = lily.step(CONFIG.loop.step, player.position, input.yaw);
      if (visit === 'first')
        toast('The hall of the lily', 'The whole city, as it is at this moment.');
      if (intent.interact && courier) follow(courier);
      else if (intent.interact && resident && listens(resident)) talk(resident);
      else if (intent.interact && !director.prompt && lily.use()) {
        sound.audio.move('sparks');
        const left = goals.seeds.length - director.progress.seeds.size;
        toast(
          left > 0 ? 'The model remembers' : 'No sparks left',
          left > 0
            ? `${left} golden ${left === 1 ? 'spark' : 'sparks'}: here are seeds that nobody has found.`
            : 'You have found every seed of the city.',
        );
      }
    }
    rig.update(player, alpha, input.yaw, input.pitch, Math.min(delta / 1000, 0.1));
    if (photo.on) {
      photo.update(camera, player.position, input.yaw, input.pitch, step);
      publishPhoto();
    }
    cistern.behind = roots.behind = (1 - alpha) * CONFIG.loop.step;
    liftHead.update(step, camera.position, cistern.lift, director.progress.sites.has('water'));
    rootsHead.update(step, camera.position, roots.metres, director.progress.sites.has('garden'));
    if (running) cinema.update(camera, delta / 1000, { yaw: input.yaw, pitch: input.pitch });
    if (intro > 0) {
      if (running) intro = Math.max(0, intro - delta / 2600);
      rig.rise(intro, now / 1000);
    }
    const wet = player.mode === 'swim' && camera.position.y < 0;
    underwater.update(camera.position, wet);
    if (running) wake.update(delta / 1000, player.position, player.mode, player.diving);
    effects.pollen.visible = !wet;
    sound.audio.submerge(wet);
    city.update(player.position.x, player.position.z, 1, camera.position.y);
    bloom.update();
    view.showCabin(
      camera.position.x,
      camera.position.y - CONFIG.camera.eyeHeight,
      camera.position.z,
      player.mode === 'lift' && !photo.on,
    );
    gear.group.visible = !photo.on && !cinema.running;
    gear.update(camera, player, input.yaw, Math.min(delta / 1000, 0.1));
    drops.update(step);
    motion.update(player, Math.min(delta / 1000, 0.1), rig.reducedMotion);
    moves.update(player, camera, running ? Math.min(delta / 1000, 0.1) : 0);
    leadLight.update(step, player.position, lead.way, lead.shines && !photo.on);
    const { skills } = director.progress;
    const eyes = player.mode === 'glide' && skills.has('eyes');
    if (eyes) effects.sense.value = Math.max(effects.sense.value, 0.8);
    effects.senseReach.value = eyes ? 1000 : skills.has('sense') ? 400 : 200;
    sky.update(running ? Math.min(delta / 1000, 0.1) : 0);
    signs.update(running ? Math.min(delta / 1000, 0.1) : 0);
    effects.update(Math.min(delta / 1000, 0.1));
    view.update(running ? Math.min(delta / 1000, 0.1) : 0, camera.position.x, camera.position.z);
    neighbourhood.update(step, camera.position, !lessonsOver() || photo.on);
    const { target } = director;
    const { hearts, seeds, sites } = director.progress;
    roomGlass.update(camera.position);
    lobbyGlass.update(camera.position);
    lilyView.update(step, camera.position, lily.reveal, 0.7 + 0.5 * atmosphere.dusk.value, {
      hearts,
      seeds,
      sites,
      goal: target,
      vehicles: life.vehicles,
    });
    riddles.update(
      running ? Math.min(delta / 1000, 0.1) : 0,
      camera.position.x,
      camera.position.z,
      target && 'site' in target && target.site === 'riddle' ? target.id : '',
    );
    // The column of light helps where no street leads to the goal.
    const task = wishes.shown(player.position, director.busy);
    const guided = !lessonsOver() || task || director.objective?.goal === 'blossom';
    beacon.update(
      running ? delta / 1000 : 0,
      guided && !photo.on ? (task ? task.goal : director.goal) : undefined,
      player.position,
    );
    publishHud(now);
    deliverLetters(step);
    const dusk = day.update(
      running ? Math.min(delta / 1000, 0.1) : 0,
      director.progress.sites.size,
      time,
    );
    const wanted = forcedDusk ?? photo.dusk ?? dusk;
    // The light of photo mode comes and goes softly.
    if (photo.on || blending) {
      shade += Math.min(step / 1.2, Math.max(-step / 1.2, wanted - shade));
      blending = shade !== wanted;
    } else shade = wanted;
    atmosphere.setDusk(shade);
    if (running) weather.update(step, { open: mayRain(), hold: photo.on });
    life.crowd.hurry = weather.rain;
    steam.update(camera.position);
    weatherView.update(weather, camera, {
      delta: step,
      shelter: wet
        ? 60
        : photo.on
          ? 0
          : player.cabin?.inside
            ? 3.6
            : player.mode === 'lift'
              ? 1.9
              : 0,
      reducedMotion: rig.reducedMotion,
    });
    const { shower } = sound.audio;
    Object.assign(shower, { clouds: weather.overcast, rain: weather.rain, wet: weather.wet });
    if (weather.rain > 0 && now > roofAt) {
      roofAt = now + 300;
      const { x, y, z } = camera.position;
      shower.roof = player.cabin?.inside || physics.ray(x, y, z, 0, 1, 0, 40) !== null ? 1 : 0;
    }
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
    shadowCull.update(city.group.children);
    pipeline.render();
    weatherView.render(camera);
    watchMotifs(running ? step : 0);
    if (snap) savePicture();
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

  const pause = (quiet = false): void => {
    // The skill tree can also be opened from the pause menu.
    if (quiet) sound.audio.hush();
    if (!running) return;
    running = false;
    closePhoto();
    if (!quiet) sound.audio.pause();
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
  let leftPhoto = -Infinity;
  input.onPause = () => {
    // Escape leaves photo mode first. Some browsers report the key and the lost mouse separately.
    const now = performance.now();
    if (photo.on) {
      closePhoto();
      leftPhoto = now;
    } else if (now - leftPhoto > 200) pause();
  };
  input.onSkills = () => {
    // The gamepad has another use for the same button there.
    if (!photo.on && !cinema.running) events.emit('skills', undefined);
  };
  input.onMap = () => {
    director.lessons.practice.maps++;
    events.emit('map', undefined);
  };
  input.onPhoto = () => {
    if (photo.on) closePhoto();
    else if (intro === 0) photo.open(camera, player.position);
  };
  input.onCamera = (action) => {
    if (!photo.on) return;
    if (action === 'snap') snap = true;
    else photo.nextLight();
  };
  let told = false;
  input.onLockFailed = () => {
    if (told) return;
    told = true;
    toast('Hold the mouse button to look around', 'The browser keeps the mouse pointer.');
  };
  const onVisibility = (): void => {
    if (!document.hidden) return;
    pause();
    // The skill tree lets the city go on quietly.
    sound.audio.pause();
  };
  document.addEventListener('visibilitychange', onVisibility);

  while (city.loaded < START_CHUNKS) {
    city.update(player.position.x, player.position.z, 8);
    const share = city.loaded / START_CHUNKS;
    onProgress({ value: 0.55 + 0.15 * Math.min(1, share), label: 'Raising the houses' });
    await new Promise((resolve) => setTimeout(resolve, 4));
  }

  onProgress({ value: 0.7, label: 'Preparing materials' });
  rig.update(player, 1, input.yaw, input.pitch, 0);
  const started = performance.now();
  await pipeline.compile(renderer, (share) => {
    // The browser keeps the shaders, so the next start needs no patience any more.
    const slow = performance.now() - started > 3000;
    const label = slow
      ? 'Preparing materials, only this long the first time'
      : 'Preparing materials';
    onProgress({ value: 0.7 + 0.29 * share, label });
  });
  pipeline.render();
  last = performance.now();
  await renderer.setAnimationLoop(frame);
  onProgress({ value: 1, label: 'Ready' });
  void pipeline.compileRest(renderer).then(() => weatherView.compile(camera));

  if (options.debug) {
    // Tests and pictures need everything at once. `&lessons` starts like a new player.
    if (!new URLSearchParams(window.location.search).has('lessons')) director.skipLessons();
    debug = createDebugApi({
      scene,
      triangles: () => renderer.info.render.triangles,
      input,
      player,
      director,
      ride,
      voyage,
      cistern,
      harbour,
      roots,
      lead,
      airline: life.airline,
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
      wishes,
      weather,
      birds: () => life.birds.birds,
      critters: () => [
        ...life.butterflies.critters,
        ...life.ducks.critters,
        ...life.shoals.critters,
      ],
      couriers: () => life.couriers.drones,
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
      ({ time } = settings);
      weather.enabled = settings.showers;
      sound.audio.setVolume(volume);
      sound.audio.setMusic(music);
      ({ maxFps } = settings);
      guard.rate = maxFps > 0 ? Math.min(60, maxFps) : 60;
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
    openMap: () => {
      const asked = neighbourhood.forMap;
      // After the finale the way leads out to the sea.
      const call = director.goal || director.objective ? undefined : harbour.invitation;
      const next = asked.active || !call ? asked : { ...asked, active: true, goal: call.place };
      return createMapPainter(city.plan, director, input.yaw, next, () => mark);
    },
    setMark(place) {
      mark = place && { ...place, y: Math.max(0, city.plan.height.sample(place.x, place.z)) };
      sound.audio.uiClick();
    },
    ownMark: () => (lessonsOver() ? mark : null),
    skills: () => ({
      crystals: director.progress.crystals,
      taken: [...director.progress.skills],
      sources: director.progress.sources,
    }),
    learn: (skill) => director.learn(skill),
    prune: (skill) => director.prune(skill),
    postcards: () =>
      MOTIFS.map(({ id, title, text, hint }) => ({
        id,
        title,
        text,
        hint,
        taken: director.progress.cards.has(id),
        picture: album.of(id),
      })),
    letters: () =>
      LETTERS.map(({ id, title, text, where }) => ({
        id,
        title,
        text: director.hasLetter(id) ? text : '',
        where,
      })),
    learning: () => !director.lessons.finished,
    skipLessons: () => director.skipLessons(),
    repeatLessons: () => director.repeatLessons(),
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
    finished: () => director.progress.finale,
    startOver() {
      director.reset();
      letters.length = 0;
      hush = 0;
      sound.audio.silence();
      cistern.reset();
      harbour.reset();
      orbit?.settle(false);
      hall?.settle(cistern.choir);
      roots.reset();
      rootsView?.settle(roots);
      player.teleport(START.x, city.plan.height.sample(START.x, START.z) + 0.1, START.z);
      input.yaw = START.yaw;
      input.pitch = -0.06;
      for (const { id } of director.gardens.list) setPosts(id);
      day.reset();
      gridPower.value = power = talks = 0;
      visits.clear();
      wishes.stop();
      mark = undefined;
      weather.reset();
      lily.stop();
      lead.stop();
      passenger = false;
      sound.audio.setSites(0);
      effects.showSeeds();
      drops.reset();
      album.clear();
      thanked.clear();
      signs.show([], true);
      view.refresh(true);
      sky.reset();
      rig.cut();
      intro = 1;
    },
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
