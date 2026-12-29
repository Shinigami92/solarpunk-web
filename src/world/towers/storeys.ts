import { clamp, Random } from '../random.ts';
import { fine } from '../street/craft.ts';
import type { Vec3 } from '../surface.ts';
import { BASE, boneWave, FLOOR, type Body, type Design } from './design.ts';
import type { Draft, Tint } from './draft.ts';
import { distanceTo, grow, locate, measure, spot, type Plan } from './shape.ts';
import { lightStrip } from './lights.ts';
import { finPlaces, FINS, frame, netOf, planOf, tone } from './skins.ts';

/**
 * What people add to the storeys of a tower: balconies with plants, sun sails, deep window frames
 * and technical floors. Everything has its own random numbers and no volume, so that no garden,
 * lift or goal moves because of it.
 */

const s = spot();

const CLOTH: readonly Tint[] = [
  [1, 0.94, 0.8],
  [0.95, 0.62, 0.32],
  [0.42, 0.72, 0.68],
  [0.86, 0.45, 0.34],
  [0.98, 0.8, 0.42],
];
const GREENS: readonly Tint[] = [
  [0.85, 1.1, 0.62],
  [1.1, 1.25, 0.62],
  [0.7, 1, 0.72],
  [1.2, 1.1, 0.5],
];

/** Louvres hide the machines of a tower. */
const STEEL: Tint = [0.3, 0.37, 0.37];
/** Half the width of the way of the lift on the street side. */
const SHAFT = 1.6;

interface Style {
  shell: Tint;
  cloth: Tint;
  green: Tint;
  /** Share of balconies that have a sun sail. */
  shade: number;
}

/** A place for a balcony. */
interface Seat {
  y: number;
  /** Position on the edge from 0 to 8. */
  q: number;
  half: number;
  deep: number;
}

const DEEP = 1.45;

const numbers = ({ seed }: Design, { y0 }: Body): Random =>
  new Random((seed ^ Math.round(y0 * 53) ^ 0xba1c) >>> 0);

/** The floor of a body that belongs to the machines, or nothing in low bodies. */
export function technicalFloor(design: Design, { y0, y1 }: Body): number | undefined {
  const count = Math.round((y1 - y0) / FLOOR);
  if (count < 9) return undefined;
  const rng = new Random((design.seed ^ Math.round(y0 * 31) ^ 0x7ec4) >>> 0);
  let floor = Math.round(y0 / FLOOR) + Math.round(count * rng.range(0.42, 0.72));
  // The glass front has a planted floor every twelve storeys.
  if (floor % 12 === 11) floor--;
  return floor * FLOOR;
}

/** Whether a balcony leaves the lift, the bridges and the gardens alone. */
function isFree(design: Design, shape: Plan, { q, y, half }: Seat, machines?: number): boolean {
  if (machines !== undefined && y > machines - FLOOR - 0.1 && y < machines + FLOOR + 0.1)
    return false;
  const { x, z, nx, nz } = locate(shape, q, 1, s);
  if (nx > 0.6 && Math.abs(z) < SHAFT + half) return false;
  const middle = Math.abs((((q % 2) + 2) % 2) - 0.5) < 0.34;
  return design.terraces.every((terrace) => {
    const above = y - terrace.y;
    if (middle && above > -FLOOR * 1.4 && above < FLOOR * 2.1) return false;
    if (above < -FLOOR * 1.4 || above > FLOOR * 1.1) return true;
    return distanceTo(terrace.outline, x + nx * 0.6, z + nz * 0.6) > 0.8 || terrace.slab === 0;
  });
}

/** Rounded bowl in front of the glass with a floor, a rail and plants along its rim. */
function balcony(d: Draft, design: Design, style: Style, shape: Plan, seat: Seat, rng: Random) {
  const { y, q, half, deep } = seat;
  const edge = measure(shape);
  const mid = edge.at(q);
  const n = d.by(half > 2 ? 5 : 4, 3, 2, 1);
  const along = (i: number): number => -Math.cos((i / n) * Math.PI);
  const reach = (t: number): number =>
    Math.max(0.05, deep * Math.max(0, 1 - Math.abs(t) ** 4) ** 0.5);
  const spread = Array.from({ length: n + 1 }, (_, i) => {
    const t = along(i);
    return { t, e: reach(t), up: rng.range(0.3, 1.05), low: Math.max(0, rng.range(-0.9, 0.9)) };
  });
  /** Rows from the wall below, around the rim and back to the wall. */
  const strip = (
    rows: number,
    profile: (e: number, k: number, j: number) => readonly [out: number, up: number],
    first = 0,
    last = n,
  ): void =>
    d.grid(last - first, rows, false, (i, j, p) => {
      const { t, e } = spread[first + i]!;
      const [out, up] = profile(e, e / deep, j);
      const at = locate(shape, edge.on(mid + t * half), out, s);
      p[0] = at.x;
      p[1] = y + up;
      p[2] = at.z;
      p[3] = t * half;
      p[4] = up + out;
      p[5] = j === 0 && d.lod < 2 ? 0.6 : 1;
    });
  const drop = 0.62;
  if (d.lod === 2) {
    // Far away one surface is the bowl below and the hedge above.
    const [low, high] = [style.shell, tone(style.green, 0.95)];
    d.use('planter', style.green, 0.35, rng.next(), 0.95);
    d.grid(
      n,
      1,
      false,
      (i, j, p) => {
        const { t, e, up } = spread[i]!;
        const at = locate(shape, edge.on(mid + t * half), j ? e : 0, s);
        p[0] = at.x;
        p[1] = y + (j ? 0.5 + (up * 0.7 * e) / deep : -drop);
        p[2] = at.z;
        p[3] = t * half;
        p[4] = j;
      },
      (_, j) => (j ? high : low),
    );
    return;
  }
  d.use('ceramic', style.shell, 0.12, 0.4);
  if (d.lod === 0)
    strip(2, (e, k, j) =>
      j === 0 ? [-0.08, -drop * k] : j === 1 ? [0.93 * e, -0.16 * k] : [e, 0.48],
    );
  else strip(1, (e, k, j) => (j ? [e, 0.45] : [-0.05, -drop * k]));

  if (d.lod === 0)
    fine(d, () => {
      const inner = (e: number): number => Math.max(e - 0.55, -0.05);
      d.use('ceramic', style.shell, 0.12, 0.4);
      strip(1, (e, _, j) => [e - j * 0.12, 0.48]);
      d.use('timber', design.palette.accent, 0.25, rng.next(), 0.8);
      strip(2, (e, _, j) =>
        j === 0 ? [inner(e), 0.44] : j === 1 ? [inner(e), 0.04] : [-0.05, 0.04],
      );
    });
  // A hedge stands in the bowl, and single shoots hang over its rim.
  d.use('planter', style.green, 0.35, rng.next(), 0.95);
  const rows = d.by(2, 1, 1, 1);
  d.grid(
    n,
    rows,
    false,
    (i, j, p) => {
      const { t, e, up, low } = spread[i]!;
      const k = Math.min(1, e / deep);
      const [out, high] =
        j === 0
          ? [e + (low > 0 ? 0.12 : -0.04), 0.44 - low * k]
          : j === rows
            ? [e - 0.32, 0.46 + up * k]
            : [e + 0.06, 0.5 + up * 0.3 * k];
      const at = locate(shape, edge.on(mid + t * half * 0.97), out, s);
      p[0] = at.x;
      p[1] = y + high;
      p[2] = at.z;
      p[3] = t * half;
      p[4] = high;
      p[5] = j === 0 ? 0.7 : 1;
    },
    (i, j) => tone(style.green, (0.65 + 0.55 * spread[i]!.up) * (j === 0 ? 0.8 : 1.05)),
  );
  const isShaded = rng.chance(style.shade);

  // Light below the rim shows the row of balconies in the evening.
  const thin = Math.min(0.2, lightStrip(d, design.palette.light, 0.55) * 0.75);
  strip(1, (e, k, j) => [e * 0.985 + 0.01, (j ? -0.02 : -0.02 - thin) * k - 0.02], 1, n - 1);
  // The sail is narrower than the balcony, so that it passes between the ribs.
  if (isShaded) sail(d, style, shape, { ...seat, half: half * 0.7, deep: deep - 0.2 });
  if (d.lod > 0) return;

  fine(d, () => {
    d.use('brass', [1, 0.9, 0.72], 0.15, 0.3);
    strip(1, (e, _, j) => [e - 0.14, 1 + j * 0.05]);
    for (const t of [-0.75, 0, 0.75]) {
      const edgeOf = (way: number, up: number): Vec3 => {
        const at = locate(shape, edge.on(mid + t * half + way * 0.02), reach(t) - 0.15, s);
        return [at.x, y + up, at.z];
      };
      d.quad(edgeOf(-1, 0.44), edgeOf(1, 0.44), edgeOf(1, 1), edgeOf(-1, 1));
    }
    // A round lamp beside the door
    const lamp = locate(shape, edge.on(mid + half * 0.62), 0.14, s);
    d.use('emissive', design.palette.light, 0, 0.75);
    d.block(lamp.x, y + 1.9, lamp.z, 0.07, y + 2.12, 0.07, Math.atan2(lamp.nz, lamp.nx));
  });
}

/** Cloth that is stretched between the wall above and two short booms in front. */
function sail(d: Draft, { cloth }: Style, shape: Plan, { y, q, half, deep }: Seat): void {
  const edge = measure(shape);
  const mid = edge.at(q);
  const across = d.by(3, 1, 1, 1);
  const rows = d.by(2, 1, 1, 1);
  d.sheet(
    across,
    rows,
    0.03,
    (i, j, p) => {
      const t = (i / across) * 2 - 1;
      const f = j / rows;
      // The free edges curve in, and the middle hangs a little.
      const wide = half * (1.02 - 0.2 * Math.sin(f * Math.PI)) * (1 - 0.22 * f);
      const out = 0.06 + (deep + 0.45) * f * (1 - 0.16 * (1 - t * t) * f);
      const at = locate(shape, edge.on(mid + t * wide), out, s);
      p[0] = at.x;
      p[1] = y + 2.9 - 0.75 * f ** 1.4 - 0.16 * Math.sin(f * Math.PI) * (1 - t * t);
      p[2] = at.z;
      p[3] = t * wide;
      p[4] = f * 2;
    },
    () => d.use('fabric', tone(cloth, 0.8), 0.1, 0.05),
    () => d.use('fabric', cloth, 0.1, 0.05),
  );
  if (d.lod > 0) return;
  fine(d, () => {
    d.use('brass', [1, 0.9, 0.72], 0.15, 0.3);
    for (const side of [-1, 1]) {
      const foot = locate(shape, edge.on(mid + side * half), 0, s);
      const a: Vec3 = [foot.x, y + 1.5, foot.z];
      const tip = locate(shape, edge.on(mid + side * half * 0.8), 0.06 + (deep + 0.45), s);
      d.tube([a, [tip.x, y + 2.13, tip.z]], 0.022, 3);
    }
  });
}

/** Box around a window, so that the glass lies deep behind it. */
function portal(d: Draft, tint: Tint, shape: Plan, seat: Seat, proud: number): void {
  const { x, z, nx, nz } = locate(shape, seat.q, 0, s);
  const { half } = seat;
  const y0 = seat.y + 0.2;
  const y1 = seat.y + FLOOR - 0.12;
  // Seen from outside, right is (nz, -nx).
  const at = (side: number, up: number, out: number): Vec3 => [
    x + nz * side + nx * out,
    up,
    z - nx * side + nz * out,
  ];
  const wide = d.by(0.17, 0.2, 0.3, 0.3);
  const outer = [at(-half, y0, 0), at(half, y0, 0), at(half, y1, 0), at(-half, y1, 0)];
  const move = (p: Vec3, inward: number, out: number): Vec3 => {
    const side = (p[0] - x) * nz - (p[2] - z) * nx;
    return at(
      side - Math.sign(side) * inward,
      p[1] + (p[1] > (y0 + y1) / 2 ? -inward : inward),
      out,
    );
  };
  d.use('ceramic', tint, 0.12, 0.5);
  for (let k = 0; k < 4; k++) {
    const [a, b] = [outer[k]!, outer[(k + 1) % 4]!];
    d.quad(move(a, 0, proud), move(b, 0, proud), move(b, wide, proud), move(a, wide, proud));
    if (d.lod > 0) continue;
    d.quad(move(a, 0, -0.1), move(b, 0, -0.1), move(b, 0, proud), move(a, 0, proud));
    d.quad(move(a, wide, proud), move(b, wide, proud), move(b, wide, 0), move(a, wide, 0));
  }
}

/** Round heat pump in a technical floor: a ring, a glowing line and a dark throat with blades. */
function pump(d: Draft, design: Design, shape: Plan, q: number, y: number, r: number): void {
  const { x, z, nx, nz } = locate(shape, q, 0, s);
  const sides = d.by(9, 6, 4, 4);
  const ring = (profile: readonly (readonly [r: number, out: number])[]): void =>
    d.grid(sides, profile.length - 1, true, (i, j, p) => {
      const a = (i / sides) * Math.PI * 2;
      const [wide, out] = profile[j]!;
      const side = Math.cos(a) * wide;
      p[0] = x + nz * side + nx * out;
      p[1] = y + Math.sin(a) * wide;
      p[2] = z - nx * side + nz * out;
      p[3] = a * r;
      p[4] = wide + out;
    });
  d.use('ceramic', [0.55, 0.63, 0.62], 0.1, 0.4);
  if (d.lod > 0) {
    // A flat plate with six corners is enough beyond the nearest houses.
    const rim = Array.from({ length: 6 }, (_, k): Vec3 => {
      const a = (k / 6) * Math.PI * 2;
      const side = Math.cos(a) * r;
      return [x + nz * side + nx * 0.5, y + Math.sin(a) * r, z - nx * side + nz * 0.5];
    });
    d.quad(rim[0]!, rim[1]!, rim[2]!, rim[3]!);
    d.quad(rim[0]!, rim[3]!, rim[4]!, rim[5]!);
    return;
  }
  ring([
    [r, 0.3],
    [r * 0.94, 0.65],
    [r * 0.8, 0.46],
  ]);
  // The throat is one flat plate.
  d.use('ceramic', [0.42, 0.5, 0.5], 0.2, 0.4);
  const plate = Array.from({ length: 8 }, (_, k): Vec3 => {
    const a = (k / 8) * Math.PI * 2;
    const side = Math.cos(a) * r * 0.86;
    return [x + nz * side + nx * 0.45, y + Math.sin(a) * r * 0.86, z - nx * side + nz * 0.45];
  });
  for (const k of [1, 3, 5]) d.quad(plate[0]!, plate[k]!, plate[k + 1]!, plate[k + 2]!);
  fine(d, () => {
    d.use('lightline', design.palette.glow, 0, 0.6);
    ring([
      [r * 0.82, 0.55],
      [r * 0.77, 0.55],
    ]);
    d.use('ceramic', [0.75, 0.8, 0.78], 0.1, 0.4);
    const at = (a: number, wide: number, out: number): Vec3 => {
      const side = Math.cos(a) * wide;
      return [x + nz * side + nx * out, y + Math.sin(a) * wide, z - nx * side + nz * out];
    };
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const [w, l] = [r * 0.12, r * 0.74];
      d.quad(at(a, w, 0.5), at(a + 0.12, l, 0.46), at(a + 0.62, l, 0.54), at(a + 0.8, w, 0.52));
    }
  });
}

/** A floor for the machines behind sloping blades. */
function louvres(d: Draft, design: Design, body: Body, y: number): void {
  const shape = grow(planOf(body, y + FLOOR / 2), 0);
  const around = d.around(body.boxes === 4);
  const n = around.length;
  const edge = measure(shape);
  const blades = d.by(3, 1, 1, 1);
  const rows = blades === 1 ? 1 : blades * 2;
  const tall = FLOOR - 0.3;
  d.use('ceramic', STEEL, 0.25, 0.3, 0.9);
  d.grid(n, rows, true, (i, j, p) => {
    const q = around[i % n]!;
    const out = blades === 1 ? 0.3 : j % 2 ? 0.34 : 0.12;
    const at = locate(shape, q, out, s);
    p[0] = at.x;
    // Each blade slopes out slowly and turns back at once.
    const step = Math.floor(j / 2) + (j % 2 ? 0.82 : 0);
    p[1] = y + 0.1 + (blades === 1 ? j : step / blades) * tall;
    p[2] = at.z;
    p[3] = edge.at(q + (i === n ? 8 : 0));
    p[4] = p[1]!;
    p[5] = blades > 1 && j % 2 === 0 ? 0.5 : 1;
  });
  if (d.lod > 1) return;
  frame(d, design.palette, true, 0.4);
  for (const up of d.lod === 0 ? [0, FLOOR - 0.28] : [])
    d.grid(n, 1, true, (i, j, p) => {
      const at = locate(shape, around[i % n]!, 0.46, s);
      p[0] = at.x;
      p[1] = y + up + j * 0.28;
      p[2] = at.z;
      p[3] = edge.at(around[i % n]! + (i === n ? 8 : 0));
      p[4] = j * 0.2;
    });
  if (body.skin === 'waves') return;
  for (const side of [0.5, 2.5, 4.5, 6.5]) {
    if (locate(shape, side, 0, s).nx > 0.6) continue;
    const mid = edge.at(side);
    // Three in a row, because two of them would look like eyes.
    for (const way of [-1, 0, 1])
      pump(d, design, shape, edge.on(mid + way * 2.7), y + FLOOR / 2 + 0.02, 1.12);
  }
}

/** Places between the ribs of a tower that a balcony fits into. */
function seats(design: Design, body: Body, rng: Random): Seat[] {
  const result: Seat[] = [];
  const { family } = design;
  const first = Math.round(body.y0 / FLOOR) + 1;
  const last = Math.round(body.y1 / FLOOR) - 2;
  if (family === 'helix') {
    // Two rows wind up around the tower, against its own turn or along with it.
    const places = finPlaces(design.bodies[0]!.at(BASE));
    const way = rng.pick([1, -1, 2]);
    const start = rng.int(0, FINS - 1);
    for (let floor = first; floor <= last; floor++) {
      for (const row of [0, 1]) {
        if (row === 1 && floor % 2) continue;
        const i = (((start + floor * way + row * 12) % FINS) + FINS) % FINS;
        const a = places[i]!;
        let b = places[(i + 1) % FINS]!;
        if (b < a) b += 8;
        const shape = body.at(floor * FLOOR);
        const edge = measure(shape);
        const half = clamp((edge.at(b) - edge.at(a)) / 2 - 0.36, 0.9, 2.1);
        result.push({
          y: floor * FLOOR,
          q: edge.on((edge.at(a) + edge.at(b)) / 2),
          half,
          deep: DEEP,
        });
      }
    }
  } else if (family === 'exo') {
    // The bones part around an eye at every half wave.
    const base = design.bodies[0]!.at(BASE);
    const edge = measure(base);
    const wave = boneWave(design.height);
    const count = 16;
    const share = rng.range(0.5, 0.75);
    for (let half = 1; BASE + (half * wave) / 2 < design.height; half++) {
      const centre = BASE + (half * wave) / 2;
      const middle = Math.round(centre / FLOOR);
      for (let k = 1 - (half % 2); k < count; k += 2) {
        const isUsed = rng.chance(share);
        const more = rng.int(0, 2) || 1;
        if (!isUsed) continue;
        for (let i = 0; i <= more; i++) {
          const floor = middle + [0, -1, 1][i]!;
          if (floor < first || floor > last) continue;
          const q = edge.on(edge.at(0.5) + (k / count) * edge.length) % 8;
          const spacing = measure(body.at(floor * FLOOR)).length / count;
          result.push({
            y: floor * FLOOR,
            q,
            // Above and below the middle of an eye the bones come closer.
            half: clamp(spacing * (i ? 0.62 : 0.86) - 0.62, 1, 3),
            deep: DEEP + 0.1,
          });
        }
      }
    }
  } else if (family === 'sail') {
    const shape = body.at(body.y0);
    const edge = measure(shape);
    const { count, lean } = netOf(shape);
    const tall = 1 / (count * lean);
    const share = rng.range(0.15, 0.32);
    for (let m = 1; body.y0 + (m * tall) / 2 < body.y1; m++)
      for (let k = 0; k < count; k++) {
        const isUsed = rng.chance(share);
        const floor = Math.floor((body.y0 + (m * tall) / 2) / FLOOR);
        if (!isUsed || floor < first || floor > last) continue;
        const q = edge.on(((k + (m % 2 ? 0 : 0.5)) / count) * edge.length);
        result.push({ y: floor * FLOOR, q, half: 1.95, deep: DEEP + 0.2 });
      }
  } else if (family === 'blades' && body.skin === 'blade') {
    // The corner shells open in the middle.
    const often = rng.pick([2, 3, 3]);
    const shift = rng.int(0, 1);
    for (let floor = first; floor <= last; floor++)
      for (const piece of [1, 3, 5, 7]) {
        const every = piece === 1 || piece === 7 ? often : often * 2;
        if ((floor + (piece > 4 ? shift : 0)) % every) continue;
        result.push({ y: floor * FLOOR, q: piece + 0.5, half: 1.3, deep: 1.35 });
      }
  }
  return result;
}

/** All balconies of a body that leave room for the lift, the bridges and the gardens. */
export function balconies(
  design: Design,
  body: Body,
  rng = numbers(design, body),
): { shape: Plan; seat: Seat; seed: number }[] {
  const machines = body.skin === 'blade' ? undefined : technicalFloor(design, body);
  const result: { shape: Plan; seat: Seat; seed: number }[] = [];
  for (const seat of seats(design, body, rng)) {
    const own = Math.floor(rng.next() * 0x7fffffff);
    const shape = planOf(body, seat.y);
    if (!isFree(design, shape, seat, machines)) continue;
    if (body.skin === 'weave' && isSharp(shape, seat)) continue;
    result.push({ shape, seat, seed: own });
  }
  return result;
}

/** Deep frames around single windows, scattered over the free glass. */
function frames(design: Design, body: Body, rng: Random): Seat[] {
  if (design.family !== 'exo' && design.family !== 'helix') return [];
  const result: Seat[] = [];
  const first = Math.round(body.y0 / FLOOR) + 1;
  const last = Math.round(body.y1 / FLOOR) - 2;
  const places = design.family === 'helix' ? finPlaces(design.bodies[0]!.at(BASE)) : undefined;
  for (let floor = first; floor <= last; floor++) {
    const y = floor * FLOOR;
    if (floor % 12 === 11) continue;
    for (let k = 0; k < 2; k++) {
      const pick = rng.next();
      if (!rng.chance(0.42)) continue;
      const edge = measure(body.at(y));
      if (places) {
        const i = Math.floor(pick * FINS);
        const a = places[i]!;
        let b = places[(i + 1) % FINS]!;
        if (b < a) b += 8;
        const half = (edge.at(b) - edge.at(a)) / 2 - 0.36;
        result.push({ y, q: edge.on((edge.at(a) + edge.at(b)) / 2), half, deep: 0 });
      } else {
        // Whole panes of 1.5 m on the straight sides
        const side = Math.floor(pick * 4) * 2;
        const [from, to] = [edge.at(side), edge.at(side + 0.999)];
        const pane = Math.round((from + 1.8 + ((pick * 4) % 1) * (to - from - 3.6)) / 1.5) * 1.5;
        result.push({ y, q: edge.on(pane), half: 1.5, deep: 0 });
      }
    }
  }
  return result;
}

/** Planted gallery that runs around the whole tower. */
function gallery(d: Draft, design: Design, style: Style, shape: Plan, y: number, rng: Random) {
  const around = d.around(true);
  const n = around.length;
  const edge = measure(shape);
  const seeds = around.map(() => [rng.next(), rng.next()] as const);
  const ring = (rows: number, profile: (j: number, i: number) => readonly [number, number]) =>
    d.grid(n, rows, true, (i, j, p) => {
      const [out, up] = profile(j, i % n);
      const at = locate(shape, around[i % n]!, out, s);
      p[0] = at.x;
      p[1] = y + up;
      p[2] = at.z;
      p[3] = edge.at(around[i % n]! + (i === n ? 8 : 0));
      p[4] = out + up;
      p[5] = j === 0 ? 0.65 : 1;
    });
  const deep = 1.75;
  d.use('ceramic', style.shell, 0.12, 0.4);
  if (d.lod === 0)
    ring(4, (j) =>
      j === 0
        ? [0, -0.75]
        : j === 1
          ? [deep * 0.7, -0.38]
          : j === 2
            ? [deep, 0]
            : j === 3
              ? [deep, 0.4]
              : [deep - 0.12, 0.44],
    );
  else ring(1, (j) => (j ? [deep, 0.42] : [0.1, -0.6]));
  if (d.lod < 2) {
    d.use('timber', design.palette.accent, 0.25, 0.3, 0.85);
    d.ledge(shape, y + 0.1, around, true, -0.05, deep - 0.4);
  }
  d.use('planter', style.green, 0.35, 0.4, 0.95);
  ring(d.by(2, 1, 1, 1), (j, i) => {
    const [a, b] = seeds[i]!;
    return j === 0
      ? [deep + (a > 0.6 ? 0.12 : -0.03), 0.4 - Math.max(0, a - 0.6) * 2]
      : j === 1 && d.lod === 0
        ? [deep + 0.05, 0.5 + b * 0.25]
        : [deep - 0.45, 0.45 + b * 0.75];
  });
}

/** Solar panes between the fins of a crown. The sides where bridges arrive stay open. */
function panes(d: Draft, design: Design): void {
  const { height, bodies } = design;
  const places = finPlaces(bodies[0]!.at(BASE));
  const extra = clamp((height - BASE) * 0.13, 7, 24);
  // The shortest fin of the crown is a third of its height.
  const [low, high] = [height + 0.9, height + extra * 0.29];
  const rows = d.by(3, 2, 1, 1);
  for (let i = 0; i < FINS; i++) {
    const a = places[i]!;
    let b = places[(i + 1) % FINS]!;
    if (b < a) b += 8;
    const middle = (a + b) / 2;
    const isBridge = Math.abs((middle % 2) - 0.5) < 0.45;
    if (isBridge || locate(bodies[0]!.at(height), middle, 0, s).nx > -0.2) continue;
    d.sheet(
      1,
      rows,
      0.05,
      (side, j, p) => {
        const y = low + ((high - low) * j) / rows;
        const q = a + (b - a) * (0.09 + 0.82 * side);
        const at = locate(bodies.at(-1)!.at(y), q, 0.55 + ((y - height) / extra) * 1.3, s);
        p[0] = at.x;
        p[1] = y;
        p[2] = at.z;
        p[3] = side * 2.4;
        p[4] = y - low;
      },
      () => d.use('solar', [1, 1.05, 1.05], 0.1, 0.5),
      () => d.use('solar', [0.8, 0.9, 0.9], 0.1, 0.4),
    );
  }
}

export function storeys(d: Draft, design: Design): void {
  if (d.lod > 2) return;
  const { palette, seed } = design;
  const taste = new Random((seed ^ 0x57e1) >>> 0);
  const style: Style = {
    shell: taste.chance(0.6) ? palette.shell : palette.accent,
    cloth: taste.pick(CLOTH),
    green: taste.pick(GREENS),
    shade: taste.pick([0, 0.2, 0.35, 0.6]),
  };
  if (design.family === 'helix' && taste.chance(0.7)) panes(d, design);
  for (const body of design.bodies) {
    if (body.skin === 'core') continue;
    const rng = numbers(design, body);
    const machines = technicalFloor(design, body);
    if (machines !== undefined && ['fins', 'bones', 'gills', 'weave'].includes(body.skin))
      louvres(d, design, body, machines);
    const taken = new Set<string>();
    for (const { shape, seat, seed: own } of balconies(design, body, rng)) {
      taken.add(`${seat.y} ${Math.round(seat.q)}`);
      balcony(d, design, style, shape, seat, new Random(own));
    }
    if (d.lod < 2)
      for (const seat of frames(design, body, rng)) {
        const shape = planOf(body, seat.y);
        if (taken.has(`${seat.y} ${Math.round(seat.q)}`) || !isFree(design, shape, seat, machines))
          continue;
        portal(d, style.shell, shape, seat, 0.42);
      }
    if (d.lod < 2 && (body.skin === 'waves' || body.skin === 'bands'))
      for (const seat of awnings(body, rng)) {
        const shape = planOf(body, seat.y + FLOOR / 2);
        if (isFree(design, shape, seat)) sail(d, style, shape, seat);
      }
    if (body.skin === 'gills')
      for (let y = BASE + FLOOR * 8; y < design.height - 6; y += FLOOR * 8) {
        const isClear = design.terraces.every((t) => Math.abs(t.y - y) > FLOOR * 1.6);
        if (y > body.y0 && y < body.y1 && isClear) gallery(d, design, style, body.at(y), y, rng);
      }
  }
}

/** Sun sails over the deep places of slabs that run around every floor. */
function awnings(body: Body, rng: Random): Seat[] {
  const result: Seat[] = [];
  const last = Math.round(body.y1 / FLOOR) - 1;
  for (let floor = Math.round(body.y0 / FLOOR) + 1; floor < last; floor++) {
    const q = rng.int(0, 3) * 2 + rng.range(0.25, 0.75);
    if (!rng.chance(0.45)) continue;
    // Two or three neighbours belong together.
    const edge = measure(body.at(floor * FLOOR));
    const count = rng.int(2, 3);
    for (let i = 0; i < count; i++)
      result.push({
        y: floor * FLOOR,
        q: edge.on(edge.at(q) + (i - (count - 1) / 2) * 3.1),
        half: 1.5,
        deep: 1.55,
      });
  }
  return result;
}

/** Whether a place lies in a narrow corner. */
function isSharp(shape: Plan, { q, half }: Seat): boolean {
  const edge = measure(shape);
  const a = locate(shape, edge.on(edge.at(q) - half), 0, spot());
  const b = locate(shape, edge.on(edge.at(q) + half), 0, spot());
  return a.nx * b.nx + a.nz * b.nz < 0.6;
}
