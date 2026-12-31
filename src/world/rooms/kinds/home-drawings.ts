import type { Random } from '../../random.ts';
import { cross, fine, rope, slab, strokes } from '../../street/craft.ts';
import type { Board } from '../../street/craft.ts';
import { wood } from '../../street/kinds.ts';
import { face } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { CORAL, flat, LEAF, matt, PLUM, shade, SKY, SUN, TEAL } from './home-things.ts';
import { hanging, onBoard, sheet } from './study-paper.ts';
import { MOTIFS } from './home-motifs.ts';
import type { Motif, Colour } from './home-motifs.ts';

/** What the children of the city draw with their crayons, and where it hangs. */

const PAPERS: readonly Vec3[] = [
  [0.94, 0.92, 0.85],
  [0.94, 0.92, 0.85],
  [0.9, 0.84, 0.68],
  [0.8, 0.87, 0.88],
];

/** A sheet with a drawing, `wide` metres broad. */
export function drawn(
  d: Draft,
  b: Board,
  motif: Motif,
  wide: number,
  paper: Vec3 = PAPERS[0]!,
): void {
  sheet(d, b, wide, wide * 0.74, paper);
  const at = onBoard(b);
  const n = cross(b.right, b.up);
  fine(d, () => {
    for (const [k, { tint, areas = [], lines = [] }] of (
      MOTIFS[motif] as readonly Colour[]
    ).entries()) {
      const lift = 0.0018 + k * 0.0005;
      matt(d, tint);
      for (const area of areas)
        face(
          d,
          area.map(([x, y]) => at(x * wide, y * wide, lift)),
          ...n,
        );
      strokes(d, { ...b, o: at(0, 0, lift) }, lines, wide * 0.009, wide);
    }
  });
}

/** Drawings on a wall behind x = 0, each held by a strip of coloured tape. */
export function gallery(
  x: number,
  z: number,
  turn: number,
  motifs: readonly (readonly [motif: Motif, at: number, y: number, wide: number])[],
): Piece {
  return {
    x,
    z,
    turn,
    draw(d, rng) {
      for (const [motif, at, y, wide] of motifs) {
        const board = hanging(0.004, y, at, rng.range(-0.05, 0.05));
        drawn(d, board, motif, wide, rng.pick(PAPERS));
        const spot = onBoard(board);
        matt(d, rng.pick(ACCENTS));
        const top = wide * 0.37;
        const [w, h] = [0.028, 0.011];
        d.quad(
          spot(-w, top - h, 0.008),
          spot(w, top - h, 0.008),
          spot(w, top + h, 0.008),
          spot(-w, top + h, 0.008),
        );
      }
    },
  };
}

/** Drawings on a cord between two places, held by pegs. */
export function drawingLine(
  d: Draft,
  rng: Random,
  a: Vec3,
  b: Vec3,
  motifs: readonly Motif[],
  wide = 0.3,
): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const at = (t: number): Vec3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - long * 0.14 * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ];
  rope(d);
  d.tube(
    Array.from({ length: 11 }, (_, k) => at(k / 10)),
    0.003,
    4,
  );
  const [dx, dz] = [(b[0] - a[0]) / long, (b[2] - a[2]) / long];
  motifs.forEach((motif, k) => {
    const [x, y, z] = at((k + 0.5) / motifs.length);
    const lean = rng.range(-0.04, 0.04);
    const [c, s] = [Math.cos(lean), Math.sin(lean)];
    const o: Vec3 = [x, y - wide * 0.36, z];
    const front: Board = { o, right: [dx * c, s, dz * c], up: [-dx * s, c, -dz * s] };
    drawn(d, front, motif, wide, PAPERS[k % PAPERS.length]);
    const back: Board = { o, right: [-dx * c, -s, -dz * c], up: front.up };
    sheet(d, back, wide, wide * 0.74, shade(PAPERS[k % PAPERS.length]!, 0.9), [0, 0, 0.0005]);
    wood(d, 0.4);
    for (const side of [-1, 1])
      slab(
        d,
        x + dx * side * wide * 0.35,
        y - 0.03,
        z + dz * side * wide * 0.35,
        0.006,
        y + 0.02,
        0.008,
        Math.atan2(dz, dx),
        flat,
      );
  });
}

/** Flags of cloth on a cord, for a birthday that nobody wants to end. */
export function bunting(
  d: Draft,
  a: Vec3,
  b: Vec3,
  count: number,
  tints: readonly Vec3[] = [CORAL, SUN, TEAL, SKY, PLUM, LEAF],
): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const at = (t: number): Vec3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - long * 0.2 * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ];
  rope(d);
  d.tube(
    Array.from({ length: 13 }, (_, k) => at(k / 12)),
    0.003,
    3,
  );
  const wide = 0.075;
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count;
    const [p, q, m] = [at(t - wide / long), at(t + wide / long), at(t)];
    const tip: Vec3 = [m[0], m[1] - 0.19, m[2]];
    const n: Vec3 = [-(b[2] - a[2]) / long, 0, (b[0] - a[0]) / long];
    d.use('fabric', tints[k % tints.length]!, 0.1, 0.05);
    face(d, [p, q, tip], ...n);
    face(d, [p, q, tip], -n[0], 0, -n[2]);
  }
}
