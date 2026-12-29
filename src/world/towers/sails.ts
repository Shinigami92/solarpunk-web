import type { Lot } from '../plan/buildings.ts';
import { clamp } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import { BASE, describeTower, type Design } from './design.ts';
import { gardenVolumes } from './gardens.ts';
import { locate, spot, type Plan } from './shape.ts';
import type { Volume } from './volumes.ts';

/** A solar wave that rises from an edge of a roof and rolls over it. */
export interface Wave {
  roof: Plan;
  y: number;
  rise: number;
  way: 1 | -1;
}

export function wavesOf({ family, height, terraces }: Design): Wave[] {
  if (family !== 'blades') return [];
  const lift = height - BASE;
  const roof = terraces.find((t) => t.y === height)!.outline;
  const low = terraces[1]!;
  return [
    { roof, y: height, rise: clamp(lift * 0.17, 8, 30), way: -1 },
    { roof: low.outline, y: low.y, rise: clamp(lift * 0.1, 7, 16), way: 1 },
  ];
}

/** A place on a wave: `t` runs from its foot to its tip, `w` from -1 to 1 across. */
export function onWave({ roof, y, rise, way }: Wave, w: number, t: number): Vec3 {
  const edge = roof.x + way * (roof.hx + 0.85);
  const a = (1 - t) * (1 - t);
  const b = 2 * t * (1 - t);
  const c = t * t;
  const x = a * edge + b * (edge + way * 1.3) + c * (roof.x + way * roof.hx * -0.35);
  const half = (roof.hz - 0.2) * (1 - 0.72 * t ** 2.4) * (0.6 + 0.4 * Math.min(1, t * 3));
  return [
    x - way * (1 - w * w) * -0.35,
    a * (y - rise * 0.9) + b * (y + rise * 0.85) + c * (y + rise),
    roof.z - way * w * half,
  ];
}

/** A tall sail that grows out of one edge of the facade and passes the roof. */
export interface Fin {
  x: number;
  z: number;
  nx: number;
  nz: number;
  /** Heights of its foot, of the roof and of its tip. */
  base: number;
  height: number;
  end: number;
}

export function finOf({ family, height, bodies }: Design): Fin | undefined {
  if (family !== 'sail') return undefined;
  const lift = height - BASE;
  const first = bodies[0]!.at(BASE);
  const sharp = first.other < first.corner ? 5.5 : 3.5;
  const { x, z, nx, nz } = locate(first, sharp, 0, spot());
  const end = height + clamp(lift * 0.21, 10, 42);
  return { x, z, nx, nz, base: BASE + lift * 0.16, height, end };
}

/** A place on a fin: `t` runs from its foot to its tip, `u` from its inner to its outer edge. */
export function onFin(fin: Fin, u: number, t: number): Vec3 {
  const { x, z, nx, nz, base, height, end } = fin;
  const roof = (height - base) / (end - base);
  const above = Math.max(0, (t - roof) / (1 - roof));
  const outer = 0.2 + 2.3 * Math.sin(Math.min(1, t / roof) * 1.5708) - above * above * 5.6;
  const inner = -0.6 - 7.4 * Math.min(1, above * 3) ** 0.6 * (1 - 0.15 * above);
  const o = inner + (outer - inner) * u;
  const curl = Math.sin(u * Math.PI) * 0.5 + above * above * 2.4;
  return [
    x + nx * o + nz * curl,
    base + (end - base) * t - (1 - u) * above * (end - height) * 0.42,
    z + nz * o - nx * curl,
  ];
}

/** Height of the boxes that stand for a bent wall. */
const SLICE = 2.4;
const THICK = 0.3;

/**
 * Walls that are only for the player: the sails on the roofs, and the furniture, trees and hearts of
 * the sky gardens. Plans for goals and lifts don't know them, so that no place in the city moves
 * because of them.
 */
export const sailVolumes = (lot: Lot): Volume[] => [...sailWalls(lot), ...gardenVolumes(lot)];

/** The sails on the roofs as walls. */
export function sailWalls(lot: Lot): Volume[] {
  const design = describeTower(lot);
  const cos = Math.cos(lot.facing);
  const sin = Math.sin(lot.facing);
  const result: Volume[] = [];
  const add = (floor: number, top: number, turn: number, at: (u: number, t: number) => Vec3) => {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const slices = Math.ceil((top - floor) / SLICE);
    const boxes = Array.from({ length: slices }, () => [Infinity, -Infinity, Infinity, -Infinity]);
    for (let i = 0; i <= 160; i++) {
      for (let k = 0; k <= 8; k++) {
        const [x, y, z] = at(k / 8, i / 160);
        const box = boxes[Math.floor((y - floor) / SLICE)];
        if (!box) continue;
        const along = x * c + z * s;
        const across = z * c - x * s;
        box[0] = Math.min(box[0]!, along);
        box[1] = Math.max(box[1]!, along);
        box[2] = Math.min(box[2]!, across);
        box[3] = Math.max(box[3]!, across);
      }
    }
    boxes.forEach(([a, b, d, e], i) => {
      if (a! > b!) return;
      const [along, across] = [(a! + b!) / 2, (d! + e!) / 2];
      const x = along * c - across * s;
      const z = along * s + across * c;
      result.push({
        x: lot.x + x * cos - z * sin,
        z: lot.z + x * sin + z * cos,
        angle: lot.facing + turn,
        depth: b! - a! + THICK,
        width: e! - d! + THICK,
        bottom: lot.y + floor + i * SLICE,
        top: lot.y + Math.min(top, floor + (i + 1) * SLICE),
        walkable: false,
      });
    });
  };
  for (const wave of wavesOf(design)) {
    add(wave.y, wave.y + wave.rise, 0, (u, t) => onWave(wave, u * 2 - 1, t));
  }
  const fin = finOf(design);
  if (fin) add(fin.height, fin.end, Math.atan2(fin.nz, fin.nx), (u, t) => onFin(fin, u, t));
  return result;
}
