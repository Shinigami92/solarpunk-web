import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { bush } from '../towers/foliage.ts';
import {
  basket,
  bolt,
  boltRing,
  chalk,
  fine,
  iron,
  leather,
  nut,
  orb,
  piece,
  plank,
  rod,
  rope,
  rubber,
  slab,
  slate,
  steel,
  strokes,
} from './craft.ts';
import { blooms, loaf } from './goods.ts';
import { grow, mixture, row, wreath } from './green.ts';
import { boards, brass, coolLine, glow, shell, soil, warmLine, wood } from './kinds.ts';
import {
  ball,
  bar,
  curve,
  disc,
  face,
  hoop,
  lathe,
  line,
  pillow,
  pole,
  sweep,
  TAU,
  type Path,
  type Profile,
} from './shapes.ts';
import { ARM, armsOf } from './signs.ts';

/** Glazes and dyes that return everywhere: teal, coral, sun, sky and plum. */
export const ACCENTS: readonly Vec3[] = [
  [0.16, 0.5, 0.48],
  [0.86, 0.32, 0.2],
  [0.95, 0.62, 0.16],
  [0.3, 0.5, 0.72],
  [0.5, 0.24, 0.4],
];

/** Cross-section of a slat with planed edges, closed from below. */
const slat = (inner: number, outer: number, y0: number, y1: number, r = 0.007): Profile => [
  [inner + r, y0],
  [outer - r, y0],
  [outer, y0 + r],
  [outer, y1 - r],
  [outer - r, y1],
  [inner + r, y1],
  [inner, y1 - r],
  [inner, y0 + r],
  [inner + r, y0],
];

/** Seat made of slats that follows a path. The front looks to the outer side of the path. */
export function slats(
  d: Draft,
  path: Path,
  steps: number,
  inner: number,
  outer: number,
  y: number,
  seed: number,
): void {
  const count = d.by(5, 1, 1, 1);
  const pitch = (outer - inner) / count;
  if (d.lod === 0 && steps > 4) {
    // A curved seat needs many triangles. One low board stays for the distance.
    wood(d, seed);
    sweep(d, path, steps, bar(inner + 0.012, outer - 0.03, y - 0.049, y - 0.034), { caps: false });
    fine(d, () => seatSlats(d, path, steps * 2, inner, pitch, count, y, seed));
  } else seatSlats(d, path, steps, inner, pitch, count, y, seed);
}

function seatSlats(
  d: Draft,
  path: Path,
  steps: number,
  inner: number,
  pitch: number,
  count: number,
  y: number,
  seed: number,
): void {
  for (let k = 0; k < count; k++) {
    // Every slat comes from another board.
    wood(d, (seed + k * 0.23) % 1);
    const from = inner + pitch * k;
    // The seat dips a little in the middle.
    const top = y - Math.sin(((k + 0.5) / count) * Math.PI) * 0.025;
    if (d.lod > 0) sweep(d, path, steps, bar(from, from + pitch, y - 0.05, top), { caps: false });
    else sweep(d, path, steps, slat(from, from + pitch - 0.018, y - 0.05, top), { sharp: false });
  }
}

/** Leaning back of a bench, carried by slim brass arms. */
export function backrest(
  d: Draft,
  path: Path,
  steps: number,
  out: number,
  y: number,
  seed: number,
  /** Whether the arms belong to it. Some benches have their own frame. */
  carried = false,
): void {
  const count = d.by(3, 1, 1, 1);
  const at = (h: number): number => out - (h - y) * 0.26;
  for (let k = 0; k < count; k++) {
    wood(d, (seed + 0.4 + k * 0.31) % 1);
    const low = y + 0.12 + k * 0.12;
    const high = low + (count === 1 ? 0.34 : 0.1);
    const soft = d.lod ? 0 : 0.006;
    const profile: Profile = d.lod
      ? [
          [at(low), low],
          [at(high), high],
          [at(high) - 0.028, high],
          [at(low) - 0.028, low],
        ]
      : [
          [at(low) - 0.004, low],
          [at(low + soft), low + soft],
          [at(high - soft), high - soft],
          [at(high) - 0.004, high],
          [at(high) - 0.024, high],
          [at(high - soft) - 0.028, high - soft],
          [at(low + soft) - 0.028, low + soft],
          [at(low) - 0.024, low],
          [at(low) - 0.004, low],
        ];
    sweep(d, path, steps, profile, { sharp: d.lod > 0, caps: d.lod === 0 });
  }
  if (d.lod > 0 || carried) return;
  const arms = Math.max(2, Math.round(steps / 4) + 1);
  for (let k = 0; k < arms; k++) {
    const t = 0.1 + (0.8 * k) / (arms - 1);
    const [x, z] = path(t);
    const [bx, bz] = path(t + 0.01);
    const l = Math.hypot(bx - x, bz - z) || 1;
    const ox = -(bz - z) / l;
    const oz = (bx - x) / l;
    const p = (o: number, h: number): Vec3 => [x + ox * o, h, z + oz * o];
    brass(d);
    // Flat bars, bent once and screwed to every slat
    plank(d, p(out + 0.2, y - 0.056), p(out - 0.045, y - 0.05), 0.034, 0.009);
    plank(d, p(out - 0.04, y - 0.052), p(at(y + 0.47) - 0.034, y + 0.47), 0.034, 0.009, [
      ox,
      0.26,
      oz,
    ]);
    for (const h of [0.17, 0.29, 0.41])
      bolt(d, p(at(y + h) + 0.001, y + h), [ox, 0.26, oz], 0.0085);
  }
}

const FOOT: Profile = [
  [0.13, -0.4],
  [0.13, 0.04],
  [0.17, 0.18],
  [0.29, 0.33],
  [0.3, 0.385],
  [-0.24, 0.385],
  [-0.23, 0.33],
  [-0.12, 0.18],
  [-0.08, 0.04],
  [-0.08, -0.4],
];

/** Screws hold every slat of a seat on its support. */
function seatBolts(d: Draft, x: number, z: number): void {
  brass(d);
  for (let k = 0; k < 5; k++)
    bolt(
      d,
      [x - 0.24 + 0.108 * (k + 0.42), 0.45 - Math.sin(((k + 0.5) / 5) * Math.PI) * 0.025, z],
      [0, 1, 0],
      0.0085,
    );
}

/** Bent steel tubes with round feet and an arm rest. */
function steelFrame(d: Draft, z: number): void {
  iron(d);
  pole(
    d,
    curve(
      [
        [0.25, 0.012, z],
        [0.268, 0.2, z],
        [0.25, 0.375, z],
        [0.1, 0.388, z],
        [-0.12, 0.388, z],
        [-0.235, 0.43, z],
        [-0.29, 0.62, z],
        [-0.365, 0.91, z],
      ],
      16,
    ),
    0.0165,
    6,
    [0, 0, 1],
  );
  pole(
    d,
    curve(
      [
        [-0.1, 0.386, z],
        [-0.22, 0.25, z],
        [-0.28, 0.012, z],
      ],
      7,
    ),
    0.0165,
    6,
    [0, 0, 1],
  );
  fine(d, () => steelFeet(d, z));
}

function steelFeet(d: Draft, z: number): void {
  for (const x of [0.25, -0.28]) {
    lathe(
      d,
      x,
      z,
      [
        [0.048, -0.02],
        [0.048, 0.008],
        [0.042, 0.014],
        [0.024, 0.017],
        [0.018, 0.045],
      ],
      10,
    );
    bolt(d, [x + 0.034, 0.013, z], [0, 1, 0], 0.008);
    bolt(d, [x - 0.034, 0.013, z], [0, 1, 0], 0.008);
  }
  if (z === 0) return;
  const at = z + Math.sign(z) * 0.03;
  d.tube(
    curve(
      [
        [0.262, 0.3, at],
        [0.278, 0.52, at],
        [0.21, 0.635, at],
        [0, 0.648, at],
        [-0.3, 0.655, at],
      ],
      10,
    ),
    0.0125,
    5,
  );
  wood(d, 0.35);
  slab(d, -0.03, 0.658, at, 0.225, 0.684, 0.029, 0, { bevel: 0.008 });
}

/** Trestles of thick timber, joined with wedges. */
function timberFrame(d: Draft, z: number, seed: number): void {
  wood(d, seed + 0.3 + z * 0.1);
  plank(d, [0.27, -0.15, z], [0.2, 0.388, z], 0.075, 0.055, [0, 0, 1], { bevel: 0.007 });
  plank(d, [-0.32, -0.15, z], [-0.2, 0.388, z], 0.075, 0.055, [0, 0, 1], { bevel: 0.007 });
  plank(d, [-0.215, 0.35, z], [-0.372, 0.92, z], 0.06, 0.045, [0, 0, 1], { bevel: 0.007 });
  slab(d, 0.02, 0.335, z, 0.275, 0.4, 0.036, 0, { bevel: 0.007 });
  slab(d, 0, 0.11, z, 0.24, 0.18, 0.024, 0, { bevel: 0.006 });
  iron(d);
  for (const side of [-1, 1]) {
    for (const [x, y] of [
      [0.21, 0.366],
      [-0.205, 0.366],
      [0.245, 0.145],
      [-0.27, 0.145],
    ] as const)
      bolt(d, [x, y, z + side * (y > 0.2 ? 0.0365 : 0.028)], [0, 0, side], 0.012);
  }
}

export function bench(d: Draft, rng: Random, seed: number): void {
  if (d.lod === 2) {
    wood(d);
    d.block(0, -0.2, 0, 0.25, 0.44, 0.95);
    return;
  }
  const kind = rng.int(0, 2);
  const wave = kind === 1 ? 0.13 : 0;
  const steps = kind === 1 ? d.by(14, 3, 1, 1) : 1;
  const path =
    (half: number): Path =>
    (t) => [Math.sin(t * TAU) * wave * (half / 1.02), half - 2 * half * t];
  const light = rng.chance(0.6);
  slats(d, path(1.02), steps, -0.24, 0.3, 0.45, seed);
  if (kind !== 1) backrest(d, path(1.02), steps, -0.22, 0.45, seed, true);
  if (kind === 1 || d.lod > 0) {
    shell(d);
    sweep(d, path(0.8), steps, d.lod ? bar(-0.1, 0.16, -0.3, 0.39) : FOOT, { sharp: false });
    if (d.lod > 0) return;
    (light ? warmLine : coolLine)(d, seed);
    sweep(d, path(0.79), steps, bar(0.286, 0.306, 0.345, 0.362), { caps: false });
    // The slats rest on steel straps.
    iron(d);
    for (const t of [0.14, 0.38, 0.62, 0.86]) {
      const [x, z] = path(1.02)(t);
      fine(d, () => slab(d, x + 0.03, 0.386, z, 0.255, 0.401, 0.022, 0, { bevel: 0.003 }));
      seatBolts(d, x, z);
    }
    return;
  }
  for (const z of [-0.82, 0, 0.82]) {
    const frame = (): void => (kind === 0 ? steelFrame(d, z) : timberFrame(d, z, seed));
    if (z === 0) fine(d, frame);
    else frame();
    seatBolts(d, 0, z);
    brass(d);
    for (const h of [0.62, 0.74, 0.86])
      bolt(d, [-0.219 - (h - 0.45) * 0.26, h, z], [1, 0.26, 0], 0.0085);
  }
  if (kind === 0) {
    // A rod below the seat holds the frames, and a line of light runs in front of it.
    fine(d, () => {
      steel(d);
      d.tube(
        [
          [0.02, 0.34, 0.82],
          [0.02, 0.34, -0.82],
        ],
        0.011,
        5,
      );
    });
    (light ? warmLine : coolLine)(d, seed);
    d.tube(
      [
        [0.24, 0.386, 0.97],
        [0.24, 0.386, -0.97],
      ],
      0.007,
      4,
    );
  }
  if (kind === 2) {
    wood(d, seed + 0.2);
    slab(d, 0, 0.12, 0, 0.022, 0.17, 0.85, 0, { bevel: 0.006 });
  }
}

/** Pebbles that keep the water in the soil, and a sign. */
function dress(d: Draft, rng: Random, h: number, r: number): void {
  for (let k = 0; k < 7; k++) {
    const a = rng.range(0, TAU);
    const tone = rng.range(0.5, 0.95);
    d.use('limestone', [tone, tone * 0.97, tone * 0.9], 0.3, rng.next());
    const size = rng.range(0.022, 0.045);
    orb(d, Math.cos(a) * r * 0.74, h * 0.89, Math.sin(a) * r * 0.74, size, {
      tall: 0.6,
      sides: 6,
      rows: 3,
    });
  }
  label(d, -r * 0.6, h * 0.88, r * 0.38, rng.range(-0.4, 0.4));
}

/** Name of a plant on a small sign of slate. */
function label(d: Draft, x: number, y: number, z: number, turn: number): void {
  wood(d, 0.3);
  slab(d, x, y - 0.03, z, 0.0045, y + 0.13, 0.008, turn, { bevel: 0 });
  slate(d);
  slab(d, x, y + 0.09, z, 0.005, y + 0.14, 0.05, turn, { bevel: 0.002 });
  chalk(d);
  for (const side of [1, -1]) {
    const right: Vec3 = [Math.sin(turn) * side, 0, -Math.cos(turn) * side];
    strokes(
      d,
      {
        o: [x + Math.cos(turn) * 0.0056 * side, y + 0.115, z + Math.sin(turn) * 0.0056 * side],
        right,
        up: [0, 1, 0],
      },
      [
        [
          [-0.036, 0.004],
          [-0.028, 0.012],
          [-0.02, 0.002],
          [-0.012, 0.011],
          [-0.002, 0.003],
          [0.008, 0.012],
          [0.02, 0.004],
          [0.034, 0.008],
        ],
        [
          [-0.03, -0.012],
          [0.018, -0.012],
        ],
      ],
      0.0018,
    );
  }
}

/** Square box of oak planks between four posts, with straps and a rail to sit on. */
function oakBox(d: Draft, h: number, seed: number): void {
  const half = 0.44;
  const turn = Math.PI / 4;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const at = (a: number, y: number, b: number): Vec3 => [a * c - b * s, y, a * s + b * c];
  if (d.lod > 0) {
    boards(d, seed);
    d.block(0, -0.3, 0, half, h, half, turn);
    return;
  }
  const rows = 4;
  const low = 0.06;
  const pitch = (h - 0.03 - low) / rows;
  for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2;
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    const side = (out: number, y: number, along: number): Vec3 =>
      at(out * ca - along * sa, y, out * sa + along * ca);
    const n = side(1, 0, 0);
    for (let k = 0; k < rows; k++) {
      wood(d, (seed + q * 0.27 + k * 0.17) % 1);
      const y = low + pitch * (k + 0.5);
      plank(
        d,
        side(half - 0.02, y, -half + 0.03),
        side(half - 0.02, y, half - 0.03),
        pitch - 0.009,
        0.026,
        n,
        {
          shift: q + k * 0.4,
        },
      );
    }
    wood(d, (seed + 0.5 + q * 0.2) % 1);
    plank(
      d,
      side(half - 0.01, -0.35, half - 0.01),
      side(half - 0.01, h, half - 0.01),
      0.075,
      0.075,
      n,
      {
        bevel: 0.009,
        shift: q,
      },
    );
    plank(
      d,
      side(half - 0.015, h + 0.012, -half - 0.03),
      side(half - 0.015, h + 0.012, half - 0.055),
      0.095,
      0.026,
      [0, 1, 0],
      { bevel: 0.007, shift: q * 0.7 },
    );
    iron(d);
    fine(d, () => {
      for (const y of [low + pitch * 0.5, low + pitch * 3.5]) {
        plank(
          d,
          side(half + 0.029, y, half - 0.14),
          side(half + 0.029, y, half + 0.03),
          0.032,
          0.005,
          n,
          {
            bevel: 0.0015,
          },
        );
        bolt(d, side(half + 0.032, y, half - 0.012), n, 0.0095);
        plank(
          d,
          side(half - 0.0045, y, half - 0.2),
          side(half - 0.0045, y, half - 0.05),
          0.03,
          0.005,
          n,
          {
            bevel: 0.0015,
          },
        );
        for (const b of [0.18, 0.1]) bolt(d, side(half - 0.002, y, half - b), n, 0.008);
      }
    });
  }
  // Dark lining
  d.use('iron', [0.2, 0.2, 0.2], 0.2, 0.3, 0.5);
  for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2 + turn;
    const r = half - 0.036;
    const p = (along: number, y: number): Vec3 => [
      Math.cos(a) * r - Math.sin(a) * along,
      y,
      Math.sin(a) * r + Math.cos(a) * along,
    ];
    d.quad(p(-r, h * 0.8), p(r, h * 0.8), p(r, h), p(-r, h));
  }
}

/** Tall pot of terracotta with ribs from the hand of the potter. */
function clayPot(d: Draft, h: number, r: number, seed: number): void {
  d.use('plaster', [0.76, 0.4, 0.25], 0.5, seed);
  const n = d.by(26, 10, 6, 6);
  if (d.lod > 0) {
    lathe(
      d,
      0,
      0,
      [
        [r * 0.66, -0.3],
        [r * 0.9, h * 0.8],
        [r, h * 0.82],
        [r, h],
        [r * 0.86, h],
      ],
      n,
      { sharp: true },
    );
    return;
  }
  const wall: [number, number][] = [
    [r * 0.62, -0.35],
    [r * 0.66, 0],
  ];
  for (let k = 0; k <= 10; k++) {
    const t = k / 10;
    wall.push([r * (0.67 + 0.25 * t ** 0.8) + (k % 2 ? 0.005 : 0), 0.02 + t * (h * 0.78 - 0.02)]);
  }
  lathe(d, 0, 0, wall, n, { plain: true });
  lathe(
    d,
    0,
    0,
    [
      [r * 0.9, h * 0.76],
      [r * 1.0, h * 0.785],
      [r * 1.03, h * 0.82],
      [r * 1.035, h * 0.95],
      [r * 1.0, h],
      [r * 0.9, h],
      [r * 0.87, h * 0.96],
      [r * 0.86, h * 0.84],
    ],
    n,
    { plain: true },
  );
  rope(d);
  fine(d, () => {
    for (const y of [h * 0.7, h * 0.7 + 0.02, h * 0.7 + 0.04])
      d.tube(hoop(0, y, 0, r * 0.905 + (y - h * 0.7) * 0.1, 20), 0.0115, 4);
  });
  // Lime comes through old clay.
  d.use('plaster', [0.86, 0.62, 0.48], 0.4, seed);
  lathe(
    d,
    0,
    0,
    [
      [r * 0.668, 0.005],
      [r * 0.7, 0.045],
      [r * 0.745, 0.1],
      [r * 0.742, 0.101],
    ],
    n,
    { plain: true, shape: (a, t) => 1.012 - 0.02 * t * (0.6 + 0.4 * Math.sin(a * 5 + seed * 9)) },
  );
}

export function planter(d: Draft, rng: Random, seed: number): void {
  const h = rng.range(0.46, 0.66);
  const r = 0.52;
  // Bowls of glazed clay, boxes of oak and pots with bands of rope
  const form = rng.pick(['bowl', 'bowl', 'box', 'pot'] as const);
  if (d.lod === 2) {
    if (form === 'box') boards(d);
    else shell(d);
    lathe(
      d,
      0,
      0,
      [
        [r * 0.6, -0.2],
        [r, h],
      ],
      form === 'box' ? 4 : 6,
    );
    bush(d, rng, 0, h, 0, r, 0.55, r, 0, false);
    return;
  }
  const petals = rng.int(5, 8);
  const swirl = rng.range(-1.4, 1.4);
  const tint = rng.chance(0.4) ? rng.pick(ACCENTS) : undefined;
  if (form === 'box') oakBox(d, h, seed);
  else if (form === 'pot') clayPot(d, h, r, seed);
  else {
    if (tint) d.use('ceramic', tint, 0.08, seed);
    else shell(d, seed);
    const n = d.by(28, 10, 6, 6);
    const shape = (a: number, t: number): number =>
      1 + 0.05 * Math.cos(petals * a + swirl * t * 2) * (d.lod === 0 ? Math.sin(t * 2.2) : 0);
    lathe(
      d,
      0,
      0,
      d.lod
        ? [
            [r * 0.62, -0.3],
            [r * 0.98, h * 0.6],
            [r, h],
            [r * 0.86, h],
          ]
        : [
            [r * 0.6, -0.4],
            [r * 0.6, 0.03],
            [r * 0.78, h * 0.22],
            [r * 0.97, h * 0.58],
            [r, h * 0.84],
            [r * 1.035, h * 0.87],
            [r * 1.04, h * 0.95],
            [r * 1.01, h],
            [r * 0.9, h],
            [r * 0.87, h * 0.97],
            [r * 0.85, h * 0.84],
          ],
      n,
      { shape, plain: true },
    );
    if (d.lod === 0) {
      brass(d);
      fine(d, () =>
        lathe(
          d,
          0,
          0,
          [
            [r * 0.635, 0.012],
            [r * 0.655, 0.03],
            [r * 0.64, 0.05],
          ],
          n,
        ),
      );
      // Bare clay shows where the glaze has run off the foot.
      d.use('plaster', [0.6, 0.36, 0.24], 0.4, 0.3);
      lathe(
        d,
        0,
        0,
        [
          [r * 0.665, -0.03],
          [r * 0.665, 0.012],
          [r * 0.635, 0.014],
        ],
        n,
      );
    }
  }
  soil(d);
  disc(d, 0, h * 0.88, 0, r * 0.87, d.by(12, 6, 6, 6));
  if (d.lod === 0) fine(d, () => dress(d, rng, h, r));
  const mix = mixture(rng);
  const tall = rng.next();
  if (tall < 0.2) grow(d, rng, 'citrus', 0, h * 0.86, 0, rng.range(0.5, 0.64));
  else if (tall < 0.32) grow(d, rng, 'cypress', 0, h * 0.86, 0, rng.range(0.2, 0.28));
  // Boxes are narrower than bowls, and leaves would grow through their walls.
  const room = form === 'box' ? 0.78 : 1;
  if (tall < 0.32)
    wreath(d, rng, { high: mix.low, low: mix.low }, 0, h * 0.86, 0, 0.27 * room, 4, 0.24 * room);
  else if (tall < 0.5) grow(d, rng, mix.high, 0, h * 0.86, 0, rng.range(0.5, 0.62) * room);
  else wreath(d, rng, mix, 0, h * 0.86, 0, 0.23 * room, 4, 0.33 * room);
}

function wheel(d: Draft, x: number, y: number, z: number, r: number): void {
  rubber(d);
  const plane: [Vec3, Vec3] = [
    [1, 0, 0],
    [0, 1, 0],
  ];
  if (d.lod > 0) {
    pole(d, hoop(x, y, z, r, d.by(16, 7, 4, 4), ...plane), 0.021, 3, [0, 0, 1]);
    return;
  }
  // A thin ring inside of the tyre stays for the distance.
  pole(d, hoop(x, y, z, r - 0.018, 16, ...plane), 0.012, 3, [0, 0, 1]);
  fine(d, () => wheelParts(d, x, y, z, r, plane));
}

function wheelParts(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  plane: [Vec3, Vec3],
): void {
  pole(d, hoop(x, y, z, r - 0.018, 24, ...plane), 0.019, 6, [0, 0, 1]);
  steel(d);
  pole(d, hoop(x, y, z, r - 0.043, 20, ...plane), 0.0095, 3, [0, 0, 1]);
  // Spokes run from both sides of the hub and cross each other.
  const count = 18;
  for (let k = 0; k < count; k++) {
    const side = k % 2 ? 1 : -1;
    const a = (k / count) * TAU + x;
    const b = a + 0.5 * (k % 4 < 2 ? 1 : -1);
    const p: Vec3 = [x + Math.cos(b) * 0.022, y + Math.sin(b) * 0.022, z + side * 0.022];
    const q: Vec3 = [x + Math.cos(a) * (r - 0.05), y + Math.sin(a) * (r - 0.05), z];
    d.tube([p, q], 0.0016, 3);
  }
  d.tube(
    [
      [x, y, z - 0.036],
      [x, y, z - 0.024],
      [x, y, z + 0.024],
      [x, y, z + 0.036],
    ],
    (t) => (t > 0.2 && t < 0.9 ? 0.021 : 0.024),
    7,
  );
  for (const side of [-1, 1]) nut(d, [x, y, z + side * 0.034], [0, 0, side], 0.013, 0.014);
}

export function bicycle(d: Draft, rng: Random, z: number): void {
  const w = 0.33;
  wheel(d, -0.5, w, z, w);
  wheel(d, 0.5, w, z, w);
  const tint = rng.pick(ACCENTS);
  d.use('ceramic', tint, 0.1);
  const lean = rng.range(-0.02, 0.02);
  if (d.lod > 0) {
    const bars = (points: readonly Vec3[], r: number): void => d.tube(points, r, 3);
    bars(
      [
        [-0.5, w, z],
        [-0.05, 0.36, z],
        [0.36, 0.8, z],
      ],
      0.026,
    );
    bars(
      [
        [0.5, w, z],
        [0.4, 0.6, z],
        [0.31, 0.98, z],
      ],
      0.018,
    );
    bars(
      [
        [-0.06, 0.35, z],
        [-0.22, 0.88, z],
      ],
      0.017,
    );
    return;
  }
  // Thin bars inside of the frame stay for the distance.
  const crank: Vec3 = [-0.07, 0.3, z];
  const sweepBar = curve([crank, [0.1, 0.36, z], [0.28, 0.58, z], [0.355, 0.8, z]], 8);
  d.tube(
    [0, 3, 6, 8].map((i) => sweepBar[i]!),
    0.013,
    3,
  );
  d.tube([crank, [-0.232, 0.87, z]], 0.011, 3);
  d.tube(
    [
      [0.5, w, z],
      [0.38, 0.69, z],
      [0.314, 0.98, z],
    ],
    0.009,
    3,
  );
  fine(d, () => bicycleParts(d, rng, z, tint, lean));
}

/** Everything of a bicycle that shows from close by. */
function bicycleParts(d: Draft, rng: Random, z: number, tint: Vec3, lean: number): void {
  const w = 0.33;
  const bars = (points: readonly Vec3[], r: number): void =>
    pole(d, points, r, r > 0.012 ? 7 : 5, [0, 0, 1]);
  d.use('ceramic', tint, 0.1);
  const basketOn = rng.chance(0.6);
  const crank: Vec3 = [-0.07, 0.3, z];
  // One low sweeping bar, so that everybody gets on easily
  bars(curve([crank, [0.1, 0.36, z], [0.28, 0.58, z], [0.355, 0.8, z]], 8), 0.021);
  bars(
    [
      [0.37, 0.72, z],
      [0.335, 0.89, z],
    ],
    0.024,
  );
  bars([crank, [-0.2, 0.76, z]], 0.017);
  for (const side of [-1, 1]) {
    bars([[-0.5, w, z + side * 0.042], [-0.28, 0.305, z + side * 0.034], crank], 0.0095);
    bars(
      [
        [-0.5, w, z + side * 0.042],
        [-0.2, 0.72, z + side * 0.012],
      ],
      0.0085,
    );
    // Fork
    bars(
      [
        [0.5, w, z + side * 0.042],
        [0.425, 0.56, z + side * 0.042],
        [0.385, 0.69, z + side * 0.03],
        [0.375, 0.73, z],
      ],
      0.0105,
    );
  }
  // Mudguards follow the wheels.
  for (const [x, from, to] of [
    [-0.5, 0.35, 3.0],
    [0.5, 0.75, 2.75],
  ] as const) {
    const n = 9;
    const at = (i: number, r: number, b: number): Vec3 => {
      const a = from + ((to - from) * i) / n;
      return [x + Math.cos(a) * r, w + Math.sin(a) * r, z + b];
    };
    for (let i = 0; i < n; i++) {
      d.quad(
        at(i, 0.352, 0.028),
        at(i, 0.352, -0.028),
        at(i + 1, 0.352, -0.028),
        at(i + 1, 0.352, 0.028),
      );
      d.quad(
        at(i, 0.35, -0.028),
        at(i, 0.35, 0.028),
        at(i + 1, 0.35, 0.028),
        at(i + 1, 0.35, -0.028),
      );
      // The rolled edge closes the gap between both skins.
      d.quad(
        at(i, 0.35, 0.028),
        at(i, 0.352, 0.028),
        at(i + 1, 0.352, 0.028),
        at(i + 1, 0.35, 0.028),
      );
      d.quad(
        at(i, 0.352, -0.028),
        at(i, 0.35, -0.028),
        at(i + 1, 0.35, -0.028),
        at(i + 1, 0.352, -0.028),
      );
    }
  }
  // Chain wheel, cranks, pedals and a guard over the chain
  steel(d);
  const [cx, cy] = crank;
  rod(d, [cx, cy, z - 0.06], [cx, cy, z + 0.07], 0.02, 7);
  pole(d, hoop(cx, cy, z + 0.05, 0.085, 13, [1, 0, 0], [0, 1, 0]), 0.007, 3, [0, 0, 1]);
  const turn = rng.range(0, TAU);
  for (const side of [-1, 1]) {
    const c = Math.cos(turn) * side * 0.16;
    const s = Math.sin(turn) * side * 0.16;
    bars(
      [
        [cx, cy, z + side * 0.066],
        [cx + c, cy + s, z + side * 0.078],
      ],
      0.009,
    );
    rubber(d);
    slab(d, cx + c, cy + s - 0.011, z + side * 0.125, 0.042, cy + s + 0.011, 0.042, 0, {
      bevel: 0.004,
    });
    steel(d);
  }
  for (const y of [0.052, -0.052])
    d.tube(
      [
        [cx, cy + y * 1.55, z + 0.05],
        [-0.5, w + y * 0.6, z + 0.05],
      ],
      0.0045,
      3,
    );
  // Stem and handlebar
  bars(
    [
      [0.335, 0.88, z],
      [0.312, 1.0, z],
    ],
    0.013,
  );
  const grip = (side: number): Vec3[] => [
    [0.12, 0.985, z + side * 0.27 + lean],
    [0.22, 1.0, z + side * 0.255 + lean],
  ];
  pole(
    d,
    curve(
      [
        grip(-1)[0]!,
        grip(-1)[1]!,
        [0.335, 1.015, z - 0.12],
        [0.32, 1.005, z],
        [0.335, 1.015, z + 0.12],
        grip(1)[1]!,
        grip(1)[0]!,
      ],
      14,
    ),
    0.0105,
    6,
    [0, 1, 0],
  );
  leather(d);
  for (const side of [-1, 1]) rod(d, [0.1, 0.982, z + side * 0.272 + lean], grip(side)[1]!, 0.0155);
  // Saddle with a long nose on two springs
  d.sheet(
    4,
    6,
    0.022,
    (i, j, p) => {
      const t = j / 6;
      const side = (i / 4) * 2 - 1;
      const half = 0.018 + 0.075 * Math.max(0, (t - 0.25) / 0.75) ** 0.9 * (1 - 0.35 * t ** 6);
      p[0] = -0.1 - t * 0.25;
      p[1] = 0.915 - 0.014 * Math.sin(t * Math.PI) - 0.028 * side * side * (0.4 + t);
      p[2] = z - side * half;
      p[3] = side * half;
      p[4] = t * 0.25;
    },
    () => leather(d),
    () => leather(d),
    'rim',
  );
  steel(d);
  bars(
    [
      [-0.2, 0.74, z],
      [-0.232, 0.885, z],
    ],
    0.0125,
  );
  for (const side of [-1, 1])
    lathe(
      d,
      -0.29,
      z + side * 0.045,
      Array.from({ length: 9 }, (_, j) => [j % 2 ? 0.016 : 0.01, 0.84 + j * 0.0065]) as Profile,
      6,
    );
  // Lamp, bell and rack
  brass(d);
  // A basket needs the place in front of the handlebar.
  const high = basketOn ? 0.708 : 0.86;
  d.tube(
    [
      [0.384, high, z],
      [0.385, high, z],
      [0.4, high, z],
      [0.45, high, z],
      [0.455, high, z],
    ],
    (t) => (t === 0 ? 0 : t < 0.3 ? 0.012 : t > 0.9 ? 0.034 : 0.031),
    9,
  );
  orb(d, 0.245, 1.03, z - 0.2, 0.02, { sides: 7 });
  glow(d);
  orb(d, 0.452, high, z, 0.028, { sides: 8 });
  steel(d);
  for (const side of [-1, 1]) {
    bars(
      [
        [-0.24, 0.72, z + side * 0.055],
        [-0.72, 0.72, z + side * 0.055],
      ],
      0.006,
    );
    bars(
      [
        [-0.68, 0.72, z + side * 0.055],
        [-0.505, w + 0.02, z + side * 0.048],
      ],
      0.005,
    );
  }
  for (const x of [-0.34, -0.45, -0.56, -0.67])
    d.tube(
      [
        [x, 0.722, z - 0.055],
        [x, 0.722, z + 0.055],
      ],
      0.005,
      4,
    );
  if (basketOn) {
    basket(d, 0.52, 0.74, z, 0.095, 0.135, 0.19, { sides: 14, rows: 5 });
    steel(d);
    bars(
      [
        [0.36, 0.78, z],
        [0.45, 0.752, z],
      ],
      0.006,
    );
    // Bottom of the basket, and a cloth in it
    d.use('fabric', [0.93, 0.88, 0.76], 0.1, 0.05, 0.7);
    disc(d, 0.52, 0.79, z, 0.108, 12);
    if (rng.chance(0.6)) {
      const petals = rng.pick(ACCENTS);
      blooms(d, rng, [0.52, 0.79, z], 0.13, 0.27, petals, 7);
      blooms(d, rng, [0.52, 0.79, z], 0.1, 0.3, [0.95, 0.9, 0.8], 3);
    } else
      for (let k = 0; k < 3; k++)
        loaf(d, [0.5 + k * 0.025, 0.9, z - 0.03 + k * 0.03], 0.4, 0.28, 0.07, 0.05, 3);
  } else {
    // A blanket on the rack
    d.use('fabric', rng.pick(ACCENTS), 0.1, rng.next());
    slab(d, -0.47, 0.728, z, 0.12, 0.79, 0.085, rng.range(-0.1, 0.1), { bevel: 0.024 });
    leather(d);
    for (const x of [-0.53, -0.41])
      slab(d, x, 0.725, z, 0.009, 0.7935, 0.0875, 0, { bevel: 0.003 });
  }
}

export function bikes(d: Draft, rng: Random, seed: number): void {
  if (d.lod === 2) {
    d.use('iron', rng.pick(ACCENTS), 0.1);
    for (const z of [-0.7, 0.7]) d.block(0, 0, z, 0.75, 0.7, 0.03);
    return;
  }
  // One bent tube that holds the front wheels
  if (d.lod) shell(d);
  else d.use('iron', [1.75, 1.8, 1.78], 0.1, 0.4);
  const rows = d.by(48, 16, 4, 4);
  const tube = Array.from({ length: rows + 1 }, (_, i): Vec3 => {
    // Loops with flat tops and steep sides
    const wave = Math.cos((i / rows) * TAU * 4);
    const z = 1.3 - (2.6 * i) / rows;
    return [0.42, 0.4 - 0.44 * Math.sign(wave) * Math.abs(wave) ** 0.55, z];
  });
  pole(d, tube, d.lod ? 0.032 : 0.027, d.by(8, 3, 3, 3));
  if (d.lod === 0) {
    coolLine(d, seed);
    d.tube(
      [
        [0.5, 0.012, 1.3],
        [0.5, 0.012, -1.3],
      ],
      0.012,
      4,
    );
    fine(d, () => {
      iron(d);
      slab(d, 0.42, -0.02, 0, 0.055, 0.01, 1.36, 0, { bevel: 0.004 });
      for (let k = 0; k < 9; k++) bolt(d, [0.385, 0.01, -1.3 + k * 0.325], [0, 1, 0], 0.012);
      // Rubber sleeves keep the paint of the bicycles whole.
      rubber(d);
      for (let k = 0; k < 4; k++) {
        const i = Math.round(((k + 0.5) / 4) * rows);
        d.tube(tube.slice(i - 2, i + 3), 0.0305, 8);
      }
    });
  }
  for (const z of [-0.98, -0.33, 0.33, 0.98]) if (rng.chance(0.72)) bicycle(d, rng, z);
}

export function chair(d: Draft, z: number, turn: number, tint: Vec3, cushion?: Vec3): void {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const put = (a: number, y: number, b: number): Vec3 => [a * c - b * s, y, z + a * s + b * c];
  const rows = d.by(9, 2, 1, 1);
  const across = d.by(6, 1, 1, 1);
  d.sheet(
    across,
    rows,
    0.016,
    (i, j, p) => {
      const side = (i / across) * 2 - 1;
      const t = j / rows;
      // From the front edge over the seat up the back
      const bend = Math.min(1, Math.max(0, (t - 0.42) / 0.26));
      const a = 0.21 - Math.min(t, 0.55) * 0.74 - bend * 0.03 - Math.max(0, t - 0.55) * 0.18;
      const y = 0.45 - 0.02 * Math.sin(t * 4) + Math.max(0, t - 0.5) * 0.82;
      // Round corners at both ends
      const round = d.lod ? 0 : 0.045 * Math.max(0, Math.abs(t * 2 - 1) - 0.8) * 5;
      const half = 0.21 + 0.02 * Math.sin(t * 3) - 0.05 * t * t - round;
      const at = put(
        a + side * side * bend * 0.07,
        y + side * side * 0.03 * (1 - bend),
        -side * half,
      );
      p[0] = at[0];
      p[1] = at[1];
      p[2] = at[2];
      p[3] = 0.6 + side * half;
      p[4] = 0.4 + t * 0.8;
    },
    () => d.use('ceramic', tint, 0.08),
    () => d.use('ceramic', tint, 0.08),
    'rim',
  );
  if (d.lod > 0) return;
  // Welded frame of steel tube with a ring that keeps the legs apart
  iron(d);
  const feet = CHAIR_FEET;
  for (const [k, [a, b]] of feet.entries()) {
    d.tube(
      [put(a * 1.32, 0.012, b * 1.22), put(a, 0.4, b), put(a * 0.72, 0.427, b * 0.7)],
      0.0105,
      5,
    );
    const [e, f] = feet[(k + 1) % 4]!;
    fine(d, () =>
      d.tube([put(a * 1.17, 0.19, b * 1.12), put(e * 1.17, 0.19, f * 1.12)], 0.0065, 4),
    );
  }
  if (cushion) {
    d.use('fabric', cushion, 0.1, 0.05);
    slab(d, put(-0.01, 0, 0)[0], 0.438, put(-0.01, 0, 0)[2], 0.14, 0.455, 0.14, turn, { bevel: 0 });
  }
  fine(d, () => chairParts(d, put, turn, z, cushion));
}

const CHAIR_FEET = [
  [0.16, 0.16],
  [0.16, -0.16],
  [-0.15, -0.16],
  [-0.15, 0.16],
] as const;

/** Plate, rubber feet, screws and cushion of a chair. */
function chairParts(
  d: Draft,
  put: (a: number, y: number, b: number) => Vec3,
  turn: number,
  z: number,
  cushion?: Vec3,
): void {
  iron(d);
  slab(d, put(0, 0, 0)[0], 0.418, put(0, 0, 0)[2], 0.13, 0.428, 0.125, turn, { bevel: 0.002 });
  rubber(d);
  for (const [a, b] of CHAIR_FEET) {
    const [x, , w] = put(a * 1.325, 0, b * 1.225);
    lathe(
      d,
      x,
      w,
      [
        [0.016, -0.02],
        [0.018, 0.008],
        [0.013, 0.028],
      ],
      6,
    );
  }
  brass(d);
  for (const b of [-0.055, 0.055]) {
    const n = put(0.93, 0, 0);
    bolt(d, put(-0.257, 0.62, b), [n[0], 0.3, n[2] - z], 0.008);
  }
  if (!cushion) return;
  // Cushion with a button, tied to the frame
  d.use('fabric', cushion, 0.1, 0.05);
  const [x, , w] = put(-0.01, 0, 0);
  d.sheet(
    6,
    6,
    0.004,
    (i, j, p) => {
      const u = (i / 6) * 2 - 1;
      const v = (j / 6) * 2 - 1;
      const soft = (1 - u ** 4) * (1 - v ** 4);
      const button = Math.exp(-(u * u + v * v) * 9) * 0.016;
      const at = put(
        0.17 * v * (1 - 0.06 * u * u) - 0.01,
        0.438 + 0.042 * soft ** 0.6 - button,
        -0.18 * u,
      );
      p.set(at);
      p[3] = u * 0.18;
      p[4] = v * 0.18;
    },
    () => {},
    () => {},
  );
  brass(d);
  orb(d, x, 0.466, w, 0.011, { tall: 0.5, sides: 6, rows: 3 });
}

/** Parasol that opens like a flower. */
export function parasol(
  d: Draft,
  x: number,
  z: number,
  y: number,
  r: number,
  tint: Vec3,
  seed: number,
): void {
  const n = d.by(36, 8, 6, 6);
  const petals = 6;
  const shape = (a: number, t: number): number =>
    d.lod ? 1 : 1 + 0.12 * (1 - t) * (Math.abs(Math.cos((a * petals) / 2)) - 0.6);
  const top: Profile = [
    [r, y - 0.12],
    [r * 0.72, y + 0.08],
    [r * 0.35, y + 0.2],
    [0, y + 0.42],
  ];
  d.use('fabric', tint, 0.1, seed);
  lathe(d, x, z, top, n, { shape });
  d.use('fabric', tint, 0.1, seed, 0.75);
  // The lining meets the cloth at the rim.
  lathe(d, x, z, top.map(([o, h], i) => [o, i ? h - 0.012 : h] as const).toReversed(), n, {
    // It follows the same creases, or it would show through the cloth.
    flip: true,
    shape: (a, t) => shape(a, 1 - t),
  });
  if (d.lod === 0) fine(d, () => parasolParts(d, x, z, y, r, tint, seed, n, petals, shape));
}

function parasolParts(
  d: Draft,
  x: number,
  z: number,
  y: number,
  r: number,
  tint: Vec3,
  seed: number,
  n: number,
  petals: number,
  shape: (a: number, t: number) => number,
): void {
  // Valance with a cord, ribs from the crown to the rim, and struts that push them up
  d.use('fabric', tint, 0.1, seed);
  const rim = (i: number, lift: number): Vec3 => {
    const a = (-(i % n) / n) * TAU;
    const q = r * shape(a, 0);
    return [x + Math.cos(a) * q, y - 0.12 + lift, z + Math.sin(a) * q];
  };
  const drop = (i: number): number => -0.075 - 0.03 * Math.abs(Math.sin((i / n) * TAU * 6));
  for (const side of [0, 1])
    d.grid(n, 1, true, (i, j, p) => {
      const k = side ? n - i : i;
      p.set(rim(k, j ? 0 : drop(k)));
      if (side) {
        p[0] = x + (p[0]! - x) * 0.996;
        p[2] = z + (p[2]! - z) * 0.996;
      }
      p[3] = (k / n) * TAU * r;
      p[4] = j * 0.09;
    });
  d.use('plaster', [0.95, 0.88, 0.72], 0.1, 0.3);
  d.tube(
    Array.from({ length: n + 1 }, (_, i) => rim(i, drop(i % n))),
    0.006,
    3,
  );
  wood(d, 0.4);
  for (let k = 0; k < petals; k++) {
    const a = (k / petals) * TAU;
    const at = (q: number, h: number): Vec3 => [x + Math.cos(a) * q, h, z + Math.sin(a) * q];
    const beside: Vec3 = [-Math.sin(a), 0, Math.cos(a)];
    pole(
      d,
      [at(0.03, y + 0.36), at(r * 0.35, y + 0.17), at(r * 0.74, y + 0.05), at(r * 1.02, y - 0.13)],
      0.0095,
      4,
      beside,
    );
    pole(d, [at(0.03, y - 0.14), at(r * 0.5, y + 0.115)], 0.007, 4, beside);
  }
  brass(d);
  lathe(
    d,
    x,
    z,
    [
      [0.026, y - 0.19],
      [0.045, y - 0.175],
      [0.045, y - 0.125],
      [0.026, y - 0.11],
    ],
    10,
  );
  lathe(
    d,
    x,
    z,
    [
      [0.05, y + 0.405],
      [0.03, y + 0.44],
      [0.012, y + 0.46],
      [0.022, y + 0.49],
      [0, y + 0.525],
    ],
    8,
  );
}

/** What people left on the table: cups, something sweet, flowers and the menu. */
export function setTable(d: Draft, rng: Random): void {
  const top = 0.7465;
  const cream: Vec3 = [0.96, 0.94, 0.88];
  const glaze = rng.chance(0.5) ? cream : rng.pick(ACCENTS);
  const cup = (x: number, z: number, turn: number): void => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    d.use('ceramic', cream, 0.05, 0.3);
    lathe(
      d,
      x,
      z,
      [
        [0.04, top],
        [0.07, top + 0.006],
        [0.08, top + 0.012],
        [0.077, top + 0.0135],
        [0.05, top + 0.007],
        [0, top + 0.006],
      ],
      14,
      { plain: true },
    );
    d.use('ceramic', glaze, 0.05, 0.3);
    const y = top + 0.007;
    lathe(
      d,
      x,
      z,
      [
        [0.022, y],
        [0.026, y + 0.006],
        [0.04, y + 0.03],
        [0.043, y + 0.056],
        [0.0405, y + 0.057],
        [0.037, y + 0.03],
      ],
      14,
      { plain: true },
    );
    d.tube(
      [
        [x + c * 0.041, y + 0.048, z + s * 0.041],
        [x + c * 0.064, y + 0.046, z + s * 0.064],
        [x + c * 0.064, y + 0.026, z + s * 0.064],
        [x + c * 0.038, y + 0.02, z + s * 0.038],
      ],
      0.0036,
      4,
    );
    d.use('ceramic', [0.16, 0.07, 0.03], 0, 0.3);
    disc(d, x, y + 0.045, z, 0.04, 12);
    // Spoon
    steel(d);
    const [sx, sz] = [x - s * 0.055, z + c * 0.055];
    d.tube(
      [
        [sx - c * 0.05, top + 0.0135, sz - s * 0.05],
        [sx + c * 0.035, top + 0.011, sz + s * 0.035],
      ],
      0.0022,
      3,
    );
    orb(d, sx + c * 0.045, top + 0.011, sz + s * 0.045, 0.011, { tall: 0.3, sides: 6, rows: 3 });
  };
  cup(0.17, 0.2, rng.range(0, TAU));
  cup(-0.14, -0.22, rng.range(0, TAU));
  // Plate with a pastry
  d.use('ceramic', cream, 0.05, 0.3);
  lathe(
    d,
    -0.2,
    0.12,
    [
      [0.055, top],
      [0.085, top + 0.008],
      [0.1, top + 0.014],
      [0.097, top + 0.016],
      [0.07, top + 0.008],
      [0, top + 0.007],
    ],
    16,
    { plain: true },
  );
  loaf(d, [-0.2, top + 0.008, 0.12], rng.range(0, TAU), 0.12, 0.055, 0.042, 3);
  // Small vase, or a candle in a glass
  const [x, z] = [0.16, -0.12];
  if (rng.chance(0.6)) {
    d.use('ceramic', rng.pick(ACCENTS), 0.05, 0.3);
    lathe(
      d,
      x,
      z,
      [
        [0.02, top],
        [0.034, top + 0.03],
        [0.03, top + 0.055],
        [0.012, top + 0.085],
        [0.017, top + 0.105],
        [0.011, top + 0.1],
      ],
      10,
      { plain: true },
    );
    grow(d, rng, rng.pick(['daisy', 'poppy'] as const), x, top + 0.1, z, 0.13, 1.1);
  } else {
    d.use('ceramic', [0.95, 0.8, 0.6], 0.05, 0.3);
    lathe(
      d,
      x,
      z,
      [
        [0.028, top],
        [0.034, top + 0.05],
        [0.031, top + 0.05],
        [0.026, top + 0.012],
        [0, top + 0.012],
      ],
      10,
      { plain: true },
    );
    glow(d);
    orb(d, x, top + 0.034, z, 0.011, { tall: 1.7, sides: 5, rows: 3 });
  }
  // Menu card that stands like a tent
  d.use('plaster', [0.93, 0.88, 0.74], 0.1, 0.3);
  const turn = rng.range(-0.5, 0.5);
  for (const side of [-1, 1]) {
    const [c, s] = [Math.cos(turn) * side, Math.sin(turn) * side];
    const up: Vec3 = [-c * 0.26, 0.966, -s * 0.26];
    const right: Vec3 = [s, 0, -c];
    const o: Vec3 = [0.005 + c * 0.018, top + 0.066, 0.27 * -1 + s * 0.018];
    d.use('plaster', [0.93, 0.88, 0.74], 0.1, 0.3);
    piece(d, o, right, up, [0.045, 0.068, 0.001], { bevel: 0 });
    d.use('plaster', [0.3, 0.2, 0.16], 0, 0.3);
    strokes(
      d,
      { o: [o[0] + c * 0.0012, o[1] + 0.0004, o[2] + s * 0.0012], right, up },
      [0, 1, 2, 3, 4].map((k): [number, number][] => [
        [-0.03, 0.042 - k * 0.02],
        [k ? 0.012 + (k % 2) * 0.012 : 0.03, 0.042 - k * 0.02],
      ]),
      0.0016,
    );
  }
}

export function cafe(d: Draft, rng: Random, seed: number): void {
  const tint = rng.pick(ACCENTS);
  const covered = seed > 0.35;
  if (d.lod === 2) {
    shell(d);
    d.block(0, 0, 0, 0.3, 0.74, 0.3);
    if (covered) {
      d.use('fabric', tint, 0.1, seed);
      lathe(
        d,
        0,
        0,
        [
          [1.3, 2.25],
          [0, 2.75],
        ],
        6,
      );
    }
    return;
  }
  if (d.lod) shell(d);
  else iron(d);
  lathe(
    d,
    0,
    0,
    d.lod
      ? [
          [0.2, 0],
          [0.05, 0.1],
          [0.05, 0.7],
        ]
      : [
          [0.25, -0.1],
          [0.25, 0.012],
          [0.235, 0.026],
          [0.13, 0.05],
          [0.06, 0.09],
          [0.044, 0.15],
          [0.044, 0.18],
          [0.055, 0.195],
          [0.055, 0.215],
          [0.036, 0.235],
          [0.032, 0.6],
          [0.05, 0.62],
          [0.05, 0.655],
          [0.036, 0.67],
          [0.036, 0.705],
        ],
    d.by(18, 5, 4, 4),
    { plain: true },
  );
  const n = d.by(28, 8, 4, 4);
  if (d.lod === 0) {
    boltRing(d, 0, 0.012, 0, 0.215, 4, 0.012, 0.4);
    // Four arms carry the plate.
    fine(d, () => {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.4;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        plank(d, [c * 0.03, 0.64, s * 0.03], [c * 0.29, 0.702, s * 0.29], 0.03, 0.012, [0, 1, 0], {
          bevel: 0.003,
        });
      }
    });
    // Edge of brass around the wood
    brass(d);
    lathe(
      d,
      0,
      0,
      [
        [0.35, 0.7072],
        [0.382, 0.708],
        [0.386, 0.713],
        [0.386, 0.743],
        [0.381, 0.747],
        [0.374, 0.7465],
      ],
      n,
    );
    wood(d, seed);
    disc(d, 0, 0.746, 0, 0.3755, n);
    d.use('beam', [0.5, 0.38, 0.28], 0.1, seed);
    // Joints between the staves of the top
    for (const b of [-0.225, -0.075, 0.075, 0.225]) {
      const half = Math.sqrt(0.37 ** 2 - b * b);
      strokes(
        d,
        { o: [0, 0.746, 0], right: [1, 0, 0], up: [0, 0, -1] },
        [
          [
            [-half, b],
            [half, b],
          ],
        ],
        0.0012,
      );
    }
    fine(d, () => setTable(d, rng));
  } else {
    wood(d, seed);
    lathe(
      d,
      0,
      0,
      [
        [0.36, 0.715],
        [0.385, 0.73],
        [0.375, 0.745],
      ],
      n,
    );
    disc(d, 0, 0.745, 0, 0.375, n);
  }
  const other = rng.pick(ACCENTS);
  const soft = rng.chance(0.5) ? rng.pick(ACCENTS) : undefined;
  chair(d, 0.68, -Math.PI / 2 + rng.range(-0.25, 0.25), other, soft);
  chair(d, -0.68, Math.PI / 2 + rng.range(-0.25, 0.25), other, soft);
  if (!covered) return;
  const mast: Vec3[] = [
    [0, 0.7, 0],
    [0, 2.72, 0],
  ];
  if (d.lod) {
    brass(d);
    d.tube(mast, 0.02, 3);
  } else {
    wood(d, 0.6);
    pole(d, mast, 0.024, 9);
  }
  if (d.lod === 0) {
    brass(d);
    lathe(
      d,
      0,
      0,
      [
        [0.055, 0.7465],
        [0.05, 0.754],
        [0.029, 0.758],
        [0.029, 0.785],
        [0.0245, 0.788],
      ],
      12,
    );
  }
  parasol(d, 0, 0, 2.3, 1.35, tint, seed);
}

/** Drinking fountain: a shell under a curved spout, a tap for bottles and a bowl for dogs. */
export function fountain(d: Draft, _rng: Random, seed: number): void {
  if (d.lod === 2) {
    shell(d);
    d.block(0, 0, 0, 0.14, 0.95, 0.14);
    return;
  }
  const n = d.by(24, 8, 4, 4);
  if (d.lod === 0) {
    d.use('mosaic', [0.95, 1.05, 1.05], 0.1, seed);
    lathe(
      d,
      0,
      0,
      [
        [0.4, -0.3],
        [0.4, 0.035],
        [0.38, 0.05],
      ],
      n,
    );
    disc(d, 0, 0.05, 0, 0.38, n);
    // Grate over the drain
    d.use('iron', [0.12, 0.12, 0.13], 0.1, 0.3);
    disc(d, 0.24, 0.052, 0, 0.1, 14);
    fine(d, () => {
      steel(d);
      d.tube(hoop(0.24, 0.053, 0, 0.1, 14), 0.006, 4);
      for (let k = -2; k <= 2; k++) {
        const half = Math.sqrt(0.098 ** 2 - (k * 0.034) ** 2);
        slab(d, 0.24 + k * 0.034, 0.05, 0, 0.007, 0.058, half, 0, { bevel: 0 });
      }
    });
  }
  shell(d);
  lathe(
    d,
    0.06,
    0,
    [
      [0.17, -0.2],
      [0.13, 0.1],
      [0.085, 0.42],
      [0.12, 0.66],
      [0.25, 0.8],
      [0.275, 0.835],
      [0.27, 0.85],
      [0.245, 0.85],
      [0.15, 0.76],
      [0, 0.735],
    ],
    n,
    { plain: true, shape: (a, t) => 1 + 0.06 * Math.cos(a * 5 + t * 3) * (d.lod ? 0 : 1) },
  );
  brass(d);
  d.tube(
    curve(
      [
        [-0.2, -0.1, 0],
        [-0.25, 0.6, 0],
        [-0.17, 1.12, 0],
        [0.02, 1.2, 0],
        [0.09, 1.08, 0],
      ],
      d.by(14, 5, 3, 3),
    ),
    (t) => 0.036 - 0.014 * t,
    d.by(10, 3, 3, 3),
  );
  if (d.lod === 0) fine(d, () => fountainParts(d, seed));
}

function fountainParts(d: Draft, seed: number): void {
  brass(d);
  // Collars, clamps and a push button
  for (const [x, y, r] of [
    [-0.206, 0.05, 0.05],
    [-0.246, 0.52, 0.042],
  ] as const)
    lathe(
      d,
      x,
      0,
      [
        [r - 0.012, y],
        [r, y + 0.006],
        [r, y + 0.034],
        [r - 0.012, y + 0.04],
      ],
      12,
    );
  plank(d, [-0.23, 0.54, 0], [-0.03, 0.52, 0], 0.03, 0.012);
  boltRing(d, 0, 0.05, 0, 0.34, 6, 0.011, 0.25);
  d.tube(
    [
      [-0.2, 0.9, 0],
      [-0.165, 0.9, 0],
      [-0.158, 0.9, 0],
    ],
    (t) => (t > 0.9 ? 0.016 : 0.024),
    9,
  );
  lathe(
    d,
    0.06,
    0,
    [
      [0.036, 0.741],
      [0.034, 0.747],
      [0.012, 0.749],
      [0, 0.746],
    ],
    10,
  );
  // Low tap over a bowl for thirsty dogs
  d.tube(
    curve(
      [
        [-0.05, 0.36, 0.05],
        [-0.02, 0.38, 0.2],
        [0, 0.36, 0.27],
        [0.005, 0.31, 0.275],
      ],
      7,
    ),
    0.014,
    7,
  );
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    d.tube(
      [
        [-0.02 - Math.cos(a) * 0.036, 0.412, 0.17 - Math.sin(a) * 0.036],
        [-0.02 + Math.cos(a) * 0.036, 0.412, 0.17 + Math.sin(a) * 0.036],
      ],
      0.006,
      4,
    );
  }
  lathe(
    d,
    -0.02,
    0.17,
    [
      [0.009, 0.37],
      [0.009, 0.41],
      [0.013, 0.42],
      [0, 0.426],
    ],
    7,
  );
  steel(d);
  lathe(
    d,
    0.01,
    0.29,
    [
      [0.088, 0.05],
      [0.1, 0.075],
      [0.108, 0.115],
      [0.102, 0.118],
      [0.09, 0.08],
    ],
    16,
  );
  d.use('ceramic', [0.1, 0.3, 0.32], 0, 0.3);
  disc(d, 0.01, 0.102, 0.29, 0.099, 14);
  coolLine(d, seed);
  d.tube(
    [
      [0.09, 1.08, 0],
      [0.1, 0.95, 0],
      [0.1, 0.75, 0],
    ],
    (t) => 0.009 + 0.004 * t,
    5,
  );
}

/** Helical blades around a slim mast. They turn in the mind only, but catch the light. */
export function spinner(d: Draft, rng: Random, seed: number, size: number): void {
  const top = 3.3 * size;
  const low = 1.35 * size;
  const tint = rng.chance(0.5) ? ([1, 1, 0.98] as const) : rng.pick(ACCENTS);
  shell(d);
  d.tube(
    [
      [0, -0.4, 0],
      [0, low, 0],
      [0, top + 0.15, 0],
    ],
    (t) => 0.05 - 0.032 * t,
    d.by(8, 3, 3, 3),
  );
  const rows = d.by(12, 5, 2, 1);
  const turns = rng.range(1.7, 2.6) * (rng.chance(0.5) ? 1 : -1);
  for (let k = 0; k < 3; k++) {
    const at = (far: number, t: number): Vec3 => {
      const a = (k / 3) * TAU + t * turns + seed * 6;
      const r = 0.03 + far * 0.42 * size * Math.sin(Math.PI * (0.06 + 0.9 * t)) ** 0.8;
      const lag = far * 0.35;
      return [Math.cos(a - lag) * r, low + (top - low) * t, Math.sin(a - lag) * r];
    };
    const paint = (): void =>
      void d.use(k === 0 ? 'copper' : 'ceramic', k === 0 ? [1, 0.9, 0.8] : tint, 0.1, seed);
    const across = d.by(2, 1, 1, 1);
    d.sheet(
      across,
      rows,
      0.01,
      (i, j, p) => {
        const q = at(i / across, j / rows);
        p[0] = q[0];
        p[1] = q[1];
        p[2] = q[2];
        p[3] = (i / across) * 0.4;
        p[4] = (j / rows) * 2;
      },
      paint,
      paint,
      'rim',
    );
  }
  if (d.lod > 0) return;
  boltRing(d, 0, 0.012, 0, 0.158, 5, 0.011, seed * 6);
  fine(d, () => {
    steel(d);
    for (const [y, r] of [
      [low - 0.02, 0.05],
      [low + 0.02, 0.042],
      [top - 0.01, 0.03],
    ] as const)
      lathe(
        d,
        0,
        0,
        [
          [r * 0.7, y - 0.014],
          [r, y - 0.01],
          [r, y + 0.01],
          [r * 0.7, y + 0.014],
        ],
        10,
      );
  });
  brass(d);
  ball(d, 0, top + 0.18, 0, 0.055, 8);
  lathe(
    d,
    0,
    0,
    [
      // Reaches into the ground, because many of them stand on a slope.
      [0.19, -0.35],
      [0.15, 0],
      [0.13, 0.05],
      [0.055, 0.12],
    ],
    12,
  );
  coolLine(d, seed);
  d.tube(hoop(0, low - 0.05, 0, 0.09, 12), 0.008, 4);
}

/** Ring of cast iron around the foot of a signpost. */
function postFoot(d: Draft): void {
  iron(d);
  const n = 20;
  for (const [deep, high] of [
    [0.136, 0.024],
    [0.086, 0.09],
  ] as const) {
    const profile: Profile = [
      [deep, -0.35],
      [deep, high - 0.008],
      [deep - 0.008, high],
      [0.055, high + 0.006],
    ];
    // Oval, like the post itself
    d.grid(n, profile.length - 1, true, (i, j, p) => {
      const a = -((i % n) / n) * TAU;
      const [r, y] = profile[j]!;
      p[0] = Math.cos(a) * r;
      p[1] = y;
      p[2] = Math.sin(a) * (r + 0.148);
      p[3] = (i / n) * 1.2;
      p[4] = j * 0.06;
    });
  }
  for (const x of [-0.092, 0.092])
    for (const z of [-0.13, 0.13]) nut(d, [x, 0.026, z], [0, 1, 0], 0.014);
}

/** A twisted blade with a line of light and wooden arms that point the way. */
export function post(
  d: Draft,
  rng: Random,
  seed: number,
  _size: number,
  { x: px, z: pz, angle: turned }: { x: number; z: number; angle: number },
): void {
  if (d.lod === 2) {
    shell(d);
    d.block(0, -0.2, 0, 0.05, 2.6, 0.16);
    return;
  }
  const h = 2.98;
  const sides = d.by(14, 6, 4, 4);
  const rows = d.by(9, 3, 1, 1);
  const frame = (t: number): [turn: number, wide: number, deep: number] => [
    t * 0.55,
    0.21 * (1 - 0.42 * t + 0.12 * Math.sin(t * 5)),
    0.062 * (1 - 0.4 * t),
  ];
  shell(d, seed);
  d.grid(sides, rows, true, (i, j, p) => {
    const t = j / rows;
    const [turn, wide, deep] = frame(t);
    const a = -((i % sides) / sides) * TAU;
    const x = Math.cos(a) * deep;
    const z = Math.sin(a) * wide;
    p[0] = x * Math.cos(turn) - z * Math.sin(turn);
    p[1] = t === 0 ? -0.4 : t * h;
    p[2] = x * Math.sin(turn) + z * Math.cos(turn);
    // One spot of the glaze, or a joint of the tiles would run down the post.
    p[3] = 0.55;
    p[4] = 1.5;
  });
  if (d.lod > 0) {
    wood(d);
    for (const { angle, height } of armsOf(px, pz)) {
      const middle = (ARM.back + ARM.tip) / 2;
      const a = angle - turned;
      d.block(
        Math.cos(a) * middle + ARM.side,
        height - ARM.half,
        Math.sin(a) * middle,
        (ARM.tip - ARM.back) / 2,
        height + ARM.half,
        ARM.thick,
        a,
      );
    }
    return;
  }
  coolLine(d, seed);
  for (const side of [1, -1]) {
    const points = Array.from({ length: 9 }, (_, i): Vec3 => {
      const t = 0.12 + (0.86 * i) / 8;
      const [turn, wide] = frame(t);
      const z = side * (wide + 0.001);
      return [-z * Math.sin(turn), t * h, z * Math.cos(turn)];
    });
    d.tube(points, 0.008, 4);
  }
  postFoot(d);
  for (const { angle, height: y } of armsOf(px, pz)) {
    const a = angle - turned;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const p = (along: number, up: number, off: number): Vec3 => [
      c * along - s * off + ARM.side,
      y + up,
      s * along + c * off,
    ];
    const outline = [
      [ARM.back, -ARM.half],
      [ARM.neck, -ARM.half],
      [ARM.tip, 0],
      [ARM.neck, ARM.half],
      [ARM.back, ARM.half],
    ] as const;
    boards(d, rng.next());
    for (const side of [1, -1])
      face(
        d,
        outline.map(([q, up]) => p(q, up, side * ARM.thick)),
        -s * side,
        0,
        c * side,
      );
    for (let e = 0; e < outline.length; e++) {
      const m = outline[e]!;
      const n = outline[(e + 1) % outline.length]!;
      d.quad(
        p(m[0], m[1], ARM.thick),
        p(m[0], m[1], -ARM.thick),
        p(n[0], n[1], -ARM.thick),
        p(n[0], n[1], ARM.thick),
      );
    }
    // Clamps of steel hold the arm on the post.
    fine(d, () => {
      iron(d);
      for (const up of [-ARM.half - 0.006, ARM.half + 0.006]) {
        const [bx, by, bz] = p(0, up, 0);
        slab(d, bx, by - 0.006, bz, 0.11, by + 0.006, ARM.thick + 0.012, a, { bevel: 0.002 });
      }
      for (const side of [1, -1]) {
        const [bx, by, bz] = p(0, 0, side * (ARM.thick + 0.004));
        slab(d, bx, by - ARM.half, bz, 0.022, by + ARM.half, 0.004, a, { bevel: 0.0015 });
        for (const up of [-0.075, 0.075])
          bolt(d, p(0, up, side * (ARM.thick + 0.008)), [-s * side, 0, c * side], 0.0125);
      }
    });
    glow(d);
    for (const side of [1, -1])
      face(
        d,
        [0, 1, 2, 3, 4, 5].map((q) =>
          p(
            ARM.neck + 0.06 + Math.cos((q / 6) * TAU) * 0.026,
            Math.sin((q / 6) * TAU) * 0.026,
            side * (ARM.thick + 0.003),
          ),
        ),
        -s * side,
        0,
        c * side,
      );
  }
}

/** The bars of a digit on a display with seven bars. */
const DIGITS = [
  '012345',
  '12',
  '01643',
  '01623',
  '5612',
  '05623',
  '054326',
  '012',
  '0123456',
  '650123',
] as const;

const BARS = [
  [0, 1, 1, 1],
  [1, 1, 1, 0],
  [1, 0, 1, -1],
  [1, -1, 0, -1],
  [0, -1, 0, 0],
  [0, 0, 0, 1],
  [0, 0, 1, 0],
] as const;

/** Everything on the door of a locker: hinges, a keypad, a number and slits for the air. */
function door(
  d: Draft,
  y: number,
  tall: number,
  z: number,
  wide: number,
  lit: boolean,
  number: number,
): void {
  const x = 0.292;
  steel(d);
  for (const h of [y + 0.045, y + tall - 0.045])
    d.tube(
      [
        [x, h - 0.02, z - wide / 2 + 0.014],
        [x, h + 0.02, z - wide / 2 + 0.014],
      ],
      0.0065,
      5,
    );
  const k = z + wide * 0.33;
  const middle = y + tall / 2;
  brass(d);
  slab(d, x, middle - 0.045, k, 0.006, middle + 0.045, 0.021, 0, { bevel: 0.003 });
  (lit ? glow : rubber)(d);
  d.block(x + 0.006, middle + 0.018, k, 0.0015, middle + 0.03, 0.009);
  steel(d);
  d.tube(
    [
      [x + 0.004, middle - 0.02, k],
      [x + 0.014, middle - 0.02, k],
      [x + 0.016, middle - 0.02, k],
    ],
    (t) => (t > 0.9 ? 0.008 : 0.011),
    7,
  );
  d.use('iron', [0.3, 0.34, 0.34], 0.05, 0.4);
  // Whoever stands in front of the door has the positive z on the left.
  for (const [c, digit] of Array.from(`${number + 11}`).entries())
    strokes(
      d,
      {
        o: [x + 0.0008, y + tall - 0.055, z - wide * 0.16 + (0.5 - c) * 0.03 + 0.009],
        right: [0, 0, -1],
        up: [0, 1, 0],
      },
      Array.from(DIGITS[Number(digit)]!, (stroke) => {
        const [x0, y0, x1, y1] = BARS[Number(stroke)]!;
        return [
          [x0 * 0.018, y0 * 0.017],
          [x1 * 0.018, y1 * 0.017],
        ] as [number, number][];
      }),
      0.0022,
    );
  if (tall < 0.3) return;
  d.use('iron', [0.16, 0.18, 0.18], 0.05, 0.4);
  for (let q = 0; q < 4; q++)
    d.block(x, y + 0.05 + q * 0.018, z - 0.01, 0.0012, y + 0.057 + q * 0.018, wide * 0.2);
}

export function locker(d: Draft, rng: Random, seed: number): void {
  const half = 1.2;
  const h = 1.62;
  if (d.lod === 2) {
    shell(d);
    d.block(0, -0.2, 0, 0.28, h, half);
    bush(d, rng, 0, h, 0, 0.3, 0.3, 1.1, 0);
    return;
  }
  shell(d, seed);
  const path = line(0, half, 0, -half);
  sweep(d, path, 1, pillow(-0.29, 0.27, -0.4, h, 0.09), { sharp: false });
  const hues: readonly Vec3[] = [rng.pick(ACCENTS), [0.86, 0.88, 0.84], [0.7, 0.78, 0.74]];
  const columns = d.by(6, 3, 1, 1);
  const rows = d.by(4, 2, 1, 1);
  const wide = (half * 2 - 0.16) / columns;
  if (d.lod === 0) {
    // Dark gaps around the doors
    d.use('iron', [0.22, 0.25, 0.25], 0.1, 0.4);
    d.block(0.262, 0.13, 0, 0.012, 1.5, half - 0.07);
  }
  for (let i = 0; i < columns; i++) {
    let y = 0.14;
    for (let j = 0; j < rows; j++) {
      const tall = (1.3 / rows) * (rows === 4 ? [1.35, 0.8, 1.05, 0.8][(j + i) % 4]! : 1);
      if (y + tall > 1.5) break;
      const z = half - 0.08 - wide * (i + 0.5);
      d.use('plaster', hues[rng.chance(0.24) ? 0 : rng.int(1, 2)]!, 0.12, seed);
      if (d.lod === 0) {
        const lit = rng.chance(0.2);
        const low = y;
        const look = { bevel: 0.005 };
        slab(d, 0.279, low + 0.008, z, 0.013, low + tall - 0.008, wide / 2 - 0.008, 0, look);
        fine(d, () => door(d, low, tall, z, wide, lit, i * 4 + j));
      } else d.block(0.272, y + 0.012, z, 0.012, y + tall - 0.012, wide / 2 - 0.012);
      y += tall;
    }
  }
  // A roof that shelters whoever opens a door
  wood(d, seed);
  sweep(d, line(0, half + 0.1, 0, -half - 0.1), 1, [
    [0.5, h + 0.1],
    [0.52, h + 0.14],
    [-0.32, h + 0.02],
    [-0.32, h - 0.03],
    [0.5, h + 0.1],
  ]);
  if (d.lod === 0) {
    iron(d);
    for (const z of [-half + 0.12, 0, half - 0.12]) {
      plank(d, [0.262, h - 0.2, z], [0.47, h + 0.07, z], 0.03, 0.008, [0, 0, 1], { bevel: 0.002 });
      bolt(d, [0.272, h - 0.13, z], [1, 0, 0], 0.01);
    }
    slab(d, 0, -0.1, 0, 0.3, 0.05, half + 0.015, 0, { bevel: 0.006 });
    warmLine(d, seed);
    d.block(0.47, h + 0.075, 0, 0.012, h + 0.093, half, 0, true);
  }
  row(d, rng, mixture(rng), -0.04, h + 0.05, half - 0.22, d.by(6, 3, 1, 1), 0.27);
}

/** Bed of thick planks that are screwed to posts, with a rim to sit on. */
function bedFrame(d: Draft, seed: number, hx: number, hz: number, h: number): void {
  const rows = 3;
  const tall = (h + 0.02) / rows;
  for (let k = 0; k < rows; k++) {
    // The lowest plank reaches into the ground.
    const low = k ? 0 : 0.18;
    const y = -0.02 + tall * (k + 0.5) - low;
    const wide = tall - 0.008 + low * 2;
    for (const side of [-1, 1]) {
      wood(d, (seed + k * 0.23 + side * 0.11 + 1) % 1);
      const look = { bevel: 0.006, shift: k * 1.3 + side };
      const x = side * (hx - 0.02);
      const z = side * (hz - 0.02);
      plank(d, [x, y, -hz], [x, y, hz], wide, 0.042, [side, 0, 0], look);
      plank(d, [-hx + 0.04, y, z], [hx - 0.04, y, z], wide, 0.042, [0, 0, side], look);
    }
  }
  wood(d, (seed + 0.6) % 1);
  for (const side of [-1, 1]) {
    slab(d, side * (hx - 0.015), h, 0, 0.055, h + 0.028, hz + 0.04, 0, { bevel: 0.007 });
    slab(d, 0, h, side * (hz - 0.015), hx - 0.071, h + 0.028, 0.055, 0, { bevel: 0.007 });
  }
  const flat = { bevel: 0 };
  for (const side of [-1, 1])
    for (const e of [-1, 0, 1]) {
      const z = e * (hz - 0.05);
      if (e === 0) {
        wood(d, (seed + 0.3) % 1);
        slab(d, side * (hx + 0.018), -0.3, z, 0.018, h - 0.002, 0.045, 0, { bevel: 0.005 });
      }
      iron(d);
      const out = hx + (e === 0 ? 0.036 : 0.005);
      for (let q = 0; q < rows; q++)
        bolt(d, [side * out, -0.02 + tall * (q + 0.5), z], [side, 0, 0], 0.011);
      if (e === 0) continue;
      // Corners of steel
      fine(d, () => {
        slab(d, side * (hx + 0.0025), 0.02, e * (hz - 0.045), 0.0025, h - 0.03, 0.045, 0, flat);
        slab(d, side * (hx - 0.045), 0.02, e * (hz + 0.0025), 0.0475, h - 0.03, 0.0025, 0, flat);
      });
    }
}

/** A trowel that somebody left in the soil. */
function trowel(d: Draft, x: number, y: number, z: number): void {
  steel(d);
  d.sheet(
    2,
    4,
    0.003,
    (i, j, p) => {
      const t = j / 4;
      const s = i - 1;
      p[0] = x + s * 0.036 * Math.sqrt(Math.max(0, t * 1.1));
      p[1] = y - 0.03 + t * 0.12;
      p[2] = z + 0.03 * t + s * s * 0.008;
      p[3] = s * 0.03;
      p[4] = t * 0.12;
    },
    () => {},
    () => {},
    'rim',
  );
  d.tube(
    [
      [x, y + 0.08, z + 0.025],
      [x, y + 0.13, z + 0.045],
    ],
    0.005,
    5,
  );
  wood(d, 0.2);
  pole(
    d,
    [
      [x, y + 0.125, z + 0.043],
      [x, y + 0.16, z + 0.055],
      [x, y + 0.225, z + 0.078],
      [x, y + 0.23, z + 0.08],
    ],
    (t) => (t < 0.1 ? 0.01 : t > 0.95 ? 0.008 : 0.015),
    7,
  );
}

export function bed(d: Draft, rng: Random, seed: number): void {
  const hx = 0.5;
  const hz = 1.4;
  const h = 0.5;
  if (d.lod === 2) {
    boards(d);
    d.block(0, -0.2, 0, hx, h, hz);
    bush(d, rng, 0, h, 0, hx, 0.4, hz * 0.95, 0);
    return;
  }
  if (d.lod === 0) bedFrame(d, seed, hx, hz, h);
  else {
    boards(d, seed);
    d.block(hx - 0.02, -0.4, 0, 0.025, h, hz);
    d.block(-hx + 0.02, -0.4, 0, 0.025, h, hz);
    d.block(0, -0.4, hz - 0.02, hx, h, 0.025);
    d.block(0, -0.4, -hz + 0.02, hx, h, 0.025);
    shell(d);
    for (const x of [-hx, hx])
      for (const z of [-hz, hz])
        d.tube(
          [
            [x, -0.3, z],
            [x, h + 0.07, z],
          ],
          0.055,
          3,
        );
  }
  soil(d);
  d.quad(
    [-hx + 0.03, h - 0.06, hz - 0.03],
    [hx - 0.03, h - 0.06, hz - 0.03],
    [hx - 0.03, h - 0.06, -hz + 0.03],
    [-hx + 0.03, h - 0.06, -hz + 0.03],
  );
  const top = h - 0.06;
  if (seed > 0.55) {
    // Beans climb over arches of brass.
    brass(d);
    const arches = d.by(4, 2, 1, 1);
    const bend = d.by(12, 5, 2, 2);
    const arch = (k: number, i: number): Vec3 => {
      const a = (i / bend) * Math.PI;
      const z = -hz + 0.2 + (k * (hz * 2 - 0.4)) / Math.max(1, arches - 1);
      return [Math.cos(a) * (hx - 0.06), h - 0.1 + Math.sin(a) * 1.45, z];
    };
    for (let k = 0; k < arches; k++)
      pole(
        d,
        Array.from({ length: bend + 1 }, (_, i) => arch(k, i)),
        0.012,
        d.by(5, 3, 3, 3),
        [0, 0, 1],
      );
    // Strings between the arches
    if (d.lod === 0)
      fine(d, () => {
        rope(d);
        for (let i = 1; i < bend; i++)
          d.tube(
            Array.from({ length: arches }, (_, k) => arch(k, i)),
            0.004,
            3,
          );
      });
    grow(d, rng, 'bean', 0.16, top, 0, 0.84, 1, 0);
    grow(d, rng, 'lettuce', -0.26, top, 0, 0.8, 1.2, 0);
  } else if (seed > 0.3) {
    for (const x of [-0.26, 0.24]) grow(d, rng, 'lettuce', x, top, 0, 0.86, 1.3, 0);
    row(d, rng, { high: 'lavender', low: 'poppy' }, 0, top, hz - 0.2, d.by(5, 3, 1, 1), 0.2);
  } else {
    const mix = mixture(rng);
    row(d, rng, mix, -0.2, top, hz - 0.32, d.by(6, 3, 1, 1), 0.34);
    row(d, rng, { high: mix.low, low: 'daisy' }, 0.27, top, hz - 0.2, d.by(7, 3, 1, 1), 0.24);
  }
  if (d.lod > 0) return;
  fine(d, () => {
    label(d, hx - 0.1, top, hz - 0.2, 0.2);
    label(d, hx - 0.1, top, -hz + 0.25, -0.15);
    if (seed % 0.1 < 0.05) trowel(d, hx - 0.14, top, 0.1);
  });
}
