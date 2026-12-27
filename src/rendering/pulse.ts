import { exp, float, Fn, If, length, positionWorld, renderGroup, uniform, vec4 } from 'three/tsl';
import { Color, Vector4, type Node } from 'three/webgpu';

const SLOTS = 3;
/** Metres that a wave glows behind its front. */
const TAIL = 38;

interface Slot {
  /** Centre, radius and strength. */
  readonly wave: { value: Vector4 };
  readonly color: { value: Color };
  time: number;
  duration: number;
  reach: number;
  power: number;
}

/** Waves of light that run over streets, houses and trees when a part of the city wakes up. */
export class CityPulse {
  private readonly slots: Slot[] = [];
  private readonly nodes: { wave: Node<'vec4'>; color: Node<'color'> }[] = [];
  /** Lets the shader skip everything while no wave is running. */
  private readonly active = uniform(0).setGroup(renderGroup);

  constructor() {
    for (let i = 0; i < SLOTS; i++) {
      // Chunks that never change only read values that all objects share.
      const wave = uniform(new Vector4()).setGroup(renderGroup);
      const color = uniform(new Color()).setGroup(renderGroup);
      this.nodes.push({ wave, color });
      this.slots.push({ wave, color, time: 0, duration: 0, reach: 0, power: 0 });
    }
  }

  /** Adds the waves to the finished colour of a surface. */
  over(surface: Node<'vec4'>): Node<'vec4'> {
    return Fn(() => {
      const color = surface.toVar();
      If(this.active.greaterThan(0.5), () => {
        for (const { wave, color: tint } of this.nodes) {
          const ahead = length(positionWorld.xz.sub(wave.xy)).sub(wave.z).toVar();
          const front = ahead.div(-2.2).add(1).clamp(0, 1);
          const glow = front
            .mul(exp(ahead.min(0).div(wave.z.mul(0.22).clamp(5, TAIL))))
            .mul(0.55)
            .add(exp(ahead.div(3).pow(2).negate()).mul(0.9))
            .mul(wave.w)
            .toVar();
          color.rgb.mulAssign((tint as unknown as Node<'vec3'>).mul(glow.mul(1.5)).add(1));
          color.rgb.addAssign((tint as unknown as Node<'vec3'>).mul(glow.mul(0.42)));
        }
      });
      return vec4(color.rgb, float(color.a));
    })() as unknown as Node<'vec4'>;
  }

  /** Sends a wave from a place. The oldest one gives way when all are in use. */
  send(x: number, z: number, color: number, reach: number, duration: number, power = 1): void {
    const slot = this.slots.reduce((a, b) => (a.duration - a.time <= b.duration - b.time ? a : b));
    slot.wave.value.set(x, z, 0, 0);
    slot.color.value.set(color);
    Object.assign(slot, { time: 0, duration, reach, power });
  }

  update(delta: number): void {
    let active = 0;
    for (const slot of this.slots) {
      if (slot.time >= slot.duration) {
        slot.wave.value.w = 0;
        continue;
      }
      active = 1;
      slot.time += delta;
      const t = Math.min(1, slot.time / slot.duration);
      // Wide waves start slowly, so that one sees them leave.
      slot.wave.value.z = slot.reach * t ** (slot.reach > 300 ? 1.7 : 0.8);
      slot.wave.value.w = slot.power * Math.min(1, t * 12) * (1 - t) ** 0.6;
    }
    this.active.value = active;
  }
}
