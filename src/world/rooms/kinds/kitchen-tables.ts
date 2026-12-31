import { iron, orb, plank, rod, slab, strokes } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, hoop, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import { writing } from '../furniture.ts';
import type { Piece } from '../room.ts';
import { bowl, bread, CORAL, dust, rollingPin, SKY, spotAt, SUN, TEAL } from './bakery-things.ts';
import { cutting, vegetable, type Veg } from './kitchen-harvest.ts';
import { SOUPS } from './kitchen-stove.ts';
import {
  cookpot,
  dumpling,
  enamel,
  FLAT,
  hung,
  jug,
  matt,
  setting,
  steamer,
  toned,
  turned,
  WARM,
} from './kitchen-things.ts';
import { glazeAt } from './pottery-things.ts';

const HERBS: Vec3 = [0.3, 0.44, 0.16];

/** Table at the window where everybody cuts, kneads and folds. */
export function prepTable(x: number, z: number, turn: number, half: number): Piece {
  const [hx, top] = [0.5, 0.88];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz: half, top },
    draw(d, rng) {
      for (let k = 0; k < 7; k++) {
        d.use('beam', toned([1, 0.8, 0.6], 0.92 + (k % 3) * 0.08), 0.12, k * 0.31);
        slab(d, -hx + (k + 0.5) * (hx / 3.5), top - 0.08, 0, hx / 7 - 0.0015, top, half, 0, {
          bevel: 0.004,
          shift: k,
        });
      }
      wood(d, 0.6);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          slab(d, a * (hx - 0.08), 0, b * (half - 0.1), 0.045, top - 0.08, 0.045, 0, {
            bevel: 0.008,
          });
      slab(d, 0, 0.22, 0, hx - 0.06, 0.25, half - 0.08, 0, FLAT);
      for (const a of [-1, 1])
        slab(d, a * (hx - 0.06), top - 0.2, 0, 0.015, top - 0.08, half - 0.12, 0, FLAT);
      // Dumplings in rows, as different as those who made them
      const y = top + 0.001;
      dust(d, rng, 0.02, y, half - 0.75, 0.42);
      wood(d, 0.15);
      slab(d, 0.2, y, half - 0.42, 0.21, y + 0.018, 0.32, 0.05, { bevel: 0.005 });
      for (let i = 0; i < 4; i++)
        for (let k = 0; k < 6; k++) {
          if (i === 3 && k > 2) continue;
          const own = d.at(0.07 + i * 0.09, y + 0.018, half - 0.67 + k * 0.1, k * 2.1 + i);
          dumpling(
            own,
            0.031 * [1, 1.25, 0.85, 1.1][(i + k * 3) % 4]!,
            toned([0.95, 0.85, 0.68], rng.range(0.9, 1.06)),
          );
        }
      matt(d, [0.93, 0.82, 0.62]);
      for (let k = 0; k < 7; k++)
        turned(
          d,
          [-0.12 - (k % 2) * 0.12, y + 0.002, half - 0.95 + k * 0.085],
          [
            [0.05, 0],
            [0.047, 0.004],
            [0, 0.005],
          ],
          11,
        );
      orb(d, -0.3, y + 0.07, half - 0.3, 0.13, { tall: 0.6, sides: 12, rows: 6 });
      rollingPin(d, 0.05, y, half - 1.1, 1.2);
      bowl(d, -0.28, y, half - 0.68, 0.14, SKY, [0.42, 0.5, 0.2]);
      cutting(d.at(-0.26, y, -0.12, Math.PI), rng, 'carrot', [0.94, 0.4, 0.08]);
      cutting(d.at(0.26, y, -0.3, 0), rng, 'aubergine', [0.84, 0.82, 0.62]);
      bowl(d, 0.3, y, 0.16, 0.13, SUN, [0.92, 0.4, 0.08]);
      bowl(d, -0.2, y, -0.62, 0.17, CORAL, [0.4, 0.56, 0.2]);
      const heap: readonly [Parameters<typeof vegetable>[2], number, number, number][] = [
        ['cabbage', 0.22, -half + 0.72, 0.4],
        ['pumpkin', -0.22, -half + 0.3, 0.2],
        ['leek', 0.24, -half + 0.4, -0.2],
        ['leek', 0.22, -half + 0.33, -0.12],
        ['leek', 0.27, -half + 0.26, -0.25],
        ['pepper', -0.02, -half + 0.62, 1],
        ['pepper', 0.04, -half + 0.52, 2],
        ['beet', -0.32, -half + 0.72, 2.4],
        ['beet', -0.24, -half + 0.64, 3],
        ['onion', 0.02, -half + 0.78, 0],
      ];
      for (const [kind, a, b, by] of heap) vegetable(d.at(a, y, b, by), rng, kind);
      // Below: large bowls, a sieve and baskets
      bowl(d, 0, 0.25, -half + 0.45, 0.22, WARM);
      bowl(d, 0, 0.32, -half + 0.45, 0.21, TEAL);
      cookpot(d.at(0, 0.25, 0.05, 0.4), rng, { r: 0.2, tall: 0.26, skin: SUN, lid: true });
      steamer(d.at(0, 0.25, half - 0.5, 0), 0.2, 3, false);
    },
  };
}

/** Table for ten with everything on it. It stands along z. */
export function longTable(x: number, z: number, turn: number, half: number, tint: Vec3): Piece {
  const [hx, y] = [0.42, 0.76];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz: half, top: y },
    draw(d, rng) {
      for (let k = 0; k < 4; k++) {
        d.use('beam', toned([0.98, 0.78, 0.58], 0.9 + (k % 3) * 0.07), 0.12, k * 0.27 + half);
        slab(d, -hx + (k + 0.5) * (hx / 2), y - 0.045, 0, hx / 4 - 0.002, y, half, 0, {
          bevel: 0.006,
          shift: k,
        });
      }
      // Its feet and its frame have the colour of the benches.
      d.use('plaster', tint, 0.1, 0.3);
      for (const b of [-1, 1]) {
        for (const a of [-1, 1])
          plank(
            d,
            [a * 0.32, 0, b * (half - 0.32)],
            [a * 0.12, y - 0.045, b * (half - 0.32)],
            0.07,
            0.05,
            [0, 0, 1],
            { bevel: 0.006 },
          );
        slab(d, 0, 0.32, b * (half - 0.32), 0.24, 0.38, 0.022, 0, FLAT);
      }
      slab(d, 0, 0.33, 0, 0.025, 0.37, half - 0.34, 0, FLAT);
      const count = Math.floor((half * 2) / 0.72);
      for (let k = 0; k < count; k++)
        for (const way of [-1, 1]) {
          if (rng.chance(0.27)) continue;
          const b = -half + ((k + 0.5) / count) * half * 2 + rng.range(-0.05, 0.05);
          const own = d.at(way * (hx - 0.16), y, b, way > 0 ? Math.PI : 0);
          setting(
            own,
            rng,
            glazeAt(rng.next(), rng.range(0.4, 0.68)),
            SOUPS[k % 2 ? 0 : 3]!,
            glazeAt(rng.next(), 0.55),
          );
        }
      // What everybody shares stands in the middle.
      cookpot(d.at(0, y, half * 0.1, 0.3), rng, {
        r: 0.14,
        tall: 0.15,
        soup: SOUPS[0]!,
        bits: [
          [0.9, 0.2, 0.08],
          [0.95, 0.8, 0.5],
        ],
      });
      wood(d, 0.3);
      slab(d, 0, y, -half * 0.52, 0.1, y + 0.016, 0.24, 0.08, { bevel: 0.005 });
      bread(d, spotAt(0, y + 0.016, -half * 0.52, 1.6), 0.36, 0.13, 0.1, 3, 1);
      jug(d.at(0.02, y, half * 0.42, 1.2), SKY, 0.95, WARM);
      jug(d.at(-0.02, y, -half * 0.2, -0.6), WARM, 0.9, tint);
      bowl(d, 0.02, y, half * 0.72, 0.13, TEAL, [0.42, 0.6, 0.2]);
      enamel(d, SUN);
      turned(
        d,
        [-0.02, y, -half * 0.84],
        [
          [0.03, 0],
          [0.05, 0.04],
          [0.03, 0.12],
          [0.036, 0.14],
          [0.03, 0.138],
        ],
        10,
      );
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4;
        const tip: Vec3 = [
          -0.02 + Math.cos(a) * 0.07,
          y + 0.3 + (k % 3) * 0.03,
          -half * 0.84 + Math.sin(a) * 0.07,
        ];
        matt(d, HERBS);
        d.tube([[-0.02, y + 0.12, -half * 0.84], tip], 0.0025, 3);
        matt(d, k % 2 ? [0.95, 0.72, 0.14] : [0.88, 0.32, 0.22]);
        orb(d, ...tip, 0.022, { tall: 0.6, sides: 6, rows: 4 });
      }
    },
  };
}

/** Bench without a back, in one colour. */
export function bench(x: number, z: number, turn: number, half: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.16, hz: half, top: 0.46, walkable: true },
    draw(d) {
      d.use('plaster', tint, 0.1, 0.3);
      slab(d, 0, 0.42, 0, 0.16, 0.46, half, 0, { bevel: 0.01 });
      for (const b of [-half + 0.25, half - 0.25]) slab(d, 0, 0, b, 0.13, 0.42, 0.022, 0, FLAT);
      slab(d, 0, 0.24, 0, 0.014, 0.3, half - 0.26, 0, FLAT);
    },
  };
}

/** Striped cloth that hangs below the ceiling like those above the stalls of the market. */
export function awning(
  x: number,
  z: number,
  y: number,
  long: number,
  wide: number,
  tint: Vec3,
): Piece {
  return {
    x,
    z,
    y,
    draw(d) {
      const [stripes, rows] = [9, 10];
      const sag = 0.24;
      for (let k = 0; k < stripes; k++) {
        const color: Vec3 = k % 2 ? [0.94, 0.88, 0.74] : tint;
        const paint = (): void => void d.use('plaster', color, 0.05, 0.3);
        d.sheet(
          1,
          rows,
          0.006,
          (i, j, p) => {
            const a = ((k + i) / stripes - 0.5) * long;
            const t = (j / rows) * 2 - 1;
            p[0] = a;
            p[1] = -sag * (1 - t * t) * (1 - 0.18 * (a / (long / 2)) ** 2);
            p[2] = (t * wide) / 2;
            p[3] = 0.4;
            p[4] = j * 0.02;
          },
          paint,
          paint,
        );
      }
      wood(d, 0.4);
      for (const b of [-1, 1])
        rod(
          d,
          [-long / 2 - 0.05, 0, (b * wide) / 2],
          [long / 2 + 0.05, 0, (b * wide) / 2],
          0.014,
          6,
        );
    },
  };
}

/** Who cooks when: a slate with the days of a month, and a sign of enamel for each cook. */
export function rota(x: number, y: number, z: number, turn: number): Piece {
  const [w, h] = [1.25, 0.72];
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      wood(d, 0.4);
      slab(d, 0.014, -h - 0.04, 0, 0.014, h + 0.04, w + 0.04, 0, { bevel: 0.006 });
      matt(d, [0.09, 0.13, 0.12]);
      d.quad([0.0295, -h, w], [0.0295, -h, -w], [0.0295, h, -w], [0.0295, h, w]);
      const board = { o: [0.0295, 0, 0], right: [0, 0, -1], up: [0, 1, 0] } as const;
      d.use('plaster', [0.96, 0.95, 0.88], 0, 0.4);
      strokes(
        d,
        board,
        [...writing(rng, -0.95, h - 0.17, 1.5, 0.1), ...chalkPot(0.9, h - 0.13)],
        0.005,
      );
      const [left, top, cw, ch] = [-w + 0.08, h - 0.36, (w * 2 - 0.16) / 7, 0.25];
      const lines: (readonly [number, number])[][] = [];
      for (let k = 0; k <= 7; k++)
        lines.push([
          [left + k * cw, top],
          [left + k * cw, top - ch * 4],
        ]);
      for (let k = 0; k <= 4; k++)
        lines.push([
          [left, top - k * ch],
          [left + cw * 7, top - k * ch],
        ]);
      for (let k = 0; k < 7; k++)
        lines.push(...writing(rng, left + k * cw + 0.07, top + 0.03, 0.2, 0.05));
      strokes(d, board, lines, 0.0035);
      for (let week = 0; week < 4; week++)
        for (let day = 0; day < 7; day++) {
          const count = 1 + ((week * 7 + day * 5) % 3);
          for (let k = 0; k < count; k++) {
            const u = left + (day + 0.5) * cw + (k - (count - 1) / 2) * 0.1;
            const v = top - (week + 0.5) * ch + rng.range(-0.02, 0.02);
            const tint = glazeAt(((day * 3 + week * 5 + k * 7) % 13) / 12, 0.45 + (k % 3) * 0.1);
            enamel(d, tint);
            hung(
              d,
              [0.03, v, -u],
              [
                [0.043, 0],
                [0.04, 0.007],
                [0, 0.009],
              ],
              [4, 12, 6, 5][(day + week + k) % 4]!,
              [toned(tint, 0.7), tint, toned(tint, 1.1)],
            );
          }
        }
    },
  };
}

/** Chalk drawing of a pot with steam above it. */
function chalkPot(x: number, y: number): (readonly [number, number])[][] {
  return [
    [
      [x - 0.1, y + 0.02],
      [x - 0.09, y - 0.09],
      [x + 0.09, y - 0.09],
      [x + 0.1, y + 0.02],
      [x - 0.1, y + 0.02],
    ],
    [
      [x - 0.1, y],
      [x - 0.14, y - 0.01],
      [x - 0.1, y - 0.04],
    ],
    [
      [x + 0.1, y],
      [x + 0.14, y - 0.01],
      [x + 0.1, y - 0.04],
    ],
    ...[-0.05, 0, 0.05].map((a): [number, number][] => [
      [x + a, y + 0.04],
      [x + a + 0.015, y + 0.06],
      [x + a - 0.01, y + 0.085],
      [x + a + 0.01, y + 0.11],
    ]),
  ];
}

/** Small bulbs on a wire that hangs in bows along x. */
export function bulbs(x: number, z: number, y: number, half: number): Piece {
  return {
    x,
    z,
    y,
    glow: { y: -0.35, power: 1.5 },
    draw(d) {
      const bows = 3;
      const line = Array.from({ length: bows * 6 + 1 }, (_, i): Vec3 => {
        const t = (i % 6) / 6;
        return [-half + (i / (bows * 6)) * half * 2, -0.62 * t * (1 - t) - 0.02, 0];
      });
      iron(d);
      d.tube(line, 0.006, 4);
      line.forEach(([a, b], i) => {
        if (i % 2 === 0) return;
        iron(d);
        rod(d, [a, b, 0], [a, b - 0.035, 0], 0.011, 5);
        d.use('emissive', [1, 0.78, 0.46], 0, 1.1);
        orb(d, a, b - 0.062, 0, 0.031, { sides: 6, rows: 4 });
      });
    },
  };
}

/** Handcart of a stall with everything that nobody bought. It points along x. */
export function marketCart(x: number, z: number, turn: number): Piece {
  const [hx, hz, y] = [0.62, 0.36, 0.62];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: hx + 0.04, hz: hz + 0.09, top: 0.95 },
    draw(d, rng) {
      d.use('beam', toned(TEAL, 2.1), 0.2, 0.3);
      slab(d, 0, y - 0.04, 0, hx, y, hz, 0, { bevel: 0.006 });
      for (const way of [-1, 1]) {
        slab(d, 0, y, way * hz, hx, y + 0.16, 0.014, 0, { bevel: 0.005 });
        slab(d, way * hx, y, 0, 0.014, y + 0.16, hz, 0, { bevel: 0.005 });
      }
      wood(d, 0.4);
      for (const way of [-1, 1]) {
        d.tube(
          curve(
            [
              [-hx + 0.1, y - 0.06, way * (hz - 0.04)],
              [hx, y - 0.05, way * (hz - 0.04)],
              [hx + 0.34, y + 0.12, way * (hz - 0.05)],
              [hx + 0.5, y + 0.14, way * (hz - 0.05)],
            ],
            8,
          ),
          0.018,
          6,
        );
        slab(d, hx - 0.14, 0, way * (hz - 0.05), 0.022, y - 0.05, 0.022, 0, FLAT);
      }
      // Two wheels with spokes
      for (const way of [-1, 1]) {
        const wheel = d.at(-0.2, 0.32, way * (hz + 0.055), 0);
        wood(wheel, 0.6);
        wheel.tube(hoop(0, 0, 0, 0.3, 20, [1, 0, 0], [0, 1, 0]), 0.02, 6);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * TAU;
          rod(wheel, [0, 0, 0], [Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0], 0.011, 5);
        }
        iron(wheel);
        orb(wheel, 0, 0, way * 0.012, 0.04, { sides: 8, rows: 4 });
      }
      iron(d);
      rod(d, [-0.2, 0.32, -hz - 0.05], [-0.2, 0.32, hz + 0.05], 0.014, 6);
      for (const way of [-1, 1])
        rod(d, [-0.2, 0.32, way * 0.24], [-0.2, y - 0.04, way * 0.24], 0.016, 5);
      matt(d, [0.14, 0.1, 0.07], 0.6);
      d.quad([-hx, y + 0.07, -hz], [-hx, y + 0.07, hz], [hx, y + 0.07, hz], [hx, y + 0.07, -hz]);
      // One of each kind was left, and two or three of most.
      const left: readonly (readonly [Veg, number, number, number, number])[] = [
        ['pumpkin', -0.42, 0.1, 0.3, 1.1],
        ['pumpkin', -0.14, -0.16, 1.3, 0.9],
        ['cabbage', 0.12, 0.16, 0, 1.1],
        ['cabbage', 0.34, 0.2, 2, 1],
        ['cabbage', 0.24, -0.02, 1, 0.95],
        ['leek', -0.12, 0.27, 0.1, 1.1],
        ['leek', -0.08, 0.2, -0.05, 1.1],
        ['aubergine', 0.4, -0.05, 0.4, 1.2],
        ['aubergine', 0.46, -0.16, 0.2, 1.2],
        ['courgette', 0.18, -0.24, 0.5, 1.2],
        ['courgette', 0.32, -0.27, 0.1, 1.2],
        ['tomato', -0.42, -0.2, 0, 1.2],
        ['tomato', -0.5, -0.26, 1, 1.2],
        ['tomato', -0.36, -0.28, 2, 1.15],
        ['pepper', -0.54, -0.12, 2, 1.1],
        ['carrot', 0.05, -0.3, 0.2, 1.2],
        ['carrot', 0, -0.27, -0.1, 1.2],
      ];
      for (const [kind, a, b, by, size] of left)
        vegetable(d.at(a, y + 0.075, b, by), rng, kind, size);
    },
  };
}

/** Whoever cooked here for the first time carves a spoon. They hang like the rays of a sun. */
export function spoonSun(x: number, y: number, z: number, turn: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    draw(d, rng) {
      const rings: readonly (readonly [count: number, from: number, long: number])[] = [
        [26, 0.36, 0.34],
        [18, 0.2, 0.27],
      ];
      for (const [row, [count, from, long]] of rings.entries())
        for (let k = 0; k < count; k++) {
          const a = ((k + row * 0.5) / count) * TAU;
          const size = long * rng.range(0.86, 1.08);
          const at = (r: number, o: number): Vec3 => [o, Math.sin(a) * r, -Math.cos(a) * r];
          const o = 0.014 + row * 0.018;
          const tone = rng.range(0.8, 1.25);
          d.use('plaster', [0.62 * tone, 0.4 * tone, 0.22 * tone], 0.15, 0.3);
          d.tube([at(from + size * 0.3, o), at(from + size * 0.78, o)], 0.007, 4);
          // Each cook has painted the handle.
          enamel(d, glazeAt(rng.next(), rng.range(0.4, 0.62)));
          d.tube([at(from, o), at(from + size * 0.32, o)], 0.0095, 4);
          d.use('plaster', [0.62 * tone, 0.4 * tone, 0.22 * tone], 0.15, 0.3);
          // The bowl of the spoon, seen from the front, with its hollow
          const [n, middle, w] = [9, from + size * 0.88, 0.042 * rng.range(0.85, 1.12)];
          const [c, s] = [Math.cos(a), Math.sin(a)];
          d.grid(
            n,
            2,
            true,
            (i, j, p) => {
              const b = ((i % n) / n) * TAU;
              const q = [1, 0.9, 0][j]!;
              const [u, v] = [Math.cos(b) * w * 1.45 * q, Math.sin(b) * w * q];
              p.set([
                o + [0, 0.012, 0.004][j]!,
                s * (middle + u) + c * v,
                -c * (middle + u) + s * v,
                0.4,
                0.4,
              ]);
            },
            (_, j) => toned([0.62 * tone, 0.4 * tone, 0.22 * tone], j === 2 ? 0.62 : 1.1),
          );
        }
      // In the middle a lid that lost its pot
      d.use('brass', [0.95, 0.47, 0.29], 0.1, 0.3);
      hung(
        d,
        [0, 0, 0],
        [
          [0.2, 0.034],
          [0.196, 0.05],
          [0.12, 0.066],
          [0, 0.074],
        ],
        20,
      );
      brass(d);
      orb(d, 0.092, 0, 0, 0.024, { sides: 8, rows: 5 });
    },
  };
}
