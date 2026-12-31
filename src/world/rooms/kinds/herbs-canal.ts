import { iron, orb, rope, slab } from '../../street/craft.ts';
import { brass, glow, wood } from '../../street/kinds.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { bunch, hueOf, pressed, strewn, type Dry } from './herbs-plants.ts';
import { balance, bottle, dryJar, GLASS, glassStill, mortar } from './herbs-stills.ts';
import { drawer, gathered, herbarium, sieve } from './herbs-things.ts';
import { bowls, enamel, FLAT, matt, toned, turned } from './kitchen-things.ts';
import { posed } from './workshop-things.ts';

/** The herb room at the canals: dark, full to the ceiling, and it smells of water and honey. */

export const PETROL: Vec3 = [0.06, 0.2, 0.22];
export const MOSS: Vec3 = [0.2, 0.32, 0.16];
export const HONEY: Vec3 = [0.88, 0.6, 0.2];

/** Old wood, dark from smoke and hands. */
export const bog = (d: Draft, tone = 1, seed = 0.3): void =>
  void d.use('beam', [0.52 * tone, 0.5 * tone, 0.46 * tone], 0.2, seed);

/** Paint of drawers from many different houses. */
export const FADED: readonly Vec3[] = [
  [0.1, 0.3, 0.32],
  [0.16, 0.38, 0.34],
  [0.08, 0.22, 0.3],
  [0.26, 0.4, 0.26],
  [0.44, 0.46, 0.3],
  [0.58, 0.46, 0.24],
  [0.4, 0.22, 0.17],
  [0.12, 0.34, 0.42],
  [0.1, 0.28, 0.24],
  [0.18, 0.34, 0.42],
];

/**
 * Drawers in every size, from as many old cabinets as Tove could find. None of them has a label.
 * In the middle is a niche with a lamp, and a ladder leans on one side.
 */
export function drawerWall(x: number, z: number, half: number, tall: number): Piece {
  const deep = 0.4;
  return {
    x,
    z,
    large: true,
    more: [
      { x: deep / 2, z: 0, hx: deep / 2, hz: half, top: tall },
      { x: deep + 0.24, z: half - 0.75, hx: 0.24, hz: 0.24, top: 2 },
    ],
    glow: { x: 0.55, y: 1.62, power: 1.9 },
    draw(d, rng) {
      bog(d, 0.62);
      slab(d, deep / 2 - 0.006, 0, 0, deep / 2 - 0.006, tall, half, 0, FLAT);
      bog(d, 0.9, 0.6);
      slab(d, deep / 2 + 0.02, tall, 0, deep / 2 + 0.04, tall + 0.05, half + 0.04, 0, {
        bevel: 0.012,
      });
      const niche = { half: 0.62, low: 1.12, high: 1.98 };
      const open: Dry[] = ['lavender', 'mint', 'marigold', 'rose'];
      const fill = (z0: number, z1: number, y0: number, y1: number, depth: number): void => {
        const [w, h] = [z1 - z0, y1 - y0];
        const wide = w > h * 1.25;
        if (w > 0.62 || h > 0.42 || (depth < 5 && w * h > 0.05 && rng.chance(0.62))) {
          const t = rng.range(0.42, 0.58);
          if (wide || (w > 0.3 && h < 0.24)) {
            fill(z0, z0 + w * t, y0, y1, depth + 1);
            fill(z0 + w * t, z1, y0, y1, depth + 1);
          } else {
            fill(z0, z1, y0, y0 + h * t, depth + 1);
            fill(z0, z1, y0 + h * t, y1, depth + 1);
          }
          return;
        }
        const own = d.at(deep - 0.006, (y0 + y1) / 2, (z0 + z1) / 2, 0);
        const tint = toned(rng.pick(FADED), rng.range(0.85, 1.2));
        const look = (): void => void own.use('beam', toned(tint, 1.6), 0.25, rng.next());
        const reach = y0 > 0.7 && y1 < 1.9 && w > 0.2 && open.length > 0 && rng.chance(0.14);
        const [hy, hz] = [h / 2 - 0.006, w / 2 - 0.006];
        if (!reach) {
          drawer(own, hy, hz, look, KNOBS[Math.floor(rng.next() * 3)]);
          return;
        }
        // This one stands open, and what is in it looks out.
        const kind = open.pop()!;
        const out = 0.17;
        drawer(own.at(out, 0, 0, 0), hy, hz, look);
        bog(own, 0.9);
        for (const way of [-1, 1])
          slab(own, out / 2, -hy + 0.01, way * (hz - 0.012), out / 2, hy * 0.7, 0.006, 0, FLAT);
        strewn(own, rng, kind, [out / 2, hy * 0.5, 0], out / 2 - 0.004, hz - 0.02);
      };
      const sections = [
        [-half + 0.03, -niche.half - 0.03, 0.1, tall - 0.03],
        [niche.half + 0.03, half - 0.03, 0.1, tall - 0.03],
        [-niche.half, niche.half, 0.1, niche.low - 0.05],
        [-niche.half, niche.half, niche.high + 0.05, tall - 0.03],
      ] as const;
      for (const [a, b, c, e] of sections) {
        const parts = b - a > 1.4 ? 2 : 1;
        for (let k = 0; k < parts; k++)
          fill(a + ((b - a) / parts) * k, a + ((b - a) / parts) * (k + 1), c, e, 0);
      }
      // The niche is only painted on the front, with a warm wall behind its bottles.
      matt(d, [0.5, 0.34, 0.16]);
      const o = deep + 0.002;
      d.quad(
        [o, niche.low, niche.half],
        [o, niche.low, -niche.half],
        [o, niche.high, -niche.half],
        [o, niche.high, niche.half],
      );
      bog(d, 1, 0.2);
      for (const way of [-1, 1])
        slab(
          d,
          deep + 0.07,
          niche.low - 0.03,
          way * (niche.half + 0.01),
          0.08,
          niche.high + 0.05,
          0.022,
          0,
          { bevel: 0.006 },
        );
      for (const y of [niche.low, 1.55, niche.high + 0.04])
        slab(d, deep + 0.075, y - 0.026, 0, 0.08, y, niche.half, 0, FLAT);
      for (let k = 0; k < 8; k++)
        bottle(
          d.at(deep + 0.08, niche.low, -0.53 + k * 0.15, 0),
          GLASS[(k * 5 + 1) % 8]!,
          0.2 + 0.07 * ((k * 3) % 4),
          k,
          { light: 0.12 },
        );
      for (let k = 0; k < 11; k++)
        bottle(
          d.at(deep + 0.08, 1.55, -0.55 + k * 0.11, 0),
          GLASS[(k * 3) % 8]!,
          0.13 + 0.05 * ((k * 5) % 3),
          k + 1,
          { light: 0.12, sides: 8 },
        );
      glow(d);
      for (const b of [-0.3, 0.3])
        orb(d, deep + 0.09, niche.high - 0.03, b, 0.032, { sides: 8, rows: 5 });

      // On top: boxes, baskets and a jar too large for any drawer
      for (const [b, kind] of [
        [-half + 0.35, 'balm'],
        [0.1, 'marigold'],
        [half - 0.4, 'sage'],
      ] as const)
        if (tall < 2.6) gathered(d.at(0.22, tall + 0.05, b, 1), rng, 0.16, kind, 3);
      rung(d.at(deep, 0, half - 0.75, 0), 2.35);
    },
  };
}

const KNOBS = [
  brass,
  (d: Draft): void => iron(d),
  (d: Draft): void => enamel(d, [0.86, 0.84, 0.76]),
] as const;

/** Ladder that leans on what stands at x = 0. */
function rung(d: Draft, tall: number): void {
  const at = (y: number, side: number): Vec3 => [0.42 - (y / tall) * 0.39, y, side * 0.2];
  bog(d, 1.5, 0.2);
  for (const side of [-1, 1]) d.tube([at(0.01, side), at(tall, side * 0.86)], 0.02, 6);
  for (let k = 1; k < 8; k++) {
    const [a, y] = at(k * 0.285, 0);
    slab(d, a, y - 0.011, 0, 0.034, y + 0.011, 0.19 - k * 0.003, 0, { ...FLAT, shift: k });
  }
}

/** Counter from one piece of a very old tree, with its bark still on the edge. */
export function logCounter(x: number, z: number, half: number): Piece {
  const top = 0.94;
  const edge = (t: number, way: number): number =>
    way * (0.37 + 0.035 * Math.sin(t * 9 + way) + 0.02 * Math.sin(t * 23 + way * 2));
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.42, hz: half, top },
    draw(d, rng) {
      const n = 18;
      const at = (i: number, way: number, y: number, more = 0): Vec3 => {
        const t = i / n;
        return [edge(t, way) + way * more, y, (1 - t * 2) * half];
      };
      d.use('beam', [1.02, 0.84, 0.62], 0.12, 0.2);
      d.grid(n, 1, false, (i, j, p) => {
        const [a, y, b] = at(i, j ? -1 : 1, top);
        p.set([a, y, b, a, b]);
      });
      d.use('beam', [0.4, 0.32, 0.26], 0.4, 0.7);
      for (const way of [-1, 1])
        d.grid(n, 2, false, (i, j, p) => {
          const k = way > 0 ? i : n - i;
          const [a, y, b] = at(k, way, top - 0.13 + j * 0.065, j === 1 ? 0.025 : 0);
          p.set([a, y, b, i * 0.2, j * 0.06]);
        });
      d.use('beam', [0.9, 0.72, 0.52], 0.2, 0.5);
      for (const end of [0, n]) {
        const way = end ? -1 : 1;
        const [p0, p1] = [at(end, way, top - 0.13), at(end, -way, top - 0.13)];
        const [p2, p3] = [at(end, -way, top), at(end, way, top)];
        d.quad(p0, p1, p2, p3);
      }
      // It rests on two old chests.
      for (const b of [-half + 0.42, half - 0.42]) {
        d.use('beam', toned(b < 0 ? [0.3, 0.8, 0.8] : [0.5, 0.86, 0.5], 1.1), 0.25, 0.4 + b);
        slab(d, 0, 0.05, b, 0.29, top - 0.13, 0.36, 0, { bevel: 0.01 });
        bog(d, 0.7);
        slab(d, 0, 0, b, 0.27, 0.05, 0.34, 0, FLAT);
        iron(d);
        for (const y of [0.2, 0.62]) slab(d, 0, y, b, 0.295, y + 0.03, 0.365, 0, FLAT);
        brass(d);
        slab(d, 0.296, 0.38, b, 0.008, 0.5, 0.045, 0, { bevel: 0.004 });
      }
      const y = top + 0.001;
      mortar(d.at(0.08, y, 0.2, 2.4), 0.105, [0.36, 0.42, 0.4], hueOf('mint'));
      balance(d.at(-0.04, y, -half + 0.36, 0.15), 0.95, 'meadowsweet', rng);
      sieve(d.at(0.08, y, half - 0.3, 0), rng, 0.17, 'meadowsweet');
      for (const [k, kind] of (['mint', 'meadowsweet', 'nettle', 'marigold'] as const).entries())
        dryJar(
          d.at(-0.2 + (k % 2) * 0.03, y, 0.72 - k * 0.15, 0),
          kind,
          0.062 + 0.01 * (k % 2),
          0.18 + 0.05 * ((k * 2) % 3),
          k,
        );
      // Drops against mosquitoes, in bottles as long as a finger
      const box = d.at(0.2, y, -0.28, 0.1);
      wood(box, 0.4);
      slab(box, 0, 0, 0, 0.075, 0.03, 0.17, 0, { bevel: 0.004 });
      for (let i = 0; i < 2; i++)
        for (let k = 0; k < 5; k++)
          bottle(
            box.at((i - 0.5) * 0.07, 0.03, (k - 2) * 0.062, 0),
            i ? [0.12, 0.42, 0.36] : [0.16, 0.36, 0.56],
            0.085,
            2,
            { sides: 6 },
          );
      // A bundle that did fall
      posed(d, [0.14, y + 0.07, -0.02], [0, 1, 0], [-0.55, 0.02, 0.83], (own) =>
        bunch(own, rng, 'mint', 0.34),
      );
      bowls(d.at(-0.16, y, -0.12, 0), 0.085, [[0.12, 0.4, 0.4], HONEY]);
    },
  };
}

/**
 * Bundles at every height on hooks, long threads and the old boat hook. They are bound to look as if
 * they would fall, but nobody has to stoop.
 */
export function thicket(
  room: Room,
  beams: readonly number[],
  x0: number,
  x1: number,
  clear: readonly [x: number, z: number],
): Piece {
  return {
    x: 0,
    z: 0,
    draw(d, rng) {
      const kinds: readonly Dry[] = [
        'mint',
        'meadowsweet',
        'nettle',
        'mint',
        'lavender',
        'sage',
        'yarrow',
        'meadowsweet',
        'rose',
        'balm',
      ];
      const roof = room.height - 0.17;
      for (const [row, z] of beams.entries()) {
        const count = Math.round((x1 - x0) / 0.54);
        for (let k = 0; k < count; k++) {
          const x = x0 + ((k + rng.range(0.2, 0.8)) / count) * (x1 - x0);
          const side = ((k + row) % 2 ? 1 : -1) * rng.range(0.08, 0.2);
          // Above the way from the door they hang higher.
          const near = Math.hypot(x - clear[0], z - clear[1]) < 1.7;
          const long = rng.range(0.36, 0.56);
          const drop = near ? 0.02 : rng.range(0.02, Math.min(0.42, roof - 1.98 - long));
          const y = roof - drop;
          const kind = kinds[(k * 3 + row * 4) % kinds.length]!;
          rope(d);
          d.tube(
            [
              [x, roof + 0.06, z + side * 0.5],
              [x, y, z + side],
            ],
            0.003,
            3,
          );
          const tilt = rng.chance(0.3) ? rng.range(0.25, 0.6) : 0;
          if (!tilt) {
            bunch(d.at(x, y, z + side, rng.next() * TAU), rng, kind, long);
            continue;
          }
          const a = rng.next() * TAU;
          const [s, c] = [Math.sin(tilt), Math.cos(tilt)];
          const up: Vec3 = [Math.cos(a) * s, c, Math.sin(a) * s];
          const across: Vec3 = [Math.sin(a), 0, -Math.cos(a)];
          posed(d, [x, y, z + side], across, up, (own) => bunch(own, rng, kind, long));
        }
      }
    },
  };
}

/** Desk at the window. Every plant gets its page, by hand. */
export function writingDesk(x: number, z: number, turn: number, half: number): Piece {
  const [deep, top] = [0.66, 0.76];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top }],
    glow: { x: 0.36, y: 1.16, z: half - 0.24, power: 1.5 },
    draw(d, rng) {
      d.use('beam', [0.98, 0.72, 0.5], 0.15, 0.3);
      slab(d, deep / 2, top - 0.035, 0, deep / 2, top, half, 0, { bevel: 0.008 });
      bog(d, 1.2, 0.5);
      for (const way of [-1, 1]) {
        const b = way * (half - 0.22);
        slab(d, deep / 2 - 0.02, 0.05, b, deep / 2 - 0.05, top - 0.035, 0.2, 0, { bevel: 0.006 });
        for (let k = 0; k < 3; k++)
          drawer(
            d.at(deep - 0.07, 0.17 + k * 0.215, b, 0),
            0.1,
            0.18,
            () => void d.use('beam', toned(FADED[k + (way > 0 ? 3 : 0)]!, 1.9), 0.2, k * 0.3),
          );
      }
      const y = top + 0.001;
      // The writer sits at +x and looks back along x, so the book turns around.
      herbarium(d.at(0.36, y, -0.08, Math.PI + 0.06), rng, 1.28, 4);
      for (let k = 0; k < 4; k++) {
        const own = d.at(0.2, y + k * 0.034, -half + 0.26, 0.1 * ((k * 3) % 4));
        own.use('fabric', FADED[(k * 3 + 1) % 8]!, 0.15, 0.1);
        slab(own, 0, 0, 0, 0.13, 0.033, 0.1, 0, { bevel: 0.004 });
        matt(own, [0.86, 0.8, 0.64]);
        slab(own, 0.004, 0.004, 0, 0.129, 0.029, 0.096, 0, FLAT);
      }
      enamel(d, [0.1, 0.24, 0.36]);
      turned(
        d,
        [0.2, y, 0.36],
        [
          [0.03, 0],
          [0.036, 0.01],
          [0.034, 0.036],
          [0.016, 0.044],
          [0.018, 0.056],
          [0, 0.05],
        ],
        9,
      );
      matt(d, [0.9, 0.88, 0.8]);
      d.tube(
        [
          [0.2, y + 0.04, 0.36],
          [0.24, y + 0.13, 0.41],
          [0.25, y + 0.24, 0.47],
        ],
        (t) => 0.002 + 0.008 * Math.sin(Math.PI * t),
        4,
      );
      // Loose sheets that still have to be glued
      for (let k = 0; k < 3; k++) {
        const own = d.at(0.5 - k * 0.05, y + 0.002 + k * 0.0015, 0.52 - k * 0.11, 0.3 - k * 0.24);
        matt(own, toned([0.93, 0.89, 0.77], 1 - k * 0.04));
        own.quad([-0.1, 0, -0.075], [-0.1, 0, 0.075], [0.1, 0, 0.075], [0.1, 0, -0.075]);
        if (k !== 1) pressed(own, rng, (u, v) => [-v, 0.0012, u * -1], 0.17, k + 5);
      }
      // Lamp of brass with a green shade
      const lamp = d.at(0.24, y, half - 0.24, 0);
      brass(lamp);
      turned(
        lamp,
        [0, 0, 0],
        [
          [0.075, 0],
          [0.07, 0.014],
          [0.014, 0.03],
          [0.011, 0.3],
          [0, 0.31],
        ],
        12,
      );
      enamel(lamp, [0.08, 0.36, 0.24]);
      turned(
        lamp,
        [0, 0.27, 0],
        [
          [0.15, 0],
          [0.13, 0.05],
          [0.06, 0.1],
          [0, 0.105],
        ],
        14,
      );
      glow(lamp);
      turned(
        lamp,
        [0, 0.262, 0],
        [
          [0, 0],
          [0.1, 0.004],
        ].map(([r, h]) => [r!, h!] as const),
        10,
      );
      orb(lamp, 0, 0.262, 0, 0.04, { sides: 8, rows: 5 });
    },
  };
}

/** Table with the small still of glass. Below it stand the jars that wait to be filled. */
export function stillTable(x: number, z: number, turn: number, half: number): Piece {
  const [deep, top] = [0.62, 0.84];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top }],
    draw(d, rng) {
      d.use('beam', [0.86, 0.66, 0.48], 0.2, 0.4);
      slab(d, deep / 2, top - 0.045, 0, deep / 2, top, half, 0, { bevel: 0.008 });
      d.use('beam', toned(FADED[1]!, 1.8), 0.2, 0.2);
      for (const a of [0.07, deep - 0.07])
        for (const b of [-half + 0.07, half - 0.07])
          slab(d, a, 0, b, 0.035, top - 0.045, 0.035, 0, FLAT);
      slab(d, deep / 2, 0.24, 0, deep / 2 - 0.05, 0.27, half - 0.05, 0, FLAT);
      for (const a of [0.05, deep - 0.05])
        slab(d, a, top - 0.15, 0, 0.014, top - 0.045, half - 0.1, 0, FLAT);
      const y = top + 0.001;
      glassStill(d.at(0.32, y, -half + 0.24, 0), 1.08, [0.42, 0.56, 0.24]);
      for (let k = 0; k < 6; k++)
        bottle(
          d.at(0.14 + (k % 2) * 0.09, y, half - 0.12 - k * 0.09, 0),
          GLASS[(k * 3 + 2) % 8]!,
          0.14 + 0.05 * ((k * 2) % 3),
          k,
        );
      gathered(d.at(0.3, 0.27, -half + 0.4, 0.4), rng, 0.17, 'mint', 4);
      // Large jars in glazes of the water
      for (const [k, tint] of (
        [
          [0.08, 0.3, 0.34],
          [0.5, 0.42, 0.22],
          [0.2, 0.36, 0.24],
        ] as const
      ).entries()) {
        enamel(d, tint);
        turned(
          d,
          [0.3, 0.27, 0.06 + k * 0.29],
          [
            [0.08, 0],
            [0.12, 0.06],
            [0.125, 0.2],
            [0.09, 0.28],
            [0.1, 0.31],
          ],
          12,
          [toned(tint, 0.6), tint, tint, toned(tint, 1.5), toned(tint, 1.5)],
        );
        matt(d, [0.72, 0.6, 0.42]);
        turned(
          d,
          [0.3, 0.575, 0.06 + k * 0.29],
          [
            [0.102, 0],
            [0.09, 0.02],
            [0, 0.03],
          ],
          10,
        );
      }
    },
  };
}
