import { hash } from '../world/random.ts';
import type { BodyName } from '../world/life/people.ts';
import type { Mixer, Place } from './mixer.ts';

/** How a person sounds. */
export interface Throat {
  /** Note of a calm voice. */
  midi: number;
  /** Size of the mouth. Smaller mouths sound brighter. */
  size: number;
  /** Seconds per syllable. */
  pace: number;
  /** How much the voice trembles, in cents. */
  age: number;
}

export interface Syllable {
  /** Seconds after the first word. */
  at: number;
  length: number;
  /** Notes at the beginning and at the end. */
  from: number;
  to: number;
  vowel: Vowel;
  gain: number;
  /** Sound of the lips and the tongue before the vowel. */
  start: Start;
}

type Vowel = 'a' | 'e' | 'i' | 'o' | 'u';
type Start = 'hiss' | 'tap' | 'hum' | 'none';

/** Three resonances of the mouth in Hz, which make a vowel out of a buzz. */
const MOUTH: Record<Vowel, readonly [number, number, number]> = {
  a: [740, 1180, 2500],
  e: [510, 1840, 2520],
  i: [310, 2230, 2960],
  o: [510, 880, 2450],
  u: [340, 800, 2300],
};
const LOUD: Record<Vowel, number> = { a: 0.9, e: 1, i: 1.15, o: 1, u: 1.2 };

/** Voices move along the scale of the music, so that a talk never clashes with it. */
const SCALE = [0, 2, 4, 7, 9] as const;
const KEY = 2;
/** Nobody wants to wait for the end of a long speech. */
const MOST = 13;
const ENOUGH = 6;

const STARTS: Record<string, Start> = {};
for (const letter of 'szfvcxhw') STARTS[letter] = 'hiss';
for (const letter of 'tkpdbgqj') STARTS[letter] = 'tap';
for (const letter of 'mnlry') STARTS[letter] = 'hum';

export function throatOf(body: BodyName, old: boolean, seed: number): Throat {
  const own = (salt: number): number => hash(seed, salt) / 2 ** 32 - 0.5;
  const child = body === 'child';
  const high = body === 'slim' || body === 'curvy' || body === 'heavy';
  return {
    midi: (child ? 64 : high ? 56 : 46) + own(1) * 5,
    size: child ? 1.32 : high ? 1.14 + own(2) * 0.06 : 0.98 + own(2) * 0.08,
    pace: (child ? 0.125 : old ? 0.185 : 0.15) + own(3) * 0.02,
    age: old ? 38 : 9,
  };
}

/** Closest note of the scale. */
function inKey(midi: number): number {
  let best = Math.round(midi);
  for (let step = -3; step <= 3; step++) {
    const note = Math.round(midi) + step;
    const tone = (((note - KEY) % 12) + 12) % 12;
    if (!SCALE.includes(tone as 0) || Math.abs(note - midi) > Math.abs(best - midi) + 3) continue;
    if (!SCALE.includes(((((best - KEY) % 12) + 12) % 12) as 0)) best = note;
    else if (Math.abs(note - midi) < Math.abs(best - midi)) best = note;
  }
  return best;
}

/**
 * Turns a text into the syllables of a language that nobody knows. It follows the vowels, the
 * length of the words and the marks of the text, so the same sentence always sounds the same.
 */
export function syllablesOf(text: string, throat: Throat, seed: number): Syllable[] {
  const list: Syllable[] = [];
  const own = (salt: number): number => hash(seed, list.length, salt) / 2 ** 32 - 0.5;
  let at = 0;
  for (const [sentence] of text.matchAll(/[^.!?]+[.!?]*/g)) {
    // One sentence is enough, unless it is as short as "Oh, really?". The rest can be read.
    if (list.length >= ENOUGH) break;
    const asks = sentence.endsWith('?');
    const calls = sentence.endsWith('!');
    for (const word of sentence.toLowerCase().trim().split(/\s+/)) {
      for (const [, before = '', sound] of word.matchAll(/([^aeiou]*)([aeiou])[aeiou]*/g)) {
        if (list.length >= MOST) break;
        const length = throat.pace * (1 + own(4) * 0.35) * (calls ? 0.9 : 1);
        const melody = throat.midi + own(5) * 7 + (calls ? 2 : 0);
        list.push({
          at,
          length,
          from: inKey(melody),
          to: inKey(melody + own(6) * 4),
          vowel: sound as Vowel,
          gain: 1 + own(7) * 0.3,
          start: STARTS[before.at(-1) ?? ''] ?? 'none',
        });
        at += length;
      }
      at += throat.pace * (/[,;:]$/.test(word) ? 1.1 : 0.25);
    }
    const last = list.at(-1);
    if (!last) continue;
    at += last.length * 0.5 + throat.pace * 1.6;
    last.length *= 1.5;
    last.from = inKey(throat.midi + (asks ? 2 : 1));
    last.to = inKey(throat.midi + (asks ? 7 : -4));
  }
  return list;
}

const HUMS = new WeakMap<BaseAudioContext, { wave: PeriodicWave; noise: AudioBuffer }>();

/** Buzz of the vocal cords and the noise of breath, made once. */
function instruments(context: BaseAudioContext): { wave: PeriodicWave; noise: AudioBuffer } {
  const known = HUMS.get(context);
  if (known) return known;
  const partials = 48;
  const real = new Float32Array(partials);
  const imag = new Float32Array(partials);
  for (let n = 1; n < partials; n++) imag[n] = (n % 2 ? 1 : -1) / n ** 1.15;
  const noise = context.createBuffer(1, Math.round(context.sampleRate * 0.7), context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = hash(i, 77) / 2 ** 31 - 1;
  const made = { wave: context.createPeriodicWave(real, imag), noise };
  HUMS.set(context, made);
  return made;
}

const frequencyOf = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Voices of the residents. Only one of them talks to the player at a time. */
export class Speech {
  private readonly mixer: Mixer;
  private talking: { gain: GainNode; end: number } | undefined;

  constructor(mixer: Mixer) {
    this.mixer = mixer;
  }

  /** Whether somebody can still be heard. */
  get busy(): boolean {
    return !!this.talking && this.talking.end > this.mixer.now;
  }

  say(syllables: readonly Syllable[], throat: Throat, place: Place, level = 1): void {
    const last = syllables.at(-1);
    if (!last) return;
    const { context, now, buses, roomSend, beyond } = this.mixer;
    this.hush();
    const { wave, noise } = instruments(context);
    const start = now + 0.05;
    const end = start + last.at + last.length + 0.25;

    const cords = context.createOscillator();
    cords.setPeriodicWave(wave);
    const tremble = context.createOscillator();
    tremble.frequency.value = 5.6;
    const depth = context.createGain();
    depth.gain.value = throat.age;
    tremble.connect(depth).connect(cords.detune);
    const breath = context.createBufferSource();
    breath.buffer = noise;
    breath.loop = true;

    const mouth = context.createGain();
    mouth.gain.value = 0;
    const filters = [1, 0.75, 0.35].map((share, i) => {
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = [6, 10, 13][i]!;
      const gain = context.createGain();
      gain.gain.value = share;
      cords.connect(filter).connect(gain).connect(mouth);
      return filter;
    });
    const teeth = context.createBiquadFilter();
    teeth.type = 'bandpass';
    teeth.Q.value = 1.4;
    const air = context.createGain();
    air.gain.value = 0;
    breath.connect(teeth).connect(air);

    for (const { at, length, from, to, vowel, gain, start: opening } of syllables) {
      const t = start + at;
      cords.frequency.setValueAtTime(frequencyOf(from), t);
      cords.frequency.linearRampToValueAtTime(frequencyOf(to), t + length * 0.85);
      MOUTH[vowel].forEach((resonance, i) => {
        // The mouth needs a moment to open, which makes the vowels flow into each other.
        filters[i]!.frequency.setTargetAtTime(resonance * throat.size, t, 0.022);
      });
      const wait = opening === 'hiss' ? 0.045 : opening === 'tap' ? 0.02 : 0;
      const loud = 0.75 * gain * LOUD[vowel];
      if (opening === 'hum') mouth.gain.setTargetAtTime(loud * 0.4, t, 0.01);
      mouth.gain.setTargetAtTime(loud, t + (opening === 'hum' ? 0.03 : wait), 0.016);
      mouth.gain.setTargetAtTime(loud * 0.12, t + length * 0.72, 0.026);
      if (wait === 0) continue;
      teeth.frequency.setValueAtTime((opening === 'hiss' ? 4600 : 2400) * throat.size, t);
      air.gain.setTargetAtTime(opening === 'hiss' ? 0.085 : 0.15, t, 0.005);
      air.gain.setTargetAtTime(0, t + wait, 0.009);
    }
    mouth.gain.setTargetAtTime(0, end - 0.25, 0.05);

    const out = context.createGain();
    out.gain.value = level;
    const soft = context.createBiquadFilter();
    soft.frequency.value = 5200;
    soft.Q.value = 0.3;
    const panner = context.createPanner();
    panner.panningModel = 'equalpower';
    panner.refDistance = 3;
    panner.positionX.value = place.x;
    panner.positionY.value = place.y;
    panner.positionZ.value = place.z;
    mouth.connect(soft);
    air.connect(soft);
    soft
      .connect(out)
      .connect(panner)
      .connect(beyond?.(place) ?? buses.effects);
    const send = context.createGain();
    send.gain.value = 0.22;
    panner.connect(send).connect(roomSend);

    for (const node of [cords, tremble, breath]) {
      node.start(start);
      node.stop(end + 0.1);
    }
    this.talking = { gain: out, end };
  }

  /** Lets the last speaker stop at once. */
  hush(): void {
    if (this.busy) this.talking!.gain.gain.setTargetAtTime(0, this.mixer.now, 0.02);
    this.talking = undefined;
  }
}
