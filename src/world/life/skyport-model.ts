import { Random } from '../random.ts';
import { grow, wreath, type Mix } from '../street/green.ts';
import {
  boards,
  brass,
  cells,
  coolLine,
  glow,
  shell,
  soil,
  warmLine,
  wood,
} from '../street/kinds.ts';
import {
  ball,
  curve,
  drawLeaf,
  hoop,
  lathe,
  line,
  onLeaf,
  pole,
  TAU,
  type Leaf,
} from '../street/shapes.ts';
import { backrest, slats } from '../street/small.ts';
import { SurfaceBuilder, type SurfaceMesh, type Vec3 } from '../surface.ts';
import { Draft } from '../towers/draft.ts';
import type { PlantPlacement } from '../vegetation/kinds.ts';
import {
  barAt,
  BENCHES,
  deckOutline,
  EDGE,
  FOOT,
  GANTRY,
  HIGH,
  ISLAND,
  ISLANDS,
  JETTY,
  LAMPS,
  LEAVES,
  MAST,
  onPort,
  PASS,
  PORT,
  POTS,
  RAIL,
  railing,
  SHAFT,
  STEM,
  STAIRS,
  TELESCOPE,
  TERRACE,
  TOTEM,
} from './skyport.ts';

/** Thickness of the deck. */
const THICK = 0.42;

/** Runs of the railing between its gaps, from the pieces between the posts. */
function railRuns(): Vec3[][] {
  const runs: Vec3[][] = [];
  let last: Vec3[] | undefined;
  for (const [ax, az, bx, bz] of railing()) {
    const end = last?.at(-1);
    if (!last || !end || Math.hypot(end[0] - ax, end[2] - az) > 0.01) {
      last = [[ax, 0, az]];
      runs.push(last);
    }
    last.push([bx, 0, bz]);
  }
  // The outline starts in the middle of the gap for the gangway, so no run goes on from its end.
  return runs;
}

const raise = (points: readonly Vec3[], y: number): Vec3[] => points.map(([x, , z]) => [x, y, z]);

/** Belt around the outline of the deck. The profile lists distance to the edge and height. */
function belt(
  d: Draft,
  profile: readonly (readonly [out: number, y: number])[],
  count: number,
  skip?: (x: number, z: number) => boolean,
): void {
  const rings = profile.map(([out]) => deckOutline(count, out));
  for (let k = 0; k + 1 < profile.length; k++) {
    if (!skip) {
      d.grid(count, 1, true, (i, j, p) => {
        const at = rings[k + j]![(count - (i % count)) % count]!;
        [p[0], p[1], p[2]] = [at[0], profile[k + j]![1], at[1]];
        p[3] = i * (54 / count);
        p[4] = profile[k + j]![1] + k * 0.3;
      });
      continue;
    }
    for (let i = 0; i < count; i++) {
      const [a, b] = [(count - i) % count, count - i - 1];
      const [p, q] = [rings[k]![a]!, rings[k]![b]!];
      const [r, s] = [rings[k + 1]![b]!, rings[k + 1]![a]!];
      if (skip((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) continue;
      const [low, high] = [profile[k]![1], profile[k + 1]![1]];
      d.quad([p[0], low, p[1]], [q[0], low, q[1]], [r[0], high, r[1]], [s[0], high, s[1]], i * 0.6);
    }
  }
}

/** One step of the stairs: its round front, its top and both ends. */
function stair(d: Draft, r: number, top: number, inner: number): void {
  const { from, to } = STAIRS;
  const n = d.by(40, 20, 8, 5);
  const at = (k: number, radius: number, y: number): Vec3 => {
    const a = from + ((to - from) * k) / n;
    return [Math.cos(a) * radius, y, Math.sin(a) * radius];
  };
  const profile = [
    [r + 0.02, -1.2],
    [r, top - 0.05],
    [r - 0.05, top],
    [inner, top],
  ] as const;
  for (let k = 0; k + 1 < profile.length; k++) {
    d.grid(n, 1, false, (i, j, p) => {
      const [radius, y] = profile[k + j]!;
      [p[0], p[1], p[2]] = at(n - i, radius, y);
      p[3] = ((n - i) / n) * (to - from) * r;
      p[4] = k * 0.4 + j * Math.max(0.05, Math.abs(profile[k]![0] - profile[k + 1]![0]));
    });
  }
  // Two parts, so that they follow the rounded edge
  const edge = r - 0.05;
  d.quad(at(0, inner, -1.2), at(0, edge, -1.2), at(0, edge, top), at(0, inner, top));
  d.quad(at(0, edge, -1.2), at(0, r + 0.02, -1.2), at(0, r, top - 0.05), at(0, edge, top));
  d.quad(at(n, edge, -1.2), at(n, inner, -1.2), at(n, inner, top), at(n, edge, top));
  d.quad(at(n, r + 0.02, -1.2), at(n, edge, -1.2), at(n, edge, top), at(n, r, top - 0.05));
}

/** The terrace at the foot, with round stairs, a band of light and lines of brass. */
function terrace(d: Draft): void {
  const sides = d.by(96, 48, 20, 12);
  const inner = [TERRACE, FOOT] as const;
  d.use('limestone', [1.06, 1.03, 0.97], 0.14, 0.3);
  const { steps } = STAIRS;
  stair(d, steps[0][0], steps[0][1], steps[1][0] - 0.02);
  stair(d, steps[1][0], steps[1][1], TERRACE - 0.02);
  lathe(
    d,
    0,
    0,
    [
      [inner[0] + 0.02, -1.1],
      [inner[0], inner[1] - 0.05],
      [inner[0] - 0.05, inner[1]],
      [6.75, inner[1]],
    ],
    sides,
    { sharp: true },
  );
  d.use('paving', [1.02, 0.98, 0.9], 0.16, 0.6);
  const floor = (from: number, to: number): void => {
    const rows = d.by(3, 2, 1, 1);
    d.grid(sides, rows, true, (i, j, p) => {
      const a = -((i % sides) / sides) * TAU;
      const r = from + ((to - from) * j) / rows;
      [p[0], p[1], p[2]] = [Math.cos(a) * r, FOOT, Math.sin(a) * r];
      [p[3], p[4]] = [p[0]!, p[2]!];
    });
  };
  floor(6.75, 0.05);
  if (d.lod > 1) return;
  brass(d);
  for (const r of [6.72, 4.3, 2.02]) {
    lathe(
      d,
      0,
      0,
      [
        [r + 0.03, FOOT + 0.008],
        [r - 0.03, FOOT + 0.008],
      ],
      sides,
    );
  }
  d.use('mosaic', [0.36, 0.72, 0.68], 0.1, 0.4);
  lathe(
    d,
    0,
    0,
    [
      [2.0, FOOT + 0.004],
      [1.62, FOOT + 0.004],
    ],
    sides,
  );
  warmLine(d);
  lathe(
    d,
    0,
    0,
    [
      [inner[0] + 0.012, inner[1] - 0.16],
      [inner[0] + 0.012, inner[1] - 0.12],
    ],
    sides,
  );
  // Two lines of light lead from the lawn to the lift.
  for (const z of [-1.05, 1.05]) {
    d.block(-4.55, FOOT - 0.02, z, 2.7, FOOT + 0.012, 0.022);
  }
}

/** White lattice that turns around the shaft of the lift, like a basket. */
function stem(d: Draft): void {
  const steps = d.by(30, 18, 8, 5);
  const sides = d.by(10, 7, 4, 3);
  for (const way of [-1, 1]) {
    shell(d);
    for (let i = 0; i < STEM.bars; i++) {
      const points = Array.from({ length: steps + 1 }, (_, k) => {
        const [x, y, z] = barAt(i, way, k / steps);
        return [x, k === 0 ? y - 0.3 : y, z] as const;
      });
      d.tube(points, (t) => 0.2 - 0.07 * Math.sin(t * Math.PI), sides);
    }
  }
  /** Radius of the basket at a share of its height. */
  const wide = (t: number): number => {
    const [x, , z] = barAt(0, 1, t);
    return Math.hypot(x, z);
  };
  for (const t of d.by(
    [0.12, 0.26, 0.42, 0.58, 0.74, 0.88],
    [0.12, 0.26, 0.42, 0.58, 0.74, 0.88],
    [0.2, 0.5, 0.8],
    [0.5],
  )) {
    const y = FOOT + (STEM.top - FOOT) * t;
    const r = wide(t);
    brass(d);
    d.tube(hoop(0, y, 0, r - 0.02, d.by(60, 32, 14, 8)), 0.07, d.by(8, 6, 3, 3));
    if (d.lod > 1) continue;
    warmLine(d);
    d.tube(hoop(0, y - 0.1, 0, r - 0.05, d.by(60, 32, 14, 8)), 0.022, 4);
    // Slim arms carry the rails of the lift.
    shell(d);
    for (let i = 0; i < 4; i++) {
      const a = ((i * 2 + (Math.round(t * 50) % 2) + 0.5) / 8) * TAU;
      const [c, n] = [Math.cos(a), Math.sin(a)];
      const end = SHAFT + 0.06;
      d.tube(
        [
          [c * (r - 0.02), y, n * (r - 0.02)],
          [c * (r + end) * 0.5, y + 0.02, n * (r + end) * 0.5],
          [c * end, y, n * end],
        ],
        0.045,
        d.by(8, 4, 3, 3),
      );
    }
  }
  // Rails of the lift, and a line of light that climbs around them
  shell(d);
  const top = HIGH + 3;
  const guides = d.by(8, 8, 4, 3);
  for (let i = 0; i < guides; i++) {
    const a = ((i + 0.5) / guides) * TAU;
    const [x, z] = [Math.cos(a) * (SHAFT + 0.06), Math.sin(a) * (SHAFT + 0.06)];
    d.tube(
      [
        [x, FOOT, z],
        [x, HIGH * 0.5, z],
        [x, top, z],
      ],
      d.by(0.04, 0.045, 0.07, 0.09),
      d.by(6, 4, 3, 3),
    );
  }
  coolLine(d);
  const turns = 9;
  const n = turns * d.by(24, 12, 7, 5);
  d.tube(
    Array.from({ length: n + 1 }, (_, i): Vec3 => {
      const a = (i / n) * turns * TAU;
      const r = SHAFT + 0.13;
      return [Math.cos(a) * r, FOOT + 3.4 + (HIGH - FOOT - 3.9) * (i / n), Math.sin(a) * r];
    }),
    d.by(0.028, 0.032, 0.06, 0.08),
    d.by(5, 4, 3, 3),
  );
  if (d.lod > 1) return;
  brass(d);
  for (let y = FOOT + 3.4; y < HIGH - 2; y += 3.6) {
    d.tube(hoop(0, y, 0, SHAFT + 0.06, d.by(36, 20, 8, 8)), 0.026, d.by(6, 4, 3, 3));
  }
}

/** Below the deck, the stem opens like the calyx of a flower. */
function calyx(d: Draft): void {
  const petals = 20;
  const n = petals * d.by(6, 4, 1, 1);
  const rows = d.by(14, 9, 4, 3);
  const rim = deckOutline(n, -0.12);
  const at = (i: number, j: number, p: Float64Array): void => {
    // Sheets also ask for places between two points.
    const k = Math.floor(n - i);
    const f = n - i - k;
    const [one, two] = [rim[((k % n) + n) % n]!, rim[(((k + 1) % n) + n) % n]!];
    const [ex, ez] = [one[0] + (two[0] - one[0]) * f, one[1] + (two[1] - one[1]) * f];
    const a = Math.atan2(ez, ex);
    const t = Math.min(1, Math.max(0, j / rows));
    const open = t ** 1.9;
    // Between two ribs the petal sinks in.
    const sag = 1 - 0.035 * Math.sin(t * Math.PI) * Math.abs(Math.sin((i / n) * petals * Math.PI));
    const [nx, nz] = [Math.cos(a) * STEM.high, Math.sin(a) * STEM.high];
    p[0] = (nx + (ex - nx) * open) * sag;
    p[1] = STEM.top - 0.5 + (HIGH - THICK - STEM.top + 0.5) * Math.sin((t * Math.PI) / 2) ** 0.92;
    p[2] = (nz + (ez - nz) * open) * sag;
    p[3] = (i / n) * 40;
    p[4] = t * 9;
  };
  d.sheet(
    n,
    rows,
    0.08,
    at,
    () => d.use('ceramic', [1, 0.99, 0.95], 0.1, 0.35),
    () => boards(d, 0.5),
  );
  if (d.lod > 1) return;
  // Ribs of wood and lines of light run out to the edge.
  const q = new Float64Array(6);
  for (let k = 0; k < petals; k++) {
    const i = (k * n) / petals;
    const rib = Array.from({ length: rows + 1 }, (_, j): Vec3 => {
      at(i, j, q);
      return [q[0]! * 1.004, q[1]! - 0.03, q[2]! * 1.004];
    });
    if (k % 2) {
      warmLine(d);
      d.tube(rib, 0.024, 4);
    } else {
      boards(d, k / petals);
      d.tube(rib, (t) => 0.12 - 0.05 * t, d.by(8, 5, 3, 3));
    }
  }
}

/** The wooden floor with its hole for the lift, and the edge around it. */
function deck(d: Draft): void {
  const n = d.by(120, 72, 28, 20);
  const rows = d.by(4, 2, 1, 1);
  const inside = SHAFT + 0.2;
  const plate = (y: number, up: boolean, from: number, to: number, out: number): void => {
    const rim = deckOutline(n, out);
    d.grid(n, rows, true, (i, j, p) => {
      const [ex, ez] = rim[up ? (n - (i % n)) % n : i % n]!;
      const a = Math.atan2(ez, ex);
      const t = from + (to - from) * (1 - j / rows);
      const [cx, cz] = [Math.cos(a) * inside, Math.sin(a) * inside];
      [p[0], p[1], p[2]] = [cx + (ex - cx) * t, y, cz + (ez - cz) * t];
      [p[3], p[4]] = [p[0]!, p[2]!];
    });
  };
  boards(d, 0.2);
  plate(HIGH, true, 0, 1, -0.42);
  if (d.lod < 2) {
    d.use('timber', [0.8, 0.64, 0.5], 0.2, 0.6);
    // A little above the edge of the calyx, which ends here
    plate(HIGH - THICK + 0.015, false, 0, 1, -0.1);
    // Edge of the hole for the lift
    lathe(
      d,
      0,
      0,
      [
        [inside, HIGH],
        [inside, HIGH - THICK],
      ],
      n / 2,
    );
  }
  // A frame of pale stone, a nose of ceramic and a line of light below it
  d.use('limestone', [1.08, 1.05, 0.98], 0.08, 0.7);
  belt(
    d,
    [
      [-0.05, HIGH],
      [-0.42, HIGH],
    ],
    n,
  );
  shell(d);
  belt(
    d,
    [
      [-0.12, HIGH - THICK - 0.04],
      [-0.02, HIGH - THICK],
      [0, HIGH - 0.24],
      [0, HIGH - 0.05],
      [-0.05, HIGH],
    ],
    n,
  );
  warmLine(d);
  belt(
    d,
    [
      [0.012, HIGH - 0.3],
      [0.012, HIGH - 0.255],
    ],
    n,
  );
  if (d.lod > 1) return;
  brass(d);
  belt(
    d,
    [
      [-0.42, HIGH + 0.005],
      [-0.46, HIGH + 0.005],
    ],
    n,
  );
  // A compass around the lift
  const flat = (from: number, to: number, y: number): void =>
    lathe(
      d,
      0,
      0,
      [
        [to, HIGH + y],
        [from, HIGH + y],
      ],
      d.by(72, 40, 12, 12),
    );
  d.use('mosaic', [0.36, 0.72, 0.68], 0.08, 0.3);
  flat(1.78, 2.2, 0.004);
  brass(d);
  flat(1.74, 1.78, 0.006);
  flat(2.2, 2.24, 0.006);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const long = i % 4 === 0 ? 1.15 : i % 2 === 0 ? 0.6 : 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const p = (r: number, w: number): Vec3 => [c * r - s * w, HIGH + 0.006, s * r + c * w];
    const half = i % 4 === 0 ? 0.13 : 0.06;
    d.quad(p(2.24, half), p(2.24 + long, 0.004), p(2.24 + long, -0.004), p(2.24, -half));
  }
  // Two lines of light lead from the lift to the gangway.
  warmLine(d);
  for (const z of [-PASS, PASS]) d.block(6.2, HIGH - 0.02, z, 2.4, HIGH + 0.01, 0.018);
}

function rails(d: Draft): void {
  if (d.lod > 1) {
    wood(d);
    for (const run of railRuns())
      d.tube(
        raise(
          run.filter((_, i) => i % 5 === 0 || i === run.length - 1),
          HIGH + RAIL,
        ),
        0.07,
        3,
      );
    return;
  }
  for (const run of railRuns()) {
    const top = curve(run, (run.length - 1) * d.by(3, 1, 1, 1));
    wood(d, 0.4);
    pole(d, raise(top, HIGH + RAIL - 0.03), 0.055, d.by(10, 5, 3, 3), [0, 1, 0]);
    warmLine(d);
    d.tube(raise(top, HIGH + RAIL - 0.085), 0.011, 4);
    brass(d);
    d.tube(raise(top, HIGH + 0.12), 0.016, d.by(6, 3, 3, 3));
    run.forEach(([x, , z], i) => {
      if (i % 2 && i < run.length - 1) return;
      d.tube(
        [
          [x, HIGH - 0.02, z],
          [x, HIGH + 0.5, z],
          [x, HIGH + RAIL - 0.05, z],
        ],
        (t) => 0.034 - 0.012 * Math.sin(t * Math.PI),
        d.by(8, 4, 3, 3),
      );
    });
    // Reeds of brass between the posts
    d.out.detail(() => {
      for (let i = 0; i + 1 < run.length; i++) {
        const [a, b] = [run[i]!, run[i + 1]!];
        for (let k = 0; k < 5; k++) {
          const at = (t: number, y: number): Vec3 => {
            const s = Math.min(1, Math.max(0, t));
            return [a[0] + (b[0] - a[0]) * s, HIGH + y, a[2] + (b[2] - a[2]) * s];
          };
          const t = (k + 0.5) / 5;
          const lean = Math.sin((i * 5 + k) * 0.63) * 0.16;
          d.tube([at(t, 0.12), at(t + lean * 0.3, 0.55), at(t + lean, RAIL - 0.08)], 0.009, 4);
        }
      }
    });
  }
}

/** House of the lift with a roof like an open flower. `door` is the side of its door. */
function kiosk(d: Draft, y: number, door: number): void {
  const r = SHAFT + 0.12;
  shell(d);
  const posts = d.by(8, 8, 4, 3);
  for (let i = 0; i < posts; i++) {
    const a = ((i + 0.5) / posts) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    d.tube(
      [
        [c * r, y, s * r],
        [c * r * 1.02, y + 2.2, s * r * 1.02],
        [c * (r + 0.32), y + 2.95, s * (r + 0.32)],
      ],
      (t) => 0.05 + 0.02 * t,
      d.by(8, 5, 3, 3),
    );
  }
  // Roof: a ring of petals around the opening of the shaft
  const petals = 8;
  const n = petals * d.by(8, 4, 2, 1);
  const rows = d.by(6, 3, 1, 1);
  const crown = y > HIGH - 1;
  d.sheet(
    n,
    rows,
    0.05,
    (i, j, p) => {
      const a = -(i / n) * TAU;
      const t = j / rows;
      const lobe = Math.abs(Math.cos((i / n) * petals * Math.PI)) ** 0.7;
      const wide = r + 0.85 + 0.35 * lobe;
      const radius = wide + ((crown ? 0.02 : SHAFT + 0.05) - wide) * t;
      p[0] = Math.cos(a) * radius;
      p[1] = y + 2.78 + 0.5 * Math.sin((t * Math.PI) / 2) - 0.08 * lobe * (1 - t);
      p[2] = Math.sin(a) * radius;
      p[3] = (i / n) * 12;
      p[4] = t * 2;
    },
    () => shell(d),
    () => wood(d),
    'rim',
  );
  if (d.lod > 1) return;
  glow(d);
  d.tube(hoop(0, y + 2.74, 0, r + 0.16, d.by(48, 24, 8, 8)), 0.035, 6);
  brass(d);
  d.tube(
    hoop(0, y + 1.02, 0, r, d.by(48, 24, 8, 8)).filter(([x]) => x * door < r * 0.9),
    0.02,
    5,
  );
  // Frame of the door
  wood(d, 0.7);
  const x = door * (r + 0.02);
  pole(
    d,
    curve(
      [
        [x, y, -0.72],
        [x, y + 1.5, -0.7],
        [x, y + 2.32, -0.42],
        [x, y + 2.5, 0],
        [x, y + 2.32, 0.42],
        [x, y + 1.5, 0.7],
        [x, y, 0.72],
      ],
      d.by(28, 12, 6, 6),
    ),
    0.055,
    d.by(8, 5, 3, 3),
  );
  coolLine(d);
  d.block(door * (r + 0.32), y - 0.01, 0, 0.03, y + 0.014, 0.66);
}

/** Pole with a lamp like a drop of light. */
function lamp(d: Draft, x: number, z: number, y: number, tall: number): void {
  brass(d);
  const lean = 0.34 * -Math.sign(x);
  pole(
    d,
    curve(
      [
        [x, y, z],
        [x, y + tall * 0.6, z],
        [x + lean * 0.4, y + tall * 0.96, z],
        [x + lean, y + tall, z],
        [x + lean * 1.25, y + tall * 0.92, z],
      ],
      d.by(18, 9, 4, 3),
    ),
    (t) => 0.045 - 0.026 * t,
    d.by(8, 5, 3, 3),
    [0, 0, 1],
  );
  shell(d);
  lathe(
    d,
    x + lean * 1.25,
    z,
    [
      // Closed around the bulb
      [0.04, y + tall * 0.9],
      [0.2, y + tall * 0.88],
      [0.16, y + tall * 0.91],
      [0.05, y + tall * 0.935],
      [0.01, y + tall * 0.94],
    ],
    d.by(18, 10, 5, 4),
  );
  glow(d);
  ball(d, x + lean * 1.25, y + tall * 0.865, z, 0.11, d.by(24, 10, 4, 4), 1.25);
}

/** Roof over a bench: a leaf of solar cells on one bent stem. */
function canopy(d: Draft, x: number, z: number, seed: number): void {
  const leaf: Leaf = {
    x: x - 1.15,
    y: HIGH + 2.5,
    z,
    angle: 0,
    length: 4.1,
    width: 4.2,
    rise: 0.42,
    tip: 0.3,
    cup: 0.07,
  };
  drawLeaf(
    d,
    leaf,
    d.by(14, 8, 3, 2),
    d.by(20, 10, 5, 4),
    0.05,
    () => cells(d, seed),
    () => wood(d, seed),
  );
  shell(d);
  const [hx, hy, hz] = onLeaf(leaf, 0, 0.36);
  pole(
    d,
    curve(
      [
        [x, HIGH - 0.05, z],
        [x - 0.12, HIGH + 1.3, z],
        [x - 0.1, HIGH + 2.1, z],
        [hx, hy - 0.05, hz],
      ],
      d.by(16, 8, 4, 3),
    ),
    (t) => 0.13 - 0.06 * t,
    d.by(14, 6, 3, 3),
    [0, 0, 1],
  );
  if (d.lod > 1) return;
  // Veins below the leaf and light along its edge
  brass(d);
  const vein = d.by(16, 8, 4, 4);
  const under = (s: number, t: number): Vec3 => {
    const [a, b, c] = onLeaf(leaf, s, t);
    return [a, b - 0.075, c];
  };
  d.tube(
    Array.from({ length: vein + 1 }, (_, i) => under(0, 0.02 + (0.96 * i) / vein)),
    (t) => 0.04 - 0.026 * t,
    d.by(6, 4, 3, 3),
  );
  for (const side of [-1, 1]) {
    brass(d);
    for (let k = 1; k < 6; k++) {
      const t = 0.12 + k * 0.12;
      d.tube(
        Array.from({ length: 7 }, (_, i) => under(side * (i / 6) * 0.93, t + (i / 6) * 0.13)),
        (u) => 0.02 - 0.012 * u,
        d.by(5, 3, 3, 3),
      );
    }
    warmLine(d);
    d.tube(
      Array.from({ length: vein * 2 + 1 }, (_, i) =>
        under(side * 0.95, 0.06 + (0.9 * i) / vein / 2),
      ),
      0.015,
      4,
    );
  }
}

/** The bench looks along x in its own frame. */
function bench(d: Draft, half: number, seed: number): void {
  if (d.lod > 1) {
    wood(d);
    d.block(0, 0, 0, 0.25, 0.46, half);
    return;
  }
  const path = line(0, half, 0, -half);
  slats(d, path, 1, -0.24, 0.3, 0.45, seed);
  backrest(d, path, 1, -0.22, 0.45, seed, true);
  shell(d);
  for (const z of [-half + 0.22, half - 0.22]) {
    pole(
      d,
      curve(
        [
          [0.24, 0, z],
          [0.18, 0.26, z],
          [0.24, 0.39, z],
          [-0.1, 0.4, z],
          [-0.24, 0.46, z],
          [-0.36, 0.92, z],
        ],
        d.by(18, 7, 3, 3),
      ),
      0.032,
      d.by(8, 4, 3, 3),
      [0, 0, 1],
    );
    d.tube(
      [
        [-0.16, 0.42, z],
        [-0.24, 0.2, z],
        [-0.26, 0, z],
      ],
      0.03,
      d.by(8, 4, 3, 3),
    );
  }
  coolLine(d);
  d.block(0.06, 0.37, 0, 0.012, 0.385, half - 0.3);
}

/** The springboard, narrow at its end and with an arrow of brass. */
function jetty(d: Draft): void {
  const { from, to, half, z } = JETTY;
  const wide = (x: number): number => half * (1 - 0.22 * ((from - x) / (from - to)) ** 2);
  const rows = d.by(10, 5, 2, 1);
  const at = (j: number): number => from + 0.6 + ((to - from - 0.6) * j) / rows;
  boards(d, 0.8);
  d.grid(1, rows, false, (i, j, p) => {
    const x = at(j);
    [p[0], p[1], p[2]] = [x, HIGH + 0.015, z + (i ? -1 : 1) * wide(x)];
    [p[3], p[4]] = [p[0]!, p[2]!];
  });
  wood(d, 0.3);
  // It gets thinner towards its end, like the feather of a wing.
  const low = (x: number): number => HIGH - 0.1 - 0.34 * (1 - (from - x) / (from - to));
  d.grid(1, rows, false, (i, j, p) => {
    const x = at(j);
    [p[0], p[1], p[2]] = [x, low(x), z + (i ? 1 : -1) * wide(x)];
    [p[3], p[4]] = [p[2]!, p[0]!];
  });
  shell(d);
  for (const side of [-1, 1]) {
    d.grid(rows, 1, false, (i, j, p) => {
      const x = at(side < 0 ? i : rows - i);
      [p[0], p[1], p[2]] = [x, j ? HIGH + 0.015 : low(x), z + side * wide(x)];
      [p[3], p[4]] = [p[0]!, p[1]!];
    });
  }
  const end = wide(to);
  d.quad(
    [to, low(to), z - end],
    [to, low(to), z + end],
    [to, HIGH + 0.015, z + end],
    [to, HIGH + 0.015, z - end],
  );
  // Two bent arms carry it, like the ribs of the calyx.
  for (const side of [-1, 1]) {
    pole(
      d,
      curve(
        [
          // This end sticks in the calyx.
          [-4.05, HIGH - 3.05, 3.8 + side * 0.3],
          [-6.7, HIGH - 2.45, 5.6 + side * 0.42],
          [-9.6, HIGH - 1.35, 6.9 + side * 0.52],
          [to + 0.8, HIGH - 0.17, z + side * 0.55],
        ],
        d.by(20, 10, 5, 3),
      ),
      (t) => 0.15 - 0.08 * t,
      d.by(10, 6, 3, 3),
      [0.36, 0, 0.93],
    );
  }
  if (d.lod > 1) return;
  warmLine(d);
  for (const side of [-1, 1]) {
    d.tube(
      Array.from({ length: rows + 1 }, (_, j): Vec3 => [
        at(j),
        HIGH + 0.02,
        z + side * (wide(at(j)) - 0.05),
      ]),
      0.016,
      4,
    );
  }
  brass(d);
  const y = HIGH + 0.022;
  for (const x of [-9.4, -10.6, -11.8]) {
    for (const side of [-1, 1]) {
      const a: Vec3 = [x, y, z + side * 0.42];
      const b: Vec3 = [x - 0.42, y, z];
      const c: Vec3 = [x - 0.54, y, z];
      const e: Vec3 = [x - 0.12, y, z + side * 0.42];
      if (side > 0) d.quad(a, b, c, e);
      else d.quad(b, a, e, c);
    }
  }
}

/** Two bent wings that meet high above the deck and hold a ring of light. */
function mast(d: Draft): void {
  const { x, z, top } = MAST;
  const steps = d.by(36, 20, 8, 5);
  const wing = (side: number, t: number): Vec3 => {
    const open = Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.9;
    return [x + 0.5 * Math.sin(t * Math.PI) - 1.1 * t * t, HIGH + top * t, z + side * open * 1.15];
  };
  for (const side of [-1, 1]) {
    shell(d);
    d.tube(
      Array.from({ length: steps + 1 }, (_, i) => wing(side, i / steps)),
      (t) => 0.3 - 0.2 * t,
      d.by(12, 7, 4, 3),
    );
    if (d.lod > 1) continue;
    warmLine(d);
    d.tube(
      Array.from({ length: steps + 1 }, (_, i): Vec3 => {
        const t = 0.03 + (0.95 * i) / steps;
        const [a, b, c] = wing(side, t);
        return [a, b, c - side * (0.3 - 0.2 * t + 0.005)];
      }),
      0.03,
      4,
    );
  }
  brass(d);
  for (let k = 1; k < d.by(22, 22, 8, 5); k++) {
    const t = k / d.by(22, 22, 8, 5);
    const [a, b] = [wing(-1, t), wing(1, t)];
    d.tube([a, [a[0], a[1] - 0.12, z], b], 0.028, d.by(6, 4, 3, 3));
  }
  // The ring looks towards the city.
  const [hx, hy] = wing(1, 1);
  const r = 1.5;
  const middle = hy + r + 0.1;
  brass(d);
  d.tube(
    hoop(hx, middle, z, r + 0.13, d.by(64, 32, 14, 10), [0, 1, 0], [0, 0, 1]),
    0.05,
    d.by(8, 5, 3, 3),
  );
  glow(d);
  d.tube(
    hoop(hx, middle, z, r, d.by(64, 32, 14, 10), [0, 1, 0], [0, 0, 1]),
    0.085,
    d.by(8, 6, 4, 4),
  );
  // Inside it floats a small whale of brass and cells.
  shell(d);
  const whale = d.by(20, 12, 6, 4);
  d.grid(d.by(14, 8, 5, 4), whale, true, (i, j, p) => {
    const t = j / whale;
    const a = -(i / d.by(14, 8, 5, 4)) * TAU;
    const w = 0.44 * Math.sin(Math.PI * Math.min(0.999, 0.02 + t * 0.97) ** 1.5) ** 0.8;
    p[0] = hx + Math.cos(a) * w;
    p[1] = middle - 0.05 + Math.sin(a) * w * 0.72 + 0.26 * t * t;
    p[2] = z + 1.05 - 2.1 * t;
    p[3] = i * 0.1;
    p[4] = t;
  });
  d.use('copper', [1.05, 0.9, 0.75], 0.2, 0.3);
  for (const side of [-1, 1]) {
    for (const [a, long] of [
      [0.25, 0.62],
      [-0.98, 0.4],
    ] as const) {
      const lift = a < 0 ? 0.2 : -0.08;
      const root: Vec3 = [hx, middle + lift, z + a + 0.16];
      const back: Vec3 = [hx, middle + lift, z + a - 0.16];
      const tip: Vec3 = [hx + side * long, middle + lift - 0.05, z + a - 0.34];
      d.quad(root, back, tip, tip);
      d.quad(back, root, tip, tip);
    }
  }
}

/** The arch above the gangway. Boards with the name hang on it, see `PORT_BOARDS`. */
function gantry(d: Draft): void {
  const { x, half, top } = GANTRY;
  shell(d);
  pole(
    d,
    curve(
      [
        [x, HIGH - 0.05, -half],
        [x, HIGH + 1.4, -half - 0.05],
        [x, HIGH + top - 0.35, -half * 0.86],
        [x, HIGH + top, 0],
        [x, HIGH + top - 0.35, half * 0.86],
        [x, HIGH + 1.4, half + 0.05],
        [x, HIGH - 0.05, half],
      ],
      d.by(36, 18, 8, 6),
    ),
    (t) => 0.11 - 0.05 * Math.sin(t * Math.PI),
    d.by(14, 6, 3, 3),
  );
  if (d.lod > 1) return;
  // Board for the name
  wood(d, 0.2);
  d.block(x, HIGH + top - 0.72, 0, 0.045, HIGH + top - 0.26, 0.98, 0, true);
  brass(d);
  for (const z of [-0.8, 0.8])
    d.tube(
      [
        [x, HIGH + top - 0.28, z],
        [x, HIGH + top - 0.14, z],
      ],
      0.02,
      5,
    );
  glow(d);
  for (const z of [-half - 0.02, half + 0.02])
    ball(d, x - 0.13, HIGH + 1.55, z, 0.07, d.by(10, 6, 4, 4), 1.3);
}

/** Slim sign at the foot, beside the way to the lift. */
function totem(d: Draft): void {
  const { x, z, y } = TOTEM;
  shell(d);
  pole(
    d,
    curve(
      [
        [x, FOOT - 0.05, z - 0.5],
        [x, FOOT + 1.2, z - 0.62],
        [x, FOOT + y, z - 0.98],
        [x, FOOT + y + 0.72, z - 0.6],
        [x, FOOT + y + 0.86, z],
        [x, FOOT + y + 0.72, z + 0.6],
        [x, FOOT + y, z + 0.98],
        [x, FOOT + 1.2, z + 0.62],
        [x, FOOT - 0.05, z + 0.5],
      ],
      d.by(48, 24, 8, 6),
    ),
    0.055,
    d.by(8, 5, 3, 3),
  );
  if (d.lod > 1) return;
  wood(d, 0.6);
  d.block(x, FOOT + y - 0.25, z, 0.045, FOOT + y + 0.25, 0.96, 0, true);
}

/** A bed with a small tree, and a bench of slats around it. */
function island(d: Draft, x: number, z: number, seed: number): void {
  const r = ISLAND;
  const sides = d.by(56, 28, 8, 6);
  shell(d);
  lathe(
    d,
    x,
    z,
    [
      [r - 0.42, HIGH],
      [r - 0.36, HIGH + 0.06],
      [r - 0.2, HIGH + 0.34],
      [r - 0.06, HIGH + 0.41],
      // One sees it between the slats.
      [r - 0.52, HIGH + 0.405],
    ],
    sides,
  );
  wood(d, seed);
  const count = d.by(4, 2, 1, 1);
  const wide = 0.52 / count;
  for (let k = 0; k < count; k++) {
    const [out, back] = [r - k * wide, r - (k + 1) * wide + 0.016];
    lathe(
      d,
      x,
      z,
      [
        [out, HIGH + 0.4],
        [out, HIGH + 0.44],
        [out - 0.012, HIGH + 0.452],
        [back + 0.012, HIGH + 0.452],
        [back, HIGH + 0.44],
      ],
      sides,
      { sharp: true },
    );
  }
  shell(d);
  lathe(
    d,
    x,
    z,
    [
      // Close to the last board of the seat
      [r - 0.515, HIGH + 0.4],
      [r - 0.53, HIGH + 0.6],
      [r - 0.57, HIGH + 0.63],
      [r - 0.63, HIGH + 0.62],
      [r - 0.64, HIGH + 0.54],
    ],
    sides,
    { plain: true },
  );
  soil(d);
  lathe(
    d,
    x,
    z,
    [
      [r - 0.63, HIGH + 0.55],
      [0.01, HIGH + 0.62],
    ],
    sides,
  );
  if (d.lod > 1) return;
  warmLine(d);
  d.tube(hoop(x, HIGH + 0.36, z, r - 0.13, sides), 0.014, 4);
  const rng = new Random(Math.round(900 + z * 10));
  grow(d, rng, 'citrus', x, HIGH + 0.6, z, 0.72, 0.95);
  wreath(d, rng, BEDS[z > 0 ? 0 : 2]!, x, HIGH + 0.6, z, 0.56, 8, 0.27);
}

/** Brass telescope that looks at the towers. */
function telescope(d: Draft): void {
  const { x, z } = TELESCOPE;
  shell(d);
  lathe(
    d,
    x,
    z,
    [
      [0.2, HIGH],
      [0.17, HIGH + 0.04],
      [0.06, HIGH + 0.16],
      [0.045, HIGH + 0.8],
      [0.07, HIGH + 1.18],
      [0.045, HIGH + 1.32],
    ],
    d.by(20, 10, 4, 4),
    { plain: true },
  );
  if (d.lod > 1) return;
  const at = (t: number): Vec3 => [x + 0.34 - t * 0.85, HIGH + 1.34 + t * 0.09, z];
  brass(d);
  d.tube([at(-0.1), at(0.12), at(0.2)], (t) => (t > 0.6 ? 0.045 : 0.034), d.by(14, 8, 4, 4));
  d.tube([at(0.2), at(0.55), at(1)], (t) => 0.055 + 0.012 * t, d.by(16, 8, 4, 4));
  d.tube([at(1), at(1.02), at(1.1)], 0.08, d.by(18, 8, 4, 4));
  wood(d, 0.5);
  pole(d, [at(0.3), at(0.5), at(0.7)], 0.071, d.by(16, 8, 4, 4), [0, 0, 1]);
}

const BEDS: readonly Mix[] = [
  { high: 'lavender', low: 'fern' },
  { high: 'broom', low: 'lavender' },
  { high: 'hydrangea', low: 'fern' },
  { high: 'lavender', low: 'daisy' },
];

function gardens(d: Draft): void {
  const rng = new Random(6021);
  POTS.forEach(([x, z, r], i) => {
    d.use('ceramic', i % 2 ? [0.36, 0.62, 0.6] : [1, 0.98, 0.93], 0.1, i / 7);
    lathe(
      d,
      x,
      z,
      [
        [r * 0.5, HIGH],
        [r * 0.62, HIGH + 0.05],
        [r * 0.96, HIGH + 0.38],
        [r, HIGH + 0.56],
        [r * 0.97, HIGH + 0.62],
        [r * 0.88, HIGH + 0.61],
        [r * 0.85, HIGH + 0.52],
      ],
      d.by(28, 14, 6, 5),
      { plain: true },
    );
    soil(d);
    lathe(
      d,
      x,
      z,
      [
        [r * 0.87, HIGH + 0.53],
        [0.01, HIGH + 0.56],
      ],
      d.by(20, 10, 5, 5),
    );
    if (d.lod > 1) return;
    const tree = Math.abs(z) > 12;
    if (tree) grow(d, rng, 'citrus', x, HIGH + 0.55, z, 0.62, 1.05);
    else grow(d, rng, BEDS[i % BEDS.length]!.high, x, HIGH + 0.55, z, 0.62, 1.1);
    wreath(d, rng, BEDS[i % BEDS.length]!, x, HIGH + 0.55, z, r * 0.58, 6, 0.27);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + rng.range(-0.3, 0.3);
      const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
      grow(d, rng, 'trailing', x + c, HIGH + 0.6, z + s, 0.24, rng.range(0.6, 0.85), a);
    }
  });
  // A trough outside of the railing, whose plants hang down over the calyx
  const closed = (x: number, z: number): boolean =>
    x > 6.4 || (x < 0 && Math.abs(z - JETTY.z) < JETTY.half + 0.5);
  if (d.lod < 2) {
    shell(d);
    belt(
      d,
      [
        [0.02, HIGH - 0.44],
        [0.3, HIGH - 0.4],
        [0.42, HIGH - 0.2],
        [0.43, HIGH - 0.02],
        [0.38, HIGH - 0.02],
        [0.37, HIGH - 0.08],
      ],
      96,
      closed,
    );
    soil(d);
    belt(
      d,
      [
        [0.37, HIGH - 0.08],
        [0, HIGH - 0.08],
      ],
      96,
      closed,
    );
    const outline = deckOutline(84, 0.2);
    outline.forEach(([x, z], i) => {
      if (closed(x, z)) return;
      const mix = BEDS[Math.floor(i / 9) % BEDS.length]!;
      const kind = i % 3 === 0 ? mix.high : mix.low;
      // They stay below the handrail, so that the view is free.
      grow(d, rng, kind, x, HIGH - 0.06, z, rng.range(0.34, 0.46), 0.85);
      if (i % 2) return;
      const [ax, az] = outline[(i + 83) % 84]!;
      const [bx, bz] = outline[(i + 1) % 84]!;
      const out = Math.atan2(-(bx - ax), bz - az);
      const reach = 0.22;
      grow(
        d,
        rng,
        'trailing',
        x + Math.cos(out) * reach,
        HIGH - 0.05,
        z + Math.sin(out) * reach,
        rng.range(0.5, 0.85),
        rng.range(0.7, 1.15),
        out,
      );
    });
  }
  // Beds on the terrace, and climbers at every second foot of the lattice
  for (let i = 0; i < STEM.bars; i++) {
    const [x, , z] = barAt(i, 1, 0);
    const a = Math.atan2(z, x);
    if (d.lod < 2 && Math.abs(Math.cos(a) + 1) > 0.12) {
      const [px, pz] = [Math.cos(a) * 6.05, Math.sin(a) * 6.05];
      shell(d);
      lathe(
        d,
        px,
        pz,
        [
          [0.5, FOOT - 0.01],
          [0.62, FOOT + 0.16],
          [0.6, FOOT + 0.2],
          [0.53, FOOT + 0.19],
        ],
        d.by(24, 10, 5, 5),
        { plain: true },
      );
      soil(d);
      lathe(
        d,
        px,
        pz,
        [
          [0.555, FOOT + 0.186],
          [0.01, FOOT + 0.2],
        ],
        d.by(18, 8, 5, 5),
      );
      wreath(d, rng, BEDS[i % BEDS.length]!, px, FOOT + 0.18, pz, 0.3, 5, 0.3);
      const [bx, by, bz] = barAt(i, 1, 0.1);
      const kind = i % 3 === 0 ? 'bougainvillea' : 'ivy';
      grow(
        d,
        rng,
        kind,
        bx * 1.02,
        by - 3.4,
        bz * 1.02,
        0.9,
        rng.range(1.2, 1.7),
        Math.atan2(bz, bx),
      );
    }
  }
}

export interface PortModel {
  mesh: SurfaceMesh;
  plants: PlantPlacement[];
}

/** The whole sky port. `lod` 0 is for whoever stands on it, 2 for the skyline. */
export function buildPort(ground: number, lod: 0 | 1 | 2): PortModel {
  const out = new SurfaceBuilder();
  const plants: PlantPlacement[] = [];
  out.plants = plants;
  const d = new Draft(out, lod, PORT.x, ground, PORT.z, PORT.angle);
  terrace(d);
  stem(d);
  calyx(d);
  deck(d);
  rails(d);
  kiosk(d, FOOT, -1);
  kiosk(d, HIGH, 1);
  for (const [x, z] of LAMPS) lamp(d, x, z, HIGH, 2.8);
  for (const { x, z } of LEAVES) canopy(d, x, z, (z + 20) / 40);
  BENCHES.forEach(({ x, z, look, half }, i) => {
    const at = onPort(ground, x, HIGH, z);
    bench(new Draft(out, lod, at.x, at.y, at.z, PORT.angle + look), half, 0.2 + i * 0.3);
  });
  for (const [x, z] of ISLANDS) island(d, x, z, (z + 20) / 40);
  telescope(d);
  jetty(d);
  mast(d);
  gantry(d);
  totem(d);
  gardens(d);
  return { mesh: out.build(), plants };
}

/** The leaf that closes the way to the gangway. It sinks into the deck when a ship is there. */
export function buildBarrier(ground: number): SurfaceMesh {
  const out = new SurfaceBuilder();
  const d = new Draft(out, 0, PORT.x, ground, PORT.z, PORT.angle);
  const x = EDGE - 0.16;
  wood(d, 0.4);
  d.tube(
    [
      [x, HIGH + RAIL - 0.03, -PASS + 0.02],
      [x, HIGH + RAIL - 0.03, 0],
      [x, HIGH + RAIL - 0.03, PASS - 0.02],
    ],
    0.05,
    10,
    0.6,
  );
  brass(d);
  d.tube(
    [
      [x, HIGH + 0.12, -PASS + 0.02],
      [x, HIGH + 0.12, 0],
      [x, HIGH + 0.12, PASS - 0.02],
    ],
    0.016,
    6,
  );
  for (let i = 0; i <= 12; i++) {
    const z = -PASS + 0.04 + ((PASS - 0.04) * 2 * i) / 12;
    d.tube(
      [
        [x, HIGH - 0.02, z],
        [x, HIGH + 0.5, z * 0.92],
        [x, HIGH + RAIL - 0.07, z],
      ],
      i % 12 === 0 ? 0.022 : 0.01,
      5,
    );
  }
  return out.build();
}
