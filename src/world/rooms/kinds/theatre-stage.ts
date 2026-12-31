import { orb, rope, slab } from '../../street/craft.ts';
import { boards, brass, wood } from '../../street/kinds.ts';
import { curve, face, lathe, pole, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { candle } from './bath-things.ts';
import { sheetOn, starOf } from './theatre-flat.ts';
import { GOLD, INK, painted, times } from './theatre-heads.ts';
import { posed } from './workshop-things.ts';

/** The house of the puppets: a stage with a front, curtains and lights. It looks along x. */

export interface Stage {
  /** Half width of the opening, and of the whole front. */
  half: number;
  side: number;
  /** Height of the boards, where the arch begins, its highest point, and the top of the front. */
  floor: number;
  spring: number;
  crown: number;
  top: number;
  /** From the wall to the front, and how far the boards reach out of it. */
  depth: number;
  apron: number;
}

const THICK = 0.07;

/** Outline of the opening, from the lower left corner over the arch to the right one. */
const opening = ({ half, floor, spring, crown }: Stage, n: number): Vec2[] => [
  [-half, floor],
  [-half, (floor + spring) / 2],
  ...Array.from({ length: n + 1 }, (_, k): Vec2 => {
    const a = Math.PI * (1 - k / n);
    return [Math.cos(a) * half, spring + Math.sin(a) ** 0.75 * (crown - spring)];
  }),
  [half, (floor + spring) / 2],
  [half, floor],
];

/** The same number of points on the edge of the front. */
const outside = ({ side, floor, spring, top }: Stage, n: number): Vec2[] => [
  [-side, floor],
  [-side, (floor + spring) / 2],
  ...Array.from({ length: n + 1 }, (_, k): Vec2 => {
    const q = k / n;
    if (q <= 0.25) return [-side, spring + (top - spring) * q * 4];
    if (q >= 0.75) return [side, spring + (top - spring) * (1 - q) * 4];
    return [-side + (q - 0.25) * 4 * side, top];
  }),
  [side, (floor + spring) / 2],
  [side, floor],
];

/** Box of the stage with a painted front. u runs to the right as seen from the seats. */
export function house(
  d: Draft,
  s: Stage,
  tint: Vec3,
  rim: Vec3,
  panel: Vec3,
  lining: Vec3 = [0.035, 0.03, 0.05],
): void {
  const { side, floor, top, depth, apron, half } = s;
  const n = 16;
  const [inner, outer] = [opening(s, n), outside(s, n)];
  const at = ([u, v]: Vec2, x: number): Vec3 => [x, v, -u];
  painted(d, tint);
  for (let k = 0; k < inner.length - 1; k++) {
    const [a, b, c, e] = [inner[k]!, inner[k + 1]!, outer[k + 1]!, outer[k]!];
    painted(d, tint);
    d.quad(at(a, depth), at(b, depth), at(c, depth), at(e, depth));
    // Reveal of the opening
    painted(d, rim);
    d.quad(at(a, depth - THICK), at(b, depth - THICK), at(b, depth), at(a, depth));
  }
  // Moulding along the opening
  d.use('brass', [1, 0.86, 0.5], 0.1, 0.3);
  pole(
    d,
    inner.map((p) => at([p[0] * 1.012, p[1] + 0.01], depth + 0.012)),
    0.026,
    6,
  );
  // Sides and roof, which can be seen from the aisles
  painted(d, times(tint, 0.8));
  d.quad([0, 0, side], [depth, 0, side], [depth, top, side], [0, top, side]);
  d.quad([depth, 0, -side], [0, 0, -side], [0, top, -side], [depth, top, -side]);
  d.quad([0, top, -side], [0, top, side], [depth, top, side], [depth, top, -side]);
  // Cloth on the inside
  d.use('fabric', lining, 0.1, 0.05);
  d.quad(
    [0.02, floor, half + 0.24],
    [0.02, top, half + 0.24],
    [depth - THICK, top, half + 0.24],
    [depth - THICK, floor, half + 0.24],
  );
  d.quad(
    [0.02, top, -half - 0.24],
    [0.02, floor, -half - 0.24],
    [depth - THICK, floor, -half - 0.24],
    [depth - THICK, top, -half - 0.24],
  );
  d.quad(
    [depth - THICK, top - 0.05, -half - 0.24],
    [depth - THICK, top - 0.05, half + 0.24],
    [0.02, top - 0.05, half + 0.24],
    [0.02, top - 0.05, -half - 0.24],
  );
  // Boards, and the front below them
  boards(d);
  const planks = 5;
  for (let k = 0; k < planks; k++) {
    const x0 = ((depth + apron) * k) / planks;
    const x1 = ((depth + apron) * (k + 1)) / planks - 0.006;
    d.use('beam', [1.02, 0.82, 0.62], 0.25, (k * 0.37) % 1);
    d.quad([x0, floor, -side], [x0, floor, side], [x1, floor, side], [x1, floor, -side]);
  }
  const face0 = depth + apron;
  wood(d, 0.3);
  slab(d, face0 - 0.02, floor - 0.06, 0, 0.045, floor + 0.012, side + 0.03, 0, { bevel: 0.012 });
  slab(d, face0 - 0.03, 0, 0, 0.04, 0.1, side + 0.02, 0, { bevel: 0.01 });
  painted(d, times(tint, 0.85));
  d.quad(
    [face0 - 0.04, 0.1, side],
    [face0 - 0.04, 0.1, -side],
    [face0 - 0.04, floor - 0.06, -side],
    [face0 - 0.04, floor - 0.06, side],
  );
  for (const b of [1, -1]) {
    const [x0, x1] = b > 0 ? [depth, face0 - 0.04] : [face0 - 0.04, depth];
    d.quad([x0, 0, b * side], [x1, 0, b * side], [x1, floor, b * side], [x0, floor, b * side]);
  }
  const fields = Math.round(side / 0.45);
  const w = (side * 2) / fields;
  for (let k = 0; k < fields; k++) {
    const u = -side + (k + 0.5) * w;
    painted(d, rim);
    slab(d, face0 - 0.036, 0.17, -u, 0.012, floor - 0.13, w / 2 - 0.05, 0, { bevel: 0.006 });
    painted(d, panel);
    slab(d, face0 - 0.03, 0.21, -u, 0.012, floor - 0.17, w / 2 - 0.09, 0, { bevel: 0.006 });
    const p = sheetOn(d, face0 - 0.0175, (floor + 0.04) / 2, -u);
    p.area(k % 2 ? GOLD : rim, starOf(0, 0, 0.12, 0, k % 2 ? 8 : 5));
  }
}

/** Half of a curtain that is tied back to its side. `way` is the side it hangs on: 1 is z. */
export function drape(
  d: Draft,
  {
    x,
    from,
    to,
    top,
    low,
    tie = 0.58,
    tight = 0.3,
    folds = 7,
    tint,
    hem,
  }: {
    x: number;
    /** Where it is fixed, and how far it reaches at the top. */
    from: number;
    to: number;
    top: number;
    low: number;
    /** Where the cord is, counted from the top, and how wide the cloth is there. */
    tie?: number;
    tight?: number;
    folds?: number;
    tint: (u: number, t: number) => Vec3;
    hem?: Vec3;
  },
): void {
  const across = folds * 6;
  const rows = 14;
  const width = (t: number): number => {
    if (t < tie) {
      const q = t / tie;
      return 1 - (1 - tight) * q ** 2.2;
    }
    const q = (t - tie) / (1 - tie);
    return tight + 0.2 * Math.sin(q * 1.5);
  };
  const back = to > from;
  d.use('fabric', [1, 1, 1], 0.1, 0.05);
  d.grid(
    across,
    rows,
    false,
    (i, j, p) => {
      const t = j / rows;
      const u = back ? i / across : 1 - i / across;
      const w = width(t);
      const deep = 0.032 + 0.028 * (1 - w);
      p[0] = x + Math.sin(u * folds * TAU) * deep + 0.05 * Math.sin(Math.PI * t) * u;
      p[1] = top - (top - low) * t - 0.1 * (1 - w) * u * (t < tie ? 1 : 0.3);
      p[2] = from + (to - from) * u * w;
      p[3] = u * Math.abs(to - from) * 1.6;
      p[4] = p[1]!;
      // Deep folds are dark.
      p[5] = 0.72 + 0.28 * Math.sin(u * folds * TAU);
    },
    (i, j) => {
      const u = back ? i / across : 1 - i / across;
      return hem && j === rows ? hem : tint(u, j / rows);
    },
    true,
  );
  // The cord with its tassel
  const y = top - (top - low) * tie - 0.02;
  const wide = (to - from) * tight;
  d.use('plaster', GOLD, 0.1, 0.4);
  d.tube(
    [
      [x - 0.02, y + 0.09, from],
      [x + 0.075, y + 0.03, from + wide * 0.3],
      [x + 0.1, y - 0.03, from + wide * 0.7],
      [x + 0.06, y - 0.06, from + wide * 1.04],
    ],
    0.014,
    5,
  );
  tassel(d, [x + 0.11, y - 0.03, from + wide * 0.62], 0.17);
}

export function tassel(d: Draft, [x, y, z]: Vec3, long: number): void {
  d.use('plaster', GOLD, 0.1, 0.4);
  lathe(
    d,
    x,
    z,
    [
      [long * 0.17, y - long],
      [long * 0.13, y - long * 0.55],
      [long * 0.05, y - long * 0.42],
      [long * 0.12, y - long * 0.3],
      [long * 0.05, y - long * 0.16],
      [0, y],
    ],
    8,
    { plain: true },
  );
}

/** Short curtain in bows along the top of the opening. */
export function valance(
  d: Draft,
  x: number,
  half: number,
  top: number,
  drop: number,
  bows: number,
  tint: Vec3,
  second = tint,
): void {
  const n = 12;
  const wide = (half * 2) / bows;
  for (let k = 0; k < bows; k++) {
    const z0 = half - k * wide;
    const deep = drop * (1 - 0.3 * Math.sin(((k + 0.5) / bows) * Math.PI));
    d.use('fabric', [1, 1, 1], 0.1, 0.05);
    d.grid(
      n,
      7,
      false,
      (i, j, p) => {
        const u = i / n;
        const t = j / 7;
        const sag = 0.42 + 0.58 * Math.sin(u * Math.PI);
        p[0] = x + 0.035 * Math.sin(u * Math.PI) + 0.02 * Math.sin(t * 15) * Math.sin(u * Math.PI);
        p[1] = top - t * deep * sag;
        p[2] = z0 - (1 - u) * wide;
        p[3] = u * wide;
        p[4] = p[1]!;
        p[5] = 0.8 + 0.2 * Math.sin(t * 15);
      },
      (_, j) => (j === 7 ? GOLD : k % 2 ? second : tint),
      true,
    );
    if (k > 0) tassel(d, [x + 0.03, top - deep * 0.4, z0], 0.15);
  }
}

/** Lights along the edge of the boards. Their shells keep them out of the eyes of the guests. */
export function footlights(
  d: Draft,
  x: number,
  y: number,
  half: number,
  count: number,
  bulbs: boolean,
): void {
  for (let k = 0; k < count; k++) {
    const z = -half + ((k + 0.5) / count) * half * 2;
    const own = d.at(x, y, z, 0);
    const r = 0.085;
    const shell = (way: 1 | -1): void => {
      own.use('brass', way > 0 ? [1, 0.84, 0.5] : [1.3, 1.1, 0.7], 0.1, 0.3);
      own.grid(10, 4, false, (i, j, p) => {
        const a = (i / 10 - 0.5) * Math.PI * way;
        const b = (j / 4) * 1.45;
        const q = r * Math.cos(b) * (1 + (i % 2 ? 0.05 : -0.03)) * (way > 0 ? 1 : 0.94);
        p.set([
          Math.cos(a) * q * 0.7 + 0.01,
          Math.sin(b) * r * 1.5,
          -Math.sin(a) * q,
          i * 0.1,
          j * 0.1,
        ]);
      });
    };
    shell(1);
    shell(-1);
    if (bulbs) {
      brass(own);
      lathe(
        own,
        -0.015,
        0,
        [
          [0.02, 0],
          [0.02, 0.03],
          [0.014, 0.035],
        ],
        7,
        { plain: true },
      );
      own.use('emissive', [1, 0.82, 0.5], 0, 0.9);
      orb(own, -0.015, 0.062, 0, 0.03, { sides: 8, rows: 6 });
    } else candle(own, -0.015, 0, 0, 0.075, 0.02);
  }
}

/** Pulley of wood with a wheel in it, through which a rope runs. */
export function block(d: Draft, [x, y, z]: Vec3, size: number): void {
  posed(
    d,
    [x, y, z],
    [0, 0, -1],
    [0, 1, 0],
    (own) => {
      for (const s of [-1, 1]) {
        own.use('beam', [1, 0.76, 0.52], 0.15, 0.4);
        const edge = Array.from({ length: 14 }, (_, i): Vec3 => {
          const t = (i / 14) * TAU;
          return [Math.cos(t) * 0.34, Math.sin(t) * 0.5, s * 0.17];
        });
        face(own, edge, 0, 0, s);
        for (let i = 0; i < 14; i++) {
          const [a, b] = [edge[i]!, edge[(i + 1) % 14]!];
          const inner = (p: Vec3): Vec3 => [p[0], p[1], s * 0.08];
          if (s > 0) own.quad(inner(a), inner(b), b, a);
          else own.quad(inner(b), inner(a), a, b);
        }
      }
      brass(own);
      orb(own, 0, 0, 0.17, 0.08, { sides: 8, rows: 3 });
      own.use('iron', [0.4, 0.4, 0.42], 0.2, 0.4);
      own.tube(
        Array.from({ length: 13 }, (_, i): Vec3 => [
          Math.cos((i / 12) * TAU) * 0.24,
          Math.sin((i / 12) * TAU) * 0.24,
          0,
        ]),
        0.07,
        5,
      );
    },
    size,
  );
}

/** Rope that sags between two points. */
export function line(d: Draft, a: Vec3, b: Vec3, sag: number, r = 0.012): void {
  rope(d);
  const middle: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2];
  d.tube(sag ? curve([a, middle, b], 8) : [a, b], r, 5);
}

/** Lantern of a ship: glass in a cage of brass. */
export function shipLantern(
  d: Draft,
  x: number,
  y: number,
  z: number,
  size: number,
  tint: Vec3 = [1, 0.72, 0.36],
): void {
  posed(
    d,
    [x, y, z],
    [1, 0, 0],
    [0, 1, 0],
    (own) => {
      own.use('emissive', tint, 0, 0.9);
      lathe(
        own,
        0,
        0,
        [
          [0.3, 0.16],
          [0.36, 0.45],
          [0.3, 0.74],
        ],
        12,
        { plain: true },
      );
      brass(own);
      lathe(
        own,
        0,
        0,
        [
          [0.4, 0],
          [0.42, 0.04],
          [0.42, 0.13],
          [0.32, 0.17],
        ],
        12,
        { plain: true },
      );
      lathe(
        own,
        0,
        0,
        [
          [0.36, 0.72],
          [0.44, 0.76],
          [0.4, 0.82],
          [0.18, 0.98],
          [0.2, 1.05],
          [0, 1.1],
        ],
        12,
        { plain: true },
      );
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        own.tube(
          [
            [Math.cos(a) * 0.38, 0.12, Math.sin(a) * 0.38],
            [Math.cos(a) * 0.42, 0.45, Math.sin(a) * 0.42],
            [Math.cos(a) * 0.38, 0.78, Math.sin(a) * 0.38],
          ],
          0.018,
          4,
        );
      }
      own.tube(
        Array.from({ length: 13 }, (_, k): Vec3 => [
          Math.cos((k / 12) * TAU) * 0.43,
          0.45,
          Math.sin((k / 12) * TAU) * 0.43,
        ]),
        0.018,
        4,
      );
      own.tube(
        Array.from({ length: 9 }, (_, k): Vec3 => [
          Math.cos((k / 8) * Math.PI) * 0.17,
          1.02 + Math.sin((k / 8) * Math.PI) * 0.2,
          0,
        ]),
        0.022,
        5,
      );
    },
    size,
  );
}

/** Face of the moon or the sun in the middle above the opening. */
export function crest(d: Draft, x: number, y: number, r: number, sun: boolean): void {
  const p = sheetOn(d, x, y, 0, r, { step: 0.004 });
  const body: Vec3 = sun ? [0.97, 0.68, 0.18] : [0.96, 0.88, 0.64];
  if (sun) p.area([0.86, 0.36, 0.1], starOf(0, 0, 1.45, 0, 14));
  else p.area(GOLD, starOf(0, 0, 1.5, 0, 9));
  p.oval(body, 0, 0, 1, 1, 0, 26);
  for (const s of [-1, 1]) {
    p.oval([0.92, 0.5, 0.3], s * 0.5, -0.2, 0.17, 0.12, 0, 10);
    const lid = (low: boolean): Vec2[] =>
      Array.from({ length: 7 }, (_, i): Vec2 => {
        const t = (i / 6 - 0.5) * 2;
        return [s * 0.36 + t * 0.2, 0.18 + (low ? -1 : 1) * 0.1 * (1 - t * t)];
      });
    p.line(INK, lid(!sun), 0.035);
  }
  p.line(
    INK,
    Array.from({ length: 9 }, (_, i): Vec2 => {
      const t = (i / 8 - 0.5) * 2;
      return [t * 0.4, -0.42 + 0.16 * t * t];
    }),
    0.035,
  );
  p.area(times(body, 0.82), [
    [-0.09, -0.12],
    [0.1, -0.12],
    [0.02, 0.16],
  ]);
}
