import type { Random } from '../../random.ts';
import { fine, iron, orb, piece, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { disc, face, lathe, sweep, TAU, type Path, type Profile } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { boule, bowl, CREAM, spotAt, type Look } from './bakery-things.ts';
import { round } from './pottery-things.ts';

/** Depth of the oven, half its width, and the height of the stone on which the bread is baked. */
const DEEP = 2.2;
const HALF = 1.32;
const HEARTH = 1;
const CORNER = 0.34;
/** The dome above it. */
const DOME = { x: 1.1, r: 1.04, high: 1 } as const;
const GORES = 8;
/** Front of the vault around the mouth. */
const MOUTH = 2.14;

type Outline = readonly (readonly [z: number, y: number])[];

/** Arch in the plane across x, from the foot at +z over the top to the foot at -z. */
const arch = (half: number, y0: number, spring: number, rise: number, n = 12): Outline => [
  [half, y0],
  ...Array.from({ length: n + 1 }, (_, k) => {
    const a = (k / n) * Math.PI;
    return [Math.cos(a) * half, spring + Math.sin(a) * rise] as const;
  }),
  [-half, y0],
];

/** Tunnel of the shape of an arch between two depths. It looks to its inside or its outside. */
function vault(d: Draft, line: Outline, x0: number, x1: number, inside: boolean): void {
  let at = 0;
  const run = line.map(([z, y], k) => {
    if (k > 0) at += Math.hypot(z - line[k - 1]![0], y - line[k - 1]![1]);
    return at;
  });
  d.grid(line.length - 1, 1, false, (i, j, p) => {
    const [z, y] = line[i]!;
    const x = (j === 1) === inside ? x1 : x0;
    p.set([x, y, z, run[i]!, x]);
  });
}

/** Stones around an arch. */
function voussoirs(
  d: Draft,
  rng: Random,
  x: number,
  { half, spring, rise }: { half: number; spring: number; rise: number },
  thick: number,
  deep: number,
  count: number,
  tint: Vec3,
): void {
  const at = (a: number): readonly [number, number] => [
    Math.cos(a) * (half + thick / 2),
    spring + Math.sin(a) * (rise + thick / 2),
  ];
  for (let k = 0; k < count; k++) {
    const [z0, y0] = at((k / count) * Math.PI);
    const [z1, y1] = at(((k + 1) / count) * Math.PI);
    const l = Math.hypot(z1 - z0, y1 - y0);
    const tone = rng.range(0.82, 1.14);
    d.use('plaster', [tint[0] * tone, tint[1] * tone, tint[2] * tone], 0.2, rng.next());
    piece(
      d,
      [x, (y0 + y1) / 2, (z0 + z1) / 2],
      [0, (y1 - y0) / l, (z1 - z0) / l],
      [1, 0, 0],
      [l / 2 - 0.004, deep / 2, thick / 2],
      { bevel: 0.012, shift: k },
    );
  }
}

/** Around the oven from wall to wall, with round corners at the front. */
const AROUND = 13;
const around: Path = (t) => {
  const k = t * AROUND;
  const turn = (a: number, side: number): readonly [number, number] => [
    DEEP - CORNER + Math.cos(a) * CORNER,
    side * (HALF - CORNER) + Math.sin(a) * CORNER,
  ];
  if (k < 1) return [k * (DEEP - CORNER), HALF];
  if (k < 6) return turn(((6 - k) / 5) * (Math.PI / 2), 1);
  if (k <= 7) return [DEEP, (HALF - CORNER) * (1 - (k - 6) * 2)];
  if (k < 12) return turn((-(k - 7) / 5) * (Math.PI / 2), -1);
  return [(13 - k) * (DEEP - CORNER), -HALF];
};

/** Place on the dome by its two angles, moved out of it by `o`. */
function onDome(a: number, b: number, o = 0): Vec3 {
  const r = Math.cos(b) ** 0.86 * (DOME.r + o);
  return [DOME.x + Math.cos(a) * r, HEARTH + Math.sin(b) * (DOME.high + o), Math.sin(a) * r];
}

/** Tiles in one slice of the dome, and the rib beside it. Their colours grow like petals. */
function gore(d: Draft, rng: Random, k: number, glazes: readonly Vec3[]): void {
  const step = TAU / GORES;
  const from = (k + 0.5) * step;
  const top = Math.PI / 2 - 0.13;
  // The mouth takes the place of the lower half at the front.
  const low = k === GORES - 1 ? 0.62 : 0;
  d.use('plaster', [0.78, 0.7, 0.58], 0.1, 0.3);
  d.grid(3, 7, false, (i, j, p) => {
    const b = low + (j / 7) * (Math.PI / 2 - low - 0.03);
    p.set(onDome(from + (1 - i / 3) * step, b));
  });
  const [columns, rings] = [5, 12];
  for (let j = 0; j < rings; j++) {
    const [b0, b1] = [(j / rings) * top + 0.007, ((j + 1) / rings) * top];
    if (b0 < low) continue;
    for (let i = 0; i < columns; i++) {
      const gap = 0.004 / Math.cos(b0);
      const a0 = from + (i / columns) * step + gap;
      const a1 = from + ((i + 1) / columns) * step - gap;
      const petal = (j - Math.abs(i - 2) * 1.5 + 3) / (rings + 2);
      const tint = glazes[Math.floor(Math.min(0.999, petal) * glazes.length)]!;
      const tone = rng.range(0.86, 1.1);
      d.use('ceramic', [tint[0] * tone, tint[1] * tone, tint[2] * tone], 0.05, 0.3);
      const o = 0.013 + rng.range(0, 0.003);
      d.quad(onDome(a1, b0, o), onDome(a0, b0, o), onDome(a0, b1, o), onDome(a1, b1, o), 0.5, 1.5);
    }
  }
  d.use('plaster', CREAM, 0.1, 0.3);
  d.tube(
    Array.from({ length: 8 }, (_, j) => onDome(from, low + (j / 7) * (top - low), 0.004)),
    (t) => 0.027 - 0.012 * t,
    5,
  );
}

/** Wood for the fire. One end of each log is seen. */
function logs(d: Draft, rng: Random): void {
  const r = 0.068;
  for (let row = 0; row < 4; row++)
    for (let k = 0; k < 6 - row; k++) {
      const z = (k - (5 - row) / 2) * r * 2.04;
      const y = r + row * r * 1.78;
      const x = DEEP - 0.1 - rng.range(0, 0.09);
      const size = r * rng.range(0.86, 1);
      d.use('beam', [0.42, 0.3, 0.2], 0.3, rng.next(), 0.8);
      d.tube(
        [
          [x - 0.5, y, z],
          [x, y, z],
        ],
        size,
        7,
      );
      const tone = rng.range(0.85, 1.1);
      const end = (q: number): Vec3[] =>
        Array.from({ length: 7 }, (_, i) => {
          const a = (i / 7) * TAU;
          return [x + (1 - q) * 0.004, y + Math.sin(a) * size * q, z + Math.cos(a) * size * q];
        });
      d.use('plaster', [0.72 * tone, 0.5 * tone, 0.3 * tone], 0.1, 0.3);
      face(d, end(1), 1, 0, 0);
      d.use('plaster', [0.56 * tone, 0.35 * tone, 0.19 * tone], 0.1, 0.3);
      face(d, end(0.45), 1, 0, 0);
    }
}

/** Burning wood at the back of the hearth, with flames that lick up along the vault. */
function fire(d: Draft, rng: Random): void {
  const y = HEARTH + 0.02;
  for (let k = 0; k < 4; k++) {
    d.use('beam', [0.22, 0.13, 0.09], 0.3, 0.3);
    const a = 0.5 + k * 0.55;
    const [c, s] = [Math.cos(a) * 0.24, Math.sin(a) * 0.24];
    rod(d, [0.86 - c, y + 0.04, 0.28 - s], [0.86 + c, y + 0.1, 0.28 + s], 0.04, 7);
  }
  for (let k = 0; k < 22; k++) {
    const a = k * 2.4;
    const q = 0.3 * Math.sqrt(k / 22);
    d.use('emissive', [1, rng.range(0.2, 0.42), 0.06], 0, rng.range(0.5, 1));
    orb(d, 0.88 + Math.cos(a) * q, y + 0.02, 0.28 + Math.sin(a) * q, rng.range(0.02, 0.042), {
      tall: 0.7,
      sides: 5,
      rows: 3,
    });
  }
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const q = 0.19 * Math.sqrt(k / 9);
    const r = rng.range(0.045, 0.08) * (1.15 - q * 2);
    const tall = rng.range(2.2, 3.1);
    d.use('emissive', [1, rng.range(0.5, 0.72), 0.2], 0, 1);
    orb(d, 0.86 + Math.cos(a) * q, y + 0.05 + r * tall, 0.28 + Math.sin(a) * q, r, {
      tall,
      sides: 6,
      rows: 6,
      shape: (t) => 1.12 - t ** 1.6 * 0.95,
    });
  }
}

/** The inside of the dome as it is seen through the mouth. */
function cave(d: Draft): void {
  d.use('brick', [1, 0.82, 0.68], 0.4, 0.3, 0.8);
  d.grid(12, 5, false, (i, j, p) => {
    const a = Math.PI * (0.34 + (i / 12) * 1.32);
    const b = (j / 5) * (Math.PI / 2);
    const r = Math.cos(b) ** 0.8 * 0.86;
    p.set([
      DOME.x + Math.cos(a) * r,
      HEARTH + Math.sin(b) * 0.62,
      Math.sin(a) * r,
      a * 0.86,
      b * 0.7,
    ]);
  });
  const y = HEARTH + 0.012;
  d.quad([0.2, y, -0.86], [0.2, y, 0.86], [MOUTH + 0.1, y, 0.86], [MOUTH + 0.1, y, -0.86]);
}

/** Hood of copper that catches the smoke above the mouth, and the pipe to the ceiling. */
function flue(d: Draft, top: number): void {
  const x = MOUTH - 0.26;
  d.use('copper', [1, 0.92, 0.86], 0.05, 0.3);
  const hood: Profile = [
    [0, 1.5],
    [0, 1.6],
    [0.45, 1.78],
    [0.82, 1.98],
    [1, 2.12],
  ];
  d.grid(20, hood.length - 1, true, (i, j, p) => {
    const a = (-(i % 20) / 20) * TAU;
    const [t, y] = hood[j]!;
    // From a box with round corners to the round pipe
    const e = 0.4 + 0.6 * t;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [hx, hz] = [0.24 + (0.12 - 0.24) * t, 0.42 + (0.12 - 0.42) * t];
    p.set([
      x + Math.sign(c) * Math.abs(c) ** e * hx,
      y,
      Math.sign(s) * Math.abs(s) ** e * hz,
      i * 0.08,
      y,
    ]);
  });
  lathe(
    d,
    x,
    0,
    [
      [0.12, 2.12],
      [0.12, top],
    ],
    16,
    { plain: true },
  );
  brass(d);
  for (const [y, r] of [
    [2.1, 0.13],
    [2.62, 0.128],
    [top - 0.05, 0.16],
  ] as const)
    lathe(
      d,
      x,
      0,
      [
        [0.119, y - 0.004],
        [r, y],
        [r, y + 0.04],
        [0.119, y + 0.046],
      ],
      16,
      { sharp: true },
    );
}

/** The oven of the bakery: a dome of tiles like a flower bud on a foot of brick. */
export function oven(room: Room, x: number, z: number, turn: number, look: Look): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: DEEP / 2 + 0.02, z: 0, hx: DEEP / 2 + 0.02, hz: HALF + 0.03, top: HEARTH },
      ...round(DOME.r, HEARTH + DOME.high, { x: DOME.x, bottom: HEARTH }),
      { x: MOUTH - 0.3, z: 0, hx: 0.3, hz: 0.55, bottom: HEARTH, top: 1.7 },
    ],
    glow: { x: MOUTH + 0.22, y: 1.2, power: 2.4 },
    draw(d, rng) {
      const front = HALF - CORNER;
      d.use('brick', [1.02, 0.94, 0.86], 0.2, 0.4);
      const side: Profile = [
        [0, 0],
        [0, 0.92],
      ];
      sweep(d, (t) => around((t * 6) / AROUND), 6, side, { caps: false });
      sweep(d, (t) => around((7 + t * 6) / AROUND), 6, side, { caps: false });
      // The front has a hole for the wood below.
      const hole = { half: 0.5, spring: 0.36, rise: 0.3 };
      const niche = arch(hole.half, 0, hole.spring, hole.rise);
      const outline: Vec3[] = [
        [DEEP, 0, front],
        [DEEP, 0.92, front],
        [DEEP, 0.92, -front],
        [DEEP, 0, -front],
        ...niche.toReversed().map(([b, y]): Vec3 => [DEEP, y, b]),
      ];
      face(d, outline, 1, 0, 0);
      d.use('brick', [0.7, 0.6, 0.52], 0.3, 0.4, 0.6);
      vault(d, niche, DEEP - 0.62, DEEP, true);
      face(
        d,
        niche.map(([b, y]): Vec3 => [DEEP - 0.62, y, b]),
        1,
        0,
        0,
      );
      voussoirs(d, rng, DEEP, hole, 0.13, 0.05, 11, [0.7, 0.36, 0.22]);
      fine(d, () => logs(d, rng));

      // The stone on which the bread is put down
      d.use('limestone', [1.02, 0.96, 0.88], 0.1, 0.4);
      sweep(
        d,
        around,
        AROUND,
        [
          [0, 0.9],
          [0.06, 0.92],
          [0.06, HEARTH - 0.012],
          [0.046, HEARTH],
          [-0.03, HEARTH],
        ],
        { caps: false },
      );
      face(
        d,
        Array.from({ length: AROUND + 1 }, (_, k): Vec3 => {
          const [a, b] = around(k / AROUND);
          return [a - 0.02, HEARTH - 0.0005, b * 0.985];
        }),
        0,
        1,
        0,
      );

      for (let k = 0; k < GORES; k++) gore(d, rng, k, look.dome);
      brass(d);
      lathe(
        d,
        DOME.x,
        0,
        [
          [0.17, HEARTH + DOME.high - 0.035],
          [0.17, HEARTH + DOME.high],
          [0.09, HEARTH + DOME.high + 0.03],
          [0.03, HEARTH + DOME.high + 0.05],
          [0, HEARTH + DOME.high + 0.055],
        ],
        14,
      );
      orb(d, DOME.x, HEARTH + DOME.high + 0.09, 0, 0.05, { sides: 10, rows: 6 });

      const mouth = { half: 0.4, spring: HEARTH + 0.17, rise: 0.29 };
      const wide = 0.17;
      d.use('plaster', [0.86, 0.72, 0.56], 0.2, 0.3);
      vault(
        d,
        arch(mouth.half + wide - 0.01, HEARTH, mouth.spring, mouth.rise + wide - 0.01),
        1.4,
        MOUTH - 0.05,
        false,
      );
      voussoirs(d, rng, MOUTH - 0.05, mouth, wide, 0.14, 11, [0.74, 0.38, 0.22]);
      for (const s of [-1, 1]) {
        d.use('plaster', [0.7, 0.36, 0.21], 0.2, 0.5);
        slab(d, MOUTH - 0.05, HEARTH, s * (mouth.half + wide / 2), 0.07, mouth.spring, wide / 2);
      }
      d.use('brick', [0.86, 0.7, 0.58], 0.3, 0.4, 0.8);
      vault(d, arch(mouth.half, HEARTH, mouth.spring, mouth.rise), 1.4, MOUTH - 0.1, true);
      cave(d);
      fine(d, () => {
        fire(d, rng);
        for (const [a, b] of [
          [1.5, -0.2],
          [1.24, -0.36],
          [1.62, 0.12],
        ] as const)
          boule(d, spotAt(a, HEARTH + 0.012, b, a * 5), 0.11, 1);
      });
      flue(d, room.height);
      fine(d, () => onHearth(d, rng));
    },
  };
}

/** Fresh loaves and flour on the stone beside the mouth. The lid of the mouth leans below. */
function onHearth(d: Draft, rng: Random): void {
  const lid = arch(0.29, 0, 0.17, 0.24, 8);
  const at = (o: number): Vec3[] =>
    lid.map(([b, y]): Vec3 => [DEEP + 0.115 + o - y * 0.24, 0.004 + y, b - 0.82]);
  iron(d);
  face(d, at(0.012), 0.972, 0.233, 0);
  face(d, at(-0.012), -0.972, -0.233, 0);
  d.grid(lid.length - 1, 1, false, (i, j, p) => {
    const [x, y, z] = at(j ? -0.012 : 0.012)[i]!;
    p.set([x, y, z, i * 0.05, j * 0.02]);
  });
  const x = DEEP + 0.115 - 0.2 * 0.24;
  for (const b of [-0.94, -0.7]) rod(d, [x, 0.2, b], [x + 0.055, 0.21, b], 0.007, 6);
  wood(d, 0.4);
  rod(d, [x + 0.055, 0.21, -0.98], [x + 0.055, 0.21, -0.66], 0.014, 7);
  boule(d, spotAt(1.98, HEARTH, -0.8, 0.4), 0.115, 1);
  boule(d, spotAt(1.8, HEARTH, -1.06, 1), 0.112, 0.85);
  boule(d, spotAt(2.05, HEARTH, -1.05, 0.7), 0.1, 1.1);
  bowl(d, 1.85, HEARTH, 1.02, 0.14, rng.pick(ACCENTS), [0.94, 0.88, 0.78]);
}

/** Long paddles for the oven on a rail at the wall, with a brush and a poker. */
export function peels(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0.018, 1.86, 0, 0.018, 1.95, 0.5, 0, { bevel: 0.006 });
      const hang = (b: number): void => {
        brass(d);
        rod(d, [0.03, 1.9, b], [0.085, 1.915, b], 0.007, 6);
      };
      for (const [k, b] of [-0.36, -0.04, 0.28].entries()) {
        hang(b);
        const [half, long] = [
          [0.15, 0.42],
          [0.12, 0.36],
          [0.1, 0.5],
        ][k]! as [number, number];
        const low = 0.12 + k * 0.08;
        // The blade hangs below. Its front edge is thin from years on the stone.
        d.use('beam', [0.9 - k * 0.1, 0.66 - k * 0.07, 0.45 - k * 0.05], 0.2, rng.next());
        slab(d, 0.055, low, b, 0.007, low + long, half, 0, { bevel: 0.005, shift: k });
        slab(d, 0.055, low + long, b, 0.007, low + long + 0.09, half * 0.55, 0, { shift: k });
        rod(d, [0.055, low + long, b], [0.055, 2, b], 0.016, 7);
      }
      hang(0.46);
      iron(d);
      rod(d, [0.05, 0.62, 0.46], [0.05, 1.95, 0.46], 0.007, 6);
      rod(d, [0.05, 0.63, 0.46], [0.05, 0.6, 0.38], 0.007, 6);
      disc(d, 0.05, 1.952, 0.46, 0.012, 6);
    },
  };
}
