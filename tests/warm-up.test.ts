import { describe, expect, it } from 'vitest';
import {
  BoxGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  type Object3D,
  Scene,
} from 'three/webgpu';
import { everyKind } from '../src/rendering/warm-up.ts';

const box = new BoxGeometry();

/** What a camera on the first layer would draw. */
function drawn(scene: Scene): Object3D[] {
  const list: Object3D[] = [];
  scene.traverseVisible((object) => {
    if (object.layers.mask & 1) list.push(object);
  });
  return list;
}

describe('preparing shaders', () => {
  const scene = new Scene();
  const [stone, leaf] = [new MeshStandardNodeMaterial(), new MeshStandardNodeMaterial()];
  const house = new Mesh(box, stone);
  const twin = new Mesh(box, stone);
  const shaded = new Mesh(box, stone);
  shaded.receiveShadow = true;
  const garden = new Group();
  const tree = new Mesh(box, leaf);
  const lamp = new DirectionalLight();
  garden.visible = false;
  tree.visible = false;
  garden.add(tree, lamp);
  scene.add(house, twin, shaded, garden);

  it('shows one object of every kind, also hidden ones, but no light more than before', () => {
    const list = everyKind(scene, () => drawn(scene));
    expect(list).toContain(house);
    expect(list).toContain(shaded);
    expect(list).toContain(tree);
    expect(list).not.toContain(twin);
    expect(list).not.toContain(lamp);
  });

  it('puts everything back, also after an error', () => {
    const before = drawn(scene);
    expect(() =>
      everyKind(scene, () => {
        expect(tree.frustumCulled).toBe(false);
        throw new Error('no device');
      }),
    ).toThrow('no device');
    expect(drawn(scene)).toEqual(before);
    expect([garden.visible, tree.visible, lamp.visible]).toEqual([false, false, true]);
    expect([tree.frustumCulled, twin.layers.mask]).toEqual([true, 1]);
  });
});
