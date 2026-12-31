import type { Random } from '../../random.ts';
import { fine, iron, orb, rod, slab, strokes } from '../../street/craft.ts';
import type { Board } from '../../street/craft.ts';
import { wateringCan } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { face, TAU } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { scales } from './bakery-things.ts';
import {
  cloth,
  CORAL,
  CREAM,
  flat,
  glaze,
  LEAF,
  matt,
  PLUM,
  shade,
  SKY,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { fruit } from './home-food.ts';
import type { Fruit } from './home-food.ts';
import { ring, sum } from './school-slate.ts';
import { tray } from './seeds-crops.ts';
import type { Crop } from './seeds-crops.ts';
import { hanging, INK, lying, scribble, sheet } from './study-paper.ts';
import { clay } from './seeds-plants.ts';

/** The market comes to school: cakes in parts, a stall for playing shop, and six future gardeners. */

export interface Cake {
  parts: number;
  /** How many pieces somebody has already understood. */
  gone: number;
  sponge: Vec3;
  cream: Vec3;
  top: Vec3;
  fruit?: Vec3;
}

/** Cake on a plate, cut into equal parts. The pieces stand a little apart, so everybody can count. */
export function cake(d: Draft, x: number, z: number, r: number, look: Cake, turn = 0): void {
  const { parts, gone, sponge, cream, top, fruit: berry } = look;
  glaze(d, CREAM);
  turned(
    d,
    x,
    0,
    z,
    [
      [r * 0.55, 0],
      [r * 0.6, 0.012],
      [r * 1.32, 0.024],
      [r * 1.3, 0.032],
      [r * 0.6, 0.02],
      [0, 0.02],
    ],
    22,
  );
  const [base, tall] = [0.026, 0.11];
  const layers: readonly (readonly [from: number, to: number, tint: Vec3])[] = [
    [0, 0.34, sponge],
    [0.34, 0.46, cream],
    [0.46, 0.8, sponge],
    [0.8, 1, top],
  ];
  const wide = TAU / parts;
  const steps = Math.max(2, Math.round(16 / parts));
  for (let k = 0; k < parts - gone; k++) {
    const mid = turn + (k + 0.5) * wide;
    const away = 0.012 + (k === 0 ? 0.02 : 0);
    const [ox, oz] = [x + Math.cos(mid) * away, z + Math.sin(mid) * away];
    const at = (i: number, y: number): Vec3 => {
      const a = turn + k * wide + (i / steps) * wide;
      return [ox + Math.cos(a) * r, base + y * tall, oz + Math.sin(a) * r];
    };
    const [first, last] = [turn + k * wide, turn + (k + 1) * wide];
    for (const [from, to, tint] of layers) {
      matt(d, to === 1 ? top : tint);
      d.grid(steps, 1, false, (i, j, p) => {
        p.set(at(steps - i, j ? to : from));
        p[3] = i * 0.04;
        p[4] = j * 0.04;
      });
      // Cut sides show the layers.
      const c: Vec3 = [ox, base + from * tall, oz];
      const e: Vec3 = [ox, base + to * tall, oz];
      face(d, [c, at(0, from), at(0, to), e], Math.sin(first), 0, -Math.cos(first));
      face(d, [c, at(steps, from), at(steps, to), e], -Math.sin(last), 0, Math.cos(last));
    }
    matt(d, top);
    face(
      d,
      [[ox, base + tall, oz], ...Array.from({ length: steps + 1 }, (_, i) => at(i, 1))],
      0,
      1,
      0,
    );
    if (!berry) continue;
    const q = r * 0.66;
    glaze(d, cream);
    orb(d, ox + Math.cos(mid) * q, base + tall + 0.004, oz + Math.sin(mid) * q, 0.019, {
      sides: 8,
      rows: 4,
      tall: 0.7,
    });
    glaze(d, berry);
    orb(d, ox + Math.cos(mid) * q, base + tall + 0.024, oz + Math.sin(mid) * q, 0.014, {
      sides: 8,
      rows: 5,
    });
  }
}

/** Card with a fraction on a small foot. */
export function fraction(
  d: Draft,
  x: number,
  z: number,
  turn: number,
  above: string,
  below: string,
  tint: Vec3,
): void {
  const o = d.at(x, 0, z, turn);
  wood(o, 0.5);
  slab(o, 0, 0, 0, 0.018, 0.012, 0.05, 0, { bevel: 0.003 });
  const b = {
    o: [0.004, 0.075, 0] as Vec3,
    right: [0, 0, -1] as Vec3,
    up: [-0.16, 0.987, 0] as Vec3,
  };
  sheet(o, b, 0.1, 0.13, tint);
  sheet(o, { ...b, o: [0.002, 0.075, 0], right: [0, 0, 1] }, 0.1, 0.13, shade(tint, 0.9));
  matt(o, INK);
  const front = { ...b, o: [0.006, 0.075, 0] as Vec3 };
  const w = 0.031;
  strokes(
    o,
    front,
    [
      ...sum(above, (-above.length * w) / 2 + 0.004, 0.013, 0.04),
      [
        [-0.03, 0.002],
        [0.03, 0.002],
      ],
      ...sum(below, (-below.length * w) / 2 + 0.004, -0.053, 0.04),
    ],
    0.003,
  );
}

/** Circles in chalk: a whole one, then halves, thirds, quarters. The last one is a cake with a bite. */
export function circles(d: Draft, b: Board, rng: Random): void {
  const tints = [SUN, CORAL, SKY, [0.6, 0.82, 0.5], [0.86, 0.66, 0.8]] as const;
  const r = 0.17;
  for (let k = 0; k < 5; k++) {
    const parts = [1, 2, 3, 4, 6][k]!;
    const x = -1.0 + k * 0.5;
    matt(d, shade(tints[k]!, 0.62));
    // The first part is filled in.
    const steps = Math.max(3, Math.round(24 / parts));
    if (parts > 1) {
      const n = steps * 2;
      const hatch: Vec2[][] = Array.from({ length: n }, (_, i): Vec2[] => {
        const a = Math.PI / 2 - ((i + 0.5) / n) * (TAU / parts);
        return [
          [x + Math.cos(a) * 0.012, 0.26 + Math.sin(a) * 0.012],
          [x + Math.cos(a) * (r - 0.008), 0.26 + Math.sin(a) * (r - 0.008)],
        ];
      });
      strokes(d, b, hatch, 0.0055);
    }
    matt(d, tints[k]!);
    strokes(d, b, [ring(x, 0.26, r, 0, TAU, 24)], 0.007);
    if (parts > 1)
      strokes(
        d,
        b,
        Array.from({ length: parts }, (_, i): Vec2[] => {
          const a = Math.PI / 2 - (i / parts) * TAU;
          return [
            [x, 0.26],
            [x + Math.cos(a) * r, 0.26 + Math.sin(a) * r],
          ];
        }),
        0.006,
      );
    matt(d, CREAM);
    strokes(d, b, sum('1', x - 0.035, -0.045, 0.085), 0.006);
    if (parts > 1)
      strokes(
        d,
        b,
        [
          [
            [x - 0.05, -0.065],
            [x + 0.05, -0.065],
          ],
          ...sum(String(parts), x - 0.03, -0.175, 0.085),
        ],
        0.006,
      );
  }
  matt(d, CREAM);
  strokes(d, b, sum('1/2+1/4=3/4', -1.18, -0.4, 0.11), 0.006);
  matt(d, CORAL);
  strokes(d, b, sum('1/3+1/6=?', 0.12, -0.4, 0.11), 0.006);
  matt(d, SUN);
  strokes(
    d,
    b,
    [
      ring(1.14, -0.32, 0.075, 0.5, TAU - 0.4, 14),
      [
        [1.2, -0.285],
        [1.14, -0.32],
        [1.21, -0.35],
      ],
    ],
    0.005,
  );
  matt(d, CREAM);
  strokes(d, b, scribble(rng, -1.15, 0.5, 0.7, 0.06), 0.005);
}

/** Stall for playing shop, with an awning, wooden prices and real apples, which are eaten at noon. */
export function stall(x: number, z: number, turn: number, half: number): Piece {
  const [top, roof] = [0.68, 2.06];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: 0.62, z: 0, hx: 0.3, hz: half, top: 0.8 }],
    glow: { x: 0.9, y: 1.75, power: 1.7 },
    draw(d, rng) {
      for (const s of [-1, 1]) {
        wood(d, 0.3);
        slab(d, 0.86, 0, s * (half - 0.03), 0.024, roof - 0.18, 0.024, 0, flat);
        slab(d, 0.34, 0, s * (half - 0.03), 0.024, roof + 0.06, 0.024, 0, flat);
        slab(d, 0.6, top - 0.12, s * (half - 0.03), 0.26, top - 0.08, 0.015, 0, flat);
      }
      // Counter of boards that leans towards the customers
      const boards = 9;
      for (let k = 0; k < boards; k++) {
        matt(d, shade([CORAL, CREAM][k % 2]!, 0.95));
        const w = (half - 0.05) / boards;
        slab(d, 0.875, 0.06, (k - (boards - 1) / 2) * 2 * w, 0.012, top - 0.03, w - 0.003, 0, {
          bevel: 0.003,
        });
      }
      wood(d, 0.2);
      slab(d, 0.6, top - 0.03, 0, 0.3, top, half, 0, { bevel: 0.007 });
      // Shelf behind the seller, for whatever is saved for good friends
      for (const y of [0.78, 1.2])
        slab(d, 0.1, y - 0.02, 0, 0.1, y, half - 0.18, 0, { bevel: 0.004 });
      for (const y of [0.78, 1.2])
        for (const s of [-1, 1])
          slab(d, 0.09, y - 0.14, s * (half - 0.4), 0.08, y - 0.02, 0.012, 0, flat);
      fine(d, () => {
        for (let k = 0; k < 7; k++)
          clay(
            d.at(0.1, 0.78, (k - 3) * 0.27, 0),
            rng.range(0.055, 0.08),
            rng.range(0.1, 0.2),
            [SUN, TEAL, CREAM, CORAL][k % 4]!,
          );
        for (let k = 0; k < 5; k++) {
          const b = (k - 2) * 0.38;
          matt(d, [SKY, CORAL, SUN, TEAL, PLUM][k]!);
          slab(d, 0.1, 1.2, b, 0.07, 1.34 + (k % 2) * 0.05, 0.1, 0, { bevel: 0.006 });
          sheet(d, hanging(0.1715, 1.27, b), 0.12, 0.08, CREAM);
          matt(d, INK);
          strokes(d, hanging(0.1727, 1.27, b), scribble(rng, -0.045, -0.008, 0.09, 0.022), 0.0025);
        }
      });
      // Awning with a scalloped edge
      const stripes = 12;
      for (let k = 0; k < stripes; k++) {
        const [b0, b1] = [
          half + 0.07 - (k / stripes) * (half + 0.07) * 2,
          half + 0.07 - ((k + 1) / stripes) * (half + 0.07) * 2,
        ];
        const tint = k % 2 ? CREAM : TEAL;
        d.sheet(
          1,
          5,
          0.006,
          (i, j, p) => {
            const b = i ? b1 : b0;
            const t = Math.min(1, j / 4);
            p.set([0.24 + t * 0.86, roof + 0.14 - 0.3 * t - 0.03 * Math.sin(t * Math.PI), b]);
            if (j === 5) p.set([1.105, roof - 0.27, b0 + (b1 - b0) * (0.5 + (i - 0.5) * 0.55)]);
            p[3] = i * 0.2;
            p[4] = j * 0.2;
          },
          () => cloth(d, tint),
          () => cloth(d, shade(tint, 0.8)),
        );
      }
      // Bulbs below it
      matt(d, [0.16, 0.14, 0.12]);
      rod(d, [0.96, roof - 0.12, -half], [0.96, roof - 0.12, half], 0.004, 4);
      d.use('emissive', [1, 0.8, 0.46], 0, 0.4);
      for (let k = 0; k < 5; k++)
        orb(d, 0.96, roof - 0.16, (k / 4 - 0.5) * 2 * (half - 0.18), 0.026, {
          sides: 8,
          rows: 6,
          tall: 1.15,
        });
      fine(d, () => {
        const goods: readonly Fruit[] = ['apple', 'lemon', 'plum', 'pear', 'tomato'];
        const n = goods.length;
        for (const [k, kind] of goods.entries()) {
          const b = (k - (n - 1) / 2) * ((half * 2 - 0.5) / n) + 0.16;
          wood(d, k * 0.2);
          for (const s of [-1, 1]) {
            slab(d, 0.7, top, b + s * 0.15, 0.16, top + 0.075, 0.008, 0, flat);
            slab(d, 0.7 + s * 0.155, top, b, 0.008, top + 0.075, 0.15, 0, flat);
          }
          for (let i = 0; i < 12; i++)
            fruit(
              d,
              rng,
              0.59 + (i % 4) * 0.072,
              top + 0.018 + (i > 7 ? 0.03 : 0),
              b - 0.09 + Math.floor(i / 4) * 0.088,
              0.037,
              kind,
              i % 3 !== 0,
            );
          sheet(
            d,
            { o: [0.872, top + 0.09, b], right: [0, 0, -1], up: [-0.2, 0.98, 0] },
            0.13,
            0.085,
            ACCENTS[k % ACCENTS.length] as Vec3,
          );
          matt(d, CREAM);
          strokes(
            d,
            { o: [0.8745, top + 0.09, b], right: [0, 0, -1], up: [-0.2, 0.98, 0] },
            sum(['1/2', '1/4', '2/3', '3', '1/6'][k]!, -0.045, -0.02, 0.04),
            0.0034,
          );
        }
        scales(d.at(0.62, 0, -half + 0.3, 0), 0, top, 0, 0);
        // Money of cardboard
        glaze(d, SUN);
        for (let k = 0; k < 8; k++)
          turned(
            d,
            0.5 + (k % 3) * 0.05,
            top + (k > 5 ? 0.006 : 0),
            half - 0.2 - (k % 2) * 0.06,
            [
              [0.02, 0],
              [0.02, 0.006],
              [0, 0.006],
            ],
            10,
          );
      });
      // Sign with a cake on it
      wood(d, 0.5);
      slab(d, 1.09, roof - 0.12, 0, 0.012, roof + 0.13, 0.3, 0, { bevel: 0.005 });
      matt(d, SUN);
      slab(d, 1.1, roof - 0.1, 0, 0.0085, roof + 0.11, 0.28, 0, flat);
      const b = hanging(1.1095, roof + 0.005, 0);
      matt(d, CORAL);
      strokes(
        d,
        b,
        [
          ring(-0.15, 0, 0.066, 0.35, TAU - 0.55, 16),
          [
            [-0.088, 0.024],
            [-0.15, 0],
            [-0.094, -0.036],
          ],
        ],
        0.006,
      );
      matt(d, INK);
      strokes(d, b, scribble(rng, -0.04, -0.03, 0.26, 0.07), 0.0055);
    },
  };
}

/** Keyboard that the class has drawn on a strip of paper. It is played with ten fingers and by voice. */
export function paperPiano(d: Draft, half: number): void {
  const deep = 0.11;
  matt(d, [0.97, 0.95, 0.88]);
  slab(d, 0, 0, 0, deep + 0.02, 0.002, half, 0, flat);
  const n = Math.round((half * 2) / 0.052);
  const b = lying(0, 0.0024, 0, -Math.PI / 2);
  matt(d, INK);
  const lines: Vec2[][] = [
    [
      [-half + 0.01, deep],
      [half - 0.01, deep],
      [half - 0.01, -deep],
      [-half + 0.01, -deep],
      [-half + 0.01, deep],
    ],
  ];
  for (let k = 1; k < n; k++)
    lines.push([
      [-half + (k / n) * half * 2, deep],
      [-half + (k / n) * half * 2 + 0.002, -deep],
    ]);
  strokes(d, b, lines, 0.0016);
  for (let k = 1; k < n; k++) {
    if (k % 7 === 3 || k % 7 === 0) continue;
    const u = -half + (k / n) * half * 2;
    strokes(
      d,
      b,
      [
        [
          [u, deep],
          [u + 0.001, deep - 0.125],
        ],
      ],
      0.0135,
    );
  }
  matt(d, CORAL);
  for (let k = 0; k < 7; k++)
    strokes(
      d,
      b,
      [ring(-half + ((k * 2 + 4.5) / n) * half * 2, -deep * 0.72, 0.009, 0, TAU, 7)],
      0.0025,
    );
}

/** Six aprons on low hooks and six small cans below them. */
export function gardeners(x: number, z: number, turn: number): Piece {
  const tints: readonly Vec3[] = [CORAL, SUN, TEAL, SKY, PLUM, LEAF];
  const step = 0.31;
  const half = step * 3;
  return {
    x,
    z,
    turn,
    more: [{ x: 0.15, z: 0, hx: 0.15, hz: half, top: 0.34 }],
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0.012, 1.1, 0, 0.012, 1.2, half, 0, { bevel: 0.005 });
      slab(d, 0.15, 0.2, 0, 0.15, 0.225, half, 0, { bevel: 0.005 });
      for (const b of [-half + 0.03, 0, half - 0.03])
        slab(d, 0.14, 0, b, 0.12, 0.2, 0.014, 0, flat);
      for (const [k, tint] of tints.entries()) {
        const b = (k - 2.5) * step;
        brass(d);
        d.tube(
          [
            [0.024, 1.13, b],
            [0.055, 1.125, b],
            [0.062, 1.15, b],
          ],
          0.005,
          5,
        );
        cloth(d, tint);
        d.tube(
          [
            [0.045, 0.98, b - 0.07],
            [0.05, 1.12, b],
            [0.045, 0.98, b + 0.07],
          ],
          0.006,
          4,
        );
        // Bib, waist and a pocket for snails
        d.sheet(
          4,
          4,
          0.006,
          (i, j, p) => {
            const u = i / 2 - 1;
            const w = [0.075, 0.08, 0.13, 0.14, 0.145][j] ?? 0.14;
            p.set([
              0.03 + 0.012 * Math.sin(u * 5 + k + j) * (j / 4),
              0.985 - j * 0.13,
              -u * w,
              i * 0.1,
              j * 0.13,
            ]);
            p[2] += b;
          },
          () => cloth(d, tint, k % 2 === 1),
          () => cloth(d, shade(tint, 0.8)),
        );
        cloth(d, shade(tint, 0.72));
        slab(d, 0.045, 0.6, b, 0.008, 0.7, 0.07, 0, { bevel: 0.003 });
        fine(d, () => {
          wateringCan(d.at(0.15, 0.225, b, 0), 0, 0, 0, 0.5, tint);
          if (k % 2) {
            iron(d);
            rod(d, [0.056, 0.68, b + 0.02], [0.06, 0.78, b + 0.03], 0.006, 5);
          }
        });
      }
      const b = hanging(0.004, 1.42, 0);
      sheet(d, b, 0.9, 0.26, CREAM);
      matt(d, LEAF);
      strokes(d, hanging(0.0062, 1.42, 0), scribble(rng, -0.38, -0.03, 0.62, 0.075), 0.006);
      matt(d, SUN);
      strokes(
        d,
        hanging(0.0062, 1.42, 0),
        [
          ring(0.34, 0.01, 0.035, 0, TAU, 10),
          ...Array.from({ length: 8 }, (_, i): Vec2[] => {
            const a = (i / 8) * TAU;
            return [
              [0.34 + Math.cos(a) * 0.048, 0.01 + Math.sin(a) * 0.048],
              [0.34 + Math.cos(a) * 0.07, 0.01 + Math.sin(a) * 0.07],
            ];
          }),
        ],
        0.005,
      );
    },
  };
}

/** Low bed on legs with trays in which something always comes up overnight. */
export function seedBench(x: number, z: number, turn: number, crops: readonly Crop[]): Piece {
  const half = crops.length * 0.25 + 0.03;
  const top = 0.5;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.27, hz: half, top },
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0, top - 0.03, 0, 0.28, top, half, 0, { bevel: 0.006 });
      slab(d, 0, 0.14, 0, 0.24, 0.16, half - 0.05, 0, flat);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          slab(d, a * 0.23, 0, b * (half - 0.05), 0.022, top - 0.03, 0.022, 0, flat);
      fine(d, () => {
        for (const [k, crop] of crops.entries())
          tray(d.at(0, top, (k - (crops.length - 1) / 2) * 0.5, 0), rng, 0.21, 0.22, crop);
      });
    },
  };
}
