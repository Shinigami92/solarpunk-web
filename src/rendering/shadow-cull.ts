import {
  Frustum,
  Matrix4,
  Vector3,
  type Mesh,
  type Object3D,
  type PerspectiveCamera,
} from 'three/webgpu';
import { NEAR_LAYER } from './layers.ts';

/** Metres from the camera to the end of the shadow maps. Farther away `FarShadow` takes over. */
export const SHADOW_REACH = 420;
/** Lower than every ground and river bed. Shadows end there at the latest. */
const FLOOR = -12;
/** Metres around everything, for soft borders and for the bias of the shadow maps. */
const MARGIN = 1.5;
/** With a sun that is lower than this, everything may throw a shadow into the picture. */
const LOWEST_SUN = 0.01;

/**
 * Where the shadow map of the sun switches from its near to its far half. Has to be the same as in
 * `SunLightShadow`: the mean of the even and of the logarithmic split.
 */
export const nearShadowReach = (near: number, reach: number): number =>
  (near + (reach - near) / 2 + near * Math.sqrt(reach / near)) / 2;

/**
 * Finds out which things throw a shadow that the camera can see. A shadow map covers a wide circle
 * around the view, so it would also draw all houses behind the camera whose shadows fall away.
 */
export class ShadowCull {
  private readonly camera: PerspectiveCamera;
  private readonly sun: Vector3;
  private readonly reach: number;
  private readonly eye = new Vector3();
  private readonly frustum = new Frustum();
  private readonly matrix = new Matrix4();
  private readonly forward = new Vector3();
  /** Distance of the camera from the origin along its own direction. */
  private depth = 0;

  /** `sun` points to the sun and may change. Shadow maps end at `reach`. */
  constructor(camera: PerspectiveCamera, sun: Vector3, reach: number) {
    this.camera = camera;
    this.sun = sun;
    this.reach = reach;
  }

  /** Call after the camera has moved. */
  follow(): void {
    const { camera, matrix, forward } = this;
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(
      matrix,
      camera.coordinateSystem,
      (camera as unknown as { reversedDepth: boolean }).reversedDepth,
    );
    camera.getWorldDirection(forward);
    this.depth = forward.dot(this.eye.setFromMatrixPosition(camera.matrixWorld));
  }

  /** Whether the shadow of a ball can be seen at most `reach` metres away. */
  shows({ x, y, z }: Vector3, radius: number, reach = this.reach): boolean {
    const { sun, forward } = this;
    if (sun.y < LOWEST_SUN) return true;
    const size = radius + MARGIN;
    // The shadow is a long capsule. It lies outside if both of its ends lie behind the same plane.
    const length = Math.max(0, y + size - FLOOR) / sun.y;
    const ahead = forward.x * x + forward.y * y + forward.z * z - this.depth;
    const along = forward.dot(sun) * length;
    if (Math.min(ahead, ahead - along) > reach + size) return false;
    for (const { normal, constant } of this.frustum.planes) {
      const start = normal.x * x + normal.y * y + normal.z * z + constant;
      if (Math.max(start, start - normal.dot(sun) * length) < -size) return false;
    }
    return true;
  }

  /** Lets only those meshes throw shadows whose shadows can be seen. They must not have moved. */
  update(meshes: readonly Object3D[]): void {
    this.follow();
    const near = nearShadowReach(this.camera.near, this.reach);
    const close = 1 << NEAR_LAYER;
    for (const mesh of meshes) {
      const sphere = (mesh as Mesh).geometry?.boundingSphere;
      if (!sphere) continue;
      // What the far half leaves out only has to reach the near one.
      const reach =
        (mesh.layers.mask & 1) === 0 && (mesh.layers.mask & close) !== 0 ? near : this.reach;
      mesh.castShadow = this.shows(sphere.center, sphere.radius, reach);
    }
  }
}
