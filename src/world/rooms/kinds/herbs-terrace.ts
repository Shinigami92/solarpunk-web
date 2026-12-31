import type { Random } from '../../random.ts';
import { iron, orb, slab } from '../../street/craft.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { hueOf, lavenderBush, mint, yarrow, type Dry } from './herbs-plants.ts';
import { balance, bottle, dryJar, GLASS, mortar, porcelain } from './herbs-stills.ts';
import { drawer, front, gathered, herbarium, sieve, tray } from './herbs-things.ts';
import { bowls, FLAT, matt, WARM } from './kitchen-things.ts';
import { chip, shade } from './seeds-plants.ts';
import { posed } from './workshop-things.ts';

/** The herb room on the terraces: pale wood, white jars, and order in everything that smells. */

export const LILAC: Vec3 = [0.42, 0.3, 0.64];
export const SAGE: Vec3 = [0.4, 0.52, 0.38];

/** Light wood with a fine grain. */
export const ash = (d: Draft, tone = 1, seed = 0.3): void =>
  void d.use('beam', [1.42 * tone, 1.54 * tone, 1.54 * tone], 0.08, seed);

/**
 * Drawers along the whole back wall, and above them three arches with jars of porcelain. The
 * drawers have no labels: whoever works here knows them by their smell.
 */
export function apothecary(x: number, z: number, half: number): Piece {
  const [deep, desk, tall] = [0.42, 1.36, 2.62];
  return {
    x,
    z,
    large: true,
    glow: { x: 0.5, y: 1.95, power: 1.6 },
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: tall }],
    draw(d, rng) {
      ash(d, 0.7);
      slab(d, deep / 2 - 0.02, 0, 0, deep / 2 - 0.03, 0.08, half - 0.02, 0, FLAT);
      d.use('beam', [0.36, 0.28, 0.22], 0.1, 0.4);
      slab(d, deep / 2 - 0.004, 0.08, 0, deep / 2 - 0.004, desk - 0.03, half - 0.01, 0, FLAT);
      const bays = 3;
      const bay = (half * 2) / bays;
      const [columns, rows] = [8, 6];
      for (let b = 0; b < bays; b++) {
        const from = -half + b * bay + 0.03;
        const w = (bay - 0.06) / columns;
        const h = (desk - 0.03 - 0.1) / rows;
        for (let j = 0; j < rows; j++)
          for (let k = 0; k < columns; k++) {
            const tone = rng.range(0.9, 1.1);
            drawer(
              d.at(deep - 0.006, 0.1 + (j + 0.5) * h, from + (k + 0.5) * w, 0),
              h / 2 - 0.005,
              w / 2 - 0.005,
              () => ash(d, tone, (k * 0.37 + j * 0.23) % 1),
            );
          }
      }
      ash(d, 0.94, 0.6);
      for (let b = 0; b <= bays; b++) {
        const at = -half + b * bay;
        slab(d, deep / 2 + 0.004, 0, at, deep / 2 + 0.004, desk - 0.03, 0.026, 0, FLAT);
        slab(d, 0.14, desk, at, 0.14, tall - 0.1, 0.03, 0, { bevel: 0.006 });
      }
      slab(d, deep / 2 + 0.012, desk - 0.03, 0, deep / 2 + 0.02, desk, half + 0.02, 0, {
        bevel: 0.008,
      });
      slab(d, 0.16, tall - 0.06, 0, 0.18, tall, half + 0.04, 0, { bevel: 0.014 });
      // The wall behind the jars has the colour of the plants.
      matt(d, [0.3, 0.42, 0.33]);
      d.quad(
        [0.01, desk, half],
        [0.01, desk, -half],
        [0.01, tall - 0.06, -half],
        [0.01, tall - 0.06, half],
      );
      for (let b = 0; b < bays; b++) {
        const middle = -half + (b + 0.5) * bay;
        const w = bay / 2 - 0.03;
        // Arch in front
        const [spring, n] = [2.14, 12];
        ash(d, 1, 0.3);
        d.grid(n, 1, false, (i, j, p) => {
          const a = Math.PI * (i / n);
          const y = spring + Math.sin(a) * (tall - 0.12 - spring);
          const u = Math.cos(a) * w;
          p.set([0.275, j ? tall - 0.05 : y, middle + u, u, j ? tall : y]);
        });
        d.grid(n, 1, false, (i, j, p) => {
          const a = Math.PI * (i / n);
          const y = spring + Math.sin(a) * (tall - 0.12 - spring);
          p.set([j ? 0.275 : 0.02, y, middle + Math.cos(a) * w, j, i * 0.1]);
        });
        const count = 6;
        for (const [level, y] of [desk, desk + 0.43, desk + 0.8].entries()) {
          if (level) {
            ash(d, 0.95, level * 0.3);
            slab(d, 0.13, y - 0.022, middle, 0.125, y, w, 0, FLAT);
          }
          for (let k = 0; k < count; k++) {
            const u = ((k + 0.5) / count - 0.5) * 2 * (w - 0.02);
            const kinds: readonly Dry[] = [
              'lavender',
              'sage',
              'yarrow',
              'mint',
              'rose',
              'balm',
              'marigold',
            ];
            const kind = kinds[(k + b * 2 + level * 3) % 7]!;
            const own = d.at(0.14, y, middle + u, 0);
            if (level === 1) dryJar(own, kind, 0.062, 0.25, k + b);
            else if (level === 2 && Math.abs(u) > w * 0.66)
              bottle(own, GLASS[(k + b) % 8]!, 0.17, k);
            else porcelain(own, hueOf(kind), level ? 0.068 : 0.078, level ? 0.24 : 0.3);
          }
        }
      }
    },
  };
}

/** Counter of pale wood with a bow of lavender in its front. The host stands behind it. */
export function smellingCounter(x: number, z: number, half: number): Piece {
  const [hx, top] = [0.34, 0.98];
  return {
    x,
    z,
    large: true,
    solid: { hx: hx + 0.03, hz: half + 0.03, top },
    draw(d, rng) {
      ash(d, 0.72);
      slab(d, -0.02, 0, 0, hx - 0.05, 0.08, half - 0.05, 0, FLAT);
      ash(d, 0.96, 0.2);
      slab(d, 0, 0.08, 0, hx - 0.012, top - 0.04, half - 0.012, 0, FLAT);
      const boards = Math.round((half * 2) / 0.17);
      for (let k = 0; k < boards; k++) {
        ash(d, 0.94 + 0.1 * ((k * 5) % 3) * 0.5, k * 0.29);
        slab(
          d,
          hx - 0.008,
          0.1,
          -half + ((k + 0.5) / boards) * half * 2,
          0.008,
          top - 0.05,
          half / boards - 0.003,
          0,
          FLAT,
        );
      }
      // Sprigs of lavender, cut out and painted
      const sprigs = 9;
      for (let k = 0; k < sprigs; k++) {
        const b = ((k + 0.5) / sprigs - 0.5) * 2 * (half - 0.12);
        const lean = ((k % 3) - 1) * 0.05;
        const tall = 0.5 + 0.1 * ((k * 2) % 3);
        const o = hx + 0.002;
        d.use('plaster', [0.32, 0.44, 0.28], 0.05, 0.3);
        d.tube(
          [
            [o, 0.14, b],
            [o, 0.14 + tall * 0.6, b + lean * 0.6],
            [o, 0.14 + tall, b + lean],
          ],
          0.006,
          4,
        );
        for (const way of [-1, 1])
          chip(d, [0.34, 0.48, 0.3], {
            at: [o + 0.004, 0.2, b],
            angle: (way * Math.PI) / 2,
            long: 0.13,
            wide: 0.026,
            lift: 1,
            bend: 0.3,
          });
        for (let i = 0; i < 6; i++) {
          d.use('plaster', shade(rng, LILAC, 0.12), 0.05, 0.3);
          const t = 0.55 + i * 0.085;
          orb(d, o, 0.14 + tall * t, b + lean * t, 0.026 - i * 0.0024, {
            tall: 0.9,
            sides: 6,
            rows: 3,
          });
        }
      }
      d.use('limestone', [0.98, 0.95, 0.9], 0.05, 0.4);
      slab(d, 0, top - 0.04, 0, hx + 0.03, top, half + 0.03, 0, { bevel: 0.012 });
      const y = top + 0.001;
      balance(d.at(0.04, y, 0.1, 0), 1.05, 'lavender', rng);
      mortar(d.at(-0.02, y, -0.42, 0.6), 0.1, [0.9, 0.88, 0.84], [0.42, 0.56, 0.26]);
      sieve(d.at(0.06, y, half - 0.32, 0.4), rng, 0.17, 'rose');
      for (const [k, kind] of (['lavender', 'mint', 'yarrow'] as const).entries())
        dryJar(d.at(-0.2, y, half - 0.62 - k * 0.16, 0), kind, 0.066, 0.2, k);
      herbarium(d.at(-0.08, y, -half + 0.36, 0.12), rng, 0.98, 2);
      // Small bags of paper, already closed with a thread
      for (let k = 0; k < 5; k++) {
        const own = d.at(0.2 + (k % 2) * 0.03, y, -0.72 - k * 0.1, 0.2 * (k % 3));
        matt(own, k % 2 ? [0.86, 0.76, 0.58] : WARM);
        slab(own, 0, 0, 0, 0.022, 0.1, 0.036, 0, { bevel: 0.01 });
        matt(own, hueOf(k % 2 ? 'lavender' : 'mint'));
        slab(own, 0, 0.076, 0, 0.0235, 0.084, 0.0375, 0, FLAT);
      }
      bottle(d.at(0.22, y, 0.42, 0), GLASS[3]!, 0.2, 1);
      bottle(d.at(0.17, y, 0.53, 0), GLASS[0]!, 0.15, 2);
    },
  };
}

/** Frame with trays that slide in. What was picked today lies on the lower ones. */
export function dryingRack(x: number, z: number, half: number, kinds: readonly Dry[]): Piece {
  const [deep, tall, tilt] = [0.5, 2.08, 0.46];
  return {
    x,
    z,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: tall }],
    draw(d, rng) {
      const columns = 2;
      const wide = (half * 2) / columns;
      ash(d, 0.95, 0.5);
      for (let k = 0; k <= columns; k++)
        for (const a of [0.03, deep - 0.03])
          slab(d, a, 0, -half + k * wide, 0.022, tall, 0.022, 0, FLAT);
      for (const y of [0.06, tall - 0.04])
        for (const a of [0.03, deep - 0.03]) slab(d, a, y, 0, 0.018, y + 0.04, half, 0, FLAT);
      const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
      const levels = 6;
      for (let column = 0; column < columns; column++)
        for (let j = 0; j < levels; j++) {
          const b = -half + (column + 0.5) * wide;
          const y = 0.36 + j * 0.295;
          // The trays lean forward, so that everybody sees what is drying in them.
          posed(d, [deep / 2 + 0.01, y, b], [c, -s, 0], [s, c, 0], (own) => {
            tray(
              own,
              rng,
              deep / 2 / c - 0.02,
              wide / 2 - 0.034,
              kinds[(column * 4 + j) % kinds.length]!,
              20,
            );
            ash(own, 0.8, 0.2);
            for (const way of [-1, 1])
              slab(
                own,
                0,
                -0.022,
                way * (wide / 2 - 0.05),
                deep / 2 / c - 0.03,
                -0.001,
                0.012,
                0,
                FLAT,
              );
          });
        }
    },
  };
}

/** The long table for sorting: trays, sieves and three baskets from the terraces. */
export function sortingTable(x: number, z: number, turn: number, half: number): Piece {
  const [hx, top] = [0.44, 0.88];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz: half, top },
    draw(d, rng) {
      for (let k = 0; k < 5; k++) {
        ash(d, 0.94 + (k % 3) * 0.05, k * 0.3);
        slab(d, -hx + (k + 0.5) * (hx / 2.5), top - 0.045, 0, hx / 5 - 0.0015, top, half, 0, {
          bevel: 0.004,
          shift: k,
        });
      }
      ash(d, 0.86, 0.6);
      for (const a of [-1, 1]) {
        for (const b of [-1, 1])
          slab(d, a * (hx - 0.07), 0, b * (half - 0.09), 0.035, top - 0.045, 0.035, 0, {
            bevel: 0.006,
          });
        slab(d, a * (hx - 0.07), top - 0.14, 0, 0.014, top - 0.045, half - 0.1, 0, FLAT);
      }
      const y = top + 0.001;
      tray(d.at(0.16, y, -half + 0.42, 0), rng, 0.24, 0.32, 'marigold', 22);
      tray(d.at(0.14, y, 0.18, 0.06), rng, 0.24, 0.3, 'lavender', 24);
      sieve(d.at(-0.2, y, -half + 0.34, 0), rng, 0.17, 'yarrow');
      sieve(d.at(-0.2, y, 0.62, 0), rng, 0.18, 'balm');
      gathered(d.at(0.1, y, half - 0.34, 1.2), rng, 0.17, 'yarrow', 5);
      bowls(d.at(-0.26, y, -0.28, 0), 0.1, [SAGE, WARM, LILAC]);
      // Shears that somebody put down
      iron(d);
      for (const way of [-1, 1]) {
        d.tube(
          [
            [-0.1, y + 0.008, 0.05 + way * 0.012],
            [-0.02, y + 0.008, 0.05 - way * 0.004],
            [0.05, y + 0.006, 0.05 - way * 0.009],
          ],
          (t) => 0.007 - 0.004 * t,
          4,
        );
        d.tube(
          Array.from({ length: 9 }, (_, i): Vec3 => [
            -0.13 + Math.cos((i / 8) * TAU) * 0.032,
            y + 0.008,
            0.05 + way * 0.026 + Math.sin((i / 8) * TAU) * 0.02,
          ]),
          0.004,
          4,
        );
      }
    },
  };
}

/** Three steps of dry stone, as on the hill behind the house, with everything that grows there. */
export function terraces(x: number, z: number, turn: number, half: number): Piece {
  const [step, rise, count] = [0.36, 0.27, 3];
  const topOf = (k: number): number => rise * (count - k) + 0.06;
  return {
    x,
    z,
    turn,
    large: true,
    more: Array.from({ length: count }, (_, k) => ({
      x: (k + 0.5) * step,
      z: 0,
      hx: step / 2,
      hz: half,
      top: topOf(k),
    })),
    glow: { x: 0.5, y: 2.2, power: 1.4 },
    draw(d, rng) {
      for (let k = 0; k < count; k++) {
        const edge = (k + 1) * step;
        const top = topOf(k);
        const low = k === count - 1 ? 0 : topOf(k + 1) - 0.1;
        matt(d, [0.34, 0.28, 0.22]);
        slab(d, edge - 0.06, low, 0, 0.035, top - 0.02, half - 0.02, 0, FLAT);
        // Stones without mortar: rows of different height, and no joint above another
        const rows = k === count - 1 ? 3 : 3;
        for (let j = 0; j < rows; j++) {
          const h = (top - low) / rows;
          let at = -half;
          while (at < half - 0.02) {
            const w = Math.min(rng.range(0.14, 0.34), half - at);
            const tone = rng.range(0.78, 1.12);
            d.use('limestone', [0.88 * tone, 0.8 * tone, 0.68 * tone], 0.25, rng.next());
            front(
              d.at(edge + rng.range(-0.012, 0.012), low + (j + 0.5) * h, at + w / 2, 0),
              h / 2 - 0.004,
              Math.max(0.02, w / 2 - 0.005),
              0.022,
              0.018,
            );
            at += w;
          }
        }
        for (const way of [-1, 1]) {
          d.use('limestone', [0.84, 0.76, 0.64], 0.25, 0.3);
          slab(d, edge - step / 2, 0, way * (half - 0.03), step / 2, top - 0.01, 0.03, 0, FLAT);
        }
        matt(d, [0.2, 0.17, 0.09]);
        d.grid(10, 2, false, (i, j, p) => {
          const b = (1 - (i / 10) * 2) * (half - 0.06);
          p.set([
            edge - 0.08 - (j / 2) * (step - 0.08),
            top - 0.05 + 0.02 * ((i * 3 + j * 5) % 3) * (i % 10 ? 1 : 0),
            b,
            0.5,
            1.5,
          ]);
        });
        planted(d, rng, k, edge - step / 2 - 0.05, top - 0.04, half);
      }
    },
  };
}

function planted(d: Draft, rng: Random, level: number, x: number, y: number, half: number): void {
  const spots = 8;
  for (let k = 0; k < spots; k++) {
    const b = -half + 0.22 + (k / (spots - 1)) * (half * 2 - 0.44);
    const own = d.at(x + rng.range(-0.03, 0.03), y, b + rng.range(-0.04, 0.04), rng.next() * TAU);
    // Each kind has its part of the step.
    const part = Math.floor((k / spots) * 3);
    const kind = (level * 2 + part) % 5;
    if (kind === 0) mint(own, rng, 0.47, [0.22, 0.48, 0.16], 4);
    else if (kind === 1) lavenderBush(own, rng, 0.52, 15);
    else if (kind === 2) yarrow(own, rng, 0.5, k % 2 ? [0.94, 0.92, 0.84] : [0.94, 0.76, 0.2], 6);
    else if (kind === 3) mint(own, rng, 0.42, [0.48, 0.66, 0.18], 4);
    else mint(own, rng, 0.42, [0.62, 0.72, 0.6], 5);
  }
}
