import { fft, Filter, type Samples } from '../../src/audio/dsp.ts';

export interface Report {
  seconds: number;
  /** All levels in dB relative to full scale. */
  peak: number;
  rms: number;
  /** Loudest 400 ms with the weighting of ITU-R BS.1770. */
  loudness: number;
  /** The 10th and 95th percentile of the short loudness, whose distance is the dynamic range. */
  quiet: number;
  loud: number;
  offset: number;
  /** Level of the first and last samples relative to the peak. */
  start: number;
  end: number;
  /** Largest step between two samples relative to the level around it. */
  jump: number;
  jumpAt: number;
  centroid: number;
  spread: number;
  attack: number;
  /** Time after the peak until the level has fallen by 20 and by 40 dB. */
  fall20: number;
  fall40: number;
  /** Correlation of the channels: 1 is mono. */
  width: number;
}

const decibel = (value: number): number => 20 * Math.log10(Math.max(value, 1e-6));

function weight(data: Samples, rate: number): Samples {
  // Close to the K weighting: less bass, a little more presence.
  const out = new Filter('highpass', rate, 60, 0.5).run(data.slice());
  const presence = new Filter('highpass', rate, 1700, 0.7).run(out.slice());
  for (let i = 0; i < out.length; i++) out[i]! += presence[i]! * 0.58;
  return out;
}

export function spectrum(data: Samples, from: number, size: number): Float64Array {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let i = 0; i < size; i++) {
    re[i] = (data[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  }
  fft(re, im);
  return Float64Array.from({ length: size / 2 }, (_, k) => Math.hypot(re[k]!, im[k]!));
}

export function analyse(channels: Samples[], rate: number): Report {
  const [left, right = left] = channels as [Samples, Samples?];
  const mono = left.map((value, i) => (value + right[i]!) / 2);
  const n = mono.length;
  let peak = 0;
  let sum = 0;
  let squares = 0;
  let both = 0;
  let lefts = 0;
  let rights = 0;
  for (let i = 0; i < n; i++) {
    const l = left[i]!;
    const r = right[i]!;
    const size = Math.max(Math.abs(l), Math.abs(r));
    peak = Math.max(peak, size);
    sum += l + r;
    squares += (l * l + r * r) / 2;
    both += l * r;
    lefts += l * l;
    rights += r * r;
  }
  const weighted = channels.map((data) => weight(data, rate));
  const block = Math.min(n, Math.round(rate * 0.4));
  const levels: number[] = [];
  for (let at = 0; at + block <= n; at += Math.max(1, block >> 1)) {
    let energy = 0;
    for (const data of weighted) for (let i = at; i < at + block; i++) energy += data[i]! ** 2;
    levels.push(decibel(Math.sqrt(energy / block)) - 0.7);
  }
  levels.sort((a, b) => a - b);
  const at = (share: number): number => levels[Math.floor(share * (levels.length - 1))] ?? -120;

  // Envelope in steps of 2 ms.
  const step = Math.max(1, Math.round(rate * 0.002));
  const envelope: number[] = [];
  for (let i = 0; i < n; i += step) {
    let high = 0;
    for (let k = i; k < Math.min(n, i + step * 4); k++) high = Math.max(high, Math.abs(mono[k]!));
    envelope.push(high);
  }
  const top = Math.max(...envelope.slice(0, 1e5));
  const topAt = envelope.indexOf(top);
  const reach = (level: number): number => {
    let last = topAt;
    for (let i = topAt; i < envelope.length; i++) if (envelope[i]! > top * level) last = i;
    return ((last - topAt) * step) / rate;
  };
  const begin = envelope.findIndex((value) => value > top * 0.1);

  // A click is a step that is much larger than all others close to it.
  let jump = 0;
  let jumpAt = 0;
  const window = Math.round(rate * 0.004);
  let local = 0;
  for (let i = 2; i < n; i++) {
    const bend = Math.abs(left[i]! - 2 * left[i - 1]! + left[i - 2]!);
    const size = bend / (local + peak * 0.004);
    if (i > window && bend > peak * 0.02 && size > jump) {
      jump = size;
      jumpAt = i / rate;
    }
    local += (bend - local) / window;
  }

  let power = 0;
  let moment = 0;
  let second = 0;
  const size = 4096;
  for (let from = 0; from < n; from += size * Math.max(1, Math.floor(n / size / 60))) {
    spectrum(mono, from, size).forEach((magnitude, k) => {
      const p = magnitude * magnitude;
      const f = (k * rate) / size;
      power += p;
      moment += p * f;
      second += p * f * f;
    });
  }
  const centroid = moment / (power || 1);
  return {
    seconds: n / rate,
    peak: decibel(peak),
    rms: decibel(Math.sqrt(squares / n)),
    loudness: at(1),
    quiet: at(0.1),
    loud: at(0.95),
    offset: sum / (2 * n),
    start: decibel(Math.max(Math.abs(left[0]!), Math.abs(left[1]!)) / (peak || 1)),
    end: decibel(Math.max(...left.slice(-24).map(Math.abs)) / (peak || 1)),
    jump,
    jumpAt,
    centroid,
    spread: Math.sqrt(Math.max(0, second / (power || 1) - centroid ** 2)),
    attack: ((topAt - Math.max(0, begin)) * step) / rate,
    fall20: reach(0.1),
    fall40: reach(0.01),
    width: both / Math.sqrt(lefts * rights || 1),
  };
}

/** Strongest pitches in a slice, as MIDI numbers with their level in dB below the strongest. */
export function pitches(
  data: Samples,
  rate: number,
  from: number,
  size: number,
): [number, number][] {
  const magnitudes = spectrum(data, from, size);
  const found: [number, number][] = [];
  const top = Math.max(...magnitudes);
  for (let k = 3; k < magnitudes.length - 1; k++) {
    const [a, b, c] = [magnitudes[k - 1]!, magnitudes[k]!, magnitudes[k + 1]!];
    if (b < top * 0.05 || b < a || b < c) continue;
    const shift = (0.5 * (a - c)) / (a - 2 * b + c);
    const f = ((k + shift) * rate) / size;
    found.push([69 + 12 * Math.log2(f / 440), decibel(b / top)]);
  }
  return found.toSorted((x, y) => y[1] - x[1]).slice(0, 12);
}

const LOW = 40;
const HIGH = 16000;

/** Draws spectrograms with a logarithmic frequency axis, one below the other or side by side. */
export function drawSheet(
  items: { label: string; data: Samples; rate: number }[],
  columns: number,
  cellWidth: number,
  cellHeight: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const rows = Math.ceil(items.length / columns);
  canvas.width = columns * (cellWidth + 8);
  canvas.height = rows * (cellHeight + 26);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#0b0f14';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = '12px monospace';
  items.forEach(({ label, data, rate }, index) => {
    const left = (index % columns) * (cellWidth + 8);
    const top = Math.floor(index / columns) * (cellHeight + 26) + 18;
    const image = context.createImageData(cellWidth, cellHeight);
    const seconds = data.length / rate;
    const size = seconds > 3 ? 4096 : seconds > 0.7 ? 2048 : 1024;
    const frames: Float64Array[] = [];
    let highest = 1e-9;
    for (let x = 0; x < cellWidth; x++) {
      const from = Math.round((x / cellWidth) * data.length - size / 2);
      const slice = new Float32Array(size);
      for (let i = 0; i < size; i++) slice[i] = data[from + i] ?? 0;
      const frame = spectrum(slice, 0, size);
      for (const value of frame) highest = Math.max(highest, value);
      frames.push(frame);
    }
    frames.forEach((frame, x) => {
      for (let y = 0; y < cellHeight; y++) {
        const f = LOW * (HIGH / LOW) ** (1 - y / cellHeight);
        const g = LOW * (HIGH / LOW) ** (1 - (y - 1) / cellHeight);
        let value = 0;
        const last = Math.max(Math.floor((g * size) / rate), Math.floor((f * size) / rate) + 1);
        for (let k = Math.floor((f * size) / rate); k < last; k++)
          value = Math.max(value, frame[k] ?? 0);
        const t = Math.max(0, 1 + decibel(value / highest) / 72);
        const at = (y * cellWidth + x) * 4;
        image.data[at] = 255 * Math.min(1, t * 1.7);
        image.data[at + 1] = 255 * Math.max(0, t * 1.6 - 0.55);
        image.data[at + 2] =
          255 * (t < 0.5 ? t * 1.1 : Math.max(0, 1.1 - t) + Math.max(0, t - 0.8) * 3);
        image.data[at + 3] = 255;
      }
    });
    context.putImageData(image, left, top);
    context.fillStyle = '#dfe';
    context.fillText(`${label}  ${(data.length / rate).toFixed(1)}s`, left + 2, top - 5);
    context.fillStyle = '#7a8';
    for (const f of [100, 1000, 10000]) {
      const y = top + cellHeight * (1 - Math.log(f / LOW) / Math.log(HIGH / LOW));
      context.fillRect(left, y, 6, 1);
      context.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, left + 8, y + 4);
    }
  });
  return canvas;
}
