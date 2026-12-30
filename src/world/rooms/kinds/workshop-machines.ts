import type { Random } from '../../random.ts';
import { fine, iron, leather, orb, rod, rope, rubber, slab, steel } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, lathe, pole } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { tyre, wheel } from './workshop-cycle.ts';
import { CREAM, UP, bin, chip, cut, leaning, posed, strip } from './workshop-things.ts';

/** The large things in the repair hall. All of them stand in their own frame. */

const X: Vec3 = [1, 0, 0];
const Z: Vec3 = [0, 0, 1];
const flat = { bevel: 0 };

/** Column with a clamp that holds a bicycle by its seat post, 0.36 above the ground. */
export function bikeStand(d: Draft, tint: Vec3): void {
  // Mat of rubber
  rubber(d);
  slab(d, 0.05, 0, 0.02, 0.85, 0.008, 0.5, 0, { bevel: 0.003 });
  const [x, z] = [-0.21, -0.27];
  iron(d);
  for (const a of [0.7, 2.3, 4, 5.5])
    slab(d, x + Math.cos(a) * 0.17, 0.008, z + Math.sin(a) * 0.17, 0.18, 0.035, 0.022, a, {
      bevel: 0.004,
    });
  d.use('ceramic', tint, 0.1, 0.3);
  d.tube(
    [
      [x, 0.02, z],
      [x, 0.95, z],
    ],
    0.03,
    10,
  );
  steel(d);
  rod(d, [x, 0.9, z], [x, 1.24, z], 0.022, 8);
  rod(d, [x, 1.17, z - 0.06], [x, 1.17, -0.03], 0.017, 7);
  rubber(d);
  for (const side of [-1, 1]) slab(d, x + side * 0.024, 1.11, -0.005, 0.01, 1.23, 0.04, 0, flat);
  // Tray for screws
  d.use('ceramic', tint, 0.1, 0.3);
  slab(d, x, 0.82, z, 0.13, 0.832, 0.11, 0, flat);
  for (const s of [-1, 1]) {
    slab(d, x + s * 0.13, 0.82, z, 0.004, 0.86, 0.11, 0, flat);
    slab(d, x, 0.82, z + s * 0.11, 0.13, 0.86, 0.004, 0, flat);
  }
  steel(d);
  fine(d, () => {
    for (const [a, b, t] of [
      [0.06, 0.03, 0.4],
      [-0.05, -0.05, 1.9],
      [0.02, -0.06, 2.8],
    ] as const)
      slab(d, x + a, 0.832, z + b, 0.055, 0.842, 0.008, t, flat);
  });
}

/** Fork of steel in which a wheel turns until it runs straight. The wheel lies along x. */
export function truingStand(d: Draft, tint: Vec3): void {
  d.use('ceramic', tint, 0.1, 0.3);
  slab(d, 0, 0, 0, 0.11, 0.035, 0.17, 0, { bevel: 0.008 });
  for (const s of [-1, 1]) {
    d.tube(
      [
        [0, 0.03, s * 0.04],
        [0, 0.1, s * 0.09],
        [0, 0.4, s * 0.075],
      ],
      0.013,
      6,
    );
    brass(d);
    rod(d, [0, 0.39, s * 0.05], [0, 0.39, s * 0.12], 0.016, 6);
    d.use('ceramic', tint, 0.1, 0.3);
  }
  wheel(d, [0, 0.39, 0], X, UP, 0.33, true);
  steel(d);
  for (const s of [-1, 1])
    d.tube(
      [
        [0.09, 0.03, s * 0.09],
        [0.14, 0.1, s * 0.07],
        [0.12, 0.13, s * 0.016],
      ],
      0.005,
      4,
    );
}

/** Long bicycle with a box in front of its rider. It stands along x. */
export function cargoBike(d: Draft, rng: Random, tint: Vec3): void {
  const bars = (points: readonly Vec3[], r: number, sides = 7): void =>
    pole(d, points, r, sides, Z);
  wheel(d, [-1, 0.33, 0], X, UP);
  wheel(d, [1.22, 0.26, 0], X, UP, 0.26);
  d.use('ceramic', tint, 0.1, 0.3);
  const crank: Vec3 = [-0.56, 0.29, 0];
  const post: Vec3 = [-0.71, 0.76, 0];
  bars([crank, post], 0.018);
  bars(
    curve(
      [
        [-0.7, 0.68, 0],
        [-0.42, 0.62, 0],
        [-0.16, 0.34, 0],
        [0.1, 0.24, 0],
        [0.62, 0.24, 0],
        [0.88, 0.36, 0],
        [0.98, 0.66, 0],
      ],
      14,
    ),
    0.026,
  );
  bars([crank, [-0.2, 0.36, 0]], 0.02);
  bars(
    [
      [-0.12, 0.36, 0],
      [-0.19, 0.93, 0],
    ],
    0.021,
  );
  for (const side of [-1, 1]) {
    const hub: Vec3 = [-1, 0.33, side * 0.055];
    bars([hub, [-0.58, 0.29, side * 0.03]], 0.0095, 5);
    bars([hub, [-0.7, 0.72, side * 0.014]], 0.0085, 5);
    bars(
      [
        [0.985, 0.64, side * 0.02],
        [1.08, 0.5, side * 0.05],
        [1.22, 0.26, side * 0.055],
      ],
      0.012,
      5,
    );
  }
  steel(d);
  bars([post, [-0.74, 0.88, 0]], 0.0125, 5);
  bars(
    [
      [-0.19, 0.92, 0],
      [-0.21, 1.03, 0],
    ],
    0.013,
    5,
  );
  d.tube(
    curve(
      [
        [-0.44, 1.06, -0.3],
        [-0.3, 1.08, -0.27],
        [-0.21, 1.04, -0.08],
        [-0.21, 1.04, 0.08],
        [-0.3, 1.08, 0.27],
        [-0.44, 1.06, 0.3],
      ],
      12,
    ),
    0.011,
    5,
  );
  leather(d);
  for (const s of [-1, 1]) rod(d, [-0.45, 1.06, s * 0.302], [-0.34, 1.078, s * 0.283], 0.0155, 6);
  slab(d, -0.78, 0.885, 0, 0.13, 0.93, 0.07, 0, { bevel: 0.02 });
  // Chain, cranks, pedals and a stand with two legs
  steel(d);
  rod(d, [-0.56, 0.29, -0.07], [-0.56, 0.29, 0.07], 0.05, 9);
  for (const s of [-1, 1]) {
    bars(
      [
        [-0.56, 0.29, s * 0.07],
        [-0.56 + s * 0.14, 0.29 - s * 0.08, s * 0.08],
      ],
      0.009,
      4,
    );
    d.tube(
      [
        [-0.56, 0.29 + s * 0.048, 0.05],
        [-1, 0.33 + s * 0.03, 0.05],
      ],
      0.004,
      3,
    );
    d.tube(
      [
        [-0.05, 0.3, s * 0.05],
        [-0.1, 0.01, s * 0.2],
      ],
      0.011,
      5,
    );
    rubber(d);
    slab(d, -0.56 + s * 0.14, 0.28 - s * 0.08, s * 0.13, 0.04, 0.3 - s * 0.08, 0.04, 0, flat);
    steel(d);
  }
  box(d, rng);
}

/** The box of the cargo bicycle, with sloping sides, a bench for children and a blanket. */
function box(d: Draft, rng: Random): void {
  const side: Vec2[] = [
    [0.02, 0.29],
    [0.76, 0.29],
    [0.9, 0.7],
    [-0.1, 0.62],
  ];
  const w = 0.3;
  d.use('beam', [1.15, 0.92, 0.68], 0.12, 0.35);
  for (const s of [-1, 1])
    cut(d, { o: [0, 0, s * w - 0.008], right: X, up: UP }, side, 0.016, { back: true });
  const plate = (a: Vec2, b: Vec2): void => {
    const [p, q] = [
      [a[0], a[1]],
      [b[0], b[1]],
    ] as const;
    d.quad([p[0], p[1], w], [p[0], p[1], -w], [q[0], q[1], -w], [q[0], q[1], w]);
    d.quad([p[0], p[1], -w], [p[0], p[1], w], [q[0], q[1], w], [q[0], q[1], -w]);
  };
  plate(side[1]!, side[2]!);
  plate(side[0]!, side[3]!);
  plate([0.02, 0.3], [0.76, 0.3]);
  d.use('beam', [0.9, 0.62, 0.42], 0.12, 0.6);
  slab(d, 0.1, 0.44, 0, 0.12, 0.46, w - 0.01, 0, flat);
  d.use('fabric', rng.pick(ACCENTS), 0.1, 0.62);
  slab(d, 0.1, 0.46, 0, 0.12, 0.5, w - 0.03, 0, { bevel: 0.015 });
  bin(d, rng, [0.52, 0.31, 0.04], [0.15, 0.24, 0.2]);
  // A painted sun on both sides
  d.use('ceramic', ACCENTS[2]!, 0.1, 0.3);
  for (const s of [-1, 1]) {
    const board = { o: [0.4, 0.45, s * (w + 0.0085)] as Vec3, right: [s, 0, 0] as Vec3, up: UP };
    const half = Array.from({ length: 9 }, (_, k): Vec2 => {
      const a = (k / 8) * Math.PI;
      return [Math.cos(a) * 0.075, Math.sin(a) * 0.075];
    });
    cut(d, board, half, 0.001);
    for (let k = 0; k < 7; k++) {
      const a = ((k + 0.5) / 7) * Math.PI;
      const [c, t] = [Math.cos(a), Math.sin(a)];
      const at = (r: number, off: number): Vec2 => [c * r - t * off, t * r + c * off];
      cut(d, board, [at(0.09, -0.007), at(0.13, -0.004), at(0.13, 0.004), at(0.09, 0.007)], 0.001);
    }
  }
}

/** Canoe below the ceiling, along x. Only its hull can be seen from the floor. */
export function canoe(d: Draft, y: number, top: number): void {
  const [long, wide, deep] = [1.95, 0.4, 0.33];
  const [across, rows] = [10, 14];
  /** From rim to rim below the hull. */
  const at = (i: number, j: number): Vec3 => {
    const t = (j / rows) * 2 - 1;
    const s = (i / across) * 2 - 1;
    const body = Math.max(0, 1 - Math.abs(t) ** 2.6) ** 0.75;
    const a = s * (Math.PI / 2);
    const rise = 0.13 * Math.abs(t) ** 5;
    return [
      t * long,
      y + deep + rise - (deep - 0.04 * t * t) * Math.max(0, Math.cos(a)) ** 0.6,
      -Math.sin(a) * wide * body,
    ];
  };
  d.use('beam', [1.05, 0.66, 0.38], 0.1, 0.35);
  d.grid(across, rows, false, (i, j, p) => {
    const q = at(i, j);
    p[0] = q[0];
    p[1] = q[1];
    p[2] = q[2];
    p[3] = q[0];
    p[4] = (i / across) * 0.9;
  });
  d.use('ceramic', ACCENTS[0]!, 0.1, 0.3);
  for (const i of [0, across])
    d.tube(
      Array.from({ length: rows + 1 }, (_, j) => at(i, j)),
      0.017,
      4,
    );
  rope(d);
  for (const x of [-1.1, 1.1])
    for (const s of [-1, 1])
      d.tube(
        [
          [x, y + deep, s * 0.34],
          [x, top, s * 0.2],
        ],
        0.007,
        4,
      );
}

/** Drill on a column, with a wheel that lowers it. It looks along x. */
export function drillPress(d: Draft, tint: Vec3): void {
  wood(d, 0.2);
  slab(d, 0, 0, 0, 0.26, 0.62, 0.26, 0, { bevel: 0.008 });
  iron(d);
  slab(d, 0.02, 0.62, 0, 0.23, 0.655, 0.16, 0, { bevel: 0.006 });
  steel(d);
  d.tube(
    [
      [-0.13, 0.65, 0],
      [-0.13, 1.62, 0],
    ],
    0.034,
    9,
  );
  iron(d);
  slab(d, 0.06, 0.93, 0, 0.14, 0.955, 0.14, 0, { bevel: 0.005 });
  slab(d, -0.1, 0.9, 0, 0.06, 0.97, 0.05, 0, flat);
  d.use('ceramic', tint, 0.1, 0.3);
  slab(d, -0.02, 1.38, 0, 0.21, 1.66, 0.1, 0, { bevel: 0.035 });
  slab(d, -0.02, 1.66, 0, 0.23, 1.75, 0.12, 0, { bevel: 0.03 });
  steel(d);
  lathe(
    d,
    0.1,
    0,
    [
      [0.004, 1.06],
      [0.005, 1.16],
      [0.022, 1.18],
      [0.03, 1.22],
      [0.03, 1.3],
      [0.045, 1.31],
      [0.045, 1.39],
    ],
    9,
    { plain: true },
  );
  // Three arms with knobs at the side
  const hub: Vec3 = [0.02, 1.48, 0.16];
  rod(d, [0.02, 1.48, 0.09], hub, 0.02, 7);
  for (const a of [0.5, 2.6, 4.7]) {
    const end: Vec3 = [hub[0] + Math.cos(a) * 0.17, hub[1] + Math.sin(a) * 0.17, 0.18];
    steel(d);
    d.tube([hub, end], 0.007, 4);
    d.use('ceramic', [0.7, 0.1, 0.07], 0, 0.3);
    orb(d, ...end, 0.019, { sides: 7, rows: 4 });
  }
}

/** Boards on brackets at a wall behind x = 0, sorted by length. */
export function lumber(d: Draft, rng: Random, half: number): void {
  const levels = [0.35, 0.85, 1.35, 1.85];
  iron(d);
  for (const z of [-half * 0.7, 0, half * 0.7]) {
    slab(d, 0.02, 0.1, z, 0.02, 2.2, 0.03, 0, flat);
    for (const y of levels) slab(d, 0.22, y - 0.035, z, 0.2, y, 0.018, 0, flat);
  }
  const tones: readonly Vec3[] = [
    [1.25, 1.02, 0.78],
    [0.95, 0.66, 0.44],
    [0.62, 0.42, 0.3],
    [1.35, 1.2, 0.98],
  ];
  for (const [k, y] of levels.entries()) {
    let h = y;
    const layers = 3 - Math.floor(k / 2);
    for (let i = 0; i < layers; i++) {
      const thick = rng.range(0.025, 0.05);
      let x = 0.05;
      while (x < 0.36) {
        const wide = rng.range(0.035, 0.09);
        const long = half * rng.range(0.7, 1);
        const at = rng.range(-1, 1) * (half - long);
        d.use('beam', rng.pick(tones), 0.15, rng.next());
        slab(d, x + wide, h, at, wide - 0.003, h + thick, long, 0, { bevel: 0, shift: x * 9 + i });
        x += wide * 2;
      }
      h += thick + 0.002;
    }
  }
}

/** Two rails full of tyres. It stands along x. */
export function tyreRack(d: Draft, rng: Random, half: number): void {
  for (const s of [-1, 1]) {
    wood(d, 0.3);
    for (const side of [-1, 1])
      d.tube(
        [
          [s * half, 0, side * 0.24],
          [s * half, 1.5, side * 0.05],
        ],
        0.024,
        6,
      );
    slab(d, s * half, 0.72, 0, 0.02, 0.77, 0.16, 0, flat);
  }
  steel(d);
  for (const y of [0.74, 1.46]) rod(d, [-half, y, 0], [half, y, 0], 0.016, 6);
  for (const y of [0.74, 1.46]) {
    for (let x = -half + 0.1; x < half - 0.06; x += rng.range(0.085, 0.13)) {
      if (rng.chance(0.12)) continue;
      const r = y > 1 ? 0.33 : rng.pick([0.33, 0.26]);
      if (rng.chance(0.2)) d.use('plaster', [0.6, 0.42, 0.24], 0.1, 0.3);
      else rubber(d);
      const lean = rng.range(-0.12, 0.12);
      const across: Vec3 = [Math.sin(lean), 0, Math.cos(lean)];
      tyre(d, [x, y + 0.016 - r + 0.036, 0], across, UP, r, rng.range(0.016, 0.026));
    }
  }
}

/** Large shelves full of boxes, with a ladder in front. Their back stands at x = 0. */
export function partShelves(
  d: Draft,
  rng: Random,
  half: number,
  deep: number,
  levels: readonly number[],
  tall: number,
): void {
  iron(d);
  const parts = Math.round((half * 2) / 1.08);
  for (let k = 0; k <= parts; k++) {
    const z = -half + 0.02 + (k / parts) * (half * 2 - 0.04);
    for (const x of [0.02, deep - 0.02]) slab(d, x, 0, z, 0.016, tall, 0.016, 0, flat);
  }
  for (const y of levels) {
    d.use('beam', [0.92, 0.7, 0.5], 0.12, y % 1);
    slab(d, deep / 2, y - 0.03, 0, deep / 2 - 0.005, y, half - 0.04, 0, flat);
  }
  levels.forEach((y, i) => {
    const high = i === 1 ? 0.3 : 0.25;
    for (let k = 0; k < parts; k++) {
      const [from, to] = [0, 1].map((n) => -half + ((k + n) / parts) * half * 2) as [
        number,
        number,
      ];
      const count = rng.pick([2, 3, 3, 4]);
      for (let n = 0; n < count; n++) {
        if (rng.chance(0.07)) continue;
        const hz = (to - from - 0.07) / count / 2;
        const z = from + 0.035 + hz * (n * 2 + 1);
        // One colour for each part of the shelves, so that everybody finds the way.
        const tint = rng.chance(0.45) ? ACCENTS[(k + 2) % ACCENTS.length] : undefined;
        const size: Vec3 = [deep / 2 - 0.02, high * rng.range(0.85, 1.1), hz - 0.008];
        bin(d, rng, [deep / 2 + 0.015, y, z], size, tint);
      }
    }
  });
}

/** Ladder that leans on a rail. Its foot stands at x = 0 and its upper end at `-lean`. */
export function ladder(d: Draft, tall: number, lean: number): void {
  posed(d, [0, 0, 0], ...leaning(Math.atan2(lean, tall)), (own) => {
    for (const s of [-1, 1]) {
      wood(own, 0.2 + s * 0.1);
      slab(own, 0, 0, s * 0.21, 0.035, tall, 0.014, 0, flat);
    }
    wood(own, 0.6);
    for (let y = 0.28; y < tall - 0.1; y += 0.29)
      slab(own, 0, y - 0.012, 0, 0.04, y + 0.012, 0.2, 0, flat);
  });
}

/** Chair without a leg, held by clamps while the glue dries. */
export function mendedChair(d: Draft, tint: Vec3): void {
  wood(d, 0.35);
  for (const [a, b, top] of [
    [-0.18, -0.18, 0.92],
    [-0.18, 0.18, 0.92],
    [0.18, -0.18, 0.44],
    [0.18, 0.18, 0.44],
  ] as const)
    slab(d, a, 0, b, 0.018, top, 0.018, 0, flat);
  slab(d, 0, 0.42, 0, 0.21, 0.45, 0.21, 0, { bevel: 0.006 });
  for (const y of [0.62, 0.78]) slab(d, -0.18, y, 0, 0.012, y + 0.07, 0.165, 0, flat);
  // The new leg is lighter than the others.
  d.use('beam', [1.4, 1.22, 0.98], 0.1, 0.4);
  slab(d, 0.18, 0, 0.18, 0.019, 0.43, 0.019, 0, flat);
  steel(d);
  const bar = { o: [0.24, 0.24, 0] as Vec3, right: [0, 0, -1] as Vec3, up: UP };
  cut(d, bar, strip(0, -0.008, 0.008, 0.27), 0.014, { back: true });
  for (const s of [-1, 1]) {
    d.use('ceramic', tint, 0.1, 0.3);
    chip(d, [0.23, 0.24, s * 0.215], X, UP, [0.05, 0.022, 0.012]);
  }
}

/** Samovar of brass with a teapot on top. */
export function samovar(d: Draft, x: number, y: number, z: number): void {
  brass(d);
  lathe(
    d,
    x,
    z,
    (
      [
        [0.1, 0],
        [0.09, 0.02],
        [0.05, 0.045],
        [0.06, 0.07],
        [0.125, 0.13],
        [0.14, 0.24],
        [0.12, 0.35],
        [0.07, 0.385],
        [0.075, 0.41],
        [0.05, 0.42],
      ] as const
    ).map(([r, h]) => [r, y + h] as const),
    16,
    { plain: true },
  );
  for (const s of [-1, 1])
    pole(
      d,
      [
        [x, y + 0.31, z + s * 0.125],
        [x, y + 0.31, z + s * 0.19],
        [x, y + 0.24, z + s * 0.19],
        [x, y + 0.24, z + s * 0.135],
      ],
      0.008,
      5,
    );
  d.tube(
    [
      [x + 0.13, y + 0.13, z],
      [x + 0.2, y + 0.13, z],
      [x + 0.205, y + 0.1, z],
    ],
    0.011,
    6,
  );
  teapot(d, x, y + 0.42, z, CREAM, 0.8);
}

export function teapot(d: Draft, x: number, y: number, z: number, glaze: Vec3, size = 1): void {
  d.use('ceramic', glaze, 0.05, 0.3);
  const at = (a: number, h: number, b = 0): Vec3 => [x + a * size, y + h * size, z + b * size];
  lathe(
    d,
    x,
    z,
    (
      [
        [0.05, 0],
        [0.085, 0.03],
        [0.095, 0.07],
        [0.075, 0.115],
        [0.04, 0.13],
        [0.012, 0.138],
        [0.016, 0.155],
        [0, 0.165],
      ] as const
    ).map(([r, h]) => [r * size, y + h * size] as const),
    12,
    { plain: true },
  );
  d.tube([at(0.08, 0.05), at(0.13, 0.08), at(0.155, 0.125)], (t) => (0.018 - 0.008 * t) * size, 6);
  pole(
    d,
    [at(-0.075, 0.11), at(-0.13, 0.115), at(-0.14, 0.06), at(-0.09, 0.035)],
    0.008 * size,
    5,
    Z,
  );
}

/** Board with hooks for rolls of cable at a wall behind x = 0. Returns the places of its hooks. */
export function pegs(d: Draft, y: number, half: number, count: number): Vec3[] {
  wood(d, 0.45);
  slab(d, 0.014, y - 0.04, 0, 0.014, y + 0.04, half);
  brass(d);
  return Array.from({ length: count }, (_, k): Vec3 => {
    const z = -half + ((k + 0.5) / count) * half * 2;
    d.tube(
      [
        [0.028, y, z],
        [0.1, y, z],
        [0.11, y + 0.025, z],
      ],
      0.006,
      5,
    );
    return [0.07, y, z];
  });
}
