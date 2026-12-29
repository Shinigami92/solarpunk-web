import { clamp } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import {
  ISLAND,
  LANDING,
  pillarLine,
  PILLARS,
  ROOT,
  SHORE,
  shoreAt,
  STONE,
  wayHeight,
  type Ground,
  type Round,
  type Spot,
  type Way,
} from './layout.ts';

/** Radius of the player. */
export const BODY = 0.28;

/** Everything round on the shore that stops the player. */
export const OBSTACLES: readonly Round[] = [
  ...PILLARS.map((_, k) => {
    const [x, , z] = pillarLine(k)[7]!;
    return { x, z, r: 2.1 };
  }),
  { x: STONE.x, z: STONE.z, r: STONE.r },
];

/** Nearest place to `spot` on a way, and how far along it that is. */
export function alongWay({ ax, az, bx, bz, length }: Way, spot: Spot): { s: number; side: number } {
  const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
  const [x, z] = [spot.x - ax, spot.z - az];
  return { s: x * dx + z * dz, side: z * dx - x * dz };
}

/** Where a pair of feet is. `way` counts only outside of the islands. */
export interface Footing {
  island: number;
  way: number;
  shore: boolean;
}

/** The places of a level on which one can stand, while some of its ways are closed. */
export class Paths {
  readonly ground: Ground;
  /** Tells for every way whether feet may enter it. */
  open: (way: number) => boolean = () => true;
  /** While the islands rise from the lake, only the shore is there. */
  up = true;

  constructor(ground: Ground) {
    this.ground = ground;
  }

  where(spot: Spot): Footing {
    const { ways, islands } = this.ground;
    const island = this.up
      ? islands.findIndex(({ x, z }) => Math.hypot(spot.x - x, spot.z - z) <= ISLAND.r + 1e-3)
      : -1;
    const shore = Math.hypot(spot.x, spot.z) >= SHORE.inner - 1e-3;
    let way = -1;
    if (island < 0 && !shore && this.up)
      way = ways.findIndex((one, i) => {
        if (!this.open(i)) return false;
        const { s, side } = alongWay(one, spot);
        return s >= 0 && s <= one.length && Math.abs(side) <= ROOT.half + 1e-3;
      });
    return { island, way, shore };
  }

  /** Height of the highest floor at a place. */
  standAt(x: number, z: number): number {
    const spot = { x, z };
    let high = Math.hypot(x, z) >= SHORE.inner - 0.6 ? shoreAt(x, z) : -Infinity;
    if (this.up) {
      for (const island of this.ground.islands) {
        const far = Math.hypot(x - island.x, z - island.z);
        if (far <= ISLAND.r + 0.05) high = Math.max(high, islandHeight(far));
      }
      this.ground.ways.forEach((way, i) => {
        if (!this.open(i)) return;
        const { s, side } = alongWay(way, spot);
        if (s < 0 || s > way.length || Math.abs(side) > ROOT.half + 0.05) return;
        high = Math.max(high, wayHeight(way, s));
      });
    }
    return high === -Infinity ? ISLAND.y : high;
  }

  /** The nearest place to `spot` that can be walked. */
  private keep(spot: Spot): Spot {
    let best: Spot = spot;
    let least = Infinity;
    const offer = (x: number, z: number): void => {
      const d = Math.hypot(x - spot.x, z - spot.z);
      if (d >= least) return;
      least = d;
      best = { x, z };
    };
    const r = Math.hypot(spot.x, spot.z) || 1;
    const ring = clamp(r, SHORE.inner, SHORE.outer) / r;
    offer(spot.x * ring, spot.z * ring);
    if (this.up) {
      for (const { x, z } of this.ground.islands) {
        const far = Math.hypot(spot.x - x, spot.z - z);
        const share = Math.min(1, ISLAND.r / (far || 1));
        offer(x + (spot.x - x) * share, z + (spot.z - z) * share);
      }
      this.ground.ways.forEach((way, i) => {
        if (!this.open(i)) return;
        const { s, side } = alongWay(way, spot);
        const [dx, dz] = [(way.bx - way.ax) / way.length, (way.bz - way.az) / way.length];
        const at = clamp(s, 0, way.length);
        const off = clamp(side, -ROOT.half, ROOT.half);
        offer(way.ax + dx * at - dz * off, way.az + dz * at + dx * off);
      });
    }
    return best;
  }

  /** One step. The edges of the ways hold the player, but let them slide along. */
  walk(from: Spot, dx: number, dz: number): Spot {
    const parts = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
    let spot = { x: from.x, z: from.z };
    for (let i = 0; i < parts; i++) {
      let next: Spot = { x: spot.x + dx / parts, z: spot.z + dz / parts };
      for (let pass = 0; pass < 4; pass++) next = this.pushOut(this.keep(next));
      const kept = this.keep(next);
      // Something stands on the only way. Better stay than jump over it.
      if (Math.hypot(kept.x - next.x, kept.z - next.z) > 0.02) break;
      if (Math.hypot(kept.x - spot.x, kept.z - spot.z) > 0.4) break;
      spot = kept;
    }
    return spot;
  }

  private pushOut(spot: Spot): Spot {
    let { x, z } = spot;
    const push = (o: Spot, r: number): void => {
      const [dx, dz] = [x - o.x, z - o.z];
      const d = Math.hypot(dx, dz);
      if (d >= r) return;
      const away = d > 1e-4 ? r / d : 0;
      x = away ? o.x + dx * away : o.x + r;
      z = away ? o.z + dz * away : o.z;
    };
    for (const one of OBSTACLES) push(one, one.r + BODY);
    if (this.up) for (const island of this.ground.islands) push(island, ISLAND.bud + BODY);
    return { x, z };
  }
}

/** Islands are a little higher in their middle. */
export const islandHeight = (far: number): number =>
  ISLAND.y + 0.12 * Math.max(0, 1 - (far / ISLAND.r) ** 2);

export const onPlate = ({ x, z }: Spot): boolean =>
  Math.hypot(x - LANDING.x, z - LANDING.z) < LANDING.r;

/** Metres of free air in a direction, for the camera in photo mode. */
export function rootsRay(from: Vec3, to: Vec3, max: number): number | null {
  const STRIDE = 0.25;
  for (let far = STRIDE; far <= max; far += STRIDE) {
    const [x, y, z] = [from[0] + to[0] * far, from[1] + to[1] * far, from[2] + to[2] * far];
    // The walls are folded, so the camera stays a little away from them.
    if (Math.hypot(x, z) > SHORE.outer - 1.4 || y > 17) return far;
    if (OBSTACLES.some((one) => Math.hypot(one.x - x, one.z - z) < one.r + 0.2)) return far;
  }
  return null;
}
