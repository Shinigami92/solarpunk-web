import type { Nearby } from '../gameplay/indoors.ts';
import { clamp, Random } from '../world/random.ts';
import { Ambience } from './ambience.ts';
import { Cave } from './cave.ts';
import { RootSound } from './roots.ts';
import { Heights, type JourneySound } from './heights.ts';
import { Cues, type ControlKind } from './cues.ts';
import { SoundLibrary } from './library.ts';
import { DEFAULT_SLIDERS } from './loudness.ts';
import { Mixer, type Place } from './mixer.ts';
import { playMove, type MoveSound } from './moves.ts';
import { Music } from './music.ts';
import { playWish, type WishSound } from './wishes.ts';
import { RainSound, type ShowerSound } from './rain.ts';
import { RoomSound } from './rooms.ts';
import { Sources, type SourceHandle, type SourceKind } from './sources.ts';
import { Speech, syllablesOf, type Throat } from './speech.ts';

export type { ControlKind } from './cues.ts';
export type { Place } from './mixer.ts';
export type { SourceHandle, SourceKind } from './sources.ts';

export type Surface = 'stone' | 'gravel' | 'grass' | 'sand' | 'wood' | 'metal';

/** What the engine has to know about the world. The caller keeps one object and changes it. */
export interface AudioState {
  /** Position of the ears. */
  x: number;
  y: number;
  z: number;
  /** Look direction. Yaw 0 looks to -z and grows to the left, pitch grows upwards. */
  yaw: number;
  pitch: number;
  /** Speed in metres per second, including falling. */
  speed: number;
  mode: 'walk' | 'ride' | 'glide' | 'climb';
  grounded: boolean;
  /** How strongly rising air carries the glider, 0 to 1. */
  carried: number;
  /** Height of the ears above the ground. */
  height: number;
  /** Id of the district, as in the city plan. */
  district: string;
  /** Distance to the nearest water in metres, and the direction to it as a unit vector. */
  waterDistance: number;
  /** How close the waves of the sea are, from 0 to 1. */
  surf: number;
  waterX: number;
  waterZ: number;
  /** Bloom at the listener, from 0 (dormant) to 1 (awake). */
  bloom: number;
  /** Share of the whole city in bloom. */
  city: number;
  /** Strength of the wind from 0 to 1. */
  wind: number;
  dusk: number;
  /** From 0 (narrow lane) to 1 (open field). */
  openness: number;
}

export interface AudioOptions {
  /** Replaces the context, for example by an offline one. */
  createContext?: () => BaseAudioContext;
  /** Buffers that several engines share. */
  library?: SoundLibrary;
  /** Start of the random numbers. */
  seed?: number;
}

const UPDATE_INTERVAL = 1 / 15;
/** Echoes only fit to one rate, and with a fixed one they can be prepared before the click. */
const RATE = 48000;

const isLive = (context: BaseAudioContext | undefined): context is AudioContext =>
  typeof AudioContext !== 'undefined' && context instanceof AudioContext;

const STEPS: Record<Surface, { gain: number; room: number }> = {
  stone: { gain: 0.32, room: 0.4 },
  gravel: { gain: 0.24, room: 0.25 },
  grass: { gain: 0.27, room: 0.1 },
  sand: { gain: 0.24, room: 0.05 },
  wood: { gain: 0.3, room: 0.3 },
  metal: { gain: 0.24, room: 0.4 },
};

interface Core {
  mixer: Mixer;
  music: Music;
  ambience: Ambience;
  cues: Cues;
  cave: Cave;
  roots: RootSound;
  speech: Speech;
  heights: Heights;
  rain: RainSound;
  rooms: RoomSound;
}

/** All sound of the game. Without audio in the browser every method does nothing. */
export class AudioEngine {
  readonly library: SoundLibrary;
  private readonly options: AudioOptions;
  private readonly sources = new Sources();
  private context: BaseAudioContext | undefined;
  private core: Core | undefined;
  private ready: Promise<void> | undefined;
  private volume = DEFAULT_SLIDERS.volume;
  private music = DEFAULT_SLIDERS.music;
  private sites = 0;
  private timer = 0;
  private foot = 1;
  private lastMode: AudioState['mode'] = 'walk';
  private dull = false;
  private suspending: ReturnType<typeof setTimeout> | undefined;
  /** How deep the player is in the old cistern, its lift, and whether it is awake. */
  readonly depth = { inside: 0, ride: 0, awake: false };
  /** The summer shower. The caller changes the numbers. */
  readonly shower: ShowerSound = { clouds: 0, rain: 0, wet: 0, roof: 0 };
  /** The open house around the player, or the one whose door is close. */
  house: Nearby | undefined;
  /** The way to the space elevator. The caller keeps the object and changes its numbers. */
  journey: JourneySound = {
    island: 0,
    rush: 0,
    climb: 0,
    air: 1,
    high: 0,
    planted: false,
  };

  constructor(options: AudioOptions = {}) {
    this.options = options;
    this.library = options.library ?? new SoundLibrary();
  }

  /**
   * Calculates the sounds in advance, for example while the city loads. This is optional and works
   * without a click. Without it `unlock` does the same work.
   */
  prepare(): Promise<void> {
    if (typeof OfflineAudioContext === 'undefined') return Promise.resolve();
    return this.library.load(RATE).catch(() => undefined);
  }

  /** Starts the audio. Must be called from a click or a key press, and may be called again. */
  unlock(): Promise<void> {
    this.ready ??= this.start().catch(() => {
      this.core = undefined;
    });
    const { context } = this;
    if (isLive(context) && context.state !== 'running') {
      context.resume().catch(() => undefined);
    }
    return this.ready;
  }

  private async start(): Promise<void> {
    const { createContext, seed = Date.now() } = this.options;
    this.context =
      createContext?.() ?? new AudioContext({ latencyHint: 'balanced', sampleRate: RATE });
    const { context } = this;
    const mixer = new Mixer(context, this.library, new Random(seed));
    mixer.setVolume(this.volume);
    mixer.setMusic(this.music);
    const music = new Music(mixer, new Random(seed + 1));
    music.mood.sites = this.sites;
    this.core = {
      mixer,
      music,
      ambience: new Ambience(mixer),
      cues: new Cues(mixer, music),
      cave: new Cave(mixer, music),
      roots: new RootSound(mixer, music),
      speech: new Speech(mixer),
      heights: new Heights(mixer, music),
      rain: new RainSound(mixer),
      rooms: new RoomSound(mixer, music),
    };
    this.sources.attach(mixer);
    const loading = this.library.load(context.sampleRate).then(() => mixer.openRooms());
    // Sounds appear one after another. The game must not wait forever for a browser that is slow.
    await Promise.race([loading, new Promise((resolve) => setTimeout(resolve, 5000))]);
  }

  /** For the test page. */
  get debug(): (Core & { sources: Sources }) | undefined {
    return this.core && { ...this.core, sources: this.sources };
  }

  /** Sounds of the old cistern, once there is any sound at all. */
  get heights(): Heights | undefined {
    return this.core?.heights;
  }

  /** Melodies of the living roots below the Solar Lily. */
  get roots(): RootSound | undefined {
    return this.core?.roots;
  }

  get cave(): Cave | undefined {
    return this.core?.cave;
  }

  setVolume(value: number): void {
    this.volume = value;
    this.core?.mixer.setVolume(value);
  }

  /** Share of the volume that the music gets. */
  setMusic(value: number): void {
    this.music = value;
    this.core?.mixer.setMusic(value);
  }

  /** Number of sites that already run, for a restored game. `solved` counts on from there. */
  setSites(count: number): void {
    this.sites = count;
    if (this.core) this.core.music.mood.sites = count;
  }

  pause(): void {
    const { context } = this;
    this.core?.mixer.fade(0, 0.3);
    if (!isLive(context)) return;
    clearTimeout(this.suspending);
    this.suspending = setTimeout(() => {
      context.suspend().catch(() => undefined);
    }, 380);
  }

  /** Ends all melodies of the old game, for a new one. */
  silence(): void {
    this.core?.speech.hush();
    this.core?.mixer.silence();
    this.core?.rooms.silence();
  }

  /** The city goes on quietly behind a screen that has sounds of its own. */
  hush(): void {
    this.resume();
    this.core?.mixer.fade(0.55, 0.6);
  }

  resume(): void {
    const { context } = this;
    clearTimeout(this.suspending);
    if (isLive(context)) context.resume().catch(() => undefined);
    this.core?.mixer.fade(1, 0.5);
  }

  /** Called on every frame. Everything slow happens only fifteen times per second. */
  update(state: AudioState, delta: number): void {
    const { core } = this;
    if (!core) return;
    this.moveListener(state);
    this.timer += delta;
    if (state.mode !== this.lastMode) {
      if (state.mode === 'climb') this.climb();
      this.lastMode = state.mode;
    }
    if (this.timer < UPDATE_INTERVAL) return;
    const elapsed = Math.min(this.timer, 0.25);
    this.timer = 0;
    const { mood } = core.music;
    mood.bloom = state.bloom;
    mood.city = state.city;
    mood.dusk = state.dusk;
    core.music.update();
    // The echo of the hall is between that of a lane and that of a square.
    core.mixer.setOpenness(this.depth.inside > 0.5 ? 0.35 : state.openness);
    core.ambience.update(state, elapsed);
    core.cave.update(this.depth.inside, this.depth.ride, this.depth.awake, elapsed);
    core.heights.update(this.journey, elapsed);
    core.rain.update(this.shower, state, elapsed, this.house?.inside, this.house?.house.hall);
    core.rooms.update(this.house, state, elapsed);
    this.sources.update(state, core.music.chord, elapsed);
  }

  private moveListener({ x, y, z, yaw, pitch }: AudioState): void {
    const { listener } = this.context!;
    const flat = Math.cos(pitch);
    const up = Math.sin(pitch);
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    if (listener.positionX === undefined) {
      // Firefox only knows the old methods.
      listener.setPosition(x, y, z);
      listener.setOrientation(
        forwardX * flat,
        up,
        forwardZ * flat,
        -forwardX * up,
        flat,
        -forwardZ * up,
      );
      return;
    }
    listener.positionX.value = x;
    listener.positionY.value = y;
    listener.positionZ.value = z;
    listener.forwardX.value = forwardX * flat;
    listener.forwardY.value = up;
    listener.forwardZ.value = forwardZ * flat;
    listener.upX.value = -forwardX * up;
    listener.upY.value = flat;
    listener.upZ.value = -forwardZ * up;
  }

  addSource(kind: SourceKind, x: number, y: number, z: number): SourceHandle {
    return this.sources.add(kind, x, y, z);
  }

  // Movement

  /** Strength is about 0.5 for walking and 1 for running. */
  footstep(surface: Surface, strength = 0.6, place?: Place): void {
    const mixer = this.core?.mixer;
    if (!mixer) return;
    const { random } = mixer;
    const { gain, room } = STEPS[surface];
    const force = clamp(strength, 0.1, 1.2);
    // People tread more softly in a house, but hardly in a hall of stone.
    const soft = 1 - (this.house?.house.hall ? 0.15 : 0.4) * (this.house?.inside ?? 0);
    this.foot = -this.foot;
    mixer.play({
      name: `step-${surface}`,
      bus: 'effects',
      gain: gain * soft * (0.45 + 0.75 * force) * random.range(0.8, 1.12),
      rate: (0.95 + 0.07 * force) * random.range(0.94, 1.06),
      pan: this.foot * random.range(0.06, 0.14),
      lowpass: 2800 + 6000 * force * random.range(0.8, 1.2),
      room,
      place,
    });
  }

  /** A wagon that rolls for some seconds. */
  wagonRolls(place: Place, seconds: number): void {
    this.core?.mixer.play({
      name: 'wagon-roll',
      bus: 'effects',
      gain: 0.5,
      hold: Math.min(seconds, 5),
      attack: 0.3,
      release: 0.3,
      room: 0.2,
      place,
    });
  }

  /** Buffers touch, or the turntable stops. */
  wagonStops(place: Place, strength: number): void {
    this.core?.mixer.play({ name: 'buffers', bus: 'effects', gain: strength, room: 0.35, place });
  }

  jump(): void {
    this.effect('jump', 0.13, 0.2);
  }

  /** Strength from 0 to 1, for example the falling speed divided by 20. */
  land(strength = 0.5): void {
    const force = clamp(strength, 0.1, 1);
    this.effect('land', 0.14 + 0.26 * force, 0.3, 1.12 - 0.2 * force);
  }

  splash(): void {
    this.effect('splash', 0.42, 0.3);
  }

  submerge(on: boolean): void {
    if (on === this.dull || !this.core) return;
    this.dull = on;
    this.core.mixer.submerge(on);
  }

  /** Arms and legs of a swimmer. */
  stroke(): void {
    if (this.dull) this.effect('bubbles', 0.3, 0);
    else this.effect('splash', 0.09, 0.25, 0.82);
  }

  glideStart(): void {
    this.effect('cloth-open', 0.3, 0.2);
  }

  glideEnd(): void {
    this.effect('cloth-close', 0.2, 0.2);
  }

  private climb(): void {
    this.effect('jump', 0.12, 0.2, 0.8);
    this.effect('step-stone', 0.09, 0.2, 0.85);
  }

  /** Small birds take off. */
  flutter(place: Place, count: number): void {
    for (let i = 0; i < Math.min(3, count); i++) {
      this.effect('cloth-close', 0.1, 0.12, 1.7 + i * 0.25, place);
    }
  }

  bicycleBell(): void {
    this.effect('bicycle-bell', 0.17, 0.35);
  }

  tramBell(place?: Place): void {
    this.effect('tram-bell', 0.26, 0.45, 1, place);
  }

  uiClick(): void {
    this.effect('tick', 0.12, 0);
  }

  /** The shutter of photo mode. */
  shutter(): void {
    this.effect('tick', 0.3, 0.05, 0.75);
    window.setTimeout(() => this.effect('tick', 0.22, 0.05, 1.15), 70);
  }

  private effect(name: string, gain: number, room: number, rate = 1, place?: Place): void {
    const mixer = this.core?.mixer;
    if (!mixer) return;
    const { random } = mixer;
    mixer.play({
      name,
      bus: 'effects',
      gain: gain * random.range(0.9, 1.08),
      rate: rate * random.range(0.97, 1.03),
      room,
      place,
      near: 8,
      priority: 2,
    });
  }

  /** One of the moves from the skill tree, or the tree itself. */
  move(kind: MoveSound, step = 0): void {
    if (this.core) playMove(this.core.mixer, this.core.music, kind, step);
  }

  /** Sounds of the neighbours and their wishes. */
  wish(kind: WishSound, place?: Place, value = 0): void {
    if (this.core) playWish(this.core.mixer, kind, place, value);
  }

  /** Somebody says a text in the language of the city. `level` is lower for talks nearby. */
  speak(text: string, throat: Throat, place: Place, seed = 0, level = 1): void {
    this.core?.speech.say(syllablesOf(text, throat, seed), throat, place, level);
  }

  /** Whether somebody is talking. */
  get speaking(): boolean {
    return this.core?.speech.busy ?? false;
  }

  // Goals

  seed(index: number, place?: Place): void {
    this.core?.cues.seed(index, place);
  }

  drop(streak: number): void {
    this.core?.cues.drop(streak);
  }

  plant(place?: Place): void {
    this.core?.cues.plant(place);
  }

  bloomFull(): void {
    this.core?.cues.bloomFull();
  }

  control(kind: ControlKind, step: number, place?: Place): void {
    this.core?.cues.control(kind, step, place);
  }

  /** The id of the site chooses the melody: solar, wind, garden, water or tram. */
  solved(site: string): void {
    this.setSites(Math.min(5, this.sites + 1));
    this.core?.cues.solved(site);
  }

  sense(): void {
    this.core?.cues.sense();
  }

  needSeed(): void {
    this.core?.cues.needSeed();
  }

  finale(): void {
    this.core?.cues.finale();
  }
}
