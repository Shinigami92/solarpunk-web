import {
  attribute,
  cameraPosition,
  exp,
  faceDirection,
  float,
  floor,
  Fn,
  fract,
  int,
  mix,
  mrt,
  normalWorld,
  normalWorldGeometry,
  positionGeometry,
  positionPrevious,
  positionWorld,
  pow,
  select,
  sin,
  smoothstep,
  texture,
  transformNormalToView,
  uniformArray,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  AdditiveBlending,
  DoubleSide,
  MeshBasicNodeMaterial,
  Vector3,
  Vector4,
  type CanvasTexture,
  type Node,
} from 'three/webgpu';
import { WATER } from '../../world/cistern/layout.ts';
import { RING, STONE_BASE } from '../../world/cistern/light.ts';
import { CHANNELS, STONES } from '../../world/cistern/stones.ts';
import { surfaceId } from '../../world/surface.ts';
import type { MaterialLibrary } from '../materials/index.ts';
import { noise4, wallPlace } from '../noise-map.ts';
import { bend, type HallLight } from './light.ts';
import { DOME_SIZE, DOME_SPAN, PANEL, PANELS } from './murals.ts';

type Vec3Node = Node<'vec3'>;

/** What a material needs to know about the light around it. Another hall can bring its own. */
export type SoftLight = Pick<HallLight, 'place' | 'time' | 'wave' | 'edge' | 'shade' | 'haze'>;

export const plain = (color: Node, name: string): MeshBasicNodeMaterial => {
  const material = new MeshBasicNodeMaterial();
  material.name = name;
  material.colorNode = color as never;
  material.lights = false;
  material.fog = false;
  return material;
};

/** Light that is added to the picture and leaves no trace in depth, normals and motion. */
export const shining = (color: Node, name: string): MeshBasicNodeMaterial => {
  const material = plain(color, name);
  material.transparent = true;
  material.depthWrite = false;
  material.blending = AdditiveBlending;
  material.mrtNode = mrt({ normal: vec4(0), velocity: vec4(0) });
  return material;
};

/** Stone, brick, brass, wood and roots, all with one material. */
export function stoneMaterial(light: HallLight, surfaces: MaterialLibrary): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const at = attribute<'vec2'>('uv', 'vec2').toVar();
    const tint = attribute<'vec3'>('color', 'vec3');
    const surface = attribute<'vec4'>('surface', 'vec4').toVar();
    const place = light.place.toVar();
    const flat = normalWorldGeometry.toVar();
    const sample = surfaces.sample(surface.x, at);
    const albedo = sample.albedo.mul(tint).toVar();
    const height = sample.height.toVar();
    const metalness = sample.metalness.toVar();
    const isRoot = surface.w
      .greaterThan(0.85)
      .and(surface.x.sub(surfaceId('rock')).abs().lessThan(0.5));

    const wide = noise4(
      wallPlace(place)
        .mul(0.42)
        .add(vec2(0, place.z.mul(0.31))),
    ).toVar();
    const fine = noise4(
      wallPlace(place)
        .mul(2.3)
        .add(vec2(place.x.mul(0.4), place.z.mul(0.9))),
    ).toVar();
    // Every stone has another age, and old water has left its marks.
    albedo.mulAssign(wide.x.mul(0.5).add(fine.x.mul(0.22)).add(0.94));
    const stain = smoothstep(0.1, 0.55, wide.y.add(fine.y.mul(0.35))).mul(surface.z);
    albedo.mulAssign(mix(vec3(1), vec3(0.5, 0.62, 0.6), stain.mul(0.75)));

    // Pores and chisel marks for whoever stands right in front of it
    const near = smoothstep(9, 1.5, cameraPosition.sub(positionWorld).length())
      .mul(metalness.oneMinus())
      .toVar();
    const grain = noise4(at.mul(vec2(21, 27))).toVar();
    const pores = noise4(at.mul(63)).toVar();
    albedo.mulAssign(grain.x.mul(0.3).add(pores.y.mul(0.24)).mul(near).add(1));
    const bump = sample.normal.toVar();
    bump.xy.addAssign(grain.zw.mul(0.3).add(pores.xy.mul(0.34)).mul(near));

    const roughness = sample.roughness.mul(0.85).add(pores.z.mul(0.16).mul(near)).toVar();
    const up = flat.y.toVar();
    // Wet near the water, and puddles on the paving
    const splash = smoothstep(
      0.75,
      -0.05,
      place.y.add(fine.z.mul(0.22)).add(wide.z.mul(0.3)),
    ).toVar();
    const floorHere = smoothstep(0.85, 0.97, up)
      .mul(smoothstep(0.75, 0.55, place.y))
      .toVar();
    const puddle = smoothstep(0.02, 0.2, wide.w.add(height.sub(0.5).mul(-0.32)).add(0.02))
      .mul(floorHere)
      .toVar();
    const wet = splash.mul(0.6).max(puddle).toVar();
    albedo.mulAssign(mix(float(1), 0.42, wet));
    roughness.assign(mix(roughness, mix(float(0.24), 0.07, puddle), wet));

    // Moss sits on ledges, in joints and on the roots
    const ledge = up
      .max(0)
      .mul(0.5)
      .add(smoothstep(3.4, 0, place.y).mul(0.24));
    const moss = smoothstep(
      0.42,
      0.62,
      ledge
        .add(wide.z.mul(0.5))
        .add(fine.w.mul(0.3))
        .add(height.sub(0.5).mul(-0.35))
        .add(select(isRoot, float(0.26), 0)),
    )
      .mul(surface.z.mul(1.5).min(1))
      .mul(puddle.oneMinus())
      .mul(metalness.oneMinus())
      .mul(floorHere.mul(0.55).oneMinus())
      .toVar();
    const green = mix(
      vec3(0.018, 0.075, 0.03),
      vec3(0.07, 0.17, 0.04),
      fine.x.add(0.5).clamp(0, 1),
    );
    albedo.assign(mix(albedo, green, moss.mul(0.9)));
    roughness.assign(mix(roughness, 0.95, moss));

    const rough = mix(mix(float(1.15), 0.5, splash), 0.12, puddle).mul(moss.mul(0.4).oneMinus());
    const normal = bend(bump, at, flat, rough).toVar();
    const occlusion = surface.y.mul(sample.occlusion).toVar();
    const lit = light.shade({ albedo, normal, roughness, metalness, occlusion }, place).toVar();

    // Tiny living lights along the waterline
    const wave = light.wave(place).toVar();
    const line = exp(
      place.y
        .sub(WATER + 0.05)
        .sub(wide.x.mul(0.1))
        .div(0.075)
        .pow2()
        .negate(),
    );
    const speck = noise4(wallPlace(place).mul(vec2(47, 60)).add(place.z.mul(3)));
    const spots = smoothstep(0.2, 0.55, speck.x.add(fine.z.mul(0.4)));
    lit.addAssign(
      vec3(0.03, 0.62, 0.66)
        .mul(line.mul(spots).mul(up.abs().oneMinus().clamp(0, 1)))
        .mul(
          sin(light.time.mul(0.9).add(speck.y.mul(20)))
            .mul(0.3)
            .add(0.75),
        )
        .mul(wave.mul(1.1).add(0.5)),
    );
    // The wave of light itself
    lit.addAssign(vec3(1, 0.62, 0.24).mul(albedo.add(0.02)).mul(light.edge(place)).mul(2.6));
    // Lamps of the lift
    const lamp = surface.x.sub(surfaceId('emissive')).abs().lessThan(0.5);
    return vec4(light.haze(select(lamp, tint.mul(light.color(7)).mul(0.55), lit)), 1);
  })();
  return plain(color, 'cistern stone');
}

/** A number between 0 and 1 that belongs to a cell. */
export const chance = (cell: Node<'vec2'>, shift: number): Node<'float'> =>
  fract(sin(cell.dot(vec2(127.1, 311.7)).add(shift)).mul(4375.85));

/** Pictures laid with small stones of glass and gold, which all lie a little askew. */
export function mosaicMaterial(
  light: HallLight,
  dome: CanvasTexture,
  pictures: CanvasTexture,
): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const at = attribute<'vec2'>('uv', 'vec2').toVar();
    const surface = attribute<'vec4'>('surface', 'vec4').toVar();
    const place = light.place.toVar();
    const picture = surface.w.greaterThan(0.5);
    const size = select(picture, float(0.034), 0.05).toVar();
    const grid = at
      .div(size)
      .add(vec2(surface.w.mul(91), 0))
      .toVar();
    const pixels = grid.fwidth().length().toVar();
    // Broken by hand, so no stone is a perfect square and no line a staircase
    const base = floor(grid).toVar();
    const cell = vec2(0).toVar();
    const spot = vec2(0).toVar();
    const first = float(9).toVar();
    const second = float(9).toVar();
    for (const y of [-1, 0, 1])
      for (const x of [-1, 0, 1]) {
        const other = base.add(vec2(x, y)).toVar();
        const point = other
          .add(vec2(chance(other, 0), chance(other, 3.1)).mul(0.6).add(0.2))
          .toVar();
        const far = point.sub(grid).length().toVar();
        const nearer = far.lessThan(first).toVar();
        second.assign(select(nearer, first, second.min(far)));
        cell.assign(select(nearer, other, cell));
        spot.assign(select(nearer, point, spot));
        first.assign(first.min(far));
      }
    const middle = spot
      .sub(vec2(surface.w.mul(91), 0))
      .mul(size)
      .toVar();
    const inDome = middle.div(DOME_SPAN).add(0.5);
    const inPicture = vec2(
      middle.x.div(5.1).clamp(0.01, 0.99).add(surface.w.sub(1)).div(PANELS),
      middle.y.div(5.6).clamp(0.005, 0.995),
    );
    const level = (texels: number, metres: number): Node<'float'> =>
      pixels
        .mul(size)
        .mul(texels / metres)
        .max(1)
        .log2();
    const ink = select(
      picture,
      (texture(pictures, inPicture).level(level(PANEL.height, 5.6)) as unknown as Node<'vec4'>).rgb,
      (
        texture(dome, vec2(inDome.x, inDome.y.oneMinus())).level(
          level(DOME_SIZE, DOME_SPAN),
        ) as unknown as Node<'vec4'>
      ).rgb,
    ).toVar();
    const a = chance(cell, 7.7).toVar();
    const b = chance(cell, 11.3).toVar();
    const c = chance(cell, 17.9).toVar();
    const near = smoothstep(1.1, 0.35, pixels).toVar();
    const joint = smoothstep(0.03, 0.17, second.sub(first)).toVar();
    const gold = smoothstep(0.28, 0.5, ink.r.sub(ink.b))
      .mul(smoothstep(0.35, 0.55, ink.g))
      .toVar();
    ink.mulAssign(mix(float(1), a.mul(0.6).add(0.68), near.mul(0.9)));
    ink.assign(mix(ink, ink.mul(vec3(0.85, 1.05, 1.25)), b.mul(0.35)));
    // Here and there a stone has fallen out
    const lost = smoothstep(0.985, 0.99, c).mul(near);
    ink.assign(mix(ink, vec3(0.03, 0.04, 0.045), lost.max(joint.oneMinus().mul(near).mul(0.85))));
    const tilt = vec2(a.sub(0.5), b.sub(0.5)).mul(near.mul(0.34).add(0.05));
    const normal = bend(vec3(tilt, 1), at, normalWorldGeometry, 1).toVar();
    const roughness = mix(c.mul(0.18).add(0.16), 0.75, joint.oneMinus().max(lost).mul(near));
    const lit = light
      .shade(
        {
          albedo: mix(ink, vec3(1, 0.7, 0.28), gold.mul(0.75)),
          normal,
          roughness,
          metalness: gold.mul(0.92).mul(lost.oneMinus()),
          occlusion: surface.y,
        },
        place,
      )
      .toVar();
    // Gold leaf below glass keeps a glow of its own, stronger once the hall is awake.
    const wave = light.wave(place).toVar();
    const twinkle = sin(light.time.mul(a.mul(1.4).add(0.5)).add(b.mul(40)))
      .mul(0.5)
      .add(0.5);
    lit.addAssign(
      vec3(1, 0.6, 0.2)
        .mul(gold)
        .mul(wave.mul(twinkle.mul(0.9).add(0.55)).add(0.03)),
    );
    lit.addAssign(
      ink.mul(
        wave.mul(select(picture, float(0.34), 0.22)).add(select(picture, float(0.05), 0.045)),
      ),
    );
    lit.addAssign(vec3(1, 0.62, 0.24).mul(ink.add(0.02)).mul(light.edge(place)).mul(2.6));
    return vec4(light.haze(lit), 1);
  })();
  return plain(color, 'cistern mosaic');
}

/** Mushrooms that shine through their caps. */
export function mushroomMaterial(light: SoftLight): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const tone = attribute<'vec3'>('tone', 'vec3').toVar();
    const seed = attribute<'float'>('seed', 'float').toVar();
    const surface = attribute<'vec4'>('surface', 'vec4').toVar();
    const at = uv().toVar();
    const place = light.place.toVar();
    const normal = normalWorld.toVar();
    const wave = light.wave(place).toVar();
    const breath = sin(light.time.mul(seed.mul(0.5).add(0.5)).add(seed.mul(30)))
      .mul(0.2)
      .add(0.85);
    const view = cameraPosition.sub(positionWorld).normalize();
    const facing = normal.dot(view).abs().clamp(0, 1).toVar();
    const power = wave.mul(1.15).add(0.62).mul(breath).add(light.edge(place).mul(2)).toVar();
    const part = surface.w.toVar();
    const isCap = part.greaterThan(0.75);
    const isGill = part.greaterThan(0.25).and(isCap.not());
    // Gills are the source, and the light runs through the skin of the cap to its edge.
    const gills = sin(at.x.mul(210)).mul(0.32).add(0.75).mul(at.y.mul(-0.35).add(1.15));
    const spots = smoothstep(0.16, 0.34, noise4(at.mul(vec2(26, 9)).add(seed.mul(50))).x);
    const skin = mix(tone.mul(1.0), tone.mul(0.34), smoothstep(0, 0.75, at.y)).add(
      tone.add(0.35).mul(spots).mul(0.5),
    );
    const rim = pow(facing.oneMinus(), 2).mul(0.8);
    const stem = tone.mul(mix(float(0.12), 0.75, smoothstep(0.2, 1, at.y)));
    const glow = select(
      isCap,
      skin.add(tone.mul(rim)),
      select(isGill, tone.mul(gills).mul(2.1), stem),
    );
    const albedo = select(isCap, mix(tone, vec3(0.75, 0.8, 0.85), 0.35), vec3(0.7, 0.75, 0.75)).mul(
      0.6,
    );
    const lit = light.shade({ albedo, normal, roughness: float(0.38) }, place);
    return vec4(light.haze(lit.mul(0.7).add(glow.mul(power))), 1);
  })();
  const material = plain(color, 'cistern mushrooms');
  material.side = DoubleSide;
  return material;
}

export function fernMaterial(light: HallLight): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const tint = attribute<'vec3'>('color', 'vec3');
    const at = uv().toVar();
    const place = light.place.toVar();
    const normal = normalWorld.mul(faceDirection).toVar();
    normal.assign(select(normal.y.lessThan(0), normal.negate(), normal));
    const vein = smoothstep(0.0, 0.16, at.y.mul(1).fract());
    const lit = light.shade(
      {
        albedo: tint.mul(0.42).mul(vein.mul(0.2).add(0.8)),
        normal,
        roughness: float(0.42),
        through: float(0.7),
        occlusion: at.y.mul(0.65).add(0.35),
      },
      place,
    );
    // The tips carry a little light of their own
    const tip = smoothstep(0.75, 1, at.x).mul(smoothstep(0.3, 1, at.y));
    const wave = light.wave(place);
    return vec4(light.haze(lit.add(vec3(0.04, 0.7, 0.5).mul(tip).mul(wave.mul(1.2).add(0.16)))), 1);
  })();
  const material = plain(color, 'cistern ferns');
  material.side = DoubleSide;
  return material;
}

/** State of the singing stones for their shader. */
export class StoneState {
  /** Rings of light that are left, as a number that changes softly. */
  readonly levels = STONES.map(() => 0);
  /** 1 when a stone was just touched, then falling to 0. */
  readonly strikes = STONES.map(() => 0);
  /** 1 while a stone would answer. */
  readonly ready = STONES.map(() => 0);
  /** For each channel: light, direction, flash, and place of the flash. */
  readonly channels = CHANNELS.map(() => new Vector4(0, 1, 0, 0));
  readonly levelNode = uniformArray<'float'>(this.levels, 'float');
  readonly strikeNode = uniformArray<'float'>(this.strikes, 'float');
  readonly readyNode = uniformArray<'float'>(this.ready, 'float');
  readonly channelNode = uniformArray<'vec4'>(this.channels, 'vec4');
  readonly colorNode = uniformArray<'vec3'>(
    STONES.map(({ color }) => {
      const part = (shift: number): number => (((color >> shift) & 255) / 255) ** 2.2;
      return new Vector3(part(16), part(8), part(0));
    }),
    'vec3',
  );
}

/** Crystals filled with light up to the ring that is left of their sound. */
export function crystalMaterial(light: HallLight, state: StoneState): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const surface = attribute<'vec4'>('surface', 'vec4').toVar();
    const index = int(surface.w.add(0.5)).toVar();
    const small = surface.z.greaterThan(0.5);
    const place = light.place.toVar();
    const normal = normalWorld.toVar();
    const view = cameraPosition.sub(positionWorld).normalize().toVar();
    const tone = (state.colorNode.element(index) as unknown as Vec3Node).toVar();
    const level = (state.levelNode.element(index) as unknown as Node<'float'>).toVar();
    const strike = (state.strikeNode.element(index) as unknown as Node<'float'>).toVar();
    const ready = (state.readyNode.element(index) as unknown as Node<'float'>).toVar();
    const facing = normal.dot(view).clamp(0, 1).toVar();
    // Whole rings are full or empty, and the topmost one drains while it goes out.
    const full = select(
      small,
      smoothstep(0, 1, level),
      smoothstep(0, 0.9, level.sub(surface.y).add(0.5)),
    ).toVar();
    // Every part is a lamp of its own with dark ends, so that one can count them from afar.
    const part = fract(place.y.sub(STONE_BASE).div(RING)).toVar();
    const bead = select(
      small,
      float(1),
      smoothstep(0.04, 0.26, part)
        .mul(smoothstep(0.96, 0.74, part))
        .mul(0.94)
        .add(0.06),
    ).toVar();
    // Planes and clouds deep inside. They move less than the surface when the eye moves.
    const through = view.negate().refract(normal, 0.68).toVar();
    const inner = place.add(through.mul(0.2)).toVar();
    const deeper = place.add(through.mul(0.46)).toVar();
    const cloud = noise4(wallPlace(inner).mul(vec2(4.6, 2.4))).toVar();
    const veil = noise4(wallPlace(deeper).mul(vec2(7, 3.1)).add(3.7)).toVar();
    const crack = pow(veil.y.abs().mul(3.1).oneMinus().max(0), 7).mul(cloud.z.add(0.5).max(0));
    // Six inner walls that catch the light like the back of a cut gem
    const facets = pow(sin(deeper.x.mul(17).add(deeper.y.mul(3.4)).add(deeper.z.mul(13))).abs(), 9);
    const breath = sin(light.time.mul(2.4).add(place.y.mul(3)))
      .mul(0.12)
      .add(0.94);
    const core = facing.mul(0.7).add(0.3).add(cloud.x.mul(0.9)).add(facets.mul(0.5)).max(0.14);
    const shine = mix(tone, vec3(1), core.mul(0.16).add(strike.mul(0.35)).clamp(0, 0.7))
      .mul(core)
      .mul(breath)
      .mul(strike.mul(2.2).add(1.5));
    const rim = pow(facing.oneMinus(), 2.4);
    const pulse = sin(light.time.mul(2.2)).mul(0.5).add(0.5);
    const glints = light.soft(deeper.add(through.mul(2.4))).toVar();
    const dark = tone
      .mul(cloud.x.mul(0.05).add(0.022))
      .add(tone.add(0.12).mul(glints).mul(facets.mul(0.5).add(0.06)))
      .add(tone.mul(rim).mul(ready.mul(pulse.mul(0.5).add(0.22)).add(0.07)))
      .add(tone.mul(crack).mul(0.16));
    const glass = light.shade({ albedo: tone.mul(0.05), normal, roughness: float(0.07) }, place);
    const lit = glass
      .add(mix(dark, shine.add(tone.mul(rim).mul(0.9)).mul(bead), full))
      .add(tone.mul(crack).mul(full).mul(bead).mul(1.6));
    return vec4(light.haze(lit), 1);
  })();
  return plain(color, 'singing stones');
}

/** Rings of the stones. A little light of their own keeps them easy to count on dark stones too. */
export function goldMaterial(light: HallLight): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const place = light.place.toVar();
    const normal = normalWorld.toVar();
    const facing = normal.dot(cameraPosition.sub(positionWorld).normalize()).clamp(0, 1);
    const gold = vec3(1, 0.6, 0.2);
    const lit = light.shade(
      { albedo: gold, normal, roughness: float(0.28), metalness: float(0.8) },
      place,
    );
    return vec4(light.haze(lit.add(gold.mul(facing.mul(0.26).add(0.07)))), 1);
  })();
  return plain(color, 'rings of the stones');
}

/** Channels in the floor. Light flows along them to every stone that would answer. */
export function channelMaterial(light: HallLight, state: StoneState): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const surface = attribute<'vec4'>('surface', 'vec4').toVar();
    const at = uv().toVar();
    const place = light.place.toVar();
    const index = int(surface.w.add(0.5)).toVar();
    const flow = (state.channelNode.element(index) as unknown as Node<'vec4'>).toVar();
    const along = select(flow.y.greaterThan(0), at.x, at.x.oneMinus()).toVar();
    const side = at.y.sub(0.5).abs().mul(2).toVar();
    const isBrass = surface.x.sub(surfaceId('brass')).abs().lessThan(0.5);
    // Arrows of light run towards the next stone
    const wave = fract(along.mul(5).sub(light.time.mul(0.85)).add(side.mul(0.22))).toVar();
    const dash = smoothstep(0.35, 0.95, wave).mul(smoothstep(1, 0.97, wave));
    const flash = exp(along.sub(flow.w).mul(7).pow2().negate()).mul(flow.z);
    const core = smoothstep(1, 0.1, side);
    const water = vec3(0.35, 0.95, 1);
    const glow = water
      .mul(flow.x)
      .mul(dash.mul(2.4).add(0.28))
      .mul(core.mul(0.8).add(0.2))
      .add(mix(water, vec3(1), 0.4).mul(flash).mul(4.5));
    const base = light.shade(
      {
        albedo: select(isBrass, vec3(0.95, 0.66, 0.3), vec3(0.02, 0.045, 0.055)),
        normal: vec3(0, 1, 0),
        roughness: select(isBrass, float(0.3), 0.08),
        metalness: select(isBrass, float(1), 0),
      },
      place,
    );
    const awake = light
      .wave(place)
      .mul(vec3(1, 0.66, 0.26))
      .mul(core)
      .mul(0.9);
    return vec4(light.haze(base.add(select(isBrass, vec3(0), glow.add(awake)))), 1);
  })();
  return plain(color, 'channels');
}

/** Petals of the bud: porcelain that lets the golden light through. */
export function petalMaterial(
  light: HallLight,
  open: Node<'float'>,
  angles: { shut: number; open: number; foot: number },
): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const at = uv().toVar();
    const surface = attribute<'vec4'>('surface', 'vec4');
    const place = light.place.toVar();
    const normal = normalWorld.toVar();
    const inner = surface.w;
    const lit = light.shade(
      {
        albedo: mix(vec3(1, 0.42, 0.07), vec3(1, 0.68, 0.24), at.y),
        normal,
        roughness: float(0.24),
        metalness: float(0.45),
        through: float(0.55),
        own: 0,
      },
      place,
    );
    const vein = pow(sin(at.x.sub(0.5).mul(34).mul(at.y.mul(-0.5).add(1))).abs(), 5);
    const edge = smoothstep(0.7, 1, at.x.sub(0.5).abs().mul(2)).add(smoothstep(0.85, 1, at.y));
    // Light from inside shines through the petals, deeper in colour where they are thick.
    const source = light.color(0).toVar();
    const heat = source
      .div(source.x.mul(0.05).add(1))
      .mul(vec3(0.13, 0.062, 0.02))
      .toVar();
    const glow = heat
      .mul(mix(float(1.2), 0.5, at.y))
      .mul(vein.mul(-0.12).add(1))
      .mul(inner.mul(0.8).add(0.55))
      .add(heat.mul(edge).mul(0.9));
    return vec4(light.haze(lit.add(glow)), 1);
  })();
  const material = plain(color, 'petals');
  // The hinge lies at the origin of the petal. All of them turn around it at the same time.
  const angle = mix(float(angles.shut), angles.open, open);
  const turn = attribute<'float'>('turn', 'float');
  const hinge = (p: Vec3Node, foot: number): Vec3Node => {
    const x = p.x.mul(angle.cos()).sub(p.y.mul(angle.sin())).add(foot);
    const y = p.x.mul(angle.sin()).add(p.y.mul(angle.cos()));
    return vec3(
      x.mul(turn.cos()).add(p.z.mul(turn.sin())),
      y,
      p.z.mul(turn.cos()).sub(x.mul(turn.sin())),
    );
  };
  material.positionNode = Fn(() => {
    const place = hinge(positionGeometry, angles.foot).toVar();
    positionPrevious.assign(place);
    return place;
  })();
  material.normalNode = transformNormalToView(
    varying(hinge(attribute<'vec3'>('normal', 'vec3'), 0)),
  ).normalize() as never;
  return material;
}

/** Clear panes that show only their reflections. */
export function glassMaterial(light: HallLight): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const place = light.place.toVar();
    const normal = normalWorld.mul(faceDirection).toVar();
    const view = cameraPosition.sub(positionWorld).normalize().toVar();
    const facing = normal.dot(view).abs().clamp(0, 1);
    const bounce = view.negate().reflect(normal);
    const sheen = light
      .soft(place.add(bounce.mul(3)))
      .mul(pow(facing.oneMinus(), 2.6).mul(0.55).add(0.025));
    const edge = smoothstep(0.985, 1, uv().y)
      .add(smoothstep(0.012, 0, uv().y))
      .mul(0.25);
    return vec4(sheen.add(light.color(7).mul(edge).mul(0.06)), 1);
  })();
  const material = shining(color, 'cabin glass');
  material.side = DoubleSide;
  return material;
}

/** Glass of the hanging lamps. */
export function orbMaterial(light: HallLight): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const place = light.place.toVar();
    const wave = light.wave(place);
    const view = cameraPosition.sub(positionWorld).normalize();
    const facing = normalWorld.dot(view).clamp(0, 1).toVar();
    const fire = mix(vec3(1, 0.36, 0.08), vec3(1, 0.74, 0.36), facing).mul(
      facing.mul(2.6).add(0.9),
    );
    const asleep = light.shade(
      { albedo: vec3(0.06, 0.09, 0.09), normal: normalWorld, roughness: float(0.12) },
      place,
    );
    return vec4(asleep.add(fire.mul(wave.add(light.edge(place)))), 1);
  })();
  return plain(color, 'lamp glass');
}

/** The sky at the top of a well, with leaves that hang over its edge. */
export function skyMaterial(light: HallLight): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const at = uv().sub(0.5).mul(2).toVar();
    const place = light.place;
    const leaves = noise4(at.mul(3.4).add(place.xz.mul(0.7))).x.mul(0.5);
    const open = smoothstep(0.98, 0.72, at.length().add(leaves));
    const cloud = noise4(at.mul(0.9).add(light.time.mul(0.01)))
      .y.mul(0.4)
      .add(0.8);
    const sky = light.dayColor.mul(light.day).mul(cloud).mul(3.4);
    return vec4(mix(vec3(0.01, 0.05, 0.025).mul(light.day), sky, open), 1);
  })();
  return plain(color, 'sky above the wells');
}

/** Threads of the glow-worms. The uv runs across and down the thread. */
export function wormMaterial(light: HallLight): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const at = uv().toVar();
    const seed = attribute<'float'>('seed', 'float');
    const place = light.place.toVar();
    const wave = light.wave(place);
    const side = at.x.sub(0.5).abs().mul(2);
    const bead = sin(at.y.mul(44).add(seed.mul(20)))
      .mul(0.5)
      .add(0.5);
    const thread = smoothstep(1, 0.3, side).mul(bead.mul(0.4).add(0.06)).mul(at.y.oneMinus());
    const blink = sin(light.time.mul(seed.mul(0.8).add(0.25)).add(seed.mul(60)))
      .mul(0.35)
      .add(0.75);
    const tone = mix(vec3(0.1, 0.5, 1), vec3(0.2, 1, 0.85), seed);
    return vec4(tone.mul(thread).mul(blink).mul(wave.mul(0.9).add(0.55)), 1);
  })();
  const material = shining(color, 'glow-worm threads');
  material.side = DoubleSide;
  return material;
}
