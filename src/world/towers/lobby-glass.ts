import { BufferAttribute, BufferGeometry, Group, Mesh } from 'three/webgpu';
import { clearGlass } from '../../rendering/hall/view.ts';
import { NEAR_LAYER } from '../../rendering/layers.ts';
import type { Lot } from '../plan/buildings.ts';
import type { Vec3 } from '../surface.ts';
import { describeTower, type Design } from './design.ts';
import { FLOOR_LEVEL, GATE, measureHall, panesOf, SILL } from './lobby.ts';
import { createFalls } from './lobby-water.ts';

/** Beyond this distance nobody notices the glass. */
const FAR = 90;

/** Everything between the sill and the head of the glass, with the gate left open. */
function geometryOf(lot: Lot, design: Design): BufferGeometry {
  const hall = measureHall(design);
  const top = hall.height - 0.1;
  const quads: (readonly [Vec3, Vec3, Vec3, Vec3])[] = panesOf(hall).map(({ a, b }) => [
    [a[0], SILL, a[1]],
    [b[0], SILL, b[1]],
    [b[0], top, b[1]],
    [a[0], top, a[1]],
  ]);
  const { half, door } = GATE;
  const across = (x: number, from: number, to: number, low: number, high: number): void => {
    quads.push([
      [x, low, to],
      [x, low, from],
      [x, high, from],
      [x, high, to],
    ]);
  };
  across(hall.x1, -half, half, door + 0.1, top);
  // The leaves of the gate, which stand open
  for (const side of [-1, 1]) {
    const [a, b] = [side * (half + 0.08), side * (half + 1.84)];
    across(hall.x1 - 0.17, Math.min(a, b), Math.max(a, b), 0.2, door - 0.1);
  }
  const position = new Float32Array(quads.length * 12);
  const normal = new Float32Array(quads.length * 12);
  const index: number[] = [];
  const [c, s] = [Math.cos(lot.facing), Math.sin(lot.facing)];
  quads.forEach((corners, i) => {
    const [a, b] = corners;
    const width = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const [nx, nz] = [-(b[2] - a[2]) / width, (b[0] - a[0]) / width];
    corners.forEach(([x, y, z], k) => {
      position.set(
        [lot.x + x * c - z * s, lot.y + FLOOR_LEVEL + y, lot.z + x * s + z * c],
        (i * 4 + k) * 3,
      );
      normal.set([nx * c - nz * s, 0, nx * s + nz * c], (i * 4 + k) * 3);
    });
    const at = i * 4;
    index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Thin glass around the open halls, and falling water. Both can't be a part of the opaque city. */
export class LobbyGlass {
  readonly group = new Group();
  private readonly halls: { lot: Lot; parts: Group }[] = [];

  constructor(lots: readonly Lot[]) {
    const glass = clearGlass(0.05, 0.55);
    for (const lot of lots) {
      if (lot.roof !== 'tower') continue;
      const design = describeTower(lot);
      if (!design.open) continue;
      const panes = new Mesh(geometryOf(lot, design), glass);
      panes.layers.set(NEAR_LAYER);
      panes.renderOrder = 2;
      const parts = new Group();
      parts.add(panes);
      if (design.open === 'spring') {
        const falls = createFalls(measureHall(design));
        falls.position.set(lot.x, lot.y + FLOOR_LEVEL, lot.z);
        falls.rotation.y = -lot.facing;
        parts.add(falls);
      }
      this.group.add(parts);
      this.halls.push({ lot, parts });
    }
  }

  update({ x, z }: { x: number; z: number }): void {
    for (const { lot, parts } of this.halls) parts.visible = Math.hypot(lot.x - x, lot.z - z) < FAR;
  }
}
