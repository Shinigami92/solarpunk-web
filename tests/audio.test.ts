import { describe, expect, it } from 'vitest';
import { RECIPES, renderRecipe } from '../src/audio/bank.ts';
import { ensemble, midiToFrequency, peakOf, pluck, wander } from '../src/audio/dsp.ts';
import { AudioEngine, type AudioState } from '../src/audio/engine.ts';
import type { SoundLibrary } from '../src/audio/library.ts';
import { Mixer } from '../src/audio/mixer.ts';
import {
  BARS_PER_VERSE,
  BEATS_PER_BAR,
  chordTone,
  CHORDS,
  Composer,
  LAYERS,
  layerLevels,
  makeMotif,
  nearest,
  pitchClass,
  placeMotif,
  PROGRESSIONS,
  SCALE,
  varyMotif,
  walkScale,
  type Bar,
  type Levels,
  type Mood,
} from '../src/audio/theory.ts';
import { VoiceLimiter } from '../src/audio/voices.ts';
import { Random } from '../src/world/random.ts';

const scale: readonly number[] = SCALE;
const moods: Record<string, Mood> = {
  asleep: { bloom: 0, city: 0, sites: 0, dusk: 0 },
  first: { bloom: 0.7, city: 0.03, sites: 0, dusk: 0 },
  half: { bloom: 1, city: 0.4, sites: 2, dusk: 0 },
  full: { bloom: 1, city: 1, sites: 5, dusk: 0 },
  evening: { bloom: 1, city: 1, sites: 5, dusk: 1 },
};
const write = (mood: Mood, bars: number, seed = 1): Bar[] => {
  const composer = new Composer(new Random(seed));
  return Array.from({ length: bars }, () => composer.next(mood));
};
const emptyLevels = (): Levels =>
  Object.fromEntries(LAYERS.map((layer) => [layer, 0])) as unknown as Levels;

describe('harmony', () => {
  it('keeps every chord inside one key', () => {
    for (const { bass, tones } of Object.values(CHORDS)) {
      for (const tone of [bass, ...tones]) expect(scale).toContain(tone);
    }
  });

  it('never repeats a chord between neighbours of a day progression', () => {
    for (const progression of [...PROGRESSIONS.day, ...PROGRESSIONS.dusk]) {
      expect(progression).toHaveLength(BARS_PER_VERSE);
      progression.forEach((chord, i) => {
        expect(chord).not.toBe(progression[(i + 1) % progression.length]);
      });
    }
  });

  it('finds the nearest tone and walks through a scale', () => {
    expect(nearest([2, 6, 9], 61)).toBe(62);
    expect(walkScale([2, 4, 6, 9, 11], 62, 3)).toBe(69);
    expect(walkScale([2, 4, 6, 9, 11], 62, -1)).toBe(59);
  });

  it('counts chord tones upwards', () => {
    for (const chord of Object.values(CHORDS)) {
      let last = 0;
      for (let i = 0; i < 12; i++) {
        const midi = chordTone(chord, 60, i);
        expect(midi).toBeGreaterThan(last);
        expect(chord.tones).toContain(pitchClass(midi));
        last = midi;
      }
      expect(chordTone(chord, 60, 0)).toBeGreaterThanOrEqual(60);
    }
  });
});

describe('phrases', () => {
  it('puts strong beats on chord tones and stays in the scale', () => {
    const random = new Random(5);
    for (let i = 0; i < 200; i++) {
      const motif = varyMotif(makeMotif(random), random);
      const chord = random.pick(PROGRESSIONS.day.flat());
      const notes = placeMotif(motif, chord, 74);
      for (const { beat, length, midi } of notes) {
        expect(scale).toContain(pitchClass(midi));
        expect(midi).toBeGreaterThanOrEqual(62);
        expect(midi).toBeLessThanOrEqual(88);
        expect(beat + length).toBeLessThanOrEqual(BEATS_PER_BAR);
      }
      for (const { midi } of notes.filter((note) => note.beat % 2 === 0)) {
        expect(chord.tones).toContain(pitchClass(midi));
      }
    }
  });

  it('varies a motif without losing it', () => {
    const random = new Random(9);
    for (let i = 0; i < 100; i++) {
      const motif = makeMotif(random);
      const varied = varyMotif(motif, random);
      const same = varied.filter((note) =>
        motif.some(({ beat, step }) => beat === note.beat && step === note.step),
      );
      expect(varied).not.toEqual(motif);
      expect(same.length).toBeGreaterThanOrEqual(motif.length - 1);
    }
  });
});

describe('Composer', () => {
  it('writes the same music for the same random numbers', () => {
    expect(write(moods['half']!, 40, 3)).toEqual(write(moods['half']!, 40, 3));
    expect(write(moods['half']!, 40, 3)).not.toEqual(write(moods['half']!, 40, 4));
  });

  it('adds layers while the city wakes up', () => {
    const count = (mood: Mood): number =>
      new Set(write(mood, 24).flatMap(({ notes }) => notes.map(({ layer }) => layer))).size;
    const counts = ['asleep', 'first', 'half', 'full'].map((name) => count(moods[name]!));
    expect(counts[0]).toBe(1);
    expect(counts.at(-1)).toBe(LAYERS.length);
    for (let i = 1; i < counts.length; i++) {
      expect(counts[i]!).toBeGreaterThanOrEqual(counts[i - 1]!);
    }
  });

  it('never takes a layer away when the bloom grows', () => {
    let last = emptyLevels();
    for (let i = 0; i <= 20; i++) {
      const share = i / 20;
      const mood = { bloom: share, city: share, sites: Math.floor(share * 5), dusk: 0 };
      const levels = layerLevels(mood, emptyLevels());
      for (const layer of LAYERS) {
        expect(levels[layer]).toBeGreaterThanOrEqual(last[layer]);
        expect(levels[layer]).toBeLessThanOrEqual(1);
      }
      last = levels;
    }
  });

  it('rests between songs, but not for too long', () => {
    for (const mood of Object.values(moods)) {
      const bars = write(mood, 200);
      const share = bars.filter(({ rest }) => rest).length / bars.length;
      expect(share).toBeGreaterThan(0.1);
      expect(share).toBeLessThan(0.55);
      let run = 0;
      for (const { rest } of bars) {
        run = rest ? run + 1 : 0;
        expect(run).toBeLessThanOrEqual(7);
      }
    }
  });

  it('keeps all notes in the bar, in range and in the key', () => {
    for (const mood of Object.values(moods)) {
      for (const { notes } of write(mood, 100, 11)) {
        for (const { layer, beat, midi, velocity } of notes) {
          expect(beat).toBeGreaterThanOrEqual(0);
          expect(beat).toBeLessThan(BEATS_PER_BAR);
          expect(velocity).toBeGreaterThan(0);
          expect(velocity).toBeLessThanOrEqual(1);
          if (layer === 'drum' || layer === 'shaker') continue;
          expect(scale).toContain(pitchClass(midi));
          expect(midi).toBeGreaterThanOrEqual(33);
          expect(midi).toBeLessThanOrEqual(90);
        }
      }
    }
  });
});

describe('VoiceLimiter', () => {
  it('never gives more voices than it has', () => {
    const limiter = new VoiceLimiter(4);
    const slots = Array.from({ length: 4 }, (_, i) => limiter.acquire(i * 0.1, 10, 1));
    expect(new Set(slots).size).toBe(4);
    expect(limiter.active(1)).toBe(4);
    limiter.acquire(1, 10, 1);
    expect(limiter.active(1)).toBe(4);
  });

  it('replaces the least important and oldest voice first', () => {
    const limiter = new VoiceLimiter(3);
    limiter.acquire(0, 10, 2);
    const oldest = limiter.acquire(0.1, 10, 1);
    limiter.acquire(0.2, 10, 1);
    expect(limiter.acquire(1, 10, 1)).toBe(oldest);
  });

  it('refuses a voice when all others matter more', () => {
    const limiter = new VoiceLimiter(2);
    limiter.acquire(0, 10, 3);
    limiter.acquire(0, 10, 3);
    expect(limiter.acquire(1, 1, 1)).toBe(-1);
    expect(limiter.acquire(11, 1, 1)).toBeGreaterThanOrEqual(0);
  });
});

describe('Mixer', () => {
  /** Knows when each source starts and stops. All other parts only have to be there. */
  class Context {
    currentTime = 10;
    readonly sources: { from: number; to: number }[] = [];

    node(more: object = {}): unknown {
      const param = { value: 0, setTargetAtTime() {}, setValueAtTime() {} };
      const parts: Record<string | symbol, unknown> = { connect: (to: unknown) => to, ...more };
      return new Proxy(parts, { get: (all, key) => all[key] ?? param });
    }
    createBufferSource(): unknown {
      const source = { from: Infinity, to: Infinity };
      this.sources.push(source);
      return this.node({
        start: (at: number) => (source.from = at),
        stop: (at: number) => (source.to = at),
        addEventListener() {},
      });
    }
    createOscillator = (): unknown => this.node({ start() {} });
    createGain = (): unknown => this.node();
    createBiquadFilter = this.createGain;
    createDynamicsCompressor = this.createGain;
    createWaveShaper = this.createGain;
    createConvolver = this.createGain;
  }

  it('forgets the melodies of the old game', () => {
    const context = new Context();
    const library = { get: () => [{ duration: 3 }], notesOf: () => undefined };
    const mixer = new Mixer(
      context as unknown as BaseAudioContext,
      library as unknown as SoundLibrary,
      new Random(1),
    );
    const play = (at: number): void =>
      mixer.play({ name: 'glass', bus: 'cues', gain: 0.2, at, priority: 4 });
    for (let i = 0; i < 80; i++) play(10 + i * 0.2);
    expect(mixer.active).toBeGreaterThan(10);
    context.currentTime = 12;
    mixer.silence();
    expect(mixer.active).toBe(0);
    const later = context.sources.filter(({ from }) => from > 12.3);
    expect(later.length).toBeGreaterThan(20);
    expect(later.every(({ from, to }) => to < from)).toBe(true);
    // The new game has all voices for itself, and nothing cuts them.
    play(12.5);
    expect(mixer.active).toBe(1);
    expect(context.sources.at(-1)).toEqual({ from: 12.5, to: Infinity });
  });
});

describe('synthesis', () => {
  /** Strength of one frequency in a slice of a signal. */
  const level = (data: Float32Array, rate: number, frequency: number): number => {
    let re = 0;
    let im = 0;
    data.forEach((value, i) => {
      const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / data.length);
      re += value * window * Math.cos((2 * Math.PI * frequency * i) / rate);
      im += value * window * Math.sin((2 * Math.PI * frequency * i) / rate);
    });
    return Math.hypot(re, im);
  };

  it('plucks strings in tune', () => {
    const rate = 44100;
    for (const midi of [45, 57, 69, 81]) {
      const frequency = midiToFrequency(midi);
      const options = { frequency, seconds: 1, decay: 4, brightness: 0.4 };
      const data = pluck(rate, new Random(midi), options).slice(4000, 36768);
      let best = 0;
      let highest = 0;
      for (let cents = -40; cents <= 40; cents += 2) {
        const strength = level(data, rate, frequency * 2 ** (cents / 1200));
        if (strength > highest) {
          highest = strength;
          best = cents;
        }
      }
      expect(Math.abs(best)).toBeLessThanOrEqual(6);
    }
  });

  it('repeats ensemble tones and slow curves without a seam', () => {
    const data = ensemble(8192, 24000, new Random(1), {
      frequency: 220,
      harmonics: [1, 0.5],
      width: 15,
    });
    const steps = Array.from(data, (value, i) => Math.abs(value - data.at(i - 1)!));
    expect(steps[0]!).toBeLessThanOrEqual(Math.max(...steps.slice(1)));
    const curve = wander(100, 5, new Random(2), true);
    expect(curve[0]).toBeCloseTo(curve[99]!, 5);
  });

  it('closes all loops without a click', () => {
    const loops = new Set([
      'pad',
      'flute',
      'canal',
      'fountain',
      'turbine',
      'tram',
      'voices',
      'insects',
    ]);
    for (const recipe of RECIPES.filter(({ name }) => loops.has(name))) {
      for (const data of renderRecipe(recipe, 0, 48000)) {
        let largest = 0;
        for (let i = 1; i < data.length; i++) {
          largest = Math.max(largest, Math.abs(data[i]! - data[i - 1]!));
        }
        expect(Math.abs(data[0]! - data.at(-1)!)).toBeLessThanOrEqual(largest);
      }
    }
  });

  it('calculates clean buffers within the memory budget', () => {
    let bytes = 0;
    for (const recipe of RECIPES) {
      for (let variant = 0; variant < recipe.variants; variant++) {
        for (const data of renderRecipe(recipe, variant, 48000)) {
          bytes += data.byteLength;
          const peak = peakOf(data);
          expect(Number.isFinite(peak)).toBe(true);
          expect(peak).toBeGreaterThan(0.01);
          expect(peak).toBeLessThanOrEqual(1);
          const mean = data.reduce((sum, value) => sum + value, 0) / data.length;
          expect(Math.abs(mean)).toBeLessThan(0.002);
        }
      }
    }
    expect(bytes).toBeLessThan(50e6);
  });
});

describe('AudioEngine', () => {
  it('does nothing without audio in the browser', async () => {
    const engine = new AudioEngine();
    const state: AudioState = {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      speed: 0,
      mode: 'walk',
      grounded: true,
      carried: 0,
      height: 1.7,
      district: 'centre',
      waterDistance: 10,
      surf: 0,
      waterX: 1,
      waterZ: 0,
      bloom: 0,
      city: 0,
      wind: 0,
      dusk: 0,
      openness: 0,
    };
    const use = (): void => {
      engine.setVolume(0.5);
      engine.update(state, 0.1);
      engine.footstep('stone', 1);
      engine.seed(1);
      engine.plant();
      engine.solved('solar');
      engine.finale();
      engine.pause();
      engine.resume();
      const source = engine.addSource('fountain', 0, 0, 0);
      source.move(1, 1, 1);
      source.setLevel(0.5);
      source.remove();
    };
    expect(use).not.toThrow();
    await engine.unlock();
    expect(use).not.toThrow();
  });
});
