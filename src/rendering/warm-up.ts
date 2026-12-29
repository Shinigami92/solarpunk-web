import type { InstancedMesh, Material, Mesh, Object3D, SkinnedMesh } from 'three/webgpu';

/** Two objects with the same mark share their shaders. */
function markOf(mesh: Mesh): string {
  const { geometry, receiveShadow } = mesh;
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material as Material];
  const { isInstancedMesh, instanceColor, instanceMatrix } = mesh as Partial<InstancedMesh>;
  return [
    ...materials.map(({ id }) => id),
    receiveShadow,
    isInstancedMesh && `${!!instanceMatrix} ${!!instanceColor}`,
    (mesh as Partial<SkinnedMesh>).isSkinnedMesh,
    ...Object.keys(geometry.attributes),
  ].join(' ');
}

/**
 * Shows `list` one object of every kind in the scene, also what is hidden or outside of the view,
 * and puts everything back afterwards. Three.js compiles a shader when it draws an object for the
 * first time. With an empty cache of the browser, the game stands still for up to two seconds then.
 */
export function everyKind<T>(scene: Object3D, list: () => T): T {
  const before: { object: Object3D; visible: boolean; culled: boolean; mask: number }[] = [];
  const seen = new Set<string>();
  const visit = (object: Object3D, shown: boolean): void => {
    const { visible, frustumCulled, layers } = object;
    before.push({ object, visible, culled: frustumCulled, mask: layers.mask });
    const drawn = shown && visible;
    // One light more or less would change the shader of everything.
    if ((object as { isLight?: boolean }).isLight) object.visible = drawn;
    else {
      object.visible = true;
      object.frustumCulled = false;
      const mesh = object as Mesh;
      if (mesh.isMesh) {
        const mark = markOf(mesh);
        if (seen.has(mark)) layers.mask = 0;
        seen.add(mark);
      }
    }
    for (const child of object.children) visit(child, drawn);
  };
  visit(scene, true);
  try {
    return list();
  } finally {
    for (const { object, visible, culled, mask } of before) {
      object.visible = visible;
      object.frustumCulled = culled;
      object.layers.mask = mask;
    }
  }
}
