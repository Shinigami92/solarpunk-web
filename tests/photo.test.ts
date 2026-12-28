import { PerspectiveCamera } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { LIGHTS, PhotoCamera } from '../src/player/photo.ts';

const REST = { moveX: 0, moveZ: 0, sprint: false, rise: 0, zoom: 0 };
const player = { x: 100, y: 20, z: -50 };

function setup(wall = -Infinity): { photo: PhotoCamera; camera: PerspectiveCamera } {
  const camera = new PerspectiveCamera(70, 1.6, 0.1, 1000);
  camera.position.set(player.x, player.y + 1.7, player.z);
  const photo = new PhotoCamera({
    ground: () => 20,
    // A wall in the north, which is where yaw 0 looks.
    ray: (_x, _y, z, _dx, _dy, dz, max) => (dz < 0 && z - wall < max ? z - wall : null),
  });
  photo.open(camera, player);
  return { photo, camera };
}
function fly(
  photo: PhotoCamera,
  camera: PerspectiveCamera,
  change: Partial<typeof REST>,
  seconds: number,
) {
  for (let i = 0; i < seconds * 60; i++) {
    const intent = { ...REST, ...change };
    photo.steer(intent, intent, 0, 0);
    photo.update(camera, player, 0, 0, 1 / 60);
  }
}

describe('photo mode', () => {
  it('starts where the player looks from', () => {
    const { photo, camera } = setup();
    fly(photo, camera, {}, 0.5);
    expect(camera.position.toArray()).toEqual([100, 21.7, -50]);
    expect(camera.fov).toBeCloseTo(70, 3);
  });

  it('flies to where it looks and stays near the player', () => {
    const { photo, camera } = setup();
    fly(photo, camera, { moveZ: 1 }, 1);
    expect(camera.position.z).toBeLessThan(-52);
    fly(photo, camera, { moveZ: 1, sprint: true }, 20);
    const { x, y, z } = camera.position;
    expect(Math.hypot(x - player.x, y - player.y, z - player.z)).toBeLessThan(30.01);
  });

  it('goes neither through walls nor into the ground', () => {
    const { photo, camera } = setup(-56);
    fly(photo, camera, { moveZ: 1, sprint: true }, 3);
    expect(camera.position.z).toBeGreaterThan(-55.7);
    fly(photo, camera, { rise: -1 }, 5);
    expect(camera.position.y).toBeCloseTo(20.4, 5);
  });

  it('changes lens and light', () => {
    const { photo, camera } = setup();
    const before = photo.lens;
    photo.steer(REST, { ...REST, zoom: -0.8 }, 0, 0);
    fly(photo, camera, {}, 1);
    expect(photo.lens).toBeGreaterThan(before * 1.8);
    expect(photo.dusk).toBeUndefined();
    photo.nextLight();
    expect(photo.dusk).toBe(0);
    for (let i = 1; i < LIGHTS.length; i++) photo.nextLight();
    expect(photo.dusk).toBeUndefined();
  });
});
