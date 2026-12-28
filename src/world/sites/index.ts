import { createGoals } from '../../gameplay/goals.ts';
import type { Furniture } from '../street/furniture.ts';
import type { Boxes } from '../street/shapes.ts';
import { TAU } from '../street/shapes.ts';
import type { Random } from '../random.ts';
import type { CityPlan } from '../plan/plan.ts';
import { LIGHT_GARDENS, SITES } from '../plan/layout.ts';
import { lotHeight } from '../greybox.ts';
import { Draft } from '../towers/draft.ts';
import { LIFT, outline, type Site } from './common.ts';
import { bestSign, garden, type Growth } from './garden.ts';
import { light } from './light.ts';
import { solar } from './solar.ts';
import { tram } from './tram.ts';
import { water } from './water.ts';
import { wind } from './wind.ts';

export const SITE_KINDS = ['solarsite', 'windsite', 'gardensite', 'watersite', 'tramsite'] as const;
/** Terraces of the light gardens. */
export const LIGHT_KIND = 'lightsite';
export type SiteKind = (typeof SITE_KINDS)[number];

const DIRECTIONS = 48;
/** Free lawn between a terrace and the lane around it. */
const MARGIN = 0.35;
/** Half the side of a square of ground that plants and people keep free. */
export const PLOT = 4;

function siteOf({ kind, cuts }: Furniture): Site {
  if (kind === 'solarsite') return solar;
  if (kind === 'windsite') return wind;
  if (kind === 'watersite') return water;
  if (kind === 'tramsite') return tram;
  if (kind === LIGHT_KIND) return light;
  return garden(growthOf(cuts!));
}

/** Numbers travel to the worker in a plain list. */
export function growthOf(cuts: readonly number[][]): Growth {
  const [x, z, top, stemX, stemZ, sign] = cuts[1] as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  return { x, z, top, stemX, stemZ, sign };
}

/** Finds a free way through the air from the plaza to the roof with the first blossom. */
function growTo(plan: Omit<CityPlan, 'furniture'>, x: number, z: number, y: number): Growth {
  const first = createGoals({ ...plan, furniture: [] }).vine[0]!;
  const lot = plan.lots.find((other) => other.x === first.x && other.z === first.z)!;
  const c = Math.cos(lot.facing);
  const s = Math.sin(lot.facing);
  const top = first.y - y;
  const others = plan.lots.filter(
    (other) =>
      other !== lot &&
      other.floors > 0 &&
      Math.hypot(other.x - x, other.z - z) < 90 &&
      other.y + lotHeight(other.floors) > first.y - 0.6,
  );
  const inside = (px: number, pz: number, margin: number): boolean =>
    others.some((other) => {
      const oc = Math.cos(other.facing);
      const os = Math.sin(other.facing);
      const dx = x + px - other.x;
      const dz = z + pz - other.z;
      return (
        Math.abs(dx * oc + dz * os) < other.depth / 2 + margin &&
        Math.abs(dz * oc - dx * os) < other.width / 2 + margin
      );
    });
  const toRoof = Math.atan2(lot.z - z, lot.x - x);
  let best: Omit<Growth, 'sign'> | undefined;
  let least = Infinity;
  for (const r of [0, 4, 8]) {
    for (const turn of [0, -0.4, 0.4, -0.9, 0.9, -1.5, 1.5]) {
      const stemX = Math.cos(toRoof + turn) * r;
      const stemZ = Math.sin(toRoof + turn) * r;
      // The closest point of the roof, but not at a corner
      const dx = x + stemX - lot.x;
      const dz = z + stemZ - lot.z;
      const limit = (value: number, half: number): number => Math.max(-half, Math.min(half, value));
      const along = dx * c + dz * s;
      const side = dz * c - dx * s;
      const front = Math.abs(along) / lot.depth > Math.abs(side) / lot.width;
      const a = front
        ? (Math.sign(along) * lot.depth) / 2
        : limit(along, Math.max(0, lot.depth / 2 - 2.4));
      const b = front
        ? limit(side, Math.max(0, lot.width / 2 - 2.4))
        : (Math.sign(side) * lot.width) / 2;
      const wall = { x: lot.x + a * c - b * s - x, z: lot.z + a * s + b * c - z };
      const length = Math.hypot(wall.x - stemX, wall.z - stemZ);
      let cost = length;
      for (let t = 0; t <= 1; t += 1 / 40)
        if (inside(stemX + (wall.x - stemX) * t, stemZ + (wall.z - stemZ) * t, 1.7)) cost += 100;
      if (cost < least) {
        least = cost;
        best = { ...wall, top, stemX, stemZ };
      }
    }
  }
  return { ...best!, sign: bestSign(best!) };
}

/** The terraces of the five puzzles and the light gardens, and the ground that they keep free. */
export function planSites(plan: Omit<CityPlan, 'furniture'>): Furniture[] {
  const result: Furniture[] = [];
  for (const { id, x, z, radius } of [...SITES, ...LIGHT_GARDENS]) {
    const y = plan.height.sample(x, z);
    const free = Array.from({ length: DIRECTIONS }, (_, i) => {
      const a = (i / DIRECTIONS) * TAU;
      let r = 8;
      while (
        r < radius &&
        plan.streetEdge.sample(x + Math.cos(a) * (r + 0.1), z + Math.sin(a) * (r + 0.1)) > MARGIN
      ) {
        r += 0.1;
      }
      return r;
    });
    // Steps follow a soft outline, but never leave the free ground.
    const at = (i: number): number => free[(i + DIRECTIONS) % DIRECTIONS]!;
    const least = free.map((_, i) => Math.min(at(i - 1), at(i), at(i + 1)));
    const radii = least.map(
      (r, i) =>
        (r * 2 + least[(i + 1) % DIRECTIONS]! + least[(i + DIRECTIONS - 1) % DIRECTIONS]!) / 4,
    );
    const cuts = [radii];
    if (id === 'garden') {
      const { x: wx, z: wz, top, stemX, stemZ, sign } = growTo(plan, x, z, y);
      cuts.push([wx, wz, top, stemX, stemZ, sign]);
    }
    const reach = outline(radii);
    result.push({
      kind: LIGHT_GARDENS.some((other) => other.id === id) ? LIGHT_KIND : `${id}site`,
      x,
      y,
      z,
      angle: 0,
      seed: (radius * 0.137) % 1,
      size: radius - 2,
      cuts,
    });
    const count = Math.ceil(radius / (PLOT * 2));
    for (let i = -count; i <= count; i++) {
      for (let j = -count; j <= count; j++) {
        const px = i * PLOT * 2;
        const pz = j * PLOT * 2;
        // The point of this piece that is closest to the middle
        const near = Math.hypot(Math.max(0, Math.abs(px) - PLOT), Math.max(0, Math.abs(pz) - PLOT));
        if (near > reach(Math.atan2(pz, px)) - 0.3) continue;
        result.push({ kind: 'plot', x: x + px, y, z: z + pz, angle: 0, seed: 0 });
      }
    }
  }
  return result;
}

export function buildSite(d: Draft, rng: Random, item: Furniture): void {
  siteOf(item).draw({
    d,
    rng,
    reach: outline(item.cuts![0]!),
    spot: (x, z, angle, y = LIFT) =>
      new Draft(d.out, d.lod, item.x + x, item.y + y, item.z + z, angle),
  });
}

export function shapeSite(boxes: Boxes, item: Furniture): void {
  const reach = outline(item.cuts![0]!);
  const count = 24;
  // Slices of a round cake: the lower step, and the floor on top of it
  for (const [by, top] of [
    [0, 0.16],
    [0.62, LIFT],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      const r = reach(a) - by;
      boxes.add(
        (Math.cos(a) * r) / 2,
        (Math.sin(a) * r) / 2,
        r / 2,
        r * Math.tan(Math.PI / count),
        -0.6,
        top,
        true,
        a,
      );
    }
  }
  siteOf(item).shape(boxes);
}
