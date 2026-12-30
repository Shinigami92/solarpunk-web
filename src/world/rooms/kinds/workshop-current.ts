import { fine, iron, slab, steel } from '../../street/craft.ts';
import { brass, cells, wood } from '../../street/kinds.ts';
import { lathe } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { chassis, radio } from './workshop-goods.ts';
import { pegs } from './workshop-machines.ts';
import {
  CREAM,
  UP,
  benchAt,
  bin,
  cut,
  leaning,
  mug,
  posed,
  roll,
  workLamp,
} from './workshop-things.ts';

/** Everything in the workshops that has to do with wind, sun and current. */

const [TEAL, CORAL, SUN, SKY, PLUM] = ACCENTS as [Vec3, Vec3, Vec3, Vec3, Vec3];
const GREEN: Vec3 = [0.1, 0.27, 0.2];
const X: Vec3 = [1, 0, 0];
const flat = { bevel: 0 };

/** Small wind rotor on a stand. One of its three blades is still on the trestle. */
export function rotor(d: Draft): void {
  const hub = 1.36;
  // Stand of three legs around a mast
  steel(d);
  d.tube(
    [
      [-0.12, 0.42, 0],
      [-0.12, hub - 0.05, 0],
    ],
    0.03,
    8,
  );
  wood(d, 0.3);
  for (const a of [0.2, 2.3, 4.4])
    d.tube(
      [
        [-0.12 + Math.cos(a) * 0.03, 0.8, Math.sin(a) * 0.03],
        [-0.12 + Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42],
      ],
      0.02,
      6,
    );
  // Body with its tail
  posed(d, [0, hub, 0], [0, -1, 0], X, (own) => {
    own.use('ceramic', [1, 1, 0.98], 0.08, 0.3);
    lathe(
      own,
      0,
      0,
      [
        [0.012, -0.62],
        [0.02, -0.34],
        [0.06, -0.26],
        [0.092, -0.14],
        [0.094, -0.02],
        [0.08, 0.02],
      ],
      14,
      { plain: true },
    );
    own.use('ceramic', ACCENTS[1]!, 0.08, 0.3);
    lathe(
      own,
      0,
      0,
      [
        [0.085, 0.022],
        [0.085, 0.075],
        [0.06, 0.13],
        [0.03, 0.155],
        [0, 0.162],
      ],
      14,
      { plain: true },
    );
  });
  d.use('ceramic', ACCENTS[1]!, 0.08, 0.3);
  const fin: Vec2[] = [
    [-0.56, hub - 0.13],
    [-0.44, hub],
    [-0.56, hub + 0.17],
    [-0.76, hub + 0.2],
    [-0.7, hub],
    [-0.74, hub - 0.13],
  ];
  cut(d, { o: [0, 0, -0.004], right: X, up: UP }, fin, 0.008, { back: true });
  for (const a of [1.75, 1.75 + (Math.PI * 2) / 3])
    posed(d, [0.05, hub, 0], X, [0, Math.sin(a), Math.cos(a)], blade);
  // Where the third blade belongs
  steel(d);
  const a = 1.75 + (Math.PI * 4) / 3;
  const out: Vec3 = [0, Math.sin(a), Math.cos(a)];
  d.tube(
    [
      [0.05, hub, 0],
      [0.05, hub + out[1] * 0.15, out[2] * 0.15],
    ],
    0.022,
    7,
  );
}

/** Blade that points up, twisted along its length, with a coloured tip. */
export function blade(d: Draft): void {
  const [across, rows, long] = [8, 8, 0.86];
  d.use('ceramic', [1, 1, 0.98], 0.08, 0.3);
  d.grid(
    across,
    rows,
    true,
    (i, j, p) => {
      const t = j / rows;
      const a = ((i % across) / across) * Math.PI * 2;
      const root = Math.min(1, t * 5);
      const wide = (0.022 + 0.075 * root * (1 - 0.72 * t)) * (j === rows ? 0.3 : 1);
      const thick = 0.022 - 0.017 * t;
      const twist = 0.62 * (1 - t) ** 1.5 + 0.06;
      const [c, s] = [Math.cos(a) * wide + 0.02 * root, Math.sin(a) * thick];
      p[0] = c * Math.sin(twist) + s * Math.cos(twist);
      p[1] = 0.06 + t * long;
      p[2] = c * Math.cos(twist) - s * Math.sin(twist);
      p[3] = 0.3 + i * 0.02;
      p[4] = 0.4 + t;
    },
    (_, j) => (j > rows - 2 ? ACCENTS[1]! : [1, 1, 0.98]),
  );
}

/** Solar panel that leans against a wall behind x = 0. */
export function leaningPanel(d: Draft, z: number, half: number, tall: number, foot: number): void {
  const angle = Math.asin(foot / tall);
  posed(d, [foot, 0.012, z], ...leaning(angle), (own) => {
    own.use('iron', [1.5, 1.55, 1.6], 0.1, 0.4);
    const t = 0.018;
    for (const y of [t, tall - t]) slab(own, -0.018, y - t, 0, 0.018, y + t, half, 0, flat);
    for (const s of [-1, 1])
      slab(own, -0.018, t * 2, s * (half - t), 0.018, tall - t * 2, t, 0, flat);
    cells(own);
    const [w, h] = [half - t * 2, tall - t * 2];
    own.quad([-0.006, t * 2, w], [-0.006, t * 2, -w], [-0.006, h, -w], [-0.006, h, w]);
  });
}

/** Bench for everything that has to do with current. Rolls of cable hang above it. */
export function currentBench(x: number, z: number, turn: number, withBlade: boolean): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.34, hz: 1.45, top: 0.92 },
    draw(d, rng) {
      benchAt(d, 0.34, 1.45, 0.9, 1);
      const y = 0.9;
      const own = d.at(-0.36, 0, 0, 0);
      const cables: Vec3[] = [CORAL, [0.12, 0.12, 0.13], SUN, GREEN, SKY, CREAM, PLUM];
      pegs(own, 1.95, 1.3, 7).forEach(([a, b, c], k) => {
        if (k === 3) return;
        const r = 0.09 + (k % 3) * 0.018;
        roll(own, [a, b - r + 0.018, c], [0, 0, -1], UP, r, cables[k]!);
      });
      meter(d, y);
      workLamp(d, -0.2, y, 0.5, 0.4, TEAL);
      radio(d, -0.12, y, -1.1, 0.3, CORAL);
      if (withBlade) posed(d, [0.05, y + 0.03, 0.45], [0.196, 0.9806, 0], [0, 0, -1], blade);
      else chassis(d, 0.06, y, -0.25, 0.2);
      fine(d, () => {
        bin(d, rng, [-0.14, y, 0.14], [0.12, 0.12, 0.09], SKY);
        mug(d, 0.18, y, -0.75, SUN);
      });
    },
  };
}

/** Meter with a green curve and three knobs. */
function meter(d: Draft, y: number): void {
  d.use('ceramic', CREAM, 0.1, 0.3);
  slab(d, -0.18, y, 0.95, 0.1, y + 0.24, 0.17, 0, { bevel: 0.015 });
  d.use('ceramic', [0.06, 0.1, 0.1], 0, 0.3);
  slab(d, -0.08, y + 0.1, 0.95, 0.003, y + 0.215, 0.13, 0, flat);
  d.use('lightline', [0.42, 1, 0.8], 0);
  const wave = Array.from({ length: 13 }, (_, k): Vec3 => [
    -0.075,
    y + 0.157 + Math.sin(k * 1.05) * 0.035,
    1.06 - k * 0.018,
  ]);
  d.tube(wave, 0.003, 4);
  brass(d);
  for (const k of [0, 1, 2])
    d.tube(
      [
        [-0.085, y + 0.05, 0.86 + k * 0.08],
        [-0.06, y + 0.05, 0.86 + k * 0.08],
        [-0.059, y + 0.05, 0.86 + k * 0.08],
      ],
      (t) => (t === 1 ? 0 : 0.014),
      7,
    );
}

/** Solar cells that wait for the roof. */
export const panels = (x: number, z: number, turn: number): Piece => ({
  x,
  z,
  turn,
  large: true,
  more: [{ x: 0.24, z: 0, hx: 0.24, hz: 1.22, top: 1.5 }],
  draw(d) {
    leaningPanel(d, 0.62, 0.52, 1.66, 0.34);
    leaningPanel(d, 0.52, 0.52, 1.66, 0.42);
    leaningPanel(d, -0.6, 0.52, 1.5, 0.36);
    leaningPanel(d, -0.9, 0.27, 0.8, 0.46);
  },
});

/** Rotor that turns around its mast, with three twisted sails. It works in any wind. */
export const helix = (x: number, z: number, turn: number, tint: Vec3): Piece => ({
  x,
  z,
  turn,
  large: true,
  solid: { hx: 0.4, hz: 0.4, top: 1.9 },
  draw(d) {
    const [low, high] = [0.62, 2.12];
    iron(d);
    for (const a of [0.5, 0.5 + Math.PI / 2])
      slab(d, 0, 0, 0, 0.42, 0.05, 0.035, a, { bevel: 0.006 });
    steel(d);
    d.tube(
      [
        [0, 0.04, 0],
        [0, high + 0.08, 0],
      ],
      0.024,
      8,
    );
    d.use('ceramic', tint, 0.08, 0.3);
    lathe(
      d,
      0,
      0,
      [
        [0.09, 0.2],
        [0.13, 0.24],
        [0.13, 0.42],
        [0.09, 0.47],
        [0.03, 0.48],
      ],
      16,
      { plain: true },
    );
    for (let k = 0; k < 3; k++) {
      const from = (k / 3) * Math.PI * 2;
      const angle = (t: number): number => from + t * 2.1;
      const white = (): void => void d.use('ceramic', [1, 1, 0.98], 0.08, 0.3);
      d.sheet(
        3,
        12,
        0.012,
        (i, j, p) => {
          const t = j / 12;
          // The sail lies along the circle, with a hollow side.
          const a = angle(t) + (i / 3 - 0.5) * 0.95;
          const r = 0.34 - 0.05 * (i / 3 - 0.5) ** 2 * 4;
          p[0] = Math.cos(a) * r;
          p[1] = low + t * (high - low);
          p[2] = Math.sin(a) * r;
          p[3] = 0.3 + i * 0.07;
          p[4] = 0.3 + t * 1.5;
        },
        white,
        white,
        'rim',
      );
      steel(d);
      for (const t of [0.06, 0.94]) {
        const [y, a] = [low + t * (high - low), angle(t)];
        d.tube(
          [
            [0, y, 0],
            [Math.cos(a) * 0.335, y, Math.sin(a) * 0.335],
          ],
          0.011,
          5,
        );
      }
    }
  },
});

/** Blades of all lengths on a wall behind x = 0, from small to large. */
export const bladeWall = (x: number, z: number, turn: number, half: number): Piece => ({
  x,
  z,
  turn,
  large: true,
  draw(d) {
    wood(d, 0.4);
    slab(d, 0.02, 2.42, 0, 0.02, 2.52, half, 0, flat);
    const count = Math.round(half * 3.2);
    for (let k = 0; k < count; k++) {
      const b = -half + ((k + 0.5) / count) * half * 2;
      const size = 0.75 + (0.95 * (k + 0.5)) / count;
      brass(d);
      d.tube(
        [
          [0.04, 2.47, b],
          [0.12, 2.47, b],
        ],
        0.009,
        5,
      );
      posed(d, [0.11, 2.5, b], [0.4, 0, -0.9165], [0, -1, 0], blade, size);
    }
  },
});

/** Shelves full of batteries. Thin lines show how full they are. */
export const batteries = (x: number, z: number, turn: number, half: number): Piece => ({
  x,
  z,
  turn,
  large: true,
  more: [{ x: 0.23, z: 0, hx: 0.23, hz: half, top: 1.9 }],
  draw(d, rng) {
    const count = Math.round(half / 0.24);
    wood(d, 0.3);
    for (const s of [-1, 1]) slab(d, 0.22, 0, s * (half - 0.015), 0.22, 1.9, 0.015, 0, flat);
    for (const y of [0.12, 0.72, 1.32, 1.9]) {
      wood(d, y % 1);
      slab(d, 0.22, y - 0.03, 0, 0.215, y, half - 0.03, 0, flat);
    }
    for (const y of [0.12, 0.72, 1.32])
      for (let k = 0; k < count; k++) {
        if (rng.chance(0.1)) continue;
        const b = -half + 0.05 + ((k + 0.5) / count) * (half * 2 - 0.1);
        const w = (half - 0.05) / count - 0.012;
        d.use('ceramic', rng.chance(0.25) ? SKY : [0.82, 0.86, 0.82], 0.1, 0.3);
        slab(d, 0.21, y, b, 0.17, y + 0.42, w, 0, { bevel: 0.012 });
        brass(d);
        for (const s of [-1, 1])
          slab(d, 0.3, y + 0.42, b + s * w * 0.5, 0.02, y + 0.445, 0.02, 0, flat);
        const full = rng.range(0.25, 1) * 0.26;
        d.use('ceramic', [0.08, 0.1, 0.1], 0, 0.3);
        slab(d, 0.381, y + 0.07, b, 0.002, y + 0.35, 0.022, 0, flat);
        d.use('lightline', full > 0.12 ? [0.42, 1, 0.8] : [1, 0.72, 0.4], 0);
        d.quad(
          [0.3845, y + 0.08, b + 0.012],
          [0.3845, y + 0.08, b - 0.012],
          [0.3845, y + 0.08 + full, b - 0.012],
          [0.3845, y + 0.08 + full, b + 0.012],
        );
      }
    d.use('ceramic', CORAL, 0.05, 0.3);
    for (const y of [1.26, 1.84])
      d.tube(
        [
          [0.4, y - 0.02, -half + 0.03],
          [0.4, y - 0.06, 0],
          [0.4, y - 0.02, half - 0.03],
        ],
        0.008,
        4,
      );
  },
});

/** A long blade of wood on two trestles, along x. Half of it is painted. */
export const longBlade = (x: number, z: number, turn: number): Piece => ({
  x,
  z,
  turn,
  large: true,
  solid: { hx: 1.3, hz: 0.26, top: 0.9 },
  draw(d, rng) {
    for (const s of [-1, 1]) {
      d.use('beam', [0.9, 0.7, 0.5], 0.12, 0.4);
      const a = s * 0.82;
      slab(d, a, 0.74, 0, 0.04, 0.8, 0.28, 0, flat);
      for (const u of [-1, 1])
        for (const w of [-1, 1])
          d.tube(
            [
              [a + u * 0.03, 0.75, w * 0.18],
              [a + u * 0.14, 0, w * 0.25],
            ],
            0.02,
            4,
          );
    }
    const [across, rows] = [10, 12];
    d.use('beam', [1.35, 1.1, 0.8], 0.1, 0.4);
    d.grid(
      across,
      rows,
      true,
      (i, j, p) => {
        const t = j / rows;
        const a = ((i % across) / across) * Math.PI * 2;
        const wide = (0.06 + 0.13 * Math.min(1, t * 6) * (1 - 0.7 * t)) * (j === rows ? 0.3 : 1);
        p[0] = -1.35 + t * 2.7;
        p[1] = 0.845 + Math.sin(a) * (0.045 - 0.03 * t) + Math.cos(a) * wide * 0.12 * (1 - t);
        p[2] = Math.cos(a) * wide;
        p[3] = p[0]!;
        p[4] = p[2]!;
      },
      (_, j) => (j > 8 ? [1.9, 2.3, 2.9] : [1.35, 1.1, 0.8]),
      false,
    );
    jarAtFoot(d);
    fine(d, () => bin(d, rng, [0.35, 0, 0.02], [0.16, 0.2, 0.2], TEAL));
  },
});

/** A pot of white paint below the blade. */
function jarAtFoot(d: Draft): void {
  steel(d);
  lathe(
    d,
    -0.3,
    0.05,
    [
      [0.085, 0],
      [0.085, 0.17],
      [0.078, 0.17],
      [0.078, 0.13],
    ],
    12,
    { plain: true },
  );
  d.use('ceramic', CREAM, 0, 0.3);
  lathe(
    d,
    -0.3,
    0.05,
    [
      [0.078, 0.14],
      [0, 0.141],
    ],
    12,
    { plain: true },
  );
}

/** Large rotor below the ceiling, on three ropes. */
export function hungRotor(d: Draft, y: number, top: number): void {
  for (let k = 0; k < 3; k++) {
    const a = 0.4 + (k / 3) * Math.PI * 2;
    posed(d, [0, y, 0], [0, -1, 0], [Math.cos(a), 0, Math.sin(a)], blade, 1.55);
    d.use('plaster', [0.72, 0.56, 0.36], 0.2, 0.4);
    d.tube(
      [
        [Math.cos(a) * 0.5, y + 0.02, Math.sin(a) * 0.5],
        [Math.cos(a) * 0.12, top, Math.sin(a) * 0.12],
      ],
      0.006,
      4,
    );
  }
  posed(d, [0, y, 0], X, [0, -1, 0], (own) => {
    own.use('ceramic', CORAL, 0.08, 0.3);
    lathe(
      own,
      0,
      0,
      [
        [0, -0.09],
        [0.12, -0.08],
        [0.14, -0.02],
        [0.13, 0.07],
        [0.08, 0.15],
        [0, 0.19],
      ],
      14,
      { plain: true },
    );
  });
}
