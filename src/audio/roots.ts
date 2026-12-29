import type { Mixer, Place, Shot } from './mixer.ts';
import type { Music } from './music.ts';
import { CHORDS } from './theory.ts';

/**
 * One slow melody for each level. Every root that blooms plays the next note, so a level that is
 * done sounds like a piece of music. All are in D, like the city.
 */
const SONGS: readonly (readonly number[])[] = [
  [62, 69, 66, 71, 69, 74, 73, 78, 76, 71, 74, 69],
  [66, 69, 74, 73, 69, 71, 66, 64, 69, 74, 78, 76],
  [69, 66, 62, 69, 71, 74, 76, 74, 71, 69, 78, 76],
  [62, 66, 69, 73, 74, 71, 69, 66, 71, 74, 76, 81],
  [74, 73, 69, 66, 71, 69, 64, 66, 69, 74, 78, 76],
  [66, 71, 69, 74, 76, 73, 69, 71, 78, 76, 74, 69],
  [69, 74, 71, 66, 64, 69, 73, 76, 74, 78, 81, 76],
  [62, 64, 66, 69, 71, 74, 76, 78, 76, 73, 71, 69],
];
/** Every song comes home with the same three notes. */
const HOME = [76, 73, 74] as const;

/** The notes for a level with `count` strands. */
export function melodyOf(level: number, count: number): number[] {
  const song = SONGS[level % SONGS.length]!;
  return Array.from({ length: count }, (_, i) => {
    const left = count - i;
    if (left <= HOME.length) return HOME[HOME.length - left]!;
    const midi = song[i % song.length]!;
    // The last note before the way home must not be its first one already.
    if (left > HOME.length + 1 || midi !== HOME[0]) return midi;
    return song[(i - 1) % song.length] === 78 ? 71 : 78;
  });
}

/** What the living roots below the Solar Lily sound like. The deep room itself is `Cave`. */
export class RootSound {
  private readonly mixer: Mixer;
  private readonly music: Music;
  private foot = 1;

  constructor(mixer: Mixer, music: Music) {
    this.mixer = mixer;
    this.music = music;
  }

  private tone(name: string, midi: number, gain: number, at: number, more?: Partial<Shot>): void {
    this.mixer.play({ name, midi, gain, at, bus: 'cues', hall: 0.9, priority: 4, ...more });
  }

  /** The light wakes up on an island. */
  take(place: Place): void {
    const { now } = this.mixer;
    const more = { place, near: 6 };
    [62, 69, 74, 78].forEach((midi, i) =>
      this.tone('glass', midi, 0.2 - i * 0.025, now + i * 0.1, more),
    );
    this.tone('pad', 62, 0.16, now, {
      ...more,
      attack: 0.5,
      hold: 0.8,
      release: 2.6,
      lowpass: 1900,
    });
  }

  /** The light goes out, and all roots fall asleep. */
  rest(): void {
    const { now } = this.mixer;
    [74, 69, 66, 62].forEach((midi, i) =>
      this.tone('glass', midi, 0.15 - i * 0.02, now + i * 0.14, { lowpass: 2200 }),
    );
    this.tone('pad', 50, 0.13, now + 0.2, { attack: 0.3, hold: 0.4, release: 2.4, lowpass: 700 });
  }

  /** A root blooms: the next note of the song, with a soft chord below it. */
  bloom(level: number, step: number, count: number, place: Place): void {
    const { now } = this.mixer;
    const midi = melodyOf(level, count)[step] ?? 74;
    const more = { place, near: 9 };
    this.tone('glass', midi, 0.4, now, more);
    this.tone('chime', midi + 12, 0.09, now + 0.03, more);
    this.tone('marimba', midi, 0.14, now, { ...more, lowpass: 2400 });
    this.tone('pad', midi - 12, 0.17, now, {
      ...more,
      attack: 0.4,
      hold: 1.6,
      release: 3.4,
      lowpass: 2300,
    });
    this.tone('bass', [38, 45, 43, 45][step % 4]!, 0.13, now + 0.02);
    // Buds open one after another.
    for (let i = 0; i < 6; i++)
      this.tone('glass', midi + [12, 19, 24][i % 3]!, 0.035, now + 0.35 + i * 0.13, {
        pan: Math.sin(i * 2.3) * 0.6,
        priority: 1,
      });
  }

  /** The light can't go on from here. */
  stuck(): void {
    const { now } = this.mixer;
    [57, 53].forEach((midi, i) =>
      this.tone('marimba', midi, 0.16, now + 0.9 + i * 0.3, { lowpass: 700 }),
    );
    this.tone('pad', 41, 0.12, now + 0.9, { attack: 0.6, hold: 0.8, release: 2.5, lowpass: 480 });
  }

  /** The whole song once more, while the light runs up to the city. */
  finale(level: number, count: number): void {
    const { mixer, music } = this;
    const start = mixer.now + 0.7;
    music.breathe(14, CHORDS.D);
    this.tone('drum', 0, 0.28, start, { variant: 0 });
    this.tone('bass', 38, 0.3, start);
    const song = melodyOf(level, count);
    const beat = Math.min(0.24, 3.2 / count);
    song.forEach((midi, i) => {
      const at = start + i * beat;
      const pan = Math.sin(i * 1.7) * 0.55;
      this.tone('glass', midi, 0.26, at, { pan });
      this.tone('chime', midi + 12, 0.07, at + 0.03, { pan: -pan });
      if (i % 2 === 0) this.tone('marimba', midi - 12, 0.12, at, { pan });
    });
    [50, 57, 62, 66, 69].forEach((midi, i) =>
      this.tone('pad', midi, 0.16, start + i * 0.3, {
        pan: (i - 2) * 0.22,
        attack: 1.2,
        hold: 4.2,
        release: 4,
        lowpass: 2900,
      }),
    );
    const peak = start + song.length * beat + 0.15;
    this.tone('drum', 0, 0.34, peak, { variant: 1 });
    this.tone('bass', 38, 0.32, peak);
    this.tone('flute', 78, 0.16, peak, { attack: 0.5, hold: 2.2, release: 2.4, vibrato: 14 });
    for (let i = 0; i < 18; i++)
      this.tone(
        'glass',
        [74, 78, 81, 86, 90][i % 5]! + (i > 11 ? 12 : 0),
        0.06,
        peak + 0.15 + i * 0.16,
        {
          pan: Math.sin(i * 1.9) * 0.8,
          priority: 2,
        },
      );
  }

  /** A flower lifts the player over the lake. */
  carry(): void {
    const { now } = this.mixer;
    [57, 64, 69].forEach((midi, i) =>
      this.tone('pad', midi, 0.12, now + i * 0.5, {
        attack: 1.4,
        hold: 2.6,
        release: 2.6,
        lowpass: 1700,
        pan: (i - 1) * 0.4,
      }),
    );
    this.tone('flute', 74, 0.09, now + 1.2, { attack: 0.8, hold: 1.6, release: 2, vibrato: 12 });
  }

  /** New roots break through the water. */
  rise(): void {
    const { mixer } = this;
    const { now, random } = mixer;
    this.tone('bass', 38, 0.26, now + 0.3);
    this.tone('pad', 38, 0.2, now, { attack: 1.6, hold: 1.6, release: 2.4, lowpass: 620 });
    for (let i = 0; i < 9; i++) {
      this.tone('pluck', [50, 57, 62, 66, 69][i % 5]!, 0.1, now + 0.5 + i * 0.32, {
        pan: Math.sin(i * 2.7) * 0.7,
        lowpass: 1500,
      });
      mixer.play({
        name: 'splash',
        bus: 'effects',
        gain: 0.05,
        rate: random.range(0.55, 0.8),
        at: now + 0.35 + i * 0.3,
        pan: Math.sin(i * 2.7) * 0.7,
        hall: 0.7,
      });
    }
  }

  /** The plate sets off. Wood gives way, and the roots hum. */
  lift(down: boolean): void {
    const { now } = this.mixer;
    this.tone('bass', 38, 0.24, now);
    (down ? [69, 62, 57, 50] : [50, 57, 62, 69]).forEach((midi, i) =>
      this.tone('marimba', midi, 0.16, now + i * 0.16, { lowpass: 1500, hall: 0.6 }),
    );
    this.tone('pad', down ? 45 : 50, 0.14, now + 0.5, {
      attack: 2,
      hold: 7,
      release: 4,
      lowpass: 760,
    });
  }

  /** Feet on living wood. */
  step(strength: number): void {
    const { mixer } = this;
    const { random } = mixer;
    this.foot = -this.foot;
    mixer.play({
      name: 'step-wood',
      bus: 'effects',
      gain: 0.17 * (0.5 + 0.6 * strength) * random.range(0.85, 1.1),
      rate: random.range(0.78, 0.9),
      pan: this.foot * random.range(0.06, 0.14),
      lowpass: 2400 + 2400 * strength,
      hall: 0.4,
    });
  }
}
