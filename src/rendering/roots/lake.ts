import {
  cameraPosition,
  cameraViewMatrix,
  exp,
  float,
  Fn,
  Loop,
  mix,
  positionWorld,
  pow,
  screenUV,
  smoothstep,
  texture,
  uniformArray,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  CircleGeometry,
  HalfFloatType,
  Mesh,
  PerspectiveCamera,
  RenderTarget,
  Vector2,
  Vector3,
  Vector4,
  type MeshBasicNodeMaterial,
  type Node,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import { LAKE } from '../../world/roots/layout.ts';
import { plain } from '../cistern/materials.ts';
import { noise4 } from '../noise-map.ts';
import type { RootLight } from './light.ts';

const RINGS = 16;
/** Seconds until a ring is gone. */
const LAST = 6;
const SPEED = 1.5;

/** The black lake: a mirror that only drops, sinking roots and tiny lights disturb. */
export class Lake {
  readonly mesh: Mesh;
  private readonly rings = Array.from({ length: RINGS }, () => new Vector4(0, 0, LAST, 0));
  private next = 0;
  private readonly target = new RenderTarget(1, 1, { type: HalfFloatType });
  private readonly eye = new PerspectiveCamera();
  private readonly ahead = new Vector3();
  private readonly size = new Vector2();
  private readonly level: number;

  constructor(light: RootLight, level: number) {
    this.level = level;
    this.mesh = new Mesh(
      new CircleGeometry(LAKE + 2.4, 96).rotateX(-Math.PI / 2),
      this.createMaterial(light),
    );
    this.mesh.name = 'black lake';
    // The mirror image must never be asked while it is drawn.
    this.mesh.renderOrder = 1;
  }

  private createMaterial(light: RootLight): MeshBasicNodeMaterial {
    const rings = uniformArray<'vec4'>(this.rings, 'vec4');
    const color = Fn(() => {
      const place = light.place.toVar();
      const view = cameraPosition.sub(positionWorld).toVar();
      const distance = view.length().toVar();
      view.divAssign(distance);
      const t = light.time;
      const a = noise4(place.xz.mul(0.32).add(vec2(t.mul(0.03), t.mul(0.021))));
      const b = noise4(place.xz.mul(1.3).sub(vec2(t.mul(0.05), t.mul(-0.04))));
      const slope = a.xy.mul(0.011).add(b.zw.mul(0.007)).toVar();
      const spark = float(0).toVar();
      Loop({ start: 0, end: RINGS, type: 'int', condition: '<' }, ({ i }) => {
        const ring = (rings.element(i) as unknown as Node<'vec4'>).toVar();
        const way = place.xz.sub(ring.xy).toVar();
        const d = way.length().add(0.001).toVar();
        const behind = d.sub(ring.z.mul(SPEED)).toVar();
        const old = ring.z.div(LAST).oneMinus().max(0);
        const band = exp(behind.mul(behind).mul(-9)).mul(old.mul(old)).mul(ring.w).toVar();
        slope.addAssign(way.div(d).mul(behind.mul(17).cos()).mul(band).mul(0.16));
        spark.addAssign(band);
      });
      const normal = vec3(slope.x.negate(), 1, slope.y.negate()).normalize().toVar();
      const turned = cameraViewMatrix.mul(vec4(normal.sub(vec3(0, 1, 0)), 0)).xy;
      const at = vec2(screenUV.x.oneMinus(), screenUV.y).add(
        vec2(turned.x.negate(), turned.y.negate()).mul(0.6),
      );
      const image = (texture(this.target.texture, at) as unknown as Node<'vec4'>).rgb.toVar();
      const facing = normal.dot(view).clamp(0, 1).toVar();
      // Black water mirrors strongly, even right below the feet.
      const mirror = pow(facing.oneMinus(), 3).mul(0.72).add(0.2).toVar();
      const deep = light
        .soft(place.add(vec3(0, 1, 0)))
        .mul(vec3(0.006, 0.014, 0.02))
        .toVar();
      // Tiny lights far below, which follow every touch
      const below = place.xz.sub(view.xz.div(view.y.max(0.15)).mul(0.9));
      const dust = noise4(below.mul(37)).toVar();
      const drift = noise4(below.mul(0.21).add(t.mul(0.015))).toVar();
      const stars = smoothstep(0.44, 0.62, dust.x)
        .mul(smoothstep(0, 0.35, drift.x).mul(0.5).add(spark.min(1).mul(1.6)).add(0.05))
        .mul(smoothstep(24, 6, distance))
        .mul(0.7);
      deep.addAssign(
        mix(vec3(0.05, 0.4, 0.9), vec3(0.9, 0.55, 0.2), smoothstep(0, 0.3, dust.z))
          .mul(stars)
          .mul(0.55),
      );
      // The edge of the lake is shallow and dark.
      const shore = smoothstep(LAKE + 0.4, LAKE - 1.2, place.xz.length());
      return vec4(light.haze(mix(deep, image, mirror.mul(shore.mul(0.5).add(0.5)))), 1);
    })();
    return plain(color, 'black lake');
  }

  /** Starts a ring, in the frame of the hall. */
  touch(x: number, z: number, strength: number): void {
    this.rings[this.next]!.set(x, z, 0, strength);
    this.next = (this.next + 1) % RINGS;
  }

  update(delta: number): void {
    for (const ring of this.rings) ring.z = Math.min(LAST, ring.z + delta);
  }

  /** Builds all materials for the mirror image. */
  async prepare(renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera): Promise<void> {
    this.place(renderer, camera, 0.5);
    this.mesh.visible = false;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    const ready = renderer.compileAsync(scene, this.eye);
    renderer.setRenderTarget(before);
    this.mesh.visible = true;
    await ready;
  }

  /** Draws the hall as seen from below the water. */
  mirror(renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera, share: number): void {
    const { eye, target, mesh } = this;
    this.place(renderer, camera, share);
    mesh.visible = false;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
    renderer.setRenderTarget(before);
    mesh.visible = true;
  }

  /** Puts the second camera below the water, as far as the real one is above it. */
  private place(renderer: WebGPURenderer, camera: PerspectiveCamera, share: number): void {
    const { eye, target, ahead, size, level } = this;
    renderer.getDrawingBufferSize(size);
    target.setSize(Math.round(size.x * share), Math.round(size.y * share));
    camera.updateMatrixWorld();
    eye.coordinateSystem = camera.coordinateSystem;
    eye.near = camera.near;
    eye.far = camera.far;
    eye.position.copy(camera.position);
    eye.position.y = 2 * level - camera.position.y;
    ahead.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    ahead.y = 2 * level - ahead.y;
    eye.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    eye.up.y *= -1;
    eye.lookAt(ahead);
    eye.updateMatrixWorld();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    // The renderer sets this for the camera of the player only, and there is no public way.
    Reflect.set(eye, '_reversedDepth', camera.reversedDepth);
  }

  dispose(): void {
    this.target.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicNodeMaterial).dispose();
  }
}
