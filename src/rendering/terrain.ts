import { rockBeds } from './banks.ts';
import { CELLS, noise4, noise4Sharp } from './noise-map.ts';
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
  property,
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
  /** `dx` and `dy` are the steps of `uv` to the next pixels. Reads inside of a branch need them. */
  sample(
    layer: Node<'float'>,
    uv: Node<'vec2'>,
    dx?: Node<'vec2'>,
    dy?: Node<'vec2'>,
  ): SurfaceSample;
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

/** Steps of a texture coordinate to the next pixels. Reads inside of a branch can't find them. */
interface Steps {
  dx: Node<'vec2'>;
  dy: Node<'vec2'>;
}

const stepsOf = (uv: Node<'vec2'>): Steps => ({ dx: uv.dFdx().toVar(), dy: uv.dFdy().toVar() });

/** Noise inside of a branch. The steps to the next pixels choose the mipmap. */
const noise4Grad = (place: Node<'vec2'>, dx: Node<'vec2'>, dy: Node<'vec2'>): Node<'vec4'> =>
  (noise4(place) as unknown as { grad(dx: Node<'vec2'>, dy: Node<'vec2'>): Node<'vec4'> }).grad(
    dx.div(CELLS),
    dy.div(CELLS),
  );

/** What the ground needs of each texture. */
interface Sampled {
  albedo: Node<'vec3'>;
  normal: Node<'vec3'>;
  /** Roughness, occlusion and height. */
  rest: Node<'vec3'>;
}

/** Variables for a texture that is only read where it can be seen. */
const unread = (height: number): Sampled => ({
  albedo: vec3(0).toVar(),
  normal: vec3(0, 0, 1).toVar(),
  rest: vec3(1, 1, height).toVar(),
});

// The colour runs first and fills these. The other slots of the material only read them.
const groundNormal = property('vec3', 'groundNormal');
const groundRoughness = property('float', 'groundRoughness');
const groundOcclusion = property('float', 'groundOcclusion');
const groundLight = property('vec3', 'groundLight');

/**
 * The ground covers half of the picture, and most of its pixels are either plain street or plain
 * lawn. So each of both parts sits in a branch of its own, and textures are only read where they
 * can be seen.
 */
export function createTerrainMaterial(options: TerrainOptions): MeshStandardNodeMaterial {
  const { surfaces, fields, greens, awake: awakeNode, dusk } = options;
  const sampleInto = (
    to: Sampled,
    layer: Node<'float'>,
    uv: Node<'vec2'>,
    { dx, dy }: Steps,
  ): void => {
    const from = surfaces.sample(layer, uv, dx, dy);
    to.albedo.assign(from.albedo);
    to.normal.assign(from.normal);
    to.rest.assign(vec3(from.roughness, from.occlusion, from.height));
  };

  const shade = Fn(() => {
    const place = positionWorld.xz.toVar();
    const awake = awakeNode.toVar();
    const field = fieldsAt(fields, place).toVar();
    const fine = noise4(place.mul(0.9)).toVar();
    const grain = noise4(place.mul(3.1)).toVar();
    const medium = noise4(place.mul(0.17)).toVar();
    const wide = noise4(place.mul(0.03)).toVar();
    const wobble = fine.x.mul(0.5).add(grain.x.mul(0.2)).toVar();
    const street = field.x;
    const shore = field.y;
    const paving = field.w;
    const up = normalWorldGeometry.toVar();
    const steep = float(1).sub(up.y).toVar();
    const patches = noise4(place.mul(0.045)).x.mul(0.6).add(medium.x.mul(0.4)).toVar();
    const reach = positionWorld.sub(cameraPosition).length().toVar();
    /** Where the blades end. */
    const ended = smoothstep(26, 58, reach).toVar();
    const wet = smoothstep(0.75, 0.05, positionWorld.y).mul(smoothstep(6, 1, shore));
    const sand = sandyGround({ place, fine, grain, medium, wide });
    const { beach, sandy, bed, deep, soaked, film, foam } = sand;

    // The lawn grows over the edge of the paving a little.
    // Below bridges the bank is much too steep for paving.
    const border = street.add(wobble.mul(0.12)).toVar();
    const mayBeStreet = border.lessThan(0.11).and(steep.lessThan(0.2));
    const level = smoothstep(0.2, 0.1, steep).toVar();

    const placeSteps = stepsOf(place);

    // Streets. Each district group has its own paving, and grid streets have aligned slabs.
    const turn = select(place.x.lessThan(0), float(0.22), float(0.62));
    const c = turn.cos();
    const s = turn.sin();
    const aligned = vec2(
      place.x.mul(c).add(place.y.mul(s)),
      place.y.mul(c).sub(place.x.mul(s)),
    ).toVar();
    const isHex = step(paving, 0.5).toVar();
    const isGravel = step(1.5, paving).toVar();
    const roadUv = mix(aligned, place, isHex.max(isGravel)).toVar();
    const roadSteps = stepsOf(roadUv);

    const road = unread(0);
    const onStreet = float(0).toVar();
    const open = float(0).toVar();
    const worn = medium.y.mul(0.6).add(fine.y.mul(0.4)).toVar();
    /** Colour of the street, except where the lawn shows through. */
    const stones = vec3(0).toVar();
    const petals = vec4(0).toVar();
    const gutter = float(0).toVar();
    const light = vec3(0).toVar();
    If(mayBeStreet, () => {
      const curb = smoothstep(-0.42, -0.36, street).mul(smoothstep(0.03, -0.03, street));
      gutter.assign(smoothstep(-0.62, -0.58, street).mul(smoothstep(-0.4, -0.44, street)));
      // Only the lines along the kerb need the slope of the field.
      const slope = float(0).toVar();
      If(street.greaterThan(-2.8).and(street.lessThan(-0.4)), () => {
        const at = (x: number, z: number): Node<'float'> =>
          fieldsAt(fields, place.add(vec2(x, z))).x;
        slope.assign(
          vec2(at(1, 0).sub(at(-1, 0)), at(0, 1).sub(at(0, -1)))
            .length()
            .mul(0.5),
        );
      });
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
      sampleInto(road, layer, roadUv, roadSteps);
      const height = road.rest.z;
      onStreet.assign(smoothstep(0.06, -0.04, border.sub(height.mul(0.05))).mul(level));

      const joint = float(0).toVar();
      const planted = float(0).toVar();
      const slab = vec3(1).toVar();
      If(isHex.greaterThan(0.5), () => {
        const hex = hexagons(place, HEX_SIZE);
        joint.assign(smoothstep(0.012, 0.032, hex.joint).oneMinus());
        // Whole slabs of a darker stone form bands that wind through the centre.
        const band = noise4Sharp(hex.middle.mul(0.075)).x;
        const basalt = smoothstep(0.1, 0.09, abs(band.sub(0.05)));
        slab.assign(
          mix(vec3(0.62, 0.615, 0.595), vec3(0.33, 0.37, 0.4), basalt).mul(
            hex.random.mul(0.3).add(0.88),
          ),
        );
        planted.assign(step(PLANTED_HEX, hex.random).mul(smoothstep(0.05, 0.08, hex.joint)));
      });

      // Feet polish the middle of the street, dust and damp gather along the kerb.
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
      const seam = smoothstep(0.42, 0.16, height)
        .mul(isHex.oneMinus())
        .mul(
          smoothstep(-2.6, -0.5, street.add(patches.mul(1.6))).max(
            smoothstep(0.02, 0.3, medium.w.add(fine.w.mul(0.45))).mul(isGravel),
          ),
        )
        .mul(smooth.oneMinus());
      const mossed = mix(paved, vec3(0.1, 0.17, 0.045), seam.mul(0.8));
      petals.assign(fallenPetals(place, street, awake, { fine, grain, medium, wide }));
      // Trams run through lawn with an edge of pale stone.
      const lawnEdge = fieldsAt(greens, place).x.toVar();
      // The field has one value every two metres. The mean of four places turns its corners into
      // curves.
      If(lawnEdge.lessThan(3), () => {
        const around = (x: number, z: number): Node<'float'> =>
          fieldsAt(greens, place.add(vec2(x, z).mul(0.8))).x;
        lawnEdge.assign(
          around(1, 1).add(around(-1, 1)).add(around(1, -1)).add(around(-1, -1)).mul(0.25),
        );
      });
      const track = smoothstep(0.02, -0.02, lawnEdge.sub(height.mul(0.03))).toVar();
      const kerbstone = smoothstep(0.24, 0.22, lawnEdge).mul(track.oneMinus());
      open.assign(planted.max(track));
      stones.assign(mix(mossed, vec3(0.5, 0.48, 0.44).mul(height.mul(0.3).add(0.8)), kerbstone));

      // At night, waves of light run through the joints of the paving where the quarter is awake.
      If(dusk.greaterThan(0), () => {
        const ripple = sin(place.x.mul(0.11).add(place.y.mul(0.07)).add(wide.x.mul(5)).sub(time));
        const wave = pow(ripple.mul(0.5).add(0.5), 9).toVar();
        // A line of light follows the trams along the edge of their lawn.
        const guide = smoothstep(0.035, 0.02, abs(lawnEdge.sub(0.12)));
        const alive = smoothstep(0.55, 0.95, awake).mul(dusk);
        const seams = joint.mul(open.oneMinus()).mul(wave).mul(0.75);
        // At dusk the golden thread in the glass ribbon shows the way through every street.
        const thread = inlay.gold.mul(dusk).mul(mix(0.12, 0.4, awake).add(wave.mul(2)));
        light.assign(
          vec3(0.3, 1, 0.72)
            .mul(seams.add(guide.mul(wave.mul(1.6).add(0.35))))
            .mul(alive)
            .add(vec3(1, 0.62, 0.24).mul(thread))
            .mul(onStreet),
        );
      });
    });
    const hard = onStreet.mul(open.oneMinus()).toVar();

    // Open ground: lawn, soil near water, rock on steep slopes.
    const rough = smoothstep(0.27, 0.4, steep.add(wobble.mul(0.11))).toVar();
    const rock = rockBeds(medium, rough);
    const isRock = rough.greaterThan(0.3);
    const secondUv = select(
      isRock,
      rock.uv,
      mix(place.mul(0.8), rock.flat, step(0.12, steep)),
    ).toVar();
    const secondSteps = stepsOf(secondUv);
    const lawn = unread(0.5);
    const second = unread(0.5);
    const groundMix = float(0).toVar();
    const mossy = rock.moss.mul(rough).toVar();
    const turf = vec3(0).toVar();
    const inlandGround = vec3(0).toVar();
    If(hard.lessThan(1), () => {
      sampleInto(lawn, float(surfaceId('grass')), place, placeSteps);
      const height = lawn.rest.z;
      const bank = smoothstep(1.6, -0.6, shore.add(wobble));
      const bare = clamp(
        rough.max(bank).max(smoothstep(0.25, 0.7, patches.mul(0.8).sub(awake.mul(0.7)))),
        0,
        1,
      ).toVar();
      // The height of the stones moves the border by 0.3 at most. Below that there is only lawn.
      If(bare.greaterThan(0.05), () => {
        sampleInto(
          second,
          select(isRock, float(surfaceId('rock')), float(surfaceId('earth'))),
          secondUv,
          secondSteps,
        );
        groundMix.assign(smoothstep(0.35, 0.65, bare.add(second.rest.z.sub(height).mul(0.3))));
      });

      // The same colour as the blades that stand on it, with a little of the texture as relief.
      // Blades shade each other, so the ground has to get darker where they end.
      const meadow = mix(vec3(1), vec3(0.72, 0.8, 0.5), ended)
        .mul(grain.x.mul(0.75).add(fine.x.mul(0.55)).mul(ended).add(1))
        .toVar();
      const clover = float(0).toVar();
      // Beyond the blades, tufts, clover and drifts of dry and lush grass keep meadows from looking
      // flat.
      const beyond = smoothstep(38, 120, reach).toVar();
      If(beyond.greaterThan(0), () => {
        // Turned against the grid of the noise, or its rows would show on flat ground.
        const turned = (v: Node<'vec2'>): Node<'vec2'> =>
          vec2(v.x.mul(0.8).sub(v.y.mul(0.6)), v.x.mul(0.6).add(v.y.mul(0.8))).mul(0.31);
        const loose = noise4Grad(
          turned(place).add(medium.xz.mul(0.7)),
          turned(placeSteps.dx),
          turned(placeSteps.dy),
        );
        const tufts = medium.y.mul(0.4).add(loose.y.mul(0.4)).add(patches.mul(0.5));
        meadow.mulAssign(
          mix(
            vec3(1),
            mix(vec3(0.5, 0.66, 0.58), vec3(1.3, 1.12, 0.82), smoothstep(-0.55, 0.55, tufts)),
            beyond.mul(0.85),
          ),
        );
        clover.assign(
          smoothstep(0.22, 0.6, medium.w.add(wide.w.mul(0.7)).add(fine.z.mul(0.35)))
            .mul(beyond)
            .mul(awake)
            .mul(0.3),
        );
      });
      turf.assign(
        mix(
          grassGroundColor(place, awake).mul(height.mul(0.5).add(0.75)).mul(meadow),
          mix(vec3(0.42, 0.3, 0.46), vec3(0.62, 0.56, 0.36), step(0, wide.z)),
          clover,
        ),
      );
      inlandGround.assign(
        mix(
          turf,
          mix(
            second.albedo.mul(mix(vec3(1), rock.tone, rough)),
            turf.mul(vec3(1.05, 0.9, 0.62)).mul(height.mul(0.7).add(0.45)),
            mossy,
          ),
          groundMix,
        ),
      );
    });

    const roadColor = mix(mix(stones, turf, open), petals.rgb, petals.a).mul(
      float(1).sub(gutter.mul(0.55)),
    );
    const dusty = mix(vec3(1.06, 0.98, 0.86), vec3(1), awake);
    const ground = mix(mix(inlandGround, beach, sandy), bed, deep);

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
    // Seen flat, a smooth lawn would shine like a floor. Blades look at the camera instead.
    const standing = normalize(cameraPosition.sub(positionWorld)).mul(
      ended
        .mul(0.9)
        .mul(max(hard, groundMix).max(sandy).oneMinus())
        .mul(smoothstep(0.4, 0.2, steep)),
    );
    groundNormal.assign(normalize(up.add(relief).add(standing)));
    // Evening dew lets the stones mirror the sky and the windows.
    const sheen = road.rest.x.mul(worn.mul(0.34).add(mix(0.92, 0.6, dusk)));
    const sandSheen = mix(mix(0.95, 0.5, soaked), 0.07, film).add(foam.mul(0.7));
    groundRoughness.assign(
      mix(
        mix(
          mix(mix(lawn.rest.x, second.rest.x, groundMix), sandSheen, sandy),
          clamp(sheen, 0.24, 1),
          hard,
        ),
        float(0.22),
        wet.mul(0.7),
      ).max(deep.mul(0.9)),
    );
    groundOcclusion.assign(
      mix(
        mix(
          mix(lawn.rest.y, second.rest.y.mul(mix(1, rock.shade, rough)), groundMix),
          1,
          sandy.max(deep),
        ),
        road.rest.y,
        hard,
      ),
    );
    groundLight.assign(light);
    return mix(ground, roadColor, onStreet)
      .mul(dusty)
      .mul(float(1).sub(wet.mul(0.45).mul(deep.oneMinus())));
  });

  const material = new MeshStandardNodeMaterial();
  material.colorNode = shade();
  material.normalNode = transformNormalToView(groundNormal);
  material.roughnessNode = groundRoughness;
  material.aoNode = groundOcclusion;
  material.emissiveNode = groundLight;
  return material;
}
