import { Matrix4, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { isBehind, lookFrom } from '../src/rendering/life/moving.ts';

describe('copies out of view', () => {
  it('are left out only when they are far away and not in the picture', () => {
    const eye = new Vector3(10, 5, 20);
    // The camera looks towards -x.
    const matrix = new Matrix4().lookAt(eye, new Vector3(-90, 5, 20), new Vector3(0, 1, 0));
    lookFrom(matrix.setPosition(eye).elements);
    expect(isBehind(-500, 5, 20)).toBe(false);
    // Edge of a very wide picture, 65 degrees to the side
    expect(isBehind(10 - 400 * Math.cos(1.13), 5, 20 + 400 * Math.sin(1.13))).toBe(false);
    expect(isBehind(600, 5, 20)).toBe(true);
    expect(isBehind(100, 5, 20)).toBe(false);
  });
});
