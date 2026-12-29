import type { Vec3 } from '../surface.ts';
import type { Draft, Tint } from '../towers/draft.ts';
import { lerp, smoothstep } from '../random.ts';
import {
  arc,
  ball,
  bar,
  curve,
  disc,
  drawLeaf,
  hoop,
  lathe,
  line,
  sweep,
  TAU,
  type Leaf,
  type Profile,
} from '../street/shapes.ts';
import { BENCHES } from './folk.ts';
import { chance, POTS, QUAY_POTS } from './gardens.ts';
import { BERTH, CLIMBER, CRATES, DECK, ISLAND, lampsOf, MAST, PETALS } from './layout.ts';
import { rod } from './rod.ts';

const WHITE: Tint = [0.95, 0.93, 0.88];
const PEARL: Tint = [0.85, 0.9, 0.92];
const SAND: Tint = [0.97, 0.92, 0.82];
const OAK: Tint = [0.86, 0.74, 0.6];
const WARM: Tint = [1, 0.72, 0.36];
const SEA: Tint = [0.42, 0.95, 0.9];
const GRASS: Tint = [0.92, 1, 0.82];

/** Flat part of a ring. Its joints follow the circle, so slabs lie around the middle. */
export function annulus(
  d: Draft,
  r0: number,
  r1: number,
  y: number | ((a: number, r: number) => number),
  steps: number,
  { from = 0, to = TAU, rows = 1 }: { from?: number; to?: number; rows?: number } = {},
): void {
  const at = typeof y === 'number' ? () => y : y;
  d.grid(steps, rows, false, (i, j, p) => {
    const a = lerp(to, from, i / steps);
    const r = lerp(r0, r1, 1 - j / rows);
    p[0] = Math.cos(a) * r;
    p[1] = at(a, r);
    p[2] = Math.sin(a) * r;
    p[3] = a * (r0 + r1) * 0.5;
    p[4] = r;
  });
}

const { quay, garden, gardenHigh, canal, plaza, stage, stageHigh, way, bridge, canalWater } =
  ISLAND;

/** The four quarters between the ways, as angles at a distance from the middle. */
const quarters = (r: number, off: number): { from: number; to: number }[] => {
  const gap = Math.asin(Math.min(1, off / r));
  return [0, 1, 2, 3].map((q) => ({
    from: (q / 4) * TAU + gap,
    to: ((q + 1) / 4) * TAU - gap,
  }));
};

/** Steps that a part of a circle needs. */
const stepsOf = (d: Draft, r: number, turn = TAU): number =>
  Math.max(2, Math.ceil(((r * turn) / d.by(1.7, 3.4, 8, 14)) as number));

function hull(d: Draft): void {
  const sides = stepsOf(d, quay);
  d.use('ceramic', WHITE, 0.25, 0.2);
  lathe(
    d,
    0,
    0,
    [
      [70, -15],
      [88, -9],
      [95.4, -3.4],
      [97.3, -0.6],
      [97.5, 0.5],
    ],
    sides,
  );
  lathe(
    d,
    0,
    0,
    [
      [97.5, 0.75],
      [97.1, 1.35],
      [96.4, 1.78],
      [95.7, 1.86],
      [95.35, 1.8],
      [95.3, DECK],
    ],
    sides,
  );
  d.use('lightline', SEA, 0, 0.2);
  lathe(
    d,
    0,
    0,
    [
      [97.5, 0.5],
      [97.54, 0.62],
      [97.5, 0.75],
    ],
    sides,
  );
  d.use('paving', SAND, 0.35, 0.4);
  annulus(d, garden + 0.3, 95.3, DECK, sides, { rows: 3 });
  // Bands of another stone and a thread of light divide the wide floor.
  d.use('mosaic', [0.72, 0.9, 0.92], 0.2, 0.6);
  annulus(d, 90.3, 91.1, DECK + 0.006, sides);
  annulus(d, 79.6, 80.1, DECK + 0.006, sides);
  d.use('lightline', SEA, 0, 0.5);
  annulus(d, 91.1, 91.135, DECK + 0.01, sides);
}

/** The straight platform at the train: timber, a bright edge, and petals of solar glass above it. */
function berth(d: Draft): void {
  const { x, half } = BERTH;
  const inner = -88;
  d.use('ceramic', WHITE, 0.2, 0.3);
  d.block((x + inner) / 2, -9, 0, (inner - x) / 2, DECK - 0.07, half, 0);
  d.use('timber', OAK, 0.35, 0.3);
  const planks = d.by(157, 44, 6, 1);
  for (let i = 0; i < planks; i++) {
    const z0 = lerp(-half, half, i / planks);
    const z1 = lerp(-half, half, (i + 1) / planks);
    d.use(
      'timber',
      [
        OAK[0] * (0.88 + chance(i) * 0.2),
        OAK[1] * (0.88 + chance(i) * 0.2),
        OAK[2] * (0.88 + chance(i, 1) * 0.2),
      ],
      0.35,
      chance(i, 2),
    );
    // Boards run across, and their grain with them.
    d.quad(
      [x + 0.42, DECK + 0.012, z0],
      [x + 0.42, DECK + 0.012, z1],
      [-93.4, DECK + 0.012, z1],
      [-93.4, DECK + 0.012, z0],
      0,
      chance(i, 3) * 2,
    );
  }
  d.use('ceramic', WHITE, 0.15, 0.3);
  sweep(d, line(x + 0.2, half, x + 0.2, -half), 1, bar(-0.24, 0.2, DECK - 0.5, DECK + 0.014));
  d.use('lightline', WARM, 0, 0.5);
  d.quad(
    [x + 0.34, DECK + 0.018, half],
    [x + 0.42, DECK + 0.018, half],
    [x + 0.42, DECK + 0.018, -half],
    [x + 0.34, DECK + 0.018, -half],
  );
  // Four tall petals, each on one bent stem. The way to the tether stays free between them.
  PETALS.forEach((z, i) => {
    const lift = i % 3 ? 0.55 : 0;
    const top: Vec3 = [x + 5.6, 6.9 + lift + DECK, z];
    d.use('ceramic', WHITE, 0.1, 0.4);
    rod(
      d,
      curve(
        [[-90.2, DECK - 0.2, z], [-90.9, DECK + 3.2, z], [-92.3, DECK + 5.7 + lift, z], top],
        d.by(18, 10, 5, 3),
      ),
      (t) => lerp(0.34, 0.12, t),
      d.by(12, 8, 5, 4),
    );
    const petal: Leaf = {
      x: -88.6,
      y: DECK + 5.9 + lift,
      z,
      angle: Math.PI,
      length: 13.4,
      width: 9.6,
      rise: 1.15,
      tip: 0.5,
      cup: 0.1,
    };
    drawLeaf(
      d,
      petal,
      d.by(16, 8, 4, 2),
      d.by(22, 12, 6, 3),
      0.09,
      () => d.use('solar', [0.85, 0.95, 1], 0.05, 0.2 + i * 0.1),
      () => d.use('ceramic', [1.24, 1.19, 1.1], 0.05, 0.5),
    );
    if (d.lod > 1) return;
    d.use('lightline', WARM, 0, 0.3);
    d.tube(
      Array.from({ length: 13 }, (_, k): Vec3 => {
        const t = 0.08 + (k / 12) * 0.84;
        const y =
          petal.y + t * (4 * petal.rise - petal.tip) + t * t * (2 * petal.tip - 4 * petal.rise);
        return [petal.x - t * petal.length, y - 0.14, z];
      }),
      0.035,
      5,
    );
  });
  // The name of the place hangs from a slim arch between the two middle stems.
  if (d.lod > 1) return;
  d.use('ceramic', WHITE, 0.1, 0.4);
  const arch = (t: number): Vec3 => [
    -90.95,
    DECK + 3.7 + Math.sin(t * Math.PI) * 0.75,
    lerp(-5.2, 5.2, t),
  ];
  d.tube(
    Array.from({ length: 17 }, (_, k) => arch(k / 16)),
    0.075,
    d.by(10, 6, 4, 4),
  );
  d.block(-90.93, DECK + 2.9, 0, 0.04, DECK + 3.74, 1.83, 0, true);
  d.use('brass', [1, 0.93, 0.78], 0.2, 0.4);
  for (const t of [0.37, 0.63]) {
    const [ax, ay, az] = arch(t);
    d.tube(
      [
        [ax, ay, az],
        [ax, DECK + 3.7, az],
      ],
      0.016,
      5,
    );
  }
}

/** The low wall between garden and quay, with ramps where the ways cross it. */
function gardens(d: Draft): void {
  // The edges of the lawns run along the ways, so each circle of a lawn is cut for itself.
  d.use('grass', GRASS, 0.15, 0.4);
  for (let q = 0; q < 4; q++) {
    const cut = (r: number): number => Math.asin((way - 0.13) / r);
    const columns = stepsOf(d, garden, TAU / 4);
    const rows = d.by(16, 8, 3, 2);
    d.grid(columns, rows, false, (i, j, p) => {
      const r = lerp(canal + 0.5, garden - 0.4, 1 - j / rows);
      const a = lerp(((q + 1) / 4) * TAU - cut(r), (q / 4) * TAU + cut(r), i / columns);
      p[0] = Math.cos(a) * r;
      // Flat beside the ways, where it lies below their edge.
      const off = Math.min(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) * r - way;
      p[1] = gardenHigh + mound(a, r) * smoothstep(0, 1.6, off);
      p[2] = Math.sin(a) * r;
      p[3] = a * garden;
      p[4] = r;
    });
  }
  for (const { from, to } of quarters(garden, way + 0.3)) {
    const steps = stepsOf(d, garden, to - from);
    const wall: Profile = [
      [0.35, DECK - 0.2],
      [0.3, gardenHigh + 0.34],
      [0.42, gardenHigh + 0.36],
      [0.42, gardenHigh + 0.5],
      [-0.42, gardenHigh + 0.5],
      [-0.42, gardenHigh - 0.4],
    ];
    d.use('limestone', SAND, 0.55, 0.4);
    sweep(d, arc(0, 0, garden, from, to), steps, wall);
    if (d.lod > 1) continue;
    d.use('lightline', WARM, 0, 0.7);
    sweep(
      d,
      arc(0, 0, garden, from + 0.01, to - 0.01),
      steps,
      bar(0.3, 0.44, gardenHigh + 0.29, gardenHigh + 0.35),
      { caps: false },
    );
  }
  for (let q = 0; q < 4; q++) {
    const a = (q / 4) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const at = (r: number, off: number, y: number): Vec3 => [c * r - s * off, y, s * r + c * off];
    const strip = (
      r0: number,
      r1: number,
      o0: number,
      o1: number,
      y0: number,
      y1: number,
      parts = 1,
    ): void => {
      for (let k = 0; k < parts; k++) {
        const [p, n] = [k / parts, (k + 1) / parts];
        d.quad(
          at(lerp(r1, r0, p), o1, lerp(y1, y0, p)),
          at(lerp(r1, r0, p), o0, lerp(y1, y0, p)),
          at(lerp(r1, r0, n), o0, lerp(y1, y0, n)),
          at(lerp(r1, r0, n), o1, lerp(y1, y0, n)),
        );
      }
    };
    // The way through the garden, and its ramp down to the quay
    d.use('paving', SAND, 0.3, 0.3);
    const top = garden + 0.36;
    strip(canal, top, -way + 0.45, way - 0.45, gardenHigh + 0.012, gardenHigh + 0.012, 3);
    strip(top, garden + 11, -way + 0.45, way - 0.45, gardenHigh + 0.012, DECK + 0.012, 1);
    d.use('mosaic', [0.62, 0.86, 0.9], 0.2, 0.4 + q * 0.1);
    for (const side of [-1, 1]) {
      const [o0, o1] = side < 0 ? [-way + 0.1, -way + 0.45] : [way - 0.45, way - 0.1];
      strip(canal, top, o0, o1, gardenHigh + 0.016, gardenHigh + 0.016, 1);
      strip(top, garden + 11, o0, o1, gardenHigh + 0.016, DECK + 0.016, 1);
    }
    // A thread of light leads from the sea to the tether.
    d.use('lightline', SEA, 0, 0.3);
    strip(canal, top, -0.018, 0.018, gardenHigh + 0.022, gardenHigh + 0.022, 1);
    strip(top, garden + 11, -0.018, 0.018, gardenHigh + 0.022, DECK + 0.022, 1);
    strip(garden + 11, 95.2, -0.018, 0.018, DECK + 0.02, DECK + 0.02, 1);
    d.use('limestone', SAND, 0.5, 0.4);
    for (const side of [-1, 1]) {
      const curb: Vec3[] = [];
      for (let k = 0; k <= 6; k++) {
        const r = lerp(garden - 0.2, garden + 11.4, k / 6);
        curb.push(
          at(r, side * (way + 0.12), lerp(gardenHigh + 0.42, DECK + 0.26, smoothstep(0, 1, k / 6))),
        );
      }
      const low = curb.map(([x, , z]): Vec3 => [x, DECK - 0.1, z]);
      for (let k = 0; k < 6; k++) {
        const wide = (p: Vec3, o: number): Vec3 => [p[0] - s * o * side, p[1], p[2] + c * o * side];
        const [p, n, lp, ln] = [curb[k]!, curb[k + 1]!, low[k]!, low[k + 1]!];
        const faces: [Vec3, Vec3, Vec3, Vec3][] = [
          [wide(p, -0.2), wide(n, -0.2), wide(n, 0.24), wide(p, 0.24)],
          [wide(lp, 0.24), wide(ln, 0.24), wide(n, 0.24), wide(p, 0.24)],
          [wide(ln, -0.2), wide(lp, -0.2), wide(p, -0.2), wide(n, -0.2)],
        ];
        // The kerb is mirrored on the other side of the way, so both faces are drawn.
        for (const [e, f, g, h] of faces) {
          d.quad(e, f, g, h);
          d.quad(h, g, f, e);
        }
      }
    }
  }
}

/** The lawn is not flat, but nobody should notice it with their feet. */
export const mound = (a: number, r: number): number =>
  Math.sin(a * 5 + r * 0.2) *
  0.05 *
  smoothstep(canal, canal + 6, r) *
  smoothstep(garden, garden - 6, r);

/** The ring canal with its rims, and four bridges over it. */
function canalRing(d: Draft): void {
  const sides = stepsOf(d, canal);
  d.use('mosaic', [0.36, 0.7, 0.78], 0.3, 0.7);
  annulus(d, plaza, canal, canalWater - 0.72, sides);
  d.use('limestone', SAND, 0.45, 0.35);
  const rim = (r: number, side: 1 | -1, off: number): void => {
    for (const { from, to } of quarters(r, off)) {
      const profile: Profile = [
        [0.34, gardenHigh - 0.9],
        [0.34, gardenHigh + 0.3],
        [0.28, gardenHigh + 0.36],
        [-0.28, gardenHigh + 0.36],
        [-0.34, gardenHigh + 0.3],
        [-0.34, gardenHigh - 0.9],
      ];
      sweep(d, arc(0, 0, r + side * 0.05, from, to), stepsOf(d, r, to - from), profile);
    }
  };
  rim(canal + 0.3, 1, bridge + 0.1);
  rim(plaza - 0.3, -1, bridge + 0.1);
  for (let q = 0; q < 4; q++) {
    const a = (q / 4) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const high = (r: number): number =>
      gardenHigh +
      0.014 +
      Math.sin(Math.min(1, Math.max(0, (r - plaza) / (canal - plaza))) * Math.PI) * 0.42;
    const rows = d.by(14, 8, 4, 2);
    const slab = (o0: number, o1: number, up: number, flip = false): void =>
      d.grid(1, rows, false, (i, j, p) => {
        const r = lerp(plaza - 0.7, canal + 0.7, j / rows);
        const off = lerp(flip ? o1 : o0, flip ? o0 : o1, i);
        p[0] = c * r - s * off;
        p[1] = high(r) + up;
        p[2] = s * r + c * off;
        p[3] = off;
        p[4] = r;
      });
    d.use('timber', OAK, 0.3, 0.6);
    slab(-bridge, bridge, 0);
    d.use('ceramic', WHITE, 0.15, 0.4);
    slab(-bridge, bridge, -0.34, true);
    for (const side of [-1, 1]) {
      const off = side * (bridge + 0.08);
      const at = (r: number, up: number): Vec3 => [c * r - s * off, high(r) + up, s * r + c * off];
      const rail = (up: number, thick: number): void =>
        d.tube(
          Array.from({ length: rows + 1 }, (_, k) =>
            at(lerp(plaza - 0.5, canal + 0.5, k / rows), up),
          ),
          thick,
          d.by(8, 5, 4, 3),
        );
      d.use('ceramic', WHITE, 0.15, 0.4);
      rail(-0.16, 0.26);
      d.use('brass', [1, 0.94, 0.8], 0.15, 0.4);
      rail(1.02, 0.045);
      if (d.lod > 1) continue;
      d.use('lightline', WARM, 0, 0.5);
      rail(0.965, 0.018);
      d.use('ceramic', WHITE, 0.15, 0.4);
      for (let k = 0; k <= 8; k++) {
        const r = lerp(plaza - 0.5, canal + 0.5, k / 8);
        d.tube([at(r, 0), at(r, 1.02)], 0.028, 5);
      }
    }
  }
}

/** Plaza, stage and the socket of the tether. */
function middle(d: Draft): void {
  const sides = stepsOf(d, plaza);
  const steps = 3;
  const edge = stage + steps * 0.42;
  d.use('paving', SAND, 0.25, 0.5);
  annulus(d, edge - 0.1, plaza - 0.1, gardenHigh + 0.008, sides, { rows: 2 });
  d.use('mosaic', [0.72, 0.9, 0.92], 0.2, 0.3);
  annulus(d, 20.1, 20.7, gardenHigh + 0.014, sides);
  d.use('lightline', WARM, 0, 0.4);
  annulus(d, 20.7, 20.78, gardenHigh + 0.018, sides);
  d.use('limestone', SAND, 0.3, 0.3);
  const profile: [number, number][] = [];
  for (let k = steps; k >= 0; k--) {
    const r = stage + k * 0.42;
    const low = gardenHigh + ((steps - k) / (steps + 1)) * (stageHigh - gardenHigh);
    const high = gardenHigh + ((steps - k + 1) / (steps + 1)) * (stageHigh - gardenHigh);
    profile.push([r, low], [r, high]);
  }
  lathe(d, 0, 0, profile, sides, { sharp: true });
  if (d.lod < 2) {
    d.use('lightline', SEA, 0, 0.2);
    for (let k = 0; k <= steps; k++)
      d.tube(
        hoop(
          0,
          gardenHigh + ((steps - k + 0.55) / (steps + 1)) * (stageHigh - gardenHigh),
          0,
          stage + k * 0.42 + 0.005,
          sides,
        ),
        0.012,
        4,
      );
  }
  // Twelve rays of the floor run to the tether. One of them leads to the door of the climber.
  for (let i = 0; i < 12; i++) {
    d.use(
      i % 2 ? 'paving' : 'mosaic',
      i % 2 ? [1, 0.96, 0.88] : [0.62, 0.84, 0.88],
      0.2,
      0.2 + i * 0.05,
    );
    annulus(d, MAST, stage + 0.02, stageHigh + 0.004, Math.max(1, Math.round(sides / 12)), {
      from: ((i - 0.5) / 12) * TAU,
      to: ((i + 0.5) / 12) * TAU,
      rows: 2,
    });
  }
  d.use('brass', [1, 0.93, 0.78], 0.1, 0.4);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU;
    const at = (r: number, off: number): Vec3 => [
      Math.cos(a) * r - Math.sin(a) * off,
      stageHigh + 0.012,
      Math.sin(a) * r + Math.cos(a) * off,
    ];
    d.quad(at(MAST, 0.05), at(stage - 0.4, 0.05), at(stage - 0.4, -0.05), at(MAST, -0.05));
    d.quad(at(MAST, -0.05), at(stage - 0.4, -0.05), at(stage - 0.4, 0.05), at(MAST, 0.05));
  }
  socket(d, stageHigh);
  cradle(d, stageHigh);
}

/** Where the tether is held: a white calyx with a glowing throat. */
export function socket(d: Draft, y: number): void {
  const sides = d.by(48, 28, 14, 10);
  d.use('ceramic', WHITE, 0.1, 0.4);
  lathe(
    d,
    0,
    0,
    [
      [MAST, y - 0.1],
      [MAST - 0.1, y + 0.5],
      [2.75, y + 1.1],
      [2.35, y + 2.6],
      [2.1, y + 5],
      [2.25, y + 7.4],
      [2.75, y + 8.6],
      [2.5, y + 8.9],
      [1.9, y + 8.4],
    ],
    sides,
  );
  d.use('lightline', WARM, 0, 0.4);
  for (const [r, h] of [
    [2.98, 0.62],
    [2.77, 8.6],
  ] as const)
    d.tube(hoop(0, y + h, 0, r, sides), 0.035, 5);
  d.use('brass', [1, 0.93, 0.78], 0.1, 0.4);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    rod(
      d,
      curve(
        [
          [Math.cos(a) * 3.04, y + 0.1, Math.sin(a) * 3.04],
          [Math.cos(a) * 2.8, y + 1.3, Math.sin(a) * 2.8],
          [Math.cos(a) * 2.22, y + 4.4, Math.sin(a) * 2.22],
          [Math.cos(a) * 2.72, y + 8.4, Math.sin(a) * 2.72],
        ],
        d.by(18, 10, 5, 3),
      ),
      0.07,
      d.by(6, 4, 3, 3),
    );
  }
}

/** The ring in which the climber stands, open to the north. */
export function cradle(d: Draft, y: number): void {
  const { x, z, radius } = CLIMBER;
  const from = -Math.PI / 2 + 0.42;
  const to = from + TAU - 0.84;
  const steps = d.by(40, 24, 12, 8);
  d.use('ceramic', PEARL, 0.12, 0.3);
  sweep(d, arc(x, z, radius + 0.5, from, to), steps, [
    [0.34, y - 0.05],
    [0.3, y + 0.42],
    [0.1, y + 0.62],
    [-0.16, y + 0.62],
    [-0.3, y + 0.3],
    [-0.3, y - 0.05],
  ]);
  d.use('lightline', WARM, 0, 0.5);
  sweep(
    d,
    arc(x, z, radius + 0.5, from + 0.02, to - 0.02),
    steps,
    bar(-0.06, 0.02, y + 0.6, y + 0.65),
    { caps: false },
  );
  // Two rails between the climber and the tether carry it up.
  d.use('brass', [1, 0.93, 0.78], 0.1, 0.4);
  for (const side of [-1, 1])
    d.tube(
      [
        [side * 1.1, y, z + radius + 0.75],
        [side * 1.1, y + 4.4, z + radius + 0.75],
      ],
      0.1,
      6,
    );
}

function lamp(d: Draft, x: number, y: number, z: number, tall: number): void {
  const a = Math.atan2(-z, -x);
  d.use('ceramic', WHITE, 0.15, 0.4);
  lathe(
    d,
    x,
    z,
    [
      [0.17, y],
      [0.13, y + 0.3],
      [0.05, y + 0.62],
    ],
    d.by(12, 8, 5, 4),
    { plain: true },
  );
  const bend = curve(
    [
      [x, y + 0.5, z],
      [x, y + tall * 0.72, z],
      [x + Math.cos(a) * 0.16, y + tall * 0.96, z + Math.sin(a) * 0.16],
      [x + Math.cos(a) * 0.62, y + tall, z + Math.sin(a) * 0.62],
    ],
    d.by(12, 7, 4, 3),
  );
  rod(d, bend, 0.045, d.by(7, 5, 3, 3));
  const [hx, hz] = [x + Math.cos(a) * 0.66, z + Math.sin(a) * 0.66];
  lathe(
    d,
    hx,
    hz,
    [
      [0.02, y + tall - 0.12],
      [0.3, y + tall - 0.14],
      [0.24, y + tall - 0.02],
      [0.05, y + tall + 0.05],
      [0, y + tall + 0.06],
    ],
    d.by(16, 10, 6, 4),
    { plain: true },
  );
  d.use('emissive', [1, 0.82, 0.55], 0.1, 0.85);
  ball(d, hx, y + tall - 0.2, hz, 0.15, d.by(22, 10, 5, 4), 0.9);
}

export function bench(d: Draft, x: number, y: number, z: number, turn: number): void {
  // `turn` is the direction of view, so the seat lies in front of its back.
  const f: Vec3 = [-Math.sin(turn), 0, -Math.cos(turn)];
  const r: Vec3 = [Math.cos(turn), 0, -Math.sin(turn)];
  const at = (side: number, up: number, ahead: number): Vec3 => [
    x + r[0] * side + f[0] * ahead,
    y + up,
    z + r[2] * side + f[2] * ahead,
  ];
  d.use('ceramic', WHITE, 0.12, 0.4);
  for (const side of [-0.78, 0.78]) {
    const leg = curve(
      [
        at(side, 0, 0.24),
        at(side, 0.36, 0.26),
        at(side, 0.42, -0.1),
        at(side, 0.5, -0.24),
        at(side, 0.98, -0.4),
      ],
      d.by(16, 9, 5, 4),
    );
    rod(d, leg, 0.042);
    d.tube([at(side, 0, -0.3), at(side, 0.44, -0.2)], 0.036, d.by(8, 5, 4, 3));
  }
  const slat = (up: number, ahead: number, lean: number, wide: number, k: number): void => {
    d.use(
      'timber',
      [OAK[0] * (0.85 + 0.05 * k), OAK[1] * (0.85 + 0.05 * k), OAK[2] * (0.82 + 0.05 * k)],
      0.3,
      0.17 * k,
    );
    const c = Math.cos(lean) * wide;
    const s = Math.sin(lean) * wide;
    const p = (side: number, w: number, n: number): Vec3 =>
      at(side, up + s * w + Math.cos(lean) * 0.018 * n, ahead - c * w + Math.sin(lean) * 0.018 * n);
    const o = 0.98;
    // The grain runs along the slats.
    d.quad(p(-o, -1, 1), p(-o, 1, 1), p(o, 1, 1), p(o, -1, 1), 0.016);
    d.quad(p(-o, 1, -1), p(-o, -1, -1), p(o, -1, -1), p(o, 1, -1), 0.016);
    d.quad(p(-o, -1, -1), p(-o, -1, 1), p(o, -1, 1), p(o, -1, -1), 0.016);
    d.quad(p(o, 1, -1), p(o, 1, 1), p(-o, 1, 1), p(-o, 1, -1), 0.016);
    d.quad(p(o, -1, 1), p(o, 1, 1), p(o, 1, -1), p(o, -1, -1));
    d.quad(p(-o, 1, 1), p(-o, -1, 1), p(-o, -1, -1), p(-o, 1, -1));
  };
  for (let k = 0; k < 4; k++) slat(0.45, 0.2 - k * 0.125, 0, 0.054, k);
  for (let k = 0; k < 3; k++) slat(0.6 + k * 0.14, -0.29 - k * 0.05, 1.25, 0.054, k);
}

/** A pot of white ceramic with a brass foot, for a small tree. */
export function pot(d: Draft, x: number, y: number, z: number, r: number, tall = 0.85): void {
  const sides = d.by(32, 18, 9, 6);
  d.use('brass', [1, 0.93, 0.78], 0.15, 0.4);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.6, y],
      [r * 0.62, y + 0.06],
    ],
    sides,
    { plain: true },
  );
  d.use('ceramic', WHITE, 0.12, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.58, y + 0.05],
      [r * 0.82, y + tall * 0.22],
      [r * 0.98, y + tall * 0.62],
      [r, y + tall * 0.92],
      [r * 0.95, y + tall],
      [r * 0.86, y + tall * 0.97],
      [r * 0.84, y + tall * 0.85],
    ],
    sides,
  );
  d.use('planter', [0.85, 0.95, 0.7], 0.4, 0.5);
  disc(d, x, y + tall * 0.88, z, r * 0.88, sides);
}

/** A bright rail around the quay. It leaves the platform of the train open. */
function railing(d: Draft): void {
  const r = 94.9;
  const gap = Math.asin((BERTH.half + 0.2) / r);
  const from = -Math.PI + gap;
  const to = Math.PI - gap;
  const steps = stepsOf(d, r, to - from);
  const at = (a: number, up: number): Vec3 => [Math.cos(a) * r, DECK + up, Math.sin(a) * r];
  const path = (up: number): Vec3[] =>
    Array.from({ length: steps + 1 }, (_, i) => at(lerp(from, to, i / steps), up));
  d.use('timber', OAK, 0.3, 0.4);
  d.tube(path(1.06), 0.06, d.by(8, 5, 4, 3), 0.7);
  d.use('lightline', WARM, 0, 0.6);
  if (d.lod < 2) d.tube(path(0.985), 0.016, 4);
  d.use('ceramic', WHITE, 0.15, 0.4);
  const posts = d.by(150, 75, 38, 0);
  for (let i = 0; i <= posts; i++) {
    const a = lerp(from, to, posts ? i / posts : 0);
    d.tube([at(a, 0), at(a, 1.05)], 0.034, d.by(6, 4, 3, 3));
  }
  if (d.lod > 0) return;
  d.use('brass', [1, 0.93, 0.78], 0.2, 0.4);
  for (const up of [0.28, 0.52, 0.76]) d.tube(path(up), 0.012, 4);
}

/** Bollards with ropes, and crates that wait for the climbers. */
function cargo(d: Draft): void {
  for (let i = 0; i < 30; i++) {
    const a = ((i + 0.5) / 30) * TAU;
    const x = Math.cos(a) * 95.75;
    const z = Math.sin(a) * 95.75;
    if (x < -84 && Math.abs(z) < BERTH.half + 1) continue;
    d.use('brass', [0.9, 0.82, 0.66], 0.4, 0.4);
    lathe(
      d,
      x,
      z,
      [
        [0.2, DECK],
        [0.15, DECK + 0.3],
        [0.3, DECK + 0.42],
        [0.28, DECK + 0.52],
        [0, DECK + 0.55],
      ],
      d.by(14, 9, 5, 4),
      { plain: true },
    );
  }
  const crate = (x: number, z: number, y: number, h: number, turn: number, k: number): void => {
    const tint: Tint = [0.78 + chance(k) * 0.2, 0.66 + chance(k) * 0.14, 0.5 + chance(k, 1) * 0.12];
    d.use('timber', tint, 0.35, chance(k, 2));
    d.block(x, y, z, h * 0.94, y + h * 1.5, h * 0.94, turn);
    d.use(k % 3 ? 'brass' : 'ceramic', k % 3 ? [1, 0.93, 0.78] : WHITE, 0.2, 0.3);
    for (const up of [0.02, h * 1.4]) d.block(x, y + up, z, h, y + up + h * 0.12, h, turn);
    if (k % 3 === 1) {
      d.use('planter', [0.7, 1, 0.55], 0.4, 0.4);
      d.block(x, y + h * 1.5, z, h * 0.86, y + h * 1.56, h * 0.86, turn);
    }
  };
  let k = 0;
  for (const { x: cx, z: cz } of CRATES) {
    const a = Math.atan2(cz, cx);
    for (let i = 0; i < 4; i++) {
      const [x, z] = [cx + (i % 2) * 1.55 - 0.8, cz + (i >> 1) * 1.5 - 0.75];
      crate(x, z, DECK, 0.62, 0.1 * (i - 1.5) + a, k++);
      if (i % 3 === 0) crate(x + 0.1, z + 0.08, DECK + 0.94, 0.5, a + 0.3, k++);
    }
  }
}

/** Everything on the island that never moves, in its own frame. */
export function buildIsland(d: Draft): void {
  hull(d);
  berth(d);
  gardens(d);
  canalRing(d);
  middle(d);
  railing(d);
  if (d.lod > 2) return;
  for (const { x, y, z } of lampsOf('island')) lamp(d, x, y, z, y === DECK ? 4.2 : 3.5);
  for (const { x, z, r } of POTS) pot(d, x, gardenHigh, z, r);
  for (const { x, z, r } of QUAY_POTS) pot(d, x, DECK, z, r, 0.92);
  for (const { place, x, y, z, turn } of BENCHES) if (place === 'island') bench(d, x, y, z, turn);
  cargo(d);
}
