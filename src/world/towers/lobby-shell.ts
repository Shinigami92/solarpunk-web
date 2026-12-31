import type { Paint } from '../architecture/elements.ts';
import { rod, slab } from '../street/craft.ts';
import { glow, warmLine } from '../street/kinds.ts';
import { sweep, type Path, type Profile } from '../street/shapes.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from './draft.ts';
import { GATE, glazing, HEAD, SILL, TRANSOM, type Hall } from './lobby.ts';
import { locate, spot } from './shape.ts';

/** What closes a hall: bars and sill of the glass, the gate, and the wall of the core. */

export const paintWith = (d: Draft, { name, color, wear }: Paint, seed = 0.4, open = 1): void =>
  void d.use(name, color, wear, seed, open);

const s = spot();

/** Bars, sills and the gate, seen from the street and from the inside. */
export function drawGlazing(d: Draft, hall: Hall, bars: Paint, stone: Paint): void {
  const { glass, x1, height } = hall;
  const { runs } = glazing(hall);
  for (const run of runs) {
    // Round corners need more steps than the panes between them.
    const fine = run.flatMap((q, i) => {
      const next = run[i + 1];
      if (next === undefined) return [q];
      const bent = Math.floor((q + next) / 2) % 2 === 1;
      return bent ? [q, q + (next - q) / 3, q + ((next - q) * 2) / 3] : [q];
    });
    const path: Path = (t) => {
      const at = Math.min(1, Math.max(0, t)) * (fine.length - 1);
      const k = Math.min(fine.length - 2, Math.floor(at));
      const p = locate(glass, fine[k]! + (fine[k + 1]! - fine[k]!) * (at - k), 0, s);
      return [p.x, p.z];
    };
    const along = (profile: Profile): void => sweep(d, path, fine.length - 1, profile);
    paintWith(d, stone);
    along([
      [0.13, -0.05],
      [0.13, SILL - 0.03],
      [0.1, SILL],
      [-0.13, SILL],
      [-0.16, SILL - 0.03],
      [-0.16, 0],
    ]);
    along([
      [0.12, height - 0.16],
      [0.12, HEAD],
      [-0.18, HEAD],
      [-0.18, height - 0.16],
      [0.12, height - 0.16],
    ]);
    paintWith(d, bars);
    along([
      [0.05, TRANSOM],
      [0.05, TRANSOM + 0.07],
      [-0.05, TRANSOM + 0.07],
      [-0.05, TRANSOM],
      [0.05, TRANSOM],
    ]);
    for (const q of run.slice(1, -1)) {
      const { x, z, nx, nz } = locate(glass, q, 0, s);
      slab(d, x, SILL - 0.01, z, 0.085, height - 0.1, 0.026, Math.atan2(nz, nx), { bevel: 0 });
    }
  }
  // Two strong posts at the ends of the core hide where the glass goes on behind it.
  paintWith(d, stone);
  for (const side of [-1, 1])
    slab(d, hall.x0 - 0.02, -0.05, side * (hall.half - 0.02), 0.2, HEAD, 0.2, 0, { bevel: 0.03 });

  gate(d, hall, bars);
  // A line of light runs below the head of the glass.
  warmLine(d);
  for (const side of [-1, 1])
    d.tube(
      [
        [x1 - 0.23, height - 0.2, side * GATE.half],
        [x1 - 0.23, height - 0.2, side * (hall.half - glass.corner)],
      ],
      0.014,
      4,
    );
}

/** Posts, the glass above, and the two leaves that stand open behind the panes beside them. */
function gate(d: Draft, { x1, height }: Hall, bars: Paint): void {
  const { half, door } = GATE;
  paintWith(d, bars);
  for (const side of [-1, 1]) {
    slab(d, x1, -0.05, side * (half + 0.05), 0.12, height - 0.1, 0.055, 0, { bevel: 0.012 });
    // Fanlight
    for (const at of [0.23, 0.68])
      slab(d, x1, door + 0.1, side * half * at, 0.045, height - 0.1, 0.02);
  }
  // Header that carries the rail of the doors
  slab(d, x1 - 0.06, door, 0, 0.17, door + 0.12, half + 1.95, 0, { bevel: 0.015 });
  slab(d, x1, GATE.high, 0, 0.045, GATE.high + 0.05, half);
  warmLine(d);
  d.tube(
    [
      [x1 - 0.1, door - 0.012, -half + 0.05],
      [x1 - 0.1, door - 0.012, half - 0.05],
    ],
    0.016,
    4,
  );
  const x = x1 - 0.17;
  for (const side of [-1, 1]) {
    const [a, b] = [side * (half + 0.04), side * (half + 1.88)];
    const middle = (a + b) / 2;
    const wide = Math.abs(b - a) / 2;
    paintWith(d, bars);
    for (const z of [a, b]) slab(d, x, 0.02, z, 0.03, door - 0.01, 0.045);
    for (const [y0, y1] of [
      [0.02, 0.2],
      [1.02, 1.07],
      [door - 0.1, door - 0.01],
    ] as const)
      slab(d, x, y0, middle, 0.026, y1, wide);
    const z = a + side * 0.17;
    rod(d, [x - 0.075, 0.75, z], [x - 0.075, 1.9, z], 0.018, 8);
    for (const y of [0.85, 1.8]) rod(d, [x, y, z], [x - 0.075, y, z], 0.01, 6);
  }
}

/** Height of the arch around the lift at a distance from its middle. */
export const NICHE = { half: 1.52, spring: 2.5, high: 4, deep: 0.62 } as const;
const archAt = (z: number): number => {
  const t = Math.min(1, Math.abs(z) / NICHE.half);
  return NICHE.spring + (NICHE.high - NICHE.spring) * Math.sqrt(1 - t ** 2.2);
};

/** Wall of the core with the arch behind the lift. */
export function drawCore(
  d: Draft,
  hall: Hall,
  wall: Paint,
  niche: Paint,
  frame: Paint,
  skirting: Paint,
): void {
  const { x0, half, height } = hall;
  const flat = (a: number, b: number, low: number, high: number): void => {
    // Seen from the street, z runs to the left.
    d.quad([x0, low, b], [x0, low, a], [x0, high, a], [x0, high, b], -b, low);
  };
  paintWith(d, wall);
  flat(-half, -NICHE.half, 0, height);
  flat(NICHE.half, half, 0, height);
  const steps = 28;
  const zs = Array.from(
    { length: steps + 1 },
    (_, i) => -NICHE.half * Math.cos((i / steps) * Math.PI),
  );
  d.grid(steps, 1, false, (i, j, p) => {
    const z = -zs[i]!;
    p[0] = x0;
    p[1] = j ? height : archAt(z);
    p[2] = z;
    p[3] = -z;
    p[4] = p[1]!;
  });
  // The niche: its back, and the band between both
  const back = x0 - NICHE.deep;
  paintWith(d, niche, 0.3);
  d.grid(steps, 1, false, (i, j, p) => {
    const z = -zs[i]!;
    p[0] = back;
    p[1] = j ? archAt(z) : 0;
    p[2] = z;
    p[3] = -z;
    p[4] = p[1]!;
  });
  const rim = (r: number, x: number): Vec3[] => {
    const points = zs.map((z): Vec3 => [x, archAt(z) + r * 0.9, z * (1 + r / NICHE.half)]);
    return [[x, 0, -NICHE.half - r], ...points, [x, 0, NICHE.half + r]];
  };
  const line = rim(0, 0).toReversed();
  const run = [0];
  for (let i = 1; i < line.length; i++)
    run.push(
      run[i - 1]! + Math.hypot(line[i]![1] - line[i - 1]![1], line[i]![2] - line[i - 1]![2]),
    );
  paintWith(d, frame, 0.3);
  d.grid(line.length - 1, 1, false, (i, j, p) => {
    const [, y, z] = line[i]!;
    p[0] = j ? x0 : back;
    p[1] = y;
    p[2] = z;
    p[3] = p[0]!;
    p[4] = run[i]!;
  });
  d.tube(rim(0.07, x0 + 0.02), 0.1, 6);
  warmLine(d);
  d.tube(rim(-0.05, back + 0.07), 0.02, 4);

  paintWith(d, skirting);
  for (const side of [-1, 1])
    slab(
      d,
      x0 + 0.012,
      0,
      (side * (half + NICHE.half + 0.16)) / 2,
      0.014,
      0.14,
      (half - NICHE.half - 0.16) / 2,
      0,
      { bevel: 0.004 },
    );
}

/**
 * Behind the core and the ceiling, a second skin keeps the sun out. Nobody ever sees it. Only faces
 * that look away from the sun throw shadows, so it looks into the hall.
 */
export function drawSkin(d: Draft, { x0, x1, half, glass: { corner } }: Hall): void {
  d.use('plaster', [0.3, 0.3, 0.3], 0, 0.5);
  const b = x0 - NICHE.deep - 0.1;
  d.quad([b, -0.2, half], [b, -0.2, -half], [b, HEAD, -half], [b, HEAD, half]);
  // It stays below the gallery, also where the glass turns.
  const [bend, side] = [x1 - corner * 0.3, half - corner * 0.3];
  for (const [from, to, wide] of [
    [b, x1 - corner, half],
    [x1 - corner, bend, side],
    [bend, x1, half - corner],
  ] as const)
    d.quad([from, HEAD, -wide], [to, HEAD, -wide], [to, HEAD, wide], [from, HEAD, wide]);
}

/** Doors of the ordinary lifts beside the glass one, with a dial that shows the floor. */
export function liftDoors(
  d: Draft,
  hall: Hall,
  z: number,
  frame: Paint,
  leaf: Paint,
  floor: number,
): void {
  const { x0 } = hall;
  const [half, tall] = [0.62, 2.35];
  paintWith(d, frame, 0.6);
  for (const side of [-1, 1])
    slab(d, x0 + 0.05, 0, z + side * (half + 0.07), 0.07, tall + 0.14, 0.07, 0, { bevel: 0.015 });
  slab(d, x0 + 0.05, tall, z, 0.07, tall + 0.14, half + 0.14, 0, { bevel: 0.015 });
  slab(d, x0 + 0.04, 0, z, 0.1, 0.008, half + 0.02);
  for (const side of [-1, 1]) {
    paintWith(d, leaf, 0.3 + side * 0.1);
    slab(d, x0 + 0.015, 0.01, z + (side * half) / 2, 0.02, tall, half / 2 - 0.004);
    // Rays that rise from the foot of the gap, one half on each leaf
    paintWith(d, frame, 0.3);
    for (let k = 0; k < 5; k++) {
      const a = 0.16 + k * 0.29;
      const long = Math.min((half - 0.05) / Math.sin(a), (tall - 0.12) / Math.cos(a));
      const [sn, cs] = [Math.sin(a) * side, Math.cos(a)];
      const from = 0.16 + k * 0.03;
      d.tube(
        [
          [x0 + 0.036, 0.06 + cs * from, z + sn * from],
          [x0 + 0.036, 0.06 + cs * long, z + sn * long],
        ],
        0.008,
        4,
      );
    }
  }
  // Dial with a pointer
  const y = tall + 0.26;
  const r = 0.27;
  paintWith(d, frame, 0.3);
  d.tube(
    Array.from({ length: 17 }, (_, i): Vec3 => {
      const a = (i / 16) * Math.PI;
      return [x0 + 0.03, y + Math.sin(a) * r, z + Math.cos(a) * r];
    }),
    0.014,
    5,
  );
  slab(d, x0 + 0.02, y - 0.012, z, 0.018, y + 0.012, r + 0.01);
  for (let k = 0; k < 7; k++) {
    const a = (0.08 + (0.84 * k) / 6) * Math.PI;
    d.tube(
      [
        [x0 + 0.02, y + Math.sin(a) * r * 0.8, z + Math.cos(a) * r * 0.8],
        [x0 + 0.02, y + Math.sin(a) * r * 0.94, z + Math.cos(a) * r * 0.94],
      ],
      0.005,
      3,
    );
  }
  const a = (0.92 - 0.84 * floor) * Math.PI;
  d.tube(
    [
      [x0 + 0.035, y, z],
      [x0 + 0.035, y + Math.sin(a) * r * 0.78, z + Math.cos(a) * r * 0.78],
    ],
    (t) => 0.012 * (1 - t * 0.8),
    4,
  );
  // Button to call it
  slab(d, x0 + 0.012, 1.02, z - half - 0.32, 0.012, 1.24, 0.045, 0, { bevel: 0.006 });
  glow(d);
  slab(d, x0 + 0.026, 1.1, z - half - 0.32, 0.006, 1.15, 0.024, 0, { bevel: 0.004 });
}
