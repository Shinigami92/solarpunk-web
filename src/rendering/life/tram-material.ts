import {
  attribute,
  Fn,
  abs,
  float,
  floor,
  fract,
  fwidth,
  If,
  max,
  min,
  mix,
  mx_noise_float,
  normalView,
  positionGeometry,
  positionViewDirection,
  select,
  sin,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { movingPosition, ownValues } from './moving.ts';
import { FOLD, PART } from './tram-kit.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/**
 * The four numbers of a detailed tram: its paint (0 or 1), a seed, whether it goes forwards, and
 * how far its doors are open. The sign of the last one is the side in the frame of the section.
 */
const paint = ownValues.x;
const forwards = ownValues.z;

const CREAM = vec3(0.78, 0.76, 0.7);
export const accentOf = (value: F): V3 =>
  mix(vec3(0.05, 0.3, 0.3), vec3(0.62, 0.22, 0.09), value) as unknown as V3;

/** The leaves of a door come out of the wall first and then slide along it. */
const movingParts = (): V3 => {
  const slide = (attribute<'vec4'>('tint', 'vec4') as unknown as V4).w;
  const side = positionGeometry.x.sign();
  const own = attribute<'vec4'>('own', 'vec4') as unknown as V4;
  const open = own.w.mul(side).max(0);
  const rises = step(5, slide.abs());
  const leaf = step(0.01, slide.abs()).mul(rises.oneMinus());
  // The collector is up as long as the doors are open, on whatever side.
  const up = smoothstep(0, 1, own.w.abs());
  const drop = positionGeometry.y
    .sub(FOLD)
    .max(0)
    .mul(mix(0.12, 1, up).oneMinus())
    .mul(rises);
  return positionGeometry.add(
    vec3(
      side
        .mul(smoothstep(0, 0.2, open))
        .mul(leaf)
        .mul(0.105),
      drop.negate(),
      smoothstep(0.08, 1, open).mul(slide).mul(leaf),
    ),
  ) as unknown as V3;
};

/** Line of a given width around zero, as sharp as the picture allows. */
const stroke = (distance: F, half: number): F => {
  const soft = max(fwidth(distance), 0.0008);
  return smoothstep(float(half).add(soft), float(half).sub(soft).max(0), abs(distance)) as F;
};

/** Paint of the body. Also used far away, where it must look the same. */
export const livery = (p: V3, accent: V3): V3 =>
  Fn(() => {
    const soft = max(fwidth(p.y), 0.002);
    const swoop = float(0.62).add(sin(p.z.mul(0.55).add(0.8)).mul(0.2));
    const color = CREAM.toVar();
    color.assign(mix(color, accent, smoothstep(swoop.add(soft), swoop.sub(soft), p.y)));
    // A brass line follows the wave, and a thin one crosses it like a tendril.
    const brass = vec3(0.55, 0.36, 0.16);
    color.assign(mix(color, brass, stroke(p.y.sub(swoop).sub(0.018) as unknown as F, 0.018)));
    const tendril = float(0.8).add(sin(p.z.mul(1.36).add(2.2)).mul(0.13));
    color.assign(mix(color, brass, stroke(p.y.sub(tendril) as unknown as F, 0.007).mul(0.85)));
    // Dust from the street on the skirt
    const dust = smoothstep(0.55, 0.1, p.y).mul(mx_noise_float(p.mul(3)).mul(0.4).add(0.5));
    color.assign(mix(color, vec3(0.3, 0.26, 0.2), dust.mul(0.3)));
    return color;
  })() as unknown as V3;

/** Scales of a peacock, woven in teal and gold. */
const cloth = (uv: V2, accent: V3): V3 =>
  Fn(() => {
    const at = uv.mul(11).toVar();
    const near = smoothstep(0.7, 0.2, fwidth(at.y)).toVar();
    const color = vec3(accent).mul(0.45).toVar();
    // Rows of circles, each row over the one behind it
    for (const k of [2, 1, 0]) {
      const row = floor(at.y.mul(2)).add(k);
      const x = fract(at.x.add(row.mod(2).mul(0.5))).sub(0.5);
      const y = at.y.sub(row.mul(0.5));
      const r = vec2(x, y).length();
      const scale = step(r, 0.5).mul(step(0, y.add(0.5)));
      const ring = smoothstep(0.035, 0.01, abs(r.sub(0.45))).add(
        smoothstep(0.035, 0.01, abs(r.sub(0.26))).mul(0.7),
      );
      const tone = mix(vec3(accent).mul(0.35), vec3(accent).mul(0.75), smoothstep(0.5, 0, r));
      color.assign(mix(color, mix(tone, vec3(0.6, 0.42, 0.16), ring.clamp()), scale));
    }
    const thread = sin(uv.x.mul(900))
      .mul(sin(uv.y.mul(900)))
      .mul(0.08)
      .add(1);
    return mix(
      vec3(accent)
        .mul(0.55)
        .add(vec3(0.05, 0.035, 0.01)),
      color.mul(thread),
      near,
    );
  })() as unknown as V3;

/** Veneer whose grain runs along the second coordinate. */
const veneer = (uv: V2, tint: V3): V3 =>
  Fn(() => {
    const grain = mx_noise_float(vec3(uv.x.mul(34), uv.y.mul(2.2), 3.1));
    const fine = mx_noise_float(vec3(uv.x.mul(170), uv.y.mul(6), 7.7));
    const near = smoothstep(0.02, 0.004, fwidth(uv.x));
    const tone = grain.mul(0.5).add(fine.mul(0.28).mul(near)).add(0.5).clamp();
    return mix(vec3(0.21, 0.1, 0.045), vec3(0.47, 0.265, 0.125), tone).mul(tint);
  })() as unknown as V3;

/** Terrazzo with brass lines beside the aisle and a wave through its middle. */
const ground = (p: V3): V3 =>
  Fn(() => {
    const at = p.xz;
    const chips = mx_noise_float(vec3(at.mul(38), 1.5));
    const near = smoothstep(0.03, 0.008, fwidth(at.x));
    const color = mix(
      vec3(0.24, 0.225, 0.2),
      mix(vec3(0.46, 0.41, 0.34), vec3(0.12, 0.2, 0.19), step(0.1, mx_noise_float(at.mul(21)))),
      smoothstep(0.18, 0.28, chips).mul(near).mul(0.75),
    ).toVar();
    const wave = at.x.add(0.21).sub(sin(at.y.mul(2.1)).mul(0.14));
    const lines = max(
      max(
        stroke(at.x.sub(0.16) as unknown as F, 0.007),
        stroke(at.x.add(0.58) as unknown as F, 0.007),
      ),
      stroke(wave as unknown as F, 0.011),
    );
    return mix(color, vec3(0.62, 0.42, 0.18), lines);
  })() as unknown as V3;

const CABIN_FLOOR = 0.3;

/** Colour of a surface inside for the light of the lamps, without its fine pattern. */
const litColor = (
  p: V3,
  look: V4,
  tint: V3,
  uv: V2,
  accent: V3,
  is: (part: number) => Node<'bool'>,
): V3 =>
  Fn(() => {
    const color = vec3(tint).mul(look.y).toVar();
    If(is(PART.wood), () => {
      color.assign(veneer(uv, tint));
    })
      .ElseIf(is(PART.fabric), () => {
        color.assign(cloth(uv, accent));
      })
      .ElseIf(is(PART.floor), () => {
        color.assign(ground(p));
      })
      .ElseIf(is(PART.metal), () => {
        color.assign(vec3(tint).mul(0.35));
      })
      .ElseIf(is(PART.light).or(is(PART.lamp)).or(is(PART.screen)), () => {
        color.assign(vec3(0));
      });
    return color;
  })() as unknown as V3;

/** Body, doors and everything inside of the trams near the player. */
export function createDetailedMaterial(dusk: F): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial();
  material.positionNode = movingPosition(movingParts);
  const p = varying(positionGeometry) as unknown as V3;
  const look = varying(attribute<'vec4'>('look', 'vec4')) as unknown as V4;
  const tint = varying(attribute<'vec4'>('tint', 'vec4')).xyz as unknown as V3;
  const uv = look.zw as unknown as V2;
  const is = (part: number): Node<'bool'> =>
    look.x.sub(part).abs().lessThan(0.5) as unknown as Node<'bool'>;
  const accent = accentOf(paint as unknown as F);
  const cell = vec2(fract(uv.x.mul(3.2)), fract(uv.y.mul(3.2)));
  const seam = max(abs(cell.x.sub(0.5)), abs(cell.y.sub(0.5)));

  material.colorNode = Fn(() => {
    const color = vec3(tint).toVar();
    If(is(PART.shell), () => {
      color.assign(livery(p, accent));
    })
      .ElseIf(is(PART.wood), () => {
        color.assign(veneer(uv, tint));
      })
      .ElseIf(is(PART.fabric), () => {
        color.assign(cloth(uv, accent));
      })
      .ElseIf(is(PART.floor), () => {
        color.assign(ground(p));
      })
      .ElseIf(is(PART.cells), () => {
        const wires = smoothstep(0.012, 0.004, abs(fract(uv.y.mul(12.8)).sub(0.5)).mul(0.08));
        const blue = mix(vec3(0.01, 0.035, 0.075), vec3(0.03, 0.08, 0.14), wires);
        color.assign(mix(blue, vec3(0.34, 0.36, 0.36), smoothstep(0.468, 0.482, seam)));
      })
      .ElseIf(is(PART.garden), () => {
        color.assign(vec3(tint).mul(look.z.mul(0.75).add(0.35)));
      })
      .ElseIf(is(PART.lamp).or(is(PART.light)), () => {
        color.assign(vec3(tint).mul(0.6));
      })
      .ElseIf(is(PART.screen), () => {
        color.assign(vec3(0.01, 0.02, 0.025));
      });
    return color;
  })() as never;
  const metal = select(is(PART.metal), float(1), float(0));
  material.metalnessNode = metal.mul(0.92) as never;
  material.roughnessNode = Fn(() => {
    const rough = float(0.55).toVar();
    If(is(PART.shell), () => {
      rough.assign(mix(float(0.24), 0.5, smoothstep(0.6, 0.1, p.y)));
    })
      .ElseIf(is(PART.metal), () => {
        rough.assign(0.27);
      })
      .ElseIf(is(PART.wood), () => {
        rough.assign(0.36);
      })
      .ElseIf(is(PART.fabric).or(is(PART.garden)), () => {
        rough.assign(0.92);
      })
      .ElseIf(is(PART.floor), () => {
        rough.assign(0.42);
      })
      .ElseIf(is(PART.cells).or(is(PART.screen)), () => {
        rough.assign(0.14);
      });
    return rough;
  })() as never;
  // How much of the sky reaches a place inside
  material.aoNode = look.y.mul(look.y) as never;
  material.emissiveNode = Fn(() => {
    const warm = vec3(1, 0.79, 0.52);
    const glow = vec3(0).toVar();
    If(is(PART.lamp), () => {
      const lamp = mix(vec3(1, 0.12, 0.05), vec3(1, 0.93, 0.8), forwards);
      glow.assign(lamp.mul(mix(float(1.3), 7, dusk)));
    })
      .ElseIf(is(PART.light), () => {
        glow.assign(
          vec3(tint)
            .mul(warm)
            .mul(mix(float(1.5), 4.2, dusk)),
        );
      })
      .ElseIf(is(PART.screen), () => {
        const rows = step(0.35, fract(uv.y.mul(52)));
        const bars = step(
          fract(uv.x.mul(31)),
          mx_noise_float(vec3(uv.y.mul(60).floor(), 1, 2)).add(0.7),
        );
        glow.assign(
          vec3(tint)
            .mul(rows)
            .mul(bars)
            .mul(vec3(0.1, 0.5, 0.45)),
        );
      })
      .ElseIf(is(PART.shell), () => {
        // The line of light along the eaves
        const line = smoothstep(2.825, 2.835, p.y).mul(smoothstep(2.865, 2.855, p.y));
        const body = smoothstep(2.5, 1.9, p.z);
        glow.assign(
          warm
            .mul(line)
            .mul(body)
            .mul(mix(float(0.35), 4.2, dusk)),
        );
      });
    // Light of the lamps under the ceiling. Outside there is none of it.
    const indoors = smoothstep(0.95, 0.8, look.y).mul(step(CABIN_FLOOR, p.y)).mul(step(p.y, 2.76));
    const near = smoothstep(0.2, 2.6, p.y).mul(0.55).add(0.45);
    glow.addAssign(
      litColor(p, look, tint, uv, accent, is)
        .mul(warm)
        .mul(indoors)
        .mul(near)
        .mul(mix(float(0.12), 0.48, dusk)),
    );
    return glow;
  })() as never;
  return material;
}

/** Panes that can be looked through from both sides. They mirror the street at flat angles. */
export function createGlassMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ transparent: true });
  material.depthWrite = false;
  material.positionNode = movingPosition(movingParts);
  const facing = positionViewDirection.dot(normalView).abs().clamp();
  const mirror = facing.oneMinus().pow(3.2);
  material.colorNode = vec3(0.012, 0.04, 0.038) as never;
  material.roughnessNode = float(0.05) as never;
  material.metalnessNode = float(0) as never;
  material.opacityNode = min(mix(float(0.17), 0.85, mirror), 0.85) as never;
  return material;
}
