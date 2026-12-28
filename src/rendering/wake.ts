import {
  distance,
  exp,
  float,
  If,
  Loop,
  max,
  smoothstep,
  uniform,
  uniformArray,
  vec2,
} from 'three/tsl';
import { Vector2, Vector4, type Node } from 'three/webgpu';

/** Rings that are visible at the same time. */
const RINGS = 12;
/** Metres per second, and seconds until a ring has calmed down. */
const SPEED = 0.85;
const LIFE = 3.6;
const REACH = SPEED * LIFE + 1;

/** Somebody who may disturb the water. */
export interface Swimmer {
  x: number;
  y: number;
  z: number;
}

/** Rings that run over the water around a swimmer. */
export class Wake {
  // Place, time of birth and strength of each ring
  private readonly rings = Array.from({ length: RINGS }, () => new Vector4(0, 0, -100, 0));
  private readonly data = uniformArray(this.rings, 'vec4');
  private readonly middle = uniform(new Vector2(1e6, 0));
  private readonly now = uniform(0);
  private next = 0;
  private lastX = 0;
  private lastZ = 0;
  private rest = 0;
  private above = true;

  /** Slope that the rings add to the surface. Only pixels near the swimmer pay for it. */
  slope(place: Node<'vec2'>): Node<'vec2'> {
    const sum = vec2(0).toVar();
    If(distance(place, this.middle).lessThan(REACH + 3), () => {
      Loop(RINGS, ({ i }: { i: Node<'int'> }) => {
        const ring = this.data.element(i) as unknown as Node<'vec4'>;
        const age = this.now.sub(ring.z).toVar();
        const away = place.sub(ring.xy).toVar();
        const far = max(away.length(), 0.001).toVar();
        const behind = far.sub(age.mul(SPEED)).toVar();
        // A few crests that get wider and lower on their way
        const width = age.mul(0.09).add(0.16);
        const packet = exp(behind.div(width).pow(2).negate());
        const calm = smoothstep(LIFE, 0.4, age).mul(smoothstep(0, 0.12, age));
        const height = behind.mul(float(19).sub(age.mul(2))).cos();
        sum.addAssign(away.div(far).mul(height.mul(packet).mul(calm).mul(ring.w)));
      });
    });
    return sum as unknown as Node<'vec2'>;
  }

  private ring(x: number, z: number, strength: number): void {
    this.rings[this.next]!.set(x, z, this.now.value, strength);
    this.next = (this.next + 1) % RINGS;
    this.lastX = x;
    this.lastZ = z;
    this.rest = 0;
  }

  /** `y` belongs to the feet. Whoever wades makes rings as well, a diver doesn't. */
  update(delta: number, { x, y, z }: Swimmer, mode: string, diving: boolean): void {
    this.now.value += delta;
    this.rest += delta;
    const touches = (mode === 'swim' || mode === 'walk') && !diving && y < 0.02 && y > -1.6;
    if (touches) {
      this.middle.value.set(x, z);
      const way = Math.hypot(x - this.lastX, z - this.lastZ);
      if (this.above) this.ring(x, z, 0.17);
      else if (way > 0.55)
        this.ring(x, z, Math.min(0.1, 0.035 + (way / Math.max(this.rest, 0.1)) * 0.018));
      else if (this.rest > 1.3) this.ring(x, z, 0.035);
    }
    this.above = !touches;
  }
}
