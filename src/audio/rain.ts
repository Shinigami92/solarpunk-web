import { clamp, Random } from '../world/random.ts';
import type { AudioState } from './engine.ts';
import { silence, toPeak, type Samples } from './dsp.ts';
import { Loop, type Mixer } from './mixer.ts';

/** What a shower sounds like at this moment. All numbers go from 0 to 1. */
export interface ShowerSound {
  /** Share of the sky below rain clouds. */
  clouds: number;
  rain: number;
  /** Water that still drips from leaves and roofs. */
  wet: number;
  /** Something above the head keeps the rain away. */
  roof: number;
}

const RATE = 24000;
const SECONDS = 5;
const DROPS = 6400;
/** Pieces in which the sound is calculated, one after another, so that no frame waits for it. */
const PIECES = 80;

/**
 * Drops on stone and leaves: thousands of tiny ticks, each a short tone that falls a little. Most
 * are soft and high. The end runs over into the beginning, so that nobody hears the seam.
 */
export function* renderRain(random: Random): Generator<undefined, Samples> {
  const out = silence(SECONDS, RATE);
  for (let piece = 0; piece < PIECES; piece++) {
    for (let i = 0; i < DROPS / PIECES; i++) {
      const start = Math.floor(random.next() * out.length);
      const size = random.next() ** 5;
      const frequency = (5600 - 3900 * size ** 0.5) * random.range(0.7, 1.4);
      const length = Math.round((0.0016 + 0.007 * size) * RATE * random.range(0.7, 1.4));
      const level = 0.05 + 0.5 * size;
      const turn = (2 * Math.PI * Math.min(frequency, 10500)) / RATE;
      for (let n = 0; n < length * 3; n++) {
        const fall = Math.exp(-n / length) * Math.min(1, n / 4);
        const tone = Math.sin(turn * n * (1 - (0.06 * n) / length));
        out[(start + n) % out.length]! += tone * fall * level;
      }
    }
    yield undefined;
  }
  // The many drops farther away melt into a soft hiss.
  let last = 0;
  for (let n = 0; n < out.length; n++) {
    const noise = random.next() * 2 - 1;
    out[n]! += (noise - last) * 0.03;
    last = noise * 0.6;
  }
  return toPeak(out, 0.7);
}

/** Soft rain, fuller below a roof, thunder far away, and drops that fall for a while afterwards. */
export class RainSound {
  private readonly mixer: Mixer;
  private readonly near: Loop;
  private readonly wide: Loop;
  private readonly roof: Loop;
  private readonly leaves: Loop;
  private readonly painting: Generator<undefined, Samples>;
  private buffers: AudioBuffer[] | undefined;
  private idle = true;
  private covered = 0;
  private nextDrip = 0;
  private nextRoll = 9;

  constructor(mixer: Mixer) {
    this.mixer = mixer;
    const { ambience, rooms } = mixer.buses;
    // The library is full, and most visits stay dry. So the loops look for this sound here.
    const library = { get: () => this.buffers };
    const own = Object.create(mixer, { library: { value: library } }) as Mixer;
    this.near = new Loop(own, 'rain', ambience, 9000, 0.12);
    this.wide = new Loop(own, 'rain', ambience, 5200, 0.25);
    // It is heard below the roof, so no wall may hold it back.
    this.roof = new Loop(own, 'rain', rooms, 1300, 0.45);
    this.leaves = new Loop(mixer, 'leaves', ambience, 7000);
    this.painting = renderRain(new Random(2207));
  }

  /**
   * Called about fifteen times per second. `inside` is how far the player is in a house, and
   * `tower` tells that it has many floors.
   */
  update(
    { clouds, rain, wet, roof }: ShowerSound,
    state: AudioState,
    delta: number,
    inside = 0,
    tower = false,
  ): void {
    const idle = clouds + rain + wet === 0;
    // One more turn after the end, so that all loops become silent.
    if (idle && this.idle) return;
    this.idle = idle;
    if (!this.buffers) {
      const { done, value } = this.painting.next();
      if (!done) return;
      const buffer = new AudioBuffer({ length: value.length, sampleRate: RATE });
      buffer.copyToChannel(value, 0);
      this.buffers = [buffer];
    }
    const target = Math.max(roof, inside);
    this.covered += (target - this.covered) * (1 - Math.exp(-delta / 0.35));
    const { covered } = this;
    const open = 1 - covered;
    const high = clamp(state.height / 40, 0, 1);
    // Two copies at different speeds, or the same second would come back again and again.
    const level = rain ** 0.8;
    this.near.set(
      level * (0.19 * open + 0.05 * covered) * (1 - high * 0.5),
      1.07,
      3200 + 5800 * open,
    );
    this.wide.set(level * (0.15 * open + 0.09 * covered), 0.71, 1700 + 3800 * open);
    // A house has beams and rooms above the ceiling, which make the drops soft and deep.
    // Of a roof high above, nothing is left but a murmur of water that runs down the front.
    const above = 0.5 - (tower ? 0.45 : 0.36) * inside;
    this.roof.set(level * above * covered, 0.4, 1300 - 650 * inside);
    this.leaves.set(level * 0.09 * open * (1 - high), 1.35, 6500);
    this.drip(rain, wet, delta);
    this.thunder(clouds, rain, delta);
  }

  /** The last drops fall from leaves and gutters, more and more slowly. */
  private drip(rain: number, wet: number, delta: number): void {
    this.nextDrip -= delta;
    if (this.nextDrip > 0) return;
    const { mixer } = this;
    const { random } = mixer;
    const late = wet * (1 - rain);
    this.nextDrip = random.range(0.12, 0.7) / Math.max(0.12, late ** 2);
    if (late < 0.25) return;
    mixer.play({
      name: 'cave-drop',
      bus: 'ambience',
      gain: random.range(0.012, 0.045) * late,
      rate: random.range(1.3, 2.4),
      pan: random.range(-0.8, 0.8),
      lowpass: random.range(2200, 5200),
      room: 0.3,
      priority: 0,
    });
  }

  /** Long, low and far away. Nobody has to be afraid. */
  private thunder(clouds: number, rain: number, delta: number): void {
    if (clouds < 0.6) {
      this.nextRoll = Math.max(this.nextRoll, 5);
      return;
    }
    this.nextRoll -= delta;
    if (this.nextRoll > 0) return;
    const { mixer } = this;
    const { random, now } = mixer;
    this.nextRoll = random.range(19, 38);
    const side = random.range(-0.6, 0.6);
    const gain = random.range(0.16, 0.3) * (0.6 + 0.4 * rain);
    const waves = random.int(3, 5);
    for (let i = 0; i < waves; i++) {
      mixer.play({
        name: 'wind-dry',
        bus: 'ambience',
        at: now + i * random.range(0.7, 1.3),
        gain: gain * (i === 1 ? 1 : random.range(0.35, 0.75)),
        rate: random.range(0.2, 0.3),
        lowpass: random.range(95, 170),
        attack: random.range(0.5, 1.4),
        hold: random.range(0.2, 0.9),
        release: random.range(3, 6),
        pan: clamp(side + random.range(-0.25, 0.25), -1, 1),
        priority: 2,
      });
    }
  }
}
