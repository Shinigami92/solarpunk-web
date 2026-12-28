/** Mixes up to three integers into a well distributed 32-bit hash. */
export function hash(a: number, b = 0, c = 0): number {
  let h =
    Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca77) ^ Math.imul(c | 0, 0xc2b2ae3d);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}

/** Deterministic random numbers (mulberry32). The same seed gives the same city everywhere. */
export class Random {
  private state: number;

  constructor(seed: number) {
    this.state = hash(seed, 0x51f15e);
  }

  /** From 0 (inclusive) to 1 (exclusive). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Whole number from min to max, both inclusive. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  chance(probability: number): boolean {
    return this.next() < probability;
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)] as T;
  }
}

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function smoothstep(min: number, max: number, value: number): number {
  const t = clamp((value - min) / (max - min), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Directions at the corners of the noise that were used last. Neighbours share most of them. */
const SLOTS = 1 << 13;
const slotX = new Int32Array(SLOTS);
const slotY = new Int32Array(SLOTS);
const slotSeed = new Int32Array(SLOTS).fill(-0x80000000);
const slotCos = new Float64Array(SLOTS);
const slotSin = new Float64Array(SLOTS);

function corner(xi: number, yi: number, seed: number, dx: number, dy: number): number {
  const slot =
    (Math.imul(xi, 73856093) ^ Math.imul(yi, 19349663) ^ Math.imul(seed, 83492791)) & (SLOTS - 1);
  if (slotX[slot] !== xi || slotY[slot] !== yi || slotSeed[slot] !== seed) {
    const angle = hash(xi, yi, seed) * ((Math.PI * 2) / 4294967296);
    slotX[slot] = xi;
    slotY[slot] = yi;
    slotSeed[slot] = seed;
    slotCos[slot] = Math.cos(angle);
    slotSin[slot] = Math.sin(angle);
  }
  return slotCos[slot]! * dx + slotSin[slot]! * dy;
}

/** Smooth gradient noise, roughly from -1 to 1. */
export function noise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  return (
    1.5 *
    lerp(
      lerp(corner(xi, yi, seed, xf, yf), corner(xi + 1, yi, seed, xf - 1, yf), u),
      lerp(corner(xi, yi + 1, seed, xf, yf - 1), corner(xi + 1, yi + 1, seed, xf - 1, yf - 1), u),
      v,
    )
  );
}

export function fbm2(x: number, y: number, seed: number, octaves: number): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amplitude * noise2(x * frequency, y * frequency, seed + i * 101);
    amplitude *= 0.5;
    frequency *= 2;
  }
  return sum;
}
