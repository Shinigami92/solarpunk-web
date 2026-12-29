import { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import { bookRow, bookStack, pot } from '../street/goods.ts';
import { grow } from '../street/green.ts';
import { boards, brass, shell, soil, warmLine, wood } from '../street/kinds.ts';
import {
  arc,
  bar,
  curve,
  disc,
  lathe,
  pillow,
  sweep,
  TAU,
  type Path,
  type Profile,
} from '../street/shapes.ts';
import { slats } from '../street/small.ts';
import { PLINTH } from './design.ts';
import type { Draft } from './draft.ts';
import { vine } from './foliage.ts';

/**
 * The hall in the foot of the Solar Lily. Everybody can walk in. In its middle stands a model of the
 * whole city, and a shelf keeps one jar for every seed. The parts that change belong to
 * `src/rendering/hall/`. All heights are measured from the ground in front of the lily.
 */

/** Middle of the glass, and how high the room is. */
export const GLASS = 7.08;
export const CEILING = 7.75;
export const FLOOR_LEVEL = PLINTH + 0.012;
/** The three roots of the lily stand at these angles, and the doors are between them. */
const TWIST = (2 / 264) * 1.35 * TAU;
export const ROOTS = [0, 1, 2].map((k) => (k / 3) * TAU + TWIST);
export const DOORS = ROOTS.map((a) => a + TAU / 6);
/** Half the angle of a door, and its height in the middle and at the sides. */
export const DOOR = { half: 0.205, high: 3.35, side: 2.35 };
/** The table of the model: outer edge, the model itself, and their heights. */
export const TABLE = { r: 3.2, model: 3, rim: 0.98, top: 0.9 };
/** Mira, who looks after the model, stands here. */
export const KEEPER = {
  x: Math.cos(DOORS[0]! + 0.62) * 3.95,
  z: Math.sin(DOORS[0]! + 0.62) * 3.95,
};
/** The plate that sinks to the roots below the hall lies in front of the third root. */
export const LIFT_PLATE = {
  angle: ROOTS[2]!,
  r: 4.28,
  radius: 0.74,
  x: Math.cos(ROOTS[2]!) * 4.28,
  z: Math.sin(ROOTS[2]!) * 4.28,
} as const;
/** Bays of glass between two doors. */
const BAYS = 6;
const SPLIT = 4.7;

/** The shelf of the seeds stands in front of the first root. */
const SHELF = { from: 6.36, to: 6.72, half: 0.7, levels: [0.42, 0.79, 1.16, 1.53, 1.9] };

/** Difference between two angles, from -PI to PI. */
const between = (a: number, b: number): number => {
  const d = (((a - b) % TAU) + TAU) % TAU;
  return d > Math.PI ? d - TAU : d;
};

/** Height of the opening at an angle, or 0 where the glass reaches the floor. */
export function doorAt(angle: number): number {
  for (const door of DOORS) {
    const t = Math.abs(between(angle, door)) / DOOR.half;
    if (t < 1) return DOOR.side + (DOOR.high - DOOR.side) * Math.sqrt(1 - t ** 2.4);
  }
  return 0;
}

/** Angles of all columns, door posts included. */
export const COLUMNS = DOORS.flatMap((door) => {
  const wide = TAU / 3 - 2 * DOOR.half;
  return Array.from({ length: BAYS + 1 }, (_, i) => door + DOOR.half + (wide * i) / BAYS);
});

/** Places for jars on the shelf, from left to right and from bottom to top. */
export function jarPlaces(count: number): { x: number; y: number; z: number; angle: number }[] {
  const rows = SHELF.levels.length - 1;
  const perRow = Math.ceil(count / rows);
  const r = (SHELF.from + SHELF.to) / 2 - 0.02;
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow);
    const t = ((i % perRow) + 0.5) / perRow;
    const angle = ROOTS[0]! + (0.5 - t) * 2 * (SHELF.half - 0.03);
    return {
      x: Math.cos(angle) * r,
      y: SHELF.levels[row]! + 0.016,
      z: Math.sin(angle) * r,
      angle,
    };
  });
}

/** Cross-sections in this file give the distance to the middle, so their path is a unit circle. */
const around = (from: number, to: number): Path => arc(0, 0, 1, from, to);
const wall = (
  d: Draft,
  path: Path,
  steps: number,
  profile: Profile,
  options?: { sharp?: boolean; caps?: boolean },
): void =>
  sweep(
    d,
    path,
    steps,
    profile.map(([r, y]) => [r - 1, y] as const),
    options,
  );

const at = (a: number, r: number, y: number): Vec3 => [Math.cos(a) * r, y, Math.sin(a) * r];

export function buildHall(d: Draft): void {
  const rng = new Random(70717);
  floor(d);
  columns(d);
  ceiling(d, rng);
  table(d);
  seedShelf(d, rng);
  reading(d, rng);
  green(d, rng);
}

/** Flat ring that faces up, with the texture along the circle. */
function ring(d: Draft, inner: number, outer: number, y: number, up = true, sides = 96): void {
  d.grid(sides, 1, true, (i, j, p) => {
    const a = ((up ? -i : i) / sides) * TAU;
    const r = j ? inner : outer;
    p[0] = Math.cos(a) * r;
    p[1] = y;
    p[2] = Math.sin(a) * r;
    // Boards point to the middle, and stay equally wide on both sides of the ring.
    p[3] = (i / sides) * TAU * Math.round((inner + outer) / 2);
    p[4] = r;
  });
}

/** The same, with a round hole for the plate of the lift. */
function pierced(d: Draft, inner: number, outer: number, y: number, sides = 96): void {
  const { angle, r: middle, radius } = LIFT_PLATE;
  const hole = radius + 0.012;
  // The edge of a circle needs small steps at its ends.
  const rows = [inner, outer];
  for (let k = 0; k <= 24; k++) rows.push(middle - hole * Math.cos((k / 24) * Math.PI));
  const steps = rows.filter((r) => r >= inner && r <= outer).toSorted((a, b) => b - a);
  const half = steps.map((r) =>
    Math.acos(Math.min(1, (r * r + middle * middle - hole * hole) / (2 * r * middle))),
  );
  d.grid(sides, steps.length - 1, false, (i, j, p) => {
    const a = angle + TAU - half[j]! - (i / sides) * (TAU - 2 * half[j]!);
    const r = steps[j]!;
    p[0] = Math.cos(a) * r;
    p[1] = y;
    p[2] = Math.sin(a) * r;
    p[3] = -(a - angle) * Math.round((inner + outer) / 2);
    p[4] = r;
  });
}

function floor(d: Draft): void {
  const y = FLOOR_LEVEL;
  d.use('timber', [1.05, 0.88, 0.7], 0.12, 0.35, 0.62);
  pierced(d, 4.25, 6.62, y);
  d.use('mosaic', [0.8, 1.05, 1.05], 0.05, 0.3, 0.62);
  pierced(d, 3.52, 4.2, y);
  d.use('mosaic', [1, 0.95, 0.85], 0.05, 0.7, 0.66);
  ring(d, 6.68, 7.3, y);
  d.use('brass', [1, 0.86, 0.62], 0.1, 0.4, 0.7);
  for (const [a, b] of [
    [3.47, 3.52],
    [6.62, 6.68],
  ] as const)
    ring(d, a, b, y + 0.002);
  pierced(d, 4.2, 4.25, y + 0.002);
  d.use('ceramic', [1, 0.98, 0.94], 0.1, 0.4, 0.55);
  ring(d, 1.4, 3.47, y);
}

function columns(d: Draft): void {
  const path = (a: number, y: number): Vec3 => {
    // They lean out a little below the ceiling, like stems below a flower.
    const t = Math.max(0, (y - SPLIT) / (CEILING - SPLIT));
    return at(a, GLASS - t * t * 0.35, y);
  };
  const smooth = (points: Vec3[], steps: number): Vec3[] => curve(points, steps);
  COLUMNS.forEach((a, i) => {
    const place = i % (BAYS + 1);
    const post = place === 0 || place === BAYS;
    d.use('ceramic', [1, 1, 0.98], 0.08, 0.4, 0.8);
    d.tube(
      [at(a, GLASS, -0.05), at(a, GLASS, 1.6), at(a, GLASS, 3.2), path(a, SPLIT)],
      (t) => (post ? 0.105 : 0.075) * (1.2 - 0.42 * Math.sin((Math.PI / 2) * t)),
    );
    // Each stem splits into two branches that meet those of its neighbours.
    const wide = (TAU / 3 - 2 * DOOR.half) / BAYS;
    for (const side of [-1, 1]) {
      const reach = post && side === (place === 0 ? -1 : 1) ? DOOR.half : wide / 2;
      const points = [0, 0.18, 0.42, 0.7, 1].map((t): Vec3 => {
        const y = SPLIT - 0.02 + (CEILING - SPLIT) * t;
        return path(a + side * reach * (1 - Math.cos((t * Math.PI) / 2)), y);
      });
      d.tube(smooth(points, 10), (t) => 0.06 - 0.022 * t, 5);
    }
    d.use('brass', [1, 0.86, 0.62], 0.1, 0.4, 0.8);
    const [x, , z] = at(a, GLASS, 0);
    lathe(
      d,
      x,
      z,
      [
        [0.17, FLOOR_LEVEL],
        [0.165, FLOOR_LEVEL + 0.05],
        [0.1, FLOOR_LEVEL + 0.09],
        [0.095, FLOOR_LEVEL + 0.16],
      ],
      12,
      { plain: true },
    );
  });
  for (const door of DOORS) {
    // The arch of a door, and a line of light on its inner side
    const arch = (r: number, by: number): Vec3[] =>
      Array.from({ length: 25 }, (_, i) => {
        const t = -1 + i / 12;
        const h =
          DOOR.side + (DOOR.high - DOOR.side) * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.4));
        return at(door + t * (DOOR.half - by * 0.14), r, h - by);
      });
    d.use('brass', [1, 0.86, 0.62], 0.1, 0.4, 0.8);
    d.tube(arch(GLASS, 0), 0.055, 6);
    warmLine(d);
    d.tube(arch(GLASS - 0.02, 0.07), 0.014, 4);
    d.use('ceramic', [1, 0.98, 0.94], 0.2, 0.4, 0.8);
    // Threshold
    wall(d, around(door - DOOR.half, door + DOOR.half), 6, [
      [7.3, PLINTH],
      [7.28, FLOOR_LEVEL + 0.002],
      [6.86, FLOOR_LEVEL + 0.002],
    ]);
  }
  // Sill and transom follow the glass between the doors.
  for (const door of DOORS) {
    const way = around(door + DOOR.half, door + TAU / 3 - DOOR.half);
    d.use('ceramic', [1, 0.98, 0.94], 0.15, 0.4, 0.8);
    wall(d, way, 30, pillow(6.95, 7.21, FLOOR_LEVEL, 0.36, 0.03), { caps: true });
    d.use('brass', [1, 0.86, 0.62], 0.1, 0.4, 0.8);
    wall(d, way, 30, bar(7.05, 7.11, 2.92, 2.97), { caps: false });
    wall(d, way, 30, [
      [7.05, 2.92],
      [7.11, 2.92],
    ]);
  }
}

function ceiling(d: Draft, rng: Random): void {
  const y = CEILING;
  // Boards in rings, darker towards the wall, so that the ribs stand out
  d.use('timber', [1.02, 0.84, 0.66], 0.1, 0.5, 0.5);
  ring(d, 2.6, 7.3, y, false);
  d.use('ceramic', [1, 0.98, 0.94], 0.1, 0.4, 0.6);
  ring(d, 0, 2.6, y - 0.05, false, 48);
  // Ribs from the branches of the columns to the middle
  const wide = (TAU / 3 - 2 * DOOR.half) / BAYS;
  const ends = DOORS.flatMap((door) =>
    Array.from({ length: BAYS + 1 }, (_, i) =>
      i === 0 ? door : door + DOOR.half + wide * (i - 0.5),
    ),
  );
  for (const a of ends) {
    d.use('beam', [1, 0.82, 0.62], 0.1, (a * 0.31) % 1, 0.62);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const steps = 12;
    for (const side of [-1, 1])
      d.grid(steps, 1, false, (i, j, p) => {
        const t = side > 0 ? i / steps : 1 - i / steps;
        const r = 2.4 + 4.4 * t;
        const deep = 0.1 + 0.2 * Math.sin(Math.PI * t) + 0.12 * t;
        const off = side * 0.045;
        p[0] = c * r - s * off;
        p[1] = j ? y - 0.01 : y - deep;
        p[2] = s * r + c * off;
        p[3] = r;
        p[4] = p[1]!;
      });
    d.grid(steps, 1, false, (i, j, p) => {
      const t = i / steps;
      const r = 2.4 + 4.4 * t;
      const deep = 0.1 + 0.2 * Math.sin(Math.PI * t) + 0.12 * t;
      const off = (j ? -1 : 1) * 0.045;
      p[0] = c * r - s * off;
      p[1] = y - deep;
      p[2] = s * r + c * off;
      p[3] = r;
      p[4] = off;
    });
  }
  // A ring that carries the lamp and the hanging plants
  const circle = (r: number, h: number): Vec3[] =>
    Array.from({ length: 73 }, (_, i) => at((i / 72) * TAU, r, h));
  shell(d);
  d.tube(circle(2.55, y - 0.16), 0.11, 8);
  warmLine(d);
  d.tube(circle(2.68, y - 0.26), 0.022, 4);
  d.use('ceramic', [1, 1, 0.98], 0.08, 0.4, 0.7);
  d.tube(circle(6.75, y - 0.06), 0.1, 6);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + 0.2;
    vine(d, rng, ...at(a, 2.7, y - 0.12), Math.cos(a), Math.sin(a), 1.05, rng.range(0.8, 1.7));
  }
}

function table(d: Draft): void {
  // A calyx carries the plate of the model.
  const y = FLOOR_LEVEL;
  d.use('ceramic', [1, 1, 0.98], 0.08, 0.4, 0.75);
  lathe(
    d,
    0,
    0,
    [
      [1.5, y],
      [1.46, y + 0.06],
      [1.2, y + 0.16],
      [1.12, y + 0.34],
      [1.35, y + 0.5],
      [2.1, y + 0.64],
      [2.9, y + 0.72],
      [3.02, y + 0.735],
    ],
    72,
    { plain: true },
  );
  const petals = 12;
  for (let k = 0; k < petals; k++) {
    const a = (k / petals) * TAU;
    const points = [0.02, 0.12, 0.3, 0.48, 0.62, 0.705].map((h, i): Vec3 => {
      const r = [1.52, 1.26, 1.17, 1.4, 2.12, 2.94][i]!;
      return at(a, r, y + h);
    });
    d.use('brass', [1, 0.86, 0.62], 0.1, 0.4, 0.75);
    d.tube(curve(points, 14), (t) => 0.024 - 0.012 * t, 5);
  }
  warmLine(d);
  d.tube(
    Array.from({ length: 73 }, (_, i) => at((i / 72) * TAU, 3.005, y + 0.745)),
    0.016,
    5,
  );
  // Rim of oiled wood for leaning on, with a thin inlay
  const rim: Profile = [
    [3.03, TABLE.rim - 0.09],
    [3.17, TABLE.rim - 0.085],
    [3.22, TABLE.rim - 0.05],
    [3.21, TABLE.rim - 0.012],
    [3.17, TABLE.rim],
    [3.08, TABLE.rim],
    [3.04, TABLE.rim - 0.01],
    [3.02, TABLE.rim - 0.03],
    [3.015, TABLE.top - 0.12],
  ];
  wood(d, 0.3);
  const steps = 96;
  d.grid(steps, rim.length - 1, true, (i, j, p) => {
    const a = (-i / steps) * TAU;
    const [r, h] = rim[j]!;
    p[0] = Math.cos(a) * r;
    p[1] = h;
    p[2] = Math.sin(a) * r;
    p[3] = (i / steps) * TAU * 3.1;
    p[4] = j * 0.05;
  });
  brass(d, 0.4);
  ring(d, 3.105, 3.125, TABLE.rim + 0.0015);
}

/** A curved shelf with one place for every seed of the city. */
function seedShelf(d: Draft, rng: Random): void {
  const { from, to, half, levels } = SHELF;
  const way = around(ROOTS[0]! - half, ROOTS[0]! + half);
  const steps = 30;
  d.use('beam', [0.9, 0.7, 0.5], 0.1, 0.3, 0.7);
  wall(d, way, steps, bar(from + 0.05, to, FLOOR_LEVEL, 0.1));
  for (const [i, y] of levels.entries()) {
    d.use('beam', [0.98, 0.78, 0.58], 0.1, 0.2 + i * 0.13, 0.7);
    const deep = i === levels.length - 1 ? 0.03 : 0;
    wall(d, way, steps, pillow(from - deep, to + deep, y - 0.028, y, 0.006));
    // Light below each board shines on the jars.
    if (i === 0) continue;
    warmLine(d);
    wall(d, way, steps, bar(from + 0.03, from + 0.045, y - 0.036, y - 0.029), { caps: false });
    wall(
      d,
      way,
      steps,
      [
        [from + 0.03, y - 0.036],
        [from + 0.045, y - 0.036],
      ],
      { caps: false },
    );
  }
  // Drawers below, with round handles
  d.use('beam', [0.3, 0.22, 0.16], 0.1, 0.3, 0.5);
  wall(
    d,
    way,
    steps,
    [
      [from + 0.035, 0.4],
      [from + 0.035, 0.1],
    ],
    { caps: false },
  );
  for (let k = 0; k < 12; k++) {
    const a0 = ROOTS[0]! - half + 0.01 + (k / 12) * (half * 2 - 0.02);
    const a1 = a0 + (half * 2 - 0.02) / 12 - 0.012;
    d.use('timber', [1.02, 0.84, 0.64], 0.1, (k * 0.37) % 1, 0.7);
    wall(
      d,
      around(a0, a1),
      3,
      [
        [from + 0.34, 0.39],
        [from + 0.02, 0.39],
        [from + 0.012, 0.38],
        [from + 0.012, 0.115],
        [from + 0.02, 0.105],
      ],
      { caps: false },
    );
    brass(d, 0.4);
    const [x, , z] = at((a0 + a1) / 2, from, 0);
    d.tube(
      [
        [x + 0.02 * (x / from), 0.25, z + 0.02 * (z / from)],
        [x - 0.02 * (x / from), 0.25, z - 0.02 * (z / from)],
      ],
      0.018,
      8,
    );
  }
  d.use('beam', [0.9, 0.7, 0.5], 0.1, 0.6, 0.6);
  wall(
    d,
    way,
    steps,
    [
      [to, 0.1],
      [to, levels.at(-1)!],
    ],
    { caps: false },
  );
  wall(
    d,
    way,
    steps,
    [
      [to - 0.012, levels.at(-1)!],
      [to - 0.012, 0.4],
    ],
    { caps: false },
  );
  for (let k = 0; k <= 4; k++) {
    const a = ROOTS[0]! - half + (k / 4) * half * 2;
    const [cx, , cz] = at(a, (from + to) / 2, 0);
    d.use('beam', [0.92, 0.72, 0.52], 0.1, 0.45, 0.7);
    d.block(cx, 0.1, cz, (to - from) / 2 + 0.004, levels.at(-1)! - 0.02, 0.014, a);
  }
  // On top: pots, books and a globe
  const top = levels.at(-1)!;
  for (const [t, kind] of [
    [-0.86, 'fern'],
    [-0.3, 'lavender'],
    [0.2, 'fern'],
    [0.82, 'fern'],
  ] as const) {
    const [x, , z] = at(ROOTS[0]! + t * half, 6.54, 0);
    pot(
      d,
      x,
      top,
      z,
      0.13,
      0.2,
      rng.pick([
        [0.22, 0.6, 0.62],
        [0.86, 0.5, 0.36],
        [0.93, 0.78, 0.46],
      ] as const),
    );
    grow(d, rng, kind, x, top + 0.16, z, 0.42);
  }
  for (const t of [-0.58, 0.5]) {
    const [x, , z] = at(ROOTS[0]! + t * half, 6.54, 0);
    bookStack(d, rng, x, top, z, 5);
  }
}

/** Low shelves with books, and a bench with cushions in front of them. */
function reading(d: Draft, rng: Random): void {
  const middle = ROOTS[1]!;
  const half = 0.7;
  const way = around(middle - half, middle + half);
  const levels = [0.12, 0.46, 0.8];
  for (const [i, y] of levels.entries()) {
    d.use('beam', [0.98, 0.78, 0.58], 0.1, 0.1 + i * 0.21, 0.7);
    wall(d, way, 30, pillow(6.44, 6.76, y - 0.03, y, 0.006));
  }
  wall(
    d,
    way,
    30,
    [
      [6.745, 0.8],
      [6.745, 0.12],
    ],
    { caps: false },
  );
  wall(
    d,
    way,
    30,
    [
      [6.75, 0.1],
      [6.75, 0.8],
    ],
    { caps: false },
  );
  const parts = 7;
  for (let k = 0; k <= parts; k++) {
    const a = middle - half + (k / parts) * half * 2;
    const [x, , z] = at(a, 6.6, 0);
    d.use('beam', [0.92, 0.72, 0.52], 0.1, 0.45, 0.7);
    d.block(x, FLOOR_LEVEL, z, 0.155, 0.78, 0.014, a);
    if (k === parts) continue;
    const b = a + half / parts;
    for (const y of [0.12, 0.46]) {
      if (rng.chance(0.12)) continue;
      const wide = (half * 2 * 6.6) / parts / 2 - 0.05;
      const row = turned(d, b, 6.56);
      bookRow(row, rng, 0, y, -wide, wide * rng.range(0.4, 1), 0.27);
    }
    if (k % 2 === 1) continue;
    const [px, , pz] = at(b, 6.6, 0);
    pot(
      d,
      px,
      0.8,
      pz,
      0.12,
      0.19,
      rng.pick([
        [0.36, 0.5, 0.72],
        [0.93, 0.78, 0.46],
      ] as const),
    );
    grow(d, rng, rng.pick(['fern', 'daisy'] as const), px, 0.95, pz, 0.42);
  }
  bench(d, rng, middle, 0.56);
}

/** Beds with real plants below the glass, and a second bench. */
function green(d: Draft, rng: Random): void {
  const middle = ROOTS[2]!;
  const half = 0.72;
  const way = around(middle - half, middle + half);
  d.use('ceramic', [1, 0.98, 0.94], 0.12, 0.4, 0.75);
  wall(d, way, 30, pillow(5.98, 6.78, FLOOR_LEVEL, 0.5, 0.04));
  soil(d, 0.4);
  wall(
    d,
    way,
    30,
    [
      [6.7, 0.505],
      [6.06, 0.505],
    ],
    { caps: false },
  );
  brass(d, 0.4);
  wall(
    d,
    way,
    30,
    [
      [5.985, 0.36],
      [5.972, 0.37],
      [5.985, 0.38],
    ],
    { caps: false },
  );
  for (const [t, kind, scale] of [
    [-0.8, 'fern', 1],
    [-0.62, 'hydrangea', 0.85],
    [-0.36, 'fern', 1.1],
    [-0.12, 'lavender', 0.9],
    [0.1, 'fern', 1.15],
    [0.34, 'hydrangea', 0.95],
    [0.6, 'lavender', 0.9],
    [0.82, 'fern', 1.05],
  ] as const) {
    const [x, , z] = at(middle + t * half, 6.36 + rng.range(-0.08, 0.08), 0);
    grow(d, rng, kind, x, 0.5, z, scale);
  }
  bench(d, rng, middle, 0.5, 5.4);
}

/** Curved bench that looks to the model. */
function bench(d: Draft, rng: Random, middle: number, half: number, r = 5.75): void {
  // The front of a seat is on the outer side of its path, so this one runs the other way round.
  const way = (t: number): readonly [number, number] => {
    const a = middle - half + 2 * half * t;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  slats(d, way, 22, -0.24, 0.22, 0.47, 0.3);
  for (let k = 0; k <= 4; k++) {
    const a = middle - half * 0.94 + (k / 4) * half * 1.88;
    const [x, , z] = at(a, r, 0);
    d.use('ceramic', [1, 1, 0.98], 0.08, 0.4, 0.75);
    d.block(x, FLOOR_LEVEL, z, 0.19, 0.42, 0.035, a);
  }
  const cloth: readonly Vec3[] = [
    [0.85, 0.42, 0.3],
    [0.25, 0.55, 0.56],
    [0.92, 0.7, 0.34],
  ];
  for (let k = 0; k < 3; k++) {
    const a = middle + (k - 1) * half * 0.62 + rng.range(-0.05, 0.05);
    const [x, , z] = at(a, r + 0.02, 0);
    d.use('fabric', cloth[k]!, 0.1, rng.next(), 0.8);
    lathe(
      d,
      x,
      z,
      [
        [0.2, 0.47],
        [0.23, 0.5],
        [0.225, 0.545],
        [0.15, 0.57],
        [0.001, 0.575],
      ],
      18,
      { plain: true },
    );
  }
  boards(d, 0.4);
  const [x, , z] = at(middle + half + 0.07, r, 0);
  disc(d, x, 0.52, z, 0.2, 20);
  lathe(
    d,
    x,
    z,
    [
      [0.2, 0.49],
      [0.2, 0.52],
    ],
    20,
  );
  brass(d, 0.4);
  d.tube(
    [
      [x, FLOOR_LEVEL, z],
      [x, 0.49, z],
    ],
    0.02,
    8,
  );
  bookStack(d, rng, x, 0.52, z, 3);
}

/** A draft whose x axis points away from the middle of the hall, at a distance from it. */
function turned(d: Draft, angle: number, r: number): Draft {
  return d.at(Math.cos(angle) * r, 0, Math.sin(angle) * r, angle + Math.PI);
}
