import type { Random } from '../../random.ts';
import { fine, iron, orb, rod, slab, steel } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { disc, lathe, TAU, type Profile } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import {
  BISQUE,
  brushes,
  bucket,
  clayBlock,
  CREAM,
  DRIED,
  DRY,
  FIRED,
  GLAZES,
  glazeAt,
  mixed,
  RAW,
  round,
  shade,
  splashes,
  stool,
  vessel,
  WET,
  type Shape,
  type Skin,
  spot,
} from './pottery-things.ts';

/** The workshop of the potters: wheels, kiln, tables and the boards on which their work dries. */

/** What is on the wheel: outer wall from the foot to the rim, then the inside. */
const THROWN: readonly Profile[] = [
  // A wide bowl
  [
    [0.075, 0],
    [0.06, 0.02],
    [0.1, 0.06],
    [0.14, 0.11],
    [0.158, 0.15],
    [0.148, 0.152],
    [0.12, 0.1],
    [0.05, 0.05],
    [0, 0.045],
  ],
  // A tall vase whose neck is still open
  [
    [0.07, 0],
    [0.062, 0.02],
    [0.095, 0.1],
    [0.1, 0.17],
    [0.075, 0.25],
    [0.068, 0.29],
    [0.08, 0.32],
    [0.07, 0.32],
    [0.055, 0.27],
    [0.05, 0.2],
  ],
  // A cone that has just been centred
  [
    [0.1, 0],
    [0.095, 0.03],
    [0.075, 0.08],
    [0.055, 0.13],
    [0.035, 0.155],
    [0, 0.158],
  ],
];

/** Where the potter sits, behind the wheel. */
export const SEAT = 0.66;

/** Wheel that is kicked with the foot, with a stool. The potter looks along x. */
export function wheel(x: number, z: number, turn: number, work: number, tint: Vec3): Piece {
  const top = 0.72;
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: 0.04, z: 0, hx: 0.4, hz: 0.44, top },
      { x: -SEAT, z: 0, hx: 0.15, hz: 0.15, top: 0.46, walkable: true },
    ],
    draw(d, rng) {
      d.use('beam', [0.92, 0.68, 0.46], 0.12, 0.4);
      for (const a of [-0.3, 0.38])
        for (const b of [-0.38, 0.38])
          slab(d, a, 0, b, 0.032, top - 0.05, 0.032, 0, { shift: a + b });
      for (const b of [-0.38, 0.38]) slab(d, 0.04, 0.06, b, 0.31, 0.12, 0.024);
      slab(d, 0.38, 0.06, 0, 0.024, 0.12, 0.35);
      for (const b of [-0.38, 0.38]) slab(d, 0.04, top - 0.12, b, 0.31, top - 0.05, 0.022);
      // The table has a round hole, which the basin fills.
      wood(d, 0.2);
      const [x0, x1, h] = [-0.36, 0.44, 0.44];
      const n = 24;
      const [cx, r] = [0.04, 0.31];
      const edge = (k: number): Vec3 => {
        const a = (k / n) * TAU + TAU / 8;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const q = Math.min((x1 - cx) / Math.abs(c), h / Math.abs(s));
        return [cx + c * q, top, s * q];
      };
      const hole = (k: number): Vec3 => {
        const a = (k / n) * TAU + TAU / 8;
        return [cx + Math.cos(a) * r, top, Math.sin(a) * r];
      };
      for (let k = 0; k < n; k++) d.quad(hole(k), hole(k + 1), edge(k + 1), edge(k), k * 0.1, 0.3);
      for (const [a, b, hx, hz] of [
        [x1 - 0.012, 0, 0.012, h],
        [x0 + 0.012, 0, 0.012, h],
        [cx, h - 0.012, 0.4, 0.012],
        [cx, 0.012 - h, 0.4, 0.012],
      ] as const)
        slab(d, a, top - 0.05, b, hx, top + 0.004, hz);
      d.use('ceramic', tint, 0.05, 0.3);
      lathe(
        d,
        cx,
        0,
        [
          [0.14, top - 0.13],
          [0.29, top - 0.1],
          [0.325, top + 0.01],
          [0.322, top + 0.035],
          [0.305, top + 0.035],
          [0.27, top - 0.07],
          [0.05, top - 0.09],
        ],
        26,
        { plain: true },
      );
      // Flywheel of stone, axle and head
      d.use('limestone', [0.94, 0.9, 0.84], 0.2, 0.55);
      lathe(
        d,
        cx,
        0,
        [
          [0.33, 0.1],
          [0.345, 0.115],
          [0.345, 0.175],
          [0.33, 0.19],
        ],
        26,
        { plain: true },
      );
      disc(d, cx, 0.19, 0, 0.331, 26);
      steel(d);
      lathe(
        d,
        cx,
        0,
        [
          [0.02, 0.02],
          [0.02, top],
        ],
        8,
        { plain: true },
      );
      brass(d);
      lathe(
        d,
        cx,
        0,
        [
          [0.05, top - 0.02],
          [0.165, top - 0.005],
          [0.165, top + 0.012],
          [0, top + 0.013],
        ],
        22,
      );
      fine(d, () => {
        const profile = THROWN[work % THROWN.length]!;
        // Fingers leave rings in the soft clay.
        d.use('ceramic', WET, 0.05, 0.3);
        const rows = 18;
        const at = (t: number): readonly [number, number] => {
          const k = Math.min(profile.length - 2, Math.floor(t * (profile.length - 1)));
          const f = t * (profile.length - 1) - k;
          const [[r0, h0], [r1, h1]] = [profile[k]!, profile[k + 1]!];
          return [r0 + (r1 - r0) * f, h0 + (h1 - h0) * f];
        };
        d.grid(
          20,
          rows,
          true,
          (i, j, p) => {
            const a = (-(i % 20) / 20) * TAU;
            const [q, y] = at(j / rows);
            const ring = q > 0.001 ? (j % 2 ? 0.0022 : -0.0022) : 0;
            p.set([
              cx + Math.cos(a) * (q + ring),
              top + 0.013 + y,
              Math.sin(a) * (q + ring),
              0.5 + i * 0.006,
              1.5 + j * 0.01,
            ]);
          },
          (_, j) => shade(WET, j % 2 ? 1.12 : 0.92),
        );
        // Splashes, water, a sponge and tools within reach
        d.use('ceramic', shade(WET, 1.3), 0.05, 0.3);
        for (let k = 0; k < 9; k++) {
          const a = rng.range(0, TAU);
          const q = rng.range(0.2, 0.27);
          orb(
            d,
            cx + Math.cos(a) * q,
            top - 0.074 + (q - 0.2) * 0.2,
            Math.sin(a) * q,
            rng.range(0.008, 0.02),
            {
              tall: 0.35,
              sides: 6,
              rows: 3,
            },
          );
        }
        vessel(d, 'bowl', [0.35, top, 0.34], 0.72, { clay: BISQUE, glaze: tint });
        d.use('ceramic', [0.5, 0.42, 0.34], 0, 0.3);
        disc(d, 0.35, top + 0.045, 0.34, 0.066, 12);
        d.use('fabric', [0.92, 0.7, 0.32], 0.1, 0.05);
        orb(d, 0.36, top + 0.022, -0.36, 0.036, { tall: 0.62, sides: 8, rows: 4 });
        for (let k = 0; k < 3; k++) {
          wood(d, k * 0.3);
          rod(
            d,
            [-0.31, top + 0.008, -0.38 + k * 0.03],
            [-0.16, top + 0.008, -0.4 + k * 0.035],
            0.0055,
            5,
          );
        }
        d.use('ceramic', WET, 0.05, 0.3);
        for (const [a, b, q] of [
          [-0.29, 0.36, 0.05],
          [-0.2, 0.39, 0.042],
          [-0.26, 0.28, 0.038],
        ] as const)
          orb(d, a, top + q * 0.8, b, q, { tall: 0.85, sides: 8, rows: 5 });
      });
      stool(d, -SEAT, 0);
      fine(d, () => splashes(d, rng, 0.75));
      // A towel over the edge
      d.use('fabric', mixed(tint, CREAM, 0.5), 0.1, 0.1);
      slab(d, x1 + 0.006, top - 0.24, -0.2, 0.006, top + 0.004, 0.09, 0, { bevel: 0.004 });
    },
  };
}

/** Long table with the glazes, their brushes, and pots that are half painted. */
export function glazeTable(x: number, z: number, turn: number, half: number): Piece {
  const top = 0.86;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.42, hz: half, top },
    draw(d, rng) {
      d.use('beam', [1, 0.8, 0.6], 0.12, 0.2);
      for (const k of [-1, 1])
        slab(d, k * 0.21, top - 0.05, 0, 0.208, top, half, 0, { shift: k + 2 });
      d.use('beam', [0.76, 0.56, 0.4], 0.12, 0.6);
      for (const a of [-0.34, 0.34]) {
        for (const b of [-half + 0.12, half - 0.12]) slab(d, a, 0, b, 0.036, top - 0.05, 0.036);
        slab(d, a, top - 0.14, 0, 0.016, top - 0.05, half - 0.15);
      }
      slab(d, 0, 0.16, 0, 0.36, 0.19, half - 0.1);
      fine(d, () => {
        // The big buckets stand below, what is needed today on top.
        const count = Math.floor((half * 2 - 0.3) / 0.36);
        for (let k = 0; k < count; k++) {
          const b = -half + 0.32 + k * ((half * 2 - 0.64) / Math.max(1, count - 1));
          bucket(d, 0.12, 0.19, b, 0.155, 0.32, glazeAt(k / Math.max(1, count - 1), 0.5));
          if (k % 2) bucket(d, -0.2, 0.19, b - 0.14, 0.1, 0.2, glazeAt(rng.next(), 0.75));
        }
        for (let k = 0; k < 6; k++) {
          const b = -half + 0.2 + k * 0.215;
          const glaze = glazeAt(k / 5, 0.55);
          vessel(d, 'bowl', [0.22 + (k % 2) * 0.05, top, b], 0.95, { clay: BISQUE, glaze });
          d.use('ceramic', glaze, 0.05, 0.3);
          disc(d, 0.22 + (k % 2) * 0.05, top + 0.055, b, 0.08, 12);
        }
        brushes(d, rng, -0.08, top, -half + 0.3);
        brushes(d, rng, 0.02, top, -half + 0.52, 5);
        // On the small turntable, a vase that gets its stripes
        const [tx, tz] = [-0.08, half * 0.3];
        iron(d);
        lathe(
          d,
          tx,
          tz,
          [
            [0.09, top],
            [0.085, top + 0.015],
            [0.02, top + 0.03],
            [0.02, top + 0.07],
            [0.13, top + 0.08],
            [0.13, top + 0.095],
            [0, top + 0.096],
          ],
          18,
          { plain: true },
        );
        stripes(d, [tx, top + 0.096, tz], 1.25);
        wood(d, 0.4);
        rod(d, [tx + 0.13, top + 0.006, tz - 0.22], [tx - 0.08, top + 0.006, tz - 0.27], 0.0045, 5);
        for (const [a, b, shape, skin] of [
          [0.2, half * 0.3 + 0.22, 'jug', FIRED],
          [-0.2, half * 0.3 + 0.32, 'bowl', FIRED],
          [0.24, half * 0.3 + 0.46, 'cup', { clay: BISQUE, glaze: glazeAt(0.02, 0.5) }],
          [0.1, half * 0.3 + 0.56, 'cup', FIRED],
          [-0.12, half * 0.3 + 0.62, 'moon', { clay: BISQUE, glaze: CREAM, second: GLAZES[1]! }],
          [0.26, half * 0.3 + 0.7, 'planter', FIRED],
        ] as const)
          if (b < half - 0.1) vessel(d, shape, [a, top, b], 1, skin, { sides: 14, angle: b * 7 });
        // Spots of glaze on the wood
        for (let k = 0; k < 14; k++) {
          d.use('ceramic', shade(rng.pick(GLAZES), rng.range(0.7, 1.1)), 0.05, 0.3);
          disc(
            d,
            rng.range(-0.36, 0.36),
            top + 0.0012,
            rng.range(-half + 0.1, half - 0.1),
            rng.range(0.006, 0.02),
            7,
          );
        }
      });
    },
  };
}

/** Vase of bisque with painted rings and a row of drops. */
function stripes(d: Draft, [x, y, z]: Vec3, size: number): void {
  vessel(d, 'vase', [x, y, z], size, FIRED, { sides: 20 });
  for (const [r, h, k] of [
    [0.082, 0.07, 0],
    [0.0965, 0.112, 3],
    [0.0955, 0.136, 4],
    [0.093, 0.165, 1],
  ] as const) {
    d.use('ceramic', GLAZES[k]!, 0.05, 0.3);
    lathe(
      d,
      x,
      z,
      [
        [r * size, y + (h - 0.007) * size],
        [(r + 0.0035) * size, y + h * size],
        [r * size, y + (h + 0.007) * size],
      ],
      20,
      { plain: true },
    );
  }
}

/** Heavy bench on which clay is kneaded, with blocks of it, scales of wood and a wire. */
export function clayBench(x: number, z: number, turn: number): Piece {
  const top = 0.8;
  const half = 0.8;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.4, hz: half, top },
    draw(d, rng) {
      d.use('beam', [0.86, 0.64, 0.44], 0.12, 0.4);
      for (const a of [-0.32, 0.32])
        for (const b of [-half + 0.08, half - 0.08])
          slab(d, a, 0, b, 0.045, top - 0.09, 0.045, 0, { shift: a * b });
      for (const a of [-0.32, 0.32]) slab(d, a, top - 0.2, 0, 0.02, top - 0.09, half - 0.12);
      for (const b of [-half + 0.08, half - 0.08]) slab(d, 0, top - 0.2, b, 0.28, top - 0.09, 0.02);
      slab(d, 0, 0.12, 0, 0.36, 0.15, half - 0.06);
      // Plaster drinks the water out of the clay.
      d.use('plaster', [0.94, 0.9, 0.82], 0.15, 0.3);
      slab(d, 0, top - 0.09, 0, 0.4, top, half, 0, { bevel: 0.012 });
      fine(d, () => {
        for (let k = 0; k < 6; k++)
          clayBlock(
            d,
            rng,
            -0.17 + (k % 2) * 0.33,
            0.15 + (k > 3 ? 0.141 : 0),
            -0.5 + ((k >> 1) % 2) * 0.33 + (k > 3 ? 0.1 : 0),
            0.04 * k,
          );
        bucket(d, 0.02, 0.15, 0.42, 0.16, 0.34, shade(WET, 1.2));
        clayBlock(d, rng, -0.16, top, -0.56, 0.2);
        clayBlock(d, rng, 0.1, top, -0.6, -0.1, shade(BISQUE, 0.6));
        clayBlock(d, rng, -0.02, top + 0.141, -0.58, 0.1);
        // Kneaded into the shape of a ram's head
        d.use('ceramic', WET, 0.05, 0.3);
        orb(d, 0.05, top + 0.075, 0.02, 0.13, { tall: 0.62, sides: 14, rows: 7 });
        for (const s of [-1, 1])
          orb(d, 0.03, top + 0.07, 0.02 + s * 0.12, 0.066, { sides: 10, rows: 6 });
        for (const [k, b] of [0.34, 0.47, 0.6].entries())
          for (const a of [-0.2, -0.05, 0.1]) {
            d.use('ceramic', shade(WET, 0.94 + k * 0.07), 0.05, 0.3);
            orb(d, a + k * 0.012, top + 0.045, b, 0.05, { tall: 0.9, sides: 9, rows: 5 });
          }
        steel(d);
        d.tube(
          [
            [0.28, top + 0.004, -0.2],
            [0.24, top + 0.004, -0.02],
            [0.29, top + 0.004, 0.16],
            [0.25, top + 0.004, 0.3],
          ],
          0.0016,
          4,
        );
        wood(d, 0.3);
        rod(d, [0.24, top + 0.01, -0.22], [0.32, top + 0.01, -0.18], 0.01, 6);
        rod(d, [0.21, top + 0.01, 0.31], [0.29, top + 0.01, 0.3], 0.01, 6);
        // Dust of clay on the plaster
        d.use('plaster', shade(DRY, 0.86), 0, 0.4);
        disc(d, 0.05, top + 0.001, 0.02, 0.24, 15);
      });
    },
  };
}

/** Bags and blocks of clay on a pallet. */
export function clayStack(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.4, hz: 0.5, top: 0.68 },
    draw(d, rng) {
      d.use('beam', [0.76, 0.58, 0.42], 0.2, 0.4);
      for (const b of [-0.42, 0, 0.42]) slab(d, 0, 0, b, 0.38, 0.08, 0.045);
      for (let k = 0; k < 5; k++)
        slab(d, -0.32 + k * 0.16, 0.08, 0, 0.065, 0.1, 0.5, 0, { bevel: 0, shift: k });
      for (let y = 0; y < 4; y++)
        for (let k = 0; k < (y === 3 ? 4 : 12); k++) {
          const [a, b] = [Math.floor(k / 3), k % 3];
          const tint = y % 2 ? WET : shade(BISQUE, 0.55);
          // What stands inside of the pile is never seen.
          if (y < 2 && b === 1 && a > 0 && a < 3) continue;
          clayBlock(
            d,
            rng,
            -0.29 + a * 0.19 + (y === 3 ? 0.05 : 0),
            0.1 + y * 0.142,
            -0.31 + b * 0.31,
            rng.range(-0.04, 0.04),
            tint,
          );
        }
    },
  };
}

/** A large vase that grows from rolls of clay on its own low table. */
export function coilVase(x: number, z: number): Piece {
  return {
    x,
    z,
    more: round(0.35, 1.3),
    draw(d) {
      wood(d, 0.3);
      lathe(
        d,
        0,
        0,
        [
          [0.34, 0.3],
          [0.34, 0.34],
          [0, 0.342],
        ],
        20,
      );
      d.use('beam', [0.72, 0.52, 0.36], 0.12, 0.6);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU;
        rod(d, spot(a, 0.3, 0), spot(a, 0.2, 0.31), 0.024, 6);
      }
      // One ring for each roll. The lower ones are smoothed and dry already.
      const rings = 15;
      for (let k = 0; k < rings; k++) {
        const t = k / rings;
        const r = 0.13 + 0.14 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.72) - 0.03 * t;
        const y = 0.36 + k * 0.05;
        d.use(t > 0.5 ? 'ceramic' : 'plaster', mixed(DRY, WET, Math.min(1, t * 1.6)), 0.05, 0.3);
        const bulge = t > 0.45 ? 0.014 : 0.004;
        lathe(
          d,
          0,
          0,
          [
            [r, y - 0.026],
            [r + bulge, y],
            [r, y + 0.025],
          ],
          20,
          { plain: true },
        );
      }
      const top = 0.36 + (rings - 1) * 0.05 + 0.025;
      d.use('ceramic', WET, 0.05, 0.3);
      lathe(
        d,
        0,
        0,
        [
          [0.17, top],
          [0.13, top],
          [0.14, top - 0.2],
        ],
        20,
        { plain: true },
      );
      // The next roll lies ready.
      d.tube(
        Array.from({ length: 9 }, (_, k): Vec3 => spot(0.4 + k * 0.26, 0.275, 0.357)),
        0.013,
        6,
      );
    },
  };
}

/** Which vessels stand on a board, and what has happened to them so far. */
export interface Ware {
  shape: Shape;
  /** Distance between two of them, for two rows or one. */
  step: number;
  rows: 1 | 2;
  size?: number;
  skin(rng: Random, t: number): Skin;
}

const glazed = (rng: Random, t: number): Skin => {
  const glaze = glazeAt(t, rng.range(0.42, 0.72));
  return rng.chance(0.35)
    ? { clay: BISQUE, glaze, second: mixed(glaze, CREAM, 0.6) }
    : { clay: BISQUE, glaze };
};

/** Boards from the wheel to the shop: wet, dry, after the first fire, glazed. */
export const WARES = {
  rawBowls: { shape: 'bowl', step: 0.235, rows: 1, skin: () => RAW },
  rawCups: { shape: 'cup', step: 0.125, rows: 2, skin: () => RAW },
  dryJugs: { shape: 'jug', step: 0.21, rows: 1, skin: () => DRIED },
  dryCups: { shape: 'cup', step: 0.125, rows: 2, skin: () => DRIED },
  dryVases: { shape: 'vase', step: 0.215, rows: 1, size: 0.92, skin: () => DRIED },
  firedBowls: { shape: 'bowl', step: 0.235, rows: 1, skin: () => FIRED },
  firedMoons: { shape: 'moon', step: 0.275, rows: 1, skin: () => FIRED },
  firedPlanters: { shape: 'planter', step: 0.25, rows: 1, skin: () => FIRED },
  jars: { shape: 'jar', step: 0.21, rows: 1, skin: glazed },
  cups: { shape: 'cup', step: 0.13, rows: 2, skin: glazed },
  jugs: { shape: 'jug', step: 0.22, rows: 1, skin: glazed },
  vases: { shape: 'vase', step: 0.215, rows: 1, size: 0.92, skin: glazed },
} as const satisfies Record<string, Ware>;

/** Open shelves with loose boards, which are carried from the wheel to the kiln. Along a wall. */
export function boards(
  x: number,
  z: number,
  turn: number,
  half: number,
  levels: readonly (readonly [y: number, wares: readonly Ware[]])[],
): Piece {
  const deep = 0.42;
  const parts = Math.max(1, Math.round((half * 2) / 1.25));
  const tall = levels.at(-1)![0] + 0.42;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep / 2, hz: half, top: tall },
    draw(d, rng) {
      for (let k = 0; k <= parts; k++) {
        const b = -half + 0.03 + (k / parts) * (half * 2 - 0.06);
        d.use('beam', [0.8, 0.6, 0.42], 0.12, 0.3 + (k % 2) * 0.3);
        for (const a of [-deep / 2 + 0.03, deep / 2 - 0.03])
          slab(d, a, 0, b, 0.022, tall, 0.022, 0, { shift: k + a });
        for (const [y] of levels)
          slab(d, 0, y - 0.055, b, deep / 2 + 0.02, y - 0.025, 0.014, 0, { bevel: 0 });
      }
      for (const [level, [y, wares]] of levels.entries())
        for (let k = 0; k < parts; k++) {
          const long = (half * 2) / parts;
          const from = -half + k * long;
          for (const s of [-1, 1]) {
            wood(d, (k * 0.37 + level * 0.21 + s * 0.1) % 1);
            slab(d, s * 0.1, y - 0.025, from + long / 2 + s * 0.02, 0.095, y, long / 2 + 0.03, 0, {
              shift: k + s,
            });
          }
          const ware = wares[k % wares.length]!;
          fine(d, () => {
            const count = Math.floor((long - 0.12) / ware.step);
            for (let i = 0; i < count; i++)
              for (let q = 0; q < ware.rows; q++) {
                if (rng.chance(0.06)) continue;
                const b = from + 0.06 + ((i + 0.5) / count) * (long - 0.12);
                const a = ware.rows === 1 ? rng.range(-0.02, 0.02) : -0.09 + q * 0.17;
                const t = (from + half + (i / count) * long) / (half * 2);
                vessel(
                  d,
                  ware.shape,
                  [a, y, b],
                  (ware.size ?? 1) * rng.range(0.95, 1.03),
                  ware.skin(rng, t),
                  {
                    sides: ware.rows === 2 ? 8 : 10,
                    open: y < 1.4,
                    angle: 0.6 + rng.range(-0.25, 0.25),
                  },
                );
              }
          });
        }
    },
  };
}
