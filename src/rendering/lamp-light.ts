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
  max,
  mix,
  normalWorld,
  positionWorld,
  smoothstep,
  texture,
  uniform,
  vec3,
} from 'three/tsl';
import type { CityPlan } from '../world/plan/plan.ts';
import { TERRAIN_HALF } from '../world/plan/layout.ts';
import { CELL, SIDE } from '../world/plan/raster.ts';
import { bakeLampLight } from '../world/street/lamps.ts';
import { fieldsAt } from './terrain.ts';

/**
 * The light of all street lamps at once. It is baked into a map of the city, so that thousands of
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

class LampLightNode extends AnalyticLightNode<LampLight> {
  static get type(): string {
    return 'LampLightNode';
  }

  override setup(builder: NodeBuilder): undefined {
    const { map, fields, awake, dusk, strength } = this.light as LampLight;
    const place = positionWorld.xz;
    const pool = texture(map, place.add(TERRAIN_HALF + CELL / 2).div(SIDE * CELL)).r;
    const above = positionWorld.y.sub(fieldsAt(fields, place).z);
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
    return undefined;
  }
}

LampLight.registerNode(LampLightNode as never);
