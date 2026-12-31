import type { Random } from '../../random.ts';
import { iron, orb, plank, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, disc, TAU, type Profile } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { chip, ROUND } from './seeds-plants.ts';

/** Pots, pans, tableware and vegetables: the small things of both shared kitchens. */

export const FLAT = { bevel: 0 } as const;
export const WARM: Vec3 = [0.96, 0.93, 0.85];

export const toned = ([r, g, b]: Vec3, by: number): Vec3 => [r * by, g * by, b * by];
export const matt = (d: Draft, tint: Vec3, light = 1): void =>
  void d.use('plaster', tint, 0.05, 0.3, light);
export const enamel = (d: Draft, tint: Vec3): void => void d.use('ceramic', tint, 0.05, 0.3);
export const copper = (d: Draft, tone = 1): void =>
  void d.use('brass', [1.05 * tone, 0.52 * tone, 0.32 * tone], 0.1, 0.3);

/**
 * Turned body on one clean spot of its surface, so that large pots show no joints. Each ring of its
 * profile may have its own colour.
 */
export function turned(
  d: Draft,
  [x, y, z]: Vec3,
  profile: Profile,
  sides: number,
  tints?: readonly Vec3[],
  shape: (angle: number, ring: number) => number = () => 1,
): void {
  d.grid(
    sides,
    profile.length - 1,
    true,
    (i, j, p) => {
      const a = (-(i % sides) / sides) * TAU;
      const [q, h] = profile[j]!;
      const r = q * shape(a, j);
      p.set([
        x + Math.cos(a) * r,
        y + h,
        z + Math.sin(a) * r,
        0.5 + (i / sides) * 0.1,
        1.5 + j * 0.01,
      ]);
    },
    tints ? (_, j) => tints[j]! : undefined,
  );
}

/** Turned body that hangs on a wall and looks along x. Its profile runs from the rim inwards. */
export function hung(
  d: Draft,
  [x, y, z]: Vec3,
  profile: Profile,
  sides: number,
  tints?: readonly Vec3[],
  lean = 0,
): void {
  d.grid(
    sides,
    profile.length - 1,
    true,
    (i, j, p) => {
      const a = ((i % sides) / sides) * TAU;
      const [r, out] = profile[j]!;
      const up = Math.sin(a) * r;
      p.set([
        x + out - lean * up,
        y + up,
        z - Math.cos(a) * r,
        0.5 + (i / sides) * 0.1,
        1.5 + j * 0.01,
      ]);
    },
    tints ? (_, j) => tints[j]! : undefined,
  );
}

interface PotLook {
  r: number;
  tall: number;
  /** Enamel of this colour, or copper. */
  skin?: Vec3;
  soup?: Vec3;
  /** What swims in it. */
  bits?: readonly Vec3[];
  lid?: boolean;
  sides?: number;
}

/** Cooking pot with two handles. */
export function cookpot(d: Draft, rng: Random, look: PotLook): void {
  const { r, tall, skin, soup, bits = [], lid = false, sides = 18 } = look;
  const outside = (): void => void (skin ? enamel(d, skin) : copper(d));
  outside();
  const level = tall * 0.84;
  turned(
    d,
    [0, 0, 0],
    [
      [r * 0.9, 0],
      [r * 0.98, tall * 0.05],
      [r, tall * 0.5],
      [r, tall * 0.96],
      [r * 1.04, tall * 0.985],
      [r * 1.03, tall],
      [r * 0.96, tall * 0.985],
      [r * 0.95, level],
    ],
    sides,
    skin && [skin, skin, skin, skin, toned(skin, 0.6), toned(skin, 0.6), WARM, WARM],
  );
  if (!skin) brass(d);
  for (const way of [-1, 1])
    d.tube(
      [
        [-r * 0.24, tall * 0.76, way * r * 0.97],
        [-r * 0.2, tall * 0.8, way * (r + 0.055)],
        [r * 0.2, tall * 0.8, way * (r + 0.055)],
        [r * 0.24, tall * 0.76, way * r * 0.97],
      ],
      0.009 + r * 0.008,
      5,
    );
  if (lid) {
    outside();
    turned(
      d,
      [0, tall, 0],
      [
        [r * 1.02, 0],
        [r * 0.9, r * 0.1],
        [r * 0.4, r * 0.2],
        [0, r * 0.24],
      ],
      sides,
    );
    wood(d, 0.3);
    orb(d, 0, tall + r * 0.24 + 0.02, 0, 0.026, { tall: 0.8, sides: 7, rows: 4 });
    return;
  }
  matt(d, soup ?? [0.12, 0.09, 0.08], soup ? 1 : 0.5);
  disc(d, 0, level, 0, r * 0.955, sides);
  if (!soup) return;
  const count = Math.round(4 + r * 50);
  for (let k = 0; k < count; k++) {
    const a = k * 2.4 + 0.5;
    const q = r * 0.86 * Math.sqrt((k + 0.5) / count);
    if (k % 3 === 2) {
      // Green leaves on top
      chip(d, [0.2, 0.42, 0.1], {
        at: [Math.cos(a) * q, level + 0.005, Math.sin(a) * q],
        angle: a * 1.7,
        long: 0.035,
        wide: 0.024,
        lift: 0.2,
        cut: ROUND,
      });
      continue;
    }
    if (bits.length === 0) continue;
    matt(d, toned(rng.pick(bits), rng.range(0.85, 1.15)));
    orb(d, Math.cos(a) * q, level, Math.sin(a) * q, rng.range(0.013, 0.024), {
      tall: 0.6,
      sides: 5,
      rows: 3,
    });
  }
}

/** Pan of copper or iron that hangs on a hook at a wall and shows its bottom. */
export function pan(d: Draft, y: number, z: number, r: number, metal: 'copper' | 'iron'): void {
  if (metal === 'copper') copper(d);
  else iron(d);
  const deep = r * 0.42;
  hung(
    d,
    [0.012, y, z],
    [
      [r, 0],
      [r * 0.98, deep * 0.6],
      [r * 0.84, deep],
      [0, deep],
    ],
    16,
  );
  iron(d);
  plank(d, [0.018, y + r * 0.95, z], [0.012, y + r + 0.2, z], 0.022, 0.008, [1, 0, 0], FLAT);
  brass(d);
  rod(d, [0, y + r + 0.185, z], [0.045, y + r + 0.195, z], 0.005, 5);
}

export type Tool = 'ladle' | 'skimmer' | 'spoon' | 'whisk' | 'turner';

/** Kitchen tool that hangs with its handle up. The hook is at the origin. */
export function hangTool(d: Draft, kind: Tool): void {
  const metal = (): void => void (kind === 'spoon' ? wood(d, 0.4) : brass(d));
  metal();
  const long = 0.24;
  d.tube(
    [
      [0, 0.012, 0],
      [0, -long, 0],
    ],
    kind === 'spoon' ? 0.008 : 0.0055,
    4,
  );
  const y = -long;
  if (kind === 'ladle') {
    copper(d);
    turned(
      d,
      [0.045, y - 0.05, 0],
      [
        [0.012, 0],
        [0.036, 0.012],
        [0.05, 0.05],
        [0.045, 0.05],
        [0.03, 0.02],
        [0, 0.01],
      ],
      9,
    );
  } else if (kind === 'skimmer') {
    hung(
      d,
      [0.002, y - 0.05, 0],
      [
        [0.055, 0],
        [0.052, 0.008],
        [0, 0.002],
      ],
      10,
    );
  } else if (kind === 'spoon') {
    orb(d, 0, y - 0.035, 0, 0.026, { tall: 1.6, sides: 6, rows: 4 });
  } else if (kind === 'turner') {
    slab(d, 0, y - 0.1, 0, 0.003, y, 0.035, 0, FLAT);
  } else {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      const [c, s] = [Math.cos(a) * 0.032, Math.sin(a) * 0.032];
      d.tube(
        [
          [0, y, 0],
          [c, y - 0.08, s],
          [0, y - 0.125, 0],
          [-c, y - 0.08, -s],
          [0, y, 0],
        ],
        0.002,
        3,
      );
    }
  }
}

/** Bowls in each other. Only the one on top shows its inside. */
export function bowls(d: Draft, r: number, tints: readonly Vec3[]): void {
  tints.forEach((tint, k) => {
    enamel(d, tint);
    const y = k * r * 0.24;
    const last = k === tints.length - 1;
    turned(
      d,
      [0, y, 0],
      [
        // Of those in the middle only the upper part can be seen.
        ...(k === 0
          ? ([
              [r * 0.46, 0],
              [r * 0.62, r * 0.1],
            ] as const)
          : ([[r * 0.86, r * 0.34]] as const)),
        [r, r * 0.6],
        ...(last
          ? ([
              [r * 0.94, r * 0.6],
              [r * 0.6, r * 0.16],
              [0, r * 0.12],
            ] as const)
          : []),
      ],
      12,
    );
  });
}

/** Plates in a low pile. */
export function plates(d: Draft, r: number, tints: readonly Vec3[]): void {
  tints.forEach((tint, k) => {
    enamel(d, tint);
    const last = k === tints.length - 1;
    turned(
      d,
      [0, k * 0.012, 0],
      [
        [r * 0.6, 0],
        [r, 0.016],
        ...(last
          ? ([
              [r * 0.97, 0.02],
              [r * 0.66, 0.008],
              [0, 0.008],
            ] as const)
          : []),
      ],
      14,
    );
  });
}

/** Bowl of soup, a spoon, and something to drink. Whoever eats looks along x. */
export function setting(d: Draft, rng: Random, tint: Vec3, soup: Vec3, cup: Vec3): void {
  const r = 0.086;
  enamel(d, tint);
  turned(
    d,
    [0, 0, 0],
    [
      [r * 0.5, 0],
      [r * 0.72, r * 0.14],
      [r, r * 0.62],
      [r * 0.94, r * 0.62],
      [r * 0.86, r * 0.44],
    ],
    11,
  );
  matt(d, soup);
  disc(d, 0, r * 0.46, 0, r * 0.875, 11);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + rng.range(0, 2);
    chip(d, [0.2, 0.42, 0.1], {
      at: [Math.cos(a) * 0.035, r * 0.47, Math.sin(a) * 0.035],
      angle: a * 2,
      long: 0.03,
      wide: 0.02,
      lift: 0.25,
      cut: ROUND,
    });
  }
  // A spoon of wood beside it
  wood(d, rng.next());
  const lean = rng.range(-0.15, 0.15);
  const side = 0.125;
  d.tube(
    [
      [-0.08, 0.006, side],
      [0.035, 0.007, side + lean * 0.1],
    ],
    0.0055,
    4,
  );
  orb(d, 0.055, 0.009, side + lean * 0.12, 0.018, { tall: 0.42, sides: 6, rows: 3 });
  tumbler(d.at(0.16, 0, 0.1 + rng.range(-0.03, 0.03), 0), cup);
}

/** Cup without a handle. */
export function tumbler(d: Draft, tint: Vec3): void {
  enamel(d, tint);
  turned(
    d,
    [0, 0, 0],
    [
      [0.026, 0],
      [0.034, 0.02],
      [0.037, 0.082],
      [0.033, 0.082],
      [0.03, 0.03],
      [0, 0.024],
    ],
    8,
  );
}

/** Jug with a handle and a lip, for water or milk. */
export function jug(d: Draft, tint: Vec3, size = 1, band?: Vec3): void {
  enamel(d, tint);
  const line = band ?? tint;
  const s = size;
  turned(
    d,
    [0, 0, 0],
    [
      [0.052 * s, 0],
      [0.062 * s, 0.015 * s],
      [0.08 * s, 0.09 * s],
      [0.077 * s, 0.13 * s],
      [0.052 * s, 0.2 * s],
      [0.062 * s, 0.245 * s],
      [0.056 * s, 0.243 * s],
      [0.042 * s, 0.19 * s],
    ],
    13,
    [tint, tint, line, tint, tint, line, tint, toned(tint, 0.6)],
    (a, ring) => (ring === 5 || ring === 6 ? 1 + 0.34 * Math.max(0, Math.cos(a)) ** 8 : 1),
  );
  enamel(d, line);
  d.tube(
    curve(
      [
        [-0.056 * s, 0.225 * s, 0],
        [-0.12 * s, 0.215 * s, 0],
        [-0.125 * s, 0.13 * s, 0],
        [-0.074 * s, 0.07 * s, 0],
      ],
      6,
    ),
    0.009 * s,
    5,
  );
}

const CORK: Vec3 = [0.64, 0.44, 0.26];

/** Glass with something dry in it. The part above it is empty and pale. */
export function jar(d: Draft, content: Vec3, r = 0.05, tall = 0.17, full = 0.75): void {
  const glass: Vec3 = [0.62, 0.74, 0.7];
  enamel(d, content);
  turned(
    d,
    [0, 0, 0],
    [
      [r * 0.96, 0],
      [r, tall * full],
      [r, tall * full + 0.004],
      [r * 0.98, tall * 0.88],
      [r * 0.78, tall],
    ],
    7,
    [content, content, glass, glass, glass],
  );
  matt(d, CORK);
  turned(
    d,
    [0, tall, 0],
    [
      [r * 0.84, 0.022],
      [0, 0.025],
    ],
    8,
  );
}

/** Round basket or tray of bamboo in which dumplings are steamed, in layers. */
export function steamer(d: Draft, r: number, layers: number, open: boolean): void {
  const wall = 0.075;
  for (let k = 0; k < layers; k++) {
    const y = k * wall;
    d.use('plaster', [0.76, 0.56, 0.3], 0.2, 0.3);
    turned(
      d,
      [0, y, 0],
      [
        [r, 0],
        [r, wall * 0.62],
        [r * 1.035, wall * 0.66],
        [r * 1.035, wall * 0.97],
        // Only the uppermost one shows its inside.
        ...(open && k === layers - 1
          ? ([
              [r * 0.95, wall * 0.97],
              [r * 0.94, wall * 0.5],
            ] as const)
          : []),
      ],
      15,
      [
        [0.5, 0.34, 0.16],
        [0.78, 0.58, 0.32],
        [0.6, 0.42, 0.2],
        [0.86, 0.66, 0.38],
        [0.86, 0.66, 0.38],
        [0.5, 0.34, 0.16],
      ],
    );
  }
  const y = (layers - 1) * wall;
  if (open) {
    d.use('plaster', [0.62, 0.45, 0.24], 0.2, 0.3);
    disc(d, 0, y + wall * 0.52, 0, r * 0.95, 14);
    for (let k = 0; k < 7; k++) {
      const a = (k / 6) * TAU;
      const q = k === 6 ? 0 : r * 0.62;
      dumpling(d.at(Math.cos(a) * q, y + wall * 0.52, Math.sin(a) * q, a), r * 0.27);
    }
    return;
  }
  d.use('plaster', [0.8, 0.6, 0.34], 0.2, 0.3);
  turned(
    d,
    [0, layers * wall, 0],
    [
      [r * 1.02, 0],
      [r * 0.8, 0.032],
      [r * 0.36, 0.05],
      [0, 0.054],
    ],
    16,
    [
      [0.6, 0.42, 0.2],
      [0.82, 0.62, 0.36],
      [0.66, 0.48, 0.24],
      [0.82, 0.62, 0.36],
    ],
  );
}

/** Dumpling with a twisted knot on top. */
export function dumpling(d: Draft, r: number, tint: Vec3 = [0.95, 0.86, 0.7]): void {
  matt(d, tint);
  turned(
    d,
    [0, 0, 0],
    [
      [r * 0.86, 0],
      [r, r * 0.38],
      [r * 0.7, r * 0.88],
      [r * 0.24, r * 1.24],
      [0, r * 1.18],
    ],
    8,
    undefined,
    // Folds that somebody pressed with two fingers
    (a, ring) => 1 + (ring === 2 || ring === 3 ? 0.16 : 0) * Math.cos(a * 4),
  );
}

/** Half a moon of dough with folds along its round edge. */
export function pierogi(d: Draft, size: number, tint: Vec3 = [0.94, 0.83, 0.64]): void {
  matt(d, tint);
  const n = 8;
  d.grid(n, 3, false, (i, j, p) => {
    const a = (i / n) * Math.PI;
    const out = [1, 0.93, 0.6, 0][j]!;
    const fold = j === 0 ? 1 + 0.05 * Math.cos(i * Math.PI) : 1;
    const high = [0.03, 0.12, 0.4, 0.06][j]! * Math.sin(a) ** 0.5;
    p.set([
      Math.sin(a) * out * size * fold,
      0.002 + high * size,
      Math.cos(a) * size * out,
      0.5,
      1.5,
    ]);
  });
}

/** The glazes of the city in turn: teal, coral, sun, sky and plum. */
export const glazeOf = (k: number): Vec3 => ACCENTS[((k % 5) + 5) % 5]!;

/** Cloth over a rail or an edge. It hangs in soft folds and looks along x. */
export function towel(d: Draft, half: number, long: number, tint: Vec3, seed = 0.1): void {
  d.use('fabric', tint, 0.1, seed);
  const n = 6;
  d.sheet(
    n,
    3,
    0.004,
    (i, j, p) => {
      const u = 1 - (i / n) * 2;
      const down = (1 - j / 3) * long;
      p[0] = 0.008 + 0.014 * Math.cos(u * 6) * (0.3 + down / long);
      p[1] = -down;
      p[2] = u * half * (1 - 0.08 * (down / long));
      p[3] = u * half;
      p[4] = down;
    },
    () => {},
    () => {},
  );
}

/** Place in the frame of a piece for a round thing that lies on a table. */
export const ringed = (count: number, r: number, turn = 0): readonly [number, number, number][] =>
  Array.from({ length: count }, (_, k) => {
    const a = turn + (k / count) * TAU;
    return [Math.cos(a) * r, Math.sin(a) * r, a];
  });
