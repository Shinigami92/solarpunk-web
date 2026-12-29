import {
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  type BufferGeometry,
  type Material,
} from 'three/webgpu';
import type { PierData } from '../../world/harbour/data.ts';
import type { SeaLine } from '../../world/harbour/line.ts';
import { CABIN, cabinPose, doorOf } from '../../world/life/cabin.ts';
import { SECTIONS, type SectionPose } from '../../world/life/tram.ts';
import { smoothstep } from '../../world/random.ts';
import { lay } from '../cistern/head.ts';
import { NEAR_LAYER } from '../layers.ts';
import { buildBands } from '../life/tram.ts';
import { createClearGlass } from './parts.ts';

/** Draws the glass train of the sea line and its rails. */
export class SeaTrain {
  readonly group = new Group();
  private readonly line: SeaLine;
  private readonly sections: {
    group: Group;
    leaves: { mesh: Group; side: number; way: number }[];
  }[];
  private readonly pose: SectionPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };

  constructor(line: SeaLine, data: PierData, structures: Material) {
    this.line = line;
    const glass = createClearGlass(0xd8f2ee, 0.035, 0.36);
    const solid = data.sections.map(lay);
    const panes = data.panes.map(lay);
    const leafs = data.leaves.map(lay);
    const leafPanes = data.leafPanes.map(lay);
    const add = (geometry: BufferGeometry, material: Material, parent: Group): Mesh => {
      const mesh = new Mesh(geometry, material);
      if (material !== glass) mesh.castShadow = mesh.receiveShadow = true;
      else {
        mesh.layers.set(NEAR_LAYER);
        mesh.renderOrder = 13;
      }
      parent.add(mesh);
      return mesh;
    };
    this.sections = Array.from({ length: SECTIONS }, (_, i) => {
      const group = new Group();
      group.rotation.order = 'YXZ';
      const kind = i === 0 || i === SECTIONS - 1 ? 0 : 1;
      add(solid[kind]!, structures, group);
      add(panes[kind]!, glass, group);
      const leaves = [-1, 1].flatMap((side) =>
        [-1, 1].map((way) => {
          const mesh = new Group();
          // A mirror image would need shaders of its own, so the other side is turned around.
          mesh.rotation.y = side > 0 ? 0 : Math.PI;
          mesh.position.z = doorOf(i);
          const hand = side === way ? 0 : 1;
          add(leafs[hand]!, structures, mesh);
          add(leafPanes[hand]!, glass, mesh);
          group.add(mesh);
          return { mesh, side, way };
        }),
      );
      this.group.add(group);
      return { group, leaves };
    });
    const rails = new Mesh(
      buildBands(line.tracks, 0.035, 0.055),
      new MeshStandardNodeMaterial({ color: 0x4c4a48, roughness: 0.42, metalness: 0.7 }),
    );
    const beds = new Mesh(
      buildBands(line.tracks, 0.15, 0.035),
      new MeshStandardNodeMaterial({ color: 0xb9b2a4, roughness: 0.85 }),
    );
    rails.receiveShadow = beds.receiveShadow = true;
    this.group.add(rails, beds);
  }

  /** Call once per frame, after the line has moved. */
  update(): void {
    const { tram } = this.line;
    const open = smoothstep(0, 1, tram.doors) * (CABIN.door + 0.01);
    this.sections.forEach(({ group, leaves }, i) => {
      const { x, y, z, yaw, pitch } = cabinPose(tram, i, this.pose);
      group.position.set(x, y, z);
      group.rotation.set(pitch, yaw, 0);
      const side = i === SECTIONS - 1 ? -tram.side : tram.side;
      for (const { mesh, side: own, way } of leaves)
        mesh.position.z = doorOf(i) + (own === side ? way * open : 0);
    });
  }
}
