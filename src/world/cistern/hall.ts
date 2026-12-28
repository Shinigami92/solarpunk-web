import { fbm2, Random } from '../random.ts';
import { ball, hoop, lathe, TAU } from '../street/shapes.ts';
import type { SurfaceMesh, Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import {
  BAY,
  BED,
  BUD,
  CAUSEWAY,
  COLUMN,
  CROWN,
  DEPTH,
  DOME,
  domeHeight,
  HALF,
  ISLE_TOP,
  ISLES,
  LIFT,
  PLAZA,
  SPRING,
  STEP_TOP,
  STEPS,
  STONE_FOOT,
  STONE_SPOTS,
  TOP,
  WALK,
} from './layout.ts';
import { drawing } from './masonry.ts';
import { STONES } from './stones.ts';

/** Everything in the hall that stands there only once. */

const PALE: Vec3 = [0.95, 0.96, 0.94];
const WARM: Vec3 = [1.02, 0.93, 0.82];
const BRICK: Vec3 = [0.9, 0.76, 0.7];
const GOLD: Vec3 = [1, 0.8, 0.42];

/** Walls with a picture. They lie in the middle bays of the wall across from the lift. */
export const PICTURES = [-2, -1, 0, 1, 2].map((k) => ({
  x: HALF - 0.1,
  y: 1.25,
  z: k * BAY,
  width: 5.1,
  height: 5.6,
}));

/** Flat strip of paving with raised kerbs along both long sides. */
function causeway(d: Draft, ax: number, az: number, bx: number, bz: number, half: number): void {
  const length = Math.hypot(bx - ax, bz - az);
  const cx = (bx - ax) / length;
  const cz = (bz - az) / length;
  const put = (along: number, side: number, y: number): Vec3 => [
    ax + cx * along - cz * side,
    y,
    az + cz * along + cx * side,
  ];
  d.use('paving', [0.8, 0.88, 0.9], 0.55);
  const inner = half - 0.34;
  d.quad(put(0, inner, 0), put(length, inner, 0), put(length, -inner, 0), put(0, -inner, 0));
  // A line of small gold and blue stones accompanies the way
  for (const side of [-1, 1]) {
    d.use('mosaic', side > 0 ? [0.5, 0.95, 1] : [0.5, 0.95, 1], 0.3, 0.3);
    const a = side * inner;
    const b = side * (inner + 0.12);
    const [low, high] = side > 0 ? [a, b] : [b, a];
    d.quad(
      put(0, high, 0.004),
      put(length, high, 0.004),
      put(length, low, 0.004),
      put(0, low, 0.004),
    );
    const count = Math.round(length / 1.15);
    for (let k = 0; k < count; k++) {
      const from = (k / count) * length + 0.006;
      const to = ((k + 1) / count) * length - 0.006;
      const tone = 0.86 + ((k * 13 + (side > 0 ? 5 : 0)) % 7) * 0.035;
      d.use('limestone', [tone, tone * 1.02, tone], 0.6, 0, 1);
      const [x0, z0] = [(from + to) / 2, side * (half - 0.11)];
      const middle = put(x0, z0, 0);
      const top = 0.035 + ((k * 5) % 3) * 0.006;
      d.block(middle[0], BED - 0.1, middle[2], (to - from) / 2, top, 0.115, Math.atan2(cz, cx));
    }
  }
}

function floor(d: Draft): void {
  const reach = PLAZA.r - 0.25;
  // The bed of the water
  d.use('cobble', [0.42, 0.55, 0.55], 0.9, 0, 0.8);
  const bed = 48;
  d.grid(bed, bed, false, (i, j, p) => {
    const x = (i / bed - 0.5) * 2 * WALK;
    const z = (0.5 - j / bed) * 2 * WALK;
    p[0] = x;
    p[1] = BED + 0.05 * fbm2(x * 0.3, z * 0.3, 5, 3);
    p[2] = z;
    p[3] = x;
    p[4] = z;
  });
  causeway(d, LIFT.x + 3.4, 0, -reach, 0, CAUSEWAY);
  causeway(d, reach, 0, WALK + 0.1, 0, CAUSEWAY);
  causeway(d, 0, reach, 0, WALK + 0.1, CAUSEWAY);
  causeway(d, 0, -WALK - 0.1, 0, -reach, CAUSEWAY);

  // The walk along the walls
  const w = (WALK + HALF) / 2;
  const h = (HALF - WALK) / 2;
  for (let side = 0; side < 4; side++) {
    const a = (side / 4) * TAU;
    const turn = (x: number, z: number, y: number): Vec3 => [
      x * Math.cos(a) - z * Math.sin(a),
      y,
      x * Math.sin(a) + z * Math.cos(a),
    ];
    d.use('paving', [0.7, 0.8, 0.82], 0.7);
    d.quad(
      turn(w - h, HALF, 0),
      turn(w + h, HALF, 0),
      turn(w + h, -HALF + 2 * h, 0),
      turn(w - h, -HALF + 2 * h, 0),
    );
    const count = 52;
    for (let k = 0; k < count; k++) {
      const from = -WALK + ((WALK * 2) / count) * k;
      const to = from + (WALK * 2) / count - 0.012;
      const middle = (from + to) / 2;
      const crosses = Math.abs(middle) < CAUSEWAY + 0.1 || (side === 2 && Math.abs(middle) < 4);
      const tone = 0.8 + ((k * 11 + side) % 7) * 0.035;
      d.use('limestone', [tone, tone * 1.03, tone * 1.02], 0.75, 0, 1);
      const [x, , z] = turn(WALK + 0.12, middle, 0);
      const top = crosses ? 0.004 : 0.04 + ((k * 5) % 3) * 0.007;
      d.block(x, BED - 0.1, z, 0.13, top, (to - from) / 2, a);
    }
  }

  // Round landing in front of the lift
  d.use('limestone', PALE, 0.6);
  lathe(
    d,
    LIFT.x,
    LIFT.z,
    [
      [4.2, BED - 0.1],
      [4.2, -0.03],
      [4.15, 0.03],
      [3.86, 0.03],
      [3.84, 0.006],
    ],
    64,
    { sharp: true },
  );
  d.use('paving', [0.86, 0.9, 0.88], 0.45);
  ringFloor(d, LIFT.x, LIFT.z, 2.35, 3.85, 0.007, 64);
  d.use('mosaic', [0.45, 0.95, 1], 0.2, 0.4);
  ringFloor(d, LIFT.x, LIFT.z, 2.05, 2.35, 0.009, 64);
  d.use('paving', [0.95, 0.9, 0.82], 0.4);
  ringFloor(d, LIFT.x, LIFT.z, LIFT.radius + 0.1, 2.05, 0.007, 64);
}

/** Flat ring. The uv runs around it. */
function ringFloor(
  d: Draft,
  x: number,
  z: number,
  r0: number,
  r1: number,
  y: number,
  sides: number,
): void {
  d.grid(sides, 1, true, (i, j, p) => {
    const a = ((i % sides) / sides) * TAU;
    const r = j ? r1 : r0;
    p[0] = x + Math.cos(a) * r;
    p[1] = y;
    p[2] = z + Math.sin(a) * r;
    p[3] = (i / sides) * TAU * ((r0 + r1) / 2);
    p[4] = r;
  });
}

function plaza(d: Draft): void {
  const { r, step, tread } = PLAZA;
  d.use('limestone', PALE, 0.5);
  lathe(
    d,
    0,
    0,
    [
      [r + 0.02, BED - 0.1],
      [r + 0.02, step - 0.03],
      [r - 0.02, step],
      [r - tread, step],
      [r - tread, TOP - 0.03],
      [r - tread - 0.04, TOP],
      [r - tread - 0.42, TOP],
    ],
    112,
    { sharp: true },
  );
  // Rings of paving, like the ones that a drop makes
  const rings: readonly (readonly [number, number, 'paving' | 'mosaic' | 'limestone', Vec3])[] = [
    [8.0, 8.17, 'mosaic', [0.4, 0.9, 1]],
    [6.75, 8.0, 'paving', [0.86, 0.92, 0.92]],
    [6.55, 6.75, 'mosaic', [1, 0.86, 0.5]],
    [4.5, 6.55, 'paving', [0.72, 0.82, 0.84]],
    [4.3, 4.5, 'mosaic', [1, 0.86, 0.5]],
    [2.9, 4.3, 'paving', [0.86, 0.92, 0.92]],
    [2.6, 2.9, 'mosaic', [0.4, 0.9, 1]],
    [BUD + 0.05, 2.6, 'limestone', WARM],
  ];
  for (const [r0, r1, name, tone] of rings) {
    d.use(name, tone, 0.35, 0.5);
    ringFloor(d, 0, 0, r0, r1, TOP + (name === 'mosaic' ? 0.003 : 0), 96);
  }
  // Bowl of the golden bud
  d.use('limestone', WARM, 0.3);
  lathe(
    d,
    0,
    0,
    [
      [BUD + 0.12, TOP],
      [BUD + 0.12, TOP + 0.07],
      [BUD - 0.12, TOP + 0.16],
      [BUD - 0.2, TOP + 0.34],
      [BUD - 0.02, TOP + 0.44],
      [BUD, TOP + 0.5],
      [BUD - 0.1, TOP + 0.54],
      [BUD - 0.2, TOP + 0.5],
      [BUD - 0.34, TOP + 0.36],
    ],
    64,
    { shape: (a, t) => 1 + 0.022 * Math.sin(a * 24) * Math.sin(Math.PI * t) },
  );
  d.use('mosaic', GOLD, 0.1, 0.2);
  ringFloor(d, 0, 0, 0, BUD - 0.3, TOP + 0.38, 48);

  // Every stone stands on a drum with as many rings as it can hold
  STONES.forEach((_, k) => {
    const { x, z } = STONE_SPOTS[k]!;
    d.use('limestone', [0.86, 0.9, 0.9], 0.3);
    lathe(
      d,
      x,
      z,
      [
        [STONE_FOOT, TOP],
        [STONE_FOOT, TOP + 0.08],
        [STONE_FOOT - 0.1, TOP + 0.12],
        [STONE_FOOT - 0.16, TOP + 0.2],
        [STONE_FOOT - 0.14, TOP + 0.36],
        [STONE_FOOT - 0.04, TOP + 0.42],
        [STONE_FOOT - 0.06, TOP + 0.48],
        [STONE_FOOT - 0.3, TOP + 0.5],
        [0.01, TOP + 0.5],
      ],
      40,
    );
    d.use('brass', GOLD, 0.2);
    for (const [r0, y] of [
      [STONE_FOOT - 0.04, TOP + 0.45],
      [STONE_FOOT + 0.01, TOP + 0.05],
    ] as const)
      d.tube(hoop(x, y, z, r0, 40), 0.022, 5);
  });
}

function steps(d: Draft): void {
  STEPS.forEach(({ x, z, r }, k) => {
    const tone = 0.8 + ((k * 7) % 5) * 0.05;
    d.use('rock', [tone, tone * 1.04, tone * 1.02], 0.75);
    lathe(
      d,
      x,
      z,
      [
        [r * 0.8, BED - 0.05],
        [r * 1.03, WATERLINE],
        [r * 1.04, STEP_TOP - 0.05],
        [r * 0.97, STEP_TOP],
        [r * 0.5, STEP_TOP + 0.012],
        [0.005, STEP_TOP + 0.015],
      ],
      18,
      { shape: (a) => 1 + 0.05 * Math.sin(a * 3 + k) + 0.035 * Math.sin(a * 5 + k * 2.1) },
    );
  });
  ISLES.forEach(({ x, z, r }, k) => {
    d.use('earth', [0.6, 0.62, 0.5], 0.95);
    lathe(
      d,
      x,
      z,
      [
        [r * 1.14, BED - 0.05],
        [r * 1.04, -0.14],
        [r * 0.94, 0.06],
        [r * 0.74, 0.21],
        [r * 0.42, 0.3],
        [0.005, ISLE_TOP],
      ],
      36,
      { shape: (a) => 1 + 0.05 * Math.sin(a * 4 + k * 2) + 0.03 * Math.sin(a * 7 + k) },
    );
    // Boulders hold the earth together
    const rng = new Random(910 + k);
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * TAU + rng.range(-0.12, 0.12);
      const size = rng.range(0.2, 0.42);
      const tone = rng.range(0.7, 1);
      d.use('rock', [tone, tone * 1.04, tone], 0.9);
      const far = r * rng.range(0.98, 1.12);
      const bump = rng.range(0, 9);
      lathe(
        d,
        x + Math.cos(a) * far,
        z + Math.sin(a) * far,
        [
          [size * 0.8, BED],
          [size * 1.05, -0.12],
          [size * 0.95, -0.12 + size * 0.45],
          [size * 0.55, -0.12 + size * 0.75],
          [0.01, -0.12 + size * 0.85],
        ],
        11,
        {
          shape: (q, t) => 1 + 0.16 * Math.sin(q * 2 + bump) + 0.1 * Math.sin(q * 5 + bump * 3 + t),
        },
      );
    }
  });
}
const WATERLINE = -0.2;

function walls(d: Draft): void {
  for (let side = 0; side < 4; side++) {
    const a = (side / 4) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // `out` is measured from the wall into the hall, `along` to the right of whoever looks at it
    const put = (along: number, y: number, out: number): Vec3 => {
      const x = HALF - out;
      return [x * c - along * s, y, x * s + along * c];
    };
    for (let k = -4; k <= 4; k++) {
      const middle = k * BAY;
      const picture = side === 0 && Math.abs(k) < 3;
      const half = BAY / 2;
      // Wall up to the vault
      const n = 14;
      const tone = 0.82 + ((k + side * 3 + 9) % 4) * 0.05;
      d.use('brick', [BRICK[0] * tone, BRICK[1] * tone, BRICK[2] * tone], 0.7, 0, 0.9);
      d.grid(n, 10, false, (i, j, p) => {
        const along = (i / n - 0.5) * BAY;
        const top = SPRING + Math.sqrt(Math.max(0, half * half - along * along)) + 0.05;
        const y = 1 + ((top - 1) * j) / 10;
        const [x, h, z] = put(middle + along, y, 0);
        p[0] = x;
        p[1] = h;
        p[2] = z;
        p[3] = middle + along;
        p[4] = y;
        p[5] = 1 - 0.4 * (Math.abs(along) / half) ** 5 - 0.35 * (j / 10) ** 6;
      });
      // Stone foot with a rounded shelf
      d.use('limestone', [0.8, 0.86, 0.85], 0.85, 0, 0.95);
      const foot: readonly (readonly [number, number])[] = [
        [0.26, 0],
        [0.26, 0.16],
        [0.16, 0.22],
        [0.16, 0.86],
        [0.24, 0.92],
        [0.24, 1],
        [0.18, 1.04],
        [0, 1.05],
      ];
      for (let f = 0; f + 1 < foot.length; f++)
        d.grid(1, 1, false, (i, j, p) => {
          const [out, y] = foot[f + j]!;
          const [x, h, z] = put(middle + (i - 0.5) * BAY, y, out);
          p[0] = x;
          p[1] = h;
          p[2] = z;
          p[3] = middle + (i - 0.5) * BAY;
          p[4] = y + out;
          p[5] = 0.7 + 0.3 * Math.min(1, y);
        });
      // Pillar between two bays
      if (k < 4) pillar(d, put, middle + half);
      if (picture) frame(d, put, middle);
      else niche(d, put, middle);
    }
  }
}

type Put = (along: number, y: number, out: number) => Vec3;

function pillar(d: Draft, put: Put, along: number): void {
  d.use('limestone', PALE, 0.5, 0, 0.95);
  const outline: readonly (readonly [number, number, number])[] = [
    [0.62, 0.42, 0],
    [0.62, 0.42, 0.4],
    [0.5, 0.3, 0.52],
    [0.46, 0.26, 0.62],
    [0.44, 0.25, COLUMN.shaft],
    [0.5, 0.31, COLUMN.shaft + 0.08],
    [0.44, 0.26, COLUMN.shaft + 0.18],
    [0.5, 0.32, COLUMN.capital - 0.2],
    [0.64, 0.44, COLUMN.capital],
    [0.64, 0.44, COLUMN.capital + 0.1],
    [0.52, 0.36, COLUMN.capital + 0.12],
    [0.6, 0.42, SPRING],
  ];
  const corner: readonly (readonly [number, number])[] = [
    [-1, 0],
    [-1, 1],
    [1, 1],
    [1, 0],
  ];
  for (let f = 0; f < 3; f++)
    for (let r = 0; r + 1 < outline.length; r++)
      d.grid(1, 1, false, (i, j, p) => {
        const [wide, deep, y] = outline[r + j]!;
        const [side, out] = corner[f + i]!;
        const [x, h, z] = put(along + side * wide, y, out * deep);
        p[0] = x;
        p[1] = h;
        p[2] = z;
        p[3] = f === 1 ? along + side * wide : out * deep;
        p[4] = y;
      });
}

/** Stone frame with a line of gold around a picture. */
function frame(d: Draft, put: Put, middle: number): void {
  const [w, low, high] = [2.72, 1.12, 6.98];
  const path = (grow: number, out: number): Vec3[] => {
    const points: Vec3[] = [put(middle - w - grow, low - grow, out)];
    points.push(put(middle - w - grow, 4.4, out));
    for (let i = 0; i <= 18; i++) {
      const a = Math.PI - (i / 18) * Math.PI;
      points.push(
        put(middle + Math.cos(a) * (w + grow), 4.4 + Math.sin(a) ** 0.9 * (high - 4.4 + grow), out),
      );
    }
    points.push(put(middle + w + grow, low - grow, out), put(middle - w - grow, low - grow, out));
    return points;
  };
  d.use('limestone', WARM, 0.35, 0, 1);
  d.tube(path(0.1, 0.06), 0.13, 7);
  d.use('brass', GOLD, 0.15);
  d.tube(path(-0.05, 0.12), 0.03, 5);
}

/** Round-headed recess that holds a lamp or a small garden. */
function niche(d: Draft, put: Put, middle: number): void {
  const n = 12;
  const w = 0.85;
  const [low, spring] = [2.1, 3.4];
  // Edge of the opening, from the lower left over the arch
  const edge = (i: number, grow: number): readonly [number, number] => {
    if (i === 0) return [-w - grow, low - (grow > 0 ? 0 : 0)];
    if (i === n) return [w + grow, low];
    const a = Math.PI - ((i - 1) / (n - 2)) * Math.PI;
    return [Math.cos(a) * (w + grow), spring + Math.sin(a) * (w + grow)];
  };
  d.use('limestone', WARM, 0.45, 0, 1);
  d.grid(n, 2, false, (i, j, p) => {
    const [along, y] = edge(i, j === 2 ? 0.24 : j === 1 ? 0.2 : 0);
    const [x, h, z] = put(middle + along, y, j === 2 ? 0 : 0.12);
    p[0] = x;
    p[1] = h;
    p[2] = z;
    p[3] = i * 0.4;
    p[4] = j * 0.24;
  });
  // The recess is painted by its darkness, because the wall behind it is solid.
  d.use('mosaic', [0.24, 0.6, 0.72], 0.4, 0.7, 0.55);
  d.grid(n, 1, false, (i, j, p) => {
    const [along, y] = edge(n - i, 0);
    const [x, h, z] = put(middle + along * j, j ? y : (low + spring) / 2 + 0.3, 0.012);
    p[0] = x;
    p[1] = h;
    p[2] = z;
    p[3] = along * j;
    p[4] = j ? y : (low + spring) / 2 + 0.3;
    p[5] = 0.4 + 0.3 * (1 - j);
  });
  d.use('limestone', PALE, 0.5);
  const sill: readonly (readonly [number, number])[] = [
    [0, low - 0.24],
    [0.18, low - 0.16],
    [0.34, low - 0.1],
    [0.36, low],
    [0, low],
  ];
  for (let f = 0; f + 1 < sill.length; f++)
    d.grid(1, 1, false, (i, j, p) => {
      const [out, y] = sill[f + j]!;
      const [x, h, z] = put(middle + (i - 0.5) * 2 * (w + 0.3), y, out);
      p[0] = x;
      p[1] = h;
      p[2] = z;
      p[3] = i * 2;
      p[4] = out + y;
    });
}

/** Stars between the ribs and rings of the dome. */
function domeStones(d: Draft): void {
  const { eye, half } = DOME;
  d.use('limestone', WARM, 0.3, 0, 1);
  for (const [r, thick] of [
    [eye + 0.1, 0.24],
    [6.4, 0.12],
    [half - 0.16, 0.17],
  ] as const)
    d.tube(hoop(0, domeHeight(r) - thick * 0.3, 0, r, 72), thick, 7);
  d.use('brass', GOLD, 0.15);
  for (const r of [eye + 0.36, 6.62, half - 0.4])
    d.tube(hoop(0, domeHeight(r) - 0.05, 0, r, 72), 0.035, 5);
  d.use('limestone', PALE, 0.3, 0, 1);
  for (let k = 0; k < 16; k++) {
    const a = ((k + 0.5) / 16) * TAU;
    d.tube(
      Array.from({ length: 13 }, (_, i): Vec3 => {
        const r = eye + 0.2 + (half - 0.35 - eye) * (i / 12);
        return [Math.cos(a) * r, domeHeight(r) - 0.02, Math.sin(a) * r];
      }),
      (t) => 0.09 + 0.05 * t,
      6,
    );
    const r = 6.4;
    ball(d, Math.cos(a) * r, domeHeight(r) - 0.12, Math.sin(a) * r, 0.17, 8);
  }
  // The eye opens into a lantern that reaches up to the light
  d.use('limestone', [0.8, 0.86, 0.84], 0.6, 0, 0.9);
  const top = domeHeight(eye);
  d.grid(40, 4, true, (i, j, p) => {
    const a = ((i % 40) / 40) * TAU;
    p[0] = Math.cos(a) * eye;
    p[1] = top - 0.1 + j * 1.5;
    p[2] = Math.sin(a) * eye;
    p[3] = a * eye;
    p[4] = p[1]!;
  });
}

/** Tube between the city and the vault, seen only from the inside of the lift. */
function shaft(d: Draft): void {
  const r = SHAFT;
  const from = CROWN - 0.16;
  const layers: readonly (readonly [number, Parameters<Draft['use']>[0], Vec3, number])[] = [
    [from, 'limestone', [0.86, 0.9, 0.9], 0.6],
    [from + 6.5, 'brick', [0.8, 0.7, 0.66], 0.6],
    [from + 13, 'rock', [0.62, 0.72, 0.74], 0.8],
    [from + 23, 'earth', [0.8, 0.7, 0.56], 0.9],
    [from + 30, 'limestone', [0.95, 0.92, 0.86], 0.5],
    [DEPTH + 2.6, 'limestone', PALE, 0.4],
  ];
  for (let k = 0; k + 1 < layers.length; k++) {
    const [y0, name, tone, wear] = layers[k]!;
    const y1 = layers[k + 1]![0];
    const rough = name === 'rock' || name === 'earth' ? 0.14 : 0.01;
    const rows = Math.ceil((y1 - y0) / 0.7);
    d.use(name, tone, wear);
    d.grid(40, rows, true, (i, j, p) => {
      const a = ((i % 40) / 40) * TAU;
      const y = y0 + ((y1 - y0) * j) / rows;
      const dent =
        j === 0 || j === rows ? 0 : fbm2((i % 40) * 0.55, y * 1.1 + 40, 77, 2) * rough * 1.6;
      p[0] = LIFT.x + Math.cos(a) * (r + dent);
      p[1] = y;
      p[2] = LIFT.z + Math.sin(a) * (r + dent);
      p[3] = a * r;
      p[4] = y;
    });
    d.use('limestone', WARM, 0.35);
    d.tube(hoop(LIFT.x, y1, LIFT.z, r - 0.02, 40), 0.11, 6);
  }
  // Collar where the shaft opens into the hall
  d.use('limestone', WARM, 0.35);
  d.tube(hoop(LIFT.x, from - 0.02, LIFT.z, r + 0.08, 48), 0.2, 8);
  d.use('brass', GOLD, 0.15);
  d.tube(hoop(LIFT.x, from - 0.16, LIFT.z, r + 0.02, 48), 0.035, 5);
}
export const SHAFT = 1.62;
/** Heights of the rings of light in the shaft. */
export const SHAFT_LIGHTS = Array.from({ length: 9 }, (_, k) => CROWN + 1.7 + k * 3.9);

export const buildHall = (): SurfaceMesh =>
  drawing((d) => {
    floor(d);
    plaza(d);
    steps(d);
    walls(d);
    domeStones(d);
    shaft(d);
  });

/**
 * Surfaces that are laid with small stones after a drawing: the dome, the walls below it and the
 * pictures. The uv is the place in the drawing. The seed is 0 for the dome and 1 to 5 for a picture.
 */
export const buildPictures = (): SurfaceMesh =>
  drawing((d) => {
    const { half, eye } = DOME;
    d.use('mosaic', [1, 1, 1], 0, 0);
    d.grid(120, 26, true, (i, j, p) => {
      const a = ((i % 120) / 120) * TAU;
      const edge = half / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const r = edge + (eye - 0.02 - edge) * (j / 26);
      p[0] = Math.cos(a) * r;
      p[1] = domeHeight(r);
      p[2] = Math.sin(a) * r;
      p[3] = p[0]!;
      p[4] = p[2]!;
      p[5] = 0.75 + 0.25 * Math.min(1, j / 6);
    });
    // Walls between the arches and the dome
    for (let side = 0; side < 4; side++) {
      const a = (side / 4) * TAU;
      const n = 72;
      d.grid(n, 8, false, (i, j, p) => {
        const along = (i / n - 0.5) * 2 * half;
        const from = Math.abs(((along + half) % BAY) - BAY / 2);
        const low = SPRING + Math.sqrt(Math.max(0, (BAY / 2) ** 2 - from * from));
        const high = domeHeight(Math.hypot(half, along)) + 0.02;
        const y = low + (Math.max(high, low) - low) * (j / 8);
        const x = half - 0.02;
        p[0] = x * Math.cos(a) - along * Math.sin(a);
        p[1] = y;
        p[2] = x * Math.sin(a) + along * Math.cos(a);
        // Each height takes the ring of the drawing that the dome has there, so the seam is hidden.
        const high01 = Math.min(1, Math.max(0, (y - SPRING) / DOME.high));
        const ring = DOME.reach * Math.sqrt(1 - high01 * high01);
        const angle = Math.atan2(p[2]!, p[0]!);
        p[3] = Math.cos(angle) * ring;
        p[4] = Math.sin(angle) * ring;
        p[5] = 0.7 + 0.3 * (j / 8);
      });
    }
    PICTURES.forEach(({ x, y, z, width, height }, k) => {
      d.use('mosaic', [1, 1, 1], 0, k + 1);
      const n = 24;
      d.grid(n, 12, false, (i, j, p) => {
        const s = (i / n - 0.5) * 2;
        const arch = 3.05 + Math.sqrt(Math.max(0, 1 - s * s)) ** 0.9 * (height - 3.05);
        const up = arch * (j / 12);
        p[0] = x;
        p[1] = y + up;
        p[2] = z + (s * width) / 2;
        p[3] = (i / n) * width;
        p[4] = up;
      });
    });
  });

/** Lamps on chains between the columns along the ways. They wake with the hall. */
export const LAMPS: readonly { x: number; y: number; z: number }[] = [
  ...[-3, -2, 2, 3].flatMap((k) => [
    { x: k * BAY, y: 4.9, z: 0 },
    { x: 0, y: 4.9, z: k * BAY },
  ]),
  ...[-1, 1].flatMap((sx) =>
    [-1, 1].flatMap((sz) => [
      { x: sx * BAY * 2, y: 5.4, z: sz * BAY },
      { x: sx * BAY, y: 5.4, z: sz * BAY * 2 },
      { x: sx * BAY * 3, y: 5.4, z: sz * BAY * 3 },
      { x: sx * BAY * 4, y: 5.4, z: sz * BAY * 2 },
      { x: sx * BAY * 2, y: 5.4, z: sz * BAY * 4 },
    ]),
  ),
];

/** Brass lamp with its chain. The origin is the middle of the glass. */
export const buildLamp = (): SurfaceMesh =>
  drawing((d) => {
    d.use('brass', GOLD, 0.2);
    for (let k = 0; k < 14; k++) {
      const y = 0.62 + k * 0.33;
      const flat = k % 2 === 0;
      d.tube(
        Array.from({ length: 9 }, (_, i): Vec3 => {
          const a = (i / 8) * TAU;
          const side = Math.sin(a) * 0.045;
          return [flat ? side : 0, y + Math.cos(a) * 0.185, flat ? 0 : side];
        }),
        0.012,
        4,
      );
    }
    lathe(
      d,
      0,
      0,
      [
        [0.16, 0.26],
        [0.2, 0.3],
        [0.12, 0.36],
        [0.05, 0.42],
        [0.03, 0.48],
        [0.002, 0.5],
      ],
      18,
    );
    d.tube(hoop(0, 0, 0, 0.31, 28), 0.018, 5);
    lathe(
      d,
      0,
      0,
      [
        [0.002, -0.4],
        [0.03, -0.36],
        [0.02, -0.32],
        [0.1, -0.27],
        [0.15, -0.23],
      ],
      18,
    );
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      d.tube(
        Array.from({ length: 9 }, (_, i): Vec3 => {
          const t = i / 8;
          const r = 0.13 + 0.18 * Math.sin(Math.PI * t);
          return [Math.cos(a) * r, -0.25 + 0.53 * t, Math.sin(a) * r];
        }),
        0.012,
        4,
      );
    }
  });
