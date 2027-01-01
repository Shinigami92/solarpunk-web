import type { Samples } from '../../src/audio/dsp.ts';
import { AudioEngine, type AudioState } from '../../src/audio/engine.ts';
import { SoundLibrary } from '../../src/audio/library.ts';
import { LAYERS, pitchClass, type Chord, type Layer, type Note } from '../../src/audio/theory.ts';
import { analyse, drawSheet, pitches, type Report } from './analysis.ts';

/** Test page: a button for every sound, and offline rendering with measurements. */

const RATE = 48000;

const state = (changes: Partial<AudioState> = {}): AudioState => ({
  x: 0,
  y: 1.7,
  z: 0,
  yaw: 0,
  pitch: 0,
  speed: 0,
  mode: 'walk',
  grounded: true,
  carried: 0,
  height: 1.7,
  district: 'centre',
  waterDistance: 500,
  surf: 0,
  waterX: 1,
  waterZ: 0,
  bloom: 0,
  city: 0,
  wind: 0.4,
  dusk: 0,
  openness: 0.4,
  ...changes,
});

const awake = { bloom: 1, city: 0.5 } as const;

/** Calls of single sounds. */
const SHOTS: Record<string, (engine: AudioEngine) => void> = {
  'step-stone': (e) => e.footstep('stone'),
  'step-gravel': (e) => e.footstep('gravel'),
  'step-grass': (e) => e.footstep('grass'),
  'step-wood': (e) => e.footstep('wood'),
  'step-metal': (e) => e.footstep('metal'),
  jump: (e) => e.jump(),
  land: (e) => e.land(0.6),
  splash: (e) => e.splash(),
  glideStart: (e) => e.glideStart(),
  glideEnd: (e) => e.glideEnd(),
  bicycleBell: (e) => e.bicycleBell(),
  tramBell: (e) => e.tramBell(),
  uiClick: (e) => e.uiClick(),
  seed: (e) => e.seed(0),
  needSeed: (e) => e.needSeed(),
  sense: (e) => e.sense(),
  mirror: (e) => e.control('mirror', 0),
  clamp: (e) => e.control('clamp', 1),
  turbine: (e) => e.control('turbine', 2),
  sluice: (e) => e.control('sluice', 3),
  switch: (e) => e.control('switch', 4),
  vine: (e) => e.control('vine', 5),
  plant: (e) => e.plant(),
  bloomFull: (e) => e.bloomFull(),
  solved: (e) => e.solved('solar'),
  finale: (e) => e.finale(),
};

/** Situations in the game.  */
interface Scene {
  state: Partial<AudioState>;
  sites?: number;
  /** Leaves only the music or only the world. */
  only?: 'music' | 'world';
  solo?: Layer;
  script?: (engine: AudioEngine, state: AudioState, time: number) => void;
}

const place = (kind: Parameters<AudioEngine['addSource']>[0], distance: number) =>
  function script(engine: AudioEngine, _: AudioState, time: number): void {
    if (time === 0) engine.addSource(kind, distance * 0.7, 1.5, -distance * 0.7);
  };

const SCENES: Record<string, Scene> = {
  'music-dormant': { only: 'music', state: { bloom: 0, city: 0 } },
  'music-first': { only: 'music', state: { bloom: 0.6, city: 0.04 } },
  'music-half': { only: 'music', state: { bloom: 0.9, city: 0.35 }, sites: 2 },
  'music-full': { only: 'music', state: { bloom: 1, city: 0.9 }, sites: 5 },
  'music-dusk': { only: 'music', state: { bloom: 1, city: 0.8, dusk: 1 }, sites: 4 },
  ...Object.fromEntries(
    LAYERS.map((solo) => [
      `solo-${solo}`,
      { only: 'music', solo, state: { bloom: 1, city: 0.9 }, sites: 5 } satisfies Scene,
    ]),
  ),
  'place-dormant': { state: {}, only: 'world' },
  'place-centre': { state: awake, only: 'world' },
  'place-canals': {
    state: { ...awake, district: 'canals', waterDistance: 5 },
    only: 'world',
  },
  'place-terraces': {
    state: { ...awake, district: 'terraces', openness: 0.7, wind: 0.6 },
    only: 'world',
  },
  'place-market': { state: { ...awake, district: 'market' }, only: 'world' },
  'place-wetlands-dusk': {
    state: { ...awake, district: 'wetlands', dusk: 1, openness: 1, waterDistance: 12 },
    only: 'world',
  },
  'move-ride': {
    state: { mode: 'ride' },
    only: 'world',
    script(_, s, time) {
      // Accelerate, then coast.
      s.speed = time < 4 ? time * 3 : Math.max(0, 12 - (time - 4) * 1.1);
    },
  },
  'move-glide': {
    state: { mode: 'glide', grounded: false, height: 30, openness: 1 },
    only: 'world',
    script(_, s, time) {
      s.speed = 15 + 13 * Math.sin(time * 0.7);
    },
  },
  'move-walk': {
    state: {},
    only: 'world',
    script(engine, _, time) {
      if (Math.floor(time / 0.5) !== Math.floor((time - 1 / 30) / 0.5)) engine.footstep('stone');
    },
  },
  'place-wakes': {
    state: { district: 'terraces', wind: 0.5 },
    only: 'world',
    script(_, s, time) {
      s.bloom = Math.min(1, Math.max(0, time - 4) / 10);
    },
  },
  'source-fountain': { state: {}, only: 'world', script: place('fountain', 5) },
  'source-turbine': { state: {}, only: 'world', script: place('turbine', 18) },
  'source-market': { state: awake, only: 'world', script: place('market', 8) },
  'source-birds': { state: {}, only: 'world', script: place('birds', 10) },
  'source-windchime': { state: { wind: 0.8 }, only: 'world', script: place('windchime', 5) },
  'source-tram': {
    state: {},
    only: 'world',
    script: (() => {
      let tram: ReturnType<AudioEngine['addSource']> | undefined;
      return (engine: AudioEngine, _: AudioState, time: number): void => {
        if (time === 0) tram = engine.addSource('tram', -80, 1.5, -6);
        tram?.move(-80 + time * 14, 1.5, -6);
      };
    })(),
  },
  'mix-plant': {
    state: { bloom: 0.2, city: 0.2 },
    sites: 1,
    script(engine, s, time) {
      if (Math.abs(time - 10) < 1e-6) engine.plant();
      if (time > 10) s.bloom = Math.min(1, 0.2 + (time - 10) / 5);
    },
  },
};

const library = new SoundLibrary();
const directions = new OfflineAudioContext(2, RATE, RATE);

interface Played {
  note: Note;
  chord: Chord;
  at: number;
}

interface Rendering {
  data: Samples[];
  notes: Played[];
  /** Seconds of calculation per second of sound: the share of one processor core. */
  load: number;
  voices: number;
}

async function render(
  seconds: number,
  scene: Scene,
  shot?: (engine: AudioEngine) => void,
  seed = 7,
): Promise<Rendering> {
  const context = new OfflineAudioContext(2, Math.round(seconds * RATE), RATE);
  const engine = new AudioEngine({ createContext: () => context, library, seed });
  engine.setSites(scene.sites ?? 0);
  engine.setVolume(1);
  engine.setMusic(1);
  await engine.unlock();
  const { mixer, music } = engine.debug!;
  const notes: Played[] = [];
  music.onNote = (note, chord, at) => notes.push({ note, chord, at });
  if (scene.only === 'world') mixer.buses.music.gain.value = mixer.musicHall.gain.value = 0;
  if (scene.only === 'music') {
    mixer.buses.ambience.gain.value = mixer.buses.effects.gain.value = 0;
    mixer.roomSend.gain.value = 0;
  }
  music.solo = scene.solo;
  const current = state(scene.state);
  const step = 1 / 30;
  let voices = 0;
  let frame = 0;
  const advance = (): void => {
    const time = frame * step;
    if (shot && frame === 3) {
      mixer.buses.music.gain.value = 0;
      shot(engine);
    }
    scene.script?.(engine, current, time);
    if (!shot) engine.update(current, step);
    voices = Math.max(voices, mixer.active);
    frame++;
    if (frame * step < seconds - 0.01) {
      void context.suspend(frame * step).then(() => {
        advance();
        void context.resume();
      });
    }
  };
  advance();
  const started = performance.now();
  const stalled = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error(`stalled at ${context.currentTime} s`)), 60000);
  });
  const result = await Promise.race([context.startRendering(), stalled]);
  const load = (performance.now() - started) / 1000 / seconds;
  const data = [result.getChannelData(0), result.getChannelData(1)] as Samples[];
  return { data, notes, load, voices };
}

const LENGTHS: Record<string, number> = { plant: 7, solved: 9, finale: 25, bloomFull: 6 };

const cut = (data: Samples[], from: number): Samples[] =>
  data.map((channel) => channel.slice(Math.round(from * RATE)));

/** Checks of the music against its own rules. */
function checkMusic({ notes }: Rendering, seconds: number): Record<string, unknown> {
  const layers: Record<string, number> = {};
  let fitting = 0;
  let strong = 0;
  let strongFitting = 0;
  const pitched = notes.filter(({ note }) => note.layer !== 'drum' && note.layer !== 'shaker');
  for (const { note } of notes) layers[note.layer] = (layers[note.layer] ?? 0) + 1;
  for (const { note, chord } of pitched) {
    const fits =
      chord.tones.includes(pitchClass(note.midi)) || pitchClass(note.midi) === chord.bass;
    if (fits) fitting++;
    if (note.beat % 2 === 0) {
      strong++;
      if (fits) strongFitting++;
    }
  }
  return {
    notesPerSecond: +(pitched.length / seconds).toFixed(2),
    inChord: +(fitting / pitched.length).toFixed(3),
    strongInChord: +(strongFitting / strong).toFixed(3),
    chords: [...new Set(notes.map(({ chord }) => chord.name))].join(' '),
    layers,
  };
}

const kept = new Map<string, Samples[]>();
const rates = new Map<string, number>();

const lab = {
  shots: Object.keys(SHOTS),
  scenes: Object.keys(SCENES),
  async shot(name: string, seed = 7): Promise<Report & { load: number; voices: number }> {
    const seconds = LENGTHS[name] ?? 3;
    const rendering = await render(seconds + 0.1, { state: {}, only: 'world' }, SHOTS[name]!, seed);
    const data = cut(rendering.data, 0.1);
    kept.set(name, data);
    return { ...analyse(data, RATE), load: rendering.load, voices: rendering.voices };
  },
  async scene(name: string, seconds: number, seed = 7): Promise<Record<string, unknown>> {
    const scene = SCENES[name]!;
    const rendering = await render(seconds, scene, undefined, seed);
    kept.set(name, rendering.data);
    return {
      ...analyse(cut(rendering.data, 1), RATE),
      load: rendering.load,
      voices: rendering.voices,
      ...(scene.only === 'world' ? {} : checkMusic(rendering, seconds)),
    };
  },
  /** Raw buffers of the library, without the mixer. */
  buffers(): Record<string, Report> {
    const reports: Record<string, Report> = {};
    for (const name of library.names()) {
      const buffer = library.get(name)![0]!;
      const data = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
        buffer.getChannelData(i),
      );
      kept.set(`buffer-${name}`, data as Samples[]);
      rates.set(`buffer-${name}`, buffer.sampleRate);
      reports[name] = analyse(data as Samples[], buffer.sampleRate);
    }
    return reports;
  },
  /** Error of each instrument sample in cents. */
  tuning(): Record<string, number[]> {
    const result: Record<string, number[]> = {};
    for (const name of library.names()) {
      const notes = library.notesOf(name);
      if (!notes) continue;
      result[name] = notes.map((midi, i) => {
        const buffer = library.get(name)![i]!;
        const data = buffer.getChannelData(0) as Samples;
        const size = 32768;
        const found = pitches(data, buffer.sampleRate, Math.round(buffer.sampleRate * 0.05), size);
        const close = found.filter(([pitch]) => Math.abs(pitch - midi) < 1);
        return close.length > 0 ? Math.round((close[0]![0] - midi) * 100) : Number.NaN;
      });
    }
    return result;
  },
  sheet(names: string[], columns = 3, width = 420, height = 170): string {
    const items = names.map((name) => ({
      label: name,
      data: kept.get(name)![0]!,
      rate: rates.get(name) ?? RATE,
    }));
    return drawSheet(items, columns, width, height).toDataURL('image/png');
  },
  async prepare(): Promise<{ wall: number; main: number; worst: number; megabytes: number }> {
    const started = performance.now();
    await library.load(RATE);
    const wall = performance.now() - started;
    // Chrome can wait forever when an offline context has to load the data for HRTF after it has
    // started. This context loads it before, and it stays alive so that the data does too.
    const panner = directions.createPanner();
    panner.panningModel = 'HRTF';
    const tone = directions.createOscillator();
    tone.connect(panner).connect(directions.destination);
    tone.start();
    await directions.startRendering();
    return {
      wall,
      main: library.cost.total,
      worst: library.cost.worst,
      megabytes: library.bytes / 1e6,
    };
  },
  /** Level in dB and centre of the spectrum in Hz for every half second. */
  profile(name: string): string[] {
    const data = kept.get(name)!;
    const step = RATE / 2;
    return Array.from({ length: Math.floor(data[0]!.length / step) }, (_, i) => {
      const part = data.map((channel) => channel.slice(i * step, (i + 1) * step));
      const { rms, centroid } = analyse(part, RATE);
      return `${rms.toFixed(0)}/${centroid.toFixed(0)}`;
    });
  },
  /** Runs the real engine at 60 frames per second and measures the main thread. */
  async live(seconds: number): Promise<Record<string, unknown>> {
    const engine = new AudioEngine({ seed: 3 });
    const errors: string[] = [];
    // Everything has to be allowed before the audio is unlocked.
    engine.footstep('stone');
    const tram = engine.addSource('tram', -40, 1, -5);
    for (let i = 0; i < 12; i++) engine.addSource('fountain', i * 9 - 50, 1, i * 4 - 20);
    engine.addSource('windchime', 3, 2, 3);
    engine.addSource('birds', -8, 5, 3);
    engine.addSource('turbine', 60, 30, 0);
    const started = performance.now();
    const gaps: number[] = [];
    let before = started;
    let ready = 0;
    void engine.unlock().then(() => (ready = performance.now() - started));
    const costs: number[] = [];
    const s = state({ ...awake, district: 'market', waterDistance: 9, dusk: 0.4 });
    const districts = ['centre', 'canals', 'terraces', 'market', 'energy', 'wetlands'];
    const surfaces = ['stone', 'gravel', 'grass', 'wood', 'metal'] as const;
    let frames = 0;
    await new Promise<void>((resolve) => {
      const tick = (): void => {
        const at = performance.now();
        gaps.push(at - before);
        before = at;
        const time = (at - started) / 1000;
        s.x = Math.sin(time * 0.6) * 30;
        s.yaw = time;
        s.speed = 6;
        s.openness = 0.5 + 0.5 * Math.sin(time);
        s.district = districts[Math.floor(time / 2) % 6]!;
        s.mode = (['walk', 'ride', 'glide'] as const)[Math.floor(time / 3) % 3]!;
        s.grounded = s.mode !== 'glide';
        const begin = performance.now();
        try {
          engine.update(s, 1 / 60);
          tram.move(-40 + time * 9, 1, -5);
          if (frames % 25 === 0) engine.footstep(surfaces[(frames / 25) % 5]!, 0.7);
          if (frames % 200 === 150) engine.seed(frames / 200);
          if (frames === 400) engine.plant({ x: 1, y: 0, z: 3 });
          if (frames === 700) engine.solved('wind');
          if (frames === 760) engine.finale();
        } catch (error) {
          errors.push(String(error));
        }
        costs.push(performance.now() - begin);
        frames++;
        if (time < seconds) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    const voices = engine.debug?.mixer.active;
    const { context } = engine.debug!.mixer;
    engine.pause();
    await new Promise((resolve) => setTimeout(resolve, 700));
    const paused = context.state;
    engine.resume();
    await new Promise((resolve) => setTimeout(resolve, 300));
    const resumed = context.state;
    engine.pause();
    costs.sort((a, b) => a - b);
    gaps.sort((a, b) => a - b);
    return {
      ready,
      cost: engine.library.cost,
      sampleRate: context.sampleRate,
      frames,
      updateMean: costs.reduce((sum, value) => sum + value, 0) / costs.length,
      update99: costs[Math.floor(costs.length * 0.99)],
      updateWorst: costs.at(-1),
      gap99: gaps[Math.floor(gaps.length * 0.99)],
      gapWorst: gaps.at(-1),
      voices,
      paused,
      resumed,
      errors: [...new Set(errors)],
    };
  },
  /** Samples of a rendering as 16-bit numbers in base64, to look at it with other tools. */
  samples(name: string): string {
    const data = kept.get(name)!;
    const bytes = new Uint8Array(data[0]!.length * 2 * 2);
    const view = new DataView(bytes.buffer);
    data[0]!.forEach((value, i) => {
      view.setInt16(i * 4, value * 32767, true);
      view.setInt16(i * 4 + 2, (data[1] ?? data[0])![i]! * 32767, true);
    });
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192)
      text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(text);
  },
};

declare global {
  interface Window {
    audioLab: typeof lab;
  }
}
window.audioLab = lab;

// Buttons

const live = new AudioEngine({ library });
const current = state({ bloom: 0.5, city: 0.3 });
const status = document.querySelector('#status')!;
const controls = document.querySelector('#controls')!;

function group(title: string): HTMLElement {
  const box = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = title;
  box.append(legend);
  controls.append(box);
  return box;
}

function button(box: HTMLElement, label: string, action: () => void): void {
  const element = document.createElement('button');
  element.textContent = label;
  element.addEventListener('click', () => {
    void live.unlock().then(() => {
      status.textContent = `Last sound: ${label}`;
      action();
    });
  });
  box.append(element);
}

const shots = group('Sounds');
for (const [name, call] of Object.entries(SHOTS)) button(shots, name, () => call(live));
const places = group('Places');
for (const [name, scene] of Object.entries(SCENES)) {
  button(places, name, () => {
    Object.assign(current, state(scene.state));
    live.setSites(scene.sites ?? 0);
  });
}
const values = group('State');
for (const key of ['bloom', 'city', 'wind', 'dusk', 'openness'] as const) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'range';
  input.max = '1';
  input.step = '0.01';
  input.value = String(current[key]);
  input.addEventListener('input', () => (current[key] = Number(input.value)));
  label.append(key, input);
  values.append(label);
}
button(values, 'Pause', () => live.pause());
button(values, 'Resume', () => live.resume());

let last = performance.now();
const frame = (now: number): void => {
  live.update(current, Math.min(0.1, (now - last) / 1000));
  last = now;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
