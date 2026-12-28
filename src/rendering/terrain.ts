import { rockBeds } from './banks.ts';
import { noise4, noise4Sharp } from './noise-map.ts';
import { fallenPetals, fieldsAt, HEX_SIZE, hexagons, PLANTED_HEX, streetInlay } from './paving.ts';
import { offShore, sandColor, surfOnSand } from './surf.ts';
import { grassGroundColor } from './plants/grass.ts';
import { planGreenTracks } from '../world/life/greens.ts';
import {
  Fn,
  If,
  cameraPosition,
  abs,
  clamp,
  float,
  int,
  mat4,
  mix,
  normalWorldGeometry,
  normalize,
  positionWorld,
  pow,
  select,
  sin,
  smoothstep,
  step,
  time,
  transformNormalToView,
  vec2,
  vec3,
  vec4,
  max,
} from 'three/tsl';
import {
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  MeshStandardNodeMaterial,
  RGFormat,
  RGBAFormat,
  type Node,
} from 'three/webgpu';
import { TERRAIN_HALF } from '../world/plan/layout.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { CELL, SIDE } from '../world/plan/raster.ts';
import { districtAt } from '../world/plan/streets.ts';
import { surfaceId } from '../world/surface.ts';

export interface SurfaceSample {
  albedo: Node<'vec3'>;
  /** Tangent space, z points away from the surface. */
  normal: Node<'vec3'>;
  roughness: Node<'float'>;
  occlusion: Node<'float'>;
  height: Node<'float'>;
}

export interface SurfaceSampler {
  sample(layer: Node<'float'>, uv: Node<'vec2'>): SurfaceSample;
}

/** Street edge, water edge, height and kind of paving for the whole terrain. */
export function createFieldTexture(plan: CityPlan): DataTexture {
  const data = new Uint16Array(SIDE * SIDE * 4);
  const half = (value: number): number => DataUtils.toHalfFloat(value);
  const limit = (value: number): number => half(Math.min(60, Math.max(-60, value)));
  for (let iz = 0; iz < SIDE; iz++) {
    for (let ix = 0; ix < SIDE; ix++) {
      const cell = iz * SIDE + ix;
      const { id } = districtAt(ix * CELL - TERRAIN_HALF, iz * CELL - TERRAIN_HALF);
      const paving = id === 'centre' ? 0 : id === 'canals' || id === 'market' ? 1 : 2;
      data[cell * 4] = limit(plan.streetEdge.data[cell]!);
      data[cell * 4 + 1] = limit(plan.water.edge.data[cell]!);
      data[cell * 4 + 2] = half(plan.height.data[cell]!);
      data[cell * 4 + 3] = half(paving);
    }
  }
  const map = new DataTexture(data, SIDE, SIDE, RGBAFormat, HalfFloatType);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** The two fields of `planGreenTracks` as one texture. */
export function createGreenTexture(plan: CityPlan): DataTexture {
  const { lawn, line } = planGreenTracks(plan);
  const data = new Uint16Array(SIDE * SIDE * 2);
  for (let i = 0; i < SIDE * SIDE; i++) {
    data[i * 2] = DataUtils.toHalfFloat(Math.min(6, lawn.data[i]!));
    data[i * 2 + 1] = DataUtils.toHalfFloat(Math.min(6, line.data[i]!));
  }
  const map = new DataTexture(data, SIDE, SIDE, RGFormat, HalfFloatType);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

export interface TerrainOptions {
  surfaces: SurfaceSampler;
  fields: DataTexture;
  /** See `createGreenTexture`. */
  greens: DataTexture;
  awake: Node<'float'>;
  dusk: Node<'float'>;
}

/** From here on to the south there may be sand. */
const SOUTH = 860;

/**
 * The beach in the south and the beds of all waters. Most of the ground is neither, so nothing is
 * computed there and all values are 0.
 */
function sandyGround(noise: {
  place: Node<'vec2'>;
  fine: Node<'vec4'>;
  grain: Node<'vec4'>;
  medium: Node<'vec4'>;
  wide: Node<'vec4'>;
}) {
  const { place, fine, grain, medium, wide } = noise;
  // A function can only return one value, so all results travel in the columns of a matrix.
  const all = Fn(() => {
    const result = mat4(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0).toVar();
    If(place.y.greaterThan(SOUTH).or(positionWorld.y.lessThan(0)), () => {
      const out = offShore(place).toVar();
      const sandy = smoothstep(-58, -48, out.add(medium.x.mul(9)).add(fine.x.mul(3))).toVar();
      const surf = surfOnSand(out, place, noise4(place.mul(vec2(0.55, 0.8))));
      const soaked = surf.wet.max(surf.film).mul(sandy).toVar();
      const film = surf.film.mul(sandy).toVar();
      const foam = surf.foam.mul(sandy).toVar();
      const ripples = sin(
        place.y.mul(9).add(place.x.mul(2.4)).add(medium.y.mul(9)).add(fine.y.mul(2.2)),
      )
        .mul(sandy)
        .mul(soaked.oneMinus())
        .mul(smoothstep(30, 6, positionWorld.sub(cameraPosition).length()));
      const beachColor = mix(
        sandColor(grain, medium, wide)
          .mul(ripples.mul(0.05).add(1))
          .mul(mix(1, 0.46, soaked)),
        vec3(0.86, 0.9, 0.9),
        foam,
      );
      // Pale sand with ripples and patches of algae, or a diver would see nothing but mud.
      const deep = smoothstep(-0.35, -1.1, positionWorld.y.add(medium.x.mul(0.3)))
        .mul(sandy.oneMinus())
        .toVar();
      const furrows = sin(
        place.x.mul(8).add(place.y.mul(5)).add(medium.y.mul(8)).add(fine.y.mul(2)),
      );
      // Seen flat, single grains would turn into long streaks.
      const close = smoothstep(5, 1.2, positionWorld.sub(cameraPosition).length());
      const bedColor = mix(
        vec3(0.6, 0.48, 0.31),
        sandColor(grain, medium, wide),
        close.mul(0.85).add(0.15),
      )
        .mul(furrows.mul(0.09).add(1.05))
        .mul(
          mix(
            vec3(1),
            vec3(0.42, 0.56, 0.34),
            smoothstep(0.05, 0.5, medium.z.add(fine.x.mul(0.4))),
          ),
        );
      // The hollows of the beach are shallow. Their steep sides would turn away from the sun and show
      // nothing but the blue of the sky, like stains on the pale sand.
      const pitted = noise4(place.mul(1.7))
        .yz.mul(mix(0.5, 0.07, sandy))
        .add(noise4(place.mul(43)).yz.mul(mix(0.35, 0.2, sandy)));
      const uneven = mix(0.17, 0.06, sandy);
      // Many small feet have left their hollows in dry sand.
      const relief = vec3(
        grain.y.mul(uneven).add(pitted.x),
        0,
        grain.z.mul(uneven).add(ripples.mul(0.24)).add(pitted.y),
      ).mul(mix(1, 0.25, soaked).sub(film.mul(0.25)));
      result.assign(
        mat4(
          vec4(beachColor, sandy),
          vec4(bedColor, deep),
          vec4(relief, soaked),
          vec4(film, foam, 0, 0),
        ),
      );
    });
    return result;
  })().toVar() as unknown as { element(index: Node<'int'>): Node<'vec4'> };
  const [beach, bed, relief, wet] = [0, 1, 2, 3].map((i) => all.element(int(i))) as [
    Node<'vec4'>,
    Node<'vec4'>,
    Node<'vec4'>,
    Node<'vec4'>,
  ];
  return {
    beach: beach.xyz,
    sandy: beach.w,
    bed: bed.xyz,
    deep: bed.w,
    /** Offset for the normal. */
    relief: relief.xyz,
    soaked: relief.w,
    film: wet.x,
    foam: wet.y,
  };
}

export function createTerrainMaterial(options: TerrainOptions): MeshStandardNodeMaterial {
  const { surfaces, fields, greens, awake, dusk } = options;
  const place = positionWorld.xz;
  const field = fieldsAt(fields, place).toVar();
  const fine = noise4(place.mul(0.9)).toVar();
  const grain = noise4(place.mul(3.1)).toVar();
  const medium = noise4(place.mul(0.17)).toVar();
  const wide = noise4(place.mul(0.03)).toVar();
  const wobble = fine.x.mul(0.5).add(grain.x.mul(0.2));
  const street = field.x;
  const shore = field.y;
  const paving = field.w;
  const steep = float(1).sub(normalWorldGeometry.y);

  // Open ground: lawn, soil near water, rock on steep slopes.
  const patches = noise4(place.mul(0.045)).x.mul(0.6).add(medium.x.mul(0.4));
  const lawn = surfaces.sample(float(surfaceId('grass')), place);
  const rough = smoothstep(0.27, 0.4, steep.add(wobble.mul(0.11)));
  const bank = smoothstep(1.6, -0.6, shore.add(wobble));
  const isRock = rough.greaterThan(0.3);
  const rock = rockBeds(medium, rough);
  const second = surfaces.sample(
    select(isRock, float(surfaceId('rock')), float(surfaceId('earth'))),
    select(isRock, rock.uv, mix(place.mul(0.8), rock.flat, step(0.12, steep))),
  );
  const mossy = rock.moss.mul(rough);
  const bare = clamp(
    rough.max(bank).max(smoothstep(0.25, 0.7, patches.mul(0.8).sub(awake.mul(0.7)))),
    0,
    1,
  );
  const groundMix = smoothstep(0.35, 0.65, bare.add(second.height.sub(lawn.height).mul(0.3)));
  // The same colour as the blades that stand on it, with a little of the texture as relief.
  // Beyond the blades, tufts, clover and drifts of dry and lush grass keep meadows from looking flat.
  const beyond = smoothstep(38, 120, positionWorld.sub(cameraPosition).length()).toVar();
  // Turned against the grid of the noise, or its rows would show on flat ground.
  const turned = vec2(
    place.x.mul(0.8).sub(place.y.mul(0.6)),
    place.x.mul(0.6).add(place.y.mul(0.8)),
  );
  const loose = noise4(turned.mul(0.31).add(medium.xz.mul(0.7)));
  const tufts = medium.y.mul(0.4).add(loose.y.mul(0.4)).add(patches.mul(0.5)).toVar();
  /** Where the blades end. */
  const ended = smoothstep(26, 58, positionWorld.sub(cameraPosition).length()).toVar();
  const meadow = mix(
    vec3(1),
    mix(vec3(0.5, 0.66, 0.58), vec3(1.3, 1.12, 0.82), smoothstep(-0.55, 0.55, tufts)),
    beyond.mul(0.85),
  )
    // Blades shade each other, so the ground has to get darker where they end.
    .mul(mix(vec3(1), vec3(0.72, 0.8, 0.5), ended))
    .mul(grain.x.mul(0.75).add(fine.x.mul(0.55)).mul(ended).add(1));
  const clover = smoothstep(0.22, 0.6, medium.w.add(wide.w.mul(0.7)).add(fine.z.mul(0.35)))
    .mul(beyond)
    .mul(awake)
    .mul(0.3);
  const turf = mix(
    grassGroundColor(place, awake).mul(lawn.height.mul(0.5).add(0.75)).mul(meadow),
    mix(vec3(0.42, 0.3, 0.46), vec3(0.62, 0.56, 0.36), step(0, wide.z)),
    clover,
  );

  // Streets. Each district group has its own paving, and grid streets have aligned slabs.
  const turn = select(place.x.lessThan(0), float(0.22), float(0.62));
  const c = turn.cos();
  const s = turn.sin();
  const aligned = vec2(place.x.mul(c).add(place.y.mul(s)), place.y.mul(c).sub(place.x.mul(s)));
  const isHex = step(paving, 0.5);
  const isGravel = step(1.5, paving);
  const curb = smoothstep(-0.42, -0.36, street).mul(smoothstep(0.03, -0.03, street));
  const gutter = smoothstep(-0.62, -0.58, street).mul(smoothstep(-0.4, -0.44, street));
  const slope = vec2(
    fieldsAt(fields, place.add(vec2(1, 0))).x.sub(fieldsAt(fields, place.sub(vec2(1, 0))).x),
    fieldsAt(fields, place.add(vec2(0, 1))).x.sub(fieldsAt(fields, place.sub(vec2(0, 1))).x),
  )
    .length()
    .mul(0.5);
  // Distance to the middle of the wheel track, in metres even where the field is stretched.
  const beside = abs(street.add(1.77).div(max(slope, 0.5)));
  // Cobbled streets have a smooth track for wheels on both sides, framed by glass tiles. In the
  // middle of a street the field is not exact enough for lines.
  const strip = smoothstep(0.35, 0.33, beside)
    .mul(isGravel)
    .mul(smoothstep(0.12, 0.08, steep))
    .mul(smoothstep(0.8, 0.9, slope))
    .toVar();
  const frame = smoothstep(0.045, 0.035, abs(beside.sub(0.29))).mul(strip);
  const inlay = streetInlay(
    place,
    aligned,
    street,
    isGravel.max(isHex).oneMinus(),
    steep,
    slope,
    shore,
    wide,
  );
  const setts = step(0.5, inlay.setts).toVar();
  const smooth = curb.max(strip).max(inlay.ribbon.mul(isGravel)).toVar();
  const layer = select(
    smooth.greaterThan(0.5),
    float(surfaceId('limestone')),
    select(
      isGravel.greaterThan(0.5),
      float(surfaceId('cobble')),
      select(
        isHex.max(setts).greaterThan(0.5),
        float(surfaceId('plaster')),
        float(surfaceId('paving')),
      ),
    ),
  );
  const road = surfaces.sample(layer, mix(aligned, place, isHex.max(isGravel)));
  const hex = hexagons(place, HEX_SIZE);
  const joint = float(1)
    .sub(smoothstep(0.012, 0.032, hex.joint))
    .mul(isHex);
  // Whole slabs of a darker stone form bands that wind through the centre.
  const band = noise4Sharp(hex.middle.mul(0.075)).x.toVar();
  const basalt = smoothstep(0.1, 0.09, abs(band.sub(0.05)));
  const slab = mix(
    vec3(1),
    mix(vec3(0.62, 0.615, 0.595), vec3(0.33, 0.37, 0.4), basalt).mul(hex.random.mul(0.3).add(0.88)),
    isHex,
  );
  const planted = step(PLANTED_HEX, hex.random)
    .mul(isHex)
    .mul(smoothstep(0.05, 0.08, hex.joint));
  // Feet polish the middle of the street, dust and damp gather along the kerb.
  const worn = medium.y.mul(0.6).add(fine.y.mul(0.4)).toVar();
  const damp = smoothstep(-1.9, -0.45, street.add(worn.mul(1.1)));
  const stain = mix(float(1), 0.68, damp).mul(worn.mul(0.24).add(1));
  const paved = mix(
    road.albedo
      .mul(slab)
      .mul(inlay.color)
      .mul(mix(1, 0.62, setts))
      .mul(stain)
      .mul(mix(vec3(1), vec3(0.42, 0.68, 0.66).mul(grain.z.add(1)), frame)),
    vec3(0.09, 0.1, 0.07),
    joint.mul(0.8),
  );
  // Moss settles between the stones, mostly where nobody walks.
  const seam = smoothstep(0.42, 0.16, road.height)
    .mul(isHex.oneMinus())
    .mul(
      smoothstep(-2.6, -0.5, street.add(patches.mul(1.6))).max(
        smoothstep(0.02, 0.3, medium.w.add(fine.w.mul(0.45))).mul(isGravel),
      ),
    )
    .mul(smooth.oneMinus());
  const mossed = mix(paved, vec3(0.1, 0.17, 0.045), seam.mul(0.8));
  const petals = fallenPetals(place, street, awake, { fine, grain, medium, wide });
  // Trams run through lawn with an edge of pale stone.
  // The field has one value every two metres. The mean of four places turns its corners into curves.
  const around = (x: number, z: number): Node<'float'> =>
    fieldsAt(greens, place.add(vec2(x, z).mul(0.8))).x;
  const lawnEdge = around(1, 1)
    .add(around(-1, 1))
    .add(around(1, -1))
    .add(around(-1, -1))
    .mul(0.25)
    .toVar();
  const track = smoothstep(0.02, -0.02, lawnEdge.sub(road.height.mul(0.03))).toVar();
  const kerbstone = smoothstep(0.24, 0.22, lawnEdge).mul(track.oneMinus());
  const open = planted.max(track).toVar();
  const stones = mix(mossed, vec3(0.5, 0.48, 0.44).mul(road.height.mul(0.3).add(0.8)), kerbstone);
  const roadColor = mix(mix(stones, turf, open), petals.rgb, petals.a).mul(
    float(1).sub(gutter.mul(0.55)),
  );

  // The lawn grows over the edge of the paving a little.
  // Below bridges the bank is much too steep for paving.
  const onStreet = smoothstep(
    0.06,
    -0.04,
    street.add(wobble.mul(0.12)).sub(road.height.mul(0.05)),
  ).mul(smoothstep(0.2, 0.1, steep));
  const wet = smoothstep(0.75, 0.05, positionWorld.y).mul(smoothstep(6, 1, shore));
  const dusty = mix(vec3(1.06, 0.98, 0.86), vec3(1), awake);
  const sand = sandyGround({ place, fine, grain, medium, wide });
  const { beach, sandy, bed, deep, soaked, film, foam } = sand;
  const inlandGround = mix(
    turf,
    mix(
      second.albedo.mul(mix(vec3(1), rock.tone, rough)),
      turf.mul(vec3(1.05, 0.9, 0.62)).mul(lawn.height.mul(0.7).add(0.45)),
      mossy,
    ),
    groundMix,
  );
  const ground = mix(mix(inlandGround, beach, sandy), bed, deep);
  const color = mix(ground, roadColor, onStreet)
    .mul(dusty)
    .mul(float(1).sub(wet.mul(0.45).mul(deep.oneMinus())));

  const hard = onStreet.mul(open.oneMinus()).toVar();
  const flatNormal = mix(mix(lawn.normal, second.normal, groundMix), road.normal, hard);
  const relief = mix(
    mix(
      vec3(flatNormal.x, 0, flatNormal.y.negate()),
      rock.relief(mix(second.normal, lawn.normal, mossy)),
      rough.mul(groundMix).mul(hard.oneMinus()),
    ),
    sand.relief,
    sandy.max(deep).mul(hard.oneMinus()),
  );
  const material = new MeshStandardNodeMaterial();
  material.colorNode = color;
  // Seen flat, a smooth lawn would shine like a floor. Blades look at the camera instead.
  const standing = normalize(cameraPosition.sub(positionWorld)).mul(
    ended
      .mul(0.9)
      .mul(max(hard, groundMix).max(sandy).oneMinus())
      .mul(smoothstep(0.4, 0.2, steep)),
  );
  material.normalNode = transformNormalToView(
    normalize(normalWorldGeometry.add(relief).add(standing)),
  );
  // Evening dew lets the stones mirror the sky and the windows.
  const sheen = road.roughness.mul(worn.mul(0.34).add(mix(0.92, 0.6, dusk)));
  const sandSheen = mix(mix(0.95, 0.5, soaked), 0.07, film).add(foam.mul(0.7));
  material.roughnessNode = mix(
    mix(
      mix(mix(lawn.roughness, second.roughness, groundMix), sandSheen, sandy),
      clamp(sheen, 0.24, 1),
      hard,
    ),
    float(0.22),
    wet.mul(0.7),
  ).max(deep.mul(0.9));
  material.aoNode = mix(
    mix(
      mix(lawn.occlusion, second.occlusion.mul(mix(1, rock.shade, rough)), groundMix),
      1,
      sandy.max(deep),
    ),
    road.occlusion,
    hard,
  );
  // At night, waves of light run through the joints of the paving where the quarter is awake.
  const ripple = sin(place.x.mul(0.11).add(place.y.mul(0.07)).add(wide.x.mul(5)).sub(time));
  const wave = pow(ripple.mul(0.5).add(0.5), 9);
  // A line of light follows the trams along the edge of their lawn.
  const guide = smoothstep(0.035, 0.02, abs(lawnEdge.sub(0.12)));
  const alive = smoothstep(0.55, 0.95, awake).mul(dusk);
  const seams = joint.mul(open.oneMinus()).mul(wave).mul(0.75);
  // At dusk the golden thread in the glass ribbon shows the way through every street.
  const thread = inlay.gold.mul(dusk).mul(mix(0.12, 0.4, awake).add(wave.mul(2)));
  material.emissiveNode = vec3(0.3, 1, 0.72)
    .mul(seams.add(guide.mul(wave.mul(1.6).add(0.35))))
    .mul(alive)
    .add(vec3(1, 0.62, 0.24).mul(thread))
    .mul(onStreet);
  return material;
}
