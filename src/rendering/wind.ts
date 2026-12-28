import { Fn, positionWorld, sin, uniform, vec2, vec3 } from 'three/tsl';
import { Vector2, type Node } from 'three/webgpu';

/** The one wind of the city. Plants, cloth, particles, water and sound all follow it. */
export const windTime = uniform(0);
/** Time of the last frame, for things that report their motion. */
export const windBefore = uniform(0);
export const windDirection = uniform(new Vector2(0.86, 0.51));
/** 0 is still air, 1 a fresh breeze. */
export const windStrength = uniform(0.55);

/** Slow gusts that travel across the city. From about 0.2 to 1. */
export const gust = Fn(([place]: [Node<'vec2'>]) => {
  const along = place.dot(windDirection);
  const across = place.dot(vec2(windDirection.y.negate(), windDirection.x));
  const wave = sin(
    along
      .mul(0.045)
      .sub(windTime.mul(1.15))
      .add(sin(across.mul(0.031)).mul(1.7)),
  );
  const ripple = sin(along.mul(0.21).sub(windTime.mul(2.6)).add(across.mul(0.13)));
  return wave.mul(0.3).add(ripple.mul(0.1)).add(0.6);
});

/**
 * Offset in world space for something that bends in the wind.
 * `bend` is 0 at the root and 1 at the tip, `flutter` is the share of fast small movement and
 * `phase` differs from plant to plant.
 */
export const sway = Fn(([bend, flutter, phase]: [Node<'float'>, Node<'float'>, Node<'float'>]) => {
  const strength = gust(positionWorld.xz).mul(windStrength);
  const slow = sin(windTime.mul(1.7).add(phase.mul(6.28)))
    .mul(0.25)
    .add(0.75);
  const fast = sin(windTime.mul(7.3).add(phase.mul(31)).add(positionWorld.x.mul(2.1)));
  const push = bend.mul(bend).mul(strength).mul(slow);
  const shake = fast.mul(flutter).mul(strength).mul(0.06);
  return vec3(
    windDirection.x.mul(push).add(shake),
    push.mul(push).mul(-0.35).add(shake.mul(0.5)),
    windDirection.y.mul(push).add(shake.mul(0.7)),
  );
});

/** Call once per frame. */
export function updateWind(delta: number): void {
  windBefore.value = windTime.value;
  windTime.value += delta;
}
