import type { Random } from '../world/random.ts';

/**
 * Signal processing without any browser API. Everything that nodes can't do well (strings, struck
 * objects, spectra) is calculated here, so that it also runs in a worker and in tests.
 */

export type Samples = Float32Array<ArrayBuffer>;

const TAU = Math.PI * 2;

export const silence = (seconds: number, rate: number): Samples =>
  new Float32Array(Math.round(seconds * rate));

export const midiToFrequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Per-sample factor of an exponential decay that falls by 60 dB in the given time. */
export const decayFactor = (seconds: number, rate: number): number =>
  Math.exp(-6.9078 / (Math.max(seconds, 1e-4) * rate));

/** Second-order filter after the Audio EQ Cookbook. */
export class Filter {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  private readonly b0: number;
  private readonly b1: number;
  private readonly b2: number;
  private readonly a1: number;
  private readonly a2: number;

  constructor(kind: 'lowpass' | 'highpass' | 'bandpass', rate: number, frequency: number, q = 0.7) {
    const w = TAU * Math.min(frequency / rate, 0.48);
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
    if (kind === 'bandpass') {
      this.b0 = alpha / a0;
      this.b1 = 0;
      this.b2 = -alpha / a0;
    } else {
      const edge = kind === 'lowpass' ? 1 - cos : 1 + cos;
      this.b0 = edge / 2 / a0;
      this.b1 = (kind === 'lowpass' ? edge : -edge) / a0;
      this.b2 = this.b0;
    }
  }

  next(x: number): number {
    const y =
      this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }

  run(data: Samples): Samples {
    for (let i = 0; i < data.length; i++) data[i] = this.next(data[i]!);
    return data;
  }
}

export function peakOf(data: Samples): number {
  let peak = 0;
  for (const value of data) peak = Math.max(peak, Math.abs(value));
  return peak;
}

export function scale(data: Samples, factor: number): Samples {
  for (let i = 0; i < data.length; i++) data[i]! *= factor;
  return data;
}

export function mix(target: Samples, source: Samples, offset = 0, gain = 1): void {
  const start = Math.round(offset);
  const end = Math.min(source.length, target.length - start);
  for (let i = Math.max(0, -start); i < end; i++) target[start + i]! += source[i]! * gain;
}

/** Removes the offset, softens both ends and brings all channels to a common peak. */
export function finish(channels: Samples[], rate: number, peak = 0.85, release = 0.03): Samples[] {
  let highest = 1e-9;
  for (const data of channels) {
    new Filter('highpass', rate, 24, 0.7).run(data);
    const attack = Math.round(rate * 0.0008);
    const tail = Math.min(data.length, Math.round(rate * release));
    for (let i = 0; i < attack; i++) data[i]! *= i / attack;
    for (let i = 0; i < tail; i++) data[data.length - 1 - i]! *= (i / tail) ** 2;
    highest = Math.max(highest, peakOf(data));
  }
  for (const data of channels) scale(data, peak / highest);
  return channels;
}

/** Only sets the peak. For tones that already repeat without a seam. */
export function toPeak(data: Samples, peak: number): Samples {
  return scale(data, peak / Math.max(1e-9, peakOf(data)));
}

/** Folds the end of a texture over its beginning, so that it repeats without a seam. */
export function loop(channels: Samples[], rate: number, overlap: number, peak = 0.7): Samples[] {
  const fold = Math.round(overlap * rate);
  const result = channels.map((data) => {
    new Filter('highpass', rate, 24, 0.7).run(data);
    const length = data.length - fold;
    const out = data.slice(0, length);
    for (let i = 0; i < fold; i++) {
      const t = (i / fold) * (Math.PI / 2);
      out[i] = data[i]! * Math.sin(t) + data[length + i]! * Math.cos(t);
    }
    return out;
  });
  const highest = Math.max(1e-9, ...result.map(peakOf));
  for (const data of result) scale(data, peak / highest);
  return result;
}

export interface Burst {
  at?: number;
  kind?: 'lowpass' | 'highpass' | 'bandpass';
  frequency: number;
  q?: number;
  attack?: number;
  /** Time until the sound has fallen by 60 dB. */
  decay: number;
  gain: number;
}

/** Filtered noise with a natural attack and decay. */
export function burst(out: Samples, rate: number, random: Random, options: Burst): void {
  const { at = 0, kind = 'bandpass', frequency, q = 0.8, attack = 0.001, decay, gain } = options;
  const filter = new Filter(kind, rate, frequency, q);
  const start = Math.round(at * rate);
  const rise = Math.max(1, Math.round(attack * rate));
  const fall = decayFactor(decay, rate);
  let level = gain;
  for (let i = 0; start + i < out.length; i++) {
    if (i >= rise) level *= fall;
    if (level < gain * 5e-4) break;
    const envelope = i < rise ? gain * Math.sin((i / rise) * (Math.PI / 2)) ** 2 : level;
    out[start + i]! += filter.next(random.next() * 2 - 1) * envelope;
  }
}

/** Frequency in Hz, amplitude, and time in seconds until the mode has fallen by 60 dB. */
export type Mode = readonly [frequency: number, amplitude: number, decay: number];

/** Struck object as a sum of decaying modes. The strike takes a moment, so it never clicks. */
export function strike(
  out: Samples,
  rate: number,
  modes: readonly Mode[],
  at = 0,
  gain = 1,
  contact = 0.0012,
): void {
  const start = Math.round(at * rate);
  const rise = Math.max(1, Math.round(contact * rate));
  for (const [frequency, amplitude, decay] of modes) {
    if (frequency > rate * 0.45) continue;
    const r = decayFactor(decay, rate);
    const w = (TAU * frequency) / rate;
    const a = 2 * r * Math.cos(w);
    const b = r * r;
    let y1 = 0;
    let y2 = -Math.sin(w) * amplitude * gain;
    const length = Math.min(out.length - start, Math.round(decay * 1.1 * rate));
    for (let i = 0; i < length; i++) {
      const y = a * y1 - b * y2;
      y2 = y1;
      y1 = y;
      out[start + i]! += i < rise ? (y * i) / rise : y;
    }
  }
}

export interface Pluck {
  frequency: number;
  seconds: number;
  /** Time in seconds until the string has fallen by 60 dB. */
  decay: number;
  /** 0 for a soft thumb, 1 for a hard pick. */
  brightness: number;
  /** Place of the finger as a share of the string. */
  position?: number;
}

/** Karplus-Strong string with a tuned loop, loss filter and finger position. */
export function pluck(rate: number, random: Random, options: Pluck): Samples {
  const { frequency, seconds, decay, brightness, position = 0.21 } = options;
  const out = silence(seconds, rate);
  const loss = 0.5 - brightness * 0.35;
  const period = rate / frequency - loss;
  const whole = Math.floor(period - 0.3);
  const rest = period - whole;
  const allpass = (1 - rest) / (1 + rest);
  const line = new Float64Array(whole);
  const soften = new Filter('lowpass', rate, Math.min(900 + brightness * 7000, rate * 0.4), 0.6);
  for (let i = 0; i < whole; i++) line[i] = soften.next(random.next() * 2 - 1);
  const comb = Math.max(1, Math.round(whole * position));
  const excitation = line.slice();
  let mean = 0;
  for (let i = 0; i < whole; i++) {
    line[i] = excitation[i]! - 0.85 * excitation[(i - comb + whole) % whole]!;
    mean += line[i]! / whole;
  }
  for (let i = 0; i < whole; i++) line[i]! -= mean;
  const gain = 10 ** (-3 / (frequency * decay));
  let index = 0;
  let last = 0;
  let allpassIn = 0;
  let allpassOut = 0;
  const rise = rate * 0.0025;
  for (let i = 0; i < out.length; i++) {
    const value = line[index]!;
    out[i] = i < rise ? (value * i) / rise : value;
    const damped = gain * ((1 - loss) * value + loss * last);
    last = value;
    const tuned = allpass * damped + allpassIn - allpass * allpassOut;
    allpassIn = damped;
    allpassOut = tuned;
    line[index] = tuned;
    index = (index + 1) % whole;
  }
  return out;
}

/** In-place radix-2 transform. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const r = re[i]!;
      const m = im[i]!;
      re[i] = re[j]!;
      im[i] = im[j]!;
      re[j] = r;
      im[j] = m;
    }
  }
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((TAU * i) / n);
    sin[i] = Math.sin((TAU * i) / n);
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2;
    const stride = n / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0, t = 0; k < half; k++, t += stride) {
        const a = start + k;
        const b = a + half;
        const r = re[b]! * cos[t]! - im[b]! * sin[t]!;
        const m = re[b]! * sin[t]! + im[b]! * cos[t]!;
        re[b] = re[a]! - r;
        im[b] = im[a]! - m;
        re[a]! += r;
        im[a]! += m;
      }
    }
  }
}

export interface Ensemble {
  frequency: number;
  /** Amplitude of each harmonic, starting with the fundamental. */
  harmonics: readonly number[];
  /** Width of the fundamental in cents. Wider sounds like more players. */
  width: number;
  /** Extra breath as amplitude by frequency. */
  breath?: (frequency: number) => number;
}

/**
 * Sound of an ensemble, built as a spectrum with random phases (the idea of PADsynth).
 * It moves all the time like many players, and it repeats without a seam.
 */
export function ensemble(size: number, rate: number, random: Random, options: Ensemble): Samples {
  const { frequency, harmonics, width, breath } = options;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const bin = rate / size;
  const put = (k: number, amplitude: number): void => {
    const phase = random.next() * TAU;
    re[k]! += amplitude * Math.cos(phase);
    im[k]! += amplitude * Math.sin(phase);
  };
  harmonics.forEach((amplitude, i) => {
    const centre = frequency * (i + 1);
    if (centre > rate * 0.44 || amplitude === 0) return;
    const deviation = Math.max((2 ** (width / 1200) - 1) * centre * (1 + i * 0.12), bin * 0.4);
    const reach = Math.ceil((deviation * 3) / bin);
    const middle = Math.round(centre / bin);
    const norm = amplitude / Math.sqrt(Math.max(1, deviation / bin));
    for (let k = Math.max(1, middle - reach); k <= middle + reach && k < size / 2; k++) {
      const x = (k * bin - centre) / deviation;
      put(k, norm * Math.exp(-0.5 * x * x));
    }
  });
  if (breath) {
    for (let k = 1; k < size / 2; k++) put(k, breath(k * bin) * Math.sqrt(bin));
  }
  fft(re, im);
  const out = new Float32Array(size);
  for (let i = 0; i < size; i++) out[i] = re[i]!;
  return out;
}

export type Point = readonly [time: number, frequency: number, level: number];

/** Whistled line through points, as birds do it: a gliding tone with a weak second harmonic. */
export function whistle(
  out: Samples,
  rate: number,
  at: number,
  points: readonly Point[],
  overtone = 0.08,
  gain = 1,
): void {
  let phase = 0;
  const start = Math.round(at * rate);
  for (let p = 0; p + 1 < points.length; p++) {
    const [t0, f0, a0] = points[p]!;
    const [t1, f1, a1] = points[p + 1]!;
    const from = Math.round(t0 * rate);
    const count = Math.round(t1 * rate) - from;
    for (let i = 0; i < count && start + from + i < out.length; i++) {
      const t = i / count;
      const s = t * t * (3 - 2 * t);
      phase += (TAU * (f0 + (f1 - f0) * s)) / rate;
      const level = (a0 + (a1 - a0) * s) * gain;
      out[start + from + i]! += level * (Math.sin(phase) + overtone * Math.sin(phase * 2));
    }
  }
}

/** Bubble in water: a short tone that rises while the bubble comes to the surface. */
export function bubble(
  out: Samples,
  rate: number,
  at: number,
  frequency: number,
  gain: number,
  rise = 0.15,
): void {
  const start = Math.round(at * rate);
  const decay = 0.13 / frequency + 0.0072 * frequency ** -1.5;
  const damping = Math.min(
    400,
    Math.max(12, (0.043 * frequency + 0.0014 * frequency ** 1.5) * 0.7),
  );
  const length = Math.min(out.length - start, Math.round((6 / damping + decay) * rate));
  let phase = 0;
  const attack = rate * 0.0015;
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    phase += (TAU * frequency * (1 + rise * damping * t * 0.4)) / rate;
    const envelope = Math.exp(-damping * t) * (i < attack ? i / attack : 1);
    out[start + i]! += Math.sin(phase) * envelope * gain;
  }
}

/** Smooth random curve from 0 to 1, for gusts and other slow movement. */
export function wander(length: number, steps: number, random: Random, closed = false): Samples {
  const points = Array.from({ length: steps + 1 }, () => random.next());
  if (closed) points[steps] = points[0]!;
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const x = (i / (length - 1)) * steps;
    const k = Math.min(steps - 1, Math.floor(x));
    const t = x - k;
    const s = t * t * (3 - 2 * t);
    out[i] = points[k]! + (points[k + 1]! - points[k]!) * s;
  }
  return out;
}
