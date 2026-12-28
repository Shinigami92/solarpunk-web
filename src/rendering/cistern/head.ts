import {
  cameraPosition,
  float,
  mix,
  normalWorld,
  positionWorld,
  pow,
  sin,
  uniform,
  vec3,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  type Material,
  type Node,
} from 'three/webgpu';
import { buildHead, buildHeadLight } from '../../world/cistern/head.ts';
import { buildCabin, buildGlass } from '../../world/cistern/heart.ts';
import { DEPTH, hallOrigin, LIFT_HEAD } from '../../world/cistern/layout.ts';
import type { SurfaceMesh } from '../../world/surface.ts';
import { FAR_SHADOW_LAYER } from '../far-shadow.ts';
import { NEAR_LAYER } from '../layers.ts';

/** Metres up to which the pavilion is drawn with all details, and at all. */
const FULL = 45;
const SEEN = 420;

export const lay = (data: SurfaceMesh): BufferGeometry => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(data.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(data.normal, 3));
  geometry.setAttribute('uv', new BufferAttribute(data.uv, 2));
  geometry.setAttribute('color', new BufferAttribute(data.color, 3));
  geometry.setAttribute('surface', new BufferAttribute(data.surface, 4));
  geometry.setIndex(new BufferAttribute(data.index, 1));
  geometry.computeBoundingSphere();
  return geometry;
};

/** The lift of the old cistern as it stands in the city, with its pavilion. */
export class LiftHead {
  readonly group = new Group();
  private readonly full: Mesh;
  private readonly plain: Mesh;
  private readonly cabin = new Group();
  private readonly power = uniform(0);
  private readonly time = uniform(0);

  constructor(ground: number, structures: Material, dusk: Node<'float'>) {
    const { group, cabin } = this;
    group.position.set(LIFT_HEAD.x, hallOrigin(ground).y + DEPTH, LIFT_HEAD.z);
    group.name = 'old lift';
    const add = (data: SurfaceMesh, material: Material, parent: Group, shadow = true): Mesh => {
      const mesh = new Mesh(lay(data), material);
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      parent.add(mesh);
      return mesh;
    };
    this.full = add(buildHead(true), structures, group);
    this.plain = add(buildHead(false), structures, group);
    this.plain.layers.enable(FAR_SHADOW_LAYER);
    add(buildCabin(false), structures, cabin).layers.set(NEAR_LAYER);

    const lit = new MeshStandardNodeMaterial({ roughness: 0.25, metalness: 0 });
    const breath = sin(this.time.mul(1.4)).mul(0.14).add(0.86);
    const fire = this.power.mul(breath).mul(mix(float(1.7), 2.6, dusk));
    lit.colorNode = mix(vec3(0.16, 0.19, 0.18), vec3(1, 0.7, 0.34), this.power) as never;
    lit.emissiveNode = vec3(1, 0.62, 0.24).mul(fire) as never;
    add(buildHeadLight(), lit, group, false);

    const glass = new MeshStandardNodeMaterial({
      color: new Color(0xcfeee8),
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
    const view = cameraPosition.sub(positionWorld).normalize();
    const facing = normalWorld.dot(view).abs().clamp(0, 1);
    glass.opacityNode = pow(facing.oneMinus(), 3).mul(0.5).add(0.1) as never;
    add(buildGlass(), glass, cabin, false).layers.set(NEAR_LAYER);
    group.add(cabin);
  }

  /** `lift` is the height of the cabin above the floor of the cistern. */
  update(delta: number, eye: { x: number; z: number }, lift: number, awake: boolean): void {
    const distance = Math.hypot(eye.x - LIFT_HEAD.x, eye.z - LIFT_HEAD.z);
    this.group.visible = distance < SEEN;
    this.full.visible = distance < FULL;
    // The simple shape still draws the shadow far away.
    if (distance < FULL) this.plain.layers.disable(0);
    else this.plain.layers.enable(0);
    this.cabin.visible = distance < SEEN / 3;
    this.cabin.position.y = lift - DEPTH;
    this.time.value += delta;
    this.power.value += ((awake ? 1 : 0) - this.power.value) * Math.min(1, delta * 1.2);
  }
}
