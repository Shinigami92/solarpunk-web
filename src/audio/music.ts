import type { Random } from '../world/random.ts';
import type { Mixer, Shot } from './mixer.ts';
import {
  BEAT,
  BEATS_PER_BAR,
  Composer,
  LAYERS,
  type Bar,
  type Chord,
  type Layer,
  type Mood,
  type Note,
} from './theory.ts';

const LOOKAHEAD = 0.18;

interface Voicing {
  sample: string;
  gain: number;
  hall: number;
  pan: number;
  shape?: Pick<Shot, 'attack' | 'release' | 'vibrato'>;
}

const VOICINGS: Record<Layer, Voicing> = {
  pad: { sample: 'pad', gain: 0.05, hall: 0.6, pan: 0, shape: { attack: 1.3, release: 2.6 } },
  pluck: { sample: 'pluck', gain: 0.19, hall: 0.35, pan: -0.25 },
  bass: { sample: 'bass', gain: 0.2, hall: 0.06, pan: 0 },
  marimba: { sample: 'marimba', gain: 0.17, hall: 0.35, pan: 0.32 },
  flute: {
    sample: 'flute',
    gain: 0.115,
    hall: 0.6,
    pan: 0.1,
    shape: { attack: 0.12, release: 0.45, vibrato: 11 },
  },
  drum: { sample: 'drum', gain: 0.24, hall: 0.22, pan: -0.08 },
  shaker: { sample: 'shaker', gain: 0.13, hall: 0.18, pan: 0.28 },
};

/** Plays what the composer writes, a moment ahead of time. */
export class Music {
  readonly mood: Mood = { bloom: 0, city: 0, sites: 0, dusk: 0 };
  /** Notes that were played, for the checks on the test page. */
  onNote: ((note: Note, chord: Chord, at: number) => void) | undefined;
  /** Notes from now on are softer, for example in a house. */
  level = 1;
  /** Only this layer plays, for the checks on the test page. */
  solo: Layer | undefined;
  private readonly mixer: Mixer;
  private readonly random: Random;
  private readonly composer: Composer;
  private readonly tone: BiquadFilterNode;
  private bar: Bar | undefined;
  private barStart = 0;
  private position = 0;
  private freeze = 0;

  constructor(mixer: Mixer, random: Random) {
    this.mixer = mixer;
    this.random = random;
    this.composer = new Composer(random);
    // Dusk and sleep make the music darker, bloom opens it.
    this.tone = mixer.context.createBiquadFilter();
    this.tone.frequency.value = 900;
    this.tone.Q.value = 0.3;
    this.tone.connect(mixer.buses.music);
    this.barStart = mixer.now + 1.5;
  }

  get chord(): Chord {
    return this.composer.chord;
  }

  /** The first half beat from a time on, for others who want to play along. */
  beatFrom(at: number): number {
    const half = BEAT / 2;
    return this.barStart + Math.ceil((at - this.barStart) / half - 0.01) * half;
  }

  /** Stops for a moment, so that a cue can speak. Then the music starts with a new song. */
  breathe(seconds: number, chord = this.composer.chord): void {
    this.bar = undefined;
    this.composer.chord = chord;
    this.barStart = Math.max(this.freeze, this.mixer.now + seconds);
    this.freeze = this.barStart;
    this.composer.restart(true);
  }

  update(): void {
    const { now } = this.mixer;
    const horizon = now + LOOKAHEAD;
    // After a long stall the music goes on from here instead of catching up.
    if (this.barStart + BEATS_PER_BAR * BEAT < now - 0.5) this.barStart = now + 0.1;
    if (!this.bar) {
      if (this.barStart > horizon) return;
      this.next();
    }
    while (this.bar) {
      const { notes, chord } = this.bar;
      while (this.position < notes.length) {
        const note = notes[this.position]!;
        const at = this.barStart + note.beat * BEAT;
        if (at > horizon) return;
        this.play(note, chord, at);
        this.position++;
      }
      const end = this.barStart + BEATS_PER_BAR * BEAT;
      if (end > horizon) return;
      this.barStart = end;
      this.next();
    }
  }

  private next(): void {
    this.bar = this.composer.next(this.mood);
    this.bar.notes.sort(
      (a, b) => a.beat - b.beat || LAYERS.indexOf(a.layer) - LAYERS.indexOf(b.layer),
    );
    this.position = 0;
    const { bloom, city, dusk } = this.mood;
    const open = 700 + 2600 * Math.max(bloom, city) * (1 - dusk * 0.55);
    this.tone.frequency.setTargetAtTime(open, this.mixer.now, 1.5);
  }

  private play(note: Note, chord: Chord, at: number): void {
    if (this.solo && this.solo !== note.layer) return;
    const { random, mixer } = this;
    const { sample, hall, pan, shape } = VOICINGS[note.layer];
    const gain = VOICINGS[note.layer].gain * this.level;
    const loose = note.layer === 'pad' || note.layer === 'bass' ? 0 : random.range(0, 0.016);
    const shot: Shot = {
      name: sample,
      bus: 'music',
      gain: gain * note.velocity,
      at: at + loose,
      pan:
        pan + (note.layer === 'pad' ? ((note.midi * 5) % 7) / 6 - 0.5 : random.range(-0.06, 0.06)),
      hall: hall,
      priority: note.layer === 'flute' || note.layer === 'pad' ? 3 : 2,
    };
    if (shape)
      Object.assign(shot, shape, { hold: Math.max(0.05, note.length * BEAT - shape.attack!) });
    if (note.layer === 'pad') shot.output = this.tone;
    if (note.layer === 'drum') shot.variant = note.midi * 2 + random.int(0, 1);
    else if (note.layer !== 'shaker') shot.midi = note.midi;
    // Softly played notes are also darker.
    if (note.layer === 'pluck') shot.lowpass = 1400 + 5200 * note.velocity;
    if (note.layer === 'flute') shot.lowpass = 1700 + 3000 * note.velocity;
    if (note.layer === 'marimba') shot.lowpass = 1200 + 3600 * note.velocity;
    mixer.play(shot);
    if (note.layer === 'flute') {
      const breath = gain * note.velocity * 0.22;
      const rate = 2 ** ((note.midi - 76) / 24);
      mixer.play({ name: 'chiff', bus: 'music', gain: breath, rate, at: shot.at!, pan, hall });
    }
    this.onNote?.(note, chord, at);
  }
}
