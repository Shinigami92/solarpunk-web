import type { Crossing } from '../plan/crossings.ts';
import { clamp, lerp, type Random } from '../random.ts';
import { grow } from '../street/green.ts';
import { boards, brass, coolLine, glow, shell, soil, warmLine } from '../street/kinds.ts';
import { ball, bulb, lathe, line, pole } from '../street/shapes.ts';
import { slats } from '../street/small.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { PLANT_SIZE } from '../vegetation/kinds.ts';
import { type Cut, drawDoorsteps, fine, loft, mirror, steps } from './craft.ts';
import { halfAt, LOOKOUT, MAST, mastSide, mastTop, wayAt } from './shape.ts';

/** Where the cables lie on the masts, and how high they are above the walkway in the middle. */
const SADDLE = 0.8;
const SAG = 1.5;
const FOOT = 1.1;
/** Distance between two hangers. */
const PITCH = 1.45;
/** Distance from the ends of the walkway to where the horns hold the cables. */
const TIED = 0.09;

/** A long walkway on two cables, between masts that close like the buds of a flower. */
export function buildHanging(d: Draft, rng: Random, c: Crossing): void {
  const level = (x: number): number => wayAt(c, x);
  const half = (x: number): number => halfAt(c, x);
  // The middle is wider and needs smaller steps.
  const xs = [
    ...steps(c.start, -4.7, d.by(9, 6, 4, 2)).slice(0, -1),
    ...steps(-4.7, -1.9, d.by(6, 3, 1, 1)),
    ...steps(1.9, 4.7, d.by(6, 3, 1, 1)),
    ...steps(4.7, c.end, d.by(9, 6, 4, 2)).slice(1),
  ];
  boards(d, c.seed);
  loft(
    d,
    xs,
    (x) => [
      [-half(x), 0],
      [half(x), 0],
    ],
    level,
    { turn: true },
  );
  shell(d, c.seed);
  // The deck is as thin as a blade: a white edge that runs down to a keel.
  loft(
    d,
    xs,
    (x) => {
      const w = half(x);
      const right: Cut[] =
        d.lod > 1
          ? [
              [w, 0.06],
              [w + 0.1, -0.06],
              [0, -0.42],
            ]
          : [
              [w, -0.01],
              [w, 0.07],
              [w + 0.08, 0.08],
              [w + 0.14, 0],
              [w * 0.72, -0.24],
              [w * 0.3, -0.4],
              [0, -0.43],
            ];
      return [...right, ...mirror(right).slice(1)];
    },
    level,
    { dark: (t) => 1 - 0.45 * Math.sin(t * Math.PI) },
  );
  if (d.lod < 2) {
    for (const side of [1, -1]) {
      coolLine(d);
      const cuts = (x: number): Cut[] => [
        [half(x) + 0.125, -0.022],
        [half(x) + 0.07, -0.055],
      ];
      loft(d, xs, (x) => (side > 0 ? cuts(x) : mirror(cuts(x))), level);
    }
  }
  for (const x of [-MAST.x, MAST.x]) mast(d, c, x);
  for (const side of [1, -1] as const) {
    cable(d, c, side);
    rail(d, c, side, xs);
  }
  anchors(d, c);
  drawDoorsteps(d, c, [0.5, 0.9, 1.1]);
  lookout(d, rng, c);
}

/** Point of a cable. Beyond the masts it runs straight down to the ends of the walkway. */
function onCable(c: Crossing, x: number, side: 1 | -1): Vec3 {
  const top = lerp(FOOT, mastTop(c), SADDLE);
  const wide = mastSide(c, SADDLE) + 0.02;
  const away = Math.abs(x);
  if (away <= MAST.x) {
    const t = away / MAST.x;
    const low = wayAt(c, 0) + SAG;
    return [x, lerp(low, top, t * t), side * lerp(halfAt(c, 0) + 0.1, wide, Math.min(1, t * 2.2))];
  }
  const end = x < 0 ? c.start + TIED : c.end - TIED;
  const t = (away - MAST.x) / (Math.abs(end) - MAST.x);
  // Its own weight bends it a little.
  const y = lerp(top, wayAt(c, end) + 0.95, t) - Math.sin(t * Math.PI) * 0.3;
  return [x, y, side * lerp(wide, c.width / 2 + 0.16, t)];
}

function mast(d: Draft, c: Crossing, x: number): void {
  const top = mastTop(c);
  const lean = x < 0 ? -1 : 1;
  // Even steps around the bend where it closes
  const at = [
    ...steps(0, 0.5, d.by(5, 3, 2, 1)).slice(0, -1),
    ...steps(0, 1, d.by(13, 7, 4, 3)).map((t) => 0.5 + 0.5 * Math.sin((t * Math.PI) / 2)),
  ];
  const n = at.length - 1;
  const place = (t: number, side: number): Vec3 => [
    x + lean * 0.5 * t * t,
    lerp(FOOT, top, t),
    side * mastSide(c, t),
  ];
  for (const side of [1, -1]) {
    shell(d);
    d.tube(
      at.map((t) => place(t, side)),
      (t) => lerp(MAST.half, 0.085, at[Math.round(t * n)]!),
      d.by(10, 6, 4, 3),
    );
    if (d.lod > 1) continue;
    // A round foot on the quay
    const foot = place(0, side);
    lathe(
      d,
      foot[0],
      foot[2],
      [
        [0.62, FOOT - 0.4],
        [0.62, FOOT + 0.42],
        [0.55, FOOT + 0.5],
        [0.36, FOOT + 0.58],
        [0.3, FOOT + 0.9],
      ],
      d.by(16, 8, 4, 4),
      { plain: true },
    );
    fine(d, () => {
      warmLine(d);
      const inner = at.slice(3).map((t) => place(t, side));
      const last = inner.length - 1;
      d.grid(1, last, false, (i, j, p) => {
        const [px, py, pz] = inner[j]!;
        const [, by, bz] = inner[Math.max(0, j - 1)]!;
        const [, ay, az] = inner[Math.min(last, j + 1)]!;
        const l = Math.hypot(ay - by, az - bz) || 1;
        const r = lerp(MAST.half, 0.085, at[j + 3]!) * 1.03;
        // Two short cords on the inner side, turned to the walkway
        const turn = (i ? -1 : 1) * side * 0.16;
        p[0] = px + Math.sin(turn) * r;
        // The inner side turns down where the mast bends to the middle.
        p[1] = py + ((side * (az - bz)) / l) * Math.cos(turn) * r;
        p[2] = pz - ((side * (ay - by)) / l) * Math.cos(turn) * r;
      });
    });
  }
  if (d.lod > 2) return;
  // The bar below the walkway that carries it, and the saddles of the cables.
  const low = wayAt(c, x) - 0.52;
  const t = (low - FOOT) / (top - FOOT);
  d.tube(
    [place(t, -1), place(t, 1)].map(([px, , pz]): Vec3 => [px, low, pz]),
    0.13,
    d.by(8, 5, 3, 3),
  );
  if (d.lod > 1) return;
  brass(d);
  for (const side of [1, -1]) {
    const [px, py, pz] = place(SADDLE, side);
    ball(d, px, py, pz, 0.21, d.by(10, 6, 4, 4));
  }
  const [px, py] = place(1, 0);
  lathe(
    d,
    px,
    0,
    [
      [0.05, py - 0.1],
      [0.12, py - 0.1],
      [0.16, py + 0.06],
      [0.1, py + 0.12],
    ],
    d.by(10, 6, 4, 4),
  );
  lathe(
    d,
    px,
    0,
    [
      [0.05, py + 0.5],
      [0.02, py + 0.62],
      [0, py + 1.1],
    ],
    5,
  );
  glow(d);
  if (d.lod === 0) ball(d, px, py + 0.33, 0, 0.24, 12);
  else bulb(d, px, py + 0.33, 0, 0.24);
}

/** One of both cables with its hangers and a chain of small lights. */
function cable(d: Draft, c: Crossing, side: 1 | -1): void {
  brass(d);
  const n = d.by(26, 14, 8, 6);
  const m = d.by(5, 3, 1, 1);
  const xs = [
    ...steps(c.start + TIED, -MAST.x, m).slice(0, -1),
    ...steps(-MAST.x, MAST.x, n),
    ...steps(MAST.x, c.end - TIED, m).slice(1),
  ];
  pole(
    d,
    xs.map((x) => onCable(c, x, side)),
    d.by(0.042, 0.045, 0.06, 0.08),
    d.by(5, 4, 3, 3),
    [0, 0, 1],
  );
  if (d.lod > 1) return;
  const count = Math.floor((MAST.x - 0.5) / PITCH);
  for (let k = -count; k <= count; k++) {
    const x = k * PITCH;
    const [, y, z] = onCable(c, x, side);
    const foot: Vec3 = [x, wayAt(c, x) + 0.05, side * (halfAt(c, x) + 0.09)];
    shell(d);
    d.tube([foot, [x, y, z]], d.by(0.013, 0.018, 0.02, 0.02), 3);
    if (d.lod > 0 || k % 2) continue;
    glow(d);
    ball(d, x, y - 0.13, lerp(z, foot[2], 0.13 / Math.max(0.5, y - foot[1])), 0.055, 8, 1.2);
  }
}

/** Handrail on slim posts with a fine net of white lines. */
function rail(d: Draft, c: Crossing, side: 1 | -1, xs: readonly number[]): void {
  const at = xs.filter((x) => x > c.start + 0.3 && x < c.end - 0.3);
  const place = (x: number, h: number): Vec3 => [
    x,
    wayAt(c, x) + h,
    // It leans out, which makes the walkway feel wider.
    side * (halfAt(c, x) + 0.05 + h * 0.07),
  ];
  brass(d, c.seed);
  pole(
    d,
    at.map((x) => place(x, 1.03)),
    d.by(0.034, 0.036, 0.045, 0.05),
    d.by(5, 4, 3, 3),
    [0, 0, 1],
  );
  if (d.lod > 0) return;
  for (const x of [at[0]!, at.at(-1)!]) {
    const [px, py, pz] = place(x, 1.03);
    ball(d, px, py, pz, 0.055, 8);
  }
  shell(d);
  const count = Math.round((c.end - c.start - 0.8) / PITCH);
  const posts = steps(at[0]!, at.at(-1)!, count);
  for (const x of posts) d.tube([place(x, 0.02), place(x, 1.02)], 0.017, 4);
  fine(d, () => {
    shell(d);
    for (const h of [0.28, 0.54, 0.8]) {
      pole(
        d,
        at.map((x) => place(x, h)),
        0.0065,
        3,
        [0, 0, 1],
      );
    }
  });
}

/** White horns at both ends hold the cables. */
function anchors(d: Draft, c: Crossing): void {
  if (d.lod > 2) return;
  for (const end of [-1, 1] as const) {
    for (const side of [-1, 1] as const) {
      const x = end < 0 ? c.start + 0.25 : c.end - 0.25;
      const y = wayAt(c, x);
      const z = side * (c.width / 2 + 0.16);
      shell(d);
      const n = d.by(8, 4, 2, 1);
      d.tube(
        steps(0, 1, n).map((t): Vec3 => [
          x + end * 0.22 * Math.sin(t * Math.PI * 0.9),
          lerp(y - 0.6, y + 1.3, t),
          z,
        ]),
        (t) => lerp(0.2, 0.07, t ** 0.8),
        d.by(10, 6, 4, 3),
      );
      if (d.lod > 1) continue;
      brass(d);
      lathe(
        d,
        x + end * 0.07,
        z,
        [
          [0.075, y + 1.28],
          [0.1, y + 1.33],
          [0.06, y + 1.36],
        ],
        d.by(8, 5, 4, 4),
      );
      glow(d);
      if (d.lod === 0) ball(d, x + end * 0.07, y + 1.47, z, 0.12, 10);
      else bulb(d, x + end * 0.07, y + 1.47, z, 0.12);
    }
  }
}

/** Two benches back to back with the river, and flowers beside them. */
function lookout(d: Draft, rng: Random, c: Crossing): void {
  if (d.lod > 1) return;
  const y = wayAt(c, 0);
  const wide = halfAt(c, 0);
  for (const side of [1, -1] as const) {
    const back = side * (wide - 0.05);
    slats(d, line(side * 1.3, back, -side * 1.3, back), 1, 0, 0.44, y + 0.44, c.seed);
    shell(d);
    for (const x of [-1.05, 1.05]) {
      d.block(x, y, back - side * 0.22, 0.04, y + 0.39, 0.17);
    }
    for (const way of [-1, 1]) {
      const x = way * (LOOKOUT.half - 1.32);
      const z = side * (halfAt(c, x) - 0.27);
      const n = d.by(14, 7, 4, 4);
      shell(d);
      lathe(
        d,
        x,
        z,
        [
          [0.15, y],
          [0.23, y + 0.16],
          [0.26, y + 0.36],
          [0.27, y + 0.42],
          [0.235, y + 0.43],
          [0.22, y + 0.36],
        ],
        n,
        { plain: true },
      );
      soil(d, rng.next());
      lathe(
        d,
        x,
        z,
        [
          [0.23, y + 0.37],
          [0, y + 0.4],
        ],
        n,
      );
      const kind = way * side > 0 ? 'lavender' : 'daisy';
      const { radius, height } = PLANT_SIZE[kind];
      const scale = clamp(0.36 / radius, 0.3, 1);
      grow(d, rng, kind, x, y + 0.4, z, scale, clamp(0.5 / (height * scale), 0.7, 1.5));
    }
  }
}
