/** Floor plans of towers: rounded rectangles that can be turned, bulged and blended. */
export interface Plan {
  /** Centre in the frame of the lot. x points to the street, z runs along it. */
  x: number;
  z: number;
  /** Half the size along x and z. */
  hx: number;
  hz: number;
  turn: number;
  /** Radius of one pair of opposite corners, and of the other pair. Unequal radii make a leaf. */
  corner: number;
  other: number;
  /** How far the sides curve out in the middle. */
  bulge: number;
}

export interface Box {
  x: number;
  z: number;
  hx: number;
  hz: number;
  turn: number;
}

const HALF_PI = Math.PI / 2;

export function plan(hx: number, hz: number, corner: number, more: Partial<Plan> = {}): Plan {
  return { x: 0, z: 0, hx, hz, turn: 0, corner, other: corner, bulge: 0, ...more };
}

export function blend(a: Plan, b: Plan, t: number): Plan {
  const mix = (from: number, to: number): number => from + (to - from) * t;
  return {
    x: mix(a.x, b.x),
    z: mix(a.z, b.z),
    hx: mix(a.hx, b.hx),
    hz: mix(a.hz, b.hz),
    turn: mix(a.turn, b.turn),
    corner: mix(a.corner, b.corner),
    other: mix(a.other, b.other),
    bulge: mix(a.bulge, b.bulge),
  };
}

export function grow(p: Plan, by: number): Plan {
  return {
    ...p,
    hx: p.hx + by,
    hz: p.hz + by,
    corner: Math.max(0.3, p.corner + by),
    other: Math.max(0.3, p.other + by),
  };
}

/** A point on the edge of a plan, with the outward normal. */
export interface Spot {
  x: number;
  z: number;
  nx: number;
  nz: number;
}

export const spot = (): Spot => ({ x: 0, z: 0, nx: 0, nz: 0 });

/**
 * Finds a point on the edge. `q` runs from 0 to 8: even pieces are sides, odd pieces are corners.
 * It starts on the street side. Seen from above with x to the right and z down, it runs
 * counter-clockwise, so that edge direction x up points outwards.
 */
export function locate(p: Plan, q: number, out: number, into: Spot): Spot {
  const w = ((q % 8) + 8) % 8;
  const piece = Math.floor(w);
  const t = w - piece;
  const side = piece >> 1;
  // Each quarter is described in a frame where the side faces +a and runs from +b to -b.
  const swap = (side & 1) === 1;
  const ha = swap ? p.hz : p.hx;
  const hb = swap ? p.hx : p.hz;
  const before = swap ? p.other : p.corner;
  const after = swap ? p.corner : p.other;
  let a: number;
  let b: number;
  let na = 1;
  let nb = 0;
  if ((piece & 1) === 0) {
    a = ha + p.bulge * 4 * t * (1 - t);
    b = hb - before + (after - hb - (hb - before)) * t;
    nb = (p.bulge * 4 * (1 - 2 * t)) / Math.max(4, 2 * hb - before - after);
    const l = Math.sqrt(1 + nb * nb);
    na /= l;
    nb /= l;
  } else {
    const angle = t * HALF_PI;
    na = Math.cos(angle);
    nb = -Math.sin(angle);
    a = ha - after + after * na;
    b = -(hb - after) + after * nb;
  }
  a += na * out;
  b += nb * out;
  // Rotates (a, b) by quarter turns: side 0 faces +x, 1 faces -z, 2 faces -x, 3 faces +z.
  let x = a;
  let z = b;
  let nx = na;
  let nz = nb;
  if (side === 1) {
    x = b;
    z = -a;
    nx = nb;
    nz = -na;
  } else if (side === 2) {
    x = -a;
    z = -b;
    nx = -na;
    nz = -nb;
  } else if (side === 3) {
    x = -b;
    z = a;
    nx = -nb;
    nz = na;
  }
  const c = Math.cos(p.turn);
  const s = Math.sin(p.turn);
  into.x = p.x + x * c - z * s;
  into.z = p.z + x * s + z * c;
  into.nx = nx * c - nz * s;
  into.nz = nx * s + nz * c;
  return into;
}

/** Positions around the edge with a number of steps per side and per corner. */
export function columns(perSide: number, perCorner: number): number[] {
  const result: number[] = [];
  for (let piece = 0; piece < 8; piece++) {
    const count = piece & 1 ? perCorner : perSide;
    for (let i = 0; i < count; i++) result.push(piece + i / count);
  }
  return result;
}

/** Length of the edge up to each whole piece. */
function pieces(p: Plan): number[] {
  const result = [0];
  for (let piece = 0; piece < 8; piece++) {
    const side = piece >> 1;
    const swap = (side & 1) === 1;
    const after = swap ? p.corner : p.other;
    const length =
      piece & 1 ? after * HALF_PI : Math.max(0.01, 2 * (swap ? p.hx : p.hz) - p.corner - p.other);
    result.push(result[piece]! + length);
  }
  return result;
}

export interface Edge {
  length: number;
  /** Distance along the edge in metres at a position from 0 to 8. */
  at: (q: number) => number;
  /** The way back: position at a distance. */
  on: (metres: number) => number;
}

/** Measures the edge of a plan. */
export function measure(p: Plan): Edge {
  const sums = pieces(p);
  return {
    length: sums[8]!,
    on: (metres) => {
      const turns = Math.floor(metres / sums[8]!);
      const rest = metres - turns * sums[8]!;
      let piece = 0;
      while (piece < 7 && sums[piece + 1]! <= rest) piece++;
      return turns * 8 + piece + (rest - sums[piece]!) / (sums[piece + 1]! - sums[piece]!);
    },
    at: (q) => {
      const turns = Math.floor(q / 8);
      const w = q - turns * 8;
      const piece = Math.min(7, Math.floor(w));
      return turns * sums[8]! + sums[piece]! + (sums[piece + 1]! - sums[piece]!) * (w - piece);
    },
  };
}

/** Evenly spaced positions around the edge. */
export function spaced(p: Plan, count: number, offset = 0): number[] {
  const sums = pieces(p);
  const total = sums[8]!;
  const result: number[] = [];
  for (let i = 0; i < count; i++) {
    const s = ((((i + offset) / count) % 1) + 1) % 1;
    const at = s * total;
    let piece = 0;
    while (piece < 7 && sums[piece + 1]! <= at) piece++;
    result.push(piece + (at - sums[piece]!) / (sums[piece + 1]! - sums[piece]!));
  }
  return result;
}

const box = (p: Plan, x: number, z: number, hx: number, hz: number, turn = 0): Box => {
  const c = Math.cos(p.turn);
  const s = Math.sin(p.turn);
  return { x: p.x + x * c - z * s, z: p.z + x * s + z * c, hx, hz, turn: p.turn + turn };
};

/** Boxes that cover a plan closely. Small corners need one box, round plans four. */
export function cover(p: Plan, most: number): Box[] {
  const { corner, other } = p;
  const big = Math.max(corner, other);
  const swell = p.bulge * 0.55;
  const hx = p.hx + swell;
  const hz = p.hz + swell;
  if (big <= 3.3 || most === 1) {
    const cut = Math.min(0.9, big * 0.11);
    return [box(p, 0, 0, hx - cut, hz - cut)];
  }
  if (big <= 5 || most < 4) {
    const cut = big * 0.4;
    return [box(p, 0, 0, hx - 0.05, hz - cut), box(p, 0, 0, hx - cut, hz - 0.05)];
  }
  const cut = (r: number): number => r * 0.6;
  // The diagonal boxes end in the middle between the arc and its chord.
  const diagonal = (r: number): number => ((hx + hz) / 2 - r) * Math.SQRT2 + r * 0.962;
  if (Math.min(corner, other) < 3) {
    // A leaf: two halves reach into the sharp corners.
    const way = corner > other ? 1 : -1;
    const a = cut(big);
    const mid = (hz * 2 - a) / 2;
    return [
      box(p, hx / 2, (-way * a) / 2, hx / 2, mid),
      box(p, -hx / 2, (way * a) / 2, hx / 2, mid),
      box(p, 0, 0, hx - a, hz),
      box(p, 0, 0, diagonal(big), big * 0.4, (way * Math.PI) / 4),
    ];
  }
  const a = cut(big);
  return [
    box(p, 0, 0, hx, hz - a),
    box(p, 0, 0, hx - a, hz),
    box(p, 0, 0, diagonal(corner), corner * 0.4, Math.PI / 4),
    box(p, 0, 0, diagonal(other), other * 0.4, -Math.PI / 4),
  ];
}

/** Signed distance from the edge of a plan, negative inside. Bulges are ignored. */
export function distanceTo(p: Plan, x: number, z: number): number {
  const c = Math.cos(p.turn);
  const s = Math.sin(p.turn);
  const lx = (x - p.x) * c + (z - p.z) * s;
  const lz = -(x - p.x) * s + (z - p.z) * c;
  const r = lx * lz > 0 ? p.corner : p.other;
  const dx = Math.abs(lx) - p.hx + r;
  const dz = Math.abs(lz) - p.hz + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r;
}
