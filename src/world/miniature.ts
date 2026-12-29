import { buildChunk } from './chunk-builder.ts';
import { CHUNK_COUNT } from './chunks.ts';
import type { CityPlan } from './plan/plan.ts';
import { hash } from './random.ts';
import { SURFACES, type SurfaceName } from './surface.ts';
import { TABLE } from './towers/hall.ts';
import { unpackPlants } from './vegetation/packing.ts';
import { PLANT_SIZE, TREE_KINDS } from './vegetation/kinds.ts';

/**
 * The whole city as a small model for the table in the hall of the lily. It takes the real houses in
 * their simplest form, so the model always matches the city outside.
 */

/** Metres of the city from the middle to the edge of the model. */
export const REACH = 1000;
export const SCALE = TABLE.model / REACH;
/** Heights are a little larger than in reality, or hills would look flat. */
export const TALL = SCALE * 1.3;

/** What a piece of the model is made of, as stored in the last channel of its tone. */
export const PIECE = { plain: 0, green: 85, glass: 170, light: 255 } as const;

type Rgb = readonly [number, number, number];
const TONES: Partial<Record<SurfaceName, readonly [Rgb, number?]>> = {
  limestone: [[0.7, 0.62, 0.5]],
  plaster: [[0.78, 0.68, 0.56]],
  brick: [[0.44, 0.2, 0.13]],
  terracotta: [[0.55, 0.25, 0.15]],
  timber: [[0.34, 0.19, 0.1]],
  beam: [[0.4, 0.23, 0.12]],
  copper: [[0.18, 0.4, 0.32]],
  brass: [[0.66, 0.44, 0.18]],
  iron: [[0.12, 0.14, 0.14]],
  rooftile: [[0.45, 0.19, 0.11]],
  slate: [[0.16, 0.18, 0.2]],
  planter: [[0.13, 0.25, 0.07], PIECE.green],
  grass: [[0.13, 0.25, 0.07], PIECE.green],
  solar: [[0.05, 0.1, 0.22]],
  window: [[0.16, 0.24, 0.26], PIECE.glass],
  curtain: [[0.24, 0.38, 0.42], PIECE.glass],
  glass: [[0.24, 0.38, 0.36], PIECE.glass],
  emissive: [[1, 0.7, 0.36], PIECE.light],
  lightline: [[1, 0.7, 0.36], PIECE.light],
  ceramic: [[0.84, 0.83, 0.79]],
};
const OTHER: readonly [Rgb, number?] = [[0.5, 0.45, 0.38]];

export interface Miniature {
  /** Houses, towers, bridges and trees. */
  city: { position: Float32Array; normal: Int8Array; tone: Uint8Array; index: Uint32Array };
  land: { position: Float32Array; normal: Float32Array; index: Uint32Array };
  /** Distances to the edges of water and of streets, for sharp lines on the land. */
  lines: Uint8Array;
}

/** Side of the picture with the distances, and metres that its values reach on both sides. */
export const LINES = 1024;
export const LINE_REACH = 16;

export function createMiniature(plan: CityPlan): Miniature {
  return { city: buildCity(plan), land: buildLand(plan), lines: buildLines(plan) };
}

function buildCity(plan: CityPlan): Miniature['city'] {
  let vertices = 0;
  let corners = 0;
  let position = new Float32Array(3 * 400_000);
  let normal = new Int8Array(4 * 400_000);
  let tone = new Uint8Array(4 * 400_000);
  let index = new Uint32Array(900_000);
  const room = (more: number, tips: number): void => {
    if ((vertices + more) * 3 > position.length) {
      const grown = [
        new Float32Array(position.length * 2),
        new Int8Array(normal.length * 2),
      ] as const;
      grown[0].set(position);
      grown[1].set(normal);
      [position, normal] = grown;
      const tones = new Uint8Array(tone.length * 2);
      tones.set(tone);
      tone = tones;
    }
    if (corners + tips > index.length) {
      const longer = new Uint32Array(index.length * 2);
      longer.set(index);
      index = longer;
    }
  };
  const vertex = (
    x: number,
    y: number,
    z: number,
    n: Rgb,
    [r, g, b]: Rgb,
    piece: number,
  ): number => {
    position.set([x * SCALE, y * TALL, z * SCALE], vertices * 3);
    normal.set([n[0] * 127, n[1] * 127, n[2] * 127, 0], vertices * 4);
    const byte = (value: number): number => Math.min(255, Math.max(0, Math.sqrt(value) * 255));
    tone.set([byte(r), byte(g), byte(b), piece], vertices * 4);
    return vertices++;
  };
  const trees = new Set<string>(TREE_KINDS);

  for (let key = 0; key < CHUNK_COUNT ** 2; key++) {
    const { structures: s, plants } = buildChunk(plan, key, LOWEST);
    const count = s.position.length / 3;
    const place = new Int32Array(count).fill(-1);
    room(count, s.index.length);
    const inside = (i: number): boolean =>
      Math.hypot(s.position[i * 3]!, s.position[i * 3 + 2]!) < REACH;
    const take = (i: number): number => {
      if (place[i]! >= 0) return place[i]!;
      const [base, piece = PIECE.plain] = TONES[SURFACES[s.surface[i * 4]!]!] ?? OTHER;
      const tint = (k: 0 | 1 | 2): number => base[k] * s.color[i * 3 + k]!;
      place[i] = vertex(
        s.position[i * 3]!,
        s.position[i * 3 + 1]!,
        s.position[i * 3 + 2]!,
        [s.normal[i * 3]!, s.normal[i * 3 + 1]!, s.normal[i * 3 + 2]!],
        [tint(0), tint(1), tint(2)],
        piece,
      );
      return place[i]!;
    };
    for (let t = 0; t < s.index.length; t += 3) {
      const [a, b, c] = [s.index[t]!, s.index[t + 1]!, s.index[t + 2]!];
      // Foundations below the ground are never seen.
      if (!inside(a) || !inside(b) || !inside(c)) continue;
      index.set([take(a), take(b), take(c)], corners);
      corners += 3;
    }
    for (const { kind, x, y, z, scale, stretch, seed } of unpackPlants(plants)) {
      if (!trees.has(kind) || Math.hypot(x, z) > REACH - 8) continue;
      const { radius, height } = PLANT_SIZE[kind];
      const high = height * scale * stretch;
      const wide = radius * scale * 0.85;
      const shade = 0.75 + chance(seed, 5) * 0.5;
      const warm = chance(seed, 9) > 0.93;
      const tint: Rgb = warm
        ? [0.5 * shade, 0.17 * shade, 0.03]
        : [0.1 * shade, 0.24 * shade, 0.05 * shade];
      room(6, 24);
      const middle = y + high * 0.6;
      const at = vertices;
      vertex(x, y + high, z, [0, 1, 0], tint, PIECE.green);
      for (const [dx, dz] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ] as const)
        vertex(x + dx * wide, middle, z + dz * wide, [dx * 0.9, 0.43, dz * 0.9], tint, PIECE.green);
      vertex(x, y + high * 0.12, z, [0, -1, 0], tint, PIECE.green);
      for (let k = 0; k < 4; k++) {
        const [a, b] = [at + 1 + k, at + 1 + ((k + 1) % 4)];
        index.set([at, b, a, at + 5, a, b], corners);
        corners += 6;
      }
    }
  }
  return {
    position: position.slice(0, vertices * 3),
    normal: normal.slice(0, vertices * 4),
    tone: tone.slice(0, vertices * 4),
    index: index.slice(0, corners),
  };
}

const LOWEST = 3;
const chance = (seed: number, what: number): number => hash(Math.floor(seed * 1e6), what) / 2 ** 32;

/** Hills and banks as a round plate. Water is flat. */
function buildLand(plan: CityPlan): Miniature['land'] {
  const rings = 150;
  const sides = 320;
  const position = new Float32Array((rings * sides + 1) * 3);
  const normal = new Float32Array(position.length);
  const index = new Uint32Array(((rings - 1) * 2 + 1) * sides * 3);
  const height = (x: number, z: number): number => Math.max(0, plan.height.sample(x, z)) * TALL;
  const put = (i: number, x: number, z: number): void => {
    position.set([x * SCALE, height(x, z), z * SCALE], i * 3);
    const e = 5;
    const nx = height(x - e, z) - height(x + e, z);
    const nz = height(x, z - e) - height(x, z + e);
    const ny = 2 * e * SCALE;
    const l = Math.hypot(nx, ny, nz);
    normal.set([nx / l, ny / l, nz / l], i * 3);
  };
  put(0, 0, 0);
  let at = 0;
  for (let i = 0; i < rings; i++) {
    const r = ((i + 1) / rings) * REACH;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      put(1 + i * sides + k, Math.cos(a) * r, Math.sin(a) * r);
      const next = (k + 1) % sides;
      const [b, c] = [1 + i * sides, 1 + (i - 1) * sides];
      const triangles =
        i === 0 ? [0, b + next, b + k] : [c + k, c + next, b + k, c + next, b + next, b + k];
      index.set(triangles, at);
      at += triangles.length;
    }
  }
  return { position, normal, index };
}

function buildLines({ water, streetEdge }: CityPlan): Uint8Array {
  const data = new Uint8Array(LINES * LINES * 2);
  const byte = (metres: number): number =>
    Math.round(Math.min(1, Math.max(0, metres / (2 * LINE_REACH) + 0.5)) * 255);
  for (let j = 0; j < LINES; j++) {
    const z = ((j + 0.5) / LINES - 0.5) * 2 * REACH;
    for (let i = 0; i < LINES; i++) {
      const x = ((i + 0.5) / LINES - 0.5) * 2 * REACH;
      const at = (j * LINES + i) * 2;
      data[at] = byte(water.edge.sample(x, z));
      data[at + 1] = byte(streetEdge.sample(x, z));
    }
  }
  return data;
}
