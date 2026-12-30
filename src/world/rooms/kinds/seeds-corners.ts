import { orb, rubber, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { bead, curve, disc, face, lathe, TAU, type Profile } from '../../street/shapes.ts';
import type { Random } from '../../random.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { shade } from './seeds-plants.ts';
import { panel, sage } from './seeds-store.ts';

/** The fish, the seat at the window, and what hangs on the walls. */

/** Turned shape whose axis is x, for round things on a wall. */
function wheel(d: Draft, y: number, z: number, profile: Profile, sides: number): void {
  d.grid(sides, profile.length - 1, true, (i, j, p) => {
    const a = ((i % sides) / sides) * TAU;
    const [r, x] = profile[j]!;
    p[0] = x;
    p[1] = y + Math.cos(a) * r;
    p[2] = z + Math.sin(a) * r;
    p[3] = 0.2 + (i / sides) * 0.6;
    p[4] = r;
  });
}

/** Round basin with fish. Water runs from bowl to bowl, and each of them feeds a plant. */
export function fishTower(
  x: number,
  z: number,
  r: number,
  high: number,
  grow: readonly ((d: Draft, rng: Random) => void)[],
): Piece {
  const [top, level] = [0.5, 0.42];
  const count = grow.length;
  const bowls = grow.map((_, k) => {
    const t = k / (count - 1);
    const a = k * 1.15 + 0.4;
    const out = 0.52 - 0.18 * t;
    return { a, y: 0.86 + (high - 0.86) * t, x: Math.cos(a) * out, z: Math.sin(a) * out };
  });
  return {
    x,
    z,
    large: true,
    more: [0, 1, 2, 3].map((k) => ({
      x: 0,
      z: 0,
      turn: (k / 8) * TAU,
      hx: r + 0.05,
      hz: r * 0.43,
      top,
    })),
    glow: { y: high + 0.25, power: 1.3 },
    draw(d, rng) {
      const n = 32;
      // Glazed tiles outside, wood on the rim
      d.use('mosaic', [0.75, 1.05, 0.98], 0.05, 0.3);
      lathe(
        d,
        0,
        0,
        [
          [r - 0.07, 0],
          [r - 0.02, 0.08],
          [r, 0.25],
          [r - 0.01, top - 0.04],
        ],
        n,
      );
      wood(d, 0.4);
      lathe(
        d,
        0,
        0,
        [
          [r - 0.02, top - 0.045],
          [r + 0.05, top - 0.04],
          [r + 0.055, top - 0.012],
          [r + 0.04, top],
          [r - 0.09, top],
          [r - 0.1, top - 0.012],
          [r - 0.1, level - 0.02],
        ],
        n,
        { sharp: true },
      );
      // The same clear water as in the basins of the squares
      const inner = r - 0.095;
      d.use('window', [1, 1, 1], 0, 8 + inner, 0.5);
      d.grid(n, 4, true, (i, j, p) => {
        const a = (-(i % n) / n) * TAU;
        const q = inner * (1 - j / 4);
        p[0] = Math.cos(a) * q;
        p[1] = level;
        p[2] = Math.sin(a) * q;
        p[3] = p[0];
        p[4] = p[2];
      });
      for (let k = 0; k < 7; k++) {
        const a = k * 0.92 + rng.range(-0.2, 0.2);
        const q = rng.range(0.42, 0.68) * r;
        fish(
          d.at(Math.cos(a) * q, level, Math.sin(a) * q, a + 1.57 + rng.range(-0.5, 0.5)),
          rng,
          k,
        );
      }
      for (let k = 0; k < 6; k++) {
        const a = 2.2 + k * 0.42;
        lilyPad(
          d.at(
            Math.cos(a) * (inner - 0.13),
            level + 0.003 + k * 0.0012,
            Math.sin(a) * (inner - 0.13),
            k * 1.9,
          ),
          rng,
          rng.range(0.07, 0.11),
          k === 2,
        );
      }

      // The stem with its arms and bowls
      brass(d);
      d.tube(
        [
          [0, 0.2, 0],
          [0, high * 0.6, 0],
          [0, high + 0.12, 0],
        ],
        0.026,
        10,
      );
      orb(d, 0, high + 0.13, 0, 0.04, { sides: 10, rows: 6 });
      bowls.forEach((place, k) => {
        const { y } = place;
        brass(d);
        d.tube(
          curve(
            [
              [0, y - 0.16, 0],
              [place.x * 0.45, y - 0.13, place.z * 0.45],
              [place.x, y - 0.05, place.z],
              [place.x, y, place.z],
            ],
            5,
          ),
          0.012,
          6,
        );
        const own = d.at(place.x, y, place.z, place.a);
        own.use('ceramic', k % 2 ? [0.95, 0.92, 0.84] : [0.3, 0.52, 0.48], 0.05, 0.3);
        lathe(
          own,
          0,
          0,
          [
            [0.03, 0],
            [0.11, 0.025],
            [0.165, 0.09],
            [0.172, 0.13],
            [0.155, 0.13],
            [0.148, 0.1],
          ],
          18,
          { plain: true },
        );
        own.use('plaster', [0.36, 0.3, 0.24], 0.3, 0.3);
        disc(own, 0, 0.108, 0, 0.152, 12);
        grow[k]!(own.at(0, 0.106, 0, 0), rng);
        // Its water falls into the next bowl, the lowest one into the basin.
        const next = bowls[k - 1];
        const from: Vec3 = [place.x * 0.72, y + 0.11, place.z * 0.72];
        const to: Vec3 = next
          ? [next.x * 0.9, next.y + 0.11, next.z * 0.9]
          : [place.x * 0.5, level, place.z * 0.5];
        d.use('ceramic', [0.66, 0.82, 0.84], 0, 0.3);
        d.tube(
          [0, 0.3, 0.65, 1].map((t): Vec3 => [
            from[0] + (to[0] - from[0]) * Math.sqrt(t),
            from[1] + (to[1] - from[1]) * t ** 1.5 + 0.02 * Math.sin(t * 3),
            from[2] + (to[2] - from[2]) * Math.sqrt(t),
          ]),
          (t) => 0.005 - 0.002 * t,
          4,
        );
      });
    },
  };
}

/** Carp as they look from above. The water takes a part of their colour. */
function fish(d: Draft, rng: Random, k: number): void {
  const long = rng.range(0.085, 0.13);
  const y = 0.0022;
  const bend = rng.range(-0.25, 0.25);
  const at = (t: number, w: number): Vec3 => [
    (0.5 - t) * 2 * long,
    y,
    w * long * 0.3 + bend * long * (t - 0.4) ** 2 * 2,
  ];
  const body = [0, 0.1, 0.3, 0.55, 0.8, 0.95].map(
    (t) => [t, Math.sin(Math.PI * t ** 0.62) ** 0.8] as const,
  );
  const tint: Vec3 =
    k % 3 === 0 ? [0.82, 0.78, 0.68] : k % 3 === 1 ? [0.86, 0.34, 0.08] : [0.8, 0.52, 0.12];
  d.use('ceramic', shade(rng, tint, 0.1), 0, 0.3);
  const outline = [
    ...body.map(([t, w]) => at(t, w)),
    ...body.toReversed().map(([t, w]) => at(t, -w)),
  ];
  face(d, outline.slice(0, -1), 0, 1, 0);
  // Tail and fins are thin, so more water shows through them.
  d.use('ceramic', [tint[0] * 0.55, tint[1] * 0.6, tint[2] * 0.6 + 0.08], 0, 0.3);
  face(d, [at(0.93, 0), at(1.22, 0.7), at(1.12, 0), at(1.22, -0.7)], 0, 1, 0);
  for (const way of [-1, 1])
    face(d, [at(0.28, way * 0.8), at(0.36, way * 1.7), at(0.46, way * 0.85)], 0, 1, 0);
  if (k % 3 !== 0) return;
  d.use('ceramic', [0.86, 0.24, 0.06], 0, 0.3);
  const spot = (t: number, r: number): void =>
    face(
      d,
      Array.from({ length: 7 }, (_, i): Vec3 => {
        const [px, , pz] = at(t + Math.cos((i / 7) * TAU) * r, Math.sin((i / 7) * TAU) * r * 3.4);
        return [px, y + 0.0012, pz];
      }),
      0,
      1,
      0,
    );
  spot(0.24, 0.1);
  spot(0.6, 0.12);
}

function lilyPad(d: Draft, rng: Random, r: number, flower: boolean): void {
  d.use('ceramic', shade(rng, [0.2, 0.42, 0.16]), 0.05, 0.3);
  const n = 13;
  const rim = Array.from({ length: n }, (_, k): Vec3 => {
    const a = 0.22 + (k / (n - 1)) * (TAU - 0.44);
    return [Math.cos(a) * r, 0.002, Math.sin(a) * r];
  });
  face(d, [[r * 0.12, 0.002, 0], ...rim], 0, 1, 0);
  if (!flower) return;
  for (let k = 0; k < 14; k++) {
    const a = k * 2.4;
    const t = k / 14;
    d.use('ceramic', [0.95, 0.62 + 0.2 * t, 0.72 + 0.1 * t], 0.05, 0.3);
    const tip: Vec3 = [
      Math.cos(a) * r * (0.62 - t * 0.35),
      0.02 + t * 0.045,
      Math.sin(a) * r * (0.62 - t * 0.35),
    ];
    const side = (way: number): Vec3 => [
      Math.cos(a + way * 0.45) * r * (0.32 - t * 0.12),
      0.012 + t * 0.022,
      Math.sin(a + way * 0.45) * r * (0.32 - t * 0.12),
    ];
    const root: Vec3 = [0, 0.006, 0];
    d.quad(root, side(1), tip, side(-1));
    d.quad(root, side(-1), tip, side(1));
  }
}

/** Seat below a window with loose cushions. Its back stands at x = 0. */
export function windowSeat(x: number, z: number, turn: number, half: number, tint: Vec3): Piece {
  const deep = 0.56;
  return {
    x,
    z,
    turn,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: 0.46, walkable: true }],
    draw(d, rng) {
      sage(d, 0.95, 0.4);
      slab(d, deep / 2 - 0.02, 0.06, 0, deep / 2 - 0.02, 0.37, half - 0.02);
      wood(d, 0.4);
      slab(d, deep / 2, 0.37, 0, deep / 2, 0.4, half, 0, { bevel: 0.008 });
      const doors = 4;
      for (let k = 0; k < doors; k++) {
        const b = -half + ((k + 0.5) / doors) * half * 2;
        sage(d, 1.12, k * 0.21);
        slab(d, deep - 0.036, 0.09, b, 0.008, 0.345, half / doors - 0.03, 0, { bevel: 0.004 });
        brass(d);
        bead(d, deep - 0.018, 0.29, b, 0.012);
      }
      d.use('fabric', tint, 0.1, 0.1, 0.95);
      for (const way of [-1, 1])
        slab(d, deep / 2, 0.4, way * (half / 2), deep / 2 - 0.02, 0.465, half / 2 - 0.012, 0, {
          bevel: 0.026,
        });
      // Cushions lean on the wall at both ends.
      for (const [b, color] of [
        [-half + 0.24, [0.95, 0.62, 0.2]],
        [half - 0.24, [0.3, 0.46, 0.34]],
        [half - 0.62, [0.86, 0.42, 0.28]],
      ] as const) {
        d.use('fabric', color, 0.1, rng.next() * 0.3);
        cushion(d.at(0.11, 0.465, b, rng.range(-0.15, 0.15)), 0.19);
      }
    },
  };
}

/** Square cushion that stands and leans back. */
function cushion(d: Draft, half: number): void {
  d.sheet(
    6,
    6,
    0.004,
    (i, j, p) => {
      const [u, v] = [(i / 6) * 2 - 1, (j / 6) * 2 - 1];
      const puff = 0.075 * ((1 - u ** 4) * (1 - v ** 4)) ** 0.6;
      p[0] = 0.02 - v * 0.05 + puff;
      p[1] = half + v * half * (1 - 0.06 * u * u);
      p[2] = -u * half * (1 - 0.06 * v * v);
      p[3] = u * half;
      p[4] = v * half;
    },
    () => {},
    () => {},
    'sharp',
  );
}

/** Hats of straw and aprons on hooks, boots below them. The wall is at x = 0. */
export function wardrobe(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0.17, z: 0, hx: 0.17, hz: 0.72, top: 0.3 }],
    draw(d, rng) {
      wood(d, 0.4);
      slab(d, 0.014, 1.7, 0, 0.014, 1.8, 0.8, 0, { bevel: 0.006 });
      const hooks = [-0.62, -0.2, 0.2, 0.62];
      brass(d);
      for (const b of hooks)
        d.tube(
          [
            [0.02, 1.75, b],
            [0.075, 1.74, b],
            [0.085, 1.785, b],
          ],
          0.006,
          5,
        );
      apron(d, 1.76, -0.2, [0.34, 0.5, 0.4]);
      apron(d, 1.76, 0.62, [0.8, 0.52, 0.26]);
      hat(d, 1.72, -0.62, [0.8, 0.28, 0.2]);
      hat(d, 1.72, 0.2, [0.24, 0.42, 0.5]);
      wood(d, 0.8);
      slab(d, 0.17, 0.06, 0, 0.17, 0.085, 0.72);
      for (const b of [-0.68, 0.68]) slab(d, 0.17, 0, b, 0.14, 0.06, 0.02);
      [
        [0.2, 0.42, 0.3],
        [0.95, 0.66, 0.16],
        [0.22, 0.3, 0.4],
      ].forEach((tint, k) => {
        for (const way of [-1, 1])
          boot(
            d.at(0.12, 0.085, -0.45 + k * 0.45 + way * 0.062, way * 0.08),
            shade(rng, tint as unknown as Vec3, 0.03),
            0.3 - k * 0.04,
          );
      });
    },
  };
}

/** Straw hat that hangs flat on the wall. */
function hat(d: Draft, y: number, z: number, ribbon: Vec3): void {
  d.use('plaster', [0.86, 0.68, 0.36], 0.1, 0.3);
  wheel(
    d,
    y - 0.05,
    z,
    [
      [0.2, 0.05],
      [0.195, 0.055],
      [0.1, 0.066],
      [0.098, 0.12],
      [0.075, 0.165],
      [0, 0.175],
    ],
    20,
  );
  d.use('fabric', ribbon, 0.1, 0.3);
  wheel(
    d,
    y - 0.05,
    z,
    [
      [0.103, 0.068],
      [0.1025, 0.098],
    ],
    20,
  );
}

function apron(d: Draft, y: number, z: number, tint: Vec3): void {
  d.use('fabric', tint, 0.1, 0.05);
  // From the hem up to the bib. Below the waist it is wide enough to fall in folds.
  const rows: readonly (readonly [down: number, half: number])[] = [
    [0.92, 0.23],
    [0.7, 0.215],
    [0.5, 0.2],
    [0.4, 0.17],
    [0.37, 0.115],
    [0.24, 0.1],
    [0.12, 0.095],
  ];
  d.grid(10, rows.length - 1, false, (i, j, p) => {
    const [down, half] = rows[j]!;
    const u = 1 - (i / 10) * 2;
    const fold = Math.max(0, down - 0.3);
    p[0] = 0.045 + 0.035 * Math.sin(u * 8) * fold + 0.014 * (1 - u * u);
    p[1] = y - down;
    p[2] = z + u * half;
    p[3] = u * 0.2;
    p[4] = down;
  });
  slab(d, 0.066, y - 0.64, z, 0.006, y - 0.48, 0.1, 0, { bevel: 0.004 });
  // The strap for the neck hangs on the hook.
  d.use('fabric', [tint[0] * 0.8, tint[1] * 0.8, tint[2] * 0.8], 0.1, 0.05);
  for (const way of [-1, 1])
    d.tube(
      [
        [0.05, y - 0.13, z + way * 0.085],
        [0.06, y - 0.04, z + way * 0.05],
        [0.08, y + 0.004, z],
      ],
      0.007,
      4,
    );
}

/** Rubber boot that looks along x. */
function boot(d: Draft, tint: Vec3, tall: number): void {
  d.use('ceramic', tint, 0.05, 0.3);
  lathe(
    d,
    -0.03,
    0,
    [
      [0.046, 0.02],
      [0.044, 0.08],
      [0.054, tall],
      [0.047, tall],
      [0.042, tall * 0.6],
    ],
    12,
    { plain: true },
  );
  orb(d, 0.05, 0.045, 0, 0.05, { tall: 0.85, sides: 10, rows: 5 });
  slab(d, 0.012, 0.014, 0, 0.055, 0.072, 0.043, 0, { bevel: 0.02 });
  rubber(d);
  slab(d, 0.012, 0, 0, 0.09, 0.016, 0.047, 0, { bevel: 0.008 });
}

/** Drawing of a plant below glass, as in old books about them. */
export function print(
  x: number,
  y: number,
  z: number,
  turn: number,
  kind: 'fern' | 'poppy' | 'root' | 'pea',
): Piece {
  const [wide, high] = [0.46, 0.64];
  return {
    x,
    y,
    z,
    turn,
    draw(d) {
      wood(d, kind.length * 0.17);
      const [hy, hz] = [high / 2, wide / 2];
      for (const way of [-1, 1]) {
        slab(d, 0.012, way * (hy - 0.012) - 0.012, 0, 0.012, way * (hy - 0.012) + 0.012, hz);
        slab(d, 0.012, -hy + 0.024, way * (hz - 0.012), 0.012, hy - 0.024, 0.012);
      }
      d.use('plaster', [0.93, 0.88, 0.74], 0.05, 0.3);
      panel(d, 0.006, -hy, hy, -hz, hz);
      sketch(d, kind);
    },
  };
}

function sketch(d: Draft, kind: 'fern' | 'poppy' | 'root' | 'pea'): void {
  let layer = 0.007;
  const quad = (...points: readonly (readonly [number, number])[]): void => {
    const [a, b, c, e] = points.map(([u, v]): Vec3 => [layer, v, -u]) as [Vec3, Vec3, Vec3, Vec3];
    d.quad(a, b, c, e);
  };
  const ink = (tint: Vec3): void => void d.use('plaster', tint, 0.05, 0.3);
  const line = (points: readonly (readonly [number, number])[], half: number): void => {
    for (let k = 1; k < points.length; k++) {
      const [[ax, ay], [bx, by]] = [points[k - 1]!, points[k]!];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const [tx, ty] = [((bx - ax) / l) * half, ((by - ay) / l) * half];
      quad([ax + ty, ay - tx], [bx + ty, by - tx], [bx - ty, by + tx], [ax - ty, ay + tx]);
    }
  };
  /** Leaf whose halves differ, as if light fell on it from the left. */
  const blade = (x: number, y: number, a: number, long: number, half: number, tint: Vec3): void => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (t: number, w: number): [number, number] => [
      x + c * t * long - s * w * half,
      y + s * t * long + c * w * half,
    ];
    ink(tint);
    quad(at(0, 0), at(0.35, -1), at(0.75, -0.7), at(1, 0));
    ink([tint[0] * 0.72, tint[1] * 0.76, tint[2] * 0.72]);
    quad(at(0, 0), at(1, 0), at(0.75, 0.7), at(0.35, 1));
  };
  const green: Vec3 = [0.3, 0.44, 0.22];
  const stem: readonly (readonly [number, number])[] = [
    [0.01, -0.2],
    [-0.01, -0.06],
    [0.005, 0.08],
    [0, 0.2],
  ];
  if (kind === 'fern') {
    ink([0.24, 0.32, 0.16]);
    line(stem, 0.0025);
    layer += 0.001;
    for (let k = 0; k < 11; k++) {
      const v = -0.15 + k * 0.033;
      const long = 0.15 * Math.sin(Math.PI * (0.28 + k * 0.062));
      for (const way of [0, 1]) blade(0, v, way ? Math.PI - 0.45 : 0.45, long, 0.014, green);
    }
    blade(0, 0.2, Math.PI / 2, 0.05, 0.01, green);
  } else if (kind === 'poppy') {
    ink([0.3, 0.38, 0.2]);
    line(stem, 0.003);
    line(
      [
        [0, -0.08],
        [0.08, 0.04],
        [0.1, 0.1],
      ],
      0.002,
    );
    layer += 0.001;
    for (const [a, v] of [
      [0.5, -0.17],
      [2.6, -0.14],
      [0.7, -0.08],
      [2.3, -0.05],
    ] as const)
      blade(0, v, a, 0.13, 0.024, green);
    layer += 0.001;
    for (let k = 0; k < 5; k++)
      blade(0, 0.19, 0.3 + k * 0.63, 0.1, 0.046, [0.8, 0.22 + (k % 2) * 0.05, 0.12]);
    blade(0.1, 0.1, 1.5, 0.06, 0.02, [0.5, 0.5, 0.26]);
  } else if (kind === 'root') {
    ink(green);
    line(
      [
        [0, 0],
        [0, 0.08],
      ],
      0.004,
    );
    layer += 0.001;
    for (let k = 0; k < 7; k++)
      blade(0, 0.03, 0.75 + k * 0.27, 0.2 - Math.abs(k - 3) * 0.012, 0.026, green);
    layer += 0.001;
    blade(0, 0.05, -Math.PI / 2, 0.24, 0.062, [0.72, 0.2, 0.32]);
    ink([0.62, 0.3, 0.3]);
    line(
      [
        [0, -0.18],
        [0.012, -0.23],
        [0, -0.265],
      ],
      0.0022,
    );
  } else {
    ink([0.3, 0.4, 0.2]);
    line(
      [
        [-0.04, -0.24],
        [0.03, -0.1],
        [-0.03, 0.05],
        [0.02, 0.23],
      ],
      0.003,
    );
    layer += 0.001;
    for (const [u, v, a] of [
      [0.02, -0.12, 0.3],
      [-0.01, -0.04, 2.7],
      [-0.03, 0.05, 0.5],
      [0, 0.14, 2.5],
      [0.02, 0.22, 1],
    ] as const)
      for (const turn of [-0.45, 0.45]) blade(u, v, a + turn, 0.1, 0.024, green);
    layer += 0.001;
    blade(0.02, -0.02, -0.7, 0.16, 0.02, [0.46, 0.6, 0.26]);
    blade(-0.02, 0.1, -2.3, 0.14, 0.018, [0.46, 0.6, 0.26]);
    blade(0.02, 0.17, 0.1, 0.05, 0.026, [0.72, 0.44, 0.62]);
  }
  ink([0.4, 0.36, 0.3]);
  line(
    [
      [-0.07, -0.285],
      [0.07, -0.285],
    ],
    0.0025,
  );
}
