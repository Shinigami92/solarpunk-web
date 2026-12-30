import {
  AnalyticLightNode,
  DataTexture,
  Light,
  LinearFilter,
  RGFormat,
  UnsignedByteType,
  type Node,
  type NodeBuilder,
} from 'three/webgpu';
import {
  exp,
  floor,
  fract,
  float,
  If,
  max,
  mix,
  normalWorld,
  positionWorld,
  pow,
  select,
  sin,
  smoothstep,
  texture,
  time,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import type { CityPlan } from '../world/plan/plan.ts';
import { TERRAIN_HALF } from '../world/plan/layout.ts';
import { CELL, SIDE } from '../world/plan/raster.ts';
import { bakeLampLight } from '../world/street/lamps.ts';
import { rainCover } from './cloud-shade.ts';
import { fieldsAt } from './paving.ts';

/**
 * The light of all street lamps and windows at once, and that of the water. It is baked into a map
 * of the city, so that thousands of lamps cost one texture lookup.
 */
export class LampLight extends Light {
  readonly map: DataTexture;
  readonly fields: DataTexture;
  readonly awake: Node<'float'>;
  readonly dusk: Node<'float'>;
  readonly strength = uniform(1);

  constructor(
    { lamps, lots, furniture }: Pick<CityPlan, 'lamps' | 'lots' | 'furniture'>,
    fields: DataTexture,
    awake: Node<'float'>,
    dusk: Node<'float'>,
  ) {
    super(0xffffff, 1);
    this.fields = fields;
    this.awake = awake;
    this.dusk = dusk;
    const garlands = furniture.filter(({ kind }) => kind === 'garland');
    // Apart from each other, because the windows of a street add up to one long bright band, in
    // which the pools below the lamps would drown.
    const pools = bakeLampLight(lamps);
    const rooms = bakeLampLight([], lots, garlands);
    const data = new Uint8Array(SIDE * SIDE * 2);
    for (let i = 0; i < SIDE * SIDE; i++) {
      data[i * 2] = pools[i]!;
      data[i * 2 + 1] = rooms[i]!;
    }
    this.map = new DataTexture(data, SIDE, SIDE, RGFormat, UnsignedByteType);
    this.map.unpackAlignment = 1;
    this.map.minFilter = this.map.magFilter = LinearFilter;
    this.map.needsUpdate = true;
  }

  override dispose(): void {
    super.dispose();
    this.map.dispose();
  }
}

/** The net of bright lines that small waves draw with sunlight. */
export const waterNet = (place: Node<'vec2'>): Node<'float'> => {
  const q = place.mul(1.25);
  const t = time.mul(0.8);
  const x = sin(q.y.mul(1.31).add(t)).add(sin(q.x.mul(0.73).sub(t.mul(0.62))));
  const y = sin(q.x.mul(1.17).sub(t.mul(0.9))).add(sin(q.y.mul(0.83).add(t.mul(0.71))));
  const fold = sin(q.x.mul(1.9).add(x.mul(1.15)))
    .add(sin(q.y.mul(1.7).add(y.mul(1.15))))
    .abs()
    .mul(0.5);
  // There is none below rain clouds.
  return pow(fold.oneMinus(), 7).mul(rainCover.oneMinus());
};

/** Direction of the sunlight that comes back from the glass of the towers. */
const MIRRORED = [0.52, 0.64, -0.565] as const;

/**
 * Sunlight that glass towers throw into the shaded streets: soft rows of window panes, a little
 * crooked because no pane is quite flat.
 */
const paneLight = (): Node<'float'> => {
  const [mx, my, mz] = MIRRORED;
  const flat = Math.hypot(mx, mz);
  const { x, y, z } = positionWorld;
  // Two axes across the light.
  const u = x.mul(mz / flat).sub(z.mul(mx / flat));
  const v = y
    .mul(flat)
    .sub(x.mul((mx * my) / flat))
    .sub(z.mul((mz * my) / flat));
  const bend = vec2(sin(v.mul(1.7).add(u.mul(0.6))), sin(u.mul(1.3).sub(v.mul(0.8)))).mul(0.06);
  const cell = vec2(u.div(1.9), v.div(1.35)).add(bend);
  const inPane = fract(cell).sub(0.5).abs();
  const pane = smoothstep(0.46, 0.3, inPane.x).mul(smoothstep(0.47, 0.27, inPane.y));
  const id = floor(cell);
  const glow = fract(sin(id.x.mul(12.9898).add(id.y.mul(78.233))).mul(4375.85))
    .mul(0.8)
    .add(0.35);
  // Only some facades stand right, so the light comes in patches.
  const patch = sin(u.mul(0.071).add(sin(v.mul(0.053)).mul(1.9))).add(
    sin(v.mul(0.087).add(sin(u.mul(0.031)).mul(2.3))),
  );
  return pane
    .mul(0.7)
    .add(0.3)
    .mul(glow)
    .mul(smoothstep(0.55, 1.15, patch));
};

class LampLightNode extends AnalyticLightNode<LampLight> {
  static get type(): string {
    return 'LampLightNode';
  }

  override setup(builder: NodeBuilder): undefined {
    const { map, fields, awake, dusk, strength } = this.light as LampLight;
    const place = positionWorld.xz;
    const lit = texture(map, place.add(TERRAIN_HALF + CELL / 2).div(SIDE * CELL)).toVar();
    const field = fieldsAt(fields, place).toVar();
    const above = positionWorld.y.sub(field.z);
    // Bright below the leaves of the lamps, fading out above them.
    const height = exp(max(above.sub(3.4), 0).div(-2.6));
    const facing = mix(float(0.42), float(1), normalWorld.y.mul(0.5).add(0.5));
    const evening = smoothstep(0.35, 0.95, dusk).toVar();
    // Streets lie deep between the houses. The pink of the evening sky hardly gets down to them, so
    // the ground between the lamps is blue. Occlusion is the only way to dim the light of the sky
    // from here. It also dims what is added below, so that is divided by it.
    const deep = exp(max(above.sub(1.5), 0).div(-6))
      // Meadows and the beach lie open below the sky and keep its colours.
      .mul(smoothstep(16, 4, field.x))
      .mul(evening)
      // In the rooms of open houses the lamps win against the blue of the street.
      .mul(smoothstep(0.99, 0.9, lit.g))
      .toVar();
    const sky = mix(float(1), 0.44, deep).toVar();
    // Bright pools below the lamps, and a little light from the windows along the houses.
    const irradiance = vec3(1, 0.55, 0.2)
      .mul(pow(lit.r, 2).mul(30))
      .add(vec3(1, 0.6, 0.32).mul(pow(lit.g, 1.5).mul(1.6)))
      .add(
        vec3(1, 0.66, 0.38)
          .mul(smoothstep(0.92, 1, lit.g))
          .mul(1.6),
      )
      .mul(height)
      .mul(facing)
      .mul(mix(0.6, 1.05, awake))
      .mul(evening)
      .mul(strength)
      .add(vec3(0.21, 0.5, 1.05).mul(deep).mul(facing));
    const { irradiance: total, ambientOcclusion } = (
      builder as unknown as {
        context: {
          irradiance: { addAssign(value: Node): void };
          ambientOcclusion: { mulAssign(value: Node): void };
        };
      }
    ).context;
    ambientOcclusion.mulAssign(sky);
    total.addAssign(irradiance.div(sky));
    // By day, the towers of the centre send some sun into the streets below.
    const tall = smoothstep(560, 330, place.length())
      .mul(smoothstep(0.55, 0.1, dusk))
      .mul(rainCover.oneMinus())
      .toVar();
    If(tall.greaterThan(0.01), () => {
      const towards = max(normalWorld.dot(vec3(...MIRRORED)), 0);
      total.addAssign(vec3(1, 0.86, 0.62).mul(paneLight()).mul(towards).mul(tall).mul(4.4));
    });
    // By day, light from the water dances on its bed, on quay walls and below the bridges.
    If(field.y.lessThan(1.5).and(positionWorld.y.lessThan(3.6)), () => {
      const { x, y, z } = positionWorld;
      const level = y.lessThan(0);
      const spot = select(
        level.or(normalWorld.y.lessThan(-0.5)),
        place,
        vec2(x.add(z), y.mul(1.7)),
      );
      const fade = select(level, exp(y.mul(0.7)), exp(y.div(-1.5)).mul(0.62)).mul(
        select(level, float(1), smoothstep(0.7, 0.3, normalWorld.y)),
      );
      total.addAssign(
        vec3(1, 0.93, 0.74)
          .mul(waterNet(spot))
          .mul(fade)
          .mul(smoothstep(0.6, 0, dusk))
          .mul(2.4),
      );
    });
    return undefined;
  }
}

LampLight.registerNode(LampLightNode as never);
