import type { Random } from '../random.ts';
import type { Furniture } from '../street/furniture.ts';
import { grow, mixture, wreath } from '../street/green.ts';
import { brass, cells, coolLine, glow, shell, soil, warmLine } from '../street/kinds.ts';
import { ball, bulb, curve, disc, hoop, lathe, line, pole, type Boxes } from '../street/shapes.ts';
import { backrest, slats } from '../street/small.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { CABIN, doorOf } from './cabin.ts';
import { along, DEPTH, isStation, type Station } from './stations.ts';
import { REACH, SECTION, SECTIONS, TRAM_WIDTH } from './tram.ts';

/** Half the length of the roof, and where its ribs stand. */
const ROOF = 7.3;
const RIBS = [-5.4, -1.8, 1.8, 5.4] as const;
/** From the back of the platform to the feet of the ribs. */
const POST = 0.34;
const BENCH = { from: -1.45, to: 1.45, x: 0.72 } as const;
/** Boards of the station, for the writing on them. x counts from the back of the platform. */
export const NAME_BOARD = { x: 0.42, y: 2.3, half: 1.3, tall: 0.2 } as const;
/** Smaller plate below the name that tells where the trams go. */
export const TOWARDS_BOARD = { y: 1.96, half: 0.64, tall: 0.08 } as const;
export const MAP_BOARD = { x: 0.44, y: 1.52, b: -3.6, half: 1.12, tall: 0.52 } as const;
/** Slim sign at the end of the platform where trams arrive, seen from far along the street. */
export const TOTEM = { x: 0.55, b: -9.4, y: 2.72, half: 0.66, tall: 0.093, disc: 3.34 } as const;

/** Places on the platform. x counts from its back, y from its surface. */
export const onStation = (s: Station, x: number, y: number, b: number): Vec3 => [
  along(s.edge, b) - DEPTH + x,
  along(s.top, b) + y,
  b,
];
const at = onStation;

/** The way of a rib: up from its foot, back a little, and over the platform in one long bend. */
const RIB: readonly (readonly [x: number, y: number])[] = [
  [POST + 0.02, -0.3],
  [POST - 0.06, 0.8],
  [POST - 0.08, 1.75],
  [POST + 0.16, 2.6],
  [POST + 0.95, 3.12],
  [POST + 1.95, 3.36],
  [POST + 2.78, 3.62],
];
const ribAt = (steps: number): Vec3[] =>
  curve(
    RIB.map(([x, y]) => [x, y, 0]),
    steps,
  );

/** How far from the back a rib is at a height. */
const ribX = (y: number): number => ribAt(60).find(([, high]) => high >= y)![0];

/** The glass wing. u runs along the platform from -1 to 1, v from the back to the front. */
function wing(s: Station, u: number, v: number, lift = 0): Vec3 {
  const b = u * ROOF;
  // Between two ribs the glass swells, and its front hangs out like a petal.
  const bay = Math.abs(Math.sin(((b - RIBS[0]) / (RIBS[1] - RIBS[0])) * Math.PI));
  const end = Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 5));
  const reach = (2.95 + 0.42 * bay) * (0.42 + 0.58 * end);
  const x = 0.02 + reach * v;
  const y =
    2.66 + 0.92 * Math.sin(v * 1.32) ** 0.9 + 0.3 * v ** 5 + 0.13 * bay * Math.sin(v * Math.PI);
  return at(s, x, y - (1 - end) * 0.2 + lift, b);
}

type Cut = readonly [x: number, y: number];

/** Surface along the platform between two points of its cross-section, which face outwards. */
function strip(
  d: Draft,
  s: Station,
  from: Cut,
  to: Cut,
  b0 = -REACH,
  b1 = REACH,
  deep = false,
): void {
  const steps = Math.max(1, Math.round((b1 - b0) / d.by(1, 2, 4, 9)));
  const run = Math.hypot(to[0] - from[0], to[1] - from[1]);
  d.grid(1, steps, false, (i, j, p) => {
    const b = b0 + ((b1 - b0) * j) / steps;
    const [px, py] = i ? to : from;
    const down = deep && i === (from[1] < to[1] ? 0 : 1);
    p[0] = along(s.edge, b) + px;
    p[1] = down ? Math.min(along(s.ground, b), along(s.top, b)) - 0.5 : along(s.top, b) + py;
    p[2] = b;
    p[3] = b;
    p[4] = i * run;
  });
}

const STONE: Vec3 = [1.08, 1.05, 0.98];
const DARK: Vec3 = [0.62, 0.64, 0.62];

/** Where the doors of a standing tram are, along the platform. Section 0 is in front. */
export function doorPlace(section: number): number {
  const way = section === SECTIONS - 1 ? -1 : 1;
  return (1 - section) * SECTION + doorOf(section) * way;
}

function platform(d: Draft, s: Station): void {
  const back = -DEPTH;
  d.use('limestone', STONE, 0.12, s.seed);
  strip(d, s, [0, -0.6], [0, -0.03], -REACH, REACH, true);
  strip(d, s, [back, 0], [back, -0.6], -REACH, REACH, true);
  if (d.lod > 1) {
    strip(d, s, [0, -0.03], [back, 0]);
    return;
  }
  // The kerb: a rounded nose and a course of pale stone.
  strip(d, s, [0, -0.03], [-0.03, 0]);
  strip(d, s, [-0.03, 0], [-0.34, 0]);
  strip(d, s, [back + 0.26, 0], [back, 0]);
  // Ribs that feet and canes can follow, between two dark joints
  d.use('slate', [0.9, 0.95, 0.95], 0.1, s.seed);
  strip(d, s, [-0.34, 0], [-0.42, 0]);
  strip(d, s, [-0.86, 0], [-0.94, 0]);
  d.use('ceramic', [1, 0.86, 0.55], 0.12, 0.4);
  strip(d, s, [-0.42, 0], [-0.86, 0]);
  if (d.lod === 0) {
    for (let k = 0; k < 5; k++) {
      const x = -0.46 - k * 0.085;
      strip(d, s, [x, 0], [x - 0.012, 0.014]);
      strip(d, s, [x - 0.012, 0.014], [x - 0.034, 0.014]);
      strip(d, s, [x - 0.034, 0.014], [x - 0.046, 0]);
    }
  }
  d.use('paving', [1, 0.97, 0.9], 0.18, s.seed);
  strip(d, s, [-0.94, 0], [-1.98, 0]);
  strip(d, s, [-2.34, 0], [back + 0.26, 0]);
  // A band of dark slate with a brass line that swings from door to door
  d.use('slate', DARK, 0.12, s.seed);
  strip(d, s, [-1.98, 0], [-2.34, 0]);
  if (d.lod > 0) return;
  brass(d);
  const wave = (b: number): number => -2.16 + 0.1 * Math.sin((b / SECTION) * Math.PI * 2);
  d.grid(1, 96, false, (i, j, p) => {
    const b = -14 + (28 * j) / 96;
    p[0] = along(s.edge, b) + wave(b) + (i ? -0.018 : 0.018);
    p[1] = along(s.top, b) + 0.004;
    p[2] = b;
    p[3] = b;
    p[4] = i * 0.036;
  });
  coolLine(d, s.seed);
  strip(d, s, [0.003, -0.115], [0.003, -0.09], -13.6, 13.6);
  d.use('ceramic', [1, 0.72, 0.36], 0.1, 0.5);
  for (let i = 0; i < SECTIONS; i++) studs(d, s, doorPlace(i));
}

/** Studs in front of a door. */
function studs(d: Draft, s: Station, middle: number): void {
  strip(d, s, [-0.95, 0.004], [-1.42, 0.004], middle - CABIN.door, middle + CABIN.door);
  for (let k = 0; k < 13; k++) {
    for (let n = 0; n < 4; n++) {
      const b = middle - CABIN.door + 0.09 + (k * (CABIN.door * 2 - 0.18)) / 12;
      const x = along(s.edge, b) - 1.01 - n * 0.115;
      const y = along(s.top, b) + 0.004;
      const top = d.vertex(x, y + 0.012, b, 0, 1, 0, 0, 0);
      const first = d.out.vertices;
      for (let q = 0; q < 5; q++) {
        const c = Math.cos((q / 5) * Math.PI * 2);
        const z = Math.sin((q / 5) * Math.PI * 2);
        d.vertex(x + c * 0.028, y, b + z * 0.028, c * 0.6, 0.8, z * 0.6, c * 0.03, z * 0.03);
      }
      for (let q = 0; q < 5; q++) d.out.triangle(top, first + ((q + 1) % 5), first + q);
    }
  }
}

/** Iron with a green skin, for everything thin. */
const shade = (d: Draft): void => void d.use('copper', [0.8, 1.05, 0.95], 0.85, 0.35);
const enamel = (d: Draft): void => void d.use('ceramic', [0.045, 0.2, 0.2], 0.02, 0.3);

function roof(d: Draft, s: Station): void {
  const across = d.by(48, 16, 8, 4);
  const rows = d.by(10, 4, 2, 1);
  d.sheet(
    across,
    rows,
    0.035,
    (i, j, p) => {
      const [x, y, z] = wing(s, (2 * i) / across - 1, j / rows);
      p[0] = x;
      p[1] = y;
      p[2] = z;
      p[3] = (i / across) * 2 * ROOF;
      p[4] = (j / rows) * 3.3;
    },
    () => cells(d, 0.3),
    // Pale enamel below, so that the vault catches the light from the street.
    () => d.use('ceramic', [1.02, 0.97, 0.86], 0.04, 0.3),
    'sharp',
  );
  if (d.lod > 2) return;
  // Glazing bars run along the glass below.
  const n = d.by(48, 14, 6, 4);
  const row = (v: number, lift: number): Vec3[] =>
    Array.from({ length: n + 1 }, (_, i) => wing(s, (2 * i) / n - 1, v, lift));
  shade(d);
  const bars = d.by(4, 1, 0, 0);
  for (let k = 0; k < bars; k++) d.tube(row((k + 0.8) / (bars + 0.6), -0.035), 0.017, 4);
  if (d.lod === 0) {
    for (let k = 0; k <= 12; k++) {
      const u = (k / 6 - 1) * 0.98;
      d.tube(
        Array.from({ length: 9 }, (_, i) => wing(s, u, i / 8, -0.03)),
        0.012,
        4,
      );
    }
  }
  shell(d);
  d.tube(row(1, -0.01), d.by(0.045, 0.05, 0.07, 0.07), d.by(7, 4, 3, 3));
  if (d.lod > 1) return;
  // The rain runs back into a gutter.
  shade(d);
  d.tube(row(0, -0.03), 0.055, d.by(7, 4, 3, 3));
  if (d.lod > 0) return;
  warmLine(d, s.seed);
  d.tube(
    Array.from({ length: 49 }, (_, i) => wing(s, ((2 * i) / 48 - 1) * 0.985, 0.965, -0.075)),
    0.016,
    4,
  );
}

function ribs(d: Draft, s: Station): void {
  const steps = d.by(20, 9, 4, 3);
  for (const b of RIBS) {
    shell(d, s.seed);
    pole(
      d,
      ribAt(steps).map((p) => at(s, p[0], p[1], b)),
      (t) => 0.105 - 0.065 * t + 0.03 * Math.max(0, 1 - t * 7),
      d.by(9, 5, 3, 3),
      [0, 0, 1],
    );
    if (d.lod > 1) continue;
    // Two arms open sideways below the glass, like the veins of a leaf.
    for (const side of [-1, 1]) {
      const reach = Math.abs(b + side * 1.5) > ROOF - 0.4 ? 1.1 : 1.5;
      const end = wing(s, (b + side * reach) / ROOF, 0.62, -0.025);
      const middle = at(s, POST + 0.5, 2.72, b + side * reach * 0.42);
      pole(
        d,
        curve([at(s, POST, 1.95, b), middle, end], d.by(10, 4, 3, 3)),
        (t) => 0.05 - 0.03 * t,
        d.by(6, 4, 3, 3),
        [0, 0, 1],
      );
    }
    if (d.lod > 0) continue;
    // A collar at the foot, a ring below the arms and a tendril in the angle of the rib
    brass(d);
    const [x, y] = at(s, POST, 0, b);
    lathe(
      d,
      x,
      b,
      [
        [0.21, y - 0.02],
        [0.2, y + 0.04],
        [0.155, y + 0.1],
        [0.135, y + 0.24],
      ],
      16,
    );
    const [rx, ry] = at(s, POST - 0.07, 1.86, b);
    lathe(
      d,
      rx,
      b,
      [
        [0.09, ry - 0.05],
        [0.125, ry - 0.02],
        [0.125, ry + 0.02],
        [0.09, ry + 0.05],
      ],
      14,
    );
    const curl = Array.from({ length: 27 }, (_, i): Vec3 => {
      const t = i / 26;
      const a = -2.6 + t * 6.6;
      const r = 0.36 * (1 - t) ** 1.1 + 0.035;
      return at(s, POST + 0.27 + Math.cos(a) * r, 2.2 + Math.sin(a) * r, b);
    });
    pole(d, curl, (t) => 0.02 - 0.012 * t, 5, [0, 0, 1]);
  }
}

/** A tendril in the back wall. It grows from a foot, leans aside and rolls up at its end. */
function tendril(
  s: Station,
  x: number,
  foot: number,
  end: number,
  high: number,
  r: number,
): Vec3[] {
  const side = Math.sign(end - foot);
  const points: Vec3[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const b = foot + (end - foot) * t ** 1.8;
    points.push(at(s, x, 0.16 + (high - 0.16) * Math.sin((t * Math.PI) / 2), b));
  }
  // It arrives sideways and turns down into a spiral.
  for (let i = 1; i <= 14; i++) {
    const t = i / 14;
    const a = Math.PI / 2 - t * Math.PI * 2.3;
    const q = r * (1 - t * 0.72);
    points.push(at(s, x, high - r + Math.sin(a) * q, end + side * Math.cos(a) * q));
  }
  return points;
}

/** Stained glass between two ribs, drawn together with the writing. */
export interface Pane {
  from: number;
  to: number;
  low: number;
  high: number;
}
export const PANES: readonly Pane[] = [0, 1, 2].map((k) => ({
  from: RIBS[k]! + 0.1,
  to: RIBS[k + 1]! - 0.1,
  low: k === 1 ? 2.56 : 2.12,
  high: 2.74,
}));
export const PANE_X = POST - 0.02;

/** Enamel plate with a white edge that looks at the track. */
function plate(d: Draft, s: Station, x: number, y: number, b: number, half: number, tall: number) {
  const [px, py] = at(s, x, y, b);
  shell(d, s.seed);
  d.block(px - 0.045, py - tall - 0.035, b, 0.04, py + tall + 0.035, half + 0.035, 0, true);
  enamel(d);
  d.block(px - 0.044, py - tall, b, 0.044, py + tall, half, 0, true);
  if (d.lod > 0) return;
  brass(d);
  const inset = Math.min(0.03, tall * 0.13);
  const corner = (q: number, w: number): Vec3 => [
    px + 0.004,
    py + w * (tall - inset),
    b + q * (half - inset),
  ];
  d.tube([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), corner(-1, -1)], 0.007, 4);
}

/** The wall at the back: tracery, stained glass, the name and a map of the line. */
function screen(d: Draft, s: Station): void {
  if (d.lod > 1) return;
  const x = PANE_X;
  for (let k = 0; k < 3; k++) {
    const from = RIBS[k]!;
    const to = RIBS[k + 1]!;
    const middle = k === 1;
    shade(d);
    const n = d.by(12, 4, 3, 3);
    const bar = (y: number, arch: number, r: number): void => {
      // Up here the ribs bend away from the wall, and short arms reach out to them.
      const arm = y > 2.2 ? 0.1 : 0;
      const [a, b] = [from + arm, to - arm];
      const way = Array.from({ length: n + 1 }, (_, i) =>
        at(s, x, y + arch * Math.sin((Math.PI * i) / n), a + ((b - a) * i) / n),
      );
      const ends = [from, to].map((e) => at(s, ribX(y), y, e));
      d.tube(arm ? [ends[0]!, ...way, ends[1]!] : way, r, d.by(6, 4, 3, 3));
    };
    bar(middle ? 2.56 : 2.12, 0, 0.022);
    bar(2.74, 0, 0.022);
    bar(0.16, 0, 0.028);
    if (middle) continue;
    bar(1.02, 0.06, 0.03);
    if (d.lod > 0) continue;
    for (const side of [-1, 1]) {
      const foot = side < 0 ? from + 0.12 : to - 0.12;
      for (const [reach, high, r] of [
        [0.4, 0.95, 0.11],
        [0.85, 0.78, 0.13],
        [1.36, 0.6, 0.12],
      ] as const) {
        const way = tendril(s, x, foot, foot - side * reach, high, r);
        pole(d, way, (t) => 0.017 - 0.009 * t, 5, [1, 0, 0]);
      }
    }
  }
  plate(d, s, MAP_BOARD.x, MAP_BOARD.y, MAP_BOARD.b, MAP_BOARD.half, MAP_BOARD.tall);
  plate(d, s, NAME_BOARD.x, NAME_BOARD.y, 0, NAME_BOARD.half, NAME_BOARD.tall);
  const { y, half, tall } = TOWARDS_BOARD;
  plate(d, s, NAME_BOARD.x, y, 0, half, tall);
}

function bench(d: Draft, s: Station): void {
  const [x, y] = at(s, BENCH.x, 0, 0);
  const path = line(x, BENCH.to, x, BENCH.from);
  // The seat is level, so its feet are as long as the slope needs.
  shell(d, s.seed);
  for (const b of [BENCH.from + 0.28, 0, BENCH.to - 0.28]) {
    const foot = at(s, 0, 0, b)[1];
    d.tube(
      curve(
        [
          [x + 0.16, foot - 0.04, b],
          [x + 0.05, (foot + y) / 2 + 0.2, b],
          [x + 0.1, y + 0.42, b],
        ],
        d.by(6, 3, 3, 3),
      ),
      0.045,
      d.by(6, 4, 3, 3),
    );
  }
  slats(d, path, d.by(5, 1, 1, 1), -0.24, 0.27, y + 0.47, s.seed);
  backrest(d, path, d.by(7, 1, 1, 1), -0.22, y + 0.47, s.seed);
}

/** Flower lamp that hangs from the glass. */
function lamp(d: Draft, s: Station, b: number): void {
  const [x, y] = wing(s, b / ROOF, 0.52, -0.04);
  brass(d);
  d.tube(
    [
      [x, y, b],
      // Into the bulb
      [x, y - 0.38, b],
    ],
    0.012,
    4,
  );
  d.use('ceramic', [1, 0.94, 0.8], 0.05, 0.5);
  lathe(
    d,
    x,
    b,
    [
      [0.15, y - 0.5],
      [0.135, y - 0.42],
      [0.08, y - 0.34],
      [0.02, y - 0.29],
    ],
    d.by(18, 6, 4, 4),
    {
      plain: true,
      // Six petals open towards the rim.
      shape: (a, t) => (d.lod > 0 ? 1 : 1 + 0.1 * (1 - t) ** 2 * Math.cos(a * 6)),
    },
  );
  // Its inside, for whoever sits below
  if (d.lod === 0)
    lathe(
      d,
      x,
      b,
      [
        [0.02, y - 0.3],
        [0.078, y - 0.35],
        [0.15, y - 0.5],
      ],
      18,
      { plain: true, shape: (a, t) => 1 + 0.1 * t ** 2 * Math.cos(a * 6) },
    );
  glow(d);
  if (d.lod > 0) bulb(d, x, y - 0.44, b, 0.09);
  else ball(d, x, y - 0.45, b, 0.075, 12);
}

/** Pots at both ends of the roof, and something green along the gutter. */
function flowers(d: Draft, s: Station, rng: Random): void {
  const mix = mixture(rng);
  for (const b of [-6.75, 6.75]) {
    const [x, y] = at(s, 0.62, 0, b);
    const sides = d.by(22, 8, 4, 4);
    shell(d, s.seed);
    lathe(
      d,
      x,
      b,
      [
        [0.24, y - 0.05],
        [0.32, y + 0.08],
        [0.4, y + 0.38],
        [0.42, y + 0.56],
        [0.39, y + 0.58],
        [0.36, y + 0.52],
      ],
      sides,
    );
    if (d.lod === 0) {
      brass(d);
      lathe(
        d,
        x,
        b,
        [
          [0.412, y + 0.4],
          [0.422, y + 0.42],
          [0.424, y + 0.45],
        ],
        sides,
      );
    }
    soil(d);
    disc(d, x, y + 0.53, b, 0.37, d.by(14, 6, 4, 4));
    wreath(d, rng, mix, x, y + 0.52, b, 0.17, d.by(4, 2, 1, 1), 0.33);
  }
  for (const b of [-4.6, -2.6, 4.4]) {
    const [x, y] = wing(s, b / ROOF, 0, 0.02);
    grow(d, rng, 'trailing', x - 0.02, y, b, rng.range(0.34, 0.46), rng.range(0.6, 0.9), 0);
  }
}

/** Slender mast with a disc that can be seen from far along the street, and the name. */
function totem(d: Draft, s: Station): void {
  const { b, half, tall, disc: up } = TOTEM;
  const [x, y] = at(s, TOTEM.x, 0, b);
  shell(d, s.seed);
  d.tube(
    curve(
      [
        [x, y - 0.3, b],
        [x - 0.02, y + 1.4, b],
        [x, y + up - 0.36, b],
      ],
      d.by(8, 3, 3, 3),
    ),
    (t) => 0.075 - 0.035 * t,
    d.by(9, 4, 3, 3),
  );
  const u: Vec3 = [1, 0, 0];
  const v: Vec3 = [0, 1, 0];
  const n = d.by(36, 12, 4, 4);
  brass(d);
  d.tube(hoop(x, y + up, b, 0.36, n, u, v), d.by(0.032, 0.04, 0.04, 0.04), d.by(7, 4, 3, 3));
  enamel(d);
  for (const side of [1, -1]) {
    const z = b + side * 0.02;
    const middle = d.vertex(x, y + up, z, 0, 0, side, 0.4, 0.4);
    const first = d.out.vertices;
    for (let i = 0; i < n; i++) {
      const c = Math.cos((i / n) * Math.PI * 2) * 0.35;
      const q = Math.sin((i / n) * Math.PI * 2) * 0.35;
      d.vertex(x + c, y + up + q, z, 0, 0, side, 0.4 + c, 0.4 + q);
    }
    for (let i = 0; i < n; i++) {
      const a = first + i;
      const e = first + ((i + 1) % n);
      if (side > 0) d.out.triangle(middle, a, e);
      else d.out.triangle(middle, e, a);
    }
  }
  // Name plate across the platform
  const px = x + half + 0.04;
  const py = y + TOTEM.y;
  shell(d, s.seed);
  d.block(px, py - tall - 0.02, b, half + 0.02, py + tall + 0.02, 0.022, 0, true);
  enamel(d);
  d.block(px, py - tall, b, half, py + tall, 0.026, 0, true);
  if (d.lod > 0) return;
  brass(d);
  lathe(
    d,
    x,
    b,
    [
      [0.17, y - 0.02],
      [0.16, y + 0.03],
      [0.09, y + 0.16],
    ],
    14,
  );
  coolLine(d, s.seed);
  d.tube(hoop(x, y + up, b, 0.4, 36, u, v), 0.009, 4);
}

/** Above the rails. Two rails here give power to a tram that stands at the stop. */
export const CHARGER = { y: 5.15, half: 1.7 } as const;

/** Two arms that reach over the tram and hold the rails from which it takes its power. */
function charger(d: Draft, s: Station): void {
  // The middle of the track, and heights from the rails instead of the platform
  const over = DEPTH + TRAM_WIDTH / 2 + 0.07;
  const high = CHARGER.y - CABIN.floor;
  for (const b of [RIBS[1], RIBS[2]]) {
    shell(d, s.seed);
    const arm = curve(
      [
        at(s, POST + 1.4, 3.2, b),
        at(s, POST + 2.3, 3.72, b),
        at(s, POST + 2.95, 4.5, b * 0.98),
        at(s, over - 0.9, high + 0.42, b * 0.92),
        at(s, over - 0.1, high + 0.4, b * 0.84),
        at(s, over + 0.36, high + 0.2, b * 0.8),
      ],
      d.by(18, 8, 4, 3),
    );
    pole(d, arm, (t) => 0.075 - 0.04 * t, d.by(8, 4, 3, 3), [0, 0, 1]);
    if (d.lod > 1) continue;
    brass(d);
    // A tendril below the arm, and the insulator that carries the rails
    const curl = Array.from({ length: 23 }, (_, i): Vec3 => {
      const t = i / 22;
      const a = 2.5 + t * 6;
      const q = 0.3 * (1 - t) ** 1.1 + 0.03;
      return at(s, over - 1.02 + Math.cos(a) * q, high + 0.12 + Math.sin(a) * q, b * 0.93);
    });
    if (d.lod === 0) pole(d, curl, (t) => 0.017 - 0.009 * t, 5, [0, 0, 1]);
    const [x, y] = at(s, over, high, b * 0.84);
    d.use('ceramic', [0.5, 0.2, 0.1], 0.05, 0.3);
    lathe(
      d,
      x,
      b * 0.84,
      [
        [0.03, y + 0.04],
        [0.07, y + 0.08],
        [0.045, y + 0.14],
        [0.07, y + 0.18],
        [0.045, y + 0.24],
        [0.06, y + 0.29],
        [0.02, y + 0.38],
      ],
      d.by(12, 5, 3, 3),
    );
  }
  if (d.lod > 1) return;
  for (const side of [-0.16, 0.16]) {
    d.use('copper', [1.1, 0.95, 0.8], 0.15, 0.3);
    d.tube(
      [-1, -0.8, 0.8, 1].map((k) =>
        at(s, over + side, high + (Math.abs(k) === 1 ? 0.16 : 0.02), k * CHARGER.half),
      ),
      0.022,
      d.by(6, 4, 3, 3),
    );
  }
  d.use('copper', [1.1, 0.95, 0.8], 0.15, 0.3);
  for (const b of [RIBS[1] * 0.84, RIBS[2] * 0.84]) {
    d.tube([at(s, over - 0.16, high + 0.03, b), at(s, over + 0.16, high + 0.03, b)], 0.018, 4);
  }
  if (d.lod > 0) return;
  coolLine(d, s.seed);
  // It lies on the bars that hold both rails.
  const ends = [RIBS[1], RIBS[2]].map((b) => at(s, over, high + 0.055, b * 0.86));
  d.tube(ends, 0.011, 4);
}

/** A tram stop: platform, glass roof on ribs, bench, lamps, name, line map and flowers. */
export function buildStation(d: Draft, rng: Random, item: Furniture): void {
  if (!isStation(item)) return;
  platform(d, item);
  roof(d, item);
  if (d.lod > 2) return;
  ribs(d, item);
  charger(d, item);
  if (d.lod > 1) return;
  screen(d, item);
  bench(d, item);
  for (const b of [-3.6, 0, 3.6]) lamp(d, item, b);
  flowers(d, item, rng);
  totem(d, item);
}

/** What stops the player. The surface to walk on comes from `platformSlabs`. */
export function shapeStation(boxes: Boxes, item: Furniture): void {
  if (!isStation(item)) return;
  const s = item;
  for (const b of RIBS) {
    const [x, y] = at(s, POST - 0.03, 0, b);
    boxes.add(x, b, 0.11, 0.11, y - 0.3, y + 2.7);
  }
  const wall = (from: number, to: number, x: number, half: number, high: number): void => {
    const b = (from + to) / 2;
    const [px, y] = at(s, x, 0, b);
    boxes.add(px, b, half, (to - from) / 2, y - 0.4, y + high);
  };
  wall(RIBS[0], RIBS[1], 0.36, 0.07, 2.1);
  wall(RIBS[2], RIBS[3], 0.34, 0.05, 1.1);
  wall(RIBS[1], RIBS[2], 0.42, 0.08, 1);
  const [bx, by] = at(s, BENCH.x, 0, 0);
  boxes.add(bx + 0.02, 0, 0.26, BENCH.to, by - 0.4, by + 0.47, true);
  for (const b of [-6.75, 6.75]) {
    const [x, y] = at(s, 0.62, 0, b);
    boxes.add(x, b, 0.33, 0.33, y - 0.3, y + 0.58, true);
  }
  const [tx, ty] = at(s, TOTEM.x, 0, TOTEM.b);
  boxes.add(tx, TOTEM.b, 0.06, 0.06, ty - 0.3, ty + 3.6);
  // The roof can be stood on.
  for (let k = 0; k < 7; k++) {
    for (let v = 0; v < 3; v++) {
      const u = ((k + 0.5) / 7) * 2 - 1;
      const [x, y, z] = wing(s, u, (v + 0.5) / 3);
      const [x0] = wing(s, u, v / 3);
      const [x1] = wing(s, u, (v + 1) / 3);
      boxes.add(x, z, (x1 - x0) / 2, ROOF / 7, y - 0.09, y, true);
    }
  }
}
