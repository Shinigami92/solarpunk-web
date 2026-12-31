import { iron, orb, plank, rod, slab } from '../../street/craft.ts';
import { sack } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU, disc, hoop } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { mix, shade } from './home-things.ts';
import { FLAT, enamel, matt, toned, turned } from './kitchen-things.ts';
import { armLamp } from './theatre-work.ts';
import { cut, mug, onTable } from './workshop-things.ts';
import {
  CANAL,
  CLEAR,
  HUES,
  blown,
  bright,
  floatInNet,
  glowing,
  lantern,
  leanPane,
  lightPanel,
  lit,
  shards,
  toneOf,
  type Vessel,
  vessel,
} from './glass-things.ts';

/** The workshop at the canals: cool like water, with a round furnace in its middle. */

/** Pale wood that was painted once and has been washed often. */
const drift = (d: Draft, seed: number, by = 1): void =>
  void d.use('beam', [1.1 * by, 1.12 * by, 1.08 * by], 0.12, seed);

/** Tubs with broken glass in an arc on the floor: what the boats bring, from red to rose. */
export function shardTubs(x: number, z: number, r: number, from: number, to: number): Piece {
  const count = 10;
  const places = HUES.map((hue, k) => {
    const a = from + ((to - from) * k) / (count - 1);
    return [Math.cos(a) * r, Math.sin(a) * r, hue, -a] as const;
  });
  return {
    x,
    z,
    large: true,
    more: places.map(([a, b, , turn]) => ({
      x: a,
      z: b,
      turn: -turn,
      hx: 0.21,
      hz: 0.2,
      top: 0.5,
    })),
    draw(d, rng) {
      for (const [k, [a, b, hue]] of places.entries()) {
        drift(d, k * 0.13, 0.9);
        turned(
          d,
          [a, 0, b],
          [
            [0.17, 0],
            [0.205, 0.3 + (k % 2) * 0.05],
            [0.19, 0.31 + (k % 2) * 0.05],
            [0.178, 0.24],
          ],
          14,
        );
        // Painted band, so that nobody pours blue into green
        matt(d, hue);
        d.tube(hoop(a, 0.17, b, 0.19, 14), 0.014, 4);
        enamel(d, toneOf(hue, 0.6));
        orb(d, a, 0.27, b, 0.18, { tall: 0.5, sides: 12, rows: 6 });
        shards(d, rng, [a, 0.33, b], 0.17, hue, 34);
      }
    },
  };
}

/** Outline of the palette of a painter, 2.3 m wide, with a bay for whoever sorts. */
const PALETTE: readonly Vec2[] = Array.from({ length: 44 }, (_, k): Vec2 => {
  const a = (k / 44) * TAU;
  const bay = 1 - 0.42 * Math.exp(-(((a - 4.9) / 0.34) ** 2));
  return [Math.cos(a) * 1.18, Math.sin(a) * 0.68 * bay];
});

/** The table on which she sorts shards by colour: a painter's palette for a giant. */
export function paletteTable(x: number, z: number, turn: number): Piece {
  const top = 0.86;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.46, hz: 1.02, top },
    glow: { x: -0.1, y: 1.75, z: 0.2, power: 2 },
    draw(d, rng) {
      d.use('beam', [1.15, 0.98, 0.78], 0.1, 0.35);
      cut(d, onTable(0, top - 0.05, 0), PALETTE, 0.05, { bevel: 0.012, back: true });
      drift(d, 0.4, 0.8);
      for (const [a, b] of [
        [0.42, 0.75],
        [0.42, -0.75],
        [-0.36, 0.72],
        [-0.3, -0.78],
      ] as const)
        rod(d, [a * 1.05, 0, b * 1.08], [a * 0.8, top - 0.04, b * 0.9], 0.03, 7);
      plank(d, [0.42, 0.24, 0.76], [0.42, 0.24, -0.76], 0.06, 0.03);
      // Twelve heaps of colour where a painter would have them
      const all = [...HUES, CLEAR, [0.93, 0.92, 0.86] as Vec3];
      for (const [k, hue] of all.entries()) {
        const a = -0.42 + (k / 11) * (Math.PI + 0.86);
        const [b, o] = [Math.cos(a) * 0.9, Math.sin(a) * 0.46];
        enamel(d, [0.92, 0.92, 0.87]);
        turned(
          d,
          [o, top, b],
          [
            [0.085, 0],
            [0.115, 0.035],
            [0.107, 0.036],
            [0.08, 0.014],
          ],
          12,
        );
        shards(d, rng, [o, top + 0.016, b], 0.098, hue, 22);
      }
      // Rods of glass stand on the floor and look out of the hole for the thumb.
      const [hx, hz] = [0.02, 0.52];
      matt(d, [0.05, 0.05, 0.05]);
      disc(d, hx, top + 0.0015, hz, 0.1, 16);
      brass(d);
      d.tube(hoop(hx, top + 0.002, hz, 0.1, 16), 0.008, 4);
      for (let k = 0; k < 11; k++) {
        const a = k * 2.4;
        const q = 0.022 * Math.sqrt(k);
        enamel(d, toneOf(HUES[(k * 7) % 10]!, 1.25));
        rod(
          d,
          [hx + Math.cos(a) * q, top, hz + Math.sin(a) * q],
          [hx + Math.cos(a) * q * 2.6, top + rng.range(0.4, 0.62), hz + Math.sin(a) * q * 2.6],
          0.008,
          5,
        );
      }
      // One line from red to rose, and only one place in it is still free
      for (let k = 0; k < 24; k++) {
        if (k === 15) continue;
        enamel(
          d,
          toneOf(
            mix(
              HUES[Math.floor(k / 2.4)]!,
              HUES[Math.min(9, Math.floor(k / 2.4) + 1)]!,
              (k / 2.4) % 1,
            ),
            1.2,
          ),
        );
        const [b, o] = [-0.56 + k * 0.034, 0.1 + 0.06 * Math.sin(k * 0.3)];
        const [w, h] = [0.013, rng.range(0.024, 0.036)];
        d.quad(
          [o - h, top + 0.004, b - w],
          [o - h * 0.8, top + 0.004, b + w],
          [o + h, top + 0.004, b + w * 0.8],
          [o + h * 0.9, top + 0.004, b - w],
        );
      }
      bright(d);
      for (const s of [-1, 1])
        rod(d, [-0.12, top + 0.006, -0.03], [-0.02, top + 0.008, -0.06 + s * 0.008], 0.0025, 4);
      armLamp(d, 0.03, top, -0.98, 1.2, [0.86, 0.6, 0.2]);
      mug(d, -0.2, top, 0.78, [0.14, 0.42, 0.5]);
      // Old bottles that are next
      wood(d, 0.6);
      slab(d, 0.06, 0.255, 0, 0.3, 0.275, 0.72, 0, FLAT);
      for (let k = 0; k < 9; k++)
        vessel(
          d,
          k % 2 ? 'bottle' : 'jar',
          0.08 + (k % 2) * 0.14,
          0.275,
          -0.6 + k * 0.15,
          0.24,
          HUES[(k * 3 + 4) % 10]!,
          { sides: 7, sheen: Math.PI },
        );
    },
  };
}

export const MIXED: readonly Vessel[] = [
  'vase',
  'carafe',
  'goblet',
  'flask',
  'bowl',
  'tumbler',
  'bottle',
  'jar',
];

export const TALL: Record<Vessel, number> = {
  vase: 0.25,
  tumbler: 0.13,
  goblet: 0.2,
  carafe: 0.28,
  bowl: 0.1,
  bottle: 0.28,
  flask: 0.22,
  jar: 0.18,
};

/**
 * Shelf whose back is a window for lamps, so that everything on it shines. From left to right it runs
 * through all colours, and each board has its own shape.
 */
export function lightShelf(
  x: number,
  z: number,
  turn: number,
  half: number,
  levels: readonly number[],
  tall: number,
  kinds: readonly Vessel[] = MIXED,
): Piece {
  const deep = 0.32;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep / 2, hz: half, top: tall },
    glow: { x: 0.7, y: 1.5, power: 1.3 },
    draw(outer, rng) {
      const d = outer.at(-deep / 2, 0, 0, 0);
      const first = levels[0]!;
      drift(d, 0.3);
      slab(d, deep / 2, 0, 0, deep / 2, first - 0.03, half, 0, { bevel: 0.004 });
      drift(d, 0.5, 0.8);
      const doors = Math.round(half / 0.36);
      for (let k = 0; k < doors; k++) {
        const b = -half + ((k + 0.5) / doors) * half * 2;
        slab(d, deep, 0.08, b, 0.008, first - 0.08, half / doors - 0.012, 0, { bevel: 0.004 });
      }
      brass(d);
      for (let k = 0; k < doors; k++) {
        const b = -half + ((k + 0.5) / doors) * half * 2;
        orb(d, deep + 0.02, first - 0.14, b + (k % 2 ? -1 : 1) * (half / doors - 0.05), 0.013, {
          sides: 6,
          rows: 4,
        });
      }
      lightPanel(d, first, tall - 0.06, half - 0.03, 0.012, [0.42, 0.5, 0.5]);
      for (const s of [-1, 1]) {
        drift(d, 0.2 + s * 0.1);
        slab(d, deep / 2, 0, s * (half - 0.015), deep / 2 + 0.004, tall, 0.02, 0, { bevel: 0.004 });
      }
      for (const y of [...levels, tall]) {
        drift(d, y % 1);
        slab(d, deep / 2, y - 0.03, 0, deep / 2, y, half, 0, { bevel: 0.004 });
      }
      levels.forEach((y, j) => {
        const what = kinds[j % kinds.length]!;
        const pitch = what === 'bowl' ? 0.27 : what === 'tumbler' ? 0.16 : 0.21;
        const count = Math.floor((half * 2 - 0.12) / pitch);
        for (let k = 0; k < count; k++) {
          if (rng.chance(0.06)) continue;
          const t = (k + 0.5) / count;
          const b = half - 0.06 - t * (half * 2 - 0.12);
          const i = t * 9.4;
          const hue = mix(HUES[Math.floor(i)]!, HUES[Math.min(9, Math.floor(i) + 1)]!, i % 1);
          vessel(
            d,
            what,
            deep * 0.52 + rng.range(-0.02, 0.02),
            y,
            b,
            TALL[what] * rng.range(0.86, 1.08),
            hue,
            {
              sides: 8,
              sheen: rng.range(0.3, 0.6),
            },
          );
        }
      });
    },
  };
}

/** Three boards in front of a window. The bottle with the green of the canal stands in the middle. */
export function canalWindow(x: number, z: number, half: number): Piece {
  const levels = [0.86, 1.42, 1.98];
  return {
    x,
    z,
    solid: { hx: 0.09, hz: half, bottom: 0.8, top: 2.3 },
    draw(d, rng) {
      for (const [j, y] of levels.entries()) {
        drift(d, 0.3 + j * 0.2);
        slab(d, 0, y - 0.022, 0, 0.085, y, half, 0, FLAT);
        const count = 12;
        for (let k = 0; k < count; k++) {
          const b = -half + ((k + 0.5) / count) * half * 2;
          // Room for the great one
          if (j === 1 && Math.abs(b) < 0.3) continue;
          const what = (['bottle', 'flask', 'carafe', 'bottle', 'vase', 'jar'] as const)[
            (k * 5 + j * 2) % 6
          ]!;
          const hue = HUES[[4, 5, 6, 2, 5, 7, 4, 6, 3, 5][(k * 3 + j * 4) % 10]!]!;
          vessel(d, what, rng.range(-0.015, 0.015), y, b, TALL[what] * rng.range(0.95, 1.25), hue, {
            sides: 8,
            light: 0.03,
            sheen: Math.PI + 0.4,
          });
        }
      }
      vessel(d, 'flask', 0, levels[1]!, 0, 0.5, shade(CANAL, 0.62), {
        sides: 16,
        light: 0.02,
        sheen: Math.PI + 0.4,
      });
      brass(d);
      for (const b of [-half + 0.05, half - 0.05]) rod(d, [0, 0.84, b], [0, 3, b], 0.007, 5);
    },
  };
}

/** Discs of glass on threads in front of a window. */
export function rondels(room: Room, x: number, z: number, half: number, strings = 9): Piece {
  return {
    x,
    z,
    draw(d, rng) {
      brass(d);
      rod(d, [0, room.height - 0.34, -half], [0, room.height - 0.34, half], 0.01, 6);
      for (let k = 0; k < strings; k++) {
        const b = -half + ((k + 0.5) / strings) * half * 2;
        const discs = 3 + ((k * 5) % 4);
        let y = room.height - 0.34;
        const from = y;
        for (let i = 0; i < discs; i++) {
          const r = rng.range(0.045, 0.085);
          y -= r + rng.range(0.05, 0.12);
          const hue = HUES[(k * 2 + i * 3) % 10]!;
          for (const way of [1, -1]) {
            const own = d.at(0, y, b, way > 0 ? 0 : Math.PI);
            const middle = ((): number => {
              lit(own, hue, 0.03);
              own.out.brush.color = glowing(toneOf(hue, 1.6));
              return own.vertex(0.006, 0, 0, 1, 0, 0, 0.5, 0.5);
            })();
            own.out.brush.color = glowing(hue);
            const rim = Array.from({ length: 12 }, (_, n) => {
              const a = (n / 12) * TAU;
              return own.vertex(
                0.001,
                Math.sin(a) * r,
                -Math.cos(a) * r,
                1,
                0,
                0,
                0.5 + a * 0.01,
                0.5,
              );
            });
            rim.forEach((v, n) => own.out.triangle(middle, v, rim[(n + 1) % 12]!));
          }
          y -= r;
        }
        matt(d, [0.5, 0.48, 0.42]);
        rod(d, [0, from, b], [0, y, b], 0.0018, 3);
      }
    },
  };
}

/** The lamp for which she needs her brother. It hangs low over a table. */
export function greatLamp(room: Room, x: number, z: number, low: number): Piece {
  return {
    x,
    z,
    y: low,
    large: true,
    glow: { y: -0.15, power: 2.6 },
    draw(d) {
      lantern(d, 'onion', 1.02, room.height - low, [0.86, 0.42, 0.12], {
        light: 0.02,
        second: [0.82, 0.24, 0.32],
        sides: 24,
      });
      brass(d);
      d.tube(hoop(0, 0.325, 0, 0.532, 24), 0.009, 5);
      turned(
        d,
        [0, room.height - low, 0],
        [
          [0.1, -0.05],
          [0.11, 0],
        ],
        14,
      );
    },
  };
}

/** Float in its net, on a hook at the ceiling. */
export const mistake = (room: Room, x: number, z: number, y: number): Piece => ({
  x,
  z,
  y,
  large: true,
  draw(d) {
    floatInNet(d, 0.21, room.height - y);
    iron(d);
    orb(d, 0, room.height - y - 0.02, 0, 0.03, { sides: 7, rows: 4 });
  },
});

/**
 * From jar to window: a crate of old jars, panes in a rack, and a window that goes home today. The
 * wall is behind x = 0.
 */
export function jarsToWindows(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: 0.34, z: 1.35, hx: 0.3, hz: 0.42, top: 0.62 },
      { x: 0.36, z: 0, hx: 0.34, hz: 0.7, top: 1.3 },
      { x: 0.16, z: -1.35, hx: 0.14, hz: 0.5, top: 1.5 },
    ],
    draw(d, rng) {
      // Two crates on each other
      for (const [y, s] of [
        [0, 0],
        [0.3, 0.05],
      ] as const) {
        drift(d, y, 0.9);
        const [cx, cz] = [0.34, 1.35 + s];
        slab(d, cx, y, cz, 0.26, y + 0.02, 0.38, 0, FLAT);
        for (const h of [0.02, 0.14])
          for (const e of [-1, 1]) {
            slab(d, cx + e * 0.255, y + h, cz, 0.008, y + h + 0.1, 0.38, 0, FLAT);
            slab(d, cx, y + h, cz + e * 0.375, 0.26, y + h + 0.1, 0.008, 0, FLAT);
          }
        for (let k = 0; k < 15; k++) {
          if (y === 0 && k % 5 < 4) continue;
          vessel(
            d,
            'jar',
            cx - 0.17 + (k % 3) * 0.17,
            y + 0.02,
            cz - 0.29 + Math.floor(k / 3) * 0.145,
            0.2 + (k % 4) * 0.012,
            k % 4 ? CLEAR : HUES[(k * 3) % 10]!,
            { sides: 7, sheen: 0.2 },
          );
        }
      }
      // Panes lean in a rack, one behind the other
      drift(d, 0.6);
      slab(d, 0.36, 0, 0, 0.34, 0.07, 0.7, 0, FLAT);
      for (const s of [-1, 1]) {
        plank(d, [0.68, 0.05, s * 0.66], [0.12, 1.36, s * 0.66], 0.06, 0.03, [1, 0.4, 0], FLAT);
        plank(d, [0.06, 0.05, s * 0.66], [0.12, 1.36, s * 0.66], 0.06, 0.03, [1, 0, 0], FLAT);
      }
      const tints: readonly Vec3[] = [CLEAR, HUES[5]!, CLEAR, HUES[2]!, CLEAR];
      tints.forEach((tint, k) => {
        const own = d.at(0.62 - k * 0.1, 0.07, 0.04 * (k % 2), 0);
        const lean = 0.36 - k * 0.055;
        const tall = 0.92 + (k % 3) * 0.14;
        leanPane(own, 0.56 - (k % 2) * 0.05, tall, lean, tint);
      });
      // Finished window with a frame and bars
      const own = d.at(0.24, 0, -1.35, 0);
      leanFrame(own, 0.44, 1.42, 0.13);
      // A chalk arrow on the wall would be too much, so there is only a line of glass on the floor.
      for (let k = 0; k < 14; k++) {
        enamel(d, toneOf(CLEAR, rng.range(0.6, 1.9)));
        const [a, b] = [0.84 + 0.02 * Math.sin(k), 1.3 - k * 0.2];
        d.quad(
          [a, 0.005, b - 0.04],
          [a + 0.01, 0.005, b + 0.03],
          [a + 0.05, 0.005, b + 0.04],
          [a + 0.05, 0.005, b - 0.03],
        );
      }
    },
  };
}

function leanFrame(d: Draft, half: number, tall: number, lean: number): void {
  leanPane(d, half - 0.02, tall, lean, [0.52, 0.72, 0.72]);
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const put = (v: number, u: number): Vec3 => [0.012 * c - v * s, v * c + 0.012 * s, -u];
  matt(d, [0.14, 0.34, 0.36]);
  for (const u of [-half, 0, half])
    plank(d, put(0, u), put(tall, u), u ? 0.06 : 0.03, 0.036, [1, s, 0], FLAT);
  for (const v of [0.03, tall * 0.5, tall - 0.03])
    plank(d, put(v, -half), put(v, half), v === tall * 0.5 ? 0.03 : 0.06, 0.034, [1, s, 0], FLAT);
}

/** Boards on a wall with glasses, sorted by nothing but their size. */
export function wallGlasses(
  x: number,
  z: number,
  turn: number,
  half: number,
  levels: readonly number[],
  tints: readonly Vec3[],
): Piece {
  return {
    x,
    z,
    turn,
    more: [
      { x: 0.13, z: 0, hx: 0.12, hz: half, bottom: levels[0]! - 0.05, top: levels.at(-1)! + 0.3 },
    ],
    draw(d, rng) {
      for (const [j, y] of levels.entries()) {
        drift(d, j * 0.3);
        slab(d, 0.12, y - 0.03, 0, 0.12, y, half, 0, { bevel: 0.005 });
        brass(d);
        for (const b of [-half * 0.7, half * 0.7])
          rod(d, [0.01, y - 0.14, b], [0.2, y - 0.03, b], 0.007, 5);
        for (let b = -half + 0.12; b < half - 0.08;) {
          const what = MIXED[rng.int(0, 7)]!;
          const tall = TALL[what] * rng.range(0.85, 1.15);
          const wide = (what === 'bowl' ? 0.98 : 0.42) * tall;
          vessel(d, what, 0.12, y, b + wide * 0.5, tall, rng.pick(tints), {
            sides: 8,
            sheen: 0.45,
          });
          b += wide * 2 + rng.range(0.02, 0.07);
        }
      }
    },
  };
}

/** Sand, soda and lime: what glass is before it is a good idea. */
export function sandCorner(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0, z: 0, hx: 0.5, hz: 0.46, top: 0.6 }],
    draw(d, rng) {
      sack(d, rng, -0.22, 0, -0.18, 0.21, 0.52, [0.92, 0.86, 0.72]);
      sack(d, rng, -0.2, 0, 0.26, 0.19, 0.46, [0.94, 0.94, 0.92]);
      // Tub with white sand and a shovel in it
      drift(d, 0.2, 0.8);
      turned(
        d,
        [0.26, 0, 0.02],
        [
          [0.2, 0],
          [0.235, 0.36],
          [0.22, 0.37],
          [0.21, 0.28],
        ],
        14,
      );
      brass(d);
      for (const y of [0.08, 0.27]) d.tube(hoop(0.26, y, 0.02, 0.215 + y * 0.08, 14), 0.008, 4);
      matt(d, [0.94, 0.88, 0.74]);
      orb(d, 0.26, 0.28, 0.02, 0.212, { tall: 0.5, sides: 12, rows: 6 });
      wood(d, 0.5);
      rod(d, [0.3, 0.34, 0.04], [0.16, 0.86, -0.12], 0.014, 6);
      bright(d, 0.8);
      orb(d, 0.31, 0.37, 0.05, 0.07, { tall: 1.2, sides: 6, rows: 3 });
    },
  };
}

/** What lies on the round table below the great lamp: the best of this week. */
export function weekTable(d: Draft): void {
  matt(d, [0.9, 0.9, 0.86]);
  disc(d, 0, 0.002, 0, 0.5, 26);
  const best: readonly (readonly [Vessel, number, number, number, number])[] = [
    ['vase', 0.02, 0.0, 0.36, 5],
    ['flask', -0.24, 0.16, 0.24, 2],
    ['bowl', 0.24, 0.22, 0.13, 8],
    ['goblet', -0.2, -0.24, 0.2, 6],
    ['goblet', -0.06, -0.33, 0.2, 6],
    ['tumbler', 0.3, -0.14, 0.12, 0],
    ['tumbler', 0.36, -0.03, 0.12, 1],
    ['carafe', 0.12, -0.3, 0.28, 3],
  ];
  for (const [what, x, z, tall, k] of best)
    vessel(d, what, x, 0.003, z, tall, HUES[k]!, { sides: 11, sheen: 0.4 + k });
}

/** A new colour for lampshades, in a small bowl of a lamp near the wall. */
export const glassSconce = (
  x: number,
  y: number,
  z: number,
  turn: number,
  tint: Vec3,
  power = 1,
): Piece => ({
  x,
  y,
  z,
  turn,
  glow: { x: 0.25, y: 0.05, power },
  draw(d) {
    brass(d);
    slab(d, 0.012, -0.08, 0, 0.012, 0.08, 0.035);
    rod(d, [0.02, -0.02, 0], [0.12, -0.02, 0], 0.009, 6);
    blown(
      d.at(0.13, -0.05, 0, 0),
      0.2,
      [
        [0.1, 0, 1],
        [0.34, 0.2, 1],
        [0.4, 0.5, 1.2],
        [0.3, 0.8, 1.5],
        [0.36, 1, 2],
        [0.32, 0.99, 2],
        [0, 0.5, 2],
      ],
      tint,
      { sides: 12, light: 0.12, sheen: Number.NaN },
    );
  },
});

/** Broom and shovel. In no other workshop are they used that often. */
export const broom = (x: number, z: number, turn: number): Piece => ({
  x,
  z,
  turn,
  draw(d) {
    wood(d, 0.4);
    rod(d, [0.26, 0.16, 0], [0.03, 1.5, 0.05], 0.013, 6);
    matt(d, toned([0.76, 0.6, 0.34], 1));
    slab(d, 0.27, 0.02, 0, 0.03, 0.17, 0.15, 0, { bevel: 0.012 });
    enamel(d, HUES[1]!);
    slab(d, 0.18, 0.01, 0.34, 0.012, 0.3, 0.13, 0, { bevel: 0.004 });
    rod(d, [0.18, 0.28, 0.34], [0.05, 0.62, 0.34], 0.012, 6);
  },
});
