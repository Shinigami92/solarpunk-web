import { CANOE_PLACES } from '../../world/life/traffic.ts';
import { Random } from '../../world/random.ts';
import type { Tint } from './tram-kit.ts';
import type { P3, WeaveMesh } from './weave.ts';
import { bend, STUFF, Workshop } from './workshop.ts';

/** Vertices of a paddle know their way from the lower hand, plus this. */
export const PADDLE = 10;
/** Loads of a boat. Each copy shows one of them, and its vertices carry the negative number. */
export const FREIGHTS = 3;

const TAU = Math.PI * 2;
const BRASS: Tint = [0.72, 0.5, 0.24];
const STEEL: Tint = [0.62, 0.63, 0.62];
const TIMBER: Tint = [1, 1, 1];
const DARK: Tint = [0.62, 0.58, 0.55];
const CREAM: Tint = [0.78, 0.74, 0.64];
const HEMP: Tint = [0.62, 0.45, 0.24];
const LEAF: Tint = [0.13, 0.27, 0.05];
const TEAL: Tint = [0.3, 1, 0.78];
const WARM: Tint = [1, 0.66, 0.33];
const FLOWERS: readonly Tint[] = [
  [0.95, 0.36, 0.3],
  [0.95, 0.72, 0.2],
  [0.8, 0.45, 0.75],
  [0.93, 0.9, 0.82],
];
/** Cells of a solar roof are larger than those of a bicycle. */
const CELL = 0.13;

/** Lines of a boat that is pointed at both ends and looks to +z. */
interface Lines {
  length: number;
  /** Half of the greatest width. */
  beam: number;
  /** A high number makes the ends blunt. */
  blunt: number;
  edge: (z: number) => number;
  floor: number;
  planks: number;
}

const CANOE: Lines = {
  length: 5.8,
  beam: 0.46,
  blunt: 2.4,
  edge: (z) => 0.25 + 0.3 * Math.abs(z / 2.9) ** 3,
  floor: 0.085,
  planks: 5,
};
const FERRY: Lines = {
  length: 8.8,
  beam: 1.18,
  blunt: 3.4,
  edge: (z) => 0.5 + 0.34 * Math.abs(z / 4.3) ** 3,
  floor: 0.07,
  planks: 7,
};

const wideAt = ({ beam, length, blunt }: Lines, z: number): number =>
  Math.max(0.028, beam * Math.max(0, 1 - Math.abs(z / (length / 2)) ** blunt) ** 0.7);

/** A point of the hull. `s` goes from 0 at the keel to 1 at the edge, `inset` moves it inwards. */
function skin(lines: Lines, z: number, s: number, side: number, inset: number): P3 {
  const a = (s * Math.PI) / 2;
  const top = lines.edge(z);
  const y = top - (top + 0.22 - inset) * Math.max(0, Math.cos(a)) ** 0.6;
  const x = Math.sin(a) * Math.max(0.008, wideAt(lines, z) - inset);
  // The bow leans forward a little.
  return [side * x, y, z + Math.sign(z) * (y / top) * 0.12];
}

const station = ({ length }: Lines, t: number): number => {
  // Closer together at both ends, where the hull bends most
  const k = t * 2 - 1;
  return (Math.sign(k) * (1 - (1 - Math.abs(k)) ** 1.35) * length) / 2;
};

/** Planks outside, a smooth skin with ribs inside, boards on the floor and a rail around. */
function buildHull(w: Workshop, lines: Lines, fine: boolean): void {
  const rows = fine ? 34 : 14;
  const planks = fine ? lines.planks : 2;
  const column = (s: number, side: number, inset: number): P3[] =>
    Array.from({ length: rows + 1 }, (_, i) =>
      skin(lines, station(lines, i / rows), s, side, inset),
    );
  for (const side of [-1, 1]) {
    const out: P3 = [side, -0.35, 0];
    for (let k = 0; k < planks; k++) {
      // From the edge down to the keel. The lowest ones are always below the water.
      const [upper, lower] = [1 - k / (planks + 0.6), 1 - (k + 1) / (planks + 0.6)];
      const lip = fine ? -0.013 : 0;
      const number = k * (lines.planks / planks);
      // The upper planks are painted, with a bright one below the rail.
      w.use(STUFF.hull, [k === 0 ? 1 : k < planks * 0.45 ? 1 : fine ? 0 : 0.4, k === 0 ? 1 : 0, 1]);
      const strip = [
        column(upper, side, 0),
        column((upper + lower) / 2, side, lip / 2),
        column(lower, side, lip),
      ];
      w.net(strip, out, {
        uv: (p, i) => [p[2], number + 1 - (i / 2) * (lines.planks / planks) * 0.999],
      });
      if (fine && k + 1 < planks) {
        // Lower edge of a plank, which throws a fine shadow on the next one
        w.use(STUFF.hull, [0, 0, 1], 0.6);
        w.net([column(lower, side, lip), column(lower, side, 0)], [0, -1, 0], {
          uv: (p) => [p[2], number + 0.5],
        });
      }
    }
    w.use(STUFF.hull, [0, 0, 1], 0.78);
    const inside = fine ? [1, 0.85, 0.7, 0.5, 0.25] : [1, 0.6, 0.25];
    w.net(
      inside.map((s) => column(s, side, 0.045)),
      [-side, 0.6, 0],
      { uv: (p, i) => [p[2], (1 - inside[i]!) * lines.planks * 1.0] },
    );
    // Rail of wood with a line of light below it
    const rail = column(1, side, 0.018).map(([x, y, z]): P3 => [x, y + 0.012, z]);
    w.use(STUFF.wood, TIMBER).tube(rail, fine ? 0.036 : 0.034, fine ? 8 : 4);
    w.use(STUFF.glow, TEAL).tube(
      column(0.965, side, -0.014).slice(3, -3),
      fine ? 0.0075 : 0.011,
      fine ? 5 : 3,
    );
  }
  if (fine) {
    // Ribs
    const { length } = lines;
    const step = lines.beam > 1 ? 0.58 : 0.42;
    for (let z = -length * 0.42; z <= length * 0.42; z += step)
      for (const side of [-1, 1])
        w.use(STUFF.wood, DARK, 0.85).tube(
          [0.98, 0.86, 0.74, 0.6, 0.46].map((s) => skin(lines, z, s, side, 0.052)),
          0.016,
          5,
        );
  }
  // Boards of the floor
  const deck = Array.from({ length: (fine ? 24 : 10) + 1 }, (_, i): P3[] => {
    const z = station(lines, 0.025 + (i / (fine ? 24 : 10)) * 0.95);
    const half = wideAt(lines, z) * 0.93;
    return [-1, 0, 1].map((k): P3 => [k * half, lines.floor, z]);
  });
  w.use(STUFF.deck, TIMBER, lines.beam > 1 ? 0.68 : 0.9).net(deck, [0, 1, 0], {
    uv: (p) => [p[0], p[2]],
  });
}

/** Stem of bent wood at an end of the boat, that rolls up like a young fern. */
function buildStem(w: Workshop, lines: Lines, way: number, high: number, fine: boolean): P3 {
  const end = lines.length / 2;
  const top = lines.edge(end);
  const curl = high * 0.36;
  const centre: P3 = [0, top + high - curl, way * (end + 0.12 + high * 0.34)];
  const points: P3[] = [
    [0, -0.2, way * (end - 0.12)],
    [0, top * 0.4, way * (end + 0.06)],
    [0, top + 0.02, way * (end + 0.14)],
  ];
  const turns = fine ? 16 : 6;
  for (let i = 0; i <= turns; i++) {
    const t = i / turns;
    // Up in front, back over the top and into the middle
    const a = -0.2 + t * Math.PI * (fine ? 3 : 1.6);
    const r = curl * (1 - t * 0.82);
    points.push([0, centre[1] + Math.sin(a) * r, centre[2] + way * Math.cos(a) * r]);
  }
  const line = fine ? bend(points, 44) : points;
  w.use(STUFF.wood, TIMBER).tube(line, (t) => 0.043 * (1 - t * 0.62), fine ? 9 : 4, true);
  if (fine) {
    w.use(STUFF.metal, BRASS);
    for (const at of [12, 15]) w.tube([line[at]!, line[at + 1]!], 0.046 - at * 0.0006, 10);
  }
  return line.at(-1)!;
}

/** Lantern with a shade of paper between two caps of wood. */
function lantern(w: Workshop, [x, y, z]: P3, size: number, fine: boolean): void {
  if (!fine) {
    w.use(STUFF.lantern, WARM).blob([x, y, z], [size, size * 1.15, size], 2, 1);
    return;
  }
  w.use(STUFF.lantern, WARM);
  const rows = 9;
  const around = 20;
  w.net(
    Array.from({ length: rows + 1 }, (_, i) => {
      const t = i / rows;
      const r = size * (0.42 + 0.58 * Math.sin(Math.PI * t) ** 0.7);
      return Array.from({ length: around + 1 }, (__, j): P3 => {
        const a = ((j % around) / around) * TAU;
        return [x + Math.cos(a) * r, y + (t * 2 - 1) * size * 1.05, z + Math.sin(a) * r];
      });
    }),
    (p) => [p[0] - x, (p[1] - y) * 0.4, p[2] - z],
    { closed: true, uv: (_, i, j) => [(i / rows) * 7, j / around] },
  );
  w.use(STUFF.wood, DARK);
  for (const side of [-1, 1])
    w.turned(
      [x, y + side * size * 1.07, z],
      'y',
      [
        [0, -0.008],
        [size * 0.46, -0.008],
        [size * 0.46, 0.008],
        [0, 0.008],
      ],
      16,
    );
  w.use(STUFF.metal, BRASS).blob([x, y - size * 1.22, z], [0.01, 0.02, 0.01], 2, 1);
}

/** Vine that hangs down, with leaves on both sides and a few blossoms. */
function vine(w: Workshop, [x, y, z]: P3, long: number, rng: Random, fine: boolean): void {
  const drift: P3 = [rng.range(-0.04, 0.04), 0, rng.range(-0.06, 0.06)];
  const at = (t: number): P3 => [
    x + drift[0] * t + Math.sin(t * 5 + x) * 0.012,
    y - long * t,
    z + drift[2] * t,
  ];
  const count = Math.max(2, Math.round(long / (fine ? 0.055 : 0.14)));
  if (fine) w.use(STUFF.leaf, [0.12, 0.2, 0.05]).tube([0, 0.33, 0.66, 1].map(at), 0.0035, 4);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const a = i * 2.4 + z;
    const l = (fine ? 0.085 : 0.16) * rng.range(0.7, 1.15) * (1.1 - t * 0.5);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const k = rng.range(0.75, 1.35);
    w.use(STUFF.leaf, [LEAF[0] * k, LEAF[1] * k, LEAF[2] * k]);
    w.leaf(at(t), [c * l, 0.01, s * l], [-s * l * 0.62, 0, c * l * 0.62], l * 0.7, 2);
  }
  if (rng.chance(0.6))
    for (let i = 0; i < (fine ? 3 : 1); i++) {
      const p = at(rng.range(0.05, 0.6));
      const [dx, dz] = [rng.range(-0.05, 0.05), rng.range(-0.05, 0.05)];
      const tint = FLOWERS[Math.floor(Math.abs(z * 1.7 + x)) % FLOWERS.length]!;
      if (fine)
        w.blossom([p[0] + dx, p[1], p[2] + dz], 0.032, 5, tint, [0.9, 0.6, 0.1], dx * 9, a4(i));
      else w.use(STUFF.leaf, tint).blob([p[0] + dx, p[1], p[2] + dz], [0.035, 0.03, 0.035], 1, 1);
    }
}
const a4 = (i: number): number => i * 1.9;

/** Rolled rope that lies on the floor. */
function coil(w: Workshop, [x, y, z]: P3, radius: number): void {
  const points: P3[] = [];
  for (let i = 0; i <= 90; i++) {
    const t = i / 90;
    const a = t * TAU * 5;
    const r = radius * (1 - 0.13 * ((t * 5) % 2.5));
    points.push([x + Math.cos(a) * r, y + 0.014 + t * 0.055, z + Math.sin(a) * r]);
  }
  w.use(STUFF.rope, HEMP).tube(points, 0.0135, 6, true);
}

/** Rope in arcs along the hull, and cushions that keep it off the quay. */
function buildFenders(w: Workshop, lines: Lines, places: readonly number[], fine: boolean): void {
  for (const side of [-1, 1]) {
    for (const z of places) {
      const [x, y] = skin(lines, z, 1, side, 0);
      const r = lines.beam > 1 ? 0.066 : 0.04;
      const long = r * 3.3;
      const at: P3 = [x + side * (r + 0.004), y - 0.07 - long / 2, z];
      if (!fine) {
        w.use(STUFF.rope, HEMP).blob(at, [r, long / 2, r], 1, 1);
        continue;
      }
      w.use(STUFF.rope, [0.7, 0.62, 0.47]).tube(
        Array.from({ length: 9 }, (_, i): P3 => [at[0], at[1] + (i / 8 - 0.5) * long, z]),
        (t) => r * Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, t))) ** 0.3,
        12,
        true,
      );
      w.use(STUFF.rope, HEMP).tube(
        bend(
          [
            [at[0], at[1] + long / 2, z],
            [x + side * 0.03, y + 0.03, z],
            [x - side * 0.03, y + 0.05, z],
            [x - side * 0.05, y - 0.02, z],
          ],
          8,
        ),
        0.0075,
        5,
      );
    }
    if (!fine) continue;
    for (let i = 0; i + 1 < places.length; i++) {
      const [z0, z1] = [places[i]!, places[i + 1]!];
      const arc = Array.from({ length: 13 }, (_, k): P3 => {
        const t = k / 12;
        const z = z0 + (z1 - z0) * t;
        const [x, y] = skin(lines, z, 1, side, -0.022);
        return [x, y - 0.045 - 0.075 * Math.sin(Math.PI * t), z];
      });
      w.use(STUFF.rope, HEMP).tube(arc, 0.011, 6);
      w.use(STUFF.metal, BRASS).blob([arc[0]![0], arc[0]![1], z0], [0.02, 0.02, 0.02], 2, 1);
    }
  }
}

/** Crate, basket or sack with things that grow. */
function freight(
  w: Workshop,
  kind: number,
  [x, y, z]: P3,
  size: number,
  rng: Random,
  fine: boolean,
): void {
  if (kind === 1) {
    // Basket with vegetables
    const steps = fine ? 28 : 8;
    const ring = (r: number, h: number): P3[] =>
      Array.from({ length: steps + 1 }, (_, i): P3 => {
        const a = ((i % steps) / steps) * TAU;
        return [x + Math.cos(a) * r * size, y + h * size, z + Math.sin(a) * r * size];
      });
    const uv = (p: P3, _: number, j: number): [number, number] => [
      (j / steps) * TAU * size * 0.8,
      p[1] - y,
    ];
    w.use(STUFF.wicker, TIMBER).net(
      [ring(0.72, 0), ring(0.95, 0.4), ring(1, 0.85)],
      (p) => [p[0] - x, 0, p[2] - z],
      { closed: true, uv },
    );
    if (fine) {
      w.use(STUFF.wicker, [0.8, 0.8, 0.8], 0.5).net(
        [ring(0.9, 0.4), ring(0.96, 0.85)],
        (p) => [x - p[0], 0, z - p[2]],
        { closed: true, uv },
      );
      w.use(STUFF.rope, [0.62, 0.38, 0.17]).tube(ring(0.98, 0.85), size * 0.055, 7);
    }
    // What lies below the vegetables
    w.use(STUFF.wicker, [0.5, 0.5, 0.5], 0.4).net(
      [ring(fine ? 0.9 : 1, fine ? 0.4 : 0.85), ring(0.01, fine ? 0.42 : 0.8)],
      [0, 1, 0],
      { closed: true, uv: (p) => [p[0], p[2]] },
    );
    for (let i = 0; i < (fine ? 9 : 4); i++) {
      const a = i * 2.4;
      const r = size * 0.66 * Math.sqrt((i + 0.4) / (fine ? 9 : 4));
      const at: P3 = [
        x + Math.cos(a) * r,
        y + size * (0.72 + rng.range(0, 0.14)),
        z + Math.sin(a) * r,
      ];
      const tint = (
        [
          [0.72, 0.3, 0.04],
          [0.55, 0.06, 0.03],
          [0.25, 0.4, 0.1],
          [0.32, 0.06, 0.2],
        ] as const
      )[i % 4]!;
      w.use(STUFF.plain, tint).blob(at, [size * 0.25, size * 0.21, size * 0.25], fine ? 4 : 1, 1);
      if (fine) w.tuft([at[0], at[1] + size * 0.16, at[2]], size * 0.24, 4, rng, LEAF, 2);
    }
    return;
  }
  if (kind === 2) {
    // Pots with flowers for a balcony
    for (const [dx, dz, k] of [
      [-0.45, -0.2, 0.9],
      [0.4, -0.35, 0.75],
      [0.1, 0.5, 1],
    ] as const) {
      const at: P3 = [x + dx * size, y, z + dz * size];
      const r = size * 0.42 * k;
      w.use(STUFF.plain, k > 0.95 ? [0.16, 0.36, 0.34] : [0.55, 0.23, 0.12]).turned(
        at,
        'y',
        [
          [r * 0.68, 0],
          [r * 0.95, r * 1.3],
          [r * 1.06, r * 1.3],
          [r * 1.06, r * 1.55],
          [r * 0.85, r * 1.55],
          [0, r * 1.45],
        ],
        fine ? 20 : 6,
      );
      const top: P3 = [at[0], y + r * 1.4, at[2]];
      if (fine) {
        w.tuft(top, r * 1.9, 13, rng, LEAF, 3);
        for (let i = 0; i < 5; i++) {
          const a = i * 1.35 + k * 9;
          const head: P3 = [
            top[0] + Math.cos(a) * r * 0.8,
            top[1] + r * rng.range(1, 1.8),
            top[2] + Math.sin(a) * r * 0.8,
          ];
          w.blossom(
            head,
            r * 0.3,
            6,
            FLOWERS[(i + Math.round(k * 7)) % 4]!,
            [0.9, 0.6, 0.1],
            Math.sin(a) * 0.5,
            a,
          );
          w.use(STUFF.leaf, LEAF).tube([top, head], 0.003, 4);
        }
      } else
        w.use(STUFF.leaf, LEAF).blob(
          [top[0], top[1] + r * 0.8, top[2]],
          [r * 1.3, r, r * 1.3],
          1,
          1,
        );
    }
    return;
  }
  // A crate with books and a rolled blanket on top of it
  const [hx, hy, hz] = [size * 0.85, size * 0.42, size * 0.62];
  if (fine) {
    for (let i = 0; i < 3; i++) {
      w.use(STUFF.wood, TIMBER);
      const h = y + hy * (0.36 + i * 0.66);
      for (const side of [-1, 1]) {
        w.box([x + side * hx, h, z], [0.009, hy * 0.27, hz]);
        w.box([x, h, z + side * hz], [hx, hy * 0.27, 0.009]);
      }
    }
    w.use(STUFF.wood, DARK, 0.6).box([x, y + 0.01, z], [hx, 0.008, hz]);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        w.box([x + sx * (hx - 0.02), y + hy, z + sz * (hz - 0.02)], [0.016, hy, 0.016]);
    for (let i = 0; i < 9; i++) {
      const tint = (
        [
          [0.55, 0.16, 0.08],
          [0.1, 0.28, 0.27],
          [0.62, 0.42, 0.12],
          [0.14, 0.16, 0.32],
        ] as const
      )[i % 4]!;
      const thick = rng.range(0.6, 1) * hx * 0.08;
      w.use(STUFF.plain, tint).box(
        [x - hx * 0.78 + i * hx * 0.19, y + hy * rng.range(0.95, 1.1), z],
        [thick, hy * 0.92, hz * 0.7],
      );
    }
  } else w.use(STUFF.wood, TIMBER).box([x, y + hy, z], [hx, hy, hz]);
  w.use(STUFF.cloth, [0.7, 0.32, 0.17]).tube(
    [
      [x - hx * 0.9, y + hy * 2.35, z],
      [x, y + hy * 2.3, z + 0.01],
      [x + hx * 0.9, y + hy * 2.35, z],
    ],
    size * 0.24,
    fine ? 14 : 5,
    true,
  );
  if (fine)
    for (const side of [-1, 1])
      w.use(STUFF.cloth, [0.8, 0.7, 0.5]).blob(
        [x + side * hx * 0.9, y + hy * 2.35, z],
        [0.012, size * 0.225, size * 0.225],
        3,
        0.9,
      );
}

export function buildCanoe(fine: boolean): WeaveMesh {
  const w = new Workshop(fine ? 0.62 : 1);
  const rng = new Random(52);
  const { edge, floor } = CANOE;
  buildHull(w, CANOE, fine);
  for (const way of [1, -1]) {
    // Decks with solar cells at both ends, and a frame of wood around them
    const rows = fine ? 9 : 4;
    const deck = Array.from({ length: rows + 1 }, (_, i): P3[] => {
      const z = way * (1.75 + (i / rows) * 1.1);
      const half = wideAt(CANOE, z) - 0.03;
      return [-1, -0.5, 0, 0.5, 1].map((k): P3 => [
        k * half,
        edge(z) + 0.045 * (1 - k * k) + 0.014,
        z + way * 0.1,
      ]);
    });
    w.use(STUFF.cells).net(deck, [0, 1, 0], { uv: (p) => [p[0] * CELL * 1.9, p[2] * CELL * 1.9] });
    if (fine) {
      w.use(STUFF.wood, TIMBER).tube(bend(deck[0]!, 10), 0.021, 8);
      w.use(STUFF.metal, BRASS).tube(
        deck.map((row) => [row[2]![0], row[2]![1] + 0.004, row[2]![2]] as P3),
        0.006,
        5,
      );
      // Handle to carry the canoe
      const z = way * 2.92;
      w.use(STUFF.rope, HEMP).tube(
        bend(
          [
            [-0.05, edge(z) + 0.05, z],
            [0, edge(z) + 0.13, z + way * 0.05],
            [0.05, edge(z) + 0.05, z],
          ],
          8,
        ),
        0.012,
        7,
      );
    }
  }
  const tip = buildStem(w, CANOE, 1, 0.42, fine);
  buildStem(w, CANOE, -1, 0.22, fine);
  // The lantern hangs from the rolled end of the bow.
  if (fine) w.use(STUFF.metal, BRASS).bar(tip, [tip[0], tip[1] - 0.09, tip[2]], 0.0025, 4);
  lantern(w, [tip[0], tip[1] - 0.2, tip[2]], 0.082, fine);
  buildFenders(w, CANOE, [-1.55, -0.5, 0.55, 1.6], fine);
  for (const { z } of CANOE_PLACES) {
    // Seat of woven willow in a frame of wood, with a cushion
    const at = z - 0.06;
    const half = 0.38;
    w.use(STUFF.wicker, TIMBER).box([0, 0.196, at], [half, 0.012, 0.13]);
    if (!fine) continue;
    w.use(STUFF.wood, TIMBER);
    for (const side of [-1, 1])
      w.tube(
        [
          [-half - 0.05, 0.2, at + side * 0.135],
          [0, 0.192, at + side * 0.135],
          [half + 0.05, 0.2, at + side * 0.135],
        ],
        0.017,
        7,
      );
    w.use(STUFF.cloth, z < 0 ? [0.72, 0.36, 0.16] : [0.16, 0.36, 0.36]).blob(
      [0, 0.216, at],
      [0.19, 0.022, 0.125],
      4,
      0.5,
    );
  }
  if (fine) {
    // Bars between both sides
    for (const z of [-0.78, 1.32]) {
      const half = wideAt(CANOE, z) - 0.02;
      w.use(STUFF.wood, DARK).tube(
        [
          [-half, edge(z), z],
          [0, edge(z) - 0.02, z],
          [half, edge(z), z],
        ],
        (t) => 0.014 + 0.01 * Math.abs(t * 2 - 1) ** 3,
        8,
      );
    }
    coil(w, [0.02, floor, 1.55], 0.12);
    // Another paddle lies on the floor.
    w.use(STUFF.wood, TIMBER).tube(
      [
        [0.24, floor + 0.03, -1.1],
        [0.26, floor + 0.03, 0.05],
      ],
      0.014,
      7,
    );
    w.leaf([0.26, floor + 0.035, 0.03], [0.01, 0, 0.42], [0.15, 0, 0], 0);
  }
  for (let kind = 1; kind <= FREIGHTS; kind++) {
    w.slide = -kind;
    freight(w, kind, [0, floor + 0.005, -0.44], kind === 3 ? 0.2 : 0.21, rng, fine);
    w.slide = 0;
  }
  // Paddles: a round shaft, a blade like a leaf and rings of colour
  for (const place of CANOE_PLACES) {
    const hand: P3 = [-0.335, 0.32 + place.y, place.z + 0.34];
    const way: P3 = [-0.8, -0.6, 0];
    const point = (d: number): P3 => [hand[0] + way[0] * d, hand[1] + way[1] * d, hand[2]];
    const part = (d: number, build: () => void): void => {
      w.slide = PADDLE + d;
      build();
    };
    w.use(STUFF.wood, TIMBER);
    const steps = fine ? 6 : 2;
    for (let i = 0; i < steps; i++) {
      const [d0, d1] = [-0.52 + (1.05 * i) / steps, -0.52 + (1.05 * (i + 1)) / steps];
      part((d0 + d1) / 2, () => w.tube([point(d0), point(d1)], 0.0145, fine ? 9 : 4));
    }
    part(-0.52, () => w.blob(point(-0.53), [0.028, 0.02, 0.045], fine ? 3 : 1, 0.8));
    const blade = fine ? 9 : 3;
    part(0.74, () => {
      for (const side of [-1, 1]) {
        const net = Array.from({ length: blade + 1 }, (_, i): P3[] => {
          const t = i / blade;
          const r = 0.013 + 0.078 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.87)) ** 0.7;
          const c = point(0.5 + t * 0.48);
          return [-1, 0, 1].map((k): P3 => {
            const thick = side * (0.011 * (1 - k * k) + 0.002);
            return [c[0] + 0.6 * thick, c[1] - 0.8 * thick, c[2] + k * r];
          });
        });
        w.net(net, [0.6 * side, -0.8 * side, 0], { uv: (p) => [p[2], p[0]] });
      }
    });
    if (fine)
      for (const d of [0.42, 0.46])
        part(d, () =>
          w
            .use(STUFF.paint, [d > 0.44 ? 1 : 0, 1, 1])
            .tube([point(d), point(d + 0.025)], 0.0178, 10, true),
        );
    w.slide = 0;
  }
  return w.build();
}

export function buildFerry(fine: boolean): WeaveMesh {
  const w = new Workshop(fine ? 0.62 : 1);
  const rng = new Random(77);
  const { floor } = FERRY;
  buildHull(w, FERRY, fine);
  const tip = buildStem(w, FERRY, 1, 0.95, fine);
  buildStem(w, FERRY, -1, 0.5, fine);
  if (fine) w.use(STUFF.metal, BRASS).bar(tip, [tip[0], tip[1] - 0.14, tip[2]], 0.004, 5);
  lantern(w, [tip[0], tip[1] - 0.32, tip[2]], 0.13, fine);
  buildFenders(w, FERRY, [-3, -1.8, -0.6, 0.6, 1.8, 3], fine);

  // Roof like a long leaf: solar cells above, striped cloth below
  const roof =
    (lift: number) =>
    (t: number, s: number): P3 => {
      const z = (t - 0.5) * 7.6;
      const half = 1.38 * Math.max(0.02, 1 - Math.abs((t - 0.5) * 2) ** 3.2) ** 0.55;
      const across = s * 2 - 1;
      return [
        across * half,
        2.42 + lift - 0.3 * across * across + 0.16 * ((t - 0.5) * 2) ** 2,
        z + 0.1,
      ];
    };
  /** Closer together at both ends, where the leaf is round. */
  const even = (t: number): number => 0.5 - 0.496 * Math.cos(t * Math.PI);
  const rows = fine ? 28 : 10;
  const columns = fine ? 10 : 4;
  const sheet = (lift: number): P3[][] =>
    Array.from({ length: rows + 1 }, (_, i) =>
      Array.from({ length: columns + 1 }, (__, j) => roof(lift)(even(i / rows), j / columns)),
    );
  w.use(STUFF.cells).net(sheet(0.035), [0, 1, 0], { uv: (p) => [p[0] * CELL, p[2] * CELL] });
  w.use(STUFF.cloth, [0.8, 0.68, 0.46], 0.6).net(sheet(0), [0, -1, 0], {
    uv: (p) => [p[2] * 0.09, p[0] * 0.09],
  });
  for (const t of [0, 1]) {
    // The leaf is cut off at bow and stern.
    const cut = fine ? [0, 0.15, 0.32, 0.5, 0.68, 0.85, 1] : [0, 0.5, 1];
    w.use(STUFF.wood, TIMBER).tube(
      cut.map((s) => roof(0.018)(even(t), s)),
      0.034,
      fine ? 8 : 4,
    );
  }
  for (const side of [0, 1]) {
    const rim = Array.from({ length: rows + 1 }, (_, i) => roof(0.018)(even(i / rows), side));
    w.use(STUFF.wood, TIMBER).tube(rim, 0.034, fine ? 8 : 4);
    const out = side ? 1 : -1;
    // A hem of cloth in waves, with a string of small lamps along it
    const waves = 21;
    const steps = fine ? waves * 4 : waves;
    const hem = Array.from({ length: steps + 1 }, (_, i): [P3, P3] => {
      const t = 0.03 + (i / steps) * 0.94;
      const [x, y, z] = roof(0)(t, side);
      const drop = 0.07 + 0.085 * Math.abs(Math.sin((i / steps) * waves * Math.PI));
      return [
        [x, y - 0.01, z],
        [x + out * 0.02, y - drop, z],
      ];
    });
    for (const face of [1, -1])
      w.use(STUFF.cloth, [0.74, 0.34, 0.17], face === out ? 1 : 0.7).net(
        [hem.map(([a]) => a), hem.map(([, b]) => b)],
        [face, 0, 0],
        {
          uv: (p, i) => [(p[2] * waves) / 7.6 / 42, i * 0.02],
        },
      );
    if (fine) {
      for (let i = 0; i < waves; i++) {
        const [, b] = hem[Math.min(steps, i * 4)]!;
        w.use(STUFF.glow, [1, 0.72, 0.38]).blob(
          [b[0], b[1] - 0.035, b[2]],
          [0.016, 0.02, 0.016],
          2,
          1,
        );
      }
    }
    // Vines hang from the roof between the posts.
    const count = fine ? 26 : 9;
    for (let i = 0; i < count; i++) {
      const t = 0.06 + ((i + rng.range(-0.3, 0.3)) / (count - 1)) * 0.88;
      const [x, y, z] = roof(0)(Math.min(0.95, Math.max(0.05, t)), side);
      // Long between the seats, short where people look out
      const long = 0.16 + 0.3 * Math.abs(Math.sin(z * 1.57)) ** 2 * rng.range(0.7, 1.2);
      vine(w, [x + out * 0.035, y + 0.02, z], long, rng, fine);
    }
  }
  if (fine) {
    // Ribs below the cloth
    w.use(STUFF.wood, DARK, 0.7);
    for (const t of [0.1, 0.24, 0.38, 0.52, 0.66, 0.8, 0.92])
      w.tube(
        Array.from({ length: 9 }, (_, j) => roof(-0.012)(t, j / 8)),
        0.015,
        5,
      );
    w.use(STUFF.wood, TIMBER).tube(
      Array.from({ length: 13 }, (_, i) => roof(-0.016)(0.03 + (i / 12) * 0.94, 0.5)),
      0.021,
      6,
    );
  }

  for (const side of [-1, 1]) {
    // Benches of slats with a back and cushions
    w.use(STUFF.wood, TIMBER, 0.75);
    if (fine) {
      for (const x of [0.52, 0.62, 0.72, 0.82, 0.92])
        w.box([side * x, 0.497, 0], [0.043, 0.014, 2.1]);
      for (const y of [0.66, 0.76, 0.86])
        w.box([side * (0.985 + (y - 0.5) * 0.18), y, 0], [0.011, 0.038, 2.1]);
      for (const z of [-2.05, -1.03, 0, 1.03, 2.05]) {
        w.use(STUFF.wood, DARK);
        w.box([side * 0.74, 0.47, z], [0.23, 0.02, 0.028]);
        w.box([side * 0.56, 0.27, z], [0.022, 0.2, 0.028]);
        w.tube(
          [
            [side * 0.97, 0.48, z],
            [side * 1.0, 0.68, z],
            [side * 1.06, 0.92, z],
          ],
          0.018,
          6,
        );
      }
      for (let i = 0; i < 4; i++) {
        const z = -1.55 + i * 1.03;
        const tint = (
          [
            [0.72, 0.34, 0.15],
            [0.14, 0.34, 0.34],
            [0.74, 0.55, 0.2],
            [0.42, 0.2, 0.32],
          ] as const
        )[(i + (side > 0 ? 2 : 0)) % 4]!;
        w.use(STUFF.cloth, tint).blob([side * 0.7, 0.525, z], [0.21, 0.02, 0.4], 4, 0.4);
        w.blob([side * 0.965, 0.72, z + 0.2], [0.045, 0.14, 0.17], 4, 0.55);
      }
    } else {
      w.box([side * 0.72, 0.495, 0], [0.24, 0.025, 2.1]);
      w.box([side * 1.02, 0.76, 0], [0.012, 0.14, 2.1]);
    }
    w.use(STUFF.hull, [1, 1, 1], 0.8).box([side * 0.86, 0.27, 0], [0.03, 0.2, 2.0]);

    // Posts grow like young trees and branch below the roof.
    for (const z of [-3, -1, 1, 2.9]) {
      const [x, y] = skin(FERRY, z, 1, side, 0.03);
      const root: P3 = [x, y - 0.06, z];
      const fork: P3 = [side * 1.13, 1.55, z];
      w.use(STUFF.wood, TIMBER);
      if (!fine) {
        w.tube([root, fork, [side * 0.7, 2.28, z + 0.25]], 0.028, 4);
        continue;
      }
      w.tube(bend([root, [side * 1.12, 1.0, z], fork], 8), (t) => 0.036 - 0.008 * t, 9);
      w.use(STUFF.metal, BRASS).tube(
        [
          [root[0], y + 0.0, z],
          [root[0], y + 0.05, z],
        ],
        0.047,
        10,
        true,
      );
      w.use(STUFF.wood, TIMBER);
      for (const [dz, to] of [
        [-0.55, 0.99],
        [0.05, 0.6],
        [0.55, 0.99],
      ] as const) {
        const t = Math.min(0.95, Math.max(0.05, (z + dz - 0.1) / 7.6 + 0.5));
        const end = roof(-0.02)(t, 0.5 + side * 0.5 * to);
        w.tube(
          bend([fork, [side * 1.13, 1.85, z + dz * 0.4], end], 7),
          (k) => 0.026 - 0.011 * k,
          7,
        );
      }
      // A vine climbs around the post.
      const climb = Array.from({ length: 25 }, (_, i): P3 => {
        const k = i / 24;
        const a = k * TAU * 2.6 + z;
        const [px, , pz] = bend([root, [side * 1.12, 1.0, z], fork], 24)[i]!;
        return [px + Math.cos(a) * 0.043, y + 0.05 + (1.5 - y) * k, pz + Math.sin(a) * 0.043];
      });
      w.use(STUFF.leaf, [0.14, 0.19, 0.06]).tube(climb, 0.0055, 4);
      for (let i = 2; i < 24; i += 2) {
        const p = climb[i]!;
        const a = (i / 24) * TAU * 2.6 + z;
        const k = rng.range(0.75, 1.3);
        w.use(STUFF.leaf, [LEAF[0] * k, LEAF[1] * k, LEAF[2] * k]);
        w.leaf(
          p,
          [Math.cos(a) * 0.1, 0.02, Math.sin(a) * 0.1],
          [-Math.sin(a) * 0.065, 0, Math.cos(a) * 0.065],
          0.05,
          3,
        );
      }
    }
  }
  for (const z of [-1.7, 0.3, 2.2]) {
    if (fine) w.use(STUFF.metal, BRASS).bar([0, 2.42, z], [0, 2.17, z], 0.005, 4);
    lantern(w, [0, 2.03, z], 0.115, fine);
  }

  // Bed with flowers in the bow
  const bed: P3 = [0, 0, 3.12];
  const ring = (r: number, y: number): P3[] => {
    const steps = fine ? 24 : 8;
    return Array.from({ length: steps + 1 }, (_, i): P3 => {
      const a = ((i % steps) / steps) * TAU;
      return [bed[0] + Math.cos(a) * 0.42 * r, y, bed[2] + Math.sin(a) * 0.55 * r];
    });
  };
  w.use(STUFF.wood, TIMBER).net(
    [ring(0.9, floor), ring(1, 0.55)],
    (p) => [p[0], 0, p[2] - bed[2]],
    {
      closed: true,
      uv: (p) => [p[0] + p[2], p[1]],
    },
  );
  w.use(STUFF.metal, BRASS);
  if (fine)
    for (const [r, y] of [
      [0.94, 0.2],
      [1.0, 0.5],
    ] as const)
      w.tube(ring(r, y), 0.013, 6);
  w.use(STUFF.plain, [0.07, 0.045, 0.03], 0.8).net([ring(1, 0.545), ring(0.01, 0.56)], [0, 1, 0], {
    closed: true,
  });
  for (let i = 0; i < (fine ? 17 : 6); i++) {
    const a = i * 2.4;
    const r = Math.sqrt((i + 0.5) / (fine ? 17 : 6)) * 0.88;
    const at: P3 = [Math.cos(a) * 0.38 * r, 0.54, bed[2] + Math.sin(a) * 0.5 * r];
    if (!fine) {
      w.use(STUFF.leaf, i % 3 ? LEAF : FLOWERS[i % 4]!).blob(
        [at[0], 0.72, at[2]],
        [0.19, 0.2, 0.19],
        1,
        1,
      );
      continue;
    }
    w.tuft(at, rng.range(0.2, 0.38), 8, rng, LEAF, 3);
    if (i % 2) continue;
    const top: P3 = [at[0] * 1.1, 0.8 + rng.range(-0.06, 0.16), at[2]];
    w.use(STUFF.leaf, LEAF).tube([at, top], 0.005, 4);
    w.blossom(top, 0.06, 8, FLOWERS[(i / 2) % 4]!, [0.9, 0.6, 0.1], rng.range(-0.5, 0.5), a);
  }

  // Tiller, rudder and motor at the stern
  w.use(STUFF.wood, TIMBER).tube(
    bend(
      [
        [0, 0.04, -3.92],
        [0, 0.95, -3.75],
        [-0.19, 0.97, -3.42],
        [-0.31, 0.9, -2.9],
      ],
      fine ? 14 : 4,
    ),
    (t) => 0.031 - 0.009 * t,
    fine ? 9 : 4,
  );
  if (fine) {
    w.use(STUFF.leather, [0.3, 0.13, 0.055]).tube(
      [
        [-0.275, 0.921, -3.08],
        [-0.311, 0.9, -2.89],
      ],
      0.027,
      10,
    );
    w.use(STUFF.metal, BRASS).tube(
      [
        [0, 0.8, -3.785],
        [0, 0.88, -3.765],
      ],
      0.042,
      10,
    );
    // Cover of the quiet motor, with a ring of light
    w.use(STUFF.wood, TIMBER).box([0.4, 0.17, -3.42], [0.17, 0.1, 0.24]);
    w.use(STUFF.paint, [0, 1, 1]).blob([0.4, 0.28, -3.42], [0.185, 0.025, 0.255], 4, 0.3);
    w.use(STUFF.glow, TEAL).ring([0.4, 0.306, -3.42], 'y', 0.085, 0.007, 24, 5);
    coil(w, [-0.42, floor, -3.45], 0.17);
    // Ring for swimmers on the back of the bench
    const life = Array.from({ length: 25 }, (_, i): P3 => {
      const a = ((i % 24) / 24) * TAU;
      return [-0.98, 0.72 + Math.cos(a) * 0.2, -2.45 + Math.sin(a) * 0.2];
    });
    w.use(STUFF.plain, [0.78, 0.28, 0.1]).tube(life, 0.05, 10);
    w.use(STUFF.plain, CREAM);
    for (let k = 0; k < 4; k++) w.tube(life.slice(k * 6, k * 6 + 3), 0.0525, 10);
    // Staff with a pennant
    const staff: P3 = [0.69, 0.5, -3.55];
    w.use(STUFF.metal, STEEL).bar(staff, [staff[0] + 0.02, 1.9, staff[2] - 0.2], 0.011, 6);
    for (const face of [-1, 1])
      w.use(STUFF.cloth, [0.13, 0.4, 0.37]).net(
        Array.from({ length: 9 }, (_, i): P3[] => {
          const t = i / 8;
          const h = 0.15 * (1 - t);
          const x = staff[0] + 0.02 + Math.sin(t * 7) * 0.035 * t;
          return [
            [x, 1.88, staff[2] - 0.2 - t * 0.55],
            [x, 1.88 - h, staff[2] - 0.2 - t * 0.55],
          ];
        }),
        [face, 0, 0],
        { uv: (p) => [p[2] * 0.09, p[1] * 0.09] },
      );
  }
  for (let kind = 1; kind <= FREIGHTS; kind++) {
    w.slide = -kind;
    freight(w, kind, [0.02, floor, 2.02], 0.3, rng, fine);
    freight(w, 1 + (kind % FREIGHTS), [-0.3, floor, -2.3], 0.2, rng, fine);
    w.slide = 0;
  }
  return w.build();
}
