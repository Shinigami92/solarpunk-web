import type { Random } from '../../random.ts';
import { iron, orb, plank, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { boule, bowl, CORAL, SKY, spotAt, SUN, TEAL } from './bakery-things.ts';
import { front } from './herbs-things.ts';
import { cutting, vegetable } from './kitchen-harvest.ts';
import {
  bowls,
  cookpot,
  enamel,
  FLAT,
  glazeOf,
  hangTool,
  hung,
  jar,
  jug,
  matt,
  pan,
  plates,
  toned,
  towel,
  tumbler,
  turned,
  WARM,
  type Tool,
} from './kitchen-things.ts';
import { glazeAt } from './pottery-things.ts';

/** Cupboards along the back wall. Above them hang pans and stand jars in all colours. */
export function worktop(x: number, z: number, half: number): Piece {
  const [deep, top] = [0.6, 0.9];
  return {
    x,
    z,
    large: true,
    more: [
      { x: deep / 2, z: 0, hx: deep / 2, hz: half, top },
      { x: 0.13, z: 0, hx: 0.13, hz: half - 0.1, bottom: 2, top: 2.6 },
    ],
    draw(d, rng) {
      matt(d, [0.3, 0.22, 0.17]);
      slab(d, deep / 2 - 0.05, 0, 0, deep / 2 - 0.06, 0.1, half - 0.03, 0, FLAT);
      const count = Math.round(half / 0.32);
      const wide = (half * 2) / count;
      d.use('beam', [0.42, 0.5, 0.46], 0.12, 0.3);
      slab(d, deep / 2 - 0.02, 0.1, 0, deep / 2 - 0.02, top - 0.04, half, 0, FLAT);
      for (let k = 0; k < count; k++) {
        const b = -half + (k + 0.5) * wide;
        // Painted wood keeps its grain.
        d.use('beam', toned([0.42, 1.02, 1.12], rng.range(0.9, 1.1)), 0.1, k * 0.23);
        const drawers = k % 3 === 1;
        for (const [low, high] of drawers
          ? ([
              [0.13, 0.36],
              [0.375, 0.6],
              [0.615, 0.84],
            ] as const)
          : ([[0.13, 0.84]] as const)) {
          front(
            d.at(deep - 0.022, (low + high) / 2, b, 0),
            (high - low) / 2,
            wide / 2 - 0.012,
            0.012,
          );
          brass(d);
          orb(
            d,
            deep - 0.004,
            drawers ? high - 0.07 : 0.62,
            b + (drawers ? 0 : ((k % 2) * 2 - 1) * (wide / 2 - 0.07)),
            0.015,
            { sides: 7, rows: 4 },
          );
          d.use('beam', [0.42, 1.02, 1.12], 0.1, k * 0.23);
        }
      }
      d.use('limestone', [0.98, 0.9, 0.8], 0.1, 0.4);
      slab(d, deep / 2, top - 0.04, 0, deep / 2 + 0.02, top, half + 0.02, 0, { bevel: 0.01 });
      onWorktop(d, rng, top, half);
      // Pans from the largest to the smallest, and tools between them
      wood(d, 0.4);
      slab(d, 0.012, 1.9, 0, 0.012, 1.97, half - 0.1, 0, { bevel: 0.004 });
      const sizes = [0.17, 0.15, 0.135, 0.12, 0.105, 0.09];
      sizes.forEach((r, k) =>
        pan(
          d.at(0.024, 0, 0, 0),
          1.735 - r,
          -half + 0.45 + k * 0.56 - k * k * 0.012,
          r,
          k === 1 || k === 4 ? 'iron' : 'copper',
        ),
      );
      const tools: readonly Tool[] = [
        'ladle',
        'whisk',
        'skimmer',
        'spoon',
        'turner',
        'ladle',
        'spoon',
        'whisk',
      ];
      tools.forEach((tool, k) => {
        const own = d.at(0.055, 1.92, half - 0.32 - k * 0.24, 0);
        hangTool(own, tool);
        brass(d);
        rod(
          d,
          [0.02, 1.93, half - 0.32 - k * 0.24],
          [0.062, 1.935, half - 0.32 - k * 0.24],
          0.005,
          4,
        );
      });
      for (const y of [2.12, 2.48]) {
        wood(d, y);
        slab(d, 0.125, y - 0.03, 0, 0.125, y, half - 0.1, 0, { bevel: 0.005 });
        iron(d);
        for (const b of [-half + 0.4, 0, half - 0.4])
          plank(d, [0.01, y - 0.16, b], [0.2, y - 0.03, b], 0.02, 0.012, [0, 0, 1], FLAT);
      }
      const DRY: readonly Vec3[] = [
        [0.72, 0.2, 0.06],
        [0.86, 0.62, 0.14],
        [0.42, 0.46, 0.16],
        [0.36, 0.16, 0.08],
        [0.88, 0.8, 0.6],
        [0.6, 0.32, 0.12],
      ];
      for (let k = 0; k * 0.15 < half * 2 - 0.4; k++)
        if (k % 5 !== 3)
          jar(
            d.at(0.13 + rng.range(-0.02, 0.02), 2.12, -half + 0.2 + k * 0.15, 0),
            DRY[(k * 5 + 1) % 6]!,
            0.05,
            rng.range(0.14, 0.2),
            rng.range(0.5, 0.85),
          );
      for (let k = 0; k * 0.56 < half * 2 - 0.5; k++) {
        const own = d.at(0.13, 2.48, -half + 0.28 + k * 0.56, 0);
        const t = (k * 0.56) / (half * 2);
        if (k % 4 === 3)
          jug(
            d.at(0.13, 2.48, -half + 0.28 + k * 0.56, 0.4),
            glazeAt(t, 0.55),
            1.05,
            glazeAt(1 - t, 0.5),
          );
        else
          bowls(
            own,
            0.12,
            [glazeAt(t, 0.36), glazeAt(t + 0.05, 0.5), glazeAt(t + 0.1, 0.66)].slice(
              0,
              2 + (k % 2),
            ),
          );
      }
    },
  };
}

function onWorktop(d: Draft, rng: Random, y: number, half: number): void {
  const at = (a: number, b: number, turn = 0): Draft => d.at(a, y, b, turn);
  // Oil and vinegar, a mortar and what gets ground in it
  for (const [k, tint] of (
    [
      [0.5, 0.52, 0.1],
      [0.36, 0.08, 0.08],
      [0.74, 0.6, 0.16],
    ] as const
  ).entries()) {
    enamel(d, tint);
    turned(
      d,
      [0.14 + (k % 2) * 0.05, y, -half + 0.2 + k * 0.1],
      [
        [0.036, 0],
        [0.04, 0.01],
        [0.04, 0.16],
        [0.014, 0.22],
        [0.014, 0.29],
        [0, 0.295],
      ],
      9,
    );
  }
  bowl(d, 0.36, y, -half + 0.72, 0.16, SUN, [0.52, 0.6, 0.2]);
  cutting(at(0.34, -half + 1.2, 0.05), rng, 'leek', [0.82, 0.88, 0.62]);
  d.use('limestone', [0.72, 0.7, 0.68], 0.1, 0.4);
  turned(
    d,
    [0.3, y, -0.7],
    [
      [0.07, 0],
      [0.055, 0.02],
      [0.095, 0.07],
      [0.1, 0.15],
      [0.084, 0.15],
      [0.07, 0.08],
      [0, 0.06],
    ],
    13,
  );
  wood(d, 0.7);
  d.tube(
    [
      [0.28, y + 0.07, -0.7],
      [0.34, y + 0.24, -0.62],
    ],
    (t) => 0.012 + 0.01 * (1 - t),
    6,
  );
  for (const [b, tint] of [
    [-0.32, CORAL],
    [-0.12, TEAL],
    [0.08, SUN],
  ] as const) {
    const tins = at(0.16, b);
    enamel(tins, tint);
    turned(
      tins,
      [0, 0, 0],
      [
        [0.075, 0],
        [0.078, 0.01],
        [0.078, 0.2],
        [0.082, 0.205],
        [0.082, 0.235],
        [0, 0.24],
      ],
      14,
      [tint, tint, tint, WARM, WARM, WARM],
    );
    wood(tins, 0.4);
    orb(tins, 0, 0.255, 0, 0.018, { sides: 7, rows: 4 });
  }
  jug(at(0.4, 0.3, 0.6), WARM, 1.1, TEAL);
  bowl(d, 0.32, y, 0.72, 0.18, TEAL);
  for (const [k, kind] of (['lemon', 'lemon', 'onion', 'tomato', 'lemon'] as const).entries()) {
    const a = k * 1.3;
    vegetable(
      at(0.32 + Math.cos(a) * 0.07, 0.72 + Math.sin(a) * 0.07).at(0, k === 4 ? 0.11 : 0.07, 0, a),
      rng,
      kind,
      1.1,
    );
  }
  cutting(at(0.33, 1.2, -0.1), rng, 'courgette', [0.72, 0.82, 0.46]);
  boule(d, spotAt(0.3, y, 1.72, 0.3), 0.13, 1.05);
  for (let k = 0; k < 4; k++)
    jar(
      at(0.12, half - 0.62 + k * 0.13),
      [
        [0.9, 0.52, 0.12],
        [0.62, 0.08, 0.1],
        [0.78, 0.68, 0.2],
        [0.3, 0.12, 0.26],
      ][k] as unknown as Vec3,
      0.052,
      0.16,
      0.85,
    );
}

/** Two hundred plates, and no two of them have the same colour. */
export function plateWall(x: number, z: number, half: number): Piece {
  const [rows, columns, foot, pitch] = [8, 25, 0.62, 0.222];
  const tall = foot + rows * pitch + 0.03;
  return {
    x,
    z,
    large: true,
    more: [
      { x: 0.24, z: 0, hx: 0.24, hz: half, top: foot },
      { x: 0.11, z: 0, hx: 0.11, hz: half, bottom: foot, top: tall },
    ],
    draw(d, rng) {
      wood(d, 0.4);
      slab(d, 0.22, 0.08, 0, 0.22, foot - 0.035, half - 0.01, 0, FLAT);
      slab(d, 0.24, foot - 0.035, 0, 0.25, foot, half + 0.01, 0, { bevel: 0.008 });
      matt(d, [0.3, 0.22, 0.17]);
      slab(d, 0.2, 0, 0, 0.19, 0.08, half - 0.04, 0, FLAT);
      const doors = 6;
      for (let k = 0; k < doors; k++) {
        const b = -half + ((k + 0.5) / doors) * half * 2;
        for (const [low, high] of [
          [0.11, 0.33],
          [0.345, 0.565],
        ] as const) {
          wood(d, (k * 0.31 + low) % 1);
          front(d.at(0.44, (low + high) / 2, b, 0), (high - low) / 2, half / doors - 0.012, 0.013);
          brass(d);
          rod(d, [0.47, high - 0.06, b - 0.05], [0.47, high - 0.06, b + 0.05], 0.007, 5);
        }
      }
      d.use('beam', [0.6, 0.45, 0.32], 0.12, 0.7, 0.85);
      d.quad([0.012, foot, half], [0.012, foot, -half], [0.012, tall, -half], [0.012, tall, half]);
      for (const b of [-half + 0.015, half - 0.015]) {
        wood(d, 0.2);
        slab(d, 0.1, foot, b, 0.1, tall, 0.015, 0, { bevel: 0.004 });
      }
      wood(d, 0.55);
      slab(d, 0.11, tall, 0, 0.12, tall + 0.035, half + 0.02, 0, { bevel: 0.01 });
      const step = (half * 2 - 0.14) / columns;
      for (let row = 0; row < rows; row++) {
        const y = foot + row * pitch;
        if (row > 0) {
          wood(d, row * 0.17);
          slab(d, 0.1, y - 0.014, 0, 0.09, y, half - 0.03, 0, FLAT);
        }
        brass(d);
        rod(d, [0.185, y + 0.03, -half + 0.03], [0.185, y + 0.03, half - 0.03], 0.0035, 4);
        for (let k = 0; k < columns; k++) {
          const r = 0.099 * (0.92 + 0.08 * Math.sin(k * 5 + row * 3));
          const b = -half + 0.07 + (k + 0.5) * step;
          // Colours flow from side to side, and from dark to pale.
          const t = (k + 0.35 * row) / (columns + rows * 0.35);
          const light = 0.44 + (0.42 * row) / (rows - 1) + 0.07 * Math.sin(k * 2.1 + row);
          const tint = glazeAt(t + rng.range(-0.015, 0.015), light);
          const own = d.at(0.085, y + r + 0.002, b, 0.36);
          enamel(own, tint);
          hung(
            own,
            [0, 0, 0],
            [
              [r, 0.014],
              [r * 0.68, 0.001],
              [0, 0.002],
            ],
            10,
            [toned(tint, 0.62), toned(tint, 1.14), toned(tint, 1.14)],
            0.06,
          );
        }
      }
    },
  };
}

const WASH = { base: [1, 0.86, 0.74], stone: [0.94, 0.88, 0.78], cloth: CORAL } as const;

/** Two basins of stone, a rack for what is clean and a pile of what is not. */
export function washUp(
  x: number,
  z: number,
  turn: number,
  half: number,
  look: { base: Vec3; stone: Vec3; cloth: Vec3 } = WASH,
): Piece {
  const [deep, top] = [0.62, 0.9];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top }],
    draw(d, rng) {
      d.use('brick', look.base, 0.2, 0.3);
      for (const b of [-half + 0.12, 0, half - 0.12])
        slab(d, deep / 2 - 0.02, 0, b, deep / 2 - 0.05, top - 0.24, 0.12, 0, FLAT);
      wood(d, 0.4);
      slab(d, deep / 2, 0.22, 0, deep / 2 - 0.06, 0.25, half - 0.1, 0, FLAT);
      const stone = (): void => void d.use('limestone', look.stone, 0.1, 0.4);
      const basins = [-half * 0.42, half * 0.12] as const;
      const [hb, hd] = [0.3, 0.22];
      const rim = (z0: number, z1: number, a0: number, a1: number): void => {
        stone();
        slab(d, (a0 + a1) / 2, top - 0.24, (z0 + z1) / 2, (a1 - a0) / 2, top, (z1 - z0) / 2, 0, {
          bevel: 0.008,
        });
      };
      const [m0, m1] = [0.32 - hd, 0.32 + hd];
      rim(-half, basins[0] - hb, 0, deep);
      rim(basins[0] + hb, basins[1] - hb, 0, deep);
      rim(basins[1] + hb, half, 0, deep);
      for (const b of basins) {
        rim(b - hb, b + hb, 0, m0);
        rim(b - hb, b + hb, m1, deep);
        d.use('ceramic', b === basins[0] ? [0.5, 0.72, 0.72] : [0.62, 0.8, 0.78], 0.02, 0.3);
        d.quad(
          [m0, top - 0.09, b - hb],
          [m0, top - 0.09, b + hb],
          [m1, top - 0.09, b + hb],
          [m1, top - 0.09, b - hb],
          0.5,
          1.5,
        );
        brass(d);
        d.tube(
          [
            [0.06, top, b],
            [0.06, top + 0.24, b],
            [0.09, top + 0.31, b],
            [0.16, top + 0.33, b],
            [0.23, top + 0.3, b],
            [0.24, top + 0.25, b],
          ],
          0.013,
          7,
        );
        for (const way of [-1, 1]) {
          turned(
            d,
            [0.06, top, b + way * 0.1],
            [
              [0.018, 0],
              [0.012, 0.03],
              [0.012, 0.06],
              [0.03, 0.065],
              [0.03, 0.08],
              [0, 0.085],
            ],
            8,
          );
        }
      }
      // Foam, and bowls that wait in it
      matt(d, [0.97, 0.97, 0.95]);
      for (let k = 0; k < 16; k++)
        orb(
          d,
          0.32 + rng.range(-0.17, 0.17),
          top - 0.085,
          basins[0] + rng.range(-0.24, 0.24),
          rng.range(0.018, 0.045),
          { tall: 0.6, sides: 6, rows: 3 },
        );
      bowls(d.at(0.34, top - 0.1, basins[0] + 0.1, 0), 0.1, [SUN, CORAL]);
      bowls(d.at(0.36, top, -half + 0.2, 0), 0.1, [WARM, TEAL, SUN, CORAL, SKY, WARM, TEAL]);
      plates(d.at(0.14, top, -half + 0.2, 0), 0.115, [SKY, WARM, SUN, WARM, TEAL, WARM]);
      // The rack with clean plates that stand on their edges
      wood(d, 0.6);
      const first = basins[1] + hb + 0.1;
      const last = half - 0.06;
      for (const a of [0.11, 0.46])
        slab(d, a, top + 0.02, (first + last) / 2, 0.012, top + 0.04, (last - first) / 2, 0, FLAT);
      for (const a of [0.11, 0.46])
        slab(d, a, top + 0.15, (first + last) / 2, 0.008, top + 0.165, (last - first) / 2, 0, FLAT);
      for (const b of [first, last])
        for (const a of [0.11, 0.46]) slab(d, a, top, b, 0.013, top + 0.17, 0.013, 0, FLAT);
      const count = Math.floor((last - first - 0.06) / 0.05);
      for (let k = 0; k < count; k++) {
        const tint = glazeAt(rng.next(), rng.range(0.4, 0.7));
        const own = d.at(
          0.3,
          top + 0.15,
          first + 0.05 + k * 0.05,
          Math.PI / 2 + rng.range(-0.06, 0.06),
        );
        enamel(own, tint);
        hung(
          own,
          [0, 0, 0],
          [
            [0.115, 0.008],
            [0.08, 0],
            [0, 0],
          ],
          11,
          [toned(tint, 0.8), tint, tint],
        );
        enamel(own, toned(tint, 0.8));
        own.grid(11, 1, true, (i, j, p) => {
          const a = (-(i % 11) / 11) * TAU;
          const q = j ? 0 : 0.115;
          p.set([j ? -0.006 : 0.007, Math.sin(a) * q, -Math.cos(a) * q, 0.5, 1.5]);
        });
      }
      // Cups on hooks below a board, and dry cloths
      wood(d, 0.3);
      slab(d, 0.1, 1.72, 0, 0.1, 1.75, half - 0.1, 0, { bevel: 0.006 });
      for (let k = 0; k * 0.2 < half * 2 - 0.4; k++) {
        const b = -half + 0.24 + k * 0.2;
        brass(d);
        rod(d, [0.1, 1.72, b], [0.1, 1.69, b], 0.003, 4);
        tumbler(d.at(0.1, 1.6, b, 0), glazeOf(k * 2 + 1));
        if (k % 3 === 0) bowls(d.at(0.1, 1.75, b, 0), 0.085, [glazeOf(k), WARM]);
      }
      towel(d.at(deep + 0.004, top - 0.26, half * 0.56, 0), 0.15, 0.34, look.cloth);
      wood(d, 0.5);
      for (const b of [-half * 0.45, half * 0.45]) {
        turned(
          d,
          [deep / 2, 0.25, b],
          [
            [0.13, 0],
            [0.17, 0.24],
            [0.155, 0.24],
            [0.13, 0.05],
            [0, 0.05],
          ],
          13,
        );
        brass(d);
        for (const h of [0.05, 0.19])
          turned(
            d,
            [deep / 2, 0.25 + h, b],
            [
              [0.139 + h * 0.13, 0],
              [0.144 + h * 0.13, 0.02],
            ],
            13,
          );
        wood(d, 0.5);
      }
    },
  };
}

/** Aprons in all sizes on a rail with hooks, since everybody cooks here once a month. */
export function aprons(
  x: number,
  z: number,
  turn: number,
  half: number,
  tints: readonly Vec3[],
): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0.06, z: 0, hx: 0.06, hz: half, bottom: 0.7, top: 1.85 }],
    draw(d, rng) {
      wood(d, 0.4);
      slab(d, 0.011, 1.74, 0, 0.011, 1.84, half, 0, { bevel: 0.006 });
      tints.forEach((tint, k) => {
        const b = -half + ((k + 0.5) / tints.length) * half * 2;
        const size = [1, 0.95, 0.62, 1.04, 0.72, 0.98, 0.9][k % 7]!;
        const y = 1.77;
        brass(d);
        d.tube(
          [
            [0.02, y, b],
            [0.08, y - 0.01, b],
            [0.09, y + 0.035, b],
          ],
          0.006,
          4,
        );
        apron(d.at(0, y, b, rng.range(-0.04, 0.04)), size, tint);
      });
    },
  };
}

function apron(d: Draft, size: number, tint: Vec3): void {
  const rows: readonly (readonly [down: number, half: number])[] = [
    [0.98, 0.2],
    [0.72, 0.195],
    [0.46, 0.18],
    [0.4, 0.12],
    [0.27, 0.1],
    [0.13, 0.095],
  ];
  d.use('fabric', tint, 0.1, 0.05);
  d.grid(8, rows.length - 1, false, (i, j, p) => {
    const [down, half] = rows[j]!;
    const u = 1 - (i / 8) * 2;
    const fold = Math.max(0, down - 0.3);
    p.set([
      (0.05 + 0.045 * Math.sin(u * 8) * fold + 0.014 * (1 - u * u)) * size,
      -down * size,
      u * half * size,
      u * 0.2,
      down,
    ]);
  });
  const dark = toned(tint, 0.75);
  matt(d, dark);
  slab(d, 0.075 * size, -0.68 * size, 0, 0.005, -0.52 * size, 0.09 * size, 0, FLAT);
  for (const way of [-1, 1])
    d.tube(
      [
        [0.055 * size, -0.14 * size, way * 0.085 * size],
        [0.07, -0.05 * size, way * 0.05 * size],
        [0.085, 0.004, 0],
      ],
      0.007,
      3,
    );
}

/** What the shelf beside the stove holds: glasses with colours of the whole summer. */
export function pantry(d: Draft, rng: Random, level: number, from: number, to: number): void {
  const wide = to - from;
  const middle = (from + to) / 2;
  if (level < 0.1) {
    cookpot(d.at(0.18, level, middle - 0.18, 0.4), rng, {
      r: 0.16,
      tall: 0.24,
      skin: rng.pick([TEAL, SKY]),
      lid: true,
    });
    bowls(d.at(0.18, level, middle + 0.2, 0), 0.15, [WARM, SUN, WARM]);
    return;
  }
  const SUMMER: readonly Vec3[] = [
    [0.78, 0.1, 0.05],
    [0.92, 0.48, 0.08],
    [0.44, 0.5, 0.14],
    [0.34, 0.05, 0.16],
    [0.9, 0.72, 0.24],
    [0.6, 0.22, 0.08],
  ];
  const first = rng.int(0, 5);
  const count = Math.floor((wide - 0.02) / 0.158);
  for (let k = 0; k < count; k++) {
    const b = from + ((k + 0.5) / count) * wide;
    // Each kind takes a part of the board.
    const kind = SUMMER[(first + Math.floor((k / count) * 2.4)) % 6]!;
    if (!rng.chance(0.04))
      jar(
        d.at(0.17, level, b, 0),
        toned(kind, rng.range(0.85, 1.12)),
        0.058,
        rng.range(0.17, 0.23),
        0.88,
      );
  }
}
