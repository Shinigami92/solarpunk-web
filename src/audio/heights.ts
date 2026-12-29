import { clamp } from '../world/random.ts';
import { glide, Loop, type Mixer, type Shot } from './mixer.ts';
import type { Music } from './music.ts';
import { CHORDS } from './theory.ts';

/** What the way to the space elevator sounds like at this moment. All numbers go from 0 to 1. */
export interface JourneySound {
  /** The player is on the island, out at sea. */
  island: number;
  /** Speed of the train over the water. */
  rush: number;
  /** The climber moves. */
  climb: number;
  /** Air around the climber: 1 at the sea and 0 in space. */
  air: number;
  /** The player is above the clouds. */
  high: number;
  /** The last seed is in the ground. */
  planted: boolean;
}

/** Seconds between two breaths of the quiet music in the sky. */
const BREATH = 9;
/** Four wide chords that never quite come to an end. They wait for the last seed. */
const WAITING = [
  [38, 57, 64, 69, 73],
  [35, 54, 62, 69, 71],
  [31, 55, 62, 66, 73],
  [33, 57, 64, 67, 74],
] as const;
/** The same way with an ending. */
const HOME = [
  [38, 57, 62, 66, 73],
  [43, 59, 62, 69, 74],
  [35, 54, 62, 66, 73],
  [31, 55, 62, 69, 78],
] as const;

/** Wind and motor of the journey, and the music at the end of the tether. */
export class Heights {
  private readonly mixer: Mixer;
  private readonly music: Music;
  private readonly wind: Loop;
  private readonly gust: Loop;
  private readonly motor: Loop;
  private readonly rail: Loop;
  private quiet = 0;
  private next = 0;
  private turn = 0;
  private resting = false;

  constructor(mixer: Mixer, music: Music) {
    this.mixer = mixer;
    this.music = music;
    const { effects } = mixer.buses;
    this.wind = new Loop(mixer, 'wind-dry', effects, 900, 0.1);
    this.gust = new Loop(mixer, 'whistle', effects, 1400, 0.3);
    this.motor = new Loop(mixer, 'turbine', effects, 520, 0.2);
    this.rail = new Loop(mixer, 'air', effects, 1100, 0.15);
  }

  private tone(name: string, midi: number, gain: number, at: number, more?: Partial<Shot>): void {
    this.mixer.play({ name, midi, gain, at, bus: 'cues', hall: 0.9, priority: 4, ...more });
  }

  update(state: JourneySound, delta: number): void {
    const { island, rush, climb, air, high, planted } = state;
    const { mixer } = this;
    if (island + rush + climb + high === 0 && this.resting) return;
    this.resting = island + rush + climb + high === 0;
    const quiet = Math.round(high * 20) / 20;
    if (quiet !== this.quiet) {
      this.quiet = quiet;
      const { ambience, music } = mixer.buses;
      glide(ambience.gain, 1 - high, mixer.now, 1.5);
      glide(music.gain, 1 - high, mixer.now, 2.5);
    }
    this.wind.set(
      (island * 0.07 + climb * 0.2) * air + rush * 0.12,
      0.8 + climb * 0.3,
      700 + 900 * climb * air + 500 * rush,
      0.5,
    );
    this.gust.set(climb * air * 0.05, 0.8, 1400, 0.8);
    this.motor.set(climb * 0.075, 0.85 + climb * 0.35, 380 + 160 * air, 0.5);
    this.rail.set(rush * 0.1, 0.6 + rush * 0.5, 1100, 0.3);
    if (high < 0.5) {
      this.next = 2;
      return;
    }
    this.next -= delta;
    if (this.next > 0) return;
    this.next = BREATH;
    const chord = (planted ? HOME : WAITING)[this.turn++ % 4]!;
    chord.forEach((midi, i) =>
      this.tone('pad', midi, 0.062 * high, mixer.now + i * 0.35, {
        attack: 3.4,
        hold: 3.4,
        release: 5,
        lowpass: planted ? 1500 : 850,
        pan: Math.sin(i * 2.3) * 0.55,
      }),
    );
    // Single notes like stars, more of them once the towns have answered.
    const { random } = mixer;
    const count = planted ? 6 : 3;
    for (let i = 0; i < count; i++) {
      const midi = chord[1 + Math.floor(random.next() * 4)]! + (random.chance(0.4) ? 24 : 12);
      this.tone('glass', midi, random.range(0.025, 0.06), mixer.now + 1.2 + random.next() * 7, {
        pan: random.range(-0.8, 0.8),
        hall: 1.3,
      });
    }
  }

  /** The climber comes out of the clouds. */
  arrive(): void {
    const start = this.mixer.now + 0.2;
    [50, 57, 62, 66, 73, 78].forEach((midi, i) => {
      const at = start + i * 0.5;
      this.tone('glass', midi + 12, 0.13, at, { pan: Math.sin(i * 1.7) * 0.5 });
      this.tone('pad', midi, 0.08, at, { attack: 1.6, hold: 4, release: 5, lowpass: 2000 });
    });
  }

  /** The last seed goes into the ground. After some seconds the towns answer, one after another. */
  plant(): void {
    const { mixer, music } = this;
    const start = mixer.now + 0.1;
    this.next = 21;
    music.breathe(24, CHORDS.D);
    this.tone('drum', 0, 0.2, start, { variant: 0 });
    // The flower opens: a melody that climbs out of the ground.
    [62, 66, 69, 73, 74, 78, 81].forEach((midi, i) =>
      this.tone('glass', midi, 0.2 + i * 0.014, start + 0.8 + i * 0.62, {
        pan: (i % 2 ? 1 : -1) * 0.25,
      }),
    );
    const open = start + 5.4;
    this.tone('bass', 38, 0.34, open);
    this.tone('drum', 0, 0.34, open, { variant: 1 });
    [38, 45, 50, 57, 62, 66, 73, 78].forEach((midi, i) =>
      this.tone('pad', midi, 0.13, open + i * 0.05, {
        attack: 0.9,
        hold: 7,
        release: 6,
        lowpass: 3200,
        pan: Math.sin(i * 2.1) * 0.6,
      }),
    );
    this.tone('flute', 78, 0.14, open + 0.4, { attack: 0.6, hold: 2.2, release: 2, vibrato: 14 });
    this.tone('flute', 81, 0.14, open + 3.2, { attack: 0.5, hold: 1.8, release: 2, vibrato: 14 });
    this.tone('flute', 85, 0.12, open + 5.6, { attack: 0.5, hold: 3, release: 3, vibrato: 14 });
    // The answer runs away along the coast, softer and softer.
    for (let i = 0; i < 34; i++) {
      const midi = [74, 78, 81, 85, 86, 90][(i * 5) % 6]!;
      const far = i / 34;
      this.tone(
        i % 3 ? 'glass' : 'chime',
        midi,
        0.085 * (1 - far * 0.75),
        open + 0.6 + i * 0.27 + far * 2,
        {
          pan: clamp(-0.1 - far * 0.85 + Math.sin(i * 1.9) * 0.3, -1, 1),
          priority: 2,
          hall: 1 + far * 0.4,
        },
      );
    }
  }
}
