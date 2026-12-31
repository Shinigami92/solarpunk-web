import { hash, Random } from '../random.ts';
import type { Volume } from '../towers/volumes.ts';
import { furnitureVolumes, type Furniture } from './furniture.ts';
import type { KindName } from './kinds.ts';
import { Boxes } from './shapes.ts';

type Shaper = (b: Boxes, size: number, rng: Random) => void;

/** Four boxes that stand for something round. */
function round(b: Boxes, x: number, z: number, r: number, bottom: number, top: number): void {
  for (const turn of [0, Math.PI / 4]) {
    b.add(x, z, r * 0.92, r * 0.38, bottom, top, true, turn);
    b.add(x, z, r * 0.38, r * 0.92, bottom, top, true, turn);
  }
}

/** Things for which the boxes of `furnitureVolumes` are too plain, or that have none there. */
const WALLS: Partial<Record<KindName, Shaper>> = {
  bench: (b, _size, rng) => {
    b.add(0.03, 0, 0.27, 1.02, -0.3, 0.45, true);
    // One of the three kinds is a wave without a back.
    if (rng.int(0, 2) !== 1) b.add(-0.29, 0, 0.07, 1.02, 0.45, 0.92);
  },
  cafe: (b) => {
    b.add(0, 0, 0.32, 0.32, 0, 0.75, true);
    for (const side of [-1, 1]) {
      b.add(0, side * 0.72, 0.21, 0.24, 0, 0.45, true);
      b.add(0, side * 0.93, 0.18, 0.05, 0.45, 0.87);
    }
  },
  fountain: (b) => {
    b.add(0.04, 0, 0.27, 0.22, -0.2, 0.85);
    b.add(-0.12, 0, 0.13, 0.05, 0.85, 1.22);
  },
  spinner: (b, size) => {
    b.add(0, 0, 0.07, 0.07, -0.3, 1.35 * size);
    b.add(0, 0, 0.3 * size, 0.3 * size, 1.35 * size, 3.3 * size);
  },
  post: (b) => b.add(0, 0, 0.07, 0.18, -0.3, 2.9),
  library: (b) => {
    b.add(0, 0, 0.17, 0.44, 0, 1.6);
    // Its doors stand open.
    for (const side of [-1, 1]) b.add(0.34, side * 0.485, 0.2, 0.02, 0.72, 1.5, false, side * 0.33);
  },
  birdbath: (b) => {
    b.add(0, 0, 0.16, 0.16, -0.2, 0.6);
    round(b, 0, 0, 0.34, 0.6, 0.86);
  },
  island: (b) => {
    b.add(0, 0, 0.7, 2.05, -0.4, 0.45, true);
    b.add(0, 0, 0.5, 2.42, -0.4, 0.45, true);
    b.add(0, 0, 0.12, 0.12, 0.4, 2.2);
  },
  beehives: (b, _size, rng) => {
    b.add(0, 0, 0.3, 1.6, -0.3, 0.36, true);
    // Asks for the same random numbers as the drawing, because some places are empty.
    for (let k = 0; k < 4; k++) {
      if (!rng.chance(0.9)) continue;
      const boxes = rng.int(2, 3);
      for (let i = 0; i < boxes * 2; i++) rng.next();
      b.add(0, -1.2 + k * 0.8, 0.25, 0.25, 0.36, 0.46 + boxes * 0.255);
    }
  },
  stall: (b) => {
    b.add(0.6, 0, 0.36, 1.24, -0.3, 1.05);
    b.add(-0.72, -0.62, 0.24, 0.42, -0.2, 0.45, true);
    b.add(-0.74, 0.5, 0.22, 0.34, -0.2, 0.36, true);
    b.add(0.1, 0, 1.1, 1.45, 2.45, 2.62, true);
    for (const z of [-1.28, 1.28]) {
      b.add(0.87, z, 0.06, 0.06, 0, 2.45);
      b.add(-0.89, z, 0.06, 0.06, 0, 2.45);
    }
  },
  pergola: (b) => {
    for (const x of [-1.28, 1.28])
      for (let k = 0; k < 5; k++) b.add(x, k * 1.25 - 2.5, 0.07, 0.07, 0, 2);
    b.add(-0.75, 0, 0.25, 1.7, -0.3, 0.45, true);
    b.add(0, 0, 0.8, 2.7, 2.55, 2.75, true);
  },
  canopy: (b) => {
    b.add(-0.55, 0, 0.27, 1.6, -0.3, 0.46, true);
    b.add(-0.86, 0, 0.07, 1.6, 0.46, 0.93);
    for (const z of [-2, 2]) b.add(-1, z, 0.14, 0.14, 0, 2.6);
    b.add(-0.5, 2.95, 0.06, 0.2, 0, 2.1);
    round(b, -0.55, -2.7, 0.45, -0.3, 0.55);
    b.add(0.1, 0, 1.2, 2.6, 3.1, 3.3, true);
  },
  pavilion: (b, r) => {
    // Twelve sides, like the drawn one
    const [long, half] = [(r - 0.75) * 0.97, (r - 0.75) * 0.26];
    for (let k = 0; k < 6; k++) b.add(0, 0, long, half, -0.4, 3, false, (k * Math.PI) / 6);
    b.add(0, 0, (r - 0.75) * 0.6, (r - 0.75) * 0.6, 3, 4.3);
  },
  rowboat: (b) => {
    b.add(0, 0, 1.25, 0.52, -0.3, 0.5, true);
    b.add(0, 0, 1.85, 0.28, -0.3, 0.5, true);
  },
};
/** What stands around the plain boxes of a kind. */
const MORE: Partial<Record<KindName, Shaper>> = {
  // The petals of the lotus, and above them its heart
  basin: (b) => {
    round(b, 0, 0, 1.05, 0.3, 1.05);
    round(b, 0, 0, 0.55, 1.05, 2);
  },
  orrery: (b, r) => {
    // Three legs wind up to the shaft. One can step over their feet, but not walk below them.
    const way = [
      [r - 1, 0.2, 0],
      [(r + 0.35) / 2, 0.55, 0.15],
      [1.35, 0.95, 0.35],
      [0.85, 1.35, 0.57],
      [0.45, 1.75, 0.8],
    ] as const;
    for (let k = 0; k < 3; k++) {
      const at = ([q, , turn]: (typeof way)[number]): readonly [number, number] => {
        const a = (k / 3) * Math.PI * 2 + 0.1 + turn;
        return [Math.cos(a) * q, Math.sin(a) * q];
      };
      for (let i = 1; i < way.length; i++) {
        const [[ax, az], [bx, bz]] = [at(way[i - 1]!), at(way[i]!)];
        const long = Math.hypot(bx - ax, bz - az) / 2;
        const top = (way[i - 1]![1] + way[i]![1]) / 2 + 0.15;
        const turn = Math.atan2(bz - az, bx - ax);
        b.add((ax + bx) / 2, (az + bz) / 2, long, 0.14, 0, top, false, turn);
      }
    }
  },
};

/**
 * Boxes that stop the player, closer to the drawing than those of `furnitureVolumes`. The sun drops
 * know only the plain ones, because all of them would get new numbers if one place was taken.
 */
export function furnitureWalls(item: Furniture): Volume[] {
  const kind = item.kind as KindName;
  const walls = WALLS[kind];
  const more = MORE[kind];
  const boxes = new Boxes(item.x, item.y, item.z, item.angle);
  // The same random numbers as in `buildFurniture`
  const rng = new Random(hash(Math.floor(item.seed * 1e9), 77));
  (walls ?? more)?.(boxes, item.size ?? 1, rng);
  return walls ? boxes.list : [...furnitureVolumes(item), ...boxes.list];
}
