import { type Crossing, isRaised, toCity } from '../plan/crossings.ts';
import { clamp, lerp, smoothstep } from '../random.ts';
import type { Volume } from '../towers/volumes.ts';

/**
 * The shape of the crossings, shared by the models and the collision. Heights are measured from the
 * water, x runs from bank to bank and z along the water.
 */

/** Part of a walkway, a railing or a floor that may be sloped. */
export interface Strip {
  x: number;
  /** Height of the surface. */
  y: number;
  z: number;
  angle: number;
  /** Rise over run along the angle. */
  slope: number;
  width: number;
  length: number;
  /** Thickness. */
  deep: number;
}

/** Walkway of the bridges to the island: over the boats, down to the island and up again. */
const ISLE_TOP = 2.6;
const CREST = 3.08;
/** Radius of the round place on the island, and the height of its garden. */
export const PLAZA = 2.75;
export const GARDEN = 1.35;
/** Half the length and half the width of the island. */
export const ISLE = { long: 11.5, wide: 3.15 } as const;
export const ISLE_STEPS = { from: 2.3, to: 5.1, half: 0.85 } as const;

/** Half the width of the island at a distance from its middle. It has the shape of a leaf. */
export const isleHalf = (z: number): number =>
  ISLE.wide * Math.max(0, 1 - Math.abs(z / ISLE.long) ** 2.4) ** 0.72;

/** The seat in the middle of the hanging bridge. */
export const LOOKOUT = { half: 3.1, more: 0.95 } as const;

/** Radius of the ring on the moon bridge, and how high its middle is above the walkway. */
export const RING = { radius: 1.5, up: 1.18, thick: 0.13 } as const;

/** Distance of the masts of the hanging bridge from the middle, and of their feet to the sides. */
export const MAST = { x: 13.7, foot: 2.35, half: 0.3 } as const;

/** Benches below the roof: middle, side and half the length. */
export const SEATS: readonly (readonly [x: number, side: 1 | -1, half: number])[] = [
  [-1.02, 1, 0.8],
  [1.02, -1, 0.8],
];
export const SEAT = { deep: 0.42, high: 0.44 } as const;

/** From -1 at the start to 1 at the end. */
export const share = ({ start, end }: Crossing, x: number): number =>
  (2 * (x - start)) / (end - start) - 1;

/** The first metres of the walkways over the river rise above the grass of the banks. */
const HURDLE = { hanging: { run: 3, high: 0.26 }, isle: { run: 1.5, high: 0.12 } } as const;

/** Height of the walkway before its bends are rounded. */
function rawAt(c: Crossing, x: number): number {
  const { start, end, from, to } = c;
  if (c.kind === 'hanging') {
    const { run, high } = HURDLE.hanging;
    const d = Math.max(0, Math.min(x - start, end - x));
    // Both sides rise by the same height, no matter which bank is the higher one.
    const level = high + ((Math.sign(-x) * (from - to)) / (end - start)) * run;
    const rise = d < run ? (level * d) / run : lerp(level, c.rise, smoothstep(run, end, d));
    return lerp(from, to, clamp((x - start) / (end - start), 0, 1)) + rise;
  }
  const { run, high } = HURDLE.isle;
  const line: readonly (readonly [number, number])[] = [
    [start, from],
    [start + run, from + high],
    [start + run * 2, from + high],
    [-10.8, CREST],
    [-7.7, CREST],
    [-2.6, ISLE_TOP],
    [2.6, ISLE_TOP],
    [7.7, CREST],
    [10.8, CREST],
    [end, to],
  ];
  let i = 1;
  while (i < line.length - 1 && line[i]![0] < x) i++;
  const [ax, ay] = line[i - 1]!;
  const [bx, by] = line[i]!;
  return lerp(ay, by, clamp((x - ax) / (bx - ax), 0, 1));
}

/** Height of the walkway. */
export function wayAt(c: Crossing, x: number): number {
  if (c.kind === 'isle' || c.kind === 'hanging') {
    // The mean of what lies around it rounds all bends, less so at the ends.
    const reach = clamp(Math.min(x - c.start, c.end - x) * 0.5, 0, 0.27);
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += rawAt(c, x + k * reach);
    return sum / 9;
  }
  const u = share(c, x);
  return lerp(c.from, c.to, (u + 1) / 2) + c.rise * (1 - u * u);
}

/** Half the width of the walkway. */
export function halfAt(c: Crossing, x: number): number {
  const half = c.width / 2;
  if (c.kind === 'arch') return half + 0.32 * Math.abs(share(c, x)) ** 5;
  if (c.kind === 'hanging') {
    return (
      half + LOOKOUT.more * (1 - smoothstep(LOOKOUT.half - 1.1, LOOKOUT.half + 1.5, Math.abs(x)))
    );
  }
  if (c.kind === 'isle') {
    const shore = Math.min(x - c.start, c.end - x);
    return half + 0.4 * (1 - smoothstep(0, 2.6, shore));
  }
  return half;
}

/** Thickness of the walkway with everything below it that could touch a boat. */
export function bellyAt(c: Crossing, x: number): number {
  const u = Math.abs(share(c, x));
  switch (c.kind) {
    case 'arch':
      return 0.2 + 0.42 * u ** 3;
    case 'arbour':
      return 0.42;
    case 'hanging':
      return 0.5;
    case 'isle':
      return 0.25;
    default:
      return 0.3;
  }
}

/** Radius of the opening below the moon bridge, whose middle lies on the water. */
export const moonRadius = ({ face }: Crossing): number => face - 0.3;

/** Lowest part above the water at a place, for the boats. */
export function clearance(c: Crossing, x: number): number {
  if (c.kind === 'moon') return Math.sqrt(Math.max(0, moonRadius(c) ** 2 - x * x));
  return wayAt(c, x) - bellyAt(c, x);
}

/** Even steps from one end of the walkway to the other. */
export function stations(c: Crossing, length: number): number[] {
  const count = Math.max(2, Math.ceil((c.end - c.start) / length));
  return Array.from({ length: count + 1 }, (_, i) => lerp(c.start, c.end, i / count));
}

/** The surface that the player walks on, and the railings at its sides. */
export function crossingStrips(c: Crossing): Strip[] {
  const result: Strip[] = [];
  const add = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z: number,
    width: number,
    deep: number,
    /** How much further from the middle line the far end lies. */
    aside = 0,
  ): void => {
    const [x, cz] = toCity(c, (x0 + x1) / 2, z);
    const run = Math.hypot(x1 - x0, aside);
    result.push({
      x,
      y: (y0 + y1) / 2,
      z: cz,
      angle: c.angle + Math.atan2(aside, x1 - x0),
      slope: (y1 - y0) / run,
      width,
      length: run + 0.06,
      deep,
    });
  };
  if (c.kind === 'pads') return result;
  const at = stations(c, c.kind === 'hanging' ? 1.5 : 0.8);
  for (let i = 1; i < at.length; i++) {
    const [x0, x1] = [at[i - 1]!, at[i]!];
    const [y0, y1] = [wayAt(c, x0), wayAt(c, x1)];
    const [h0, h1] = [halfAt(c, x0), halfAt(c, x1)];
    const half = Math.min(h0, h1);
    add(x0, x1, y0, y1, 0, half * 2, 0.3);
    if (c.kind === 'isle' && Math.min(Math.abs(x0), Math.abs(x1)) < PLAZA - 0.3) continue;
    // Beds with flowers can be stepped on, the rails are only as thick as they look.
    const bed = c.kind === 'arch' ? 0.52 : 0.1;
    const tall = c.kind === 'moon' ? 0.72 : 1;
    for (const side of [-1, 1]) {
      if (c.kind === 'arch') {
        add(x0, x1, y0 + 0.32, y1 + 0.32, side * (half + bed / 2), bed, 0.5);
      }
      // Where a walkway gets wider, its rails run at an angle.
      const [edge, aside] = [(h0 + h1) / 2 + 0.06, side * (h1 - h0)];
      add(x0, x1, y0 + tall, y1 + tall, side * edge, 0.1, tall + 0.1, aside);
    }
  }
  if (c.kind !== 'isle') return result;
  // The garden of the island, in slices, and the steps that lead down to it.
  const slice = 0.7;
  for (let z = -ISLE.long + slice; z < ISLE.long - slice / 2; z += slice) {
    const half = Math.min(isleHalf(z - slice / 2), isleHalf(z + slice / 2));
    if (half < 0.4) continue;
    const [x, cz] = toCity(c, 0, z);
    result.push({
      x,
      y: GARDEN,
      z: cz,
      angle: c.angle,
      slope: 0,
      width: slice + 0.04,
      length: half * 2,
      deep: 2,
    });
  }
  const top = wayAt(c, 0);
  const { from, to, half } = ISLE_STEPS;
  for (const side of [-1, 1]) {
    const [x, z] = toCity(c, 0, (side * (from + to)) / 2);
    result.push({
      x,
      y: (top + GARDEN) / 2,
      z,
      angle: c.angle + (side * Math.PI) / 2,
      slope: (GARDEN - top) / (to - from),
      width: half * 2,
      length: Math.hypot(to - from, top - GARDEN),
      deep: 0.4,
    });
  }
  return result;
}

export interface Doorstep {
  x: number;
  y: number;
  side: 1 | -1;
  /** Half its width, and how far it reaches out from the end of the walkway. */
  half: number;
  reach: number;
  /** Whether it is a real step, and not only a carpet of stones on the paving. */
  raised: boolean;
}

/** The round doorsteps at both ends. */
export const doorsteps = (c: Crossing): Doorstep[] =>
  c.kind === 'pads' || c.kind === 'arbour'
    ? []
    : ([-1, 1] as const).map((side) => {
        const raised = isRaised(c.kind);
        const x = side < 0 ? c.start : c.end;
        return {
          x,
          y: side < 0 ? c.from : c.to,
          side,
          half: halfAt(c, x) + (c.kind === 'moon' || c.kind === 'arch' ? 0.22 : 0),
          reach: raised ? 0.62 : 0.95,
          raised,
        };
      });

/** Upright parts that stop the player: posts, masts and benches. */
export function crossingVolumes(c: Crossing): Volume[] {
  const result: Volume[] = [];
  const add = (
    x: number,
    z: number,
    hx: number,
    hz: number,
    bottom: number,
    top: number,
    walkable = false,
    turn = 0,
  ): void => {
    const [px, pz] = toCity(c, x, z);
    result.push({
      x: px,
      z: pz,
      angle: c.angle + turn,
      width: hz * 2,
      depth: hx * 2,
      bottom,
      top,
      walkable,
    });
  };
  if (c.kind === 'arbour') {
    for (const [x, side, half] of SEATS) {
      const y = wayAt(c, x);
      const z = side * (c.width / 2 - SEAT.deep / 2);
      add(x, z, half, SEAT.deep / 2, y - 0.1, y + SEAT.high, true);
    }
  }
  if (c.kind === 'moon') {
    const y = wayAt(c, 0);
    // The ring as four posts on each side. Its upper part is out of reach.
    for (const side of [-1, 1]) {
      for (const up of [0.4, 0.9, 1.4, 1.9]) {
        const z = Math.sqrt(RING.radius ** 2 - (up - RING.up) ** 2);
        add(0, side * z, RING.thick, RING.thick, y + up - 0.25, y + up + 0.25);
      }
    }
  }
  if (c.kind === 'hanging') {
    for (const x of [-MAST.x, MAST.x]) {
      for (const side of [-1, 1]) {
        add(x, side * MAST.foot, MAST.half, MAST.half, -3, 6);
        add(x, side * mastSide(c, 0.5), 0.2, 0.2, 6, wayAt(c, x) + 2.4);
      }
    }
    const y = wayAt(c, 0);
    for (const side of [-1, 1]) {
      const z = side * (halfAt(c, 0) - 0.27);
      add(0, z, 1.3, 0.22, y - 0.1, y + 0.44, true);
    }
  }
  // The step in front of an end is half an oval, here in slices.
  for (const { x, y, side, half, reach, raised } of doorsteps(c)) {
    if (!raised) continue;
    for (const [from, to] of [
      [0, 0.4],
      [0.4, 0.7],
      [0.7, 0.9],
    ] as const) {
      const wide = half * Math.sqrt(1 - ((from + to) / 2) ** 2);
      const middle = x + side * reach * ((from + to) / 2);
      add(middle, 0, (reach * (to - from)) / 2, wide, y - 0.4, y, true);
    }
  }
  if (c.kind === 'isle') {
    // The round place, and a pier on each quay.
    const top = wayAt(c, 0);
    for (let k = 0; k < 3; k++) {
      add(0, 0, PLAZA * 0.95, PLAZA * 0.42, -3, top, true, (k * Math.PI) / 3);
    }
  }
  return result;
}

/** Height of the tops of the masts. */
export const mastTop = (c: Crossing): number => wayAt(c, 0) + 7.4;

/** Distance of a mast from the middle line. t runs from its foot to its top. */
export function mastSide(c: Crossing, t: number): number {
  // Wide at the foot, past the walkway with some space, and closed at the top like a bud.
  const waist = c.width / 2 + 0.52;
  const low = lerp(MAST.foot, waist, smoothstep(0, 0.5, t));
  return low * Math.sqrt(clamp(1 - (Math.max(0, t - 0.5) / 0.5) ** 2.6, 0, 1));
}
