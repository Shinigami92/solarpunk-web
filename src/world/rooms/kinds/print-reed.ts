import type { Random } from '../../random.ts';
import { basket, iron, orb, piece, plank, rod, slab } from '../../street/craft.ts';
import type { Board } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { hoop, lathe, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { drawn } from './home-drawings.ts';
import { foldedPile } from './home-cloth.ts';
import { flat, lie, matt, shade } from './home-things.ts';
import { bundle, inkOn, newsPile, stack } from './print-paper.ts';
import { polished } from './print-press.ts';
import { letterHeap } from './print-type.ts';
import { heronPrint, INDIGO, REED } from './print-wood.ts';
import { longTable } from './home-seats.ts';
import { decoy } from './study-animals.ts';
import { hanging } from './study-paper.ts';
import { onTable } from './workshop-things.ts';

/** How paper is made of reeds and old shirts, where it dries, and how it gets to the ferry. */

const PULP: Vec3 = [0.88, 0.86, 0.77];
const OAK: Vec3 = [0.62, 0.47, 0.34];
const oak = (d: Draft, seed = 0.3, tone = 1): void =>
  void d.use('beam', shade(OAK, tone), 0.25, seed);

/** Frame with a sieve, which lifts a sheet out of the water. It lies on the board of the draft. */
function mould(d: Draft, [hx, hz]: Vec2, wet: boolean): void {
  oak(d, 0.7, 1.3);
  for (const s of [-1, 1]) {
    slab(d, s * hx, 0, 0, 0.014, 0.03, hz + 0.014, 0, flat);
    slab(d, 0, 0, s * hz, hx, 0.03, 0.014, 0, flat);
  }
  matt(d, wet ? PULP : [0.66, 0.56, 0.36]);
  lie(d, 0, 0.018, 0, hx - 0.012, hz - 0.012);
  // The other side is seen when it hangs on a wall.
  if (wet) return;
  oak(d, 0.2, 1.1);
  for (let k = -3; k < 4; k++) slab(d, 0, 0.018, (k / 4) * hz, hx - 0.012, 0.022, 0.003, 0, flat);
}

/** Vat full of pulp. A frame with a new sheet drips above it. */
export function vat(x: number, z: number, turn: number): Piece {
  const [hx, hz, top] = [0.46, 0.8, 0.84];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz, top },
    draw(d, rng) {
      const staves = 9;
      for (const s of [-1, 1]) {
        for (let k = 0; k < staves; k++) {
          oak(d, (k * 0.37) % 1, 0.85 + ((k * 5) % 4) * 0.08);
          const w = hz / staves;
          slab(d, s * (hx - 0.025), 0.2, -hz + (k * 2 + 1) * w, 0.025, top, w - 0.001, 0, {
            bevel: 0.004,
          });
        }
        for (let k = 0; k < 5; k++) {
          oak(d, (k * 0.43) % 1, 0.9);
          const w = (hx - 0.05) / 5;
          slab(d, -hx + 0.05 + (k * 2 + 1) * w, 0.2, s * (hz - 0.025), w - 0.001, top, 0.025, 0, {
            bevel: 0.004,
          });
        }
        oak(d, 0.6, 0.7);
        slab(d, 0, 0, s * (hz - 0.22), hx - 0.04, 0.2, 0.05, 0, { bevel: 0.008 });
        polished(d);
        for (const y of [0.32, 0.7]) {
          slab(d, s * (hx + 0.003), y, 0, 0.004, y + 0.035, hz + 0.006, 0, flat);
          slab(d, 0, y, s * (hz + 0.003), hx + 0.006, y + 0.035, 0.004, 0, flat);
        }
      }
      matt(d, PULP);
      lie(d, 0, top - 0.09, 0, hx - 0.05, hz - 0.05);
      // Flakes, and some petals that will stay in the paper
      for (let k = 0; k < 26; k++) {
        matt(
          d,
          k % 5 === 0
            ? [0.88, 0.44, 0.3]
            : k % 5 === 1
              ? [0.5, 0.6, 0.3]
              : shade(PULP, rng.range(0.86, 1.06)),
        );
        lie(
          d,
          rng.range(-0.38, 0.38),
          top - 0.0885 + (k % 3) * 0.0004,
          rng.range(-0.72, 0.72),
          rng.range(0.006, 0.03),
          rng.range(0.004, 0.018),
          rng.range(0, 3),
        );
      }
      mould(d.at(0, top + 0.002, -0.3, 0.03), [0.44, 0.3], true);
      oak(d, 0.5, 1.2);
      rod(d, [-0.1, top - 0.3, 0.36], [0.5, top + 0.32, 0.5], 0.016, 7);
      slab(d, -0.12, top - 0.14, 0.355, 0.05, top - 0.06, 0.07, 0.2, flat);
      // Wet floor
      d.use('ceramic', [0.3, 0.28, 0.25], 0, 0.3);
      for (const [a, b, r] of [
        [hx + 0.16, -0.36, 0.1],
        [hx + 0.24, 0.14, 0.06],
      ] as const)
        lathe(
          d,
          a,
          b,
          [
            [r, 0.0025],
            [0, 0.0045],
          ],
          12,
          { plain: true, shape: (t) => 1 + 0.25 * Math.sin(t * 2) },
        );
    },
  };
}

/** Press with a wooden screw. Felt and wet paper lie in turns below it. */
export function screwPress(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.34, hz: 0.56, top: 1.95 },
    draw(d) {
      oak(d, 0.2, 0.8);
      slab(d, 0, 0, 0, 0.32, 0.12, 0.56, 0, { bevel: 0.015 });
      for (const s of [-1, 1]) {
        slab(d, 0, 0.12, s * 0.47, 0.075, 1.92, 0.065, 0, { bevel: 0.012 });
        oak(d, 0.5, 0.95);
        plank(d, [0.28, 0.12, s * 0.47], [0.05, 0.62, s * 0.47], 0.07, 0.06, [0, 0, 1]);
        oak(d, 0.2, 0.8);
      }
      oak(d, 0.8, 0.9);
      slab(d, 0, 1.55, 0, 0.12, 1.8, 0.55, 0, { bevel: 0.02 });
      slab(d, 0, 0.42, 0, 0.27, 0.5, 0.36, 0, { bevel: 0.01 });
      slab(d, 0, 0.12, 0, 0.2, 0.42, 0.24, 0, { bevel: 0.01 });
      // Felt, paper, felt, paper
      for (let k = 0; k < 11; k++) {
        const y = 0.5 + k * 0.026;
        if (k % 2) matt(d, PULP);
        else d.use('fabric', [0.42, 0.52, 0.56], 0.1, 0.05);
        const wide = k % 2 ? 0.26 : 0.29;
        slab(
          d,
          0.004 * (k % 3),
          y,
          0,
          0.21,
          y + (k % 2 ? 0.014 : 0.036),
          wide,
          0.015 * ((k % 3) - 1),
          {
            bevel: k % 2 ? 0 : 0.008,
          },
        );
      }
      oak(d, 0.4, 1);
      slab(d, 0, 0.8, 0, 0.25, 0.87, 0.34, 0, { bevel: 0.012 });
      slab(d, 0, 0.87, 0, 0.13, 0.95, 0.16, 0, { bevel: 0.012 });
      oak(d, 0.9, 1.2);
      lathe(
        d,
        0,
        0,
        Array.from({ length: 27 }, (_, k) => [k % 2 ? 0.068 : 0.052, 1.12 + k * 0.032] as const),
        12,
        { plain: true },
      );
      lathe(
        d,
        0,
        0,
        [
          [0.08, 0.95],
          [0.1, 0.98],
          [0.1, 1.09],
          [0.08, 1.12],
        ],
        12,
        { plain: true },
      );
      rod(d, [0.1, 1.035, -0.36], [-0.08, 1.035, 0.3], 0.022, 8);
    },
  };
}

/** Sheets that hang over poles below the ceiling, where it is warm and dry. */
export function dryingLoft(
  room: Room,
  x: number,
  z: number,
  rows: number,
  half: number,
  tints: readonly Vec3[],
): Piece {
  return {
    x,
    z,
    large: true,
    draw(d, rng) {
      const y = 2.72;
      const gap = 0.46;
      const side = ((rows - 1) / 2) * gap;
      oak(d, 0.3, 0.9);
      for (const s of [-1, 1]) {
        slab(d, 0, y - 0.05, s * half, side + 0.16, y - 0.012, 0.022, 0, flat);
        for (const a of [-side, side]) {
          iron(d);
          rod(d, [a, y - 0.03, s * half], [a, room.height, s * half], 0.006, 4);
          oak(d, 0.3, 0.9);
        }
      }
      for (let row = 0; row < rows; row++) {
        const a = (row - (rows - 1) / 2) * gap;
        oak(d, row * 0.3, 1.2);
        rod(d, [a, y, -half - 0.08], [a, y, half + 0.08], 0.014, 7);
        let b = half - 0.06;
        while (b > -half + 0.4) {
          const wide = rng.range(0.34, 0.44);
          if (!rng.chance(0.1))
            draped(d, a, y + 0.015, b - wide / 2, wide / 2, rng, rng.pick(tints));
          b -= wide + rng.range(0.03, 0.09);
        }
      }
    },
  };
}

/** Sheet that is folded over a pole along z. */
function draped(
  d: Draft,
  x: number,
  y: number,
  z: number,
  half: number,
  rng: Random,
  tint: Vec3,
): void {
  const at = (side: number, drop: number, b: number, out: number): Vec3 => [
    x + side * (0.012 + drop * 0.05 + out),
    y - drop,
    z + b,
  ];
  const curl = rng.range(-0.012, 0.02);
  for (const s of [-1, 1]) {
    const drop = rng.range(0.26, 0.36);
    const face = (out: number, tone: number, way: number): void => {
      matt(d, shade(tint, tone));
      const [a, b] = [half * way, -half * way];
      d.quad(
        at(s, drop * 0.5, a, out + curl),
        at(s, drop * 0.5, b, out + curl),
        at(s, 0, b, out),
        at(s, 0, a, out),
      );
      d.quad(
        at(s, drop, a, out),
        at(s, drop, b, out),
        at(s, drop * 0.5, b, out + curl),
        at(s, drop * 0.5, a, out + curl),
      );
    };
    face(0.0008, 1, s);
    face(0, 0.8, -s);
  }
  matt(d, tint);
  d.quad(
    [x - 0.013, y, z + half],
    [x + 0.013, y, z + half],
    [x + 0.013, y, z - half],
    [x - 0.013, y, z - half],
  );
}

/** Rack with many levels on wheels. On each of them something dries. `show` draws the upper ones. */
export function printRack(
  x: number,
  z: number,
  turn: number,
  tint: Vec3 = [0.5, 1.1, 1.3],
  show = (d: Draft, b: Board, k: number): void => heronPrint(inkOn(d, b), 1 + (k % 5)),
): Piece {
  const [hx, hz, tall] = [0.3, 0.42, 1.62];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: hx + 0.02, hz: hz + 0.02, top: tall },
    draw(d, rng) {
      d.use('iron', tint, 0.1, 0.4);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          rod(d, [a * hx, 0.08, b * hz], [a * hx, tall, b * hz], 0.012, 6);
          matt(d, [0.08, 0.08, 0.09]);
          rod(d, [a * hx, 0.04, b * hz - 0.014], [a * hx, 0.04, b * hz + 0.014], 0.04, 10);
          d.use('iron', tint, 0.1, 0.4);
        }
      const levels = 11;
      for (let k = 0; k <= levels; k++) {
        const y = 0.16 + (k / levels) * (tall - 0.2);
        d.use('iron', tint, 0.1, 0.4);
        for (const s of [-1, 1]) {
          rod(d, [-hx, y, s * hz], [hx, y, s * hz], 0.006, 4);
          rod(d, [s * hx, y, -hz], [s * hx, y, hz], 0.006, 4);
        }
        rod(d, [0, y, -hz], [0, y, hz], 0.005, 4);
        if (k === levels || k === 4) continue;
        matt(d, shade(REED, 0.94));
        const out = rng.range(-0.02, 0.05);
        const lean = rng.range(-0.03, 0.03);
        slab(d, out, y + 0.006, 0, 0.27, y + 0.0085, 0.36, lean, flat);
        if (k > 6) show(d, onTable(out, y + 0.0085, 0, Math.PI / 2 + lean), k);
      }
    },
  };
}

/** Low cart with two bundles for the ferry. It leaves at seven. */
export function ferryCart(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.56, hz: 0.36, top: 0.72 },
    draw(d, rng) {
      const teal = (): void => matt(d, [0.09, 0.32, 0.36]);
      teal();
      for (let k = 0; k < 5; k++)
        slab(d, 0, 0.3, -0.26 + k * 0.13, 0.55, 0.33, 0.061, 0, { bevel: 0.004, shift: k });
      for (const s of [-1, 1]) {
        slab(d, 0, 0.24, s * 0.2, 0.52, 0.3, 0.025, 0, flat);
        slab(d, -0.54, 0.33, s * 0.26, 0.02, 0.98, 0.02, 0, flat);
        for (const a of [-0.34, 0.36]) {
          wood(d, 0.4);
          d.tube(hoop(a, 0.17, s * 0.35, 0.155, 18, [1, 0, 0], [0, 1, 0]), 0.016, 6);
          for (let k = 0; k < 6; k++) {
            const t = (k / 6) * TAU;
            rod(
              d,
              [a, 0.17, s * 0.35],
              [a + Math.cos(t) * 0.15, 0.17 + Math.sin(t) * 0.15, s * 0.35],
              0.009,
              5,
            );
          }
          iron(d);
          rod(d, [a, 0.17, s * 0.18], [a, 0.17, s * 0.385], 0.02, 7);
          teal();
        }
      }
      wood(d, 0.2);
      rod(d, [-0.54, 0.98, -0.3], [-0.54, 0.98, 0.3], 0.019, 8);
      bundle(d, rng, [0.27, 0.33, 0.0], Math.PI, 0.3, 'heron', 0.4);
      bundle(d, rng, [-0.25, 0.33, 0.02], Math.PI + 0.06, 0.34, 'heron', 0.4);
      // Everybody on board knows the flag.
      rod(d, [-0.54, 0.95, 0.26], [-0.56, 1.72, 0.26], 0.009, 5);
      const flag = d.at(-0.555, 1.55, 0.12, 0);
      drawn(flag, hanging(0.004, 0, 0), 'boat', 0.27, [0.93, 0.9, 0.8]);
      matt(flag, [0.78, 0.74, 0.62]);
      flag.quad(
        [0.002, -0.1, -0.135],
        [0.002, -0.1, 0.135],
        [0.002, 0.1, 0.135],
        [0.002, 0.1, -0.135],
      );
    },
  };
}

/** Table where the bundles for the ferry get their string. */
export const packing = (x: number, z: number, turn: number): Piece =>
  longTable(
    x,
    z,
    turn,
    [0.95, 0.42],
    { tint: [0.66, 0.54, 0.42], legs: [0.09, 0.32, 0.36], tall: 0.8 },
    (d, rng) => {
      bundle(d, rng, [-0.55, 0, 0.02], Math.PI / 2, 0.24, 'text', 0.38);
      newsPile(d, rng, [0.02, 0, 0.02], Math.PI / 2 + 0.05, 0.17, 'heron', 0.38);
      // String, scissors, and the next papers
      for (const [k, [a, b]] of (
        [
          [0.44, -0.2],
          [0.6, -0.14],
        ] as const
      ).entries()) {
        matt(d, k ? [0.8, 0.3, 0.12] : [0.76, 0.6, 0.36]);
        orb(d, a, 0.06, b, 0.06, { sides: 12, rows: 7 });
        for (let i = 0; i < 4; i++)
          d.tube(hoop(a, 0.06, b, 0.061, 12, [Math.cos(i), 0, Math.sin(i)], [0, 1, 0]), 0.004, 3);
      }
      matt(d, [0.76, 0.6, 0.36]);
      d.tube(
        [
          [0.44, 0.01, -0.14],
          [0.36, 0.004, 0.08],
          [0.5, 0.004, 0.2],
          [0.72, 0.004, 0.14],
          [0.86, 0.004, 0.24],
        ],
        0.004,
        4,
      );
      stack(d, rng, [0.68, 0, 0.18], [0.16, 0.12], 0.07, 0.2, REED);
    },
  );

/** Three ducks of wood who listen when Mateo reads to them. They look along x. */
export const ducks = (x: number, y: number, z: number, turn: number, gap = 0.42): Piece => ({
  x,
  y,
  z,
  turn,
  draw(d) {
    for (const [k, way] of [-0.12, 0.05, 0.2].entries())
      decoy(d.at(0, 0, (k - 1) * gap, way), k !== 1, 0.86 + (k % 2) * 0.08);
  },
});

/** Reeds in bundles that lean in a corner, and what comes with them. */
export function reedStack(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: 0.2, z: 0, hx: 0.2, hz: half, top: 1.5 }],
    draw(d, rng) {
      const count = Math.max(2, Math.round(half / 0.15));
      for (let k = 0; k < count; k++) {
        const b = ((k + 0.5) / count - 0.5) * half * 2;
        const tall = rng.range(1.75, 2.25);
        const lean = rng.range(-0.07, 0.07);
        for (let i = 0; i < 17; i++) {
          const a = i * 2.4;
          const q = Math.sqrt((i + 0.5) / 17) * 0.1;
          const [c, s] = [Math.cos(a) * q, Math.sin(a) * q];
          const tone = rng.range(0.8, 1.15);
          matt(d, [0.68 * tone, 0.58 * tone, 0.3 * tone]);
          const high = tall * rng.range(0.86, 1);
          const top: Vec3 = [0.09 + c * 1.15, high, b + s * 1.3 + lean];
          d.tube(
            [[0.27 + c, 0.01, b + s], [0.18 + c * 0.5, high * 0.5, b + s * 0.5 + lean * 0.5], top],
            0.0075,
            3,
          );
          if (i % 3) continue;
          matt(d, [0.3, 0.17, 0.09]);
          rod(d, [top[0], high - 0.05, top[2]], [top[0] - 0.008, high + 0.1, top[2]], 0.014, 6);
        }
        matt(d, INDIGO);
        d.tube(hoop(0.18, tall * 0.48, b + lean * 0.5, 0.066, 10, [1, 0, 0], [0, 0, 1]), 0.009, 4);
      }
    },
  };
}

/** Basket with old shirts that are about to become paper, and one that is already cut to pieces. */
export const shirtBasket = (x: number, z: number, tints: readonly Vec3[]): Piece => ({
  x,
  z,
  solid: { hx: 0.27, hz: 0.27, top: 0.46 },
  draw(d) {
    basket(d, 0, 0, 0, 0.24, 0.3, 0.38, { sides: 16, rows: 6 });
    foldedPile(d, -0.02, 0.24, 0, [0.17, 0.18], tints, 0.055);
  },
});

/** Cupboard for paper, which likes it dry and dark. One door stands open. Its back is at x = 0. */
export function paperCupboard(x: number, z: number, turn: number, tint: Vec3): Piece {
  const [deep, half, tall] = [0.48, 0.72, 2.05];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: tall }],
    draw(d, rng) {
      const skin = (tone = 1): void => matt(d, shade(tint, tone));
      skin();
      for (const s of [-1, 1])
        slab(d, deep / 2, 0, s * (half - 0.015), deep / 2, tall, 0.015, 0, flat);
      slab(d, deep / 2, tall, 0, deep / 2 + 0.03, tall + 0.05, half + 0.03, 0, { bevel: 0.012 });
      slab(d, deep / 2, 0.04, 0, deep / 2 - 0.01, 0.1, half - 0.03, 0, flat);
      skin(0.3);
      d.quad([0.01, 0.1, half], [0.01, 0.1, -half], [0.01, tall, -half], [0.01, tall, half]);
      const levels = [0.1, 0.5, 0.9, 1.3, 1.68];
      for (const y of levels) {
        wood(d, y);
        slab(d, deep / 2 - 0.01, y - 0.02, 0, deep / 2 - 0.02, y, half - 0.03, 0, flat);
        for (const b of [-0.35, 0.02, 0.4])
          stack(
            d,
            rng,
            [0.22, y, b],
            [0.17, 0.15],
            rng.range(0.08, 0.29),
            0,
            rng.pick([REED, [0.94, 0.9, 0.8], [0.7, 0.8, 0.8]] as const),
          );
      }
      const door = (o: Draft): void => {
        // It is hinged at z = 0 and reaches to -z.
        matt(o, tint);
        slab(o, 0, 0.1, -half / 2, 0.014, tall, half / 2 - 0.004, 0, flat);
        matt(o, shade(tint, 1.35));
        for (const [low, high] of [
          [0.2, 0.95],
          [1.05, 1.95],
        ] as const)
          for (const s of [-1, 1])
            slab(o, s * 0.014, low, -half / 2, 0.004, high, half / 2 - 0.09, 0, { bevel: 0.002 });
        brass(o);
        for (const s of [-1, 1]) orb(o, s * 0.03, 1.0, -half + 0.06, 0.016, { sides: 7, rows: 4 });
      };
      door(d.at(deep, 0, half, 0));
      door(d.at(deep, 0, -half, Math.PI * 0.94));
    },
  };
}

/** Chest without a lid: every word there is, only not in order yet. */
export function wordChest(x: number, z: number, turn: number, inks: readonly Vec3[]): Piece {
  const [hx, hz, tall] = [0.36, 0.72, 0.62];
  return {
    x,
    z,
    turn,
    solid: { hx, hz, top: tall + 0.05 },
    draw(d, rng) {
      matt(d, [0.8, 0.52, 0.16]);
      for (const s of [-1, 1]) {
        slab(d, s * (hx - 0.012), 0.06, 0, 0.012, tall, hz, 0, flat);
        slab(d, 0, 0.06, s * (hz - 0.012), hx - 0.024, tall, 0.012, 0, flat);
      }
      matt(d, [0.6, 0.36, 0.1]);
      for (const s of [-1, 1]) {
        slab(d, s * (hx + 0.004), tall - 0.05, 0, 0.012, tall + 0.012, hz + 0.014, 0, {
          bevel: 0.004,
        });
        slab(d, 0, tall - 0.05, s * (hz + 0.004), hx, tall + 0.012, 0.012, 0, { bevel: 0.004 });
        for (const b of [-1, 1])
          slab(d, s * (hx - 0.05), 0, b * (hz - 0.06), 0.035, 0.06, 0.035, 0, flat);
      }
      matt(d, [0.2, 0.13, 0.06]);
      lie(d, 0, tall - 0.12, 0, hx - 0.02, hz - 0.02);
      letterHeap(d.at(0, tall - 0.118, 0, 0), rng, [hx - 0.04, hz - 0.05], 62, inks, 0.15);
    },
  };
}

/** Frames of all sizes that hang side by side on a wall behind x = 0. */
export const mouldWall = (x: number, y: number, z: number, turn: number): Piece => ({
  x,
  y,
  z,
  turn,
  draw(d) {
    for (const [b, up, w, h] of [
      [0.62, 0, 0.23, 0.32],
      [0.08, 0.08, 0.17, 0.24],
      [-0.4, -0.02, 0.21, 0.29],
    ] as const) {
      oak(d, b + 0.8, 1.2);
      for (const s of [-1, 1]) {
        slab(d, 0.018, up - h, b + s * w, 0.014, up + h, 0.014, 0, flat);
        slab(d, 0.018, up + s * h - 0.014, b, 0.014, up + s * h + 0.014, w, 0, flat);
      }
      matt(d, [0.58, 0.48, 0.3]);
      d.quad(
        [0.012, up - h, b + w],
        [0.012, up - h, b - w],
        [0.012, up + h, b - w],
        [0.012, up + h, b + w],
      );
      oak(d, 0.2, 0.9);
      for (let k = -3; k < 4; k++)
        piece(d, [0.016, up, b + (k / 4) * w], [0, 1, 0], [1, 0, 0], [h, 0.003, 0.003], flat);
      brass(d);
      rod(d, [0, up + h + 0.02, b], [0.04, up + h + 0.028, b], 0.006, 5);
    }
  },
});
