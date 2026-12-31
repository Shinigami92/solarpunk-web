import type { Quay } from '../architecture/quay.ts';
import type { Lot } from './buildings.ts';
import type { CityPlan } from './plan.ts';
import type { Water } from './streets.ts';
import { clamp, lerp, Random } from '../random.ts';
import { footprint } from '../street/kinds.ts';

/**
 * arch: a slender white shell with flowers along both sides
 * moon: a steep round stone bridge with a ring to walk through
 * arbour: a wooden bridge with a roof and climbing plants
 * pads: large leaves of glazed clay to hop over
 * hanging: a long footbridge between two masts, high above the river
 * isle: two gentle bridges that meet on an island
 */
export type CrossingKind = 'arch' | 'moon' | 'arbour' | 'pads' | 'hanging' | 'isle';

/** One leaf that floats above the water. Places are in the frame of the crossing. */
export interface Pad {
  x: number;
  y: number;
  z: number;
  r: number;
}

/**
 * A way over the water for people on foot, besides the bridges of the streets. In its own frame x
 * runs from one bank to the other, z along the water, and y is the height above the water.
 */
export interface Crossing {
  kind: CrossingKind;
  /** The place above the middle of the water. */
  x: number;
  z: number;
  /** Direction from the first bank to the second one. */
  angle: number;
  /** Where the walkway starts and ends, and how high it is there. */
  start: number;
  end: number;
  from: number;
  to: number;
  /** Distance from the middle to the walls of both quays. */
  face: number;
  /** Width of the walkway. */
  width: number;
  /** Height of the middle above a straight line between both ends. */
  rise: number;
  pads: Pad[];
  /** From 0 to 1. */
  seed: number;
}

interface Wish {
  kind: CrossingKind;
  water: string;
  /** Best place along the water, and how far it may move from there. */
  at: number;
  reach: number;
}

/** They fill the longest gaps between the bridges of the streets. */
const WISHES: readonly Wish[] = [
  { kind: 'arbour', water: 'canal-outer', at: 118, reach: 9 },
  { kind: 'pads', water: 'canal-outer', at: 592, reach: 14 },
  { kind: 'arch', water: 'canal-outer', at: 968, reach: 9 },
  { kind: 'moon', water: 'canal-cross', at: 288, reach: 14 },
  { kind: 'arch', water: 'canal-link', at: 80, reach: 12 },
  { kind: 'pads', water: 'canal-link', at: 164, reach: 14 },
  { kind: 'arbour', water: 'canal-link', at: 350, reach: 16 },
  { kind: 'hanging', water: 'river', at: 846, reach: 24 },
  { kind: 'isle', water: 'river', at: 1443, reach: 6 },
];

const WIDTH: Record<CrossingKind, number> = {
  arch: 2.3,
  moon: 2,
  arbour: 2.5,
  pads: 2.6,
  hanging: 2.4,
  isle: 2.4,
};

/** Steepest walkway for bicycles, as rise over run. */
export const GENTLE = 0.098;
/** Height of the first step where a walkway has to get over the grass of the bank. */
export const KERB = 0.12;

/** Whether the ends start with a step: at the river, where lawns lie along the streets. */
export const isRaised = (kind: CrossingKind): boolean => kind === 'hanging' || kind === 'isle';

/** Distance of the walls from the bank line, see `planQuays`. */
export const FACE = { canal: 0.5, river: 5.2 } as const;
/** How far the walkways reach over the paving on top of a canal wall. */
const ASHORE = 1.35;
/** Free space beyond both ends and beside them. */
const ROOM = 1.6;
const BESIDE = 0.55;

/** A place in the frame of a crossing in the coordinates of the city. */
export function toCity(
  { x, z, angle }: Pick<Crossing, 'x' | 'z' | 'angle'>,
  px: number,
  pz: number,
): [x: number, z: number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x + px * c - pz * s, z + px * s + pz * c];
}

/** The way back. */
export function toCrossing(
  { x, z, angle }: Pick<Crossing, 'x' | 'z' | 'angle'>,
  px: number,
  pz: number,
): [x: number, z: number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [(px - x) * c + (pz - z) * s, (pz - z) * c - (px - x) * s];
}

const distanceToBox = (dx: number, dz: number, angle: number, hx: number, hz: number): number => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return Math.hypot(
    Math.max(0, Math.abs(dx * c + dz * s) - hx),
    Math.max(0, Math.abs(dz * c - dx * s) - hz),
  );
};

type Ground = Pick<
  CityPlan,
  'waters' | 'quays' | 'lots' | 'lamps' | 'furniture' | 'height' | 'streetEdge'
>;

/** Finds free places on both banks. */
class Banks {
  private readonly plan: Ground;

  /** Only looks at what stands around a place. */
  constructor(plan: Ground, x: number, z: number, reach: number) {
    const near = <T extends { x: number; z: number }>(items: readonly T[]): T[] =>
      items.filter((item) => Math.abs(item.x - x) < reach && Math.abs(item.z - z) < reach);
    this.plan = {
      ...plan,
      quays: near(plan.quays),
      lots: near(plan.lots),
      lamps: near(plan.lamps),
      furniture: near(plan.furniture),
    };
  }

  /** Height of the paving on top of the nearest quay, if it is right here. */
  paving(x: number, z: number): number | undefined {
    let best = 1;
    let top: number | undefined;
    for (const quay of this.plan.quays) {
      if (Math.abs(quay.x - x) > 24 || Math.abs(quay.z - z) > 24) continue;
      const { samples } = quay;
      for (let i = 1; i < samples.length; i++) {
        const [ax, az, anx, anz, atop, ashelf] = samples[i - 1]!;
        const [bx, bz, , , btop, bshelf] = samples[i]!;
        const dx = bx - ax;
        const dz = bz - az;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const ox = x - ax - dx * t;
        const oz = z - az - dz * t;
        const back = -(ox * anx + oz * anz);
        if (back < -0.3 || back > lerp(ashelf, bshelf, t)) continue;
        const aside = Math.hypot(ox + anx * back, oz + anz * back);
        if (aside >= best) continue;
        best = aside;
        top = lerp(atop, btop, t) + 0.04;
      }
    }
    return top;
  }

  /** Height of what somebody stands on here. */
  floor(x: number, z: number): number {
    return Math.max(this.plan.height.sample(x, z), this.paving(x, z) ?? -Infinity);
  }

  /** Whether houses, gardens, furniture or lamps stand closer than the given space. */
  taken(x: number, z: number, space: number): boolean {
    const { lots, lamps, furniture } = this.plan;
    const near = (lot: Lot): boolean =>
      distanceToBox(x - lot.x, z - lot.z, lot.facing, lot.depth / 2, lot.width / 2) < space + 0.3;
    return (
      lots.some(near) ||
      lamps.some((lamp) => Math.hypot(lamp.x - x, lamp.z - z) < space + 0.35) ||
      furniture.some((item) => {
        if (Math.abs(item.x - x) > 26 || Math.abs(item.z - z) > 26) return false;
        if (item.kind === 'station') return true;
        const { hx, hz } = footprint(item.kind, item.size);
        return hx > 0 && distanceToBox(x - item.x, z - item.z, item.angle, hx, hz) < space;
      })
    );
  }

  /** Whether steps lead down to the water here. */
  stairs(place: Pick<Crossing, 'x' | 'z' | 'angle'>, half: number): boolean {
    return this.plan.quays.some((quay: Quay) => {
      if (!quay.stairs || Math.hypot(quay.x - place.x, quay.z - place.z) > 30) return false;
      const last = quay.samples.length - 1;
      return [0.13, 0.2, 0.27, 0.34, 0.41].some((t) => {
        const i = Math.min(last - 1, Math.floor(t * last));
        const [a, b] = [quay.samples[i]!, quay.samples[i + 1]!];
        const [x, z] = [0, 1].map((k) => lerp(a[k]!, b[k]!, t * last - i)) as [number, number];
        return Math.abs(toCrossing(place, x, z)[1]) < half + 0.45;
      });
    });
  }
}

/** Leaves from bank to bank: steps down at both walls, and gaps where the canoes pass. */
function placePads(rng: Random, face: number, from: number, to: number): Pad[] {
  const hand = rng.chance(0.5) ? 1 : -1;
  const low = 0.62;
  // The boats keep to one line on each side, see `Boats` in src/world/life/traffic.ts.
  const lane = (face + FACE.canal) * 0.42;
  const middle = Math.min(0.94, lane - 0.62);
  const shore = (side: 1 | -1, top: number): Pad[] => {
    const z = side * hand;
    // Right beside the boats. In a narrow canal they reach below the edge of the quay.
    const [a, b] = [0.64, 0.7].map((r) => ({ r, x: lane + 0.52 + r }));
    return [
      { x: side * a!.x, y: lerp(low, top, 0.66), z: z * 2.6, r: a!.r },
      { x: side * b!.x, y: lerp(low, top, 0.3), z: z * 1.35, r: b!.r },
    ];
  };
  return [
    ...shore(-1, from),
    { x: -0.06, y: low, z: -0.8 * hand, r: middle },
    { x: 0.08, y: low + 0.08, z: 1.0 * hand, r: middle - 0.1 },
    ...shore(1, to).toReversed(),
  ];
}

/** Tries one place along the water. */
function tryPlace(
  banks: Banks,
  { kind }: Wish,
  { line, halfWidth, kind: type }: Water,
  at: number,
  seed: number,
): Crossing | undefined {
  let i = 1;
  while (i < line.at.length - 1 && line.at[i]! < at) i++;
  const t = (at - line.at[i - 1]!) / (line.at[i]! - line.at[i - 1]! || 1);
  const before = Math.max(0, i - 2);
  const after = Math.min(line.at.length - 1, i + 1);
  const angle = Math.atan2(line.x[after]! - line.x[before]!, line.z[before]! - line.z[after]!);
  const place = {
    x: lerp(line.x[i - 1]!, line.x[i]!, t),
    z: lerp(line.z[i - 1]!, line.z[i]!, t),
    angle,
  };
  const face = halfWidth - FACE[type];
  const width = WIDTH[kind];
  const ends =
    kind === 'pads'
      ? [face - 0.05, face - 0.05]
      : kind === 'hanging'
        ? [halfWidth + 4.6, halfWidth + 4.6]
        : kind === 'isle'
          ? [halfWidth + 4.2, halfWidth + 4.6]
          : [face + ASHORE, face + ASHORE];
  const half = kind === 'pads' ? 3.3 : width / 2;
  // The ways over the river pass high above its quays.
  if (type === 'canal' && banks.stairs(place, half)) return undefined;

  const levels: number[] = [];
  for (const side of [-1, 1] as const) {
    const edge = ends[side < 0 ? 0 : 1]!;
    // Both ends have to lie on even ground with some space to step off.
    let level = -Infinity;
    let lowest = Infinity;
    for (let z = -half; z <= half + 0.01; z += half / 2) {
      for (let x = edge + (kind === 'pads' ? 0.6 : 0); x <= edge + ROOM; x += 0.5) {
        const [px, pz] = toCity(place, side * x, z);
        const y = banks.floor(px, pz);
        if (x < edge + 1) level = Math.max(level, y);
        lowest = Math.min(lowest, y);
      }
    }
    if (level - lowest > 0.3 || level < 1) return undefined;
    levels.push(level + (isRaised(kind) ? KERB : 0));
    for (let x = halfWidth - 0.4; x <= edge + ROOM; x += 0.6) {
      for (let z = -half; z <= half + 0.01; z += half / 2) {
        const [px, pz] = toCity(place, side * x, z);
        if (banks.taken(px, pz, BESIDE)) return undefined;
        if (type === 'canal' && x > face + 0.4 && x < face + 1.5 && !banks.paving(px, pz)) {
          return undefined;
        }
      }
    }
  }
  const [from, to] = levels as [number, number];
  const [start, end] = [-ends[0]!, ends[1]!];
  const run = end - start;
  // What is left for the curve of the walkway, so that bicycles get over it.
  const gentle = ((GENTLE - Math.abs(to - from) / run) * run) / 4;
  const rise = {
    arch: 0.72,
    moon: 1.5,
    arbour: Math.min(0.32, gentle),
    pads: 0,
    hanging: -0.55,
    isle: 0,
  }[kind];
  return {
    kind,
    ...place,
    start,
    end,
    from,
    to,
    face,
    width,
    rise,
    pads: kind === 'pads' ? placePads(new Random(Math.floor(seed * 1e6)), face, from, to) : [],
    seed,
  };
}

/** Adds the small ways over the water. Runs last and moves nothing that is there already. */
export function planCrossings(plan: Ground): Crossing[] {
  const rng = new Random(90417);
  return WISHES.flatMap((wish): Crossing[] => {
    const seed = rng.next();
    const water = plan.waters.find(({ id }) => id === wish.water);
    if (!water) return [];
    const { x, z, at } = water.line;
    const middle = Math.min(
      x.length - 1,
      at.findIndex((value) => value >= wish.at),
    );
    const banks = new Banks(plan, x[middle]!, z[middle]!, wish.reach + 70);
    for (let away = 0; away <= wish.reach; away += 1) {
      for (const side of away === 0 ? [1] : [1, -1]) {
        const found = tryPlace(banks, wish, water, wish.at + away * side, seed);
        if (found) return [found];
      }
    }
    return [];
  });
}
