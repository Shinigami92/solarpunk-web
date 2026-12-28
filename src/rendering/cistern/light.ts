import {
  cameraPosition,
  exp,
  float,
  Fn,
  max,
  mix,
  normalWorldGeometry,
  positionWorld,
  pow,
  select,
  smoothstep,
  texture,
  texture3D,
  uniform,
  uniformArray,
  vec2,
  vec3,
} from 'three/tsl';
import {
  Color,
  Data3DTexture,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
  Vector3,
  type Node,
} from 'three/webgpu';
import type { HallData } from '../../world/cistern/data.ts';
import { SHAFT } from '../../world/cistern/hall.ts';
import { CROWN, HALF, LIFT, WELLS } from '../../world/cistern/layout.ts';
import { LIGHTS, SIGHT_SIZE, VOLUME, VOLUME_HIGH, VOLUME_LOW } from '../../world/cistern/light.ts';
import { noise4 } from '../noise-map.ts';

type Vec3Node = Node<'vec3'>;
type FloatNode = Node<'float'>;

/** What a surface tells about itself before light falls on it. */
export interface Skin {
  albedo: Vec3Node;
  normal: Vec3Node;
  roughness: FloatNode;
  metalness?: FloatNode;
  occlusion?: FloatNode;
  /** Share of the light that shines through from behind, for leaves and petals. */
  through?: FloatNode;
  /** Number of a large light that is inside of this thing and must not light it from there. */
  own?: number;
}

function halfFloats(values: Float32Array): Uint16Array<ArrayBuffer> {
  const result = new Uint16Array(values.length);
  for (let i = 0; i < values.length; i++) result[i] = DataUtils.toHalfFloat(values[i]!);
  return result;
}

const read = (map: Data3DTexture, at: Vec3Node): Vec3Node =>
  (texture3D(map, at) as unknown as { level(level: FloatNode): Node<'vec4'> }).level(float(0)).rgb;

/**
 * The light of the hall. There is no lamp from Three in it: seven large lights know from a map which
 * places see them, so their soft shadows cost one look into a texture, and hundreds of small ones
 * are baked into a volume. So the whole hall can be full of light at a constant price.
 */
export class HallLight {
  /** Colour times strength of the bud, the six stones and the lift. */
  readonly colors = LIGHTS.map(() => new Color(0, 0, 0));
  readonly origin = uniform(new Vector3());
  /** Metres that the wave of light has run from the middle. */
  readonly front = uniform(-10);
  /** Strength of the daylight in the wells. */
  readonly day = uniform(1);
  readonly dayColor = uniform(new Color(0.75, 0.93, 1));
  readonly time = uniform(0);
  /** Height of the lantern in the lift. */
  readonly lantern = uniform(2.7);
  private readonly lights = uniformArray<'color'>(this.colors, 'color');
  private readonly sights: DataTexture[] = [];
  private readonly asleep: Data3DTexture;
  private readonly awake: Data3DTexture;

  constructor({ sight, asleep, awake }: HallData) {
    const n = SIGHT_SIZE;
    for (const half of [0, 1]) {
      const pixels = new Uint8Array(n * n * 4);
      for (let i = 0; i < n * n; i++)
        for (let c = 0; c < 4; c++) pixels[i * 4 + c] = sight[i * 8 + half * 4 + c]!;
      const map = new DataTexture(pixels, n, n, RGBAFormat);
      map.magFilter = map.minFilter = LinearFilter;
      map.needsUpdate = true;
      this.sights.push(map);
    }
    const volume = (values: Float32Array): Data3DTexture => {
      const map = new Data3DTexture(halfFloats(values), VOLUME.nx, VOLUME.ny, VOLUME.nz);
      map.format = RGBAFormat;
      map.type = HalfFloatType;
      map.magFilter = map.minFilter = LinearFilter;
      map.needsUpdate = true;
      return map;
    };
    this.asleep = volume(asleep);
    this.awake = volume(awake);
  }

  /** Place in the frame of the hall. */
  get place(): Vec3Node {
    return positionWorld.sub(this.origin);
  }

  /** How awake a place is, from 0 to 1, with a bright edge while the wave runs over it. */
  wave(place: Vec3Node): FloatNode {
    return smoothstep(0, 7, this.front.sub(place.xz.length()));
  }

  edge(place: Vec3Node): FloatNode {
    const d = this.front.sub(place.xz.length()).sub(2.5).div(2.2);
    return exp(d.mul(d).negate());
  }

  /** Light from everything small, at a place in the air. */
  soft(place: Vec3Node): Vec3Node {
    const low = vec3(...VOLUME_LOW);
    const at = place.sub(low).div(vec3(...VOLUME_HIGH).sub(low));
    const asleep = read(this.asleep, at);
    const awake = read(this.awake, at);
    return asleep.add(awake.mul(this.wave(place)).mul(0.5));
  }

  /** How much of each large light reaches a place. */
  sight(place: Vec3Node): FloatNode[] {
    const at = place.xz.div(HALF * 2).add(0.5);
    const maps = this.sights.map((map) =>
      (texture(map, at).level(float(0)) as unknown as Node<'vec4'>).toVar(),
    );
    const result: FloatNode[] = maps.flatMap((map) => [map.x, map.y, map.z, map.w]);
    // While the lift is in its shaft, its light reaches the hall only through the opening.
    const above = this.lantern.sub(CROWN).max(0.05);
    const cone = this.lantern.sub(place.y).div(above).mul(SHAFT);
    const out = place.xz.sub(vec2(LIFT.x, LIFT.z)).length();
    const through = smoothstep(cone.mul(1.06), cone.mul(0.92), out).mul(result[7]!);
    const free = select(place.y.greaterThan(CROWN - 0.2), float(1), through);
    result[7] = select(this.lantern.lessThan(CROWN), result[7]!, free) as unknown as FloatNode;
    return result;
  }

  color(index: number): Vec3Node {
    return this.lights.element(index) as unknown as Vec3Node;
  }

  lampAt(index: number): Vec3Node {
    const { x, y, z } = LIGHTS[index]!;
    return index === 7 ? vec3(x, this.lantern, z) : vec3(x, y, z);
  }

  /** Daylight that falls through the round openings, from 0 to 1. */
  beams(place: Vec3Node, soft = 0.3): FloatNode {
    let sum: FloatNode = float(0);
    for (const { x, z, r, top } of WELLS) {
      const down = float(top).sub(place.y).toVar();
      // The sun stands a little aslant, and the light opens on its way.
      const d = place.xz.sub(vec2(x, z)).sub(vec2(0.045, -0.07).mul(down)).length();
      const wide = down.mul(0.018).add(r * 0.92);
      sum = sum.add(smoothstep(wide.add(soft), wide.sub(soft), d).mul(smoothstep(-1.5, 0.4, down)));
    }
    return sum;
  }

  /** Bright lines that the moving water throws on everything near it. */
  caustic(place: Vec3Node, normal: Vec3Node): FloatNode {
    const flat = place.xz.add(normal.xz.mul(place.y.mul(0.3))).toVar();
    const t = this.time.mul(0.22);
    const a = noise4(flat.mul(0.85).add(vec2(t, t.mul(0.6)))).x;
    const b = noise4(
      flat
        .mul(1.05)
        .sub(vec2(t.mul(0.7), t.mul(-0.8)))
        .add(17.3),
    ).y;
    const line = a.add(b).abs().mul(3.4).oneMinus().max(0);
    return pow(line, 3.2);
  }

  /** Colour of a surface in the light of the hall. */
  shade(skin: Skin, place: Vec3Node): Vec3Node {
    const normal = skin.normal.toVar();
    const albedo = skin.albedo.toVar();
    const roughness = skin.roughness.clamp(0.06, 1).toVar();
    const metalness = (skin.metalness ?? float(0)).toVar();
    const occlusion = (skin.occlusion ?? float(1)).toVar();
    const view = cameraPosition.sub(positionWorld).normalize().toVar();
    const facing = normal.dot(view).clamp(0.02, 1).toVar();
    const mirror = mix(vec3(0.04), albedo, metalness).toVar();
    const alpha = roughness.mul(roughness).toVar();
    const alpha2 = alpha.mul(alpha).toVar();
    const k = roughness.add(1).pow2().div(8).toVar();
    const diffuse = vec3(0).toVar();
    const shine = vec3(0).toVar();
    // The map holds no places inside of columns, so it is asked a little in front of the surface.
    const sight = this.sight(place.add(normal.mul(0.09)));

    LIGHTS.forEach((_, i) => {
      if (i === skin.own) return;
      const way = this.lampAt(i).sub(place).toVar();
      const d2 = way.dot(way).toVar();
      const light = way.div(d2.sqrt()).toVar();
      const strength = sight[i]!.div(d2.add(i === 0 ? 3 : 1)).toVar();
      const slope = normal.dot(light).toVar();
      const lit = slope.max(0).toVar();
      const shone = skin.through ? lit.add(slope.negate().max(0).mul(skin.through)) : lit;
      const color = this.color(i).mul(strength).toVar();
      diffuse.addAssign(color.mul(shone));
      const half = light.add(view).normalize().toVar();
      const nh = normal.dot(half).max(0).toVar();
      const spread = nh.mul(nh).mul(alpha2.sub(1)).add(1);
      const peak = alpha2.div(spread.mul(spread).mul(Math.PI));
      const block = lit.div(lit.mul(k.oneMinus()).add(k)).div(facing.mul(k.oneMinus()).add(k));
      const fresnel = pow(view.dot(half).max(0).oneMinus(), 5);
      const reflect = mirror.add(mirror.oneMinus().mul(fresnel));
      shine.addAssign(
        color
          .mul(reflect)
          .mul(peak.mul(block).mul(0.25 * Math.PI))
          .min(24),
      );
    });

    // Small lights: more of them reach a surface that looks towards them.
    const around = this.soft(place.add(normal.mul(0.85))).toVar();
    const ripple = this.caustic(place, normalWorldGeometry)
      .mul(smoothstep(7, 0.2, place.y))
      .mul(normal.y.mul(0.5).oneMinus().clamp(0, 1))
      .toVar();
    diffuse.addAssign(around.mul(ripple.mul(1.9).add(0.72)));
    const beam = this.beams(place.add(normal.mul(0.05)))
      .mul(normal.y.mul(0.9).add(0.12).max(0))
      .mul(this.day)
      .toVar();
    diffuse.addAssign(this.dayColor.mul(beam).mul(3.6));

    const bounce = view.negate().reflect(normal).toVar();
    const far = this.soft(place.add(bounce.mul(mix(float(4.5), 1.2, roughness)))).toVar();
    const rim = mirror.add(
      max(vec3(roughness.oneMinus()), mirror).sub(mirror).mul(pow(facing.oneMinus(), 5)),
    );
    shine.addAssign(far.mul(rim).mul(1.15));

    const body = albedo.mul(metalness.oneMinus());
    return body
      .mul(diffuse)
      .mul(occlusion)
      .add(shine.mul(occlusion.mul(0.7).add(0.3)));
  }

  /** Colours fade a little into the haze. The light in the haze itself comes later. */
  haze(color: Vec3Node): Vec3Node {
    const distance = cameraPosition.sub(positionWorld).length();
    return color.mul(exp(distance.mul(-0.011)));
  }

  dispose(): void {
    for (const map of [...this.sights, this.asleep, this.awake]) map.dispose();
  }
}

/** Normal of a map with bumps, turned into the world without stored tangents. */
export const bend = (
  bump: Vec3Node,
  uv: Node<'vec2'>,
  normal: Vec3Node,
  strength: FloatNode | number,
) =>
  Fn(() => {
    const px = positionWorld.dFdx().toVar();
    const py = positionWorld.dFdy().toVar();
    const ux = uv.dFdx().toVar();
    const uy = uv.dFdy().toVar();
    const n = normal.toVar();
    const across = py.cross(n).toVar();
    const along = n.cross(px).toVar();
    const t = across.mul(ux.x).add(along.mul(uy.x)).toVar();
    const b = across.mul(ux.y).add(along.mul(uy.y)).toVar();
    const size = max(t.dot(t), b.dot(b)).max(1e-20).inverseSqrt();
    const xy = bump.xy.mul(strength);
    return t
      .mul(xy.x.mul(size))
      .add(b.mul(xy.y.mul(size)))
      .add(n.mul(bump.z))
      .normalize();
  })();
