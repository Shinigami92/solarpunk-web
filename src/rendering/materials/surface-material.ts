import { surfaceId, type SurfaceName } from '../../world/surface.ts';
import { MeshStandardNodeMaterial, PhysicalLightingModel, type Node } from 'three/webgpu';
import {
  Fn,
  If,
  attribute,
  diffuseColor,
  faceDirection,
  float,
  floor,
  fract,
  int,
  luminance,
  metalness,
  mix,
  normalViewGeometry,
  normalWorldGeometry,
  positionView,
  positionViewDirection,
  positionWorld,
  property,
  select,
  sin,
  smoothstep,
  specularColor,
  specularColorBlended,
  specularF90,
  time,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { curtainWall, greenhouse, mural, windowRoom } from './facade.ts';
import { column, type Sampler } from './library.ts';

export interface SurfaceMaterialOptions {
  /** 0 is a dormant place: dusty, pale and dry. 1 is a place in bloom. */
  awake: Node<'float'>;
  /** 0 by day, 1 when lamps and windows are lit. */
  dusk: Node<'float'>;
  /** 1 when the city has its own power again and shows it by day too. */
  power?: Node<'float'>;
}

interface Settings extends SurfaceMaterialOptions {
  daylight: Node<'float'>;
  lamplight: Node<'float'>;
}

// The colour slot runs first and fills these. All other slots only read them.
const shadedNormal = property('vec3', 'surfaceNormal');
const shadedRoughness = property('float', 'surfaceRoughness');
const shadedMetalness = property('float', 'surfaceMetalness');
const shadedOcclusion = property('float', 'surfaceOcclusion');
const shadedLight = property('vec3', 'surfaceLight');
const shadedMirror = property('vec3', 'surfaceMirror');
const shadedThrough = property('vec3', 'surfaceThrough');

/** Adds light that shines through cloth and leaves from behind. */
class SurfaceLightingModel extends PhysicalLightingModel {
  override direct(...args: Parameters<PhysicalLightingModel['direct']>): void {
    const [{ lightDirection, lightColor, reflectedLight }] = args;
    super.direct(...args);
    const behind = (lightDirection as Node<'vec3'>).dot(shadedNormal).negate().max(0);
    const through = (lightColor as Node<'vec3'>).mul(shadedThrough).mul(behind.div(Math.PI));
    (reflectedLight.directDiffuse as unknown as { addAssign(node: Node): void }).addAssign(through);
  }
}

class SurfaceMaterial extends MeshStandardNodeMaterial {
  static override get type(): string {
    return 'SurfaceMaterial';
  }

  override setupLightingModel(): PhysicalLightingModel {
    return new SurfaceLightingModel();
  }

  /** Glass and glaze reflect more than the usual four percent. */
  override setupSpecular(): void {
    specularColor.assign(shadedMirror);
    specularColorBlended.assign(mix(shadedMirror, diffuseColor.rgb, metalness));
    specularF90.assign(1);
  }
}

/** Strength of the lamps in open houses, by which the baked light is multiplied. */
const INDOOR_LAMPS = 0.75;

export function createMaterial(sampler: Sampler, settings: Settings): MeshStandardNodeMaterial {
  const { daylight, lamplight } = settings;

  const shade = Fn(() => {
    const awake = settings.awake.clamp(0, 1).toVar('awakeHere');
    const dusk = settings.dusk.clamp(0, 1).toVar('duskHere');
    const dry = awake.oneMinus().toVar();
    const uv = attribute<'vec2'>('uv', 'vec2').toVar();
    const tint = attribute<'vec3'>('color', 'vec3').toVar();
    const surface = attribute<'vec4'>('surface', 'vec4').toVar();
    const id = int(surface.x.add(0.5)).toVar();
    // Rooms are lit once and for all: from 2, occlusion says how much daylight gets in, and wear
    // is the light of the lamps. See `src/world/rooms/bake.ts`.
    const indoors = surface.y.greaterThan(1.5).toVar();
    const lamps = select(indoors, surface.z, float(0)).toVar();
    const wear = select(indoors, float(0.1), surface.z.clamp(0, 1)).toVar();
    const open = select(indoors, float(1), surface.y).toVar();
    // Walls of houses mark themselves in the seed: from 2 their uv counts from the ground, from 8
    // they also carry a mural.
    const painted = surface.w.greaterThan(7);
    const grounded = surface.w.greaterThan(1.5);
    const seed = select(
      painted,
      float(0.37),
      select(grounded, surface.w.sub(2), surface.w),
    ).toVar();
    const is = (name: SurfaceName) => id.equal(int(surfaceId(name)));

    // Tangent frame from the change of position and uv across the screen.
    const facing = faceDirection;
    const normal = normalViewGeometry.mul(facing).toVar();
    const px = positionView.dFdx().toVar();
    const py = positionView.dFdy().toVar();
    const dx = uv.dFdx().toVar();
    const dy = uv.dFdy().toVar();
    const ax = py.cross(normal).toVar();
    const ay = normal.cross(px).toVar();
    const handed = select(px.dot(ax).lessThan(0), float(-1), float(1));
    const tangent = ax
      .mul(dx.x)
      .add(ay.mul(dy.x))
      .mul(handed)
      .add(vec3(1e-9, 0, 0))
      .normalize()
      .toVar();
    const bitangent = ax
      .mul(dx.y)
      .add(ay.mul(dy.y))
      .mul(handed)
      .add(vec3(0, 1e-9, 0))
      .normalize()
      .toVar();
    const pixel = vec2(vec2(dx.x, dy.x).length(), vec2(dx.y, dy.y).length()).toVar();
    const texel = pixel.x.max(pixel.y).toVar();
    const inward = vec3(
      positionViewDirection.dot(tangent).negate(),
      positionViewDirection.dot(bitangent).negate(),
      positionViewDirection.dot(normal).max(0.001),
    ).toVar();

    const up = normalWorldGeometry.y.mul(facing).toVar();
    const wall = smoothstep(0.75, 0.35, up.abs()).toVar();

    const wide = positionWorld.dFdx().length().max(positionWorld.dFdy().length()).toVar();

    // What the branches below fill in.
    const albedo = vec3(0).toVar();
    const slope = vec2(0).toVar();
    const rough = float(1).toVar();
    const hollow = float(1).toVar();
    const metal = float(0).toVar();
    const light = vec3(0).toVar();
    const mirror = vec3(0.04).toVar();
    const through = vec3(0).toVar();
    const occlusion = select(indoors, surface.y.sub(2), surface.y).toVar();

    // The tower facade is drawn by numbers alone and reads no texture.
    If(is('curtain'), () => {
      // Whole tenths of the wear tell the finish.
      const finish = int(surface.z.mul(10).add(0.5)).toVar();
      const wallOf = (
        curtainWall(
          uv,
          pixel,
          inward,
          surface.w,
          daylight.mul(dusk.mul(0.92).oneMinus()),
          dusk.mul(lamplight),
          awake,
          sampler.front(finish, 0),
          sampler.front(finish, 1),
          sampler.front(finish, 2),
          sampler.front(finish, 3),
        ) as Node<'mat4'>
      ).toVar();
      const w0 = column(wallOf, 0).toVar();
      const w1 = column(wallOf, 1).toVar();
      const w2 = column(wallOf, 2).toVar();
      const w3 = column(wallOf, 3).toVar();
      // Haze takes the colour out of far towers, so their paint gets deeper with distance.
      const deep = tint.mul(tint).div(tint.x.max(0.01));
      albedo.assign(w0.xyz.mul(mix(tint, deep, smoothstep(0.15, 0.9, wide).mul(0.7))));
      rough.assign(w0.w);
      light.assign(w1.xyz);
      slope.assign(w2.xy);
      hollow.assign(w2.z);
      metal.assign(w2.w);
      mirror.assign(w3.xyz);
    }).Else(() => {
      // Slow masks in world space, so that they run across all pieces of a building.
      const flat = up.abs().greaterThan(0.7);
      const na = normalWorldGeometry.abs().toVar();
      const sideways = smoothstep(
        0.35,
        0.65,
        na.x.mul(na.x).div(na.x.mul(na.x).add(na.z.mul(na.z)).add(1e-4)),
      );
      const macro = sampler
        .macro(
          select(
            flat,
            positionWorld.xz,
            select(sideways.lessThan(0.5), positionWorld.xy, positionWorld.zy.add(5.3)),
          ),
          wide,
        )
        .toVar();
      // Only round walls between two directions need the second one.
      If(flat.not().and(sideways.greaterThan(0.01)).and(sideways.lessThan(0.99)), () => {
        const second = select(sideways.lessThan(0.5), positionWorld.zy.add(5.3), positionWorld.xy);
        macro.assign(
          mix(macro, sampler.macro(second, wide), sideways.sub(0.5).abs().oneMinus().sub(0.5)),
        );
      });

      const t2 = sampler.trait(id, 2).toVar();
      const t3 = sampler.trait(id, 3).toVar();
      const t4 = sampler.trait(id, 4).toVar();

      const base = sampler.surface(id, uv, dx, dy, macro.x, seed).toVar();
      const c = column(base, 0).toVar();
      const d = column(base, 1).toVar();
      const random = column(base, 2).toVar();
      albedo.assign(c.xyz.mul(c.xyz));
      const height = c.w.toVar();
      slope.assign(d.xy.mul(2).sub(1));
      rough.assign(d.z);
      hollow.assign(d.w);
      metal.assign(t2.x);
      // Fine grain, only where a pixel is small enough to show it.
      const closeness = smoothstep(0.0032, 0.0007, texel).mul(t2.z).toVar();
      If(closeness.greaterThan(0.01), () => {
        const layer = int(t2.y.add(0.5));
        const lying = is('beam');
        const st = select(lying, uv.yx, uv).mul(vec2(3.1, 2.9)).toVar();
        const gx = select(lying, dx.yx, dx).mul(vec2(3.1, 2.9));
        const gy = select(lying, dy.yx, dy).mul(vec2(3.1, 2.9));
        const g = sampler.detail(layer, st, gx, gy).toVar();
        const gh = sampler.color(layer, st, gx, gy).w;
        const bump = g.xy.mul(2).sub(1).toVar();
        slope.addAssign(select(lying, bump.yx, bump).mul(closeness).mul(0.9));
        albedo.mulAssign(gh.sub(0.55).mul(closeness).mul(0.55).add(1));
        rough.addAssign(g.z.sub(0.55).mul(closeness).mul(0.25));
      });

      // Tone from block to block and across the whole wall.
      albedo.mulAssign(random.x.sub(0.5).mul(t2.w).mul(2).add(1));
      albedo.mulAssign(
        mix(vec3(1), mix(vec3(1.03, 1, 0.95), vec3(0.97, 1.005, 1.04), random.y), t2.w.mul(2)),
      );
      // Rain and sun leave their marks outside only.
      const slow = mix(
        float(1),
        mix(0.84, 1.13, macro.x).mul(mix(0.92, 1.07, macro.y)),
        select(indoors, float(0.3), float(1)),
      );
      albedo.mulAssign(mix(float(1), slow, t4.x));
      albedo.mulAssign(
        mix(vec3(1), mix(vec3(1.05, 1, 0.92), vec3(0.96, 1.01, 1.04), macro.y), t4.x),
      );
      albedo.mulAssign(tint);

      // Paint keeps the relief of the wall, tiles cover it.
      If(painted, () => {
        const picture = (mural(uv, texel, surface.w) as Node<'vec4'>).toVar();
        const tiled = picture.w.greaterThan(1.5);
        const cover = select(tiled, picture.w.sub(2), picture.w).toVar();
        const relief = select(
          tiled,
          float(1),
          hollow
            .mul(0.35)
            .add(0.62)
            .mul(mix(0.9, 1.08, height)),
        );
        albedo.assign(mix(albedo, picture.xyz.mul(relief), cover));
        slope.mulAssign(select(tiled, cover.mul(0.85).oneMinus(), float(1)));
        rough.assign(mix(rough, select(tiled, float(0.26), float(0.72)), cover));
        // Lamps in the ground shine up the picture at night.
        const beam = uv.x.div(2.4).fract().sub(0.5).mul(2.4).div(uv.y.mul(0.3).add(0.3));
        const wash = beam
          .mul(beam)
          .negate()
          .exp()
          .mul(0.75)
          .add(0.25)
          .div(uv.y.mul(uv.y).mul(0.07).add(1));
        light.assign(
          albedo
            .mul(vec3(1, 0.66, 0.36))
            .mul(wash)
            .mul(dusk.mul(lamplight).mul(mix(0.1, 0.62, awake)))
            .mul(cover),
        );
      });

      // Splashed soil and moss at the foot of the walls.
      const soil = select(
        grounded.and(flat.not()),
        smoothstep(1.05, 0.05, uv.y.add(macro.y.sub(0.5).mul(0.9))).mul(macro.z.mul(0.4).add(0.6)),
        float(0),
      ).toVar();
      albedo.mulAssign(mix(vec3(1), vec3(0.52, 0.48, 0.38), soil.mul(0.88)));
      rough.addAssign(soil.mul(0.12));

      // Copper grows a green skin where water stays.
      If(is('copper'), () => {
        const rain = sampler.macro(
          vec2(mix(positionWorld.x, positionWorld.z, sideways).mul(4.3), positionWorld.y.mul(0.35)),
          wide.mul(2),
        );
        const crumbs = sampler.color(int(t2.y.add(0.5)), uv.mul(0.9), dx.mul(0.9), dy.mul(0.9)).w;
        const wet = wear
          .mul(1.2)
          .add(hollow.oneMinus().mul(0.8))
          .add(macro.y.mul(0.55))
          .add(macro.z.mul(0.62))
          .add(rain.y.mul(0.42).mul(wall))
          .add(crumbs.sub(0.55).mul(0.75))
          .add(up.max(0).mul(0.2))
          .sub(0.22);
        const skin = smoothstep(1.08, 1.2, wet).toVar();
        const thin = smoothstep(0.7, 1.08, wet).toVar();
        const green = mix(
          vec3(0.085, 0.25, 0.2),
          vec3(0.25, 0.44, 0.36),
          macro.z.mul(0.65).add(rain.z.mul(0.35)).add(skin.oneMinus().mul(0.25)),
        );
        albedo.assign(mix(albedo, albedo.mul(vec3(0.34, 0.3, 0.31)), thin.mul(0.8)));
        albedo.assign(mix(albedo, green.mul(mix(vec3(1), tint, 0.4)), skin));
        metal.assign(skin.mul(0.96).oneMinus().mul(thin.mul(0.25).oneMinus()));
        rough.assign(mix(rough.add(thin.mul(0.16)), float(0.74), skin));
      });

      // Worn edges are a little brighter and smoother.
      const edge = smoothstep(0.7, 0.92, height)
        .mul(wear)
        .mul(t3.w)
        .mul(macro.w.mul(0.8).add(0.4))
        .toVar();
      albedo.assign(mix(albedo, albedo.mul(1.22).add(0.02), edge));
      rough.subAssign(edge.mul(0.08));

      // Rain leaves pale and dark lines below ledges, where the baked occlusion is low.
      If(t3.z.mul(wall).mul(wear).greaterThan(0.02), () => {
        const across = mix(positionWorld.x, positionWorld.z, sideways).toVar();
        const run = sampler
          .macro(vec2(across.mul(3.1), positionWorld.y.mul(0.16)), wide.mul(1.8))
          .toVar();
        const ledge = open.oneMinus().mul(1.6).add(0.32);
        const streak = smoothstep(
          0.5,
          0.8,
          run.y.add(run.z.mul(0.25)).add(macro.x.mul(0.2)).sub(0.12),
        )
          .mul(ledge.min(1))
          .mul(wear)
          .mul(select(grounded, float(4.4), float(1)))
          .mul(t3.z)
          .mul(wall)
          .min(0.8)
          .toVar();
        albedo.mulAssign(mix(vec3(1), vec3(0.64, 0.62, 0.56), streak));
        rough.addAssign(streak.mul(0.06));
      });

      // Moss needs shade, water and an awake place.
      const joints = hollow
        .oneMinus()
        .mul(1.25)
        .add(smoothstep(0.5, 0.22, height).mul(0.35));
      const damp = joints
        .add(up.max(0).mul(0.22))
        .add(open.oneMinus().mul(0.35))
        .add(macro.w.mul(0.5))
        .add(macro.y.mul(0.45))
        .add(soil.mul(0.8));
      const greening = wear.mul(t3.x).mul(mix(0.45, 1, awake));
      const moss = smoothstep(0, 0.26, damp.sub(mix(1.95, 0.72, greening.sqrt())))
        .mul(smoothstep(0.02, 0.15, greening))
        .toVar();
      If(moss.greaterThan(0.01), () => {
        const k = 1 / sampler.mossPeriod;
        const m = sampler.color(sampler.mossLayer, uv.mul(k), dx.mul(k), dy.mul(k)).toVar();
        const n = sampler.detail(sampler.mossLayer, uv.mul(k), dx.mul(k), dy.mul(k)).toVar();
        const cover = smoothstep(0.15, 0.55, moss.add(m.w.sub(0.5).mul(0.5))).toVar();
        const fresh = m.xyz
          .mul(m.xyz)
          .mul(mix(0.85, 1.2, macro.z))
          .toVar();
        albedo.assign(mix(albedo, fresh, cover));
        slope.assign(mix(slope, n.xy.mul(2).sub(1), cover));
        rough.assign(mix(rough, float(0.95), cover));
        metal.mulAssign(cover.oneMinus());
        hollow.assign(mix(hollow, n.w, cover.mul(0.7)));
        through.assign(fresh.mul(cover).mul(0.25));
      });

      // Plants let light through and turn to straw when nobody cares for them.
      const grey = luminance(albedo).toVar();
      const living = t4.y.max(moss.mul(0.8)).toVar();
      const straw = grey
        .min(0.24)
        .mul(vec3(1.95, 1.42, 0.56))
        .add(vec3(0.02, 0.014, 0.004));
      albedo.assign(mix(albedo, mix(straw, albedo, 0.18), living.mul(dry)));
      through.assign(mix(through, albedo.mul(0.55), t4.y));

      // Dust settles in hollows and on upward faces. It is paler and less saturated.
      const dusty = dry
        .mul(t3.y)
        .mul(up.max(0).mul(0.3).add(hollow.oneMinus().mul(0.45)).add(macro.y.mul(0.38)).add(0.1))
        .clamp(0, 0.8)
        .toVar();
      // The colours of walls, murals and tiles come back when the block wakes up.
      const faded = mix(vec3(luminance(albedo)), albedo, 0.4).mul(vec3(1.06, 1.02, 0.93));
      albedo.assign(mix(albedo, faded, dry.mul(1.9).min(1).mul(t3.y).mul(living.oneMinus())));
      albedo.assign(mix(albedo, vec3(0.5, 0.435, 0.345), dusty));
      rough.assign(mix(rough, float(0.92), dusty.mul(0.85)));
      metal.mulAssign(dusty.mul(0.8).oneMinus());

      If(is('window'), () => {
        const room = (
          windowRoom(
            uv,
            pixel,
            inward,
            // Glass doesn't wear, so towers mark their shops with full wear.
            surface.w.add(select(wear.greaterThan(0.9), float(4), float(0))),
            daylight.mul(dusk.mul(0.92).oneMinus()),
            dusk.mul(lamplight),
            awake,
            time,
          ) as Node<'vec4'>
        ).toVar();
        const film = albedo.x.toVar();
        const f0 = 0.06;
        light.assign(room.xyz.mul(tint));
        albedo.assign(
          vec3(0.42, 0.38, 0.31)
            .mul(film.mul(dry.mul(0.22).add(0.015)))
            .add(0.006),
        );
        rough.assign(film.mul(dry.mul(0.25).add(0.03)).add(0.025));
        slope.mulAssign(0.35);
        slope.addAssign(vec2(seed.mul(37), seed.mul(91)).fract().sub(0.5).mul(0.018));
        mirror.assign(vec3(f0));
        hollow.assign(1);
      })
        .ElseIf(is('solar'), () => {
          // The cell shimmers from teal to blue with the angle. Glass lies on top.
          const lean = inward.z.oneMinus().max(0);
          albedo.mulAssign(mix(vec3(1), vec3(0.75, 0.95, 1.5), lean));
          rough.assign(mix(float(0.075), float(0.42), dusty));
          mirror.assign(mix(vec3(0.05), vec3(0.045, 0.075, 0.095), lean));
          slope.addAssign(random.zw.sub(0.5).mul(0.006));
        })
        .ElseIf(is('glass'), () => {
          const film = c.x.mul(c.x).toVar();
          const inside = (
            greenhouse(
              uv,
              pixel,
              inward,
              seed,
              daylight.mul(dusk.mul(0.92).oneMinus()),
              dusk.mul(lamplight),
              awake,
            ) as Node<'vec4'>
          ).toVar();
          const haze = vec3(0.5, 0.55, 0.47).mul(
            daylight.mul(dusk.mul(0.92).oneMinus()).mul(0.8).add(dusk.mul(0.1)),
          );
          const steamed = mix(inside.xyz, haze, inside.w.mul(0.26).add(film.mul(0.08)));
          const seen = mix(
            steamed,
            vec3(luminance(steamed)).mul(vec3(1.35, 1.12, 0.72)),
            dry.mul(0.8),
          );
          const fresnel = inward.z.oneMinus().max(0).pow(5).mul(0.93).add(0.07);
          light.assign(seen.mul(fresnel.oneMinus()).mul(tint));
          albedo.assign(vec3(0.4, 0.44, 0.39).mul(film.mul(dry.mul(0.35).add(0.1)).add(0.02)));
          rough.assign(film.mul(dry.mul(0.3).add(0.08)).add(0.04));
          slope.mulAssign(0.5);
          slope.addAssign(vec2(seed.mul(53), seed.mul(29)).fract().sub(0.5).mul(0.03));
          mirror.assign(vec3(0.066, 0.075, 0.07));
        })
        .ElseIf(is('fabric'), () => {
          // Some cloth has woven stripes in a lighter tone.
          const striped = seed.mul(7.31).fract().greaterThan(0.45);
          const stripe = smoothstep(0.24, 0.26, fract(uv.x.div(0.36)).sub(0.5).abs());
          const pale = vec3(0.7, 0.64, 0.52).mul(c.xyz.mul(c.xyz)).mul(1.35);
          albedo.assign(
            mix(
              albedo,
              mix(pale, faded, dry.mul(0.3)),
              select(striped, stripe.mul(0.88), float(0)),
            ),
          );
          through.assign(albedo.mul(mix(vec3(1), albedo.sqrt(), 0.5)).mul(0.85));
          light.assign(
            albedo
              .mul(vec3(1.0, 0.72, 0.42))
              .mul(dusk)
              .mul(awake)
              .mul(lamplight)
              .mul(0.045),
          );
        })
        .ElseIf(is('emissive'), () => {
          const warm = mix(vec3(1.0, 0.6, 0.27), vec3(1.0, 0.76, 0.46), seed);
          const power = seed
            .mul(0.7)
            .add(0.5)
            .mul(mix(select(indoors, float(0.4), float(0.08)), 1, dusk))
            .mul(mix(0.25, 1, awake))
            .mul(lamplight);
          // Looking straight at the glass shows more of the flame than its rim.
          const core = inward.z.mul(inward.z).mul(0.65).add(0.35);
          light.assign(warm.mul(tint).mul(c.x.mul(1.2)).mul(power).mul(core).mul(4.2));
        })
        .ElseIf(is('lightline'), () => {
          const own = settings.power ?? float(0);
          // Wear dims the wider strips of far towers, see `lightStrip`. Far strips that are seen from
          // the side are narrower than a pixel at any width, so they fade out.
          const far = smoothstep(60, 130, positionView.z.negate()).mul(wear.mul(4).min(1));
          const power = mix(0.22, 1, dusk.max(own.mul(0.62)))
            .mul(mix(0.12, 1, awake.max(own.mul(0.8))))
            .mul(lamplight)
            .mul(wear.oneMinus())
            .mul(mix(1, smoothstep(0.2, 0.62, inward.z), far));
          const peak = tint.x.max(tint.y).max(tint.z).max(0.05);
          const hue = tint.div(peak);
          // A slow pulse runs along the lines, too faint to blink.
          const wave = sin(floor(seed.mul(17)).add(positionWorld.y.mul(0.11)).add(uv.x.mul(0.15)))
            .mul(0.1)
            .add(0.9);
          light.assign(hue.pow(1.7).mul(power).mul(wave).mul(3.4));
          albedo.assign(mix(vec3(0.62), tint, 0.5).mul(0.7));
          rough.assign(0.35);
        })
        .ElseIf(is('ceramic'), () => {
          mirror.assign(vec3(0.052));
          albedo.mulAssign(random.z.sub(0.5).mul(0.11).add(1));
        })
        .ElseIf(is('terracotta').or(is('mosaic')), () => {
          mirror.assign(vec3(0.055));
        });
    });

    If(indoors, () => {
      const power = mix(0.55, 1, dusk)
        .mul(mix(0.35, 1, awake))
        .mul(lamplight);
      light.addAssign(
        albedo
          .mul(vec3(1, 0.72, 0.45))
          .mul(lamps)
          .mul(power)
          .mul(INDOOR_LAMPS),
      );
    });

    // Hollows also hide a part of the direct light.
    albedo.mulAssign(mix(0.72, 1, hollow));
    const lift = slope.dot(slope).oneMinus().max(0.04).sqrt();
    shadedNormal.assign(
      tangent.mul(slope.x).add(bitangent.mul(slope.y)).add(normal.mul(lift)).normalize(),
    );
    shadedRoughness.assign(rough.clamp(0.025, 1));
    shadedMetalness.assign(metal.clamp(0, 1));
    shadedOcclusion.assign(occlusion.mul(hollow).clamp(0, 1));
    shadedLight.assign(light.max(0));
    shadedMirror.assign(mirror);
    shadedThrough.assign(through.max(0));
    return vec4(albedo.clamp(0, 0.92), 1);
  });

  const material = new SurfaceMaterial();
  material.name = 'city surfaces';
  material.colorNode = shade();
  material.normalNode = shadedNormal;
  material.roughnessNode = shadedRoughness;
  material.metalnessNode = shadedMetalness;
  material.aoNode = shadedOcclusion;
  material.emissiveNode = shadedLight;
  return material;
}
