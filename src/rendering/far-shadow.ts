import {
  Fn,
  If,
  abs,
  clamp,
  float,
  mix,
  normalWorldGeometry,
  positionView,
  positionWorld,
  smoothstep,
  step,
  texture,
  uniform,
  vec2,
  vec4,
} from 'three/tsl';
import {
  DepthTexture,
  DoubleSide,
  FloatType,
  GreaterEqualCompare,
  LinearFilter,
  NoBlending,
  NodeMaterial,
  OrthographicCamera,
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
/** The camera hangs this high above the middle of the city, and sees twice as far. */
const HEIGHT = 3000;
const NEAR = 1;
const FAR = 2 * HEIGHT;

/**
 * Shadows of the whole city beyond the reach of the normal shadow maps. They are drawn once and
 * stay valid until the sun has moved.
 */
export class FarShadow {
  private readonly renderer: WebGPURenderer;
  private readonly scene: Scene;
  private readonly camera = new OrthographicCamera(-REACH, REACH, REACH, -REACH, NEAR, FAR);
  private readonly depth = new DepthTexture(SIZE, SIZE, FloatType);
  private readonly target: RenderTarget;
  private readonly material = new NodeMaterial();
  private readonly sun = uniform(new Vector3(0, 1, 0));
  private readonly right = uniform(new Vector3(1, 0, 0));
  private readonly up = uniform(new Vector3(0, 0, 1));
  private readonly active = uniform(0);

  constructor(renderer: WebGPURenderer, scene: Scene) {
    this.renderer = renderer;
    this.scene = scene;
    // Depth alone is enough. The graphics chip compares and blends four places with one read.
    this.depth.minFilter = this.depth.magFilter = LinearFilter;
    this.depth.compareFunction = GreaterEqualCompare;
    this.target = new RenderTarget(SIZE, SIZE, { count: 0, depthTexture: this.depth });
    this.camera.layers.set(FAR_SHADOW_LAYER);
    this.material.fragmentNode = vec4(0, 0, 0, 1);
    this.material.fog = false;
    this.material.blending = NoBlending;
    this.material.side = DoubleSide;
  }

  /** 1 in the light, 0 in the shadow. Takes over where the near shadows end. */
  node(from: number, to: number): Node<'float'> {
    return Fn(() => {
      const light = float(1).toVar();
      const far = smoothstep(from, to, positionView.z.negate()).mul(this.active).toVar();
      // Ground that the light only grazes needs more distance, or it shadows itself in stripes.
      // It stays outside of the branch, because the rest of the shader shares the normal.
      const grazing = float(1)
        .sub(clamp(normalWorldGeometry.dot(this.sun), 0, 1))
        .toVar();
      // Most of the picture is closer than that, so it pays off to skip the reads.
      If(far.greaterThan(0), () => {
        const place = vec2(positionWorld.dot(this.right), positionWorld.dot(this.up))
          .div(2 * REACH)
          .toVar();
        const height = positionWorld.dot(this.sun).add(2.2).add(grazing.mul(grazing).mul(9));
        // The depth is reversed: 1 is close to the sun and 0 far away from it.
        const depth = height.add(FAR - HEIGHT).div(FAR - NEAR);
        // Row 0 of a render target is at the top.
        const uv = vec2(place.x, place.y.negate()).add(0.5);
        const shade = (
          texture(this.depth, uv) as unknown as { compare(value: Node<'float'>): Node<'float'> }
        ).compare(depth);
        const centre = abs(place);
        const inside = step(centre.x.max(centre.y), 0.495);
        light.assign(mix(float(1), shade, far.mul(inside)));
      });
      return light;
    })() as unknown as Node<'float'>;
  }

  /** Draws the shadows again. Costs a few milliseconds. */
  render(direction: Vector3): void {
    const { camera, renderer, scene } = this;
    this.sun.value.copy(direction);
    camera.position.copy(direction).multiplyScalar(HEIGHT);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    this.right.value.setFromMatrixColumn(camera.matrixWorld, 0);
    this.up.value.setFromMatrixColumn(camera.matrixWorld, 1);
    const { overrideMaterial, background, fogNode, environment } = scene;
    const target = renderer.getRenderTarget();
    scene.overrideMaterial = this.material;
    scene.background = null;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(target);
    Object.assign(scene, { overrideMaterial, background, fogNode, environment });
    this.active.value = 1;
  }

  dispose(): void {
    this.target.dispose();
    this.material.dispose();
  }
}
