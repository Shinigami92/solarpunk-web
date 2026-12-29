import type { Vec3 } from '../surface.ts';
import type { Draft, Tint } from '../towers/draft.ts';
import { CABIN, doorOf, seatsOf } from '../life/cabin.ts';
import { SECTION } from '../life/tram.ts';
import { lerp } from '../random.ts';
import { ball, curve, drawLeaf } from '../street/shapes.ts';
import { chance } from './gardens.ts';
import { rod } from './rod.ts';

/**
 * The train of the sea line: a gallery of glass, so that the city and the elevator can be seen from
 * every seat. Floor, doors and seats lie where the rules of `cabin.ts` expect them. Each section is
 * drawn in its own frame, with x across, z along it and y above the rails.
 */

const WHITE: Tint = [0.95, 0.93, 0.88];
const PEARL: Tint = [0.85, 0.9, 0.92];
const OAK: Tint = [0.86, 0.74, 0.6];
const TEAL: Tint = [0.16, 0.55, 0.52];
const BRASS: Tint = [1, 0.93, 0.78];
const WARM: Tint = [1, 0.72, 0.36];
const SEA: Tint = [0.42, 0.95, 0.9];

const { floor, partition } = CABIN;
const HALF = SECTION / 2;
/** Top of the low wall below the glass. */
const SILL = 0.8;
/** Where the hull begins to narrow at the end with the nose, and how far it reaches. */
const BROW = 2.5;
const NOSE = 2.7;
const GATE = CABIN.door + 0.03;

/** Half of the outline of the glass, from the sill to the ridge. */
const SHELL = curve(
  [
    [1.26, SILL, 0],
    [1.3, 1.35, 0],
    [1.26, 1.95, 0],
    [1.08, 2.52, 0],
    [0.7, 2.94, 0],
    [0.26, 3.1, 0],
    [0, 3.12, 0],
  ],
  24,
);
const hull = (v: number): [x: number, y: number] => {
  const at = Math.min(0.99999, Math.max(0, v)) * 24;
  const i = Math.floor(at);
  const [a, b] = [SHELL[i]!, SHELL[i + 1]!];
  return [lerp(a[0], b[0], at - i), lerp(a[1], b[1], at - i)];
};
/** Share of the outline that the leaves of a door cover. */
const HEAD = Array.from({ length: 200 }, (_, i) => i / 200).find(
  (v) => hull(v)[1] >= CABIN.doorTop,
)!;

/** Place on the glass of the nose. `t` runs from the brow to the tip. */
const nose = (side: number, v: number, t: number): Vec3 => {
  const a = t * (Math.PI / 2);
  const [x, y] = hull(v);
  const c = Math.max(0, Math.cos(a));
  return [side * x * c ** 0.55, SILL + (y - SILL) * c ** 0.7, BROW + Math.sin(a) * NOSE];
};

/** Parts of the wall of a section between its door and its ends. */
const walls = (cab: boolean): [from: number, to: number][] => {
  const door = doorOf(cab ? 0 : 1);
  return [
    [-HALF, door - GATE],
    [door + GATE, cab ? BROW : HALF],
  ];
};

/** Smooth surface along the section. The front is the outside, or the inside with `inner`. */
function skin(
  d: Draft,
  side: number,
  z0: number,
  z1: number,
  rows: number,
  at: (v: number) => [x: number, y: number],
  inner = false,
): void {
  const across = Math.max(1, Math.round((z1 - z0) / d.by(0.8, 1.6, 4, 9)));
  const back = side > 0 !== inner;
  d.grid(across, rows, false, (i, j, p) => {
    const [x, y] = at(j / rows);
    const z = back ? lerp(z1, z0, i / across) : lerp(z0, z1, i / across);
    p[0] = side * x;
    p[1] = y;
    p[2] = z;
    p[3] = z;
    p[4] = y + x * 0.4;
  });
}

const along =
  (points: readonly (readonly [number, number])[]) =>
  (v: number): [number, number] => {
    const at = Math.min(points.length - 1.00001, v * (points.length - 1));
    const i = Math.floor(at);
    const [a, b] = [points[i]!, points[i + 1]!];
    return [lerp(a[0], b[0], at - i), lerp(a[1], b[1], at - i)];
  };
const SKIRT = along([
  [0.98, 0.07],
  [1.16, 0.16],
  [1.23, 0.32],
]);
const LOW = along([
  [1.23, 0.32],
  [1.26, 0.48],
  [1.275, SILL - 0.02],
]);

/** Hull below the glass, with its wooden lining. */
function base(d: Draft, cab: boolean): void {
  const end = cab ? BROW : HALF;
  for (const side of [-1, 1]) {
    d.use('ceramic', TEAL, 0.08, 0.3);
    skin(d, side, -HALF, end, 4, SKIRT);
    for (const [z0, z1] of walls(cab)) {
      d.use('ceramic', WHITE, 0.08, 0.4);
      skin(d, side, z0, z1, 4, LOW);
      d.use('timber', OAK, 0.12, 0.4);
      skin(
        d,
        side,
        z0,
        z1,
        1,
        along([
          [1.17, floor],
          [1.17, SILL],
        ]),
        true,
      );
      // The sill is a shelf for arms and bags.
      const top = (z: number, x: number): Vec3 => [side * x, SILL, z];
      const [a, b] = side > 0 ? [1.13, 1.285] : [1.285, 1.13];
      d.quad(top(z1, a), top(z1, b), top(z0, b), top(z0, a));
      d.use('lightline', WARM, 0, 0.4);
      rod(
        d,
        [
          [side * 1.14, SILL - 0.05, z0 + 0.05],
          [side * 1.14, SILL - 0.05, z1 - 0.05],
        ],
        0.011,
        4,
      );
      d.use('ceramic', WHITE, 0.08, 0.4);
      for (const z of [z0, z1]) {
        if (Math.abs(z) === HALF || z === BROW) continue;
        const face = z === z0 ? -1 : 1;
        const p = (x: number, y: number): Vec3 => [side * x, y, z];
        const corners: [Vec3, Vec3, Vec3, Vec3] = [
          p(1.13, floor),
          p(1.25, floor),
          p(1.28, SILL),
          p(1.13, SILL),
        ];
        if (side * face > 0) d.quad(...corners);
        else d.quad(corners[3], corners[2], corners[1], corners[0]);
      }
    }
    // Light at the feet of whoever comes in
    d.use('lightline', SEA, 0, 0.3);
    const z = doorOf(cab ? 0 : 1);
    d.block(side * 1.19, floor - 0.02, z, 0.02, floor + 0.008, GATE - 0.03);
  }
  d.use('timber', OAK, 0.18, 0.5);
  d.quad([-1.18, floor, end], [1.18, floor, end], [1.18, floor, -HALF], [-1.18, floor, -HALF]);
  d.use('ceramic', [0.3, 0.33, 0.34], 0.2, 0.3);
  d.block(0, 0.06, (end - HALF) / 2, 0.98, 0.22, (end + HALF) / 2 - 0.05);
}

/** Slim arches, a ridge with light, and the frames of the doors. */
function frame(d: Draft, cab: boolean): void {
  const sides = d.by(8, 5, 4, 3);
  const steps = d.by(44, 20, 10, 6);
  const arch = (z: number, r: number, from = 0): void => {
    rod(
      d,
      Array.from({ length: steps + 1 }, (_, i): Vec3 => {
        const t = lerp(-1 + from, 1 - from, i / steps);
        const [x, y] = hull(1 - Math.abs(t));
        return [Math.sign(t) * x, y, z];
      }),
      r,
      sides,
    );
  };
  const door = doorOf(cab ? 0 : 1);
  d.use('ceramic', WHITE, 0.08, 0.4);
  for (const [z0, z1] of walls(cab)) {
    const count = Math.max(1, Math.round((z1 - z0) / 1.9));
    for (let i = 0; i <= count; i++) {
      const z = lerp(z0, z1, i / count);
      const post = Math.abs(Math.abs(z - door) - GATE) < 0.01;
      arch(z, post ? 0.045 : 0.03);
    }
  }
  // Posts and lintels of the doors
  const [hx, hy] = hull(HEAD);
  for (const side of [-1, 1]) {
    for (const face of [-1, 1])
      rod(
        d,
        [
          [side * 1.24, floor, door + face * GATE],
          [side * 1.265, SILL, door + face * GATE],
        ],
        0.045,
        sides,
      );
    rod(
      d,
      [
        [side * hx, hy, door - GATE],
        [side * hx, hy, door + GATE],
      ],
      0.04,
      sides,
    );
  }
  const end = cab ? BROW : HALF;
  rod(
    d,
    [
      [0, 3.12, -HALF],
      [0, 3.12, end],
    ],
    0.062,
    sides,
  );
  d.use('lightline', WARM, 0, 0.4);
  for (const x of [-0.085, 0.085])
    rod(
      d,
      [
        [x, 3.075, -HALF],
        [x, 3.075, end],
      ],
      0.013,
      4,
    );
  // Handrails run along the glass, and poles stand at the doors.
  d.use('timber', OAK, 0.12, 0.4);
  for (const side of [-1, 1])
    for (const [z0, z1] of walls(cab))
      rod(
        d,
        [
          [side * 1.12, 1.2, z0 + 0.12],
          [side * 1.12, 1.2, z1 - 0.12],
        ],
        0.021,
        sides,
      );
  d.use('brass', BRASS, 0.12, 0.4);
  for (const side of [-1, 1])
    for (const face of [-1, 1]) {
      const z = door + face * (GATE + 0.08);
      rod(
        d,
        [
          [side * 0.98, floor, z],
          [side * 0.98, 2.62, z],
        ],
        0.018,
        sides,
      );
    }
}

/** A bent shell with a cushion on one thin foot. */
function seat(d: Draft, x: number, z: number, way: number, k: number): void {
  const line: readonly (readonly [ahead: number, up: number, half: number])[] = [
    [0.27, 0.37, 0.1],
    [0.25, 0.42, 0.18],
    [0.14, 0.45, 0.21],
    [-0.02, 0.44, 0.215],
    [-0.15, 0.46, 0.215],
    [-0.22, 0.58, 0.212],
    [-0.255, 0.76, 0.207],
    [-0.285, 0.94, 0.19],
    [-0.298, 1.03, 0.15],
    [-0.303, 1.07, 0.1],
  ];
  const rows = d.by(30, 14, 7, 4);
  const across = d.by(6, 4, 2, 1);
  const bent = curve(line as unknown as Vec3[], rows);
  /** The sheet also asks for places just beyond its ends, to find its direction there. */
  const bend = (j: number): Vec3 => {
    const i = Math.min(rows - 1, Math.max(0, Math.floor(j)));
    const [a, b] = [bent[i]!, bent[i + 1]!];
    return [0, 1, 2].map((n) => a[n]! + (b[n]! - a[n]!) * (j - i)) as unknown as Vec3;
  };
  d.sheet(
    across,
    rows,
    0.03,
    (i, j, p) => {
      const [ahead, up, half] = bend(j);
      const s = (i / across) * 2 - 1;
      p[0] = x + s * half * way;
      p[1] = floor + up + s * s * 0.025;
      p[2] = z + (ahead + s * s * 0.03) * way;
      p[3] = s * half * 1.6 + 0.6;
      p[4] = (j / rows) * 1.9;
    },
    () => d.use('fabric', k % 3 ? [0.2, 0.56, 0.53] : [0.9, 0.6, 0.32], 0.1, 0.3),
    () => d.use('ceramic', PEARL, 0.08, 0.4),
    'rim',
  );
  d.use('brass', BRASS, 0.12, 0.4);
  rod(
    d,
    [
      [x, floor, z - 0.02 * way],
      [x, floor + 0.42, z],
    ],
    (t) => lerp(0.05, 0.028, t),
    d.by(8, 5, 4, 3),
  );
}

/** The garden under the glass nose, behind the rail where people stand and look ahead. */
function bow(d: Draft): void {
  const steps = d.by(16, 10, 6, 4);
  for (const side of [-1, 1]) {
    // Hull below the glass of the nose
    const low = (t: number, v: number, inner = 0): Vec3 => {
      const [x, , z] = nose(side, 0, t);
      const [bx, by] = v < 0.5 ? SKIRT(v * 2) : LOW(v * 2 - 1);
      const share = bx / 1.26 - inner;
      return [x * share, by, BROW + (z - BROW) * share];
    };
    d.use('ceramic', WHITE, 0.08, 0.4);
    const rows = d.by(6, 4, 2, 1);
    d.grid(steps, rows, false, (i, j, p) => {
      const t = side > 0 ? 1 - i / steps : i / steps;
      const [x, y, z] = low(t, j / rows);
      p[0] = x;
      p[1] = y;
      p[2] = z;
      p[3] = t * 3.2;
      p[4] = y;
    });
    // Rim between hull and glass, with a lamp around the whole nose
    d.use('ceramic', WHITE, 0.08, 0.4);
    rod(
      d,
      Array.from({ length: steps + 1 }, (_, i) => nose(side, 0, i / steps)),
      0.035,
      d.by(8, 5, 4, 3),
    );
    d.use('lightline', WARM, 0, 0.6);
    rod(
      d,
      Array.from({ length: steps + 1 }, (_, i): Vec3 => {
        const [x, y, z] = low(i / steps, 0.86, -0.012);
        return [x, y, z];
      }),
      0.016,
      4,
    );
    d.use('ceramic', WHITE, 0.08, 0.4);
    for (const t of [0.3, 0.62])
      rod(
        d,
        Array.from({ length: steps + 1 }, (_, i) => nose(side, i / steps, t)),
        0.022,
        d.by(6, 4, 3, 3),
      );
  }
  rod(
    d,
    Array.from({ length: steps + 1 }, (_, i) => nose(1, 1, i / steps)),
    (t) => lerp(0.055, 0.02, t),
    d.by(8, 5, 4, 3),
  );
  // The bed and what grows in it
  d.use('planter', [0.85, 1, 0.66], 0.3, 0.5);
  const bed = d.by(10, 6, 4, 3);
  d.grid(
    bed,
    bed,
    false,
    (i, j, p) => {
      const t = (j / bed) * 0.94;
      const [x, , z] = nose(1, 0, t);
      const s = 1 - (i / bed) * 2;
      p[0] = s * x * 0.95;
      p[1] = SILL - 0.1 + 0.06 * Math.sin(s * 3 + t * 5) * (1 - s * s);
      p[2] = Math.max(partition + 0.12, z);
      p[3] = p[0];
      p[4] = p[2];
    },
    undefined,
    true,
  );
  d.use('timber', OAK, 0.15, 0.4);
  d.quad(
    [-1.18, floor, partition + 0.12],
    [-1.18, SILL, partition + 0.12],
    [1.18, SILL, partition + 0.12],
    [1.18, floor, partition + 0.12],
  );
  d.block(0, SILL - 0.02, partition + 0.1, 1.17, SILL + 0.03, 0.06);
  if (d.lod < 2)
    for (let i = 0; i < 46; i++) {
      const t = 0.06 + chance(i, 1) * 0.72;
      const [x, , z] = nose(1, 0, t);
      const s = chance(i, 2) * 1.7 - 0.85;
      const [px, pz] = [s * x * 0.9, Math.max(partition + 0.3, z)];
      const tall = 0.14 + chance(i, 3) * 0.2;
      for (let k = 0; k < 4; k++)
        drawLeaf(
          d,
          {
            x: px,
            y: SILL - 0.1,
            z: pz,
            angle: chance(i, k + 4) * 6.28,
            length: 0.16 + tall * 0.6,
            width: 0.05,
            rise: tall * 0.55,
            tip: tall * 0.7,
            cup: 0.1,
          },
          2,
          5,
          0.004,
          () => d.use('planter', [0.5 + chance(i) * 0.3, 0.95, 0.42], 0.1, 0.5),
          () => d.use('planter', [0.5, 0.9, 0.4], 0.1, 0.5),
        );
      if (i % 2) continue;
      d.use('ceramic', i % 4 ? [1, 0.78, 0.32] : [0.96, 0.52, 0.6], 0.05, 0.5);
      ball(d, px, SILL - 0.04 + tall, pz, 0.026, 6, 0.7);
    }
  d.use('timber', OAK, 0.12, 0.4);
  rod(
    d,
    Array.from({ length: 13 }, (_, i): Vec3 => {
      const s = (i / 12) * 2 - 1;
      return [s * 1.12, floor + 1, partition + 0.1 - (1 - s * s) * 0.03];
    }),
    0.026,
    d.by(8, 5, 4, 3),
  );
  d.use('brass', BRASS, 0.12, 0.4);
  for (const x of [-0.62, 0, 0.62])
    rod(
      d,
      [
        [x, SILL, partition + 0.09],
        [x, floor + 1, partition + 0.08],
      ],
      0.012,
      5,
    );
}

/** The narrow place where two sections meet, with plants beside the way. */
function joint(d: Draft, z: number): void {
  const inside = z > 0 ? -1 : 1;
  for (const side of [-1, 1]) {
    d.use('ceramic', WHITE, 0.08, 0.4);
    d.block(side * 0.96, floor, z + inside * 0.16, 0.21, floor + 0.46, 0.15);
    d.use('planter', [0.8, 1, 0.6], 0.3, 0.5);
    d.block(side * 0.96, floor + 0.46, z + inside * 0.16, 0.17, floor + 0.5, 0.12);
    if (d.lod > 1) continue;
    for (let i = 0; i < 9; i++) {
      const tall = 0.35 + chance(i, z > 0 ? 7 : 8) * 0.35;
      drawLeaf(
        d,
        {
          x: side * 0.96,
          y: floor + 0.48,
          z: z + inside * 0.16,
          angle: (i / 9) * 6.28 + side,
          length: 0.1 + chance(i, 9) * 0.12,
          width: 0.07,
          rise: tall * 0.6,
          tip: tall,
          cup: 0.1,
        },
        2,
        7,
        0.005,
        () => d.use('planter', [0.45, 0.9, 0.42], 0.1, 0.5),
        () => d.use('planter', [0.42, 0.8, 0.38], 0.1, 0.5),
      );
    }
  }
}

/** Everything of a section that is not glass. */
export function buildTrain(d: Draft, cab: boolean): void {
  base(d, cab);
  frame(d, cab);
  seatsOf(cab ? 0 : 1).forEach(({ x, z, way }, i) => seat(d, x, z, way, i));
  joint(d, -HALF);
  if (cab) bow(d);
  else joint(d, HALF);
}

export function buildTrainGlass(d: Draft, cab: boolean): void {
  d.use('glass', [1, 1, 1], 0, 0.5);
  const door = doorOf(cab ? 0 : 1);
  const steps = d.by(14, 8, 5, 3);
  for (const side of [-1, 1]) {
    for (const [z0, z1] of walls(cab)) skin(d, side, z0, z1, steps, hull);
    skin(d, side, door - GATE, door + GATE, steps, (v) => hull(lerp(HEAD, 1, v)));
    if (!cab) continue;
    d.grid(12, steps, false, (i, j, p) => {
      const t = side > 0 ? 1 - i / 12 : i / 12;
      const [x, y, z] = nose(side, j / steps, t);
      p[0] = x;
      p[1] = y;
      p[2] = z;
    });
  }
}

/** Outline of a leaf of a door, from the floor to the lintel. It slides outside of the glass. */
const leafAt = (v: number): [number, number] => {
  const y = lerp(floor + 0.03, CABIN.doorTop, v);
  if (y < SILL) return [lerp(1.24, 1.26, (y - floor) / (SILL - floor)) + 0.055, y];
  return [hull(((y - SILL) / (CABIN.doorTop - SILL)) * HEAD)[0] + 0.055, y];
};

/**
 * Glass of one leaf at the side of +x, from the middle of the door to the side of `way`. Turned
 * around, it fits on the other side of the train.
 */
export function buildTrainPane(d: Draft, way: 1 | -1): void {
  d.use('glass', [1, 1, 1], 0, 0.5);
  const [a, b] = [way * 0.012, way * (GATE + 0.02)];
  skin(d, 1, Math.min(a, b), Math.max(a, b), 12, leafAt);
}

/** Its slim frame and its handle. */
export function buildTrainDoor(d: Draft, way: 1 | -1): void {
  // A slim frame, or nobody would see where the leaf ends.
  d.use('ceramic', WHITE, 0.08, 0.4);
  const edge = (z: number): Vec3[] =>
    Array.from({ length: 13 }, (_, i): Vec3 => {
      const [x, y] = leafAt(i / 12);
      return [x, y, z * way];
    });
  for (const z of [0.022, GATE + 0.01]) rod(d, edge(z), 0.017, d.by(6, 4, 3, 3));
  for (const v of [0, 1]) {
    const [x, y] = leafAt(v);
    rod(
      d,
      [
        [x, y, 0.02 * way],
        [x, y, (GATE + 0.01) * way],
      ],
      0.017,
      d.by(6, 4, 3, 3),
    );
  }
  d.use('brass', BRASS, 0.12, 0.4);
  const [x, y] = leafAt(0.42);
  rod(
    d,
    [
      [x + 0.045, y - 0.22, 0.09 * way],
      [x + 0.045, y + 0.22, 0.09 * way],
    ],
    0.012,
    6,
  );
}
