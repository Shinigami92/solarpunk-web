import { clamp, Random } from '../random.ts';
import { fine } from '../street/craft.ts';
import { grow as plant } from '../street/green.ts';
import {
  BASE,
  boneWave,
  FLOOR,
  FRONT_MARK,
  type Body,
  type Design,
  type Palette,
} from './design.ts';
import type { Draft, Tint } from './draft.ts';
import { vine } from './foliage.ts';
import { fringe } from './garden.ts';
import { lightStrip, lightTube } from './lights.ts';
import { columns, grow, locate, measure, spaced, spot, type Plan } from './shape.ts';

const s = spot();
const TAU = Math.PI * 2;

export const tone = (c: Tint, f: number): Tint => [c[0] * f, c[1] * f, c[2] * f];

/** Takes the material of the structure: fins and columns stand, ribbons lie. */
export function frame(d: Draft, palette: Palette, lying: boolean, seed = 0.5, occlusion = 1): void {
  const { frame: name, frameTint, frameWear } = palette;
  // Upright pieces are boards, long curved ones are glued from layers.
  const beam = name === 'timber' && lying;
  d.use(beam ? 'beam' : name, beam ? tone(frameTint, 0.66) : frameTint, frameWear, seed, occlusion);
}

/** The plan at a height, with rounded upper and lower edges. */
export function planOf(body: Body, y: number): Plan {
  const shape = body.at(y);
  if (body.round === 0) return shape;
  const reach = 2.6;
  const edge = Math.min(y - body.y0, body.y1 - y);
  if (edge >= reach) return shape;
  const k = clamp(1 - edge / reach, 0, 1);
  return grow(shape, -body.round * (1 - Math.sqrt(1 - k * k * 0.98)));
}

/** Heights at which a body is sampled: always its ends, and every so many floors. */
export function levels(y0: number, y1: number, step: number): number[] {
  const count = Math.max(1, Math.round((y1 - y0) / step));
  return Array.from({ length: count + 1 }, (_, i) => y0 + ((y1 - y0) * i) / count);
}

export interface Ribs {
  /** Places around the edge from 0 to 8. */
  count: number;
  heights: readonly number[];
  plan: (y: number) => Plan;
  /** Position on the edge, 0 to 8, for a rib at a height. */
  along: (i: number, y: number) => number;
  width: (i: number, y: number) => number;
  proud: (i: number, y: number) => number;
  /** Points across the rib: 4 is a rounded bar, 3 a ridge, 2 a flat strip. */
  points?: number;
  /** Heights between which the rib stands free, so that its back shows. */
  free?: readonly (readonly [from: number, to: number])[];
}

/** Heights at which nothing stands behind the skin: the open gardens and the crown. */
const openings = ({ height, terraces }: Design): [from: number, to: number][] => [
  ...terraces
    .filter((terrace) => terrace.core)
    .map(({ y, headroom }): [number, number] => [y, y + headroom]),
  [height, Infinity],
];

/** Two of these are as high as a person who jumps. */
const REACH = 1.3;

/** Bars that follow the facade from bottom to top. */
export function ribs(d: Draft, r: Ribs): void {
  const points = r.points ?? d.by(4, 3, 2, 2);
  const rows = r.heights.length - 1;
  const plans = r.heights.map(r.plan);
  for (let i = 0; i < r.count; i++) {
    let row = -1;
    let half = 0;
    let proud = 0;
    let q = 0;
    let length = 0;
    const at = (k: number, j: number, p: Float64Array): void => {
      const y = r.heights[j]!;
      if (row !== j) {
        row = j;
        half = r.width(i, y) / 2;
        proud = r.proud(i, y);
        q = r.along(i, y);
        length = y;
      }
      const t = (k / (points - 1)) * 2 - 1;
      const outer = points === 2 ? true : Math.abs(t) < 0.9;
      const edge = locate(plans[j]!, q, outer ? proud : -0.15, s);
      const side = points === 4 ? (outer ? t * 2.1 : t) * half : t * half;
      p[0] = edge.x + edge.nz * side;
      p[1] = y;
      p[2] = edge.z - edge.nx * side;
      p[3] = side;
      p[4] = length;
      p[5] = outer ? 1 : 0.6;
    };
    d.grid(points - 1, rows, false, at);
    if (d.lod > 0) continue;
    for (const [low, high] of r.free ?? []) {
      const first = Math.max(
        0,
        r.heights.findLastIndex((y) => y <= low),
      );
      const end = r.heights.findIndex((y) => y >= high);
      const count = (end < 0 ? rows : end) - first;
      if (count > 0) d.grid(1, count, false, (k, j, p) => at(k ? 0 : points - 1, first + j, p));
      // People walk between the ribs here. Two boxes follow one that leans.
      for (const up of [0, REACH]) {
        const y = low + up;
        const middle = y + REACH / 2;
        const out = r.proud(i, middle);
        const { x, z, nx, nz } = locate(r.plan(middle), r.along(i, middle), out / 2 - 0.075, s);
        const wide = r.width(i, middle) * 0.45;
        d.barrier(x, z, Math.atan2(nz, nx), out / 2 + 0.075, wide, y, y + REACH, false);
      }
    }
  }
}

/** Glass wall of a body. Its texture coordinates are metres, so the shader can draw the floors. */
export function wall(d: Draft, body: Body, palette: Palette, round: boolean): void {
  const around = d.around(round);
  const n = around.length;
  const reference = measure(body.at((body.y0 + body.y1) / 2));
  const steady = body.at(body.y0) === body.at(body.y1);
  const step = steady && body.round === 0 ? 1e6 : FLOOR * d.by(3, 5, 9, 18);
  let heights = levels(body.y0, body.y1, step);
  if (body.round > 0) {
    const e = d
      .by([0, 0.5, 1.4, 2.6], [0, 1, 2.6], [0, 2], [1, 2])
      .filter((_, i) => d.lod < 3 || i === 0);
    heights = [...e.map((v) => body.y0 + v), ...e.map((v) => body.y1 - v).toReversed()];
  }
  const plans = heights.map((y) => planOf(body, y));
  d.use('curtain', palette.front, FRONT_MARK[palette.finish], (body.y0 * 0.137) % 1);
  d.grid(n, heights.length - 1, true, (i, j, p) => {
    const at = locate(plans[j]!, around[i % n]!, 0, s);
    p[0] = at.x;
    p[1] = heights[j]!;
    p[2] = at.z;
    p[3] = reference.at(around[i % n]! + (i === n ? 8 : 0));
    p[4] = heights[j]!;
  });
}

/** Rounded band around a plan. `profile` lists offset and height pairs from bottom to top. */
export function moulding(
  d: Draft,
  shape: Plan,
  y: number,
  around: readonly number[],
  profile: readonly (readonly [number, number])[],
  wave?: (q: number, out: number) => number,
): void {
  const n = around.length;
  const edge = measure(shape);
  d.grid(n, profile.length - 1, true, (i, j, p) => {
    const q = around[i % n]!;
    const [out, up] = profile[j]!;
    const at = locate(shape, q, wave ? wave(q, out) : out, s);
    p[0] = at.x;
    p[1] = y + up;
    p[2] = at.z;
    p[3] = edge.at(q + (i === n ? 8 : 0));
    p[4] = up + out;
    p[5] = j === 0 ? 0.65 : 1;
  });
}

const seeded = (design: Design, y: number): Random =>
  new Random((design.seed ^ Math.round(y * 977)) >>> 0);

/** Large facades get longer leaves instead of more leaves. */
const sparing = (d: Draft, design: Design): number =>
  d.lod === 0 ? clamp(design.height / 75, 1.1, 2) : 1.15;

/** Balcony slabs whose edges flow like water from floor to floor. */
function waves(d: Draft, design: Design, body: Body): void {
  const { palette, seed } = design;
  const phase = (seed % 628) / 100;
  const amplitude = 1.35;
  const thrift = sparing(d, design);
  const swing = (q: number, y: number): number => {
    const a = (q / 8) * TAU;
    const wave =
      Math.sin(a * 2 + y * 0.055 + phase) * 0.55 +
      Math.sin(a * 3 - y * 0.082 + phase * 2) * 0.35 +
      Math.sin(a + y * 0.027) * 0.25;
    return clamp(0.5 + wave * 0.62, 0, 1);
  };
  const step = d.by(1, 1, 2, 5);
  const rim = d.by(0.42, 0.5, 0.95, 2.1);
  const around = d.by(columns(4, 3), columns(3, 1), columns(2, 1), columns(1, 1));
  for (let y = body.y0 + FLOOR * step; y < body.y1 - 1; y += FLOOR * step) {
    const shape = body.at(y);
    const out = (q: number): number => 0.35 + amplitude * swing(q, y);
    frame(d, palette, true, (y * 0.31) % 1);
    if (d.lod < 2) d.ledge(shape, y - rim, around, false, -0.1, out);
    moulding(
      d,
      shape,
      y - rim,
      around,
      d.lod === 0
        ? [
            [0, 0],
            [0.12, rim * 0.5],
            [0, rim],
          ]
        : [
            [0, 0],
            [0, rim],
          ],
      (q, extra) => out(q) + extra,
    );
    if (Math.round((y - body.y0) / FLOOR) % 6 < step && d.lod < 3) {
      const thin = lightStrip(d, palette.glow, 0.85);
      moulding(
        d,
        shape,
        y - rim * 0.55,
        around,
        [
          [0.14, 0],
          [0.14, thin],
        ],
        (q, extra) => out(q) + extra,
      );
    }
    if (d.lod < 2) {
      d.use('timber', palette.accent, 0.3, 0, 0.85);
      d.ledge(shape, y, around, true, -0.1, out);
      if (d.lod === 0)
        fine(d, () => {
          // A handrail and a rope below it follow the edge of the slab.
          d.use('brass', [1, 0.9, 0.72], 0.15, 0.3);
          for (const [up, wide] of [
            [1, 0.05],
            [0.62, 0.02],
          ] as const)
            moulding(
              d,
              shape,
              y + up,
              around,
              [
                [-0.14, 0],
                [-0.14, wide],
              ],
              (q, extra) => out(q) + extra,
            );
        });
      // Plants grow where the balconies are deep.
      const rng = seeded(design, y);
      const start = rng.range(0, 8);
      const gap = d.by(0.5, 0.9, 1, 1);
      let from = -1;
      for (let q = 0; q <= 8 + 1e-6; q += gap) {
        const planted = q < 8 && swing(start + q, y) > 0.5 && rng.chance(0.86);
        if (planted && from < 0) from = q;
        if (!planted && from >= 0) {
          fringe(
            d,
            rng,
            shape,
            start + from,
            start + q,
            y,
            (at) => out(at) - 0.2,
            0.75,
            1.6,
            thrift,
          );
          from = -1;
        }
      }
    } else if (d.lod === 2) {
      const rng = seeded(design, y);
      const q = rng.range(0, 8);
      if (swing(q + 0.5, y) > 0.35)
        fringe(d, rng, shape, q, q + 1.4, y, (at) => out(at) - 0.1, 1.1, 1.2);
    }
  }
}

/** Soft white ribbons around every floor. Their height changes around the building. */
function bands(d: Draft, design: Design, body: Body): void {
  const { palette } = design;
  const phase = (design.seed % 628) / 100 + body.y0;
  const thrift = sparing(d, design);
  const step = d.by(1, 1, 2, 5);
  const around = d.by(
    columns(2, design.height > 120 ? 2 : 3),
    columns(2, 1),
    columns(1, 1),
    columns(1, 1),
  );
  const n = around.length;
  for (let y = body.y0; y < body.y1 - FLOOR * 0.6; y += FLOOR * step) {
    const shape = planOf(body, y + 0.9);
    const above = planOf(body, y + 1.9);
    frame(d, palette, true, (y * 0.37) % 1);
    const rows = d.by(3, 2, 1, 1);
    const edge = measure(shape);
    d.grid(n, rows, true, (i, j, p) => {
      const q = around[i % n]!;
      const a = (q / 8) * TAU;
      const thick =
        (0.75 + 0.62 * (0.5 + 0.5 * Math.sin(a * 2 + y * 0.09 + phase))) *
        (step > 1 ? step * 0.75 : 1) *
        // Lower ribbons show the plants behind them.
        (palette.finish === 'verdant' ? 0.6 : 1);
      const t = j / rows;
      const out = rows === 1 ? 0.45 : j === 0 || j === rows ? -0.05 : j === 1 ? 0.55 : 0.62;
      const at = locate(t > 0.5 ? above : shape, q, out, s);
      p[0] = at.x;
      p[1] = y + (rows === 3 && j === 1 ? 0.12 : rows === 3 && j === 2 ? thick - 0.1 : t * thick);
      p[2] = at.z;
      p[3] = edge.at(q + (i === n ? 8 : 0));
      p[4] = t * thick;
      p[5] = j === 0 && rows > 1 ? 0.5 : 1;
    });
    if (d.lod < 2 || (d.lod === 2 && Math.round(y / FLOOR) % 4 < 2)) {
      const rng = seeded(design, y);
      if (rng.chance(0.42)) {
        const q = rng.range(0, 8);
        fringe(d, rng, shape, q, q + rng.range(0.6, 1.8), y + 1.1, () => 0.42, 0.8, 1.4, thrift);
      }
    }
  }
}

/** Half the width of the glass strip in a corner shell, as a share of the corner. */
const SLOT = 0.23;

/** Bars across the glass strips of the corner shells, and a line of light on one side. */
function slots(d: Draft, { palette }: Design, body: Body, shape: Plan): void {
  const step = d.by(1, 2, 4, 9);
  const tall = d.by(0.34, 0.5, 1, 2);
  const cells = d.by(2, 1, 1, 1);
  frame(d, palette, true, 0.6);
  for (let y = body.y0 + FLOOR * step; y < body.y1 - 1; y += FLOOR * step)
    for (const piece of [1, 3, 5, 7])
      d.grid(cells, d.lod === 0 ? 2 : 1, false, (i, j, p) => {
        const q = piece + 0.5 + SLOT * ((i / cells) * 2 - 1);
        const at = locate(shape, q, d.lod === 0 && j !== 1 ? 0.02 : 0.24, s);
        p[0] = at.x;
        p[1] = y - 0.1 + (j / (d.lod === 0 ? 2 : 1)) * tall;
        p[2] = at.z;
        p[3] = i;
        p[4] = j * tall;
      });
  if (d.lod > 1) return;
  d.use('lightline', palette.glow, 0, 0.85);
  for (const piece of [1, 7])
    d.grid(1, 1, false, (i, j, p) => {
      const at = locate(shape, piece + 0.5 - SLOT + i * 0.035, 0.3, s);
      p[0] = at.x;
      p[1] = j ? body.y1 : body.y0;
      p[2] = at.z;
      p[3] = i * 0.1;
      p[4] = p[1]!;
    });
}

/** Smooth ceramic edges and rows of thin sun blades, some of them solar. */
function blade(d: Draft, design: Design, body: Body): void {
  const { palette } = design;
  const shape = body.at(0);
  const top = body.y1;
  // A line of light runs up beside each shell.
  const strip = lightStrip(d, palette.glow, 0.9);
  ribs(d, {
    count: 4,
    heights: [body.y0, top],
    plan: () => shape,
    along: (i) => [0.79, 3.21, 4.79, 7.21][i]!,
    width: () => strip,
    proud: () => 0.47,
    points: 2,
  });
  // The four corners are one white shell each.
  if (palette.finish === 'clay') d.use('ceramic', palette.shell, 0.12, 0.3);
  else frame(d, palette, false, 0.3);
  const across = d.by(3, 2, 1, 2);
  const rows = d.by(3, 2, 1, 1);
  // It opens in the middle, where balconies stand in front of a strip of glass.
  const gap = d.lod < 3 ? SLOT : 0;
  for (const piece of [1, 3, 5, 7]) {
    // Near by, the edges of the shell turn back to the glass.
    const turn = d.lod < 2 ? 1 : 0;
    const reach = piece === 1 || piece === 7 ? 0.24 : 0.1;
    const parts =
      gap > 0
        ? [
            [piece - reach, piece + 0.5 - gap],
            [piece + 0.5 + gap, piece + 1 + reach],
          ]
        : [[piece - reach, piece + 1 + reach]];
    for (const [from, to] of parts)
      d.grid(across + turn * 2, rows, false, (i, j, p) => {
        const inner = turn === 0 || (i > 0 && i < across + 2);
        const q = from! + (to! - from!) * clamp((i - turn) / across, 0, 1);
        const at = locate(shape, q, inner ? 0.42 : -0.1, s);
        p[0] = at.x;
        p[1] = body.y0 + ((top - body.y0) * j) / rows;
        p[2] = at.z;
        p[3] = i * 0.9;
        p[4] = p[1]!;
      });
  }
  if (gap > 0) slots(d, design, body, shape);
  const outer = shape.z > 0 ? 6 : 2;
  const step = d.by(1, 1, 2, 5);
  const cells = d.by(3, 2, 1, 1);
  for (let y = body.y0 + FLOOR * step; y < body.y1 - 1; y += FLOOR * step) {
    for (const piece of [0, 2, 4, 6]) {
      const solar = piece === outer;
      if (d.lod === 3 && !solar && piece !== outer) if ((piece & 3) === 2) continue;
      const depth = solar ? 1.05 : 0.62;
      const q0 = piece + (piece % 4 === 0 ? 0.24 : 0.1);
      const q1 = piece + (piece % 4 === 0 ? 0.76 : 0.9);
      const thick = d.by(0.14, 0.2, 0.7, 1.7);
      d.use(solar ? 'solar' : 'ceramic', solar ? [1, 1.05, 1.05] : palette.shell, 0.1, 0.4);
      // From the lower edge at the wall around the tip back to the wall
      const line: readonly (readonly [number, number])[] = d.by(
        solar
          ? [
              [-0.05, -0.12],
              [depth, -0.5],
              [-0.05, thick],
            ]
          : [
              [-0.05, -0.1],
              [depth, -0.05],
              [depth, thick - 0.05],
              [-0.05, thick],
            ],
        [
          [-0.05, -0.1],
          [depth, solar ? -0.4 : 0],
          [-0.05, thick],
        ],
        [
          [depth * 0.7, -thick / 2],
          [depth * 0.4, thick / 2],
        ],
        [
          [depth * 0.7, -thick / 2],
          [depth * 0.4, thick / 2],
        ],
      );
      d.grid(cells, line.length - 1, false, (i, j, p) => {
        const [out, up] = line[j]!;
        const at = locate(shape, q0 + ((q1 - q0) * i) / cells, out, s);
        p[0] = at.x;
        p[1] = y + up;
        p[2] = at.z;
        p[3] = (i / cells) * 12;
        p[4] = out;
        p[5] = j === 0 && d.lod < 2 ? 0.6 : 1;
      });
    }
    const floor = Math.round(y / FLOOR);
    if (d.lod < 3 && floor % 3 === 0) {
      const rng = seeded(design, y + shape.z);
      const piece = outer === 6 ? 2 : 6;
      const q = piece + rng.range(0.12, 0.5);
      if (rng.chance(0.8)) fringe(d, rng, shape, q, q + 0.34, y + 0.05, () => 0.45, 0.8, 1.6);
    }
  }
}

/** Ivy covers the short cores of open gardens. */
export const isOvergrown = ({ skin, y0, y1 }: Body): boolean => skin === 'core' && y1 - y0 <= 14;

/** Planted service core between two parts of a tower. */
function core(d: Draft, design: Design, body: Body): void {
  const shape = body.at(body.y0);
  if (isOvergrown(body)) {
    // Ivy covers the core like the trunk of an old tree: wide at the root and under the ceiling.
    const rng = seeded(design, body.y0);
    const base: Tint = [1, 1.16, 0.72];
    d.use('planter', base, 0.5, rng.next(), 0.75);
    const around = columns(d.by(4, 2, 1, 1), d.by(3, 2, 1, 1));
    const n = around.length;
    const rows = d.by(8, 4, 2, 2);
    const lumps = Array.from({ length: n * (rows + 1) }, () => rng.next());
    const lump = (a: number, b: number): number => lumps[b * n + (a % n)]!;
    d.grid(
      n,
      rows,
      true,
      (a, b, p) => {
        const t = b / rows;
        // Close up, ridges run into the floor like the roots of a fig.
        const root = d.lod === 0 ? 0.55 * (1 - t) ** 3 * Math.sin((a / n) * TAU * 7) : 0;
        const flare = 0.8 * (1 - t) ** 5 + 2.3 * t ** 4 + root * 0.6;
        const at = locate(
          shape,
          around[a % n]!,
          0.12 + flare + lump(a, b) * d.by(b === 0 ? 0.25 : 0.62, 0.6, 0.3, 0),
          s,
        );
        p[0] = at.x;
        p[1] = body.y0 + (body.y1 - body.y0) * t;
        p[2] = at.z;
        p[3] = (a / n) * 30;
        p[4] = p[1]!;
        p[5] = 0.95 - 0.4 * t ** 3;
      },
      (a, b) => tone(base, 0.72 + 0.55 * lump(a, b)),
    );
    if (d.lod > 1) return;
    if (d.lod === 0) {
      const y = body.y0;
      fine(d, () => {
        // A low rim of stone holds the moss and the ferns at its foot.
        const rim = [
          [1.62, 0],
          [1.6, 0.07],
          [1.42, 0.08],
          [1.4, 0.05],
          [0.9, 0.12],
        ] as const;
        for (const [k, name] of (['limestone', 'planter'] as const).entries()) {
          const part = k ? rim.slice(3) : rim.slice(0, 4);
          d.use(name, k ? [0.8, 1, 0.6] : [1.02, 0.98, 0.9], 0.3, 0.3);
          d.grid(n, part.length - 1, true, (i, j, p) => {
            const at = locate(shape, around[i % n]!, part[j]![0], s);
            p[0] = at.x;
            p[1] = y + part[j]![1];
            p[2] = at.z;
            p[3] = k ? at.x : i * 0.8;
            p[4] = k ? at.z : j * 0.12;
          });
        }
      });
      const own = seeded(design, body.y0 + 1);
      if (d.out.plants)
        for (const q of spaced(shape, 7, own.next())) {
          const at = locate(shape, q, 1.12, s);
          plant(d, own, own.pick(['fern', 'fern', 'daisy'] as const), at.x, y + 0.06, at.z, 0.5);
        }
    }
    // Lianas hang from the ceiling around it.
    for (const q of spaced(shape, d.by(9, 5, 0, 0), rng.next())) {
      const { x, z, nx, nz } = locate(shape, q, 2 + rng.range(-0.3, 0.7), s);
      vine(d, rng, x, body.y1 - 0.15, z, nx, nz, rng.range(1.2, 2.2), rng.range(2.4, 5.4));
    }
    return;
  }
  wall(d, body, design.palette, false);
}

export function dress(d: Draft, design: Design, body: Body): void {
  const { palette } = design;
  if (body.skin === 'core') return core(d, design, body);
  wall(d, body, palette, body.boxes === 4);
  if (body.skin === 'waves') waves(d, design, body);
  else if (body.skin === 'bands') bands(d, design, body);
  else if (body.skin === 'blade') blade(d, design, body);
  else if (body.skin === 'fins') {
    // Fine floor lines between the fins
    const step = d.by(1, 2, 4, 9);
    const around = d.by(columns(2, 2), columns(2, 1), columns(1, 1), columns(1, 1));
    const h = d.by(0.3, 0.45, 0.9, 2);
    d.use('ceramic', palette.accent, 0.12, 0.6);
    for (let y = body.y0 + FLOOR * step; y < body.y1 - 1; y += FLOOR * step)
      moulding(
        d,
        body.at(y),
        y - h / 2,
        around,
        d.lod === 0
          ? [
              [-0.05, 0],
              [0.36, h * 0.35],
              [-0.05, h],
            ]
          : [
              [0.22, 0],
              [0.22, h],
            ],
      );
  }
}

/** Number of fins of a `helix` tower. */
export const FINS = 24;

/** Positions of the fins. The middle of every side lies between two of them. */
export function finPlaces(base: Plan): number[] {
  const edge = measure(base);
  return spaced(base, FINS, (edge.at(0.5) / edge.length) * FINS + 0.5);
}

/** Number of ribs of the diagonal net in each direction, and how far it leans on its way up. */
export const netOf = (shape: Plan): { count: number; lean: number } => {
  const { length } = measure(shape);
  // One turn for each 100 m, rounded so that the net closes at the top.
  return { count: Math.max(4, Math.round(length / 6.4)), lean: 1 / (length * 1.75) };
};

/** Structure that runs over several bodies, up into the crown. */
export function structure(d: Draft, design: Design): void {
  const { palette, height, bodies, family } = design;
  const main = bodies[0]!;
  const lift = height - BASE;
  if (family === 'helix') {
    const base = main.at(BASE);
    const every = d.by(1, 1, 2, 3);
    const total = FINS;
    const places = finPlaces(base);
    const extra = clamp(lift * 0.13, 7, 24);
    const rise = (i: number): number =>
      height + extra * (0.3 + 0.7 * (0.5 - 0.5 * Math.cos((places[i * every]! / 8) * TAU + 0.6)));
    frame(d, palette, false);
    const steps = d.by(FLOOR * 2, FLOOR * 4, FLOOR * 9, FLOOR * 16);
    const parts = levels(0, 1, steps / lift);
    // Every fin ends at its own height, so that the crown rises like a wave.
    for (let i = 0; i < total / every; i++) {
      const top = rise(i);
      ribs(d, {
        count: 1,
        heights: parts.map((t) => BASE - 0.4 + (top - BASE + 0.4) * t),
        plan: main.at,
        along: () => places[i * every]!,
        width: (_, y) =>
          (0.62 - 0.26 * ((y - BASE) / lift)) *
          (every > 1 ? every * 0.8 : 1) *
          (y > top - 0.1 ? 0.3 : 1),
        proud: (_, y) => (y < BASE ? 0.15 : 0.85 + (y > height ? ((y - height) / extra) * 1.3 : 0)),
        free: openings(design),
      });
    }
    const strip = lightStrip(d, palette.glow, 0.85);
    for (let i = 0; i < total / every; i += d.by(3, 3, 3, 2)) {
      const top = rise(i);
      ribs(d, {
        count: 1,
        heights: parts.map((t) => BASE + (top - BASE) * t),
        plan: main.at,
        along: () => places[i * every]!,
        width: () => strip,
        proud: (_, y) => 0.9 + (y > height ? ((y - height) / extra) * 1.3 : 0),
        points: 2,
      });
    }
    const ring = places.filter((_, i) => i % d.by(1, 1, 3, 4) === 0);
    const line = [...ring, ring[0]!].map((q) => {
      const i = places.indexOf(q);
      const top = height + (rise(i / every) - height) * 0.86;
      const at = locate(main.at(top), q, 0.85 + ((top - height) / extra) * 1.3, s);
      return [at.x, top, at.z] as const;
    });
    frame(d, palette, false);
    d.tube(line, 0.34, d.by(6, 4, 3, 3));
    const thin = lightTube(d, palette.glow, 0.8);
    if (d.lod < 3)
      d.tube(
        line.map(([x, y, z]) => [x, y + 0.36, z] as const),
        thin,
        3,
      );
  } else if (family === 'exo') {
    bones(d, design);
  } else if (family === 'lily') {
    const count = d.by(20, 20, 10, 6);
    const places = spaced(main.at(BASE), count, 0.5);
    const change = main.y1;
    const heights = [
      ...levels(BASE - 0.4, change - 5, FLOOR * d.by(4, 8, 40, 60)),
      ...levels(change + 5, height, FLOOR * d.by(5, 9, 40, 60)),
    ];
    frame(d, palette, false);
    ribs(d, {
      count,
      heights,
      plan: main.at,
      along: (i) => places[i]!,
      width: (_, y) => (y > change ? 0.5 : 0.62) * (20 / count) * (count < 20 ? 0.75 : 1),
      proud: (_, y) => (y < BASE ? 0.15 : 0.7),
    });
    // Rings of light mark every eighth floor.
    const thin = lightStrip(d, palette.glow, 0.7);
    const out = d.by(0.1, 0.1, 0.75, 0.75);
    for (let y = BASE + FLOOR * 8; y < height - 6; y += FLOOR * 8)
      moulding(d, main.at(y), y, d.around(true), [
        [out, 0],
        [out, thin],
      ]);
  } else if (family === 'sail') {
    for (const body of bodies) weave(d, design, body);
  }
}

/** Whether the structure leaves room for a door in the middle of the sides at this height. */
export function hasDoor(design: Design, y: number): boolean {
  const { family, height } = design;
  if (family === 'lily') return y < height - 1;
  if (family !== 'exo') return true;
  const phase = (at: number): number => Math.cos(((at - BASE) / boneWave(height)) * TAU);
  return phase(y + 0.3) < 0.25 && phase(y + 2.4) < 0.25;
}

/** White bones that part and meet again, with eye-shaped openings between them. */
function bones(d: Draft, design: Design): void {
  const { palette, height, bodies } = design;
  const main = bodies[0]!;
  const lift = height - BASE;
  const count = d.by(16, 16, 16, 8);
  const base = main.at(BASE);
  const edge = measure(base);
  // Shares count from the middle of the street side, so that bones part there.
  const table = spaced(base, 256, (edge.at(0.5) / edge.length) * 256);
  const place = (share: number): number => {
    const at = (((share % 1) + 1) % 1) * 256;
    const i = Math.floor(at);
    const a = table[i]!;
    let b = table[(i + 1) % 256]!;
    if (b < a) b += 8;
    return a + (b - a) * (at - i);
  };
  const wave = boneWave(height);
  const crown = clamp(lift * 0.17, 9, 34);
  const end = height + crown;
  const spacing = edge.length / count;
  const pull = (y: number): number => (y > height ? (y - height) / crown : 0);
  const step = d.by(wave / 8, wave / 5, wave / 2, wave / 2);
  const heights = [
    ...levels(BASE - 0.4, height, step),
    ...levels(height, end, crown / d.by(7, 4, 2, 1)).slice(1),
  ];
  const plan = (y: number): Plan => {
    if (y <= height) return main.at(y);
    const t = pull(y);
    // The bones swell out and then close to a round bud above the roof garden.
    const roof = main.at(height);
    const shape = grow(roof, 1.1 * Math.sin(t * 2.4) - t * t * t * roof.hx * 0.7);
    const soft = Math.min(shape.hx, shape.hz) * 0.94;
    shape.corner += (soft - shape.corner) * t;
    shape.other = shape.corner;
    return shape;
  };
  const swing = 0.44;
  const along = (i: number, y: number): number => {
    const sway = Math.cos(((y - BASE) / wave) * TAU) * swing * (i % 2 ? 1 : -1);
    return place((i + 0.5 + sway) / count);
  };
  const strip = lightStrip(d, palette.glow, 0.85);
  ribs(d, {
    count: 4,
    heights,
    plan,
    along: (i, y) => along(Math.round((i * count) / 4), y),
    width: () => strip,
    proud: (_, y) => (y < BASE ? 0.2 : 1 - 0.25 * ((y - BASE) / lift)),
    points: 2,
  });
  frame(d, palette, false);
  ribs(d, {
    count,
    heights,
    plan,
    along,
    width: (_, y) => {
      const meet = Math.abs(Math.cos(((y - BASE) / wave) * TAU));
      const slim = 1 - 0.35 * ((y - BASE) / lift);
      return (
        Math.min(spacing * 0.5, (0.75 + 0.5 * meet) * slim) *
        d.by(1, 1, 1.05, 1.9) *
        (1 - 0.6 * pull(y))
      );
    },
    // Their feet dive into the beam above the arcade.
    proud: (_, y) => (y < BASE ? 0.15 : 0.95 - 0.25 * ((y - BASE) / lift)),
    free: openings(design),
  });
  // A ring holds the tips together.
  const tip = plan(end);
  const around = columns(1, d.by(4, 2, 1, 1));
  frame(d, palette, true);
  moulding(d, tip, end - 0.7, around, [
    [-0.2, 0],
    [0.95, 0.1],
    [0.95, 0.9],
    [-0.2, 1.1],
  ]);
  const thin = lightStrip(d, palette.glow, 0.9);
  if (d.lod < 3)
    moulding(d, tip, end + 0.05, around, [
      [0.98, 0.05 - thin],
      [0.98, 0.05],
    ]);
}

/** Diagonal net in front of the glass. */
function weave(d: Draft, design: Design, body: Body): void {
  const { palette } = design;
  const shape = body.at(body.y0);
  const edge = measure(shape);
  const count = Math.max(4, Math.round(edge.length / d.by(6.4, 6.4, 9, 11)));
  const table = spaced(shape, 256);
  const place = (share: number): number => {
    const at = (((share % 1) + 1) % 1) * 256;
    const i = Math.floor(at);
    const a = table[i]!;
    const b = i === 255 ? 8 : table[i + 1]!;
    return a + (b - a) * (at - i);
  };
  const { lean } = netOf(shape);
  const heights = levels(body.y0, body.y1, FLOOR * d.by(1.6, 3, 5, 5));
  frame(d, palette, false);
  for (const way of [1, -1])
    ribs(d, {
      count,
      heights,
      plan: body.at,
      along: (i, y) => place(i / count + way * (y - body.y0) * lean),
      width: () => d.by(0.46, 0.5, 0.75, 1),
      proud: () => (way > 0 ? 0.55 : 0.5) + d.by(0, 0, 0.15, 0.5),
      points: d.by(4, 3, 2, 2),
    });
  // Slab edges tie the net together.
  const step = d.by(2, 4, 8, 99);
  const around = d.by(columns(2, 5), columns(1, 3), columns(1, 1), columns(1, 1));
  d.use('ceramic', palette.accent, 0.1, 0.2);
  for (let y = body.y0 + FLOOR * step; y < body.y1 - 2; y += FLOOR * step)
    moulding(d, shape, y, around, [
      [0.2, 0],
      [0.2, d.by(0.3, 0.5, 0.9, 1.4)],
    ]);
}
