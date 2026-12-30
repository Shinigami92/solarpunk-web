import { BufferAttribute, BufferGeometry, Group, Mesh } from 'three/webgpu';
import type { Lot } from '../world/plan/buildings.ts';
import { designBuilding } from '../world/architecture/styles.ts';
import { measureRoom, STOREY, toWorld, WALL } from '../world/rooms/room.ts';
import { clearGlass } from './hall/view.ts';
import { NEAR_LAYER } from './layers.ts';

/** Beyond this distance nobody notices the glass. */
const FAR = 70;
/** The frames of the windows stand this deep behind the front. */
const FRAME_AT = 0.3;
/** The panes reach into the wall, which hides the edges of every shape of window. */
const HIDDEN = 0.14;

/** Panes for the windows of a house, with the door left open. */
function panesOf(lot: Lot): BufferGeometry {
  const room = measureRoom(designBuilding(lot));
  const x = room.x1 + WALL - FRAME_AT - 0.012;
  const panes = room.windows.map(({ z, half, low, high }) => ({ z, half, low, high }));
  if (room.storeys > 1) {
    const upper = { low: STOREY + 0.2, high: room.height - 0.1 };
    const { half } = room.windows[0]!;
    for (const { z } of [...room.windows, room.door]) panes.push({ z, half, ...upper });
  }
  const position = new Float32Array(panes.length * 12);
  const normal = new Float32Array(panes.length * 12);
  const index: number[] = [];
  const [c, s] = [Math.cos(lot.facing), Math.sin(lot.facing)];
  panes.forEach(({ z, half, low, high }, i) => {
    const [a, b] = [z - half - HIDDEN, z + half + HIDDEN];
    const [y0, y1] = [low - HIDDEN, high + HIDDEN];
    const corners = [
      [b, y0],
      [a, y0],
      [a, y1],
      [b, y1],
    ] as const;
    corners.forEach(([along, up], k) => {
      position.set(toWorld(room, [x, up, along]), (i * 4 + k) * 3);
      normal.set([c, 0, s], (i * 4 + k) * 3);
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

/** Thin glass in the windows of the open houses. It can't be a part of the city, which is opaque. */
export class RoomGlass {
  readonly group = new Group();
  private readonly houses: readonly { lot: Lot; panes: Mesh }[];

  constructor(lots: readonly Lot[]) {
    const glass = clearGlass(0.05, 0.55);
    this.houses = lots
      .filter(({ room }) => room)
      .map((lot) => {
        const panes = new Mesh(panesOf(lot), glass);
        panes.layers.set(NEAR_LAYER);
        panes.renderOrder = 2;
        this.group.add(panes);
        return { lot, panes };
      });
  }

  update({ x, z }: { x: number; z: number }): void {
    for (const { lot, panes } of this.houses)
      panes.visible = Math.hypot(lot.x - x, lot.z - z) < FAR;
  }
}
