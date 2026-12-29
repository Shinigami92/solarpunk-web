import type { Vec3 } from '../surface.ts';
import type { Draft, Tint } from '../towers/draft.ts';
import { clamp, lerp } from '../random.ts';
import { arc, ball, curve, hoop, lathe, sweep, TAU } from '../street/shapes.ts';
import { CORE, DRUMS, HALOS, RIB, ribAt, RIBS, RIB_TURN, TOP } from './layout.ts';

const WHITE: Tint = [0.95, 0.93, 0.88];
const PEARL: Tint = [0.86, 0.9, 0.92];
const WARM: Tint = [1, 0.72, 0.36];
const SEA: Tint = [0.42, 0.95, 0.9];
const LEAF: Tint = [0.5, 0.72, 0.34];

/** Line of a rib in the upright plane through the tether, from the sea to the top. */
const ribLine = (steps: number): Vec3[] =>
  curve(
    RIB.map(([r, y]): Vec3 => [r, y, 0]),
    steps,
  );

/** A rib is widest where it stands in the sea. The rounded box follows the bend of its line. */
function rib(d: Draft, line: readonly Vec3[], angle: number): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const rows = line.length - 1;
  const place = (i: number, u: number, v: number): Vec3 => {
    const [r, y] = line[i]!;
    const [r0, y0] = line[Math.max(0, i - 1)]!;
    const [r1, y1] = line[Math.min(rows, i + 1)]!;
    const l = Math.hypot(r1 - r0, y1 - y0) || 1;
    // Outwards from the bend, in the plane of the rib
    const nr = (y1 - y0) / l;
    const ny = -(r1 - r0) / l;
    const t = i / rows;
    const deep = lerp(5.4, 1.1, Math.min(1, t * 1.25) ** 0.8);
    const wide = lerp(4.8, 0.75, Math.min(1, t * 1.2) ** 0.7);
    const out = r + nr * v * deep;
    return [out * c - u * wide * s, y + ny * v * deep, out * s + u * wide * c];
  };
  // The section is a soft triangle: a keel outside and a flat back with a groove inside.
  const section: readonly (readonly [u: number, v: number])[] = [
    [0, 1],
    [0.5, 0.62],
    [1, -0.2],
    [0.94, -0.72],
    [0.2, -0.86],
    [-0.2, -0.86],
    [-0.94, -0.72],
    [-1, -0.2],
    [-0.5, 0.62],
  ];
  const shape = d.lod > 1 ? [0, 2, 3, 6, 7].map((k) => section[k]!) : section;
  const n = shape.length;
  d.use('ceramic', WHITE, 0.1, 0.4);
  const run: number[] = [0];
  for (let i = 1; i <= rows; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    run.push(run[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  d.grid(n, rows, true, (i, j, p) => {
    const [u, v] = shape[(n - i) % n]!;
    const [x, y, z] = place(j, u, v);
    p[0] = x;
    p[1] = y;
    p[2] = z;
    p[3] = run[j]!;
    p[4] = (i / n) * 9;
  });
  // A line of light runs up on both sides of the keel and along the groove inside.
  const from = Math.ceil(rows * 0.09);
  for (const [u, v, tint] of [
    [0, 1.04, SEA],
    [0, -0.92, WARM],
  ] as const) {
    if (d.lod > 1 && v < 0) continue;
    d.use('lightline', tint, 0, 0.3);
    d.tube(
      line.slice(from).map((_, k) => place(k + from, u, v)),
      d.lod > 1 ? 0.8 : (t) => lerp(0.26, 0.12, t),
      d.lod > 1 ? 3 : 5,
    );
  }
}

/** Foot of a rib in the sea: a round block with a walkway, fenders and a lamp. */
function foot(d: Draft, angle: number): void {
  const r = 325;
  const x = Math.cos(angle) * r;
  const z = Math.sin(angle) * r;
  const sides = d.by(36, 20, 10, 8);
  d.use('limestone', [0.82, 0.82, 0.78], 0.75, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [15.5, -16],
      [14.5, -1],
      [14.2, 1.2],
      [13.4, 2.6],
    ],
    sides,
  );
  d.use('ceramic', PEARL, 0.2, 0.2);
  lathe(
    d,
    x,
    z,
    [
      [13.4, 2.6],
      [13.1, 3.1],
      [9.4, 3.4],
      [7.6, 6.5],
      [6.6, 11],
    ],
    sides,
  );
  d.use('lightline', SEA, 0, 0.6);
  d.tube(hoop(x, 2.9, z, 13.5, sides), d.lod > 1 ? 0.5 : 0.14, 4);
}

/** Tubes that cross between neighbouring ribs, and rings that hold them together. */
function lattice(d: Draft, from: number, to: number, cells: number): void {
  const sides = d.by(5, 4, 3, 3);
  d.use('ceramic', PEARL, 0.15, 0.7);
  for (let k = 0; k < cells; k++) {
    const y0 = lerp(from, to, k / cells);
    const y1 = lerp(from, to, (k + 1) / cells);
    const r0 = ribAt(y0) - 0.4;
    const r1 = ribAt(y1) - 0.4;
    const bar = clamp(r0 / 90, 0.22, 0.8);
    for (let i = 0; i < RIBS; i++) {
      const a = RIB_TURN + (i / RIBS) * TAU;
      const b = a + TAU / RIBS;
      for (const [p, q] of [
        [a, b],
        [b, a],
      ] as const)
        d.tube(
          [
            [Math.cos(p) * r0, y0, Math.sin(p) * r0],
            [
              Math.cos((p + q) / 2) * ((r0 + r1) / 2) * 0.985,
              (y0 + y1) / 2,
              Math.sin((p + q) / 2) * ((r0 + r1) / 2) * 0.985,
            ],
            [Math.cos(q) * r1, y1, Math.sin(q) * r1],
          ],
          bar,
          sides,
        );
    }
    if (d.lod < 2 || k % 2 === 0)
      d.tube(hoop(0, y1, 0, r1 + 0.2, RIBS * d.by(4, 3, 2, 1)), bar * 1.25, sides);
  }
}

/** A drum of floors: glass with rooms outside, gardens on its roof, and open to the core inside. */
function drum(d: Draft, from: number, to: number): void {
  const sides = d.by(72, 48, 24, 16);
  const floors = Math.round((to - from) / 13.6);
  const step = (to - from) / floors;
  for (let k = 0; k < floors; k++) {
    const y = from + k * step;
    const r = ribAt(y + step / 2);
    const out = r + 1.4 + Math.sin(((k + 0.5) / floors) * Math.PI) * 3.4;
    const inner = Math.max(CORE + 0.5, r - 9);
    d.use('ceramic', WHITE, 0.08, 0.35);
    lathe(
      d,
      0,
      0,
      [
        [inner, y - 0.5],
        [out + 1.5, y - 0.35],
        [out + 2.1, y + 0.15],
        [out + 1.4, y + 0.55],
        [out - 0.4, y + 0.6],
      ],
      sides,
    );
    d.use('lightline', k % 2 ? WARM : SEA, 0, k * 0.21);
    d.tube(hoop(0, y - 0.05, 0, out + 2.05, sides), d.lod > 1 ? 0.55 : 0.14, 4);
    d.use('curtain', [0.92, 0.98, 1], 0.05, 0.2 + k * 0.13);
    lathe(
      d,
      0,
      0,
      [
        [out - 0.2, y + 0.55],
        [out, y + step * 0.5],
        [out - 0.1, y + step - 0.4],
      ],
      sides,
    );
    // Towards the core there is a second front of glass, seen from the climber.
    if (d.lod < 2) {
      d.use('curtain', [0.98, 0.95, 0.88], 0.05, 0.6 + k * 0.09);
      inside(d, inner, y - 0.5, y + step - 0.5, sides);
      d.use('lightline', WARM, 0, 0.4);
      d.tube(hoop(0, y - 0.3, 0, inner - 0.05, sides), 0.1, 4);
    }
  }
  const high = to;
  const r = ribAt(high) + 1.6;
  const inner = Math.max(CORE + 0.5, ribAt(high) - 9);
  d.use('ceramic', WHITE, 0.08, 0.35);
  lathe(
    d,
    0,
    0,
    [
      [inner, high - 0.7],
      [r + 0.8, high - 0.5],
      [r + 1.3, high + 0.2],
      [r + 1, high + 1.1],
      [r + 0.6, high + 1.1],
    ],
    sides,
  );
  d.use('planter', [0.62, 0.86, 0.46], 0.5, 0.5);
  lathe(
    d,
    0,
    0,
    [
      [r + 0.6, high + 0.7],
      [(r + inner) / 2, high + 1.3],
      [inner, high + 0.8],
    ],
    sides,
  );
  if (d.lod > 1) return;
  // Round tree tops on the terrace, far too high for more detail.
  d.use('planter', LEAF, 0.6, 0.3);
  const trees = Math.round(r * 0.9);
  for (let i = 0; i < trees; i++) {
    const a = (i / trees) * TAU + Math.sin(i * 12.9) * 0.05;
    const size = 1.1 + ((i * 7) % 5) * 0.28;
    ball(
      d,
      Math.cos(a) * (r - 1.2),
      high + 1.4 + size * 0.7,
      Math.sin(a) * (r - 1.2),
      size,
      8,
      0.9,
    );
  }
}

/** A cylinder that is seen from its middle. */
function inside(d: Draft, r: number, y0: number, y1: number, sides: number): void {
  d.grid(sides, 1, true, (i, j, p) => {
    const a = ((i % sides) / sides) * TAU;
    p[0] = Math.cos(a) * r;
    p[1] = j ? y1 : y0;
    p[2] = Math.sin(a) * r;
    p[3] = (i / sides) * TAU * r;
    p[4] = p[1]!;
  });
}

/** One of the floating rings with its spokes. */
function halo(d: Draft, r: number, y: number, tube: number): void {
  const sides = d.by(128, 80, 40, 24);
  const around = d.by(12, 8, 6, 4);
  d.use('ceramic', WHITE, 0.08, 0.15);
  d.tube(hoop(0, y, 0, r, sides), tube, around, 0.62);
  d.use('lightline', WARM, 0, 0.8);
  d.tube(hoop(0, y - tube * 0.62, 0, r, sides), d.lod > 1 ? tube * 0.3 : 0.2, 4);
  d.use('lightline', SEA, 0, 0.2);
  d.tube(hoop(0, y, 0, r + tube, sides), d.lod > 1 ? tube * 0.25 : 0.12, 4);
  d.use('ceramic', PEARL, 0.1, 0.5);
  for (let i = 0; i < RIBS; i++) {
    const a = RIB_TURN + (i / RIBS) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const near = (h: number): Vec3 => {
      const q = ribAt(y + h) + 0.5;
      return [c * q, y + h, s * q];
    };
    const end: Vec3 = [c * (r - tube * 0.8), y, s * (r - tube * 0.8)];
    d.tube([near(tube * 3.4), end], tube * 0.13, d.by(5, 4, 3, 3));
    if (d.lod < 2) d.tube([near(-tube * 1.4), end], tube * 0.1, 4);
  }
}

/** The end of the tower, where the tether goes on alone. */
function crown(d: Draft): void {
  const sides = d.by(48, 32, 16, 12);
  d.use('ceramic', WHITE, 0.08, 0.6);
  lathe(
    d,
    0,
    0,
    [
      [15.6, TOP - 9],
      [21.8, TOP - 5],
      [23.2, TOP - 1.4],
      [22.4, TOP + 1.8],
      [19, TOP + 3],
      [15.4, TOP + 2],
    ],
    sides,
  );
  if (d.lod < 2) {
    d.use('ceramic', PEARL, 0.08, 0.6);
    inside(d, 15.4, TOP - 9, TOP + 2, sides);
  }
  d.use('lightline', WARM, 0, 0.5);
  d.tube(hoop(0, TOP - 1.4, 0, 23.3, sides), d.lod > 1 ? 1 : 0.3, 4);
  // Slim horns catch the last sun and guide the climbers in.
  d.use('ceramic', WHITE, 0.08, 0.6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const at = (r: number, y: number): Vec3 => [Math.cos(a) * r, TOP + y, Math.sin(a) * r];
    d.tube(
      curve([at(21, 1), at(26, 16), at(23, 40), at(15, 68)], d.by(14, 8, 5, 4)),
      (t) => lerp(1.1, 0.14, t),
      d.by(7, 5, 3, 3),
    );
  }
}

/** The tower from the sea to the place where the tether goes on alone. */
export function buildTower(d: Draft): void {
  const line = ribLine(d.by(84, 48, 20, 14));
  for (let i = 0; i < RIBS; i++) {
    const angle = RIB_TURN + (i / RIBS) * TAU;
    rib(d, line, angle);
    foot(d, angle);
  }
  const edges = [0, ...DRUMS.flat(), TOP - 10];
  edges[0] = 96;
  for (let i = 0; i < edges.length; i += 2) {
    const [a, b] = [edges[i]!, edges[i + 1]!];
    lattice(d, a, b, Math.max(1, Math.round((b - a) / clamp(ribAt((a + b) / 2) * 0.62, 17, 40))));
  }
  for (const [a, b] of DRUMS) drum(d, a, b);
  for (const [r, y, tube] of HALOS) halo(d, r, y, tube);
  crown(d);
  // The first ring closes the vault above the island.
  const r = ribAt(96);
  d.use('ceramic', WHITE, 0.08, 0.3);
  sweep(
    d,
    arc(0, 0, r, 0, TAU),
    d.by(96, 60, 30, 24),
    [
      [2.4, 93.6],
      [3.2, 95.4],
      [2.2, 97.6],
      [-1.8, 97.8],
      [-2.6, 96],
      [-1.8, 93.8],
      [2.4, 93.6],
    ],
    { caps: false, sharp: d.lod < 2 },
  );
  d.use('lightline', WARM, 0, 0.1);
  d.tube(hoop(0, 93.5, 0, r, d.by(96, 60, 30, 24)), d.lod > 1 ? 0.8 : 0.24, 4);
}
