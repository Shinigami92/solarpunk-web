import { Fn, If, dot, exp, float, max, mix, pow, smoothstep, uniform, vec2, vec3 } from 'three/tsl';
import { Color, Vector2, type Node } from 'three/webgpu';
import { lerp, smoothstep as ease } from '../../world/random.ts';
import { CELLS, noise4 } from '../noise-map.ts';

/** The clouds come from the sea in the south, a little across the wind. */
const FROM_SEA = new Vector2(0.24, 0.971);
/** They leave with the wind, away from the sun and towards the rainbow. */
const WITH_WIND = new Vector2(0.86, 0.51);
/** Place of the front on its way over the sky, when nothing or all of it is covered. */
const AWAY = 5.2;
/** Texels of the noise per cell. */
const TEXELS = 512 / CELLS;

/** Noise in a level of detail that fits its size in the picture. */
const layer = (place: Node<'vec2'>, footprint: Node<'float'>): Node<'vec4'> =>
  (noise4(place) as unknown as { level(level: Node<'float'>): Node<'vec4'> }).level(
    footprint.mul(TEXELS).max(1).log2(),
  );

/** Grey rain clouds that slide over the sky behind a ragged front. Costs one comparison when dry. */
export class RainDeck {
  private readonly amount = uniform(0);
  private readonly edge = uniform(AWAY);
  private readonly axis = uniform(FROM_SEA.clone());
  private readonly drift = uniform(new Vector2());
  private readonly light = uniform(new Color());
  private readonly shade = uniform(new Color());
  private readonly lining = uniform(new Color());

  /**
   * Puts the clouds in front of a sky. `pixel` is the size of a pixel in radians. Skies that don't
   * go through the grading of the picture need more light, which is `gain`.
   */
  over(
    sky: Node<'vec3'>,
    view: Node<'vec3'>,
    sun: Node<'vec3'>,
    { pixel = 0.0009, gain = 1 } = {},
  ): Node<'vec3'> {
    return Fn(() => {
      const color = vec3(sky).toVar();
      If(this.amount.greaterThan(0), () => {
        const up = max(view.y, 0).toVar();
        // A curved ceiling, so that the horizon stays at a finite distance.
        const depth = up.add(0.13).toVar();
        const place = view.xz.div(depth).mul(0.5).add(this.drift).toVar();
        const size = float(pixel * 0.5)
          .div(depth.mul(depth))
          .toVar();
        const wide = layer(place.mul(0.42), size.mul(0.42)).toVar();
        const warp = wide.xy.mul(0.4).toVar();
        const middle = place.mul(1.15).add(warp).toVar();
        const large = layer(middle, size.mul(1.15)).toVar();
        const small = layer(
          place.mul(3.1).add(warp).add(large.xy.mul(0.32)),
          size.mul(3.1),
        ).toVar();
        const fine = layer(place.mul(8.3).add(small.xy.mul(0.45)), size.mul(8.3)).toVar();
        // Billows hang down as round bellies with sharp creases between them.
        const belly = small.z.abs().mul(-0.6).add(fine.z.abs().mul(-0.34)).toVar();
        const thick = wide.z.mul(0.7).add(large.z.mul(0.55)).add(belly).toVar();

        const flat = view.xz.div(up.add(0.3));
        // Below the horizon there is only haze. Clouds would be drawn out into bars there.
        const high = smoothstep(0.004, 0.075, up).toVar();
        const front = dot(flat, this.axis)
          .sub(this.edge)
          .add(mix(float(0.1), thick.mul(2.1), high))
          .toVar();
        const cover = smoothstep(-0.28, 0.42, front).toVar();
        If(cover.greaterThan(0), () => {
          // Light comes from the side of the sun, so each belly has a bright and a dark half.
          const side = vec2(sun.x, sun.z);
          const beside = layer(middle.add(side.mul(0.2)), size.mul(1.15)).z;
          const relief = large.z.sub(beside).mul(1.2).add(belly.mul(0.85)).toVar();
          const tone = smoothstep(-0.55, 0.42, thick);
          const gray = mix(this.light, this.shade, tone).mul(relief.add(1.08).max(0.4)).toVar();
          // The rim of the front is thin and glows, most of all close to the sun.
          const angle = max(dot(view, sun), 0);
          const thin = smoothstep(1.5, 0.1, front);
          gray.addAssign(this.lining.mul(thin).mul(pow(angle, 3).mul(1.6).add(0.32)));
          // Low above the horizon it rains already. Curtains of rain hang there.
          const curtain = exp(up.mul(-7)).toVar();
          const falls = noise4(vec2(flat.x.mul(2.3).sub(flat.y.mul(1.9)), up.mul(1.4))).x;
          gray.assign(
            mix(
              gray,
              mix(this.light, this.shade, mix(float(0.12), falls.mul(0.5), high).add(0.36)),
              curtain.mul(0.86),
            ),
          );
          // The clouds are thin enough for a glow around the place of the sun.
          gray.addAssign(
            this.lining
              .mul(pow(angle, 4))
              .mul(exp(up.mul(-3.2)))
              .mul(0.85),
          );
          color.assign(mix(color, gray.mul(gain), cover));
        });
      });
      return color;
    })() as unknown as Node<'vec3'>;
  }

  /** `leaving` tells whether the sky opens in the direction of the wind. */
  update(overcast: number, leaving: boolean, dusk: number, time: number): void {
    this.amount.value = overcast;
    if (overcast === 0) return;
    // The sun side opens at once, and the clouds behind the rainbow stay for a while.
    const share = leaving
      ? overcast > 0.8
        ? 0.55 + (overcast - 0.8) * 2.25
        : overcast * 0.69
      : overcast;
    this.edge.value = lerp(AWAY, -AWAY, share);
    this.axis.value.copy(leaving ? WITH_WIND : FROM_SEA);
    this.drift.value.set(time * -0.0085, time * -0.005);
    const evening = ease(0.25, 0.85, dusk);
    const night = ease(0.72, 1, dusk);
    const mixed = (color: Color, day: number[], low: number[], late: number[]): void => {
      const [r, g, b] = [0, 1, 2].map((i) =>
        lerp(lerp(day[i]!, low[i]!, evening), late[i]!, night),
      ) as [number, number, number];
      color.setRGB(r, g, b);
    };
    mixed(this.light.value, [0.64, 0.685, 0.735], [0.47, 0.4, 0.43], [0.075, 0.085, 0.14]);
    mixed(this.shade.value, [0.3, 0.345, 0.405], [0.2, 0.185, 0.24], [0.026, 0.032, 0.06]);
    mixed(this.lining.value, [0.3, 0.275, 0.235], [0.42, 0.2, 0.12], [0.03, 0.02, 0.03]);
  }
}
