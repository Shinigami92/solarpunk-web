import {
  attribute,
  cameraPosition,
  cos,
  dFdx,
  dFdy,
  float,
  floor,
  Fn,
  fract,
  fwidth,
  If,
  int,
  inverseSqrt,
  max,
  mix,
  normalize,
  normalLocal,
  normalView,
  normalWorldGeometry,
  positionPrevious,
  positionView,
  select,
  sin,
  smoothstep,
  step,
  storage,
  texture,
  uint,
  uniformArray,
  varyingProperty,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl';
import {
  Color,
  DoubleSide,
  type DataArrayTexture,
  type Node,
  type StorageBufferAttribute,
} from 'three/webgpu';
import { SLOTS, STRIDE_FLOATS } from '../../world/life/actors.ts';
import { PRINT_COUNT } from '../../world/life/people.ts';
import { BONE_COUNT, clip, SEAT } from '../../world/life/poses.ts';
import { windDirection, windStrength, windTime } from '../wind.ts';
import { RELIEF } from './cloth-texture.ts';
import { ClothMaterial, clothGlow } from './cloth.ts';
import { HAND_AXES } from './garments.ts';
import { REGION } from './region.ts';

type F = Node<'float'>;
type U = Node<'uint'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
type Rows = [V4, V4, V4];

const SKIN = [
  0xf3c8a6, 0xeab690, 0xdfa67c, 0xd09468, 0xc18355, 0xab6f45, 0x8f5a38, 0x74472c, 0x5b3724,
  0x47291b,
];
/** From black to blond and red, three kinds of grey, and two dyes. */
const HAIR = [
  0x17110f, 0x2c1c15, 0x4a2d1c, 0x744525, 0xa87539, 0xd2b384, 0x8f3a1c, 0x77736e, 0xaaa6a0,
  0xd6d3cc, 0x1f8a86, 0xb04a78,
];
/** Colours of clothes: main cloth, second cloth, trousers, trim. */
const PALETTES = [
  [0xe39a2d, 0x1f6f72, 0xeadfc6, 0xffd27a],
  [0xc8553b, 0xf0e2c4, 0x7c5a43, 0xffc58a],
  [0x2f8f86, 0xf2b65a, 0xe6dcc8, 0x9dffe2],
  [0xf1e8d6, 0xd9604a, 0x4c6a6b, 0xffb98a],
  [0x7d5a9c, 0xf0c25e, 0xe2d6c6, 0xe6b8ff],
  [0x4f8a4c, 0xf3e3bd, 0x8a6a4a, 0xd6ff9a],
  [0xe8a9a0, 0x7a3f56, 0xf1e6d4, 0xffc7d6],
  [0x2c5d8a, 0xf0d9a4, 0xc9b594, 0x9fdcff],
  [0xf2d06b, 0xe0703a, 0x51626e, 0xfff0a8],
  [0x9dbb7d, 0x35544a, 0xe9dec5, 0xd8ffb8],
  [0xf5efe2, 0x2f9c97, 0x8c7355, 0x9dffe9],
  [0xa8452f, 0xe9a94a, 0x3b4a4c, 0xffcf88],
  [0xd8c7ea, 0x5d5fa3, 0xf3ecdf, 0xd3ccff],
  [0x6fb7b0, 0xf4e7cf, 0xb06a43, 0xaefff2],
  [0xd97f91, 0xf4d9a8, 0x6d5570, 0xffc2c9],
  [0x3d4f5c, 0xe58b3b, 0xcdbfa5, 0xffc27a],
  [0xefe6d2, 0x5f7f4e, 0x3f566e, 0xe9ff9e],
  [0x8fb3c9, 0x44617c, 0x5b4a3c, 0xc4ecff],
  [0x6b7f4a, 0xd9b25f, 0x4b4636, 0xf0e08a],
  [0xf7f1e6, 0x8a5a3a, 0x35506b, 0xffd9a0],
  [0xb5653f, 0x2f4f4a, 0xdccbaa, 0xffbf80],
  [0x27766f, 0xe6d6b4, 0x3a3f4c, 0x8ff5d8],
  [0xe7c9a5, 0x9c4a3a, 0x67705a, 0xffcf9a],
  [0x5a6fa8, 0xf0e4cb, 0x2f3b52, 0xb9c8ff],
] as const;
const LEATHER = [0x6b4326, 0x3a2519, 0x9a6a3c, 0x24201f, 0x7a3a22, 0xb08a5c];

const colors = (values: readonly number[]) =>
  uniformArray(
    values.map((value) => new Color(value)),
    'color',
  );

export interface PersonBuffers {
  actors: StorageBufferAttribute;
  bones: StorageBufferAttribute;
  vertices: StorageBufferAttribute;
  prints: DataArrayTexture;
  reliefs: DataArrayTexture;
  /** Half of the bone buffer that belongs to this frame. */
  flip: U;
  time: F;
  dusk: F;
}

/** Slope of a relief, given in the directions of the cloth, applied to a normal in view space. */
const tilted = Fn(([normal, uv, slope]: [V3, V2, V2]) => {
  const q0 = dFdx(positionView);
  const q1 = dFdy(positionView);
  const st0 = dFdx(uv);
  const st1 = dFdy(uv);
  const q1perp = q1.cross(normal);
  const q0perp = normal.cross(q0);
  const t = q1perp.mul(st0.x).add(q0perp.mul(st1.x)).toVar();
  const b = q1perp.mul(st0.y).add(q0perp.mul(st1.y)).toVar();
  const size = max(t.dot(t), b.dot(b)).toVar();
  const scale = select(size.lessThan(1e-20), float(0), inverseSqrt(size));
  return normalize(normal.add(t.mul(slope.x).add(b.mul(slope.y)).mul(scale)));
});

/** Skin, hair, eyes and all kinds of cloth in one material. */
export function createPersonMaterial(from: PersonBuffers): ClothMaterial {
  const { flip, time, dusk } = from;
  const material = new ClothMaterial({ side: DoubleSide });
  const actors = storage(from.actors, 'vec4').toReadOnly();
  const bones = storage(from.bones, 'vec4').toReadOnly();
  const vertices = storage(from.vertices, 'vec4').toReadOnly();
  const skins = colors(SKIN);
  const hairs = colors(HAIR);
  const cloths = colors(PALETTES.flat());
  const leathers = colors(LEATHER);

  const vColor = varyingProperty('vec3', 'lifeColor');
  const vSecond = varyingProperty('vec3', 'lifeSecond');
  const vTrim = varyingProperty('vec3', 'lifeTrim');
  /** Region, shade, fold and a random number of the person. */
  const vKind = varyingProperty('vec4', 'lifeKind');
  /** Place on the cloth, distance to the hem, stubble or lashes. */
  const vCloth = varyingProperty('vec4', 'lifeCloth');
  /** Place in the bind pose, and the print. */
  const vBind = varyingProperty('vec4', 'lifeBind');
  /** Direction of the eyes, colour of the skin of the person as a grey, and the border. */
  const vLook = varyingProperty('vec4', 'lifeLook');
  const half = uint(SLOTS * BONE_COUNT * 3);

  material.positionNode = (
    Fn as unknown as (f: (builder: { needsPreviousData(): boolean }) => Node) => () => V3
  )((builder) => {
    // The lowest bits are the person, the rest is the first vertex of the tile.
    const piece = attribute<'uint'>('piece', 'uint').toVar() as unknown as U;
    const slot = piece.bitAnd(uint(1023)).toVar() as unknown as U;
    const vertex = piece.shiftRight(uint(10)).add(vertexIndex).mul(3).toVar();
    const a = vertices.element(vertex).toVar() as unknown as V4;
    const b = vertices.element(vertex.add(1)).toVar() as unknown as V4;
    const c = vertices.element(vertex.add(2)).toVar() as unknown as V4;

    const at = slot.mul(STRIDE_FLOATS / 4).toVar();
    const place = actors.element(at).toVar() as unknown as V4;
    const look = actors.element(at.add(4)).toVar() as unknown as V4;
    const own = actors.element(at.add(6)).toVar() as unknown as V4;

    const packed = a.w;
    const nu = floor(packed.div(4096)).div(4095).mul(2).sub(1).toVar();
    const nv = packed.mod(4096).div(4095).mul(2).sub(1).toVar();
    const ny = float(1).sub(nu.abs()).sub(nv.abs()).toVar();
    const fold = max(ny.negate(), 0).toVar();
    const normal = normalize(
      vec3(
        nu.add(select(nu.greaterThanEqual(0), fold.negate(), fold)),
        ny,
        nv.add(select(nv.greaterThanEqual(0), fold.negate(), fold)),
      ),
    ).toVar() as unknown as V3;
    const point = a.xyz.toVar() as unknown as V3;

    const region = floor(c.w.div(1024)).toVar() as unknown as F;
    const rest = c.w.sub(region.mul(1024)).toVar();
    const shade = floor(rest.div(32)).div(31).toVar() as unknown as F;
    const folds = rest.mod(32).div(31).toVar() as unknown as F;
    const is = (value: number) => region.equal(float(value));

    // Eyes close for a moment, everybody at another time.
    const wink = fract(time.mul(0.23).add(float(slot).mul(0.731)));
    const blink = smoothstep(0.962, 0.975, wink).mul(smoothstep(1, 0.985, wink));
    If(is(REGION.lid), () => {
      (point as unknown as { addAssign(v: Node): void }).addAssign(vec3(0, c.x, c.y).mul(blink));
    });
    If(is(REGION.finger), () => {
      // Every finger is an arc whose curvature grows when the hand closes.
      const side = select(point.x.greaterThan(0), float(1), float(-1));
      const out = vec3(...HAND_AXES.out).mul(vec3(side, 1, 1));
      const down = vec3(...HAND_AXES.down).mul(vec3(side, 1, 1));
      const grip = select(point.x.greaterThan(0), own.y, own.x);
      const bend = max(grip.mul(3.4).mul(c.z), 0.02).div(0.072).toVar();
      const angle = bend.mul(c.x).toVar();
      const s = sin(angle).toVar();
      const k = cos(angle).toVar();
      const along = s.div(bend).add(c.y.mul(s)).sub(c.x);
      const back = k
        .sub(1)
        .div(bend)
        .add(c.y.mul(k.sub(1)));
      (point as unknown as { addAssign(v: Node): void }).addAssign(
        down.mul(along).add(out.mul(back)),
      );
      const nd = normal.dot(down).toVar();
      const nb = normal.dot(out).toVar();
      (normal as unknown as { addAssign(v: Node): void }).addAssign(
        down.mul(nd.mul(k).add(nb.mul(s)).sub(nd)).add(out.mul(nb.mul(k).sub(nd.mul(s)).sub(nb))),
      );
    });

    const w = vec3(float(1).sub(b.y).sub(b.z), b.y, b.z).toVar();
    const joints = [
      b.x.mod(32),
      floor(b.x.div(32)).mod(32),
      floor(b.x.div(1024)),
    ] as unknown as F[];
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
      const [p, q, r] = joints.map(of) as [Rows, Rows, Rows];
      return [0, 1, 2].map((i) =>
        p[i]!.mul(w.x).add(q[i]!.mul(w.y)).add(r[i]!.mul(w.z)).toVar(),
      ) as unknown as Rows;
    };
    // Loose cloth trails in the wind.
    const loose = b.w;
    const phase = point.y.mul(7).add(point.x.mul(5)).add(place.x.add(place.z).mul(1.7));
    const flap = sin(windTime.mul(3.1).add(phase))
      .mul(0.6)
      .add(sin(windTime.mul(5.7).add(phase.mul(1.9))).mul(0.4));
    const push = loose.mul(loose).mul(windStrength);
    const drift = vec3(
      windDirection.x.mul(push).mul(flap.mul(0.035).add(0.045)),
      flap.mul(push).mul(0.012),
      windDirection.y.mul(push).mul(flap.mul(0.035).add(0.045)),
    ).toVar();
    const source = vec4(point, 1);
    // Skirts lie on the bench and fall down in front of the knees.
    const pose = actors.element(at.add(2)) as unknown as V4;
    const size = (actors.element(at.add(1)) as unknown as V4).x;
    const onSeat = pose.x.sub(clip('sit')).abs().lessThan(0.5).and(loose.greaterThan(0.001));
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
      lay(
        vec3(m[0].dot(source), m[1].dot(source), m[2].dot(source))
          .add(drift)
          .toVar() as unknown as V3,
      );
    const now = rows(flip.mul(half));
    if (builder.needsPreviousData()) {
      positionPrevious.assign(put(rows(uint(1).sub(flip).mul(half))));
    }
    const turned = (n: V3): V3 =>
      vec3(now[0].xyz.dot(n), now[1].xyz.dot(n), now[2].xyz.dot(n)) as unknown as V3;
    normalLocal.assign(normalize(turned(normal)));

    // Eyes follow somebody who is close, and wander around otherwise.
    const gaze = vec2(
      sin(floor(time.mul(0.7).add(float(slot))).mul(2.7)).mul(0.16),
      sin(floor(time.mul(0.53).add(float(slot).mul(3))).mul(1.9)).mul(0.07),
    ).toVar();
    If(is(REGION.eye), () => {
      const eye = put(now);
      const to = cameraPosition.sub(eye).toVar();
      const near = to.length().lessThan(7);
      const x = now[0].x.mul(to.x).add(now[1].x.mul(to.y)).add(now[2].x.mul(to.z));
      const y = now[0].y.mul(to.x).add(now[1].y.mul(to.y)).add(now[2].y.mul(to.z));
      const z = now[0].z.mul(to.x).add(now[1].z.mul(to.y)).add(now[2].z.mul(to.z)).toVar();
      const aim = vec2(x, y).div(max(z, 0.001));
      gaze.assign(
        select(
          near.and(z.greaterThan(0)).and(aim.x.abs().lessThan(1.1)),
          vec2(aim.x.clamp(-0.5, 0.5), aim.y.clamp(-0.3, 0.3)),
          gaze,
        ),
      );
    });

    const palette = int(look.z.add(0.5)).mul(4).toVar();
    const main = cloths.element(palette) as unknown as V3;
    const second = cloths.element(palette.add(1)) as unknown as V3;
    const legs = cloths.element(palette.add(2)) as unknown as V3;
    const trim = cloths.element(palette.add(3)) as unknown as V3;
    const skin = skins.element(int(look.x.add(0.5))).toVar() as unknown as V3;
    const hair = hairs.element(int(look.y.add(0.5))).toVar() as unknown as V3;
    const leather = leathers.element(int(own.z.mul(LEATHER.length - 0.01))) as unknown as V3;
    const chosen = (
      [
        [REGION.hair, hair],
        [REGION.beard, hair],
        [REGION.main, main],
        [REGION.panel, main],
        [REGION.knit, main],
        [REGION.placket, main],
        [REGION.second, second],
        [REGION.legs, legs],
        [REGION.pale, vec3(0.82, 0.77, 0.67)],
        [REGION.trim, trim],
        [REGION.leather, leather],
        [
          REGION.sole,
          mix(vec3(0.62, 0.55, 0.45), leather.mul(0.35), step(0.5, fract(own.z.mul(7)))),
        ],
        [REGION.straw, vec3(0.62, 0.43, 0.2)],
        [REGION.metal, vec3(0.78, 0.6, 0.33)],
        [REGION.rubber, vec3(0.03, 0.032, 0.036)],
        [REGION.solar, vec3(0.018, 0.045, 0.12)],
      ] as [number, V3][]
    ).reduce((other, [value, color]) => select(is(value), color, other) as unknown as V3, skin);
    vColor.assign(chosen);
    const onSkin = region.lessThan(REGION.beard + 0.5);
    vSecond.assign(
      select(
        onSkin,
        select(region.lessThan(REGION.lid + 0.5), hair, skin),
        select(is(REGION.second), main, second),
      ),
    );
    vTrim.assign(trim);
    vKind.assign(vec4(region, shade, folds, own.z));
    vCloth.assign(vec4(c.xyz, step(7.5, own.w)));
    vBind.assign(vec4(a.xyz, look.w));
    vLook.assign(vec4(gaze, look.x, own.w.mod(8)));
    return put(now);
  })();

  const region = floor(vKind.x.add(0.5)) as unknown as F;
  const near = (value: number) => region.equal(float(value));
  const shade = vKind.y;
  const random = vKind.w;
  const uv = vCloth.xy as unknown as V2;
  const edge = vCloth.z as unknown as F;
  const cloth = region
    .greaterThan(REGION.beard + 0.5)
    .and(region.lessThan(REGION.trim + 0.5))
    .or(near(REGION.placket));
  const bare = region
    .lessThan(REGION.eye - 0.5)
    .or(near(REGION.lid))
    .or(near(REGION.finger));
  const p = vBind.xyz as unknown as V3;
  /** Size of a pixel on the cloth in metres. */
  const pixel = max(fwidth(uv.x), fwidth(uv.y)).toVar();
  const layer = (map: DataArrayTexture, place: Node, index: Node | number): V4 =>
    (texture(map, place as never) as unknown as { depth(layer: Node): V4 }).depth(
      (typeof index === 'number' ? int(index) : index) as Node,
    );
  const line = (value: F, at: number, wide: number): F =>
    smoothstep(pixel.add(wide), float(wide), value.sub(at).abs()).mul(
      smoothstep(wide * 14, wide * 4, pixel),
    ) as unknown as F;
  /** Seams along all hems, dashed like thread. */
  const seam = line(edge, 0.0062, 0.0009)
    .mul(step(0.35, fract(uv.x.add(uv.y).mul(190))))
    .toVar();
  // A narrow woven border that lights up in the evening.
  const hem = near(REGION.main);
  const glowing = select(
    near(REGION.trim),
    float(0.55),
    select(hem, line(edge, 0.0525, 0.0022), float(0)),
  ).toVar();

  material.colorNode = Fn(() => {
    const color = (vColor as unknown as V3).toVar();
    const other = vSecond as unknown as V3;
    const mottled = sin(p.x.mul(61).add(sin(p.y.mul(47)).mul(2))).mul(
      sin(p.y.mul(53).add(p.z.mul(71))),
    );
    If(cloth, () => {
      const print = vBind.w;
      const tinted = hem.or(near(REGION.panel)).or(near(REGION.placket));
      If(tinted.and(print.greaterThan(0.5)), () => {
        const texel = layer(from.prints, uv.div(0.12), int(print.add(0.5))).toVar();
        const soft = max(fwidth(texel.r), 0.03).mul(0.8).toVar();
        const a = smoothstep(float(0.5).sub(soft), float(0.5).add(soft), texel.r);
        const b = smoothstep(float(0.5).sub(soft), float(0.5).add(soft), texel.g);
        const fades = smoothstep(0.012, 0.004, pixel);
        const checks = print.sub(8).abs().lessThan(0.5);
        color.assign(mix(color, other, a.mul(select(checks, float(0.42), float(0.82))).mul(fades)));
        color.assign(
          mix(
            color,
            select(checks, other, mix(vTrim, other, 0.25)),
            b.mul(select(checks, float(0.42), float(0.85))).mul(fades),
          ),
        );
      });
      If(hem.and(edge.lessThan(0.056)), () => {
        // Embroidery in a dark or light band above the hem.
        const texel = layer(
          from.prints,
          vec2(uv.x.div(0.06), edge.sub(0.009).div(0.041)),
          int(vLook.w.add(PRINT_COUNT + 0.5)),
        ).toVar();
        const inside = smoothstep(0.008, 0.0095, edge)
          .mul(smoothstep(0.0515, 0.05, edge))
          .mul(smoothstep(0.012, 0.004, pixel));
        const soft = max(fwidth(texel.r), 0.03).mul(0.8).toVar();
        const band = mix(color, other, 0.88).toVar();
        const light = color.dot(vec3(0.3, 0.6, 0.1));
        const thread = mix(vec3(0.86, 0.8, 0.66), vColor, step(0.35, light));
        band.assign(
          mix(band, thread, smoothstep(float(0.5).sub(soft), float(0.5).add(soft), texel.r)),
        );
        band.assign(
          mix(
            band,
            vTrim,
            smoothstep(float(0.5).sub(soft), float(0.5).add(soft), texel.g).mul(0.85),
          ),
        );
        color.assign(mix(color, band, inside));
      });
      If(near(REGION.knit), () => {
        // Bands of small figures across chest and sleeves.
        const row = p.y.sub(1.285).abs();
        const texel = layer(
          from.prints,
          vec2(uv.x.div(0.08), p.y.sub(1.24).div(0.09)),
          int(vLook.w.add(PRINT_COUNT + 0.5)),
        ).toVar();
        const worn = step(0.4, fract(random.mul(5.3)))
          .mul(smoothstep(0.046, 0.044, row))
          .mul(smoothstep(0.012, 0.004, pixel));
        color.assign(mix(color, other, step(0.5, texel.r).mul(worn).mul(0.85)));
        color.assign(mix(color, vTrim, step(0.5, texel.g).mul(worn).mul(0.6)));
      });
      If(near(REGION.legs), () => {
        // Denim for some, plain cloth for others.
        const denim = step(0.55, fract(random.mul(9.1)));
        const thread = sin(uv.x.mul(1500).add(uv.y.mul(500)))
          .mul(0.5)
          .add(0.5);
        const worn = mottled.mul(0.06).add(1).add(vKind.z.mul(0.1).mul(denim));
        color.mulAssign(
          worn.mul(
            mix(float(1), thread.mul(0.16).add(0.92), denim.mul(smoothstep(0.0016, 0.0006, pixel))),
          ),
        );
      });
      If(near(REGION.placket), () => {
        // Buttons with a rim, and a stitched buttonhole behind each one.
        const place = vec2(uv.x, fract(uv.y.sub(0.03).div(0.088)).sub(0.5).mul(0.088));
        const r = place.length();
        const button = smoothstep(float(0.0056).add(pixel), 0.0056, r);
        const holes = smoothstep(
          float(0.0008).add(pixel.mul(0.6)),
          0.0008,
          vec2(place.x.abs().sub(0.0014), place.y.abs().sub(0.0014)).length(),
        );
        const ringed = smoothstep(0.0012, 0.0002, r.sub(0.0044).abs()).mul(0.25);
        const under = smoothstep(0.0095, 0.0055, r).mul(0.4);
        color.mulAssign(float(1).sub(under));
        color.assign(
          mix(
            color,
            mix(vec3(0.75, 0.68, 0.54), vTrim, 0.25)
              .mul(float(1).sub(holes.mul(0.75)))
              .mul(float(1).sub(ringed)),
            button,
          ),
        );
      });
      // Deep colours would turn black in the shade.
      const light = color.dot(vec3(0.2126, 0.7152, 0.0722));
      color.mulAssign(smoothstep(0.16, 0.01, light).mul(1.3).add(1));
      color.addAssign(smoothstep(0.1, 0, light).mul(0.012));
      const thick = select(near(REGION.knit), float(0), smoothstep(0.0009, 0.0004, pixel));
      const weave = sin(uv.x.mul(3300)).mul(sin(uv.y.mul(3300)));
      const slub = sin(uv.y.mul(410).add(sin(uv.x.mul(37)).mul(3))).mul(
        sin(uv.x.mul(23).add(uv.y.mul(61))),
      );
      color.mulAssign(weave.mul(0.1).add(slub.mul(0.035)).mul(thick).add(1));
      color.mulAssign(float(1).sub(seam.mul(0.42)));
      color.mulAssign(float(1).sub(line(edge, 0.0026, 0.0007).mul(0.16)));
    });
    If(near(REGION.hair).or(near(REGION.beard)), () => {
      const fine = smoothstep(0.0024, 0.0006, pixel);
      const grain = sin(uv.x.mul(2650))
        .mul(0.13)
        .mul(fine)
        .add(sin(uv.x.mul(930).add(uv.y.mul(9))).mul(0.12))
        .add(sin(uv.x.mul(310).add(1.3)).mul(0.1));
      color.mulAssign(grain.add(1));
      const up = normalWorldGeometry.y;
      // Light catches the crown of the head in a soft ring.
      const ring = smoothstep(
        0.3,
        0,
        up
          .sub(0.52)
          .add(sin(uv.x.mul(310)).mul(0.07))
          .abs(),
      ).mul(select(near(REGION.hair), float(1), float(0.25)));
      color.mulAssign(ring.mul(0.6).add(1));
      color.addAssign(vec3(0.03, 0.026, 0.021).mul(ring).mul(grain.add(1)));
      // Single hairs start on the skin, so the edge is never a line.
      const start = sin(uv.x.mul(1900))
        .mul(0.5)
        .add(sin(uv.x.mul(730).add(2)).mul(0.5))
        .mul(0.5)
        .add(0.5);
      const cover = smoothstep(start.mul(0.0075), start.mul(0.0075).add(0.0045), edge);
      color.assign(mix(other.mul(0.9), color, cover));
    });
    If(near(REGION.straw), () => {
      const plaits = sin(uv.y.mul(560)).mul(sin(uv.x.mul(420).add(sin(uv.y.mul(560)).mul(0.6))));
      color.mulAssign(
        plaits
          .mul(0.24)
          .mul(smoothstep(0.006, 0.002, pixel))
          .add(mottled.mul(0.07))
          .add(0.97),
      );
    });
    If(near(REGION.leather), () => {
      color.mulAssign(mottled.mul(0.09).add(1));
      color.assign(
        mix(
          color,
          vec3(0.7, 0.55, 0.36),
          line(edge, 0.0045, 0.0007)
            .mul(step(0.4, fract(uv.x.add(uv.y).mul(170))))
            .mul(0.7),
        ),
      );
    });
    If(near(REGION.solar), () => {
      const cell = fract(vec2(p.x.mul(24), p.y.mul(24)))
        .sub(0.5)
        .abs();
      color.assign(mix(color, vec3(0.45, 0.5, 0.55), smoothstep(0.45, 0.48, max(cell.x, cell.y))));
    });
    If(bare, () => {
      color.mulAssign(mottled.mul(0.028).add(1));
      // Blood shines through where the skin is thin.
      const tone = vLook.z;
      const cheek = vec2(p.x.abs().sub(0.047), p.y.sub(1.598)).length();
      const flushed = smoothstep(0.03, 0.004, cheek)
        .mul(0.62)
        .add(smoothstep(0.02, 0.002, vec2(p.x, p.y.sub(1.597)).length()).mul(0.38))
        .add(smoothstep(0.071, 0.08, p.x.abs()).mul(0.7));
      const flush = select(
        near(REGION.face),
        flushed,
        select(near(REGION.finger), smoothstep(0.02, 0.07, uv.x).mul(0.55), float(0.12)),
      );
      color.assign(
        mix(
          color,
          color.mul(mix(vec3(1.13, 0.68, 0.61), vec3(1.12, 0.8, 0.74), smoothstep(3, 7, tone))),
          flush.mul(0.72),
        ),
      );
      If(near(REGION.finger).and(vKind.z.greaterThan(0.5)), () => {
        color.assign(
          mix(color, mix(color, vec3(0.95, 0.72, 0.64), 0.42), smoothstep(0.5, 0.9, vKind.z)),
        );
      });
      If(near(REGION.lid), () => {
        // A dark line of lashes where the lid ends.
        const dark = smoothstep(vKind.z.mul(0.0011).add(0.0014), 0.0004, edge);
        color.assign(mix(color, color.mul(vec3(0.94, 0.8, 0.76)), 0.28));
        color.assign(mix(color, vec3(0.018, 0.012, 0.01), dark.mul(0.92)));
      });
      If(near(REGION.face), () => {
        const old = vKind.z;
        const lips = uv.x;
        const pale = smoothstep(3, 8, tone);
        const red = mix(color.mul(vec3(0.95, 0.5, 0.47)), color.mul(vec3(0.82, 0.56, 0.54)), pale);
        color.assign(mix(color, mix(red, color, old.mul(0.4)), lips.mul(0.82)));
        // The line between the lips.
        color.mulAssign(float(1).sub(smoothstep(0.17, 0.03, uv.y).mul(0.72)));
        // Stubble, for those who shave and for those who don't.
        const shaven = edge.mul(step(0.5, vCloth.w));
        color.assign(mix(color, color.mul(0.6).add(other.mul(0.16)), shaven));
        // Some people have freckles.
        const grid = vec2(p.x, p.y).mul(240);
        const chance = fract(
          sin(floor(grid).dot(vec2(12.9898, 78.233)).add(random)).mul(43758.5453),
        ).toVar();
        // Every spot has its own place and size.
        const spot = fract(grid).sub(
          vec2(fract(chance.mul(37)), fract(chance.mul(91)))
            .mul(0.5)
            .add(0.25),
        );
        const freckle = smoothstep(fract(chance.mul(17)).mul(0.14).add(0.13), 0.05, spot.length())
          .mul(step(0.45, chance))
          .mul(smoothstep(0.036, 0.012, vec2(p.x.abs().sub(0.024), p.y.sub(1.6).mul(1.3)).length()))
          .mul(step(0.62, fract(random.mul(17.7))))
          .mul(smoothstep(5, 3, tone));
        color.mulAssign(
          vec3(freckle.mul(-0.2).add(1), freckle.mul(-0.36).add(1), freckle.mul(-0.44).add(1)),
        );
      });
    });
    If(near(REGION.eye), () => {
      const q = vec3(uv, max(float(1).sub(uv.dot(uv)), 0).sqrt()).toVar();
      const iris = normalize(
        vec3(vLook.x.add(select(p.x.greaterThan(0), float(-0.03), float(0.03))), vLook.y, 1),
      );
      const away = q.sub(iris.mul(q.dot(iris))).toVar();
      const r = away.length().toVar();
      const soft = max(fwidth(r), 0.012);
      const white = mix(
        vec3(0.5, 0.46, 0.43),
        vec3(0.4, 0.22, 0.19),
        smoothstep(0.62, 1, uv.x.abs()).mul(0.6),
      );
      color.assign(white);
      const pick = fract(random.mul(31.3));
      const tint = select(
        pick.lessThan(mix(float(0.42), float(0.97), smoothstep(2, 5, vLook.z))),
        mix(vec3(0.17, 0.075, 0.03), vec3(0.075, 0.032, 0.016), smoothstep(2, 6, vLook.z)),
        select(pick.lessThan(0.7), vec3(0.13, 0.19, 0.075), vec3(0.11, 0.2, 0.3)),
      );
      // Fine rays, dark at the rim, brighter where the light leaves the eye again.
      const angle = away.x.div(max(r, 0.001));
      const rays = sin(angle.mul(38))
        .mul(sin(angle.mul(23).add(1)))
        .mul(0.2)
        .add(1);
      const depth = smoothstep(0.5, 0.32, r)
        .mul(smoothstep(0.35, -0.4, away.y).mul(1.25).add(0.5))
        .add(0.14);
      const size = 0.49;
      color.assign(
        mix(
          color,
          tint.mul(depth).mul(rays).mul(1.25),
          smoothstep(float(size).add(soft), float(size).sub(soft), r),
        ),
      );
      color.assign(
        mix(color, vec3(0.006), smoothstep(float(0.21).add(soft), float(0.21).sub(soft), r)),
      );
    });
    color.mulAssign(mix(float(0.3), float(1), shade));
    const thin = cloth.and(near(REGION.legs).not()).and(near(REGION.knit).not());
    (clothGlow as unknown as { assign(v: Node): void }).assign(
      select(
        thin,
        color.mul(0.8),
        select(
          near(REGION.straw),
          color.mul(0.5),
          select(
            bare,
            color.mul(vec3(0.3, 0.09, 0.05)),
            select(near(REGION.hair), color.mul(0.25), vec3(0)),
          ),
        ),
      ),
    );
    return mix(color, vTrim as unknown as V3, glowing.mul(0.8));
  })();

  // The glint in the eye is always there, even in the shade.
  const glint = Fn(() => {
    const q = vec2(uv.x.sub(vLook.x.mul(0.75)).sub(0.13), uv.y.sub(vLook.y.mul(0.75)).sub(0.17));
    const soft = max(fwidth(uv.x), 0.02);
    const large = smoothstep(float(0.1).add(soft), float(0.1).sub(soft), q.length());
    const small = smoothstep(
      float(0.05).add(soft),
      float(0.05).sub(soft),
      q.add(vec2(0.3, 0.34)).length(),
    );
    return select(
      near(REGION.eye),
      large
        .mul(0.65)
        .add(small.mul(0.12))
        .mul(smoothstep(0.34, 0.05, soft)),
      float(0),
    );
  })();
  material.emissiveNode = (vTrim as unknown as V3)
    .mul(glowing)
    .mul(dusk.mul(1.2))
    .add(vec3(1, 0.97, 0.9).mul(glint)) as never;

  material.normalNode = Fn(() => {
    const normal = normalView.toVar() as unknown as V3;
    const slope = vec2(0).toVar();
    If(cloth, () => {
      const wrinkles = layer(from.reliefs, uv.div(vec2(0.48, 0.42)), RELIEF.wrinkles)
        .xy.sub(0.502)
        .mul(2);
      slope.addAssign(wrinkles.mul(vKind.z).mul(0.7));
      If(near(REGION.knit), () => {
        const ribs = smoothstep(0.052, 0.05, edge);
        const stitches = layer(from.reliefs, uv.div(vec2(0.056, 0.056)), RELIEF.knit)
          .xy.sub(0.502)
          .mul(2);
        const fades = smoothstep(0.004, 0.0015, pixel);
        slope.assign(
          mix(
            slope.add(stitches.mul(0.55).mul(fades)),
            vec2(cos(uv.x.mul(780)).mul(0.7).mul(fades), 0),
            ribs,
          ),
        );
      });
      // Seams pull the cloth together.
      slope.y.addAssign(
        smoothstep(0.0036, 0, edge.sub(0.0075).abs())
          .mul(sin(edge.sub(0.0075).mul(700)))
          .mul(0.4)
          .mul(smoothstep(0.004, 0.0015, pixel)),
      );
      If(near(REGION.placket), () => {
        const place = vec2(uv.x, fract(uv.y.sub(0.03).div(0.088)).sub(0.5).mul(0.088));
        const r = place.length().toVar();
        const rim = smoothstep(0.0024, 0, r.sub(0.0052).abs());
        slope.addAssign(place.div(max(r, 0.0001)).mul(rim).mul(vec2(0.7, -0.7)));
      });
    });
    If(near(REGION.hair).or(near(REGION.beard)), () => {
      const fine = smoothstep(0.003, 0.0008, pixel);
      slope.x.addAssign(
        cos(uv.x.mul(310).add(sin(uv.y.mul(26)).mul(0.9)))
          .mul(0.14)
          .add(cos(uv.x.mul(930).add(sin(uv.y.mul(41).add(uv.x.mul(60))).mul(1.4))).mul(0.15))
          .add(
            cos(uv.x.mul(2650).add(uv.y.mul(30)))
              .mul(0.17)
              .mul(fine),
          ),
      );
    });
    If(near(REGION.leather), () => {
      slope.addAssign(
        vec2(
          sin(uv.x.mul(700).add(sin(uv.y.mul(630)).mul(2))),
          sin(uv.y.mul(690).add(sin(uv.x.mul(610)).mul(2))),
        )
          .mul(0.05)
          .mul(smoothstep(0.003, 0.001, pixel)),
      );
    });
    If(near(REGION.straw), () => {
      slope.addAssign(
        vec2(cos(uv.x.mul(420)), cos(uv.y.mul(560)))
          .mul(0.3)
          .mul(smoothstep(0.005, 0.002, pixel)),
      );
    });
    const bumped = tilted(normal, uv, slope as unknown as V2).toVar();
    If(near(REGION.face), () => {
      // Lines on the forehead and beside the eyes.
      const old = vKind.z;
      const x = p.x.abs();
      const wave = p.y
        .add(cos(p.x.mul(70)).mul(0.0012))
        .sub(1.668)
        .toVar();
      const forehead = cos(wave.mul(680))
        .mul(smoothstep(0, 0.006, wave))
        .mul(smoothstep(0.034, 0.024, wave))
        .mul(smoothstep(0.046, 0.026, x));
      const out = vec2(x.sub(0.045), p.y.sub(1.6225)).toVar();
      const feet = cos(out.y.div(max(out.x, 0.004)).mul(7))
        .mul(smoothstep(0.001, 0.007, out.x))
        .mul(smoothstep(0.022, 0.012, out.x))
        .mul(smoothstep(0.018, 0.01, out.y.abs()));
      const down = vec3(0, forehead.add(feet.mul(0.8)).mul(old).mul(0.3), 0);
      bumped.assign(normalize(bumped.add(down)));
    });
    return bumped;
  })() as never;

  const rough: [number, number][] = [
    [REGION.skin, 0.55],
    [REGION.finger, 0.52],
    [REGION.lid, 0.45],
    [REGION.eye, 0.34],
    [REGION.hair, 0.5],
    [REGION.beard, 0.6],
    [REGION.trim, 0.4],
    [REGION.leather, 0.46],
    [REGION.metal, 0.28],
    [REGION.rubber, 0.42],
    [REGION.solar, 0.12],
    [REGION.straw, 0.75],
  ];
  const lipsAndSkin = mix(float(0.54), float(0.34), uv.x.clamp(0, 1));
  material.roughnessNode = rough.reduce(
    (rest, [value, amount]) => select(near(value), float(amount), rest) as unknown as F,
    select(near(REGION.face), lipsAndSkin, float(0.86)) as unknown as F,
  ) as never;
  material.metalnessNode = select(near(REGION.metal), float(0.85), float(0)) as never;
  return material;
}
