import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import { BASE, DEEP, PLINTH, type Design } from './design.ts';
import type { Draft } from './draft.ts';
import { glazing, measureHall } from './lobby.ts';
import { bush, fork, tree, vine } from './foliage.ts';
import { soffit } from './garden.ts';
import { lightStrip } from './lights.ts';
import { frame, moulding, ribs } from './skins.ts';
import { lantern, viewBench } from './terrace.ts';
import {
  columns,
  distanceTo,
  grow,
  locate,
  measure,
  plan,
  spaced,
  spot,
  type Plan,
} from './shape.ts';

const s = spot();

/** The first four floors: an open arcade around a tall lobby, made for people on foot. */
export function base(
  d: Draft,
  design: Design,
  rng: Random,
  ground: (x: number, z: number) => number,
): void {
  const { hx, hz, palette, lobby, hall } = design;
  const site = plan(hx, hz, 1.5);
  const around = d.by(columns(1, 3), columns(1, 2), columns(1, 1), columns(1, 1));
  d.use('limestone', [1, 0.98, 0.94], 0.45, 0.3, 0.9);
  d.band(site, DEEP, site, PLINTH, around);
  d.use('paving', [1, 0.98, 0.94], 0.35, 0.3, d.by(0.85, 0.85, 0.7, 0.7));
  d.cap(site, PLINTH, around, true);
  soffit(d, design, hall, BASE);

  // Lobby
  const glass = columns(d.by(3, 2, 1, 1), d.by(4, 2, 1, 1));
  // Close up, an open hall has real glass, see `lobby.ts`. Only the part behind it stays painted.
  const real = design.open && d.lod === 0 ? glazing(measureHall(design)) : undefined;
  const metres = (y0: number, y1: number, from = 0, to = 8): void => {
    const edge = measure(lobby);
    const whole = to - from === 8;
    const qs = whole ? glass : [from, ...glass.filter((q) => q > from && q < to), to];
    d.grid(whole ? qs.length : qs.length - 1, 1, whole, (i, j, p) => {
      const q = qs[i % qs.length]!;
      const at = locate(lobby, q, 0, s);
      p[0] = at.x;
      p[1] = j ? y1 : y0;
      p[2] = at.z;
      p[3] = edge.at(q + (i === qs.length ? 8 : 0));
      // The plants in the winter garden grow from its own floor.
      p[4] = p[1]! - (y0 > 1 ? y0 : 0);
    });
  };
  // Rooms with warm light at street level, a winter garden above
  // Full wear marks a window as a shop.
  d.use('window', [1.15, 1.05, 0.9], 1, 0.2 + rng.next() * 0.6, 0.85);
  if (real) metres(0, 6.45, real.to, real.from);
  else metres(0, d.lod < 3 ? 6.45 : BASE);
  if (d.lod < 3) {
    d.use('glass', [0.8, 0.95, 0.86], 0.05, rng.next(), 0.85);
    metres(6.45, BASE);
  }
  // The beam above the arcade
  frame(d, palette, true);
  moulding(
    d,
    hall,
    BASE,
    d.around(hall.corner > 5),
    d.lod < 2
      ? [
          [-0.5, -0.55],
          [0.1, -0.5],
          [0.36, -0.1],
          [0.36, 0.5],
          [0, 0.95],
        ]
      : [
          [0.2, -0.5],
          [0.2, 0.95],
        ],
  );
  if (d.lod < 3) arcade(d, design);
  if (d.lod > 1) return;

  const thin = lightStrip(d, palette.light, 0.9);
  // The ribbons of `pods` stand further out than the beam.
  const glow = design.family === 'pods' ? 0.72 : 0.4;
  moulding(d, hall, BASE, d.around(hall.corner > 5), [
    [glow, 0.12],
    [glow, 0.12 + thin],
  ]);
  const places = spaced(lobby, 20);
  const inHall = (q: number): boolean => real !== undefined && (q < real.to || q > real.from);
  d.use('brass', palette.accent, 0.2, 0.4, 0.8);
  for (const [foot, some] of [
    [0, places.filter((q) => !inHall(q))],
    [6.8, places.filter(inHall)],
  ] as const)
    ribs(d, {
      count: d.lod === 0 ? some.length : 0,
      heights: [foot, BASE],
      plan: () => lobby,
      along: (i) => some[i]!,
      width: () => 0.16,
      proud: () => 0.28,
      points: 3,
    });
  // A gallery runs around the lobby on the second floor.
  const deck = columns(d.by(2, 1, 1, 1), d.by(4, 2, 1, 1));
  d.use('timber', [1, 0.86, 0.7], 0.2, 0.2, 0.7);
  d.ledge(lobby, 6.45, deck, false, 0, 1.3);
  d.ledge(lobby, 6.8, deck, true, 0, 1.3);
  d.use('ceramic', palette.shell, 0.15, 0.4);
  moulding(d, lobby, 6.45, deck, [
    [1.3, 0],
    [1.42, 0.2],
    [1.3, 0.42],
  ]);
  const strip = lightStrip(d, palette.light, 0.8);
  moulding(d, lobby, 6.42, deck, [
    [1.36, 0],
    [1.36, strip * 0.6],
  ]);
  // Groups of plants with trailing shoots stand along its edge.
  for (const q of spaced(lobby, d.by(16, 9, 0, 0), 0.5)) {
    if (!rng.chance(0.75)) continue;
    const { x, z, nx, nz } = locate(lobby, q, 0.95, s);
    if (x > lobby.x + lobby.hx && Math.abs(z) < 3.4) continue;
    const size = rng.range(0.42, 0.62);
    bush(d, rng, x, 6.78, z, size, size * rng.range(0.7, 1.1), size, 0.55);
    vine(d, rng, x + nx * 0.4, 7, z + nz * 0.4, nx, nz, d.by(1.6, 1.8, 2, 2), rng.range(0.9, 2.3));
  }
  entrance(d, design, rng);
  yard(d, design, rng, ground, site);
}

/** Columns that split and lean together into arches. */
function arcade(d: Draft, design: Design): void {
  const { hall, palette, family } = design;
  const count = d.by(10, 10, 10, 6);
  // The middle of the street side stays free for the entrance.
  const edge = measure(hall);
  let door = 0;
  while (door < 1 && locate(hall, door, 0, s).z > 0) door += 0.02;
  const places = spaced(hall, count, ((edge.at(door) / edge.length) * count + 0.5) % 1);
  frame(d, palette, false, 0.5, 0.92);
  const step = 8 / count;
  const foot = family === 'lily' ? 1.6 : -0.75;
  for (let i = 0; i < count; i++) {
    const q = places[i]!;
    const f = locate(hall, q, foot, s);
    const fx = f.x;
    const fz = f.z;
    if (d.lod > 1) {
      const t = locate(hall, q, -0.5, s);
      d.tube(
        [
          [fx, 0, fz],
          [t.x, BASE - 0.4, t.z],
        ],
        d.by(0.4, 0.4, 0.55, 0.75),
        3,
      );
      continue;
    }
    // Both halves of a column stand side by side and part only above the player.
    d.barrier(fx, fz, Math.atan2(f.nz, f.nx), 0.33, 0.48, 0, 4, false);
    const before = places[(i + count - 1) % count]!;
    const after = places[(i + 1) % count]!;
    for (const way of [-1, 1]) {
      let far = way < 0 ? before : after;
      if (way < 0 && far > q) far -= 8;
      if (way > 0 && far < q) far += 8;
      const points: Vec3[] = [];
      const rows = d.by(4, 3, 1, 1);
      for (let j = 0; j <= rows; j++) {
        const t = j / rows;
        const open = Math.max(0, (t - 0.3) / 0.7) ** 1.9;
        const p = locate(hall, q + (far - q) * 0.48 * open, foot + (-0.3 - foot) * t * t, s);
        const spread = (way * 0.13 * (1 - open)) / Math.max(0.5, step);
        points.push([p.x + p.nz * spread, t * (BASE - 0.35), p.z - p.nx * spread]);
      }
      d.tube(
        points,
        (t) => 0.36 - 0.17 * Math.min(1, t * 1.5) + (t > 0.95 ? 0.12 : 0),
        d.by(5, 3, 3, 3),
      );
    }
  }
}

/** A tall portal with a leaf-shaped canopy over the way in. */
function entrance(d: Draft, design: Design, rng: Random): void {
  const { hx, lobby, palette } = design;
  const front = lobby.x + lobby.hx;
  const half = 2.1;
  const top = 5.2;
  // Portal arch
  const arch: Vec3[] = [];
  const rows = d.by(12, 6, 3, 3);
  for (let j = 0; j <= rows; j++) {
    const a = Math.PI * (j / rows);
    const x = front + 0.5;
    const flat = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.55;
    arch.push([x, PLINTH + Math.sin(a) ** 0.7 * (top - PLINTH), flat * half]);
  }
  d.use('brass', [1, 0.95, 0.85], 0.2, 0.4);
  d.tube(arch, 0.17, d.by(6, 4, 3, 3));
  for (const side of [-1, 1]) d.barrier(front + 0.32, side * 2.05, 0, 0.32, 0.18, 0, 4, false);
  // An open hall has a real gate behind the arch.
  if (!design.open || d.lod > 0) {
    d.barrier(front + 0.18, 0, 0, 0.2, half, 0, top - 0.9, false);
    d.use('window', [1.3, 1.1, 0.85], 0.05, 0.12);
    d.quad(
      [front + 0.35, PLINTH, half - 0.15],
      [front + 0.35, PLINTH, -half + 0.15],
      [front + 0.35, top - 0.9, -half + 0.15],
      [front + 0.35, top - 0.9, half - 0.15],
    );
    d.use('emissive', palette.light, 0, 0.85);
    d.block(front + 0.42, top - 0.86, 0, 0.05, top - 0.74, half - 0.3);
    d.use('brass', [1, 0.95, 0.85], 0.2, 0.4);
    for (const z of [-0.06, 0.06]) d.block(front + 0.45, PLINTH + 0.9, z * 2.2, 0.03, 2.2, 0.025);
  }

  // Canopy: a leaf that rises towards the street
  const reach = hx - 0.35 - front;
  const across = d.by(8, 4, 2, 2);
  const along = d.by(7, 4, 2, 2);
  const leaf = (i: number, j: number, p: Float64Array): void => {
    const t = j / along;
    const w = (i / across) * 2 - 1;
    const wide = 3.9 * Math.sqrt(Math.max(0.12, 1 - (t * 0.94) ** 3.4));
    p[0] = front + 0.2 + t * reach;
    p[2] = -w * wide;
    p[1] = 5.45 + t * t * 0.7 - w * w * 0.32;
    p[3] = p[2]! + 4;
    p[4] = p[0]!;
  };
  // Seen from above, i runs to -z and j to +x, so the front faces down.
  d.sheet(
    across,
    along,
    0.2,
    leaf,
    () => d.use('timber', [1, 0.86, 0.7], 0.15, rng.next(), 0.8),
    () => d.use('solar', [1, 1, 1], 0.1, 0.4),
  );
  const rim: Vec3[] = [];
  const p = new Float64Array(6);
  for (let j = 0; j <= along; j++) {
    leaf(0, j, p);
    rim.push([p[0]!, p[1]! + 0.1, p[2]!]);
  }
  for (let i = 1; i <= across; i++) {
    leaf(i, along, p);
    rim.push([p[0]!, p[1]! + 0.1, p[2]!]);
  }
  for (let j = along - 1; j >= 0; j--) {
    leaf(across, j, p);
    rim.push([p[0]!, p[1]! + 0.1, p[2]!]);
  }
  d.use('ceramic', palette.shell, 0.15, 0.5);
  d.tube(rim, 0.15, d.by(5, 3, 3, 3));
}

/** Beds, trees, seats and small lights around the entrance. */
function yard(
  d: Draft,
  design: Design,
  rng: Random,
  ground: (x: number, z: number) => number,
  site: Plan,
): void {
  const { hx, hz, palette, lobby, hall } = design;
  const beds: Plan[] = [];
  for (const side of [-1, 1]) {
    beds.push(plan(0.85, Math.max(1.4, hz * 0.2), 0.8, { x: hx - 2.1, z: side * (hz * 0.52) }));
    beds.push(plan(Math.max(1.6, hx * 0.3), 0.75, 0.7, { x: -hx * 0.2, z: side * (hz - 1.75) }));
  }
  for (const bed of beds) {
    if (ground(bed.x, bed.z) > PLINTH + 0.3) continue;
    const around = columns(1, d.by(3, 2, 1, 1));
    d.use('ceramic', palette.accent, 0.35, rng.next(), 0.9);
    moulding(
      d,
      bed,
      PLINTH,
      around,
      d.lod === 0
        ? [
            [-0.1, 0],
            [0.04, 0.3],
            [0, 0.5],
            [-0.12, 0.5],
          ]
        : [
            [0, 0],
            [0, 0.5],
          ],
    );
    d.use('planter', [1, 1.1, 0.8], 0.4, rng.next(), 0.9);
    d.cap(bed, PLINTH + 0.44, around, true, -0.1);
    d.use('lightline', palette.light, 0, 0.6);
    // It lies on the wall, which leans outwards close up.
    moulding(
      d,
      bed,
      PLINTH,
      around,
      d.lod === 0
        ? [
            [-0.069, 0.04],
            [-0.041, 0.1],
          ]
        : [
            [0.01, 0.04],
            [0.01, 0.1],
          ],
    );
    d.barrier(bed.x, bed.z, 0, bed.hx, bed.hz - 0.4, PLINTH, PLINTH + 0.45, true);
    d.barrier(bed.x, bed.z, 0, bed.hx - 0.4, bed.hz, PLINTH, PLINTH + 0.45, true);
    const longX = bed.hx > bed.hz;
    const long = longX ? bed.hx : bed.hz;
    const count = Math.max(2, Math.round(long * d.by(1.05, 0.7, 1, 1)));
    for (let i = 0; i < count; i++) {
      const at = ((i + 0.5) / count) * 2 - 1;
      const size = rng.range(0.5, 0.82);
      bush(
        d,
        rng,
        bed.x + (longX ? at * (long - 0.5) : rng.range(-0.15, 0.15)),
        PLINTH + 0.45,
        bed.z + (longX ? rng.range(-0.15, 0.15) : at * (long - 0.5)),
        size,
        size * rng.range(0.7, 1.2),
        size,
        0.8,
      );
    }
  }
  for (const side of [-1, 1]) {
    const x = hx - 2.1;
    const z = side * hz * 0.52;
    if (ground(x, z) < PLINTH + 0.3)
      tree(d, rng, x - 0.9, PLINTH + 0.4, z, rng.range(4.4, 5.4), 1.5);
    // Bench beside the door
    const bx = lobby.x + lobby.hx + 0.95;
    const bz = side * Math.min(hz * 0.4, 4.6);
    // Where the bed comes close to the glass, nobody could sit down.
    if (hx - 3.1 - (bx + 0.25) < 0.45 && ground(x, z) < PLINTH + 0.3) continue;
    d.barrier(bx, bz, 0, 0.22, 1, PLINTH, PLINTH + 0.45, true);
    d.barrier(bx - 0.28, bz, 0, 0.06, 1, PLINTH, PLINTH + 0.86, false);
    if (d.lod === 0) {
      viewBench(d, (a, up, b) => [bx - a, PLINTH + up, bz - b], 0, 1, palette.accent, fork(rng));
      continue;
    }
    d.use('beam', [1, 1, 1], 0.35, rng.next());
    d.block(bx, PLINTH + 0.38, bz, 0.25, PLINTH + 0.48, 1, 0, true);
  }
  const edge = grow(site, -0.4);
  for (const q of d.lod === 0 ? spaced(edge, 12, 0.25) : []) {
    const at = locate(edge, q, 0, s);
    if (Math.abs(at.z) < 2.6 && at.x > 0) continue;
    if (distanceTo(hall, at.x, at.z) > 1.5 || ground(at.x, at.z) > PLINTH + 0.3) continue;
    lantern(d, at.x, PLINTH, at.z, palette.light);
    d.barrier(at.x, at.z, 0, 0.07, 0.07, PLINTH, PLINTH + 1.02, false);
  }
}
