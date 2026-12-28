import {
  float,
  mix,
  positionWorld,
  pow,
  sin,
  smoothstep,
  texture,
  time,
  vec2,
  vec3,
} from 'three/tsl';
import { DataTexture, FloatType, NearestFilter, RedFormat, type Node } from 'three/webgpu';
import { shoreAt } from '../world/plan/beach.ts';
import { TERRAIN_HALF } from '../world/plan/layout.ts';
import { noise4 } from './noise-map.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;

const STEP = 4;
const COUNT = (2 * TERRAIN_HALF) / STEP;
let line: DataTexture | undefined;

/** The waterline for every four metres of x. */
function shoreline(): DataTexture {
  if (line) return line;
  const data = Float32Array.from({ length: COUNT }, (_, i) => shoreAt(i * STEP - TERRAIN_HALF));
  line = new DataTexture(data, COUNT, 1, RedFormat, FloatType);
  // Floats can't be filtered everywhere, so the shader mixes both neighbours itself.
  line.minFilter = line.magFilter = NearestFilter;
  line.needsUpdate = true;
  return line;
}

/** Metres from the waterline of the southern beach: negative on land, positive in the sea. */
export function offShore(place: V2): F {
  const at = place.x.add(TERRAIN_HALF).div(STEP).toVar();
  const cell = at.floor();
  const read = (i: F): F =>
    texture(shoreline(), vec2(i.add(0.5).div(COUNT), 0.5)).level(float(0)).r;
  return place.y.sub(mix(read(cell), read(cell.add(1)), at.sub(cell)));
}

/** Waves arrive at slightly different times along the beach. */
const beat = (place: V2): F =>
  time
    .mul(0.78)
    .add(sin(place.x.mul(0.041)).mul(1.4))
    .add(sin(place.x.mul(0.013).add(2)).mul(2.3));

export interface Surf {
  /** White share of foam. */
  foam: F;
  /** Share of the sand that is under a film of water. */
  film: F;
  wet: F;
}

/** What the waves do on the sand: a film of water that runs up and back, with foam at its edge. */
export function surfOnSand(out: F, place: V2, grain: Node<'vec4'>): Surf {
  const phase = beat(place).toVar();
  const up = pow(sin(phase).mul(0.5).add(0.5), 1.6).mul(4.6).add(0.5).add(grain.x.mul(1.1)).toVar();
  const inside = up.add(out).toVar();
  const film = smoothstep(0, 0.12, inside);
  const rising = smoothstep(-0.7, 0.5, phase.cos()).mul(0.65).add(0.35);
  const edge = smoothstep(0, 0.1, inside).mul(smoothstep(0.75, 0.12, inside));
  // Behind the edge the foam tears into a net.
  const lace = smoothstep(0.17, 0.03, grain.y.abs().add(grain.z.abs().mul(0.4)))
    .mul(smoothstep(4.5, 0.2, inside))
    .mul(film);
  const wet = smoothstep(-7.4, -4.6, out.add(grain.x.mul(1.6)));
  return { foam: edge.mul(0.95).max(lace.mul(0.7)).mul(rising), film, wet };
}

/** Breakers in front of the beach. x is the tilt of the surface towards the land, y the foam. */
export function breakers(place: V2): V2 {
  const out = offShore(place).toVar();
  const grain = noise4(place.mul(vec2(0.55, 0.8))).toVar();
  const wide = noise4(place.mul(vec2(0.035, 0.02)).add(time.mul(0.012))).toVar();
  // Waves move faster in deep water, so their crests lie closer together near the land.
  const phase = beat(place)
    .add(pow(out.max(0), 0.8).mul(0.62))
    .add(wide.x.mul(1.6))
    .toVar();
  const crest = pow(sin(phase).mul(0.5).add(0.5), 7).toVar();
  const near = smoothstep(46, 5, out)
    .mul(smoothstep(-1.5, 0.6, out))
    .toVar();
  const broken = smoothstep(21, 7, out.add(wide.y.mul(16)));
  const lace = smoothstep(0.2, 0.02, grain.y.abs().add(grain.z.abs().mul(0.4)));
  const front = smoothstep(0.42, 0.85, crest.add(grain.x.mul(0.2)));
  // The water behind a wave is still full of bubbles.
  const trail = pow(sin(phase.add(0.9)).mul(0.5).add(0.5), 2)
    .mul(lace)
    .mul(0.55);
  const foam = front.max(trail).mul(broken).mul(near);
  const tilt = phase.cos().mul(crest).mul(near).mul(0.42);
  return vec2(tilt, foam);
}

/** Dry sand with ripples of the wind, shells and small stones. */
export function sandColor(
  grain: Node<'vec4'>,
  medium: Node<'vec4'>,
  wide: Node<'vec4'>,
): Node<'vec3'> {
  const place = positionWorld.xz;
  const speck = noise4(place.mul(17)).toVar();
  const fine = noise4(place.mul(61));
  const tone = grain.x
    .mul(0.12)
    .add(medium.x.mul(0.16))
    .add(speck.x.mul(0.2))
    .add(fine.x.mul(0.34))
    .add(1);
  const base = mix(vec3(0.6, 0.46, 0.29), vec3(0.7, 0.57, 0.39), wide.y.add(0.5)).mul(tone);
  const shells = smoothstep(0.5, 0.54, speck.y)
    .mul(smoothstep(0.15, 0.4, medium.z))
    .mul(0.8);
  return mix(base, vec3(0.92, 0.84, 0.76), shells);
}
