import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft, Tint } from './draft.ts';
import { bolt, fine, piece, plank, rod, slab } from '../street/craft.ts';
import { blooms, bookStack, pot, wateringCan } from '../street/goods.ts';
import { grow as plant } from '../street/green.ts';
import { brass, glow, shell, warmLine, wood } from '../street/kinds.ts';
import { cushion } from '../street/landmarks.ts';
import { ball, disc, lathe, TAU } from '../street/shapes.ts';
import { locate, spot, type Plan } from './shape.ts';

/** What makes a sky garden look used: finished curbs, lamps, seats, and things that people left. */

const s = spot();

/** Turns a place on the terrace into points: `a` away from the edge, `up`, and `b` along it. */
type Place = (a: number, up: number, b: number) => Vec3;

const CLOTH: readonly Tint[] = [
  [0.85, 0.42, 0.3],
  [0.25, 0.55, 0.56],
  [0.92, 0.7, 0.34],
  [0.5, 0.42, 0.62],
];
const GLAZE: readonly Vec3[] = [
  [0.22, 0.6, 0.62],
  [0.86, 0.5, 0.36],
  [0.93, 0.78, 0.46],
  [0.36, 0.5, 0.72],
];

/** Rounded coping on the curb of a bed, its closed ends, and a line of light below it. */
export function curb(
  d: Draft,
  outline: Plan,
  y: number,
  lip: number,
  q0: number,
  q1: number,
  parts: number,
  accent: Tint,
): void {
  const front = lip - 1.75;
  const back = lip - 0.36;
  const at = (q: number, out: number): readonly [number, number] => {
    const p = locate(outline, q, out, s);
    return [p.x, p.z];
  };
  // Around three sides of the bed, with the bed on the left
  const way = [
    at(q1, back),
    ...Array.from({ length: parts + 1 }, (_, i) => at(q1 + ((q0 - q1) * i) / parts, front)),
    at(q0, back),
  ];
  const n = way.length - 1;
  const frame = way.map(([x, z], i) => {
    const side = (from: number): readonly [number, number] => {
      const [a, b] = [way[from]!, way[from + 1]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    };
    const [m, o] = [side(Math.max(0, i - 1)), side(Math.min(n - 1, i))];
    // The mitre is longer than the side of a corner, but never a spike.
    const k = 1 / Math.max(0.5, 1 + m[0] * o[0] + m[1] * o[1]);
    return [x, z, (m[0] + o[0]) * k, (m[1] + o[1]) * k] as const;
  });
  const strip = (profile: readonly (readonly [out: number, up: number])[]): void =>
    d.grid(n, profile.length - 1, false, (i, j, p) => {
      const [x, z, ox, oz] = frame[i]!;
      const [out, up] = profile[j]!;
      p[0] = x + ox * out;
      p[1] = y + up;
      p[2] = z + oz * out;
      p[3] = i * 0.7;
      p[4] = up + out;
    });
  // The two ends below the coping
  d.use('ceramic', accent, 0.3, 0.2);
  for (const [i, k] of [
    [0, 1],
    [n - 1, n],
  ] as const) {
    const [a, b] = [way[i]!, way[k]!];
    d.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + 0.34, b[1]], [a[0], y + 0.34, a[1]]);
  }
  fine(d, () => {
    d.use('ceramic', [1, 0.98, 0.93], 0.15, 0.4);
    strip([
      [0.014, 0.296],
      [0.055, 0.32],
      [0.05, 0.37],
      [0.02, 0.392],
      [-0.14, 0.38],
    ]);
    warmLine(d);
    strip([
      [0.014, 0.27],
      [0.03, 0.296],
    ]);
  });
}

/** Lantern on a post: turned foot, glass and a small roof. */
export function lantern(d: Draft, x: number, y: number, z: number, light: Tint): void {
  d.use('brass', [1, 0.9, 0.7], 0.2, 0.2);
  lathe(
    d,
    x,
    z,
    [
      [0.034, y],
      [0.026, y + 0.8],
    ],
    4,
    { plain: true },
  );
  d.use('emissive', light, 0, 0.7);
  lathe(
    d,
    x,
    z,
    [
      [0.045, y + 0.82],
      [0.078, y + 0.9],
      [0.055, y + 1.02],
    ],
    6,
    { plain: true },
  );
  fine(d, () => {
    d.use('brass', [1, 0.9, 0.7], 0.2, 0.2);
    lathe(
      d,
      x,
      z,
      [
        [0.11, y],
        [0.1, y + 0.03],
        [0.03, y + 0.13],
      ],
      7,
      { plain: true },
    );
    lathe(
      d,
      x,
      z,
      [
        [0.028, y + 0.76],
        [0.085, y + 0.83],
      ],
      6,
      { plain: true },
    );
    lathe(
      d,
      x,
      z,
      [
        [0, y + 1.01],
        [0.125, y + 1.005],
        [0.095, y + 1.04],
        [0, y + 1.12],
      ],
      6,
      { plain: true },
    );
  });
}

/** Bench that looks over the edge. Its slats, back and cushion only show nearby. */
export function viewBench(
  d: Draft,
  at: Place,
  angle: number,
  half: number,
  tint: Tint,
  rng: Random,
): void {
  const u = at(0, 0, 0);
  const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
  const along: Vec3 = [out[2], 0, -out[0]];
  wood(d, rng.next());
  d.block(u[0], u[1] + 0.38, u[2], 0.22, u[1] + 0.425, half - 0.03, angle, true);
  shell(d);
  const leg = half * 0.66;
  for (const b of [-leg, leg]) {
    const p = at(0, 0, b);
    d.block(p[0], p[1], p[2], 0.19, p[1] + 0.38, 0.045, angle);
  }
  fine(d, () => {
    for (let k = 0; k < 4; k++) {
      wood(d, 0.2 + k * 0.17);
      const a = -0.18 + k * 0.12;
      plank(d, at(a, 0.437, -half), at(a, 0.437, half), 0.1, 0.028, [0, 1, 0], {
        bevel: k === 0 ? 0.008 : 0,
      });
    }
    // The back leans away from the view.
    for (const b of [-leg, leg]) {
      brass(d);
      plank(d, at(0.2, 0.3, b), at(0.33, 0.86, b), 0.05, 0.02, along, { bevel: 0 });
      bolt(d, at(0.21, 0.4, b + 0.012), along, 0.014);
    }
    for (const [k, up] of [0.6, 0.72, 0.84].entries()) {
      wood(d, 0.4 + k * 0.21);
      const a = 0.2 + (up - 0.3) * 0.232 - 0.026;
      plank(
        d,
        at(a, up, -half),
        at(a, up, half),
        0.09,
        0.024,
        [out[0] * 0.97, 0.22, out[2] * 0.97],
        { bevel: 0 },
      );
    }
    d.use('fabric', tint, 0.1, 0.05);
    cushion(d, at(-0.02, 0.45, rng.pick([0.24 - half, half - 0.24])), angle, 0.19, 0.045);
  });
}

/** Telescope on three legs. It looks over the edge and a little down to the city. */
function telescope(d: Draft, at: Place): void {
  const head: Vec3 = at(0.1, 1.14, 0);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    wood(d, k * 0.3);
    const foot = at(0.1 + Math.cos(a) * 0.36, 0.01, Math.sin(a) * 0.36);
    rod(d, foot, at(0.1 + Math.cos(a) * 0.045, 1.1, Math.sin(a) * 0.045), 0.02, 5);
  }
  brass(d);
  lathe(
    d,
    head[0],
    head[2],
    [
      [0.03, head[1] - 0.12],
      [0.07, head[1] - 0.08],
      [0.07, head[1] - 0.02],
      [0.02, head[1] + 0.04],
    ],
    8,
    { plain: true },
  );
  // Barrel, shade of the lens and eyepiece in one turned shape
  const [a, b] = [at(0.52, 1.36, 0), at(-0.42, 1.08, 0)];
  const on = (t: number): Vec3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  d.use('ceramic', [0.24, 0.5, 0.54], 0.05, 0.3);
  d.tube([on(0.16), on(0.78)], 0.058, 8);
  brass(d);
  const rings = [0, 0.001, 0.06, 0.07, 0.15, 0.16, 0.2, 0.21];
  const wide = [0, 0.032, 0.03, 0.02, 0.022, 0.064, 0.064, 0.05];
  d.tube(rings.map(on), (t) => wide[Math.round(t * (rings.length - 1))]!, 8);
  const nose = [0.76, 0.77, 0.98, 1, 0.985, 0.98];
  const big = [0.05, 0.068, 0.072, 0.064, 0.05, 0];
  d.tube(nose.map(on), (t) => big[Math.round(t * (nose.length - 1))]!, 8);
}

/** Round table with two stools, a pot of tea and cups. */
function teaTable(d: Draft, at: Place, rng: Random): void {
  const [x, y, z] = at(0, 0, 0);
  brass(d);
  lathe(
    d,
    x,
    z,
    [
      [0.2, y],
      [0.19, y + 0.02],
      [0.03, y + 0.07],
      [0.025, y + 0.6],
      [0.13, y + 0.675],
    ],
    8,
    { plain: true },
  );
  wood(d, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [0, y + 0.675],
      [0.33, y + 0.675],
      [0.36, y + 0.69],
      [0.355, y + 0.71],
      [0, y + 0.712],
    ],
    16,
    { plain: true },
  );
  const glaze = rng.pick(GLAZE);
  d.use('ceramic', glaze, 0.05, 0.3);
  const top = y + 0.712;
  const [tx, , tz] = at(0.06, 0, 0.05);
  lathe(
    d,
    tx,
    tz,
    [
      [0.045, top],
      [0.082, top + 0.045],
      [0.075, top + 0.09],
      [0.03, top + 0.115],
      [0.012, top + 0.13],
      [0, top + 0.14],
    ],
    9,
    { plain: true },
  );
  d.tube([at(0.12, 0.76, 0.08), at(0.17, 0.785, 0.105), at(0.19, 0.815, 0.115)], 0.012, 5);
  for (const [a, b] of [
    [-0.12, -0.16],
    [0.02, 0.24],
  ] as const) {
    const [cx, , cz] = at(a, 0, b);
    d.use('ceramic', [1, 0.97, 0.9], 0.05, 0.3);
    lathe(
      d,
      cx,
      cz,
      [
        [0.022, top],
        [0.036, top + 0.05],
        [0.03, top + 0.048],
        [0, top + 0.036],
      ],
      7,
      { plain: true },
    );
  }
  for (const side of [-1, 1]) {
    const [cx, , cz] = at(0.12, 0, side * 0.66);
    wood(d, 0.5 + side * 0.2);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + side;
      rod(
        d,
        [cx + Math.cos(a) * 0.17, y + 0.004, cz + Math.sin(a) * 0.17],
        [cx + Math.cos(a) * 0.1, y + 0.42, cz + Math.sin(a) * 0.1],
        0.017,
        4,
      );
    }
    d.use('fabric', rng.pick(CLOTH), 0.1, 0.05);
    lathe(
      d,
      cx,
      cz,
      [
        [0.12, y + 0.4],
        [0.185, y + 0.415],
        [0.19, y + 0.45],
        [0.14, y + 0.475],
        [0, y + 0.48],
      ],
      10,
      { plain: true },
    );
  }
}

/** Raised box of planks with vegetables, a trowel and a watering can beside it. */
function vegetables(d: Draft, at: Place, angle: number, rng: Random): void {
  const [x, y, z] = at(0, 0, 0);
  const [hx, hz, high] = [0.32, 0.72, 0.52];
  for (let k = 0; k < 3; k++) {
    const up = 0.1 + k * 0.155;
    for (const side of [-1, 1]) {
      wood(d, 0.15 + k * 0.23 + side * 0.07);
      plank(d, at(side * hx, up, -hz), at(side * hx, up, hz), 0.145, 0.03, at0(at, side, 0), {
        bevel: 0,
      });
      plank(d, at(-hx, up, side * hz), at(hx, up, side * hz), 0.145, 0.03, at0(at, 0, side), {
        bevel: 0,
      });
    }
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      wood(d, 0.8);
      const p = at(a * (hx - 0.03), 0, b * (hz - 0.03));
      slab(d, p[0], y, p[2], 0.035, y + high + 0.03, 0.035, angle, { bevel: 0 });
    }
  d.use('planter', [0.6, 0.56, 0.4], 0.4, 0.3);
  d.block(x, y + 0.1, z, hx - 0.01, y + high - 0.05, hz - 0.01, angle);
  for (const [k, b] of [-0.5, -0.17, 0.17, 0.5].entries()) {
    const p = at(0, high - 0.03, b);
    plant(d, rng, k % 2 ? 'daisy' : 'fern', p[0], p[1], p[2], k % 2 ? 0.42 : 0.34);
  }
  // A small trowel stands in the soil.
  wood(d, 0.4);
  rod(d, at(0.2, high + 0.02, 0.34), at(0.23, high + 0.14, 0.35), 0.013, 5);
  brass(d);
  rod(d, at(0.18, high - 0.06, 0.335), at(0.2, high + 0.025, 0.34), 0.007, 4);
  const [cx, , cz] = at(0.55, 0, -0.45);
  wateringCan(d, cx, y, cz, angle + 1.9, rng.pick(GLAZE), 0.9);
}

/** Direction in the plane of the floor. */
const at0 = (at: Place, a: number, b: number): Vec3 => {
  const [p, q] = [at(0, 0, 0), at(a, 0, b)];
  return [q[0] - p[0], 0, q[2] - p[2]];
};

/** Two hives on a trestle, painted by their keepers. */
function hives(d: Draft, at: Place, angle: number, rng: Random): void {
  const u = at0(at, 1, 0);
  wood(d, 0.3);
  for (const a of [-0.14, 0.14]) plank(d, at(a, 0.3, -0.62), at(a, 0.3, 0.62), 0.07, 0.05);
  for (const a of [-0.14, 0.14])
    for (const b of [-0.5, 0.5]) {
      const p = at(a, 0, b);
      slab(d, p[0], p[1], p[2], 0.03, p[1] + 0.28, 0.03, angle, { bevel: 0 });
    }
  const first = rng.int(0, 3);
  for (const [k, b] of [-0.32, 0.32].entries()) {
    const floors = k ? 2 : 3;
    let up = 0.33;
    for (let f = 0; f < floors; f++) {
      const p = at(0, up, b);
      d.use('ceramic', GLAZE[(first + k + (f % 2) * 2) % 4]!, 0.25, 0.3);
      slab(d, p[0], p[1], p[2], 0.215, p[1] + 0.185, 0.235, angle, { bevel: 0.012 });
      brass(d);
      piece(d, at(0.222, up + 0.12, b), u, [0, 1, 0], [0.008, 0.012, 0.05], { bevel: 0 });
      up += 0.19;
    }
    wood(d, 0.6);
    const p = at(0, up, b);
    slab(d, p[0], p[1], p[2], 0.25, p[1] + 0.045, 0.265, angle);
    // Door of the bees with their landing board
    piece(d, at(0.25, 0.345, b), u, [0, 1, 0], [0.05, 0.008, 0.12], { bevel: 0 });
    d.use('iron', [0.16, 0.14, 0.12], 0.2, 0.3);
    piece(d, at(0.214, 0.372, b), u, [0, 1, 0], [0.004, 0.012, 0.09], { bevel: 0 });
  }
}

/** Small tree in a glazed pot, with flowers beside it. */
function potted(d: Draft, at: Place, rng: Random): void {
  const [x, y, z] = at(-0.05, 0, 0);
  const first = rng.int(0, 3);
  pot(d, x, y, z, 0.3, 0.52, GLAZE[first]);
  plant(d, rng, rng.pick(['citrus', 'oleander'] as const), x, y + 0.46, z, rng.range(0.5, 0.62));
  const [px, , pz] = at(0.12, 0, rng.pick([-0.5, 0.5]));
  pot(d, px, y, pz, 0.15, 0.24);
  blooms(d, rng, [px, y + 0.2, pz], 0.13, 0.28, rng.pick(CLOTH), 4);
}

/** Rug with cushions, books and a lantern. */
function reading(d: Draft, at: Place, angle: number, rng: Random): void {
  const first = rng.int(0, 3);
  const flat = (hx: number, hz: number, up: number): void =>
    d.quad(at(hx, up, -hz), at(-hx, up, -hz), at(-hx, up, hz), at(hx, up, hz));
  d.use('fabric', CLOTH[first]!, 0.15, 0.05);
  flat(0.5, 0.85, 0.012);
  d.use('fabric', [1, 0.93, 0.8], 0.15, 0.05);
  flat(0.42, 0.77, 0.016);
  d.use('fabric', CLOTH[(first + 1) % 4]!, 0.15, 0.05);
  flat(0.34, 0.69, 0.02);
  for (const [k, [a, b, turn]] of (
    [
      [-0.15, -0.42, 0.3],
      [0.12, 0.36, -0.5],
    ] as const
  ).entries()) {
    d.use('fabric', CLOTH[(first + 2 + k) % 4]!, 0.1, 0.05);
    cushion(d, at(a, 0.02, b), angle + turn, 0.25, 0.07);
  }
  const [bx, , bz] = at(-0.1, 0, 0.0);
  bookStack(d, rng, bx, at(0, 0.02, 0)[1], bz, 3);
  const [lx, ly, lz] = at(-0.3, 0.02, 0.72);
  glow(d);
  ball(d, lx, ly + 0.12, lz, 0.065, 7);
  brass(d);
  lathe(
    d,
    lx,
    lz,
    [
      [0.08, ly],
      [0.08, ly + 0.03],
      [0.03, ly + 0.07],
    ],
    8,
    { plain: true },
  );
  disc(d, lx, ly + 0.03, lz, 0.075, 8);
}

/** Easel with a half-finished painting of the skyline, and a stool with paint. */
function easel(d: Draft, at: Place, rng: Random): void {
  const face = at0(at, 1, 0);
  wood(d, 0.3);
  for (const b of [-0.3, 0.3]) rod(d, at(0.18, 0, b), at(0, 1.55, b * 0.12), 0.016, 5);
  rod(d, at(-0.42, 0, 0), at(-0.01, 1.5, 0), 0.016, 5);
  plank(d, at(0.13, 0.72, -0.36), at(0.13, 0.72, 0.36), 0.06, 0.025);
  // The canvas leans like the front legs.
  const lean = 0.18 / 1.55;
  const on = (b: number, up: number, off = 0): Vec3 => at(0.135 - up * lean + off, 0.735 + up, b);
  d.use('fabric', [1, 0.96, 0.88], 0.05, 0.05);
  const mid = on(0, 0.27, 0.0);
  piece(d, mid, at0(at, 0, 1), [-face[0] * lean, 0.993, -face[2] * lean], [0.36, 0.27, 0.012], {
    bevel: 0,
  });
  const paint = (
    b0: number,
    b1: number,
    v0: number,
    v1: number,
    lift: number,
    tint: Tint,
  ): void => {
    d.use('plaster', tint, 0.1, 0.4);
    d.quad(
      on(b1, v0, 0.013 + lift),
      on(b0, v0, 0.013 + lift),
      on(b0, v1, 0.013 + lift),
      on(b1, v1, 0.013 + lift),
    );
  };
  paint(-0.33, 0.33, 0.2, 0.51, 0.001, [0.55, 0.8, 0.95]);
  paint(-0.33, 0.33, 0.03, 0.2, 0.001, [0.42, 0.62, 0.3]);
  for (let k = 0; k < 6; k++) {
    const b = -0.28 + k * 0.1;
    paint(b, b + rng.range(0.04, 0.08), 0.16, rng.range(0.26, 0.45), 0.002 + k * 0.0003, [
      rng.range(0.7, 1),
      rng.range(0.55, 0.85),
      rng.range(0.45, 0.8),
    ]);
  }
  paint(0.16, 0.24, 0.4, 0.47, 0.0045, [1.1, 0.85, 0.4]);
  const [x, y, z] = at(0.42, 0, 0.5);
  pot(d, x, y, z, 0.09, 0.15);
  for (const [k, turn] of [0.2, 1.7, 3.4].entries()) {
    wood(d, k * 0.3);
    rod(
      d,
      [x, y + 0.1, z],
      [x + Math.cos(turn) * 0.09, y + 0.34, z + Math.sin(turn) * 0.09],
      0.007,
      4,
    );
  }
}

const THINGS = ['tea', 'vegetables', 'hives', 'potted', 'reading', 'easel'] as const;

/** Boxes that stop the player: place away from the edge and along it, half the size, and height. */
const SOLID: Record<
  (typeof THINGS)[number],
  readonly (readonly [a: number, b: number, hx: number, hz: number, top: number])[]
> = {
  tea: [[0, 0, 0.26, 0.26, 0.72]],
  vegetables: [[0, 0, 0.33, 0.73, 0.54]],
  hives: [
    [0, -0.32, 0.25, 0.27, 0.95],
    [0, 0.32, 0.25, 0.27, 0.76],
  ],
  potted: [[-0.05, 0, 0.27, 0.27, 0.52]],
  // One may walk over a rug with cushions.
  reading: [],
  easel: [[-0.05, 0, 0.16, 0.26, 1.5]],
};

export interface Room {
  outline: Plan;
  y: number;
  /** How far inside the outline the planting ends. */
  lip: number;
  /** Position on the outline with the best view. */
  view: number;
  /** Whether a circle on the floor is empty. It is taken from then on. */
  take: (x: number, z: number, radius: number) => boolean;
  /** Whether a circle lies on open floor, away from beds and walls. */
  isFloor: (x: number, z: number, radius: number) => boolean;
}

/** Puts things along the beds, close to the curb, so that the middle stays free for landings. */
export function furnish(
  d: Draft,
  { outline, y, lip, view, take, isFloor }: Room,
  places: readonly number[],
  most: number,
  rng: Random,
): void {
  // Only the drawing is left out from afar and for walls. Where things stand never depends on it.
  for (const side of rng.chance(0.5) ? [-1, 1] : [1, -1]) {
    const p = locate(outline, view, lip - 0.95, s);
    const [x, z] = [p.x - p.nz * side * 2.1, p.z + p.nx * side * 2.1];
    const { nx, nz } = p;
    // Not where the bed of the next side begins
    if (!isFloor(x - nx * 1.6, z - nz * 1.6, 0.3) || !take(x, z, 0.5)) continue;
    fine(d, () => telescope(d, (a, up, b) => [x - nx * a + nz * b, y + up, z - nz * a - nx * b]));
    d.barrier(x - nx * 0.1, z - nz * 0.1, 0, 0.2, 0.2, y, y + 1.2, false);
    break;
  }
  let left = most;
  let next = rng.int(0, THINGS.length - 1);
  for (const q of places) {
    if (left === 0) return;
    const p = locate(outline, q, lip - 2.42, s);
    const { x, z, nx, nz } = p;
    // It must not reach into a bed around the corner, and leave room to walk past.
    if (!isFloor(x, z, 0.6) || !isFloor(x - nx * 1.9, z - nz * 1.9, 0.9)) continue;
    if (!take(x, z, 0.95)) continue;
    const at: Place = (a, up, b) => [x - nx * a + nz * b, y + up, z - nz * a - nx * b];
    const angle = Math.atan2(-nz, -nx);
    const thing = THINGS[next++ % THINGS.length]!;
    left--;
    for (const [a, b, hx, hz, top] of SOLID[thing]) {
      const [px, , pz] = at(a, 0, b);
      d.barrier(px, pz, angle, hx, hz, y, y + top, top < 0.6);
    }
    fine(d, () => {
      if (thing === 'tea') teaTable(d, at, rng);
      else if (thing === 'vegetables') vegetables(d, at, angle, rng);
      else if (thing === 'hives') hives(d, at, angle, rng);
      else if (thing === 'potted') potted(d, at, rng);
      else if (thing === 'reading') reading(d, (a, up, b) => at(a + 0.14, up, b), angle, rng);
      else easel(d, at, rng);
    });
  }
}
