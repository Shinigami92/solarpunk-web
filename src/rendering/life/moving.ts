import {
  Fn,
  attribute,
  normalLocal,
  normalize,
  positionGeometry,
  positionPrevious,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import {
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  type Material,
  type Node,
} from 'three/webgpu';
import { NEAR_LAYER } from '../layers.ts';
import { toGeometry } from './people.ts';
import type { WeaveMesh } from './weave.ts';

type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Matrix of this frame, matrix of the last frame and four free numbers. */
const FLOATS = 28;
/** Closer copies are always drawn, because their shadows can reach into the picture. */
const ALWAYS = 140;
/** Cosine of the angle to the direction of view up to which far copies are drawn. */
const WIDE = 0.34;

/** From where and where to the player looks in this frame. */
const view = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 };

/** Has to be called before the copies of a frame are placed. Takes the world matrix of the camera. */
export function lookFrom(matrix: ArrayLike<number>): void {
  view.x = matrix[12]!;
  view.y = matrix[13]!;
  view.z = matrix[14]!;
  view.dx = -matrix[8]!;
  view.dy = -matrix[9]!;
  view.dz = -matrix[10]!;
}

/** Metres from the eyes of the player to a place, for models with two levels of detail. */
export const awayFrom = (x: number, y: number, z: number): number =>
  Math.hypot(x - view.x, y - view.y, z - view.z);

/** True for places that are far away and behind the player or far to the side. */
export function isBehind(x: number, y: number, z: number): boolean {
  const ax = x - view.x;
  const ay = y - view.y;
  const az = z - view.z;
  const distance = Math.hypot(ax, ay, az);
  if (distance < ALWAYS) return false;
  return ax * view.dx + ay * view.dy + az * view.dz < distance * WIDE;
}

/**
 * Many copies of one rigid mesh that move every frame. The matrices of this and the last frame are
 * instance attributes, so that temporal antialiasing gets exact motion.
 */
export class Moving {
  readonly mesh: Mesh;
  readonly geometry = new InstancedBufferGeometry();
  /** All numbers share one buffer, because WebGPU allows only eight of them per mesh. */
  private readonly buffer: InstancedInterleavedBuffer;
  /** Numbers of all copies. Only the visible ones are packed into the buffer for the GPU. */
  private readonly data: Float32Array;
  private readonly packed: Float32Array;
  private readonly rows: Float32Array[];
  private readonly fresh: Uint8Array;
  private count = 0;

  constructor(mesh: WeaveMesh, material: Material, capacity: number, name: string) {
    toGeometry(mesh, this.geometry);
    this.data = new Float32Array(capacity * FLOATS);
    this.packed = new Float32Array(capacity * FLOATS);
    this.buffer = new InstancedInterleavedBuffer(this.packed, FLOATS);
    this.buffer.setUsage(DynamicDrawUsage);
    ['now0', 'now1', 'now2', 'before0', 'before1', 'before2', 'own'].forEach((key, i) => {
      this.geometry.setAttribute(key, new InterleavedBufferAttribute(this.buffer, 4, i * 4));
    });
    this.rows = Array.from({ length: capacity }, (_, i) =>
      this.data.subarray(i * FLOATS, (i + 1) * FLOATS),
    );
    this.fresh = new Uint8Array(capacity).fill(1);
    this.geometry.instanceCount = 0;
    this.mesh = new Mesh(this.geometry, material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.castShadow = true;
    this.mesh.layers.set(NEAR_LAYER);
    this.mesh.receiveShadow = true;
  }

  /** Starts a new frame. */
  begin(): void {
    this.count = 0;
  }

  /** Forgets the last position, for example when an instance jumps to another place. */
  jump(index: number): void {
    this.fresh[index] = 1;
  }

  /**
   * Places a copy. The mesh looks towards +z and turns by yaw, then pitch (nose down is positive),
   * then roll. The four numbers in `own` are free for the material.
   */
  put(
    index: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    scale: number,
    a = 0,
    b = 0,
    c = 0,
    d = 0,
  ): void {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cx = Math.cos(pitch);
    const sx = Math.sin(pitch);
    const cz = Math.cos(roll);
    const sz = Math.sin(roll);
    const { data } = this;
    const at = index * FLOATS;
    // What was the present becomes the past.
    data.copyWithin(at + 12, at, at + 12);
    data[at] = (cy * cz + sy * sx * sz) * scale;
    data[at + 1] = (sy * sx * cz - cy * sz) * scale;
    data[at + 2] = sy * cx * scale;
    data[at + 3] = x;
    data[at + 4] = cx * sz * scale;
    data[at + 5] = cx * cz * scale;
    data[at + 6] = -sx * scale;
    data[at + 7] = y;
    data[at + 8] = (cy * sx * sz - sy * cz) * scale;
    data[at + 9] = (sy * sz + cy * sx * cz) * scale;
    data[at + 10] = cy * cx * scale;
    data[at + 11] = z;
    data[at + 24] = a;
    data[at + 25] = b;
    data[at + 26] = c;
    data[at + 27] = d;
    if (this.fresh[index] === 1) {
      this.fresh[index] = 0;
      data.copyWithin(at + 12, at, at + 12);
    }
    this.count = Math.max(this.count, index + 1);
  }

  end(): void {
    const { data, packed } = this;
    let shown = 0;
    for (let i = 0; i < this.count; i++) {
      const at = i * FLOATS;
      // A scale of 0 hides a copy.
      if (data[at + 5] === 0 && data[at + 10] === 0) continue;
      if (isBehind(data[at + 3]!, data[at + 7]!, data[at + 11]!)) continue;
      packed.set(this.rows[i]!, shown * FLOATS);
      shown++;
    }
    this.geometry.instanceCount = shown;
    this.mesh.visible = shown > 0;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, shown * FLOATS);
    this.buffer.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
  }
}

/** The four numbers that `put` stored for a copy. */
export const ownValues = varying(attribute<'vec4'>('own', 'vec4'));

/** Position node for materials of `Moving` meshes. `shape` may move the vertices before that. */
export const movingPosition = (shape?: () => V3): V3 =>
  (Fn as unknown as (f: (builder: { needsPreviousData(): boolean }) => Node) => () => V3)(
    (builder) => {
      const local = vec4(shape ? shape() : positionGeometry, 1).toVar();
      const rows = (name: string): V4[] =>
        [0, 1, 2].map((i) => attribute<'vec4'>(`${name}${i}`, 'vec4') as unknown as V4);
      const place = (m: V4[]): V3 =>
        vec3(m[0]!.dot(local), m[1]!.dot(local), m[2]!.dot(local)) as unknown as V3;
      const now = rows('now');
      if (builder.needsPreviousData()) positionPrevious.assign(place(rows('before')));
      const n = normalLocal;
      normalLocal.assign(
        normalize(vec3(now[0]!.xyz.dot(n), now[1]!.xyz.dot(n), now[2]!.xyz.dot(n))),
      );
      return place(now);
    },
  )();
