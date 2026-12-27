import { DataTexture, LinearFilter, RedFormat, UnsignedByteType, type Node } from 'three/webgpu';
import { float, positionWorld, texture } from 'three/tsl';
import { BLOOM_SIDE, type BloomField } from '../gameplay/bloom.ts';
import { TERRAIN_HALF } from '../world/plan/layout.ts';

/** Makes the bloom map available to all materials. */
export class BloomTexture {
  readonly texture: DataTexture;
  private readonly field: BloomField;
  private version = -1;

  constructor(field: BloomField) {
    this.field = field;
    this.texture = new DataTexture(field.data, BLOOM_SIDE, BLOOM_SIDE, RedFormat, UnsignedByteType);
    this.texture.minFilter = this.texture.magFilter = LinearFilter;
  }

  /** Bloom at the shaded point, from 0 to 1. */
  node(): Node<'float'> {
    return texture(this.texture, positionWorld.xz.div(2 * TERRAIN_HALF).add(0.5)).r;
  }

  /** Bloom at any place. Also works in the vertex stage. */
  at(place: Node<'vec2'>): Node<'float'> {
    return texture(this.texture, place.div(2 * TERRAIN_HALF).add(0.5)).level(float(0)).r;
  }

  update(): void {
    if (this.version === this.field.version) return;
    this.version = this.field.version;
    this.texture.needsUpdate = true;
  }
}
