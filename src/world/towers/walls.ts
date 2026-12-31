import type { Lot } from '../plan/buildings.ts';
import { Random } from '../random.ts';
import { base } from './base.ts';
import { crown } from './crown.ts';
import { BASE, DEEP, describeTower, domeOf, PLINTH, type Body, type Skin } from './design.ts';
import { solidsOf } from './ghost.ts';
import { addLobbyVolumes } from './lobby-build.ts';
import { NICHE } from './lobby-shell.ts';
import { measureHall } from './lobby.ts';
import { sailVolumes } from './sails.ts';
import { columns, grow, locate, plan, spot, type Plan } from './shape.ts';
import { isOvergrown, planOf, structure } from './skins.ts';
import type { Volume } from './volumes.ts';

/** Corners of a convex solid in the city, three numbers each. */
export type Hull = Float32Array;

/** How far ribs, waves and nets stand out of the plan of a facade. */
const PROUD: Record<Skin, number> = {
  fins: 0.2,
  waves: 0.45,
  bones: 0.2,
  blade: 0.2,
  bands: 0.2,
  gills: 0.2,
  weave: 0.2,
  core: 0,
};
/** The ivy around a core: shares of its height, and how far it reaches. */
const IVY = [
  [0, 1],
  [0.2, 0.7],
  [0.6, 0.6],
  [1, 2.6],
] as const;
/** Height of the gallery around the lobby. */
const GALLERY = 6.45;
/** Walls that turn or lean are cut into pieces of about this height. */
const SLICE = 7;

const around = (p: Plan): number[] =>
  Math.max(p.corner, p.other) < 1 ? columns(3, 2) : columns(3, 4);

/** Heights that describe the form of a body well enough: more of them where it is round. */
function rings({ y0, y1, at, round }: Body): number[] {
  if (round > 0) {
    const ends = [0, 0.4, 1.1, 2.6];
    return [...ends.map((up) => y0 + up), ...ends.toReversed().map((up) => y1 - up)];
  }
  const [a, b, c] = [at(y0), at((y0 + y1) / 2), at(y1)];
  const still = [b, c].every((p) =>
    Object.keys(a).every((k) => p[k as keyof Plan] === a[k as keyof Plan]),
  );
  const count = still ? 1 : Math.ceil((y1 - y0) / SLICE);
  return Array.from({ length: count + 1 }, (_, i) => y0 + ((y1 - y0) * i) / count);
}

/**
 * The walls and floors of a skyscraper for the player, along the outlines that are drawn. Plans for
 * goals, lifts, rings and bridges use the plainer boxes of `towerVolumes`, so that no place in the
 * city moves when something changes here.
 */
export function towerHulls(lot: Lot): Hull[] {
  const design = describeTower(lot);
  const { hx, hz, lobby, bodies, terraces, family, height } = design;
  const cos = Math.cos(lot.facing);
  const sin = Math.sin(lot.facing);
  const s = spot();
  const result: Hull[] = [];
  /** A solid between outlines at different heights, up to `end` on the side of the street. */
  const cut = (end: number, ...edges: readonly (readonly [outline: Plan, y: number])[]): void => {
    const corners: number[] = [];
    for (const [outline, y] of edges)
      for (const q of around(outline)) {
        const { x: far, z } = locate(outline, q, 0, s);
        const x = Math.min(far, end);
        corners.push(lot.x + x * cos - z * sin, lot.y + y, lot.z + x * sin + z * cos);
      }
    result.push(new Float32Array(corners));
  };
  const add = (...edges: readonly (readonly [outline: Plan, y: number])[]): void =>
    cut(Infinity, ...edges);
  const site = plan(hx, hz, 1.5);
  add([site, DEEP], [site, PLINTH]);
  const glass = grow(lobby, 0.08);
  // An open hall has its own walls, see `towerProps`. Only the block behind it is solid.
  add([glass, design.open ? GALLERY : 0], [glass, BASE]);
  if (design.open) cut(measureHall(design).x0 - NICHE.deep, [glass, 0], [glass, GALLERY]);
  const gallery = grow(lobby, 1.35);
  add([gallery, GALLERY], [gallery, GALLERY + 0.35]);
  for (const body of bodies) {
    if (isOvergrown(body)) {
      const { y0, y1 } = body;
      const edges = IVY.map(([t, out]) => [grow(body.at(y0), out), y0 + (y1 - y0) * t] as const);
      edges.slice(1).forEach((edge, i) => add(edges[i]!, edge));
      continue;
    }
    const heights = rings(body);
    const edges = heights.map((y) => [grow(planOf(body, y), PROUD[body.skin]), y] as const);
    // Only a round body is convex over its whole height.
    if (body.round > 0) add(...edges);
    else edges.slice(1).forEach((edge, i) => add(edges[i]!, edge));
  }
  for (const { y, outline, slab } of terraces)
    if (slab > 0) add([grow(outline, -0.5), y - slab], [outline, y - slab * 0.3], [outline, y]);
  if (family === 'pods') {
    const { x, z, r } = domeOf(design);
    // The glass house, up to where it is nearly flat
    const edges = [0, 0.25, 0.5, 0.75, 0.9].map((t) => {
      const flat = Math.cos(t * 1.5708) ** 0.8 * r;
      return [plan(flat, flat, flat, { x, z }), height + Math.sin(t * 1.5708) * r * 1.15] as const;
    });
    add(...edges);
  }
  return result;
}

/** Everything else at a skyscraper that stops the player, as boxes. */
export function towerProps(lot: Lot, ground: (x: number, z: number) => number): Volume[] {
  const design = describeTower(lot);
  const cos = Math.cos(lot.facing);
  const sin = Math.sin(lot.facing);
  const local = (x: number, z: number): number =>
    ground(lot.x + x * cos - z * sin, lot.z + x * sin + z * cos) - lot.y;
  // Where things stand does not depend on the random numbers.
  const drawn = solidsOf([lot.x, lot.y, lot.z, lot.facing], (d) => {
    base(d, design, new Random(lot.seed), local);
    structure(d, design);
    crown(d, design, new Random(lot.seed));
    if (!design.open) return;
    const { x0, half, height } = measureHall(design);
    // The wall of the core, with the niche of the lifts in its middle
    const wall = x0 - NICHE.deep / 2;
    const wide = (half - NICHE.half) / 2;
    for (const side of [-1, 1])
      d.barrier(wall, side * (half - wide), 0, NICHE.deep / 2, wide, 0, PLINTH + height, false);
    d.barrier(wall, 0, 0, NICHE.deep / 2, NICHE.half, PLINTH + NICHE.high, PLINTH + height, false);
    addLobbyVolumes(design, ({ x, z, turn, hx, hz }, bottom, top, walkable) => {
      // The block behind the hall has round corners, see `towerHulls`.
      if (bottom === 0 && hz === design.lobby.hz - 0.35) return;
      d.barrier(x, z, turn, hx, hz, bottom, top, walkable);
    });
  });
  return [...drawn, ...sailVolumes(lot)];
}
