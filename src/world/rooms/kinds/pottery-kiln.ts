import type { Random } from '../../random.ts';
import { fine, iron, plank, rod, slab } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { disc, face, lathe, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { BISQUE, CREAM, glazeAt, round, vessel, type Shape, spot } from './pottery-things.ts';

/** The kiln of the potters, with what has just been fired in it. */

const KILN = 1.03;
/** Columns of bricks around the kiln, and how many of them the door takes. */
const COLUMNS = 32;
const OPEN = 4;
const SILL = 0.34;
const LINTEL = 1.42;
/** How far the door stands open. */
const AJAR = 1.15;

/** Half the angle that the door covers. */
const WING = (OPEN / 2 / COLUMNS) * TAU;
/** The door is a little higher in its middle. */
const archTop = (k: number): number => LINTEL + 0.12 * Math.sin((k / OPEN) * Math.PI);

/** Round kiln of brick. Its door looks along x and stands ajar. */
export function kiln(room: Room, x: number, z: number, turn: number, tint: Vec3): Piece {
  const r = KILN;
  // The leaf turns around the edge at +z.
  const hinge = spot(WING, r, 0);
  const swing = ([px, y, pz]: Vec3): Vec3 => {
    const [a, b] = [px - hinge[0], pz - hinge[2]];
    const [c, s] = [Math.cos(AJAR), Math.sin(AJAR)];
    return [hinge[0] + a * c - b * s, y, hinge[2] + a * s + b * c];
  };
  const tip = swing(spot(-WING, r, 0));
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      ...round(KILN + 0.03, 2.1, { parts: 5 }),
      {
        x: (hinge[0] + tip[0]) / 2,
        z: (hinge[2] + tip[2]) / 2,
        turn: Math.atan2(tip[2] - hinge[2], tip[0] - hinge[0]),
        hx: Math.hypot(tip[0] - hinge[0], tip[2] - hinge[2]) / 2,
        hz: 0.09,
        top: 1.6,
      },
    ],
    glow: { x: 0.35, y: 1.15, power: 1.5 },
    draw(d, rng) {
      const deep = 0.17;
      const step = TAU / COLUMNS;
      d.use('brick', [1.06, 0.98, 0.9], 0.2, 0.4);
      const wall = (
        from: number,
        count: number,
        y0: (k: number) => number,
        y1: (k: number) => number,
      ): void =>
        d.grid(count, 1, false, (i, j, p) => {
          const a = from - i * step;
          const y = j ? y1(i) : y0(i);
          p.set([...spot(a, r, y), -a * r, y]);
        });
      wall(
        -WING,
        COLUMNS - OPEN,
        () => 0,
        () => 1.66,
      );
      wall(
        WING,
        OPEN,
        () => 0,
        () => SILL,
      );
      wall(WING, OPEN, archTop, () => 1.66);
      // Its roof is smooth, and warm to the hand. The seam of the plaster is at the back.
      d.use('plaster', [1, 0.8, 0.58], 0.2, 0.3);
      const behind = d.at(0, 0, 0, Math.PI);
      behind.use('plaster', [1, 0.8, 0.58], 0.2, 0.3);
      lathe(
        behind,
        0,
        0,
        [
          [r + 0.035, 1.64],
          [r + 0.035, 1.72],
          [r - 0.02, 1.76],
          [r * 0.86, 1.92],
          [r * 0.55, 2.06],
          [0.16, 2.12],
        ],
        30,
        { plain: true },
      );
      lathe(
        behind,
        0,
        0,
        [
          [r + 0.03, 0],
          [r + 0.03, 0.13],
          [r, 0.15],
        ],
        30,
        { plain: true },
      );
      d.use('copper', [1, 0.92, 0.86], 0.05, 0.3);
      lathe(
        d,
        0,
        0,
        [
          [0.2, 2.08],
          [0.13, 2.26],
          [0.12, 2.3],
          [0.12, room.height],
        ],
        16,
        { plain: true },
      );
      brass(d);
      lathe(
        d,
        0,
        0,
        [
          [0.119, 2.28],
          [0.14, 2.285],
          [0.14, 2.32],
          [0.119, 2.325],
        ],
        16,
        { sharp: true },
      );
      // Hoops hold the bricks when they grow in the heat.
      iron(d);
      for (const [y, tall] of [
        [0.22, 0.05],
        [1.55, 0.05],
      ] as const)
        d.grid(COLUMNS, 1, true, (i, j, p) =>
          p.set([...spot(-i * step, r + 0.014, y + j * tall), i * 0.2, j * tall]),
        );
      for (let k = 0; k < 7; k++) {
        const a = WING + 0.42 + (k / 6) * (TAU - WING * 2 - 0.84);
        const o = d.at(0, 0, 0, a);
        slab(o, r + 0.016, 0.14, 0, 0.01, 1.64, 0.028, 0, { bevel: 0 });
      }

      // Around the door: frame, reveal and what is inside
      const rim: Vec3[] = [spot(WING, r + 0.012, SILL)];
      for (let k = 0; k <= OPEN; k++) rim.push(spot(WING - k * step, r + 0.012, archTop(k)));
      rim.push(spot(-WING, r + 0.012, SILL), spot(0, r + 0.012, SILL), rim[0]!);
      iron(d);
      d.tube(rim, 0.026, 6);
      d.use('brick', [1.05, 0.8, 0.62], 0.3, 0.4, 0.8);
      const inner = (a: number, y: number): Vec3 => spot(a, r - deep, y);
      const outer = (a: number, y: number): Vec3 => spot(a, r, y);
      d.quad(inner(WING, SILL), outer(WING, SILL), outer(WING, LINTEL), inner(WING, LINTEL));
      d.quad(outer(-WING, SILL), inner(-WING, SILL), inner(-WING, LINTEL), outer(-WING, LINTEL));
      for (let k = 0; k < OPEN; k++) {
        const [a0, a1] = [WING - k * step, WING - (k + 1) * step];
        d.quad(outer(a0, SILL), outer(a1, SILL), inner(a1, SILL), inner(a0, SILL));
        d.quad(
          inner(a0, archTop(k)),
          inner(a1, archTop(k + 1)),
          outer(a1, archTop(k + 1)),
          outer(a0, archTop(k)),
        );
      }
      d.use('brick', [1.15, 0.78, 0.55], 0.3, 0.6, 0.9);
      d.grid(16, 1, false, (i, j, p) => {
        const a = WING + (i / 16) * (TAU - WING * 2);
        const y = SILL + j * 1.2;
        p.set([...spot(a, r - deep, y), a * r, y]);
      });
      disc(d, 0, SILL, 0, r - deep, 20);
      face(
        d,
        Array.from({ length: 16 }, (_, k) => spot((k / 16) * TAU, r - deep, 1.54)),
        0,
        -1,
        0,
      );
      fine(d, () => load(d, rng));

      // The leaf: iron outside, bricks inside
      const leaf = (radius: number, inside: boolean): void =>
        d.grid(OPEN, 1, false, (i, j, p) => {
          const k = inside ? OPEN - i : i;
          const a = WING - k * step;
          const y = j ? archTop(k) - 0.012 : SILL + 0.012;
          p.set([...swing(spot(a, radius, y)), k * step * r, y]);
        });
      d.use('iron', [0.8, 0.86, 0.86], 0.35, 0.4);
      leaf(r + 0.02, false);
      d.use('brick', [1.12, 0.92, 0.76], 0.3, 0.4);
      leaf(r - deep + 0.02, true);
      const shell = (a: number, y: number, o: number): Vec3 =>
        swing(spot(a, o ? r + 0.02 : r - deep + 0.02, y));
      const [y0, y1] = [SILL + 0.012, LINTEL - 0.012];
      d.quad(shell(-WING, y0, 1), shell(-WING, y0, 0), shell(-WING, y1, 0), shell(-WING, y1, 1));
      d.quad(shell(WING, y0, 0), shell(WING, y0, 1), shell(WING, y1, 1), shell(WING, y1, 0));
      for (let k = 0; k < OPEN; k++) {
        const [a0, a1] = [WING - k * step, WING - (k + 1) * step];
        const [h0, h1] = [archTop(k) - 0.012, archTop(k + 1) - 0.012];
        d.quad(shell(a0, h0, 1), shell(a1, h1, 1), shell(a1, h1, 0), shell(a0, h0, 0));
        d.quad(shell(a0, y0, 0), shell(a1, y0, 0), shell(a1, y0, 1), shell(a0, y0, 1));
      }
      latch(d, swing, r, tint);
      // Hinges on the body
      iron(d);
      for (const y of [0.62, 1.2])
        rod(d, spot(WING, r + 0.03, y - 0.06), spot(WING, r + 0.03, y + 0.06), 0.024, 8);
      // A round dial that shows the heat
      const o = d.at(0, 0, 0, -WING - 0.3);
      brass(o);
      const dial = (q: number, out: number): Vec3[] =>
        Array.from({ length: 16 }, (_, k) => {
          const a = (k / 16) * TAU;
          return [r + out, 1.32 + Math.sin(a) * q, -Math.cos(a) * q];
        });
      face(o, dial(0.085, 0.035), 1, 0, 0);
      o.use('ceramic', CREAM, 0.02, 0.3);
      face(o, dial(0.07, 0.037), 1, 0, 0);
      o.use('ceramic', [0.8, 0.12, 0.06], 0.02, 0.3);
      plank(o, [r + 0.04, 1.32, 0], [r + 0.04, 1.365, -0.03], 0.008, 0.003, [1, 0, 0], {
        bevel: 0,
      });
    },
  };
}

/** Handwheel on the door of the kiln. */
function latch(d: Draft, swing: (p: Vec3) => Vec3, r: number, tint: Vec3): void {
  const at = (out: number, up: number, side: number): Vec3 =>
    swing([r + out, 0.92 + up, side - 0.1]);
  d.use('ceramic', tint, 0.05, 0.3);
  d.tube(
    Array.from({ length: 17 }, (_, k) => {
      const a = ((k % 16) / 16) * TAU;
      return at(0.1, Math.sin(a) * 0.12, Math.cos(a) * 0.12);
    }),
    0.013,
    6,
  );
  brass(d);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const [c, s] = [Math.cos(a) * 0.12, Math.sin(a) * 0.12];
    rod(d, at(0.1, -s, -c), at(0.1, s, c), 0.008, 5);
  }
  rod(d, at(0.01, 0, 0), at(0.12, 0, 0), 0.02, 8);
}

/** Shelves in the kiln with what has just been fired. */
function load(d: Draft, rng: Random): void {
  const shapes: readonly Shape[] = ['bowl', 'cup', 'vase', 'jug', 'moon'];
  for (const [k, y] of [SILL, 0.76, 1.16].entries()) {
    if (k > 0) {
      d.use('plaster', [0.86, 0.78, 0.66], 0.1, 0.3);
      lathe(
        d,
        0,
        0,
        [
          [0.72, y - 0.025],
          [0.72, y],
        ],
        20,
        { plain: true },
      );
      disc(d, 0, y, 0, 0.72, 20);
      for (let q = 0; q < 4; q++) {
        const a = (q / 4) * TAU + 0.8;
        rod(d, spot(a, 0.6, y - 0.42), spot(a, 0.6, y - 0.02), 0.022, 6);
      }
    }
    for (let q = 0; q < 9; q++) {
      const a = -1.1 + (q % 5) * 0.55 + (q > 4 ? 0.27 : 0);
      const at = spot(a, q > 4 ? 0.32 : 0.58, y);
      const shape = shapes[(k * 2 + q) % shapes.length]!;
      const glaze = glazeAt(rng.next(), rng.range(0.45, 0.8));
      vessel(d, shape, at, rng.range(0.85, 1), { clay: BISQUE, glaze }, { angle: q });
    }
  }
}
