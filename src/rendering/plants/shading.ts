import {
  abs,
  cameraViewMatrix,
  cross,
  dFdx,
  dFdy,
  diffuseColor,
  dot,
  float,
  Fn,
  clamp,
  fract,
  fwidth,
  log2,
  luminance,
  max,
  mix,
  normalize,
  normalView,
  positionView,
  positionViewDirection,
  positionWorld,
  property,
  sin,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import {
  MeshStandardNodeMaterial,
  PhysicalLightingModel,
  Vector3,
  type Node,
  type NodeFrame,
} from 'three/webgpu';
import { ROW, speciesRow, type SpeciesTable } from './species.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** Colour of the light that passes through the leaf at the shaded point. */
export const lightThrough = property('vec3', 'plantLightThrough');
/** 1 on green leaves, 0 on petals and bark. */
const leafiness = property('float', 'plantLeafiness');
/** Share of the sun light that is not lost to shadows between the leaves. */
const sunlit = property('float', 'plantSunlit');

/** Every LeafMaterial has to call this in its colour node. */
export function setLeafLight(through: V3, leaf: F, sunShare = 1): void {
  (lightThrough as unknown as { assign(value: Node): void }).assign(through);
  (leafiness as unknown as { assign(value: Node): void }).assign(leaf);
  (sunlit as unknown as { assign(value: Node): void }).assign(float(sunShare));
}

interface DirectLight {
  lightDirection: V3;
  lightColor: V3;
  reflectedLight: { directDiffuse: V3 };
}

/** Sky light turns green on its way through the leaves, so the shade of a crown is never grey. */
const SHADE_TINT = [1.42, 1.3, 0.66] as const;
/** Petals throw warm light on each other. Under a blue sky they would turn grey in the shade. */
const PETAL_TINT = [1.95, 1.58, 1.4] as const;
/** Sun light loses blue between the leaves. Without this, crowns fade to white in a low sun. */
const SUN_TINT = [0.66, 0.82, 0.42] as const;

/**
 * Light on leaves: diffuse, plus the glow of leaves with the sun behind them. There is no highlight.
 * On a crown or a lawn it looks like plastic, and without it thousands of leaves cost far less.
 */
class LeafLighting extends PhysicalLightingModel {
  override direct(light: never): void {
    const { lightDirection, lightColor, reflectedLight } = light as unknown as DirectLight;
    const facing = normalView.dot(lightDirection).toVar();
    const behind = facing.negate().add(0.45).div(1.45).clamp();
    const towards = positionViewDirection.dot(lightDirection.negate()).clamp();
    const halo = towards.pow(3).mul(0.85).add(0.3);
    const tint = mix(vec3(1), vec3(...SUN_TINT), leafiness);
    const front = diffuseColor.rgb.mul(tint).mul(facing.clamp().mul(sunlit.mul(0.96 / Math.PI)));
    const sum = reflectedLight.directDiffuse as unknown as { addAssign(value: Node): void };
    sum.addAssign(lightColor.mul(front.add(lightThrough.mul(behind.mul(halo)))));
  }

  override indirect(builder: never): void {
    this.indirectDiffuse(builder);
    this.ambientOcclusion(builder);
    const { reflectedLight } = (
      builder as unknown as { context: { reflectedLight: { indirectDiffuse: V3 } } }
    ).context;
    const { indirectDiffuse } = reflectedLight;
    const tint = mix(vec3(...PETAL_TINT), vec3(...SHADE_TINT), leafiness);
    (indirectDiffuse as unknown as { assign(value: Node): void }).assign(indirectDiffuse.mul(tint));
  }
}

export class LeafMaterial extends MeshStandardNodeMaterial {
  override setupLightingModel(): PhysicalLightingModel {
    return new LeafLighting();
  }
}

/** Direction to the sun, the light of the scene that casts shadows. Its position tells it. */
const toSun = uniform(new Vector3(0, 1, 0)).onRenderUpdate(({ scene }: NodeFrame, self) => {
  const sun = scene?.children.find((child) => child.castShadow && 'isLight' in child);
  if (sun) self.value.copy(sun.position).normalize();
});

/**
 * Leaves look for shadows a little closer to the sun. Otherwise the thin layers of a crown shade
 * themselves by half, and the soft edge of the shadow becomes a pattern of dots all over them. The
 * outer leaves also catch more light this way. Shadows don't move, because the way leads along the
 * light.
 */
export const leafShadowPosition = positionWorld.add(toSun.mul(0.35));

/**
 * Growth of one plant from the value of `awake`. 0 is dry, 0.5 is green but asleep, and from there
 * to 1 it comes into full flower. Each plant starts a little later or earlier than its neighbours.
 */
export const growthOf = Fn(([awake, seed]: [F, F]) => {
  const life = smoothstep(0.04, 0.42, awake);
  const bloom = awake.sub(0.5).mul(2.8).sub(seed.mul(0.4)).clamp();
  return life.mul(0.5).add(bloom.mul(0.5));
});

/** How far the flowers are open. */
export const openness = (grown: F): F => smoothstep(0.54, 0.92, grown);

/** Colours of one plant, mixed per vertex. */
export interface PlantColors {
  dark: V3;
  light: V3;
  flower: V3;
  flowerLight: V3;
  barkDark: V3;
  barkLight: V3;
}

/** Accent colours of meadows that are not of a single kind: white, coral, violet, yellow. */
const accent = Fn(([pick]: [F]) => {
  const warm = mix(vec3(0.95, 0.9, 0.8), vec3(0.86, 0.19, 0.11), smoothstep(0.32, 0.34, pick));
  const cool = mix(warm, vec3(0.33, 0.2, 0.68), smoothstep(0.58, 0.6, pick));
  return mix(cool, vec3(0.9, 0.5, 0.012), smoothstep(0.8, 0.82, pick));
});

/** A place on a plant that shares its colours with its neighbours. */
export interface Climbing {
  /** 1 for climbers, 0 for all other plants. */
  share: F;
  at: V3;
  /** Random value of the twig. */
  own: F;
}

/** Soft waves over walls and garlands for the colours of climbers: tint, brightness, autumn. */
const climbingWaves = Fn(([at, own]: [V3, F]) => {
  const { x, y, z } = at;
  const a = sin(x.mul(0.47).add(sin(z.mul(0.31).add(y.mul(0.2))).mul(1.6)));
  const b = sin(z.mul(0.53).add(sin(x.mul(0.29).sub(y.mul(0.24))).mul(1.6)));
  const c = sin(x.mul(0.33).add(y.mul(0.55)).sub(z.mul(0.27)));
  const scatter = own.sub(0.5);
  return vec3(
    a.mul(0.3).add(c.mul(0.2)).add(0.5).add(scatter.mul(0.3)),
    b.mul(0.3).add(c.mul(-0.2)).add(0.5).add(scatter.mul(0.4)),
    // Autumn comes in from one side: single strands first, then all of them.
    smoothstep(0.52, 1.02, a.mul(b).add(c.mul(0.12)).add(scatter.mul(0.3))),
  ).clamp();
});

/** Chooses the colours of a plant from its species, its seed and how awake it is. */
export function plantColors(
  table: SpeciesTable,
  species: Node<'uint'>,
  seed: F,
  grown: F,
  place: Node<'vec2'>,
  climbing?: Climbing,
): PlantColors {
  const row = (index: number): Node<'vec4'> => speciesRow(table, species, index);
  const plain = vec3(fract(seed.mul(17.31)), fract(seed.mul(57.77)), 0).toVar();
  plain.z.assign(smoothstep(0.955, 0.965, plain.y));
  const traits = climbing
    ? mix(plain, climbingWaves(climbing.at, climbing.own), climbing.share)
    : plain;
  const other = traits.x;
  const third = traits.y;
  // Neighbours share a tint, so that groves differ from each other.
  const region = sin(place.x.mul(0.021).add(sin(place.y.mul(0.017)).mul(2)))
    .mul(sin(place.y.mul(0.026).add(1.3)))
    .mul(0.5)
    .add(0.5);
  const green = mix(
    vec3(0.56, 0.88, 1.08),
    vec3(1.62, 1.16, 0.5),
    region.mul(0.36).add(other.mul(0.64)),
  );
  // A few stand out with copper leaves.
  const tint = mix(green, vec3(3.1, 0.72, 0.9), traits.z.mul(row(ROW.flowerB).w));
  const bright = third.mul(0.42).add(0.82);
  const alive = smoothstep(0.08, 0.42, grown);
  const lush = smoothstep(0.5, 0.95, grown);
  // Asleep the greens are muted. They get deeper and warmer with the flowers.
  const mute = (color: V3): V3 =>
    mix(
      mix(vec3(luminance(color)).mul(vec3(0.88, 1.06, 0.68)), color, 0.76).mul(0.86),
      color.mul(vec3(1.04, 1.1, 0.9)),
      lush,
    );
  const faded = row(ROW.dry).rgb;
  const dry = mix(faded, vec3(luminance(faded)).mul(vec3(1.1, 1, 0.84)), 0.42)
    .mul(bright)
    .mul(0.82);
  const dark = mute(row(ROW.leafDark).rgb.mul(tint).mul(bright));
  const light = mute(row(ROW.leafLight).rgb.mul(tint).mul(bright));
  const a = row(ROW.flowerA);
  const b = row(ROW.flowerB).rgb;
  const own = mix(a.rgb, b, smoothstep(0.35, 0.65, other).mul(0.45));
  const mixed = other.lessThan(a.w).select(accent(third), own);
  const pale = mix(b, a.rgb, 0.12);
  const flowerLight = other.lessThan(a.w).select(accent(third).mul(1.12), pale);

  return {
    dark: mix(dry.mul(0.45), dark, alive),
    light: mix(dry, light, alive),
    flower: mixed,
    flowerLight,
    barkDark: row(ROW.barkDark).rgb.mul(bright),
    barkLight: row(ROW.barkLight).rgb.mul(bright),
  };
}

/** Yellow or dark heart of a flower. `dark` is 0 or 1. */
export const heartColor = (dark: F, depth: F): V3 =>
  mix(
    mix(vec3(0.5, 0.17, 0.004), vec3(1, 0.62, 0.035), depth),
    mix(vec3(0.012, 0.014, 0.01), vec3(0.16, 0.2, 0.06), depth),
    dark,
  );

/** Turns a texel of the leaf textures into a colour. See the comment in painter.ts. */
export const surfaceColor = Fn(
  ([shade, tone, petal, dark, light, flower, flowerLight, barkDark, barkLight]: [
    F,
    F,
    F,
    V3,
    V3,
    V3,
    V3,
    V3,
    V3,
  ]) => {
    const depth = shade.sub(0.2).div(0.72).clamp();
    const vary = mix(vec3(0.82, 0.93, 0.84), vec3(1.22, 1.09, 0.95), tone);
    const leaf = mix(dark, light, depth).mul(vary);
    const bloom = mix(flower.mul(0.46), flowerLight, depth.mul(0.85).add(tone.mul(0.15)));
    const grain = shade.sub(0.02).div(0.12).clamp();
    const bark = mix(barkDark, barkLight, tone).mul(grain.mul(0.75).add(0.4));
    const green = mix(leaf, bloom, smoothstep(0.35, 0.65, petal));
    return mix(bark, green, smoothstep(0.15, 0.185, shade));
  },
);

/**
 * Progress from one level of detail to the next. Every plant has its own place for this within the
 * whole range. While it changes, its leaves are exchanged one by one, so that no pattern shows.
 */
export const crossFade = (distance: F, from: F, range: F, seed: F): F => {
  const short = range.mul(0.14);
  const start = from.add(range.sub(short).mul(fract(seed.mul(7.31))));
  return clamp(distance.sub(start).div(short), 0, 1) as unknown as F;
};

/** Smaller mipmaps lose coverage. This keeps leaves from getting thin in the distance. */
export const coverageBoost = (uv: Node<'vec2'>, size: number): F => {
  const width = fwidth(uv).mul(size);
  return max(0, log2(max(width.x, width.y)))
    .mul(0.2)
    .add(1);
};

/** 1 for cards seen from the front, 0 for cards seen from the edge, which would look like paper. */
export const cardFacing = (): F => {
  const face = normalize(cross(dFdx(positionView), dFdy(positionView)));
  return smoothstep(0.14, 0.5, abs(dot(face, positionViewDirection)));
};

/** Bends a normal in world space with the slope from a texture and returns it in view space. */
export function bumpedNormal(world: V3, slope: Node<'vec2'>, uv: Node<'vec2'>, strength: F): V3 {
  const base = normalize(cameraViewMatrix.transformDirection(world) as unknown as V3);
  const px = dFdx(positionView);
  const py = dFdy(positionView);
  const ux = dFdx(uv);
  const uy = dFdy(uv);
  const tangent = px.mul(uy.y).sub(py.mul(ux.y));
  const bitangent = py.mul(ux.x).sub(px.mul(uy.x));
  const size = max(float(1e-9), max(dot(tangent, tangent), dot(bitangent, bitangent)));
  const scale = size.inverseSqrt();
  const flip = ux.x.mul(uy.y).sub(ux.y.mul(uy.x)).sign();
  const bend = tangent.mul(slope.x).sub(bitangent.mul(slope.y)).mul(scale.mul(flip));
  return normalize(base.add(bend.mul(strength)));
}
