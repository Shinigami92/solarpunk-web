import { Random } from '../random.ts';
import { lathe, TAU } from '../street/shapes.ts';
import type { SurfaceMesh, Vec3 } from '../surface.ts';
import {
  BAY,
  BED,
  COLUMN,
  COLUMNS,
  CROWN,
  DOME,
  domeHeight,
  HALF,
  ISLE_TOP,
  ISLES,
  LIFT,
  PLINTH,
  SPRING,
  type Round,
  type Spot,
} from './layout.ts';
import { drawing } from './masonry.ts';

/** Roots of the city's trees, and what lives on them without any sun. */

export interface Root {
  points: Vec3[];
  thick: number;
  /** Share of the thickness that is left at the end. */
  thin: number;
}

/** Smooth line through a few places. */
function smoothLine(places: readonly Vec3[], steps: number): Vec3[] {
  const result: Vec3[] = [];
  const at = (i: number): Vec3 => places[Math.min(places.length - 1, Math.max(0, i))]!;
  for (let i = 0; i < places.length - 1; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const point = [0, 1, 2].map(
        (q) =>
          0.5 *
          (2 * b[q]! +
            (c[q]! - a[q]!) * t +
            (2 * a[q]! - 5 * b[q]! + 4 * c[q]! - e[q]!) * t * t +
            (3 * b[q]! - a[q]! - 3 * c[q]! + e[q]!) * t * t * t),
      );
      result.push([point[0]!, point[1]!, point[2]!]);
    }
  }
  result.push(at(places.length - 1));
  return result;
}

/** Column that a root winds around on its way down. */
const HOSTS: readonly Spot[] = [
  { x: 1.5 * BAY, z: 1.5 * BAY },
  { x: -1.5 * BAY, z: -1.5 * BAY },
  { x: 1.5 * BAY, z: -1.5 * BAY },
  { x: -1.5 * BAY, z: 1.5 * BAY },
  { x: -2.5 * BAY, z: -0.5 * BAY },
  { x: 2.5 * BAY, z: 1.5 * BAY },
  { x: 0.5 * BAY, z: 3.5 * BAY },
  { x: -1.5 * BAY, z: 2.5 * BAY },
  { x: -3.5 * BAY, z: 1.5 * BAY },
  { x: 1.5 * BAY, z: -3.5 * BAY },
];

export const ROOTS: readonly Root[] = (() => {
  const rng = new Random(7302);
  const roots: Root[] = [];
  const add = (places: Vec3[], thick: number, thin: number, steps = 7): void => {
    roots.push({ points: smoothLine(places, steps), thick, thin });
  };
  // Bundles that hang from the light wells down to the isles, and spread there
  for (const isle of ISLES) {
    const well = { x: Math.round(isle.x / BAY) * BAY, z: Math.round(isle.z / BAY) * BAY };
    const strands = 9;
    for (let k = 0; k < strands; k++) {
      const a = (k / strands) * TAU + rng.range(-0.2, 0.2);
      const twist = rng.range(1.6, 2.6);
      const thick = k < 4 ? rng.range(0.13, 0.19) : rng.range(0.06, 0.1);
      const places: Vec3[] = [];
      const levels = [CROWN + 1.6, CROWN - 0.1, 9, 7, 5.2, 3.4, 1.9, 0.9, 0.42, 0.2, -0.05, -0.5];
      levels.forEach((y, i) => {
        const t = i / (levels.length - 1);
        // Tight in the middle, wide at the top and at the foot
        const wide =
          y > 9
            ? 0.95
            : y > 1.5
              ? 0.2 + 0.05 * (y - 3) ** 2 * 0.35 + rng.range(-0.05, 0.05)
              : 0.42 + (1.9 - y) ** 2.1 * 0.42;
        const turn = a + t * twist + (y < 1 ? rng.range(-0.15, 0.15) : 0);
        const lean = Math.min(1, Math.max(0, (CROWN - y) / CROWN));
        places.push([
          well.x + (isle.x - well.x) * lean + Math.cos(turn) * wide,
          y,
          well.z + (isle.z - well.z) * lean + Math.sin(turn) * wide,
        ]);
      });
      add(places, thick, k < 4 ? 0.45 : 0.3, 5);
    }
  }
  // Roots that come over the vaults and wind around columns
  HOSTS.forEach((host, h) => {
    const inner = h < 4;
    for (let k = 0; k < (inner ? 3 : 2); k++) {
      const a = Math.atan2(-host.z, -host.x) + (k - 1) * 0.9 + rng.range(-0.3, 0.3);
      const thick = k === 0 ? rng.range(0.16, 0.22) : rng.range(0.07, 0.11);
      const places: Vec3[] = [];
      if (inner) {
        // From the eye along the dome
        const from = Math.atan2(host.z, host.x) + (k - 1) * 0.22;
        for (const r of [1.6, 2.4, 4.5, 7, 9.6, 11.6])
          places.push([
            Math.cos(from + Math.sin(r + k) * 0.06) * r,
            domeHeight(r) - 0.1 - (r < 2 ? -1 : 0),
            Math.sin(from + Math.sin(r + k) * 0.06) * r,
          ]);
      } else {
        places.push(
          [host.x + Math.cos(a) * 2.4, CROWN - 0.4 + 1, host.z + Math.sin(a) * 2.4],
          [host.x + Math.cos(a) * 2.2, CROWN - 1, host.z + Math.sin(a) * 2.2],
          [host.x + Math.cos(a) * 1.3, SPRING + 0.9, host.z + Math.sin(a) * 1.3],
        );
      }
      const turns = rng.range(0.55, 1.15) * (k % 2 ? -1 : 1);
      const down = [7.2, 6.2, 5.2, 4, 2.8, 1.6, 0.7];
      down.forEach((y, i) => {
        const wrap = a + (i / down.length) * turns * TAU;
        const r = (y > 5.8 ? 0.82 : COLUMN.radius + thick * 0.7) + (y < 1 ? 0.18 : 0);
        places.push([host.x + Math.cos(wrap) * r, y, host.z + Math.sin(wrap) * r]);
      });
      const end = a + turns * TAU * 0.95;
      const reach = rng.range(1.5, 2.6);
      places.push(
        [host.x + Math.cos(end) * 0.95, 0.12, host.z + Math.sin(end) * 0.95],
        [
          host.x + Math.cos(end + 0.3) * reach * 0.8,
          -0.16,
          host.z + Math.sin(end + 0.3) * reach * 0.8,
        ],
        [host.x + Math.cos(end + 0.5) * reach, BED - 0.1, host.z + Math.sin(end + 0.5) * reach],
      );
      add(places, thick, 0.4, 5);
    }
  });
  // Fine roots that hang from the eye of the dome and from the vaults
  for (let k = 0; k < 15; k++) {
    const a = (k / 15) * TAU + rng.range(-0.15, 0.15);
    const r = DOME.eye - 0.12;
    const long = rng.range(1.6, 5.6);
    const top = domeHeight(r);
    const places: Vec3[] = [[Math.cos(a) * r, top + 1.4, Math.sin(a) * r]];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const sway = Math.sin(k * 2.3 + t * 5) * 0.14 * t;
      places.push([
        Math.cos(a + sway) * (r - 0.1 - 0.25 * t),
        top - long * t,
        Math.sin(a + sway) * (r - 0.1 - 0.25 * t),
      ]);
    }
    add(places, rng.range(0.03, 0.075), 0.12, 4);
  }
  for (let k = 0; k < 44; k++) {
    const x = rng.int(-4, 4) * BAY + rng.range(-1.7, 1.7);
    const z = rng.int(-4, 4) * BAY + rng.range(-1.7, 1.7);
    if (Math.max(Math.abs(x), Math.abs(z)) < BAY * 1.6) continue;
    if (Math.hypot(x - LIFT.x, z - LIFT.z) < 4.5) continue;
    const long = rng.range(0.7, 3.2);
    const places: Vec3[] = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      places.push([
        x + Math.sin(k + t * 4) * 0.12 * t,
        CROWN + 0.2 - (long + 0.2) * t,
        z + Math.cos(k * 1.7 + t * 3) * 0.12 * t,
      ]);
    }
    add(places, rng.range(0.018, 0.05), 0.15, 4);
  }
  // Large roots that lie on the walls
  for (let k = 0; k < 16; k++) {
    const side = k % 4;
    const a = (side / 4) * TAU;
    let along = rng.range(-HALF + 3, HALF - 3);
    // Neither over the pictures nor behind the lift
    if (side === 0 && Math.abs(along) < BAY * 2.5) along = Math.sign(along || 1) * BAY * 3.4;
    if (side === 2 && Math.abs(along) < 4) along = 6;
    const places: Vec3[] = [];
    const drift = rng.range(-0.5, 0.5);
    for (const y of [10.4, 9, 7.4, 6, 4.6, 3.2, 2, 1, 0.35, -0.02]) {
      const out = y > 1.2 ? 0.05 : y > 0.5 ? 0.3 : 0.55 + (0.5 - y);
      const s = along + drift * (10 - y) * 0.35 + Math.sin(y * 1.3 + k) * 0.35;
      const x = HALF - out;
      places.push([x * Math.cos(a) - s * Math.sin(a), y, x * Math.sin(a) + s * Math.cos(a)]);
    }
    add(places, rng.range(0.07, 0.17), 0.4, 5);
  }
  return roots;
})();

export const buildRoots = (): SurfaceMesh =>
  drawing((d) => {
    ROOTS.forEach(({ points, thick, thin }, k) => {
      const tone = 0.75 + ((k * 7) % 6) * 0.07;
      d.use('rock', [0.86 * tone, 0.66 * tone, 0.48 * tone], 0.7, 0.9, 0.95);
      const lumps = (t: number): number =>
        thick *
        (1 - (1 - thin) * t) *
        (1 + 0.13 * Math.sin(t * 31 + k * 2) + 0.08 * Math.sin(t * 73 + k));
      d.tube(points, lumps, thick > 0.12 ? 10 : thick > 0.055 ? 7 : 5);
    });
  });

export type MushroomKind = 0 | 1 | 2 | 3;
export interface Mushroom {
  kind: MushroomKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  tilt: number;
  size: number;
  color: Vec3;
}

const AQUA: Vec3 = [0.05, 0.85, 0.72];
const BLUE: Vec3 = [0.08, 0.38, 1];
const VIOLET: Vec3 = [0.46, 0.16, 1];
const PINK: Vec3 = [1, 0.18, 0.6];

/** A group of mushrooms that shines as one light. */
export interface Cluster {
  x: number;
  y: number;
  z: number;
  color: Vec3;
  power: number;
}

const grown = (() => {
  const rng = new Random(5150);
  const mushrooms: Mushroom[] = [];
  const clusters: Cluster[] = [];
  const cluster = (
    x: number,
    y: number,
    z: number,
    spread: number,
    count: number,
    color: Vec3,
    big: number,
    height: (px: number, pz: number) => number = () => y,
    free: (px: number, pz: number) => boolean = () => true,
  ): void => {
    const main = rng.pick([0, 0, 1, 2] as const);
    let power = 0;
    for (let k = 0; k < count; k++) {
      const a = rng.range(0, TAU);
      const r = spread * rng.next() ** 0.7;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (!free(px, pz)) continue;
      const size = big * (k === 0 ? 1.15 : rng.range(0.3, 0.95));
      const shift = rng.range(-0.1, 0.1);
      mushrooms.push({
        kind: rng.chance(0.75) ? main : rng.pick([0, 1, 2] as const),
        x: px,
        y: height(px, pz) - 0.02,
        z: pz,
        yaw: rng.range(0, TAU),
        tilt: rng.range(0.02, 0.24),
        size,
        color: [color[0] + shift * 0.6, color[1] + shift, color[2] - shift * 0.4],
      });
      power += size;
    }
    if (power > 0) clusters.push({ x, y: y + big * 0.55, z, color, power });
  };
  ISLES.forEach((isle, i) => {
    const hue = [AQUA, VIOLET, BLUE, AQUA][i]!;
    const other = [VIOLET, AQUA, PINK, BLUE][i]!;
    const top = (px: number, pz: number): number => {
      const t = Math.hypot(px - isle.x, pz - isle.z) / isle.r;
      return ISLE_TOP * (1 - t ** 2.3) - 0.01;
    };
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + 0.3;
      const r = isle.r * (k % 2 ? 0.46 : 0.7);
      cluster(
        isle.x + Math.cos(a) * r,
        0.25,
        isle.z + Math.sin(a) * r,
        0.42,
        8,
        k % 3 === 1 ? other : hue,
        k % 2 ? 0.62 : 0.4,
        top,
      );
    }
  });
  // At the foot of the columns, on their plinths and in the water next to them
  COLUMNS.forEach((c, i) => {
    const far = Math.hypot(c.x, c.z);
    if (far < BAY * 1.7 || !rng.chance(0.62)) return;
    const hue = rng.pick([AQUA, AQUA, BLUE, VIOLET, VIOLET, PINK]);
    const a = rng.range(0, TAU);
    const outside = (px: number, pz: number): boolean =>
      Math.hypot(px - c.x, pz - c.z) > COLUMN.radius + 0.07 &&
      Math.max(Math.abs(px - c.x), Math.abs(pz - c.z)) < PLINTH - 0.04;
    cluster(
      c.x + Math.cos(a) * 0.5,
      0.14,
      c.z + Math.sin(a) * 0.5,
      0.34,
      9,
      hue,
      0.3,
      () => 0.14,
      outside,
    );
    // Shelves that climb up the shaft
    if (i % 2 === 0) {
      const start = rng.range(0, TAU);
      const count = rng.int(4, 9);
      let power = 0;
      for (let k = 0; k < count; k++) {
        const y = 0.9 + k * rng.range(0.2, 0.36);
        const turn = start + k * 0.42 + rng.range(-0.2, 0.2);
        const size = rng.range(0.24, 0.5) * (1 - k * 0.05);
        const r = COLUMN.radius * (1 - 0.13 * ((y - COLUMN.base) / 5) ** 1.6) - 0.03;
        mushrooms.push({
          kind: 3,
          x: c.x + Math.cos(turn) * r,
          y,
          z: c.z + Math.sin(turn) * r,
          yaw: -turn,
          tilt: 0,
          size,
          color: hue,
        });
        power += size;
      }
      clusters.push({
        x: c.x + Math.cos(start) * 0.8,
        y: 1.7,
        z: c.z + Math.sin(start) * 0.8,
        color: hue,
        power: power * 0.6,
      });
    }
  });
  // In the corner between the walk and the walls, and on the sills of the niches
  for (let k = 0; k < 44; k++) {
    const side = k % 4;
    const along = rng.range(-HALF + 1, HALF - 1);
    if (side === 2 && Math.abs(along) < 3.5) continue;
    if (side === 0 && Math.abs(along) < 2) continue;
    const out = 0.52;
    const a = (side / 4) * TAU;
    const x = HALF - out;
    cluster(
      x * Math.cos(a) - along * Math.sin(a),
      0,
      x * Math.sin(a) + along * Math.cos(a),
      0.3,
      7,
      rng.pick([AQUA, BLUE, VIOLET, PINK]),
      rng.range(0.26, 0.5),
      () => 0,
      (px, pz) => Math.max(Math.abs(px), Math.abs(pz)) < HALF - 0.3,
    );
  }
  for (let side = 0; side < 4; side++)
    for (let k = -4; k <= 4; k++) {
      if (side === 0 && Math.abs(k) < 3) continue;
      if (side === 2 && k === 0) continue;
      const a = (side / 4) * TAU;
      const x = HALF - 0.17;
      const s = k * BAY;
      cluster(
        x * Math.cos(a) - s * Math.sin(a),
        2.1,
        x * Math.sin(a) + s * Math.cos(a),
        0.15,
        5,
        rng.pick([AQUA, BLUE, VIOLET]),
        0.44,
      );
    }
  return { mushrooms, clusters };
})();
export const MUSHROOMS: readonly Mushroom[] = grown.mushrooms;
export const CLUSTERS: readonly Cluster[] = grown.clusters;

/** Radius of the cap and height of the stem of each kind, for a size of 1. */
const CAPS = [
  { r: 0.26, stem: 0.78, tall: 0.34, lip: 0.02 },
  { r: 0.52, stem: 0.62, tall: 0.15, lip: 0.05 },
  { r: 0.34, stem: 0.42, tall: 0.3, lip: 0.09 },
] as const;

/**
 * Mushroom of size 1. The seed of a vertex tells the shader what it is: 0 for the stem, 0.5 for the
 * gills and 1 for the cap. The uv runs around it and from the edge to the middle.
 */
export const buildMushroom = (kind: MushroomKind): SurfaceMesh =>
  drawing((d) => {
    if (kind === 3) {
      // Half a disc that grows out of a wall, with its back at the origin
      const shelf = (y: (r: number) => number, up: boolean): void =>
        d.grid(12, 4, false, (i, j, p) => {
          const a = ((up ? 1 : -1) * (i / 12 - 0.5) * Math.PI) / 1.05;
          const r = (1 - j / 4) * (1 + 0.07 * Math.sin(i * 2.4)) * 0.62;
          p[0] = Math.cos(a) * r;
          p[1] = y(r / 0.62);
          p[2] = -Math.sin(a) * r;
          p[3] = i / 12;
          p[4] = j / 4;
        });
      d.use('plaster', [1, 1, 1], 0, 1);
      shelf((r) => 0.13 - 0.1 * r ** 2.2, true);
      d.use('plaster', [1, 1, 1], 0, 0.5);
      shelf((r) => -0.05 + 0.08 * r, false);
      return;
    }
    const { r, stem, tall, lip } = CAPS[kind];
    const sides = 16;
    d.use('plaster', [1, 1, 1], 0, 0);
    d.tube(
      [0, 1, 2, 3, 4, 5].map((k): Vec3 => {
        const t = k / 5;
        return [Math.sin(t * 2.4) * 0.045, t * stem, Math.sin(t * 3.1) * 0.02];
      }),
      (t) => 0.05 * (1.25 - 0.5 * t) * (kind === 2 ? 1.7 : 1),
      7,
    );
    const [ox, oz] = [Math.sin(2.4) * 0.045, Math.sin(3.1) * 0.02];
    d.use('plaster', [1, 1, 1], 0, 1);
    const cap: [number, number][] = [];
    for (let k = 0; k <= 7; k++) {
      const a = (k / 7) * (Math.PI / 2);
      cap.push([
        Math.max(0.001, r * Math.cos(a) ** (kind === 0 ? 1.35 : 0.9)),
        stem - lip + (tall + lip) * Math.sin(a) ** (kind === 1 ? 1.3 : 0.9),
      ]);
    }
    lathe(d, ox, oz, cap, sides, { plain: true });
    d.use('plaster', [1, 1, 1], 0, 0.5);
    d.grid(sides, 2, true, (i, j, p) => {
      const a = ((i % sides) / sides) * TAU;
      const far = r * (1 - (j / 2) * 0.86);
      p[0] = ox + Math.cos(a) * far;
      p[1] = stem - lip + (j / 2) * lip * 1.4;
      p[2] = oz + Math.sin(a) * far;
      p[3] = i / sides;
      p[4] = j / 2;
    });
  });

export interface Plant {
  x: number;
  y: number;
  z: number;
  yaw: number;
  size: number;
}

export const FERNS: readonly Plant[] = (() => {
  const rng = new Random(311);
  const plants: Plant[] = [];
  for (const isle of ISLES)
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + rng.range(-0.2, 0.2);
      const r = isle.r * rng.range(0.5, 0.92);
      plants.push({
        x: isle.x + Math.cos(a) * r,
        y: ISLE_TOP * (1 - (r / isle.r) ** 2.3) - 0.03,
        z: isle.z + Math.sin(a) * r,
        yaw: rng.range(0, TAU),
        size: rng.range(0.6, 1.15),
      });
    }
  for (let k = 0; k < 40; k++) {
    const side = k % 4;
    const along = rng.range(-HALF + 0.8, HALF - 0.8);
    if ((side === 2 && Math.abs(along) < 3.6) || (side === 0 && Math.abs(along) < BAY * 2.4))
      continue;
    const a = (side / 4) * TAU;
    const x = HALF - 0.42;
    plants.push({
      x: x * Math.cos(a) - along * Math.sin(a),
      y: -0.02,
      z: x * Math.sin(a) + along * Math.cos(a),
      yaw: rng.range(0, TAU),
      size: rng.range(0.55, 1),
    });
  }
  return plants;
})();

/** Fern with bent fronds, each with its own small leaves. */
export const buildFern = (): SurfaceMesh =>
  drawing((d) => {
    const rng = new Random(88);
    const fronds = 11;
    for (let f = 0; f < fronds; f++) {
      const a = (f / fronds) * TAU * 1.0 + rng.range(-0.2, 0.2);
      const rise = rng.range(0.5, 1.15);
      const long = rng.range(0.75, 1.1);
      const c = Math.cos(a);
      const s = Math.sin(a);
      const at = (t: number): readonly [number, number, number] => {
        const out = long * (t - 0.12 * t ** 3);
        const y = rise * (Math.sin(t * 2.25) * 0.72) * long;
        return [c * out, y, s * out];
      };
      const tone = rng.range(0.8, 1.15);
      d.use('grass', [0.2 * tone, 0.52 * tone, 0.3 * tone], 0, rng.next());
      d.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), (t) => 0.009 * (1.1 - t), 3);
      const pairs = 15;
      for (let k = 1; k < pairs; k++) {
        const t = k / pairs;
        const [x, y, z] = at(t);
        const [nx, ny, nz] = at(Math.min(1, t + 0.05));
        const [tx, ty, tz] = [nx - x, ny - y, nz - z];
        const l = Math.hypot(tx, ty, tz) || 1;
        const leaf = 0.27 * Math.sin(Math.PI * (0.1 + 0.9 * t) ** 0.8) * long;
        const half = 0.03 * long;
        for (const side of [-1, 1]) {
          const [sx, sz] = [-s * side, c * side];
          const droop = 0.24;
          const tip: Vec3 = [
            x + sx * leaf + (tx / l) * leaf * 0.35,
            y - leaf * droop + (ty / l) * leaf * 0.35,
            z + sz * leaf + (tz / l) * leaf * 0.35,
          ];
          const mid: Vec3 = [
            x + (tip[0] - x) * 0.45,
            y + (tip[1] - y) * 0.3 + 0.008,
            z + (tip[2] - z) * 0.45,
          ];
          const [bx, by, bz] = [(tx / l) * half, (ty / l) * half, (tz / l) * half];
          const n: Vec3 = [-tx * 0.35 + sx * 0.15, 1, -tz * 0.35 + sz * 0.15];
          const m = Math.hypot(...n);
          const v = (p: Vec3, u: number, w: number): number =>
            d.vertex(p[0], p[1], p[2], n[0] / m, n[1] / m, n[2] / m, u, w);
          const root = v([x, y, z], 0, t);
          const front = v([mid[0] + bx, mid[1] + by, mid[2] + bz], 0.5, t);
          const end = v(tip, 1, t);
          const rear = v([mid[0] - bx, mid[1] - by, mid[2] - bz], 0.5, t);
          d.out.triangle(root, front, end);
          d.out.triangle(root, end, rear);
        }
      }
    }
  });

/** Small lights on threads of silk, below the vaults and in the dome like a sky full of stars. */
export const WORMS: Float32Array = (() => {
  const rng = new Random(6120);
  const list: number[] = [];
  const add = (x: number, y: number, z: number, long: number): void =>
    void list.push(x, y, z, long, rng.next());
  for (let k = 0; k < 520; k++) {
    const a = rng.range(0, TAU);
    const r = DOME.eye + 0.5 + (DOME.half - DOME.eye - 0.7) * rng.next() ** 0.8;
    add(Math.cos(a) * r, domeHeight(r) - 0.06, Math.sin(a) * r, rng.range(0.08, 0.7));
  }
  // They like company: thick clouds in some bays, a few in others
  for (let i = -4; i <= 4; i++)
    for (let k = -4; k <= 4; k++) {
      if (Math.max(Math.abs(i), Math.abs(k)) < 2) continue;
      if (i * BAY === LIFT.x && k === 0) continue;
      const count = Math.round(rng.next() ** 2.4 * 34) + 2;
      const [mx, mz] = [rng.range(-1.2, 1.2), rng.range(-1.2, 1.2)];
      for (let q = 0; q < count; q++) {
        const dx = Math.max(-3.2, Math.min(3.2, mx + rng.range(-1.5, 1.5) * rng.range(0.4, 1.4)));
        const dz = Math.max(-3.2, Math.min(3.2, mz + rng.range(-1.5, 1.5) * rng.range(0.4, 1.4)));
        const half = BAY / 2;
        const y =
          SPRING +
          Math.max(Math.sqrt(half * half - dx * dx), Math.sqrt(half * half - dz * dz)) -
          0.03;
        add(i * BAY + dx, y, k * BAY + dz, rng.range(0.1, 0.9));
      }
    }
  return new Float32Array(list);
})();
/** Numbers for each of them: place, length of the thread and a random value. */
export const WORM_SIZE = 5;

/** Round things that stop the player, besides the columns. */
export const TRUNKS: readonly Round[] = [
  ...ISLES.map(({ x, z }) => ({ x, z, r: 0.6 })),
  ...HOSTS.map(({ x, z }) => ({ x, z, r: 0.78 })),
];
