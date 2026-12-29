import {
  abs,
  atan,
  attribute,
  float,
  floor,
  Fn,
  fract,
  fwidth,
  If,
  max,
  min,
  mix,
  mx_noise_float,
  positionGeometry,
  positionWorld,
  select,
  sin,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import type { MeshStandardNodeMaterial, Node } from 'three/webgpu';
import { STUFF } from './workshop.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

const TAU = Math.PI * 2;

export interface StuffOptions {
  /** 0 is a golden afternoon, 1 is blue hour. */
  dusk: F;
  /** Colour of the lacquer of this copy. */
  paint: V3;
  /** Surfaces in the shade are lit by lanterns in the evening. */
  lanterns?: boolean;
  /** How far the links of a chain have moved, in metres. */
  chain?: F;
  /** The dial and the lights along the frame of the own bicycle: metres of way, speed from 0 to 1. */
  ride?: { way: F; speed: F };
}

/** Picks one of a few colours by a number from 0 to 1. */
export const lacquer = (
  colors: readonly (readonly [number, number, number])[],
  hue: Node<'float'>,
): V3 =>
  colors.reduce<Node>(
    (color, value, i) =>
      i === 0 ? color : mix(color as V3, vec3(...value), step(i / colors.length, hue)),
    vec3(...colors[0]!),
  ) as V3;

/** Colour, roughness and light of everything that a `Workshop` builds. */
export function drawStuff(
  material: MeshStandardNodeMaterial,
  { dusk, paint, lanterns = false, chain = float(0) as unknown as F, ride }: StuffOptions,
): void {
  const look = varying(attribute<'vec4'>('look', 'vec4')) as unknown as V4;
  const tint = varying(attribute<'vec4'>('tint', 'vec4')).xyz as unknown as V3;
  const uv = look.zw as unknown as V2;
  const is = (stuff: number): Node<'bool'> =>
    look.x.sub(stuff).abs().lessThan(0.5) as unknown as Node<'bool'>;
  const place = varying(positionGeometry) as unknown as V3;

  material.colorNode = Fn(() => {
    const color = vec3(tint).toVar();
    If(is(STUFF.paint), () => {
      // Fine sparks in the lacquer
      const spark = mx_noise_float(place.mul(900)).mul(smoothstep(0.002, 0.0004, fwidth(place.y)));
      color.assign(mix(paint, vec3(0.74, 0.69, 0.58), tint.x).mul(spark.mul(0.18).add(1)));
    })
      .ElseIf(is(STUFF.wood), () => {
        const grain = mx_noise_float(vec3(uv.x.mul(260), uv.y.mul(9), 2.3)).mul(
          smoothstep(0.004, 0.001, fwidth(uv.x)),
        );
        const layer = mx_noise_float(vec3(uv.x.mul(46), uv.y.mul(2.4), 7.1));
        const tone = grain.mul(0.35).add(layer.mul(0.4)).add(0.5).clamp();
        color.assign(mix(vec3(0.19, 0.085, 0.034), vec3(0.5, 0.27, 0.115), tone).mul(tint));
      })
      .ElseIf(is(STUFF.hull), () => {
        // Planks that lie over each other, with a dark joint, copper nails and green below the water
        const row = floor(uv.y);
        const up = fract(uv.y);
        const near = smoothstep(0.3, 0.06, fwidth(uv.y));
        const joint = smoothstep(0.05, 0.02, up).mul(near);
        const nail = smoothstep(
          0.006,
          0.003,
          vec2(fract(uv.x.mul(3.3)).sub(0.5).div(3.3), up.sub(0.16).mul(0.1)).length(),
        ).mul(near);
        const grain = mx_noise_float(vec3(uv.x.mul(1.6), uv.y.mul(9), row.mul(3.1)));
        const fine = mx_noise_float(vec3(uv.x.mul(9), uv.y.mul(60), row)).mul(near);
        const tone = grain.mul(0.4).add(fine.mul(0.25)).add(0.5).clamp();
        const timber = mix(vec3(0.17, 0.075, 0.03), vec3(0.47, 0.255, 0.11), tone);
        const worn = grain.mul(0.1).add(fine.mul(0.05)).add(1);
        const varnish = mix(paint, vec3(0.76, 0.72, 0.63), tint.y).mul(worn);
        color.assign(mix(timber, varnish, tint.x));
        color.assign(mix(color, color.mul(0.3), joint));
        color.assign(mix(color, vec3(0.42, 0.22, 0.1), nail.mul(0.7)));
        const wet = smoothstep(0.09, 0.0, positionWorld.y.sub(grain.mul(0.02)));
        color.assign(mix(color, color.mul(vec3(0.34, 0.42, 0.3)), wet.mul(0.8)));
      })
      .ElseIf(is(STUFF.deck), () => {
        const across = uv.x.div(0.105);
        const row = floor(across);
        const near = smoothstep(0.35, 0.08, fwidth(across));
        const seam = smoothstep(0.44, 0.48, abs(fract(across).sub(0.5))).mul(near);
        const butt = smoothstep(
          0.006,
          0.003,
          abs(fract(uv.y.div(1.7).add(row.mul(0.37))).sub(0.5)).mul(0.62),
        ).mul(near);
        const grain = mx_noise_float(vec3(uv.x.mul(70), uv.y.mul(2.6), row));
        const tone = grain
          .mul(0.36)
          .add(fract(row.mul(0.618)).sub(0.5).mul(0.5))
          .add(0.5)
          .clamp();
        color.assign(mix(vec3(0.21, 0.1, 0.045), vec3(0.5, 0.29, 0.135), tone).mul(tint));
        color.assign(mix(color, vec3(0.035, 0.02, 0.012), max(seam, butt)));
      })
      .ElseIf(is(STUFF.lantern), () => {
        color.assign(tint.mul(0.75));
      })
      .ElseIf(is(STUFF.leather), () => {
        const cork = mx_noise_float(place.mul(240)).mul(0.22);
        const worn = mx_noise_float(place.mul(38)).mul(0.24);
        color.assign(tint.mul(cork.add(worn).add(1)));
      })
      .ElseIf(is(STUFF.wicker), () => {
        // Willow goes over and under upright rods.
        const at = vec2(uv.x.mul(52), uv.y.mul(95)).toVar();
        const row = floor(at.y);
        const over = sin(at.x.add(row).mul(Math.PI)).mul(0.5).add(0.5);
        const round = abs(fract(at.y).sub(0.5)).mul(2).oneMinus().pow(0.5);
        const strand = mx_noise_float(vec3(uv.x.mul(9), row.mul(3.7), 1))
          .mul(0.35)
          .add(1);
        const near = smoothstep(0.9, 0.25, fwidth(at.y));
        const depth = mix(float(0.62), round.mul(over.mul(0.62).add(0.38)), near);
        color.assign(
          mix(vec3(0.07, 0.034, 0.013), vec3(0.56, 0.35, 0.15), depth)
            .mul(strand)
            .mul(tint),
        );
      })
      .ElseIf(is(STUFF.rope), () => {
        const twist = abs(fract(uv.x.mul(48).add(uv.y.mul(26))).sub(0.5)).mul(2);
        color.assign(tint.mul(twist.mul(0.75).add(0.35)));
      })
      .ElseIf(is(STUFF.rubber), () => {
        const tread = step(0.5, fract(uv.x.mul(42).add(abs(uv.y.sub(0.069)).mul(30))));
        color.assign(tint.mul(tread.mul(0.35).add(0.75)));
      })
      .ElseIf(is(STUFF.chain), () => {
        const link = fract(uv.x.sub(chain).mul(79));
        color.assign(
          mix(vec3(0.1, 0.095, 0.085), tint, smoothstep(0.25, 0.45, abs(link.sub(0.5)))),
        );
      })
      .ElseIf(is(STUFF.leaf), () => {
        const rib = smoothstep(0.1, 0, abs(uv.y.sub(0.5))).mul(0.35);
        color.assign(tint.mul(uv.x.mul(0.6).add(0.62).add(rib)));
      })
      .ElseIf(is(STUFF.cloth), () => {
        const thread = sin(uv.x.mul(2600))
          .mul(sin(uv.y.mul(2600)))
          .mul(0.12);
        const stripe = step(0.72, fract(uv.x.mul(21)));
        color.assign(mix(tint, vec3(0.8, 0.7, 0.5), stripe).mul(thread.add(1)));
      })
      .ElseIf(is(STUFF.cells), () => {
        const cell = vec2(fract(uv.x.mul(30)), fract(uv.y.mul(30)))
          .sub(0.5)
          .abs();
        const seam = smoothstep(0.43, 0.48, max(cell.x, cell.y));
        const wire = smoothstep(0.06, 0.02, abs(fract(uv.y.mul(120)).sub(0.5)));
        color.assign(
          mix(
            vec3(0.012, 0.045, 0.085).add(wire.mul(vec3(0.05, 0.07, 0.08))),
            vec3(0.4, 0.3, 0.14),
            seam,
          ),
        );
      })
      .ElseIf(is(STUFF.dial), () => {
        color.assign(vec3(0.012, 0.03, 0.03));
      })
      .ElseIf(is(STUFF.glow).or(is(STUFF.lamp)), () => {
        color.assign(tint.mul(0.5));
      });
    return color.mul(look.y);
  })() as never;

  material.metalnessNode = select(
    is(STUFF.metal).or(is(STUFF.chain)),
    float(0.92),
    float(0),
  ) as never;
  material.roughnessNode = Fn(() => {
    const rough = float(0.55).toVar();
    If(is(STUFF.paint), () => {
      rough.assign(0.2);
    })
      .ElseIf(is(STUFF.metal), () => {
        rough.assign(mx_noise_float(place.mul(170)).mul(0.06).add(0.26));
      })
      .ElseIf(is(STUFF.wood).or(is(STUFF.deck)), () => {
        rough.assign(0.38);
      })
      .ElseIf(is(STUFF.hull), () => {
        // Lacquer, which is wet and smooth just above the water
        rough.assign(mix(float(0.12), 0.34, smoothstep(0.02, 0.2, positionWorld.y)));
      })
      .ElseIf(is(STUFF.cells).or(is(STUFF.dial)).or(is(STUFF.lamp)), () => {
        rough.assign(0.12);
      })
      .ElseIf(is(STUFF.wicker).or(is(STUFF.cloth)).or(is(STUFF.rope)), () => {
        rough.assign(0.85);
      });
    return rough;
  })() as never;
  material.aoNode = look.y as never;

  material.emissiveNode = Fn(() => {
    const glow = vec3(0).toVar();
    If(is(STUFF.lamp), () => {
      glow.assign(tint.mul(mix(float(0.7), 6.5, dusk)));
    })
      .ElseIf(is(STUFF.lantern), () => {
        // Paper glows most in the middle, and thin ribs stay dark.
        const rib = smoothstep(0.03, 0.1, abs(fract(uv.x).sub(0.5)));
        glow.assign(tint.mul(rib.mul(0.6).add(0.4)).mul(mix(float(0.32), 3.4, dusk)));
      })
      .ElseIf(is(STUFF.cloth), () => {
        // Lamps shine on awnings from below.
        glow.assign(
          tint
            .mul(vec3(1, 0.7, 0.4))
            .mul(dusk)
            .mul(look.y.oneMinus())
            .mul(1.4),
        );
      })
      .ElseIf(is(STUFF.glow), () => {
        glow.assign(tint.mul(mix(float(0.55), 2.6, dusk)));
        if (ride) {
          // Light runs along the frame, as fast as the wheels.
          const wave = sin(uv.x.mul(9).sub(ride.way.mul(1.4)))
            .mul(0.5)
            .add(0.5)
            .pow(3);
          glow.mulAssign(wave.mul(ride.speed.clamp()).mul(1.6).add(0.7));
        }
      })
      .ElseIf(is(STUFF.dial), () => {
        const r = uv.length();
        const soft = max(fwidth(r), 0.01);
        // The scale starts at the lower left and ends at the lower right.
        const around = atan(uv.x, uv.y).div(TAU);
        const scale = around.add(0.375).div(0.75);
        const inside = step(0, scale).mul(step(scale, 1));
        const arc = smoothstep(float(0.06).add(soft), 0.06, abs(r.sub(0.76))).mul(inside);
        const ticks = smoothstep(0.5, 0.42, abs(fract(scale.mul(16)).sub(0.5)).mul(1));
        const lit = ride ? step(scale, max(ride.speed, 0.001)) : float(0);
        const tone = mix(vec3(0.3, 1, 0.78), vec3(1, 0.72, 0.28), scale.clamp());
        glow.addAssign(tone.mul(arc).mul(ticks).mul(lit.mul(0.9).add(0.12)));
        // A small leaf in the middle, that breathes with the way
        const leaf = uv.sub(vec2(0, 0.02)).toVar();
        const wide = max(float(0.16).sub(leaf.y.mul(leaf.y).mul(1.1)), 0);
        const body = smoothstep(soft, 0, abs(leaf.x).sub(wide)).mul(step(abs(leaf.y), 0.38));
        const rib = smoothstep(0.012, 0.03, abs(leaf.x));
        glow.addAssign(vec3(0.3, 1, 0.6).mul(body).mul(rib).mul(0.45));
        glow.mulAssign(mix(float(1.5), 1.1, dusk));
      });
    if (lanterns) {
      const timber = is(STUFF.deck).or(is(STUFF.wood)).or(is(STUFF.hull)).or(is(STUFF.wicker));
      const tone = select(timber, vec3(0.3, 0.16, 0.07), tint.mul(0.5));
      glow.addAssign(
        tone
          .mul(vec3(1, 0.72, 0.42))
          .mul(look.y.oneMinus())
          .mul(dusk)
          .mul(0.62),
      );
    }
    return min(glow, vec3(12));
  })() as never;
}
