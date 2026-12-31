import type { Random } from '../../random.ts';
import { iron, orb, rod, rope, slab, unit } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, face, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { mix, shade } from './home-things.ts';
import { enamel, FLAT, matt, turned } from './kitchen-things.ts';
import { cut, grown, onWall, posed, strip } from './workshop-things.ts';

/**
 * What both glass workshops share. Nothing in the city is transparent indoors, so glass is thick and
 * dark at its foot, pale at its rim, and a window is mirrored in its side.
 */

/** The colours of the shards, in the order of the rainbow. */
export const HUES: readonly Vec3[] = [
  [0.66, 0.07, 0.08],
  [0.84, 0.28, 0.07],
  [0.92, 0.58, 0.1],
  [0.6, 0.66, 0.13],
  [0.13, 0.48, 0.2],
  [0.07, 0.46, 0.42],
  [0.13, 0.42, 0.7],
  [0.1, 0.15, 0.56],
  [0.38, 0.14, 0.54],
  [0.74, 0.22, 0.45],
];
/** Glass without any colour still has the green of its edge. */
export const CLEAR: Vec3 = [0.6, 0.78, 0.74];
/** What the canal looked like before, and looks like again. */
export const CANAL: Vec3 = [0.12, 0.5, 0.36];
const PALE: Vec3 = [0.92, 0.98, 0.96];

/** 0 is the thick glass of a foot, 1 the colour itself, and 2 a rim that catches the light. */
export const toneOf = (tint: Vec3, k: number): Vec3 =>
  k < 1 ? shade(tint, 0.5 + 0.5 * k) : mix(tint, PALE, 0.68 * (k - 1));

/** Light through glass. The lamps of the city are warm, which would turn every blue into grey. */
export const lit = (d: Draft, tint: Vec3, seed = 0): void =>
  void d.use('emissive', glowing(tint), 0, seed);
export const glowing = ([r, g, b]: Vec3): Vec3 => [r, g * 1.45, b * 2.5];

type Ring = readonly [r: number, h: number, tone: number];

export type Vessel = 'vase' | 'tumbler' | 'goblet' | 'carafe' | 'bowl' | 'bottle' | 'flask' | 'jar';

/** All of them are 1 tall. After the rim the line goes on down the inside. */
const VESSELS: Record<Vessel, readonly Ring[]> = {
  vase: [
    [0.16, 0, 0],
    [0.22, 0.03, 0.4],
    [0.31, 0.3, 0.9],
    [0.29, 0.5, 1.1],
    [0.14, 0.78, 1.4],
    [0.23, 1, 2],
    [0.2, 0.99, 1.5],
    [0.11, 0.8, 0.4],
  ],
  tumbler: [
    [0.3, 0, 0],
    [0.34, 0.05, 0.4],
    [0.41, 1, 1.9],
    [0.37, 1, 2],
    [0.31, 0.14, 0.7],
    [0, 0.12, 0.5],
  ],
  goblet: [
    [0.25, 0, 1.6],
    [0.05, 0.07, 1],
    [0.035, 0.42, 1.2],
    [0.21, 0.56, 0.9],
    [0.27, 0.78, 1.2],
    [0.24, 1, 2],
    [0.21, 1, 1.7],
    [0.22, 0.78, 0.6],
    [0, 0.58, 0.4],
  ],
  carafe: [
    [0.24, 0, 0],
    [0.32, 0.05, 0.4],
    [0.33, 0.28, 0.9],
    [0.19, 0.56, 1.2],
    [0.09, 0.74, 1.4],
    [0.09, 0.9, 1.5],
    [0.15, 1, 2],
    [0.11, 0.98, 1],
  ],
  bowl: [
    [0.3, 0, 0],
    [0.36, 0.07, 0.4],
    [0.74, 0.55, 1.1],
    [0.98, 1, 2],
    [0.92, 1, 1.8],
    [0.64, 0.5, 0.8],
    [0, 0.16, 0.4],
  ],
  bottle: [
    [0.19, 0, 0],
    [0.22, 0.04, 0.4],
    [0.21, 0.58, 1],
    [0.08, 0.77, 1.3],
    [0.08, 0.94, 1.5],
    [0.11, 0.96, 2],
    [0.1, 1, 1.8],
    [0.05, 0.98, 0.3],
  ],
  flask: [
    [0.26, 0, 0],
    [0.38, 0.11, 0.5],
    [0.39, 0.3, 0.9],
    [0.24, 0.54, 1.2],
    [0.07, 0.68, 1.4],
    [0.07, 0.95, 1.6],
    [0.11, 1, 2],
    [0.05, 0.98, 0.3],
  ],
  jar: [
    [0.29, 0, 0],
    [0.33, 0.05, 0.5],
    [0.33, 0.72, 1.1],
    [0.26, 0.83, 1.3],
    [0.27, 1, 2],
    [0.23, 1, 1.6],
    [0.22, 0.7, 0.5],
  ],
};

interface Look {
  sides?: number;
  /** The day or a lamp shines through it. */
  light?: number;
  /** Where the window is mirrored, as an angle around it. None without a number. */
  sheen?: number;
}

/** Radius of a turned line at a height, on its outer side. */
function radiusAt(rings: readonly Ring[], h: number): number {
  for (let k = 1; k < rings.length; k++) {
    const [a, b] = [rings[k - 1]!, rings[k]!];
    if (h > b[1] || b[1] <= a[1]) continue;
    return a[0] + ((b[0] - a[0]) * (h - a[1])) / (b[1] - a[1]);
  }
  return rings.at(-1)![0];
}

/** Turned body of glass that stands at the origin. */
export function blown(
  d: Draft,
  tall: number,
  rings: readonly Ring[],
  tint: Vec3,
  { sides = 9, light = 0, sheen = 0.55 }: Look = {},
): void {
  const tones = rings.map(([, , k]) => toneOf(tint, k));
  if (light > 0) lit(d, tint, light);
  else enamel(d, tint);
  turned(
    d,
    [0, 0, 0],
    rings.map(([r, h]) => [r * tall, h * tall] as const),
    sides,
    light > 0 ? tones.map(glowing) : tones,
  );
  if (Number.isNaN(sheen)) return;
  // Two panes of a window, a little in front of the glass
  enamel(d, [1.15, 1.2, 1.2]);
  const wide = 0.24;
  for (const s of [0, 1])
    d.grid(1, 2, false, (i, j, p) => {
      const h = 0.24 + j * 0.13;
      const a = sheen - s * (wide + 0.07) - i * wide;
      const r = radiusAt(rings, h) * tall * 1.02 + 0.001;
      p.set([Math.cos(a) * r, h * tall, Math.sin(a) * r, 0.5 + i * 0.02, 1.5 + j * 0.02]);
    });
}

/** One of the usual shapes. */
export const vessel = (
  d: Draft,
  what: Vessel,
  x: number,
  y: number,
  z: number,
  tall: number,
  tint: Vec3,
  look?: Look,
): void => blown(d.at(x, y, z, 0), tall, VESSELS[what], tint, look);

/** Heap of broken glass of one colour. */
export function shards(
  d: Draft,
  rng: Random,
  [x, y, z]: Vec3,
  r: number,
  tint: Vec3,
  count: number,
): void {
  enamel(d, shade(tint, 0.55));
  orb(d, x, y, z, r * 0.97, { tall: 0.28, sides: 10, rows: 4 });
  for (let k = 0; k < count; k++) {
    const a = k * 2.4;
    const q = r * 0.92 * Math.sqrt((k + 0.3) / count);
    const n = unit([rng.range(-0.7, 0.7), 1, rng.range(-0.7, 0.7)]);
    const turn = rng.range(0, TAU);
    const u = unit([
      Math.cos(turn),
      -(n[0] * Math.cos(turn) + n[2] * Math.sin(turn)),
      Math.sin(turn),
    ]);
    const v: Vec3 = [
      u[1] * n[2] - u[2] * n[1],
      u[2] * n[0] - u[0] * n[2],
      u[0] * n[1] - u[1] * n[0],
    ];
    const size = Math.max(0.016, r * rng.range(0.24, 0.42));
    const o: Vec3 = [
      x + Math.cos(a) * q,
      y + r * 0.3 * (1 - (q / r) ** 2) + 0.012,
      z + Math.sin(a) * q,
    ];
    const at = (s: number, t: number): Vec3 =>
      [0, 1, 2].map((i) => o[i]! + (u[i]! * s + v[i]! * t) * size) as unknown as Vec3;
    enamel(d, toneOf(tint, rng.range(0.5, 2)));
    d.quad(at(-1, rng.range(-0.3, 0.3)), at(0.2, 0.7), at(1, rng.range(-0.2, 0.4)), at(-0.1, -0.8));
  }
}

/** Metal that looks like steel in a room, where real steel would be black. */
export const bright = (d: Draft, tone = 1): void =>
  void d.use('ceramic', [0.5 * tone, 0.54 * tone, 0.57 * tone], 0.05, 0.3);

/** Blowing pipe from its mouthpiece to its hot end. */
export function pipe(d: Draft, a: Vec3, b: Vec3): void {
  const at = (t: number): Vec3 =>
    [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * t) as unknown as Vec3;
  bright(d);
  rod(d, a, b, 0.011, 6);
  wood(d, 0.4);
  rod(d, at(0.12), at(0.42), 0.0175, 7);
  brass(d);
  rod(d, at(0), at(0.03), 0.015, 6);
}

/** Outline of an arched opening whose sill lies at 0. It is `w` wide to each side. */
export const archLine = (w: number, h: number, n = 8): Vec2[] => [
  [-w, 0],
  [w, 0],
  ...Array.from({ length: n + 1 }, (_, k): Vec2 => {
    const a = (k / n) * Math.PI;
    return [Math.cos(a) * w, h - w + Math.sin(a) * w];
  }),
];

/** Polygon that is hot in its middle. It looks along x. */
export function heat(d: Draft, x: number, y: number, line: readonly Vec2[], power = 1): void {
  const [cu, cv] = [0, 1].map((k) => line.reduce((sum, p) => sum + p[k]!, 0) / line.length) as [
    number,
    number,
  ];
  const put = ([u, v]: Vec2, tint: Vec3): number => {
    d.use('emissive', shade(tint, power), 0, 1);
    return d.vertex(x, y + v, -u, 1, 0, 0, 0.5 + u * 0.1, 0.5 + v * 0.1);
  };
  const middle = put([cu, cv], [1, 1.12, 0.95]);
  const rim = line.map((p) => put(p, [1, 0.62, 0.26]));
  rim.forEach((i, k) => d.out.triangle(middle, i, rim[(k + 1) % rim.length]!));
}

/**
 * Glowing opening of a furnace, in a block of firebricks that stands out of the wall behind it by
 * `deep`. The front of the block is at x = 0, and its sill at `y`.
 */
export function mouth(
  d: Draft,
  y: number,
  w: number,
  h: number,
  deep: number,
  { rim = 0.08, power = 1 }: { rim?: number; power?: number } = {},
): void {
  const line = archLine(w, h);
  const outer = grown(line, rim);
  const at = ([u, v]: Vec2, o: number): Vec3 => [o, y + v, -u];
  const hollow = deep * 0.8;
  line.forEach((p, i) => {
    const k = (i + 1) % line.length;
    const [q, a, b] = [line[k]!, outer[i]!, outer[k]!];
    d.use('plaster', [1.02, 0.8, 0.56], 0.2, 0.3);
    d.quad(at(a, 0), at(b, 0), at(q, 0), at(p, 0), i * 0.3);
    d.quad(at(b, 0), at(a, 0), at(a, -deep), at(b, -deep), i * 0.3);
    d.use('emissive', shade([1, 0.5, 0.18], power), 0, 0.1);
    d.quad(at(p, 0), at(q, 0), at(q, -hollow), at(p, -hollow));
  });
  heat(d, -hollow, y, line, power);
}

const HOT: Vec3 = [1, 0.56, 0.2];

/** Vase at the end of a pipe, still hot. It grows along the own y axis. */
export function hotVase(d: Draft, size: number, tint: Vec3): void {
  d.use('emissive', HOT, 0, 0.6);
  const rows = [
    [0.012, 0],
    [0.035, 0.05],
    [0.05, 0.12],
    [0.1, 0.2],
    [0.13, 0.3],
    [0.12, 0.42],
    [0.07, 0.5],
    [0, 0.52],
  ] as const;
  turned(
    d,
    [0, 0, 0],
    rows.map(([r, h]) => [r * size, h * size] as const),
    12,
    // The colour comes back where it cools down.
    rows.map(([, h]) => mix([1, 0.95, 0.55], glowing(shade(tint, 0.7)), Math.min(1, h * 1.7))),
  );
}

/**
 * The bench of a glass blower: a seat between two long arms, on which the pipe rolls. Whoever works
 * sits at the origin and looks along x. Water, blocks and tools are where the hand expects them.
 */
export function blowerBench(d: Draft, tint: Vec3): void {
  wood(d, 0.3);
  slab(d, 0, 0.415, 0, 0.2, 0.46, 0.6, 0, { bevel: 0.01 });
  for (const s of [-1, 1]) {
    wood(d, 0.5 + s * 0.2);
    for (const a of [-0.24, 0.86]) slab(d, a, 0, s * 0.62, 0.035, 0.74, 0.03, 0, FLAT);
    slab(d, 0.31, 0.12, s * 0.62, 0.6, 0.18, 0.018, 0, FLAT);
    slab(d, 0.31, 0.74, s * 0.62, 0.68, 0.78, 0.045, 0, { bevel: 0.008 });
    // Rails of iron, polished by thousands of pipes
    bright(d, 0.9);
    slab(d, 0.31, 0.78, s * 0.62, 0.67, 0.788, 0.02, 0, FLAT);
  }
  // Board for the tools at the right hand
  wood(d, 0.1);
  slab(d, 0.1, 0.56, 0.82, 0.3, 0.585, 0.16, 0, FLAT);
  iron(d);
  for (const a of [-0.1, 0.28]) slab(d, a, 0.4, 0.7, 0.012, 0.56, 0.06, 0, FLAT);
  bright(d);
  // Jacks: two blades on a spring
  for (const s of [-1, 1])
    d.tube(
      curve(
        [
          [-0.14, 0.6, 0.76],
          [0.02, 0.6, 0.76 + s * 0.035],
          [0.24, 0.6, 0.76 + s * 0.018],
        ],
        4,
      ),
      0.006,
      4,
    );
  rod(d, [-0.12, 0.6, 0.86], [0.24, 0.6, 0.88], 0.006, 5);
  wood(d, 0.7);
  slab(d, 0.26, 0.587, 0.9, 0.09, 0.6, 0.05, 0.06, FLAT);
  // Bucket with water, in which the wooden blocks swim
  const [bx, bz] = [0.42, 0.92];
  enamel(d, tint);
  turned(
    d,
    [bx, 0, bz],
    [
      [0.13, 0],
      [0.17, 0.3],
      [0.175, 0.31],
      [0.16, 0.3],
      [0.15, 0.24],
    ],
    14,
  );
  enamel(d, [0.12, 0.3, 0.32]);
  turned(
    d,
    [bx, 0.24, bz],
    [
      [0.152, 0],
      [0, 0.001],
    ],
    14,
  );
  wood(d, 0.5);
  orb(d, bx - 0.04, 0.245, bz + 0.03, 0.055, { tall: 0.6, sides: 8, rows: 4 });
  rod(d, [bx - 0.02, 0.26, bz + 0.03], [bx + 0.18, 0.36, bz - 0.06], 0.01, 5);
}

/** The pipe that lies on the bench, with a vase at its end that sticks out at +z or −z. */
export function onBench(d: Draft, tint: Vec3, way: 1 | -1, size = 1): void {
  const [x, y] = [0.62, 0.802];
  pipe(d, [x, y, -way * 0.86], [x, y, way * 0.84]);
  posed(d, [x, y, way * 0.82], [1, 0, 0], [0, 0, way], (own) => hotVase(own, size, tint));
}

/** Rack of pipes at a wall behind x = 0. Some of them have been used today. */
export function pipeRack(d: Draft, half: number, count: number): void {
  wood(d, 0.25);
  slab(d, 0.05, 0.02, 0, 0.09, 0.09, half, 0, { bevel: 0.006 });
  slab(d, 0.02, 1.02, 0, 0.02, 1.12, half, 0, { bevel: 0.006 });
  slab(d, 0.08, 1.05, 0, 0.012, 1.09, half, 0, FLAT);
  for (let k = 0; k <= count; k++)
    slab(
      d,
      0.055,
      1.05,
      -half + (k / count) * half * 2 * 0.98 + half * 0.02,
      0.035,
      1.09,
      0.008,
      0,
      FLAT,
    );
  for (let k = 0; k < count; k++) {
    const z = -half + ((k + 0.5) / count) * half * 2;
    const tall = 1.42 + ((k * 5) % 4) * 0.05;
    pipe(d, [0.055, 0.09 + tall, z + 0.01], [0.075, 0.09, z]);
    if (k % 3 === 1) continue;
    enamel(d, toneOf(HUES[(k * 3) % HUES.length]!, 1.1));
    orb(d, 0.075, 0.13, z, 0.034, { tall: 1.3, sides: 7, rows: 4 });
  }
}

export type Lamp = 'globe' | 'drop' | 'bell' | 'barrel' | 'onion' | 'star';

/** Outlines of lamps, 1 tall, from the lower end to the cap. The wall of drawings uses them too. */
export const LAMPS: Record<Lamp, readonly (readonly [r: number, h: number])[]> = {
  globe: [
    [0.12, 0.02],
    [0.36, 0.16],
    [0.47, 0.42],
    [0.42, 0.68],
    [0.2, 0.88],
    [0.12, 0.92],
  ],
  drop: [
    [0.02, 0],
    [0.26, 0.12],
    [0.36, 0.3],
    [0.28, 0.54],
    [0.13, 0.78],
    [0.09, 0.92],
  ],
  bell: [
    [0.46, 0.06],
    [0.4, 0.12],
    [0.33, 0.36],
    [0.29, 0.62],
    [0.18, 0.82],
    [0.1, 0.92],
  ],
  barrel: [
    [0.2, 0.04],
    [0.3, 0.1],
    [0.34, 0.46],
    [0.3, 0.8],
    [0.2, 0.87],
    [0.12, 0.92],
  ],
  onion: [
    [0.1, 0],
    [0.34, 0.12],
    [0.5, 0.32],
    [0.34, 0.54],
    [0.14, 0.72],
    [0.09, 0.92],
  ],
  star: [
    [0.03, 0],
    [0.2, 0.22],
    [0.48, 0.46],
    [0.2, 0.7],
    [0.12, 0.85],
    [0.1, 0.92],
  ],
};

/** Coloured lantern on a cord. Its lower end is at y = 0, and its cord ends at `top`. */
export function lantern(
  d: Draft,
  what: Lamp,
  tall: number,
  top: number,
  tint: Vec3,
  { light = 0.02, second, sides = 12 }: { light?: number; second?: Vec3; sides?: number } = {},
): void {
  // A large one is blown in a mould with ribs, and its outline is round.
  const large = sides > 20;
  const line = large
    ? curve(
        LAMPS[what].map(([r, h]): Vec3 => [r, h, 0]),
        14,
      ).map(([r, h]): Vec2 => [r, h])
    : LAMPS[what];
  const [a, b] = [glowing(shade(tint, 0.95)), glowing(second ?? mix(tint, PALE, 0.35))];
  d.use('emissive', a, 0, light);
  // Stripes of two colours, as they were laid on the hot glass
  d.grid(
    sides,
    line.length - 1,
    true,
    (i, j, p) => {
      const q = (-(i % sides) / sides) * TAU;
      const [r, h] = line[j]!;
      const rib = large ? 1 + 0.035 * Math.cos(q * 8) : 1;
      const wide = r * tall * (what === 'star' ? 1 - 0.32 * (i % 2) : rib);
      p.set([Math.cos(q) * wide, h * tall, Math.sin(q) * wide, 0.5 + i * 0.01, 1.5 + j * 0.01]);
    },
    (i, j) => {
      if (large) return mix(a, b, 0.5 + 0.5 * Math.sin(((i + j * 0.8) / sides) * TAU * 4));
      return (i % sides) % 4 < 2 ? a : j % 2 ? b : mix(a, b, 0.6);
    },
  );
  const [r, h] = line[0]!;
  if (r > 0.08) {
    d.use('emissive', glowing(mix(tint, PALE, 0.6)), 0, light);
    turned(
      d,
      [0, h * tall, 0],
      [
        [0, 0.001],
        [r * tall, 0],
      ],
      sides,
    );
  }
  brass(d);
  turned(
    d,
    [0, tall * 0.9, 0],
    [
      [0.15 * tall, 0],
      [0.13 * tall, 0.04 * tall],
      [0.05 * tall, 0.08 * tall],
      [0.012, 0.13 * tall],
    ],
    9,
  );
  matt(d, [0.1, 0.09, 0.08]);
  rod(d, [0, tall, 0], [0, top, 0], 0.0045, 4);
}

/**
 * The float that went wrong: it leans, it has a dent, and a second bubble grew out of it. It hangs in
 * a net of rope from a hook at the height `top`, and its middle is at y = 0.
 */
export function floatInNet(d: Draft, r: number, top: number): void {
  const at = (a: number, b: number, more = 1): Vec3 => {
    const dent = 1 - 0.2 * Math.exp(-(((Math.cos(a - 0.5) * Math.cos(b) - 0.9) / 0.35) ** 2));
    const q = r * more * dent;
    return [
      (Math.cos(a) * Math.cos(b) + 0.16 * Math.sin(b)) * q,
      Math.sin(b) * q * 0.93,
      Math.sin(a) * Math.cos(b) * q * 1.08,
    ];
  };
  const [sides, rows] = [16, 10];
  enamel(d, CANAL);
  d.grid(
    sides,
    rows,
    true,
    (i, j, p) => {
      const [a, b] = [(-(i % sides) / sides) * TAU, (j / rows - 0.5) * Math.PI];
      p.set([...at(a, b), 0.5 + i * 0.01, 1.5 + j * 0.01]);
    },
    // The light falls in from above and gathers below.
    (_, j) => toneOf(CANAL, j < 3 ? 1.5 - j * 0.25 : j > 8 ? 1.5 : 0.5 + j * 0.09),
  );
  enamel(d, toneOf(CANAL, 1.3));
  orb(d, r * 0.75, -r * 0.55, -r * 0.5, r * 0.3, { sides: 9, rows: 6 });
  enamel(d, [1.15, 1.2, 1.2]);
  for (const s of [0, 1])
    d.grid(1, 3, false, (i, j, p) => {
      p.set([...at(-0.35 - s * 0.24 - i * 0.18, 0.25 + j * 0.17, 1.012), i * 0.02, j * 0.02]);
    });
  rope(d);
  const strings = 9;
  for (const way of [-1, 1])
    for (let k = 0; k < strings; k++)
      d.tube(
        Array.from({ length: 9 }, (_, j): Vec3 => {
          const t = j / 8;
          return at((k / strings) * TAU + way * t * 1.7, (t - 0.5) * 2.75, 1.035);
        }),
        0.0055,
        3,
      );
  const neck: Vec3 = [r * 0.16, r * 0.97, 0];
  orb(d, ...neck, 0.03, { sides: 7, rows: 4 });
  orb(d, -r * 0.15, -r * 0.97, 0, 0.026, { sides: 7, rows: 4 });
  d.tube([neck, [r * 0.12, r * 1.7, 0], [0, top, 0]], 0.009, 5);
}

/** Large bright sheet behind glasses, so that they shine. It looks along x. */
export function lightPanel(
  d: Draft,
  y0: number,
  y1: number,
  half: number,
  x: number,
  tint: Vec3,
): void {
  lit(d, tint);
  const steps = Math.max(1, Math.round(half / 0.5));
  d.grid(steps, 3, false, (i, j, p) => {
    p.set([x, y0 + ((y1 - y0) * j) / 3, half - (i / steps) * half * 2, i * 0.2, j * 0.2]);
  });
}

/** Paper on a wall that looks along x, held by a pin. */
export function paper(
  d: Draft,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  tint: Vec3,
  lean = 0,
): void {
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const at = (u: number, v: number): Vec3 => [x, y + v * c + u * s, z - u * c + v * s];
  matt(d, tint);
  face(d, [at(-w, -h), at(w, -h), at(w, h), at(-w, h)], 1, 0, 0);
  brass(d);
  const pin = onWall(x, y + h * 0.88 * c, z + h * 0.88 * s);
  cut(d, pin, strip(0, -0.007, 0.007, 0.007), 0.004);
}

/** Pane that leans back towards the wall behind it. */
export function leanPane(d: Draft, half: number, tall: number, lean: number, tint: Vec3): void {
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const put = (o: number, v: number, u: number): Vec3 => [o * c - v * s, v * c + o * s, -u * half];
  for (const way of [1, -1]) {
    const a = way > 0 ? 0.004 : -0.004;
    d.use('ceramic', tint, 0, 0.3);
    d.grid(
      1,
      4,
      false,
      (i, j, p) => {
        p.set([...put(a, (j / 4) * tall, (i ? 1 : -1) * way), 0.5 + i * 0.03, 1.5 + j * 0.03]);
      },
      (i, j) => mix(toneOf(tint, 0.75), toneOf(tint, 1.7), (j / 4) * 0.75 + i * 0.12),
    );
  }
  enamel(d, toneOf(tint, 0.3));
  d.quad(put(0.004, tall, -1), put(0.004, tall, 1), put(-0.004, tall, 1), put(-0.004, tall, -1));
  enamel(d, [1, 1.06, 1.06]);
  for (const [u, w] of [
    [-0.45, 0.1],
    [-0.15, 0.04],
  ] as const)
    d.quad(
      put(0.005, tall * 0.1, u - w),
      put(0.005, tall * 0.1, u + w),
      put(0.005, tall * 0.9, u + w + 0.4),
      put(0.005, tall * 0.9, u - w + 0.4),
    );
}
