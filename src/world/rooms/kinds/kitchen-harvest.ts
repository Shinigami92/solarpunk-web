import type { Random } from '../../random.ts';
import { orb, slab } from '../../street/craft.ts';
import { crate } from '../../street/goods.ts';
import { wood } from '../../street/kinds.ts';
import { curve, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { enamel, FLAT, matt, toned, turned } from './kitchen-things.ts';
import { chives, herb, rosemary } from './seeds-crops.ts';
import { chip, clay, ROUND, SPOON } from './seeds-plants.ts';

// ---- What grew around the city ----
const LEAFY: Vec3 = [0.24, 0.46, 0.13];

/** All vegetables lie or stand on the origin of their draft, with their heads towards x. */
export type Veg =
  | 'carrot'
  | 'leek'
  | 'pumpkin'
  | 'cabbage'
  | 'aubergine'
  | 'pepper'
  | 'tomato'
  | 'onion'
  | 'beet'
  | 'courgette'
  | 'lemon'
  | 'potato'
  | 'fennel'
  | 'radish';

const PEPPERS: readonly Vec3[] = [
  [0.82, 0.12, 0.05],
  [0.92, 0.6, 0.08],
  [0.3, 0.46, 0.1],
];

export function vegetable(d: Draft, rng: Random, kind: Veg, size = 1): void {
  const tone = rng.range(0.86, 1.14);
  const skin = (tint: Vec3): void => enamel(d, toned(tint, tone));
  const tops = (at: Vec3, count: number, long: number, tint = LEAFY): void => {
    for (let k = 0; k < count; k++)
      chip(d, toned(tint, rng.range(0.8, 1.2)), {
        at,
        angle: (k / Math.max(1, count - 1) - 0.5) * 1.3,
        long: long * rng.range(0.8, 1.1),
        wide: long * 0.24,
        lift: rng.range(0.1, 0.5),
      });
  };
  const s = size;
  switch (kind) {
    case 'carrot': {
      matt(d, toned([0.92, 0.32, 0.05], tone));
      d.tube(
        [
          [-0.13 * s, 0.01 * s, 0],
          [-0.04 * s, 0.017 * s, 0.004],
          [0.045 * s, 0.021 * s, 0],
          [0.06 * s, 0.021 * s, 0],
        ],
        (t) => (t === 0 ? 0.002 : t === 1 ? 0.004 : 0.012 + 0.012 * t) * s,
        6,
      );
      return tops([0.055 * s, 0.022 * s, 0], 4, 0.13 * s);
    }
    case 'leek': {
      d.use('ceramic', [0.9, 0.9, 0.78], 0.05, 0.3);
      d.tube(
        [
          [-0.2 * s, 0.021 * s, 0],
          [-0.19 * s, 0.021 * s, 0],
          [-0.02 * s, 0.02 * s, 0],
        ],
        (t) => (t === 0 ? 0.004 : 0.021) * s,
        7,
      );
      d.use('ceramic', [0.5, 0.66, 0.34], 0.05, 0.3);
      d.tube(
        [
          [-0.021 * s, 0.02 * s, 0],
          [0.09 * s, 0.022 * s, 0],
        ],
        (t) => (0.0205 + 0.006 * t) * s,
        7,
      );
      for (let k = 0; k < 5; k++)
        chip(d, toned([0.16, 0.38, 0.2], rng.range(0.85, 1.2)), {
          at: [0.075 * s, 0.024 * s, (k - 2) * 0.008 * s],
          angle: (k - 2) * 0.16,
          long: 0.2 * s,
          wide: 0.045 * s,
          lift: 0.18 + (k % 2) * 0.2,
          bend: 0.9,
        });
      return;
    }
    case 'pumpkin': {
      const r = 0.15 * s;
      matt(
        d,
        rng.pick([
          [0.86, 0.36, 0.06],
          [0.9, 0.5, 0.12],
          [0.34, 0.42, 0.24],
        ] as const),
      );
      turned(
        d,
        [0, 0, 0],
        [
          [r * 0.42, 0],
          [r * 0.86, r * 0.16],
          [r, r * 0.55],
          [r * 0.84, r * 0.98],
          [r * 0.4, r * 1.16],
          [0, r * 1.06],
        ],
        20,
        undefined,
        (a) => 1 + 0.06 * Math.cos(a * 10),
      );
      matt(d, [0.42, 0.38, 0.18]);
      d.tube(
        [
          [0, r * 1.05, 0],
          [0.01, r * 1.25, 0.006],
          [0.035, r * 1.42, 0.012],
        ],
        (t) => (0.018 - 0.006 * t) * s,
        5,
      );
      return;
    }
    case 'cabbage': {
      const r = 0.085 * s;
      const red = rng.chance(0.35);
      const heart: Vec3 = red ? [0.34, 0.12, 0.3] : [0.56, 0.72, 0.36];
      skin(heart);
      orb(d, 0, r * 0.95, 0, r * 0.94, { tall: 0.92, sides: 9, rows: 5 });
      for (let k = 0; k < 6; k++)
        chip(d, toned(red ? [0.26, 0.1, 0.26] : [0.36, 0.56, 0.26], rng.range(0.85, 1.15)), {
          at: [Math.cos(k * 1.05) * r * 0.5, 0.012, Math.sin(k * 1.05) * r * 0.5],
          angle: k * 1.05,
          long: r * 1.75,
          wide: r * 1.6,
          lift: 0.85,
          bend: -0.5,
          fold: 0.2,
          cut: SPOON,
        });
      return;
    }
    case 'aubergine': {
      skin([0.13, 0.04, 0.15]);
      d.tube(
        curve(
          [
            [-0.1 * s, 0.036 * s, 0],
            [-0.05 * s, 0.038 * s, 0.006],
            [0.03 * s, 0.03 * s, 0.004],
            [0.085 * s, 0.026 * s, -0.006],
          ],
          6,
        ),
        (t) => (t === 0 ? 0.004 : 0.041 * Math.sin(Math.PI * (0.18 + 0.68 * t)) ** 0.8) * s,
        8,
      );
      matt(d, [0.36, 0.48, 0.18]);
      d.tube(
        [
          [0.07 * s, 0.026 * s, -0.004],
          [0.09 * s, 0.027 * s, -0.007],
          [0.125 * s, 0.034 * s, -0.012],
        ],
        (t) => (t < 0.4 ? 0.021 : 0.007) * s,
        6,
      );
      return;
    }
    case 'pepper': {
      const r = 0.042 * s;
      skin(rng.pick(PEPPERS));
      turned(
        d,
        [0, 0, 0],
        [
          [r * 0.4, 0],
          [r * 0.86, r * 0.3],
          [r, r * 1.3],
          [r * 0.76, r * 1.86],
          [r * 0.2, r * 1.72],
          [0, r * 1.68],
        ],
        12,
        undefined,
        (a) => 1 + 0.09 * Math.cos(a * 4),
      );
      matt(d, [0.3, 0.44, 0.14]);
      d.tube(
        [
          [0, r * 1.66, 0],
          [0.006, r * 2.3, 0.004],
        ],
        0.0055 * s,
        4,
      );
      return;
    }
    case 'tomato': {
      const r = 0.036 * s;
      skin([0.84, 0.11, 0.05]);
      orb(d, 0, r * 0.82, 0, r, { tall: 0.84, dent: 0.14, sides: 7, rows: 4 });
      for (let k = 0; k < 3; k++)
        chip(d, [0.24, 0.42, 0.12], {
          at: [0, r * 1.52, 0],
          angle: k * 2.1,
          long: r * 0.7,
          wide: r * 0.26,
          lift: 0.2,
        });
      return;
    }
    case 'onion':
    case 'beet': {
      const r = (kind === 'beet' ? 0.04 : 0.034) * s;
      const red = kind === 'onion' && rng.chance(0.4);
      skin(kind === 'beet' ? [0.34, 0.05, 0.12] : red ? [0.46, 0.12, 0.24] : [0.78, 0.48, 0.2]);
      orb(d, 0, r * 0.9, 0, r, {
        tall: 1.08,
        sides: 7,
        rows: 4,
        shape: (t) => (t > 0.7 ? 0.62 : 1),
      });
      if (kind === 'beet')
        for (let k = 0; k < 4; k++) {
          d.use('ceramic', [0.52, 0.06, 0.16], 0.05, 0.3);
          const a = (k - 1.5) * 0.34;
          const tip: Vec3 = [Math.cos(a) * 0.1 * s, r * 1.9, Math.sin(a) * 0.1 * s];
          d.tube([[0, r * 1.75, 0], tip], 0.003 * s, 3);
          chip(d, toned([0.2, 0.36, 0.12], rng.range(0.85, 1.2)), {
            at: tip,
            angle: a,
            long: 0.13 * s,
            wide: 0.055 * s,
            lift: 0.1,
            cut: ROUND,
          });
        }
      return;
    }
    case 'courgette': {
      skin(rng.chance(0.3) ? [0.9, 0.7, 0.12] : [0.16, 0.34, 0.1]);
      d.tube(
        [
          [-0.11 * s, 0.024 * s, 0],
          [-0.1 * s, 0.024 * s, 0],
          [0, 0.024 * s, 0.006],
          [0.09 * s, 0.022 * s, 0],
          [0.12 * s, 0.022 * s, -0.004],
        ],
        (t) => (t === 0 ? 0.01 : t > 0.9 ? 0.008 : 0.024 - t * 0.006) * s,
        8,
      );
      return;
    }
    case 'lemon':
      skin([0.93, 0.74, 0.1]);
      return orb(d, 0, 0.03 * s, 0, 0.031 * s, { tall: 1.2, sides: 7, rows: 4 });
    case 'potato':
      matt(d, toned([0.7, 0.5, 0.3], tone));
      return orb(d, 0, 0.026 * s, 0, 0.036 * s, { tall: 0.74, sides: 6, rows: 4 });
    case 'radish': {
      skin([0.8, 0.1, 0.24]);
      orb(d, 0, 0.016 * s, 0, 0.018 * s, { sides: 6, rows: 4 });
      return tops([0.012 * s, 0.018 * s, 0], 3, 0.1 * s);
    }
    case 'fennel': {
      // White layers around each other, green stalks and leaves as fine as hair
      const r = 0.044 * s;
      enamel(d, [0.86, 0.92, 0.72]);
      d.tube(
        [
          [-r * 1.3, r * 0.8, 0],
          [-r * 1.1, r * 0.84, 0],
          [0, r * 0.95, 0],
          [r * 1.3, r * 0.85, 0],
        ],
        (t) => (t === 0 ? 0.3 : 1 - 0.45 * Math.max(0, t - 0.4)) * r,
        8,
        1,
      );
      for (let k = 0; k < 4; k++) {
        const a = (k - 1.5) * 0.3;
        const at = (t: number): Vec3 => [
          r * 1.1 + Math.cos(a) * t * 0.17 * s,
          r * 0.85 + 0.03 * s * Math.sin(t * 2.2),
          Math.sin(a) * (0.02 + t * 0.17) * s,
        ];
        d.use('ceramic', [0.5, 0.68, 0.32], 0.05, 0.3);
        d.tube([at(0), at(0.5), at(1)], (t) => (0.013 - 0.008 * t) * s, 5);
        for (let i = 0; i < 6; i++)
          chip(d, toned([0.36, 0.6, 0.18], rng.range(0.85, 1.25)), {
            at: at(0.55 + i * 0.08),
            angle: a + (i % 2 ? 0.8 : -0.8) + rng.range(-0.3, 0.3),
            long: 0.085 * s,
            wide: 0.012 * s,
            lift: rng.range(0, 0.7),
          });
      }
    }
  }
}

/** Crate that is full of one or two kinds. They lie on a dark floor just below the rim. */
export function harvest(
  d: Draft,
  rng: Random,
  hx: number,
  hz: number,
  kinds: readonly Veg[],
  tall = 0.2,
): void {
  crate(d, (a, up, b) => [a, up, b], hx, hz, tall, rng.range(0.85, 1.05));
  const floor = tall * 0.62;
  matt(d, [0.12, 0.09, 0.06], 0.5);
  d.quad([-hx, floor, -hz], [-hx, floor, hz], [hx, floor, hz], [hx, floor, -hz]);
  const long = new Set<Veg>(['carrot', 'leek', 'aubergine', 'courgette', 'fennel']);
  kinds.forEach((kind, k) => {
    const wide = (hz * 2) / kinds.length;
    const from = -hz + k * wide;
    const step: Partial<Record<Veg, number>> = {
      pumpkin: 0.3,
      cabbage: 0.19,
      leek: 0.052,
      carrot: 0.05,
      fennel: 0.11,
      aubergine: 0.092,
      courgette: 0.06,
      potato: 0.07,
      radish: 0.05,
    };
    const pitch = (step[kind] ?? 0.086) * 1.17;
    const across = Math.max(1, Math.floor((wide - 0.02) / pitch));
    const rows = long.has(kind) ? 1 : Math.max(1, Math.floor((hx * 2 - 0.02) / pitch));
    for (let layer = 0; layer < (kind === 'pumpkin' || kind === 'cabbage' ? 1 : 2); layer++)
      for (let i = 0; i < rows; i++)
        for (let j = 0; j < across - layer; j++) {
          const a = long.has(kind) ? rng.range(-0.02, 0.02) : (i + 0.5 - rows / 2) * pitch;
          const b = from + wide / 2 + (j + 0.5 - (across - layer) / 2) * pitch;
          const turn = long.has(kind) ? rng.range(-0.1, 0.1) : rng.range(0, TAU);
          const y = floor + layer * pitch * 0.55;
          const fit = kind === 'leek' ? Math.min(1.05, hx / 0.22) : 1.13;
          // What lies below others shows only here and there.
          if (layer && rng.chance(0.85)) continue;
          vegetable(d.at(a, y, b, turn), rng, kind, fit);
        }
  });
}

/** Garlic, chillies or onions on a string. The nail is at the origin. */
export function braid(
  d: Draft,
  rng: Random,
  kind: 'garlic' | 'chilli' | 'onion',
  long: number,
): void {
  matt(d, [0.7, 0.58, 0.36]);
  d.tube(
    [
      [0, 0.02, 0],
      [0, -long, 0],
    ],
    0.004,
    3,
  );
  const count = Math.round(long / (kind === 'chilli' ? 0.026 : 0.046));
  for (let k = 0; k < count; k++) {
    const a = k * 2.4;
    const y = -0.06 - (k / count) * (long - 0.06);
    if (kind === 'chilli') {
      enamel(d, toned([0.76, 0.07, 0.03], rng.range(0.75, 1.15)));
      d.tube(
        [
          [Math.cos(a) * 0.006, y, Math.sin(a) * 0.006],
          [Math.cos(a) * 0.035, y - 0.025, Math.sin(a) * 0.035],
          [Math.cos(a) * 0.045, y - 0.085, Math.sin(a) * 0.045],
        ],
        (t) => 0.0085 * (1 - t) + 0.001,
        4,
      );
      continue;
    }
    if (kind === 'garlic') matt(d, toned([0.94, 0.88, 0.8], rng.range(0.88, 1.05)));
    else enamel(d, toned([0.74, 0.42, 0.16], rng.range(0.8, 1.15)));
    orb(d, Math.cos(a) * 0.032, y, Math.sin(a) * 0.032, 0.034, {
      sides: 6,
      rows: 4,
      shape: (t) => (t > 0.7 ? 0.55 : 1.02),
    });
  }
}

/** Board of wood with a knife and what somebody cuts at the moment. */
export function cutting(d: Draft, rng: Random, kind: Veg, slices: Vec3): void {
  wood(d, rng.next());
  slab(d, 0, 0, 0, 0.15, 0.022, 0.24, 0, { bevel: 0.006 });
  vegetable(d.at(-0.02, 0.022, -0.13, 1.4), rng, kind);
  matt(d, slices);
  for (let k = 0; k < 7; k++) {
    const r = 0.022 * rng.range(0.85, 1.1);
    turned(
      d,
      [rng.range(-0.05, 0.03), 0.022 + (k % 2) * 0.004, -0.02 + k * 0.026],
      [
        [r, 0],
        [r, 0.006],
        [0, 0.007],
      ],
      8,
      [toned(slices, 0.75), slices, toned(slices, 1.15)],
    );
  }
  d.use('brass', [0.82, 0.86, 0.88], 0.05, 0.3);
  slab(d, 0.09, 0.024, 0.02, 0.016, 0.027, 0.09, 0.12, FLAT);
  wood(d, 0.1);
  slab(d, 0.078, 0.022, 0.155, 0.011, 0.04, 0.05, 0.12, FLAT);
}

export type Herb = 'thyme' | 'basil' | 'chives' | 'rosemary' | 'sage';

/** Kitchen herbs in a small pot of clay. */
export function herbPot(d: Draft, rng: Random, kind: Herb, glaze?: Vec3, r = 0.075): void {
  clay(d, r, r * 1.5, glaze);
  const own = d.at(0, r * 1.36, 0, 0);
  if (kind === 'chives') chives(own, rng, 0.24);
  else if (kind === 'rosemary') rosemary(own, rng, 0.27);
  else if (kind === 'basil') herb(own, rng, 0.22, [0.24, 0.52, 0.13], 7);
  else if (kind === 'sage') herb(own, rng, 0.21, [0.42, 0.52, 0.4], 6);
  else herb(own, rng, 0.13, [0.32, 0.44, 0.24], 7);
}
