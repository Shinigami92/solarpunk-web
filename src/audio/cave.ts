import { clamp } from '../world/random.ts';
import { glide, Loop, type Mixer, type Place, type Shot } from './mixer.ts';
import type { Music } from './music.ts';
import { CHORDS } from './theory.ts';

/** Seconds between two breaths of the deep tone. */
const BREATH = 6.5;

/** What the old cistern sounds like: a deep room, drops far away, and the notes of its stones. */
export class Cave {
  private readonly mixer: Mixer;
  private readonly music: Music;
  private readonly rumble: Loop;
  private readonly ripples: Loop;
  private readonly motor: Loop;
  private level = 0;
  private quiet = -1;
  private next = 0;
  private foot = 1;

  constructor(mixer: Mixer, music: Music) {
    this.mixer = mixer;
    this.music = music;
    const { effects } = mixer.buses;
    this.rumble = new Loop(mixer, 'wind-dry', effects, 210, 0.3);
    this.ripples = new Loop(mixer, 'canal', effects, 900, 0.5);
    this.motor = new Loop(mixer, 'turbine', effects, 420, 0.2);
  }

  private tone(name: string, midi: number, gain: number, at: number, more?: Partial<Shot>): void {
    this.mixer.play({ name, midi, gain, at, bus: 'cues', hall: 0.85, priority: 4, ...more });
  }

  /** `inside` and `ride` go from 0 to 1. The city falls silent while the player is below it. */
  update(inside: number, ride: number, awake: boolean, delta: number): void {
    const { mixer } = this;
    this.level = inside;
    const quiet = Math.round(inside * 20) / 20 + (awake ? 0.001 : 0);
    if (quiet !== this.quiet) {
      this.quiet = quiet;
      const { ambience, music } = mixer.buses;
      glide(ambience.gain, 1 - inside, mixer.now, 0.5);
      // The riddle needs silence. Afterwards the music may come back.
      glide(music.gain, 1 - inside * (awake ? 0.35 : 1), mixer.now, 0.8);
    }
    this.rumble.set(inside * 0.16, 0.5, 210, 0.5);
    this.ripples.set(inside * (1 - ride) * 0.05, 0.6, 900, 0.5);
    this.motor.set(ride * 0.12, 0.7, 420, 0.4);
    if (inside < 0.5) {
      this.next = 0;
      return;
    }
    this.next -= delta;
    if (this.next > 0) return;
    this.next = BREATH;
    const shape = { attack: 3, hold: 2.5, release: 4 };
    const notes = awake ? [38, 45, 50, 57, 64] : [38, 45];
    notes.forEach((midi, i) =>
      this.tone('pad', midi, (awake ? 0.06 : 0.045) * inside, mixer.now, {
        ...shape,
        lowpass: awake ? 900 : 420,
        pan: (i % 2 ? 1 : -1) * 0.15 * i,
      }),
    );
  }

  drop(place: Place): void {
    if (this.level < 0.5) return;
    const { random } = this.mixer;
    this.mixer.play({
      name: 'cave-drop',
      bus: 'effects',
      gain: random.range(0.12, 0.26),
      rate: random.range(0.85, 1.25),
      place,
      near: 5,
      hall: 1.1,
    });
  }

  step(water: boolean, strength: number): void {
    const { mixer } = this;
    const { random } = mixer;
    this.foot = -this.foot;
    const pan = this.foot * random.range(0.06, 0.14);
    const force = clamp(strength, 0.2, 1);
    mixer.play({
      name: 'step-stone',
      bus: 'effects',
      gain: (water ? 0.06 : 0.2) * (0.5 + 0.6 * force) * random.range(0.85, 1.1),
      rate: random.range(0.9, 1.02),
      pan,
      lowpass: 3200 + 3000 * force,
      room: 0.3,
      hall: 0.55,
    });
    if (!water) return;
    mixer.play({
      name: 'splash',
      bus: 'effects',
      gain: 0.07 + 0.08 * force,
      rate: random.range(1.15, 1.5),
      pan,
      hall: 0.4,
    });
  }

  /** A stone sings. Tall ones have a longer breath. */
  stone(midi: number, rings: number, place: Place): void {
    const { now } = this.mixer;
    const more = { place, near: 7 };
    this.tone('glass', midi, 0.42, now, more);
    this.tone('glass', midi + 12, 0.12, now + 0.03, more);
    this.tone('chime', midi, 0.16, now, more);
    const hold = 0.5 + rings * 0.3;
    this.tone('pad', midi, 0.2, now, { ...more, attack: 0.25, hold, release: 2.5, lowpass: 2600 });
  }

  /** It stays mute, because it did not hear the last one. */
  mute(midi: number, place: Place): void {
    this.tone('marimba', midi - 12, 0.12, this.mixer.now, {
      place,
      near: 6,
      lowpass: 500,
      hall: 0.4,
    });
    this.mixer.play({ name: 'tick', bus: 'effects', gain: 0.12, rate: 0.7, place, near: 6 });
  }

  /** All stones breathe out. */
  hush(): void {
    const { now } = this.mixer;
    [69, 66, 62, 57, 50].forEach((midi, i) =>
      this.tone('glass', midi, 0.16 - i * 0.018, now + i * 0.13, { lowpass: 2400 }),
    );
  }

  /** The hall answers with its own chord, from the lowest stone to the highest. */
  chord(notes: readonly number[]): void {
    const { mixer, music } = this;
    const start = mixer.now + 0.9;
    music.breathe(13, CHORDS.D);
    this.tone('drum', 0, 0.3, start, { variant: 0 });
    this.tone('bass', 38, 0.3, start);
    notes
      .toSorted((a, b) => a - b)
      .forEach((midi, i) => {
        const at = start + i * 0.32;
        const pan = Math.sin(i * 2.1) * 0.5;
        this.tone('glass', midi, 0.32, at, { pan });
        this.tone('chime', midi + 12, 0.1, at + 0.04, { pan: -pan });
        const hold = 6.5 - i * 0.32;
        this.tone('pad', midi, 0.2, at, { pan, attack: 0.9, hold, release: 4, lowpass: 3200 });
      });
    const peak = start + 2.2;
    this.tone('drum', 0, 0.34, peak, { variant: 1 });
    this.tone('bass', 38, 0.32, peak);
    this.tone('flute', 78, 0.15, peak, { attack: 0.6, hold: 2.2, release: 2, vibrato: 14 });
    // Sparks run through the vaults behind the wave.
    for (let i = 0; i < 16; i++) {
      const midi = [74, 78, 81, 86, 88][i % 5]! + (i > 9 ? 12 : 0);
      this.tone('glass', midi, 0.07, peak + 0.2 + i * 0.19, {
        pan: Math.sin(i * 1.9) * 0.8,
        priority: 2,
      });
    }
  }
}
