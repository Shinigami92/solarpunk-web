import {
  If,
  abs,
  dot,
  floor,
  float,
  max,
  fract,
  mix,
  mod,
  positionView,
  select,
  sin,
  smoothstep,
  step,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { noise4Sharp } from './noise-map.ts';
import type { DataTexture, Node } from 'three/webgpu';
import { TERRAIN_HALF } from '../world/plan/layout.ts';
import { CELL, SIDE } from '../world/plan/raster.ts';

/** Reads the fields at a place in the world. */
export const fieldsAt = (map: DataTexture, place: Node<'vec2'>): Node<'vec4'> =>
  texture(map, place.add(TERRAIN_HALF + CELL / 2).div(SIDE * CELL)).level(
    float(0),
  ) as unknown as Node<'vec4'>;

const hash = (p: Node<'vec2'>): Node<'float'> =>
  fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));

/** Width of the hexagonal slabs in the centre. */
export const HEX_SIZE = 1.15;
/** Slabs with a random value above this are left out for plants. */
export const PLANTED_HEX = 0.955;

/** Hexagonal slabs. Returns the distance to the joint and a random value per slab. */
export function hexagons(place: Node<'vec2'>, size: number) {
  const ratio = vec2(1, 1.7320508);
  const p = place.div(size);
  const a = mod(p, ratio).sub(ratio.mul(0.5));
  const b = mod(p.sub(ratio.mul(0.5)), ratio).sub(ratio.mul(0.5));
  const local = select(dot(a, a).lessThan(dot(b, b)), a, b);
  const id = p.sub(local);
  const q = abs(local);
  const toEdge = float(0.5).sub(q.x.max(dot(q, vec2(0.5, 0.8660254))));
  return {
    joint: toEdge.mul(size),
    random: hash(floor(id.mul(2).add(0.5))),
    middle: id.mul(size),
  };
}

/**
 * Waves of small coloured stones with a pale border, like the promenades of the twentieth century,
 * and a ribbon of small glass tiles along the kerb. `gold` is the golden thread in the ribbon and
 * `setts` tells where small stones and their border take the place of the slabs. `ribbon` is 1 on
 * the glass tiles. Has to be called inside of `Fn`, because each pattern sits in its own branch.
 */
export function streetInlay(
  place: Node<'vec2'>,
  aligned: Node<'vec2'>,
  street: Node<'float'>,
  slabs: Node<'float'>,
  steep: Node<'float'>,
  slope: Node<'float'>,
  shore: Node<'float'>,
  wide: Node<'vec4'>,
): Record<'gold' | 'setts' | 'ribbon', Node<'float'>> & { color: Node<'vec3'> } {
  const color = vec3(1).toVar();
  const smallStones = float(0).toVar();
  const gold = float(0).toVar();

  const middle = smoothstep(-1.03, -1.06, street);
  // The waves come and go, so that no street looks like the next one.
  const zone = smoothstep(-0.02, 0.02, wide.y.add(0.06));
  const here = zone.mul(middle).mul(slabs).toVar();
  If(here.greaterThan(0), () => {
    const along = place.x.mul(0.8).add(place.y.mul(0.6));
    const aside = place.y.mul(0.8).sub(place.x.mul(0.6));
    const swing = aside.mul(0.92).toVar();
    const phase = along.mul(0.74).add(sin(swing).mul(0.95)).toVar();
    // Dividing by the slope turns the phase into metres, which keeps every edge sharp.
    const pace = vec2(0.74, swing.cos().mul(0.95 * 0.92)).length();
    const edge = abs(fract(phase.div(Math.PI)).sub(0.5))
      .mul(-1)
      .add(0.5)
      .mul(Math.PI)
      .div(pace)
      .toVar();
    const dark = step(0.5, fract(phase.div(Math.PI * 2))).toVar();
    // Small stones in rows along the slabs, in the warm or cool colour of the quarter.
    const row = floor(aligned.y.div(0.13));
    const sett = vec2(aligned.x.div(0.21).add(row.mul(0.5)), aligned.y.div(0.13)).toVar();
    const inSett = abs(fract(sett).sub(0.5));
    const near = smoothstep(26, 9, positionView.z.negate()).toVar();
    const gap = smoothstep(
      0.009,
      0.004,
      float(0.5).sub(inSett.x).mul(0.21).min(float(0.5).sub(inSett.y).mul(0.13)),
    ).mul(near);
    const tone = hash(mod(floor(sett), 512))
      .sub(0.5)
      .mul(near);
    const quarter = smoothstep(-0.05, 0.05, noise4Sharp(place.mul(0.0062)).x);
    const hue = mix(vec3(0.92, 0.5, 0.34), vec3(0.34, 0.64, 0.62), quarter);
    const setts = hue.mul(tone.mul(0.5).add(1)).mul(gap.mul(-0.5).add(1));
    const border = smoothstep(0.17, 0.15, edge).mul(dark);
    const joint = smoothstep(0.02, 0.01, abs(edge.sub(0.16)))
      .mul(dark)
      .max(smoothstep(0.015, 0.005, edge));
    const wave = mix(
      mix(mix(vec3(1.08, 1.05, 1), setts, dark), vec3(1.28, 1.24, 1.14), border),
      vec3(0.42),
      joint.mul(near),
    );
    color.assign(mix(vec3(1), wave, here));
    smallStones.assign(here.mul(dark));
  });

  // In bends the field is not a true distance. Its slope turns it into one, so lines stay narrow.
  const off = street.add(0.89).div(max(slope, 0.3)).toVar();
  const ribbon = smoothstep(0.14, 0.13, abs(off))
    .mul(smoothstep(0.55, 0.8, slope))
    // On slopes the lines of equal distance bend, so the ribbon ends before them.
    .mul(smoothstep(0.075, 0.045, steep))
    // Along the canals slabs lie on the edge of the street and would cut it into pieces.
    .mul(smoothstep(4.5, 5.5, shore))
    .toVar();
  If(ribbon.greaterThan(0), () => {
    const tiles = place.div(0.045).toVar();
    const grain = hash(mod(floor(tiles), 512)).toVar();
    const inTile = abs(fract(tiles).sub(0.5));
    // Far away the joints are finer than a pixel.
    const close = smoothstep(9, 3, positionView.z.negate());
    const grout = smoothstep(0.38, 0.46, inTile.x.max(inTile.y)).mul(close).mul(0.55);
    const curl = sin(place.x.add(place.y).mul(0.9)).mul(0.03);
    const golden = smoothstep(0.024, 0.017, abs(off.add(curl))).toVar();
    const glass = mix(vec3(0.3, 0.62, 0.62), vec3(0.42, 0.56, 0.72), step(0.6, grain));
    const mosaic = mix(glass, vec3(1.25, 0.98, 0.52), golden)
      .mul(grain.mul(0.5).add(0.68))
      .mul(grout.oneMinus());
    color.assign(mix(color, mosaic, ribbon));
    // On its last metres the light in the thread fades out.
    gold.assign(
      golden
        .mul(ribbon)
        .mul(smoothstep(0.06, 0.03, steep))
        .mul(smoothstep(0.72, 0.95, slope)),
    );
  });
  return { color, gold, setts: smallStones, ribbon };
}

/** Noise that several parts of the ground share, from small to large. */
export interface GroundNoise {
  fine: Node<'vec4'>;
  grain: Node<'vec4'>;
  medium: Node<'vec4'>;
  wide: Node<'vec4'>;
}

/**
 * Petals where the city is awake, dry leaves along the kerb where not. Alpha tells where one is.
 * Has to be called inside of `Fn`, because most of the ground carries none and skips the rest.
 */
export function fallenPetals(
  place: Node<'vec2'>,
  street: Node<'float'>,
  awake: Node<'float'>,
  noise: GroundNoise,
): Node<'vec4'> {
  const result = vec4(0).toVar();
  const grid = place.div(0.13).toVar();
  const cell = mod(floor(grid), 512).toVar();
  const b = hash(cell.add(41.7)).toVar();
  const drift = noise.medium.z.add(noise.fine.z.mul(0.7)).add(noise.grain.y.mul(0.35)).toVar();
  // The wind sweeps them together and to the sides.
  const side = smoothstep(-3.4, -0.6, street).toVar();
  const bloomed = smoothstep(0.6, 0.95, awake).toVar();
  const amount = mix(
    smoothstep(0.35, 1.25, drift.add(side.mul(0.62))),
    smoothstep(0.1, 0.95, drift.add(side.mul(0.42))),
    bloomed,
  ).mul(0.95);
  If(b.lessThanEqual(amount), () => {
    const a = hash(cell).toVar();
    const local = fract(grid)
      .sub(0.5)
      .sub(vec2(a.sub(0.5), b.sub(0.5)).mul(0.5))
      .toVar();
    const angle = a.mul(43);
    const c = angle.cos().toVar();
    const s = angle.sin().toVar();
    const turned = vec2(
      local.x.mul(c).add(local.y.mul(s)),
      local.y.mul(c).sub(local.x.mul(s)),
    ).toVar();
    // Narrow at one end and wide at the other, in sizes from one to three centimetres.
    const size = fract(a.mul(17.3)).mul(0.11).add(0.09).toVar();
    const width = turned.x.div(size).mul(0.28).add(0.62);
    const shape = smoothstep(1, 0.8, vec2(turned.x, turned.y.div(width)).length().div(size));
    const kind = noise.wide.z;
    const tint = select(
      kind.greaterThan(0.12),
      vec3(0.9, 0.5, 0.62),
      select(kind.greaterThan(-0.15), vec3(0.92, 0.86, 0.78), vec3(0.88, 0.44, 0.14)),
    );
    const dry = mix(vec3(0.36, 0.17, 0.05), vec3(0.62, 0.38, 0.1), fract(a.mul(7.7)));
    const color = select(b.mul(0.83).add(0.17).lessThan(bloomed), tint, dry);
    result.assign(vec4(color.mul(b.mul(0.35).add(0.75)), shape));
  });
  return result;
}
