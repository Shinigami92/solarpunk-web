import { bool, vec3 } from 'three/tsl';
import { NodeMaterial, type Node, type NodeBuilder } from 'three/webgpu';

/** What a material adds to its shader besides its shape. */
type Parts = Pick<NodeMaterial, 'setupVariants' | 'setupLighting' | 'setupOutput'> &
  Partial<Pick<NodeMaterial, 'setupDiffuseColor'>>;

/** Whether the colour decides where the material has holes. */
const cutByAlpha = (material: NodeMaterial): boolean =>
  material.alphaTestNode !== null || material.alphaTest > 0 || material.alphaHash;

/**
 * Teaches all materials to leave out colour and light in passes that only want their shape. Such a
 * pass has `shapeOnly: true` in its context.
 *
 * three.js writes the whole lighting into those shaders as well, although nothing reads it. The
 * graphics card drops it in the end, but only after it was compiled for more than 100 materials,
 * which was a third of the first start.
 */
export function allowShapeOnly(): void {
  const { prototype } = NodeMaterial;
  const setup = prototype.setup;
  if ('shapeOnly' in prototype) return;
  Object.defineProperty(prototype, 'shapeOnly', { value: true });

  prototype.setup = function (this: NodeMaterial, builder: NodeBuilder): void {
    const { shapeOnly } = (builder as unknown as { context: { shapeOnly?: boolean } }).context;
    if (!shapeOnly || this.fragmentNode !== null) {
      setup.call(this, builder);
      return;
    }
    const parts: Parts = {
      setupVariants: () => undefined,
      setupLighting: () => vec3(0) as unknown as Node,
      setupOutput: (_, output) => output,
    };
    if (!cutByAlpha(this)) {
      parts.setupDiffuseColor = () => {
        if (this.maskNode !== null)
          bool(this.maskNode as Node<'bool'>)
            .not()
            .discard();
      };
    }
    // Own methods hide the ones of the class for as long as the shader is written.
    Object.assign(this, parts);
    try {
      setup.call(this, builder);
    } finally {
      for (const name of Object.keys(parts)) Reflect.deleteProperty(this, name);
    }
  };
}
