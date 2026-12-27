import {
  AnalyticLightNode,
  DataTexture,
  Light,
  LinearFilter,
  RedFormat,
  UnsignedByteType,
  type Node,
  type NodeBuilder,
} from 'three/webgpu';
import {
  exp,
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
import { fieldsAt } from './terrain.ts';

/**
 * The light of all street lamps and windows at once, and that of the water. It is baked into a map of the city, so that thousands of
 * lamps cost one texture lookup.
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
    this.map = new DataTexture(
      bakeLampLight(lamps, lots, garlands),
      SIDE,
      SIDE,
      RedFormat,
      UnsignedByteType,
    );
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
const waterNet = (place: Node<'vec2'>): Node<'float'> => {
  const q = place.mul(1.25);
  const t = time.mul(0.8);
  const x = sin(q.y.mul(1.31).add(t)).add(sin(q.x.mul(0.73).sub(t.mul(0.62))));
  const y = sin(q.x.mul(1.17).sub(t.mul(0.9))).add(sin(q.y.mul(0.83).add(t.mul(0.71))));
  const fold = sin(q.x.mul(1.9).add(x.mul(1.15)))
    .add(sin(q.y.mul(1.7).add(y.mul(1.15))))
    .abs()
    .mul(0.5);
  return pow(fold.oneMinus(), 7);
};

class LampLightNode extends AnalyticLightNode<LampLight> {
  static get type(): string {
    return 'LampLightNode';
  }

  override setup(builder: NodeBuilder): undefined {
    const { map, fields, awake, dusk, strength } = this.light as LampLight;
    const place = positionWorld.xz;
    const pool = texture(map, place.add(TERRAIN_HALF + CELL / 2).div(SIDE * CELL)).r;
    const field = fieldsAt(fields, place).toVar();
    const above = positionWorld.y.sub(field.z);
    // Bright below the leaves of the lamps, fading out above them.
    const height = exp(max(above.sub(3.4), 0).div(-2.6));
    const facing = mix(float(0.42), float(1), normalWorld.y.mul(0.5).add(0.5));
    const irradiance = vec3(1, 0.64, 0.32)
      .mul(pool.mul(pool.add(0.35)))
      .mul(height)
      .mul(facing)
      .mul(mix(0.35, 1, awake))
      .mul(smoothstep(0.35, 0.95, dusk))
      .mul(strength)
      .mul(5.6);
    const { irradiance: total } = (
      builder as unknown as { context: { irradiance: { addAssign(value: Node): void } } }
    ).context;
    total.addAssign(irradiance);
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
          .mul(5.5),
      );
    });
    return undefined;
  }
}

LampLight.registerNode(LampLightNode as never);
