import type { Random } from '../../random.ts';
import { basket, cross, iron, rod, rope, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, hoop, TAU } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { cloth, CREAM, flat, LINEN, matt, shade } from './home-things.ts';
import { loft, tilted } from './study-animals.ts';

/** Everything soft: cushions, blankets, sofas, clothes and boots. */

const soft = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;

/** Stuffed cushion. `u` and `v` span its wide side, and `half` holds half its size along u, v and n. */
export function puff(
  d: Draft,
  [x, y, z]: Vec3,
  u: Vec3,
  v: Vec3,
  [hu, hv, hn]: Vec3,
  tint: Vec3,
  striped = false,
  /** 1 is an ellipse, and less gets closer to a box. */
  form = 0.5,
): void {
  const n = cross(u, v);
  const [sides, rows] = [12, 6];
  cloth(d, tint, striped);
  d.grid(sides, rows, true, (i, j, p) => {
    const a = ((i % sides) / sides) * TAU;
    const b = (j / rows - 0.5) * Math.PI;
    const q = Math.max(0, Math.cos(b)) ** 0.6;
    const [s, t] = [soft(Math.cos(a), form) * hu * q, soft(Math.sin(a), form) * hv * q];
    const o = soft(Math.sin(b), 0.8) * hn;
    for (let k = 0; k < 3; k++) p[k] = [x, y, z][k]! + u[k]! * s + v[k]! * t + n[k]! * o;
    p[3] = t + 0.4;
    p[4] = s + 0.4;
  });
}

/** Cushion that lies flat. */
export const floorCushion = (
  d: Draft,
  x: number,
  y: number,
  z: number,
  half: number,
  tint: Vec3,
  turn = 0,
  striped = false,
  tall = 0.07,
): void => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  puff(d, [x, y + tall, z], [-s, 0, c], [c, 0, s], [half, half, tall], tint, striped, 0.55);
};

/** Cushion that leans against something behind it. It looks along x of its turn. */
export function leaningCushion(
  d: Draft,
  x: number,
  y: number,
  z: number,
  half: number,
  tint: Vec3,
  { turn = 0, lean = 0.35, tilt = 0, striped = false } = {},
): void {
  const o = d.at(x, y, z, turn);
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
  const [up, side]: [Vec3, Vec3] = [
    [-s, c, 0],
    [0, 0, 1],
  ];
  const u: Vec3 = [up[0] * ct + side[0] * st, up[1] * ct + side[1] * st, up[2] * ct + side[2] * st];
  const v: Vec3 = [side[0] * ct - up[0] * st, side[1] * ct - up[1] * st, side[2] * ct - up[2] * st];
  puff(o, [-half * s, half * c, 0], u, v, [half, half, 0.065], tint, striped);
}

/**
 * Cloth sewn from squares. It follows a line of heights that starts at the hem in front, and it is
 * two times `half` wide. A square without a colour stays open and shows the lining.
 */
export function patchwork(
  d: Draft,
  line: readonly Vec2[],
  half: number,
  [columns, rows]: readonly [number, number],
  tint: (i: number, j: number) => Vec3 | undefined,
  lining: Vec3 = LINEN,
): void {
  const steps = rows * 2;
  const points = curve(
    line.map(([x, y]): Vec3 => [x, y, 0]),
    steps,
  );
  const normal = (j: number): Vec2 => {
    const [a, b] = [points[Math.max(0, j - 1)]!, points[Math.min(steps, j + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
  };
  const at = (j: number, z: number, out: number): Vec3 => {
    const [p, n] = [points[j]!, normal(j)];
    // The edges hang down a little.
    const wave = 0.008 * Math.sin(z * 9 + j * 0.7);
    return [p[0] + n[0] * (out + wave), p[1] + n[1] * (out + wave), z];
  };
  for (const back of [false, true]) {
    cloth(d, lining);
    d.grid(columns, steps, false, (i, j, p) => {
      const z = (back ? 1 - (i / columns) * 2 : (i / columns) * 2 - 1) * half;
      p.set(at(j, -z, back ? -0.006 : 0.006));
      p[3] = z + 1;
      p[4] = j * 0.05;
    });
  }
  const wide = (half * 2) / columns;
  for (let i = 0; i < columns; i++)
    for (let row = 0; row < rows; row++) {
      const paint = tint(i, row);
      if (!paint) continue;
      cloth(d, paint, (i * 3 + row * 5) % 4 === 0);
      const [a, b] = [half - i * wide - 0.007, half - (i + 1) * wide + 0.007];
      for (let k = 0; k < 2; k++) {
        const j = row * 2 + k;
        d.quad(
          at(j, a, 0.014),
          at(j, b, 0.014),
          at(j + 1, b, 0.014),
          at(j + 1, a, 0.014),
          i * 0.3,
          row * 0.3 + k * 0.1,
        );
      }
    }
}

export interface CouchLook {
  tint: Vec3;
  striped?: boolean;
  cushions?: readonly Vec3[];
  legs?: Vec3;
  /** Draws a blanket or a cat on it. */
  extra?(d: Draft, rng: Random): void;
}

/** Sofa with round arms and thick cushions. Its back stands at -x, and the seat is 0.45 m high. */
export function couch(x: number, z: number, turn: number, half: number, look: CouchLook): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.42, hz: half + 0.14, top: 0.45, walkable: true },
    more: [{ x: -0.34, z: 0, hx: 0.1, hz: half + 0.14, top: 0.84 }],
    draw(d, rng) {
      couchAt(d, half, look);
      const { cushions = [], extra } = look;
      cushions.forEach((tint, k) => {
        const b = ((k + 0.5) / cushions.length - 0.5) * (half * 2 - 0.2) + rng.range(-0.08, 0.08);
        leaningCushion(d, -0.1, 0.45, b, rng.range(0.17, 0.21), tint, {
          lean: rng.range(0.25, 0.45),
          tilt: rng.range(-0.5, 0.5),
          turn: rng.range(-0.25, 0.25),
          striped: k % 2 === 1,
        });
      });
      extra?.(d, rng);
    },
  };
}

function couchAt(d: Draft, half: number, { tint, striped = false, legs }: CouchLook): void {
  if (legs) matt(d, legs);
  else wood(d, 0.4);
  for (const a of [-0.32, 0.32])
    for (const b of [-half, half]) rod(d, [a, 0, b], [a * 0.92, 0.14, b * 0.98], 0.02, 6);
  const dark = shade(tint, 0.82);
  puff(d, [-0.01, 0.22, 0], [0, 0, 1], [1, 0, 0], [half + 0.1, 0.38, 0.1], dark, false, 0.16);
  const seats = Math.max(1, Math.round((half * 2) / 0.68));
  const wide = half / seats;
  for (let k = 0; k < seats; k++) {
    const b = -half + (k * 2 + 1) * wide;
    puff(
      d,
      [0.04, 0.37, b],
      [0, 0, 1],
      [1, 0, 0],
      [wide - 0.004, 0.36, 0.085],
      tint,
      striped,
      0.24,
    );
    const [c, s] = [Math.cos(0.2), Math.sin(0.2)];
    puff(
      d,
      [-0.29, 0.62, b],
      [-s, c, 0],
      [0, 0, 1],
      [0.25, wide - 0.004, 0.1],
      tint,
      striped,
      0.32,
    );
  }
  for (const side of [-1, 1])
    puff(
      d,
      [0, 0.38, side * (half + 0.08)],
      [1, 0, 0],
      [0, 1, 0],
      [0.38, 0.22, 0.075],
      dark,
      false,
      0.35,
    );
}

/** Armchair is a couch for one. */
export const armchair = (x: number, z: number, turn: number, look: CouchLook): Piece => ({
  ...couch(x, z, turn, 0.3, look),
  large: false,
});

/** A sheet also asks for places between its rows, to find out where its back is. */
function between<T extends readonly number[]>(rows: readonly T[], j: number): number[] {
  const k = Math.min(rows.length - 2, Math.max(0, Math.floor(j)));
  return rows[k]!.map((v, n) => v + (rows[k + 1]![n]! - v) * (j - k));
}

/** Piece of clothing between two lines, which hangs from a cord along z at y = 0. */
function hung(
  d: Draft,
  rows: readonly (readonly [down: number, from: number, to: number])[],
  tint: Vec3,
  striped: boolean,
  sway: number,
): void {
  const across = 4;
  const paint = (by: number) => (): void => cloth(d, shade(tint, by), striped);
  d.sheet(
    across,
    rows.length - 1,
    0.006,
    (i, j, p) => {
      const [down = 0, from = 0, to = 0] = between(rows, j);
      const t = i / across;
      p[0] = Math.sin(t * 7 + sway) * 0.018 * Math.min(1, down * 3) + Math.sin(sway) * down * 0.05;
      p[1] = -down;
      p[2] = to + (from - to) * t;
      p[3] = p[2]! + 0.4;
      p[4] = down;
    },
    paint(1),
    paint(0.8),
    'sharp',
  );
}

export type Garment = 'shirt' | 'dress' | 'trousers' | 'towel' | 'sock' | 'cloth';

const WIDE: Record<Garment, number> = {
  shirt: 0.62,
  dress: 0.5,
  trousers: 0.4,
  towel: 0.46,
  sock: 0.12,
  cloth: 0.32,
};

/** Clothes hang with their hem at the cord, so shirts are upside down as on every line. */
function garment(
  d: Draft,
  kind: Garment,
  size: number,
  tint: Vec3,
  striped: boolean,
  sway: number,
): void {
  const s = size;
  const row = (down: number, half: number, middle = 0): readonly [number, number, number] => [
    down * s,
    (middle - half) * s,
    (middle + half) * s,
  ];
  const draw = (rows: readonly (readonly [number, number, number])[]): void =>
    hung(d, rows, tint, striped, sway);
  if (kind === 'shirt') {
    draw([row(0, 0.24), row(0.25, 0.23), row(0.46, 0.25), row(0.6, 0.14), row(0.63, 0.08)]);
    for (const side of [-1, 1])
      draw([
        row(0.44, 0.045, side * 0.2),
        row(0.56, 0.09, side * 0.23),
        row(0.78, 0.07, side * 0.27),
      ]);
  } else if (kind === 'dress')
    draw([row(0, 0.12), row(0.06, 0.14), row(0.3, 0.13), row(0.5, 0.2), row(0.8, 0.27)]);
  else if (kind === 'trousers') {
    draw([row(0, 0.17), row(0.1, 0.18), row(0.24, 0.185)]);
    for (const side of [-1, 1])
      draw([
        row(0.23, 0.092, side * 0.095),
        row(0.55, 0.075, side * 0.1),
        row(0.92, 0.07, side * 0.11),
      ]);
  } else if (kind === 'sock')
    draw([
      row(0, 0.035),
      row(0.13, 0.036),
      row(0.18, 0.045, 0.012),
      row(0.23, 0.04, 0.045),
      row(0.25, 0.02, 0.06),
    ]);
  else {
    const [wide, long] = kind === 'towel' ? [0.21, 0.62] : [0.14, 0.3];
    draw([row(0, wide), row(long * 0.5, wide), row(long, wide)]);
  }
}

export interface Washing {
  kind: Garment;
  size?: number;
  tint: Vec3;
  striped?: boolean;
}

/** Cord between two places with clothes on it, which are held by pegs. */
export function washingLine(
  d: Draft,
  rng: Random,
  a: Vec3,
  b: Vec3,
  washing: readonly Washing[],
): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const sag = 0.02 + long * 0.025;
  const at = (t: number): Vec3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ];
  rope(d);
  d.tube(
    Array.from({ length: 11 }, (_, k) => at(k / 10)),
    0.004,
    4,
  );
  const total = washing.reduce((sum, { kind, size = 1 }) => sum + WIDE[kind] * size, 0);
  const gap = Math.max(0.02, (long - total) / (washing.length + 1));
  let done = gap;
  // Its own z axis runs along the cord.
  const turn = Math.atan2(b[2] - a[2], b[0] - a[0]) - Math.PI / 2;
  for (const { kind, size = 1, tint, striped = false } of washing) {
    const wide = WIDE[kind] * size;
    const [x, y, z] = at((done + wide / 2) / long);
    const o = d.at(x, y - 0.004, z, turn);
    garment(o, kind, size, tint, striped, rng.range(0, 6));
    wood(o, 0.3);
    const grip = kind === 'sock' ? 0 : wide * (kind === 'shirt' ? 0.3 : 0.32);
    for (const side of grip ? [-1, 1] : [0])
      slab(o, 0, -0.045, side * grip, 0.01, 0.022, 0.006, 0, flat);
    done += wide + gap;
  }
}

/** Basket with clothes that nobody has folded yet. */
export function laundryBasket(
  x: number,
  z: number,
  tints: readonly Vec3[],
  cat?: (d: Draft) => void,
): Piece {
  return {
    x,
    z,
    solid: { hx: 0.24, hz: 0.24, top: 0.36 },
    draw(d, rng) {
      basket(d, 0, 0, 0, 0.21, 0.26, 0.3, { sides: 16, rows: 6 });
      tints.forEach((tint, k) => {
        const a = k * 2.4;
        const q = k === 0 ? 0 : 0.1;
        floorCushion(
          d,
          Math.cos(a) * q,
          0.2 + (k % 2) * 0.03,
          Math.sin(a) * q,
          0.13,
          tint,
          rng.range(0, 3),
          k % 2 === 0,
          0.05,
        );
      });
      cat?.(d.at(0, 0.33, 0, 0.6));
    },
  };
}

/** Rubber boot or shoe that looks along its turn. */
export function boot(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  tint: Vec3,
  size = 1,
  tall = 0.33,
): void {
  const own = tilted(d.at(x, y, z, turn), size);
  loft(
    own,
    {
      line: [
        [-0.02, tall],
        [-0.022, tall * 0.66],
        [-0.02, 0.1],
        [0.045, 0.055],
        [0.14, 0.045],
        [0.2, 0.034],
      ],
      high: [0.062, 0.056, 0.058, 0.05, 0.036, 0.008],
      wide: [0.057, 0.052, 0.044, 0.044, 0.046, 0.014],
      sides: 8,
      rows: 7,
    },
    (up, t) => (t < 0.14 ? shade(tint, 1.4) : up < -0.7 && t > 0.6 ? shade(tint, 0.4) : tint),
  );
  matt(own, shade(tint, 0.25));
  own.quad(
    [-0.07, tall - 0.012, -0.04],
    [-0.07, tall - 0.012, 0.04],
    [0.03, tall - 0.012, 0.04],
    [0.03, tall - 0.012, -0.04],
  );
}

/** Coat on a hook at a wall behind x = 0. Its size is 1 for grown-ups. */
export function coat(
  d: Draft,
  y: number,
  z: number,
  size: number,
  tint: Vec3,
  striped = false,
): void {
  const rows = [
    [0.98, 0.25],
    [0.72, 0.235],
    [0.4, 0.2],
    [0.16, 0.19],
    [0.05, 0.1],
  ] as const;
  const across = 10;
  cloth(d, tint, striped);
  d.grid(across, rows.length - 1, false, (i, j, p) => {
    const [down, half] = rows[j]!;
    const u = 1 - (i / across) * 2;
    const bulge = Math.sqrt(Math.max(0, 1 - u * u));
    p[0] = 0.012 + (0.085 * bulge + 0.022 * Math.sin(u * 9 + z * 5) * down * bulge) * size;
    p[1] = y - down * size;
    p[2] = z + u * half * size;
    p[3] = u * half * size + 0.5;
    p[4] = -down * size;
  });
  for (const side of [-1, 1])
    d.tube(
      [
        [0.05 * size, y - 0.1 * size, z + side * 0.12 * size],
        [0.075 * size, y - 0.32 * size, z + side * 0.225 * size],
        [0.07 * size, y - 0.66 * size, z + side * 0.25 * size],
      ],
      (t) => (0.06 - 0.012 * t) * size,
      6,
    );
  cloth(d, shade(tint, 0.7));
  puff(
    d,
    [0.06 * size, y - 0.06 * size, z],
    [0, 0, 1],
    [0, 1, 0],
    [0.09 * size, 0.07 * size, 0.05 * size],
    shade(tint, 0.8),
  );
  matt(d, CREAM);
  for (let k = 0; k < 3; k++)
    slab(
      d,
      0.099 * size,
      y - (0.3 + k * 0.2) * size,
      z,
      0.004,
      y - (0.28 + k * 0.2) * size,
      0.01,
      0,
      flat,
    );
}

export interface CoatRack {
  half: number;
  /** Height of the hooks. */
  high: number;
  coats: readonly (readonly [at: number, size: number, tint: Vec3])[];
  boots: readonly (readonly [at: number, size: number, tint: Vec3])[];
  /** Draws more on the board or the bench. */
  extra?(d: Draft, rng: Random): void;
}

/** Hooks on a board with coats, and boots below them. Its back stands at x = 0. */
export function coatRack(x: number, z: number, turn: number, rack: CoatRack): Piece {
  const { half, high, coats, boots, extra } = rack;
  return {
    x,
    z,
    turn,
    more: [{ x: 0.16, z: 0, hx: 0.16, hz: half, top: 0.34 }],
    draw(d, rng) {
      wood(d, 0.35);
      slab(d, 0.013, high - 0.05, 0, 0.013, high + 0.06, half, 0, { bevel: 0.006 });
      slab(d, 0.16, 0.05, 0, 0.15, 0.075, half, 0, { bevel: 0.005 });
      for (const b of [-half + 0.05, half - 0.05]) slab(d, 0.16, 0, b, 0.13, 0.05, 0.02, 0, flat);
      brass(d);
      for (const [at] of coats)
        d.tube(
          [
            [0.02, high, at],
            [0.07, high - 0.012, at],
            [0.08, high + 0.03, at],
          ],
          0.006,
          5,
        );
      for (const [at, size, tint] of coats) coat(d, high, at, size, tint);
      for (const [at, size, tint] of boots)
        for (const side of [-1, 1])
          boot(
            d,
            0.12,
            0.075,
            at + side * 0.062 * size,
            side * 0.1 + rng.range(-0.1, 0.1),
            tint,
            size * 0.85,
          );
      extra?.(d, rng);
    },
  };
}

/** Height and width of a curtain, which is tied together in its middle. */
const FALL = [
  [1, 1],
  [0.6, 0.8],
  [0.3, 0.92],
  [0, 1],
] as const;

/** Curtain in folds, drawn to one side of a window. The rail is at y = 0 and z runs along it. */
export function curtain(
  d: Draft,
  z: number,
  half: number,
  long: number,
  tint: Vec3,
  striped = false,
): void {
  const folds = Math.max(3, Math.round(half * 14));
  const across = folds * 4;
  const paint = (by: number) => (): void => cloth(d, shade(tint, by), striped);
  d.sheet(
    across,
    3,
    0.004,
    (i, j, p) => {
      const t = i / across;
      const [high = 0, tied = 1] = between(FALL, j);
      p[0] = Math.sin(t * folds * TAU) * 0.035 * (1 - j * 0.06);
      p[1] = -long * high;
      p[2] = z + (1 - t * 2) * half * tied;
      p[3] = t * folds * 0.1;
      p[4] = p[1]!;
    },
    paint(1),
    paint(0.85),
  );
}

/** Rail of brass for curtains. */
export function curtainRail(d: Draft, half: number): void {
  brass(d);
  rod(d, [0, 0.02, -half], [0, 0.02, half], 0.012, 7);
  iron(d);
  for (const b of [-half + 0.1, half - 0.1]) rod(d, [-0.1, 0.02, b], [0, 0.02, b], 0.008, 5);
}

/** Folded cloths in a pile, such as towels or blankets. */
export function foldedPile(
  d: Draft,
  x: number,
  y: number,
  z: number,
  [hx, hz]: Vec2,
  tints: readonly Vec3[],
  thick = 0.045,
): void {
  tints.forEach((tint, k) => {
    cloth(d, tint, k % 2 === 1);
    slab(
      d,
      x,
      y + k * thick,
      z,
      hx - (k % 2) * 0.006,
      y + (k + 1) * thick - 0.002,
      hz - (k % 3) * 0.006,
      0.02 * (k % 2),
      {
        bevel: thick * 0.42,
      },
    );
  });
}

/** The colours of a patchwork that goes on for ever, each a little different. */
export const patches =
  (tints: readonly Vec3[] = [...ACCENTS, CREAM, LINEN], missing?: readonly [number, number]) =>
  (i: number, j: number): Vec3 | undefined => {
    if (missing && missing[0] === i && missing[1] === j) return undefined;
    const tint = tints[(i * 2 + j * 3 + ((i * j) % 3)) % tints.length]!;
    return shade(tint, 0.82 + ((i * 7 + j * 11) % 5) * 0.08);
  };

/** Round seat full of wool. */
export const pouf = (x: number, z: number, tint: Vec3): Piece => ({
  x,
  z,
  solid: { hx: 0.24, hz: 0.24, top: 0.4, walkable: true },
  draw(d) {
    puff(d, [0, 0.2, 0], [1, 0, 0], [0, 0, 1], [0.3, 0.3, 0.2], tint, false, 0.95);
    cloth(d, shade(tint, 0.8));
    d.tube(hoop(0, 0.21, 0, 0.3, 20), 0.008, 4);
  },
});
