import {
  abs,
  dot,
  floor,
  float,
  fract,
  mix,
  mod,
  mx_noise_float,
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
import type { DataTexture, Node } from 'three/webgpu';
import { TERRAIN_HALF } from '../world/plan/layout.ts';
import { CELL, SIDE } from '../world/plan/raster.ts';

/** Reads the fields at a place in the world. */
export const fieldsAt = (map: DataTexture, place: Node<'vec2'>): Node<'vec4'> =>
  texture(map, place.add(TERRAIN_HALF + CELL / 2).div(SIDE * CELL));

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
 * Waves of dark and light stone, like the promenades of the twentieth century, and a ribbon of
 * small glass tiles along the kerb.
 */
export function streetInlay(
  place: Node<'vec2'>,
  street: Node<'float'>,
  slabs: Node<'float'>,
): Node<'vec3'> {
  const middle = smoothstep(-1.03, -1.06, street);
  // The waves come and go, so that no street looks like the next one.
  const zone = smoothstep(-0.02, 0.02, mx_noise_float(place.mul(0.024).add(7.3)).add(0.06));
  const along = place.x.mul(0.8).add(place.y.mul(0.6));
  const aside = place.y.mul(0.8).sub(place.x.mul(0.6));
  const swing = aside.mul(0.92);
  const phase = along.mul(0.74).add(sin(swing).mul(0.95));
  // Dividing by the slope turns the phase into metres, which keeps every edge sharp.
  const slope = vec2(0.74, swing.cos().mul(0.95 * 0.92)).length();
  const edge = abs(fract(phase.div(Math.PI)).sub(0.5))
    .mul(-1)
    .add(0.5)
    .mul(Math.PI)
    .div(slope);
  const dark = step(0.5, fract(phase.div(Math.PI * 2)));
  const joint = smoothstep(0.05, 0.03, edge);
  const wave = mix(mix(vec3(1.1, 1.07, 1), vec3(0.5, 0.54, 0.6), dark), vec3(0.34), joint);
  const stone = mix(vec3(1), wave, zone.mul(middle).mul(slabs));

  const tiles = place.div(0.045);
  const grain = hash(mod(floor(tiles), 512));
  const inTile = abs(fract(tiles).sub(0.5));
  // Far away the joints are finer than a pixel.
  const close = smoothstep(9, 3, positionView.z.negate());
  const grout = smoothstep(0.38, 0.46, inTile.x.max(inTile.y)).mul(close).mul(0.55);
  const curl = sin(place.x.add(place.y).mul(2.4)).mul(0.045);
  const ribbon = smoothstep(-1.03, -1.02, street).mul(smoothstep(-0.75, -0.76, street));
  const golden = smoothstep(0.034, 0.028, abs(street.add(0.89).add(curl)));
  const glass = mix(vec3(0.3, 0.62, 0.62), vec3(0.42, 0.56, 0.72), step(0.6, grain));
  const mosaic = mix(glass, vec3(1.25, 0.98, 0.52), golden)
    .mul(grain.mul(0.5).add(0.68))
    .mul(grout.oneMinus());
  return mix(stone, mosaic, ribbon);
}

/** Petals that lie on the stones where the city is awake. Alpha tells where one is. */
export function fallenPetals(
  place: Node<'vec2'>,
  street: Node<'float'>,
  awake: Node<'float'>,
): Node<'vec4'> {
  const grid = place.div(0.13);
  const cell = mod(floor(grid), 512);
  const a = hash(cell);
  const b = hash(cell.add(41.7));
  const drift = mx_noise_float(place.mul(0.16).add(3.1))
    .add(mx_noise_float(place.mul(0.83)).mul(0.7))
    .add(mx_noise_float(place.mul(2.9)).mul(0.35));
  // The wind sweeps them together and to the sides.
  const amount = smoothstep(0.1, 0.95, drift.add(smoothstep(-3.4, -0.6, street).mul(0.42)))
    .mul(smoothstep(0.6, 0.95, awake))
    .mul(0.95);
  const local = fract(grid)
    .sub(0.5)
    .sub(vec2(a.sub(0.5), b.sub(0.5)).mul(0.5));
  const angle = a.mul(43);
  const turned = vec2(
    local.x.mul(angle.cos()).add(local.y.mul(angle.sin())),
    local.y.mul(angle.cos()).sub(local.x.mul(angle.sin())),
  ).toVar();
  // Narrow at one end and wide at the other, in sizes from one to three centimetres.
  const size = fract(a.mul(17.3)).mul(0.11).add(0.09);
  const width = turned.x.div(size).mul(0.28).add(0.62);
  const shape = smoothstep(1, 0.8, vec2(turned.x, turned.y.div(width)).length().div(size));
  const kind = mx_noise_float(place.mul(0.031).add(19));
  const tint = select(
    kind.greaterThan(0.12),
    vec3(0.9, 0.5, 0.62),
    select(kind.greaterThan(-0.15), vec3(0.92, 0.86, 0.78), vec3(0.88, 0.44, 0.14)),
  );
  return vec4(tint.mul(b.mul(0.35).add(0.75)), shape.mul(step(b, amount)));
}
