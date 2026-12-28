import { clamp, lerp, noise2, Random, smoothstep } from '../random.ts';

/**
 * Heaped clouds far behind the city, painted once onto a strip around the horizon. Each cloud is
 * made of balls that carry smaller balls. The strip stores how much light every spot gets, so that
 * the sky can colour it for each time of day.
 */
export const STRIP = { width: 4096, height: 640, low: -0.02, high: 0.62 } as const;

export interface Heap {
  /** Direction, measured from +x towards +z. */
  azimuth: number;
  /** Half the width and the height in radians. */
  wide: number;
  high: number;
  /** Height of the flat bottom above the horizon. */
  base: number;
  /** 0 is close and clear, 1 is far and pale. */
  far: number;
}

interface Ball {
  x: number;
  y: number;
  /** Towards the viewer. */
  z: number;
  r: number;
}

const TAU = Math.PI * 2;
/** Direction to the elevator in the sea, which should stand in front of clear sky. */
const ELEVATOR = Math.PI / 2;

const apart = (a: number, b: number): number =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function planHeaps(sun: number, seed = 31): Heap[] {
  const rng = new Random(seed);
  const heaps: Heap[] = [];
  // Far and small ones first, because the closer ones cover them.
  for (let i = 0; i < 26; i++) {
    const azimuth = (i / 26) * TAU + rng.range(-0.1, 0.1);
    const wide = rng.range(0.07, 0.17);
    heaps.push({
      azimuth,
      wide,
      high: wide * rng.range(0.35, 0.7),
      base: rng.range(0.012, 0.03),
      far: rng.range(0.75, 1),
    });
  }
  for (let i = 0; i < 11; i++) {
    const azimuth = (i / 11) * TAU + rng.range(-0.16, 0.16);
    const wide = rng.range(0.16, 0.34);
    // The sun should set behind open sky as well.
    const low = Math.max(
      smoothstep(0.42, 0.16, apart(azimuth, ELEVATOR)),
      smoothstep(0.7, 0.35, apart(azimuth, sun)),
    );
    heaps.push({
      azimuth,
      wide: wide * lerp(1, 0.6, low),
      high: wide * rng.range(0.6, 1.12) * lerp(1, 0.3, low),
      base: rng.range(0.03, 0.06),
      far: rng.range(0.15, 0.5),
    });
  }
  // The first view of the game looks this way, over the skyline.
  heaps.push({ azimuth: 2.02, wide: 0.29, high: 0.3, base: 0.04, far: 0.2 });
  return heaps;
}

/** Balls of one cloud. The middle of its bottom is the origin. */
function stack(heap: Heap, rng: Random): Ball[] {
  const { wide, high } = heap;
  const balls: Ball[] = [];
  const towers = Array.from({ length: rng.int(3, 5) }, () => ({
    x: rng.range(-0.6, 0.6) * wide,
    high: high * rng.range(0.45, 0.95),
    r: wide * rng.range(0.24, 0.42),
  }));
  towers[0]!.high = high;
  const trunk: Ball[] = [];
  for (const tower of towers) {
    const count = Math.ceil(tower.high / (tower.r * 0.42)) + 2;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      // Heads bulge out above a waist.
      const r =
        tower.r *
        lerp(1, 0.72, t) *
        (1 + 0.16 * Math.sin(t * 7 + tower.x * 40)) *
        rng.range(0.78, 1.12);
      const loose = tower.r * lerp(1.05, 0.6, t);
      trunk.push({
        x: tower.x + rng.range(-1, 1) * loose,
        y: Math.max(r * 0.45, t * (tower.high - r)),
        z: rng.range(-0.5, 0.5) * loose,
        r,
      });
    }
  }
  // A low skirt joins the towers.
  for (let i = 0; i < 9; i++) {
    const x = lerp(-1, 1, (i + rng.range(0.1, 0.9)) / 9);
    const r = wide * rng.range(0.13, 0.22) * (1 - Math.abs(x) * 0.45);
    trunk.push({ x: x * wide * 0.92, y: r * 0.5, z: rng.range(-0.1, 0.25) * wide, r });
  }
  balls.push(...trunk);
  const grow = (parents: Ball[], count: number, share: readonly [number, number]): Ball[] =>
    parents.flatMap((parent) =>
      Array.from({ length: count }, () => {
        // Smaller ones sit on the upper half and on the side that one can see.
        const a = rng.range(0, TAU);
        const up = rng.range(-0.25, 1);
        const flat = Math.sqrt(1 - up * up);
        const r = parent.r * rng.range(share[0], share[1]);
        const out = parent.r * rng.range(0.72, 0.95);
        return {
          x: parent.x + Math.cos(a) * flat * out,
          y: parent.y + up * out,
          z: parent.z + Math.abs(Math.sin(a)) * flat * out,
          r,
        };
      }),
    );
  const middle = grow(trunk, 9, [0.32, 0.55]);
  balls.push(...middle, ...grow(middle, 6, [0.3, 0.55]));
  return balls;
}

/**
 * Red: light of the afternoon sun. Green: light of the setting sun. Blue: light from the sky.
 * Alpha: how much of the sky is covered. The light is multiplied by it. All from 0 to 255.
 */
export function bakeHeaps(
  heaps: readonly Heap[],
  azimuth: number,
  elevations: readonly [number, number],
): Uint8Array {
  const { width, height, low, high } = STRIP;
  const out = new Uint8Array(width * height * 4);
  const scale = width / TAU;
  const rise = height / (high - low);
  heaps.forEach((heap, index) => {
    const rng = new Random(700 + index);
    const balls = stack(heap, rng);
    const margin = heap.wide * 0.6;
    const w = Math.ceil((heap.wide + margin) * 2 * scale);
    const h = Math.min(height, Math.ceil((heap.high * 1.35 + 0.02) * rise));
    const left = Math.round((heap.azimuth - heap.wide - margin) * scale);
    const bottom = Math.round((heap.base - low) * rise);
    const size = w * h;
    const depth = new Float32Array(size).fill(-1e3);
    const cover = new Float32Array(size);
    const nx = new Float32Array(size);
    const ny = new Float32Array(size);
    const nz = new Float32Array(size);
    for (const { x, y, z, r } of balls) {
      const cx = (x + heap.wide + margin) * scale;
      const cy = y * rise;
      const rx = r * scale;
      const ry = r * rise;
      const y0 = Math.max(0, Math.floor(cy - ry));
      const y1 = Math.min(h - 1, Math.ceil(cy + ry));
      const x0 = Math.max(0, Math.floor(cx - rx));
      const x1 = Math.min(w - 1, Math.ceil(cx + rx));
      for (let j = y0; j <= y1; j++) {
        const v = (j - cy) / ry;
        for (let i = x0; i <= x1; i++) {
          const u = (i - cx) / rx;
          const d = u * u + v * v;
          if (d >= 1) continue;
          const front = Math.sqrt(1 - d);
          const at = j * w + i;
          const near = z + front * r;
          // Balls melt into each other instead of cutting each other.
          const mix = smoothstep(-0.6, 0.6, (near - depth[at]!) / r) * smoothstep(0, 0.7, front);
          if (mix > 0) {
            nx[at] = lerp(nx[at]!, u, mix);
            ny[at] = lerp(ny[at]!, v, mix);
            nz[at] = lerp(nz[at]!, front, mix);
            depth[at] =
              depth[at]! < -100 ? near : lerp(depth[at]!, Math.max(near, depth[at]!), mix);
          }
          cover[at] = 1 - (1 - cover[at]!) * (1 - smoothstep(0, 0.8, front) * 0.9);
        }
      }
    }
    paint(out, { heap, w, h, left, bottom, depth, cover, nx, ny, nz }, azimuth, elevations);
  });
  // Light times cover, or empty pixels would draw dark lines around the clouds.
  for (let i = 0; i < out.length; i += 4) {
    const share = out[i + 3]! / 255;
    for (let k = 0; k < 3; k++) out[i + k] = Math.round(out[i + k]! * share);
  }
  return out;
}

interface Canvas {
  heap: Heap;
  w: number;
  h: number;
  left: number;
  bottom: number;
  depth: Float32Array;
  cover: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
}

/** A soft mean of the neighbourhood, first along the rows and then along the columns. */
function blur(source: Float32Array, w: number, h: number, radius: number): Float32Array {
  const pass = (from: Float32Array, count: number, length: number, step: number, line: number) => {
    const to = new Float32Array(from.length);
    for (let l = 0; l < count; l++) {
      let sum = 0;
      const start = l * line;
      for (let i = -radius; i <= radius; i++) sum += from[start + clamp(i, 0, length - 1) * step]!;
      for (let i = 0; i < length; i++) {
        to[start + i * step] = sum / (radius * 2 + 1);
        sum +=
          from[start + Math.min(length - 1, i + radius + 1) * step]! -
          from[start + Math.max(0, i - radius) * step]!;
      }
    }
    return to;
  };
  return pass(pass(source, h, w, 1, w), w, h, w, 1);
}

function paint(
  out: Uint8Array,
  { heap, w, h, left, bottom, depth, cover, nx, ny, nz }: Canvas,
  azimuth: number,
  elevations: readonly [number, number],
): void {
  const { width, height } = STRIP;
  const scale = width / TAU;
  // Light doesn't stop at a surface in a cloud, so its small balls only show faintly.
  const soften = (values: Float32Array): Float32Array => {
    const near = blur(values, w, h, 2);
    const far = blur(near, w, h, Math.max(3, Math.round(heap.wide * scale * 0.035)));
    return near.map((value, i) => value * 0.42 + far[i]! * 0.58);
  };
  const [sx, sy, sz] = [soften(nx), soften(ny), soften(nz)];
  const veil = blur(cover, w, h, 1);
  const reach = blur(cover, w, h, 10);
  const solid = depth.map((value) => (value < -100 ? -heap.wide * 0.5 : value));
  const wide = blur(solid, w, h, Math.max(2, Math.round(heap.wide * scale * 0.09)));
  const close = blur(solid, w, h, Math.max(1, Math.round(heap.wide * scale * 0.025)));
  // The sun as seen from the middle of this cloud: to the right, up and towards the viewer.
  const turn = heap.azimuth - azimuth;
  const suns = elevations.map((elevation) => ({
    x: -Math.sin(turn) * Math.cos(elevation),
    y: Math.sin(elevation),
    z: -Math.cos(turn) * Math.cos(elevation),
  }));
  for (let j = 0; j < h; j++) {
    const row = bottom + j;
    if (row < 0 || row >= height) continue;
    for (let i = 0; i < w; i++) {
      if (reach[j * w + i]! <= 0) continue;
      // Wind frays the edges.
      const [px, py] = [(left + i) * 0.045, j * 0.06];
      const bend = noise2(px, py, 91) + noise2(px * 2.7, py * 2.7, 92) * 0.5;
      const lift = noise2(px, py, 93) + noise2(px * 2.7, py * 2.7, 94) * 0.5;
      const qi = clamp(Math.round(i + bend * 7), 0, w - 1);
      const qj = clamp(Math.round(j + lift * 7), 0, h - 1);
      const at = qj * w + qi;
      const wisps = noise2(px * 5.3, py * 4.1, 95) * 0.3 + noise2(px * 11, py * 9, 96) * 0.18;
      const there = veil[at]!;
      if (there < 0.02) continue;
      const full = clamp(
        there * 1.25 - 0.14 + wisps * (1 - there) * smoothstep(0, 0.3, there) * 1.8,
        0,
        1,
      );
      if (full <= 0.003) continue;
      const up = j / (h - 1);
      // The bottom is flat and fades out.
      const alpha = full * smoothstep(0, 0.09, up + bend * 0.02);
      const hollow = clamp(
        0.5 +
          (((solid[at]! - close[at]!) * 4 + (solid[at]! - wide[at]!) * 2.6) / heap.wide) *
            lerp(1, 0.6, heap.far),
        0,
        1,
      );
      const thin = 1 - smoothstep(0.35, 1, full);
      const lights = suns.map((sun) => {
        const straight = sx[at]! * sun.x + sy[at]! * sun.y + sz[at]! * sun.z;
        // Light wanders through a cloud, so even its dark side is never black.
        const soft = smoothstep(-1.25, 0.66, straight);
        // Towards the sun, thin edges shine.
        const lining = thin * Math.max(0, -sun.z) * 0.9;
        return clamp(
          soft * lerp(0.66, 1.08, hollow) * lerp(0.7, 1, smoothstep(0, 0.5, up)) + lining,
          0,
          1,
        );
      });
      const sky = clamp(
        lerp(0.45, 0.78, hollow) + sy[at]! * 0.2 + lerp(-0.22, 0.08, smoothstep(0, 0.5, up)),
        0,
        1,
      );
      const x = (((left + i) % width) + width) % width;
      const to = (row * width + x) * 4;
      const before = out[to + 3]! / 255;
      const sum = alpha + before * (1 - alpha);
      const share = alpha / Math.max(sum, 1e-4);
      out[to] = Math.round(lerp(out[to]!, lights[0]! * 255, share));
      out[to + 1] = Math.round(lerp(out[to + 1]!, lights[1]! * 255, share));
      out[to + 2] = Math.round(lerp(out[to + 2]!, sky * 255, share));
      out[to + 3] = Math.round(sum * 255);
    }
  }
}
