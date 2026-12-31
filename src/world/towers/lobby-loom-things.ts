import { paint } from '../architecture/elements.ts';
import type { Piece } from '../rooms/room.ts';
import type { Random } from '../random.ts';
import { grow } from '../street/green.ts';
import { bookStack, pot } from '../street/goods.ts';
import { fine, plank, rod, slab } from '../street/craft.ts';
import { brass, glow, soil, warmLine } from '../street/kinds.ts';
import { ball, disc, lathe, TAU, type Profile } from '../street/shapes.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from './draft.ts';
import { paintWith } from './lobby-shell.ts';

/** Furniture of the hall of weavers. Every piece looks along x. */

const OAK = paint('beam', [1.1, 0.9, 0.68], 0.05);
const WALNUT = paint('beam', [0.62, 0.44, 0.31], 0.05);

/** With this seed the shader weaves no stripes into cloth. */
export const PLAIN = 0.05;

/** Colours that come from plants of the roof garden. */
export const CLOTH = {
  night: [0.07, 0.14, 0.22],
  teal: [0.1, 0.38, 0.4],
  moss: [0.36, 0.46, 0.2],
  cream: [0.95, 0.88, 0.72],
  gold: [0.93, 0.6, 0.16],
  rust: [0.78, 0.33, 0.13],
  red: [0.66, 0.15, 0.11],
  plum: [0.36, 0.14, 0.26],
} as const satisfies Record<string, Vec3>;

/** A woven picture of the city: the sun behind hills, and the river in front of them. */
export function tapestry(x: number, z: number): Piece {
  const [half, low, high] = [2.35, 1.05, 4.95];
  // Heights of the seams from the top down, from -1 to 1 along the picture
  const seams: readonly (readonly [tint: Vec3, y: (t: number) => number])[] = [
    [CLOTH.night, () => 4.95],
    [CLOTH.teal, (t) => 4.62 + 0.12 * Math.sin(t * 5)],
    [CLOTH.cream, (t) => 4.2 + 0.2 * Math.sin(t * 3.4 + 1)],
    [CLOTH.teal, (t) => 2.95 + 0.42 * Math.sin(t * 3.1 + 0.6)],
    [CLOTH.moss, (t) => 2.55 + 0.4 * Math.sin(t * 2.6 + 2.4)],
    [CLOTH.gold, (t) => 2.16 + 0.26 * Math.sin(t * 3.6 - 0.8)],
    [CLOTH.rust, (t) => 1.88 + 0.2 * Math.sin(t * 2.9 + 1.7)],
    [CLOTH.night, (t) => 1.55 + 0.12 * Math.sin(t * 4.2)],
    [CLOTH.teal, (t) => 1.41 + 0.12 * Math.sin(t * 4.2)],
    [CLOTH.night, (t) => 1.24 + 0.06 * Math.sin(t * 4.2 + 0.4)],
  ];
  const columns = 58;
  // The shuttle can only make steps.
  const woven = (y: number): number => Math.round(y / 0.05) * 0.05;
  return {
    x,
    z,
    large: true,
    glow: { x: 1.1, y: 3.4, power: 1.7 },
    draw(d) {
      paintWith(d, WALNUT, 0.4);
      rod(d, [0.05, high + 0.03, -half - 0.16], [0.05, high + 0.03, half + 0.16], 0.035, 10);
      rod(d, [0.05, low - 0.02, -half - 0.08], [0.05, low - 0.02, half + 0.08], 0.026, 8);
      brass(d);
      for (const side of [-1, 1]) {
        ball(d, 0.05, high + 0.03, side * (half + 0.18), 0.055, 12);
        rod(d, [0, high + 0.03, side * half * 0.8], [0.05, high + 0.03, side * half * 0.8], 0.012);
      }
      const width = (half * 2) / columns;
      const fold = (z0: number): number => 0.055 + 0.022 * Math.sin(z0 * 4.4);
      const cell = (tint: Vec3, k: number, y0: number, y1: number, out = 0): void => {
        if (y1 - y0 < 0.01) return;
        // Every third thread is a little darker.
        const shade = k % 3 ? 1 : 0.88;
        d.use('fabric', [tint[0] * shade, tint[1] * shade, tint[2] * shade], 0.05, PLAIN);
        const [a, b] = [half - k * width, half - (k + 1) * width];
        d.quad(
          [fold(a) + out, y0, a],
          [fold(b) + out, y0, b],
          [fold(b) + out, y1, b],
          [fold(a) + out, y1, a],
        );
      };
      for (let k = 0; k < columns; k++) {
        const t = 1 - ((k + 0.5) / columns) * 2;
        seams.forEach(([tint, y], i) => {
          const next = seams[i + 1];
          cell(tint, k, next ? woven(next[1](t)) : low, woven(y(t)));
        });
        // The sun with two rings, behind the hills
        const hill = woven(seams[3]![1](t));
        const off = (t + 0.24) * half;
        for (const [r, tint, out] of [
          [0.98, CLOTH.gold, 0.003],
          [0.74, CLOTH.rust, 0.006],
          [0.5, CLOTH.red, 0.009],
        ] as const) {
          if (Math.abs(off) >= r) continue;
          const tall = Math.sqrt(r * r - off * off);
          cell(tint, k, Math.max(hill, woven(3.5 - tall)), woven(3.5 + tall), out);
        }
      }
      fine(d, () => {
        d.use('fabric', CLOTH.cream, 0.05, PLAIN);
        for (let k = 0; k < columns; k++) {
          const at = half - (k + 0.5) * width;
          d.tube(
            [
              [fold(at), low + 0.01, at],
              [fold(at) + 0.006, low - 0.24, at + 0.008 * Math.sin(k * 2.3)],
            ],
            (t) => 0.009 + 0.007 * t,
            3,
          );
        }
      });
    },
  };
}

/** Table for everybody who lives here, with a bench on each side. */
export function longTable(x: number, z: number, half: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.48, hz: half, top: 0.77 },
    more: [-1, 1].map((side) => ({
      x: side * 0.86,
      z: 0,
      hx: 0.18,
      hz: half - 0.14,
      top: 0.46,
      walkable: true,
    })),
    draw(d, rng) {
      for (let k = 0; k < 4; k++) {
        paintWith(d, OAK, k * 0.27);
        slab(d, -0.36 + k * 0.24, 0.715, 0, 0.1175, 0.765, half, 0, { bevel: 0.008, shift: k });
      }
      paintWith(d, WALNUT, 0.3);
      for (const end of [-1, 1]) {
        const at = end * (half - 0.45);
        // Legs that cross each other like threads
        plank(d, [-0.36, 0, at], [0.3, 0.7, at], 0.09, 0.07);
        plank(d, [0.36, 0, at + 0.075], [-0.3, 0.7, at + 0.075], 0.09, 0.07);
      }
      slab(d, 0, 0.3, 0.037, 0.035, 0.38, half - 0.45, 0, { bevel: 0.006 });
      for (const side of [-1, 1]) {
        paintWith(d, OAK, side * 0.2 + 0.5);
        slab(d, side * 0.86, 0.41, 0, 0.18, 0.46, half - 0.14, 0, { bevel: 0.01 });
        paintWith(d, WALNUT, 0.3);
        for (const at of [-1, 0, 1])
          slab(d, side * 0.86, 0, at * (half - 0.5), 0.13, 0.41, 0.03, 0, { bevel: 0.006 });
        CUSHIONS.forEach((tint, k) => {
          if ((k + (side > 0 ? 1 : 0)) % 3 === 0) return;
          cushion(
            d,
            side * 0.86,
            0.46,
            ((k + 0.5) / CUSHIONS.length - 0.5) * 2 * (half - 0.3),
            tint,
          );
        });
      }
      fine(d, () => things(d, rng, half));
    },
  };
}

const CUSHIONS: readonly Vec3[] = [
  CLOTH.red,
  CLOTH.gold,
  CLOTH.teal,
  CLOTH.rust,
  CLOTH.moss,
  CLOTH.plum,
];

function cushion(d: Draft, x: number, y: number, z: number, tint: Vec3, r = 0.17): void {
  d.use('fabric', tint, 0.1, PLAIN);
  const side: Profile = [
    [r * 0.9, y],
    [r, y + 0.018],
    [r, y + 0.034],
    [r * 0.86, y + 0.052],
    [0.012, y + 0.058],
  ];
  lathe(d, x, z, side, 18, { plain: true });
  d.use('fabric', CLOTH.cream, 0.1, PLAIN);
  ball(d, x, y + 0.057, z, 0.012, 6);
}

/** What lies on the long table: a runner of cloth, books, plants, cups and somebody's work. */
function things(d: Draft, rng: Random, half: number): void {
  const top = 0.766;
  const steps = Math.round((half * 2 - 0.5) / 0.12);
  for (let k = 0; k < steps; k++) {
    const at = (k - (steps - 1) / 2) * 0.12;
    d.use('fabric', k % 6 === 2 ? CLOTH.gold : k % 6 === 3 ? CLOTH.rust : CLOTH.cream, 0.05, PLAIN);
    slab(d, 0, top, at, 0.15, top + 0.003, 0.06, 0, { bevel: 0 });
  }
  for (const [z, r] of [
    [-half * 0.62, 0.085],
    [half * 0.1, 0.1],
    [half * 0.7, 0.08],
  ] as const) {
    pot(d, 0, top + 0.003, z, r, r * 1.5, z > 0 ? CLOTH.teal : CLOTH.rust);
    soil(d);
    disc(d, 0, top + r * 1.35, z, r * 0.82, 12);
    grow(d, rng, 'fern', 0, top + r * 1.35, z, r * 2.6, 0.9);
  }
  bookStack(d, rng, 0.27, top, -half * 0.3, 3);
  bookStack(d, rng, -0.3, top, half * 0.42, 2);
  for (const [x, z] of [
    [0.3, 0.32],
    [-0.28, -0.7],
    [-0.31, 1.62],
    [0.26, 1.25],
  ] as const) {
    d.use('ceramic', rng.pick([CLOTH.cream, CLOTH.teal, CLOTH.gold]), 0.05, 0.3);
    lathe(
      d,
      x,
      z,
      [
        [0.03, top],
        [0.038, top + 0.03],
        [0.04, top + 0.085],
        [0.035, top + 0.085],
        [0.032, top + 0.03],
      ],
      14,
      { plain: true },
    );
  }
  // Yarn that rolled away
  for (const [x, z, tint] of [
    [-0.24, -1.35, CLOTH.gold],
    [-0.1, -1.5, CLOTH.red],
    [0.24, -1.6, CLOTH.teal],
  ] as const) {
    d.use('fabric', tint, 0.05, PLAIN);
    ball(d, x, top + 0.055, z, 0.055, 10);
  }
}

/** Steps to sit on. They face the hall, so they look along -z here. */
export function stand(x: number, z: number, half: number): Piece {
  const [rows, deep, tall] = [3, 0.72, 0.41];
  return {
    x,
    z,
    large: true,
    more: Array.from({ length: rows }, (_, k) => ({
      x: 0,
      z: (k - 1) * deep,
      hx: half,
      hz: deep / 2,
      top: (k + 1) * tall,
      walkable: true,
    })),
    draw(d, rng) {
      for (let k = 0; k < rows; k++) {
        const [at, y] = [(k - 1) * deep, (k + 1) * tall];
        paintWith(d, k % 2 ? OAK : WALNUT, k * 0.31);
        slab(
          d,
          0,
          k * tall - (k ? 0.03 : 0),
          at + 0.02,
          half - 0.02,
          y - 0.045,
          deep / 2 - 0.02,
          0,
          {
            bevel: 0,
          },
        );
        paintWith(d, OAK, k * 0.21 + 0.1);
        for (const part of [-1, 0, 1])
          slab(d, 0, y - 0.045, at + (part * deep) / 3, half, y, deep / 6 - 0.002, 0, {
            bevel: 0,
            shift: k * 3 + part,
          });
        warmLine(d);
        slab(d, 0, y - 0.062, at - deep / 2 + 0.03, half - 0.05, y - 0.05, 0.01);
      }
      // Low steps for the feet at one end
      paintWith(d, OAK, 0.8);
      for (let k = 0; k < rows; k++)
        slab(
          d,
          -half + 0.45,
          k * tall,
          (k - 1) * deep - deep / 2 - 0.02,
          0.4,
          k * tall + tall / 2,
          0.15,
          0,
          { bevel: 0.008 },
        );
      const spots: readonly (readonly [x: number, row: number, tint: number])[] = [
        [-0.7, 0, 0],
        [0.15, 0, 1],
        [1.7, 0, 2],
        [-0.2, 1, 3],
        [0.9, 1, 4],
        [2.1, 1, 0],
        [-1.6, 2, 2],
        [0.4, 2, 5],
        [1.4, 2, 1],
      ];
      for (const [sx, row, tint] of spots)
        cushion(d, sx, (row + 1) * tall, (row - 1) * deep + 0.08, CUSHIONS[tint]!, 0.24);
      fine(d, () => {
        bookStack(d, rng, 1.15, tall, -deep + 0.1, 3);
        bookStack(d, rng, -0.9, tall * 2, 0.15, 2);
      });
      for (const [px, tint] of [
        [half - 0.3, CLOTH.teal],
        [-half + 0.35, CLOTH.gold],
      ] as const) {
        pot(d, px, tall * 3, deep + 0.05, 0.2, 0.32, tint);
        soil(d);
        disc(d, px, tall * 3 + 0.29, deep + 0.05, 0.17, 14);
        grow(d, rng, 'laurel', px, tall * 3 + 0.29, deep + 0.05, 0.42, 1);
      }
    },
  };
}

/** Lengths of cloth that dry above the jars in which they got their colour. */
export function dyeCorner(x: number, z: number): Piece {
  const lengths = [
    [0.25, -1.35, 2.05, 5.35, CLOTH.plum],
    [0.62, -0.62, 1.75, 5.55, CLOTH.red],
    [0.3, 0.12, 2.2, 5.3, CLOTH.rust],
    [0.66, 0.84, 1.85, 5.6, CLOTH.gold],
    [0.28, 1.52, 2.1, 5.4, CLOTH.moss],
  ] as const;
  const jars = [
    [0.75, -1.05, 0.3, 0.72, CLOTH.plum],
    [0.62, -0.2, 0.36, 0.6, CLOTH.red],
    [0.95, 0.55, 0.27, 0.8, CLOTH.gold],
    [0.6, 1.3, 0.33, 0.66, CLOTH.teal],
  ] as const;
  return {
    x,
    z,
    large: true,
    more: jars.map(([jx, jz, r, tall]) => ({
      x: jx,
      z: jz,
      hx: r * 0.88,
      hz: r * 0.88,
      top: tall,
    })),
    glow: { x: 1.3, y: 3.6, power: 1.2 },
    draw(d) {
      for (const [k, [cx, cz, low, high, tint]] of lengths.entries()) {
        const half = 0.31;
        paintWith(d, OAK, k * 0.2);
        rod(d, [cx, high, cz - half - 0.07], [cx, high, cz + half + 0.07], 0.022, 8);
        d.use('plaster', [0.72, 0.56, 0.36], 0.2, 0.4);
        for (const side of [-1, 1])
          d.tube(
            [
              [cx, high, cz + side * half],
              [cx, 6.09, cz + side * half],
            ],
            0.004,
            4,
          );
        const rows = 14;
        d.use('fabric', tint, 0.05, PLAIN);
        for (const face of [1, -1])
          d.grid(6, rows, false, (i, j, p) => {
            const across = ((i / 6) * 2 - 1) * face;
            const t = j / rows;
            // Folds get deeper towards the lower end.
            const wave = Math.sin(across * 4.2 + k + t * 1.4) * 0.055 * (1 - t) ** 0.7;
            p[0] = cx + wave + face * 0.003;
            p[1] = low + (high - low) * t;
            p[2] = cz - across * half * (0.94 + 0.06 * t);
            p[3] = across * half;
            p[4] = p[1]!;
          });
      }
      for (const [jx, jz, r, tall, tint] of jars) {
        d.use('ceramic', [0.62, 0.42, 0.28], 0.05, 0.3);
        const side: Profile = Array.from({ length: 11 }, (_, j) => {
          const t = j / 10;
          return [r * (0.62 + 0.42 * Math.sin(Math.PI * (0.12 + 0.76 * t)) - 0.06 * t), t * tall];
        });
        lathe(d, jx, jz, side, 26, { plain: true });
        const lip = side.at(-1)![0];
        d.use('ceramic', tint, 0.05, 0.3);
        lathe(
          d,
          jx,
          jz,
          [
            [lip, tall],
            [lip + 0.025, tall + 0.015],
            [lip + 0.02, tall + 0.04],
            [lip - 0.025, tall + 0.04],
            [lip - 0.035, tall - 0.07],
          ],
          26,
          { plain: true },
        );
        disc(d, jx, tall - 0.06, jz, lip - 0.03, 26);
      }
    },
  };
}

/** A loom on which everybody may weave a few rows. The weaver sits at +x. */
export function floorLoom(x: number, z: number, turn: number): Piece {
  const half = 0.95;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.85, hz: half + 0.08, top: 1.9 },
    more: [{ x: 1.3, z: 0, hx: 0.19, hz: 0.62, top: 0.5 }],
    draw(d) {
      paintWith(d, OAK, 0.2);
      for (const side of [-1, 1]) {
        const at = side * half;
        slab(d, -0.75, 0, at, 0.05, 1.05, 0.045, 0, { bevel: 0.01 });
        slab(d, 0.75, 0, at, 0.05, 0.95, 0.045, 0, { bevel: 0.01 });
        slab(d, 0.05, 0, at, 0.06, 1.9, 0.045, 0, { bevel: 0.01 });
        slab(d, 0, 0.18, at, 0.74, 0.28, 0.035, 0, { bevel: 0.01 });
        slab(d, 0, 0.8, at, 0.74, 0.88, 0.035, 0, { bevel: 0.01 });
      }
      slab(d, 0.05, 1.8, 0, 0.05, 1.9, half - 0.045, 0, { bevel: 0.01 });
      slab(d, -0.75, 0.18, 0, 0.03, 0.27, half - 0.045, 0, { bevel: 0.01 });
      paintWith(d, WALNUT, 0.5);
      // Beams for the threads and for the finished cloth
      rod(d, [-0.75, 0.98, -half], [-0.75, 0.98, half], 0.055, 12);
      rod(d, [0.75, 0.88, -half], [0.75, 0.88, half], 0.05, 12);
      rod(d, [0.55, 0.42, -half], [0.55, 0.42, half], 0.05, 12);
      // The bench of the weaver
      paintWith(d, OAK, 0.6);
      slab(d, 1.3, 0.45, 0, 0.18, 0.5, 0.62, 0, { bevel: 0.012 });
      paintWith(d, WALNUT, 0.3);
      for (const side of [-1, 1])
        slab(d, 1.3, 0, side * 0.5, 0.14, 0.45, 0.03, 0, { bevel: 0.008 });

      // What is finished, in rows of the shuttle: from the reed over the beam down to the roll
      const wide = half - 0.16;
      const way: Vec3[] = [];
      for (let i = 0; i <= 8; i++) way.push([0.3 + (0.46 * i) / 8, 0.945 - 0.012 * (i / 8), 0]);
      for (let i = 1; i <= 4; i++) {
        const a = Math.PI / 2 - (i / 4) * (Math.PI / 2 + 0.25);
        way.push([0.75 + Math.cos(a) * 0.056, 0.88 + Math.sin(a) * 0.056, 0]);
      }
      for (let i = 1; i <= 8; i++) way.push([0.79 - 0.2 * (i / 8), 0.865 - 0.4 * (i / 8), 0]);
      const rows: readonly Vec3[] = [
        CLOTH.red,
        CLOTH.red,
        CLOTH.gold,
        CLOTH.cream,
        CLOTH.teal,
        CLOTH.teal,
        CLOTH.cream,
        CLOTH.gold,
      ];
      for (let i = 1; i < way.length; i++) {
        const [a, b] = [way[i - 1]!, way[i]!];
        d.use('fabric', rows[i % rows.length]!, 0.05, PLAIN);
        // Seen from above and in front, and from below
        d.quad([a[0], a[1], wide], [b[0], b[1], wide], [b[0], b[1], -wide], [a[0], a[1], -wide]);
        d.quad([a[0], a[1], -wide], [b[0], b[1], -wide], [b[0], b[1], wide], [a[0], a[1], wide]);
      }
      d.use('fabric', CLOTH.cream, 0.05, PLAIN);
      rod(d, [0.55, 0.42, -wide], [0.55, 0.42, wide], 0.085, 14);
      fine(d, () => {
        const count = 54;
        for (let k = 0; k < count; k++) {
          const at = ((k + 0.5) / count - 0.5) * 2 * wide;
          const up = k % 2 ? 0.05 : -0.05;
          d.use('fabric', k % 9 === 4 ? CLOTH.gold : CLOTH.cream, 0.05, PLAIN);
          d.tube(
            [
              [-0.75, 1.035, at],
              [-0.02, 0.985 + up, at],
              [0.31, 0.945, at],
            ],
            0.0028,
            3,
          );
        }
        // Shafts that lift every other thread, and the reed
        for (const [at, y] of [
          [-0.06, 0.03],
          [0.0, -0.03],
        ] as const) {
          paintWith(d, OAK, 0.4);
          slab(d, at, 1.2 + y, 0, 0.012, 1.24 + y, wide + 0.05);
          slab(d, at, 0.72 + y, 0, 0.012, 0.76 + y, wide + 0.05);
          steelLines(d, at, 0.76 + y, 1.2 + y, wide, 36);
          rope(d, at, 1.24 + y, 1.82, wide * 0.7);
        }
        paintWith(d, WALNUT, 0.2);
        slab(d, 0.27, 1.06, 0, 0.025, 1.12, wide + 0.12, 0, { bevel: 0.008 });
        slab(d, 0.27, 0.8, 0, 0.025, 0.86, wide + 0.12, 0, { bevel: 0.008 });
        steelLines(d, 0.27, 0.86, 1.06, wide, 60);
        // The shuttle rests on the cloth, and full spools wait in a tray.
        paintWith(d, WALNUT, 0.7);
        d.tube(
          [
            [0.56, 0.957, -0.34],
            [0.55, 0.957, -0.18],
            [0.54, 0.957, -0.02],
          ],
          (t) => 0.004 + 0.02 * Math.sin(Math.PI * t),
          8,
        );
        for (let k = 0; k < 6; k++) {
          d.use('fabric', CUSHIONS[k]!, 0.05, PLAIN);
          rod(d, [-0.68, 0.33, -0.6 + k * 0.24], [-0.56, 0.33, -0.6 + k * 0.24], 0.045, 10);
        }
      });
    },
  };
}

function steelLines(
  d: Draft,
  x: number,
  y0: number,
  y1: number,
  wide: number,
  count: number,
): void {
  d.use('iron', [1.5, 1.55, 1.6], 0.1, 0.4);
  for (let k = 0; k < count; k++) {
    const z = ((k + 0.5) / count - 0.5) * 2 * wide;
    d.tube(
      [
        [x, y0, z],
        [x, y1, z],
      ],
      0.0016,
      3,
    );
  }
}

function rope(d: Draft, x: number, y0: number, y1: number, wide: number): void {
  d.use('plaster', [0.72, 0.56, 0.36], 0.2, 0.4);
  for (const z of [-wide, wide])
    d.tube(
      [
        [x, y0, z],
        [x, y1, z],
      ],
      0.004,
      4,
    );
}

/** Lamp woven from willow. The light falls through the gaps between its hoops. */
export function wickerLamp(
  x: number,
  z: number,
  low: number,
  r: number,
  top: number,
  power: number,
): Piece {
  return {
    x,
    z,
    large: r > 0.5,
    glow: { y: low + 0.02, power },
    draw(d) {
      const tall = r * 1.15;
      d.use('iron', [0.3, 0.3, 0.32], 0.1, 0.3);
      d.tube(
        [
          [0, low + tall, 0],
          [0, top, 0],
        ],
        0.007,
        5,
      );
      const out = (t: number): number => r * (0.16 + 0.84 * Math.cos((t * Math.PI) / 2) ** 0.75);
      const rows = 7;
      for (let k = 0; k <= rows; k++) {
        const t = k / rows;
        d.use('beam', k % 2 ? [1, 0.76, 0.5] : [0.82, 0.58, 0.36], 0.1, k / rows);
        const sides = 18;
        const wave = k % 2 ? 0 : Math.PI;
        d.tube(
          Array.from({ length: sides + 1 }, (_, i): Vec3 => {
            const a = ((i % sides) / sides) * TAU;
            const q = out(t) * (1 + 0.012 * Math.cos(a * 9 + wave));
            return [Math.cos(a) * q, low + t * tall, Math.sin(a) * q];
          }),
          k === 0 ? 0.018 : 0.011,
          4,
        );
      }
      d.use('beam', [0.7, 0.48, 0.3], 0.1, 0.4);
      for (let k = 0; k < 9; k++) {
        const a = ((k + 0.5) / 9) * TAU;
        d.tube(
          Array.from({ length: 5 }, (_, i): Vec3 => {
            const q = out(i / 4) - 0.006;
            return [Math.cos(a) * q, low + (i / 4) * tall, Math.sin(a) * q];
          }),
          0.007,
          3,
        );
      }
      glow(d);
      ball(d, 0, low + tall * 0.42, 0, r * 0.26, 14);
      brass(d);
      rod(d, [0, low + tall * 0.6, 0], [0, low + tall * 1.04, 0], 0.022, 8);
    },
  };
}
