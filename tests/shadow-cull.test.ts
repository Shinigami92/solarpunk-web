import { Matrix4, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { SunLightShadow } from 'three/addons/lights/SunLightShadow.js';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { nearShadowReach, SHADOW_REACH, ShadowCull } from '../src/rendering/shadow-cull.ts';
import { Random } from '../src/world/random.ts';

/** Stands at eye height and looks to negative z. */
function view(yaw = 0): PerspectiveCamera {
  const camera = new PerspectiveCamera(CONFIG.camera.fov, 16 / 9, CONFIG.camera.near, 20000);
  camera.position.set(0, 1.7, 0);
  camera.rotation.y = yaw;
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
}

const cullOf = (camera: PerspectiveCamera, sun: Vector3): ShadowCull => {
  const cull = new ShadowCull(camera, sun.normalize(), SHADOW_REACH);
  cull.follow();
  return cull;
};

describe('shadow cull', () => {
  it('keeps what stands in the picture', () => {
    const cull = cullOf(view(), new Vector3(1, 1, 0));
    expect(cull.shows(new Vector3(0, 2, -20), 1)).toBe(true);
  });

  it('keeps a tower behind the camera whose shadow falls into the picture', () => {
    const cull = cullOf(view(), new Vector3(0, 0.5, 1));
    expect(cull.shows(new Vector3(0, 60, 40), 10)).toBe(true);
  });

  it('leaves out what stands behind the camera and throws its shadow away from it', () => {
    const cull = cullOf(view(), new Vector3(0, 0.5, -1));
    expect(cull.shows(new Vector3(0, 60, 80), 10)).toBe(false);
  });

  it('leaves out what lies beyond the reach', () => {
    const cull = cullOf(view(), new Vector3(1, 0.5, 0));
    const place = new Vector3(0, 5, -200);
    expect(cull.shows(place, 5)).toBe(true);
    expect(cull.shows(place, 5, 100)).toBe(false);
  });

  it('keeps everything while the sun is at the horizon', () => {
    const cull = cullOf(view(), new Vector3(0, 0, -1));
    expect(cull.shows(new Vector3(0, 60, 400), 1)).toBe(true);
  });

  it('never leaves out a shadow that can be seen', () => {
    const numbers = new Random(7);
    const random = (): number => numbers.next();
    const missing: Vector3[] = [];
    let visible = 0;
    const point = new Vector3();
    const project = new Matrix4();
    for (let i = 0; i < 400; i++) {
      const camera = view(random() * 6.28);
      const sun = new Vector3(random() * 2 - 1, 0.05 + random(), random() * 2 - 1);
      const cull = cullOf(camera, sun);
      project.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const place = new Vector3(random() * 300 - 150, random() * 80, random() * 300 - 150);
      const seen = Array.from({ length: 200 }, (_, k) => (k / 200) * (place.y / sun.y)).some(
        (far) => {
          point.copy(place).addScaledVector(sun, -far);
          const inFront = point.clone().applyMatrix4(camera.matrixWorldInverse).z < -0.1;
          const on = point.applyMatrix4(project);
          return inFront && Math.abs(on.x) < 1 && Math.abs(on.y) < 1;
        },
      );
      if (!seen) continue;
      visible++;
      if (!cull.shows(place, 0.1)) missing.push(place);
    }
    expect(visible).toBeGreaterThan(50);
    expect(missing).toEqual([]);
  });

  it('knows where the near shadow map ends', () => {
    const shadow = new SunLightShadow();
    shadow.camera.far = SHADOW_REACH;
    const light = { matrixWorld: new Matrix4().makeTranslation(1, 1, 1) };
    shadow.updateMatrices(light as never, view());
    const { _cascadeSplits: splits } = shadow as unknown as { _cascadeSplits: number[] };
    expect(nearShadowReach(CONFIG.camera.near, SHADOW_REACH)).toBeCloseTo(splits[1]!, 3);
  });
});
