import { BufferGeometry, Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { release } from '../src/world/city.ts';

describe('release', () => {
  it('tells the renderer that both the mesh and its geometry are gone', () => {
    const mesh = new Mesh(new BufferGeometry(), new MeshBasicNodeMaterial());
    const gone: string[] = [];
    const listen = (what: string, target: object): void =>
      (target as { addEventListener(type: string, done: () => void): void }).addEventListener(
        'dispose',
        () => gone.push(what),
      );
    listen('mesh', mesh);
    listen('geometry', mesh.geometry);
    listen('material', mesh.material);
    release(mesh);
    // The material is shared with the whole city.
    expect(gone.toSorted()).toEqual(['geometry', 'mesh']);
  });
});
