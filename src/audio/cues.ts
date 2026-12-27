import type { Mixer, Place, Shot } from './mixer.ts';
import type { Music } from './music.ts';
import { chordTone, CHORDS, nearest, type Chord } from './theory.ts';

export type ControlKind = 'mirror' | 'clamp' | 'turbine' | 'sluice' | 'switch' | 'vine';

const MACHINES: Record<ControlKind, { sample: string; gain: number }> = {
  mirror: { sample: 'mirror', gain: 0.34 },
  clamp: { sample: 'clamp', gain: 0.36 },
  turbine: { sample: 'turbine-turn', gain: 0.42 },
  sluice: { sample: 'sluice', gain: 0.4 },
  switch: { sample: 'switch', gain: 0.38 },
  vine: { sample: 'vine', gain: 0.3 },
};

/** Each site has its own short melody, so that players recognise it. Time in seconds and pitch. */
const MELODIES: Record<string, readonly (readonly [at: number, midi: number, hold: number])[]> = {
  solar: [
    [0, 74, 0.35],
    [0.45, 78, 0.35],
    [0.9, 81, 0.8],
    [1.8, 83, 0.35],
    [2.25, 81, 0.35],
    [2.7, 86, 1.9],
  ],
  wind: [
    [0, 81, 0.6],
    [0.68, 78, 0.2],
    [0.9, 76, 0.7],
    [1.8, 76, 0.35],
    [2.25, 78, 0.35],
    [2.7, 81, 1.9],
  ],
  garden: [
    [0, 74, 0.2],
    [0.23, 76, 0.2],
    [0.45, 78, 0.35],
    [0.9, 83, 0.8],
    [1.8, 81, 0.35],
    [2.25, 76, 0.35],
    [2.7, 78, 1.9],
  ],
  water: [
    [0, 83, 0.35],
    [0.45, 81, 0.35],
    [0.9, 78, 0.8],
    [1.8, 76, 0.35],
    [2.25, 81, 0.35],
    [2.7, 78, 1.9],
  ],
  tram: [
    [0, 74, 0.2],
    [0.45, 74, 0.2],
    [0.68, 78, 0.2],
    [0.9, 81, 0.8],
    [1.8, 81, 0.2],
    [2.25, 83, 0.35],
    [2.7, 86, 1.9],
  ],
};

/** Musical moments that answer to what the player does. They always fit the current chord. */
export class Cues {
  private readonly mixer: Mixer;
  private readonly music: Music;
  /** End of the last large cue. The next one waits for it. */
  private busy = 0;

  constructor(mixer: Mixer, music: Music) {
    this.mixer = mixer;
    this.music = music;
  }

  private tone(name: string, midi: number, gain: number, at: number, more?: Partial<Shot>): void {
    this.mixer.play({ name, midi, gain, at, bus: 'cues', hall: 0.45, priority: 4, ...more });
  }

  private swell(chord: Chord, gain: number, at: number, shape: [number, number, number]): void {
    const [attack, hold, release] = shape;
    const more = { attack, hold, release, hall: 0.55 };
    this.tone('pad', nearest([chord.bass], 38), gain, at, more);
    chord.tones.slice(0, 4).forEach((tone, i) => {
      const pan = (i / 3) * 1.2 - 0.6;
      this.tone('pad', nearest([tone], 62), gain * 0.75, at, { ...more, pan });
    });
  }

  seed(index: number, place?: Place): void {
    const { mixer, music } = this;
    const { now, random } = mixer;
    // Several seeds in a row climb up the chord.
    const step = index % 6;
    [0, 1, 3].forEach((up, i) => {
      const midi = chordTone(music.chord, 74, step + up);
      const at = now + i * 0.085 + random.range(0, 0.008);
      this.tone('glass', midi, 0.15 * (1 - i * 0.2), at, { pan: (i - 1) * 0.3 });
    });
    this.tone('pluck', chordTone(music.chord, 62, step), 0.17, now, { lowpass: 5000 });
    mixer.play({ name: 'vine', bus: 'cues', gain: 0.06, rate: 1.5, place, near: 6 });
  }

  /** A drop of sunlight: one small bell. A chain of them plays a run upwards. */
  drop(streak: number): void {
    const { mixer, music } = this;
    const step = streak % 14;
    const midi = chordTone(music.chord, 76, step < 8 ? step : 14 - step);
    this.tone('glass', midi, 0.055, mixer.now, { pan: mixer.random.range(-0.2, 0.2) });
  }

  /** A block wakes up: warmth from below, then a harp, leaves and glass rise with the wave. */
  plant(place?: Place): void {
    const { mixer, music } = this;
    const { now, random } = mixer;
    const { chord } = music;
    music.breathe(4.6);
    mixer.duck(0.2, 0.45, 3.4, 1.8);
    this.busy = now + 3.6;
    // The seed falls into the earth.
    if (place) mixer.play({ name: 'vine', bus: 'cues', gain: 0.2, place, near: 5, priority: 3 });
    this.tone('drum', 0, 0.26, now, { variant: 0, hall: 0.3 });
    this.tone('bass', nearest([chord.bass], 38), 0.2, now + 0.02, { hall: 0.1 });
    this.swell(chord, 0.12, now, [2.6, 0.7, 2.4]);
    mixer.play({ name: 'growth', bus: 'cues', gain: 0.4, room: 0.3, priority: 4 });
    // The run starts slowly, hurries, and opens at the top.
    const steps = 14;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const at = now + 0.15 + 2.3 * t ** 0.84 + random.range(0, 0.014);
      const midi = chordTone(chord, 50, i);
      const gain = 0.1 + 0.2 * t ** 0.8;
      const pan = Math.sin(i * 1.3) * 0.45;
      this.tone('pluck', midi, gain, at, { pan, lowpass: 2200 + 5200 * t });
      if (i % 3 === 2) this.tone('marimba', midi, 0.1 + 0.08 * t, at, { pan: -0.3 });
    }
    // The wave arrives: the ground answers, a voice sings, and glass sparkles over it.
    const peak = now + 2.45;
    this.tone('drum', 0, 0.3, peak, { variant: 1, hall: 0.4 });
    this.tone('bass', nearest([chord.bass], 38), 0.27, peak, { hall: 0.1 });
    this.tone('flute', chordTone(chord, 74, 1), 0.15, peak - 0.55, {
      attack: 0.5,
      hold: 0.8,
      release: 1.2,
      vibrato: 12,
      lowpass: 3800,
      hall: 0.7,
    });
    for (let i = 0; i < 11; i++) {
      const at = peak - 0.3 + i * 0.15 + random.range(0, 0.06);
      const midi = chordTone(chord, 81, random.int(0, 5));
      const gain = 0.12 * (1 - i / 14);
      this.tone('glass', midi, gain, at, { pan: random.range(-0.7, 0.7), hall: 0.6 });
    }
  }

  /** The last block of a district: a bright answer to the sound of planting. */
  bloomFull(): void {
    const { mixer, music } = this;
    const at = Math.max(mixer.now, this.busy);
    const { chord } = music;
    music.breathe(at - mixer.now + 4);
    this.busy = at + 2.6;
    this.tone('drum', 0, 0.36, at, { variant: 1, hall: 0.3 });
    this.tone('bass', nearest([chord.bass], 38), 0.28, at);
    this.swell(chord, 0.085, at, [0.5, 1.4, 2.4]);
    for (let i = 0; i < 10; i++) {
      const midi = chordTone(chord, 69, i);
      this.tone('marimba', midi, 0.17, at + i * 0.075, { pan: i / 9 - 0.5 });
      if (i > 3) this.tone('glass', midi, 0.1, at + 0.3 + i * 0.11, { pan: 0.5 - i / 9 });
    }
    for (const up of [0, 1, 2]) {
      this.tone('chime', chordTone(chord, 74, up), 0.1, at + 0.85 + up * 0.03, { hall: 0.7 });
    }
  }

  control(kind: ControlKind, step: number, place?: Place): void {
    const { mixer, music } = this;
    const { now, random } = mixer;
    const { sample, gain } = MACHINES[kind];
    const rate = random.range(0.96, 1.04);
    mixer.play({
      name: sample,
      bus: 'effects',
      gain,
      rate,
      place,
      near: 5,
      room: 0.35,
      priority: 3,
    });
    // A quiet note climbs with each step, so that progress can be heard.
    const late = { mirror: 0.6, clamp: 0.24, turbine: 1.5, sluice: 0.5, switch: 0.26, vine: 0.12 }[
      kind
    ];
    const midi = chordTone(music.chord, 62, step % 8);
    const name = kind === 'vine' ? 'pluck' : 'marimba';
    this.tone(name, midi, 0.16, now + late, { priority: 3 });
    if (kind === 'vine') this.tone('glass', midi + 12, 0.08, now + late + 0.09, { priority: 3 });
  }

  /** A site runs again: its own melody over a cadence that comes home. */
  solved(site: string): void {
    const { mixer, music } = this;
    const { random } = mixer;
    const at = Math.max(mixer.now + 0.35, this.busy);
    const { G, A, D } = CHORDS;
    music.breathe(at - mixer.now + 6.4, D);
    mixer.duck(0.2, 0.5, at - mixer.now + 4.6, 2.4);
    this.busy = at + 5.4;
    const parts = [
      { chord: G, start: 0, shape: [0.4, 0.7, 1.1] },
      { chord: A, start: 1.8, shape: [0.3, 0.4, 0.9] },
      { chord: D, start: 2.7, shape: [0.4, 2, 3] },
    ] as const;
    for (const { chord, start, shape } of parts) {
      this.swell(chord, 0.085, at + start, [...shape]);
      this.tone('bass', nearest([chord.bass], 40), 0.3, at + start, { hall: 0.1 });
      this.tone('drum', 0, 0.34, at + start, { variant: random.int(0, 1), hall: 0.3 });
      const count = start === 2.7 ? 9 : 5;
      for (let i = 0; i < count; i++) {
        const when = at + start + 0.03 + i * (start === 2.7 ? 0.1 : 0.15);
        const pan = Math.sin(i * 1.7) * 0.4;
        this.tone('pluck', chordTone(chord, 50, i + 1), 0.15, when, { pan, lowpass: 5200 });
      }
    }
    for (const [start, midi, hold] of MELODIES[site] ?? MELODIES['solar']!) {
      const more = { attack: 0.07, hold, release: 0.5, vibrato: 13, lowpass: 4200, hall: 0.6 };
      this.tone('flute', midi, 0.16, at + start, more);
      this.tone('glass', midi, 0.1, at + start, { pan: 0.2 });
    }
    for (let i = 0; i < 7; i++) {
      const midi = chordTone(D, 81, random.int(0, 5));
      const pan = random.range(-0.7, 0.7);
      this.tone('glass', midi, 0.06, at + 3.3 + i * 0.21, { pan, hall: 0.65 });
    }
  }

  /** Sun sense: a warm pulse that runs outwards and comes back as an echo. */
  sense(): void {
    const { mixer, music } = this;
    const { now } = mixer;
    const low = chordTone(music.chord, 62, 0);
    for (const midi of [low, low + 12]) {
      this.tone('flute', midi, 0.07, now, {
        attack: 0.3,
        hold: 0.2,
        release: 1.5,
        lowpass: 1500,
        hall: 0.8,
      });
    }
    [0, 0.34, 0.68, 1.02].forEach((delay, i) => {
      const pan = i === 0 ? 0 : i % 2 === 0 ? 0.6 : -0.6;
      const more = { pan, lowpass: 5000 - i * 1000, hall: 0.6 + i * 0.1 };
      this.tone('glass', low + 12, 0.15 * 0.55 ** i, now + delay, more);
    });
    mixer.play({ name: 'cloth-open', bus: 'cues', gain: 0.05, rate: 0.6, lowpass: 900, hall: 0.6 });
  }

  /** Friendly and unfinished: something is still missing. */
  needSeed(): void {
    const { mixer, music } = this;
    const { now } = mixer;
    this.tone('marimba', chordTone(music.chord, 60, 1), 0.2, now, { lowpass: 2200, hall: 0.2 });
    this.tone('marimba', chordTone(music.chord, 60, 0), 0.17, now + 0.17, {
      lowpass: 1800,
      hall: 0.2,
    });
    mixer.play({ name: 'vine', bus: 'cues', gain: 0.06, rate: 0.85, lowpass: 2500 });
  }

  /** The whole city lights up: eighteen seconds that grow from one voice to all of them. */
  finale(): void {
    const { mixer, music } = this;
    const { random } = mixer;
    const { Bm, G, DF, A, D, Em } = CHORDS;
    const at = Math.max(mixer.now + 0.2, this.busy);
    const beat = 0.56;
    const chords = [Bm, G, DF, A, Em, G, A, D] as const;
    const melody = [78, 81, 83, 81, 86, 83, 85, 86];
    const total = chords.length * beat * 4 + 5;
    music.breathe(at - mixer.now + total, D);
    mixer.duck(0.2, 0.55, at - mixer.now + total - 3, 4);
    this.busy = at + total;
    chords.forEach((chord, i) => {
      const start = at + i * beat * 4;
      const last = i === chords.length - 1;
      const power = 0.45 + (0.55 * i) / (chords.length - 1);
      this.swell(chord, 0.09 * power, start, last ? [0.4, 4.4, 4] : [0.7, beat * 4 - 0.7, 1.4]);
      this.tone('bass', nearest([chord.bass], 38), 0.32 * power, start, { hall: 0.1 });
      if (i > 1) {
        for (const [when, kind, gain] of [
          [0, 0, 0.38],
          [1.5, 1, 0.2],
          [2.5, 0, 0.28],
          [3.5, 2, 0.18],
        ] as const) {
          if (last && when > 0) break;
          const variant = kind * 2 + random.int(0, 1);
          this.tone('drum', 0, gain * power, start + when * beat, { variant, hall: 0.3 });
        }
      }
      const notes = last ? 14 : 8;
      for (let k = 0; k < notes; k++) {
        const when = start + k * (last ? 0.1 : beat / 2);
        const midi = chordTone(chord, 50, last || k < 5 ? k : 9 - k);
        this.tone('pluck', midi, 0.15 * power, when, {
          pan: Math.sin(k * 1.1) * 0.45,
          lowpass: 6000,
        });
        if (i > 3 && k % 2 === 1) this.tone('marimba', midi + 12, 0.1 * power, when, { pan: 0.35 });
      }
      const flute = { attack: 0.1, hold: last ? 4 : beat * 3.2, release: 0.8, vibrato: 14 };
      const midi = melody[i]!;
      if (i > 0)
        this.tone('flute', midi, 0.17 * power, start, { ...flute, lowpass: 4500, hall: 0.6 });
      if (i > 2) this.tone('glass', midi, 0.12 * power, start, { hall: 0.6 });
      if (i > 5) this.tone('chime', midi - 12, 0.13 * power, start, { hall: 0.7 });
    });
    const end = at + (chords.length - 1) * beat * 4;
    mixer.play({ name: 'growth', bus: 'cues', gain: 0.24, at: end - 2.4, priority: 4 });
    for (let i = 0; i < 16; i++) {
      const midi = chordTone(D, 78, random.int(0, 7));
      const pan = random.range(-0.8, 0.8);
      this.tone('glass', midi, 0.07 * (1 - i / 22), end + 0.8 + i * 0.24, { pan, hall: 0.7 });
    }
  }
}
