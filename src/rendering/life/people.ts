import {
  Fn,
  If,
  attribute,
  cos,
  float,
  floor,
  fract,
  fwidth,
  instanceIndex,
  int,
  max,
  mix,
  normalLocal,
  normalize,
  positionGeometry,
  positionPrevious,
  select,
  sin,
  smoothstep,
  step,
  storage,
  uint,
  uniform,
  uniformArray,
  varying,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  StorageBufferAttribute,
  type Node,
  type PerspectiveCamera,
  type WebGPURenderer,
} from 'three/webgpu';
import { NEAR_LAYER } from '../layers.ts';
import { SLOTS, STRIDE_FLOATS, type Actors } from '../../world/life/actors.ts';
import { bakeClips, bone, BONE_COUNT, clip, FRAMES, JOINT, SEAT } from '../../world/life/poses.ts';
import { OUTFITS } from '../../world/life/people.ts';
import { windDirection, windStrength, windTime } from '../wind.ts';
import { ClothMaterial, clothGlow } from './cloth.ts';
import { buildFigure, REGION } from './figure.ts';
import type { WeaveMesh } from './weave.ts';

type F = Node<'float'>;
type U = Node<'uint'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
type Rows = [V4, V4, V4];

export const SKIN = [
  0xf0bf98, 0xe4ab82, 0xd6976b, 0xc58557, 0xb0744a, 0x98623f, 0x825036, 0x6c4230,
];
export const HAIR = [
  0x1d1512, 0x33211a, 0x55331f, 0x86512b, 0xb98546, 0xd9c39a, 0x9c3f22, 0xb9b4ac,
];
/** Colours of clothes: main cloth, second cloth, trousers, trim. */
export const PALETTES = [
  [0xe39a2d, 0x1f6f72, 0xeadfc6, 0xffd27a],
  [0xc8553b, 0xf0e2c4, 0x7c5a43, 0xffc58a],
  [0x2f8f86, 0xf2b65a, 0xe6dcc8, 0x9dffe2],
  [0xf1e8d6, 0xd9604a, 0x4c6a6b, 0xffb98a],
  [0x7d5a9c, 0xf0c25e, 0xe2d6c6, 0xe6b8ff],
  [0x4f8a4c, 0xf3e3bd, 0x8a6a4a, 0xd6ff9a],
  [0xe8a9a0, 0x7a3f56, 0xf1e6d4, 0xffc7d6],
  [0x2c5d8a, 0xf0d9a4, 0xc9b594, 0x9fdcff],
  [0xf2d06b, 0xe0703a, 0xf4ecda, 0xfff0a8],
  [0x9dbb7d, 0x35544a, 0xe9dec5, 0xd8ffb8],
  [0xf5efe2, 0x2f9c97, 0xd8c7a6, 0x9dffe9],
  [0xa8452f, 0xe9a94a, 0x3b4a4c, 0xffcf88],
  [0xd8c7ea, 0x5d5fa3, 0xf3ecdf, 0xd3ccff],
  [0x6fb7b0, 0xf4e7cf, 0xb06a43, 0xaefff2],
  [0xd97f91, 0xf4d9a8, 0x6d5570, 0xffc2c9],
  [0x3d4f5c, 0xe58b3b, 0xcdbfa5, 0xffc27a],
] as const;

/** Distances where the level of detail changes, and where people end. */
const DISTANCES = [13, 62, 185] as const;
const CAPACITY = [64, 256, 640] as const;

const colors = (values: readonly number[]) =>
  uniformArray(
    values.map((value) => new Color(value)),
    'color',
  );

export function toGeometry(mesh: WeaveMesh, geometry: BufferGeometry): BufferGeometry {
  geometry.setAttribute('position', new BufferAttribute(mesh.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(mesh.normal, 3));
  for (const [name, { data, size }] of Object.entries(mesh.extra)) {
    geometry.setAttribute(name, new BufferAttribute(data, size));
  }
  geometry.setIndex(new BufferAttribute(mesh.index, 1));
  return geometry;
}

interface Draw {
  mesh: Mesh;
  geometry: InstancedBufferGeometry;
  slots: InstancedBufferAttribute;
  outfit: number;
  detail: number;
  count: number;
}

/** Draws all people. A compute shader poses the skeletons, so each vertex only reads its bones. */
export class PeopleView {
  readonly group = new Group();
  private readonly renderer: WebGPURenderer;
  private readonly actors: Actors;
  private readonly draws: Draw[] = [];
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
    this.material = this.createMaterial(dusk);
    OUTFITS.forEach((name, outfit) => {
      for (const detail of [0, 1, 2] as const) {
        const geometry = new InstancedBufferGeometry();
        toGeometry(buildFigure(name, detail), geometry);
        const slots = new InstancedBufferAttribute(new Float32Array(CAPACITY[detail]), 1);
        slots.setUsage(DynamicDrawUsage);
        geometry.setAttribute('slot', slots);
        geometry.instanceCount = 0;
        const mesh = new Mesh(geometry, this.material);
        mesh.name = `people-${name}-${detail}`;
        mesh.frustumCulled = false;
        mesh.matrixAutoUpdate = false;
        mesh.castShadow = detail < 2;
        mesh.layers.set(NEAR_LAYER);
        mesh.receiveShadow = true;
        this.group.add(mesh);
        this.draws.push({ mesh, geometry, slots, outfit, detail, count: 0 });
      }
    });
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
      If(head, () => {
        // Children have bigger heads in relation to their body.
        const grow = float(1).add(max(float(1).sub(size.x), 0).mul(0.75));
        const c = cos(size.z).mul(grow);
        const s = sin(size.z).mul(grow);
        const [, py, pz] = JOINT.head;
        const turn = [
          vec4(c, 0, s, s.mul(-pz)),
          vec4(0, grow, 0, float(py).sub(grow.mul(py))),
          vec4(s.negate(), 0, c, float(pz).sub(c.mul(pz))),
        ] as unknown as Rows;
        assign(result, compose(result, turn));
      });
      If(head.or(right).or(left), () => {
        assign(result, compose(pose(uint(bone('chest')) as unknown as U), result));
      });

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

  private createMaterial(dusk: Node<'float'>): ClothMaterial {
    const material = new ClothMaterial({ side: DoubleSide });
    const actors = storage(this.buffer, 'vec4').toReadOnly();
    const bones = storage(this.bones, 'vec4').toReadOnly();
    const skins = colors(SKIN);
    const hairs = colors(HAIR);
    const cloths = colors(PALETTES.flat());
    const joints = attribute<'vec4'>('bones', 'vec4');
    const part = attribute<'vec4'>('part', 'vec4');
    const detail = varying(attribute<'vec2'>('detail', 'vec2'));
    const vColor = varyingProperty('vec3', 'lifeColor');
    const vSecond = varyingProperty('vec3', 'lifeSecond');
    const vTrim = varyingProperty('vec3', 'lifeTrim');
    /** Region, pattern, blink. */
    const vKind = varyingProperty('vec3', 'lifeKind');
    const bind = varying(positionGeometry);
    const half = uint(SLOTS * BONE_COUNT * 3);

    material.positionNode = (
      Fn as unknown as (f: (builder: { needsPreviousData(): boolean }) => Node) => () => V3
    )((builder) => {
      const slot = uint(attribute<'float'>('slot', 'float').add(0.5)).toVar();
      const at = slot.mul(STRIDE_FLOATS / 4);
      const place = actors.element(at).toVar() as unknown as V4;
      const look = actors.element(at.add(4)).toVar() as unknown as V4;
      const own = part.w;
      const worn = own.lessThan(0.5).or(
        uint(look.w)
          .shiftRight(uint(own.add(0.5)))
          .bitAnd(uint(1))
          .equal(uint(1)),
      );
      const w = vec3(float(1).sub(part.x).sub(part.y), part.x, part.y).toVar();
      const rows = (offset: Node): Rows => {
        const of = (joint: F): Rows => {
          const start = slot
            .mul(BONE_COUNT)
            .add(uint(joint.add(0.5)))
            .mul(3)
            .add(offset as unknown as U)
            .toVar();
          return [0, 1, 2].map((i) => bones.element(start.add(i))) as unknown as Rows;
        };
        const [a, b, c] = [of(joints.x), of(joints.y), of(joints.z)];
        return [0, 1, 2].map((i) =>
          a[i]!.mul(w.x).add(b[i]!.mul(w.y)).add(c[i]!.mul(w.z)).toVar(),
        ) as unknown as Rows;
      };
      // Loose cloth trails in the wind.
      const phase = positionGeometry.y
        .mul(7)
        .add(positionGeometry.x.mul(5))
        .add(place.x.add(place.z).mul(1.7));
      const flap = sin(windTime.mul(3.1).add(phase))
        .mul(0.6)
        .add(sin(windTime.mul(5.7).add(phase.mul(1.9))).mul(0.4));
      const push = joints.w.mul(joints.w).mul(windStrength);
      const drift = vec3(
        windDirection.x.mul(push).mul(flap.mul(0.035).add(0.045)),
        flap.mul(push).mul(0.012),
        windDirection.y.mul(push).mul(flap.mul(0.035).add(0.045)),
      ).toVar();
      const source = vec4(positionGeometry, 1);
      // Skirts lie on the bench and fall down in front of the knees.
      const pose = actors.element(at.add(2)) as unknown as V4;
      const size = (actors.element(at.add(1)) as unknown as V4).x;
      const onSeat = pose.x.sub(clip('sit')).abs().lessThan(0.5).and(joints.w.greaterThan(0.001));
      const lay = (p: V3): V3 => {
        const ahead = p.x
          .sub(place.x)
          .mul(sin(place.w))
          .add(p.z.sub(place.z).mul(cos(place.w)))
          .div(size);
        const seat = place.y.add(
          float(SEAT + 0.014)
            .sub(smoothstep(0.36, 0.46, ahead).mul(0.5))
            .mul(size),
        );
        return vec3(p.x, select(onSeat, max(p.y, seat), p.y), p.z) as unknown as V3;
      };
      const put = (m: Rows): V3 =>
        select(
          worn,
          lay(
            vec3(m[0].dot(source), m[1].dot(source), m[2].dot(source))
              .add(drift)
              .toVar() as unknown as V3,
          ),
          place.xyz,
        ) as unknown as V3;
      const now = rows(this.flip.mul(half));
      if (builder.needsPreviousData()) {
        positionPrevious.assign(put(rows(uint(1).sub(this.flip).mul(half))));
      }
      const n = normalLocal;
      normalLocal.assign(normalize(vec3(now[0].xyz.dot(n), now[1].xyz.dot(n), now[2].xyz.dot(n))));

      const region = part.z;
      const is = (value: number) => region.equal(float(value));
      const palette = int(look.z.add(0.5)).mul(4).toVar();
      const main = cloths.element(palette) as unknown as V3;
      const second = cloths.element(palette.add(1)) as unknown as V3;
      const legs = cloths.element(palette.add(2)) as unknown as V3;
      const trim = cloths.element(palette.add(3)) as unknown as V3;
      const skin = skins.element(int(look.x.add(0.5))) as unknown as V3;
      const hair = hairs.element(int(look.y.add(0.5))) as unknown as V3;
      vColor.assign(
        select(
          is(REGION.skin).or(is(REGION.face)),
          skin,
          select(
            is(REGION.hair),
            hair,
            select(
              is(REGION.main),
              main,
              select(
                is(REGION.second),
                second,
                select(
                  is(REGION.legs),
                  legs,
                  select(
                    is(REGION.trim),
                    trim,
                    select(
                      is(REGION.leather),
                      mix(vec3(0.16, 0.075, 0.035), legs, 0.12),
                      select(is(REGION.straw), vec3(0.62, 0.43, 0.2), vec3(0.8, 0.77, 0.7)),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
      vSecond.assign(select(is(REGION.main), second, select(is(REGION.face), hair, main)));
      vTrim.assign(trim);
      const random = fract(look.w.mul(0.137).add(look.z.mul(0.391)).add(float(slot).mul(0.618)));
      const blink = step(0.965, fract(this.time.mul(0.27).add(float(slot).mul(0.731))));
      vKind.assign(vec3(region, random, blink));
      return put(now);
    })();

    const region = vKind.x;
    const near = (value: number) => region.sub(value).abs().lessThan(0.5);
    const cloth = region.greaterThan(REGION.main - 0.5).and(region.lessThan(REGION.legs + 0.5));
    const hem = detail.y;
    // A narrow woven border that lights up in the evening.
    const width = fwidth(hem).toVar();
    const line = smoothstep(width.add(0.007), 0.007, hem.sub(0.022).abs()).mul(
      smoothstep(0.03, 0.012, width),
    );
    const glowing = select(near(REGION.trim), float(1), select(cloth, line, float(0))).toVar();

    material.colorNode = Fn(() => {
      const color = (vColor as unknown as V3).toVar();
      const random = vKind.y;
      const p = bind;
      If(cloth, () => {
        // Four kinds of cloth: dipped in a second colour, striped, dotted or plain.
        const kind = floor(random.mul(4));
        const other = vSecond as unknown as V3;
        const fade = smoothstep(0.02, 0.006, width);
        const dipped = smoothstep(0.34, 0.06, hem.add(sin(detail.x.mul(44)).mul(0.012)));
        // Fine bands that get closer to each other towards the hem.
        const bands = smoothstep(0.42, 0.6, sin(hem.sqrt().mul(118)).mul(0.5).add(0.5));
        const stripes = bands
          .mul(step(0.045, hem))
          .mul(smoothstep(0.165, 0.15, hem))
          .mul(fade);
        const cell = fract(vec2(detail.x.mul(22), hem.mul(15))).sub(0.5);
        const dots = smoothstep(0.26, 0.2, cell.length()).mul(fade).mul(step(0.07, hem));
        const amount = select(
          kind.lessThan(0.5),
          dipped.mul(0.8),
          select(
            kind.lessThan(1.5),
            stripes.mul(0.7),
            select(kind.lessThan(2.5), dots.mul(0.75), float(0)),
          ),
        );
        color.assign(mix(color, other, amount.mul(select(near(REGION.legs), float(0), float(1)))));
        // Deep colours would turn black in the shade.
        const light = color.dot(vec3(0.2126, 0.7152, 0.0722));
        color.mulAssign(smoothstep(0.16, 0.01, light).mul(1.3).add(1));
        color.addAssign(smoothstep(0.1, 0, light).mul(0.012));
        const weave = sin(p.x.add(p.z).mul(900)).mul(sin(p.y.mul(900)));
        color.mulAssign(
          weave
            .mul(0.1)
            .mul(smoothstep(0.0016, 0.0006, fwidth(p.y)))
            .add(0.96),
        );
      });
      If(near(REGION.hair), () => {
        const bend = detail.x.add(sin(p.y.mul(38).add(random.mul(9))).mul(0.006));
        const fine = smoothstep(0.02, 0.006, fwidth(detail.x));
        const strands = sin(bend.mul(310))
          .mul(0.2)
          .mul(fine)
          .add(sin(bend.mul(74).add(1.3)).mul(0.17))
          .add(1);
        // Light catches the crown of the head in a soft ring.
        const ring = smoothstep(
          0.022,
          0,
          p.y
            .sub(1.713)
            .add(sin(bend.mul(74)).mul(0.005))
            .abs(),
        );
        color.mulAssign(strands.mul(ring.mul(0.75).add(1)));
        color.addAssign(vec3(0.05, 0.04, 0.03).mul(ring).mul(strands));
      });
      If(near(REGION.straw), () => {
        const rows = sin(p.length().mul(700)).mul(sin(detail.x.mul(500)));
        color.mulAssign(rows.mul(0.2).add(0.95));
      });
      If(near(REGION.face).and(p.z.greaterThan(0.02)), () => {
        const x = p.x.abs();
        const y = p.y;
        const soft = max(fwidth(p.y), 0.0007);
        const inside = (d: F): F => smoothstep(soft, soft.negate(), d) as unknown as F;
        const ellipse = (cx: number, cy: number, w: F | number, h: F | number): F =>
          (vec2(x.sub(cx).div(w), y.sub(cy).div(h)).length().sub(1) as unknown as F).mul(
            0.008,
          ) as unknown as F;
        const cheek = smoothstep(0.03, 0.004, vec2(x.sub(0.042), y.sub(1.59)).length());
        const nose = smoothstep(0.02, 0.004, vec2(x, y.sub(1.588)).length());
        const blush = cheek.mul(0.6).add(nose.mul(0.3));
        color.assign(mix(color, color.mul(vec3(1.16, 0.6, 0.54)), blush));
        // Some people have freckles.
        const spot = fract(vec2(p.x, y).mul(210)).sub(0.5);
        const place = floor(vec2(p.x, y).mul(210));
        const chance = fract(sin(place.dot(vec2(12.9898, 78.233)).add(random)).mul(43758.5453));
        const freckle = smoothstep(0.34, 0.2, spot.length())
          .mul(step(0.72, chance))
          .mul(smoothstep(0.032, 0.014, vec2(x.sub(0.026), y.sub(1.594)).length()))
          .mul(step(0.72, fract(random.mul(17.7))));
        color.mulAssign(freckle.mul(-0.32).add(1));

        const open = mix(float(0.0128), 0.0017, vKind.z);
        const white = inside(ellipse(0.032, 1.624, 0.0166, open.mul(0.84)));
        // The upper lid shades the eye, so the white is never bright.
        const shaded = smoothstep(1.637, 1.617, y).mul(0.34).add(0.24);
        color.assign(mix(color, vec3(1.02, 0.96, 0.88).mul(shaded), white));
        const tone = fract(random.mul(31.3));
        const tint = select(
          tone.lessThan(0.55),
          vec3(0.13, 0.055, 0.022),
          select(tone.lessThan(0.8), vec3(0.07, 0.15, 0.06), vec3(0.06, 0.14, 0.24)),
        );
        const within = vec2(x.sub(0.0316), y.sub(1.6238)).length();
        const iris = inside(ellipse(0.0316, 1.6238, 0.0112, open.mul(0.9)));
        // Darker at the rim, brighter where the light leaves the eye again.
        const depth = smoothstep(0.0112, 0.007, within)
          .mul(smoothstep(1.632, 1.614, y).mul(1.1).add(0.35))
          .add(0.12);
        color.assign(mix(color, tint.mul(depth), iris));
        color.assign(mix(color, vec3(0.008), inside(within.sub(0.0052) as unknown as F).mul(iris)));
        const shine = inside(ellipse(0.0352, 1.6282, 0.0029, open.mul(0.23)));
        const second = inside(ellipse(0.0278, 1.6192, 0.0014, open.mul(0.11)));
        color.assign(mix(color, vec3(1), shine.max(second.mul(0.6))));
        // Upper lid with lashes, brow and a small smile.
        const curve = x.sub(0.032).div(0.0192);
        const lid = y
          .sub(float(1.6372).sub(curve.mul(curve).mul(0.0085)))
          .abs()
          .sub(smoothstep(-1, 1, curve).mul(0.0016).add(0.0017));
        color.assign(
          mix(color, color.mul(0.14), inside(lid as unknown as F).mul(step(curve.abs(), 1))),
        );
        const arch = x.sub(0.034).div(0.02);
        const brow = y
          .sub(float(1.6575).sub(arch.mul(arch).mul(0.0055)))
          .abs()
          .sub(0.0022);
        color.assign(
          mix(
            color,
            mix(vSecond as unknown as V3, color, 0.3),
            inside(brow as unknown as F)
              .mul(step(arch.abs(), 1))
              .mul(0.85),
          ),
        );
        const smile = x.div(0.027);
        const lips = smoothstep(
          1,
          0.55,
          vec2(
            x.div(0.021),
            y.sub(float(1.5505).add(smile.mul(smile).mul(0.0075))).div(0.0078),
          ).length(),
        );
        color.assign(mix(color, color.mul(vec3(0.98, 0.56, 0.52)), lips.mul(0.7)));
        const mouth = y
          .sub(float(1.5512).add(smile.mul(smile).mul(0.0082)))
          .abs()
          .sub(0.0016);
        color.assign(
          mix(
            color,
            color.mul(vec3(0.5, 0.24, 0.23)),
            inside(mouth as unknown as F)
              .mul(step(smile, 1))
              .mul(0.9),
          ),
        );
      });
      const thin = cloth.and(near(REGION.legs).not());
      (clothGlow as unknown as { assign(v: Node): void }).assign(
        select(
          thin,
          color,
          select(
            near(REGION.straw),
            color.mul(0.5),
            select(region.lessThan(1.5), color.mul(vec3(0.42, 0.13, 0.08)), vec3(0)),
          ),
        ),
      );
      return mix(color, vTrim as unknown as V3, glowing.mul(0.85));
    })();
    material.emissiveNode = (vTrim as unknown as V3).mul(glowing).mul(dusk.mul(1.2)) as never;
    material.roughnessNode = select(
      region.lessThan(1.5),
      float(0.52),
      select(near(REGION.hair), float(0.46), select(near(REGION.trim), float(0.35), float(0.84))),
    ) as never;
    material.metalnessNode = float(0) as never;
    return material;
  }

  /** Call once per frame, after the actors moved and before rendering. */
  update(camera: PerspectiveCamera, delta: number): void {
    const { actors } = this;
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
      if (distance > DISTANCES[2]) continue;
      // Shadows of people outside of the picture can still fall into it.
      const radius = distance < DISTANCES[1] ? 5 : 1.5;
      if (distance > 9 && !this.sees(x, y, z, radius)) continue;
      const detail = distance < DISTANCES[0] ? 0 : distance < DISTANCES[1] ? 1 : 2;
      const draw = this.draws[actors.outfit[slot]! * 3 + detail]!;
      if (draw.count >= CAPACITY[detail]) continue;
      (draw.slots.array as Float32Array)[draw.count++] = slot;
    }
    for (const { geometry, slots, count, mesh } of this.draws) {
      geometry.instanceCount = count;
      mesh.visible = count > 0;
      if (count === 0) continue;
      slots.clearUpdateRanges();
      slots.addUpdateRange(0, count);
      slots.needsUpdate = true;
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
    this.material.dispose();
    this.group.clear();
  }
}
