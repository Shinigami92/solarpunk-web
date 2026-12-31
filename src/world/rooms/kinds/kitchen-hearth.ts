import type { Random } from '../../random.ts';
import { iron, orb, plank, rod, slab } from '../../street/craft.ts';
import { brass, glow, wood } from '../../street/kinds.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { firebox } from './kitchen-stove.ts';
import {
  cookpot,
  enamel,
  hangTool,
  hung,
  jug,
  matt,
  toned,
  turned,
  type Tool,
} from './kitchen-things.ts';

/** The kitchen at the canals: a hearth with blue tiles, and a table that was a jetty once. */

export const BLUE: Vec3 = [0.09, 0.3, 0.64];
export const PALE: Vec3 = [0.36, 0.62, 0.86];
export const CHALK: Vec3 = [0.93, 0.94, 0.92];
/**
 * White tiles with a blue bow in one corner of each. Turned in the right way, they join to waves.
 * They cover a wall behind x = 0.
 */
export function waveTiles(
  d: Draft,
  rng: Random,
  x: number,
  [z0, z1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  skip: (z: number, y: number) => boolean = () => false,
): void {
  const size = 0.15;
  const [n, m] = [Math.round((z1 - z0) / size), Math.round((y1 - y0) / size)];
  const [w, h] = [(z1 - z0) / n, (y1 - y0) / m];
  matt(d, [0.74, 0.76, 0.74]);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const [z, y] = [z1 - (i + 0.5) * w, y0 + (j + 0.5) * h];
      if (skip(z, y)) continue;
      const tone = rng.range(0.94, 1.04);
      const at = (u: number, v: number, o: number): Vec3 => [
        x + o,
        y + (v - 0.5) * (h - 0.005),
        z - (u - 0.5) * (w - 0.005),
      ];
      enamel(d, toned(CHALK, tone));
      d.quad(at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0), 0.5, 1.5);
      // Two rows make one wave.
      const up = (i + j) % 2 === 0;
      const corner = (a: number, r: number): Vec3 => {
        const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
        return up ? at(c, s, 0.0012) : at(1 - c, 1 - s, 0.0012);
      };
      const steps = 4;
      for (const [r0, r1, tint] of [
        [0.36, 0.64, j % 2 ? BLUE : PALE],
        [0, 0.2, j % 2 ? PALE : BLUE],
      ] as const) {
        enamel(d, toned(tint, rng.range(0.85, 1.15)));
        for (let k = 0; k < steps; k++) {
          const [a, b] = [(k / steps) * (Math.PI / 2), ((k + 1) / steps) * (Math.PI / 2)];
          if (r0 === 0) {
            if (k % 2) continue;
            d.quad(
              corner(a, 0),
              corner(a, r1),
              corner((a + b) / 2 + 0.2, r1),
              corner(b + 0.4, r1),
              0.5,
              1.5,
            );
          } else d.quad(corner(a, r0), corner(a, r1), corner(b, r1), corner(b, r0), 0.5, 1.5);
        }
      }
    }
}

const HEARTH = { deep: 0.86, top: 0.88 } as const;

/** Hearth along the back wall, below a wide hood of white plaster on a beam. */
export function hearth(room: Room, x: number, z: number, half: number): Piece {
  const { deep, top } = HEARTH;
  const fires = [-half * 0.55, half * 0.1, half * 0.7];
  return {
    x,
    z,
    large: true,
    more: [
      { x: deep / 2, z: 0, hx: deep / 2 + 0.02, hz: half + 0.02, top: top + 0.02 },
      { x: 0.5, z: 0, hx: 0.5, hz: half + 0.12, bottom: 1.88, top: room.height },
    ],
    glow: { x: 0.62, y: 1.66, power: 2.2 },
    steam: { x: 0.52, y: 1.28, z: -half * 0.52, over: 0.2, wide: 0.4, tall: 0.8 },
    draw(d, rng) {
      const wall = (z0: number, z1: number, y0: number, y1: number): void =>
        d.quad([deep, y0, z1], [deep, y0, z0], [deep, y1, z0], [deep, y1, z1]);
      matt(d, [0.8, 0.82, 0.8]);
      wall(-half, half, 0, 0.2);
      wall(-half, half, 0.58, top);
      const edges = [-half, ...fires.flatMap((f) => [f - 0.23, f + 0.23]), half];
      for (let k = 0; k < edges.length; k += 2) wall(edges[k]!, edges[k + 1]!, 0.2, 0.58);
      for (const way of [-1, 1]) {
        const side = d.at(deep / 2, 0, way * half, way * (Math.PI / 2));
        matt(side, [0.86, 0.87, 0.84]);
        side.quad([0, 0, deep / 2], [0, 0, -deep / 2], [0, top, -deep / 2], [0, top, deep / 2]);
      }
      waveTiles(d, rng, deep + 0.003, [-half + 0.02, half - 0.02], [0.08, 0.83], (b, y) =>
        fires.some((f) => Math.abs(b - f) < 0.32 && y < 0.68),
      );
      for (const f of fires) firebox(d, rng, deep, f);
      d.use('limestone', [0.74, 0.78, 0.8], 0.1, 0.4);
      slab(d, deep / 2 + 0.01, top - 0.05, 0, deep / 2 + 0.03, top, half + 0.03, 0, {
        bevel: 0.014,
      });
      iron(d);
      slab(d, 0.5, top, -half * 0.1, 0.27, top + 0.014, half * 0.78, 0, { bevel: 0.006 });
      waveTiles(d, rng, 0.006, [-half, half], [top, top + 1.05]);

      // The beam and the hood that it carries
      const beam = 1.02;
      d.use('beam', [0.62, 0.5, 0.4], 0.2, 0.3);
      slab(d, beam - 0.09, 1.9, 0, 0.09, 2.08, half + 0.16, 0, { bevel: 0.012 });
      for (const way of [-1, 1]) {
        slab(d, 0.46, 1.9, way * (half + 0.06), 0.46, 2.08, 0.07, 0, { bevel: 0.01 });
        // Brackets of stone hold it on both sides.
        d.use('limestone', [0.92, 0.92, 0.88], 0.1, 0.4);
        plank(
          d,
          [0.02, 1.5, way * (half + 0.06)],
          [0.5, 1.92, way * (half + 0.06)],
          0.13,
          0.12,
          [0, 0, 1],
          { bevel: 0.01 },
        );
        d.use('beam', [0.62, 0.5, 0.4], 0.2, 0.3);
      }
      const roof = room.height;
      const [w0, w1] = [half + 0.13, half * 0.62];
      const n = 7;
      const line = (t: number): [x: number, y: number, w: number] => [
        beam - 0.03 - (beam - 0.55) * t ** 0.7,
        2.08 + (roof - 2.08) * t,
        w0 + (w1 - w0) * t ** 0.7,
      ];
      d.use('plaster', [0.97, 0.97, 0.93], 0.1, 0.3);
      d.grid(12, n, false, (i, j, p) => {
        const [a, y, w] = line(j / n);
        p.set([a, y, w * (1 - (i / 12) * 2), (i / 12) * w * 2, y]);
      });
      for (const way of [-1, 1])
        d.grid(2, n, false, (i, j, p) => {
          const [a, y, w] = line(j / n);
          const u = way > 0 ? i / 2 : 1 - i / 2;
          p.set([a * u, y, way * w, a * u, y]);
        });
      // Soot below, and two lamps
      matt(d, [0.26, 0.23, 0.21], 0.7);
      d.quad(
        [0.01, 2.07, -half],
        [beam - 0.16, 2.07, -half],
        [beam - 0.16, 2.07, half],
        [0.01, 2.07, half],
      );
      for (const b of [-half * 0.5, half * 0.5]) {
        brass(d);
        rod(d, [0.6, 2.07, b], [0.6, 1.93, b], 0.012, 5);
        glow(d);
        orb(d, 0.6, 1.88, b, 0.045, { sides: 9, rows: 6 });
      }
      // Plates and jugs that stand on the beam
      for (let k = 0; k * 0.34 < half * 2 - 0.1; k++) {
        const b = -half + 0.12 + k * 0.34;
        if (k % 4 === 2) jug(d.at(beam - 0.08, 2.08, b, 0.5), CHALK, 0.8, BLUE);
        else platter(d.at(beam - 0.1, 2.08, b, 0), 0.125 + (k % 3) * 0.012, k);
      }
      onHearth(d, rng, half);
    },
  };
}

/** Plate with a blue drawing. It leans back at whatever stands behind it. */
export function platter(d: Draft, r: number, k: number, back = false): void {
  enamel(d, CHALK);
  const lean = 0.24;
  const o: Vec3 = [0.03, r, 0];
  hung(
    d,
    o,
    [
      [r, 0.02],
      [r * 0.9, 0.018],
      [r * 0.68, 0.006],
      [0, 0.004],
    ],
    16,
    [BLUE, CHALK, CHALK, CHALK],
    lean,
  );
  if (back) {
    enamel(d, toned(CHALK, 0.8));
    d.grid(16, 1, true, (i, j, p) => {
      const a = (-(i % 16) / 16) * TAU;
      const q = j ? 0 : r;
      const up = Math.sin(a) * q;
      p.set([o[0] + (j ? -0.002 : 0.018) - lean * up, r + up, -Math.cos(a) * q, 0.5, 1.5]);
    });
  }
  enamel(d, k % 2 ? BLUE : PALE);
  const petals = 5 + (k % 3);
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU;
    const at = (out: number, side: number): Vec3 => {
      const up = (Math.sin(a) * out + Math.cos(a) * side) * r;
      return [o[0] + 0.0085 - lean * up, r + up, -(Math.cos(a) * out - Math.sin(a) * side) * r];
    };
    d.quad(at(0.12, 0), at(0.36, -0.12), at(0.62, 0), at(0.36, 0.12), 0.5, 1.5);
  }
}

function onHearth(d: Draft, rng: Random, half: number): void {
  const y = HEARTH.top + 0.014;
  // The hot pot, of which everybody has to take care
  cookpot(d.at(0.52, y, -half * 0.52, 0.3), rng, {
    r: 0.31,
    tall: 0.4,
    soup: [0.4, 0.22, 0.09],
    bits: [
      [0.56, 0.32, 0.12],
      [0.86, 0.36, 0.08],
      [0.5, 0.28, 0.1],
    ],
    sides: 24,
  });
  wood(d, 0.4);
  d.tube(
    [
      [0.56, y + 0.3, -half * 0.52],
      [0.8, y + 0.62, -half * 0.44],
    ],
    0.012,
    6,
  );
  cookpot(d.at(0.4, y, half * 0.02, 0.8), rng, { r: 0.19, tall: 0.22, skin: BLUE, lid: true });
  cookpot(d.at(0.62, y, half * 0.24, 0.2), rng, {
    r: 0.17,
    tall: 0.12,
    soup: [0.88, 0.78, 0.4],
    bits: [[0.8, 0.86, 0.6]],
  });
  cookpot(d.at(0.44, y, half * 0.5, 0.4), rng, { r: 0.2, tall: 0.28, skin: CHALK, lid: true });
  // A pan of rice as wide as a wheel, with peppers in the shape of a star
  const dish = d.at(0.5, HEARTH.top, half * 0.82, 0);
  iron(dish);
  turned(
    dish,
    [0, 0, 0],
    [
      [0.2, 0],
      [0.27, 0.05],
      [0.265, 0.05],
      [0.25, 0.036],
    ],
    20,
  );
  matt(dish, [0.88, 0.6, 0.14]);
  turned(
    dish,
    [0, 0, 0],
    [
      [0.255, 0.036],
      [0.16, 0.05],
      [0, 0.054],
    ],
    18,
  );
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    enamel(dish, k % 3 === 0 ? [0.24, 0.46, 0.12] : [0.78, 0.12, 0.05]);
    dish.tube(
      [
        [Math.cos(a) * 0.06, 0.056, Math.sin(a) * 0.06],
        [Math.cos(a) * 0.21, 0.05, Math.sin(a) * 0.21],
      ],
      0.011,
      4,
    );
  }
  enamel(dish, [0.93, 0.74, 0.1]);
  for (let k = 0; k < 4; k++)
    orb(dish, Math.cos(k * 1.57 + 0.4) * 0.17, 0.06, Math.sin(k * 1.57 + 0.4) * 0.17, 0.022, {
      sides: 6,
      rows: 4,
    });
  // Copper on a rail at the tiles, and the tools of the cook
  brass(d);
  rod(d, [0.07, 1.72, -half + 0.2], [0.07, 1.72, half - 0.2], 0.009, 6);
  for (const b of [-half + 0.25, 0, half - 0.25]) rod(d, [0, 1.72, b], [0.07, 1.72, b], 0.007, 5);
  const list: readonly Tool[] = [
    'ladle',
    'skimmer',
    'spoon',
    'ladle',
    'whisk',
    'turner',
    'spoon',
    'skimmer',
    'ladle',
  ];
  list.forEach((tool, k) =>
    hangTool(d.at(0.07, 1.71, -half + 0.4 + k * ((half * 2 - 0.8) / 8), 0), tool),
  );
}
