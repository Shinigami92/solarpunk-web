import type { Vec3 } from '../surface.ts';
import type { Draft, Tint } from '../towers/draft.ts';
import { lerp } from '../random.ts';
import {
  arc,
  ball,
  bar,
  curve,
  drawLeaf,
  hoop,
  lathe,
  line,
  sweep,
  TAU,
  type Profile,
} from '../street/shapes.ts';
import { BENCHES } from './folk.ts';
import { annulus, bench, cradle, socket } from './island.ts';
import { lampsOf, SKY } from './layout.ts';
import { rod } from './rod.ts';

/** The garden at the end of the tether, in its own frame. */

const WHITE: Tint = [0.95, 0.93, 0.88];
const PEARL: Tint = [0.85, 0.9, 0.92];
const SAND: Tint = [0.97, 0.92, 0.82];
const OAK: Tint = [0.86, 0.74, 0.6];
const WARM: Tint = [1, 0.72, 0.36];
const SEA: Tint = [0.42, 0.95, 0.9];

const { hub, inner, outer, bridge, bridges, lookout, bed } = SKY;
/** Half of the width of the boards between the ring way and the lookout. */
const THRESHOLD = 3.2;
/** The way through the garden lies between these radii. */
export const PATH = { from: 27.3, to: 31.7 } as const;

/** Part of a sphere that closes a round floor: radius of its foot and its height. */
interface Dome {
  x: number;
  z: number;
  foot: number;
  tall: number;
  /** Radius of the sphere and height of its middle. */
  r: number;
  y: number;
}
const BASE = 0.08;
/** Half of the angle in which the ring opens to the lookout, and the lookout to the ring. */
const GAP = 0.2;
const OPEN = 1;
const dome = (x: number, z: number, foot: number, tall: number): Dome => {
  const r = (foot * foot + tall * tall) / (2 * tall);
  return { x, z, foot, tall, r, y: BASE + tall - r };
};
export const GREAT = dome(0, 0, outer + 1.1, 21);
export const SMALL = dome(lookout.x, lookout.z, lookout.r + 0.35, 7.2);

/** Point on a dome: angle, and share of the way from the foot to the top. */
function onDome({ x, z, r, y, foot }: Dome, angle: number, t: number): Vec3 {
  const low = Math.asin(foot / r);
  const a = low * (1 - t);
  return [
    x + Math.cos(angle) * Math.sin(a) * r,
    y + Math.cos(a) * r,
    z + Math.sin(angle) * Math.sin(a) * r,
  ];
}

const within = ({ x, y, z, r }: Dome, p: Vec3): boolean =>
  Math.hypot(p[0] - x, p[1] - y, p[2] - z) < r;

/** Ribs in two families of spirals, like the seeds of a sunflower. They end where the domes meet. */
function ribs(d: Draft, one: Dome, other: Dome, count: number, twist: number, thick: number): void {
  const steps = d.by(48, 30, 16, 10);
  d.use('ceramic', WHITE, 0.08, 0.4);
  for (const way of [-1, 1])
    for (let k = 0; k < count; k++) {
      const start = (k / count) * TAU;
      let run: Vec3[] = [];
      const draw = (): void => {
        if (run.length > 1) d.tube(run, thick, d.by(7, 5, 4, 3));
        run = [];
      };
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * 0.93;
        const p = onDome(one, start + way * twist * t ** 1.3, t);
        if (within(other, p)) draw();
        else run.push(p);
      }
      draw();
    }
}

/** Where both domes meet is a flat circle. */
function arch(d: Draft): void {
  const [a, b] = [GREAT, SMALL];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const far = Math.hypot(dx, dy);
  const along = (far * far + a.r * a.r - b.r * b.r) / (2 * far);
  const wide = Math.sqrt(a.r * a.r - along * along);
  const [ux, uy] = [dx / far, dy / far];
  const seam: Vec3[] = [];
  for (let i = 0; i <= 64; i++) {
    const s = (i / 64) * TAU - Math.PI / 2;
    const p: Vec3 = [
      a.x + ux * along - uy * Math.sin(s) * wide * -1,
      a.y + uy * along - ux * Math.sin(s) * wide,
      Math.cos(s) * wide,
    ];
    if (p[1] > BASE - 0.3) seam.push(p);
  }
  // The visible part is one piece that begins and ends at the floor.
  const cut = seam.findIndex(
    (p, i) => i > 0 && Math.hypot(p[0] - seam[i - 1]![0], p[2] - seam[i - 1]![2]) > 3,
  );
  const whole = cut > 0 ? [...seam.slice(cut), ...seam.slice(0, cut)] : seam;
  d.use('ceramic', WHITE, 0.08, 0.4);
  d.tube(whole, 0.2, d.by(10, 7, 5, 4));
  d.use('lightline', WARM, 0, 0.4);
  d.tube(
    whole.map(([x, y, z]): Vec3 => [x + 0.2, y - 0.1, z]),
    0.035,
    4,
  );
}

function rail(d: Draft, r: number, from: number, to: number, x = 0, z = 0): void {
  const steps = Math.max(3, Math.round(((to - from) * r) / d.by(0.9, 1.6, 4, 8)));
  const at = (t: number, up: number): Vec3 => {
    const a = lerp(from, to, t);
    return [x + Math.cos(a) * r, up, z + Math.sin(a) * r];
  };
  const path = (up: number): Vec3[] =>
    Array.from({ length: steps + 1 }, (_, i) => at(i / steps, up));
  d.use('timber', OAK, 0.2, 0.4);
  d.tube(path(1.06), 0.055, d.by(8, 5, 4, 3), 0.75);
  d.use('lightline', WARM, 0, 0.6);
  d.tube(path(0.985), 0.015, 4);
  d.use('ceramic', WHITE, 0.1, 0.4);
  const posts = Math.max(1, Math.round(((to - from) * r) / 2.1));
  for (let i = 0; i <= posts; i++)
    d.tube([at(i / posts, 0), at(i / posts, 1.05)], 0.028, d.by(6, 4, 3, 3));
  if (d.lod > 0) return;
  d.use('brass', [1, 0.93, 0.78], 0.15, 0.4);
  for (const up of [0.3, 0.53, 0.76]) d.tube(path(up), 0.01, 4);
}

/** Angle between two directions. */
const aside = (a: number, b: number): number =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Angles of a circle that are left when the bridges have taken theirs. */
const between = (
  r: number,
  gaps: readonly (readonly [at: number, half: number])[],
): [number, number][] => {
  const sorted = gaps
    .map(([at, half]) => [((at % TAU) + TAU) % TAU, half / r] as const)
    .toSorted((a, b) => a[0] - b[0]);
  return sorted.map(([at, half], i) => {
    const next = sorted[(i + 1) % sorted.length]!;
    const end = next[0] + (i + 1 === sorted.length ? TAU : 0);
    return [at + half, end - next[1]];
  });
};

function floors(d: Draft): void {
  const sides = d.by(160, 90, 44, 24);
  // Hub
  d.use('paving', SAND, 0.12, 0.4);
  annulus(d, 3, hub, 0, d.by(72, 44, 22, 14), { rows: 2 });
  d.use('mosaic', [0.7, 0.88, 0.92], 0.1, 0.4);
  annulus(d, 11.1, 11.5, 0.008, d.by(72, 44, 22, 14));
  d.use('lightline', WARM, 0, 0.4);
  annulus(d, 11.5, 11.58, 0.012, d.by(72, 44, 22, 14));
  // Ring garden: beds on both sides of a wooden way
  d.use('planter', [0.8, 0.95, 0.62], 0.35, 0.5);
  annulus(d, inner + 0.4, PATH.from, 0.01, sides);
  annulus(d, PATH.to, outer - 0.5, 0.01, sides);
  d.use('ceramic', [0.2, 0.2, 0.2], 0.3, 0.4);
  annulusAt(d, 0, 0, PATH.from, PATH.to, 0.012, sides);
  // Three boards of the texture on each strip, a little wider at the outside than at the inside.
  const wide = 0.42;
  const planks = Math.round((TAU * (PATH.from + PATH.to)) / 2 / (wide * d.by(1, 2, 7, 18)));
  for (let i = 0; i < planks; i++) {
    const wave = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    d.use(
      'timber',
      [OAK[0] * (0.88 + wave * 0.18), OAK[1] * (0.88 + wave * 0.18), OAK[2] * (0.88 + wave * 0.16)],
      0.04,
      wave,
    );
    d.grid(1, 1, false, (k, j, p) => {
      const a = ((i + k) / planks) * TAU;
      const r = j ? PATH.to : PATH.from;
      p[0] = Math.cos(a) * r;
      p[1] = 0.03;
      p[2] = Math.sin(a) * r;
      p[3] = k * wide * d.by(1, 2, 7, 18);
      p[4] = r + wave * 2;
    });
  }
  d.use('limestone', SAND, 0.2, 0.4);
  // The curbs leave the ways to the bridges and to the lookout open.
  const kerb = (r: number, gaps: Parameters<typeof between>[1], profile: Profile): void => {
    for (const [from, to] of between(r, gaps))
      sweep(d, arc(0, 0, r, from, to), Math.ceil((sides * (to - from)) / TAU), profile);
  };
  const landings = bridges.map((a) => [a, bridge + 0.09] as const);
  const door = [[Math.PI, THRESHOLD + 0.09]] as const;
  kerb(PATH.from, landings, bar(-0.09, 0.09, -0.02, 0.1));
  kerb(PATH.to, door, bar(-0.09, 0.09, -0.02, 0.1));
  d.use('lightline', WARM, 0, 0.4);
  kerb(PATH.from + 0.12, landings, bar(-0.018, 0.018, 0, 0.055));
  kerb(PATH.to - 0.12, door, bar(-0.018, 0.018, 0, 0.055));

  // Boards from the bridges and from the lookout to the ring way
  const landing = (a: number, half: number, near: (off: number) => number): void => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const far = (off: number): number =>
      Math.sqrt((near(0) < PATH.from ? PATH.from : PATH.to) ** 2 - off * off);
    const n = d.by(12, 8, 4, 2);
    d.use('timber', OAK, 0.18, 0.4);
    d.grid(n, 1, false, (i, j, p) => {
      const off = lerp(-half, half, i / n);
      const [r0, r1] = [near(off), far(off)].toSorted((x, y) => x - y) as [number, number];
      const r = j ? r1 : r0;
      p[0] = c * r - s * off;
      p[1] = 0.034;
      p[2] = s * r + c * off;
      p[3] = off;
      p[4] = r;
    });
    for (const side of [-1, 1]) {
      const off = side * half;
      const [r0, r1] = [near(off), far(off)];
      const [x0, z0] = [c * r0 - s * off, s * r0 + c * off];
      const [x1, z1] = [c * r1 - s * off, s * r1 + c * off];
      d.use('limestone', SAND, 0.2, 0.4);
      sweep(d, line(x0, z0, x1, z1), 1, bar(-0.09, 0.09, -0.02, 0.1));
    }
  };
  for (const a of bridges) landing(a, bridge, () => inner + 0.62);
  landing(Math.PI, THRESHOLD, (off) => -lookout.x - Math.sqrt((lookout.r + 0.06) ** 2 - off * off));
}

/** The arched ways from the hub to the ring. */
function ways(d: Draft): void {
  const rows = d.by(20, 12, 6, 3);
  for (const angle of bridges) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const high = (r: number): number =>
      Math.sin(Math.min(1, Math.max(0, (r - hub) / (inner - hub))) * Math.PI) * 0.3 + 0.02;
    const at = (r: number, off: number, up: number): Vec3 => [
      c * r - s * off,
      high(r) + up,
      s * r + c * off,
    ];
    const slab = (up: number, flip: boolean): void =>
      d.grid(1, rows, false, (i, j, p) => {
        const r = lerp(hub - 0.7, inner + 0.7, j / rows);
        const off = lerp(flip ? -bridge : bridge, flip ? bridge : -bridge, i);
        const [x, y, z] = at(r, off, up);
        p[0] = x;
        p[1] = y;
        p[2] = z;
        p[3] = off;
        p[4] = r;
      });
    d.use('timber', OAK, 0.18, 0.4);
    slab(0, true);
    d.use('ceramic', PEARL, 0.1, 0.4);
    slab(-0.3, false);
    for (const side of [-1, 1]) {
      const off = side * (bridge + 0.04);
      const path = (up: number): Vec3[] =>
        Array.from({ length: rows + 1 }, (_, k) =>
          at(lerp(hub - 0.4, inner + 0.4, k / rows), off, up),
        );
      d.use('ceramic', WHITE, 0.1, 0.4);
      d.tube(path(-0.14), 0.2, d.by(8, 6, 4, 3));
      d.use('timber', OAK, 0.2, 0.4);
      d.tube(path(1.02), 0.05, d.by(8, 5, 4, 3), 0.75);
      d.use('lightline', WARM, 0, 0.4);
      d.tube(path(0.95), 0.015, 4);
      d.use('ceramic', WHITE, 0.1, 0.4);
      for (let k = 0; k <= 5; k++) {
        const r = lerp(hub - 0.4, inner + 0.4, k / 5);
        d.tube([at(r, off, 0), at(r, off, 1.02)], 0.026, 6);
      }
      if (d.lod > 0) continue;
      d.use('brass', [1, 0.93, 0.78], 0.15, 0.4);
      for (const up of [0.36, 0.66]) d.tube(path(up), 0.01, 4);
    }
  }
}

/** Everything that is seen when the climber comes from below. */
function hull(d: Draft): void {
  const sides = d.by(128, 80, 40, 24);
  d.use('ceramic', WHITE, 0.1, 0.3);
  lathe(
    d,
    0,
    0,
    [
      [inner + 0.1, -0.9],
      [24.6, -2.3],
      [28, -3.2],
      [32, -3.1],
      [35.4, -2],
      [37.2, -0.5],
    ],
    sides,
  );
  // The rim leaves the way to the lookout open.
  sweep(
    d,
    arc(0, 0, outer, Math.PI + GAP, Math.PI * 3 - GAP),
    sides,
    [
      [1.25, -0.2],
      [1.3, 0],
      [1, 0.12],
      [0, 0.14],
      [-0.4, 0.1],
      [-0.5, 0],
    ],
    { sharp: false },
  );
  d.use('lightline', SEA, 0, 0.3);
  lathe(
    d,
    0,
    0,
    [
      [37.2, -0.5],
      [37.28, -0.35],
      [37.25, -0.2],
    ],
    sides,
  );
  d.use('lightline', WARM, 0, 0.3);
  for (const [r, y] of [
    [26.2, -2.86],
    [33.8, -2.68],
  ] as const)
    d.tube(hoop(0, y, 0, r, sides), 0.09, 4);
  // Inner side of the ring
  d.use('ceramic', WHITE, 0.1, 0.3);
  const face: Profile = [
    [0.5, 0.02],
    [0.44, 0.14],
    [0.1, 0.16],
    [-0.2, 0.04],
    [-0.24, -0.5],
    [0.1, -0.9],
  ];
  d.grid(sides, face.length - 1, true, (i, j, p) => {
    const a = -(i / sides) * TAU;
    const [o, y] = face[j]!;
    p[0] = Math.cos(a) * (inner + o);
    // Below the ends of the bridges there is no kerb.
    p[1] = bridges.some((way) => aside(a, way) * inner < bridge + 0.1 + (TAU * inner) / sides)
      ? Math.min(y, -0.03)
      : y;
    p[2] = Math.sin(a) * (inner + o);
    p[3] = a * inner;
    p[4] = j * 0.4;
  });
  // Hub
  lathe(
    d,
    0,
    0,
    [
      [3.4, -14],
      [3.9, -9.5],
      [6.2, -5.4],
      [10.6, -2.4],
      [13.2, -0.9],
      [13.8, -0.1],
      [13.5, -0.02],
      [12.9, -0.01],
    ],
    d.by(72, 44, 22, 14),
  );
  // Its rim is open where the bridges begin.
  for (const [from, to] of between(
    13.3,
    bridges.map((a) => [a, bridge + 0.12] as const),
  ))
    sweep(
      d,
      arc(0, 0, 13.3, from, to),
      d.by(24, 15, 7, 5),
      [
        [0.5, -0.12],
        [0.48, 0.2],
        [0.36, 0.37],
        [0.1, 0.43],
        [-0.18, 0.38],
        [-0.36, 0.2],
        [-0.4, 0],
      ],
      { sharp: false },
    );
  d.use('lightline', WARM, 0, 0.3);
  d.tube(hoop(0, -5.36, 0, 6.3, d.by(72, 44, 22, 14)), 0.08, 4);
  d.tube(hoop(0, -1.5, 0, 12.2, d.by(72, 44, 22, 14)), 0.06, 4);
  // Struts between hub and ring below the bridges
  d.use('ceramic', PEARL, 0.1, 0.3);
  for (let i = 0; i < 9; i++) {
    const a = bridges[0]! + (i / 9) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    rod(
      d,
      curve(
        [
          [c * 5.4, -6.4, s * 5.4],
          [c * 14, -4.4, s * 14],
          [c * 24.4, -2.2, s * 24.4],
        ],
        d.by(14, 8, 5, 3),
      ),
      0.24,
      d.by(8, 6, 4, 3),
    );
  }
  // The lookout is a round balcony of its own.
  const { x, z, r } = lookout;
  d.use('ceramic', WHITE, 0.1, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [5.1, -0.55],
      [5.4, -0.95],
      [5.6, -0.55],
      [5.5, 0.02],
    ],
    d.by(64, 40, 20, 12),
  );
  sweep(
    d,
    arc(x, z, r, OPEN, TAU - OPEN),
    d.by(72, 44, 22, 14),
    [
      // A slim rim, because the view through the floor is what people come for.
      [-0.2, -0.14],
      [0.06, -0.4],
      [0.34, -0.26],
      [0.38, 0],
      [0.2, 0.1],
      [-0.1, 0.1],
      [-0.2, 0.04],
      [-0.2, -0.14],
    ],
    { sharp: false },
  );
  d.use('lightline', SEA, 0, 0.3);
  d.tube(hoop(x, -0.1, z, r + 0.4, d.by(72, 44, 22, 14)), 0.03, 4);
  d.use('ceramic', WHITE, 0.1, 0.3);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    d.tube(
      [
        [x + c * 5.4, -0.4, z + s * 5.4],
        [x + c * (r + 0.05), -0.25, z + s * (r + 0.05)],
      ],
      0.13,
      d.by(8, 6, 4, 3),
    );
  }
}

/** Floor of the lookout. Its outer part is glass, see `buildSkyGlass`. */
function balcony(d: Draft): void {
  const { x, z } = lookout;
  const rows = d.by(39, 18, 9, 5);
  const r = 5.45;
  for (let i = 0; i < rows; i++) {
    const [a, b] = [lerp(-r, r, i / rows), lerp(-r, r, (i + 1) / rows)];
    const wa = Math.sqrt(Math.max(0.01, r * r - a * a));
    const wb = Math.sqrt(Math.max(0.01, r * r - b * b));
    const wave = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
    d.use(
      'timber',
      [OAK[0] * (0.88 + wave * 0.18), OAK[1] * (0.88 + wave * 0.18), OAK[2] * (0.88 + wave * 0.16)],
      0.04,
      wave,
    );
    d.quad(
      [x - wa, 0.045, z + a],
      [x - wb, 0.045, z + b],
      [x + wb, 0.045, z + b],
      [x + wa, 0.045, z + a],
    );
  }
  // Wide threshold between the lookout and the garden
  const deep = d.by(14, 8, 4, 2);
  for (let k = 0; k < deep; k++) {
    const [r0, r1] = [
      lerp(5.4, lookout.r + 0.12, k / deep),
      lerp(5.4, lookout.r + 0.12, (k + 1) / deep),
    ];
    d.use(
      'timber',
      [
        OAK[0] * (0.9 + (k % 3) * 0.06),
        OAK[1] * (0.9 + (k % 3) * 0.06),
        OAK[2] * (0.9 + (k % 3) * 0.05),
      ],
      0.04,
      (k * 0.37) % 1,
    );
    d.grid(d.by(24, 14, 7, 4), 1, false, (i, j, p) => {
      const n = d.by(24, 14, 7, 4);
      const a = lerp(OPEN + 0.03, -OPEN - 0.03, i / n);
      const at = j ? r0 : r1;
      p[0] = x + Math.cos(a) * at;
      p[1] = 0.036;
      p[2] = z + Math.sin(a) * at;
      p[3] = at;
      p[4] = a * at;
    });
  }
  d.use('lightline', WARM, 0, 0.4);
  d.tube(hoop(x, 0.04, z, r + 0.05, d.by(64, 40, 20, 12)), 0.025, 4);
  d.use('ceramic', [0.2, 0.2, 0.2], 0.3, 0.4);
  annulusAt(d, x, z, 0, r - 0.05, 0.02, 48);
  // The bed for the last seed
  d.use('ceramic', WHITE, 0.08, 0.4);
  const sides = d.by(48, 28, 14, 10);
  lathe(
    d,
    bed.x,
    bed.z,
    [
      [bed.r + 0.02, 0.04],
      [bed.r + 0.1, 0.16],
      [bed.r + 0.04, 0.4],
      [bed.r - 0.1, 0.46],
      [bed.r - 0.2, 0.4],
      [bed.r - 0.22, 0.28],
    ],
    sides,
  );
  d.use('brass', [1, 0.93, 0.78], 0.15, 0.4);
  d.tube(hoop(bed.x, 0.2, bed.z, bed.r + 0.11, sides), 0.022, 5);
  // Raked soil, a little higher in the middle
  d.use('earth', [0.62, 0.52, 0.44], 0.1, 0.6);
  const rakes = d.by(7, 4, 2, 1);
  d.grid(sides, rakes, false, (i, j, p) => {
    const turn = -(i / sides) * TAU;
    const t = j / rakes;
    const wide = Math.max(0.001, (bed.r - 0.18) * (1 - t));
    p[0] = bed.x + Math.cos(turn) * wide;
    p[1] = 0.34 + Math.sin((t * Math.PI) / 2) * 0.09 + (j % 2) * 0.012;
    p[2] = bed.z + Math.sin(turn) * wide;
    p[3] = p[0];
    p[4] = p[2];
  });
}

/** A dark floor below the boards, so that no light comes through their joints. */
function annulusAt(
  d: Draft,
  x: number,
  z: number,
  r0: number,
  r1: number,
  y: number,
  steps: number,
): void {
  d.grid(steps, 1, false, (i, j, p) => {
    const a = -(i / steps) * TAU;
    const r = j ? r0 : r1;
    p[0] = x + Math.cos(a) * r;
    p[1] = y;
    p[2] = z + Math.sin(a) * r;
  });
}

function lamp(d: Draft, x: number, z: number): void {
  d.use('ceramic', WHITE, 0.1, 0.4);
  lathe(
    d,
    x,
    z,
    [
      [0.12, 0],
      [0.09, 0.08],
      [0.035, 0.2],
      [0.03, 0.86],
      [0.09, 0.94],
    ],
    d.by(12, 8, 5, 4),
    { plain: true },
  );
  d.use('emissive', [1, 0.78, 0.48], 0.1, 0.85);
  ball(d, x, 1.05, z, 0.14, d.by(14, 9, 6, 4));
}

/** Solar petals high above the dome, where the tether goes on to its counterweight. */
function blossom(d: Draft): void {
  const y = 44;
  const count = 12;
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) / count) * TAU;
    drawLeaf(
      d,
      {
        x: Math.cos(a) * 3,
        y,
        z: Math.sin(a) * 3,
        angle: a,
        length: 46,
        width: 17,
        rise: 6,
        tip: 2.5,
        cup: 0.1,
      },
      d.by(12, 8, 4, 2),
      d.by(22, 12, 6, 4),
      0.16,
      () => d.use('solar', [0.85, 0.92, 1], 0.05, 0.1 + i * 0.07),
      () => d.use('ceramic', PEARL, 0.1, 0.5),
    );
    d.use('lightline', i % 2 ? WARM : SEA, 0, i * 0.08);
    d.tube(
      Array.from({ length: 13 }, (_, k): Vec3 => {
        const t = 0.03 + (k / 12) * 0.94;
        const up = t * (4 * 6 - 2.5) + t * t * (2 * 2.5 - 4 * 6);
        return [Math.cos(a) * (3 + t * 46), y + up - 0.25, Math.sin(a) * (3 + t * 46)];
      }),
      0.08,
      4,
    );
  }
  d.use('ceramic', WHITE, 0.1, 0.4);
  lathe(
    d,
    0,
    0,
    [
      [1.6, 34],
      [2.2, 38],
      [4.6, 43],
      [5.2, 45.5],
      [3.4, 48],
      [1.6, 52],
    ],
    d.by(40, 24, 12, 8),
  );
}

export function buildSky(d: Draft): void {
  hull(d);
  floors(d);
  ways(d);
  balcony(d);
  socket(d, 0);
  cradle(d, 0);
  for (const [from, to] of between(
    hub - 0.5,
    bridges.map((a) => [a, bridge + 0.1] as const),
  ))
    rail(d, hub - 0.5, from, to);
  for (const [from, to] of between(
    inner + 0.4,
    bridges.map((a) => [a, bridge + 0.1] as const),
  ))
    rail(d, inner + 0.4, from, to);
  const open = 7.6 / outer;
  rail(d, outer - 0.55, Math.PI + open, Math.PI * 3 - open);
  rail(d, lookout.r - 0.02, Math.PI - 2.02, Math.PI + 2.02, lookout.x, lookout.z);
  ribs(d, GREAT, SMALL, 14, 1.25, 0.1);
  ribs(d, SMALL, GREAT, 9, 1.1, 0.06);
  arch(d);
  d.use('ceramic', WHITE, 0.08, 0.4);
  lathe(
    d,
    0,
    0,
    [
      [1.5, 21],
      [4.4, 21.1],
      [4.2, 21.7],
      [2.6, 22.3],
      [1.7, 23.2],
      [1.6, 34],
    ],
    d.by(40, 24, 12, 8),
  );
  blossom(d);
  if (d.lod > 1) return;
  for (const { x, z } of lampsOf('sky')) lamp(d, x, z);
  for (const { place, x, y, z, turn } of BENCHES) if (place === 'sky') bench(d, x, y, z, turn);
}

/** All glass of the garden: both domes and the floors through which the earth is seen. */
export function buildSkyGlass(d: Draft): void {
  d.use('glass', [1, 1, 1], 0, 0.5);
  const cap = (one: Dome, other: Dome, around: number, rows: number): void => {
    for (let k = 0; k < around; k++) {
      const [a, b] = [(k / around) * TAU, ((k + 1) / around) * TAU];
      // Columns end where the other dome begins.
      const free = (t: number): boolean => !within(other, onDome(one, (a + b) / 2, t));
      for (let j = 0; j < rows; j++) {
        if (!free((j + 0.5) / rows)) continue;
        d.grid(1, 1, false, (i, n, p) => {
          const [x, y, z] = onDome(one, i ? a : b, (j + n) / rows);
          p[0] = x;
          p[1] = y;
          p[2] = z;
        });
      }
    }
  };
  cap(GREAT, SMALL, 72, 22);
  cap(SMALL, GREAT, 48, 16);
  annulus(d, hub, inner + 0.3, -0.42, 72);
  const ring = 48;
  d.grid(ring, 1, false, (i, j, p) => {
    const a = lerp(TAU - OPEN, OPEN, i / ring);
    const r = j ? 5.4 : lookout.r - 0.15;
    p[0] = lookout.x + Math.cos(a) * r;
    p[1] = 0.03;
    p[2] = lookout.z + Math.sin(a) * r;
  });
}
