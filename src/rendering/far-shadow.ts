import {
  abs,
  clamp,
  float,
  floor,
  fract,
  ivec2,
  mix,
  normalWorldGeometry,
  positionView,
  positionWorld,
  smoothstep,
  step,
  textureLoad,
  uniform,
  vec2,
  vec4,
} from 'three/tsl';
import {
  Color,
  DoubleSide,
  FloatType,
  NearestFilter,
  NoBlending,
  NodeMaterial,
  OrthographicCamera,
  RedFormat,
  RenderTarget,
  Vector3,
  type Node,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';

/** Only the camera of the far shadows draws this layer. The city puts its chunks into it. */
export const FAR_SHADOW_LAYER = 4;

const SIZE = 3072;
/** Half width of the area with shadows. The skyline is about 330 m high and the sun is low. */
const REACH = 1250;

/**
 * Shadows of the whole city beyond the reach of the normal shadow maps. They are drawn once and
 * stay valid until the sun has moved.
 */
export class FarShadow {
  private readonly renderer: WebGPURenderer;
  private readonly scene: Scene;
  private readonly camera = new OrthographicCamera(-REACH, REACH, REACH, -REACH, 1, 6000);
  private readonly target: RenderTarget;
  private readonly material = new NodeMaterial();
  private readonly sun = uniform(new Vector3(0, 1, 0));
  private readonly right = uniform(new Vector3(1, 0, 0));
  private readonly up = uniform(new Vector3(0, 0, 1));
  private readonly active = uniform(0);
  private readonly clear = new Color();

  constructor(renderer: WebGPURenderer, scene: Scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.target = new RenderTarget(SIZE, SIZE, {
      type: FloatType,
      format: RedFormat,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      generateMipmaps: false,
    });
    this.camera.layers.set(FAR_SHADOW_LAYER);
    // Stores how far the first surface lies towards the sun.
    this.material.fragmentNode = vec4(positionWorld.dot(this.sun), 0, 0, 1);
    this.material.fog = false;
    this.material.blending = NoBlending;
    this.material.side = DoubleSide;
  }

  /** 1 in the light, 0 in the shadow. Takes over where the near shadows end. */
  node(from: number, to: number): Node<'float'> {
    const place = vec2(positionWorld.dot(this.right), positionWorld.dot(this.up))
      .div(2 * REACH)
      .add(0.5)
      .mul(SIZE)
      .sub(0.5)
      .toVar();
    const base = floor(place).toVar();
    const share = fract(place);
    // Ground that the light only grazes needs more distance, or it shadows itself in stripes.
    const grazing = float(1).sub(clamp(normalWorldGeometry.dot(this.sun), 0, 1));
    const height = positionWorld.dot(this.sun).add(2.2).add(grazing.mul(grazing).mul(9)).toVar();
    const lit = (x: number, y: number): Node<'float'> =>
      step(
        (
          textureLoad(
            this.target.texture,
            // Row 0 of a render target is at the top.
            ivec2(vec2(base.x.add(x), float(SIZE - 1).sub(base.y.add(y)))),
          ) as unknown as Node<'vec4'>
        ).r,
        height,
      ) as unknown as Node<'float'>;
    const light = mix(
      mix(lit(0, 0), lit(1, 0), share.x),
      mix(lit(0, 1), lit(1, 1), share.x),
      share.y,
    );
    const centre = abs(place.div(SIZE).sub(0.5));
    const inside = step(centre.x.max(centre.y), 0.495);
    const far = smoothstep(from, to, positionView.z.negate());
    return mix(float(1), light, far.mul(inside).mul(this.active)) as unknown as Node<'float'>;
  }

  /** Draws the shadows again. Costs a few milliseconds. */
  render(direction: Vector3): void {
    const { camera, renderer, scene } = this;
    this.sun.value.copy(direction);
    camera.position.copy(direction).multiplyScalar(3000);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    this.right.value.setFromMatrixColumn(camera.matrixWorld, 0);
    this.up.value.setFromMatrixColumn(camera.matrixWorld, 1);
    const { overrideMaterial, background, fogNode, environment } = scene;
    const target = renderer.getRenderTarget();
    const color = renderer.getClearColor(this.clear as never);
    const alpha = renderer.getClearAlpha();
    scene.overrideMaterial = this.material;
    scene.background = null;
    // Empty places lie infinitely far away from the sun.
    renderer.setClearColor(new Color(-1e5, 0, 0), 1);
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(target);
    renderer.setClearColor(color, alpha);
    Object.assign(scene, { overrideMaterial, background, fogNode, environment });
    this.active.value = 1;
  }

  dispose(): void {
    this.target.dispose();
    this.material.dispose();
  }
}
