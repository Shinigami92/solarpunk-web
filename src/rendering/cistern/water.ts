import {
  cameraPosition,
  cameraViewMatrix,
  exp,
  float,
  floor,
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
  HalfFloatType,
  Mesh,
  MeshBasicNodeMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RenderTarget,
  Vector2,
  Vector3,
  Vector4,
  type Node,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import { BED, WALK, WATER } from '../../world/cistern/layout.ts';
import { surfaceId } from '../../world/surface.ts';
import type { MaterialLibrary } from '../materials/index.ts';
import { noise4 } from '../noise-map.ts';
import type { HallLight } from './light.ts';
import { chance } from './materials.ts';

/** Rings that can run over the water at the same time. */
const RINGS = 20;
/** Seconds until a ring is gone. */
const LAST = 4.2;
const SPEED = 0.95;
const FISH = 9;

/** Points of light, some bright and most of them faint. From afar they become an even glow. */
function specks(at: Node<'vec2'>, scale: number): Node<'float'> {
  const grid = at.mul(scale).toVar();
  const cell = floor(grid).toVar();
  const point = cell.add(vec2(chance(cell, 0), chance(cell, 3.1)).mul(0.6).add(0.2));
  const dot = smoothstep(0.15, 0.03, point.sub(grid).length()).mul(pow(chance(cell, 7.7), 5));
  return mix(dot, 0.012, smoothstep(0.12, 0.5, grid.fwidth().length())) as Node<'float'>;
}

/**
 * Shallow water. It shows a true mirror image of the hall, its dark bed, pale fish, and rings that
 * shine, because something tiny lives in it that answers to every touch.
 */
export class HallWater {
  readonly mesh: Mesh;
  /** Place, age and strength of every ring. */
  private readonly rings = Array.from({ length: RINGS }, () => new Vector4(0, 0, LAST, 0));
  /** Place and direction of every fish. */
  private readonly fish = Array.from({ length: FISH }, () => new Vector4());
  private next = 0;
  private readonly target = new RenderTarget(1, 1, { type: HalfFloatType });
  private readonly eye = new PerspectiveCamera();
  private readonly ahead = new Vector3();
  private readonly size = new Vector2();
  private readonly level: number;

  constructor(light: HallLight, surfaces: MaterialLibrary, level: number) {
    this.level = level;
    const material = this.createMaterial(light, surfaces);
    this.mesh = new Mesh(new PlaneGeometry(WALK * 2, WALK * 2).rotateX(-Math.PI / 2), material);
    this.mesh.position.y = WATER;
    this.mesh.name = 'cistern water';
  }

  private createMaterial(light: HallLight, surfaces: MaterialLibrary): MeshBasicNodeMaterial {
    const rings = uniformArray<'vec4'>(this.rings, 'vec4');
    const fish = uniformArray<'vec4'>(this.fish, 'vec4');
    const color = Fn(() => {
      const place = light.place.toVar();
      const view = cameraPosition.sub(positionWorld).toVar();
      const distance = view.length().toVar();
      view.divAssign(distance);
      const t = light.time;
      // Slow swell that never rests completely
      const a = noise4(place.xz.mul(0.55).add(vec2(t.mul(0.05), t.mul(0.035))));
      const b = noise4(place.xz.mul(1.9).sub(vec2(t.mul(0.09), t.mul(-0.06))));
      const slope = a.xy.mul(0.022).add(b.zw.mul(0.016)).toVar();
      const spark = float(0).toVar();
      Loop({ start: 0, end: RINGS, type: 'int', condition: '<' }, ({ i }) => {
        const ring = (rings.element(i) as unknown as Node<'vec4'>).toVar();
        const way = place.xz.sub(ring.xy).toVar();
        const d = way.length().add(0.001).toVar();
        const behind = d.sub(ring.z.mul(SPEED)).toVar();
        const old = ring.z.div(LAST).oneMinus().max(0);
        const band = exp(behind.mul(behind).mul(-26)).mul(old.mul(old)).mul(ring.w).toVar();
        slope.addAssign(way.div(d).mul(behind.mul(34).cos()).mul(band).mul(0.2));
        spark.addAssign(
          exp(behind.mul(behind).mul(-150))
            .add(band.mul(0.1))
            .mul(old.mul(old).mul(old))
            .mul(ring.w)
            .mul(smoothstep(0.05, 0.45, d)),
        );
      });
      const normal = vec3(slope.x.negate(), 1, slope.y.negate()).normalize().toVar();

      const turned = cameraViewMatrix.mul(vec4(normal.sub(vec3(0, 1, 0)), 0)).xy;
      const at = vec2(screenUV.x.oneMinus(), screenUV.y).add(
        vec2(turned.x.negate(), turned.y.negate()).mul(0.55),
      );
      const image = (texture(this.target.texture, at) as unknown as Node<'vec4'>).rgb.toVar();
      // Far away the water is a perfect mirror, near the feet one looks into it.
      const facing = normal.dot(view).clamp(0, 1).toVar();
      const mirror = pow(facing.oneMinus(), 3.4).mul(0.93).add(0.07).toVar();

      const bent = view.negate().refract(normal, 0.75).toVar();
      const depth = float(WATER - BED);
      const below = place.add(bent.mul(depth.div(bent.y.negate().max(0.2)))).toVar();
      const ground = surfaces.sample(float(surfaceId('cobble')), below.xz);
      const stones = ground.albedo
        .mul(vec3(0.34, 0.6, 0.6))
        .mul(ground.occlusion)
        .toVar();
      const sight = light.sight(below);
      const lit = light
        .soft(below.add(vec3(0, 0.6, 0)))
        .mul(0.95)
        .toVar();
      for (let i = 0; i < 8; i++) {
        const lamp = light.lampAt(i).sub(below);
        const d2 = lamp.dot(lamp);
        lit.addAssign(
          light.color(i).mul(sight[i]!).mul(lamp.y.div(d2.sqrt()).max(0)).div(d2.add(0.7)),
        );
      }
      const beam = light.beams(place).mul(light.day).toVar();
      lit.addAssign(light.dayColor.mul(beam).mul(3.2));
      lit.mulAssign(
        light
          .caustic(below, vec3(0, 1, 0))
          .mul(2.6)
          .add(0.55),
      );
      const deep = stones
        .mul(lit)
        .mul(vec3(0.5, 0.88, 0.9))
        .toVar();
      deep.addAssign(light.dayColor.mul(beam).mul(vec3(0.03, 0.16, 0.17)));
      deep.addAssign(light.soft(place).mul(vec3(0.006, 0.02, 0.022)));

      // Pale fish that have never seen the sun
      const swim = float(0).toVar();
      Loop({ start: 0, end: FISH, type: 'int', condition: '<' }, ({ i }) => {
        const one = (fish.element(i) as unknown as Node<'vec4'>).toVar();
        const way = below.xz.sub(one.xy).toVar();
        const along = way.x.mul(one.z).add(way.y.mul(one.w)).toVar();
        const wag = t.mul(7).add(along.mul(16)).add(float(i).mul(2.1)).sin().mul(0.022);
        const side = way.y
          .mul(one.z)
          .sub(way.x.mul(one.w))
          .add(wag.mul(along.mul(-4).add(1).clamp(0, 2)))
          .toVar();
        const s = along.mul(4.6).add(0.5).clamp(0, 1).toVar();
        // Slim body, thickest in front, with a small tail fin
        const wide = pow(s, 0.62)
          .mul(s.oneMinus().max(0).sqrt())
          .mul(0.062)
          .add(smoothstep(0.17, 0.02, s).mul(0.03))
          .toVar();
        const inside = smoothstep(wide, wide.mul(0.45), side.abs()).mul(
          smoothstep(0.112, 0.105, along.abs()),
        );
        swim.addAssign(inside);
      });
      deep.addAssign(vec3(0.62, 0.92, 1).mul(swim.min(1)).mul(lit.mul(0.35).add(0.16)));

      const shine = vec3(0).toVar();
      const above = light.sight(place);
      for (let i = 0; i < 8; i++) {
        const lamp = light.lampAt(i).sub(place).toVar();
        const d2 = lamp.dot(lamp).toVar();
        const half = lamp.div(d2.sqrt()).add(view).normalize();
        const peak = pow(normal.dot(half).max(0), 420).mul(9);
        shine.addAssign(light.color(i).mul(above[i]!).mul(peak).div(d2.add(6)));
      }
      // Plankton: a dust of tiny lights that only shines where something moves the water
      const dust = specks(place.xz, 17)
        .add(specks(place.zx.add(3.3), 29).mul(0.7))
        .toVar();
      const touched = smoothstep(0.03, 1, spark);
      const drift = smoothstep(
        0.1,
        0.6,
        noise4(place.xz.mul(0.33).add(t.mul(0.02))).z.add(b.x.mul(0.3)),
      );
      const living = vec3(0.04, 0.72, 0.85).mul(
        touched
          .mul(dust.mul(2.4).add(0.17))
          .add(drift.mul(dust).mul(0.3))
          .add(light.edge(place).mul(dust.add(0.3))),
      );
      return vec4(light.haze(mix(deep, image, mirror).add(shine).add(living)), 1);
    })();
    const material = new MeshBasicNodeMaterial();
    material.name = 'cistern water';
    material.colorNode = color as never;
    material.lights = false;
    material.fog = false;
    return material;
  }

  /** Starts a ring, in the frame of the hall. */
  touch(x: number, z: number, strength: number): void {
    this.rings[this.next]!.set(x, z, 0, strength);
    this.next = (this.next + 1) % RINGS;
  }

  update(delta: number, time: number, frightened: { x: number; z: number }): void {
    for (const ring of this.rings) ring.z = Math.min(LAST, ring.z + delta);
    this.fish.forEach((one, i) => {
      // Each one draws its own slow figure in the open water between two ways.
      const sx = i % 2 ? 1 : -1;
      const sz = i % 4 < 2 ? 1 : -1;
      const q = time * (0.07 + (i % 3) * 0.016) + i * 1.7;
      const at = (p: number): readonly [number, number] => [
        sx * (14.2 + i * 0.35 + Math.sin(p * 1.3) * 8.6),
        sz * (13.6 + Math.cos(p) * 9.2 + Math.sin(p * 2.7 + i) * 0.8),
      ];
      let [x, z] = at(q);
      const [ax, az] = at(q + 0.01);
      const away = Math.hypot(x - frightened.x, z - frightened.z);
      if (away < 2.4) {
        const push = ((2.4 - away) * 0.8) / (away || 1);
        x += (x - frightened.x) * push;
        z += (z - frightened.z) * push;
      }
      const l = Math.hypot(ax - x, az - z) || 1;
      one.set(x, z, (ax - x) / l, (az - z) / l);
    });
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
    const plane = level + WATER;
    camera.updateMatrixWorld();
    eye.coordinateSystem = camera.coordinateSystem;
    eye.near = camera.near;
    eye.far = camera.far;
    eye.position.copy(camera.position);
    eye.position.y = 2 * plane - camera.position.y;
    ahead.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    ahead.y = 2 * plane - ahead.y;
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
