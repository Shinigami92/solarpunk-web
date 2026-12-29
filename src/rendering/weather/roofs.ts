import { Fn, If, float, texture, uniform, vec2, vec4 } from 'three/tsl';
import {
  DepthTexture,
  DoubleSide,
  FloatType,
  NearestFilter,
  NoBlending,
  NodeMaterial,
  OrthographicCamera,
  RenderTarget,
  Vector2,
  type Node,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import { FAR_SHADOW_LAYER } from '../far-shadow.ts';

const SIZE = 640;
/** Half width of the area around the player that is known, in metres. */
export const KNOWN = 64;
/** The camera hangs above the highest tower and sees down to the bed of the river. */
const HEIGHT = 420;
const DEPTH = HEIGHT + 20;
/** Metres that the player may walk before the map is drawn again. */
const STEP = 14;
/** Seconds after which new houses may have appeared. */
const AGE = 3;

/** The highest surface at each place around the player, seen from the clouds. */
export class RoofMap {
  private readonly renderer: WebGPURenderer;
  private readonly scene: Scene;
  private readonly camera = new OrthographicCamera(-KNOWN, KNOWN, KNOWN, -KNOWN, 0, DEPTH);
  private readonly depth = new DepthTexture(SIZE, SIZE, FloatType);
  private readonly target: RenderTarget;
  private readonly material = new NodeMaterial();
  private readonly middle = uniform(new Vector2(1e6, 1e6));
  private age = Infinity;

  constructor(renderer: WebGPURenderer, scene: Scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.depth.minFilter = this.depth.magFilter = NearestFilter;
    this.target = new RenderTarget(SIZE, SIZE, { count: 0, depthTexture: this.depth });
    this.camera.layers.set(FAR_SHADOW_LAYER);
    // Seen from above, with the south at the bottom of the map.
    this.camera.up.set(0, 0, -1);
    this.material.fragmentNode = vec4(0, 0, 0, 1);
    this.material.fog = false;
    this.material.blending = NoBlending;
    this.material.side = DoubleSide;
  }

  /** Height of the highest surface at a place, or a very low one outside of the map. */
  height(place: Node<'vec2'>): Node<'float'> {
    return Fn(() => {
      const top = float(-100).toVar();
      const at = place
        .sub(this.middle)
        .div(2 * KNOWN)
        .toVar();
      If(at.x.abs().max(at.y.abs()).lessThan(0.495), () => {
        const deep = texture(this.depth, vec2(at.x, at.y).add(0.5)).level(float(0)).r;
        // The depth is reversed: 1 is close to the clouds.
        top.assign(float(HEIGHT).sub(deep.oneMinus().mul(DEPTH)));
      });
      return top;
    })() as unknown as Node<'float'>;
  }

  /** Share of a place that lies on the map, with a soft border. */
  known(place: Node<'vec2'>): Node<'float'> {
    const away = place.sub(this.middle).abs();
    return float(KNOWN * 0.98)
      .sub(away.x.max(away.y))
      .div(8)
      .clamp(0, 1);
  }

  /** Draws the map when the player has left its middle. */
  update(x: number, z: number, delta: number): void {
    this.age += delta;
    const { middle } = this;
    const away = Math.max(Math.abs(x - middle.value.x), Math.abs(z - middle.value.y));
    if (away < STEP && this.age < AGE) return;
    this.age = 0;
    // Steps of whole pixels, or all edges would creep.
    const pixel = (2 * KNOWN) / SIZE;
    middle.value.set(Math.round(x / pixel) * pixel, Math.round(z / pixel) * pixel);
    const { camera, renderer, scene } = this;
    camera.position.set(middle.value.x, HEIGHT, middle.value.y);
    camera.lookAt(middle.value.x, 0, middle.value.y);
    camera.updateMatrixWorld();
    const { overrideMaterial, background, fogNode, environment } = scene;
    const target = renderer.getRenderTarget();
    scene.overrideMaterial = this.material;
    scene.background = null;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(target);
    Object.assign(scene, { overrideMaterial, background, fogNode, environment });
  }

  dispose(): void {
    this.target.dispose();
    this.material.dispose();
  }
}
