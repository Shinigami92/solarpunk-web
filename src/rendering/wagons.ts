import {
  abs,
  attribute,
  float,
  fract,
  mix,
  mx_noise_float,
  positionGeometry,
  positionViewDirection,
  normalView,
  sin,
  smoothstep,
  varying,
  vec3,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  MeshStandardNodeMaterial,
  ShapeUtils,
  Vector2,
  type Node,
} from 'three/webgpu';
import { hash } from '../world/random.ts';
import { Kit, PART } from './life/tram-kit.ts';
import type { P3 } from './life/weave.ts';

/**
 * The little train of the tram stop. x points to the side, y up from the top of the rails and z
 * along the wagon. Every wagon has its own shape, colour and sign, so that nobody depends on the
 * colours alone.
 */

const TAU = Math.PI * 2;
/** Always the same number from 0 to 1 for the same part. */
const chance = (a: number, b: number): number => hash(a, b) / 2 ** 32;
type Tint = readonly [number, number, number];
type Point = readonly [number, number];

/** Half the length over the buffers. */
export const REACH = 1.31;
export const WHEEL = 0.19;
/** Places of the axles along a wagon. */
export const AXLES = [-0.93, -0.45, 0.45, 0.93] as const;

const tint = (hex: number): Tint => {
  const { r, g, b } = new Color(hex);
  return [r, g, b];
};
const CREAM = tint(0xf3ead6);
const BRASS = tint(0xd9a94f);
const STEEL = tint(0x9aa5a6);
const IRON = tint(0x3b4648);
const RED = tint(0xd8543f);
const OAK = tint(0xb98350);
const WARM: Tint = [1, 0.66, 0.3];
/** Lacquer of the wagons, in the order of the train. */
const PAINT = [0xf0a818, 0x2468c0, 0x4a9430, 0xdc4638].map(tint) as [Tint, Tint, Tint, Tint];
const ENGINE = tint(0x1d6660);

const circle = (x: number, y: number, r: number, n = 20, from = 0, to = TAU): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = from + ((to - from) * i) / (to - from === TAU ? n : n - 1);
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

/** Signs of the wagons as outlines in a circle of radius 1. */
const SIGNS: readonly (readonly (readonly Point[])[])[] = [
  // Sun
  [
    circle(0, 0, 0.44, 24),
    ...Array.from({ length: 8 }, (_, k): Point[] => {
      const a = (k / 8) * TAU;
      const at = (r: number, side: number): Point => [
        Math.cos(a) * r - Math.sin(a) * side,
        Math.sin(a) * r + Math.cos(a) * side,
      ];
      return [at(0.54, -0.13), at(0.88, 0), at(0.54, 0.13)];
    }),
  ],
  // Three waves
  [0.4, 0, -0.4].map((y) => {
    const edge = (lift: number): Point[] =>
      Array.from({ length: 19 }, (_, i) => {
        const x = -0.78 + (i / 18) * 1.56;
        return [x * (1 - Math.abs(y) * 0.35), y + lift + 0.13 * Math.sin(x * 7.6)];
      });
    return edge(-0.1).concat(edge(0.1).toReversed());
  }),
  // Leaf with a vein
  [
    ...[-1, 1].map((side) => {
      const at = (t: number, out: number): Point => {
        const [a, b] = [-0.52 + t * 1.24, side * out];
        return [(a - b) * Math.SQRT1_2, (a + b) * Math.SQRT1_2];
      };
      const edge = Array.from({ length: 13 }, (_, i) =>
        at(i / 12, 0.03 + 0.44 * Math.sin((Math.PI * i) / 12) ** 0.85),
      );
      return edge.concat([at(1, 0.03), at(0, 0.03)]);
    }),
    [
      [-0.62, -0.7],
      [-0.55, -0.74],
      [-0.31, -0.4],
      [-0.38, -0.33],
    ],
  ],
  // Five petals
  Array.from({ length: 5 }, (_, k) => {
    const a = (k / 5) * TAU + Math.PI / 2;
    return circle(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.33, 16);
  }),
];

/** Flat shape in the plane of two directions. It looks to where `right` x `up` points. */
function flat(kit: Kit, outline: readonly Point[], o: P3, right: P3, up: P3): void {
  const contour = outline.map(([x, y]) => new Vector2(x, y));
  if (ShapeUtils.isClockWise(contour)) contour.reverse();
  const n: P3 = [
    right[1] * up[2] - right[2] * up[1],
    right[2] * up[0] - right[0] * up[2],
    right[0] * up[1] - right[1] * up[0],
  ];
  const first = contour.map(({ x, y }) =>
    kit.vertex(
      [
        o[0] + right[0] * x + up[0] * y,
        o[1] + right[1] * x + up[1] * y,
        o[2] + right[2] * x + up[2] * y,
      ],
      n,
      x,
      y,
    ),
  )[0]!;
  for (const [a, b, c] of ShapeUtils.triangulateShape(contour, []) as [number, number, number][])
    kit.triangle(first + a, first + b, first + c);
}

const cross = (a: P3, b: P3): P3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const plus = (p: P3, d: P3, by: number): P3 => [
  p[0] + d[0] * by,
  p[1] + d[1] * by,
  p[2] + d[2] * by,
];
const Y: P3 = [0, 1, 0];

/**
 * Enamel plate with the sign of a wagon in a ring of brass. `n` is where it looks to. With `free`
 * it stands out from the wall, so it has a back.
 */
function plate(
  kit: Kit,
  sign: number,
  o: P3,
  n: P3,
  r: number,
  up: P3 = Y,
  ring = true,
  free = false,
): void {
  const right = cross(up, n);
  const scaled = (points: readonly Point[], by: number): Point[] =>
    points.map(([x, y]) => [x * by, y * by]);
  kit.use(PART.shell, CREAM);
  flat(kit, circle(0, 0, r, 28), plus(o, n, 0.012), right, up);
  kit.use(PART.shell, PAINT[sign]!.map((c) => c * 0.8) as unknown as Tint);
  for (const outline of SIGNS[sign]!)
    flat(kit, scaled(outline, r * 0.86), plus(o, n, 0.017), right, up);
  if (sign === 3) {
    kit.use(PART.shell, CREAM);
    flat(kit, circle(0, 0, r * 0.2, 14), plus(o, n, 0.02), right, up);
  }
  if (free) {
    kit.use(PART.shell, CREAM, 0.7);
    flat(kit, circle(0, 0, r, 14), plus(o, n, 0.006), [-right[0], -right[1], -right[2]], up);
  }
  if (!ring) return;
  kit.use(PART.metal, BRASS);
  kit.tube(
    [...circle(0, 0, r, 28), [r, 0] as Point].map(([x, y]) =>
      plus(plus(plus(o, right, x), up, y), n, 0.01),
    ),
    0.022,
    5,
  );
}

/** Body with a constant cross-section, whose ends are a little rounded. */
function loaf(kit: Kit, section: readonly Point[], z0: number, z1: number, bevel = 0.05): void {
  const cy = section.reduce((sum, [, y]) => sum + y, 0) / section.length;
  const closed = [...section, section[0]!];
  const row = (z: number, by: number): P3[] =>
    closed.map(([x, y]) => [x * (1 - by), cy + (y - cy) * (1 - by), z]);
  const small = bevel * 0.9;
  const rows =
    bevel > 0
      ? [
          row(z0, small),
          row(z0 + bevel * 0.3, small * 0.4),
          row(z0 + bevel, 0),
          row(z1 - bevel, 0),
          row(z1 - bevel * 0.3, small * 0.4),
          row(z1, small),
        ]
      : [row(z0, 0), row(z1, 0)];
  kit.net(rows, (p) => [p[0], p[1] - cy, 0], { closed: true });
  const by = bevel > 0 ? small : 0;
  const face = section.map(([x, y]): Point => [x * (1 - by), cy + (y - cy) * (1 - by)]);
  flat(kit, face, [0, 0, z1], [1, 0, 0], Y);
  flat(
    kit,
    face.map(([x, y]) => [-x, y]),
    [0, 0, z0],
    [-1, 0, 0],
    Y,
  );
}

/** Turned body along z or y with smooth sides. */
function round(
  kit: Kit,
  [x, y, z]: P3,
  axis: 'y' | 'z',
  profile: readonly Point[],
  sides = 24,
): void {
  const rows = profile.map(([r, at]) =>
    Array.from({ length: sides + 1 }, (_, i): P3 => {
      const a = ((i % sides) / sides) * TAU;
      const [c, s] = [Math.cos(a) * Math.max(r, 0.0005), Math.sin(a) * Math.max(r, 0.0005)];
      return axis === 'y' ? [x + c, y + at, z + s] : [x + c, y + s, z + at];
    }),
  );
  kit.net(rows, axis === 'y' ? (p) => [p[0] - x, 0, p[2] - z] : (p) => [p[0] - x, p[1] - y, 0], {
    closed: true,
  });
}

const bar = (kit: Kit, a: P3, b: P3, r: number, sides = 6): void =>
  kit.tube([a, b], r, sides, sides > 7);

/** Half of a cross-section, mirrored to the other side. From the bottom to the top. */
const mirrored = (half: readonly Point[]): Point[] => [
  ...half,
  ...half.map(([x, y]): Point => [-x, y]).toReversed(),
];

/** Frame, two bogies, buffers and couplings: the part that all wagons share. */
function chassis(kit: Kit, fine: boolean, beam: Tint): void {
  kit.use(PART.plain, IRON);
  for (const x of [-0.44, 0.44]) kit.box([x, 0.53, 0], [0.045, 0.075, 1.17]);
  kit.use(PART.shell, beam);
  for (const z of [-1.19, 1.19]) kit.box([0, 0.54, z], [0.64, 0.1, 0.035]);
  for (const end of [-1, 1]) {
    for (const x of [-0.36, 0.36]) {
      kit.use(PART.plain, IRON);
      bar(kit, [x, 0.55, end * 1.22], [x, 0.55, end * 1.27], 0.05, fine ? 12 : 6);
      kit.use(PART.metal, STEEL);
      round(
        kit,
        [x, 0.55, 0],
        'z',
        [
          [0.03, end * 1.24],
          [0.115, end * 1.27],
          [0.115, end * 1.29],
          [0.06, end * REACH],
          [0, end * REACH],
        ],
        fine ? 18 : 8,
      );
    }
  }
  if (!fine) {
    kit.use(PART.plain, IRON);
    for (const z of [-0.69, 0.69])
      for (const x of [-0.56, 0.56]) kit.box([x, 0.27, z], [0.03, 0.08, 0.42]);
    return;
  }
  for (const end of [-1, 1]) {
    // Hook, chain and hose
    kit.use(PART.metal, STEEL);
    kit.tube(
      [
        [0, 0.55, end * 1.21],
        [0, 0.555, end * 1.27],
        [0, 0.59, end * 1.3],
        [0, 0.62, end * 1.275],
      ],
      0.016,
      6,
    );
    for (const k of [0, 1])
      kit.tube(
        circle(0, 0, 0.034, 9)
          .concat([[0.034, 0]])
          .map(([a, b]) =>
            k
              ? ([a * 0.6, 0.44 - k * 0.055 + b, end * 1.24] as P3)
              : ([0, 0.485 + b, end * 1.24 + a * 0.6] as P3),
          ),
        0.009,
        4,
      );
    kit.use(PART.rubber, [0.06, 0.06, 0.065]);
    kit.tube(
      Array.from({ length: 8 }, (_, i): P3 => {
        const t = i / 7;
        return [0.17 + 0.05 * t, 0.53 - 0.2 * Math.sin(Math.PI * t * 0.8), end * (1.22 + 0.05 * t)];
      }),
      0.017,
      6,
      true,
    );
    // Steps at the corners
    kit.use(PART.metal, IRON);
    for (const x of [-0.62, 0.62]) {
      kit.tube(
        [
          [x, 0.5, end * 1.06],
          [x * 1.04, 0.3, end * 1.06],
          [x * 1.04, 0.29, end * 0.98],
          [x * 1.04, 0.3, end * 0.86],
          [x, 0.5, end * 0.86],
        ],
        0.012,
        5,
      );
      kit.box([x * 1.04, 0.3, end * 0.96], [0.06, 0.01, 0.1]);
    }
  }
  for (const z of [-0.69, 0.69]) {
    kit.use(PART.plain, IRON);
    // It reaches up to the frame.
    kit.box([0, 0.39, z], [0.52, 0.075, 0.07]);
    for (const side of [-1, 1]) {
      const x = side * 0.57;
      // Side frame of the bogie, arched over both axles
      kit.tube(
        [-0.4, -0.3, -0.24, -0.12, 0, 0.12, 0.24, 0.3, 0.4].map((d, i): P3 => [
          x,
          [0.21, 0.29, 0.31, 0.24, 0.2, 0.24, 0.31, 0.29, 0.21][i]!,
          z + d,
        ]),
        0.026,
        6,
        true,
      );
      // Leaf spring above the middle
      kit.use(PART.metal, STEEL);
      for (const k of [0, 1, 2, 3])
        kit.box([x, 0.27 + k * 0.022, z], [0.03, 0.008, 0.08 + k * 0.045]);
      kit.use(PART.plain, IRON);
      for (const d of [-0.24, 0.24]) {
        kit.blob([x + side * 0.015, WHEEL, z + d], [0.035, 0.055, 0.055], 2, 0.6);
        kit.use(PART.metal, BRASS);
        round(
          kit,
          [x + side * 0.05, WHEEL, z + d],
          'y',
          [
            [0.02, -0.02],
            [0.024, 0],
            [0.02, 0.02],
            [0, 0.022],
          ],
          7,
        );
        kit.use(PART.plain, IRON);
      }
    }
  }
  // Tank for the brakes with two straps
  for (const z of [-0.12, 0.12]) kit.box([0.12, 0.545, z], [0.05, 0.065, 0.012]);
  kit.use(PART.plain, tint(0x55625f));
  round(
    kit,
    [0.12, 0.4, 0],
    'z',
    [
      [0, -0.22],
      [0.06, -0.21],
      [0.085, -0.17],
      [0.085, 0.17],
      [0.06, 0.21],
      [0, 0.22],
    ],
    12,
  );
}

/** Floor of planks on the frame. */
function deck(kit: Kit, fine: boolean, half = 0.66): void {
  kit.use(PART.wood, OAK);
  if (!fine) {
    kit.box([0, 0.625, 0], [half, 0.022, 1.19]);
    return;
  }
  for (let k = 0; k < 12; k++) {
    const tone = 0.8 + chance(k, 5) * 0.3;
    kit.use(PART.wood, OAK.map((c) => c * tone) as unknown as Tint);
    kit.box([0, 0.625, -1.1 + k * 0.2], [half, 0.022, 0.096]);
  }
}

/** Rounded wall at the end of an open wagon, which carries its sign. */
function gable(kit: Kit, sign: number, fine: boolean): void {
  const outline: Point[] = [
    [-0.64, 0.64],
    [0.64, 0.64],
    [0.66, 1.02],
    ...circle(0, 1.02, 0.6, fine ? 15 : 9, 0.12, Math.PI - 0.12),
    [-0.66, 1.02],
  ];
  for (const end of [-1, 1]) {
    kit.use(PART.shell, PAINT[sign]!);
    for (const [z, look] of [
      [1.2, 1],
      [1.15, -1],
    ] as const)
      flat(kit, outline, [0, 0, end * z], [end * look, 0, 0], Y);
    kit.use(PART.metal, BRASS);
    kit.tube(
      [...outline.slice(1), outline[0]!].map(([x, y]): P3 => [x, y, end * 1.175]),
      0.034,
      fine ? 6 : 4,
    );
    plate(kit, sign, [0, 1.17, end * 1.2], [0, 0, end], 0.36);
  }
}

/** Low wall along the side with a rail on top. */
function sidewalls(kit: Kit, color: Tint, fine: boolean): void {
  const wall: Point[] = [
    [0.61, 0.64],
    [0.68, 0.74],
    [0.7, 0.86],
    [0.68, 1],
    [0.63, 1],
    [0.64, 0.86],
    [0.62, 0.76],
    [0.57, 0.64],
  ];
  for (const side of [-1, 1]) {
    kit.use(PART.shell, color);
    const cx = side * 0.645;
    kit.net(
      [-1.17, 1.17].map((z) => [...wall, wall[0]!].map(([x, y]): P3 => [x * side, y, z])),
      (p) => [p[0] - cx, p[1] - 0.82, 0],
      { closed: true },
    );
    // Its ends stick out beside the wall at the end.
    for (const end of [-1, 1])
      flat(
        kit,
        wall.map(([x, y]): Point => [x * side * end, y]),
        [0, 0, end * 1.17],
        [end, 0, 0],
        Y,
      );
    kit.use(PART.metal, BRASS);
    bar(kit, [side * 0.655, 1.01, -1.17], [side * 0.655, 1.01, 1.17], 0.028, fine ? 8 : 4);
    if (!fine) continue;
    // Thin line on the panel
    kit.use(PART.shell, CREAM);
    for (const y of [0.72, 0.94]) {
      const x = side * (y < 0.8 ? 0.672 : 0.694);
      bar(kit, [x, y, -1.12], [x, y, 1.12], 0.007, 4);
    }
  }
}

/** Open coach with benches below a striped sun roof. */
function sunCoach(kit: Kit, fine: boolean): void {
  const paint = PAINT[0];
  deck(kit, fine);
  sidewalls(kit, paint, fine);
  gable(kit, 0, fine);
  kit.use(PART.metal, BRASS);
  for (const x of [-0.65, 0.65])
    for (const z of [-1.12, -0.38, 0.38, 1.12]) {
      bar(kit, [x, 1, z], [x * 0.98, 1.8, z], 0.02, fine ? 7 : 4);
      if (!fine) continue;
      // Bent brackets carry the roof.
      for (const d of z < -1 ? [1] : z > 1 ? [-1] : [-1, 1])
        kit.tube(
          Array.from({ length: 6 }, (_, i): P3 => {
            const a = (i / 5) * (Math.PI / 2);
            return [x * 0.98, 1.6 + 0.19 * Math.sin(a), z + d * 0.19 * (1 - Math.cos(a))];
          }),
          0.01,
          4,
        );
    }
  // Roof in stripes
  const stripes = 9;
  const lift = (x: number): number => 1.8 + 0.2 * (1 - (x / 0.78) ** 2);
  for (let k = 0; k < stripes; k++) {
    const x0 = -0.78 + (k / stripes) * 1.56;
    const x1 = -0.78 + ((k + 1) / stripes) * 1.56;
    kit.use(PART.fabric, k % 2 ? CREAM : paint);
    const steps = fine ? 3 : 1;
    const line = (z: number, down: number): P3[] =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const x = x0 + ((x1 - x0) * i) / steps;
        return [x, lift(x) - down, z];
      });
    kit.net([line(-1.26, 0), line(1.26, 0)], Y);
    kit.use(PART.fabric, k % 2 ? CREAM : paint, 0.55);
    kit.net([line(-1.26, 0.03), line(1.26, 0.03)], [0, -1, 0]);
    if (!fine) for (const z of [-1.26, 1.26]) kit.net([line(z, 0), line(z, 0.03)], [0, 0, z]);
    // Rounded valance at both ends
    if (!fine) continue;
    kit.use(PART.fabric, k % 2 ? CREAM : paint, 0.9);
    const [mid, half] = [(x0 + x1) / 2, (x1 - x0) / 2];
    for (const end of [-1, 1])
      for (const look of [-1, 1])
        flat(
          kit,
          [
            [-half, lift(x0) - lift(mid)] as Point,
            ...circle(0, -0.04, half, 7, Math.PI, TAU),
            [half, lift(x1) - lift(mid)] as Point,
          ].map(([a, b]): Point => [a * end * look, b]),
          [mid, lift(mid) - 0.01, end * 1.262],
          [end * look, 0, 0],
          Y,
        );
  }
  kit.use(PART.fabric, paint, 0.9);
  for (const side of [-1, 1])
    kit.net(
      [1.8, 1.77].map((y) => [-1.26, 1.26].map((z): P3 => [side * 0.78, y, z])),
      [side, 0, 0],
    );
  if (fine)
    for (const side of [-1, 1])
      for (let k = 0; k < 14; k++) {
        kit.use(PART.fabric, k % 2 ? CREAM : paint, 0.9);
        for (const look of [-1, 1])
          flat(
            kit,
            [...circle(0, 0, 0.09, 7, Math.PI, TAU)],
            [side * 0.782, 1.8, -1.17 + k * 0.18],
            [0, 0, look],
            Y,
          );
      }
  kit.use(PART.cells, [0.03, 0.06, 0.14]);
  kit.net(
    [-0.95, 0.95].map((z) => [-0.3, -0.1, 0.1, 0.3].map((x): P3 => [x, lift(x) + 0.009, z])),
    Y,
  );
  if (!fine) {
    for (const side of [-1, 1])
      plate(kit, 0, [side * 0.71, 0.98, 0], [side, 0, 0], 0.33, Y, true, true);
    return;
  }
  // Benches of slats
  for (const z of [-0.78, 0, 0.78]) {
    kit.use(PART.wood, OAK);
    for (const d of [-0.12, -0.03, 0.06, 0.15]) kit.box([0, 0.9, z + d], [0.54, 0.014, 0.038]);
    for (const y of [1.04, 1.13, 1.22])
      kit.box([0, y, z - 0.2 - (y - 1) * 0.2], [0.54, 0.036, 0.012]);
    kit.use(PART.plain, IRON);
    for (const x of [-0.46, 0.46])
      kit.tube(
        [
          [x, 0.65, z + 0.14],
          [x, 0.88, z + 0.12],
          [x, 0.88, z - 0.17],
          [x, 1.26, z - 0.27],
        ],
        0.014,
        5,
      );
  }
  for (const z of [-0.55, 0.55]) {
    kit.use(PART.metal, BRASS);
    bar(kit, [0, 1.98, z], [0, 1.84, z], 0.008, 4);
    kit.use(PART.light, WARM);
    kit.blob([0, 1.79, z], [0.05, 0.06, 0.05], 3, 0.9);
  }
  for (const side of [-1, 1])
    plate(kit, 0, [side * 0.71, 0.98, 0], [side, 0, 0], 0.33, Y, true, true);
}

/** Barrel for water with hoops of brass, a filler cap and a wavy line. */
function waterTank(kit: Kit, fine: boolean): void {
  const paint = PAINT[1];
  const [cy, r] = [1.24, 0.57];
  deck(kit, fine, 0.6);
  kit.use(PART.shell, paint);
  const cap = [0, 0.3, 0.55, 0.75, 0.9, 1].map((t): Point => [
    r * Math.sin((t * Math.PI) / 2),
    0.17 * (1 - Math.cos((t * Math.PI) / 2)),
  ]);
  round(
    kit,
    [0, cy, 0],
    'z',
    [
      ...cap.map(([q, d]): Point => [q, -1.17 + d]),
      ...cap.map(([q, d]): Point => [q, 1.17 - d]).toReversed(),
    ],
    fine ? 32 : 14,
  );
  kit.use(PART.metal, BRASS);
  for (const z of fine ? [-0.95, -0.5, 0.5, 0.95] : [-0.95, 0.95])
    kit.tube(
      [...circle(0, cy, r + 0.008, fine ? 28 : 12), [r + 0.008, cy] as Point].map(([x, y]): P3 => [
        x,
        y,
        z,
      ]),
      0.018,
      fine ? 6 : 4,
    );
  // Saddles
  kit.use(PART.wood, OAK);
  for (const z of [-0.72, 0.72])
    for (const side of [-1, 1]) {
      const back = (x: number): number => cy - Math.sqrt(Math.max(0, (r + 0.01) ** 2 - x * x));
      const outline: Point[] = [
        [0.08, 0.64],
        [0.57, 0.64],
        [0.55, 0.8],
        ...[0.47, 0.4, 0.3, 0.2, 0.08].map((x): Point => [x, back(x)]),
      ].map(([x, y]) => [x! * side, y!]);
      flat(kit, outline, [0, 0, z + 0.06], [1, 0, 0], Y);
      flat(
        kit,
        outline.map(([x, y]) => [-x, y]),
        [0, 0, z - 0.06],
        [-1, 0, 0],
        Y,
      );
      // Its outer and its inner side
      for (const [edge, out] of [
        [outline.slice(1, 4), side],
        [[outline[0]!, outline.at(-1)!], -side],
      ] as const)
        kit.net(
          [-0.06, 0.06].map((d) => edge.map(([x, y]): P3 => [x, y, z + d])),
          [out, 0, 0],
        );
    }
  kit.use(PART.shell, paint);
  round(
    kit,
    [0, cy + r - 0.04, 0],
    'y',
    [
      [0.24, 0],
      [0.21, 0.08],
      [0.2, 0.2],
      [0.17, 0.24],
    ],
    fine ? 20 : 8,
  );
  kit.use(PART.metal, BRASS);
  round(
    kit,
    [0, cy + r + 0.19, 0],
    'y',
    [
      [0.19, 0],
      [0.19, 0.02],
      [0.12, 0.05],
      [0, 0.06],
    ],
    fine ? 20 : 8,
  );
  if (fine) {
    // Wheel that closes the cap
    const y = cy + r + 0.3;
    bar(kit, [0, y - 0.08, 0], [0, y, 0], 0.012, 6);
    kit.tube(
      [...circle(0, 0, 0.09, 16), [0.09, 0] as Point].map(([x, z]): P3 => [x, y, z]),
      0.011,
      5,
    );
    for (const a of [0, TAU / 3, (TAU * 2) / 3])
      bar(kit, [0, y, 0], [Math.cos(a) * 0.09, y, Math.sin(a) * 0.09], 0.007, 4);
    for (const side of [-1, 1]) {
      // Walkway with a rail beside the cap
      kit.use(PART.wood, OAK);
      for (const x of [0.29, 0.36, 0.43]) kit.box([side * x, cy + r - 0.085, 0], [0.03, 0.01, 0.9]);
      kit.use(PART.metal, STEEL);
      kit.tube(
        [
          [side * 0.47, cy + r - 0.08, -0.88],
          [side * 0.47, cy + r + 0.16, -0.86],
          [side * 0.47, cy + r + 0.18, -0.8],
          [side * 0.47, cy + r + 0.18, 0.8],
          [side * 0.47, cy + r + 0.16, 0.86],
          [side * 0.47, cy + r - 0.08, 0.88],
        ],
        0.012,
        5,
      );
      for (const z of [-0.3, 0.3])
        bar(kit, [side * 0.47, cy + r - 0.08, z], [side * 0.47, cy + r + 0.18, z], 0.01, 5);
      // Ladder
      for (const z of [0.74, 0.94])
        kit.tube(
          [
            [side * 0.6, 0.64, z],
            [side * 0.62, cy, z],
            [side * 0.56, cy + 0.34, z],
            [side * 0.45, cy + r - 0.06, z],
          ],
          0.011,
          5,
        );
      for (let k = 0; k < 6; k++) {
        const x = side * (0.6 + 0.02 * Math.sin((k / 5) * Math.PI));
        bar(kit, [x, 0.74 + k * 0.13, 0.74], [x, 0.74 + k * 0.13, 0.94], 0.009, 4);
      }
      // A wave runs along the barrel.
      kit.use(PART.shell, CREAM);
      const wave = (shift: number, z0: number, z1: number): void =>
        kit.tube(
          Array.from({ length: 15 }, (_, i): P3 => {
            const z = z0 + ((z1 - z0) * i) / 14;
            const high = shift - 0.3 + 0.035 * Math.sin(z * 15);
            return [side * Math.sqrt((r + 0.003) ** 2 - high ** 2), cy + high, z];
          }),
          0.011,
          4,
        );
      wave(0, -0.93, -0.42);
      wave(0, 0.42, 0.93);
      wave(0.09, -0.93, -0.42);
      wave(0.09, 0.42, 0.93);
    }
    // Tap at the bottom
    kit.use(PART.metal, BRASS);
    kit.tube(
      [
        [0.3, 0.74, -0.1],
        [0.5, 0.72, -0.1],
        [0.66, 0.72, -0.1],
        [0.7, 0.66, -0.1],
      ],
      0.028,
      8,
    );
    kit.box([0.56, 0.78, -0.1], [0.012, 0.03, 0.06]);
  }
  for (const side of [-1, 1])
    plate(kit, 1, [side * (r + 0.02), cy, 0], [side, 0, 0], 0.36, Y, true, true);
  for (const end of [-1, 1]) plate(kit, 1, [0, cy, end * 1.175], [0, 0, end], 0.36, Y, true, true);
}

/** Garden on wheels: beds below hoops that vines climb. */
function gardenWagon(kit: Kit, fine: boolean): void {
  const paint = PAINT[2];
  deck(kit, fine);
  sidewalls(kit, paint, fine);
  gable(kit, 2, fine);
  kit.use(PART.garden, [0.09, 0.055, 0.03]);
  kit.box([0, 0.85, 0], [0.63, 0.1, 1.15]);
  const hoops = [-0.92, -0.46, 0, 0.46, 0.92];
  const arch = (t: number, z: number, out = 0): P3 => {
    const a = Math.PI * t;
    return [Math.cos(a) * (0.64 + out), 1 + Math.sin(a) ** 0.75 * (1 + out), z];
  };
  kit.use(PART.metal, tint(0xe8e2d0));
  for (const z of hoops)
    kit.tube(
      Array.from({ length: fine ? 15 : 8 }, (_, i) => arch(i / (fine ? 14 : 7), z)),
      0.018,
      fine ? 6 : 3,
    );
  for (const t of [0.16, 0.34, 0.5, 0.66, 0.84]) {
    const [a, b] = [arch(t, -0.92), arch(t, 0.92)];
    bar(kit, a, b, 0.012, fine ? 5 : 3);
  }
  const greens = [0x4d8c2f, 0x74b040, 0x35713c, 0x9cc552].map(tint);
  /** Pointed leaf from `o` along `out`, seen from both sides. */
  const leaf = (o: P3, out: P3, size: number): void => {
    const long = Math.hypot(...out) || 1;
    const up: P3 = [out[0] / long, out[1] / long, out[2] / long];
    const wide = Math.hypot(up[0], up[2]) || 1;
    const side: P3 = wide < 0.05 ? [1, 0, 0] : [-up[2] / wide, 0, up[0] / wide];
    const outline: Point[] = [
      [0, 0],
      [0.3 * size, 0.42 * size],
      [0, size],
      [-0.3 * size, 0.42 * size],
    ];
    flat(kit, outline, o, side, up);
    flat(kit, outline, o, [-side[0], -side[1], -side[2]], up);
  };
  const bushes = fine ? 16 : 8;
  const hearts: { heart: P3; size: number; tall: number }[] = [];
  for (let k = 0; k < bushes; k++) {
    const z = -0.98 + (k / (bushes - 1)) * 1.96;
    const x = (k % 2 ? 0.26 : -0.26) + (chance(k, 11) - 0.5) * 0.24;
    const size = (fine ? 0.15 : 0.24) + chance(k, 12) * 0.07;
    const tall = size * (0.9 + chance(k, 13) * 0.6);
    const heart: P3 = [x, 0.95 + tall * 0.6, z];
    hearts.push({ heart, size, tall });
    kit.use(PART.garden, greens[k % 4]!, fine ? 0.45 : 0.8);
    kit.blob(heart, [size * 0.85, tall * 0.85, size * 0.85], fine ? 2 : 1, 0.95);
    if (!fine) continue;
    // Leaves all around, brighter towards the top
    for (let j = 0; j < 34; j++) {
      const rise = 1 - ((j + 0.5) / 34) * 1.5;
      const a = j * 2.4 + k;
      const flatness = Math.sqrt(Math.max(0, 1 - rise * rise));
      const way: P3 = [Math.cos(a) * flatness, rise, Math.sin(a) * flatness];
      const o: P3 = [
        heart[0] + way[0] * size * 0.8,
        heart[1] + way[1] * tall * 0.8,
        heart[2] + way[2] * size * 0.8,
      ];
      kit.use(PART.garden, greens[(k + (j % 3 === 0 ? 1 : 0)) % 4]!, 0.72 + rise * 0.3);
      const hang = 0.25 + chance(j, k + 60) * 0.5;
      leaf(o, [way[0] - way[2] * 0.4, way[1] * 0.6 + hang * 0.4, way[2] + way[0] * 0.4], 0.13);
    }
  }
  if (fine) {
    // Vines climb the hoops from both sides.
    for (const [h, z] of hoops.entries()) {
      for (const side of [0, 1]) {
        const far = 0.3 + chance(h * 2 + side, 31) * 0.2;
        const way = Array.from({ length: 11 }, (_, i) => {
          const t = (i / 10) * far;
          const p = arch(side ? 1 - t : t, z, 0.02);
          return [p[0], p[1], p[2] + 0.03 * Math.sin(i * 1.9)] as P3;
        });
        kit.use(PART.garden, [0.12, 0.16, 0.05]);
        kit.tube(way, 0.009, 4);
        for (const [i, p] of way.entries()) {
          for (const q of [0, 1, 2]) {
            const a = chance(h * 40 + i * 3 + q, 32 + side) * TAU;
            kit.use(PART.garden, greens[(i + h + q) % 4]!, 0.95);
            leaf(p, [Math.cos(a), 0.15 - q * 0.35, Math.sin(a)], 0.115);
          }
        }
      }
    }
  }
  // Blossoms and small oranges on the bushes
  for (let k = 0; k < (fine ? 34 : 6); k++) {
    const hues = [0xffd34d, 0xf58fb0, 0xffffff, 0xff8a3a].map(tint);
    kit.use(PART.plain, hues[k % 4]!);
    const { heart, size, tall } = hearts[(k * 5) % bushes]!;
    const rise = 0.35 + chance(k, 42) * 0.6;
    const a = chance(k, 41) * TAU;
    const out = Math.sqrt(1 - rise * rise) * size;
    const o: P3 = [
      heart[0] + Math.cos(a) * out,
      heart[1] + rise * tall,
      heart[2] + Math.sin(a) * out,
    ];
    kit.blob(o, fine ? [0.034, 0.028, 0.034] : [0.07, 0.06, 0.07], fine ? 2 : 1, 0.9);
  }
  for (const side of [-1, 1])
    plate(kit, 2, [side * 0.71, 0.98, 0], [side, 0, 0], 0.33, Y, true, true);
}

/** Window of dark glass in a rounded frame on a wall that looks to the side. */
function pane(kit: Kit, o: P3, n: P3, wide: number, high: number, fine: boolean): void {
  const right = cross(Y, n);
  const r = Math.min(wide, high) * 0.4;
  const outline = [
    circle(wide - r, high - r, r, 5, 0, Math.PI / 2),
    circle(r - wide, high - r, r, 5, Math.PI / 2, Math.PI),
    circle(r - wide, r - high, r, 5, Math.PI, Math.PI * 1.5),
    circle(wide - r, r - high, r, 5, Math.PI * 1.5, TAU - 1e-6),
  ].flat();
  kit.use(PART.screen, [0.05, 0.1, 0.11]);
  flat(kit, outline, plus(o, n, 0.006), right, Y);
  if (!fine) return;
  // Curtains and a lamp in the dark behind it
  const behind = (k: number): P3 => plus(o, n, 0.008 + k * 0.001);
  for (const side of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const at = (t: number): number => side * (wide - 0.022 - t * wide * 0.3);
      kit.use(PART.fabric, k % 2 ? [0.5, 0.36, 0.2] : [0.66, 0.5, 0.3], 0.55);
      flat(
        kit,
        [
          [at(k / 3), high - (k ? 0.012 : r * 0.55)],
          [at((k + 1) / 3), high - 0.012],
          [at((k + 1) / 3 - 0.18 * (k + 1)), -high * 0.35 + k * high * 0.28],
          [at(k / 3 - 0.18 * k), -high * 0.5 + k * high * 0.28],
        ],
        // Each fold lies in front of the last one.
        behind(k),
        right,
        Y,
      );
    }
  kit.use(PART.light, WARM, 0.5);
  flat(kit, circle(0, high * 0.42, 0.032, 10), behind(3), right, Y);
  kit.use(PART.shell, CREAM);
  kit.tube(
    [...outline, outline[0]!].map(([x, y]) => plus(plus(plus(o, right, x), Y, y), n, 0.006)),
    0.016,
    5,
  );
}

/** Closed saloon with a raised roof light. */
function saloon(kit: Kit, fine: boolean): void {
  const paint = PAINT[3];
  kit.use(PART.shell, paint);
  loaf(
    kit,
    mirrored([
      [0.56, 0.63],
      [0.66, 0.72],
      [0.7, 0.9],
      [0.7, 1.1],
      [0.69, 1.4],
      [0.66, 1.62],
    ]),
    -1.19,
    1.19,
    0.05,
  );
  // Roof
  kit.use(PART.plain, tint(0x5b4b45));
  const roof = (half: number, y: number, high: number): Point[] => [
    ...Array.from({ length: 11 }, (_, i): Point => {
      const a = (i / 10) * Math.PI;
      return [Math.cos(a) * half, y + Math.sin(a) * high];
    }),
    [-half + 0.03, y - 0.03],
    [half - 0.03, y - 0.03],
  ];
  loaf(kit, roof(0.77, 1.63, 0.17), -1.25, 1.25, 0.05);
  kit.use(PART.shell, paint);
  kit.box([0, 1.83, 0], [0.26, 0.09, 0.86]);
  kit.use(PART.plain, tint(0x5b4b45));
  loaf(kit, roof(0.32, 1.92, 0.08), -0.92, 0.92, 0.04);
  for (const side of [-1, 1]) {
    const n: P3 = [side, 0, 0];
    for (const z of [-0.8, 0.8]) pane(kit, [side * 0.7, 1.3, z], n, 0.27, 0.23, fine);
    kit.use(PART.screen, [0.05, 0.1, 0.11]);
    if (fine)
      for (let k = 0; k < 6; k++) {
        kit.use(PART.light, WARM, 0.5);
        kit.box([side * 0.262, 1.84, -0.7 + k * 0.28], [0.003, 0.045, 0.1]);
      }
    kit.use(PART.metal, BRASS);
    bar(kit, [side * 0.703, 1.0, -1.15], [side * 0.703, 1.0, 1.15], 0.012, fine ? 6 : 3);
    kit.use(PART.shell, CREAM);
    bar(kit, [side * 0.69, 0.8, -1.15], [side * 0.69, 0.8, 1.15], 0.02, fine ? 6 : 3);
    plate(kit, 3, [side * 0.705, 1.2, 0], n, 0.36);
    if (!fine) continue;
    kit.use(PART.shell, CREAM);
    bar(kit, [side * 0.675, 1.57, -1.15], [side * 0.675, 1.57, 1.15], 0.012, 5);
    // Rivets below the windows
    kit.use(PART.metal, BRASS);
    for (let k = 0; k < 12; k++)
      kit.blob([side * 0.703, 0.92, -1.1 + k * 0.2], [0.008, 0.011, 0.011], 1, 1);
  }
  for (const end of [-1, 1]) {
    const n: P3 = [0, 0, end];
    plate(kit, 3, [0, 1.22, end * 1.19], n, 0.36);
    if (!fine) continue;
    kit.use(PART.metal, BRASS);
    for (const x of [-0.5, 0.5])
      kit.tube(
        [
          [x, 0.8, end * 1.18],
          [x, 0.82, end * 1.225],
          [x, 1.46, end * 1.225],
          [x, 1.48, end * 1.18],
        ],
        0.011,
        5,
      );
    // Lamps below the edge of the roof
    for (const x of [-0.42, 0.42]) {
      kit.use(PART.metal, BRASS);
      round(
        kit,
        [x, 1.55, 0],
        'z',
        [
          [0.02, end * 1.16],
          [0.045, end * 1.19],
          [0.05, end * 1.24],
        ],
        10,
      );
      kit.use(PART.light, WARM);
      flat(kit, circle(0, 0, 0.0495, 10), [x, 1.55, end * 1.235], [end, 0, 0], Y);
    }
  }
  if (!fine) return;
  // Mushroom vents
  kit.use(PART.metal, STEEL);
  for (const z of [-0.6, 0, 0.6])
    round(
      kit,
      [0, 1.99, z],
      'y',
      [
        [0.03, 0],
        [0.03, 0.05],
        [0.075, 0.055],
        [0.05, 0.085],
        [0, 0.095],
      ],
      10,
    );
}

/** Small electric engine with a bonnet at both ends. The bow of its collector ends at `wire`. */
function engine(kit: Kit, fine: boolean, wire: number): void {
  kit.use(PART.shell, ENGINE);
  const bonnet = mirrored([
    [0.52, 0.62],
    [0.55, 0.8],
    [0.54, 1],
    [0.46, 1.12],
    [0.3, 1.17],
    [0.12, 1.185],
  ]);
  loaf(kit, bonnet, -1.18, -0.3, 0.09);
  loaf(kit, bonnet, 0.3, 1.18, 0.09);
  loaf(
    kit,
    mirrored([
      [0.62, 0.62],
      [0.69, 0.8],
      [0.7, 1.1],
      [0.67, 1.5],
      [0.63, 1.76],
    ]),
    -0.5,
    0.5,
    0.05,
  );
  kit.use(PART.shell, CREAM);
  const roof = Array.from({ length: 11 }, (_, i): Point => {
    const a = (i / 10) * Math.PI;
    return [Math.cos(a) * 0.76, 1.77 + Math.sin(a) * 0.12];
  });
  loaf(kit, [...roof, [-0.73, 1.74], [0.73, 1.74]], -0.62, 0.62, 0.05);
  // Cream line around the whole engine
  kit.use(PART.shell, CREAM);
  for (const side of [-1, 1]) {
    bar(kit, [side * 0.533, 0.72, -1.12], [side * 0.533, 0.72, 1.12], 0.013, fine ? 6 : 3);
    bar(kit, [side * 0.66, 0.72, -0.46], [side * 0.66, 0.72, 0.46], 0.013, fine ? 6 : 3);
  }
  for (const side of [-1, 1]) {
    const n: P3 = [side, 0, 0];
    for (const z of [-0.23, 0.23]) pane(kit, [side * 0.688, 1.42, z], n, 0.18, 0.21, fine);
    pane(kit, [side * 0.3, 1.45, 0.5], [0, 0, 1], 0.2, 0.19, fine);
    pane(kit, [side * 0.3, 1.45, -0.5], [0, 0, -1], 0.2, 0.19, fine);
    kit.use(PART.metal, BRASS);
    bar(kit, [side * 0.705, 1.12, -0.46], [side * 0.705, 1.12, 0.46], 0.012, fine ? 6 : 3);
    for (const end of [-1, 1])
      bar(
        kit,
        [side * 0.556, 0.86, end * 0.52],
        [side * 0.556, 0.86, end * 1.1],
        0.011,
        fine ? 6 : 3,
      );
    if (!fine) continue;
    // Slits for the air on the bonnets
    kit.use(PART.rubber, [0.02, 0.035, 0.035]);
    for (const end of [-1, 1])
      for (let k = 0; k < 5; k++)
        kit.box([side * 0.551, 0.98, end * (0.6 + k * 0.1)], [0.008, 0.055, 0.026]);
    kit.use(PART.metal, BRASS);
    for (const z of [-0.47, 0.47])
      kit.tube(
        [
          [side * 0.7, 0.74, z],
          [side * 0.745, 0.76, z],
          [side * 0.745, 1.24, z],
          [side * 0.7, 1.26, z],
        ],
        0.011,
        5,
      );
  }
  for (const end of [-1, 1]) {
    // Big lamp on the bonnet and two small ones above the buffers
    for (const [x, y, z, r] of [
      [0, 1.27, 1.02, 0.12],
      [-0.36, 0.78, 1.17, 0.065],
      [0.36, 0.78, 1.17, 0.065],
    ] as const) {
      kit.use(PART.metal, BRASS);
      round(
        kit,
        [x, y, 0],
        'z',
        [
          [0, end * (z - r)],
          [r * 0.7, end * (z - r * 0.9)],
          [r, end * (z - r * 0.3)],
          [r * 1.05, end * (z + 0.02)],
        ],
        fine ? 18 : 8,
      );
      kit.use(PART.lamp, [1, 0.84, 0.58]);
      flat(kit, circle(0, 0, r * 1.045, fine ? 18 : 8), [x, y, end * (z + 0.012)], [end, 0, 0], Y);
    }
    kit.use(PART.shell, CREAM);
    kit.box([0, 0.54, end * 1.228], [0.2, 0.05, 0.004]);
    if (!fine) continue;
    kit.use(PART.metal, BRASS);
    kit.tube(
      [
        [-0.44, 0.96, end * 1.14],
        [-0.4, 0.97, end * 1.21],
        [0.4, 0.97, end * 1.21],
        [0.44, 0.96, end * 1.14],
      ],
      0.012,
      5,
    );
  }
  if (fine) {
    // Bell and horn
    kit.use(PART.metal, BRASS);
    round(
      kit,
      [0.3, 1.88, 0.42],
      'y',
      [
        [0, 0.012],
        [0.075, 0],
        [0.055, 0.03],
        [0.045, 0.08],
        [0, 0.1],
      ],
      14,
    );
    round(
      kit,
      [-0.3, 1.93, 0],
      'z',
      [
        [0.012, 0.3],
        [0.016, 0.5],
        [0.05, 0.62],
        [0, 0.54],
      ],
      10,
    );
  }
  // Collector with two pairs of arms
  kit.use(PART.metal, STEEL);
  const [low, knee] = [1.92, (1.92 + wire) / 2];
  for (const x of [-0.26, 0.26]) {
    bar(kit, [x, low, -0.4], [x, low, 0.4], 0.016, 5);
    for (const way of [-1, 1])
      kit.tube(
        [
          [x, low, way * 0.12],
          [x * 0.9, knee, way * 0.42],
          [x * 0.7, wire - 0.05, way * 0.05],
        ],
        0.014,
        5,
      );
  }
  for (const way of [-1, 1])
    bar(kit, [-0.24, knee, way * 0.42], [0.24, knee, way * 0.42], 0.012, 5);
  kit.use(PART.metal, tint(0xc98a5a));
  kit.tube(
    [
      [-0.46, wire - 0.12, 0],
      [-0.38, wire - 0.045, 0],
      [-0.26, wire - 0.025, 0],
      [0.26, wire - 0.025, 0],
      [0.38, wire - 0.045, 0],
      [0.46, wire - 0.12, 0],
    ],
    0.022,
    6,
  );
}

const geometryOf = (kit: Kit): BufferGeometry => {
  const { position, normal, extra, index } = kit.build();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  for (const [name, { data, size }] of Object.entries(extra))
    geometry.setAttribute(name, new BufferAttribute(data, size));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
};

/** Model of a wagon by its number, or of the engine for 4. `fine` is the one for nearby. */
export function wagonGeometry(which: number, fine: boolean, wire: number): BufferGeometry {
  const kit = new Kit();
  chassis(kit, fine, which === 4 ? RED : PAINT[which]!);
  if (which === 4) engine(kit, fine, wire);
  else [sunCoach, waterTank, gardenWagon, saloon][which]!(kit, fine);
  return geometryOf(kit);
}

/** Two spoked wheels on their axle, which lies along x. */
export function wheelGeometry(): BufferGeometry {
  const kit = new Kit();
  kit.use(PART.metal, STEEL);
  bar(kit, [-0.5, 0, 0], [0.5, 0, 0], 0.028, 7);
  for (const side of [-1, 1]) {
    const x = side * 0.45;
    const rim = (r: number, dx: number): P3[] =>
      [...circle(0, 0, r, 18), [r, 0] as Point].map(([y, z]): P3 => [x + side * dx, y, z]);
    kit.use(PART.metal, STEEL);
    kit.net(
      [
        rim(WHEEL + 0.022, -0.035),
        rim(WHEEL + 0.022, -0.02),
        rim(WHEEL, -0.016),
        rim(WHEEL, 0.035),
      ],
      (p) => [0, p[1], p[2]],
      { closed: true },
    );
    kit.net(
      [rim(WHEEL, 0.035), rim(WHEEL - 0.035, 0.035), rim(WHEEL - 0.04, -0.03)],
      [side, 0, 0],
      { closed: true },
    );
    kit.net([rim(WHEEL + 0.022, -0.035), rim(WHEEL - 0.04, -0.03)], [-side, 0, 0], {
      closed: true,
    });
    kit.use(PART.shell, RED);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      kit.tube(
        [
          [x + side * 0.012, Math.cos(a) * 0.03, Math.sin(a) * 0.03],
          [x + side * 0.004, Math.cos(a) * (WHEEL - 0.03), Math.sin(a) * (WHEEL - 0.03)],
        ],
        (t) => 0.021 - 0.007 * t,
        4,
      );
    }
    kit.use(PART.metal, BRASS);
    kit.blob([x + side * 0.03, 0, 0], [0.026, 0.042, 0.042], 2, 0.8);
  }
  return geometryOf(kit);
}

/** Deck of the turntable. The rails of the wagons lie at a height of 0. */
export function tableGeometry(radius: number, gauge: number): BufferGeometry {
  const kit = new Kit();
  const reach = (x: number, r: number): number => Math.sqrt(Math.max(0, r * r - x * x));
  kit.use(PART.plain, IRON);
  flat(kit, circle(0, 0, radius, 48), [0, -0.05, 0], [0, 0, 1], [1, 0, 0]);
  kit.use(PART.metal, BRASS);
  const rim = (r: number, y: number): P3[] =>
    [...circle(0, 0, r, 64), [r, 0] as Point].map(([x, z]): P3 => [x, y, z]);
  kit.net(
    [
      rim(radius, -0.05),
      rim(radius, -0.03),
      rim(radius - 0.015, -0.022),
      rim(radius - 0.09, -0.022),
      rim(radius - 0.1, -0.045),
    ],
    Y,
    { closed: true },
  );
  // Planks across the rails
  const count = 21;
  const deckEdge = radius - 0.115;
  const wide = (deckEdge * 2) / count;
  for (let k = 0; k < count; k++) {
    const [z0, z1] = [-deckEdge + k * wide + 0.006, -deckEdge + (k + 1) * wide - 0.006];
    const tone = 0.62 + chance(k, 7) * 0.34;
    kit.use(PART.wood, OAK.map((c) => c * tone) as unknown as Tint);
    // The ends follow the rim.
    const ends = [0, 0.33, 0.67, 1].map((t): Point => {
      const z = z0 + (z1 - z0) * t;
      return [z, reach(z, deckEdge)];
    });
    const outline = [...ends, ...ends.map(([z, x]): Point => [z, -x]).toReversed()];
    flat(kit, outline, [0, -0.028, 0], [0, 0, 1], [1, 0, 0]);
  }
  for (const x of [-gauge, gauge]) {
    const long = reach(gauge, radius - 0.02);
    kit.use(PART.metal, STEEL);
    kit.box([x, -0.012, 0], [0.025, 0.013, long]);
    kit.box([x, -0.024, 0], [0.05, 0.004, long]);
    for (let k = 0; k < 10; k++)
      for (const e of [-0.075, 0.075])
        kit.blob(
          [x + e, -0.022, -long + 0.2 + (k / 9) * (long * 2 - 0.4)],
          [0.016, 0.01, 0.016],
          1,
          0.8,
        );
  }
  // Two chevrons between the rails and a rose in the middle
  kit.use(PART.shell, CREAM);
  for (const end of [-1, 1])
    for (const z of [1.25, 1.5])
      flat(
        kit,
        [
          [-0.26, 0],
          [0, 0.2],
          [0.26, 0],
          [0.26, 0.1],
          [0, 0.3],
          [-0.26, 0.1],
        ],
        [0, -0.024, end * z],
        [-end, 0, 0],
        [0, 0, end],
      );
  kit.use(PART.metal, BRASS);
  round(
    kit,
    [0, -0.03, 0],
    'y',
    [
      [0.26, 0],
      [0.25, 0.014],
      [0.14, 0.02],
      [0.12, 0.03],
      [0, 0.034],
    ],
    28,
  );
  return geometryOf(kit);
}

/** Outlines of the wagons and the engine for the board, one metre wide. */
const PICTURES: readonly (readonly (readonly Point[])[])[] = [
  [
    [
      [-0.42, 0.12],
      [0.42, 0.12],
      [0.43, 0.32],
      [-0.43, 0.32],
    ],
    [
      [-0.46, 0.68],
      [0.46, 0.68],
      [0.4, 0.78],
      [-0.4, 0.78],
    ],
    ...[-0.4, 0.36].map((x): Point[] => [
      [x, 0.3],
      [x + 0.04, 0.3],
      [x + 0.04, 0.7],
      [x, 0.7],
    ]),
  ],
  [
    [
      ...circle(0.27, 0.42, 0.17, 8, -Math.PI / 2, Math.PI / 2).map(([x, y]): Point => [
        x,
        y * 1.45 - 0.19,
      ]),
      ...circle(-0.27, 0.42, 0.17, 8, Math.PI / 2, Math.PI * 1.5).map(([x, y]): Point => [
        x,
        y * 1.45 - 0.19,
      ]),
    ],
    [
      [-0.1, 0.64],
      [0.1, 0.64],
      [0.08, 0.76],
      [-0.08, 0.76],
    ],
    [
      [-0.42, 0.1],
      [0.42, 0.1],
      [0.42, 0.15],
      [-0.42, 0.15],
    ],
  ],
  [
    [
      [-0.42, 0.12],
      [0.42, 0.12],
      [0.43, 0.36],
      [-0.43, 0.36],
    ],
    ...[-0.36, -0.18, 0.13, 0.31].map((x): Point[] => [
      [x, 0.34],
      [x + 0.05, 0.34],
      [x + 0.05, 0.74],
      [x, 0.74],
    ]),
    [
      [-0.36, 0.72],
      [0.36, 0.72],
      [0.33, 0.78],
      [-0.33, 0.78],
    ],
  ],
  [
    [
      [-0.43, 0.12],
      [0.43, 0.12],
      [0.43, 0.68],
      [-0.43, 0.68],
    ],
    [
      [-0.46, 0.67],
      [0.46, 0.67],
      [0.38, 0.75],
      [-0.38, 0.75],
    ],
    [
      [-0.26, 0.74],
      [0.26, 0.74],
      [0.22, 0.82],
      [-0.22, 0.82],
    ],
  ],
  [
    [
      [-0.44, 0.12],
      [0.44, 0.12],
      [0.42, 0.42],
      [0.2, 0.45],
      [0.2, 0.7],
      [-0.2, 0.7],
      [-0.2, 0.45],
      [-0.42, 0.42],
    ],
    [
      [-0.25, 0.69],
      [0.25, 0.69],
      [0.2, 0.76],
      [-0.2, 0.76],
    ],
    [
      [-0.02, 0.76],
      [0.12, 0.88],
      [-0.02, 1],
      [-0.06, 1],
      [0.06, 0.88],
      [-0.06, 0.76],
    ],
  ],
];

/**
 * Enamel board that shows the finished train on both sides. x is the direction it looks to, and the
 * engine stands where the exit track leads to, on the side of -z.
 */
export function boardGeometry(
  half: number,
  high: number,
  sides: readonly number[] = [-1, 1],
): BufferGeometry {
  const kit = new Kit();
  const night = tint(0x123a40);
  const step = (half * 2 - 0.12) / 5;
  // Whoever stands below the board sees its edge.
  if (sides.length > 1)
    kit.use(PART.shell, night).net(
      [-0.02, 0.02].map((x) =>
        [
          [-half, 0],
          [half, 0],
          [half, high],
          [-half, high],
          [-half, 0],
        ].map(([z, y]): P3 => [x, y!, z!]),
      ),
      (p) => [0, p[1] - high / 2, p[2]],
      { closed: true },
    );
  for (const side of sides) {
    const n: P3 = [side, 0, 0];
    const right = cross(Y, n);
    const on = (z: number, y: number, out: number): P3 => [side * (0.02 + out), y, z];
    kit.use(PART.shell, night);
    flat(
      kit,
      [
        [-half, 0],
        [half, 0],
        [half, high],
        [-half, high],
      ],
      on(0, 0, 0),
      right,
      Y,
    );
    kit.use(PART.shell, CREAM);
    // The track below the train
    for (const y of [0.13, 0.17])
      flat(
        kit,
        [
          [-half + 0.1, y],
          [half - 0.1, y],
          [half - 0.1, y + 0.018],
          [-half + 0.1, y + 0.018],
        ],
        on(0, 0, 0.004),
        right,
        Y,
      );
    for (let k = 0; k < 5; k++) {
      const which = k === 0 ? 4 : k - 1;
      const z = -half + 0.06 + step * (k + 0.5);
      const [by, base] = [step * 1.04, 0.13];
      const scaled = (outline: readonly Point[]): Point[] =>
        outline.map(([x, y]) => [x * by, y * by]);
      kit.use(PART.shell, which === 4 ? tint(0x3fa89c) : PAINT[which]!);
      for (const outline of PICTURES[which]!)
        flat(kit, scaled(outline), on(z, base, 0.012), right, Y);
      kit.use(PART.shell, CREAM);
      for (const x of [-0.3, -0.16, 0.16, 0.3])
        flat(kit, circle(x * by, 0.075 * by, 0.055 * by, 12), on(z, base, 0.016), right, Y);
      if (which < 4) plate(kit, which, on(z, base + 0.42 * by, 0.014), n, 0.31 * by, Y, false);
      else {
        kit.use(PART.screen, [0.05, 0.1, 0.11]);
        for (const x of [-0.09, 0.09])
          flat(
            kit,
            scaled([
              [x - 0.06, 0.5],
              [x + 0.06, 0.5],
              [x + 0.06, 0.63],
              [x - 0.06, 0.63],
            ]),
            on(z, base, 0.014),
            right,
            Y,
          );
      }
    }
  }
  return geometryOf(kit);
}

/**
 * Small desk with the same picture for the player at a lever, who often has the board in the back
 * or behind a wagon. x points to the reader and -z to the right hand. The ground is at 0.
 */
export function deskGeometry(): BufferGeometry {
  const share = 0.128;
  const [half, high] = [2.72 * share, 1.31 * share];
  const picture = boardGeometry(2.72, 1.31, [-1])
    .scale(0.4, share, share)
    .rotateY(Math.PI)
    .translate(0, -high / 2, 0);
  const frame = new Kit();
  frame.use(PART.metal, BRASS);
  const [w, h] = [half + 0.012, high / 2 + 0.012];
  const corner = 0.03;
  const rim = [
    [w - corner, h - corner, 0],
    [corner - w, h - corner, 1],
    [corner - w, corner - h, 2],
    [w - corner, corner - h, 3],
  ].flatMap(([z, y, k]) => circle(z!, y!, corner, 5, (k! * TAU) / 4, ((k! + 1) * TAU) / 4));
  frame.tube(
    [...rim, rim[0]!].map(([z, y]): P3 => [0.004, y, z]),
    0.011,
    7,
  );
  frame.use(PART.shell, CREAM);
  frame.box([-0.012, 0, 0], [0.014, h, w]);
  const top = mergeGeometries([picture, geometryOf(frame)])
    .rotateZ(0.88)
    .translate(0.05, 0.96, 0);
  const post = new Kit();
  post.use(PART.shell, CREAM);
  post.tube(
    Array.from({ length: 9 }, (_, i): P3 => {
      const t = i / 8;
      return [-0.1 * Math.sin(Math.PI * t) ** 2 + 0.03 * t, t * 0.94, 0];
    }),
    (t) => 0.042 - 0.016 * t,
    10,
  );
  post.use(PART.plain, IRON);
  post.turned(
    [0, 0, 0],
    'y',
    [
      [0.15, -0.02],
      [0.15, 0.012],
      [0.13, 0.026],
      [0.06, 0.036],
      [0, 0.036],
    ],
    22,
  );
  post.use(PART.metal, BRASS);
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * TAU;
    post.blob([Math.cos(a) * 0.1, 0.034, Math.sin(a) * 0.1], [0.014, 0.01, 0.014], 1);
  }
  post.tube(
    circle(-0.07, 0, 0.042, 14)
      .concat([[-0.028, 0]])
      .map(([x, z]): P3 => [x, 0.56, z]),
    0.009,
    6,
  );
  return mergeGeometries([top, geometryOf(post)]);
}

const ARROW: readonly Point[] = [
  [-0.07, -0.34],
  [0.07, -0.34],
  [0.07, 0.04],
  [0.22, 0.04],
  [0, 0.34],
  [-0.22, 0.04],
  [-0.07, 0.04],
];

/** The same signs as plates in the paving beside the exit track, and arrows. All have x and z. */
export function pavingGeometry(
  places: readonly { x: number; z: number; outward: number }[],
  arrows: readonly { x: number; z: number; toward: readonly [number, number] }[],
): BufferGeometry {
  const kit = new Kit();
  kit.use(PART.shell, tint(0x17606a));
  for (const { x, z, toward } of arrows) {
    const up: P3 = [toward[0], 0, toward[1]];
    flat(kit, ARROW, [x, 0.012, z], cross(up, Y), up);
  }
  places.forEach(({ x, z, outward }, sign) =>
    plate(kit, sign, [x, 0, z], Y, 0.44, [Math.cos(outward), 0, Math.sin(outward)]),
  );
  return geometryOf(kit);
}

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** One material for everything in this file. `lit` turns the lamps on, from 0 to 1. */
export function wagonMaterial(lit: F): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial();
  const look = varying(attribute<'vec4'>('look', 'vec4')) as unknown as Node<'vec4'>;
  const paint = varying(attribute<'vec4'>('tint', 'vec4')).xyz as unknown as V3;
  const p = varying(positionGeometry) as unknown as V3;
  const is = (part: number): F => smoothstep(0.5, 0.4, abs(look.x.sub(part))) as unknown as F;
  const [metal, wood, cloth, green, rubber] = [
    is(PART.metal),
    is(PART.wood),
    is(PART.fabric),
    is(PART.garden),
    is(PART.rubber),
  ];
  const [cells, glass, lamp, light, shell] = [
    is(PART.cells),
    is(PART.screen),
    is(PART.lamp),
    is(PART.light),
    is(PART.shell),
  ];
  const cloud = mx_noise_float(p.mul(3.1)).toVar();
  const grain = mx_noise_float(vec3(p.x.mul(5), p.y.mul(46), p.z.mul(46)));
  const thread = sin(p.x.mul(420))
    .mul(sin(p.z.mul(420)))
    .mul(0.06);
  const leafy = mx_noise_float(p.mul(17)).mul(0.45);
  // Dust from the wheels on the lower edge of the lacquer
  const dust = smoothstep(0.95, 0.5, p.y).mul(cloud.mul(0.5).add(0.6)).mul(0.22).mul(shell);
  const tone = float(1)
    .add(cloud.mul(0.07))
    .add(grain.mul(0.38).mul(wood))
    .add(thread.mul(cloth))
    .add(leafy.mul(green));
  const line = (at: F, size: number): F =>
    smoothstep(
      0.03,
      0.05,
      abs(fract(at.div(size)).sub(0.5))
        .oneMinus()
        .sub(0.5),
    ) as unknown as F;
  const grid = line(p.x as unknown as F, 0.15).mul(line(p.z as unknown as F, 0.15));
  const base = mix(paint.mul(look.y).mul(tone), vec3(0.3, 0.25, 0.18), dust);
  material.colorNode = mix(base, vec3(0.35, 0.4, 0.45), cells.mul(grid.oneMinus()).mul(0.8));
  material.metalnessNode = metal.mul(0.92);
  material.roughnessNode = float(0.3)
    .add(cloud.mul(0.05))
    .add(wood.mul(0.35))
    .add(cloth.mul(0.55))
    .add(green.mul(0.4))
    .add(rubber.mul(0.4))
    .sub(glass.add(cells).mul(0.22))
    .add(dust);
  // The lining behind the glass is warm, brighter where one looks straight through.
  const through = positionViewDirection.dot(normalView).clamp().pow(1.5);
  const inside = vec3(1, 0.62, 0.28).mul(through).mul(lit.mul(0.9).add(0.02));
  material.emissiveNode = inside
    .mul(glass)
    .add(paint.mul(lamp).mul(lit.mul(7).add(0.8)))
    .add(paint.mul(light).mul(look.y).mul(lit.mul(5).add(1.6)));
  return material;
}
