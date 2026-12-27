import { Random } from '../world/random.ts';
import { RECIPES, renderRecipe, type Recipe } from './bank.ts';
import { loop, wander, type Samples } from './dsp.ts';

interface Rendered {
  index: number;
  variant: number;
  channels: Samples[];
}

const BED_RATE = 32000;
const BED_SECONDS = 9;
const BED_OVERLAP = 1.5;

type Curve = (steps: number, from: number, to: number, power?: number) => Samples;

interface BedTools {
  curve: Curve;
  /** Noise through a filter and a gain, both of which can move along a curve. */
  band(
    type: BiquadFilterType,
    frequency: number | Samples,
    q: number,
    gain: number | Samples,
  ): void;
}

/** Textures of moving air. They need many filters, which native nodes calculate off the thread. */
const BEDS: Record<string, (tools: BedTools) => void> = {
  // Dry wind around walls and roofs.
  'wind-dry'({ curve, band }) {
    band('bandpass', curve(6, 260, 480), 0.7, curve(6, 0.3, 1));
    band('bandpass', 760, 0.8, curve(11, 0.1, 0.45));
    band('bandpass', 2300, 0.6, curve(12, 0.015, 0.09));
  },
  // Gaps that whistle. It is a layer of its own, so that it never meets the same gust twice.
  whistle({ curve, band }) {
    band('bandpass', curve(9, 520, 980), 9, curve(6, 0.2, 1));
    band('bandpass', curve(8, 1100, 1500), 12, curve(7, 0, 0.5, 2));
  },
  // Wind in leaves: many small rustles that swell together.
  leaves({ curve, band }) {
    band('bandpass', curve(6, 2300, 3300), 0.55, curve(70, 0.1, 1, 1.5));
    band('bandpass', 5200, 0.7, curve(130, 0, 0.5, 2));
    band('bandpass', curve(6, 520, 800), 0.7, curve(9, 0.12, 0.4));
  },
  // Air that rushes past the ears.
  air({ curve, band }) {
    band('lowpass', curve(14, 420, 700), 0.7, curve(30, 0.6, 1));
    band('bandpass', curve(18, 900, 1500), 0.9, curve(38, 0.15, 0.5));
    band('bandpass', 3100, 0.6, 0.12);
  },
  // Rubber on small stones.
  tyres({ curve, band }) {
    band('bandpass', 340, 0.6, curve(60, 0.6, 1));
    band('bandpass', 1500, 0.6, curve(260, 0.02, 0.45, 2.5));
    band('bandpass', 90, 0.8, curve(80, 0.5, 1.1));
  },
};

async function renderBed(name: string, build: (tools: BedTools) => void): Promise<Samples[]> {
  const random = new Random(name.length * 977 + name.charCodeAt(0));
  const seconds = BED_SECONDS + BED_OVERLAP;
  const length = Math.round(seconds * BED_RATE);
  const context = new OfflineAudioContext(2, length, BED_RATE);
  const noise = context.createBuffer(2, length, BED_RATE);
  for (let channel = 0; channel < 2; channel++) {
    const data = noise.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = random.next() * 2 - 1;
  }
  const curve: Curve = (steps, from, to, power = 1) =>
    wander(steps * 24, steps, random).map((value) => from + (to - from) * value ** power);
  const move = (param: AudioParam, value: number | Samples): void => {
    if (typeof value === 'number') param.value = value;
    else param.setValueCurveAtTime(value, 0, seconds);
  };
  build({
    curve,
    band(type, frequency, q, amount) {
      // Each band reads the noise from another place. The same noise would cancel itself out
      // where two bands meet, which sounds hollow.
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.Q.value = q;
      move(filter.frequency, frequency);
      const gain = context.createGain();
      move(gain.gain, amount);
      source.connect(filter).connect(gain).connect(context.destination);
      source.start(0, random.next() * seconds);
    },
  });
  const rendered = await context.startRendering();
  const channels = [rendered.getChannelData(0), rendered.getChannelData(1)] as Samples[];
  return loop(channels, BED_RATE, BED_OVERLAP, 0.7);
}

const pauseThread = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** All buffers by name. A sound that isn't ready yet is simply missing. */
export class SoundLibrary {
  /** Time in ms that the main thread spent on preparing, and its longest piece. */
  readonly cost = { total: 0, worst: 0 };
  private readonly buffers = new Map<string, AudioBuffer[]>();
  private readonly notes = new Map<string, readonly number[]>();
  private loading: Promise<void> | undefined;

  get(name: string): readonly AudioBuffer[] | undefined {
    return this.buffers.get(name);
  }

  notesOf(name: string): readonly number[] | undefined {
    return this.notes.get(name);
  }

  names(): string[] {
    return [...this.buffers.keys()];
  }

  /** Size of all buffers in bytes. */
  get bytes(): number {
    let bytes = 0;
    for (const list of this.buffers.values()) {
      for (const buffer of list) bytes += buffer.length * buffer.numberOfChannels * 4;
    }
    return bytes;
  }

  load(contextRate: number): Promise<void> {
    this.loading ??= this.prepare(contextRate);
    return this.loading;
  }

  private async prepare(contextRate: number): Promise<void> {
    const beds = Object.entries(BEDS).map(async ([name, build]) => {
      try {
        this.store(name, 0, await renderBed(name, build), BED_RATE);
      } catch {
        // Without this texture the rest still works.
      }
    });
    const bank = this.useWorker(contextRate).catch(() => this.useSlices(contextRate));
    await Promise.all([bank, ...beds]);
  }

  private measure(started: number): void {
    const spent = performance.now() - started;
    this.cost.total += spent;
    this.cost.worst = Math.max(this.cost.worst, spent);
  }

  private store(name: string, variant: number, channels: Samples[], rate: number): void {
    const started = performance.now();
    const buffer = new AudioBuffer({
      length: channels[0]!.length,
      numberOfChannels: channels.length,
      sampleRate: rate,
    });
    channels.forEach((channel, i) => buffer.copyToChannel(channel, i));
    const list = this.buffers.get(name) ?? [];
    list[variant] = buffer;
    this.buffers.set(name, list);
    this.measure(started);
  }

  private keep(recipe: Recipe, variant: number, channels: Samples[], contextRate: number): void {
    if (recipe.notes) this.notes.set(recipe.name, recipe.notes);
    this.store(recipe.name, variant, channels, recipe.rate || contextRate);
  }

  private useWorker(contextRate: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.addEventListener('error', (event) => {
        worker.terminate();
        reject(new Error(event.message));
      });
      worker.addEventListener('message', ({ data }: MessageEvent<Rendered | null>) => {
        if (!data) {
          worker.terminate();
          resolve();
          return;
        }
        this.keep(RECIPES[data.index]!, data.variant, data.channels, contextRate);
      });
      worker.postMessage(contextRate);
    });
  }

  /** Without a worker the sounds are calculated one by one between the frames. */
  private async useSlices(contextRate: number): Promise<void> {
    for (const recipe of RECIPES) {
      for (let variant = 0; variant < recipe.variants; variant++) {
        const started = performance.now();
        const channels = renderRecipe(recipe, variant, contextRate);
        this.measure(started);
        this.keep(recipe, variant, channels, contextRate);
        await pauseThread();
      }
    }
  }
}
