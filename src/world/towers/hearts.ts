import { Random } from '../random.ts';
import { bolt, fine, piece, plank, rod } from '../street/craft.ts';
import { crate, fruitCrate } from '../street/goods.ts';
import { grow as plant } from '../street/green.ts';
import { boards, brass, glow, shell, soil, warmLine, wood } from '../street/kinds.ts';
import { cushion } from '../street/landmarks.ts';
import {
  ball,
  bulb,
  curve,
  disc,
  drawLeaf,
  hoop,
  lathe,
  TAU,
  type Leaf,
} from '../street/shapes.ts';
import type { Vec3 } from '../surface.ts';
import type { Design, Terrace } from './design.ts';
import type { Draft, Tint } from './draft.ts';
import { distanceTo, locate, spot } from './shape.ts';
import { designVolumes, type Volume } from './volumes.ts';

/**
 * The middle of a sky garden: a pond with stepping stones, a tea house, an orchard, a small
 * observatory or a sculpture that turns in the wind. Where it stands follows from the form of the
 * tower alone, so that the picture, the walls for the player and the moving parts agree.
 */

export type HeartKind = 'pond' | 'tea' | 'orchard' | 'stars' | 'wind';

export interface Heart {
  kind: HeartKind;
  x: number;
  y: number;
  z: number;
  /** Radius that it fills. */
  r: number;
  /** Radius of the free floor around its middle. In large gardens flower beds take the rest. */
  room: number;
  /** Direction of the best view, as an angle in the frame of the lot. */
  turn: number;
  seed: number;
}

/** Smallest circle that a heart needs, and the largest that it uses. */
export const HEART_ROOM: Record<HeartKind, readonly [least: number, most: number]> = {
  pond: [1.7, 3.1],
  tea: [1.95, 2.6],
  orchard: [2, 3],
  stars: [1.5, 2.3],
  wind: [1.5, 2.2],
};
/** Height of the sculpture in the wind. */
export const WIND_TALL = 4.6;

const KINDS: readonly HeartKind[] = ['tea', 'pond', 'wind', 'orchard', 'stars'];

/** Free floor that stays around a heart, so that one can walk past it. */
const WALK = 1.05;
/** Free space around the place where people land. */
const LANDING = 1.7;
/** Half the width of the way from there to the edge and to the lift. */
const WAY = 0.95;

const s = spot();

/** Distance from a point to a line between two others. */
export function toLine(
  x: number,
  z: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const [dx, dz] = [bx - ax, bz - az];
  const t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1);
  const k = Math.min(1, Math.max(0, t));
  return Math.hypot(x - ax - dx * k, z - az - dz * k);
}

/** Distance from a point to an upright box, negative inside. */
function toBox(x: number, z: number, wall: Volume): number {
  const [c, n] = [Math.cos(wall.angle), Math.sin(wall.angle)];
  const [dx, dz] = [x - wall.x, z - wall.z];
  const a = Math.abs(dx * c + dz * n) - wall.depth / 2;
  const b = Math.abs(dz * c - dx * n) - wall.width / 2;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
}

/** How far the shaft of the lift stands before the tower, the same as in `createTowerLifts`. */
export function shaftOf(design: Design): number {
  let reach = 0;
  for (const { x, angle, width, depth } of designVolumes(design, 0, 0, 0, 0)) {
    const along = Math.abs(Math.cos(angle)) * depth + Math.abs(Math.sin(angle)) * width;
    reach = Math.max(reach, x + along / 2);
  }
  return reach + 1.4;
}

/**
 * Finds the largest free circle of a garden and what fills it. Small gardens have no heart.
 * `landings` are the places where people arrive, in the frame of the lot.
 */
export function heartOf(
  design: Design,
  index: number,
  landings: readonly { x: number; z: number }[],
  /** What the garden below has, so that no two neighbours are the same. */
  below?: HeartKind,
): Heart | undefined {
  const terrace: Terrace = design.terraces[index]!;
  const { outline, y, open, slab, headroom } = terrace;
  const lip = slab > 0 ? -0.04 : 0.2;
  if (Math.min(outline.hx, outline.hz) < 4) return undefined;
  const walls = designVolumes(design, 0, 0, 0, 0).filter(
    ({ bottom, top }) => bottom < y + 2.6 && top > y + 0.3,
  );
  const doors = [0.5, 2.5, 4.5, 6.5].map((q) => {
    const at = locate(outline, q, -1.6, s);
    return [at.x, at.z] as const;
  });
  const view = locate(outline, open, -1, s);
  const [vx, vz] = [view.x, view.z];
  const isRoof = y === design.height;
  const shaft = isRoof ? shaftOf(design) : 0;
  const room = (x: number, z: number): number => {
    let r = lip - 1.8 - WALK - distanceTo(outline, x, z);
    for (const wall of walls) r = Math.min(r, toBox(x, z, wall) - 0.9);
    for (const [dx, dz] of doors) r = Math.min(r, Math.hypot(dx - x, dz - z) - 1.9);
    for (const place of landings) {
      r = Math.min(r, Math.hypot(place.x - x, place.z - z) - LANDING);
      // The way to the edge with the view, where people take off
      r = Math.min(r, toLine(x, z, place.x, place.z, vx, vz) - WAY);
      // The cabin of the lift comes over the edge on the street side.
      if (isRoof) r = Math.min(r, toLine(x, z, place.x, place.z, shaft, 0) - WAY - 0.4);
    }
    return r;
  };
  let best = 0;
  let [bx, bz] = [0, 0];
  const steps = 9;
  for (let i = -steps; i <= steps; i++)
    for (let j = -steps; j <= steps; j++) {
      const x = outline.x + (i / steps) * outline.hx;
      const z = outline.z + (j / steps) * outline.hz;
      const r = room(x, z);
      if (r <= best + 1e-6) continue;
      best = r;
      [bx, bz] = [x, z];
    }
  // Gardens of one tower take turns, so that no two of them have the same heart.
  const first = new Random((design.seed ^ 0x4ea7) >>> 0).int(0, KINDS.length - 1);
  for (let k = 0; k < KINDS.length; k++) {
    const kind = KINDS[(first + index + k) % KINDS.length]!;
    const [least, most] = HEART_ROOM[kind];
    if (best < least || headroom < 6 || kind === below) continue;
    const seed = ((design.seed ^ (index * 7717 + 91)) >>> 0) % 100000;
    const turn = Math.atan2(vz - bz, vx - bx);
    return { kind, x: bx, y, z: bz, r: Math.min(best, most), room: best, turn, seed };
  }
  return undefined;
}

const CLOTH: readonly Tint[] = [
  [0.86, 0.42, 0.28],
  [0.24, 0.55, 0.56],
  [0.93, 0.72, 0.36],
  [0.5, 0.42, 0.64],
];

/** Draws a heart. `d` stands in its middle and looks to the view with +x. */
export function drawHeart(d: Draft, { kind, r, room, seed }: Heart): void {
  if (d.lod > 2) return;
  const rng = new Random(seed);
  if (d.lod < 2 && room > r + HALO + 0.65)
    halo(d, r + HALO, Math.min(room, r + HALO + 1), new Random(seed + 5));
  if (kind === 'pond') pond(d, r, rng);
  else if (kind === 'tea') teaHouse(d, r, rng);
  else if (kind === 'orchard') orchard(d, r, rng);
  else if (kind === 'stars') stars(d, r, rng);
  else wind(d, r, rng);
}

/** Free way between a heart and the flower beds around it. */
const HALO = 1.15;

/** Three bent flower beds around a heart, and a pattern in the floor between them. */
function halo(d: Draft, inner: number, outer: number, rng: Random): void {
  const mixes = [
    ['lavender', 'daisy', 'plume'],
    ['poppy', 'broom', 'daisy'],
    ['fern', 'lavender', 'hydrangea'],
  ] as const;
  const mix = rng.pick(mixes);
  const tint = rng.pick([
    [0.93, 0.88, 0.78],
    [0.82, 0.54, 0.4],
    [0.5, 0.66, 0.64],
  ] as const);
  // The gaps lie at the view, and at both sides of the way to it.
  const [span, middle] = [0.62, (inner + outer) / 2];
  for (let k = 0; k < 3; k++) {
    const centre = ((k + 0.5) / 3) * TAU;
    const n = d.by(10, 5, 1, 1);
    // From the inner kerb over the soil to the outer one. The ends are round.
    const across = d.lod === 0 ? 7 : 3;
    const lines = d.lod === 0 ? [0, 0, 0.14, 0.16, 0.84, 0.86, 1, 1] : [0, 0, 1, 1];
    const highs = d.lod === 0 ? [0, 0.3, 0.33, 0.25, 0.25, 0.33, 0.3, 0] : [0, 0.32, 0.32, 0];
    const at = (i: number, line: number, p: Float64Array): void => {
      const t = (i / n) * 2 - 1;
      const slim = Math.sqrt(Math.max(0.02, 1 - Math.abs(t) ** 7));
      const out = middle + (line - 0.5) * (outer - inner) * slim;
      const a = centre + t * span;
      p[0] = Math.cos(a) * out;
      p[2] = Math.sin(a) * out;
      p[3] = a * middle;
      p[4] = out;
    };
    const strip = (from: number, to: number): void =>
      d.grid(n, to - from, false, (i, j, p) => {
        at(i, lines[from + j]!, p);
        p[1] = highs[from + j]!;
      });
    d.use('ceramic', tint, 0.15, 0.3);
    if (d.lod === 0) {
      strip(0, 3);
      strip(4, across);
      soil(d);
      strip(3, 4);
    } else {
      strip(0, 1);
      strip(2, 3);
      soil(d);
      strip(1, 2);
    }
    // The kerb is closed at both ends.
    d.use('ceramic', tint, 0.15, 0.3);
    for (const end of [0, n])
      d.grid(1, 1, false, (i, j, p) => {
        at(end, end ? i : 1 - i, p);
        p[1] = j ? 0.32 : 0;
      });
    const plants = Math.round((span * 2 * middle) / 0.62);
    for (let i = 0; i < plants; i++) {
      const a = centre + (((i + 0.5) / plants) * 2 - 1) * (span - 0.06);
      const off = middle + rng.range(-0.14, 0.14);
      const kind = mix[(i + k) % 3]!;
      plant(d, rng, kind, Math.cos(a) * off, 0.24, Math.sin(a) * off, rng.range(0.44, 0.66));
    }
    for (const side of [-1, 0, 1]) {
      const a = centre + side * span * 0.66;
      const half = span * 0.34 * outer;
      d.barrier(
        Math.cos(a) * middle,
        Math.sin(a) * middle,
        a,
        (outer - inner) / 2,
        half,
        0,
        0.32,
        true,
      );
    }
  }
  if (d.lod === 0)
    fine(d, () => {
      // Three rings of tiles and brass rays lie in the floor.
      const ring = (from: number, to: number, y: number): void =>
        d.grid(48, 1, true, (i, j, p) => {
          const a = -((i % 48) / 48) * TAU;
          const q = j ? from : to;
          p[0] = Math.cos(a) * q;
          p[1] = y;
          p[2] = Math.sin(a) * q;
          p[3] = p[0];
          p[4] = p[2];
        });
      d.use('mosaic', tint, 0.2, 0.3);
      ring(inner - 0.42, inner - 0.2, 0.007);
      d.use('brass', [1, 0.86, 0.62], 0.2, 0.3);
      ring(inner - 0.16, inner - 0.13, 0.008);
      ring(inner - 0.49, inner - 0.46, 0.008);
    });
}

/** Seeds from here on show a pool in the shader of the windows, see `windowRoom`. */
const POOL = 8;

/** Round water. The shader needs its uv in metres from its own middle, or it draws a window. */
function water(
  d: Draft,
  x: number,
  y: number,
  z: number,
  r: number,
  sides: number,
  rows: number,
  light: number,
): void {
  d.use('window', [1, 1, 1], 0, POOL + r, light);
  d.grid(sides, rows, true, (i, j, p) => {
    const a = -((i % sides) / sides) * TAU;
    const q = r * (1 - j / rows);
    p[3] = Math.cos(a) * q;
    p[4] = Math.sin(a) * q;
    p[0] = x + p[3];
    p[1] = y;
    p[2] = z + p[4];
  });
}

function pond(d: Draft, r: number, rng: Random): void {
  if (d.lod > 1) return;
  const sides = d.by(28, 12, 8, 8);
  shell(d, 0.3);
  lathe(
    d,
    0,
    0,
    d.lod === 0
      ? [
          [r, 0],
          [r + 0.02, 0.24],
          [r - 0.03, 0.31],
          [r - 0.3, 0.33],
          [r - 0.36, 0.28],
          [r - 0.38, 0.12],
        ]
      : [
          [r, 0],
          [r, 0.32],
          [r - 0.36, 0.32],
          [r - 0.38, 0.12],
        ],
    sides,
  );
  // Eight low walls, so that one can step over the rim and wade through the water.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const at = r - 0.18;
    d.barrier(Math.cos(a) * at, Math.sin(a) * at, a, 0.18, r * 0.4, 0, 0.31, true);
  }
  const wet = r - 0.37;
  water(d, 0, 0.2, 0, wet, sides, d.by(2, 1, 1, 1), 0.2);
  // Flat stones lead through the water in a soft bend.
  const count = Math.max(3, Math.round((wet * 2) / 0.78));
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count;
    const [x, z] = [wet * 0.94 * (1 - 2 * t), 0.42 * wet * Math.sin(t * Math.PI)];
    const wide = 0.3 + 0.05 * Math.sin(k * 2.3);
    d.use('limestone', [0.92, 0.9, 0.84], 0.4, 0.2 + k * 0.1);
    if (d.lod > 0) disc(d, x, 0.31, z, wide, 5);
    else
      lathe(
        d,
        x,
        z,
        [
          [wide * 0.86, 0.1],
          [wide, 0.27],
          [wide * 0.92, 0.31],
          [0, 0.315],
        ],
        11,
        { plain: true },
      );
    d.barrier(x, z, 0, wide * 0.8, wide * 0.8, 0, 0.31, true);
  }
  if (d.lod > 0) return;
  // A bowl of brass lets the water run over its rim. It stands beside the stones.
  const [bx, bz] = [0, -wet * 0.42];
  fine(d, () => {
    brass(d);
    lathe(
      d,
      bx,
      bz,
      [
        [0.05, 0.1],
        [0.04, 0.5],
        [0.2, 0.6],
        [0.3, 0.72],
        [0.28, 0.73],
        [0.16, 0.66],
      ],
      14,
      { plain: true },
    );
    water(d, bx, 0.705, bz, 0.275, 14, 1, 0.6);
    // A lit ring below the rim
    warmLine(d);
    d.tube(hoop(0, 0.235, 0, r + 0.012, 28), 0.012, 3);
    // Water lilies with one open flower
    for (let k = 0; k < 9; k++) {
      const a = rng.range(0, TAU);
      const q = wet * rng.range(0.45, 0.88);
      const [x, z] = [Math.cos(a) * q, Math.sin(a) * q];
      if (Math.abs(z - 0.42 * wet * Math.cos((x / wet) * 1.5)) < 0.42) continue;
      const wide = rng.range(0.11, 0.2);
      d.use('ceramic', [0.2, 0.42 + rng.range(0, 0.16), 0.14], 0.3, 0.2);
      const start = rng.range(0, TAU);
      d.grid(
        10,
        1,
        false,
        (i, j, p) => {
          const b = start - (i / 10) * TAU * 0.92;
          p[0] = x + Math.cos(b) * wide * (1 - j);
          p[1] = 0.212 + (1 - j) * 0.006;
          p[2] = z + Math.sin(b) * wide * (1 - j);
          p[3] = i * 0.05;
          p[4] = j * 0.2;
        },
        (_, j) => (j ? [0.3, 0.5, 0.2] : [0.16, 0.4, 0.13]),
      );
      if (k % 3) continue;
      for (let m = 0; m < 6; m++)
        petal(d, [x, 0.22, z], (m / 6) * TAU, 0.1, k ? [1, 0.72, 0.8] : [1, 0.95, 0.86]);
      glow(d);
      ball(d, x, 0.245, z, 0.018, 5);
    }
  });
  for (let k = 0; k < 3; k++) {
    const a = Math.PI * 1.25 + k * 0.42;
    const at = wet * 0.86;
    plant(d, rng, 'reed', Math.cos(a) * at, 0.12, Math.sin(a) * at, rng.range(0.38, 0.52));
  }
  d.barrier(bx, bz, 0, 0.2, 0.2, 0, 0.73, false);
}

/** One petal of a small flower. */
function petal(d: Draft, [x, y, z]: Vec3, angle: number, long: number, tint: Tint): void {
  const leaf: Leaf = { x, y, z, angle, length: long, width: long * 0.62, rise: 0.02, tip: 0.05 };
  const paint = (): void => void d.use('ceramic', tint, 0.05, 0.3);
  drawLeaf(d, leaf, 2, 2, 0.002, paint, paint);
}

/** Round roof of solar leaves over a low table. */
function teaHouse(d: Draft, r: number, rng: Random): void {
  const posts = 6;
  const foot = r - 0.22;
  const top = 2.75;
  const eaves = r + 0.18;
  // Roof: every leaf spans from the ring in the middle to the eaves.
  const leaves = d.by(12, 6, 6, 6);
  const cloth = rng.pick(CLOTH);
  for (let k = 0; k < leaves; k++) {
    const low = k % 2 && d.lod === 0;
    const leaf: Leaf = {
      x: 0,
      y: top + (low ? 0.46 : 0.58),
      z: 0,
      angle: ((k + 0.5) / leaves) * TAU,
      length: eaves + (low ? 0.05 : 0),
      width: ((TAU * eaves) / leaves) * (d.lod === 0 ? 1.7 : 1.5),
      rise: -0.1,
      tip: low ? -0.34 : -0.4,
      cup: -0.07,
    };
    drawLeaf(
      d,
      leaf,
      d.by(2, 1, 1, 1),
      d.by(4, 2, 1, 1),
      0.035,
      () => d.use('solar', [1, 1.05, 1.08], 0.08, 0.5),
      () => d.use('fabric', k % 2 ? cloth : [0.95, 0.88, 0.74], 0.1, 0.2),
    );
  }
  if (d.lod > 1) return;
  // Posts that bend towards the middle like young trees
  for (let k = 0; k < posts; k++) {
    const a = (k / posts) * TAU + TAU / 12;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    wood(d, k * 0.15);
    const line: Vec3[] = [
      [foot, 0],
      [foot * 1.02, 1.1],
      [foot * 0.94, 2],
      [foot * 0.62, top + 0.12],
      [0.2, top + 0.5],
    ].map(([out, up]) => [c * out!, up!, n * out!]);
    d.tube(
      d.lod === 0 ? curve(line, 9) : line.filter((_, i) => i !== 1 && i !== 2),
      (t) => 0.065 - t * 0.028,
      d.by(6, 3, 3, 3),
    );
    d.barrier(c * foot, n * foot, a, 0.08, 0.08, 0, 2.2, false);
  }
  boards(d);
  const deck = r - 0.05;
  lathe(
    d,
    0,
    0,
    [
      [deck, 0],
      [deck, 0.1],
      [deck - 0.05, 0.13],
    ],
    d.by(24, 10, 8, 8),
    { plain: true },
  );
  // Flat, so that its boards run straight
  disc(d, 0, 0.13, 0, deck - 0.05, d.by(24, 10, 8, 8));
  for (const turn of [0, Math.PI / 4])
    d.barrier(0, 0, turn, deck * 0.92, deck * 0.38, 0, 0.13, true);
  for (const turn of [0, Math.PI / 4])
    d.barrier(0, 0, turn, deck * 0.38, deck * 0.92, 0, 0.13, true);
  if (d.lod > 0) return;
  const y = 0.13;
  fine(d, () => {
    warmLine(d);
    d.tube(hoop(0, 0.06, 0, deck + 0.012, 24), 0.012, 3);
    // Ring that holds the leaves, with a lantern below
    brass(d);
    d.tube(hoop(0, top + 0.5, 0, 0.24, 14), 0.035, 5);
    rod(d, [0, top + 0.5, 0], [0, 2.3, 0], 0.008, 4);
    d.use('emissive', [1, 0.74, 0.42], 0, 0.7);
    ball(d, 0, 2.14, 0, 0.17, 10, 0.86);
    brass(d);
    d.tube(hoop(0, 2.14, 0, 0.174, 14), 0.008, 4);
    // Low table with a pot of tea
    wood(d, 0.5);
    lathe(
      d,
      0,
      0,
      [
        [0.16, y],
        [0.1, y + 0.1],
        [0.13, y + 0.24],
        [0.5, y + 0.28],
        [0.52, y + 0.3],
        [0.5, y + 0.325],
        [0, y + 0.325],
      ],
      18,
      { plain: true },
    );
    const table = y + 0.325;
    d.use('ceramic', rng.pick(CLOTH), 0.05, 0.3);
    lathe(
      d,
      0.08,
      0.05,
      [
        [0.05, table],
        [0.095, table + 0.05],
        [0.085, table + 0.11],
        [0.03, table + 0.14],
        [0.012, table + 0.17],
        [0, table + 0.172],
      ],
      12,
      { plain: true },
    );
    rod(d, [0.16, table + 0.06, 0.09], [0.24, table + 0.12, 0.13], 0.012, 5);
    shell(d, 0.2);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.5;
      const [x, z] = [Math.cos(a) * 0.36, Math.sin(a) * 0.36];
      lathe(
        d,
        x,
        z,
        [
          [0.022, table],
          [0.045, table + 0.05],
          [0.04, table + 0.05],
          [0.02, table + 0.03],
        ],
        8,
        { plain: true },
      );
    }
    // Cushions around it, and paper birds on strings at the eaves
    const first = rng.int(0, 3);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.35 + rng.range(-0.1, 0.1);
      d.use('fabric', CLOTH[(first + k) % 4]!, 0.1, 0.05);
      cushion(d, [Math.cos(a) * 0.98, y + 0.005, Math.sin(a) * 0.98], -a, 0.24, 0.09);
    }
    for (let k = 0; k < posts; k++) {
      const a = (k / posts) * TAU;
      const [x, z] = [Math.cos(a) * (eaves - 0.35), Math.sin(a) * (eaves - 0.35)];
      d.use('plaster', [0.72, 0.56, 0.36], 0.2, 0.4);
      rod(d, [x, top + 0.16, z], [x, top - 0.28, z], 0.004, 3);
      glow(d);
      bulb(d, x, top - 0.33, z, 0.05, 1.2);
    }
  });
  d.barrier(0, 0, 0, 0.42, 0.42, 0, y + 0.325, false);
}

/** Small fruit trees in tubs around a bench, with a ladder and a full crate. */
function orchard(d: Draft, r: number, rng: Random): void {
  if (d.lod > 1) {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.4;
      plant(d, rng, 'citrus', Math.cos(a) * r * 0.6, 0.4, Math.sin(a) * r * 0.6, 0.6);
    }
    return;
  }
  const tubs = r > 2.5 ? 4 : 3;
  const at = r - 0.62;
  for (let k = 0; k < tubs; k++) {
    const a = (k / tubs) * TAU + 0.4;
    const [x, z] = [Math.cos(a) * at, Math.sin(a) * at];
    d.use('ceramic', k % 2 ? [0.93, 0.88, 0.78] : [0.8, 0.5, 0.36], 0.15, 0.3);
    lathe(
      d,
      x,
      z,
      d.lod === 0
        ? [
            [0.42, 0],
            [0.54, 0.24],
            [0.56, 0.44],
            [0.5, 0.48],
            [0.46, 0.44],
          ]
        : [
            [0.42, 0],
            [0.55, 0.46],
          ],
      d.by(16, 7, 5, 5),
      { plain: true },
    );
    soil(d);
    disc(d, x, 0.44, z, 0.48, d.by(12, 7, 5, 5));
    plant(d, rng, 'citrus', x, 0.44, z, rng.range(0.56, 0.7), rng.range(0.92, 1.08));
    d.barrier(x, z, a, 0.42, 0.42, 0, 0.46, false);
    if (d.lod === 0)
      plant(d, rng, rng.pick(['daisy', 'lavender'] as const), x + 0.22, 0.44, z + 0.18, 0.36);
  }
  // Round bench without a back in the middle, around a bowl of herbs
  const seats = d.by(22, 8, 6, 6);
  shell(d, 0.4);
  lathe(
    d,
    0,
    0,
    [
      [0.44, 0],
      [0.38, 0.3],
      [0.5, 0.4],
    ],
    seats,
    { plain: true },
  );
  wood(d, 0.35);
  lathe(
    d,
    0,
    0,
    [
      [0.72, 0.4],
      [0.74, 0.44],
      [0.7, 0.465],
      [0.36, 0.465],
      [0.34, 0.4],
    ],
    seats,
    { plain: true },
  );
  soil(d);
  disc(d, 0, 0.42, 0, 0.35, d.by(12, 6, 5, 5));
  if (d.lod === 0) plant(d, rng, 'lavender', 0, 0.4, 0, 0.55);
  for (const turn of [0, Math.PI / 4]) d.barrier(0, 0, turn, 0.6, 0.6, 0, 0.46, true);
  if (d.lod > 0) return;
  fine(d, () => {
    // A brass inlay joins the tubs on the floor.
    d.use('brass', [1, 0.86, 0.62], 0.2, 0.3);
    lathe(
      d,
      0,
      0,
      [
        [at + 0.03, 0.006],
        [at - 0.03, 0.006],
      ],
      32,
      { plain: true },
    );
    // Ladder with a basket of oranges beside it
    const a = 0.4 + (0.5 / tubs) * TAU;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const on = (out: number, up: number, side: number): Vec3 => [
      c * out - n * side,
      up,
      n * out + c * side,
    ];
    for (const side of [-1, 1]) {
      wood(d, 0.3 + side * 0.1);
      plank(d, on(at - 0.3, 0, side * 0.24), on(at + 0.05, 1.7, side * 0.15), 0.045, 0.03, [
        c,
        0,
        n,
      ]);
      plank(d, on(at + 0.42, 0, side * 0.24), on(at + 0.07, 1.68, side * 0.15), 0.04, 0.025, [
        c,
        0,
        n,
      ]);
    }
    for (let k = 0; k < 5; k++) {
      const t = (k + 1) / 6;
      wood(d, 0.5 + k * 0.07);
      plank(
        d,
        on(at - 0.3 + 0.35 * t, 1.7 * t, -0.23 + 0.08 * t),
        on(at - 0.3 + 0.35 * t, 1.7 * t, 0.23 - 0.08 * t),
        0.09,
        0.022,
      );
    }
    const crateAt = (p: number, up: number, q: number): Vec3 => on(at + 0.12 + p, up, 0.62 + q);
    crate(d, crateAt, 0.17, 0.25, 0.16, 0.95);
    fruitCrate(d, rng, crateAt, 0.17, 0.25);
    d.use('ceramic', [1, 0.5, 0.1], 0.1, 0.3);
    for (let k = 0; k < 5; k++) {
      const b = rng.range(0, TAU);
      const q = rng.range(1, at * 0.9);
      bulb(d, Math.cos(b) * q, 0.045, Math.sin(b) * q, 0.045);
    }
  });
  const a = 0.4 + (0.5 / tubs) * TAU;
  d.barrier(Math.cos(a) * at, Math.sin(a) * at, a, 0.3, 0.24, 0, 1.5, false);
}

/** Telescope on a round mount, on a dark floor that shows the sky, with a curved bench. */
function stars(d: Draft, r: number, rng: Random): void {
  if (d.lod > 1) return;
  const floor = 0.08;
  const sides = d.by(32, 12, 8, 8);
  shell(d, 0.3);
  lathe(
    d,
    0,
    0,
    [
      [r, 0],
      [r, floor],
      [r - 0.02, floor + 0.015],
      [r - 0.11, floor + 0.015],
      [r - 0.12, floor],
    ],
    sides,
  );
  d.use('ceramic', [0.05, 0.1, 0.19], 0.12, 0.3);
  disc(d, 0, floor, 0, r - 0.12, sides);
  for (const turn of [0, Math.PI / 4]) d.barrier(0, 0, turn, r * 0.7, r * 0.7, 0, floor, true);
  // Round pier with a wheel that turns the mount
  shell(d, 0.4);
  lathe(
    d,
    0,
    0,
    d.lod === 0
      ? [
          [0.44, floor],
          [0.42, 0.2],
          [0.24, 0.3],
          [0.19, 0.7],
          [0.27, 0.86],
          [0.27, 0.95],
          [0, 0.96],
        ]
      : [
          [0.42, floor],
          [0.2, 0.95],
        ],
    d.by(18, 6, 5, 5),
  );
  d.barrier(0, 0, 0, 0.34, 0.34, 0, 1.5, false);
  // The tube is short and wide, open at its end, and points over the edge high into the sky.
  const [cu, su] = [Math.cos(0.66), Math.sin(0.66)];
  const on = (t: number, side = 0, off = 0): Vec3 => [
    cu * t - su * off,
    1.52 + su * t + cu * off,
    side,
  ];
  const teal = rng.chance(0.5);
  const round = d.by(18, 6, 4, 4);
  /** Turned part along the barrel: distance from its middle and radius. */
  const turned = (profile: readonly (readonly [t: number, r: number])[]): void => {
    d.grid(round, profile.length - 1, true, (i, j, p) => {
      const a = ((i % round) / round) * TAU;
      const [t, wide] = profile[j]!;
      const [x, y, z] = on(t, -Math.cos(a) * wide, Math.sin(a) * wide);
      p[0] = x;
      p[1] = y;
      p[2] = z;
      p[3] = a * 0.24;
      p[4] = t;
    });
  };
  d.use('ceramic', teal ? [0.12, 0.38, 0.42] : [0.93, 0.92, 0.88], 0.06, 0.3);
  turned([
    [-0.62, 0.23],
    [0.72, 0.23],
  ]);
  brass(d);
  if (d.lod > 0) {
    turned([
      [0.72, 0.25],
      [0.84, 0.25],
      [0.8, 0.001],
    ]);
    return;
  }
  turned([
    [0.72, 0.23],
    [0.72, 0.262],
    [0.84, 0.262],
    [0.84, 0.225],
    [0.74, 0.215],
  ]);
  turned([
    [-0.76, 0.1],
    [-0.72, 0.2],
    [-0.66, 0.255],
    [-0.58, 0.255],
    [-0.58, 0.23],
  ]);
  d.use('iron', [0.05, 0.05, 0.06], 0.1, 0.3);
  turned([
    [0.76, 0.216],
    [0.2, 0.2],
    [0.2, 0.001],
  ]);
  turned([
    [-0.76, 0.001],
    [-0.76, 0.1],
  ]);
  fine(d, () => {
    brass(d);
    for (const t of [-0.3, 0.3])
      turned([
        [t - 0.03, 0.231],
        [t - 0.028, 0.247],
        [t + 0.028, 0.247],
        [t + 0.03, 0.231],
      ]);
    // Mirror behind a cross of thin wires, and a line of light around the opening
    d.use('window', [0.75, 0.88, 1], 0.02, 0.4);
    turned([
      [0.21, 0.17],
      [0.212, 0.001],
    ]);
    d.use('iron', [0.12, 0.12, 0.13], 0.2, 0.3);
    rod(d, on(0.78, -0.22), on(0.78, 0.22), 0.004, 4);
    rod(d, on(0.78, 0, -0.22), on(0.78, 0, 0.22), 0.004, 4);
    rod(d, on(0.74), on(0.82), 0.05, 10);
    warmLine(d);
    d.tube(
      Array.from({ length: 25 }, (_, i) => {
        const a = ((i % 24) / 24) * TAU;
        return on(0.845, Math.cos(a) * 0.243, Math.sin(a) * 0.243);
      }),
      0.006,
      4,
    );
    // Eyepiece at the side of the far end, with a finder above it
    brass(d);
    d.tube(
      [on(-0.42, 0.22), on(-0.42, 0.34), on(-0.42, 0.35), on(-0.42, 0.42)],
      (t) => (t < 0.5 ? 0.045 : 0.032),
      10,
    );
    d.tube(
      [on(-0.5, 0, 0.31), on(0.02, 0, 0.31), on(0.03, 0, 0.31), on(0.12, 0, 0.31)],
      (t) => (t < 0.5 ? 0.03 : 0.045),
      9,
    );
    for (const t of [-0.38, -0.08]) d.tube([on(t, 0, 0.23), on(t, 0, 0.3)], 0.01, 4);
    // Fork, axle and the wheels for the hands
    for (const side of [-1, 1]) {
      shell(d, 0.4);
      piece(d, [0, 1.24, side * 0.3], [0, 1, 0], [1, 0, 0], [0.34, 0.1, 0.028], { bevel: 0.014 });
      brass(d);
      bolt(d, [0, 1.52, side * 0.33], [0, 0, side], 0.07, 0.03);
    }
    d.tube(hoop(0, 1.52, -0.4, 0.17, 20, [1, 0, 0], [0, 1, 0]), 0.011, 5);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      const [c, n] = [Math.cos(a) * 0.17, Math.sin(a) * 0.17];
      rod(d, [-c, 1.52 - n, -0.4], [c, 1.52 + n, -0.4], 0.006, 4);
    }
    rod(d, [0, 1.52, -0.34], [0, 1.52, -0.42], 0.022, 7);
    // Constellations of brass and light on the dark floor
    d.use('brass', [1, 0.88, 0.62], 0.1, 0.3);
    /** Flat strip along a part of a circle. */
    const inlay = (from: number, to: number, steps: number): void =>
      d.grid(steps, 1, true, (i, j, p) => {
        const a = -((i % steps) / steps) * TAU;
        const q = j ? from : to;
        p[0] = Math.cos(a) * q;
        p[1] = floor + 0.003;
        p[2] = Math.sin(a) * q;
      });
    inlay(r - 0.205, r - 0.195, 40);
    inlay(r * 0.45 - 0.004, r * 0.45 + 0.004, 28);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU;
      const [c, n] = [Math.cos(a), Math.sin(a)];
      const [from, to, w] = [r - (k % 6 ? 0.26 : 0.36), r - 0.205, 0.006];
      const y = floor + 0.003;
      d.quad(
        [c * from + n * w, y, n * from - c * w],
        [c * from - n * w, y, n * from + c * w],
        [c * to - n * w, y, n * to + c * w],
        [c * to + n * w, y, n * to - c * w],
      );
    }
    for (let sign = 0; sign < 3; sign++) {
      const start = -0.95 + sign * 0.85;
      const points = Array.from({ length: 5 }, (_, i) => {
        const a = start + i * 0.17 + rng.range(-0.05, 0.05);
        const q = r * (0.56 + 0.18 * Math.sin(i * 2.4 + sign * 2));
        return [Math.cos(a) * q, Math.sin(a) * q] as const;
      });
      for (const [i, [x, z]] of points.entries()) {
        d.use('emissive', [0.95, 0.9, 0.7], 0, 0.6);
        disc(d, x, floor + 0.007, z, i % 2 ? 0.024 : 0.036, 7);
        const next = points[i + 1];
        if (!next) continue;
        d.use('brass', [1, 0.88, 0.62], 0.1, 0.3);
        plank(d, [x, floor + 0.003, z], [next[0], floor + 0.003, next[1]], 0.01, 0.003);
      }
    }
    d.use('emissive', [0.8, 0.88, 1], 0, 0.5);
    for (let k = 0; k < 26; k++) {
      const a = rng.range(0, TAU);
      const q = r * rng.range(0.32, 0.86);
      disc(d, Math.cos(a) * q, floor + 0.005, Math.sin(a) * q, rng.range(0.006, 0.013), 5);
    }
  });
  // Curved bench behind the telescope
  const back = r - 0.32;
  const seat = (profile: readonly (readonly [number, number])[], from: number, to: number): void =>
    d.grid(12, profile.length - 1, false, (i, j, p) => {
      const a = to + ((from - to) * i) / 12;
      const [out, up] = profile[j]!;
      p[0] = Math.cos(a) * (back + out);
      p[1] = up;
      p[2] = Math.sin(a) * (back + out);
      p[3] = a * back;
      p[4] = out + up;
    });
  wood(d, 0.4);
  seat(
    [
      [0.2, 0.38],
      [0.21, 0.44],
      [-0.2, 0.44],
      [-0.21, 0.38],
    ],
    Math.PI - 0.9,
    Math.PI + 0.9,
  );
  shell(d, 0.2);
  seat(
    [
      [0.13, floor],
      [0.13, 0.4],
    ],
    Math.PI - 0.85,
    Math.PI + 0.85,
  );
  d.grid(12, 1, false, (i, j, p) => {
    const a = Math.PI - 0.85 + (1.7 * i) / 12;
    p[0] = Math.cos(a) * (back - 0.12);
    p[1] = j ? 0.4 : floor;
    p[2] = Math.sin(a) * (back - 0.12);
  });
  for (const a of [Math.PI - 0.6, Math.PI, Math.PI + 0.6])
    d.barrier(Math.cos(a) * back, Math.sin(a) * back, a, 0.2, back * 0.3, 0, 0.44, true);
}

/** Foot and spindle of the sculpture. The rings are moved by the renderer, see `WindView`. */
function wind(d: Draft, r: number, rng: Random): void {
  if (d.lod > 1) return;
  const bed = Math.min(r - 0.35, 1.35);
  shell(d, 0.5);
  lathe(
    d,
    0,
    0,
    d.lod === 0
      ? [
          [bed, 0],
          [bed + 0.03, 0.3],
          [bed - 0.05, 0.38],
          [bed - 0.2, 0.38],
          [bed - 0.24, 0.3],
        ]
      : [
          [bed, 0],
          [bed, 0.38],
          [bed - 0.2, 0.36],
        ],
    d.by(24, 9, 8, 8),
  );
  soil(d);
  disc(d, 0, 0.31, 0, bed - 0.2, d.by(16, 9, 8, 8));
  for (const turn of [0, Math.PI / 4]) d.barrier(0, 0, turn, bed * 0.76, bed * 0.76, 0, 0.38, true);
  brass(d);
  d.tube(
    [
      [0, 0.3, 0],
      [0, WIND_TALL * 0.5, 0],
      [0, WIND_TALL, 0],
    ],
    (t) => 0.06 - t * 0.04,
    d.by(7, 3, 3, 3),
  );
  d.barrier(0, 0, 0, 0.12, 0.12, 0, WIND_TALL, false);
  if (d.lod > 0) return;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + rng.range(-0.15, 0.15);
    const at = (bed - 0.45) * rng.range(0.8, 1);
    const kind = k % 2 ? 'plume' : rng.pick(['lavender', 'daisy'] as const);
    plant(d, rng, kind, Math.cos(a) * at, 0.3, Math.sin(a) * at, rng.range(0.42, 0.55));
  }
  fine(d, () => {
    warmLine(d);
    d.tube(hoop(0, 0.27, 0, bed + 0.04, 24), 0.012, 3);
  });
}
