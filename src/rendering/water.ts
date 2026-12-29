import {
  Fn,
  If,
  Loop,
  Break,
  abs,
  cameraFar,
  cameraNear,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  dot,
  exp,
  float,
  fract,
  getScreenPosition,
  interleavedGradientNoise,
  max,
  mix,
  normalize,
  perspectiveDepthToViewZ,
  positionView,
  positionWorld,
  pow,
  reflect,
  screenCoordinate,
  screenUV,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  viewportSharedTexture,
} from 'three/tsl';
import {
  NodeUpdateType,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
  type Node,
} from 'three/webgpu';
import { TERRAIN_HALF } from '../world/plan/layout.ts';
import { Random } from '../world/random.ts';
import type { Atmosphere } from './atmosphere.ts';
import { breakers, offShore } from './surf.ts';
import type { Wake } from './wake.ts';
import { pictureCopy, rainFall, rainRings } from './weather/ripples.ts';
import { windStrength, windTime } from './wind.ts';

const SIZE = 256;
/** Metres up to which rings of rain drops can be seen. */
const RAIN_RINGS = 30;

/** How much farther the sea is visible. It grows with the height of the climber at the harbour. */
export const seaReach = uniform(1);

/** Tileable slopes of many small waves that run in all directions, stronger along the wind. */
function createRipples(): DataTexture {
  const random = new Random(77);
  const waves = Array.from({ length: 46 }, () => {
    const length = 2 + Math.floor(random.next() ** 1.6 * 26);
    const angle = random.next() * Math.PI * 2;
    return {
      x: Math.round(Math.cos(angle) * length),
      y: Math.round(Math.sin(angle) * length),
      phase: random.next() * Math.PI * 2,
      height: 1 / (2 + length) ** 0.9,
    };
  });
  const slopes = new Float32Array(SIZE * SIZE * 2);
  let peak = 0;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let sx = 0;
      let sy = 0;
      for (const wave of waves) {
        const turn = ((wave.x * x + wave.y * y) / SIZE) * Math.PI * 2 + wave.phase;
        // Sharper crests than a plain sine.
        const slope = Math.cos(turn) * Math.exp(Math.sin(turn) - 1) * 1.6 * wave.height;
        sx += slope * wave.x;
        sy += slope * wave.y;
      }
      const i = (y * SIZE + x) * 2;
      slopes[i] = sx;
      slopes[i + 1] = sy;
      peak = Math.max(peak, Math.abs(sx), Math.abs(sy));
    }
  }
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    data[i * 4] = Math.round((slopes[i * 2]! / peak) * 127 + 128);
    data[i * 4 + 1] = Math.round((slopes[i * 2 + 1]! / peak) * 127 + 128);
    data[i * 4 + 3] = 255;
  }
  const map = new DataTexture(data, SIZE, SIZE, RGBAFormat, UnsignedByteType);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

export interface WaterOptions {
  /** Steps of the screen space reflection, 0 reflects only the sky. */
  steps: number;
  /** Depth of everything solid. */
  depth: { sample(place: Node<'vec2'>): Node<'vec4'> };
  awake: Node<'float'>;
  /** Rings around the player. */
  wake: Wake;
}

/** One surface at height 0 for the river, the canals and the sea. */
export function createWater(
  atmosphere: Atmosphere,
  { steps, depth, awake, wake }: WaterOptions,
): Mesh {
  const ripples = createRipples();
  const material = new MeshBasicNodeMaterial();
  material.transparent = true;
  material.depthWrite = true;

  const waves = Fn(() => {
    const place = positionWorld.xz;
    const wave = (scale: number, x: number, y: number): Node<'vec2'> =>
      texture(ripples, place.div(scale).add(vec2(x, y).mul(windTime.div(scale))))
        .rg.sub(0.5)
        .mul(2);
    const far = positionView.z.negate();
    const small = wave(1.9, 0.21, 0.13).mul(smoothstep(60, 5, far));
    const middle = wave(6.3, -0.16, 0.32).mul(smoothstep(320, 30, far).mul(0.8).add(0.2));
    const large = wave(23, 0.42, 0.3);
    // The open sea in the south is rougher than the canals.
    const open = smoothstep(900, 1060, place.y);
    return small
      .mul(0.5)
      .add(middle.mul(0.7))
      .add(large.mul(mix(float(0.35), 1.6, open)))
      .mul(mix(float(0.055), 0.16, open))
      .mul(windStrength.mul(0.9).add(0.5));
  });

  const viewDepth = (place: Node<'vec2'>): Node<'float'> =>
    perspectiveDepthToViewZ(
      depth.sample(place).r,
      cameraNear,
      cameraFar,
    ) as unknown as Node<'float'>;
  let copied = false;
  const behind = (place: Node<'vec2'>): Node<'vec3'> => {
    const picture = viewportSharedTexture(place);
    // Every such node copies the whole picture before the water is drawn. One copy is enough.
    if (copied) picture.updateBeforeType = NodeUpdateType.NONE;
    else {
      const copy = picture.updateBefore.bind(picture);
      picture.updateBefore = (frame) =>
        frame.renderId === pictureCopy.render ? undefined : copy(frame);
    }
    copied = true;
    return (picture as unknown as Node<'vec4'>).rgb;
  };

  material.colorNode = Fn(() => {
    const surf = vec2(0).toVar();
    If(positionWorld.z.greaterThan(930).and(abs(positionWorld.x).lessThan(TERRAIN_HALF)), () => {
      surf.assign(breakers(positionWorld.xz));
    });
    const slope = waves().toVar();
    // In the evening a steep wave would mirror the dark sky above and look like ink.
    slope.y.addAssign(surf.x.mul(mix(float(1), 0.2, atmosphere.dusk)));
    slope.addAssign(wake.slope(positionWorld.xz));
    const near = smoothstep(RAIN_RINGS, RAIN_RINGS * 0.2, positionView.z.negate());
    If(rainFall.mul(near).greaterThan(0), () => {
      slope.addAssign(rainRings(positionWorld.xz, rainFall).mul(near).mul(0.13));
    });
    const normal = normalize(vec3(slope.x.negate(), 1, slope.y.negate())).toVar();
    const look = normalize(positionWorld.sub(cameraPosition)).toVar();
    const facing = max(dot(look.negate(), normal), 0.02).toVar();
    const fresnel = float(0.02)
      .add(pow(float(1).sub(facing), 5).mul(0.98))
      .toVar();

    // What lies below the surface, shifted by the waves.
    const surface = positionView.z.toVar();
    const shift = slope.mul(float(2.2).div(max(surface.negate(), 3)));
    const bent = screenUV.add(shift.mul(vec2(0.6, 1))).toVar();
    const bentDepth = viewDepth(bent).toVar();
    // Things in front of the water must not bleed into it.
    If(bentDepth.greaterThan(surface), () => {
      bent.assign(screenUV);
      bentDepth.assign(viewDepth(screenUV));
    });
    const path = max(surface.sub(bentDepth), 0).toVar();
    // From high above one sees where the shallow water of the map ends, so it gets deeper before.
    path.addAssign(
      smoothstep(TERRAIN_HALF - 230, TERRAIN_HALF - 10, max(abs(positionWorld.x), positionWorld.z))
        .mul(smoothstep(960, 1040, positionWorld.z))
        .mul(seaReach.sub(1).clamp(0, 1))
        .mul(40),
    );
    const absorption = mix(vec3(0.62, 0.42, 0.5), vec3(0.55, 0.13, 0.12), awake);
    const through = exp(absorption.mul(path).negate());
    const light = atmosphere.sunColor
      .mul(atmosphere.sunDirection.y)
      .mul(0.16)
      .add(atmosphere.radiance(vec3(0, 1, 0), float(6)).mul(0.6));
    const body = mix(vec3(0.075, 0.075, 0.04), vec3(0.018, 0.115, 0.108), awake).mul(light);
    const below = behind(bent)
      .mul(through)
      .add(body.mul(float(1).sub(exp(path.mul(-0.5)))))
      .toVar();

    // Reflection of the sky, replaced by the city where the ray hits something on screen.
    const mirror = reflect(look, normal).toVar();
    mirror.y.assign(abs(mirror.y).add(0.002));
    mirror.assign(normalize(mirror));
    const reflection = atmosphere.mirrored(mirror).toVar();
    if (steps > 0) {
      const heading = cameraViewMatrix.transformDirection(mirror) as unknown as Node<'vec3'>;
      const jitter = fract(interleavedGradientNoise(screenCoordinate.xy).add(windTime.mul(7.7)));
      const from = float(0).toVar();
      const to = float(0.25).toVar();
      const found = float(0).toVar();
      const hit = vec2(0).toVar();
      /** 1 if the ray has left the picture at its left or right side. */
      const aside = float(0).toVar();
      Loop({ start: 0, end: steps, type: 'int', condition: '<' }, () => {
        const t = mix(from, to, jitter.mul(0.35).add(0.65)).toVar();
        const point = positionView.add(heading.mul(t)).toVar();
        const place = getScreenPosition(point, cameraProjectionMatrix).toVar();
        If(
          place.x
            .lessThan(0)
            .or(place.x.greaterThan(1))
            .or(place.y.lessThan(0))
            .or(place.y.greaterThan(1))
            .or(point.z.greaterThan(-0.05)),
          () => {
            aside.assign(place.x.lessThan(0).or(place.x.greaterThan(1)).select(float(1), float(0)));
            Break();
          },
        );
        const gap = viewDepth(place).sub(point.z).toVar();
        If(gap.greaterThan(0).and(gap.lessThan(to.sub(from).mul(1.6).add(0.4))), () => {
          // Four halvings bring the hit close to the real edge.
          const low = from.toVar();
          const high = t.toVar();
          Loop({ start: 0, end: 4, type: 'int', condition: '<' }, () => {
            const middle = low.add(high).mul(0.5).toVar();
            const probe = positionView.add(heading.mul(middle)).toVar();
            const at = getScreenPosition(probe, cameraProjectionMatrix);
            If(viewDepth(at).greaterThan(probe.z), () => {
              high.assign(middle);
            }).Else(() => {
              low.assign(middle);
            });
          });
          hit.assign(
            getScreenPosition(positionView.add(heading.mul(high)), cameraProjectionMatrix),
          );
          found.assign(1);
          Break();
        });
        from.assign(to);
        to.assign(to.mul(1.32).add(0.12));
      });
      const border = hit.sub(0.5).abs().mul(2);
      const fade = found
        .mul(smoothstep(1, 0.86, border.x))
        .mul(smoothstep(1, 0.86, border.y))
        .toVar();
      // Beside the picture stand the banks and not the sky, except for the open sea.
      const beside = aside.max(found.mul(smoothstep(0.86, 1, border.x)));
      const bank = light.mul(vec3(0.17, 0.165, 0.125)).add(body.mul(0.3));
      const low = smoothstep(0.5, 0.08, mirror.y)
        .mul(smoothstep(960, 900, positionWorld.z))
        .mul(smoothstep(TERRAIN_HALF, TERRAIN_HALF - 40, abs(positionWorld.x)));
      reflection.assign(mix(reflection, bank, beside.mul(low).mul(0.9)));
      reflection.assign(mix(reflection, behind(hit), fade));
      found.assign(fade);
      // Sparkle only where the sun itself is not hidden by a reflected house.
      const half = normalize(atmosphere.sunDirection.sub(look));
      const sparkle = pow(max(dot(normal, half), 0), 900)
        .mul(26)
        .mul(float(1).sub(found));
      reflection.addAssign(atmosphere.sunColor.mul(sparkle));
    }
    const color = mix(below, reflection, fresnel).toVar();
    // Soft, bright rim where the water touches stone.
    const rim = smoothstep(0.16, 0, path).mul(0.22);
    color.addAssign(light.mul(rim));
    // Foam is lit like snow.
    color.assign(mix(color, light.mul(1.5), surf.y.mul(0.9)));
    return color;
  })();

  // Far out the sea fades into the sky, or it shines like a white strip behind the hills.
  const out = max(abs(positionWorld.x), abs(positionWorld.z));
  const away = positionWorld.sub(cameraPosition).length();
  // On the beach it runs out softly. The wet sand below it shines by itself.
  const beach = mix(
    float(1),
    smoothstep(0.1, 3.4, offShore(positionWorld.xz)),
    // Beside the map the coast is only seen from far away.
    smoothstep(930, 940, positionWorld.z).mul(
      smoothstep(TERRAIN_HALF, TERRAIN_HALF - 40, abs(positionWorld.x)),
    ),
  );
  material.opacityNode = smoothstep(seaReach.mul(1100), seaReach.mul(1900), away)
    .mul(smoothstep(TERRAIN_HALF, TERRAIN_HALF + 120, out))
    .oneMinus()
    .mul(beach);

  const water = new Mesh(new PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), material);
  water.renderOrder = 10;
  return water;
}
