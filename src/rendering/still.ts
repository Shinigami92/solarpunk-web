import { NodeMaterial, NodeMaterialObserver, type NodeBuilder } from 'three/webgpu';

/** The parts of Three's render object and node frame that matter here. Three has no types for them. */
interface RenderObject {
  object: { static?: boolean };
}
interface Frame {
  renderId: number;
  renderer: { getRenderTarget(): unknown };
}
interface Observer {
  needsRefresh(renderObject: RenderObject, frame: Frame): number;
}

/** Values of Three's `RenderObjectRefreshType`, which is not exported. */
const NONE = 0;
const FULL = 2;

let epoch = 0;

/** Call when a value has changed that still objects keep for themselves, such as the daylight. */
export function refreshStill(): void {
  epoch++;
}

/**
 * Three checks and uploads the values of every object with a node material in every pass.
 * For the hundreds of chunks that never move, this costs more than drawing them.
 * Objects with `static = true` are refreshed when they are new, after `refreshStill()`, and
 * once per pass for the values that all objects share.
 */
function observe(builder: NodeBuilder): NodeMaterialObserver {
  const observer = new NodeMaterialObserver(builder);
  const own = observer as unknown as Observer;
  const usual = own.needsRefresh.bind(observer);
  const seen = new WeakMap<RenderObject, { epoch: number; target: unknown }>();
  let lastPass = -1;
  own.needsRefresh = (renderObject, frame) => {
    if (renderObject.object.static !== true) return usual(renderObject, frame);
    const target = frame.renderer.getRenderTarget();
    const last = seen.get(renderObject);
    if (last && last.epoch === epoch && last.target === target && lastPass === frame.renderId) {
      return NONE;
    }
    lastPass = frame.renderId;
    seen.set(renderObject, { epoch, target });
    return FULL;
  };
  return observer;
}

/** Must run before the first material is built. */
export function useStillObjects(): void {
  NodeMaterial.prototype.setupObserver = observe;
}
