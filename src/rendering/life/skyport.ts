import { float, mix, sin, smoothstep, texture, uniform, uv, vec3 } from 'three/tsl';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  Sprite,
  SpriteNodeMaterial,
  SRGBColorSpace,
  type Material,
  type Node,
} from 'three/webgpu';
import { FOOT, GANTRY, HIGH, MAST, onPort, PORT, RAIL, TOTEM } from '../../world/life/skyport.ts';
import { buildBarrier, buildPort } from '../../world/life/skyport-model.ts';
import type { SurfaceMesh } from '../../world/surface.ts';
import type { PlantPlacement } from '../../world/vegetation/kinds.ts';
import { FAR_SHADOW_LAYER } from '../far-shadow.ts';
import { NEAR_LAYER } from '../layers.ts';

/** Metres up to which the port is drawn with all details, and with most of them. */
const FULL = 75;
const PLAIN = 230;

function createMesh(data: SurfaceMesh, material: Material): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(data.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(data.normal, 3));
  geometry.setAttribute('uv', new BufferAttribute(data.uv, 2));
  geometry.setAttribute('color', new BufferAttribute(data.color, 3));
  geometry.setAttribute('surface', new BufferAttribute(data.surface, 4));
  geometry.setIndex(new BufferAttribute(data.index, 1));
  geometry.computeBoundingSphere();
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** The name of the port on dark enamel, like the signs of the tram stops. */
function paintName(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#0d4040';
  context.beginPath();
  context.roundRect(4, 4, 1016, 248, 60);
  context.fill();
  context.strokeStyle = '#e0a94e';
  context.lineWidth = 7;
  context.beginPath();
  context.roundRect(18, 18, 988, 220, 48);
  context.stroke();
  // A small whale with its garden, seen from the side
  context.fillStyle = '#e0a94e';
  context.beginPath();
  context.moveTo(66, 116);
  context.bezierCurveTo(80, 62, 190, 58, 238, 104);
  context.lineTo(278, 74);
  context.lineTo(268, 116);
  context.lineTo(282, 146);
  context.lineTo(236, 126);
  context.bezierCurveTo(190, 158, 84, 158, 66, 116);
  context.fill();
  context.beginPath();
  context.roundRect(112, 176, 88, 18, 9);
  context.fill();
  context.lineWidth = 5;
  for (const x of [122, 156, 190]) {
    context.beginPath();
    context.moveTo(x, 146);
    context.lineTo(x, 178);
    context.stroke();
  }
  context.fillStyle = '#fff3d6';
  context.textBaseline = 'middle';
  context.font = "600 142px 'Avenir Next', 'Century Gothic', 'Segoe UI', sans-serif";
  const { width } = context.measureText(PORT.name);
  if (width > 660) context.font = context.font.replace('142', String((142 * 660) / width));
  context.fillText(PORT.name, 318, 134);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Both boards with the name, readable from both sides. */
function createBoards(ground: number, map: CanvasTexture, dusk: Node<'float'>): Mesh {
  const position: number[] = [];
  const normal: number[] = [];
  const coordinates: number[] = [];
  const index: number[] = [];
  const add = (x: number, y: number, z: number, half: number, front: number): void => {
    const tall = half / 4;
    const first = position.length / 3;
    const face = onPort(0, front, 0, 0);
    // Whoever looks along -x has +z on the right.
    for (const [right, up] of [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ] as const) {
      const p = onPort(ground, x + front * 0.052, y + up * tall, z - front * right * half);
      position.push(p.x, p.y, p.z);
      normal.push(face.x - PORT.x, 0, face.z - PORT.z);
      coordinates.push((right + 1) / 2, (up + 1) / 2);
    }
    index.push(first, first + 2, first + 1, first, first + 3, first + 2);
  };
  for (const front of [-1, 1]) {
    add(GANTRY.x, HIGH + GANTRY.top - 0.49, 0, 0.9, front);
    add(TOTEM.x, FOOT + TOTEM.y, TOTEM.z, 0.92, front);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(coordinates), 2));
  geometry.setIndex(index);
  const material = new MeshStandardNodeMaterial({ transparent: true, roughness: 0.45 });
  const color = texture(map, uv());
  material.colorNode = color.rgb as never;
  material.opacityNode = color.a as never;
  material.emissiveNode = color.rgb.mul(mix(float(0.16), 0.55, dusk)) as never;
  const mesh = new Mesh(geometry, material);
  mesh.name = 'sky port boards';
  mesh.layers.set(NEAR_LAYER);
  mesh.receiveShadow = true;
  return mesh;
}

/** The sky port with its signs, its barrier and the light on its mast. */
export class PortView {
  readonly group = new Group();
  /** Real plants for its pots and beds. */
  readonly plants: readonly PlantPlacement[];
  private readonly full: Mesh;
  private readonly plain: Mesh;
  private readonly far: Mesh;
  private readonly barrier: Mesh;
  private readonly light: Sprite;
  private readonly boards: Mesh;
  private readonly name = paintName();
  private readonly centre: { x: number; y: number; z: number };
  private readonly time = uniform(0);
  private readonly distance = uniform(0);

  constructor(ground: number, structures: Material, dusk: Node<'float'>) {
    this.centre = onPort(ground, 0, HIGH, 0);
    const [full, plain, far] = [buildPort(ground, 0), buildPort(ground, 1), buildPort(ground, 2)];
    this.plants = full.plants;
    this.full = createMesh(full.mesh, structures);
    this.plain = createMesh(plain.mesh, structures);
    this.far = createMesh(far.mesh, structures);
    for (const mesh of [this.full, this.plain, this.far]) {
      (mesh as { static?: boolean }).static = true;
      mesh.matrixAutoUpdate = false;
    }
    // The simple shape also draws the shadow far away, no matter which one is visible.
    this.far.layers.enable(FAR_SHADOW_LAYER);
    this.barrier = createMesh(buildBarrier(ground), structures);
    this.barrier.layers.set(NEAR_LAYER);
    this.light = this.createLight(ground, dusk);
    this.boards = createBoards(ground, this.name, dusk);
    this.group.add(this.full, this.plain, this.far, this.barrier, this.boards, this.light);
    this.update(0, { x: 0, y: 0, z: 0 }, 0);
  }

  /** Soft glow around the ring on the mast. It stays large enough to be found from afar. */
  private createLight(ground: number, dusk: Node<'float'>): Sprite {
    const material = new SpriteNodeMaterial({ transparent: true, depthWrite: false });
    material.blending = AdditiveBlending;
    const r = uv().sub(0.5).length().mul(2);
    const beat = sin(this.time.mul(1.3)).mul(0.2).add(0.8);
    const halo = smoothstep(1, 0, r).pow(2.6).mul(0.34);
    const ring = smoothstep(0.1, 0, r.sub(0.4).abs()).mul(0.22);
    const near = smoothstep(12, 60, this.distance);
    material.colorNode = vec3(1, 0.74, 0.36)
      .mul(halo.add(ring))
      .mul(beat)
      .mul(mix(float(0.75), 1.5, dusk))
      .mul(near) as never;
    const sprite = new Sprite(material);
    const place = onPort(ground, MAST.x - 1.1, HIGH + MAST.top + 1.6, MAST.z);
    sprite.position.set(place.x, place.y, place.z);
    sprite.renderOrder = 8;
    sprite.name = 'sky port light';
    return sprite;
  }

  /** `gate` tells how far the gangway of the ship at the berth is out, from 0 to 1. */
  update(delta: number, eye: { x: number; y: number; z: number }, gate: number): void {
    const { x, y, z } = this.centre;
    this.time.value += delta;
    // The stem is high, so the closest part of it counts.
    const up = Math.max(0, eye.y - y - 25, y - HIGH - eye.y);
    const distance = Math.hypot(eye.x - x, up, eye.z - z);
    const full = distance < FULL;
    const plain = !full && distance < PLAIN;
    this.full.visible = full;
    this.plain.visible = plain;
    if (full || plain) this.far.layers.disable(0);
    else this.far.layers.enable(0);
    this.barrier.visible = full;
    this.barrier.position.y = -(RAIL + 0.03) * smooth(gate);
    this.distance.value = distance;
    this.light.scale.setScalar(Math.max(7.5, distance * 0.026));
  }

  dispose(): void {
    const { full, plain, far, barrier, boards, light, name } = this;
    for (const mesh of [full, plain, far, barrier, boards]) mesh.geometry.dispose();
    for (const { material } of [boards, light]) (material as Material).dispose();
    name.dispose();
  }
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
