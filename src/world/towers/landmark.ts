import { lerp, Random, smoothstep } from '../random.ts';
import type { SurfaceBuilder, Vec3 } from '../surface.ts';
import { circle, petals } from './crown.ts';
import { DEEP, FLOOR, FRONT_MARK, PLINTH, type Palette } from './design.ts';
import { Draft } from './draft.ts';
import { bush, tree, vine } from './foliage.ts';
import { fringe } from './garden.ts';
import { buildHall, CEILING, COLUMNS, DOOR, GLASS, ROOTS, TABLE } from './hall.ts';
import { columns, cover, locate, measure, plan, spot, type Plan } from './shape.ts';
import { levels, moulding } from './skins.ts';
import type { Volume } from './volumes.ts';

/** The Solar Lily in the middle of the city: a twisting stem with open garden rings. */
export const LANDMARK_HEIGHT = 330;

const TAU = Math.PI * 2;
const s = spot();
const NECK = 258;
const LIGHT: Vec3 = [1, 0.72, 0.4];
const PALETTE: Palette = {
  finish: 'landmark',
  shell: [1, 1, 0.98],
  accent: [0.95, 0.88, 0.76],
  front: [1, 0.98, 0.94],
  frame: 'ceramic',
  frameTint: [1, 1, 0.98],
  frameWear: 0.1,
  light: LIGHT,
  glow: LIGHT,
};
/** Floors of the open gardens, from the lowest to the highest, with their outer radius. */
const RINGS = [
  { y: 62, r: 25 },
  { y: 116, r: 22 },
  { y: 168, r: 19.5 },
  { y: 217, r: 17 },
] as const;
/** Width of the walkable ring. */
const WIDE = 7;
/** The stem opens for this height above each ring. */
const OPEN = 13;
const TURNS = 1.35;
const ARMS = 3;

const slim = (y: number): number =>
  7.6 + 6 * Math.exp(-Math.max(0, y) / 26) - 1.3 * smoothstep(60, 240, y);
/** Radius of the strands. They swell around the open gardens and below the flower. */
const radius = (y: number): number => {
  let r = slim(y);
  for (const ring of RINGS) r += 2.6 * Math.exp(-(((y - ring.y - 5.5) / 10) ** 2));
  return r + 3.4 * smoothstep(NECK - 30, NECK + 4, y);
};
const inner = (y: number): number => Math.min(7.2, slim(y) - 1);
const round = (r: number): Plan => plan(r, r, r - 0.4);
/** Half the width of a strand and half its thickness. */
const across = (y: number): number =>
  1.9 + 1.9 * Math.exp(-Math.max(0, y) / 30) + 0.9 * Math.sin(y * 0.0586 + 0.6) ** 2;
const thick = (y: number): number => 0.6 + 0.4 * Math.exp(-Math.max(0, y) / 40);
const strand = (k: number, y: number): number => (k / 3) * TAU + (y / (NECK + 6)) * TURNS * TAU;

export function buildLandmark(out: SurfaceBuilder, lod: 0 | 1 | 2 | 3, y: number): void {
  const d = new Draft(out, lod, 0, y, 0, 0);
  const rng = new Random(33033);
  foot(d, rng);
  stem(d, rng);
  if (lod === 0) buildHall(d);
  strands(d);
  for (const ring of RINGS) sky(d, rng, ring.y, ring.r);
  flower(d);
}

/** Glass stem between the gardens */
function stem(d: Draft, rng: Random): void {
  const around = columns(1, d.by(6, 3, 2, 1));
  const edge = measure(round(6));
  // Nearby the hall is a real room. The canopy hides where the glass of the stem begins.
  let from = d.lod === 0 ? CEILING + 0.5 : 0;
  for (const next of [...RINGS.map((ring) => ring.y), NECK]) {
    const heights = levels(from, next, FLOOR * d.by(3, 5, 9, 18));
    const plans = heights.map((h) => round(inner(h)));
    d.use('curtain', PALETTE.front, FRONT_MARK.landmark, (from * 0.13) % 1);
    d.grid(around.length, heights.length - 1, true, (i, j, p) => {
      const q = around[i % around.length]!;
      const at = locate(plans[j]!, q, 0, s);
      p[0] = at.x;
      p[1] = heights[j]!;
      p[2] = at.z;
      p[3] = edge.at(q + (i === around.length ? 8 : 0));
      p[4] = heights[j]!;
    });
    if (d.lod < 3) {
      const profile: [number, number][] = [
        [-0.05, -0.2],
        [0.85, 0.05],
        [0.8, 0.35],
        [-0.05, 0.4],
      ];
      const step = d.by(3, 3, 6, 6);
      for (let k = 1; from + FLOOR * step * k < next - 4; k++) {
        const h = from + FLOOR * step * k;
        const shape = round(inner(h));
        d.use('ceramic', PALETTE.shell, 0.1, 0.4);
        moulding(d, shape, h, around, d.lod < 2 ? profile : profile.slice(1, 3));
        fringe(d, rng, shape, k, k + 6.5, h + 0.35, () => 0.6, 0.8, 2.2);
      }
    }
    from = next + OPEN;
  }
}

function strands(d: Draft): void {
  const top = NECK + 6;
  const rows = d.by(110, 56, 30, 16);
  const sides = d.by(8, 6, 4, 3);
  for (let k = 0; k < 3; k++) {
    d.use('ceramic', PALETTE.shell, 0.12, 0.5);
    d.grid(sides, rows, true, (i, j, p) => {
      const y = -2 + (top + 2) * (j / rows);
      const a = strand(k, y);
      const r = radius(y);
      const wide = across(y) * d.by(1, 1, 1.05, 1.2);
      const deep = thick(y);
      const b = (-i / sides) * TAU;
      const along = Math.sin(b) * wide;
      const outward = Math.cos(b) * deep - (along * along) / (2 * r);
      p[0] = Math.cos(a) * (r + outward) - Math.sin(a) * along;
      p[1] = y;
      p[2] = Math.sin(a) * (r + outward) + Math.cos(a) * along;
      p[3] = (i / sides) * wide * 4;
      p[4] = y;
    });
    // A thin line of light runs up the back of each strand.
    const line: Vec3[] = [];
    for (let j = 0; j <= rows; j++) {
      const y = top * (j / rows);
      const a = strand(k, y);
      const r = radius(y) + 0.67 + 0.4 * Math.exp(-y / 40);
      line.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    d.use('lightline', LIGHT, 0, 0.9);
    d.tube(line, d.by(0.12, 0.16, 0.4, 0.75), 3);
  }
  // Slender ribs wind the other way and hold the strands together.
  const count = d.by(6, 6, 6, 3);
  for (let k = 0; k < count; k++) {
    const line: Vec3[] = [];
    const steps = d.by(80, 42, 24, 12);
    for (let j = 0; j <= steps; j++) {
      const y = 9 + (top - 9) * (j / steps);
      const a = (k / count) * TAU - (y / top) * TURNS * 1.25 * TAU;
      // They grow out of the canopy over the hall.
      const r = lerp(9.05, radius(y) - 0.15, smoothstep(9, 19, y));
      line.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    d.use('ceramic', PALETTE.accent, 0.12, 0.5);
    d.tube(line, d.by(0.3, 0.3, 0.36, 0.5), d.by(5, 4, 3, 3));
  }
}

/** One open garden: a planted ring that floats around the stem, with a halo outside. */
function sky(d: Draft, rng: Random, y: number, r: number): void {
  const count = d.by(48, 30, 16, 9);
  const hole = r - WIDE;
  // Section of the ring: over the rim, along the underside and up to the opening
  const section = d.by<readonly (readonly [number, number])[]>(
    [
      [hole + 0.35, 0.26],
      [hole, 0.26],
      [hole - 0.05, -0.3],
      [hole + 1.6, -1.35],
      [r - 2.4, -1.15],
      [r, -0.25],
      [r - 0.02, 0.26],
      [r - 0.38, 0.26],
    ],
    [
      [hole, 0.26],
      [hole, -0.3],
      [hole + 2, -1.35],
      [r, -0.3],
      [r - 0.2, 0.26],
    ],
    [
      [hole, 0.2],
      [r - 3, -1.3],
      [r, 0.2],
    ],
    [
      [hole, 0.2],
      [r - 3, -1.3],
      [r, 0.2],
    ],
  );
  d.use('ceramic', PALETTE.shell, 0.12, 0.5);
  d.grid(count, section.length - 1, true, (i, j, p) => {
    const a = (-i / count) * TAU;
    p[0] = Math.cos(a) * section[j]![0];
    p[1] = y + section[j]![1];
    p[2] = Math.sin(a) * section[j]![0];
    p[3] = (i / count) * TAU * r;
    p[4] = j;
    p[5] = section[j]![1] < -1 ? 0.65 : 1;
  });
  d.use(d.lod < 2 ? 'timber' : 'planter', [1, 0.96, 0.88], 0.25, 0.4, 0.95);
  d.grid(count, 1, true, (i, j, p) => {
    const a = (-i / count) * TAU;
    const at = j ? hole + 0.3 : r - 0.3;
    p[0] = Math.cos(a) * at;
    p[1] = y;
    p[2] = Math.sin(a) * at;
    p[3] = p[0]!;
    p[4] = p[2]!;
  });
  // Arms from the strands carry the ring and lead to the lift.
  for (let k = 0; k < ARMS; k++) {
    const a = strand(k, y);
    const c = Math.cos(a);
    const n = Math.sin(a);
    const at = (along: number, side: number, up: number): Vec3 => [
      c * along - n * side,
      y + up,
      n * along + c * side,
    ];
    d.use('ceramic', PALETTE.shell, 0.12, 0.5);
    d.tube(
      [at(1, 0, -4.6), at(hole * 0.45, 0, -2.3), at(hole + 1.6, 0, -1.15)],
      (t) => 0.9 - 0.35 * t,
      d.by(7, 5, 3, 3),
    );
    if (d.lod > 2) continue;
    d.use('timber', [1, 0.96, 0.88], 0.25, 0.4, 0.9);
    d.quad(
      at(0.5, 1.5, 0.02),
      at(hole + 0.5, 1.5, 0.02),
      at(hole + 0.5, -1.5, 0.02),
      at(0.5, -1.5, 0.02),
    );
    d.use('ceramic', PALETTE.shell, 0.12, 0.5);
    d.quad(
      at(0.5, -1.5, -0.4),
      at(hole + 0.5, -1.5, -0.4),
      at(hole + 0.5, 1.5, -0.4),
      at(0.5, 1.5, -0.4),
    );
    d.quad(
      at(0.5, 1.5, -0.4),
      at(hole + 0.5, 1.5, -0.4),
      at(hole + 0.5, 1.5, 0.02),
      at(0.5, 1.5, 0.02),
    );
    d.quad(
      at(hole + 0.5, -1.5, -0.4),
      at(0.5, -1.5, -0.4),
      at(0.5, -1.5, 0.02),
      at(hole + 0.5, -1.5, 0.02),
    );
  }
  // Beds with gaps, so that people can land from every side
  const places = d.by(56, 30, 16, 10);
  const large = d.by(1, 1.25, 1.9, 2.8);
  for (let i = 0; i < places; i++) {
    const share = i / places;
    if ((share * 4) % 1 < 0.22) continue;
    const a = share * TAU;
    const c = Math.cos(a);
    const n = Math.sin(a);
    const size = rng.range(0.8, 1.4) * large;
    bush(d, rng, c * (r - 1.2), y + 0.1, n * (r - 1.2), size, size * 0.85, size, 0.8);
    if (rng.chance(0.8))
      vine(
        d,
        rng,
        c * (r - 0.1),
        y + 0.28,
        n * (r - 0.1),
        c,
        n,
        d.by(2.6, 4, 8, 14),
        rng.range(3, 10),
      );
  }
  const trees = d.by(8, 8, 8, 5);
  for (let k = 0; k < trees; k++) {
    const share = (Math.floor(k / 2) + (k % 2 ? 0.42 : 0.72)) / (trees / 2);
    const a = share * TAU;
    tree(d, rng, Math.cos(a) * (r - 2.3), y + 0.1, Math.sin(a) * (r - 2.3), rng.range(5.5, 9));
  }
  // Slim core with a lift
  d.use('ceramic', PALETTE.accent, 0.1, 0.5, 0.8);
  const core = round(1.9);
  d.band(core, y - 1, core, y + OPEN, columns(1, d.by(3, 2, 1, 1)));
  d.use('timber', [1, 0.86, 0.7], 0.2, 0.3, 0.7);
  d.cap(round(inner(y + OPEN)), y + OPEN, columns(1, d.by(5, 3, 2, 1)), false);
  d.use('planter', [1, 1.1, 0.7], 0.2, 0.3, 0.9);
  d.cap(round(inner(y)), y, columns(1, d.by(5, 3, 2, 1)), true);
  // Halo
  const halo = r + 2.4;
  const high = y + 3;
  d.use('ceramic', PALETTE.shell, 0.1, 0.5);
  d.tube(circle(0, high, 0, halo, count), d.by(0.26, 0.26, 0.38, 0.55), d.by(6, 4, 3, 3));
  d.use('lightline', LIGHT, 0, 0.9);
  d.tube(circle(0, high - 0.3, 0, halo, count), d.by(0.1, 0.13, 0.34, 0.6), 3);
  if (d.lod > 2) return;
  const spokes = d.by(16, 16, 8, 0);
  d.use('ceramic', PALETTE.shell, 0.1, 0.5);
  for (let k = 0; k < spokes; k++) {
    const a = ((k + 0.5) / spokes) * TAU;
    d.tube(
      [
        [Math.cos(a) * (r - 0.1), y - 0.1, Math.sin(a) * (r - 0.1)],
        [Math.cos(a) * (halo - 0.3), y + 0.7, Math.sin(a) * (halo - 0.3)],
        [Math.cos(a) * halo, high, Math.sin(a) * halo],
      ],
      0.1,
      3,
    );
  }
}

/** Two layers of solar petals around a lantern. */
function flower(d: Draft): void {
  const design = { palette: PALETTE };
  const top = LANDMARK_HEIGHT;
  const cup = round(radius(NECK) - 1.2);
  const around = columns(1, d.by(5, 3, 2, 1));
  d.use('ceramic', PALETTE.shell, 0.1, 0.5);
  d.band(round(inner(NECK)), NECK - 7, cup, NECK, around);
  d.use(d.lod < 2 ? 'timber' : 'planter', [1, 0.95, 0.88], 0.2, 0.5);
  d.cap(cup, NECK, around, true);
  // Seen from the whole city, so its edges glow at every distance.
  const line = d.by(0.1, 0.14, 0.3, 0.55);
  petals(d, design, cup, NECK, 28, 10, 31, 0.5, 1, line);
  petals(d, design, cup, NECK + 1, 42, 10, 19.5, 0, 0.75, line);
  // Stalk and lantern
  d.use('ceramic', PALETTE.shell, 0.1, 0.5);
  d.tube(
    [
      [0, NECK, 0],
      [0, NECK + 20, 0],
      [0, top - 34, 0],
      [0, top - 30, 0],
    ],
    (t) => 2 - t * 1.1,
    d.by(10, 6, 4, 3),
  );
  const low = top - 32;
  const high = top - 9;
  const wide = (t: number): number =>
    4.3 * Math.sin(Math.PI * Math.min(1, t) ** 0.72) ** 0.85 + 0.1;
  const rows = d.by(10, 7, 5, 4);
  const sides = d.by(16, 10, 7, 5);
  d.use('emissive', [1, 0.78, 0.46], 0, 1);
  d.grid(sides, rows, true, (i, j, p) => {
    const a = (-i / sides) * TAU;
    const r = wide(j / rows) * 0.86;
    p[0] = Math.cos(a) * r;
    p[1] = lerp(low, high, j / rows);
    p[2] = Math.sin(a) * r;
    p[3] = i;
    p[4] = j;
  });
  const cage = d.by(10, 10, 6, 4);
  d.use('ceramic', PALETTE.shell, 0.1, 0.5);
  for (let k = 0; k < cage; k++) {
    const bar: Vec3[] = [];
    for (let j = 0; j <= rows; j++) {
      const a = (k / cage) * TAU + (j / rows) * 1.4;
      const r = wide(j / rows) + 0.12;
      bar.push([Math.cos(a) * r, lerp(low, high, j / rows), Math.sin(a) * r]);
    }
    d.tube(bar, d.by(0.22, 0.22, 0.3, 0.42), d.by(5, 3, 3, 3));
  }
  d.tube(
    [
      [0, high - 0.6, 0],
      [0, top - 5, 0],
      [0, top, 0],
    ],
    (t) => 0.5 * (1 - t) + 0.05,
    d.by(6, 4, 3, 3),
  );
}

/** Plaza level: a glass pavilion between the roots, with beds and seats. */
function foot(d: Draft, rng: Random): void {
  const site = plan(14.6, 14.6, 14);
  const around = columns(1, d.by(8, 5, 3, 2));
  d.use('limestone', [1, 0.98, 0.94], 0.4, 0.3, 0.9);
  d.band(site, DEEP, site, PLINTH, around);
  d.use('paving', [1, 0.98, 0.94], 0.3, 0.4, 0.92);
  d.cap(site, PLINTH, around, true);
  if (d.lod > 1) return;
  // Canopy over the lobby
  const shape = round(7.2);
  const ring = columns(1, d.by(6, 3, 1, 1));
  d.use('ceramic', PALETTE.shell, 0.15, 0.5);
  moulding(d, shape, 8.6, ring, [
    [-0.1, -0.7],
    [2, 0.15],
    [2.1, 0.4],
    [-0.1, 0.5],
  ]);
  d.use('lightline', LIGHT, 0, 0.9);
  moulding(d, shape, 8.75, ring, [
    [2.12, 0],
    [2.12, 0.1],
  ]);
  for (let k = 0; k < 3; k++) {
    const middle = strand(k, 2) + TAU / 6;
    for (let i = -3; i <= 3; i++) {
      // They stand on both sides of a door.
      const place = i === 0 ? 4 : i;
      const a = middle + Math.sign(place) * 0.24 + place * 0.09;
      const size = rng.range(0.6, 1);
      bush(d, rng, Math.cos(a) * 12.6, PLINTH, Math.sin(a) * 12.6, size, size * 0.8, size);
    }
  }
}

/** The hall is only open for the player. Others who ask for these boxes count it as solid. */
export function landmarkVolumes(y: number, open = false): Volume[] {
  const result: Volume[] = [];
  const add = (shape: Plan, most: number, bottom: number, top: number, walkable: boolean): void => {
    for (const box of cover(shape, most))
      result.push({
        x: box.x,
        z: box.z,
        angle: box.turn,
        width: box.hz * 2,
        depth: box.hx * 2,
        bottom: y + bottom,
        top: y + top,
        walkable,
      });
  };
  const beam = (a: number, r: number, hx: number, hz: number): Plan =>
    plan(hx, hz, 0, { x: Math.cos(a) * r, z: Math.sin(a) * r, turn: a });
  add(plan(14.6, 14.6, 14), 4, DEEP, PLINTH, true);
  let from = 0;
  for (const { y: next, r } of RINGS) {
    add(round(inner((from + next) / 2)), 4, from || (open ? CEILING : 0), next, true);
    // Twelve pieces follow the ring, three arms lead to the stem.
    const middle = r - WIDE / 2;
    for (let k = 0; k < 12; k++)
      add(
        beam(((k + 0.5) / 12) * TAU, middle + 0.2, WIDE / 2, r * Math.tan(TAU / 24)),
        1,
        next - 1,
        next,
        true,
      );
    for (let k = 0; k < ARMS; k++) {
      const long = r - WIDE + 0.6;
      add(beam(strand(k, next), long / 2, long / 2, 1.5), 1, next - 0.4, next, true);
    }
    add(round(1.9), 1, next, next + OPEN, false);
    from = next + OPEN;
  }
  add(round(inner((from + NECK) / 2)), 4, from, NECK - 1, false);
  add(round(radius(NECK) - 1.2), 4, NECK - 1, NECK, true);
  if (open) {
    // Glass between the columns, and above the doors
    COLUMNS.forEach((a, i) => {
      const next = COLUMNS[(i + 1) % COLUMNS.length]!;
      const door = i % (COLUMNS.length / 3) === COLUMNS.length / 3 - 1;
      const half = door ? DOOR.half : (next - a) / 2;
      const wall = beam(a + half, GLASS * Math.cos(half), 0.09, GLASS * Math.sin(half));
      add(wall, 1, door ? DOOR.side + 0.5 : 0, CEILING, false);
    });
    for (let k = 0; k < 16; k++)
      add(
        beam(((k + 0.5) / 16) * TAU, TABLE.r - 0.5, 0.5, TABLE.r * Math.tan(TAU / 32)),
        1,
        0,
        TABLE.rim,
        false,
      );
    // Shelf, books and bed in front of the roots, each with six pieces, and the two benches
    for (let k = 0; k < 3; k++) {
      const wide = 0.12;
      for (let i = 0; i < 6; i++) {
        const a = ROOTS[k]! + (i - 2.5) * 2 * wide;
        const [r0, r1, high] = [
          [6.34, 6.75, 1.93],
          [6.42, 6.78, 0.82],
          [5.96, 6.8, 0.52],
        ][k] as [number, number, number];
        add(beam(a, (r0 + r1) / 2, (r1 - r0) / 2, r1 * Math.tan(wide)), 1, 0, high, false);
        if (k === 0 || i === 0 || i === 5) continue;
        add(beam(a, k === 1 ? 5.75 : 5.4, 0.23, 5.8 * Math.tan(wide)), 1, 0, 0.48, true);
      }
    }
  }
  // Roots of the three strands
  for (let k = 0; k < 3; k++) {
    for (const [low, high] of [
      [-1, 4],
      [4, 9],
      [9, 15],
    ] as const) {
      if (open && low < 0) continue;
      const { angle, r, hx, hz } = root(k, (low + high) / 2);
      add(beam(angle, r, hx, hz), 1, low, high, false);
    }
    if (!open) continue;
    // Where people walk the boxes follow the bent roots, which lean to one side.
    for (const [low, high] of [
      [-1, 0.6],
      [0.6, 1.2],
      [1.2, 1.8],
      [1.8, 2.8],
      [2.8, 4],
    ] as const) {
      const h = (low + high) / 2;
      const [r, wide, deep] = [radius(h), across(h), thick(h)];
      for (const [at, half] of [
        [-0.84, 0.12],
        [-0.52, 0.22],
        [0, 0.3],
        [0.52, 0.22],
        [0.84, 0.12],
      ] as const) {
        const angle = strand(k, h) + (at * wide) / r;
        add(beam(angle, r, deep * Math.sqrt(1 - at ** 2), half * wide), 1, low, high, false);
      }
    }
  }
  return result;
}

/** Where a strand is at some height, and half its thickness and width there. */
const root = (k: number, h: number) => ({
  angle: strand(k, h),
  r: radius(h) - 0.3,
  hx: 0.9,
  hz: 1.8 + 1.9 * Math.exp(-Math.max(0, h) / 30),
});

/** The three places where the lily touches the ground outside of its hall. */
export const landmarkFeet = (): { x: number; z: number; angle: number; hx: number; hz: number }[] =>
  [0, 1, 2].map((k) => {
    const { angle, r, hx, hz } = root(k, 1.5);
    return { x: Math.cos(angle) * r, z: Math.sin(angle) * r, angle, hx, hz };
  });
