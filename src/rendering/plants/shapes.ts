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
   * quad, starting at the lower left. On wood, `sleeping` is the moss, from 0 to 0.5.
   */
  quad(
    corners: readonly Vec3[],
    normals: readonly Vec3[],
    uvs: readonly (readonly [number, number])[],
    occlusion: number | readonly number[],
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
    sleeping: number | readonly number[] = 0,
  ): void {
    for (let i = 0; i < 4; i++) {
      this.vertices.push(
        ...corners[i]!,
        typeof occlusion === 'number' ? occlusion : occlusion[i]!,
        ...normals[i]!,
        bends[i]!,
        uvs[i]![0],
        uvs[i]![1],
        ball,
        typeof sleeping === 'number' ? sleeping : sleeping[i]!,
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
  /** Light at the foot of the card as a share of that at its tip. Gives the foliage depth. */
  foot?: number;
}

const fractionOf = (value: number): number => value - Math.floor(value);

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
  // Half of the cards are mirrored, so that a single picture gives two.
  const left = !card.chained && fractionOf(card.random * 5.3) < 0.5 ? 1 : 0;
  const foot = card.occlusion * (card.foot ?? (card.chained || card.ball ? 1 : 0.62));
  const tip = Math.min(1, card.occlusion * (card.chained || card.ball ? 1 : 1.12));
  list.quad(
    corners,
    normals,
    [
      [left, v0],
      [1 - left, v0],
      [1 - left, v1],
      [left, v1],
    ],
    [foot, foot, tip, tip],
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

interface TubeOptions {
  /** Light on the wood, the same everywhere or falling from the first to the last ring. */
  occlusion?: number | readonly [first: number, last: number];
  threshold?: number;
  /** Factor for the radius at an angle around the axis and a point of the path. */
  relief?: (angle: number, point: number) => number;
  /** Moss at a point of the surface, from 0 to 1. */
  moss?: (p: Vec3, n: Vec3) => number;
  /** Lets the bark go on from another tube. */
  bark?: Bark;
}

/** How often the bark repeats around a tube, and the length at which it begins. */
interface Bark {
  around: number;
  start: number;
}

/** Returns the length of the path at each of its points and the repeats around it. */
function emitTube(
  list: QuadList,
  path: readonly TubePoint[],
  sides: number,
  layer: number,
  bend: Bend,
  options: TubeOptions = {},
): { around: number; along: number[] } {
  const { occlusion = 0.85, threshold = -1, relief, moss, bark } = options;
  const rings: { p: Vec3; n: Vec3; moss: number }[][] = [];
  let reference: Vec3 = [1, 0, 0.13];
  let travelled = bark?.start ?? 0;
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
    const ring: { p: Vec3; n: Vec3; moss: number }[] = [];
    for (let s = 0; s <= sides; s++) {
      const angle = ((s % sides) / sides) * Math.PI * 2;
      const n = add(
        [a[0] * Math.cos(angle), a[1] * Math.cos(angle), a[2] * Math.cos(angle)],
        b,
        Math.sin(angle),
      );
      ring.push({ p: add(p, n, r * (relief?.(angle, i) ?? 1)), n, moss: 0 });
    }
    rings.push(ring);
  }
  // Roots and folds need the normals of the real surface.
  if (relief) {
    const flat = rings.map((ring, i) =>
      ring.map(({ n }, s): Vec3 => {
        const across = sub(ring[(s + 1) % sides]!.p, ring[(s + sides - 1) % sides]!.p);
        const up = sub(
          rings[Math.min(rings.length - 1, i + 1)]![s]!.p,
          rings[Math.max(0, i - 1)]![s]!.p,
        );
        const normal = unit(cross(across, up));
        return dot(normal, n) < 0 ? [-normal[0], -normal[1], -normal[2]] : normal;
      }),
    );
    for (const [i, ring] of rings.entries()) {
      for (const [s, vertex] of ring.entries()) vertex.n = flat[i]![s]!;
    }
  }
  if (moss) {
    for (const vertex of rings.flat()) vertex.moss = clamp(moss(vertex.p, vertex.n), 0, 1) * 0.5;
  }
  const light = (i: number): number =>
    typeof occlusion === 'number'
      ? occlusion
      : lerp(occlusion[0], occlusion[1], i / (path.length - 1));
  const around = bark?.around ?? Math.max(1, Math.round(path[Math.min(3, path.length - 1)]!.r * 5));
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
        [light(i), light(i), light(i + 1), light(i + 1)],
        [bend(b.p), bend(a.p), bend(d.p), bend(c.p)],
        { pivot: path[i]!.p, layer, kind: WOOD, threshold, flutter: 0, random: 0.5 },
        0,
        moss ? [b.moss, a.moss, d.moss, c.moss] : 0,
      );
    }
  }
  return { around, along };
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

interface FoliageOptions extends CrownOptions {
  /** Metres from the trunk within which leaves have to end. */
  reach?: number;
  /** Cards on each spray. */
  spray?: number;
  /** 1 lets the leaves lie flat like the storeys of a cherry, 0 turns them all outwards. */
  flat?: number;
}

interface Foliage {
  cards: Card[];
  /** Ends of some sprays of every lobe, where the visible twigs lead to. */
  tips: Vec3[][];
}

/**
 * Leaf cards that sit on sprays, as on real branches: each one starts inside of its lobe, leads to
 * the outside and carries leaves at its tip and at both sides. Between the sprays stay dark gaps.
 */
function foliage(rng: Random, lobes: readonly Lobe[], options: FoliageOptions): Foliage {
  const { cards: wanted, size, layers, rise = 0.35, spray = 5, flat = 0.4 } = options;
  const { flutter = 1, aspect = 1, curl = 0.16, stray = 0.16 } = options;
  const areas = lobes.map(({ r }) => r[0] * r[2] + (r[0] + r[2]) * r[1]);
  const total = areas.reduce((sum, area) => sum + area, 0);
  const low = Math.min(...lobes.map(({ c, r }) => c[1] - r[1]));
  const high = Math.max(...lobes.map(({ c, r }) => c[1] + r[1]));
  const centre = lobes
    .reduce<Vec3>((sum, { c }) => add(sum, c), [0, 0, 0])
    .map((v) => v / lobes.length) as Vec3;
  const heart: Vec3 = [centre[0], lerp(centre[1], low, 0.5), centre[2]];
  const cards: Card[] = [];
  const tips: Vec3[][] = [];
  for (const [own, { c, r }] of lobes.entries()) {
    const quota = Math.max(1, Math.round((wanted * areas[own]!) / total / spray));
    const ends: Vec3[] = [];
    const turn = rng.range(0, 7);
    for (let i = 0, made = 0; made < quota && i < quota * 5; i++) {
      // Even over the ball, and then around again with other angles.
      const y = 1 - (2 * ((i % quota) + rng.range(0.1, 0.9))) / quota;
      const a = turn + i * 2.39996 + rng.range(-0.35, 0.35);
      const level = Math.sqrt(1 - y * y);
      const d: Vec3 = [Math.cos(a) * level, y, Math.sin(a) * level];
      if (y < -0.35 && rng.chance(0.5)) continue;
      const shell = rng.chance(stray) ? rng.range(1.08, 1.36) : rng.range(0.82, 1.06);
      const end: Vec3 = [
        c[0] + d[0] * r[0] * shell,
        c[1] + d[1] * r[1] * shell,
        c[2] + d[2] * r[2] * shell,
      ];
      // Leaves need light. Few grow where another part of the crown shades them.
      if (depthIn(lobes, end, own) > 0.36 && rng.chance(0.85)) continue;
      made++;
      ends.push(end);
      const start: Vec3 = [
        c[0] + d[0] * r[0] * 0.2,
        c[1] + d[1] * r[1] * 0.2 - r[1] * 0.12,
        c[2] + d[2] * r[2] * 0.2,
      ];
      const way = unit(add(sub(end, start), [0, rise * r[1] * 0.8, 0]));
      const out = unit([d[0] / r[0], d[1] / r[1], d[2] / r[2]]);
      const away = unit(sub(end, heart));
      const plane = unit(
        add(add(out.map((v) => v * (1 - flat)) as Vec3, [0, 1, 0], flat), randomUnit(rng), 0.3),
      );
      const across = unit(cross(way, plane));
      const soft = unit(add(add(out, away, 0.7), [0, 1, 0], 0.2));
      const own2 = rng.next();
      for (let k = 0; k < spray; k++) {
        const side = k === 0 ? 0 : k % 2 ? 1 : -1;
        const f = k === 0 ? 0.92 : 0.86 - 0.44 * ((k - 1) / Math.max(1, spray - 2));
        const splay = side * rng.range(0.55, 1.05);
        const up = unit(
          add(
            add(way.map((v) => v * Math.cos(splay)) as Vec3, across, Math.sin(splay)),
            randomUnit(rng),
            0.22,
          ),
        );
        const s = rng.range(size[0], size[1]) * (k === 0 ? 1.05 : 0.96);
        const p = add(mixVec(start, end, f), up, -s * 0.36);
        const middle = add(p, up, s * 0.55);
        const depth = depthIn(lobes, middle, own);
        const height = (middle[1] - low) / (high - low || 1);
        let choice = rng.next();
        let which = 0;
        while (which < layers.length - 1 && choice > layers[which]!.share) {
          choice -= layers[which++]!.share;
        }
        const { layer, kind, sleeping } = layers[which]!;
        cards.push({
          pivot: p,
          up,
          face: unit(add(plane, randomUnit(rng), 0.42)),
          soft,
          width: s * aspect,
          height: s,
          layer: layerId(layer),
          kind,
          occlusion: clamp(1.04 - depth * 1.7, 0.2, 1) * lerp(0.66, 1, smoothstep(0, 0.5, height)),
          threshold: kind === FLOWER ? rng.range(0.62, 0.9) : rng.range(-0.75, 0.6),
          ...(sleeping && { sleeping: layerId(sleeping) }),
          flutter: flutter * rng.range(0.6, 1.2),
          // Leaves of a spray share most of their tint, so that it stands out from the next one.
          random: fractionOf(own2 + rng.range(0, 0.035)),
          curl,
        });
      }
    }
    tips.push(ends);
  }
  // Taking them out at the end keeps the rest of the plant as it is.
  const { reach = Infinity } = options;
  const inside = ({ pivot, up, height }: Card): boolean =>
    Math.hypot(pivot[0] + up[0] * height, pivot[2] + up[2] * height) < reach;
  return { cards: shuffled(rng, cards).filter(inside), tips };
}

/** Every level of detail takes cards from the front, so all parts of the plant must be there. */
function shuffled(rng: Random, cards: Card[]): Card[] {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
  return cards;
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
  trunk: {
    radius: number;
    /** Height at which the trunk parts into its main limbs. */
    top: number;
    lean: number;
    stems?: number;
    bark: LayerName;
    /** Depth of the folds along the trunk. */
    folds?: number;
    /** How far the roots spread, in radii of the trunk. */
    roots?: number;
    moss?: number;
  };
  lobes: (rng: Random) => Lobe[];
  crown: FoliageOptions;
  /** Limbs that leave the trunk. All others branch off from them. */
  limbs?: number;
  middle: number;
  shadow: number;
  twigs?: number;
  wiggle?: number;
}

/** A point of a limb with the direction in which it grows. */
interface LimbPoint extends TubePoint {
  d: Vec3;
}

/**
 * A limb that leaves its parent in the direction of the parent and turns to its target step by step.
 * It starts inside of the parent with a thick collar, so that the fork looks grown.
 */
function limb(
  rng: Random,
  from: LimbPoint,
  to: Vec3,
  radius: number,
  tip: number,
  steps: number,
  wiggle: number,
  /** How much wider a limb is where it leaves the wood that carries it. */
  swell = 0.42,
): LimbPoint[] {
  const length = Math.hypot(...sub(to, from.p));
  const straight = unit(sub(to, from.p));
  const c1 = add(from.p, unit(add(from.d, straight, 0.55)), length * 0.38);
  const c2 = add(to, unit(add(straight, [0, 1, 0], 0.35)), -length * 0.3);
  const phase = [rng.range(0, 7), rng.range(0, 7)] as const;
  const at = (t: number): Vec3 => {
    const a = mixVec(from.p, c1, t);
    const b = mixVec(c1, c2, t);
    const c = mixVec(c2, to, t);
    const p = mixVec(mixVec(a, b, t), mixVec(b, c, t), t);
    const w = wiggle * length * Math.sin(t * Math.PI) ** 2;
    return [
      p[0] + Math.sin(t * 7 + phase[0]) * w,
      p[1] + Math.sin(t * 5 + phase[1]) * w * 0.5,
      p[2] + Math.sin(t * 6 + phase[1]) * w,
    ];
  };
  return Array.from({ length: steps + 1 }, (_, i): LimbPoint => {
    const t = (i / steps) ** 1.25;
    const collar = 1 + swell * Math.max(0, 1 - (t * length) / (radius * 4.5 + 0.01));
    return {
      p: at(t),
      r: lerp(radius, tip, t ** 0.72) * collar,
      d: unit(sub(at(Math.min(1, t + 0.02)), at(Math.max(0, t - 0.02)))),
    };
  });
}

/** Moss sits on one side of the trunk near the ground and on top of the lower limbs. */
const mossOn =
  (amount: number, height: number) =>
  (p: Vec3, n: Vec3): number =>
    amount *
    (Math.max(0, 1 - p[1] / (height * 0.34)) * (0.35 + 0.65 * n[2]) +
      Math.max(0, n[1] - 0.25) * Math.max(0, 1.1 - p[1] / (height * 0.62)));

/** Heights of the rings of a trunk. Most of them are at the foot, where the roots begin. */
const RINGS = [-0.45, -0.05, 0.09, 0.24, 0.46, 0.8, 1.3] as const;

function tree(spec: TreeSpec): PlantShape {
  const rng = new Random(spec.seed);
  const target = shape();
  const bend = treeBend(spec.height);
  const lobes = spec.lobes(rng);
  const { radius, top, lean, stems = 1, bark, folds = 0.05, roots = 1, moss = 0.8 } = spec.trunk;
  const layer = layerId(bark);
  const { twigs = 5, wiggle = 0.06, limbs = 5 } = spec;
  const { cards, tips } = foliage(rng, lobes, spec.crown);
  const mossy = mossOn(moss, spec.height);
  /** Points from which more limbs can grow. */
  const forks: LimbPoint[] = [];
  const taken = new Set<number>();
  const grow = (
    from: LimbPoint,
    index: number,
    options: {
      radius: number;
      steps: number;
      sides: number;
      first: number;
      swell?: number;
      bark?: Bark;
    },
  ): void => {
    const lobe = lobes[index]!;
    taken.add(index);
    const to = add(lobe.c, [0, -lobe.r[1] * 0.2, 0]);
    const { steps, swell } = options;
    const path = limb(rng, from, to, options.radius, radius * 0.045, steps, wiggle, swell);
    forks.push(...path.slice(options.first, -1));
    emitTube(target.near, path, options.sides, layer, bend, {
      occlusion: [0.9, 0.58],
      moss: mossy,
      ...(options.bark && { bark: options.bark }),
    });
    const coarse = [path[0]!, path[Math.floor(options.steps * 0.45)]!, path.at(-1)!];
    emitTube(target.middle, coarse, 3, layer, bend, { occlusion: 0.62 });
    const ends = tips[index]!;
    for (let k = 0; k < Math.min(twigs, ends.length); k++) {
      const begin = path[rng.int(Math.ceil(options.steps * 0.55), options.steps)]!;
      const twig = limb(rng, begin, ends[k]!, Math.max(0.016, begin.r * 0.6), 0.005, 3, wiggle);
      emitTube(target.near, twig, 3, layer, bend, { occlusion: 0.55 });
    }
  };
  for (let s = 0; s < stems; s++) {
    const turn = (s / stems) * Math.PI * 2 + rng.range(0, 1);
    const spread = stems > 1 ? radius * 0.75 : 0;
    const out: Vec3 = [Math.cos(turn), 0, Math.sin(turn)];
    const high = top * rng.range(0.94, 1.06);
    const r = radius / Math.sqrt(stems);
    const sway = rng.range(0, 7);
    // The trunk swings a little on its way up instead of standing like a pole.
    const axis = (y: number): Vec3 => {
      const t = clamp(y / high, 0, 1);
      const swing = Math.sin(t * 4.2 + sway) * wiggle * high * 0.22 * t;
      const off = spread + lean * t ** 1.5;
      return [out[0] * off - out[2] * swing, y, out[2] * off + out[0] * swing];
    };
    const heights = RINGS.map((y) => y * Math.max(0.6, radius / 0.34)).filter((y) => y < high);
    for (let k = 1, left = heights.at(-1)!; k <= 4; k++) heights.push(lerp(left, high, k / 4));
    const trunk = heights.map((y): LimbPoint => {
      const t = clamp(y / high, 0, 1);
      return {
        p: axis(y),
        r: r * lerp(1, 0.66, t) * (1 + 0.32 * Math.exp((-3.2 * Math.max(0, y)) / (r * 3))),
        d: unit(sub(axis(y + 0.05), axis(y - 0.05))),
      };
    });
    const feet = Array.from({ length: 5 }, (_, k) => ({
      angle: ((k + rng.range(-0.28, 0.28)) / 5) * Math.PI * 2,
      size: rng.range(0.6, 1.15) * roots,
    }));
    const relief = (angle: number, i: number): number => {
      const y = Math.max(0, heights[i]!);
      const foot = Math.exp(-y / (r * 0.95));
      let grown = 1;
      for (const { angle: at, size } of feet) {
        const off = Math.abs(((angle - at + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        grown += size * foot * Math.max(0, 1 - off / 0.62) ** 1.3;
      }
      const fold = Math.sin(angle * 3 + y * 0.7 + sway) + 0.6 * Math.sin(angle * 5 - y * 1.1);
      return grown + folds * fold;
    };
    // A shoulder closes the trunk around the limb that goes on, or its rim would show.
    const end = trunk.at(-1)!;
    const closed = [...trunk];
    for (const [up, wide] of [
      [0.7, 0.86],
      [1.5, 0.4],
    ] as const) {
      closed.push({ ...end, p: add(end.p, end.d, end.r * up), r: end.r * wide });
      heights.push(high);
    }
    const { around, along } = emitTube(target.near, closed, 15, layer, bend, {
      relief,
      occlusion: 0.92,
      moss: mossy,
    });
    // Surface roots creep away from the trunk and dive into the ground.
    for (const { angle, size } of feet) {
      const dir: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
      const base = axis(0);
      const long = r * (1.3 + 1.3 * size);
      const side = rng.range(-0.8, 0.8);
      const root = [0, 0.3, 0.62, 1].map((k, i): TubePoint => {
        const at = add(base, dir, r * 0.7 + long * k);
        const curve = side * r * k ** 2;
        return {
          p: [at[0] - dir[2] * curve, r * [0.42, 0.06, -0.1, -0.42][i]!, at[2] + dir[0] * curve],
          r: r * size * [0.3, 0.3, 0.25, 0.2][i]!,
        };
      });
      emitTube(target.near, root, 5, layer, bend, { occlusion: 0.8, moss: mossy });
    }
    const coarse = [trunk[1]!, trunk[3]!, trunk[6]!, trunk.at(-1)!];
    emitTube(target.middle, coarse, 6, layer, bend, { occlusion: 0.9 });
    emitTube(target.shadow, [trunk[0]!, trunk.at(-1)!], 3, layer, bend);

    // The trunk goes on into the highest lobe, the other main limbs leave it below.
    const mine = lobes.map((_, i) => i).filter((i) => i % stems === s);
    const leader = mine.reduce((a, b) => (lobes[b]!.c[1] > lobes[a]!.c[1] ? b : a));
    const last = trunk.at(-1)!;
    grow({ ...trunk.at(-2)!, d: last.d }, leader, {
      radius: last.r * 0.94,
      steps: 7,
      sides: 8,
      first: 2,
      // It is the trunk itself. With a collar, it would stick out of it like a sleeve.
      swell: 0,
      bark: { around, start: along[trunk.length - 2]! },
    });
    const others = mine.filter((i) => i !== leader);
    const count = Math.min(others.length, Math.max(2, Math.round(limbs / stems)));
    for (let k = 0; k < count; k++) {
      const index = others[Math.floor(((k + 0.4) * others.length) / count)]!;
      const from = trunk[trunk.length - 1 - ((count - 1 - k) % 3)]!;
      const { c } = lobes[index]!;
      const toward = unit([c[0] - from.p[0], 0, c[2] - from.p[2]]);
      grow({ ...from, d: unit(add(from.d, toward, 0.9)) }, index, {
        radius: r * rng.range(0.4, 0.52),
        steps: 7,
        sides: 7,
        first: 2,
      });
    }
  }
  for (const [index, { c }] of lobes.entries()) {
    if (taken.has(index)) continue;
    // Smaller limbs branch off from the closest one that is not above them.
    const way = ({ p, r }: LimbPoint): number =>
      Math.hypot(...sub(c, p)) + Math.max(0, p[1] - c[1] + 0.3) * 2.5 + (r < radius * 0.09 ? 9 : 0);
    const from = forks.reduce((best, other) => (way(other) < way(best) ? other : best));
    grow(from, index, {
      radius: clamp(from.r * 0.68, radius * 0.08, radius * 0.4),
      steps: 5,
      sides: 5,
      first: 2,
    });
  }
  emitLevels(target, cards, bend, spec.middle, spec.shadow);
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
  /** Height of the widest part, from 0 to 1. */
  waist = 0.18,
): Lobe[] {
  const start = rng.range(0, 7);
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const angle = start + i * 2.39996 + rng.range(-0.3, 0.3);
    const s = radius * lerp(size[0], size[1], t) * rng.range(0.72, 1.34);
    const y =
      lerp(base + s * flat, top - s * flat, t ** 0.9) + rng.range(-0.07, 0.07) * (top - base);
    // Wide below the middle and closing towards the top.
    const above = Math.max(0, t - waist) / (1.04 - waist);
    const below = Math.max(0, waist - t) / (waist * 2.4);
    const profile = Math.sqrt(Math.max(0, 1 - above ** 2.3 - below ** 2));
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
      // Farther out only strands hang. In their gaps a leaf there would float in the air.
      reach: 4,
    },
    middle: 170,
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
      if (i % 4 === 0) emitCard(base.middle, { ...card, width: card.width * 2.7 }, bend);
      if (i % 14 === 0) emitCard(base.shadow, { ...card, width: card.width * 4 }, bend);
    }
  }
  return base;
}

/** Many slim plumes that lean on one trunk. Their tips stand away from it and break the outline. */
function cypress(): PlantShape {
  const rng = new Random(303);
  const target = shape();
  const height = 12.5;
  const bend: Bend = (p) => clamp(p[1] / height, 0, 1) ** 2 * 0.6;
  const trunk = bough(rng, [0, -0.4, 0], [0, 10.5, 0], 0.24, 0.05, 5, { lift: 0, wiggle: 0.004 });
  trunk[0]!.r *= 1.5;
  emitTube(target.near, trunk, 9, layerId('barkFibre'), bend, {
    relief: (angle, i) => 1 + (i < 2 ? 0.2 : 0.06) * Math.sin(angle * 4 + i),
  });
  emitTube(target.middle, [trunk[0]!, trunk[5]!], 4, layerId('barkFibre'), bend);
  const profile = (t: number): number =>
    1.24 * Math.min(1, (t + 0.06) * 4.6) ** 0.7 * (1 - t ** 1.9) ** 0.9 + 0.04;
  const count = 34;
  const lobes = Array.from({ length: count }, (_, i): Lobe => {
    const t = (i + rng.range(0.2, 0.8)) / count;
    const angle = i * 2.39996 + rng.range(-0.3, 0.3);
    const tall = lerp(1.75, 1.05, t) * rng.range(0.85, 1.2);
    const wide = lerp(0.52, 0.27, t) * rng.range(0.85, 1.15);
    const reach = Math.max(0, profile(t) - wide * 0.8);
    return {
      c: [Math.cos(angle) * reach, lerp(1.55, 11.5, t), Math.sin(angle) * reach],
      r: [wide, tall, wide],
    };
  });
  const { cards } = foliage(rng, lobes, {
    cards: 2350,
    size: [0.4, 0.68],
    layers: [{ layer: 'cypress', share: 1, kind: LEAF }],
    rise: 1.5,
    spray: 4,
    flat: 0,
    flutter: 0.35,
    aspect: 0.86,
    curl: 0.06,
    stray: 0.13,
  });
  emitLevels(target, cards, bend, 640, 130);
  return target;
}

interface ShrubSpec {
  seed: number;
  height: number;
  lobes: (rng: Random) => Lobe[];
  crown: FoliageOptions;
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
  const { cards, tips } = foliage(rng, lobes, spec.crown);
  const bark = layerId('barkRough');
  // Stems rise from one root, part inside of the bush and end in its twigs.
  const stems = spec.stems ?? 7;
  for (let i = 0; i < stems; i++) {
    const lobe = lobes[i % lobes.length]!;
    const angle = Math.atan2(lobe.c[2], lobe.c[0]) + rng.range(-0.4, 0.4);
    const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
    const thick = spec.height * rng.range(0.013, 0.02);
    const foot: LimbPoint = {
      p: [out[0] * 0.07, -0.12, out[2] * 0.07],
      r: thick,
      d: unit([out[0] * 0.5, 1, out[2] * 0.5]),
    };
    const path = limb(rng, foot, lobe.c, thick, thick * 0.5, 4, 0.05);
    emitTube(target.near, path, 5, bark, bend, { occlusion: 0.62 });
    if (i % 2 === 0) emitTube(target.middle, [path[0]!, path[2]!], 3, bark, bend);
    const ends = tips[i % lobes.length]!;
    for (let k = 0; k < 3 && k < ends.length; k++) {
      const twig = limb(rng, path[3]!, rng.pick(ends), thick * 0.45, 0.003, 2, 0.05);
      emitTube(target.near, twig, 3, bark, bend, { occlusion: 0.5 });
    }
  }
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
    // Every level of detail gets its share of flowers.
    shuffled(rng, cards);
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

/** A point of a leaf that is modelled as a strip: middle, half of the width and direction. */
interface LeafPoint {
  p: Vec3;
  half: number;
  /** Direction from the midrib to the right edge. */
  side: Vec3;
  /** Rise of both edges above the midrib, as a share of the half width. */
  fold: number;
}

/**
 * A long leaf as a strip that is folded along its midrib. All its parts grow from one root, so no
 * gap opens between them.
 */
function emitLeaf(
  list: QuadList,
  points: readonly LeafPoint[],
  options: {
    layer: number;
    occlusion: readonly [foot: number, tip: number];
    threshold: number;
    flutter: number;
    random: number;
    kind?: number;
    /** Both halves show the whole texture instead of one half each. */
    whole?: boolean;
  },
  bend: Bend,
): void {
  const { layer, occlusion, threshold, flutter, random, kind = LEAF, whole = false } = options;
  const steps = points.length - 1;
  const root = points[0]!.p;
  const rows = points.map(({ p, half, side, fold }, i) => {
    const ahead = unit(sub(points[Math.min(steps, i + 1)]!.p, points[Math.max(0, i - 1)]!.p));
    const up = unit(cross(side, ahead));
    const top: Vec3 = up[1] < 0 ? [-up[0], -up[1], -up[2]] : up;
    const lift = add([0, 0, 0], top, fold * half);
    return {
      p,
      left: add(add(p, side, -half), lift),
      right: add(add(p, side, half), lift),
      // The light sees a soft arch, with a hint of the fold.
      nl: unit(add(top, side, 0.42 * Math.sign(fold || 1))),
      nr: unit(add(top, side, -0.42 * Math.sign(fold || 1))),
      n: top,
      v: 1 - i / steps,
      light: lerp(occlusion[0], occlusion[1], Math.min(1, (i / steps) * 1.6)),
    };
  });
  const meta = { pivot: root, layer, kind, threshold, flutter, random };
  for (let i = 0; i < steps; i++) {
    const a = rows[i]!;
    const b = rows[i + 1]!;
    const light = [a.light, a.light, b.light, b.light];
    const middle = whole ? 1 : 0.5;
    list.quad(
      [a.left, a.p, b.p, b.left],
      [a.nl, a.n, b.n, b.nl],
      [
        [0, a.v],
        [middle, a.v],
        [middle, b.v],
        [0, b.v],
      ],
      light,
      [bend(a.left), bend(a.p), bend(b.p), bend(b.left)],
      meta,
      0,
      -1,
    );
    list.quad(
      [a.p, a.right, b.right, b.p],
      [a.n, a.nr, b.nr, b.n],
      [
        [middle, a.v],
        [1 - (whole ? 1 : 0), a.v],
        [1 - (whole ? 1 : 0), b.v],
        [middle, b.v],
      ],
      light,
      [bend(a.p), bend(a.right), bend(b.right), bend(b.p)],
      meta,
      0,
      -1,
    );
  }
}

/** Points of a leaf that rises from its root and arches over to its tip. */
function arch(options: {
  root: Vec3;
  angle: number;
  length: number;
  width: number;
  /** Angle to the ground at the root and at the tip. */
  rise: number;
  fall: number;
  steps: number;
  fold: number;
  /** Turns the way sideways, so that no leaf lies in a plane. */
  swerve?: number;
  profile?: (t: number) => number;
}): LeafPoint[] {
  const { root, angle, length, width, rise, fall, steps, fold, swerve = 0 } = options;
  const { profile = () => 1 } = options;
  const points: LeafPoint[] = [];
  let p = root;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pitch = lerp(rise, fall, t ** 0.85);
    const a = angle + swerve * t;
    const side: Vec3 = [-Math.sin(a), 0, Math.cos(a)];
    points.push({ p, half: (width / 2) * profile(t), side, fold });
    const flat = Math.cos(pitch);
    p = add(p, [Math.cos(a) * flat, Math.sin(pitch), Math.sin(a) * flat], length / steps);
  }
  return points;
}

/** A rosette of fronds: old ones lie low, young ones stand, and in the middle some still uncurl. */
function fern(): PlantShape {
  const rng = new Random(919);
  const target = shape();
  const bend: Bend = (p) => clamp(Math.hypot(p[0], p[2]), 0, 1) * 0.3;
  const count = 19;
  const layer = layerId('fern');
  for (let i = 0; i < count; i++) {
    const age = i / (count - 1);
    const angle = i * 2.39996 + rng.range(-0.25, 0.25);
    const length = rng.range(0.86, 1.14) * lerp(1.12, 0.72, age);
    const options = {
      root: [Math.cos(angle) * 0.05, -0.03, Math.sin(angle) * 0.05] as Vec3,
      angle,
      length,
      width: length * rng.range(0.42, 0.5),
      rise: lerp(0.72, 1.36, age) + rng.range(-0.08, 0.08),
      fall: lerp(-0.85, 0.1, age) + rng.range(-0.15, 0.15),
      fold: rng.range(0.16, 0.34),
      swerve: rng.range(-0.4, 0.4),
    };
    const look = {
      layer,
      occlusion: [0.3, lerp(0.78, 1, age)] as const,
      threshold: rng.range(-0.9, 0.5),
      flutter: 0.9,
      random: rng.next(),
    };
    emitLeaf(target.near, arch({ ...options, steps: 5 }), look, bend);
    if (i % 5 !== 4) {
      emitLeaf(
        target.middle,
        arch({ ...options, steps: 2, width: options.width * 1.25 }),
        look,
        bend,
      );
    }
    if (i % 3 === 0) {
      const wide = options.width * 1.7;
      emitLeaf(target.shadow, arch({ ...options, steps: 2, width: wide }), look, bend);
    }
  }
  return target;
}

interface Bloom {
  /** Middle of the flower and the direction in which it looks. */
  at: Vec3;
  look: Vec3;
  size: number;
  random: number;
  threshold: number;
}

/** Petals as single cards around the middle. `open` is the angle between the petals and the stem. */
function emitPetals(
  list: QuadList,
  { at, look, size, random, threshold }: Bloom,
  options: { layer: LayerName; petals: number; open: number; width: number },
  bend: Bend,
): void {
  const { layer, petals, open, width } = options;
  const right = unit(cross(look, [0.3, 0.1, 1]));
  const front = cross(right, look);
  for (let k = 0; k < petals; k++) {
    const angle = ((k + random) / petals) * Math.PI * 2;
    const out = add(right.map((v) => v * Math.cos(angle)) as Vec3, front, Math.sin(angle));
    // Petals of the second row stand a little higher.
    const tilt = open - (k % 2) * 0.16;
    const up = unit(add(out.map((v) => v * Math.sin(tilt)) as Vec3, look, Math.cos(tilt)));
    const face = unit(add(look.map((v) => v * Math.sin(tilt)) as Vec3, out, -Math.cos(tilt)));
    emitCard(
      list,
      {
        pivot: at,
        up,
        face,
        soft: unit(add(look, out, 0.4)),
        width: size * width,
        height: size,
        layer: layerId(layer),
        kind: FLOWER,
        occlusion: 1,
        threshold,
        flutter: 0.12,
        random,
        curl: -0.12,
        foot: 0.72,
        chained: true,
      },
      bend,
    );
  }
}

/**
 * Meadow flowers with real stems, leaves and heads. Each head looks up and a bit to its own side, so
 * that the player looks into the flowers while walking past.
 */
function meadowFlowers(options: {
  seed: number;
  tuft: LayerName;
  flowers: number;
  height: readonly [number, number];
  /** Radius of a flower. */
  size: readonly [number, number];
  head: 'star' | 'cup';
}): PlantShape {
  const { seed, tuft: tuftLayer, flowers, height, size, head } = options;
  const rng = new Random(seed);
  const target = shape();
  const radius = 0.86;
  const bend: Bend = (p) => clamp(p[1] / height[1], 0, 1) ** 1.4 * 0.75;
  const stemLayer = layerId('barkFibre');
  const heads: Card[] = [];
  for (let i = 0; i < flowers; i++) {
    const angle = i * 2.39996 + rng.range(-0.4, 0.4);
    const r = radius * Math.sqrt((i + 0.4) / flowers);
    const root: Vec3 = [Math.cos(angle) * r, -0.05, Math.sin(angle) * r];
    const tall = rng.range(...height) * (1 - 0.22 * (r / radius));
    const lean = rng.range(0.05, 0.2) * tall;
    const own = rng.range(0, 7);
    const at: Vec3 = [root[0] + Math.cos(own) * lean, tall, root[2] + Math.sin(own) * lean];
    const random = rng.next();
    const threshold = rng.range(0.62, 0.86);
    // Flat heads would vanish from a few metres away, so most of them look to the side as well.
    const tilt = rng.range(0.35, 1.25);
    const look = unit([Math.cos(own) * tilt, 1, Math.sin(own) * tilt]);
    const wide = rng.range(...size);
    // A stem is a thin strip that bends to its flower.
    const middle: Vec3 = [lerp(root[0], at[0], 0.32), tall * 0.55, lerp(root[2], at[2], 0.32)];
    const side: Vec3 = [-Math.sin(own), 0, Math.cos(own)];
    const stemPoints = [root, middle, at].map((p, k): LeafPoint => ({
      p,
      half: 0.0055 - k * 0.0012,
      side,
      fold: 0,
    }));
    for (let k = 0; k < 2; k++) {
      const a = stemPoints[k]!;
      const b = stemPoints[k + 1]!;
      const corners = [
        add(a.p, a.side, -a.half),
        add(a.p, a.side, a.half),
        add(b.p, b.side, b.half),
        add(b.p, b.side, -b.half),
      ];
      const n = unit([Math.cos(own), 0.6, Math.sin(own)]);
      target.near.quad(
        corners,
        [n, n, n, n],
        [
          [0, 0],
          [0.05, 0],
          [0.05, 0.3],
          [0, 0.3],
        ],
        [0.55 + k * 0.25, 0.55 + k * 0.25, 0.8 + k * 0.2, 0.8 + k * 0.2],
        corners.map(bend),
        { pivot: a.p, layer: stemLayer, kind: WOOD, threshold: -1, flutter: 0, random: 0.5 },
      );
    }
    const bloom: Bloom = { at, look, size: wide, random, threshold };
    if (head === 'cup') {
      emitPetals(target.near, bloom, { layer: 'petal', petals: 5, open: 0.95, width: 1.12 }, bend);
    }
    const front = unit(cross(look, unit(cross([0.1, 1, 0.05], look))));
    const flat = (layer: LayerName, across: number, lift: number): Card => ({
      pivot: add(add(at, look, lift), front, -across / 2),
      up: front,
      face: look,
      soft: look,
      width: across,
      height: across,
      layer: layerId(layer),
      kind: FLOWER,
      occlusion: 1,
      threshold,
      flutter: 0.12,
      random,
      curl: head === 'star' ? -0.1 : 0,
      foot: 1,
      chained: true,
    });
    if (head === 'star') {
      emitCard(target.near, flat('daisyHead', wide * 2, 0), bend);
      heads.push(flat('daisyHead', wide * 2.1, 0));
    } else {
      emitCard(target.near, flat('poppyHeart', wide * 0.8, wide * 0.24), bend);
      heads.push(flat('poppyHead', wide * 2.1, wide * 0.3));
    }
  }
  // Leaves and buds at the foot.
  const leaves = QUADS_PER_CLUSTER * 2 - target.near.count;
  for (let i = 0; i < leaves; i++) {
    const angle = i * 2.39996 + 1;
    const r = radius * Math.sqrt((i + 0.5) / leaves);
    const tall = rng.range(0.55, 0.95) * height[0];
    const turn = rng.range(0, 7);
    const card: Card = {
      pivot: [Math.cos(angle) * r, -0.05, Math.sin(angle) * r],
      up: unit([Math.cos(angle) * 0.25, 1, Math.sin(angle) * 0.25]),
      face: [Math.cos(turn), 0.1, Math.sin(turn)],
      soft: unit([Math.cos(angle) * 0.3, 1, Math.sin(angle) * 0.3]),
      width: tall * 1.15,
      height: tall,
      layer: layerId(tuftLayer),
      kind: LEAF,
      occlusion: rng.range(0.8, 1),
      threshold: rng.range(-0.7, 0.5),
      flutter: 0.8,
      random: rng.next(),
      curl: 0.14,
      foot: 0.5,
    };
    emitCard(target.near, card, bend);
    if (i % 3 === 0) emitCard(target.middle, card, bend, 1.5);
  }
  // From here on they turn to the camera, so that a meadow keeps its colour.
  for (const card of heads) emitCard(target.middle, { ...card, ball: true }, bend);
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

/** A stone with flat sides and worn edges, half sunk into the ground. */
function boulder(seed: number): PlantShape {
  const rng = new Random(seed);
  const target = shape();
  const cuts = Array.from({ length: 11 }, (_, i) => {
    const n = i === 0 ? unit([rng.range(-0.2, 0.2), 1, rng.range(-0.2, 0.2)]) : randomUnit(rng);
    return { n, d: i === 0 ? rng.range(0.6, 0.74) : rng.range(0.66, 0.92) };
  });
  // The planes that cut a stone out of a ball meet in edges, which this rounds off.
  const surface = (dir: Vec3): { p: Vec3; n: Vec3 } => {
    let sum = 0.9 ** -14;
    let n: Vec3 = [dir[0] * sum, dir[1] * sum, dir[2] * sum];
    for (const cut of cuts) {
      const facing = dot(dir, cut.n);
      if (facing < 0.05) continue;
      const weight = (cut.d / facing) ** -14;
      sum += weight;
      n = add(n, cut.n, weight);
    }
    const r = sum ** (-1 / 14);
    return { p: [dir[0] * r * 1.12, dir[1] * r * 1.05 + 0.16, dir[2] * r * 0.92], n: unit(n) };
  };
  const build = (list: QuadList, sides: number, rows: number): void => {
    const vertex = (s: number, row: number) => {
      const angle = ((s % sides) / sides) * Math.PI * 2;
      const pitch = lerp(-0.75, Math.PI / 2, row / rows);
      const { p, n } = surface([
        Math.cos(angle) * Math.cos(pitch),
        Math.sin(pitch),
        Math.sin(angle) * Math.cos(pitch),
      ]);
      return {
        p,
        n,
        uv: [(s / sides) * 3, row * 0.21] as const,
        light: clamp(0.45 + p[1] * 0.9, 0.35, 1),
        moss: clamp((n[1] - 0.62) * 0.9 + (0.16 - p[1]) * 0.35 + n[2] * 0.08, 0, 0.42),
      };
    };
    for (let row = 0; row < rows; row++) {
      for (let s = 0; s < sides; s++) {
        const four = [
          vertex(s + 1, row),
          vertex(s, row),
          vertex(s, row + 1),
          vertex(s + 1, row + 1),
        ];
        list.quad(
          four.map(({ p }) => p),
          four.map(({ n }) => n),
          four.map(({ uv }) => uv),
          four.map(({ light }) => light),
          [0, 0, 0, 0],
          {
            pivot: [0, 0, 0],
            layer: layerId('stone'),
            kind: WOOD,
            threshold: -1,
            flutter: 0,
            random: 0.5,
          },
          0,
          four.map(({ moss }) => moss),
        );
      }
    }
  };
  build(target.near, 10, 6);
  build(target.middle, 8, 4);
  build(target.shadow, 6, 3);
  return target;
}

export function buildShapes(): Record<PlantKind, PlantShape> {
  const leaf = (layer: LayerName) => [{ layer, share: 1, kind: LEAF }];
  return {
    plane: tree({
      seed: 101,
      height: 14.5,
      trunk: { radius: 0.36, top: 4.6, lean: 0.35, bark: 'barkMottled' },
      lobes: (rng) => cloud(rng, 34, 3.9, 14.4, 5.6, [0.215, 0.235], 0.74, 0.4),
      crown: {
        cards: 2050,
        size: [0.72, 1.16],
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
        rise: 0.12,
        flat: 0.5,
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
        cards: 1750,
        size: [0.6, 1.02],
        layers: [
          { layer: 'jacaranda', share: 0.84, kind: FLOWER, sleeping: 'jacarandaLeaf' },
          { layer: 'jacarandaLeaf', share: 0.16, kind: LEAF },
        ],
        rise: 0.4,
        flat: 0.25,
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
        size: [0.5, 0.84],
        layers: leaf('pine'),
        rise: 0.5,
        flat: 0.3,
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
      middle: 180,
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
      crown: { cards: 360, size: [0.32, 0.48], layers: leaf('cherryLeaf'), flutter: 0.5 },
      flowers: { cards: 74, size: [0.24, 0.36], layer: 'hydrangea' },
      middle: 180,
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
      flowers: { cards: 120, size: [0.36, 0.52], layer: 'oleander' },
      middle: 174,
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
      cards: 58,
      radius: 0.45,
      size: [1.05, 1.75],
      aspect: 0.62,
      lean: 0.7,
      middle: 16,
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
    daisy: meadowFlowers({
      seed: 999,
      tuft: 'daisy',
      flowers: 30,
      height: [0.34, 0.58],
      size: [0.042, 0.062],
      head: 'star',
    }),
    poppy: meadowFlowers({
      seed: 1010,
      tuft: 'poppy',
      flowers: 13,
      height: [0.38, 0.7],
      size: [0.058, 0.082],
      head: 'cup',
    }),
    plume: tuft({
      seed: 1212,
      layer: 'plume',
      cards: 24,
      radius: 0.42,
      size: [0.85, 1.35],
      aspect: 0.86,
      lean: 0.5,
      middle: 9,
      flutter: 1,
    }),
    boulder: assortment([1313, 1314, 1315].map(boulder)),
  };
}
