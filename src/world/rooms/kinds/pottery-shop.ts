import type { Random } from '../../random.ts';
import { fine, orb, slab } from '../../street/craft.ts';
import { blooms, coil } from '../../street/goods.ts';
import { wood } from '../../street/kinds.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { sheaf } from './bakery-things.ts';
import {
  BISQUE,
  CREAM,
  glazeAt,
  mixed,
  plinth,
  shade,
  vessel,
  type Shape,
  type Skin,
} from './pottery-things.ts';

/** The corner of the pottery where people find something for their table. */

const skinOf = (rng: Random, t: number, light = rng.range(0.4, 0.66)): Skin => {
  const glaze = glazeAt(t, light);
  const kind = rng.next();
  if (kind < 0.3) return { clay: BISQUE, glaze, second: CREAM };
  if (kind < 0.5) return { clay: BISQUE, glaze: CREAM, second: glaze };
  return { clay: BISQUE, glaze, second: shade(glaze, 0.7) };
};

/** Shelf with much room around each piece. The colours change from one side to the other. */
export function showcase(x: number, z: number, turn: number, half: number): Piece {
  const [deep, tall] = [0.36, 2.1];
  const levels = [0.42, 0.9, 1.34, 1.74];
  const parts = Math.round((half * 2) / 0.84);
  const singles: readonly Shape[] = ['vase', 'moon', 'bottle', 'jug', 'pot', 'jar'];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep / 2, hz: half, top: tall },
    draw(d, rng) {
      const back = -deep / 2 + 0.012;
      d.use('plaster', [0.99, 0.95, 0.88], 0.05, 0.3);
      d.quad([back, 0.42, half], [back, 0.42, -half], [back, tall, -half], [back, tall, half]);
      // Closed doors below, open fields above
      d.use('beam', [0.96, 0.74, 0.52], 0.12, 0.3);
      for (let k = 0; k <= parts; k++)
        slab(d, 0, 0.06, -half + (k / parts) * half * 2, deep / 2, tall, 0.014, 0, { shift: k });
      for (const y of [...levels, tall])
        slab(d, 0, y - 0.028, 0, deep / 2 + 0.004, y, half + 0.014);
      d.use('beam', [0.6, 0.44, 0.32], 0.12, 0.5);
      slab(d, -0.02, 0, 0, deep / 2 - 0.03, 0.07, half);
      const wide = half / parts;
      for (let k = 0; k < parts; k++) {
        const mid = -half + (k * 2 + 1) * wide;
        for (const s of [-1, 1]) {
          wood(d, (k * 0.3 + s * 0.1 + 0.2) % 1);
          slab(d, deep / 2 - 0.008, 0.08, mid + (s * wide) / 2, 0.01, 0.385, wide / 2 - 0.012, 0, {
            shift: k + s,
          });
          d.use('ceramic', glazeAt((k + 0.5) / parts, 0.5), 0.05, 0.3);
          orb(d, deep / 2 + 0.018, 0.25, mid + s * 0.05, 0.016, { sides: 7, rows: 4 });
        }
        fine(d, () => {
          for (const [i, y] of levels.entries())
            field(d, rng, (k + i * 2) % 5, y, mid, wide, (k + 0.5) / parts, singles);
        });
      }
    },
  };
}

/** What stands in one field of the showcase. */
function field(
  d: Draft,
  rng: Random,
  kind: number,
  y: number,
  mid: number,
  wide: number,
  hue: number,
  singles: readonly Shape[],
): void {
  const near = (): number => Math.min(1, Math.max(0, hue + rng.range(-0.1, 0.1)));
  if (kind === 0 || kind === 3) {
    for (const [k, b] of [-0.24, 0, 0.23].entries())
      vessel(
        d,
        singles[(k + rng.int(0, 5)) % singles.length]!,
        [rng.range(-0.03, 0.04), y, mid + b],
        rng.range(0.78, 1),
        skinOf(rng, near()),
        { sides: 12, angle: 1.2, open: y < 1.3 },
      );
  } else if (kind === 1) {
    for (const b of [-0.22, 0.02])
      for (let k = 0; k < 4; k++)
        vessel(d, 'bowl', [0.02, y + k * 0.034, mid + b], 0.95, skinOf(rng, near()), {
          sides: 13,
          open: k === 3,
        });
    vessel(d, 'jug', [0, y, mid + 0.24], 0.95, skinOf(rng, near()), { sides: 14, angle: 1.1 });
  } else if (kind === 2) {
    for (let k = 0; k < 8; k++)
      vessel(
        d,
        'cup',
        [-0.06 + (k % 2) * 0.13, y, mid - wide + 0.13 + (k >> 1) * 0.17],
        1,
        skinOf(rng, near()),
        { sides: 10, angle: 0.9, open: y < 1.5 },
      );
  } else {
    // Plates that lean on the back
    for (const [k, b] of [-0.23, 0.04, 0.27].entries()) {
      const r = k === 1 ? 0.15 : 0.115;
      standingPlate(
        d,
        [-0.1, y + r * 0.97, mid + b],
        r,
        glazeAt(near(), 0.55),
        k === 1 ? CREAM : glazeAt(near(), 0.85),
      );
    }
  }
}

function standingPlate(d: Draft, [x, y, z]: Vec3, r: number, rim: Vec3, ground: Vec3): void {
  const lean = 0.2;
  // Always the same spot of the glaze, because its joints would run across the plate.
  const round = (rows: readonly (readonly [r: number, out: number])[]): void =>
    d.grid(20, rows.length - 1, true, (i, j, p) => {
      const a = ((i % 20) / 20) * TAU;
      const [q, out] = rows[j]!;
      const up = Math.sin(a) * q;
      p.set([x + out - up * lean, y + up, z - Math.cos(a) * q, 0.5 + i * 0.003, 1.5 + j * 0.01]);
    });
  d.use('ceramic', rim, 0.05, 0.3);
  round([
    [r * 0.97, 0],
    [r, 0.014],
    [r * 0.72, 0.006],
  ]);
  d.use('ceramic', ground, 0.05, 0.3);
  round([
    [r * 0.72, 0.006],
    [r * 0.6, 0.002],
    [0, 0.002],
  ]);
}

/** White plinths in the window with the largest vases, one of them full of grain or herbs. */
export function windowPlinths(x: number, z: number, side: number, hues: readonly number[]): Piece {
  const row = [
    [-0.78, 0.46],
    [-0.26, 0.62],
    [0.26, 0.4],
    [0.78, 0.52],
  ] as const;
  return {
    x,
    z,
    large: true,
    more: row.map(([b, top]) => ({ x: 0, z: b * side, hx: 0.24, hz: 0.24, top })),
    draw(d, rng) {
      row.forEach(([b, top], k) => {
        plinth(d, 0, b * side, 0.24, top);
        const glaze = glazeAt(hues[k]!, 0.5);
        const at: Vec3 = [0, top, b * side];
        const second = k % 2 ? mixed(glaze, CREAM, 0.75) : shade(glaze, 0.6);
        const look = { clay: BISQUE, glaze, second };
        if (k === 0) vessel(d, 'moon', at, 1.6, look, { sides: 26 });
        else if (k === 1) {
          vessel(d, 'jug', at, 1.35, look, { sides: 24, angle: 2.6 });
          fine(d, () => sheaf(d, rng, 0, top + 0.12, b * side, 0.62, 20, 0.16, 'lavender'));
        } else if (k === 2) {
          vessel(d, 'vase', at, 1.75, look, { sides: 26 });
          fine(d, () => sheaf(d, rng, 0, top + 0.3, b * side, 0.72, 16, 0.17, 'wheat'));
        } else vessel(d, 'pot', at, 1.5, look, { sides: 24, angle: 2 });
      });
    },
  };
}

/** Table laid for a meal, so that people see what the things are for. It stands along x. */
export function laidTable(x: number, z: number, turn: number): Piece {
  const top = 0.76;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.44, hz: 0.82, top },
    draw(d, rng) {
      wood(d, 0.3);
      for (const k of [-1, 1])
        slab(d, k * 0.22, top - 0.04, 0, 0.219, top, 0.82, 0, { bevel: 0.006, shift: k + 1 });
      d.use('beam', [0.8, 0.58, 0.4], 0.12, 0.5);
      for (const a of [-0.36, 0.36]) {
        for (const b of [-0.72, 0.72]) slab(d, a, 0, b, 0.03, top - 0.04, 0.03);
        slab(d, a, top - 0.12, 0, 0.014, top - 0.04, 0.7);
      }
      d.use('fabric', mixed(glazeAt(0.05, 0.5), CREAM, 0.72), 0.1, 0.05);
      slab(d, 0, top, 0, 0.15, top + 0.004, 0.84, 0, { bevel: 0 });
      fine(d, () => {
        for (const s of [-1, 1])
          for (const [k, b] of [-0.52, 0, 0.52].entries()) {
            const hue = (k + (s > 0 ? 0 : 3)) / 5;
            const a = s * 0.28;
            vessel(d, 'plate', [a, top, b], 1, { clay: BISQUE, glaze: CREAM }, { sides: 18 });
            vessel(
              d,
              'plate',
              [a, top + 0.013, b],
              0.74,
              { clay: BISQUE, glaze: glazeAt(hue, 0.55) },
              { sides: 16 },
            );
            vessel(
              d,
              'bowl',
              [a, top + 0.024, b],
              0.56,
              { clay: BISQUE, glaze: glazeAt(hue, 0.4), second: CREAM },
              { sides: 14 },
            );
            vessel(
              d,
              'cup',
              [a - s * 0.12, top + 0.004, b + 0.17],
              0.95,
              { clay: BISQUE, glaze: glazeAt(hue, 0.62) },
              { angle: rng.range(0, 6) },
            );
          }
        vessel(
          d,
          'pot',
          [0, top + 0.004, 0.3],
          1.05,
          { clay: BISQUE, glaze: glazeAt(0, 0.45) },
          { sides: 18, angle: 1.4 },
        );
        vessel(
          d,
          'jug',
          [0.02, top + 0.004, -0.2],
          0.8,
          { clay: BISQUE, glaze: CREAM, second: glazeAt(0.95, 0.5) },
          { sides: 16, angle: 4 },
        );
        blooms(
          d,
          rng,
          [0.02, top + 0.15, -0.2],
          0.12,
          0.2,
          rng.pick([
            [0.95, 0.62, 0.12],
            [0.86, 0.2, 0.14],
            [0.62, 0.32, 0.72],
          ] as const),
          9,
        );
        vessel(
          d,
          'bowl',
          [0, top + 0.004, 0.6],
          1.5,
          { clay: BISQUE, glaze: glazeAt(0.7, 0.45), second: CREAM },
          { sides: 20 },
        );
        d.use('ceramic', [0.93, 0.72, 0.1], 0.05, 0.3);
        for (let k = 0; k < 6; k++) {
          const q = k ? 0.07 : 0;
          orb(
            d,
            Math.cos(k * 1.26) * q,
            top + 0.085 + (k ? 0 : 0.035),
            0.6 + Math.sin(k * 1.26) * q,
            0.034,
            { tall: 1.2, sides: 7, rows: 5 },
          );
        }
      });
    },
  };
}

/** What lies on the counter where things are wrapped: paper, straw, string and a vase. */
export function wrapping(d: Draft, rng: Random): void {
  d.use('plaster', [0.72, 0.52, 0.32], 0.05, 0.3);
  for (let k = 0; k < 5; k++)
    slab(d, 0.02, k * 0.004, 0.1, 0.22, k * 0.004 + 0.003, 0.28, rng.range(-0.04, 0.04), {
      bevel: 0,
    });
  // A bowl on its way into the paper
  vessel(
    d,
    'bowl',
    [0.02, 0.02, 0.08],
    1.1,
    { clay: BISQUE, glaze: glazeAt(0.75, 0.5), second: CREAM },
    { sides: 18 },
  );
  coil(d, -0.12, 0.012, 0.5, 0.06, 4);
  // Box with straw
  d.use('beam', [0.84, 0.64, 0.44], 0.2, 0.4);
  for (const s of [-1, 1]) {
    slab(d, s * 0.17, 0, -0.5, 0.01, 0.2, 0.24);
    slab(d, 0, 0, -0.5 + s * 0.23, 0.16, 0.2, 0.01);
  }
  d.use('plaster', [0.62, 0.46, 0.2], 0.2, 0.3);
  d.quad([-0.16, 0.13, -0.73], [-0.16, 0.13, -0.27], [0.16, 0.13, -0.27], [0.16, 0.13, -0.73]);
  for (let k = 0; k < 46; k++) {
    const [a, b] = [rng.range(-0.14, 0.14), rng.range(-0.7, -0.3)];
    const turn = rng.range(0, TAU);
    d.use('plaster', shade([0.86, 0.66, 0.32], rng.range(0.75, 1.1)), 0.05, 0.3);
    d.tube(
      [
        [a, 0.13, b],
        [a + Math.cos(turn) * 0.05, 0.17 + rng.range(0, 0.04), b + Math.sin(turn) * 0.05],
        [a + Math.cos(turn) * 0.11, 0.15, b + Math.sin(turn) * 0.11],
      ],
      0.003,
      3,
    );
  }
  vessel(
    d,
    'moon',
    [0.02, 0.09, -0.44],
    0.8,
    { clay: BISQUE, glaze: glazeAt(0.3, 0.55) },
    { sides: 16 },
  );
  vessel(
    d,
    'bottle',
    [0.12, 0, 0.66],
    1,
    { clay: BISQUE, glaze: glazeAt(0.02, 0.5), second: CREAM },
    { sides: 16 },
  );
  sheaf(d, rng, 0.12, 0.17, 0.66, 0.36, 8, 0.09, 'rose');
}
