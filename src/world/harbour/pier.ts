import type { Vec3 } from '../surface.ts';
import type { Draft, Tint } from '../towers/draft.ts';
import { lerp } from '../random.ts';
import { ball, bar, curve, drawLeaf, lathe, line, sweep, type Leaf } from '../street/shapes.ts';
import { bench, pot } from './island.ts';
import { chance } from './gardens.ts';
import { boardwalkAt, DECK, LINE, PIER, PIER_LAMPS } from './layout.ts';
import { rod } from './rod.ts';

/** The pier at the southern beach and the causeway of the sea line, in the frame of the world. */

const WHITE: Tint = [0.95, 0.93, 0.88];
const PEARL: Tint = [0.85, 0.9, 0.92];
const OAK: Tint = [0.86, 0.74, 0.6];
const WARM: Tint = [1, 0.72, 0.36];
const SEA: Tint = [0.42, 0.95, 0.9];

/** Metres between two pillars of the causeway, and between two of its gates. */
export const SPAN = 24;
export const GATE = SPAN * 6;
/** Half of the width of the causeway: two tracks and a narrow path for repairs on both sides. */
const HALF = 4.05;
/** Edge of the platform at the tram. */
export const PIER_EDGE = LINE.x - 2.15 - 1.32;

const plank = (k: number, light = 1): Tint => [
  OAK[0] * (0.86 + chance(k) * 0.22) * light,
  OAK[1] * (0.86 + chance(k) * 0.22) * light,
  OAK[2] * (0.86 + chance(k, 1) * 0.2) * light,
];

/** One row of boards across a walkway. */
function boards(
  d: Draft,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  high: (z: number) => number,
): void {
  const count = Math.max(1, Math.round((z1 - z0) / d.by(0.28, 0.8, 4, 12)));
  for (let i = 0; i < count; i++) {
    const a = lerp(z0, z1, i / count);
    const b = lerp(z0, z1, (i + 1) / count);
    d.use('timber', plank(i), 0.22, chance(i, 2));
    const over = d.lod < 1 ? (chance(i, 3) - 0.5) * 0.05 : 0;
    // Each strip is two boards of the texture wide, and the grain runs across the way.
    d.quad(
      [x0 + over, high(a), a],
      [x0 + over, high(b), b],
      [x1 + over, high(b), b],
      [x1 + over, high(a), a],
      0,
      chance(i, 4) * 2,
    );
  }
}

/** A post that stands in the sand or in the sea. */
function post(d: Draft, x: number, z: number, top: number, r = 0.16): void {
  d.use('timber', [0.6, 0.5, 0.4], 0.7, chance(x * 3, z));
  lathe(
    d,
    x,
    z,
    [
      [r * 1.1, -7],
      [r, 0.1],
      [r * 0.96, top - 0.04],
      [r * 0.6, top],
      [0, top],
    ],
    d.by(12, 7, 5, 4),
    { plain: true },
  );
}

/** Rail with ropes, made of slim white posts. */
function rail(d: Draft, points: readonly Vec3[]): void {
  d.use('ceramic', WHITE, 0.2, 0.4);
  for (const [x, y, z] of points)
    d.tube(
      [
        [x, y - 0.1, z],
        [x, y + 1.02, z],
      ],
      0.032,
      d.by(7, 5, 3, 3),
    );
  const at = (up: number): Vec3[] => points.map(([x, y, z]): Vec3 => [x, y + up, z]);
  d.use('timber', OAK, 0.35, 0.4);
  d.tube(at(1.05), 0.05, d.by(8, 5, 4, 3), 0.75);
  if (d.lod > 1) return;
  d.use('lightline', WARM, 0, 0.6);
  d.tube(at(0.985), 0.014, 4);
  d.use('brass', [1, 0.93, 0.78], 0.25, 0.4);
  for (const up of [0.35, 0.67]) d.tube(at(up), 0.011, 4);
}

/** A petal of solar glass on one bent stem, as they stand at both ends of the line. */
export function petal(d: Draft, x: number, y: number, z: number, way: 1 | -1, k: number): void {
  const lift = k % 2 ? 0.45 : 0;
  d.use('ceramic', WHITE, 0.12, 0.4);
  rod(
    d,
    curve(
      [
        [x, y - 0.2, z],
        [x - way * 0.6, y + 3, z],
        [x + way * 0.5, y + 5.2 + lift, z],
        [x + way * 3.4, y + 6.1 + lift, z],
      ],
      d.by(18, 10, 5, 3),
    ),
    (t) => lerp(0.3, 0.1, t),
    d.by(12, 8, 5, 4),
  );
  const leaf: Leaf = {
    x: x - way * 2.6,
    y: y + 5.5 + lift,
    z,
    angle: way > 0 ? 0 : Math.PI,
    length: 11.2,
    width: 7.8,
    rise: 0.95,
    tip: 0.4,
    cup: 0.1,
  };
  drawLeaf(
    d,
    leaf,
    d.by(14, 8, 4, 2),
    d.by(20, 11, 6, 3),
    0.09,
    () => d.use('solar', [0.85, 0.95, 1], 0.05, 0.2 + k * 0.1),
    () => d.use('ceramic', [1.24, 1.19, 1.1], 0.05, 0.5),
  );
  if (d.lod > 1) return;
  d.use('lightline', WARM, 0, 0.3);
  d.tube(
    Array.from({ length: 11 }, (_, i): Vec3 => {
      const t = 0.1 + (i / 10) * 0.8;
      const up = t * (4 * leaf.rise - leaf.tip) + t * t * (2 * leaf.tip - 4 * leaf.rise);
      return [leaf.x + way * t * leaf.length, leaf.y + up - 0.13, z];
    }),
    0.03,
    5,
  );
}

/** Boardwalk, platform and gate at the beach. */
export function buildPier(d: Draft): void {
  const { x, z, half, start, back, end } = PIER;
  const front = z - 21;
  boards(d, x - half, x + half, start, front, (at) => boardwalkAt(at));
  boards(d, back, PIER_EDGE - 0.32, front, end, () => DECK);
  // Beams below the boards
  d.use('timber', [0.66, 0.55, 0.44], 0.6, 0.4);
  for (const side of [-1, 1]) {
    const o = x + side * (half - 0.088);
    const steps = d.by(28, 14, 6, 3);
    for (let i = 0; i < steps; i++) {
      const [a, b] = [lerp(start, front, i / steps), lerp(start, front, (i + 1) / steps)];
      const [ya, yb] = [boardwalkAt(a) - 0.003, boardwalkAt(b) - 0.003];
      const low = 0.29;
      for (const s of [-1, 1]) {
        const e = o + s * 0.09;
        const [p, q, r, t]: Vec3[] = [
          [e, ya - low, a],
          [e, yb - low, b],
          [e, yb, b],
          [e, ya, a],
        ] as Vec3[];
        if (s > 0) d.quad(q!, p!, t!, r!);
        else d.quad(p!, q!, r!, t!);
      }
    }
  }
  sweep(d, line(back + 0.06, front, back + 0.06, end), 1, bar(-0.1, 0.1, DECK - 0.4, DECK - 0.02));
  sweep(
    d,
    line(back, end - 0.06, PIER_EDGE, end - 0.06),
    1,
    bar(-0.1, 0.1, DECK - 0.4, DECK - 0.02),
  );
  sweep(
    d,
    line(back, front + 0.06, PIER_EDGE, front + 0.06),
    1,
    bar(-0.1, 0.1, DECK - 0.4, DECK - 0.02),
  );
  d.use('ceramic', WHITE, 0.2, 0.3);
  sweep(
    d,
    line(PIER_EDGE - 0.16, end, PIER_EDGE - 0.16, front),
    1,
    bar(-0.18, 0.18, DECK - 0.42, DECK + 0.012),
  );
  d.use('lightline', WARM, 0, 0.5);
  sweep(
    d,
    line(PIER_EDGE - 0.3, end, PIER_EDGE - 0.3, front),
    1,
    bar(-0.03, 0.03, DECK - 0.1, DECK + 0.016),
  );
  for (let i = 0; i < 9; i++) {
    const at = lerp(start + 6, front - 1, i / 8);
    for (const side of [-1, 1]) post(d, x + side * (half - 0.12), at, boardwalkAt(at) - 0.1);
  }
  for (let i = 0; i < 8; i++)
    for (const px of [back + 0.5, (back + PIER_EDGE) / 2, PIER_EDGE - 0.6])
      post(d, px, lerp(front + 1, end - 1, i / 7), DECK - 0.15, 0.22);

  const path = (px: number, a: number, b: number, count: number): Vec3[] =>
    Array.from({ length: count + 1 }, (_, i): Vec3 => {
      const at = lerp(a, b, i / count);
      return [px, at < front ? boardwalkAt(at) : DECK, at];
    });
  rail(d, path(x - half + 0.1, start + 9, front, 14));
  rail(d, path(x + half - 0.1, start + 9, front, 14));
  rail(
    d,
    Array.from({ length: 4 }, (_, i): Vec3 => [
      lerp(x - half, back + 0.12, i / 3),
      DECK,
      front + 0.12,
    ]),
  );
  rail(d, path(back + 0.12, front + 0.12, end - 0.12, 20));
  rail(
    d,
    Array.from({ length: 6 }, (_, i): Vec3 => [
      lerp(back + 0.12, PIER_EDGE - 0.5, i / 5),
      DECK,
      end - 0.12,
    ]),
  );

  for (let k = 0; k < 4; k++) petal(d, back + 2.1, DECK, z - 14.4 + k * 9.6, 1, k);
  for (const bz of [z - 9.6, z, z + 9.6]) bench(d, back + 2, DECK, bz, -Math.PI / 2);
  for (const [px, pz] of PIER_POTS) pot(d, px, DECK, pz, 0.72, 0.7);

  // The gate on the sand: two stems that lean together, with the name of the line between them.
  d.use('ceramic', WHITE, 0.12, 0.4);
  const sign = start + 3;
  for (const side of [-1, 1])
    rod(
      d,
      curve(
        [
          [x + side * 2.5, -0.6, sign],
          [x + side * 2.75, 2.6, sign],
          [x + side * 2.1, 4.6, sign],
          [x, 5.45, sign],
        ],
        d.by(20, 12, 6, 4),
      ),
      (t) => lerp(0.24, 0.11, t),
      d.by(12, 8, 5, 4),
    );
  d.use('ceramic', PEARL, 0.12, 0.4);
  d.block(x, 3.42, sign, 1.86, 4.3, 0.06, 0, true);
  d.use('brass', [1, 0.93, 0.78], 0.15, 0.4);
  for (const side of [-1, 1])
    d.tube(
      [
        [x + side * 1.3, 4.3, sign],
        [x + side * 1.3, 4.96, sign],
      ],
      0.025,
      5,
    );
  d.use('emissive', [1, 0.82, 0.55], 0.1, 0.85);
  ball(d, x, 5.12, sign, 0.2, d.by(16, 10, 6, 4));
  for (const lamp of PIER_LAMPS) lantern(d, lamp.x, lamp.y, lamp.z, lamp.way);
  // The tracks end in front of a round bed.
  d.use('limestone', [0.97, 0.92, 0.82], 0.5, 0.4);
  lathe(
    d,
    LINE.x,
    LINE.from - 2.6,
    [
      [4.1, -6],
      [4.1, DECK],
      [4, DECK + 0.1],
      [3.7, DECK + 0.1],
      [3.6, DECK - 0.1],
    ],
    d.by(40, 24, 12, 8),
  );
  d.use('planter', [0.85, 0.95, 0.7], 0.4, 0.5);
  lathe(
    d,
    LINE.x,
    LINE.from - 2.6,
    [
      [3.65, DECK - 0.02],
      [1.6, DECK + 0.22],
      [0, DECK + 0.3],
    ],
    d.by(32, 18, 9, 6),
    { plain: true },
  );
}

/** Pots on the platform. */
export const PIER_POTS: readonly (readonly [x: number, z: number])[] = [
  [PIER.back + 1.4, PIER.z - 19.4],
  [PIER.back + 1.4, PIER.z + 19.4],
  [PIER.back + 1.5, PIER.z - 4.8],
  [PIER.back + 1.5, PIER.z + 4.8],
];

function lantern(d: Draft, x: number, y: number, z: number, way: number): void {
  d.use('ceramic', WHITE, 0.15, 0.4);
  const tall = 3.3;
  rod(
    d,
    curve(
      [
        [x, y - 0.5, z],
        [x, y + tall * 0.75, z],
        [x + way * 0.16, y + tall * 0.97, z],
        [x + way * 0.6, y + tall, z],
      ],
      d.by(12, 7, 4, 3),
    ),
    0.042,
    d.by(7, 5, 3, 3),
  );
  lathe(
    d,
    x + way * 0.64,
    z,
    [
      [0.02, y + tall - 0.12],
      [0.28, y + tall - 0.14],
      [0.22, y + tall - 0.02],
      [0, y + tall + 0.05],
    ],
    d.by(14, 9, 6, 4),
    { plain: true },
  );
  d.use('emissive', [1, 0.82, 0.55], 0.1, 0.85);
  ball(d, x + way * 0.64, y + tall - 0.2, z, 0.14, d.by(22, 10, 5, 4));
}

/** A piece of the causeway between two places. It is low, so that the train seems to run on the sea. */
export function buildCauseway(d: Draft, from: number, to: number): void {
  const x = LINE.x;
  const top = LINE.y + 0.02;
  d.use('ceramic', WHITE, 0.3, 0.4);
  const steps = Math.max(1, Math.round((to - from) / SPAN));
  // A slim deck with a round belly
  sweep(
    d,
    line(x, to, x, from),
    steps,
    [
      [HALF - 0.3, top],
      [HALF, top + 0.1],
      [HALF + 0.06, top - 0.12],
      [HALF - 0.5, top - 0.5],
      [HALF - 2.4, top - 0.86],
      [-HALF + 2.4, top - 0.86],
      [-HALF + 0.5, top - 0.5],
      [-HALF - 0.06, top - 0.12],
      [-HALF, top + 0.1],
      [-HALF + 0.3, top],
    ],
    { caps: false },
  );
  d.use('paving', [0.86, 0.9, 0.88], 0.4, 0.3);
  d.quad(
    [x - HALF + 0.3, top, to],
    [x + HALF - 0.3, top, to],
    [x + HALF - 0.3, top, from],
    [x - HALF + 0.3, top, from],
  );
  d.use('lightline', SEA, 0, 0.3);
  for (const side of [-1, 1])
    rod(
      d,
      [
        [x + side * (HALF + 0.09), top - 0.02, from],
        [x + side * (HALF + 0.09), top - 0.02, to],
      ],
      0.035,
      4,
    );
  for (let z = Math.ceil(from / SPAN) * SPAN; z < to; z += SPAN) {
    pillar(d, z);
    if (z % GATE === 0) gate(d, z);
    else if (z % (SPAN * 2) === 0)
      for (const side of [-1, 1] as const) seaLamp(d, x + side * (HALF - 0.12), top, z, side);
  }
}

/** Two short legs, like those of a bird, that stand in a white ring at the water. */
function pillar(d: Draft, z: number): void {
  for (const side of [-1, 1]) {
    const px = LINE.x + side * 2.15;
    d.use('ceramic', PEARL, 0.45, 0.4);
    lathe(
      d,
      px,
      z,
      [
        [0.72, -9],
        [0.62, -0.4],
        [0.7, 0.28],
        [1.35, LINE.y - 0.7],
      ],
      d.by(16, 10, 6, 5),
      { plain: true },
    );
  }
}

/** A lamp that hangs over the water. */
function seaLamp(d: Draft, x: number, y: number, z: number, side: 1 | -1): void {
  d.use('ceramic', WHITE, 0.2, 0.4);
  rod(
    d,
    curve(
      [
        [x, y, z],
        [x + side * 0.1, y + 2.4, z],
        [x + side * 0.7, y + 3.5, z],
        [x + side * 1.5, y + 3.3, z],
      ],
      d.by(12, 7, 4, 3),
    ),
    0.055,
    d.by(6, 4, 3, 3),
  );
  d.use('emissive', [1, 0.8, 0.5], 0.1, 0.9);
  ball(d, x + side * 1.5, y + 3.08, z, 0.2, d.by(12, 8, 5, 4));
}

/** A slim ring around both tracks. They mark the way and make the speed visible. */
function gate(d: Draft, z: number): void {
  const count = d.by(56, 34, 18, 12);
  const hoopAt = (r: number): Vec3[] =>
    Array.from({ length: count + 1 }, (_, i): Vec3 => {
      const a = lerp(-0.62, Math.PI + 0.62, i / count);
      return [LINE.x + Math.cos(a) * r, LINE.y + 2.5 + Math.sin(a) * r * 0.93, z];
    });
  d.use('ceramic', WHITE, 0.15, 0.4);
  rod(d, hoopAt(5.3), (t) => 0.13 + 0.1 * Math.abs(t - 0.5) * 2, d.by(9, 6, 4, 3));
  d.use('lightline', WARM, 0, 0.4);
  rod(d, hoopAt(5.12), 0.035, 4);
}

/** Boxes that make the pier solid: middle, half size and lean around the x axis. */
export interface PierSolid {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  lean: number;
}

export function pierSolids(): PierSolid[] {
  const { x, z, half, start, back, end } = PIER;
  const front = z - 21;
  const solids: PierSolid[] = [];
  const thick = 0.25;
  const parts = 7;
  for (let i = 0; i < parts; i++) {
    const [a, b] = [lerp(start, front, i / parts), lerp(start, front, (i + 1) / parts)];
    const [ya, yb] = [boardwalkAt(a), boardwalkAt(b)];
    const length = Math.hypot(b - a, yb - ya);
    solids.push({
      x,
      y: (ya + yb) / 2 - thick,
      z: (a + b) / 2,
      hx: half,
      hy: thick,
      hz: length / 2 + 0.05,
      lean: -Math.atan2(yb - ya, b - a),
    });
  }
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    solids.push({
      x: (x0 + x1) / 2,
      y: (y0 + y1) / 2,
      z: (z0 + z1) / 2,
      hx: (x1 - x0) / 2,
      hy: (y1 - y0) / 2,
      hz: (z1 - z0) / 2,
      lean: 0,
    });
  };
  // Platform
  box(back, PIER_EDGE, DECK - 0.5, DECK, front, end);
  // The causeway is a floor too, so that nobody gets stuck between it and the platform.
  box(LINE.x - HALF, LINE.x + HALF, 0.2, LINE.y + 0.02, LINE.from - 2, LINE.from + 84);
  // Rails
  const high = DECK + 1.05;
  box(x - half, x - half + 0.12, 0.4, high, start + 9, front);
  box(x + half - 0.12, x + half, 0.4, high, start + 9, front - 0.1);
  box(back, x - half, DECK, high, front, front + 0.16);
  box(back, back + 0.16, DECK, high, front, end);
  box(back, PIER_EDGE - 0.4, DECK, high, end - 0.16, end);
  // Benches, pots and stems
  for (const bz of [z - 9.6, z, z + 9.6])
    box(back + 1.7, back + 2.4, DECK, DECK + 0.45, bz - 0.95, bz + 0.95);
  for (const [px, pz] of PIER_POTS) box(px - 0.6, px + 0.6, DECK, DECK + 0.7, pz - 0.6, pz + 0.6);
  for (let k = 0; k < 4; k++)
    box(back + 1.8, back + 2.3, DECK, DECK + 3.4, z - 14.65 + k * 9.6, z - 14.15 + k * 9.6);
  for (const side of [-1, 1])
    box(x + side * 2.62 - 0.2, x + side * 2.62 + 0.2, 0, 3.6, start + 2.8, start + 3.2);
  // Round bed at the end of the tracks
  box(LINE.x - 3.3, LINE.x + 3.3, 0, DECK + 0.1, LINE.from - 6.2, LINE.from + 0.6);
  return solids;
}
