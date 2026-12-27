import { clamp, lerp, Random, smoothstep } from '../../world/random.ts';
import type { PlantKind } from '../../world/vegetation/kinds.ts';
import { layerId, type LayerName } from './painter.ts';

/**
 * Builds the plants as lists of quads: tubes for wood and cards for leaves and flowers. All plants
 * share one format, so that one draw call can show every species.
 */
export const QUADS_PER_CLUSTER = 64;

export const WOOD = 0;
export const LEAF = 1;
export const FLOWER = 2;

type Vec3 = [number, number, number];

const add = (a: Vec3, b: Vec3, s = 1): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mixVec = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
const randomUnit = (rng: Random): Vec3 => {
  const y = rng.range(-1, 1);
  const a = rng.range(0, Math.PI * 2);
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(a) * r, y, Math.sin(a) * r];
};

/** Floats per vertex and per quad in the storage buffers. */
export const VERTEX_FLOATS = 12;
export const QUAD_FLOATS = 8;

export class QuadList {
  readonly vertices: number[] = [];
  readonly quads: number[] = [];

  get count(): number {
    return this.quads.length / QUAD_FLOATS;
  }

  /**
   * The threshold says how awake the plant must be before this quad unfolds. Corners go around the
   * quad, starting at the lower left.
   */
  quad(
    corners: readonly Vec3[],
    normals: readonly Vec3[],
    uvs: readonly (readonly [number, number])[],
    occlusion: number,
    bends: readonly number[],
    meta: {
      pivot: Vec3;
      layer: number;
      kind: number;
      threshold: number;
      flutter: number;
      random: number;
    },
    ball = 0,
    sleeping = 0,
  ): void {
    for (let i = 0; i < 4; i++) {
      this.vertices.push(
        ...corners[i]!,
        occlusion,
        ...normals[i]!,
        bends[i]!,
        uvs[i]![0],
        uvs[i]![1],
        ball,
        sleeping,
      );
    }
    const { pivot, layer, kind, threshold, flutter, random } = meta;
    this.quads.push(...pivot, layer, kind, threshold, flutter, random);
  }
}

/** Fills a list up to whole clusters with quads that have no size. */
function fill(list: QuadList, quads: number): void {
  if (list.count > quads) throw new Error(`${list.count} quads instead of ${quads}`);
  for (let i = list.count; i < quads; i++) {
    for (let k = 0; k < 4 * VERTEX_FLOATS; k++) list.vertices.push(0);
    for (let k = 0; k < QUAD_FLOATS; k++) list.quads.push(0);
  }
}

interface Card {
  pivot: Vec3;
  /** Direction in which the twig grows. */
  up: Vec3;
  /** Direction in which the card looks. */
  face: Vec3;
  /** Normal of the foliage mass, which is what the light sees. */
  soft: Vec3;
  width: number;
  height: number;
  layer: number;
  kind: number;
  occlusion: number;
  threshold: number;
  flutter: number;
  random: number;
  /** Bends the card away from its face, as a share of the height. */
  curl?: number;
  bend?: number;
  /** Turns to the camera, for round flower heads. */
  ball?: boolean;
  /** Part of a strand. It keeps its size, otherwise gaps open between the parts. */
  chained?: boolean;
  /** Layer with leaves that a flowering twig shows until it opens. */
  sleeping?: number;
  /** Part of the texture from the base to the tip. */
  span?: readonly [base: number, tip: number];
}

/** Wind reaches the crown more than the trunk. */
type Bend = (p: Vec3) => number;

function emitCard(list: QuadList, card: Card, bend: Bend, grow = 1): void {
  const up = unit(card.up);
  const side = unit(cross(up, card.face));
  const face = cross(side, up);
  const w = (card.width / 2) * grow;
  const h = card.height * grow;
  const curl = (card.curl ?? 0.16) * h;
  // The larger cards of lower levels keep the centre of the small ones.
  const base = add(card.pivot, up, -(h - card.height) * 0.5);
  // Two opposite corners bend back, so that the card is never a flat sheet.
  const corners: Vec3[] = [
    add(add(base, side, -w), face, -curl * 0.55),
    add(base, side, w),
    add(add(add(base, side, w), up, h), face, -curl),
    add(add(base, side, -w), up, h),
  ];
  const middle = add(base, up, h * 0.5);
  const normals = corners.map((c) => unit(add(card.soft, unit(sub(c, middle)), 0.24)));
  const [v0, v1] = card.span ?? [1, 0];
  list.quad(
    corners,
    normals,
    [
      [0, v0],
      [1, v0],
      [1, v1],
      [0, v1],
    ],
    card.occlusion,
    corners.map((c) => card.bend ?? bend(c)),
    card.ball ? { ...card, pivot: middle } : card,
    card.ball ? h / 2 : 0,
    card.chained ? -1 : card.sleeping === undefined ? 0 : card.sleeping + 1,
  );
}

interface TubePoint {
  p: Vec3;
  r: number;
}

function emitTube(
  list: QuadList,
  path: readonly TubePoint[],
  sides: number,
  layer: number,
  bend: Bend,
  options: { occlusion?: number; threshold?: number; ridges?: number; repeat?: number } = {},
): void {
  const { occlusion = 0.85, threshold = -1, ridges = 0, repeat = 1 } = options;
  const rings: { p: Vec3; n: Vec3 }[][] = [];
  let reference: Vec3 = [1, 0, 0.13];
  let travelled = 0;
  const along: number[] = [];
  for (let i = 0; i < path.length; i++) {
    const previous = path[Math.max(0, i - 1)]!.p;
    const next = path[Math.min(path.length - 1, i + 1)]!.p;
    const direction = unit(sub(next, previous));
    const a = unit(sub(reference, direction.map((d) => d * dot(reference, direction)) as Vec3));
    const b = cross(direction, a);
    reference = a;
    if (i > 0) travelled += Math.hypot(...sub(path[i]!.p, path[i - 1]!.p));
    along.push(travelled);
    const { p, r } = path[i]!;
    const ring: { p: Vec3; n: Vec3 }[] = [];
    for (let s = 0; s <= sides; s++) {
      const angle = (s / sides) * Math.PI * 2;
      const n = add(
        [a[0] * Math.cos(angle), a[1] * Math.cos(angle), a[2] * Math.cos(angle)],
        b,
        Math.sin(angle),
      );
      // Buttresses at the foot of the trunk.
      const foot = ridges * Math.max(0, 1 - i / 2.4);
      const radius = r * (1 + foot * Math.max(0, Math.cos(angle * 5 + 0.7)));
      ring.push({ p: add(p, n, radius), n });
    }
    rings.push(ring);
  }
  const around = Math.max(1, Math.round(path[0]!.r * 5)) * repeat;
  for (let i = 0; i < path.length - 1; i++) {
    for (let s = 0; s < sides; s++) {
      const a = rings[i]![s]!;
      const b = rings[i]![s + 1]!;
      const c = rings[i + 1]![s + 1]!;
      const d = rings[i + 1]![s]!;
      const v0 = along[i]! / 1.3;
      const v1 = along[i + 1]! / 1.3;
      const u0 = (s / sides) * around;
      const u1 = ((s + 1) / sides) * around;
      // Seen from outside, b lies to the left of a.
      list.quad(
        [b.p, a.p, d.p, c.p],
        [b.n, a.n, d.n, c.n],
        [
          [u1, v0],
          [u0, v0],
          [u0, v1],
          [u1, v1],
        ],
        occlusion,
        [bend(b.p), bend(a.p), bend(d.p), bend(c.p)],
        { pivot: path[i]!.p, layer, kind: WOOD, threshold, flutter: 0, random: 0.5 },
      );
    }
  }
}

/** A smooth path through control points, with noise so that no branch is a straight pipe. */
function bough(
  rng: Random,
  from: Vec3,
  to: Vec3,
  r0: number,
  r1: number,
  steps: number,
  options: { lift?: number; wiggle?: number } = {},
): TubePoint[] {
  const { lift = 0.25, wiggle = 0.06 } = options;
  const length = Math.hypot(...sub(to, from));
  const middle = add(mixVec(from, to, 0.5), [0, -lift * length, 0]);
  const path: TubePoint[] = [];
  const phase = [rng.range(0, 7), rng.range(0, 7)] as const;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = mixVec(mixVec(from, middle, t), mixVec(middle, to, t), t);
    const w = wiggle * length * Math.sin(t * Math.PI) ** 2;
    path.push({
      p: [p[0] + Math.sin(t * 4 + phase[0]) * w, p[1], p[2] + Math.sin(t * 3.4 + phase[1]) * w],
      r: lerp(r0, r1, t ** 0.8),
    });
  }
  return path;
}

interface Lobe {
  c: Vec3;
  r: Vec3;
}

export interface PlantShape {
  near: QuadList;
  middle: QuadList;
  shadow: QuadList;
  /** Shapes that follow each other in each list, all with the same number of clusters. */
  variants: number;
}

const shape = (): PlantShape => ({
  near: new QuadList(),
  middle: new QuadList(),
  shadow: new QuadList(),
  variants: 1,
});

/** How deep a point lies inside the foliage: 0 at the outside, towards 1 in the middle. */
function depthIn(lobes: readonly Lobe[], p: Vec3, own: number): number {
  let depth = 0;
  for (const [i, { c, r }] of lobes.entries()) {
    const d = Math.hypot((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]);
    depth = Math.max(depth, i === own ? (1 - d) * 0.75 : 1 - d);
  }
  return clamp(depth, 0, 1);
}

interface CrownOptions {
  cards: number;
  size: [number, number];
  layers: readonly { layer: LayerName; share: number; kind: number; sleeping?: LayerName }[];
  /** 0 lets twigs grow in all directions, 1 only up. */
  rise?: number;
  /** Share of cards inside of the lobes. */
  inner?: number;
  /** How much cards look away from the crown instead of to a random side. */
  outward?: number;
  flutter?: number;
  aspect?: number;
  curl?: number;
  /** Share of twigs that grow out of the outline. */
  stray?: number;
}

/** Spreads leaf cards over the lobes of a crown. */
function crownCards(rng: Random, lobes: readonly Lobe[], options: CrownOptions): Card[] {
  const { cards, size, layers, rise = 0.35, inner = 0.16, outward = 0.75 } = options;
  const { flutter = 1, aspect = 1, curl = 0.16 } = options;
  const areas = lobes.map(({ r }) => r[0] * r[2] + (r[0] + r[2]) * r[1]);
  const total = areas.reduce((sum, area) => sum + area, 0);
  const low = Math.min(...lobes.map(({ c, r }) => c[1] - r[1]));
  const high = Math.max(...lobes.map(({ c, r }) => c[1] + r[1]));
  const centre = lobes
    .reduce<Vec3>((sum, { c }) => add(sum, c), [0, 0, 0])
    .map((v) => v / lobes.length) as Vec3;
  const result: Card[] = [];
  let attempts = 0;
  while (result.length < cards && attempts++ < cards * 6) {
    let pick = rng.next() * total;
    let own = 0;
    while (own < lobes.length - 1 && pick > areas[own]!) pick -= areas[own++]!;
    const { c, r } = lobes[own]!;
    const direction = randomUnit(rng);
    const inside = rng.chance(inner);
    // Some twigs reach out of the mass, which breaks the round outline.
    const stray = !inside && rng.chance(options.stray ?? 0.16);
    const shell = inside
      ? rng.range(0.3, 0.7)
      : stray
        ? rng.range(1.05, 1.42)
        : rng.range(0.62, 1.06);
    const p: Vec3 = [
      c[0] + direction[0] * r[0] * shell,
      c[1] + direction[1] * r[1] * shell,
      c[2] + direction[2] * r[2] * shell,
    ];
    const depth = depthIn(lobes, p, own);
    // Leaves need light. Few grow deep inside or at the underside.
    if (!inside && depth > 0.42 && rng.chance(0.85)) continue;
    if (direction[1] < -0.35 && rng.chance(0.55)) continue;
    const out = unit([direction[0] / r[0], direction[1] / r[1], direction[2] / r[2]]);
    const away = unit(sub(p, [centre[0], lerp(centre[1], low, 0.5), centre[2]]));
    const jitter = randomUnit(rng);
    const up = unit(add(add(mixVec(out, [0, 1, 0], rise), jitter, 0.55), away, 0.2));
    const face = unit(
      add(out.map((v) => v * outward) as Vec3, randomUnit(rng), 1 - outward + 0.25),
    );
    const s = rng.range(size[0], size[1]);
    const height = (p[1] - low) / (high - low || 1);
    let choice = rng.next();
    let k = 0;
    while (k < layers.length - 1 && choice > layers[k]!.share) choice -= layers[k++]!.share;
    const { layer, kind, sleeping } = layers[k]!;
    const w = s * aspect;
    result.push({
      pivot: add(p, up, -s * 0.5),
      up,
      face,
      soft: unit(add(add(out, away, 0.7), [0, 1, 0], 0.18)),
      width: w,
      height: s,
      layer: layerId(layer),
      kind,
      occlusion: clamp(1 - depth * 1.35, 0.16, 1) * lerp(0.62, 1, smoothstep(0, 0.55, height)),
      threshold: kind === FLOWER ? rng.range(0.62, 0.9) : rng.range(-0.75, 0.6),
      ...(sleeping && { sleeping: layerId(sleeping) }),
      flutter: flutter * rng.range(0.6, 1.2),
      random: rng.next(),
      curl,
    });
  }
  return result;
}

/** Writes the same cards in three densities. Fewer cards are larger, so that the mass stays. */
function emitLevels(
  target: PlantShape,
  cards: readonly Card[],
  bend: Bend,
  middle: number,
  shadow: number,
): void {
  for (const card of cards) emitCard(target.near, card, bend);
  const pick = (count: number, list: QuadList, factor: number): void => {
    const step = cards.length / Math.min(count, cards.length);
    const grow = Math.min(3.4, Math.sqrt(step) * factor);
    for (let i = 0; i < Math.min(count, cards.length); i++) {
      emitCard(list, cards[Math.floor(i * step)]!, bend, grow);
    }
  };
  pick(middle, target.middle, 0.8);
  pick(shadow, target.shadow, 0.72);
}

const treeBend =
  (height: number, power = 1.6): Bend =>
  (p) =>
    clamp(p[1] / height, 0, 1.2) ** power;

interface TreeSpec {
  seed: number;
  height: number;
  trunk: { radius: number; top: number; lean: number; stems?: number; bark: LayerName };
  lobes: (rng: Random) => Lobe[];
  crown: CrownOptions;
  middle: number;
  shadow: number;
  twigs?: number;
  wiggle?: number;
  sides?: number;
}

function tree(spec: TreeSpec): PlantShape {
  const rng = new Random(spec.seed);
  const target = shape();
  const bend = treeBend(spec.height);
  const lobes = spec.lobes(rng);
  const { radius, top, lean, stems = 1, bark } = spec.trunk;
  const layer = layerId(bark);
  const { twigs = 5, wiggle = 0.06, sides = 9 } = spec;
  for (let s = 0; s < stems; s++) {
    const turn = (s / stems) * Math.PI * 2 + rng.range(0, 1);
    const spread = stems > 1 ? radius * 0.75 : 0;
    const foot: Vec3 = [Math.cos(turn) * spread, -0.55, Math.sin(turn) * spread];
    const fork: Vec3 = [
      Math.cos(turn) * (spread + lean),
      top * rng.range(0.92, 1.08),
      Math.sin(turn) * (spread + lean),
    ];
    const r = radius / Math.sqrt(stems);
    const path = bough(rng, foot, fork, r, r * 0.62, 7, { lift: 0, wiggle: wiggle * 0.6 });
    path[0]!.r *= 1.75;
    path[1]!.r *= 1.18;
    // Above the fork the trunk runs out between the limbs instead of ending in a flat cut.
    const crownTip: TubePoint[] = [0.15, 0.3, 0.42].map((up, i) => ({
      p: add(fork, [Math.cos(turn) * 0.12 * up, up * radius * 3.2, Math.sin(turn) * 0.12 * up]),
      r: r * [0.42, 0.22, 0.03][i]!,
    }));
    emitTube(target.near, [...path, ...crownTip], sides, layer, bend, {
      ridges: 0.22,
      occlusion: 0.9,
    });
    const coarse = [path[0]!, path[2]!, path[4]!, path[7]!];
    emitTube(target.middle, coarse, 5, layer, bend, { occlusion: 0.9 });
    emitTube(target.shadow, [path[0]!, path[7]!], 3, layer, bend);
    /** Points from which more limbs can grow. */
    const forks: TubePoint[] = [];
    for (const [i, lobe] of lobes.entries()) {
      if (i % stems !== s) continue;
      const to = add(lobe.c, [0, -lobe.r[1] * 0.25, 0]);
      const main = i < stems * 5;
      let start = path[rng.int(i < stems * 2 ? 7 : 5, 7)]!;
      if (!main) {
        // Smaller limbs branch off from the closest one that is not above them.
        const way = (point: TubePoint): number =>
          Math.hypot(...sub(to, point.p)) + Math.max(0, point.p[1] - to[1] + 0.2) * 3;
        start = forks.reduce((best, other) => (way(other) < way(best) ? other : best));
      }
      const thick = Math.min(start.r * 0.78, r * 0.6) * (lobes.length > 16 ? 0.8 : 1);
      const limb = bough(rng, start.p, to, thick, r * 0.05, 6, { lift: 0.13, wiggle });
      forks.push(...limb.slice(main ? 2 : 3, 6));
      emitTube(target.near, limb, 5, layer, bend, { occlusion: 0.62 });
      emitTube(target.middle, [limb[0]!, limb[3]!, limb[6]!], 3, layer, bend, { occlusion: 0.6 });
      for (let k = 0; k < twigs; k++) {
        const d = unit(add(randomUnit(rng), [0, 0.5, 0]));
        // Some twigs reach out of the leaves.
        const reach = k === 0 ? 1.3 : 0.88;
        const end: Vec3 = [
          lobe.c[0] + d[0] * lobe.r[0] * reach,
          lobe.c[1] + d[1] * lobe.r[1] * reach,
          lobe.c[2] + d[2] * lobe.r[2] * reach,
        ];
        const from = limb[rng.int(3, 6)]!;
        const twig = bough(rng, from.p, end, Math.max(0.018, from.r * 0.6), 0.004, 3, {
          lift: 0.1,
          wiggle: wiggle * 1.4,
        });
        emitTube(target.near, twig, 3, layer, bend, { occlusion: 0.55 });
      }
    }
  }
  emitLevels(target, crownCards(rng, lobes, spec.crown), bend, spec.middle, spec.shadow);
  return target;
}

/** Lobes around a dome: a wide ring below, a narrower one above and a crown on top. */
function dome(
  rng: Random,
  base: number,
  top: number,
  radius: number,
  rings: readonly { count: number; at: number; reach: number; size: number }[],
  flat = 0.75,
): Lobe[] {
  const lobes: Lobe[] = [];
  for (const { count, at, reach, size } of rings) {
    const start = rng.range(0, 7);
    for (let i = 0; i < count; i++) {
      const angle = start + ((i + rng.range(-0.22, 0.22)) / count) * Math.PI * 2;
      const distance = radius * reach * rng.range(0.82, 1.08);
      const s = radius * size * rng.range(0.82, 1.16);
      lobes.push({
        c: [
          Math.cos(angle) * distance,
          lerp(base, top, at) + rng.range(-0.05, 0.07) * (top - base),
          Math.sin(angle) * distance,
        ],
        r: [s, s * flat * rng.range(0.9, 1.12), s * rng.range(0.9, 1.1)],
      });
    }
  }
  return lobes;
}

/** Lobes along a spiral over a dome, at all heights, so that the crown has no storeys. */
function cloud(
  rng: Random,
  count: number,
  base: number,
  top: number,
  radius: number,
  size: [low: number, high: number],
  flat = 0.85,
): Lobe[] {
  const start = rng.range(0, 7);
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const angle = start + i * 2.39996 + rng.range(-0.3, 0.3);
    const s = radius * lerp(size[0], size[1], t) * rng.range(0.72, 1.34);
    const y =
      lerp(base + s * flat, top - s * flat, t ** 0.9) + rng.range(-0.07, 0.07) * (top - base);
    // Wide below the middle and closing towards the top.
    const profile = Math.sqrt(Math.max(0, 1 - (Math.max(0, t - 0.18) / 0.86) ** 2));
    const distance = Math.max(0, radius * profile - s * 0.85) * rng.range(0.66, 1.1);
    return {
      c: [Math.cos(angle) * distance, y, Math.sin(angle) * distance],
      r: [s, s * flat * rng.range(0.88, 1.12), s * rng.range(0.9, 1.1)],
    };
  });
}

function willow(): PlantShape {
  const rng = new Random(616);
  const height = 9.6;
  const base = tree({
    seed: 615,
    height,
    trunk: { radius: 0.46, top: 3.4, lean: 0.5, bark: 'barkRough' },
    lobes: (random) =>
      dome(
        random,
        5.4,
        9.6,
        4.6,
        [
          { count: 6, at: 0.3, reach: 0.6, size: 0.36 },
          { count: 3, at: 0.72, reach: 0.24, size: 0.38 },
        ],
        0.62,
      ),
    crown: {
      cards: 520,
      size: [0.8, 1.25],
      layers: [{ layer: 'willow', share: 1, kind: LEAF }],
      rise: -0.2,
      flutter: 1.4,
      stray: 0,
    },
    middle: 90,
    shadow: 40,
  });
  const bend = treeBend(height, 1.3);
  const curtain: Card[][] = [];
  for (let i = 0; i < 440; i++) {
    const angle = i * 2.39996 + rng.range(-0.2, 0.2);
    const reach = Math.sqrt(rng.range(0.2, 1));
    // Gaps in the outer curtain, through which the trunk and the water show.
    if (reach > 0.7 && Math.sin(angle * 9 + 1.3) * Math.sin(angle * 5 + 0.4) > 0.42) continue;
    const distance = 4.75 * reach;
    const start = 8.6 - 3 * reach ** 2.4 + rng.range(-0.4, 0.5);
    const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
    const length = rng.range(0.9, 1.18);
    const pieces = Math.max(2, Math.floor((start - rng.range(0.4, 3.6)) / length));
    const strand: Card[] = [];
    let p: Vec3 = [out[0] * distance * 0.94, start, out[2] * distance * 0.94];
    const width = rng.range(0.17, 0.4);
    const face = unit(add(out, randomUnit(rng), 0.7));
    // The pieces of a strand move and grow as one, otherwise gaps open between them.
    const own = rng.next();
    const threshold = rng.range(-0.6, 0.3);
    for (let k = 0; k < pieces; k++) {
      const flare = Math.max(0, 0.4 - k * 0.18);
      const down = unit([out[0] * flare, -1, out[2] * flare]);
      const next = add(p, down, length);
      strand.push({
        // The card grows upwards from its lower end, so its pivot is above.
        pivot: next,
        up: sub(p, next),
        face,
        soft: unit(add(out, [0, 0.35, 0])),
        width,
        height: length * 1.16,
        layer: layerId(k === pieces - 1 ? 'willowTip' : 'willow'),
        chained: true,
        kind: LEAF,
        occlusion: lerp(0.5, 1, reach) * lerp(1, 0.86, k / pieces),
        threshold: threshold + k * 0.03,
        flutter: 0.5,
        random: own,
        curl: 0.02,
        bend: 0.35 + 0.16 * k,
      });
      p = next;
    }
    curtain.push(strand);
  }
  for (const [i, strand] of curtain.entries()) {
    for (const card of strand) {
      emitCard(base.near, card, bend);
      if (i % 5 === 0) emitCard(base.middle, { ...card, width: card.width * 2.5 }, bend);
      if (i % 14 === 0) emitCard(base.shadow, { ...card, width: card.width * 4 }, bend);
    }
  }
  return base;
}

function cypress(): PlantShape {
  const rng = new Random(303);
  const target = shape();
  const height = 12.5;
  const bend: Bend = (p) => clamp(p[1] / height, 0, 1) ** 2 * 0.6;
  const trunk = bough(rng, [0, -0.4, 0], [0, 10.5, 0], 0.24, 0.05, 5, { lift: 0, wiggle: 0.004 });
  emitTube(target.near, trunk, 7, layerId('barkFibre'), bend, { ridges: 0.2 });
  emitTube(target.middle, [trunk[0]!, trunk[5]!], 4, layerId('barkFibre'), bend);
  const profile = (t: number): number =>
    1.18 * Math.min(1, (t + 0.05) * 5.5) ** 0.7 * (1 - t ** 2.3) ** 0.85 + 0.05;
  const cards: Card[] = [];
  const count = 2700;
  for (let i = 0; i < count; i++) {
    const t = (i + rng.next()) / count;
    const y = 0.5 + t ** 0.94 * 11.6;
    const angle = i * 2.39996;
    // Vertical folds, as if several slim columns grew into one.
    const fold = 0.88 + 0.13 * Math.sin(angle * 3 + y * 0.35) + 0.07 * Math.sin(angle * 7 - y);
    const inner = rng.chance(0.14) ? rng.range(0.45, 0.8) : rng.range(0.86, 1.03);
    const r = profile(t) * fold * inner;
    const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
    const s = rng.range(0.36, 0.66) * (t > 0.9 ? 0.75 : 1);
    const up = unit(add([out[0] * 0.3, 1, out[2] * 0.3], randomUnit(rng), 0.3));
    cards.push({
      pivot: [out[0] * r, y - s * 0.45, out[2] * r],
      up,
      face: unit(add(out, randomUnit(rng), 0.75)),
      soft: unit([out[0], 0.22, out[2]]),
      width: s * 0.86,
      height: s * 1.15,
      layer: layerId('cypress'),
      kind: LEAF,
      occlusion: clamp((fold - 0.68) * 2.6, 0.32, 1) * (inner < 0.85 ? 0.45 : 1),
      threshold: rng.range(-1, 0.4),
      flutter: 0.35,
      random: rng.next(),
      curl: 0.06,
    });
  }
  emitLevels(target, cards, bend, 640, 130);
  return target;
}

interface ShrubSpec {
  seed: number;
  height: number;
  lobes: (rng: Random) => Lobe[];
  crown: CrownOptions;
  flowers?: { cards: number; size: [number, number]; layer: LayerName };
  stems?: number;
  middle: number;
  shadow: number;
}

function shrub(spec: ShrubSpec): PlantShape {
  const rng = new Random(spec.seed);
  const target = shape();
  const bend = treeBend(spec.height * 1.5, 1.4);
  const lobes = spec.lobes(rng);
  for (let i = 0; i < (spec.stems ?? 7); i++) {
    const lobe = lobes[i % lobes.length]!;
    const angle = rng.range(0, 7);
    const path = bough(
      rng,
      [Math.cos(angle) * 0.08, -0.15, Math.sin(angle) * 0.08],
      add(lobe.c, randomUnit(rng), lobe.r[0] * 0.4),
      0.03,
      0.012,
      3,
      { lift: 0.1 },
    );
    emitTube(target.near, path, 4, layerId('barkRough'), bend, { occlusion: 0.5 });
  }
  const cards = crownCards(rng, lobes, spec.crown);
  if (spec.flowers) {
    const { cards: count, size, layer } = spec.flowers;
    for (const card of crownCards(rng, lobes, {
      ...spec.crown,
      cards: count,
      size,
      inner: 0,
      outward: 0.95,
      layers: [{ layer, share: 1, kind: FLOWER }],
    })) {
      // Flower heads look out of the bush towards the light.
      const face = unit(add(card.soft, [0, 0.35, 0]));
      const centre = add(card.pivot, card.up, card.height * 0.5);
      const up = unit(cross(face, unit(cross([0.1, 1, 0.05], face))));
      cards.push({
        ...card,
        face,
        up,
        pivot: add(add(centre, face, 0.07), up, -card.height * 0.5),
        occlusion: Math.max(0.75, card.occlusion),
        curl: 0.3,
        ball: true,
      });
    }
    // Mix the order, so that every level of detail gets its share of flowers.
    for (let i = cards.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [cards[i], cards[j]] = [cards[j]!, cards[i]!];
    }
  }
  emitLevels(target, cards, bend, spec.middle, spec.shadow);
  return target;
}

/** Upright cards that cross each other, for grasses, reeds, corn and flowers. */
function tuft(options: {
  seed: number;
  layer: LayerName;
  cards: number;
  radius: number;
  size: [number, number];
  aspect: number;
  lean: number;
  middle: number;
  square?: boolean;
  flutter?: number;
}): PlantShape {
  const { seed, layer, cards, radius, size, aspect, lean, middle, square = false } = options;
  const rng = new Random(seed);
  const target = shape();
  const list: Card[] = [];
  for (let i = 0; i < cards; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const r = radius * Math.sqrt((i + 0.5) / cards);
    const p: Vec3 = square
      ? [rng.range(-radius, radius), -0.08, rng.range(-radius, radius)]
      : [Math.cos(i * 2.39996) * r, -0.1, Math.sin(i * 2.39996) * r];
    const height = rng.range(...size) * (square ? 1 : 1 - 0.3 * (r / radius));
    const out: Vec3 = square ? [0, 0, 0] : [p[0] / radius, 0, p[2] / radius];
    list.push({
      pivot: p,
      up: unit([out[0] * lean + rng.range(-0.08, 0.08), 1, out[2] * lean + rng.range(-0.08, 0.08)]),
      face: [Math.cos(angle), 0.1, Math.sin(angle)],
      soft: unit([out[0] * 0.5, 1, out[2] * 0.5]),
      width: height * aspect,
      height,
      layer: layerId(layer),
      kind: LEAF,
      occlusion: rng.range(0.78, 1),
      threshold: rng.range(-0.7, 0.55),
      flutter: options.flutter ?? 0.8,
      random: rng.next(),
      curl: 0.14,
    });
  }
  const bend: Bend = (p) => clamp(p[1] / size[1], 0, 1) ** 1.4 * 0.75;
  emitLevels(target, list, bend, middle, 0);
  return target;
}

/** Puts several shapes of one species into one. Every plant shows one of them. */
function assortment(shapes: readonly PlantShape[]): PlantShape {
  const target = shape();
  target.variants = shapes.length;
  for (const level of ['near', 'middle', 'shadow'] as const) {
    const most = Math.max(...shapes.map((one) => one[level].count));
    const size = Math.ceil(most / QUADS_PER_CLUSTER) * QUADS_PER_CLUSTER;
    for (const [i, one] of shapes.entries()) {
      for (const value of one[level].vertices) target[level].vertices.push(value);
      for (const value of one[level].quads) target[level].quads.push(value);
      fill(target[level], (i + 1) * size);
    }
  }
  return target;
}

function wallVine(options: {
  seed: number;
  layer: LayerName;
  cards: number;
  height: number;
  size: [number, number];
  flower?: boolean;
  bulge: number;
  middle: number;
  shadow: number;
}): PlantShape {
  const { seed, layer, cards, height, size, bulge, middle, shadow, flower = false } = options;
  const rng = new Random(seed);
  const target = shape();
  const still: Bend = () => 0.04;
  const paths: Vec3[][] = [];
  // A few stems leave the ground close to each other and fan out. Shoots branch off from them.
  const stems = 5;
  for (let i = 0; i < stems + 8; i++) {
    const shoot = i >= stems;
    const parent = shoot ? paths[i % stems]! : undefined;
    const fork = parent ? rng.int(2, 6) : 0;
    const [, y0, z0] = parent ? parent[fork]! : [0, -0.1, rng.range(-0.75, 0.75)];
    const steps = shoot ? 5 : 9;
    const top = shoot
      ? Math.min(height, y0 + height * rng.range(0.16, 0.4))
      : height * [1, 0.62, 0.86, 0.5, 0.94][(i + seed) % stems]!;
    let z = z0;
    let drift = shoot
      ? (rng.chance(0.5) ? 1 : -1) * rng.range(0.5, 1.1)
      : (i / (stems - 1) - 0.5) * rng.range(0.5, 0.9);
    const points: TubePoint[] = [];
    for (let k = 0; k <= steps; k++) {
      points.push({
        p: [0.05, lerp(y0, top, k / steps), z],
        r: (shoot ? 0.018 : 0.034) * (1 - k / (steps + 3)),
      });
      drift += rng.range(-0.16, 0.16);
      z = clamp(z + drift * ((top - y0) / steps), -1.85, 1.85);
    }
    paths.push(points.map(({ p }) => p));
    emitTube(target.near, points, shoot ? 2 : 3, layerId('barkFibre'), still, { occlusion: 0.6 });
  }
  const list: Card[] = [];
  for (let i = 0; i < cards; i++) {
    // Leaves follow the stems, so the outline stays ragged and the wall shows in between.
    const path = rng.chance(0.62) ? paths[rng.int(0, stems - 1)]! : rng.pick(paths);
    const f = rng.next() ** 0.8 * (path.length - 1.01);
    const j = Math.floor(f);
    const on = mixVec(path[j]!, path[j + 1]!, f - j);
    const thin = 1 - 0.55 * (on[1] / height);
    const p: Vec3 = [
      0.05 + bulge * rng.next() * thin,
      clamp(on[1] + rng.range(-0.22, 0.22), 0.1, height),
      clamp(on[2] + rng.range(-1, 1) * rng.next() * 0.62 * thin, -2, 2),
    ];
    // Young leaves at the ends of the shoots are small.
    const s = rng.range(...size) * (1.08 - 0.5 * (f / (path.length - 1)));
    const depth = (p[0] - 0.05) / bulge;
    const up = unit([0.35, rng.range(0.2, 1), rng.range(-0.7, 0.7)]);
    list.push({
      pivot: add(p, up, -s / 2),
      up,
      face: unit([1, rng.range(-0.1, 0.5), rng.range(-0.5, 0.5)]),
      soft: unit([1, 0.4 + rng.range(-0.2, 0.2), rng.range(-0.35, 0.35)]),
      width: s,
      height: s,
      layer: layerId(layer),
      kind: flower ? FLOWER : LEAF,
      occlusion: lerp(0.5, 1, clamp(depth + 0.15, 0, 1)),
      // The vine climbs when its place wakes up.
      threshold: flower
        ? 0.6 + 0.26 * (p[1] / height) + rng.range(-0.03, 0.05)
        : -0.3 + 0.95 * (p[1] / height) + rng.range(-0.12, 0.12),
      ...(flower && { sleeping: layerId('laurel') }),
      flutter: 0.75,
      random: rng.next(),
      curl: 0.2,
    });
  }
  emitLevels(target, list, still, middle, shadow);
  return target;
}

/** Strands that hang together: place along the edge, width and length in metres. */
type Lock = readonly [z: number, width: number, length: number];

/**
 * Silhouettes of the hanging plants, each about 2 m wide. Long tails, short fringes and bare edge
 * take turns, so that neighbours never add up to a straight hem.
 */
const TRAILING: readonly (readonly Lock[])[] = [
  [
    [-0.66, 0.5, 2.45],
    [-0.1, 0.24, 0.8],
    [0.72, 0.3, 1.25],
  ],
  [
    [-0.7, 0.34, 0.7],
    [0.3, 0.62, 1.7],
  ],
  [
    [-0.84, 0.2, 1.1],
    [-0.32, 0.2, 2.6],
    [0.2, 0.42, 0.55],
    [0.86, 0.18, 1.9],
  ],
  [
    [-0.36, 0.7, 1.15],
    [0.64, 0.26, 2.2],
  ],
  [
    [-0.74, 0.26, 0.45],
    [-0.12, 0.3, 0.9],
    [0.58, 0.4, 0.6],
  ],
];

function trailing(): PlantShape {
  const target = shape();
  target.variants = TRAILING.length;
  const bend: Bend = (p) => clamp(-p[1] / 2.6, 0, 1) * 0.3;
  for (const [variant, locks] of TRAILING.entries()) {
    const rng = new Random(717 + variant * 31);
    const near: Card[] = [];
    const middle: Card[] = [];
    const area = locks.reduce((sum, [, width, length]) => sum + width * (length + 0.5), 0);
    const strands = locks.flatMap((lock) => {
      const count = Math.max(3, Math.round((25 * lock[1] * (lock[2] + 0.5)) / area));
      return Array.from({ length: count }, (_, i) => ({ lock, u: ((i + 0.5) / count) * 2 - 1 }));
    });
    for (const [i, { lock, u }] of strands.entries()) {
      // Every second strand hangs further back, in the shade of the others.
      const back = i % 2 === 1;
      const [z0, width, reach] = lock;
      const taper = 1 - 0.5 * Math.abs(u) ** 1.4;
      const long = Math.max(0.28, reach * taper * rng.range(0.42, 1.08) * (back ? 0.8 : 1));
      const pieces = Math.max(1, Math.round(long / 0.62));
      const step = long / pieces;
      const wide = rng.range(0.15, 0.3) * (back ? 1.15 : 1);
      const own = rng.next();
      const threshold = rng.range(-0.5, -0.1);
      const face = unit([1, 0, rng.range(-0.55, 0.55)]);
      const occlusion = back ? rng.range(0.34, 0.52) : rng.range(0.78, 1);
      const drift = rng.range(-0.07, 0.07) - u * 0.02;
      let p: Vec3 = [
        back ? rng.range(0, 0.07) : rng.range(0.12, 0.26),
        rng.range(-0.06, 0.04),
        z0 + (u * width) / 2 + rng.range(-0.04, 0.04),
      ];
      const start = p;
      for (let k = 0; k < pieces; k++) {
        const next: Vec3 = [
          p[0] + (k === 0 ? 0.1 : 0.012),
          p[1] - step,
          p[2] + drift + rng.range(-0.05, 0.05),
        ];
        const tip = k === pieces - 1;
        const height = step * 1.14;
        near.push({
          pivot: next,
          up: sub(p, next),
          face,
          soft: unit([1, 0.5, face[2] * 0.7 + u * 0.35]),
          width: wide * (1 - 0.1 * k),
          height,
          chained: true,
          layer: layerId(tip ? 'trailingTip' : 'trailing'),
          kind: LEAF,
          occlusion: occlusion * lerp(0.82, 1, Math.min(1, k / 2)),
          threshold: threshold + k * 0.13,
          flutter: 0.5,
          random: own,
          curl: 0.03,
          // Short pieces show a part of the texture, so that leaves keep their size.
          span: [1, 1 - clamp(height / 0.7, 0.45, 1)],
        });
        p = next;
      }
      const parts = long > 1.3 ? 2 : 1;
      for (let k = 0; k < parts; k++) {
        const from = mixVec(start, p, k / parts);
        const to = mixVec(start, p, (k + 1) / parts);
        const [card] = near.slice(-1);
        middle.push({
          ...card!,
          pivot: to,
          up: sub(from, to),
          width: wide * 1.2,
          height: (long / parts) * 1.06,
          occlusion,
          layer: layerId(k === parts - 1 ? 'trailingTip' : 'trailing'),
          span: [1, 1 - clamp(long / parts / 0.7, 0.45, 1)],
        });
      }
    }
    // Foliage on the edge from which the strands hang, with gaps between the locks.
    const span = locks.reduce((sum, [, width]) => sum + width + 0.12, 0);
    for (const [z0, width] of locks) {
      const count = Math.round((44 * (width + 0.12)) / span);
      for (let i = 0; i < count; i++) {
        const s = rng.range(0.2, 0.4);
        const up = unit([rng.range(-0.1, 0.9), 0.8, rng.range(-0.7, 0.7)]);
        const card: Card = {
          pivot: [
            rng.range(-0.1, 0.18),
            rng.range(-0.16, 0.04),
            z0 + (((i + rng.next()) / count) * 2 - 1) * 0.56 * (width + 0.1),
          ],
          up,
          face: unit([1, 0.8, rng.range(-0.8, 0.8)]),
          soft: unit([0.7, 1, 0]),
          width: s,
          height: s,
          layer: layerId('laurel'),
          kind: LEAF,
          occlusion: rng.range(0.6, 1),
          threshold: rng.range(-0.8, 0.3),
          flutter: 0.7,
          random: rng.next(),
        };
        near.push(card);
        if (i % 2 === 0) middle.push(card);
      }
    }
    for (const card of near) emitCard(target.near, card, bend);
    for (const card of middle) {
      emitCard(target.middle, card, bend, card.layer === layerId('laurel') ? 1.45 : 1);
    }
    fill(target.near, (variant + 1) * 2 * QUADS_PER_CLUSTER);
    fill(target.middle, (variant + 1) * QUADS_PER_CLUSTER);
  }
  return target;
}

function lily(): PlantShape {
  const rng = new Random(818);
  const target = shape();
  const list: Card[] = [];
  const pads: [number, number, number][] = [];
  for (let i = 0; i < 90 && pads.length < 15; i++) {
    const r = rng.range(0.17, 0.36);
    const a = rng.range(0, 7);
    const d = 1.45 * Math.sqrt(rng.next());
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (pads.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < (pr + r) * 0.92)) continue;
    pads.push([x, z, r]);
    const turn = rng.range(0, 7);
    const up: Vec3 = [Math.cos(turn), rng.range(-0.02, 0.03), Math.sin(turn)];
    list.push({
      pivot: [x - up[0] * r, 0.035 + rng.range(0, 0.02), z - up[2] * r],
      up,
      face: [rng.range(-0.06, 0.06), 1, rng.range(-0.06, 0.06)],
      soft: [0, 1, 0],
      width: r * 2,
      height: r * 2,
      layer: layerId('lilyPad'),
      kind: LEAF,
      occlusion: 1,
      threshold: rng.range(-0.7, 0.5),
      flutter: 0.1,
      random: rng.next(),
      curl: -0.03,
      bend: 0.05,
    });
    if (pads.length % 3 !== 0) continue;
    for (let k = 0; k < 3; k++) {
      const angle = (k / 3) * Math.PI + turn;
      list.push({
        pivot: [x + r * 0.5, 0.03, z],
        up: [0, 1, 0],
        face: [Math.cos(angle), 0.2, Math.sin(angle)],
        soft: [0, 1, 0],
        width: 0.27,
        height: 0.22,
        layer: layerId('lilyFlower'),
        kind: FLOWER,
        occlusion: 1,
        threshold: rng.range(0.62, 0.85),
        flutter: 0.1,
        random: rng.next(),
        curl: 0,
        bend: 0.05,
      });
    }
  }
  emitLevels(target, list, () => 0.05, list.length, 0);
  return target;
}

function fern(): PlantShape {
  const rng = new Random(919);
  const target = shape();
  const list: Card[] = [];
  const count = 34;
  const pieces = 3;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996 + rng.range(-0.2, 0.2);
    const age = i / count;
    const length = rng.range(0.75, 1.12) * lerp(1.05, 0.75, age);
    const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
    const threshold = rng.range(-0.9, 0.5);
    const random = rng.next();
    const occlusion = rng.range(0.75, 1);
    let p: Vec3 = [out[0] * 0.04, -0.02, out[2] * 0.04];
    // Each frond is a chain of cards that rises and then arches over to its tip.
    for (let k = 0; k < pieces; k++) {
      const climb = lerp(1.5, 3.4, age) - k * lerp(1.15, 1.35, age);
      const up = unit([out[0], climb, out[2]]);
      const face = unit([-out[0] * climb, 1, -out[2] * climb]);
      const size = length / pieces;
      list.push({
        pivot: p,
        up,
        face,
        soft: unit([out[0] * 0.5, 1, out[2] * 0.5]),
        width: length * 0.44,
        height: size,
        layer: layerId('fern'),
        kind: LEAF,
        occlusion: occlusion * lerp(0.6, 1, k / (pieces - 1)),
        threshold: threshold + k * 0.06,
        flutter: 0.5 + k * 0.4,
        random,
        curl: 0,
        span: [1 - k / pieces, 1 - (k + 1) / pieces],
      });
      p = add(p, up, size);
    }
  }
  const bend: Bend = (p) => clamp(Math.hypot(p[0], p[2]), 0, 1) * 0.3;
  for (const card of list) emitCard(target.near, card, bend);
  for (const card of list.slice(0, 45))
    emitCard(target.middle, { ...card, width: card.width * 1.3 }, bend);
  for (const card of list.slice(0, 27))
    emitCard(target.shadow, { ...card, width: card.width * 1.5 }, bend);
  return target;
}

function lettuce(): PlantShape {
  const rng = new Random(121);
  const target = shape();
  const list: Card[] = [];
  for (let head = 0; head < 7; head++) {
    const z = -1.35 + (2.7 * head) / 6 + rng.range(-0.04, 0.04);
    const size = rng.range(0.85, 1.15);
    const random = rng.next();
    for (let i = 0; i < 13; i++) {
      const angle = i * 2.39996 + head;
      const rise = lerp(0.35, 2.4, i / 13);
      const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
      const s = lerp(0.25, 0.15, i / 13) * size;
      list.push({
        pivot: [out[0] * 0.015, 0, z + out[2] * 0.015],
        up: unit([out[0], rise, out[2]]),
        face: unit(add([0, 1, 0], out, -0.8)),
        soft: unit([out[0] * 0.6, 1, out[2] * 0.6]),
        width: s * 1.05,
        height: s,
        layer: layerId('lettuce'),
        kind: LEAF,
        occlusion: lerp(1, 0.7, i / 13),
        threshold: rng.range(-0.5, 0.5),
        flutter: 0.15,
        random,
        curl: -0.22,
        bend: 0.05,
      });
    }
  }
  emitLevels(target, list, () => 0.05, 28, 0);
  return target;
}

function bean(): PlantShape {
  const rng = new Random(131);
  const target = shape();
  const list: Card[] = [];
  const bend: Bend = (p) => clamp(p[1] / 2, 0, 1) * 0.06;
  for (let i = 0; i < 5; i++) {
    const z = -1.2 + (2.4 * i) / 4;
    const pole = bough(rng, [0, -0.2, z], [rng.range(-0.05, 0.05), 1.95, z], 0.017, 0.012, 2, {
      lift: 0,
      wiggle: 0.004,
    });
    emitTube(target.near, pole, 4, layerId('barkFibre'), bend);
    for (let k = 0; k < 44; k++) {
      const y = 0.1 + (1.78 * k) / 44;
      const angle = k * 2.39996 + i;
      const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
      const s = rng.range(0.24, 0.4) * (1 - 0.2 * (y / 1.9));
      const up = unit([out[0], rng.range(-0.2, 1.3), out[2]]);
      list.push({
        pivot: [out[0] * 0.04, y - 0.1, z + out[2] * 0.04],
        up,
        face: unit(add(add(out, [0, 0.5, 0]), randomUnit(rng), 0.6)),
        soft: unit([out[0], 0.6, out[2]]),
        width: s,
        height: s,
        layer: layerId('bean'),
        kind: LEAF,
        occlusion: rng.range(0.7, 1),
        threshold: -0.3 + 0.8 * (y / 1.9) + rng.range(-0.1, 0.1),
        flutter: 0.6,
        random: rng.next(),
        curl: 0.2,
      });
    }
  }
  emitLevels(target, list, bend, 60, 16);
  return target;
}

export function buildShapes(): Record<PlantKind, PlantShape> {
  const leaf = (layer: LayerName) => [{ layer, share: 1, kind: LEAF }];
  return {
    plane: tree({
      seed: 101,
      height: 14.5,
      trunk: { radius: 0.36, top: 4.6, lean: 0.35, bark: 'barkMottled' },
      lobes: (rng) => cloud(rng, 33, 4, 14.3, 5.5, [0.225, 0.19], 0.74),
      crown: {
        cards: 1950,
        size: [0.62, 1.05],
        layers: leaf('plane'),
        flutter: 1.1,
        stray: 0.2,
      },
      middle: 720,
      shadow: 150,
      twigs: 3,
    }),
    olive: tree({
      seed: 202,
      height: 5.4,
      trunk: { radius: 0.34, top: 1.5, lean: 0.42, stems: 2, bark: 'barkRough' },
      lobes: (rng) => cloud(rng, 22, 1.6, 5.3, 2.9, [0.25, 0.23], 0.8),
      crown: {
        cards: 1450,
        size: [0.42, 0.76],
        layers: leaf('olive'),
        rise: 0.45,
        flutter: 1,
        stray: 0.3,
      },
      middle: 520,
      shadow: 120,
      twigs: 3,
      wiggle: 0.13,
    }),
    cypress: cypress(),
    cherry: tree({
      seed: 404,
      height: 6.4,
      trunk: { radius: 0.2, top: 1.7, lean: 0.12, bark: 'barkBanded' },
      lobes: (rng) => cloud(rng, 24, 2, 6.35, 3.75, [0.23, 0.2], 0.7),
      crown: {
        cards: 1600,
        size: [0.44, 0.78],
        layers: [
          { layer: 'blossom', share: 0.82, kind: FLOWER, sleeping: 'cherryLeaf' },
          { layer: 'cherryLeaf', share: 0.18, kind: LEAF },
        ],
        rise: 0.2,
        inner: 0.1,
      },
      middle: 540,
      shadow: 120,
      twigs: 3,
      wiggle: 0.09,
    }),
    jacaranda: tree({
      seed: 505,
      height: 9.6,
      trunk: { radius: 0.27, top: 2.7, lean: 0.35, bark: 'barkRough' },
      lobes: (rng) =>
        dome(
          rng,
          5.3,
          9.4,
          4.8,
          [
            { count: 11, at: 0.2, reach: 0.76, size: 0.215 },
            { count: 8, at: 0.55, reach: 0.52, size: 0.22 },
            { count: 5, at: 0.85, reach: 0.24, size: 0.22 },
          ],
          0.6,
        ),
      crown: {
        cards: 1650,
        size: [0.54, 0.95],
        layers: [
          { layer: 'jacaranda', share: 0.72, kind: FLOWER, sleeping: 'jacarandaLeaf' },
          { layer: 'jacarandaLeaf', share: 0.28, kind: LEAF },
        ],
        rise: 0.4,
      },
      middle: 560,
      shadow: 130,
      twigs: 3,
      wiggle: 0.08,
    }),
    willow: willow(),
    pine: tree({
      seed: 707,
      height: 13.5,
      trunk: { radius: 0.32, top: 8.4, lean: 0.5, bark: 'barkRough' },
      lobes: (rng) =>
        dome(
          rng,
          10.6,
          13,
          4.9,
          [
            { count: 12, at: 0.15, reach: 0.74, size: 0.22 },
            { count: 8, at: 0.5, reach: 0.44, size: 0.235 },
            { count: 3, at: 0.85, reach: 0.14, size: 0.24 },
          ],
          0.46,
        ),
      crown: {
        cards: 1900,
        size: [0.44, 0.74],
        layers: leaf('pine'),
        rise: 0.75,
        inner: 0.08,
        flutter: 0.5,
      },
      middle: 660,
      shadow: 130,
      twigs: 3,
      wiggle: 0.05,
    }),
    citrus: tree({
      seed: 808,
      height: 3.9,
      trunk: { radius: 0.11, top: 1.15, lean: 0.05, bark: 'barkBanded' },
      lobes: (rng) =>
        dome(
          rng,
          1.6,
          3.8,
          1.75,
          [
            { count: 7, at: 0.2, reach: 0.58, size: 0.36 },
            { count: 5, at: 0.55, reach: 0.44, size: 0.36 },
            { count: 3, at: 0.88, reach: 0.2, size: 0.34 },
          ],
          0.86,
        ),
      crown: {
        cards: 950,
        size: [0.34, 0.56],
        layers: [
          { layer: 'laurel', share: 0.62, kind: LEAF },
          { layer: 'citrus', share: 0.38, kind: LEAF },
        ],
      },
      middle: 320,
      shadow: 90,
      twigs: 3,
    }),
    laurel: shrub({
      seed: 909,
      height: 1.7,
      lobes: (rng) => [
        ...dome(
          rng,
          0.25,
          1.65,
          0.95,
          [
            { count: 5, at: 0.25, reach: 0.5, size: 0.5 },
            { count: 2, at: 0.62, reach: 0.22, size: 0.55 },
          ],
          0.9,
        ),
      ],
      crown: { cards: 560, size: [0.3, 0.48], layers: leaf('laurel'), flutter: 0.6 },
      middle: 120,
      shadow: 40,
    }),
    hydrangea: shrub({
      seed: 111,
      height: 1.35,
      lobes: (rng) =>
        dome(
          rng,
          0.25,
          1.2,
          0.9,
          [
            { count: 5, at: 0.3, reach: 0.48, size: 0.5 },
            { count: 2, at: 0.62, reach: 0.18, size: 0.55 },
          ],
          0.85,
        ),
      crown: { cards: 330, size: [0.28, 0.42], layers: leaf('laurel'), flutter: 0.5 },
      flowers: { cards: 74, size: [0.24, 0.36], layer: 'hydrangea' },
      middle: 120,
      shadow: 36,
    }),
    oleander: shrub({
      seed: 222,
      height: 2.6,
      lobes: (rng) =>
        dome(
          rng,
          0.5,
          2.5,
          1.2,
          [
            { count: 5, at: 0.3, reach: 0.5, size: 0.46 },
            { count: 3, at: 0.72, reach: 0.3, size: 0.45 },
          ],
          0.95,
        ),
      crown: { cards: 420, size: [0.42, 0.66], layers: leaf('oleander'), rise: 0.7, flutter: 0.9 },
      flowers: { cards: 90, size: [0.34, 0.5], layer: 'oleander' },
      middle: 120,
      shadow: 40,
      stems: 9,
    }),
    lavender: tuft({
      seed: 333,
      layer: 'lavender',
      cards: 64,
      radius: 0.36,
      size: [0.56, 0.86],
      aspect: 0.4,
      lean: 0.72,
      middle: 26,
    }),
    fern: fern(),
    broom: tuft({
      seed: 444,
      layer: 'broom',
      cards: 46,
      radius: 0.5,
      size: [1.15, 1.7],
      aspect: 0.8,
      lean: 0.62,
      middle: 12,
    }),
    ivy: assortment(
      [555, 556, 559].map((seed) =>
        wallVine({
          seed,
          layer: 'ivy',
          cards: 560,
          height: 6,
          size: [0.34, 0.66],
          bulge: 0.3,
          middle: 190,
          shadow: 40,
        }),
      ),
    ),
    bougainvillea: assortment(
      [666, 667].map((seed) =>
        wallVine({
          seed,
          layer: 'bougainvillea',
          cards: 520,
          height: 5,
          size: [0.38, 0.7],
          flower: true,
          bulge: 0.42,
          middle: 190,
          shadow: 40,
        }),
      ),
    ),
    trailing: trailing(),
    reed: tuft({
      seed: 777,
      layer: 'reed',
      cards: 22,
      radius: 0.75,
      size: [1.6, 2.4],
      aspect: 0.6,
      lean: 0.12,
      middle: 8,
      flutter: 1,
    }),
    lily: lily(),
    lettuce: lettuce(),
    bean: bean(),
    wheat: tuft({
      seed: 888,
      layer: 'wheat',
      cards: 40,
      radius: 1.35,
      size: [0.85, 1.08],
      aspect: 1.15,
      lean: 0,
      middle: 14,
      square: true,
      flutter: 0.9,
    }),
    daisy: tuft({
      seed: 999,
      layer: 'daisy',
      cards: 15,
      radius: 0.85,
      size: [0.42, 0.66],
      aspect: 1.2,
      lean: 0.1,
      middle: 6,
    }),
    poppy: tuft({
      seed: 1010,
      layer: 'poppy',
      cards: 15,
      radius: 0.85,
      size: [0.46, 0.74],
      aspect: 1.1,
      lean: 0.1,
      middle: 6,
    }),
  };
}
