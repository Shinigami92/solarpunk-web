import { iron, orb, rod, slab, strokes } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { TAU, curve, face, hoop } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { kettle } from './home-food.ts';
import { FLAT, copper, enamel, matt, turned } from './kitchen-things.ts';
import { HUES, archLine, heat, mouth, pipe, toneOf, vessel } from './glass-things.ts';

/** The long wall of fire at the market, and the swans that live on it. */

/** Half its length, its depth and the height of its body. */
const [LONG, DEEP, BODY] = [2.9, 1.08, 1.56];

/**
 * The long wall of furnaces with one hood. From −z to +z: the large mouth, the flame that never goes
 * out, a round one to warm things up, and the oven in which glass cools down.
 */
export function furnaceWall(room: Room, x: number, z: number, turn: number): Piece {
  const top = room.height;
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: 0.62, z: 0, hx: 0.62, hz: LONG, top: 1.7 },
      { x: 0.4, z: 0, hx: 0.4, hz: LONG, top, bottom: 1.7 },
    ],
    glow: { x: 1.8, y: 1.25, z: -1.75, power: 2.6 },
    steam: { x: 1.0, z: 0.95, y: 1.95, over: 0.03, wide: 0.1, tall: 0.5 },
    draw(d, rng) {
      d.use('brick', [0.92, 0.74, 0.64], 0.3, 0.4);
      d.quad([DEEP, 0, LONG], [DEEP, 0, -LONG], [DEEP, BODY, -LONG], [DEEP, BODY, LONG]);
      for (const s of [-1, 1]) {
        const z0 = s * LONG;
        d.quad(
          [s > 0 ? 0 : DEEP, 0, z0],
          [s > 0 ? DEEP : 0, 0, z0],
          [s > 0 ? DEEP : 0, BODY, z0],
          [s > 0 ? 0 : DEEP, BODY, z0],
        );
      }
      // Hood: it leans back up to the ceiling.
      const lean = [0.5, top] as const;
      d.use('plaster', [0.86, 0.66, 0.46], 0.2, 0.3);
      d.quad(
        [DEEP + 0.04, 1.7, LONG],
        [DEEP + 0.04, 1.7, -LONG],
        [lean[0], top, -LONG + 0.3],
        [lean[0], top, LONG - 0.3],
      );
      for (const s of [-1, 1])
        face(
          d,
          [
            [0, 1.7, s * LONG],
            [DEEP + 0.04, 1.7, s * LONG],
            [lean[0], top, s * (LONG - 0.3)],
            [0, top, s * (LONG - 0.3)],
          ],
          0,
          0.2,
          s,
        );
      d.use('beam', [0.5, 0.36, 0.27], 0.2, 0.3);
      slab(d, DEEP / 2 + 0.07, BODY, 0, DEEP / 2 + 0.09, 1.7, LONG + 0.06, 0, { bevel: 0.015 });
      // Sill of worn stone
      d.use('limestone', [0.72, 0.66, 0.6], 0.2, 0.5);
      slab(d, DEEP + 0.07, 0.72, 0, 0.1, 0.79, LONG + 0.02, 0, { bevel: 0.012 });
      iron(d);
      for (const b of [-LONG + 0.06, -0.72, 0.42, 1.28, LONG - 0.06]) {
        slab(d, DEEP + 0.012, 0.02, b, 0.014, BODY, 0.045, 0, FLAT);
        for (const y of [0.3, 1.45]) orb(d, DEEP + 0.028, y, b, 0.022, { sides: 6, rows: 3 });
      }
      slab(d, DEEP + 0.01, 0.4, 0, 0.012, 0.45, LONG, 0, FLAT);

      mouth(d.at(DEEP + 0.13, 0, -1.75, 0), 0.8, 0.37, 0.62, 0.36, { rim: 0.1 });
      // The small flame that never goes out
      mouth(d.at(DEEP + 0.06, 0, -0.15, 0), 0.94, 0.09, 0.24, 0.12, { rim: 0.055, power: 0.5 });
      d.use('emissive', [1, 1.1, 0.7], 0, 1);
      orb(d, DEEP + 0.05, 1.03, -0.15, 0.028, {
        tall: 2.4,
        sides: 7,
        rows: 5,
        shape: (t) => 1.2 - 0.8 * t,
      });
      mouth(d.at(DEEP + 0.1, 0, 0.85, 0), 0.92, 0.22, 0.44, 0.26, { power: 0.9 });
      ovenDoor(d.at(DEEP, 0, 2.08, 0));

      // Pipes of copper run up the hood
      copper(d, 0.9);
      for (const b of [1.42, 1.52])
        d.tube(
          curve(
            [
              [DEEP + 0.05, 0.82, b],
              [DEEP + 0.05, 1.5, b],
              [DEEP + 0.2, 1.72, b],
              [DEEP - 0.08, 2.2, b],
              [0.62, top - 0.02, b],
            ],
            10,
          ),
          0.021,
          7,
        );
      brass(d);
      for (const b of [1.42, 1.52])
        d.tube(hoop(DEEP + 0.09, 1.12, b, 0.05, 10, [0, 1, 0], [0, 0, 1]), 0.009, 5);
      // Pipes lie ready on the sill, two of them in the heat.
      pipe(d, [2.44, 0.94, -1.5], [1.02, 1.0, -1.68]);
      d.use('emissive', [1, 0.95, 0.6], 0, 1);
      orb(d, 1.02, 1.0, -1.7, 0.09, { tall: 0.9, sides: 10, rows: 6 });
      iron(d);
      rod(d, [1.9, 0, -1.57], [1.9, 0.94, -1.57], 0.02, 6);
      for (const s of [-1, 1]) rod(d, [1.9, 0.9, -1.57], [1.9, 1.02, -1.57 + s * 0.08], 0.013, 5);
      slab(d, 1.9, 0, -1.57, 0.15, 0.025, 0.15, 0, FLAT);
      // On the hood: swans that were not good enough for the table, and water for tea
      kettle(d, DEEP - 0.02, 1.7, 0.95, 0.4, [0.78, 0.5, 0.14]);
      for (let k = 0; k < 7; k++)
        swan(
          d.at(DEEP - 0.03, 1.7, -2.6 + k * 0.42, 0.5 + rng.range(-0.5, 0.5)),
          rng.range(0.75, 1),
          rng.range(0, 0.4),
          HUES[(k * 3 + 5) % 10]!,
        );
      for (const [k, what] of (['jar', 'bottle', 'vase', 'flask', 'carafe'] as const).entries())
        vessel(
          d,
          what,
          DEEP - 0.02,
          1.7,
          1.75 + k * 0.23,
          0.24 + (k % 2) * 0.06,
          HUES[(k * 4 + 2) % 10]!,
          { sides: 9 },
        );
    },
  };
}

/** Oven with a door of iron, in which glass cools down for a night. */
function ovenDoor(d: Draft): void {
  iron(d);
  slab(d, 0.02, 0.84, 0, 0.03, 1.5, 0.52, 0, { bevel: 0.008 });
  d.use('iron', [1.1, 1.05, 1], 0.2, 0.4);
  slab(d, 0.05, 0.88, 0, 0.02, 1.46, 0.46, 0, { bevel: 0.01 });
  heat(d.at(0.0712, 0, 0.06, 0), 0, 1.02, archLine(0.2, 0.3), 0.4);
  brass(d);
  rod(d, [0.1, 1.0, -0.34], [0.1, 1.34, -0.34], 0.013, 7);
  for (const y of [1.0, 1.34]) rod(d, [0.06, y, -0.34], [0.1, y, -0.34], 0.01, 5);
  for (const y of [0.98, 1.36]) rod(d, [0.075, y - 0.05, 0.46], [0.075, y + 0.05, 0.46], 0.018, 7);
}

/**
 * Swan of glass, about 0.3 long, that looks along x. `neck` is 1 for a real swan. With less of it,
 * it looks like a duck.
 */
export function swan(d: Draft, size: number, neck: number, tint: Vec3): void {
  const s = size;
  enamel(d, tint);
  const [sides, rows] = [10, 8];
  d.grid(
    sides,
    rows,
    true,
    (i, j, p) => {
      const a = ((i % sides) / sides) * TAU;
      const t = j / rows;
      const b = Math.sin(t * Math.PI) ** 0.75;
      const x = -0.13 + 0.25 * t;
      p.set([
        x * s,
        (0.055 + Math.sin(a) * 0.055 * b + 0.09 * Math.max(0, 0.32 - t) ** 1.3) * s,
        Math.cos(a) * -0.068 * b * s,
        0.5 + i * 0.01,
        1.5 + j * 0.01,
      ]);
    },
    (i, j) => toneOf(tint, 0.75 + 0.5 * Math.sin((i / sides) * TAU) + (j < 2 ? 0.7 : 0)),
  );
  const high = 0.12 + 0.17 * neck;
  const line = curve(
    [
      [0.085 * s, 0.07 * s, 0],
      [(0.125 + 0.02 * neck) * s, high * 0.62 * s, 0],
      [(0.1 - 0.035 * neck) * s, high * 0.95 * s, 0],
      [(0.125 - 0.01 * neck) * s, (high + 0.03) * s, 0],
    ],
    8,
  );
  enamel(d, toneOf(tint, 1.35));
  d.tube(line, (t) => (0.034 - 0.018 * neck * t - 0.006 * t) * s, 7);
  const head: Vec3 = [(0.135 - 0.005 * neck) * s, (high + 0.032) * s, 0];
  orb(d, ...head, (0.034 - 0.009 * neck) * s, { sides: 8, rows: 6 });
  enamel(d, [0.94, 0.5, 0.1]);
  d.tube(
    [
      [head[0] + 0.018 * s, head[1], 0],
      [head[0] + (0.062 - 0.012 * neck) * s, head[1] - 0.012 * s, 0],
      [head[0] + (0.066 - 0.012 * neck) * s, head[1] - 0.012 * s, 0],
    ],
    (t) => (t > 0.9 ? 0 : 0.017 - 0.006 * neck) * s,
    6,
    0.6,
  );
  matt(d, [0.04, 0.04, 0.05]);
  for (const e of [-1, 1])
    orb(d, head[0] + 0.012 * s, head[1] + 0.01 * s, e * (0.027 - 0.008 * neck) * s, 0.0058 * s, {
      sides: 5,
      rows: 3,
    });
  enamel(d, [1.12, 1.18, 1.18]);
  orb(d, -0.02 * s, 0.098 * s, 0.03 * s, 0.014 * s, { tall: 0.5, sides: 6, rows: 3 });
}

/** One swan from the woman who taught him, and all of his around it, who admire it. */
export function swanTable(d: Draft): void {
  matt(d, [0.36, 0.08, 0.1]);
  turned(
    d,
    [0, 0, 0],
    [
      [0.16, 0],
      [0.16, 0.09],
      [0.15, 0.1],
      [0, 0.101],
    ],
    18,
  );
  swan(d.at(0, 0.1, 0, 0.5), 1.25, 1, [0.86, 0.92, 0.94]);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    swan(
      d.at(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36, a + Math.PI + (k % 3) * 0.2 - 0.2),
      0.62 + (k % 3) * 0.12,
      0.05 + (k % 4) * 0.12,
      HUES[(k * 7 + 2) % 10]!,
    );
  }
}

/** Where a guest stands or sits perfectly: a round plate of brass in the floor, worn by many feet. */
export const perfectPlace = (x: number, z: number): Piece => ({
  x,
  z,
  draw(d) {
    d.use('brass', [0.9, 0.7, 0.45], 0.2, 0.3);
    const n = 24;
    face(
      d,
      Array.from({ length: n }, (_, k): Vec3 => [
        Math.cos((k / n) * TAU) * 0.3,
        0.005,
        Math.sin((k / n) * TAU) * 0.3,
      ]),
      0,
      1,
      0,
    );
    matt(d, [0.22, 0.12, 0.08]);
    strokes(
      d,
      { o: [0, 0.006, 0], right: [0, 0, 1], up: [1, 0, 0] },
      [
        Array.from({ length: 25 }, (_, k): Vec2 => [
          Math.cos((k / 24) * TAU) * 0.26,
          Math.sin((k / 24) * TAU) * 0.26,
        ]),
        ...[-1, 1].map((s) =>
          Array.from({ length: 13 }, (_, k): Vec2 => {
            const a = (k / 12) * TAU;
            return [s * 0.075 + Math.cos(a) * 0.04, Math.sin(a) * 0.115];
          }),
        ),
      ],
      0.006,
    );
  },
});
