import {
  Fn,
  If,
  cameraPosition,
  dot,
  float,
  floor,
  fract,
  int,
  mat4,
  mix,
  normalWorldGeometry,
  positionWorld,
  select,
  sin,
  smoothstep,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { BED_HEIGHT, LEDGE_SHARE } from '../world/vegetation/ledges.ts';
import { noise4, wallPlace } from './noise-map.ts';

export interface RockBeds {
  /** Where to read the texture of the rock. Every block shows another part of it. */
  uv: Node<'vec2'>;
  /** The same without the blocks, for earth. */
  flat: Node<'vec2'>;
  /** Factor for the colour of the stone. */
  tone: Node<'vec3'>;
  /** Share of moss and grass. */
  moss: Node<'float'>;
  /** Light that reaches the joints and the feet of the beds. */
  shade: Node<'float'>;
  /** Turns the normal of a texture into an offset for the normal of the slope. */
  relief(normal: Node<'vec3'>): Node<'vec3'>;
}

const random = (value: Node<'float'>): Node<'float'> => fract(sin(value).mul(43758.547));

/**
 * The rock of steep banks. A slope has only one vertex every two metres, so its beds, ledges and
 * joints are drawn here. They come from formulas and not from a texture, so they stay sharp close
 * to the eye. `medium` is noise in cells of about six metres.
 * `share` is how much rock there is. Nothing is computed where it is 0, as on all level ground.
 */
export function rockBeds(medium: Node<'vec4'>, share: Node<'float'>): RockBeds {
  const { x, y, z } = positionWorld;
  const up = normalWorldGeometry;
  const across = up.x.abs().greaterThan(up.z.abs());
  const along = select(across, z, x);
  const side = select(across, vec3(0, 0, 1), vec3(1, 0, 0));
  // On level ground there is no way up. Its length is 0 then, and normalize() would give NaN, which
  // stays NaN even where the rock has no share in the ground.
  const upwards = vec3(0, 1, 0).sub(up.mul(up.y));
  const rise = upwards.div(upwards.length().max(0.001));

  // A function can only return one value, so all results travel in the columns of a matrix.
  const all = Fn(() => {
    const result = mat4(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0).toVar();
    If(share.greaterThan(0), () => {
      const pixel = positionWorld.sub(cameraPosition).length().mul(0.0009).toVar();
      const rugged = noise4(wallPlace(vec3(x, y, z)).mul(1.35)).toVar();
      const fine = noise4(vec2(along, y.mul(1.2)).mul(7)).toVar();

      // Must match `bedAt`.
      const level = y
        .div(BED_HEIGHT)
        .add(sin(y.mul(1.55).add(x.mul(0.043)).sub(z.mul(0.037))).mul(0.26))
        .add(sin(x.mul(0.071).add(sin(z.mul(0.043)).mul(1.3))).mul(0.55))
        .add(sin(z.mul(0.093).add(x.mul(0.031))).mul(0.35))
        .add(sin(x.mul(0.61).add(z.mul(0.47))).mul(0.1))
        .add(rugged.x.mul(0.16))
        .add(fine.x.mul(0.025))
        .toVar();
      const bed = floor(level).toVar();
      const high = level.sub(bed).toVar();
      const own = random(bed.mul(12.9898)).toVar();
      const width = mix(0.8, 2.3, own).toVar();
      const row = along
        .div(width)
        .add(own.mul(17))
        .add(rugged.y.mul(0.22))
        .add(fine.y.mul(0.03))
        .toVar();
      const block = floor(row).toVar();
      const within = row.sub(block).toVar();
      const chance = random(bed.mul(78.233).add(block.mul(37.719))).toVar();

      // Distances to the joints in metres.
      const beside = within.min(within.oneMinus()).mul(width);
      const above = high.mul(BED_HEIGHT);
      const thin = pixel.add(0.012);
      const joint = smoothstep(thin.mul(2.2), thin.mul(0.6), beside)
        .mul(smoothstep(0.12, 0.3, chance))
        .mul(smoothstep(0.03, 0.012, pixel).mul(0.6).add(0.4))
        .toVar();
      const foot = smoothstep(0.3, 0.02, above).toVar();
      const seam = smoothstep(thin.mul(3), thin, above).toVar();
      // Here and there a ledge has broken off.
      const lip = float(1 - LEDGE_SHARE)
        .add(rugged.z.mul(0.14))
        .add(chance.sub(0.5).mul(0.14))
        .add(smoothstep(0.02, 0.34, medium.z.add(own.sub(0.5).mul(0.5))).mul(LEDGE_SHARE * 1.1))
        .toVar();
      const ledge = smoothstep(lip, lip.add(0.05), high).toVar();
      // Rain wears the edges, so they are brighter.
      const edge = smoothstep(0.09, 0.01, high.sub(lip).abs());

      // Moss lies on the ledges, hangs over their edges and fills the joints.
      const strands = noise4(vec2(along.mul(2.6), y.mul(0.55))).x;
      const hanging = smoothstep(lip.sub(0.5), lip, high).mul(strands.mul(1.5).add(0.45));
      const damp = medium.x.mul(1.5).add(rugged.w.mul(0.6)).add(fine.z.mul(0.35)).sub(0.06);
      const moss = smoothstep(
        0.42,
        0.62,
        ledge
          .mul(0.62)
          .add(hanging.mul(0.42))
          .add(joint.mul(0.25))
          .add(foot.mul(0.2))
          .add(damp.mul(0.75)),
      )
        .mul(seam.oneMinus())
        .toVar();

      const warm = mix(
        vec3(0.78, 0.8, 0.76),
        vec3(1.14, 1.02, 0.86),
        own.mul(0.55).add(chance.mul(0.45)),
      );
      const tone = warm
        .mul(fine.w.mul(0.22).add(1))
        .mul(edge.mul(0.28).add(1))
        .mul(mix(float(1), 0.24, joint.max(seam)));
      const shade = mix(float(1), 0.42, foot.mul(0.75).max(joint)).toVar();

      const face = rise.mul(-0.5).add(side.mul(chance.sub(0.5).mul(0.6)));
      const top = vec3(0, 1, 0).sub(up).mul(0.9);
      result.assign(
        mat4(
          vec4(along.add(own.mul(9.7)).add(chance.mul(3.1)), y.mul(1.15), moss, shade),
          vec4(tone, 0),
          vec4(mix(face, top, ledge), 0),
          vec4(fine.y.mul(0.35), fine.z.mul(0.35), 0, 0),
        ),
      );
    });
    return result;
  })().toVar();
  const columns = all as unknown as { element(index: Node<'int'>): Node<'vec4'> };
  const column = (index: number): Node<'vec4'> => columns.element(int(index));
  const [place, tone, shape, rough] = [column(0), column(1), column(2), column(3)];

  return {
    uv: place.xy,
    flat: vec2(along, y.mul(1.15)).mul(0.62),
    tone: tone.xyz,
    moss: place.z,
    shade: place.w,
    relief: (normal) => {
      const bumps = side
        .mul(normal.x.add(rough.x))
        .add(rise.mul(normal.y.add(rough.y)))
        .mul(1.1);
      return shape.xyz.add(bumps).sub(up.mul(dot(up, bumps)));
    },
  };
}
