import type { Random } from '../random.ts';
import { fine } from '../street/craft.ts';
import type { Design, Terrace } from './design.ts';
import type { Draft, Tint } from './draft.ts';
import { PLANT_SIZE, type PlantKind } from '../vegetation/kinds.ts';
import { bush, fork, tree, vine } from './foliage.ts';
import { lightStrip } from './lights.ts';
import { drawHeart, shaftOf, toLine, type Heart } from './hearts.ts';
import { curb, furnish, lantern, viewBench } from './terrace.ts';
import { designVolumes } from './volumes.ts';
import { columns, distanceTo, grow, locate, measure, spaced, spot, type Plan } from './shape.ts';

const s = spot();

/** Half the width of the gaps in the planting. */
export const DOOR = 2.7;

const FRESH: readonly Tint[] = [
  [0.85, 1.1, 0.62],
  [1.1, 1.25, 0.62],
  [0.7, 1, 0.72],
];

/** A strip of plants along an edge: ragged on top, hanging down in front. */
export function fringe(
  d: Draft,
  source: Random,
  shape: Plan,
  q0: number,
  q1: number,
  y: number,
  out: (q: number) => number,
  up: number,
  down: number,
  /** Above 1 for large areas that are seen from further away. */
  coarse = 1,
): void {
  const a = locate(shape, q0, 0, s);
  const ax = a.x;
  const az = a.z;
  const m = locate(shape, (q0 + q1) / 2, 0, s);
  const mx = m.x;
  const mz = m.z;
  const e = locate(shape, q1, 0, s);
  const length = Math.hypot(mx - ax, mz - az) + Math.hypot(e.x - mx, e.z - mz);
  const closed = q1 - q0 > 7.99;
  const around = closed ? measure(shape).length : length;
  const rng = fork(source);
  if (d.out.plants) {
    const plants = Math.max(1, Math.round(around / 0.85));
    const { height } = PLANT_SIZE.trailing;
    const wave = rng.range(0, 6.28);
    const low = rng.pick<PlantKind>(['fern', 'lavender', 'laurel', 'broom']);
    for (let i = 0; i < plants; i++) {
      const q = q0 + ((q1 - q0) * (i + 0.5)) / plants;
      const { x, z, nx, nz } = locate(shape, q, out(q) + 0.12, s);
      const scale = rng.range(0.7, 1);
      const drop = down * (0.3 + 0.35 * Math.sin(wave + i * 0.9) + rng.range(0, 0.45));
      d.plant('trailing', x, y + 0.08, z, {
        angle: Math.atan2(nz, nx) + rng.range(-0.2, 0.2),
        scale,
        stretch: Math.min(1.8, Math.max(0.35, drop / (height * scale))),
        seed: rng.next(),
      });
      if (i % 2 === 1 || rng.chance(0.25)) continue;
      const back = locate(shape, q, out(q) - 0.25, s);
      const size = PLANT_SIZE[low];
      const grown = Math.min(1, (up * rng.range(0.7, 1.2)) / size.height);
      d.plant(low, back.x, y - 0.1, back.z, {
        angle: rng.range(0, 6.28),
        scale: Math.max(0.35, grown),
        stretch: 1,
        seed: rng.next(),
      });
    }
    return;
  }
  const count = Math.max(d.by(4, 2, 1, 1), Math.round(around / d.by(0.75, 1.8, 4.5, 9) / coarse));
  const rows = d.by(coarse > 1.3 ? 2 : 3, 2, 1, 1);
  const base = rng.pick(FRESH);
  const hue: number[] = [];
  const high: number[] = [];
  const low: number[] = [];
  const far: number[] = [];
  // Long and short parts follow each other like waves, never like teeth.
  const phase = rng.range(0, 6.28);
  const pace = rng.range(0.9, 1.35) * d.by(1, 1.6, 2, 2);
  for (let i = 0; i <= count; i++) {
    const swell = 0.5 + 0.5 * Math.sin(phase + i * pace);
    // Both ends run out thinly.
    const end =
      closed || count < 3 ? 1 : 0.15 + 0.85 * Math.max(0, Math.sin((Math.PI * i) / count)) ** 0.5;
    hue.push(rng.range(0.62, 1.4));
    high.push(up * end * (0.35 + 0.35 * swell + rng.range(0, 0.6)));
    low.push(down * end * (0.1 + 0.5 * swell * swell + rng.range(0, 0.65)));
    far.push(rng.range(0.16, 0.5));
  }
  if (closed) {
    high[count] = high[0]!;
    low[count] = low[0]!;
    far[count] = far[0]!;
  }
  d.use('planter', base, 0.35, rng.next(), 0.95);
  d.grid(
    count,
    rows,
    false,
    (i, j, p) => {
      const q = q0 + ((q1 - q0) * i) / count;
      const o = out(q);
      const level = rows === 3 ? j : rows === 2 ? [0, 2, 3][j]! : [0, 3][j]!;
      const at = locate(
        shape,
        q,
        o +
          (level === 0 ? 0.28 : level === 1 ? far[i]! + 0.15 : level === 2 ? far[i]! * 0.9 : -0.12),
        s,
      );
      p[0] = at.x;
      p[1] =
        y +
        (level === 0 ? -low[i]! : level === 1 ? -0.1 : level === 2 ? high[i]! * 0.55 : high[i]!);
      p[2] = at.z;
      p[3] = (around * i) / count;
      p[4] = p[1]!;
      p[5] = level === 0 ? 0.7 : 1;
    },
    (i, j) => {
      const f = hue[i]! * (0.72 + (0.45 * j) / rows);
      return [base[0] * f, base[1] * f, base[2] * f];
    },
  );
}

/** A roof garden or an open sky garden: floor, lip, beds, trees, seats and light. */
export function garden(
  d: Draft,
  design: Design,
  terrace: Terrace,
  rng: Random,
  /** Places that stay free, so that people can arrive there. */
  landings: readonly { x: number; z: number }[] = [],
  /** What fills the middle. */
  heart?: Heart,
): void {
  const { palette } = design;
  const { y, outline, core, slab } = terrace;
  const round = Math.max(outline.corner, outline.other) > 5;
  const around = d.around(round);
  const edge = measure(outline);
  const free = edge.length;

  if (slab > 0) {
    d.use('ceramic', palette.shell, 0.12, 0.4);
    const profile: readonly (readonly [number, number])[] =
      d.lod < 2
        ? [
            [-0.7, -slab],
            [-0.12, -slab * 0.7],
            [0, -slab * 0.25],
            [-0.04, 0.24],
          ]
        : [
            [-0.5, -slab],
            [0, 0.24],
          ];
    d.grid(around.length, profile.length - 1, true, (i, j, p) => {
      const [o, up] = profile[j]!;
      const at = locate(outline, around[i % around.length]!, o, s);
      p[0] = at.x;
      p[1] = y + up;
      p[2] = at.z;
      p[3] = i;
      p[4] = up;
    });
    d.use('timber', palette.accent, 0.2, 0.3, 0.6);
    d.cap(outline, y - slab, around, false, d.lod < 2 ? -0.7 : -0.5);
  } else if (d.lod < 3) {
    // The facade ends in a rounded lip.
    d.use('ceramic', palette.shell, 0.12, 0.4);
    const profile: readonly (readonly [number, number])[] =
      d.lod < 1
        ? [
            [0, -0.9],
            [0.38, -0.55],
            [0.42, 0.05],
            [0.2, 0.28],
          ]
        : [
            [0.3, -0.9],
            [0.2, 0.28],
          ];
    d.grid(around.length, profile.length - 1, true, (i, j, p) => {
      const [o, up] = profile[j]!;
      const at = locate(outline, around[i % around.length]!, o, s);
      p[0] = at.x;
      p[1] = y + up;
      p[2] = at.z;
      p[3] = i;
      p[4] = up;
    });
  }
  const lip = slab > 0 ? -0.04 : 0.2;
  // Paving in the middle, planting along the edge
  if (d.lod < 2) {
    d.use('ceramic', palette.shell, 0.15, 0.4);
    const ledge = y + (slab > 0 ? 0.24 : 0.28);
    d.ledge(outline, ledge, around, true, lip - 0.35, lip);
    if (d.lod === 0) {
      // Its inner side shows wherever no bed stands in front of it.
      const n = around.length;
      d.grid(n, 1, true, (i, j, p) => {
        const at = locate(outline, around[(n - i) % n]!, lip - 0.35, s);
        p[0] = at.x;
        p[1] = j ? ledge : y;
        p[2] = at.z;
        p[3] = i;
        p[4] = p[1]! - y;
      });
    }
    const planks = rng.chance(0.55);
    d.use(planks ? 'timber' : 'paving', [1.1, 0.98, 0.82], 0.3, rng.next(), 0.95);
    d.cap(outline, y, around, true, lip - 0.3);
    if (d.lod === 0)
      fine(d, () => {
        // A border lies in the floor along the beds: tiles in the paving, brass in the planks.
        d.use(planks ? 'brass' : 'mosaic', planks ? [1, 0.86, 0.62] : palette.accent, 0.2, 0.3);
        d.ledge(grow(outline, lip - 2.15), y + 0.006, around, true, planks ? -0.07 : -0.25, 0);
      });
    const thin = lightStrip(d, palette.glow, 0.75);
    moulding2(d, outline, y, around, slab > 0 ? 0.02 : 0.44, thin);
  } else {
    d.use('planter', [0.95, 1.1, 0.7], 0.3, 0.2, 0.95);
    d.cap(outline, y, around, true, lip - 0.05);
  }

  // Beds along the edge. The view side stays open.
  // All gardens of a tower share a budget. Large towers get larger plants.
  const total = design.terraces.reduce((sum, t) => sum + measure(t.outline).length, 0);
  const gap = Math.max(d.by(1.8, 2.4, 6, 11), total / d.by(44, 30, 22, 14));
  const places = spaced(outline, Math.max(3, Math.round(free / gap)), 0.3);
  const width = Math.min(d.by(1.35, 1.45, 1.8, 2.5), gap / d.by(1.8, 2, 3, 4));
  const keep = ((terrace.open % 8) + 8) % 8;
  const bed = d.lod < 2 ? FRESH[1]! : FRESH[0]!;
  let from = -1;
  const beds: [number, number][] = [];
  // Every side has a gap for a bridge in its middle.
  const door =
    DOOR / Math.max(4, Math.min(outline.hx, outline.hz) * 2 - outline.corner - outline.other);
  const isOpen = (q: number): boolean =>
    Math.abs(((q - keep + 12) % 8) - 4) < 0.62 || Math.abs((((q % 2) + 2) % 2) - 0.5) < door;
  for (let i = 0; i <= 64; i++) {
    const q = keep + (i / 64) * 8;
    const planted = !isOpen(q) && i < 64;
    if (planted && from < 0) from = q;
    if (!planted && from >= 0) {
      beds.push([from, q]);
      from = -1;
    }
  }
  if (d.lod < 2)
    for (const [q0, q1] of beds) {
      // Low curb with soil behind it
      const parts = Math.max(3, Math.round((q1 - q0) * d.by(4, 2, 1, 1)));
      d.use('ceramic', palette.accent, 0.3, 0.2);
      d.grid(parts, 1, false, (i, j, p) => {
        const q = q1 + ((q0 - q1) * i) / parts;
        const at = locate(outline, q, lip - 1.75 + (j ? 0.04 : 0), s);
        p[0] = at.x;
        p[1] = y + (j ? 0.34 : 0);
        p[2] = at.z;
        p[3] = i;
        p[4] = j * 0.34;
      });
      d.use('planter', bed, 0.4, rng.next(), 0.85);
      d.grid(parts, 1, false, (i, j, p) => {
        const q = q0 + ((q1 - q0) * i) / parts;
        const at = locate(outline, q, j ? lip - 1.72 : lip - 0.33, s);
        p[0] = at.x;
        p[1] = y + 0.34;
        p[2] = at.z;
        p[3] = at.x;
        p[4] = at.z;
      });
      if (d.lod === 0) curb(d, outline, y, lip, q0, q1, parts, palette.accent);
      const solid = (a: number, b: number): void => {
        const { x: ax, z: az } = locate(outline, a, lip - 1.04, s);
        const { x: bx, z: bz } = locate(outline, b, lip - 1.04, s);
        const long = Math.hypot(bx - ax, bz - az) / 2;
        if (long > 2.8) {
          solid(a, (a + b) / 2);
          solid((a + b) / 2, b);
          return;
        }
        const turn = Math.atan2(bz - az, bx - ax);
        d.barrier((ax + bx) / 2, (az + bz) / 2, turn, long, 0.71, y, y + 0.34, true);
      };
      const pieces = Math.ceil((q1 - q0) * 2.5);
      for (let i = 0; i < pieces; i++)
        solid(q0 + ((q1 - q0) * i) / pieces, q0 + ((q1 - q0) * (i + 1)) / pieces);
    }
  // A soft hedge spills over the edge.
  if (d.lod === 3) fringe(d, rng, outline, 0, 8, y + 0.2, () => lip - 0.4, 1.7, 2.2, 1.4);
  else
    for (const [q0, q1] of beds)
      fringe(d, rng, outline, q0, q1, y + 0.32, () => lip - 0.1, 0.55, 1.7, d.by(1.2, 1.2, 1, 1));
  for (const q of d.lod === 3 ? [] : places) {
    if (isOpen(q)) continue;
    const size = rng.range(0.66, 1.1) * width;
    const back = Math.max(0.95, size * d.by(0.75, 0.8, 1, 1));
    const at = locate(outline, q, lip - back, s);
    const { x, z, nx, nz } = at;
    if (core && distanceTo(core, x, z) < size * 0.5) continue;
    bush(d, rng, x, y + 0.2, z, size, size * rng.range(0.75, 1.1), size, 0.8);
    if (rng.chance(d.by(0.6, 0.6, 0.7, 0)) && y > 14.5)
      vine(
        d,
        rng,
        x + nx * (back + 0.22),
        y + 0.35,
        z + nz * (back + 0.22),
        nx,
        nz,
        Math.min(gap, edge.length / 9, 4.5),
        // It ends above the street.
        Math.min(rng.range(2.5, 6.5), y - 12.6),
      );
  }

  // Nothing stands where a bridge may arrive.
  const doors = [0.5, 2.5, 4.5, 6.5].map((q) => {
    const at = locate(outline, q, -1.6, s);
    return [at.x, at.z] as const;
  });
  const isClear = (px: number, pz: number, space: number): boolean =>
    doors.every(([dx, dz]) => Math.hypot(dx - px, dz - pz) > space);

  // Trees stand in the corners, away from the free side: often two of different age together.
  const tall = Math.min(terrace.headroom - 1.2, 8);
  const most = d.lod === 3 && design.terraces.length > 3 ? 1 : design.terraces.length > 3 ? 2 : 3;
  const corners = [1.5, 3.5, 5.5, 7.5].filter((q) => !isOpen(q));
  const first = rng.int(0, 3);
  const taken: (readonly [x: number, z: number, radius: number])[] = [];
  if (heart) {
    // Beds around it take the rest of the free floor.
    taken.push([heart.x, heart.z, (heart.room > heart.r + 1.8 ? heart.r + 2.15 : heart.r) + 0.35]);
    drawHeart(d.at(heart.x, y, heart.z, heart.turn), heart);
  }
  const isLanding = (px: number, pz: number, space: number): boolean =>
    landings.some((place) => Math.hypot(place.x - px, place.z - pz) < space + 0.6);
  // On the roof the cabin of the lift comes over the edge on the street side.
  const shaft = y === design.height ? shaftOf(design) : 0;
  const isCrossed = (px: number, pz: number, space: number): boolean =>
    shaft > 0 && landings.some((place) => toLine(px, pz, place.x, place.z, shaft, 0) < space + 1);
  const isTaken = (px: number, pz: number, space: number): boolean =>
    taken.some(([tx, tz, r]) => Math.hypot(tx - px, tz - pz) < r + space);
  for (let k = 0; k < Math.min(most, corners.length); k++) {
    const corner = corners[(first + k) % corners.length]!;
    const pair = rng.chance(design.terraces.length > 4 ? 0.25 : 0.5) ? 2 : 1;
    for (let i = 0; i < pair; i++) {
      const height = Math.max(3.2, tall * rng.range(0.62, 1) * (i ? 0.62 : 1));
      const at = locate(outline, corner + (i ? 0.55 : rng.range(-0.2, 0.2)), -height * 0.33, s);
      const { x, z } = at;
      if (d.lod === 3 && i > 0) continue;
      if (!isClear(x, z, 2) || (core && distanceTo(core, x, z) < 0.6)) continue;
      if (heart && Math.hypot(heart.x - x, heart.z - z) < heart.r + 0.5) continue;
      if (isLanding(x, z, 2.2) || isCrossed(x, z, 0.6)) continue;
      tree(d, rng, x, y + 0.25, z, height);
      taken.push([x, z, 0.7]);
    }
  }
  if (d.lod > 1) return;

  // Seats face the view.
  const seat = locate(outline, keep, -2.6, s);
  const { x, z, nx, nz } = seat;
  const angle = Math.atan2(nz, nx);
  const walls = designVolumes(design, 0, 0, 0, 0).filter(
    ({ bottom, top }) => bottom < y + 2 && top > y + 0.3,
  );
  // Walls, domes and petals that stand on the terrace
  const isBlocked = (px: number, pz: number, space: number): boolean =>
    walls.some((wall) => {
      const [c, t] = [Math.cos(wall.angle), Math.sin(wall.angle)];
      const [dx, dz] = [px - wall.x, pz - wall.z];
      return (
        Math.abs(dx * c + dz * t) < wall.depth / 2 + space &&
        Math.abs(dz * c - dx * t) < wall.width / 2 + space
      );
    });
  // Free floor between the beds
  const isFloor = (px: number, pz: number, space: number): boolean =>
    distanceTo(outline, px, pz) < lip - 1.8 - space && !isBlocked(px, pz, space);
  for (const side of [-1, 1]) {
    // On a narrow terrace the bench is shorter and stands closer to the middle.
    const fits = [
      [3.6, 0.95],
      [2.9, 0.95],
      [2.3, 0.6],
    ].find(([along, half]) =>
      [-1, 0, 1].every((end) => {
        const b = side * along! + end * half!;
        const [px, pz] = [x - nz * b, z + nx * b];
        // It may stand at the open edge, but not in the bed around the corner.
        return (
          !isBlocked(px, pz, 0.35) &&
          !isLanding(px, pz, 0.4) &&
          !isCrossed(px, pz, 0.3) &&
          taken.every(([tx, tz, r]) => Math.hypot(tx - px, tz - pz) > r + 0.3) &&
          distanceTo(outline, px, pz) < lip - (end === side ? 1.95 : 1.6)
        );
      }),
    );
    if (!fits) continue;
    const [along, half] = fits as [number, number];
    const bx = x - nz * side * along;
    const bz = z + nx * side * along;
    if (!isClear(bx, bz, 2.2) || (core && distanceTo(core, bx, bz) < 1)) continue;
    taken.push([bx, bz, half + 0.05]);
    d.barrier(bx, bz, angle, 0.22, half, y, y + 0.45, true);
    // Its back is on the side away from the view.
    d.barrier(bx - nx * 0.28, bz - nz * 0.28, angle, 0.06, half, y, y + 0.86, false);
    if (d.lod === 0) {
      viewBench(
        d,
        (a, up, b) => [bx - nx * a + nz * b, y + up, bz - nz * a - nx * b],
        angle,
        half,
        palette.accent,
        fork(rng),
      );
      continue;
    }
    d.use('beam', [1, 1, 1], 0.3, rng.next());
    d.block(bx, y + 0.36, bz, 0.26, y + 0.46, half, angle, true);
  }
  for (const q of d.lod === 0 ? spaced(outline, 6, 0.5) : []) {
    if (isOpen(q)) continue;
    const at = locate(outline, q, -2.05, s);
    if (core && distanceTo(core, at.x, at.z) < 0.4) continue;
    if (isLanding(at.x, at.z, 0.15) || isCrossed(at.x, at.z, 0)) continue;
    if (isTaken(at.x, at.z, 0.1)) continue;
    lantern(d, at.x, y, at.z, palette.light);
    d.barrier(at.x, at.z, 0, 0.07, 0.07, y, y + 1.1, false);
    taken.push([at.x, at.z, 0.15]);
  }
  if (d.lod > 0) return;
  const own = fork(rng);
  const take = (px: number, pz: number, radius: number): boolean => {
    if (!isClear(px, pz, 1.4 + radius) || isBlocked(px, pz, radius + 0.2)) return false;
    if (isLanding(px, pz, radius) || isCrossed(px, pz, radius)) return false;
    if (core && distanceTo(core, px, pz) < 1.7 + radius) return false;
    if (taken.some(([tx, tz, r]) => Math.hypot(tx - px, tz - pz) < r + radius)) return false;
    taken.push([px, pz, radius]);
    return true;
  };
  furnish(
    d,
    { outline, y, lip, view: keep, take, isFloor },
    spaced(outline, 14, own.next()).filter((q) => !isOpen(q)),
    design.terraces.length > 4 ? 1 : 3,
    own,
  );
}

function moulding2(
  d: Draft,
  shape: Plan,
  y: number,
  around: readonly number[],
  out: number,
  thin: number,
): void {
  d.grid(around.length, 1, true, (i, j, p) => {
    const at = locate(shape, around[i % around.length]!, out, s);
    p[0] = at.x;
    p[1] = y - 0.18 + (j - 1) * thin;
    p[2] = at.z;
    p[3] = i;
    p[4] = j * 0.1;
  });
}

/** Warm ceiling of an open garden or arcade with rings of light. */
export function soffit(d: Draft, design: Design, shape: Plan, y: number): void {
  const { palette } = design;
  const around = d.around(Math.max(shape.corner, shape.other) > 5);
  d.use('timber', [1, 0.86, 0.7], 0.15, 0.4, 0.62);
  d.cap(shape, y, around, false);
  if (d.lod > 1) return;
  const thin = lightStrip(d, palette.light, 0.9);
  for (const inset of d.lod === 0 ? [1.1, 3.1] : [1.1]) {
    const inner = grow(shape, -inset);
    if (inner.hx < 1.5 || inner.hz < 1.5) continue;
    d.ledge(inner, y - 0.03, columns(2, d.by(4, 2, 1, 1)), false, -thin, 0);
  }
}
