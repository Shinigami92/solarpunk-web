import { Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { GoalMark } from './bridge.ts';

const spot = new Vector3();
/** Share of the picture that the mark may use, so that it never sticks to the edge. */
const LIMIT = 0.86;

/** Where a place appears on the screen. Places outside of the picture end up at its edge. */
export function goalMark(
  camera: PerspectiveCamera,
  goal: { x: number; y: number; z: number } | undefined,
  feet: number,
  own = false,
): GoalMark | undefined {
  if (!goal) return undefined;
  const distance = Math.hypot(goal.x - camera.position.x, goal.z - camera.position.z);
  spot.set(goal.x, goal.y + 2.3, goal.z).applyMatrix4(camera.matrixWorldInverse);
  const behind = spot.z > -0.1;
  spot.applyMatrix4(camera.projectionMatrix);
  let { x, y } = spot;
  if (behind) {
    // The projection of places behind the camera is upside down.
    x = -x;
    y = -Math.abs(y);
  }
  const out = Math.max(Math.abs(x), Math.abs(y)) / LIMIT;
  const visible = !behind && out <= 1;
  if (!visible) {
    const scale = behind && out < 1 ? 1 / Math.max(out, 0.05) : 1 / out;
    x *= scale;
    y *= scale;
  }
  return { x, y, visible, distance: Math.hypot(distance, goal.y - feet), own };
}
