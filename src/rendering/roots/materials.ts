import {
  attribute,
  cameraPosition,
  Discard,
  exp,
  faceDirection,
  float,
  Fn,
  fract,
  int,
  max,
  mix,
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
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  DoubleSide,
  type CanvasTexture,
  type MeshBasicNodeMaterial,
  type Node,
} from 'three/webgpu';
import { PLAN } from '../../world/roots/forms.ts';
import { ISLAND, LAKE, TOP } from '../../world/roots/layout.ts';
import { surfaceId } from '../../world/surface.ts';
import { bend } from '../cistern/light.ts';
import { plain } from '../cistern/materials.ts';
import type { MaterialLibrary } from '../materials/index.ts';
import { noise4, wallPlace } from '../noise-map.ts';
import type { RootLight } from './light.ts';
import { DOWN, type StrandState } from './strands.ts';

type Vec3Node = Node<'vec3'>;
type FloatNode = Node<'float'>;

/** Colours of the light. Gold and blue differ in brightness too, and in the shape of their buds. */
export const GOLD = [1, 0.43, 0.075] as const;
export const BLUE = [0.05, 0.33, 1] as const;
const gold = vec3(...GOLD);
const blue = vec3(...BLUE);
const white = vec3(1, 0.9, 0.72);

const eye = (): FloatNode => cameraPosition.sub(positionWorld).length();

/** Rock of the cavern, and the walls of the shaft above it. */
export function caveMaterial(light: RootLight, surfaces: MaterialLibrary): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const place = light.place.toVar();
    const flat = normalWorldGeometry.toVar();
    const bed = attribute<'vec2'>('bed', 'vec2').toVar();
    const shade = attribute<'vec3'>('shade', 'vec3').toVar();
    const isShaft = shade.z.greaterThan(0.5);
    const wide = noise4(wallPlace(place).mul(0.21).add(place.z.mul(0.13))).toVar();
    const fine = noise4(
      wallPlace(place)
        .mul(1.7)
        .add(vec2(place.x.mul(0.6), place.z.mul(0.9))),
    ).toVar();

    // Layers of the ground: cut stone below the hall, then earth, then rock
    const deep = float(TOP).sub(place.y).toVar();
    const layer = select(
      isShaft.and(deep.lessThan(2.7)),
      float(surfaceId('limestone')),
      select(
        isShaft.and(deep.add(wide.x.mul(4)).lessThan(13)),
        float(surfaceId('earth')),
        float(surfaceId('rock')),
      ),
    ).toVar();
    // Floors and ceilings are seen from above, walls from the side.
    const level = select(isShaft, float(0), smoothstep(0.45, 0.72, flat.y.abs())).toVar();
    const wall = surfaces.sample(layer, bed.mul(0.62));
    const floor = surfaces.sample(layer, place.xz.mul(0.62));
    const albedo = mix(wall.albedo, floor.albedo, level).toVar();
    const height = mix(wall.height, floor.height, level).toVar();
    const bump = mix(
      bend(wall.normal, bed, flat, 1.3),
      bend(floor.normal, place.xz, flat, 1.3),
      level,
    ).normalize();
    // Dark wet stone with a cold tint, and bands of ore
    const grey = albedo.dot(vec3(0.35)).toVar();
    const rock = mix(vec3(grey), albedo, 0.35)
      .mul(vec3(0.34, 0.4, 0.46))
      .mul(wide.x.mul(0.7).add(fine.x.mul(0.35)).add(1))
      .toVar();
    const earth = albedo.mul(mix(vec3(0.5, 0.4, 0.32), vec3(0.72, 0.55, 0.36), fine.y.add(0.5)));
    const cut = albedo.mul(vec3(0.62, 0.57, 0.5));
    albedo.assign(
      select(deep.lessThan(2.7), cut, select(layer.lessThan(surfaceId('rock') - 0.5), earth, rock)),
    );
    const wet = smoothstep(1.1, 0.05, place.y.add(fine.z.mul(0.2)))
      .max(smoothstep(0.1, 0.5, wide.y.add(fine.x.mul(0.3))).mul(0.8))
      .mul(select(isShaft, float(0.35), 1))
      .toVar();
    const roughness = mix(float(0.78), 0.2, wet).add(fine.w.mul(0.1)).toVar();
    albedo.mulAssign(mix(float(1), 0.5, wet));

    // Moss on the shore, with its own faint light
    const moss = smoothstep(
      0.5,
      0.78,
      shade.y.add(fine.x.mul(0.3)).add(flat.y.sub(0.8).mul(0.5)).add(height.sub(0.5).mul(-0.3)),
    )
      .mul(smoothstep(0.02, 0.3, place.y))
      .mul(smoothstep(4.5, 1.5, place.y))
      .mul(select(isShaft, float(0), 1))
      .toVar();
    albedo.assign(mix(albedo, vec3(0.02, 0.085, 0.05), moss.mul(0.9)));
    roughness.assign(mix(roughness, 0.95, moss));
    const lit = light.shade({ albedo, normal: bump, roughness, occlusion: shade.x }, place).toVar();
    const near = smoothstep(17, 4, eye());
    const cells = noise4(place.xz.mul(31).add(place.y.mul(17))).toVar();
    const spots = smoothstep(0.3, 0.52, cells.x).mul(smoothstep(-0.05, 0.3, cells.y));
    const breath = sin(light.time.mul(0.6).add(wide.z.mul(14)))
      .mul(0.3)
      .add(0.75);
    lit.addAssign(
      mix(vec3(0.02, 0.62, 0.5), vec3(0.05, 0.34, 0.95), smoothstep(-0.2, 0.25, wide.w))
        .mul(moss)
        .mul(spots.mul(near).mul(0.85).add(0.035))
        .mul(breath),
    );
    // Water's edge: a thin line of tiny lights
    const line = exp(place.y.sub(fine.y.mul(0.05)).sub(0.03).div(0.05).pow2().negate());
    lit.addAssign(
      vec3(0.03, 0.42, 0.72)
        .mul(line)
        .mul(smoothstep(0.3, 0.55, cells.z).mul(1.5).add(0.13))
        .mul(select(isShaft, float(0), 0.55))
        .mul(smoothstep(LAKE - 3, LAKE - 1, place.xz.length())),
    );
    // Ore that glints in the walls
    const glint = noise4(wallPlace(place).mul(19).add(place.z.mul(13)));
    const ore = smoothstep(0.5, 0.64, glint.x).mul(smoothstep(0.1, 0.4, wide.w));
    // Neighbours twinkle at different times, but every grain as a whole.
    const twinkle = pow(
      sin(light.time.mul(0.7).add(wide.z.add(fine.y).mul(30)))
        .mul(0.5)
        .add(0.5),
      5,
    );
    lit.addAssign(
      mix(gold, blue, smoothstep(-0.1, 0.1, glint.z))
        .mul(ore)
        .mul(twinkle.mul(0.75).add(0.08))
        // None on the floor, where it would look like litter
        .mul(select(isShaft, float(0.9), smoothstep(1, 3, place.y).mul(0.4)))
        .mul(moss.oneMinus()),
    );
    lit.addAssign(gold.mul(albedo.add(0.015)).mul(light.edge(place)).mul(1.4));
    return vec4(light.haze(lit), 1);
  })();
  return plain(color, 'root cave');
}

/**
 * Dark bark with bright fibres. `along` runs along the wood in metres and `around` across it. From
 * far away the noise becomes flat, so light may only come from its peaks.
 */
const bark = (around: FloatNode, along: FloatNode, seed: FloatNode, fineness = 1) => {
  const at = vec2(around.mul(13 * fineness), along.mul(0.75 * fineness).add(seed.mul(37)));
  const wide = noise4(at).toVar();
  const fine = noise4(at.mul(vec2(3.1, 4.3)).add(11.3)).toVar();
  const fibre = smoothstep(0.17, 0.4, wide.x.add(fine.x.mul(0.4))).toVar();
  const tint = mix(
    vec3(0.03, 0.018, 0.013),
    vec3(0.125, 0.074, 0.045),
    wide.y.add(0.5).clamp(0, 1),
  );
  const furrow = smoothstep(-0.34, 0.12, wide.w.add(fine.y.mul(0.5)));
  return {
    albedo: tint.mul(furrow.mul(0.75).add(0.25)).mul(fine.z.mul(0.6).add(1)),
    fibre,
    bump: vec3(wide.z.mul(0.6).add(fine.x.mul(0.7)), fine.w.mul(0.3), 0),
  };
};

/** The mirror of the lake looks up from below, and must not see what lies under the water. */
const aboveWater = (light: RootLight, place: Vec3Node): void => {
  Discard(place.y.lessThan(-0.01).and(cameraPosition.y.lessThan(light.origin.y)));
};

/** Slow waves of light. They run towards the lily, because `metres` counts from there. */
const pulse = (light: RootLight, metres: FloatNode, seed: FloatNode): FloatNode => {
  const phase = metres.mul(0.082).add(light.time.mul(0.24)).add(seed.mul(0.22));
  const wave = fract(phase).sub(0.5).div(0.13);
  return exp(wave.mul(wave).negate());
};

/** The great roots and the thousands of fine ones that never move. */
export function veinMaterial(
  light: RootLight,
  fineness: number,
  /** Light between the bright fibres. Thin roots need it, because nobody sees their fibres. */
  veil: number,
): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const vein = attribute<'vec4'>('vein', 'vec4').toVar();
    const at = uv().toVar();
    const place = light.place.toVar();
    const { albedo, fibre, bump } = bark(at.x, at.y, vein.w, fineness);
    const normal = normalWorldGeometry.toVar();
    normal.assign(normal.add(vec3(bump.x, bump.y, bump.x).mul(0.4)).normalize());
    const lit = light.shade({ albedo, normal, roughness: float(0.62) }, place).toVar();
    const wave = pulse(light, vein.x, vein.w).toVar();
    const tone = mix(gold, blue, smoothstep(0.25, 0.8, vein.z)).toVar();
    // Light shines out of the cracks. Between two waves it only glimmers.
    const view = cameraPosition.sub(positionWorld).normalize();
    const facing = normalWorldGeometry.dot(view).clamp(0, 1);
    const leak = vein.y.mul(fibre.mul(0.85).add(veil)).mul(facing.mul(0.5).add(0.5)).toVar();
    const rush = light.rush(vein.x).toVar();
    lit.addAssign(
      tone
        .mul(leak)
        .mul(wave.mul(2.6).add(0.32).add(light.joy.mul(0.9)))
        .add(mix(tone, white, rush.mul(0.12)).mul(leak.add(0.08)).mul(rush).mul(4.6)),
    );
    return vec4(light.haze(lit), 1);
  })();
  return plain(color, 'roots of the lily');
}

const strandIndex = (): Node<'int'> => int(attribute<'float'>('strand', 'float').add(0.5)) as never;

/** Turns a normal of a bent thing to the camera, and gives the real one to the colours. */
const bent = (material: MeshBasicNodeMaterial, normal: Vec3Node): Vec3Node => {
  const own = varying(normal) as unknown as Vec3Node;
  material.normalNode = transformNormalToView(own).normalize() as never;
  return own.normalize();
};

/** Light on a strand: how much it has drunk, and where the edge of the light is. */
const drunk = (state: StrandState, k: Node<'int'>, t: FloatNode) => {
  const drink = state.drinkOf(k).toVar();
  const from = mix(t, t.oneMinus(), drink.w).toVar();
  const share = from.sub(0.17).div(0.66).clamp(0, 1).toVar();
  const edge = drink.z.mul(1.04).toVar();
  const wet = smoothstep(edge, edge.sub(0.05), share)
    .mul(smoothstep(0, 0.02, drink.z))
    .toVar();
  const spark = exp(share.sub(edge).div(0.035).pow2().negate())
    .mul(smoothstep(0, 0.03, drink.z))
    .mul(smoothstep(1.02, 0.96, drink.z));
  return { lit: wet.max(drink.y), spark, drink, share };
};

/** Living roots over the lake. */
export function strandMaterial(light: RootLight, state: StrandState): MeshBasicNodeMaterial {
  const vein = attribute<'vec4'>('vein', 'vec4');
  const material = plain(vec4(0), 'living roots');
  const k = varying(attribute<'float'>('strand', 'float'));
  const own = attribute<'vec3'>('normal', 'vec3');
  const frame = (): ReturnType<StrandState['frame']> =>
    state.frame(strandIndex(), positionGeometry.z.div(9), positionGeometry.x, positionGeometry.y);
  material.positionNode = Fn(() => {
    const place = frame().place.toVar();
    positionPrevious.assign(place);
    return place;
  })() as never;
  const turned = Fn(() => {
    const { side, up, ahead } = frame();
    return side.mul(own.x).add(up.mul(own.y)).add(ahead.mul(own.z)).normalize();
  })() as unknown as Vec3Node;
  const normalNode = bent(material, turned);
  material.colorNode = Fn(() => {
    const index = int(k.add(0.5)) as unknown as Node<'int'>;
    const place = light.place.toVar();
    const data = varying(vein).toVar();
    const form = state.formOf(index).toVar();
    const sign = state.signOf(index).toVar();
    const more = state.moreOf(index).toVar();
    const x = varying(positionGeometry.x).toVar();
    const s = data.x.mul(form.x).toVar();
    const { lit: wet, spark, drink, share } = drunk(state, index, data.x);
    const tone = mix(gold, blue, sign.x).toVar();
    const at = uv();
    const { albedo, fibre, bump } = bark(at.x, at.y, data.w, 2);
    aboveWater(light, place);
    const normal = normalNode
      .add(vec3(bump.x, bump.y, bump.x).mul(0.4))
      .normalize()
      .toVar();
    const damp = smoothstep(0.5, 0.05, place.y);
    const lit = light
      .shade(
        {
          albedo: albedo.mul(mix(float(1.25), 0.6, damp)),
          normal,
          roughness: mix(float(0.7), 0.25, damp),
          occlusion: smoothstep(-0.34, 0.02, varying(positionGeometry.y)).mul(0.75).add(0.25),
        },
        place,
      )
      .toVar();
    const jetty = form.z;
    const rail = data.z.toVar();
    const open = sign.y.max(0).toVar();
    const shut = sign.y.negate().max(0).toVar();
    const leak = data.y.mul(fibre.mul(0.8).add(0.2)).toVar();
    const top = smoothstep(0.35, 0.75, normalNode.y).toVar();
    // Asleep: the colour of the root glimmers in its cracks and along its rails.
    const breath = sin(light.time.mul(0.8).add(sign.w.mul(20)).add(s.mul(0.5)))
      .mul(0.25)
      .add(0.8);
    const calm = leak
      .mul(0.5)
      .add(rail.mul(fibre.mul(1.1).add(0.16)))
      .mul(breath)
      .mul(jetty.mul(-0.2).add(1))
      .mul(shut.mul(-0.86).add(1))
      .toVar();
    const glow = mix(tone, vec3(0.05, 0.62, 0.46), jetty)
      .mul(calm)
      .toVar();
    // Open: light runs along the rails, away from whoever carries it.
    const away = mix(data.x, data.x.oneMinus(), more.w).mul(form.x).toVar();
    const run = fract(away.mul(0.3).sub(light.time.mul(0.75))).toVar();
    const dash = smoothstep(0.45, 0.96, run).mul(smoothstep(1, 0.975, run));
    glow.addAssign(
      mix(tone, white, 0.3)
        .mul(open)
        .mul(rail.mul(dash.mul(2.8).add(fibre.mul(0.9)).add(0.16)).add(leak.mul(0.5))),
    );
    // Arrows on the wood show the only way through.
    const chevron = fract(s.add(x.abs().mul(1.15)).mul(0.62).sub(light.time.mul(0.62))).toVar();
    const arrow = smoothstep(0.62, 0.7, chevron)
      .mul(smoothstep(1, 0.93, chevron))
      .mul(smoothstep(0.56, 0.44, x.abs()))
      .mul(top)
      .mul(sign.z)
      .mul(smoothstep(1.3, 2, s))
      .mul(smoothstep(1.3, 2, form.x.sub(s)))
      .toVar();
    glow.addAssign(mix(tone, white, 0.45).mul(arrow).mul(shut.mul(-0.45).add(1)).mul(1.15));
    // Drunk: every crack is full of light that flows on.
    const flow = noise4(
      vec2(at.x.mul(4), s.mul(0.9).sub(light.time.mul(0.55))).add(sign.w.mul(31)),
    );
    const full = tone
      .mul(
        leak
          .mul(3.2)
          .add(rail.mul(fibre.mul(2).add(0.14)))
          .add(0.05),
      )
      .mul(flow.x.mul(0.9).add(1.05))
      .toVar();
    glow.assign(mix(glow, full, wet.mul(rail.mul(0.3).add(0.7))));
    glow.addAssign(white.mul(spark).mul(1.8));
    // Help: white sparks run over the whole root.
    const glitter = smoothstep(
      0.2,
      0.5,
      noise4(vec2(x.mul(7), s.mul(3).sub(light.time.mul(1.6)))).x,
    );
    glow.addAssign(white.mul(more.y).mul(glitter.mul(1.6).add(rail.mul(0.8)).add(0.12)));
    glow.addAssign(
      tone
        .mul(light.rush(float(74).sub(share.mul(3))))
        .mul(drink.y)
        .mul(0.8),
    );
    return vec4(light.haze(lit.add(glow)), 1);
  })() as never;
  return material;
}

/** Islands of moss and roots, which rise from the lake and sink again. */
export function islandMaterial(light: RootLight, state: StrandState): MeshBasicNodeMaterial {
  const material = plain(vec4(0), 'root islands');
  const index = (): Node<'int'> => int(attribute<'float'>('isle', 'float').add(0.5)) as never;
  const turn = (p: Vec3Node): Vec3Node => {
    const a = state.markOf(index()).w.mul(6.28);
    return vec3(
      p.x.mul(a.cos()).sub(p.z.mul(a.sin())),
      p.y,
      p.x.mul(a.sin()).add(p.z.mul(a.cos())),
    );
  };
  material.positionNode = Fn(() => {
    const isle = state.isleOf(index());
    const place = turn(positionGeometry)
      .add(vec3(isle.x, state.markOf(index()).y.mul(-DOWN), isle.y))
      .toVar();
    positionPrevious.assign(place);
    return place;
  })() as never;
  const normalNode = bent(material, turn(attribute<'vec3'>('normal', 'vec3')));
  const k = varying(attribute<'float'>('isle', 'float'));
  material.colorNode = Fn(() => {
    const own = int(k.add(0.5)) as unknown as Node<'int'>;
    const isle = state.isleOf(own).toVar();
    const mark = state.markOf(own).toVar();
    const vein = varying(attribute<'vec4'>('vein', 'vec4')).toVar();
    const place = light.place.toVar();
    const at = uv();
    const { albedo, fibre, bump } = bark(at.x, at.y, vein.w, 2.4);
    aboveWater(light, place);
    const spots = noise4(at.mul(13).add(mark.w.mul(40))).toVar();
    const tufts = noise4(at.mul(47)).toVar();
    const green = mix(
      vec3(0.012, 0.05, 0.03),
      vec3(0.06, 0.15, 0.05),
      tufts.x.add(spots.y).mul(0.6).add(0.5).clamp(0, 1),
    );
    const isMoss = smoothstep(0.35, 0.75, vein.z.add(spots.z.mul(0.35))).toVar();
    const damp = smoothstep(0.42, 0.02, place.y);
    const normal = normalNode
      .add(vec3(bump.x, 0, bump.x).mul(0.4).mul(isMoss.oneMinus()))
      .add(vec3(tufts.y, 0, tufts.z).mul(0.7).mul(isMoss))
      .normalize()
      .toVar();
    const far = place.xz.sub(isle.xy).length().toVar();
    const lit = light
      .shade(
        {
          albedo: mix(albedo, green, isMoss).mul(mix(float(1), 0.5, damp)),
          normal,
          roughness: mix(mix(float(0.62), 0.95, isMoss), 0.3, damp),
          occlusion: smoothstep(0.2, 0.75, far).mul(0.6).add(0.4),
        },
        place,
      )
      .toVar();
    // Small lights in the moss, brighter while the light is here
    const dots = smoothstep(0.26, 0.5, spots.x).mul(smoothstep(-0.05, 0.35, tufts.w));
    const here = mark.z.mul(1.5).add(isle.w.mul(0.6)).add(0.5);
    lit.addAssign(
      mix(vec3(0.02, 0.6, 0.48), gold, mark.z.mul(0.7))
        .mul(dots.add(0.03))
        .mul(isMoss)
        .mul(here)
        .mul(0.8),
    );
    lit.addAssign(
      gold
        .mul(vein.y)
        .mul(fibre)
        .mul(isMoss.oneMinus())
        .mul(isle.w.mul(1.2).add(mark.z.mul(0.7)).add(0.12)),
    );
    // A ring of light marks the island on which the light rests, and white rings are help.
    const ring = exp(
      far
        .sub(ISLAND.r - 0.1)
        .div(0.05)
        .pow2()
        .negate(),
    );
    lit.addAssign(gold.mul(ring).mul(mark.z).mul(0.9));
    const wave = fract(far.mul(0.8).sub(light.time.mul(0.8)));
    lit.addAssign(
      white
        .mul(mark.x)
        .mul(smoothstep(0.7, 0.95, wave))
        .mul(0.7),
    );
    return vec4(light.haze(lit), 1);
  })() as never;
  return material;
}

/** Turns a petal around its foot, then the whole blossom. */
const unfold = (p: Vec3Node, open: FloatNode, yaw: FloatNode): Vec3Node => {
  const hinge = attribute<'vec2'>('hinge', 'vec2');
  const lean = hinge.y.mul(open).toVar();
  const x = p.x.mul(lean.cos()).add(p.y.mul(lean.sin())).toVar();
  const y = p.y.mul(lean.cos()).sub(p.x.mul(lean.sin())).toVar();
  const a = hinge.x.add(yaw).toVar();
  return vec3(x.mul(a.cos()).sub(p.z.mul(a.sin())), y, x.mul(a.sin()).add(p.z.mul(a.cos())));
};

/** Colour of a petal that is lit from inside. */
const petal = (
  light: RootLight,
  normal: Vec3Node,
  tone: Vec3Node,
  power: FloatNode,
  open: FloatNode,
): Vec3Node => {
  const at = uv().toVar();
  const place = light.place.toVar();
  const facing = normal.mul(faceDirection).toVar();
  const lit = light.shade(
    {
      albedo: tone.mul(0.16),
      normal: facing,
      roughness: float(0.4),
      through: float(0.6),
    },
    place,
  );
  const veins = pow(sin(at.y.mul(13).mul(at.x.mul(-0.5).add(1.2))).abs(), 6);
  const rim = smoothstep(0.55, 1, at.y.abs())
    .mul(0.6)
    .add(smoothstep(0.75, 1, at.x).mul(0.8));
  // Closed buds shine only at their tips and edges, open ones from their middle.
  const inside = pow(at.x.oneMinus().max(0), 1.7).mul(2.6);
  const heart = mix(rim.mul(0.8).add(0.1), inside.add(rim.mul(0.35)).add(0.16), open);
  // The colour gets deeper towards the edges, so that a bright flower does not become white.
  const deep = mix(tone, tone.mul(tone), at.x.mul(0.9).add(rim.mul(0.2)).clamp(0, 1));
  return lit.add(deep.mul(heart).mul(veins.mul(-0.3).add(1)).mul(power).mul(0.8));
};

/** Round golden buds or pointed blue leaves along the rails of the roots. */
export function blossomMaterial(
  light: RootLight,
  state: StrandState,
  color: 0 | 1,
): MeshBasicNodeMaterial {
  const material = plain(vec4(0), color ? 'pointed blossoms' : 'round blossoms');
  material.side = DoubleSide;
  // Place along the strand, metres to the side, size and turn
  const seat = attribute<'vec4'>('seat', 'vec4');
  const opening = (): FloatNode => {
    const k = strandIndex();
    const { lit, drink } = drunk(state, k, seat.x);
    // One after another they open, a little after the light has passed.
    return smoothstep(0.2, 1, lit).mul(0.45).add(drink.x.mul(0.62)).min(1);
  };
  const width = (): FloatNode => {
    const k = strandIndex();
    return state.moreOf(k).x.max(0.6);
  };
  const put = (p: Vec3Node, dot: boolean): Vec3Node => {
    const k = strandIndex();
    const open = opening().toVar();
    // On top of the slender root along the edge, see `buildStrand`
    const m = seat.x.mul(9);
    const rail = sin(m.mul(2.1).add(seat.y.sign()))
      .mul(0.06)
      .add(sin(m.mul(1.9)).mul(0.035));
    const { place, side, up, ahead } = state.frame(k, seat.x, seat.y, rail.add(0.015));
    // Buds lean outwards, so that nobody walks through them.
    const own = unfold(p, open, seat.w).toVar();
    const tilt = seat.y.sign().mul(0.55).toVar();
    const x = own.x.mul(tilt.cos()).add(own.y.mul(tilt.sin())).toVar();
    const y = own.y.mul(tilt.cos()).sub(own.x.mul(tilt.sin())).toVar();
    const turned = side.mul(x).add(up.mul(y)).add(ahead.mul(own.z)) as unknown as Vec3Node;
    if (dot) return turned;
    const size = seat.z.mul(open.mul(0.75).add(0.85)).mul(width());
    return place.add(turned.mul(size)) as unknown as Vec3Node;
  };
  material.positionNode = Fn(() => {
    const place = put(positionGeometry as never, false).toVar();
    positionPrevious.assign(place);
    return place;
  })() as never;
  const normal = bent(
    material,
    Fn(() => put(attribute<'vec3'>('normal', 'vec3') as never, true))() as unknown as Vec3Node,
  );
  const open = varying(opening()) as unknown as FloatNode;
  const sign = varying(Fn(() => state.signOf(strandIndex()))()) as unknown as Node<'vec4'>;
  const tone = color ? vec3(0.09, 0.4, 1) : vec3(1, 0.47, 0.1);
  material.colorNode = Fn(() => {
    const shut = sign.y.negate().max(0);
    const power = open
      .mul(1.15)
      .add(shut.mul(-0.3).add(0.42))
      .add(sign.y.max(0).mul(0.35))
      .add(light.joy.mul(0.4));
    return vec4(light.haze(petal(light, normal, tone, power, open)), 1);
  })() as never;
  return material;
}

/** The flower in the middle of an island, a bud until the light has been there. */
export function flowerMaterial(light: RootLight, state: StrandState): MeshBasicNodeMaterial {
  const material = plain(vec4(0), 'flowers of the islands');
  material.side = DoubleSide;
  const index = (): Node<'int'> => int(attribute<'float'>('isle', 'float').add(0.5)) as never;
  material.positionNode = Fn(() => {
    const isle = state.isleOf(index()).toVar();
    const mark = state.markOf(index()).toVar();
    const sway = sin(light.time.mul(0.7).add(mark.w.mul(20)))
      .mul(0.02)
      .mul(positionGeometry.y);
    const place = unfold(positionGeometry as never, isle.z.mul(0.97).add(0.03), mark.w.mul(5))
      .mul(0.92)
      .add(vec3(isle.x.add(sway), float(ISLAND.y + 0.1).sub(mark.y.mul(DOWN)), isle.y))
      .toVar();
    positionPrevious.assign(place);
    return place;
  })() as never;
  const normal = bent(
    material,
    Fn(() =>
      unfold(
        attribute<'vec3'>('normal', 'vec3') as never,
        state.isleOf(index()).z,
        state.markOf(index()).w.mul(5),
      ),
    )() as unknown as Vec3Node,
  );
  const isle = varying(Fn(() => state.isleOf(index()))()) as unknown as Node<'vec4'>;
  const mark = varying(Fn(() => state.markOf(index()))()) as unknown as Node<'vec4'>;
  material.colorNode = Fn(() => {
    const tone = mix(vec3(1, 0.5, 0.14), vec3(1, 0.36, 0.12), uv().x);
    const breath = sin(light.time.mul(1.1).add(mark.w.mul(20)))
      .mul(0.18)
      .add(0.85);
    const power = isle.w.mul(1.3).add(mark.z.mul(0.5)).add(0.2).mul(breath).add(light.joy.mul(0.4));
    return vec4(light.haze(petal(light, normal, tone, power, isle.z)), 1);
  })() as never;
  return material;
}

/** Brass, wood and light of the plate, with the textures of the city. */
export function plateMaterial(light: RootLight, surfaces: MaterialLibrary): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const at = attribute<'vec2'>('uv', 'vec2').toVar();
    const tint = attribute<'vec3'>('color', 'vec3');
    const surface = attribute<'vec4'>('surface', 'vec4').toVar();
    const place = light.place.toVar();
    const sample = surfaces.sample(surface.x, at);
    const normal = bend(sample.normal, at, normalWorld, 0.7);
    const lit = light.shade(
      {
        albedo: sample.albedo.mul(tint),
        normal,
        roughness: sample.roughness,
        // There is no sky here that polished brass could mirror.
        metalness: sample.metalness.mul(0.35),
        occlusion: surface.y,
      },
      place,
    );
    const line = surface.x.sub(surfaceId('lightline')).abs().lessThan(0.5);
    return vec4(light.haze(select(line, gold.mul(1.9), lit)), 1);
  })();
  return plain(color, 'plate of the lift');
}

/** Stone with the plan of the level. Light runs through its lines. */
export function planMaterial(light: RootLight, plan: CanvasTexture): MeshBasicNodeMaterial {
  const color = Fn(() => {
    const vein = attribute<'vec4'>('vein', 'vec4').toVar();
    const at = uv().toVar();
    const place = light.place.toVar();
    const isStone = vein.z.greaterThan(0.5);
    const wood = bark(at.x, at.y, vein.w, 3);
    const grain = noise4(at.mul(5)).toVar();
    const pores = noise4(at.mul(31)).toVar();
    const slate = vec3(0.024, 0.023, 0.023).mul(grain.x.add(pores.x.mul(0.5)).add(1.1));
    const inside = smoothstep(PLAN.half, PLAN.half - 0.03, at.length())
      .mul(select(isStone, float(1), 0))
      .toVar();
    const image = (
      texture(plan, at.div(PLAN.half * 2).add(0.5)) as unknown as Node<'vec4'>
    ).rgb.toVar();
    const normal = normalWorld
      .add(vec3(pores.x, pores.y, pores.z).mul(0.16))
      .normalize()
      .toVar();
    const lit = light.shade(
      {
        albedo: select(isStone, slate, wood.albedo),
        normal,
        roughness: select(isStone, float(0.42), 0.75),
      },
      place,
    );
    const seam = gold
      .mul(vein.y)
      .mul(wood.fibre)
      .mul(select(isStone, float(0), 0.22));
    // Lines are cut into the stone, so they look a little broken.
    const glow = image.mul(pores.w.mul(0.35).add(1)).mul(inside).mul(1.35);
    const rim = exp(
      at
        .length()
        .sub(PLAN.half * 1.045)
        .div(0.012)
        .pow2()
        .negate(),
    ).mul(select(isStone, float(0.5), 0));
    return vec4(light.haze(max(lit.add(seam).add(glow).add(gold.mul(rim)), 0)), 1);
  })();
  return plain(color, 'plan of the roots');
}
