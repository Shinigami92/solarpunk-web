import type { Random } from '../../random.ts';
import {
  chalk,
  fine,
  iron,
  orb,
  plank,
  rod,
  slab,
  slate,
  steel,
  strokes,
} from '../../street/craft.ts';
import { sack } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { disc, lathe, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { writing } from '../furniture.ts';
import type { Piece } from '../room.ts';
import {
  banneton,
  basketOf,
  bowl,
  CORAL,
  CREAM,
  croissant,
  DOUGH,
  dust,
  GRAIN,
  lay,
  lyingSack,
  mould,
  roll,
  rollingPin,
  scales,
  shade,
  sheaf,
  spotAt,
  SUN,
  TEAL,
  type Load,
} from './bakery-things.ts';
import { round } from './pottery-things.ts';

/** The workshop of the bakery: where grain becomes flour, dough and bread. */

/** Heavy table where the dough is made. It stands along z. */
export function workTable(x: number, z: number, turn: number, half: number): Piece {
  const top = 0.88;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.45, hz: half, top },
    draw(d, rng) {
      d.use('beam', [1.08, 0.88, 0.68], 0.12, 0.2);
      for (const k of [-1, 0, 1])
        slab(d, k * 0.3, top - 0.06, 0, 0.148, top, half, 0, { bevel: 0.006, shift: k + 2 });
      d.use('beam', [0.8, 0.58, 0.4], 0.12, 0.6);
      for (const a of [-0.36, 0.36]) {
        for (const b of [-half + 0.14, half - 0.14])
          slab(d, a, 0, b, 0.045, top - 0.06, 0.045, 0, { shift: a + b });
        slab(d, a, top - 0.17, 0, 0.018, top - 0.06, half - 0.18);
      }
      for (const b of [-half + 0.14, half - 0.14])
        slab(d, 0, top - 0.17, b, 0.32, top - 0.06, 0.018);
      slab(d, 0, 0.2, 0, 0.38, 0.23, half - 0.12, 0, { shift: 1.4 });
      fine(d, () => {
        below(d, rng, half);
        onTable(d, rng, top);
      });
    },
  };
}

function below(d: Draft, rng: Random, half: number): void {
  for (const [k, b] of [-half + 0.42, -half + 0.85].entries())
    bowl(d, 0.05, 0.23, b, 0.19, k ? CORAL : CREAM);
  bowl(d, 0.05, 0.32, -half + 0.42, 0.18, CREAM);
  lyingSack(d, rng, 0.02, 0.23, 0.12, [0.24, 0.1, 0.36], 0.05);
  // Boards that stand on their edges
  for (let k = 0; k < 6; k++) {
    wood(d, k * 0.17);
    plank(d, [0, 0.235, 0.75 + k * 0.05], [0, 0.6, 0.78 + k * 0.05], 0.62, 0.012, [0, 0, 1], {
      bevel: 0,
    });
  }
  basketOf(d, rng, 0.05, 0.23, 1.2, 0.15, 0.16, (at, own) =>
    roll(d, at, 0.035, 0.9, shade([0.72, 0.3, 0.1], own.range(0.8, 1.2))),
  );
}

function onTable(d: Draft, rng: Random, y: number): void {
  for (const [x, z, r] of [
    [-0.1, -0.35, 0.34],
    [-0.12, 0.45, 0.3],
    [0.12, 0.1, 0.22],
  ] as const)
    dust(d, rng, x, y + 0.001 + r * 0.002, z, r);
  // The big dough, and what has been cut off and rolled
  d.use('plaster', DOUGH, 0.02, 0.3);
  orb(d, -0.12, y + 0.085, -0.38, 0.17, {
    tall: 0.55,
    sides: 14,
    rows: 7,
    shape: (t) => 1.12 - 0.12 * t,
  });
  for (let i = 0; i < 2; i++)
    for (let k = 0; k < 5; k++)
      roll(d, spotAt(-0.22 + i * 0.13, y, 0.26 + k * 0.125 + i * 0.03), 0.048, 0.7, DOUGH);
  steel(d);
  slab(d, 0.09, y + 0.001, -0.14, 0.05, y + 0.004, 0.07, 0.5, { bevel: 0 });
  wood(d, 0.7);
  slab(d, 0.06, y, -0.19, 0.055, y + 0.022, 0.014, 0.5);
  rollingPin(d, 0.2, y, 0.1, 0.35);
  scales(d, 0.22, y, -1.12, Math.PI);
  roll(d, spotAt(0.23, y + 0.29, -1.12), 0.075, 0.6, DOUGH);
  bowl(d, -0.18, y, -0.98, 0.16, TEAL, [0.94, 0.88, 0.78]);
  d.use('beam', [0.8, 0.58, 0.38], 0.1, 0.3);
  plank(d, [-0.2, y + 0.11, -0.95], [-0.06, y + 0.2, -0.82], 0.03, 0.012);
  for (const [x, z] of [
    [0.24, 0.62],
    [0.25, 0.92],
    [-0.03, 1.17],
    [0.27, 1.24],
  ] as const)
    banneton(d, x, y, z, 0.125);
  // A plait on its board
  wood(d, 0.55);
  slab(d, 0.24, y, -0.62, 0.13, y + 0.018, 0.27, 0, { bevel: 0.006 });
  d.use('plaster', DOUGH, 0.02, 0.3);
  for (let k = 0; k < 8; k++)
    for (const side of [-1, 1]) {
      const t = (k + (side > 0 ? 0.5 : 0)) / 8;
      const w = Math.sin(Math.PI * (0.12 + t * 0.76));
      orb(d, 0.24 + side * 0.03 * w, y + 0.045, -0.84 + t * 0.44, 0.042 * (0.6 + 0.5 * w), {
        tall: 0.75,
        sides: 7,
        rows: 4,
      });
    }
  // Eggs in a bowl, and a jug of water
  bowl(d, -0.24, y, 1.22, 0.11, SUN);
  for (let k = 0; k < 6; k++) {
    const q = k ? 0.05 : 0;
    d.use('ceramic', k % 2 ? [0.82, 0.62, 0.45] : [0.92, 0.84, 0.72], 0, 0.3);
    orb(
      d,
      -0.24 + Math.cos(k * 1.26) * q,
      y + 0.06 + (k ? 0 : 0.025),
      1.22 + Math.sin(k * 1.26) * q,
      0.024,
      {
        tall: 1.25,
        sides: 7,
        rows: 5,
      },
    );
  }
  jug(d, -0.3, y, 0.98, CREAM);
}

function jug(d: Draft, x: number, y: number, z: number, glaze: Vec3): void {
  d.use('ceramic', glaze, 0.05, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [0.05, y],
      [0.055, y + 0.01],
      [0.075, y + 0.08],
      [0.06, y + 0.16],
      [0.05, y + 0.2],
      [0.06, y + 0.235],
      [0.054, y + 0.235],
      [0.04, y + 0.19],
    ],
    14,
    { plain: true },
  );
  d.tube(
    [
      [x, y + 0.22, z + 0.052],
      [x, y + 0.215, z + 0.11],
      [x, y + 0.13, z + 0.12],
      [x, y + 0.075, z + 0.07],
    ],
    0.009,
    6,
  );
}

/** Small mill with stones in a wooden tub. The grain runs from the hopper, the flour to a sack. */
export function mill(x: number, z: number): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.42, hz: 0.42, top: 0.71 },
    more: [...round(0.43, 1.62), { x: 0.52, z: 0, hx: 0.16, hz: 0.17, top: 0.5 }],
    draw(d, rng) {
      d.use('beam', [0.82, 0.6, 0.42], 0.12, 0.3);
      for (const a of [-0.29, 0.29])
        for (const b of [-0.29, 0.29]) slab(d, a, 0, b, 0.045, 0.66, 0.045, 0, { shift: a - b });
      for (const s of [-1, 1]) {
        slab(d, 0, 0.12, s * 0.29, 0.26, 0.2, 0.022);
        slab(d, s * 0.29, 0.12, 0, 0.022, 0.2, 0.26);
      }
      slab(d, 0, 0.64, 0, 0.42, 0.71, 0.42, 0, { bevel: 0.01 });
      // Staves around the stones, held by two hoops
      const n = 18;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU;
        d.use('beam', shade([0.95, 0.7, 0.48], 0.9 + (k % 3) * 0.08), 0.12, (k * 0.37) % 1);
        const w = 0.41 * Math.tan(Math.PI / n) - 0.001;
        slab(d, Math.cos(a) * 0.4, 0.71, Math.sin(a) * 0.4, 0.016, 1.14, w, a, { shift: k });
      }
      brass(d);
      for (const y of [0.78, 1.04])
        lathe(
          d,
          0,
          0,
          [
            [0.422, y],
            [0.426, y + 0.035],
          ],
          n * 2,
          { plain: true },
        );
      wood(d, 0.8);
      disc(d, 0, 1.13, 0, 0.41, n);
      // Hopper on four posts
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          rod(d, [a * 0.22, 1.12, b * 0.22], [a * 0.2, 1.45, b * 0.2], 0.014, 6);
      d.use('beam', [0.9, 0.66, 0.46], 0.12, 0.5);
      const [low, wide] = [0.07, 0.31];
      for (let k = 0; k < 4; k++) {
        const o = d.at(0, 0, 0, (k * Math.PI) / 2);
        o.quad([low, 1.24, low], [low, 1.24, -low], [wide, 1.62, -wide], [wide, 1.62, wide]);
        o.quad([wide, 1.62, wide], [wide, 1.62, -wide], [low, 1.24, -low], [low, 1.24, low]);
        slab(o, wide, 1.6, 0, 0.014, 1.65, wide + 0.014);
      }
      d.use('plaster', GRAIN, 0.2, 0.3);
      d.quad([-0.27, 1.57, -0.27], [-0.27, 1.57, 0.27], [0.27, 1.57, 0.27], [0.27, 1.57, -0.27]);
      fine(d, () => {
        orb(d, 0.02, 1.55, 0, 0.24, { tall: 0.32, sides: 12, rows: 5 });
        // The chute, and the sack below it
        wood(d, 0.1);
        plank(d, [0.36, 0.86, 0], [0.56, 0.68, 0], 0.12, 0.05, [0, 1, 0], { bevel: 0.01 });
        sack(d, rng, 0.53, 0, 0, 0.17, 0.46, [0.94, 0.88, 0.78]);
        dust(d, rng, 0.62, 0.002, 0.02, 0.4, [0.74, 0.62, 0.5]);
      });
      steel(d);
      lathe(
        d,
        0,
        0,
        [
          [0.03, 1.13],
          [0.03, 1.25],
        ],
        8,
        { plain: true },
      );
    },
  };
}

/** Moulds of copper in two rows on the wall. */
export function moulds(x: number, z: number): Piece {
  return {
    x,
    z,
    draw(d) {
      wood(d, 0.35);
      slab(d, 0.014, 1.9, 0, 0.014, 1.97, 0.85, 0, { bevel: 0.005 });
      for (let k = 0; k < 5; k++)
        mould(d, 1.76 - (k % 2) * 0.02, -0.66 + k * 0.33, [0.13, 0.11, 0.145, 0.1, 0.125][k]!);
    },
  };
}

/** A pile of full sacks in the corner. */
export function flourSacks(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.44, hz: 0.72, top: 0.62 },
    draw(d, rng) {
      const size: Vec3 = [0.23, 0.115, 0.4];
      for (const [a, y, b, way] of [
        [-0.2, 0, -0.34, 0.03],
        [0.22, 0, -0.33, -0.05],
        [-0.19, 0, 0.36, -0.04],
        [0.23, 0, 0.35, 0.06],
        [-0.02, 0.21, -0.3, 1.5],
        [0.02, 0.21, 0.2, 1.62],
        [-0.02, 0.41, -0.08, 1.45],
      ] as const)
        lyingSack(d, rng, a, y, b, size, way);
      // The scoop somebody left on top
      brass(d);
      d.tube(
        [
          [0.1, 0.655, -0.1],
          [0.26, 0.65, -0.16],
        ],
        (t) => 0.02 + t * 0.022,
        8,
      );
      wood(d, 0.2);
      rod(d, [0.02, 0.665, -0.07], [0.11, 0.655, -0.104], 0.012, 6);
    },
  };
}

/** Wooden trough on trestles, where the dough for tomorrow rests under a cloth. */
export function trough(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.8, hz: 0.34, top: 0.82 },
    draw(d) {
      const [low, high] = [0.44, 0.82];
      const [bx, bz, tx, tz] = [0.66, 0.19, 0.78, 0.32];
      d.use('beam', [0.98, 0.74, 0.5], 0.14, 0.4);
      for (const s of [-1, 1]) {
        const o = d.at(0, 0, 0, s > 0 ? 0 : Math.PI);
        // Sides lean out. Each has an outer and an inner face and a rim.
        o.quad([-bx, low, bz], [bx, low, bz], [tx, high, tz], [-tx, high, tz]);
        o.quad(
          [bx, low, bz - 0.025],
          [-bx, low, bz - 0.025],
          [-tx, high, tz - 0.025],
          [tx, high, tz - 0.025],
        );
        slab(o, 0, high - 0.02, tz - 0.012, tx + 0.012, high + 0.005, 0.02);
        o.quad([bx, low, bz], [bx, low, -bz], [tx, high, -tz], [tx, high, tz]);
        o.quad(
          [bx - 0.025, low, -bz],
          [bx - 0.025, low, bz],
          [tx - 0.025, high, tz],
          [tx - 0.025, high, -tz],
        );
        slab(o, tx - 0.012, high - 0.02, 0, 0.02, high + 0.005, tz + 0.008);
      }
      d.use('beam', [0.72, 0.52, 0.36], 0.14, 0.7);
      for (const a of [-0.48, 0.48]) {
        for (const s of [-1, 1])
          plank(d, [a, 0, s * 0.3], [a, 0.5, -s * 0.12], 0.06, 0.035, [1, 0, 0]);
        slab(d, a, 0.4, 0, 0.03, 0.445, 0.24);
      }
      slab(d, 0, 0.2, 0, 0.48, 0.25, 0.02);
      // Dough, and a cloth that covers half of it
      const heap = (a: number, b: number): number =>
        0.68 + 0.12 * (1 - Math.abs(a) ** 4) * (1 - Math.abs(b) ** 2.6);
      const [hx, hz] = [0.72, 0.27];
      d.use('plaster', DOUGH, 0.02, 0.3);
      d.grid(6, 9, false, (i, j, p) => {
        const [b, a] = [(i / 6) * 2 - 1, (j / 9) * 2 - 1];
        p.set([a * hx, heap(a, b), b * hz, 0.4 + b * 0.2, 0.5 + a * 0.4]);
      });
      d.use('fabric', shade(TEAL, 1.1), 0.1, 0.1);
      d.sheet(
        10,
        7,
        0.006,
        (i, j, p) => {
          const b = ((i / 10) * 2 - 1) * 1.3;
          const a = -0.98 + (j / 7) * 1.02;
          const over = Math.abs(b) > 1.12;
          const fold = 0.008 * Math.sin(j * 2.1 + i);
          p.set([
            a * hx * 1.05,
            over
              ? high + 0.012 - (Math.abs(b) - 1.12) * 0.9
              : Math.max(heap(a, b * 0.86) + 0.014, 0.3 + 0.53 * Math.abs(b)) + fold,
            Math.sign(b) * Math.min(Math.abs(b) * 0.29, 0.335),
            b * 0.3,
            a * 0.7,
          ]);
        },
        () => {},
        () => {},
      );
    },
  };
}

interface Level {
  y: number;
  lean: number;
  loads: readonly Load[];
}

/** Rack for bread along a wall. Its boards may lean towards the customers. */
export function rack(
  x: number,
  z: number,
  turn: number,
  half: number,
  levels: readonly Level[],
): Piece {
  const deep = 0.52;
  const tall = 2.02;
  const parts = levels[0]!.loads.length;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: deep / 2, hz: half, top: tall },
    draw(outer, rng) {
      const d = outer.at(-deep / 2, 0, 0, 0);
      d.use('beam', [0.84, 0.62, 0.42], 0.12, 0.6, 0.7);
      d.quad([0.014, 0.06, half], [0.014, 0.06, -half], [0.014, tall, -half], [0.014, tall, half]);
      for (let k = 0; k <= parts; k++) {
        wood(d, 0.4 + (k % 2) * 0.2);
        slab(d, deep / 2, 0, -half + (k / parts) * half * 2, deep / 2, tall, 0.016, 0, {
          shift: k,
        });
      }
      wood(d, 0.15);
      slab(d, deep / 2, tall - 0.005, 0, deep / 2 + 0.02, tall + 0.03, half + 0.03, 0, {
        bevel: 0.01,
      });
      const hb = half / parts - 0.018;
      for (const { y, lean, loads } of levels) {
        for (let k = 0; k < parts; k++) {
          const at = spotAt(deep / 2 + 0.005, y, -half + ((k + 0.5) / parts) * half * 2, 0, lean);
          const [o, n] = [at(0, 0, 0), at(0, 1, 0)];
          const up: Vec3 = [n[0] - o[0], n[1] - o[1], n[2] - o[2]];
          wood(d, (k * 0.31 + y) % 1);
          plank(d, at(0, -0.012, -hb), at(0, -0.012, hb), deep - 0.03, 0.024, up, {
            bevel: 0,
            shift: k + y,
          });
          plank(
            d,
            at(deep / 2 - 0.012, 0.012, -hb),
            at(deep / 2 - 0.012, 0.012, hb),
            0.05,
            0.014,
            [1, 0, 0],
            { bevel: 0 },
          );
          fine(d, () => {
            loads[k]!(d, rng, lay(at, -0.02, 0), hb - 0.03);
            if (lean === 0) return;
            // A card in chalk on each board
            const card = at(deep / 2 + 0.002, 0.02, 0);
            slate(d);
            slab(d, card[0], card[1] - 0.034, card[2], 0.004, card[1] + 0.034, 0.075, 0, {
              bevel: 0,
            });
            chalk(d);
            strokes(
              d,
              { o: [card[0] + 0.0045, card[1] - 0.006, card[2]], right: [0, 0, -1], up: [0, 1, 0] },
              writing(rng, -0.055, 0, 0.12, 0.022),
              0.0016,
            );
          });
        }
      }
    },
  };
}

/** Steel frame on wheels with trays of rolls. */
export function trolley(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    solid: { hx: 0.27, hz: 0.3, top: 1.62 },
    draw(d, rng) {
      steel(d);
      for (const a of [-0.24, 0.24])
        for (const b of [-0.28, 0.28]) {
          rod(d, [a, 0.1, b], [a, 1.62, b], 0.011, 6);
          iron(d);
          orb(d, a, 0.045, b, 0.045, { sides: 8, rows: 5 });
          steel(d);
        }
      for (const y of [0.12, 1.6])
        for (const b of [-0.28, 0.28]) rod(d, [-0.24, y, b], [0.24, y, b], 0.009, 5);
      for (let k = 0; k < 6; k++) {
        const y = 0.24 + k * 0.23;
        steel(d);
        slab(d, 0, y, 0, 0.23, y + 0.008, 0.265, 0, { bevel: 0 });
        const done = k > 2;
        fine(d, () => {
          for (let i = 0; i < 3; i++)
            for (let j = 0; j < 4; j++) {
              if (rng.chance(done ? 0.12 : 0)) continue;
              const at = spotAt(
                -0.15 + i * 0.15,
                y + 0.008,
                -0.195 + j * 0.13,
                rng.range(-0.2, 0.2),
              );
              const tone = rng.range(0.85, 1.15);
              if (k % 2) roll(d, at, 0.05, 0.7, done ? shade([0.72, 0.38, 0.13], tone) : DOUGH);
              else croissant(d, at, 0.1, done ? shade([0.78, 0.43, 0.13], tone) : DOUGH);
            }
        });
      }
    },
  };
}

/** Grain of the fields around the city in open sacks below the window. */
export function grains(x: number, z: number): Piece {
  const at = [-0.92, -0.32, 0.3, 0.9];
  return {
    x,
    z,
    solid: { hx: 0.25, hz: 1.18, top: 0.52 },
    draw(d, rng) {
      const kinds: readonly Vec3[] = [
        GRAIN,
        [0.42, 0.26, 0.13],
        [0.9, 0.78, 0.5],
        [0.62, 0.4, 0.2],
      ];
      kinds.forEach((tone, k) => {
        if (k === 2) return;
        sack(d, rng, 0, 0, at[k]!, 0.25, 0.5, tone);
      });
      // Between them, a crock with the last sheaves of the harvest
      d.use('ceramic', shade(TEAL, 0.9), 0.05, 0.3);
      lathe(
        d,
        0.02,
        at[2]!,
        [
          [0.17, 0],
          [0.2, 0.04],
          [0.22, 0.28],
          [0.18, 0.42],
          [0.195, 0.46],
          [0.17, 0.46],
          [0.15, 0.36],
        ],
        18,
        { plain: true },
      );
      sheaf(d, rng, 0.02, 0.2, at[2]!, 0.95, 44, 0.27);
      wood(d, 0.3);
      for (const [k, b] of [at[0]!, at[3]!].entries()) {
        plank(d, [0.02, 0.5, b], [0.14, 0.62, b + 0.1 - k * 0.2], 0.05, 0.02);
      }
    },
  };
}
