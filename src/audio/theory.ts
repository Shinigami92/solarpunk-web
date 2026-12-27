import { clamp, type Random } from '../world/random.ts';

/**
 * Musical rules without any sound. Everything stays in D major and its relative B minor, mostly in
 * the five notes D E F# A B, so that cues of the game always fit.
 */

export const SCALE = [2, 4, 6, 7, 9, 11, 1] as const;
export const PENTATONIC = [2, 4, 6, 9, 11] as const;
export const TEMPO = 66;
export const BEAT = 60 / TEMPO;
export const BEATS_PER_BAR = 4;
export const BARS_PER_VERSE = 4;

export interface Chord {
  name: string;
  /** Pitch class of the lowest note. */
  bass: number;
  /** Pitch classes from the most to the least important. */
  tones: readonly number[];
}

const chord = (name: string, bass: number, ...tones: number[]): Chord => ({ name, bass, tones });

export const CHORDS = {
  D: chord('Dadd9', 2, 2, 6, 9, 4),
  DF: chord('D/F#', 6, 2, 6, 9, 11),
  Em: chord('Em9', 4, 4, 7, 11, 2, 6),
  Fm: chord('F#m7', 6, 6, 9, 1, 4),
  G: chord('Gmaj9', 7, 7, 11, 2, 6, 9),
  A: chord('A6', 9, 9, 1, 4, 6),
  As: chord('Asus', 9, 9, 2, 4, 11),
  Bm: chord('Bm7', 11, 11, 2, 6, 9),
  B5: chord('B open', 11, 11, 6, 1),
  D5: chord('D open', 2, 2, 9, 4),
  G5: chord('G open', 7, 7, 2, 9),
} as const satisfies Record<string, Chord>;

const { D, DF, Em, Fm, G, A, As, Bm, B5, D5, G5 } = CHORDS;

export const PROGRESSIONS: Record<'dormant' | 'day' | 'dusk', readonly (readonly Chord[])[]> = {
  dormant: [
    [B5, B5, G5, D5],
    [D5, G5, D5, B5],
  ],
  day: [
    [D, G, Bm, A],
    [G, DF, Em, As],
    [D, Fm, G, As],
    [G, A, Bm, D],
  ],
  dusk: [
    [Bm, G, D, As],
    [Em, Bm, G, DF],
    [G, Fm, Em, Bm],
  ],
};

export const pitchClass = (midi: number): number => ((midi % 12) + 12) % 12;

/** Note with the pitch class that is closest to the given one. */
export function nearest(classes: readonly number[], midi: number): number {
  let best = midi;
  let distance = Infinity;
  for (let candidate = midi - 6; candidate <= midi + 6; candidate++) {
    const d = Math.abs(candidate - midi);
    if (d < distance && classes.includes(pitchClass(candidate))) {
      best = candidate;
      distance = d;
    }
  }
  return best;
}

/** Moves by a number of steps through a set of pitch classes. */
export function walkScale(classes: readonly number[], midi: number, steps: number): number {
  let note = nearest(classes, midi);
  const direction = Math.sign(steps);
  for (let left = Math.abs(steps); left > 0;) {
    note += direction;
    if (classes.includes(pitchClass(note))) left--;
  }
  return note;
}

/** Tone number `index` of the chord, counted upwards from the first one at or above `low`. */
export function chordTone({ tones }: Chord, low: number, index: number): number {
  let first = low;
  while (!tones.includes(pitchClass(first))) first++;
  return walkScale(tones, first, index);
}

export type Layer = 'pad' | 'pluck' | 'bass' | 'marimba' | 'flute' | 'drum' | 'shaker';
export const LAYERS: readonly Layer[] = [
  'pad',
  'pluck',
  'bass',
  'marimba',
  'flute',
  'drum',
  'shaker',
];

export type Levels = Record<Layer, number>;

export interface Note {
  layer: Layer;
  /** Start within the bar, in beats. */
  beat: number;
  /** Length in beats. */
  length: number;
  midi: number;
  velocity: number;
}

export interface Bar {
  chord: Chord;
  notes: Note[];
  /** True while the music makes room for the city. */
  rest: boolean;
}

export interface Mood {
  /** Bloom around the listener. */
  bloom: number;
  /** Share of the city in bloom. */
  city: number;
  /** Number of restored sites. */
  sites: number;
  dusk: number;
}

const ramp = (from: number, to: number, value: number): number =>
  clamp((value - from) / (to - from), 0, 1);

/** Which layers play, from 0 to 1. Every step that the player takes adds something. */
export function layerLevels({ bloom, city, sites, dusk }: Mood, out: Levels): Levels {
  const life = clamp(bloom * 0.3 + ramp(0, 0.8, city) * 0.4 + (sites / 5) * 0.35, 0, 1);
  out.pad = 0.55 + 0.45 * life;
  out.pluck = 0.3 * ramp(0, 0.02, city) + 0.7 * ramp(0.05, 0.4, life);
  out.bass = ramp(0.14, 0.45, life);
  out.marimba = ramp(0.3, 0.65, life) * (1 - dusk * 0.4);
  out.flute = Math.max(ramp(0.16, 0.5, life), sites > 0 ? 0.6 : 0);
  out.drum = ramp(0.45, 0.8, life) * (1 - dusk * 0.3);
  out.shaker = ramp(0.55, 0.9, life) * (1 - dusk * 0.6);
  return out;
}

export interface MotifNote {
  beat: number;
  length: number;
  /** Steps through the scale, relative to the first note of the phrase. */
  step: number;
}
export type Motif = readonly MotifNote[];

const RHYTHMS: readonly (readonly [beat: number, length: number][])[] = [
  [
    [0, 1.5],
    [1.5, 0.5],
    [2, 1.8],
  ],
  [
    [0, 1],
    [1, 1],
    [2, 1.7],
  ],
  [
    [0.5, 0.5],
    [1, 1],
    [2, 0.5],
    [2.5, 1.3],
  ],
  [
    [0, 2],
    [2, 0.75],
    [3, 0.8],
  ],
  [
    [0, 0.75],
    [0.75, 0.75],
    [1.5, 0.5],
    [2, 1.8],
  ],
];

const CONTOURS: readonly (readonly number[])[] = [
  [0, 1, 2, 1],
  [2, 1, 0, 1],
  [0, 2, 1, 0],
  [1, 0, 2, 3],
  [0, -1, 0, 2],
  [3, 2, 1, 0],
];

export function makeMotif(random: Random): Motif {
  const rhythm = random.pick(RHYTHMS);
  const contour = random.pick(CONTOURS);
  return rhythm.map(([beat, length], i) => ({ beat, length, step: contour[i % contour.length]! }));
}

/** Small changes that keep a motif recognisable: another ending, or one note left out. */
export function varyMotif(motif: Motif, random: Random): Motif {
  const varied = motif.map((note) => ({ ...note }));
  if (random.chance(0.5)) varied[varied.length - 1]!.step += random.chance(0.5) ? 1 : -1;
  else if (varied.length > 3) varied.splice(1, 1);
  else varied[0]!.step += 1;
  return varied;
}

/** Puts a motif on a chord. Notes on strong beats and long notes become tones of the chord. */
export function placeMotif(motif: Motif, { tones }: Chord, centre: number): Note[] {
  const first = nearest(tones, centre);
  return motif.map(({ beat, length, step }) => {
    let midi = walkScale(PENTATONIC, first, step);
    if (step === 0) midi = first;
    if (beat % 2 === 0 || length >= 1) midi = nearest(tones.slice(0, 4), midi);
    return { layer: 'flute', beat, length, midi, velocity: beat % 2 === 0 ? 0.85 : 0.7 };
  });
}

/** Tones of the chord by eighths. Gaps are as important as the notes. */
const PLUCKS: readonly (readonly (number | undefined)[])[] = [
  [0, undefined, 2, undefined, 4, undefined, 3, undefined],
  [0, undefined, undefined, 2, undefined, 3, 5, undefined],
  [0, 2, 4, undefined, 5, undefined, 4, undefined],
  [undefined, 1, undefined, 3, 5, undefined, 4, 2],
  [0, undefined, 3, 4, undefined, undefined, 2, undefined],
];

const MARIMBA: readonly (readonly [beat: number, tone: number][])[] = [
  [
    [0.5, 0],
    [1.25, 1],
    [2.5, 0],
    [3.25, 2],
  ],
  [
    [0.75, 2],
    [1.5, 1],
    [2.75, 2],
    [3.5, 0],
  ],
  [
    [0.5, 1],
    [1, 0],
    [2.5, 2],
    [3.75, 1],
  ],
];

/** Verses of a song: which of them carry a melody. After the last one the music rests. */
const FORM = ['open', 'melody', 'melody', 'break', 'melody', 'close'] as const;

/** Writes the music bar by bar. The same random numbers and moods give the same music. */
export class Composer {
  chord: Chord = B5;
  readonly levels: Levels = {
    pad: 0,
    pluck: 0,
    bass: 0,
    marimba: 0,
    flute: 0,
    drum: 0,
    shaker: 0,
  };
  private readonly random: Random;
  private bar = 0;
  private verse = 0;
  private resting = 0;
  private fresh = true;
  private progression: readonly Chord[] = PROGRESSIONS.dormant[0]!;
  private motif: Motif;
  private answer: Motif;
  private plucks = PLUCKS[0]!;
  private marimba = MARIMBA[0]!;

  constructor(random: Random) {
    this.random = random;
    this.motif = makeMotif(random);
    this.answer = varyMotif(this.motif, random);
  }

  /** Ends a rest or a song and begins a new one with the next bar, if wanted with the melody. */
  restart(withMelody = false): void {
    this.bar = 0;
    this.verse = withMelody ? 1 : 0;
    this.resting = 0;
    this.fresh = true;
  }

  private startVerse(mood: Mood): void {
    const { random } = this;
    if (this.fresh || this.verse % 2 === 0) {
      const life = Math.max(mood.bloom, mood.city * 1.5, mood.sites / 4);
      const kind = life < 0.12 ? 'dormant' : random.chance(mood.dusk * 0.85) ? 'dusk' : 'day';
      const choices = PROGRESSIONS[kind].filter((item) => item !== this.progression);
      this.progression = random.pick(choices);
      this.plucks = random.pick(PLUCKS);
      this.marimba = random.pick(MARIMBA);
    }
    if (this.fresh) {
      this.motif = makeMotif(random);
      this.answer = varyMotif(this.motif, random);
    } else if (this.verse === 4) this.answer = varyMotif(this.motif, random);
    this.fresh = false;
  }

  next(mood: Mood): Bar {
    const { random } = this;
    if (this.resting > 0) {
      this.resting--;
      if (this.resting === 0) this.restart();
      return { chord: this.chord, notes: [], rest: true };
    }
    if (this.bar === 0) this.startVerse(mood);
    const { bar, verse } = this;
    const current = this.progression[bar % this.progression.length]!;
    this.chord = current;
    const levels = layerLevels(mood, this.levels);
    const part = FORM[verse]!;
    const notes: Note[] = [];
    this.writePad(notes, current, levels.pad);
    // A sleeping place has less to say: every second verse is left to the pad alone.
    const sleepy = levels.bass === 0;
    if (levels.pluck > 0.02 && !(sleepy && verse % 2 === 1)) {
      this.writePluck(notes, current, levels.pluck, part === 'break' || sleepy);
    }
    if (levels.bass > 0.02 && !(part === 'open' && bar < 2)) {
      this.writeBass(notes, current, levels.bass);
    }
    if (levels.marimba > 0.02 && part !== 'open' && part !== 'break') {
      for (const [beat, tone] of this.marimba) {
        if (bar === 3 && beat > 2) continue;
        const midi = chordTone(current, 62, tone);
        const velocity = levels.marimba * random.range(0.5, 0.8);
        notes.push({ layer: 'marimba', beat, length: 0.5, midi, velocity });
      }
    }
    if (levels.flute > 0.02 && part === 'melody') this.writeMelody(notes, current, levels.flute);
    if (part !== 'open' && part !== 'close') this.writeDrums(notes, levels);
    this.bar++;
    if (this.bar === BARS_PER_VERSE) {
      this.bar = 0;
      this.verse++;
      if (this.verse === FORM.length || (sleepy && this.verse === 2)) {
        this.verse = 0;
        this.fresh = true;
        this.resting = random.int(4, 7);
      }
    }
    return { chord: current, notes, rest: false };
  }

  private writePad(notes: Note[], { bass, tones }: Chord, level: number): void {
    // Close voicing around middle C with the root below, so that chords connect smoothly.
    const add = (midi: number, velocity: number): void => {
      notes.push({ layer: 'pad', beat: 0, length: BEATS_PER_BAR, midi, velocity });
    };
    add(nearest([bass], 45), level * 0.75);
    for (const tone of tones.slice(0, 4)) add(nearest([tone], 60), level * 0.6);
  }

  private writePluck(notes: Note[], current: Chord, level: number, sparse: boolean): void {
    const { random } = this;
    // The figure stands on the lowest note of the chord.
    const low = nearest([current.bass], 54);
    this.plucks.forEach((tone, i) => {
      if (tone === undefined) return;
      if (sparse && i % 4 !== 0 && !random.chance(0.35)) return;
      if (this.bar === 3 && i > 4) return;
      const accent = i === 0 ? 1 : i % 2 === 0 ? 0.8 : 0.65;
      notes.push({
        layer: 'pluck',
        beat: i / 2,
        length: 2,
        midi: chordTone(current, low, tone),
        velocity: level * accent * random.range(0.8, 1),
      });
    });
  }

  private writeBass(notes: Note[], { bass, tones }: Chord, level: number): void {
    const root = nearest([bass], 40);
    notes.push({ layer: 'bass', beat: 0, length: 2.4, midi: root, velocity: level * 0.9 });
    if (this.bar % 2 === 1) {
      const fifth = nearest(tones.slice(0, 3), root + 7);
      notes.push({ layer: 'bass', beat: 2.5, length: 1.4, midi: fifth, velocity: level * 0.6 });
    }
  }

  private writeMelody(notes: Note[], current: Chord, level: number): void {
    // Call, answer, call, and a long note to breathe out.
    const { bar } = this;
    if (bar === 3) {
      const midi = nearest(current.tones.slice(0, 3), this.random.pick([69, 74, 78]));
      notes.push({ layer: 'flute', beat: 0, length: 3, midi, velocity: level * 0.75 });
      return;
    }
    const centre = bar === 1 ? 76 : 74;
    const again = bar === 2 && this.random.chance(0.5);
    const motif = again ? varyMotif(this.motif, this.random) : this.motif;
    for (const note of placeMotif(bar === 1 ? this.answer : motif, current, centre)) {
      notes.push({ ...note, velocity: note.velocity * level });
    }
  }

  private writeDrums(notes: Note[], levels: Levels): void {
    const { random } = this;
    if (levels.drum > 0.02) {
      const hit = (beat: number, midi: number, velocity: number): void => {
        notes.push({
          layer: 'drum',
          beat,
          length: 0.5,
          midi,
          velocity: velocity * levels.drum * random.range(0.8, 1),
        });
      };
      hit(0, 0, 0.9);
      hit(1.5, 1, 0.45);
      hit(2.5, 0, 0.65);
      if (this.bar === 3) {
        hit(3, 1, 0.5);
        hit(3.5, 2, 0.55);
      } else if (random.chance(0.5)) hit(3.25, 1, 0.35);
    }
    if (levels.shaker > 0.02) {
      for (let i = 0; i < 8; i++) {
        if (random.chance(0.12)) continue;
        const velocity = (i % 4 === 2 ? 0.8 : i % 2 === 0 ? 0.45 : 0.3) * levels.shaker;
        notes.push({ layer: 'shaker', beat: i / 2, length: 0.25, midi: 0, velocity });
      }
    }
  }
}
