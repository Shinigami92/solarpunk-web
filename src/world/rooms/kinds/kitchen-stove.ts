import type { Random } from '../../random.ts';
import { iron, orb, rod, slab } from '../../street/craft.ts';
import { brass, glow, wood } from '../../street/kinds.ts';
import { TAU, type Profile } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { boule, bread, CORAL, SKY, spotAt, SUN, TEAL } from './bakery-things.ts';
import {
  bowls,
  cookpot,
  copper,
  enamel,
  FLAT,
  matt,
  plates,
  steamer,
  toned,
  towel,
  turned,
  WARM,
} from './kitchen-things.ts';
import { glazeAt } from './pottery-things.ts';

/** The kitchen at the market: a stove in the middle, two hundred plates and two long tables. */

export const SOUPS: readonly Vec3[] = [
  [0.86, 0.42, 0.08],
  [0.76, 0.18, 0.06],
  [0.46, 0.52, 0.14],
  [0.9, 0.66, 0.22],
];
/** Flat tiles on a face that looks along x, in the pattern of a woven cloth. */
function weave(
  d: Draft,
  rng: Random,
  x: number,
  from: number,
  to: number,
  y0: number,
  y1: number,
  skip: (z: number, y: number) => boolean,
): void {
  const size = 0.1;
  const [n, m] = [Math.round((to - from) / size), Math.round((y1 - y0) / size)];
  const [w, h] = [(to - from) / n, (y1 - y0) / m];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const [z, y] = [from + (i + 0.5) * w, y0 + (j + 0.5) * h];
      if (skip(z, y)) continue;
      const ring = Math.abs((i % 8) - 3.5) + Math.abs(j - (m - 1) / 2);
      const tint =
        ring < 1.3 ? SUN : ring < 2.3 ? CORAL : ring < 3.3 ? WARM : ring < 4.3 ? TEAL : WARM;
      enamel(d, toned(tint, rng.range(0.86, 1.08)));
      const [a, b, o] = [w / 2 - 0.003, h / 2 - 0.003, x + rng.range(0, 0.002)];
      d.quad([o, y - b, z + a], [o, y - b, z - a], [o, y + b, z - a], [o, y + b, z + a], 0.5, 1.5);
    }
}

/** Hole in the front of the stove with a fire in it, and its door, which stands open. */
export function firebox(d: Draft, rng: Random, x: number, z: number): void {
  const [half, low, high, deep] = [0.23, 0.2, 0.58, 0.42];
  const back = x - deep;
  matt(d, [0.2, 0.12, 0.08], 0.6);
  d.quad(
    [back, low, z + half],
    [back, low, z - half],
    [back, high, z - half],
    [back, high, z + half],
  );
  d.quad([x, low, z - half], [back, low, z - half], [back, low, z + half], [x, low, z + half]);
  d.quad([back, high, z - half], [x, high, z - half], [x, high, z + half], [back, high, z + half]);
  d.quad([back, low, z - half], [x, low, z - half], [x, high, z - half], [back, high, z - half]);
  d.quad([x, low, z + half], [back, low, z + half], [back, high, z + half], [x, high, z + half]);
  for (let k = 0; k < 4; k++) {
    d.use('beam', [0.3, 0.17, 0.1], 0.3, 0.3);
    const a = 0.4 + k * 0.5;
    rod(
      d,
      [x - 0.22 - Math.cos(a) * 0.12, low + 0.035 + k * 0.012, z - Math.sin(a) * 0.16],
      [x - 0.22 + Math.cos(a) * 0.12, low + 0.06 + k * 0.02, z + Math.sin(a) * 0.16],
      0.03,
      6,
    );
  }
  for (let k = 0; k < 12; k++) {
    d.use('emissive', [1, rng.range(0.2, 0.42), 0.06], 0, rng.range(0.5, 1));
    orb(d, x - 0.2 + rng.range(-0.12, 0.12), low + 0.02, z + rng.range(-0.17, 0.17), 0.025, {
      tall: 0.7,
      sides: 5,
      rows: 3,
    });
  }
  for (const [b, tall] of [
    [-0.11, 2.2],
    [-0.02, 3],
    [0.08, 2.5],
  ] as const) {
    d.use('emissive', [1, 0.46, 0.12], 0, 0.6);
    orb(d, x - 0.2, low + 0.05 + 0.05 * tall, z + b, 0.05, {
      tall,
      sides: 6,
      rows: 6,
      shape: (t) => 1.12 - t ** 1.6 * 0.95,
    });
  }
  iron(d);
  const o = x + 0.008;
  for (const way of [-1, 1])
    slab(d, o, low - 0.04, z + way * (half + 0.02), 0.016, high + 0.04, 0.02, 0, FLAT);
  for (const y of [low - 0.04, high]) slab(d, o, y, z, 0.016, y + 0.04, half, 0, FLAT);
  // The leaf of iron turns on its left side.
  const leaf = d.at(x + 0.03, 0, z + half + 0.03, -0.35);
  iron(leaf);
  slab(leaf, half, low - 0.01, 0, half, high + 0.01, 0.012, 0, { bevel: 0.006 });
  brass(leaf);
  orb(leaf, half * 1.75, (low + high) / 2, 0.028, 0.02, { sides: 7, rows: 4 });
}

/** Outline of the hood: from a long box with round corners to the round pipe. */
function hoodAt(a: number, t: number, hx: number, hz: number): readonly [number, number] {
  const e = 0.42 + 0.58 * t;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const [rx, rz] = [hx + (0.17 - hx) * t, hz + (0.17 - hz) * t];
  return [Math.sign(c) * Math.abs(c) ** e * rx, Math.sign(s) * Math.abs(s) ** e * rz];
}

export function hood(d: Draft, z: number, half: number, ceiling: number): void {
  const [low, deep, n] = [2, 0.56, 32];
  const line: Profile = [
    [0, low],
    [0, low + 0.1],
    [0.3, low + 0.2],
    [0.62, low + 0.36],
    [0.88, low + 0.6],
    [1, low + 0.86],
  ];
  copper(d, 0.92);
  d.grid(n, line.length - 1, true, (i, j, p) => {
    const [t, y] = line[j]!;
    const [a, b] = hoodAt((-(i % n) / n) * TAU, t, deep, half);
    p.set([a, y, z + b, i * 0.06, y]);
  });
  // The inside is dark from the smoke of many years.
  d.use('brass', [0.5, 0.26, 0.17], 0.3, 0.3);
  d.grid(n, 3, true, (i, j, p) => {
    const [t, y] = line[j]!;
    const [a, b] = hoodAt(((i % n) / n) * TAU, t, deep - 0.012, half - 0.012);
    p.set([a, y, z + b, i * 0.06, y]);
  });
  d.quad(
    [-0.4, low + 0.34, z - 0.7],
    [0.4, low + 0.34, z - 0.7],
    [0.4, low + 0.34, z + 0.7],
    [-0.4, low + 0.34, z + 0.7],
  );
  turned(
    d,
    [0, 0, z],
    [
      [0.17, low + 0.84],
      [0.17, ceiling],
    ],
    16,
    [
      [0.95, 0.47, 0.29],
      [0.95, 0.47, 0.29],
    ],
  );
  brass(d);
  for (const y of [low + 0.84, ceiling - 0.06])
    turned(
      d,
      [0, y, z],
      [
        [0.172, 0],
        [0.196, 0.008],
        [0.196, 0.044],
        [0.172, 0.052],
      ],
      16,
    );
  const rim = Array.from({ length: n + 1 }, (_, i): Vec3 => {
    const [a, b] = hoodAt(((i % n) / n) * TAU, 0, deep + 0.006, half + 0.006);
    return [a, low + 0.012, z + b];
  });
  d.tube(rim, 0.017, 6);
  // Seams of the copper sheets
  copper(d, 0.7);
  for (const i of [2, 6, 10, 14, 18, 22, 26, 30])
    d.tube(
      line.map(([t, y]): Vec3 => {
        const [a, b] = hoodAt((i / n) * TAU, t, deep, half);
        return [a, y, z + b];
      }),
      0.009,
      4,
    );
  // Lamps below it
  for (const b of [-0.72, 0, 0.72]) {
    brass(d);
    d.tube(
      [
        [0, low + 0.34, z + b],
        [0, low + 0.14, z + b],
      ],
      0.012,
      5,
    );
    glow(d);
    orb(d, 0, low + 0.09, z + b, 0.05, { sides: 9, rows: 6 });
  }
}

/** Half the size of the stove, and the height of its top. */
export const STOVE = { hx: 0.66, hz: 2.05, top: 0.9 } as const;
const FIRES = [-1.35, -0.42] as const;

/** Stove for the whole quarter. The cook stands behind it, and at its end everybody takes a bowl. */
export function stoveIsland(room: Room, x: number, z: number): Piece {
  const { hx, hz, top } = STOVE;
  return {
    x,
    z,
    large: true,
    solid: { hx: hx + 0.05, hz: hz + 0.05, top: top + 0.06 },
    more: [{ x: 0, z: -1.35, hx: 0.36, hz: 0.36, top: 1.36 }],
    glow: { y: 1.86, z: -0.4, power: 2.5 },
    steam: { y: 1.34, z: -1.35, over: 0.24, wide: 0.45, tall: 0.95 },
    draw(d, rng) {
      matt(d, [0.34, 0.26, 0.2]);
      slab(d, 0, 0, 0, hx - 0.05, 0.1, hz - 0.05, 0, FLAT);
      // Front with its two holes
      const wall = (z0: number, z1: number, y0: number, y1: number): void =>
        d.quad([hx, y0, z1], [hx, y0, z0], [hx, y1, z0], [hx, y1, z1]);
      matt(d, [0.86, 0.78, 0.64]);
      wall(-hz, hz, 0.1, 0.2);
      wall(-hz, hz, 0.58, top);
      const edges = [-hz, FIRES[0] - 0.23, FIRES[0] + 0.23, FIRES[1] - 0.23, FIRES[1] + 0.23, hz];
      for (let k = 0; k < 6; k += 2) wall(edges[k]!, edges[k + 1]!, 0.2, 0.58);
      weave(d, rng, hx + 0.006, -hz + 0.09, hz - 0.08, 0.14, 0.84, (b, y) =>
        FIRES.some((f) => Math.abs(b - f) < 0.27 && y > 0.14 && y < 0.64),
      );
      for (const f of FIRES) firebox(d, rng, hx, f);
      for (const way of [-1, 1]) {
        const side = d.at(0, 0, way * hz, way * (Math.PI / 2));
        matt(side, [0.86, 0.78, 0.64]);
        side.quad([0, 0.1, hx], [0, 0.1, -hx], [0, top, -hx], [0, top, hx]);
        weave(side, rng, 0.006, -hx + 0.08, hx - 0.08, 0.14, 0.84, () => false);
      }
      matt(d, [0.8, 0.7, 0.55]);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          turned(
            d,
            [a * (hx - 0.05), 0, b * (hz - 0.05)],
            [
              [0.085, 0.1],
              [0.085, top],
            ],
            10,
          );
      behind(d, rng);
      d.use('limestone', [0.92, 0.84, 0.74], 0.1, 0.4);
      slab(d, 0, top - 0.06, 0, hx + 0.05, top, hz + 0.05, 0, { bevel: 0.016 });
      iron(d);
      slab(d, 0, top, -0.25, 0.52, top + 0.014, 0.78, 0, { bevel: 0.006 });
      turned(
        d,
        [0, top, -1.35],
        [
          [0.47, 0],
          [0.46, 0.03],
          [0.4, 0.034],
        ],
        22,
      );
      const y = top + 0.014;
      cookpot(d.at(0, top + 0.02, -1.35, 0.5), rng, {
        r: 0.4,
        tall: 0.44,
        soup: SOUPS[0]!,
        bits: [
          [0.86, 0.12, 0.06],
          [0.95, 0.8, 0.5],
          [0.92, 0.5, 0.1],
          [0.5, 0.6, 0.2],
        ],
        sides: 26,
      });
      // The ladle leans in it.
      const ladle = d.at(0.12, top + 0.02, -1.28, 0.7);
      brass(ladle);
      ladle.tube(
        [
          [0, 0.34, 0],
          [0.27, 0.66, 0],
          [0.31, 0.67, 0],
          [0.32, 0.64, 0],
        ],
        0.009,
        5,
      );
      cookpot(d.at(-0.24, y, -0.78, 0.2), rng, { r: 0.18, tall: 0.24, skin: TEAL, lid: true });
      cookpot(d.at(0.22, y, -0.7, 1.2), rng, {
        r: 0.21,
        tall: 0.13,
        soup: SOUPS[1]!,
        bits: [
          [0.92, 0.72, 0.2],
          [0.2, 0.36, 0.1],
        ],
      });
      cookpot(d.at(-0.25, y, -0.28, 0.9), rng, {
        r: 0.2,
        tall: 0.2,
        skin: CORAL,
        soup: SOUPS[2]!,
        bits: [
          [0.8, 0.86, 0.5],
          [0.3, 0.5, 0.14],
        ],
      });
      steamer(d.at(0.2, y, -0.2, 0), 0.19, 3, true);
      steamer(d.at(-0.2, y, 0.24, 0), 0.17, 2, false);
      cookpot(d.at(0.24, y, 0.3, 0.4), rng, { r: 0.17, tall: 0.18, lid: true });
      serving(d, rng, top);
      hood(d, -0.45, 1.36, room.height);
    },
  };
}

/** The side of the cook: doors of wood, an oven and a rail with cloths. */
export function behind(d: Draft, rng: Random): void {
  const { hx, hz, top } = STOVE;
  d.use('beam', [0.8, 0.6, 0.42], 0.12, 0.4);
  d.quad([-hx, 0.1, -hz], [-hx, 0.1, hz], [-hx, top, hz], [-hx, top, -hz]);
  for (let k = 0; k < 6; k++) {
    const b = -hz + 0.12 + ((k + 0.5) / 6) * (hz * 2 - 0.24);
    if (k === 1 || k === 2) {
      iron(d);
      slab(d, -hx - 0.012, 0.2, b, 0.014, 0.68, 0.28, 0, { bevel: 0.006 });
      d.use('emissive', [1, 0.44, 0.14], 0, 0.35);
      d.quad(
        [-hx - 0.027, 0.32, b - 0.16],
        [-hx - 0.027, 0.32, b + 0.16],
        [-hx - 0.027, 0.54, b + 0.16],
        [-hx - 0.027, 0.54, b - 0.16],
      );
    } else {
      wood(d, k * 0.21);
      slab(d, -hx - 0.01, 0.16, b, 0.012, 0.78, 0.29, 0, { bevel: 0.006, shift: k });
      brass(d);
      orb(d, -hx - 0.036, 0.5, b + (k % 2 ? -0.23 : 0.23), 0.016, { sides: 7, rows: 4 });
    }
  }
  brass(d);
  rod(d, [-hx - 0.1, 0.8, -hz + 0.2], [-hx - 0.1, 0.8, hz - 0.2], 0.012, 7);
  for (const b of [-hz + 0.25, 0, hz - 0.25]) rod(d, [-hx, 0.8, b], [-hx - 0.1, 0.8, b], 0.008, 5);
  for (const [b, tint] of [
    [-0.9, WARM],
    [0.62, SUN],
    [1.5, SKY],
  ] as const)
    towel(d.at(-hx - 0.115, 0.812, b, Math.PI), 0.17, rng.range(0.32, 0.42), tint, 0.1);
}

/** Take a bowl, take a spoon. */
function serving(d: Draft, rng: Random, top: number): void {
  wood(d, 0.35);
  const plank5 = (STOVE.hx - 0.02) / 5;
  for (let k = 0; k < 5; k++) {
    d.use('beam', toned([1, 0.8, 0.6], 0.92 + (k % 3) * 0.08), 0.12, k * 0.31);
    slab(d, (k - 2) * plank5 * 2, top, 1.36, plank5 - 0.0015, top + 0.05, 0.62, 0, {
      bevel: 0.005,
      shift: k,
    });
  }
  const y = top + 0.05;
  const stacks: readonly (readonly [number, number, number])[] = [
    [0.42, 0.9, 5],
    [0.44, 1.13, 7],
    [0.22, 1.01, 4],
    [0.42, 1.37, 6],
    [0.2, 1.25, 6],
  ];
  stacks.forEach(([a, b, count], k) =>
    bowls(
      d.at(a, y, b, 0),
      0.098,
      Array.from({ length: count }, (_, i) =>
        glazeAt(((k * 3 + i * 2) % 11) / 10, 0.4 + ((i * 3) % 4) * 0.1),
      ),
    ),
  );
  // Spoons of wood in two jars
  for (const [q, [a, b]] of [
    [0.42, 1.62],
    [0.26, 1.7],
  ].entries()) {
    enamel(d, q ? SKY : SUN);
    turned(
      d,
      [a!, y, b!],
      [
        [0.055, 0],
        [0.062, 0.01],
        [0.064, 0.13],
        [0.058, 0.13],
        [0.054, 0.06],
        [0, 0.06],
      ],
      12,
    );
    for (let k = 0; k < 9; k++) {
      const t = k * 2.4;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      const lean = 0.05 + 0.02 * (k % 3);
      const tip: Vec3 = [a! + c * lean, y + rng.range(0.2, 0.24), b! + s * lean];
      wood(d, k * 0.13);
      d.tube([[a! + c * 0.02, y + 0.06, b! + s * 0.02], tip], 0.005, 4);
      orb(d, ...tip, 0.017, { tall: 1.5, sides: 5, rows: 4 });
    }
  }
  boule(d, spotAt(-0.12, y, 1.72, 0.4), 0.15, 1);
  boule(d, spotAt(-0.4, y, 1.56, 1.4), 0.14, 0.85);
  bread(d, spotAt(-0.26, y, 1.2, 1.3), 0.36, 0.14, 0.1, 3, 1);
  plates(d.at(-0.42, y, 0.94, 0), 0.12, [WARM, SUN, WARM, CORAL, WARM]);
}
