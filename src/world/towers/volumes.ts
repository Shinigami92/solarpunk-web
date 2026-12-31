import type { Lot } from '../plan/buildings.ts';
import {
  BASE,
  DEEP,
  describeTower,
  domeOf,
  LILY_GATE,
  lilyReach,
  petalRadius,
  PLINTH,
  type Design,
} from './design.ts';
import { addLobbyVolumes } from './lobby-build.ts';
import { cover, grow, plan, type Box } from './shape.ts';

/** An upright box in world space. `depth` runs along `angle`, `width` across, as in a lot. */
export interface Volume {
  x: number;
  z: number;
  angle: number;
  width: number;
  depth: number;
  bottom: number;
  top: number;
  walkable: boolean;
}

export function towerVolumes(lot: Lot): Volume[] {
  return designVolumes(describeTower(lot), lot.x, lot.y, lot.z, lot.facing);
}

export function designVolumes(
  design: Design,
  x: number,
  y: number,
  z: number,
  angle: number,
): Volume[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const result: Volume[] = [];
  const add = (box: Box, bottom: number, top: number, walkable: boolean): void => {
    result.push({
      x: x + box.x * cos - box.z * sin,
      z: z + box.x * sin + box.z * cos,
      angle: angle + box.turn,
      width: box.hz * 2,
      depth: box.hx * 2,
      bottom: y + bottom,
      top: y + top,
      walkable,
    });
  };
  const { hx, hz, bodies, terraces } = design;
  for (const box of cover(plan(hx, hz, 1.5), 1)) add(box, DEEP, PLINTH, true);
  if (design.open) addLobbyVolumes(design, add);
  else for (const box of cover(design.lobby, 1)) add(box, 0, BASE, false);
  for (const part of bodies) {
    const step = (part.y1 - part.y0) / part.slices;
    const open = terraces.some((t) => t.slab === 0 && Math.abs(t.y - part.y1) < 0.01);
    const pad = part.skin === 'waves' ? 0.45 : part.skin === 'core' ? 0 : 0.2;
    for (let i = 0; i < part.slices; i++) {
      const from = part.y0 + step * i;
      const last = i === part.slices - 1;
      // Terraces need the exact outline of the top, walls the average of the slice.
      const shape = grow(part.at(from + step * 0.5), pad);
      for (const box of cover(shape, part.boxes)) add(box, from, from + step, last && open);
    }
  }
  for (const { y: top, outline, slab } of terraces) {
    if (slab === 0) continue;
    for (const box of cover(outline, 1)) add(box, top - slab, top, true);
  }
  const { family, height } = design;
  if (family === 'pods') {
    const { x: dx, z: dz, r } = domeOf(design);
    add({ x: dx, z: dz, hx: r * 0.86, hz: r * 0.86, turn: 0 }, height, height + r, false);
  } else if (family === 'lily') {
    // The inner petals, except for the gate, as upright walls where they stand on the terrace.
    const stem = bodies[1]!.at(height);
    const r = 0.35 + petalRadius(0.24, stem.hx + 0.6, lilyReach(design) * 0.72, 0.45);
    for (let k = 0; k < 8; k++) {
      const turn = (k / 8) * Math.PI * 2;
      if (Math.min(turn, Math.PI * 2 - turn) < LILY_GATE) continue;
      const box = { hx: 0.6, hz: r * Math.tan(Math.PI / 8), turn };
      add(
        { x: stem.x + Math.cos(turn) * r, z: stem.z + Math.sin(turn) * r, ...box },
        height,
        height + 6,
        false,
      );
    }
  }
  return result;
}
