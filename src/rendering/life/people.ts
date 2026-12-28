import {
  Fn,
  If,
  cos,
  float,
  floor,
  fract,
  instanceIndex,
  mix,
  select,
  sin,
  smoothstep,
  storage,
  uint,
  uniform,
  vec4,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  StorageBufferAttribute,
  type DataArrayTexture,
  type Node,
  type PerspectiveCamera,
  type WebGPURenderer,
} from 'three/webgpu';
import { NEAR_LAYER } from '../layers.ts';
import { SLOTS, STRIDE_FLOATS, type Actors, type Look } from '../../world/life/actors.ts';
import { bakeClips, bone, BONE_COUNT, clip, FRAMES, GRIP, JOINT } from '../../world/life/poses.ts';
import { paintPrints, paintReliefs } from './cloth-texture.ts';
import type { ClothMaterial } from './cloth.ts';
import { LODS, lodTile, partsOf } from './figure.ts';
import { GONE, type Part, PartPool } from './part-pool.ts';
import { createPersonMaterial } from './person-material.ts';
import { tileIndex, tileVertices, type Tile } from './pieces.ts';
import type { WeaveMesh } from './weave.ts';

type F = Node<'float'>;
type U = Node<'uint'>;
type V4 = Node<'vec4'>;
type Rows = [V4, V4, V4];

/** Distances where the level of detail changes, and where people end. */
const DISTANCES = [4.5, 13, 62, 185] as const;

export function toGeometry(mesh: WeaveMesh, geometry: BufferGeometry): BufferGeometry {
  geometry.setAttribute('position', new BufferAttribute(mesh.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(mesh.normal, 3));
  for (const [name, { data, size }] of Object.entries(mesh.extra)) {
    geometry.setAttribute(name, new BufferAttribute(data, size));
  }
  geometry.setIndex(new BufferAttribute(mesh.index, 1));
  return geometry;
}

/** One draw call for all tiles of one size. */
interface Draw {
  mesh: Mesh;
  geometry: InstancedBufferGeometry;
  /** Slot of the person and first vertex of the tile, packed into one number. */
  pieces: InstancedBufferAttribute;
  capacity: number;
  count: number;
}

/** What somebody wears, for every level of detail. */
interface Dressed {
  look: Look;
  parts: (Part[] | undefined)[];
}

/**
 * Draws all people. A compute shader poses the skeletons, so each vertex only reads its bones. A
 * person is a list of tiles from a shared pool, so two or three draw calls are enough for everybody.
 */
export class PeopleView {
  readonly group = new Group();
  private readonly renderer: WebGPURenderer;
  private readonly actors: Actors;
  private readonly draws: readonly [close: Draw, middle: Draw, far: Draw];
  private readonly pool = new PartPool();
  private readonly dressed: (Dressed | undefined)[] = [];
  private readonly prints: DataArrayTexture = paintPrints();
  private readonly reliefs: DataArrayTexture = paintReliefs();
  private readonly buffer: StorageBufferAttribute;
  private readonly bones: StorageBufferAttribute;
  private readonly clips: StorageBufferAttribute;
  private readonly kernel;
  private readonly material: ClothMaterial;
  /** Half of the bone buffer that belongs to this frame. The other one holds the last frame. */
  private readonly flip = uniform(0, 'uint');
  private readonly time = uniform(0);
  private readonly frustum = new Frustum();
  private readonly matrix = new Matrix4();

  constructor(renderer: WebGPURenderer, actors: Actors, dusk: Node<'float'>) {
    this.renderer = renderer;
    this.actors = actors;
    this.buffer = new StorageBufferAttribute(actors.data, 4);
    this.buffer.setUsage(DynamicDrawUsage);
    this.bones = new StorageBufferAttribute(new Float32Array(SLOTS * BONE_COUNT * 2 * 12), 4);
    this.clips = new StorageBufferAttribute(bakeClips(), 4);
    this.kernel = this.createKernel();
    this.material = createPersonMaterial({
      actors: this.buffer,
      bones: this.bones,
      vertices: this.pool.buffer,
      prints: this.prints,
      reliefs: this.reliefs,
      flip: this.flip as unknown as U,
      time: this.time as unknown as F,
      dusk,
    });
    this.draws = [
      this.createDraw('close', 8, 24_000, true),
      this.createDraw('middle', 4, 20_000, true),
      this.createDraw('far', 4, 16_000, false),
    ];
  }

  private createDraw(name: string, tile: Tile, capacity: number, castShadow: boolean): Draw {
    const geometry = new InstancedBufferGeometry();
    // The real places come from the pool.
    const empty = new Float32Array(tileVertices(tile) * 3);
    geometry.setAttribute('position', new BufferAttribute(empty, 3));
    geometry.setAttribute(
      'normal',
      new BufferAttribute(
        empty.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    geometry.setIndex(new BufferAttribute(tileIndex(tile), 1));
    const pieces = new InstancedBufferAttribute(new Uint32Array(capacity), 1);
    pieces.setUsage(DynamicDrawUsage);
    geometry.setAttribute('piece', pieces);
    geometry.instanceCount = 0;
    const mesh = new Mesh(geometry, this.material);
    mesh.name = `people-${name}`;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = castShadow;
    mesh.layers.set(NEAR_LAYER);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return { mesh, geometry, pieces, capacity, count: 0 };
  }

  private createKernel() {
    const actors = storage(this.buffer, 'vec4').toReadOnly();
    const clips = storage(this.clips, 'vec4').toReadOnly();
    const bones = storage(this.bones, 'vec4');
    const toIndex = (value: F): U => uint(value.add(0.5)) as unknown as U;

    return Fn(() => {
      const slot = instanceIndex.div(uint(BONE_COUNT)).toVar();
      const own = instanceIndex.mod(uint(BONE_COUNT)).toVar() as unknown as U;
      const at = slot.mul(STRIDE_FLOATS / 4);
      const place = actors.element(at).toVar() as unknown as V4;
      const size = actors.element(at.add(1)).toVar() as unknown as V4;
      const play = actors.element(at.add(2)).toVar() as unknown as V4;
      const arms = actors.element(at.add(3)).toVar() as unknown as V4;
      const build = actors.element(at.add(5)).toVar() as unknown as V4;

      const read = (name: F, phase: F, joint: U): Rows => {
        const frame = phase.mul(FRAMES).toVar();
        const first = uint(floor(frame)).mod(uint(FRAMES));
        const next = first.add(1).mod(uint(FRAMES));
        const base = toIndex(name).mul(FRAMES).toVar();
        const a = base.add(first).mul(BONE_COUNT).add(joint).mul(3).toVar();
        const b = base.add(next).mul(BONE_COUNT).add(joint).mul(3).toVar();
        const between = fract(frame).toVar();
        const row = (i: number): V4 =>
          mix(clips.element(a.add(i)), clips.element(b.add(i)), between).toVar() as unknown as V4;
        return [row(0), row(1), row(2)];
      };
      const blend = (a: Rows, b: Rows, t: F): Rows =>
        a.map((row, i) => mix(row, b[i]!, t).toVar()) as unknown as Rows;
      const compose = (a: Rows, b: Rows): Rows =>
        a.map((row) =>
          row.x
            .mul(b[0])
            .add(row.y.mul(b[1]))
            .add(row.z.mul(b[2]))
            .add(vec4(0, 0, 0, row.w))
            .toVar(),
        ) as unknown as Rows;
      const pose = (joint: U): Rows =>
        blend(read(play.x, play.y, joint), read(play.z, play.w, joint), arms.x);

      const result = pose(own);
      const is = (...names: Parameters<typeof bone>[0][]) =>
        names
          .map((name) => own.equal(uint(bone(name))))
          .reduce((a, b) => a.or(b) as unknown as typeof a);
      const right = is('armR', 'foreR', 'handR', 'prop');
      const left = is('armL', 'foreL', 'handL');
      // Beyond 1 the left arm joins in with the right one.
      const both = arms.w.greaterThan(1);
      const gesture = select(
        right,
        arms.z,
        select(left, select(both, arms.w.sub(1), arms.w), float(0)),
      ).toVar();
      const assign = (target: Rows, source: Rows): void => {
        target.forEach((row, i) =>
          (row as unknown as { assign(value: Node): void }).assign(source[i]!),
        );
      };
      If(gesture.greaterThan(0.001), () => {
        const over = read(
          select(right.or(both), arms.y, float(clip('basket'))) as unknown as F,
          fract(this.time.div(2.4).add(float(slot).mul(0.37))) as unknown as F,
          own,
        );
        assign(result, blend(result, over, gesture as unknown as F));
      });
      const head = is('head');
      const [, py, pz] = JOINT.head;
      // Old people lean forward from the waist up, and lift the head again.
      const stoop = build.z.mul(0.2).toVar();
      const around = (angle: F, y: number, z: number, grow: F = float(1) as unknown as F): Rows => {
        const c = cos(angle).mul(grow);
        const s = sin(angle).mul(grow);
        return [
          vec4(grow, 0, 0, 0),
          vec4(0, c, s.negate(), float(y).sub(c.mul(y)).add(s.mul(z))),
          vec4(0, s, c, float(z).sub(s.mul(y)).sub(c.mul(z))),
        ] as unknown as Rows;
      };
      If(head, () => {
        // Children have bigger heads in relation to their body.
        const c = cos(size.z);
        const s = sin(size.z);
        const turn = [
          vec4(c, 0, s, s.mul(-pz)),
          vec4(0, 1, 0, 0),
          vec4(s.negate(), 0, c, float(pz).sub(c.mul(pz))),
        ] as unknown as Rows;
        const lifted = around(stoop.mul(-0.85) as unknown as F, py, pz, build.w);
        assign(result, compose(result, compose(lifted, turn)));
      });
      // Shoulders of broad people are further out. Hands that hold something in front of the body
      // stay where they are.
      const arm = is('armR', 'armL');
      const lower = is('foreR', 'foreL');
      If(right.or(left), () => {
        const side = select(left, float(1), float(-1)).toVar();
        const [gx, gy, gz] = GRIP;
        const reach = result[0].dot(vec4(side.mul(-gx), gy, gz, 1)).abs();
        const far = smoothstep(0.08, 0.2, reach);
        const share = select(arm, float(1), select(lower, far.mul(0.5).add(0.5), far));
        (result[0].w as unknown as { addAssign(v: Node): void }).addAssign(
          build.x.mul(side).mul(share),
        );
      });
      If(own.equal(uint(bone('chest'))), () => {
        const [, hy, hz] = JOINT.chest;
        assign(result, compose(result, around(stoop as unknown as F, hy, hz)));
      });
      If(head.or(right).or(left), () => {
        const [, hy, hz] = JOINT.chest;
        const chest = compose(
          pose(uint(bone('chest')) as unknown as U),
          around(stoop as unknown as F, hy, hz),
        );
        assign(result, compose(chest, result));
      });
      // Long or short legs: everything below the hips is scaled, the rest moves along.
      const legs = is('thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR');
      const hipY = pose(uint(bone('hips')) as unknown as U)[1]
        .dot(vec4(0, JOINT.hip[1], 0, 1))
        .toVar();
      const longer = build.y;
      assign(result, [
        result[0],
        select(legs, result[1].mul(longer), result[1].add(vec4(0, 0, 0, longer.sub(1).mul(hipY)))),
        result[2],
      ] as unknown as Rows);

      const width = size.x.mul(size.y);
      const c = cos(place.w).mul(width);
      const s = sin(place.w).mul(width);
      const world = [
        vec4(c, 0, s, place.x),
        vec4(0, size.x, 0, place.y),
        vec4(s.negate(), 0, c, place.z),
      ] as unknown as Rows;
      const final = compose(world, result);
      const half = uint(SLOTS * BONE_COUNT * 3);
      const target = instanceIndex.mul(3).toVar();
      final.forEach((row, i) => {
        bones.element(target.add(i).add(this.flip.mul(half))).assign(row);
      });
      // Whoever has just appeared has not moved yet.
      If(size.w.greaterThan(0.5), () => {
        final.forEach((row, i) => {
          bones.element(target.add(i).add(uint(1).sub(this.flip).mul(half))).assign(row);
        });
      });
    })().compute(SLOTS * BONE_COUNT, [64]);
  }

  /** The parts of a person, or nothing while some of them are still built. */
  private partsFor(slot: number, lod: number): readonly Part[] | undefined {
    const look = this.actors.looks[slot]!;
    let dressed = this.dressed[slot];
    if (dressed?.look !== look) this.dressed[slot] = dressed = { look, parts: [] };
    let parts = dressed.parts[lod];
    if (!parts || parts.some(({ first }) => first === GONE)) {
      parts = partsOf(look).map((name) => this.pool.get(name, lod));
      dressed.parts[lod] = parts;
    }
    let ready = true;
    for (const part of parts) {
      part.used = this.pool.frame;
      if (part.first < 0) ready = false;
    }
    return ready ? parts : undefined;
  }

  private show(slot: number, wanted: number): void {
    // Somebody whose close view isn't built yet shows the next simpler one.
    for (let lod = wanted; lod < LODS; lod++) {
      const parts = this.partsFor(slot, lod);
      if (!parts) continue;
      const draw = this.draws[lod < 2 ? 0 : lod === 2 ? 1 : 2];
      const list = draw.pieces.array as Uint32Array;
      const step = tileVertices(lodTile(lod));
      for (const { first, tiles } of parts) {
        if (draw.count + tiles > draw.capacity) return;
        for (let i = 0; i < tiles; i++) list[draw.count++] = ((first + i * step) << 10) | slot;
      }
      return;
    }
  }

  /** Call once per frame, after the actors moved and before rendering. */
  update(camera: PerspectiveCamera, delta: number): void {
    const { actors } = this;
    this.pool.update(this.draws.some(({ count }) => count > 0));
    this.time.value += delta;
    this.flip.value = 1 - this.flip.value;
    camera.updateMatrixWorld();
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(
      this.matrix,
      camera.coordinateSystem,
      (camera as unknown as { reversedDepth: boolean }).reversedDepth,
    );
    const eye = camera.matrixWorld.elements;
    for (const draw of this.draws) draw.count = 0;
    for (let slot = 0; slot < actors.end; slot++) {
      if (actors.used[slot] === 0) continue;
      const at = slot * STRIDE_FLOATS;
      const x = actors.data[at]!;
      const y = actors.data[at + 1]! + 0.9;
      const z = actors.data[at + 2]!;
      const distance = Math.hypot(x - eye[12]!, y - eye[13]!, z - eye[14]!);
      if (distance > DISTANCES[3]) continue;
      // Shadows of people outside of the picture can still fall into it.
      const seen = this.sees(x, y, z, 1.5);
      if (distance > 9 && !seen && !(distance < DISTANCES[2] && this.sees(x, y, z, 5))) continue;
      const lod = DISTANCES.findIndex((end) => distance < end);
      this.show(slot, seen ? Math.max(0, lod) : Math.max(2, lod));
    }
    for (const { geometry, pieces, count, mesh } of this.draws) {
      geometry.instanceCount = count;
      mesh.visible = count > 0;
      if (count === 0) continue;
      pieces.clearUpdateRanges();
      pieces.addUpdateRange(0, count);
      pieces.needsUpdate = true;
    }
    if (actors.end === 0) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, actors.end * STRIDE_FLOATS);
    this.buffer.needsUpdate = true;
    this.kernel.count = actors.end * BONE_COUNT;
    this.renderer.compute(this.kernel as never);
    actors.settle();
  }

  private sees(x: number, y: number, z: number, radius: number): boolean {
    for (const { normal, constant } of this.frustum.planes) {
      if (normal.x * x + normal.y * y + normal.z * z + constant < -radius) return false;
    }
    return true;
  }

  dispose(): void {
    for (const { geometry } of this.draws) geometry.dispose();
    this.pool.dispose();
    this.prints.dispose();
    this.reliefs.dispose();
    this.material.dispose();
    this.group.clear();
  }
}
