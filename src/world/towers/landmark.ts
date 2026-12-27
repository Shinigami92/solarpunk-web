import { lerp, Random, smoothstep } from '../random.ts';
import type { SurfaceBuilder, Vec3 } from '../surface.ts';
import { circle, petals } from './crown.ts';
import { DEEP, FLOOR, PLINTH, type Palette } from './design.ts';
import { Draft } from './draft.ts';
import { bush, tree, vine } from './foliage.ts';
import { fringe } from './garden.ts';
import { columns, cover, locate, measure, plan, spot, type Plan } from './shape.ts';
import { levels, moulding } from './skins.ts';
import type { Volume } from './volumes.ts';

/** The Solar Lily in the middle of the city: a twisting stem with open garden rings. */
export const LANDMARK_HEIGHT = 330;

const TAU = Math.PI * 2;
const s = spot();
const NECK = 262;
const LIGHT: Vec3 = [1, 0.72, 0.4];
const PALETTE: Palette = {
  shell: [1, 1, 0.98],
  accent: [0.95, 0.88, 0.76],
  glass: [0.62, 1.05, 1.02],
  light: LIGHT,
};
/** Floors of the open gardens, from the lowest to the highest. */
const RINGS = [
  { y: 58, r: 17 },
  { y: 112, r: 15.6 },
  { y: 166, r: 14.2 },
  { y: 218, r: 12.8 },
] as const;
/** The stem opens for this height above each ring. */
const OPEN = 13;
const TURNS = 1.35;

const slim = (y: number): number => 5.4 + 8 * Math.exp(-Math.max(0, y) / 24) - 0.6 * smoothstep(60, 240, y);
/** Radius of the strands. They swell around the open gardens and below the flower. */
const radius = (y: number): number => {
  let r = slim(y);
  for (const ring of RINGS) r += 3.3 * Math.exp(-(((y - ring.y - 5.5) / 10) ** 2));
  return r + 2.2 * smoothstep(NECK - 26, NECK + 4, y);
};
const inner = (y: number): number => Math.min(5.6, slim(y) - 0.9);
const round = (r: number): Plan => plan(r, r, r - 0.4);

export function buildLandmark(out: SurfaceBuilder, lod: 0 | 1 | 2 | 3, y: number): void {
  const d = new Draft(out, lod, 0, y, 0, 0);
  const rng = new Random(33033);
  const design = { palette: PALETTE };
  foot(d, rng);

  // Glass stem between the gardens
  const around = columns(1, d.by(6, 3, 2, 1));
  let from = 0;
  for (const next of [...RINGS.map((ring) => ring.y), NECK]) {
    const heights = levels(from, next, FLOOR * d.by(3, 5, 9, 18));
    const plans = heights.map((h) => round(inner(h)));
    const edge = measure(round(5));
    d.use('curtain', PALETTE.glass, 0.1, (from * 0.13) % 1);
    d.grid(around.length, heights.length - 1, true, (i, j, p) => {
      const q = around[i % around.length]!;
      const at = locate(plans[j]!, q, 0, s);
      p[0] = at.x;
      p[1] = heights[j]!;
      p[2] = at.z;
      p[3] = edge.at(q + (i === around.length ? 8 : 0));
      p[4] = heights[j]!;
    });
    if (lod < 3)
      for (let h = from + FLOOR * 3; h < next - 4; h += FLOOR * d.by(3, 3, 6, 6)) {
        const shape = round(inner(h));
        d.use('ceramic', PALETTE.shell, 0.1, 0.4);
        moulding(d, shape, h, around, [
          [-0.05, -0.2],
          [0.75, 0.05],
          [0.7, 0.35],
          [-0.05, 0.4],
        ].slice(0, d.by(4, 4, 2, 2)) as [number, number][]);
        if (lod < 2 || h % 2 < 1) fringe(d, rng, shape, 0, 8, h + 0.35, () => 0.55, 0.7, 1.7);
      }
    from = next + OPEN;
  }
  strands(d);
  for (const ring of RINGS) sky(d, rng, ring.y, ring.r);
  flower(d, design);
}

function strands(d: Draft): void {
  const top = NECK + 6;
  const rows = d.by(120, 64, 34, 18);
  const sides = d.by(8, 6, 4, 3);
  const angle = (k: number, y: number): number => (k / 3) * TAU + (y / top) * TURNS * TAU;
  for (let k = 0; k < 3; k++) {
    d.use('ceramic', PALETTE.shell, 0.12, 0.5);
    d.grid(sides, rows, true, (i, j, p) => {
      const y = -2 + (top + 2) * (j / rows);
      const a = angle(k, y);
      const r = radius(y);
      const wide = (1.5 + 2.1 * Math.exp(-Math.max(0, y) / 30) + 0.75 * Math.sin(y * 0.0586 + 0.6) ** 2) * d.by(1, 1, 1.05, 1.2);
      const deep = 0.55 + 0.35 * Math.exp(-Math.max(0, y) / 40);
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
      const a = angle(k, y);
      const r = radius(y) + 0.62 + 0.35 * Math.exp(-y / 40);
      line.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    d.use('lightline', LIGHT, 0, 0.9);
    d.tube(line, d.by(0.12, 0.13, 0.2, 0.3), 3);
  }
  // Slender ribs wind the other way and hold the strands together.
  const count = d.by(6, 6, 6, 3);
  for (let k = 0; k < count; k++) {
    const line: Vec3[] = [];
    const steps = d.by(90, 48, 26, 13);
    for (let j = 0; j <= steps; j++) {
      const y = 9 + (top - 9) * (j / steps);
      const a = (k / count) * TAU - (y / top) * TURNS * 1.25 * TAU;
      const r = radius(y) - 0.15;
      line.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    d.use('ceramic', PALETTE.accent, 0.12, 0.5);
    d.tube(line, d.by(0.27, 0.27, 0.32, 0.45), d.by(5, 4, 3, 3));
  }
}

/** One open garden: a planted ring that floats around the stem, with a halo outside. */
function sky(d: Draft, rng: Random, y: number, r: number): void {
  const count = d.by(48, 28, 14, 8);
  const hole = radius(y) - 2.6;
  const disc = (from: number, to: number, h0: number, h1: number, down = false): void => {
    d.grid(count, 1, true, (i, j, p) => {
      const a = (-i / count) * TAU * (down ? -1 : 1);
      const at = j ? to : from;
      p[0] = Math.cos(a) * at;
      p[1] = j ? h1 : h0;
      p[2] = Math.sin(a) * at;
      p[3] = p[0]!;
      p[4] = p[2]!;
    });
  };
  // Floor, seen from above: from the outside to the inside
  d.use(d.lod < 2 ? 'timber' : 'planter', [1, 0.96, 0.88], 0.25, 0.4, 0.95);
  disc(r - 0.4, 0.2, y, y);
  d.use('ceramic', PALETTE.shell, 0.12, 0.5);
  d.grid(count, d.by(5, 3, 2, 1), true, (i, j, p) => {
    const a = (-i / count) * TAU;
    // From the stem along the curved underside to the rim
    const line = d.by(
      [
        [hole - 1.5, -3.4],
        [hole + 0.6, -1.7],
        [r - 2.2, -0.75],
        [r, -0.2],
        [r - 0.02, 0.24],
        [r - 0.4, 0.24],
      ],
      [
        [hole - 1.5, -3.4],
        [hole + 1.4, -1.3],
        [r, -0.3],
        [r - 0.4, 0.24],
      ],
      [
        [hole - 1.5, -3.4],
        [r - 1, -0.9],
        [r - 0.2, 0.24],
      ],
      [
        [hole - 1.5, -3],
        [r - 0.2, 0.24],
      ],
    );
    p[0] = Math.cos(a) * line[j]![0]!;
    p[1] = y + line[j]![1]!;
    p[2] = Math.sin(a) * line[j]![0]!;
    p[3] = (i / count) * TAU * r;
    p[4] = j;
    p[5] = 0.6 + (0.4 * j) / d.by(5, 3, 2, 1);
  });
  // Beds with gaps, so that people can land from every side
  const places = d.by(44, 24, 12, 8);
  for (let i = 0; i < places; i++) {
    const share = i / places;
    if ((share * 3) % 1 < 0.2) continue;
    const a = share * TAU;
    const c = Math.cos(a);
    const n = Math.sin(a);
    const size = rng.range(0.75, 1.35) * d.by(1, 1.2, 1.9, 2.4);
    bush(d, rng, c * (r - 1.1), y + 0.15, n * (r - 1.1), size, size * 0.85, size, 0.8);
    if (rng.chance(0.75))
      vine(
        d,
        rng,
        c * (r - 0.1),
        y + 0.25,
        n * (r - 0.1),
        c,
        n,
        d.by(2.2, 3.6, 7, 11),
        rng.range(3, 9),
      );
  }
  for (let k = 0; k < d.by(6, 6, 6, 3); k++) {
    const a = ((k + 0.72) / d.by(6, 6, 6, 3)) * TAU + y;
    tree(d, rng, Math.cos(a) * (r - 2.2), y + 0.1, Math.sin(a) * (r - 2.2), rng.range(5, 7.5));
  }
  // Slim core with a lift
  d.use('ceramic', PALETTE.accent, 0.1, 0.5, 0.8);
  const core = round(1.9);
  d.band(core, y, core, y + OPEN, columns(1, d.by(3, 2, 1, 1)));
  d.use('timber', [1, 0.86, 0.7], 0.2, 0.3, 0.7);
  d.cap(round(inner(y + OPEN)), y + OPEN, columns(1, d.by(5, 3, 2, 1)), false);
  // Halo
  const halo = r + 2.6;
  d.use('ceramic', PALETTE.shell, 0.1, 0.5);
  d.tube(circle(0, y + 2.6, 0, halo, count), d.by(0.24, 0.24, 0.34, 0.5), d.by(6, 4, 3, 3));
  d.use('lightline', LIGHT, 0, 0.9);
  d.tube(circle(0, y + 2.6 - 0.25, 0, halo, count), d.by(0.1, 0.1, 0.16, 0.24), 3);
  if (d.lod > 2) return;
  const spokes = d.by(12, 12, 6, 0);
  d.use('ceramic', PALETTE.shell, 0.1, 0.5);
  for (let k = 0; k < spokes; k++) {
    const a = ((k + 0.5) / spokes) * TAU;
    d.tube(
      [
        [Math.cos(a) * (r - 0.1), y - 0.1, Math.sin(a) * (r - 0.1)],
        [Math.cos(a) * (halo - 0.3), y + 0.6, Math.sin(a) * (halo - 0.3)],
        [Math.cos(a) * halo, y + 2.6, Math.sin(a) * halo],
      ],
      0.09,
      3,
    );
  }
}

/** Two layers of solar petals around a lantern. */
function flower(d: Draft, design: { palette: Palette }): void {
  const stem = round(radius(NECK) - 1.2);
  const around = columns(1, d.by(5, 3, 2, 1));
  d.use('ceramic', PALETTE.shell, 0.1, 0.5);
  d.band(round(inner(NECK)), NECK - 6, stem, NECK, around);
  d.use(d.lod < 2 ? 'timber' : 'planter', [1, 0.95, 0.88], 0.2, 0.5);
  d.cap(stem, NECK, around, true);
  petals(d, design, stem, NECK, 34, 9, 1.55, 0.5);
  petals(d, design, round(4.4), NECK + 4, 40, 9, 0.62, 0);
  // Stalk and lantern
  const top = LANDMARK_HEIGHT;
  d.use('ceramic', PALETTE.shell, 0.1, 0.5);
  d.tube(
    [
      [0, NECK, 0],
      [0, NECK + 22, 0],
      [0, top - 27, 0],
      [0, top - 24, 0],
    ],
    (t) => 1.7 - t * 1.0,
    d.by(10, 6, 4, 3),
  );
  const low = top - 25;
  const high = top - 6;
  const wide = (t: number): number => 3.1 * Math.sin(Math.PI * t ** 0.72) ** 0.85 + 0.1;
  const rows = d.by(10, 7, 4, 3);
  const sides = d.by(16, 10, 6, 4);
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
  const cage = d.by(9, 9, 5, 4);
  d.use('ceramic', PALETTE.shell, 0.1, 0.5);
  for (let k = 0; k < cage; k++) {
    const line: Vec3[] = [];
    for (let j = 0; j <= rows; j++) {
      const a = (k / cage) * TAU + (j / rows) * 1.4;
      const r = wide(j / rows) + 0.12;
      line.push([Math.cos(a) * r, lerp(low, high, j / rows), Math.sin(a) * r]);
    }
    d.tube(line, d.by(0.2, 0.2, 0.28, 0.4), d.by(5, 3, 3, 3));
  }
  d.tube(
    [
      [0, high - 0.6, 0],
      [0, top - 3, 0],
      [0, top, 0],
    ],
    (t) => 0.42 * (1 - t) + 0.04,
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
  d.use('ceramic', PALETTE.shell, 0.15, 0.5);
  const shape = round(5.6);
  moulding(d, shape, 8.6, columns(1, d.by(6, 3, 1, 1)), [
    [-0.1, -0.7],
    [2.4, 0.15],
    [2.5, 0.4],
    [-0.1, 0.5],
  ]);
  d.use('lightline', LIGHT, 0, 0.9);
  moulding(d, shape, 8.75, columns(1, d.by(6, 3, 1, 1)), [
    [2.52, 0],
    [2.52, 0.1],
  ]);
  for (let k = 0; k < 3; k++) {
    const middle = ((k + 0.5) / 3) * TAU + 0.2;
    for (let i = -3; i <= 3; i++) {
      const a = middle + i * 0.1;
      const r = 12.4 + Math.cos(i) * 0.3;
      const size = rng.range(0.6, 1);
      bush(d, rng, Math.cos(a) * r, PLINTH + 0.1, Math.sin(a) * r, size, size * 0.8, size);
    }
  }
}

export function landmarkVolumes(y: number): Volume[] {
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
  add(plan(14.6, 14.6, 14), 4, DEEP, PLINTH, true);
  let from = 0;
  for (const { y: next, r } of RINGS) {
    add(round(inner((from + next) / 2)), 4, from, next - 0.8, false);
    add(round(r - 0.2), 4, next - 0.8, next, true);
    add(round(1.9), 1, next, next + OPEN, false);
    from = next + OPEN;
  }
  add(round(inner((from + NECK) / 2)), 4, from, NECK - 1, false);
  add(round(radius(NECK) - 1.2), 4, NECK - 1, NECK, true);
  // Roots of the three strands
  const top = NECK + 6;
  for (let k = 0; k < 3; k++) {
    for (const [low, high] of [
      [-1, 4],
      [4, 9],
      [9, 15],
    ] as const) {
      const h = (low + high) / 2;
      const a = (k / 3) * TAU + (h / top) * TURNS * TAU;
      const r = radius(h);
      const wide = 1.4 + 2.1 * Math.exp(-Math.max(0, h) / 30);
      const shape = plan(0.9, wide, 0.3, { x: Math.cos(a) * (r - 0.3), z: Math.sin(a) * (r - 0.3), turn: a });
      add(shape, 1, low, high, false);
    }
  }
  return result;
}
