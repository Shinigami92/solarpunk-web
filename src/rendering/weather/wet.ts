import {
  Break,
  Fn,
  If,
  Loop,
  abs,
  cameraFar,
  cameraNear,
  cameraPosition,
  cameraProjectionMatrix,
  cameraProjectionMatrixInverse,
  cameraViewMatrix,
  cameraWorldMatrix,
  dot,
  float,
  fract,
  frameId,
  getScreenPosition,
  getViewPosition,
  int,
  interleavedGradientNoise,
  luminance,
  max,
  mix,
  normalize,
  perspectiveDepthToViewZ,
  positionGeometry,
  pow,
  reflect,
  screenCoordinate,
  screenUV,
  select,
  smoothstep,
  step,
  uint,
  uniform,
  vec2,
  vec3,
  vec4,
  viewportSharedTexture,
} from 'three/tsl';
import {
  CustomBlending,
  Mesh,
  NodeMaterial,
  NodeUpdateType,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  type DataTexture,
  type Node,
} from 'three/webgpu';
import type { Atmosphere } from '../atmosphere.ts';
import { fieldsAt } from '../paving.ts';
import type { Prepass } from '../pipeline.ts';
import { noiseAt, pictureCopy, rainFall, rainRings } from './ripples.ts';
import type { RoofMap } from './roofs.ts';

/** Metres up to which the ground looks wet, and up to which rings show in puddles. */
const REACH = 210;
const RINGS = 17;
/** South of this lies sand instead of quays. */
const BEACH = 900;
/** Steps of the reflection. */
const STEPS = 11;
/** Mirrored directions that rise more than this show nothing but the sky. */
const STEEP = 0.62;

/**
 * Water on stone. It is a veil over the finished ground and no part of the ground shader, so dry
 * days cost nothing: it finds the ground in the depth of the picture, makes it darker, and adds what
 * it mirrors. Water in puddles is flat, the film between them follows the grain of the stone.
 */
export class WetGround {
  readonly mesh: Mesh;
  private readonly wet = uniform(0);
  private readonly puddles = uniform(0);
  private readonly sunny = uniform(0);

  constructor(atmosphere: Atmosphere, prepass: Prepass, roofs: RoofMap, fields: DataTexture) {
    const material = new NodeMaterial();
    material.transparent = true;
    material.depthWrite = false;
    material.fog = false;
    material.blending = CustomBlending;
    material.blendSrc = OneFactor;
    material.blendDst = OneMinusSrcAlphaFactor;
    material.vertexNode = vec4(positionGeometry.xy.mul(2), 0.5, 1);
    const depthAt = (place: Node<'vec2'>): Node<'float'> =>
      (prepass.depth.sample(place) as unknown as Node<'vec4'>).r;
    // The same depth as the ground itself, so that blades of grass in front of it stay dry.
    material.depthNode = depthAt(screenUV);
    const viewDepth = (place: Node<'vec2'>): Node<'float'> =>
      perspectiveDepthToViewZ(depthAt(place), cameraNear, cameraFar) as unknown as Node<'float'>;
    let copied = false;
    const behind = (place: Node<'vec2'>): Node<'vec3'> => {
      const picture = viewportSharedTexture(place);
      // Every such node copies the whole picture. One copy is enough, also for the water.
      if (copied) picture.updateBeforeType = NodeUpdateType.NONE;
      else {
        const copy = picture.updateBefore.bind(picture);
        picture.updateBefore = (frame) => {
          const done = copy(frame);
          if (done !== false) pictureCopy.render = frame.renderId;
          return done;
        };
      }
      copied = true;
      return (picture as unknown as Node<'vec4'>).rgb;
    };

    material.fragmentNode = Fn(() => {
      const view = getViewPosition(
        screenUV,
        depthAt(screenUV),
        cameraProjectionMatrixInverse,
      ).toVar();
      const far = view.length().toVar();
      const result = vec4(0).toVar();
      const above = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz;
      const seen = normalize(prepass.normal.sample(screenUV) as unknown as Node<'vec3'>);
      const level = dot(seen, above).toVar();
      // Branches instead of `Discard`, which would still run the rest for walls and the sky.
      If(far.lessThan(REACH).and(level.greaterThan(0.93)), () => {
        const world = cameraWorldMatrix.mul(vec4(view, 1)).xyz.toVar();
        const place = world.xz.toVar();
        const field = fieldsAt(fields, place).toVar();
        // Another noise on each frame, which the antialiasing melts into a soft picture.
        const noise = fract(
          interleavedGradientNoise(screenCoordinate.xy).add(
            float(frameId.mod(uint(32))).mul(0.618),
          ),
        ).toVar();
        const other = fract(noise.mul(57.7)).toVar();
        // The border between dry and wet below a roof is soft.
        const shaken = place.add(vec2(noise.sub(0.5), other.sub(0.5)).mul(0.55));
        // Two places have to be covered, so that no garland keeps the street dry.
        const top = roofs
          .height(shaken.add(0.38))
          .min(roofs.height(shaken.sub(0.38)))
          .toVar();
        const known = roofs.known(place).toVar();
        const near = step(abs(world.y.sub(top)), 0.34)
          .max(step(abs(world.y.sub(roofs.height(place))), 0.34))
          .mul(known);
        const ground = step(abs(world.y.sub(field.z)), far.mul(0.012).add(0.4));
        const open = mix(ground, near, step(0.001, known))
          .mul(smoothstep(REACH, REACH * 0.55, far))
          .mul(step(0.02, world.y))
          .toVar();
        If(open.greaterThan(0.004), () => {
          // Seen flat, a pixel covers a long piece of the ground.
          const look = normalize(world.sub(cameraPosition)).toVar();
          const pixel = far.mul(0.0011).div(max(look.y.negate(), 0.08).sqrt()).toVar();
          const wide = noiseAt(place.mul(0.21), pixel.mul(0.21)).toVar();
          const middle = noiseAt(place.mul(0.83), pixel.mul(0.83)).toVar();
          const fine = noiseAt(place.mul(3.7), pixel.mul(3.7)).toVar();
          const grain = noiseAt(place.mul(13), pixel.mul(13)).toVar();

          const dry = behind(screenUV).toVar();
          const light = luminance(dry).toVar();
          // Leaves, moss and grass drink the water.
          const green = smoothstep(
            0.04,
            0.24,
            dry.g.sub(max(dry.r, dry.b)).div(max(dry.g, 0.01)),
          ).toVar();
          const lawn = smoothstep(-0.02, 0.22, field.x.add(middle.x.mul(0.2)))
            .mul(ground)
            // Quays are paved up to the water, although no street runs there.
            .mul(smoothstep(6, 8, field.y).max(step(BEACH, place.y)))
            .max(green)
            .toVar();

          // Stone gets wet in spots, and dries in spots. Hollows stay wet for longer.
          const spots = wide.y
            .mul(0.34)
            .add(middle.z.mul(0.44))
            .add(fine.x.mul(0.3))
            .add(0.5)
            .clamp(0.02, 1);
          const film = smoothstep(0, 0.32, this.wet.mul(1.34).sub(spots)).toVar();

          // Water gathers in low places and along the kerb, never on a slope.
          const gutter = smoothstep(-1.1, -0.55, field.x).mul(smoothstep(-0.3, -0.42, field.x));
          // The normals of the picture are too coarse for this, so the map of the ground tells it.
          const slope = vec2(
            fieldsAt(fields, place.add(vec2(2.5, 0))).z.sub(field.z),
            fieldsAt(fields, place.add(vec2(0, 2.5))).z.sub(field.z),
          )
            .length()
            .div(2.5)
            .mul(ground);
          const basin = wide.x
            .mul(0.62)
            .add(middle.y.mul(0.36))
            .add(fine.z.mul(0.13))
            .add(grain.z.mul(0.035))
            .add(gutter.mul(0.17).mul(ground))
            .toVar();
          const brim = mix(float(0.66), float(0.07), this.puddles);
          const water = smoothstep(brim, brim.add(0.055), basin)
            .mul(smoothstep(0.085, 0.03, slope))
            .mul(smoothstep(0.955, 0.98, level))
            .mul(lawn.oneMinus())
            .toVar();
          const wet = film.max(water).toVar();
          If(wet.greaterThan(0.004), () => {
            const rings = vec2(0).toVar();
            If(rainFall.greaterThan(0.02).and(far.lessThan(RINGS)), () => {
              rings.assign(
                rainRings(place, rainFall)
                  .mul(smoothstep(RINGS, RINGS * 0.3, far))
                  .mul(mix(0.006, 0.05, water)),
              );
            });
            const rough = fine.xy
              .mul(0.022)
              .add(grain.xy.mul(0.045))
              .add(vec2(noise, other).sub(0.5).mul(0.11))
              .mul(smoothstep(60, 8, far).mul(0.7).add(0.3))
              .mul(water.oneMinus());
            const tilt = rings.add(rough).toVar();
            const normal = normalize(vec3(tilt.x, 1, tilt.y)).toVar();
            const facing = max(dot(look.negate(), normal), 0.02);
            const shine = pow(facing.oneMinus(), mix(5, 4, water)).toVar();
            const fresnel = mix(shine.mul(0.52).add(0.024), shine.mul(0.94).add(0.045), water)
              .mul(wet)
              .mul(lawn.mul(0.93).oneMinus())
              .toVar();

            // Wet stone is darker and richer, because light gets lost below the water.
            const rich = dry.mul(mix(vec3(1), dry.div(light.max(0.01)), 0.4));
            const dark = mix(mix(float(0.44), 0.38, water), 0.84, lawn);
            const color = mix(dry, rich.mul(dark), wet).mul(fresnel.oneMinus()).toVar();
            If(fresnel.greaterThan(0.012), () => {
              const mirror = reflect(look, normal).toVar();
              mirror.y.assign(abs(mirror.y).add(0.004));
              mirror.assign(normalize(mirror));
              // The picture shows the sky darker than it is, but to wet stone it is by far the brightest.
              const reflection = atmosphere
                .mirrored(mirror)
                .mul(mix(1.5, 1.2, water))
                .toVar();
              const heading = (
                cameraViewMatrix.transformDirection(mirror) as unknown as Node<'vec3'>
              ).toVar();
              // Where the water mirrors little, nobody sees whether it is a house or the sky.
              const clear = smoothstep(0.03, 0.06, fresnel).toVar();
              const count = select(
                mirror.y.lessThan(STEEP).and(clear.greaterThan(0)),
                int(STEPS),
                int(0),
              );
              const from = float(0.04).toVar();
              const to = float(0.3).toVar();
              const hit = vec2(0).toVar();
              const found = float(0).toVar();
              const aside = float(0).toVar();
              Loop({ start: 0, end: count, type: 'int', condition: '<' }, () => {
                const t = mix(from, to, noise.mul(0.6).add(0.4)).toVar();
                const point = view.add(heading.mul(t)).toVar();
                const at = getScreenPosition(point, cameraProjectionMatrix).toVar();
                If(
                  at.x
                    .lessThan(0)
                    .or(at.x.greaterThan(1))
                    .or(at.y.lessThan(0))
                    .or(at.y.greaterThan(1))
                    .or(point.z.greaterThan(-0.05)),
                  () => {
                    aside.assign(1);
                    Break();
                  },
                );
                const gap = viewDepth(at).sub(point.z).toVar();
                If(gap.greaterThan(0).and(gap.lessThan(to.sub(from).mul(1.7).add(0.35))), () => {
                  const low = from.toVar();
                  const high = t.toVar();
                  Loop({ start: 0, end: 3, type: 'int', condition: '<' }, () => {
                    const half = low.add(high).mul(0.5).toVar();
                    const probe = view.add(heading.mul(half)).toVar();
                    const there = getScreenPosition(probe, cameraProjectionMatrix);
                    If(viewDepth(there).greaterThan(probe.z), () => {
                      high.assign(half);
                    }).Else(() => {
                      low.assign(half);
                    });
                  });
                  hit.assign(
                    getScreenPosition(view.add(heading.mul(high)), cameraProjectionMatrix),
                  );
                  found.assign(1);
                  Break();
                });
                from.assign(to);
                to.assign(to.mul(1.72).add(0.2));
              });
              const border = hit.sub(0.5).abs().mul(2);
              const sure = found
                .mul(smoothstep(1, 0.84, border.x))
                .mul(smoothstep(1, 0.84, border.y))
                .mul(smoothstep(STEEP, STEEP - 0.12, mirror.y))
                .mul(clear)
                .toVar();
              // Beside the picture stand houses and not the open sky.
              const wall = light.mul(0.55).min(0.32);
              reflection.assign(
                mix(
                  reflection,
                  vec3(wall),
                  aside
                    .max(found)
                    .mul(smoothstep(0.6, 0.12, mirror.y))
                    .mul(0.75),
                ),
              );
              // A single bright lamp would sparkle in every grain of the stone.
              reflection.assign(mix(reflection, behind(hit).min(6), sure));
              color.addAssign(reflection.mul(fresnel));
              // The low sun glitters on stones that it reaches.
              const lit = smoothstep(0.2, 0.55, light).mul(this.sunny).mul(sure.oneMinus());
              const half = normalize(atmosphere.sunDirection.sub(look));
              const glint = pow(max(dot(normal, half), 0), mix(240, 1500, water)).mul(
                mix(1.1, 7, water),
              );
              color.addAssign(
                atmosphere.sunColor.mul(glint).mul(lit).mul(wet).mul(lawn.oneMinus()),
              );
            });
            result.assign(vec4(color, 1).mul(open));
          });
        });
      });
      return result;
    })();
    this.mesh = new Mesh(new PlaneGeometry(1, 1), material);
    this.mesh.name = 'wet ground';
    this.mesh.frustumCulled = false;
    // Before the water, which mirrors the picture as it is then.
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
  }

  /** All numbers from 0 to 1. `sunny` tells how much of the sun shines. */
  update(state: { wet: number; puddles: number; sunny: number }): void {
    this.mesh.visible = state.wet + state.puddles > 0;
    this.wet.value = state.wet;
    this.puddles.value = state.puddles;
    this.sunny.value = state.sunny;
  }
}
