import {
  abs,
  cameraPosition,
  dot,
  exp,
  float,
  floor,
  Fn,
  fract,
  If,
  log2,
  max,
  mix,
  normalize,
  positionWorld,
  pow,
  sin,
  smoothstep,
  sqrt,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  BackSide,
  CanvasTexture,
  Mesh,
  MeshBasicNodeMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type Node,
  type Texture,
  type TextureNode,
} from 'three/webgpu';
import type { CityPlan } from '../../world/plan/plan.ts';
import { TERRAIN_HALF } from '../../world/plan/layout.ts';
import { ELEVATOR } from '../../world/harbour/layout.ts';
import { noise4 } from '../noise-map.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** Radius of the earth. All lengths in this shader are kilometres. */
const R = 6371;
/** Middle of the city, seen from the foot of the tether. */
const HOME = { x: -ELEVATOR.x / 1000, z: -ELEVATOR.z / 1000 } as const;
const SIZE = 768;
/** Texels of the noise map between two of its values. */
const TEXELS = 8;

/** The city from high above: streets, roofs and gardens, and its windows in the alpha channel. */
function paintCity(plan: CityPlan): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d')!;
  const scale = SIZE / (2 * TERRAIN_HALF);
  const image = c.createImageData(SIZE, SIZE);
  for (let k = 0; k < SIZE; k++)
    for (let i = 0; i < SIZE; i++) {
      const x = (i + 0.5) / scale - TERRAIN_HALF;
      const z = (k + 0.5) / scale - TERRAIN_HALF;
      const h = plan.height.sample(x, z);
      const at = (k * SIZE + i) * 4;
      const wet = h < 0.25;
      const shade = 0.8 + (plan.height.sample(x - 6, z) - h) * 0.07;
      image.data[at] = (wet ? 34 : 104) * shade;
      image.data[at + 1] = (wet ? 92 : 124) * shade;
      image.data[at + 2] = (wet ? 112 : 66) * shade;
      image.data[at + 3] = 255;
    }
  c.putImageData(image, 0, 0);
  const roofs = ['#c98a63', '#d8b68c', '#b9c2b2', '#8fae86', '#cfd6cf'];
  plan.lots.forEach((lot, i) => {
    if (lot.floors === 0) return;
    c.save();
    c.translate((lot.x + TERRAIN_HALF) * scale, (lot.z + TERRAIN_HALF) * scale);
    c.rotate(lot.facing);
    const [d, w] = [Math.max(1.2, lot.depth * scale), Math.max(1.2, lot.width * scale)];
    c.fillStyle = 'rgba(20,30,30,0.5)';
    c.fillRect(-d / 2 + 0.8, -w / 2 + 0.8, d, w);
    c.fillStyle = roofs[i % roofs.length]!;
    c.fillRect(-d / 2, -w / 2, d, w);
    c.restore();
  });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  return map;
}

function paintLights(plan: CityPlan): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d')!;
  const scale = SIZE / (2 * TERRAIN_HALF);
  c.fillStyle = '#000';
  c.fillRect(0, 0, SIZE, SIZE);
  c.globalCompositeOperation = 'lighter';
  for (const { x, z } of plan.lamps) {
    c.fillStyle = 'rgba(255,170,80,0.42)';
    c.fillRect((x + TERRAIN_HALF) * scale - 0.8, (z + TERRAIN_HALF) * scale - 0.8, 1.6, 1.6);
  }
  for (const { x, z, floors } of plan.lots) {
    if (floors === 0) continue;
    c.fillStyle = floors > 6 ? 'rgba(150,235,215,0.5)' : 'rgba(255,190,110,0.32)';
    c.fillRect((x + TERRAIN_HALF) * scale - 1, (z + TERRAIN_HALF) * scale - 1, 2, 2);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  return map;
}

const hash3 = (p: V3): V3 =>
  fract(
    sin(
      vec3(
        dot(p, vec3(127.1, 311.7, 74.7)),
        dot(p, vec3(269.5, 183.3, 246.1)),
        dot(p, vec3(113.5, 271.9, 124.6)),
      ),
    ).mul(43758.5453),
  ) as unknown as V3;

/** Noise from 0 to 1 at places that don't get smaller. */
const still = (place: Node): Node<'vec4'> =>
  (noise4(place as never) as unknown as TextureNode<'vec4'>)
    .level(float(0))
    .mul(0.75)
    .add(0.5) as unknown as Node<'vec4'>;

/** One layer of stars. Each cell of a grid through which the sphere cuts holds at most one. */
const starLayer = (direction: V3, cells: number, share: number, size: number): V3 => {
  const p = direction.mul(cells).toVar();
  const cell = floor(p).toVar();
  const h = hash3(cell).toVar();
  const place = cell.add(vec3(0.5)).add(h.sub(0.5).mul(0.55));
  const off = normalize(place).sub(direction).length();
  const bright = pow(fract(h.x.mul(91.7)), 5)
    .mul(1.6)
    .add(0.1);
  const spot = smoothstep(size, size * 0.25, off);
  const tint = mix(vec3(0.72, 0.82, 1), vec3(1, 0.86, 0.68), fract(h.y.mul(37.3)));
  return tint
    .mul(spot)
    .mul(bright)
    .mul(smoothstep(1 - share, 1 - share + 0.01, fract(h.z.mul(57.1)))) as unknown as V3;
};

/** The earth below and the stars above, for every height from the clouds to the end of the tether. */
export class Earth {
  readonly mesh: Mesh;
  /** Height above the sea in km. */
  readonly height = uniform(2);
  readonly sun = uniform(new Vector3(-1, 0.1, 0));
  /** Radius in km up to which the towns have answered. */
  readonly answer = uniform(0);
  readonly time = uniform(0);
  /** Brightness of the sun disc and its glow. The light for reflections leaves it out. */
  readonly glare = uniform(1);
  /** Angle of a pixel. */
  readonly pixel = uniform(0.0009);
  private readonly textures: Texture[];

  constructor(plan: CityPlan) {
    const [city, lights] = (this.textures = [paintCity(plan), paintLights(plan)]);
    const material = new MeshBasicNodeMaterial({ side: BackSide, fog: false, depthWrite: false });
    const direction = normalize(positionWorld.sub(cameraPosition));
    material.colorNode = vec4(this.look(direction as unknown as V3, city!, lights!), 1);
    this.mesh = new Mesh(new SphereGeometry(1, 64, 40), material);
    this.mesh.scale.setScalar(6000);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }

  private look(ray: V3, city: Texture, lights: Texture): V3 {
    const { height: h, sun, answer, time, glare } = this;
    return Fn(() => {
      const d = normalize(ray).toVar();
      const toSun = d.dot(sun).toVar();
      const b = d.y.mul(h.add(R)).toVar();
      const c = h.mul(h.add(2 * R)).toVar();
      const disc = b.mul(b).sub(c).toVar();
      const color = vec3(0).toVar();
      /** How much air is around the camera: 1 at the sea, 0 in space. */
      const dense = exp(h.div(-13)).toVar();
      const day = smoothstep(-0.12, 0.18, sun.y).toVar();
      const hit = d.y.lessThan(0).and(disc.greaterThan(0)).toVar();
      If(hit, () => {
        const root = sqrt(disc).toVar();
        const t = c.div(root.sub(b)).toVar();
        const q = d.xz.mul(t).toVar() as unknown as V2;
        const n = vec3(q.x, h.add(R).add(d.y.mul(t)), q.y)
          .div(R)
          .toVar();
        const far = q.length().toVar();
        const facing = root.div(R).toVar();
        // Width of a pixel on the ground. Mipmaps are chosen by hand, because this is a branch.
        const foot = t
          .mul(this.pixel)
          .div(pow(facing.max(0.02), 0.6))
          .toVar();
        const noise = (place: Node, scale: number): Node<'vec4'> =>
          (noise4(place as never) as unknown as TextureNode<'vec4'>)
            .level(log2(foot.mul(scale * TEXELS)).max(0))
            .mul(0.75)
            .add(0.5) as unknown as Node<'vec4'>;
        const lit = n.dot(sun).toVar();
        const light = smoothstep(-0.05, 0.3, lit).toVar();
        const evening = smoothstep(0.3, 0.02, lit).toVar();

        // The coast runs from west to east. It is straight at home and gets bays far away.
        const wide = far.sub(3.8).max(0).mul(0.42).min(520).toVar();
        const a = noise(q.mul(0.0023).add(vec2(3.3, 7.1)), 0.0023).toVar();
        const m = noise(q.mul(0.013).add(vec2(9.1, 2.4)), 0.013).toVar();
        const s = noise(q.mul(0.083), 0.083).toVar();
        const rough = a.x
          .sub(0.5)
          .mul(2.1)
          .add(m.x.sub(0.5).mul(0.62))
          .add(s.x.sub(0.5).mul(0.16))
          .toVar();
        const inland = q.y.add(3.25).negate().add(rough.mul(wide)).toVar();
        // Islands in the south
        const isles = smoothstep(0.66, 0.7, a.z.add(m.y.sub(0.5).mul(0.35))).mul(
          smoothstep(90, 260, far),
        );
        const edge = float(0.05).add(far.mul(0.0028)).toVar();
        const land = smoothstep(edge.negate(), edge, inland).max(isles).toVar();

        // Deserts lie far away from home.
        const dry = smoothstep(0.52, 0.72, a.y.add(m.z.sub(0.5).mul(0.4)))
          .mul(smoothstep(240, 900, far))
          .toVar();
        const green = mix(vec3(0.035, 0.09, 0.028), vec3(0.11, 0.17, 0.05), m.y);
        const sand = mix(vec3(0.24, 0.19, 0.11), vec3(0.36, 0.29, 0.18), m.w);
        const ground = mix(green, sand, dry).mul(s.y.mul(0.6).add(0.7)).toVar();
        // Woods, fields and lakes, as long as the climber is low enough to tell them apart.
        const u = noise(q.mul(0.52).add(vec2(2.2, 8.4)), 0.52).toVar();
        const v = noise(q.mul(2.6), 2.6).toVar();
        const w = noise(q.mul(12.5), 12.5).toVar();
        const sharp = smoothstep(0.85, 0.06, foot).toVar();
        // Whole regions are rather forest or rather farmland, or the land would look like a camouflage.
        const region = s.w.mul(0.5).add(m.w.mul(0.32)).toVar();
        const wood = smoothstep(
          0.68,
          0.8,
          region.add(u.x.mul(0.38)).add(v.x.mul(0.2)).add(w.x.mul(0.08)),
        );
        const meadow = mix(vec3(0.05, 0.115, 0.026), vec3(0.1, 0.15, 0.044), v.y).mul(
          w.y.mul(0.5).add(0.75),
        );
        const trees = vec3(0.02, 0.066, 0.02).mul(w.z.mul(0.9).add(0.55));
        const crop = smoothstep(0.52, 0.62, v.z).mul(0.24);
        const close = mix(
          mix(meadow, mix(vec3(0.16, 0.15, 0.06), vec3(0.09, 0.16, 0.04), w.w), crop),
          trees,
          wood,
        );
        ground.assign(mix(ground, close, sharp.mul(dry.oneMinus()).mul(0.85)));
        // Hills throw soft shadows, the longer the lower the sun stands.
        const lean = sun.xz.mul(0.32) as unknown as Node<'vec2'>;
        const slope = noise(q.mul(0.31), 0.31)
          .x.sub(noise(q.add(lean).mul(0.31), 0.31).x)
          .mul(2.6)
          .add(
            noise(q.mul(1.3), 1.3)
              .w.sub(noise(q.add(lean.mul(0.3)).mul(1.3), 1.3).w)
              .mul(1.3),
          );
        ground.mulAssign(mix(float(1), slope.add(1).clamp(0.35, 1.7), sharp.mul(0.8).add(0.1)));
        // Lakes lie together in some regions, and a few rivers wind through all of them.
        const lake = smoothstep(0.83, 0.85, s.y.mul(0.6).add(u.z.mul(0.55)).add(v.w.mul(0.1))).mul(
          sharp,
        );
        const river = smoothstep(0.016, 0.006, abs(noise(q.mul(0.06), 0.06).w.sub(0.5))).mul(sharp);
        const inner = max(lake, river.mul(0.85)).toVar();
        ground.assign(mix(ground, vec3(0.012, 0.062, 0.092), inner));
        const beach = smoothstep(0.2, 0.05, inland).mul(sharp);
        ground.assign(mix(ground, vec3(0.5, 0.42, 0.28), beach));
        const peaks = smoothstep(0.6, 0.75, m.w.add(s.z.sub(0.5).mul(0.5))).mul(
          smoothstep(80, 300, inland),
        );
        ground.assign(mix(ground, vec3(0.62, 0.66, 0.72), peaks.mul(0.7)));
        const shallow = smoothstep(-26, 0, inland).max(smoothstep(0.6, 0.66, a.z).mul(0.6));
        const sea = mix(
          vec3(0.006, 0.026, 0.075),
          vec3(0.014, 0.13, 0.17),
          shallow.mul(0.8),
        ).toVar();
        // The sun lies on the water.
        const half = normalize(sun.sub(d));
        const wave = m.z.sub(0.5).mul(0.05);
        const glint = pow(max(n.dot(half).add(wave), 0), 90)
          .mul(1.5)
          .add(pow(max(n.dot(half), 0), 600).mul(4));
        const sunlight = mix(vec3(1, 0.93, 0.82), vec3(1, 0.42, 0.14), evening).toVar();
        const direct = sunlight.mul(light).mul(2.3).toVar();
        const sky = vec3(0.05, 0.1, 0.2)
          .mul(light.mul(0.75))
          .add(vec3(0.05, 0.085, 0.17).mul(0.42))
          .toVar();
        const surface = mix(sea, ground, land).toVar();

        // The city itself, as long as it is more than a point.
        const home = q
          .sub(vec2(HOME.x, HOME.z))
          .mul(1000 / (2 * TERRAIN_HALF))
          .add(0.5)
          .toVar();
        const inCity = smoothstep(
          0.5,
          0.485,
          max(abs(home.x.sub(0.5)), abs(home.y.sub(0.5))),
        ).toVar();
        const map = vec2(home.x, home.y.oneMinus());
        const cityLevel = log2(foot.mul((1000 * SIZE) / (2 * TERRAIN_HALF)))
          .max(0)
          .toVar();
        const roofs = texture(city, map).level(cityLevel).rgb;
        surface.assign(mix(surface, roofs, inCity.mul(land.max(0.001))));

        // Clouds in several sizes. They drift slowly to the east.
        const drift = q.add(vec2(time.mul(0.02), 0)).toVar();
        const bend = noise(drift.mul(0.0016), 0.0016).xy.sub(0.5).mul(260);
        const big = noise(drift.add(bend).mul(0.0031).add(vec2(1.7, 5.2)), 0.0031).x.toVar();
        // The sky over the city stays open.
        const open = smoothstep(260, 40, far).mul(0.16).toVar();
        const coverAt = (p: V2): F =>
          big
            .mul(1.15)
            .sub(open)
            .add(
              noise(p.add(bend.mul(0.3)).mul(0.017), 0.017)
                .y.sub(0.5)
                .mul(0.62),
            )
            .add(noise(p.mul(0.11), 0.11).z.sub(0.5).mul(0.34))
            .add(noise(p.mul(0.6), 0.6).x.sub(0.5).mul(0.2)) as unknown as F;
        const cover = coverAt(drift as unknown as V2)
          .add(noise(drift.mul(3.4), 3.4).y.sub(0.5).mul(0.11))
          .toVar();
        const cloud = smoothstep(0.55, 0.82, cover).toVar();
        // The same clouds a little nearer to the sun: they throw shadows on the land and on each other.
        const before = coverAt(drift.add(sun.xz.mul(5)) as unknown as V2).toVar();
        const shadow = smoothstep(0.55, 0.85, before).mul(0.62).oneMinus();
        const relief = smoothstep(-0.16, 0.12, cover.sub(before));
        const thickness = smoothstep(0.6, 1.05, cover);
        const white = mix(vec3(0.85, 0.88, 0.92), vec3(1, 0.62, 0.42), evening)
          .mul(light.mul(1.15))
          .mul(mix(vec3(0.5, 0.57, 0.7), vec3(1.06, 1.05, 1.03), relief))
          .mul(thickness.mul(0.16).add(0.9))
          .add(vec3(0.016, 0.026, 0.052));
        const wet = max(land.oneMinus(), inner.mul(inCity.oneMinus()));
        color.assign(surface.mul(direct.mul(shadow).add(sky)));
        color.addAssign(sunlight.mul(glint).mul(light).mul(shadow).mul(wet));
        color.assign(mix(color, white, cloud.mul(0.93)));

        // Lights of the towns at night: bright cores in a web of streets, and a chain along the coast.
        const night = smoothstep(0.12, -0.03, lit).toVar();
        const coastal = exp(abs(inland).div(-24)).toVar();
        const people = smoothstep(0.42, 0.72, m.x.mul(0.5).add(a.w.mul(0.5)).add(coastal.mul(0.36)))
          .mul(land)
          .toVar();
        const spots = noise(q.mul(0.13), 0.13)
          .y.mul(0.56)
          .add(noise(q.mul(0.47).add(4.7), 0.47).x.mul(0.44))
          .toVar();
        const towns = smoothstep(0.6, 0.84, spots.add(people.mul(0.1)))
          .mul(people)
          .toVar();
        const line = (value: F, width: number): F =>
          smoothstep(width, 0, abs(value.sub(0.5))) as unknown as F;
        const web = line(noise(q.mul(0.045), 0.045).z as unknown as F, 0.022)
          .mul(0.5)
          .add(line(noise(q.mul(0.21), 0.21).w as unknown as F, 0.05).mul(towns.mul(1.4).add(0.22)))
          .add(
            line(noise(q.mul(0.8), 0.8).x as unknown as F, 0.09)
              .mul(towns)
              .mul(1.5),
          )
          .toVar();
        // Blocks and squares: small dots that melt together where the eye can't separate them.
        const grains = smoothstep(
          0.46,
          0.86,
          noise(q.mul(2.3), 2.3)
            .y.mul(0.6)
            .add(noise(q.mul(5.7), 5.7).z.mul(0.4)),
        )
          .mul(3.2)
          .add(0.14)
          .toVar();
        const glow = web
          .mul(people.mul(0.7).add(0.02))
          .mul(grains.mul(0.5).add(0.35))
          .mul(0.8)
          .add(pow(towns, 1.7).mul(grains).mul(0.8));
        const answered = smoothstep(answer.add(14), answer.sub(26), far).toVar();
        const front = smoothstep(130, 0, abs(far.sub(answer)))
          .mul(smoothstep(4, 60, answer))
          .toVar();
        const share = mix(float(0.05), 1, answered).add(front.mul(1.2));
        const warm = mix(vec3(1, 0.46, 0.15), vec3(1, 0.74, 0.42), pow(towns, 2));
        color.addAssign(
          warm.mul(glow).mul(share).mul(night).mul(cloud.mul(0.8).oneMinus()).mul(1.5),
        );
        color.addAssign(
          vec3(0.24, 1, 0.8)
            .mul(front)
            .mul(coastal.mul(0.3).add(web.mul(people).mul(0.6)))
            .mul(night)
            .mul(0.7),
        );
        const windows = texture(lights, map).level(cityLevel).rgb;
        color.addAssign(windows.mul(inCity).mul(mix(float(0.3), 3.2, night)));
        // From far away the home city is a small bright star at the coast.
        const near = q.sub(vec2(HOME.x, HOME.z)).length();
        const beacon = exp(near.div(h.mul(0.0062).add(0.9)).negate()).mul(smoothstep(30, 320, h));
        color.addAssign(vec3(1, 0.78, 0.44).mul(beacon).mul(night.mul(2.6).add(0.2)));

        // Air between the eye and the ground, bluer towards the edge.
        const slant = float(1).sub(facing.clamp(0, 1)).toVar();
        const thick = float(1)
          .sub(exp(t.mul(-0.00016).mul(smoothstep(0, 60, h).mul(1.4).add(1))))
          .mul(0.6)
          .add(pow(slant, 5).mul(0.55))
          // Low above the ground the land melts into the pale sky at the horizon.
          .add(pow(slant, 3).mul(dense.mul(1.6).clamp(0, 1)).mul(0.75));
        const air = mix(
          mix(
            vec3(0.16, 0.36, 0.82),
            // The color of the sky above it, which is pink in the evening
            mix(vec3(0.42, 0.6, 0.86), vec3(0.56, 0.38, 0.5), evening),
            dense.mul(1.6).clamp(0, 1),
          ),
          vec3(1, 0.42, 0.18),
          evening.mul(0.75).mul(smoothstep(-0.2, 0.85, toSun)),
        );
        const airLight = smoothstep(-0.075, 0.26, lit);
        color.assign(mix(color, air.mul(airLight.mul(1.1)), thick.clamp(0, 0.94)));
      }).Else(() => {
        // Lowest height of this ray above the ground: the air glows along the edge of the earth.
        const flat = sqrt(max(d.y.mul(d.y).oneMinus(), 0)).toVar();
        const low = flat.mul(h.add(R)).sub(R).toVar();
        const down = d.y.lessThan(0);
        const above = max(
          mix(low, h.add(d.y.mul(400)), down.select(float(0), float(1))),
          0,
        ).toVar();
        const side = normalize(vec3(d.x, float(0.0001), d.z))
          .dot(normalize(vec3(sun.x, float(0.0001), sun.z)))
          .toVar();
        // Height of the sun over the place where the ray touches the air
        const rise = side.mul(0.36).add(sun.y).toVar();
        const bright = smoothstep(-0.2, 0.3, rise).toVar();
        const red = smoothstep(0.42, 0.05, rise).toVar();
        const thin = exp(above.div(-7.5)).toVar();
        const blue = exp(above.div(-24)).toVar();
        const veil = exp(above.div(-62)).toVar();
        const rim = mix(vec3(0.5, 0.74, 1), vec3(1, 0.4, 0.12), red)
          .mul(thin)
          .mul(1.7)
          .add(
            mix(vec3(0.12, 0.42, 1), vec3(0.3, 0.42, 0.95), red)
              .mul(blue)
              .mul(0.85),
          )
          .add(vec3(0.05, 0.16, 0.5).mul(veil).mul(0.32));
        const space = rim.mul(bright).toVar();

        // Stars and the band of the galaxy
        const milky = normalize(vec3(0.42, 0.55, 0.72));
        const off = d.dot(milky).toVar();
        const along = vec2(d.x.mul(2.1).add(d.y), d.z.mul(2.1).sub(d.y)).toVar();
        const dust = still(along.mul(3.1))
          .x.mul(0.6)
          .add(still(along.mul(11)).y.mul(0.4))
          .toVar();
        const band = exp(off.mul(off).mul(-26))
          .mul(smoothstep(0.25, 0.75, dust).mul(0.8).add(0.2))
          .toVar();
        const lane = smoothstep(0.1, 0.02, abs(off.add(dust.sub(0.5).mul(0.16)))).mul(0.72);
        const galaxy = mix(vec3(0.34, 0.42, 0.7), vec3(0.8, 0.62, 0.5), exp(off.mul(off).mul(-90)))
          .mul(band)
          .mul(lane.oneMinus())
          .mul(0.13);
        const stars = starLayer(d as unknown as V3, 150, 0.17, 0.00085)
          .add(starLayer(d as unknown as V3, 74, 0.1, 0.00115).mul(2.2))
          .add(starLayer(d as unknown as V3, 26, 0.055, 0.0017).mul(6))
          .mul(band.mul(1.2).add(1));
        const clear = dense
          .mul(2.2)
          .clamp(0, 1)
          .oneMinus()
          .mul(thin.add(blue.mul(0.8)).mul(bright).clamp(0, 1).oneMinus());
        space.addAssign(
          stars
            .add(galaxy)
            .mul(clear)
            .mul(smoothstep(0.985, 0.8, toSun)),
        );

        // Sky of the first kilometres
        const up = smoothstep(-0.02, 0.75, d.y).toVar();
        const dayColor = mix(vec3(0.5, 0.72, 0.97), vec3(0.04, 0.16, 0.58), pow(up, 0.42));
        const duskColor = mix(
          mix(vec3(0.42, 0.3, 0.42), vec3(1, 0.48, 0.22), smoothstep(-0.2, 1, side)),
          vec3(0.07, 0.11, 0.3),
          pow(up, 0.45),
        );
        const blueSky = mix(duskColor, dayColor, smoothstep(0.05, 0.32, sun.y)).mul(
          day.mul(0.9).add(0.12),
        );
        color.assign(mix(space, blueSky, dense.mul(1.5).clamp(0, 1)));
      });
      // The sun itself, small and very bright, and the glow around it
      const shown = hit.select(float(0), float(1));
      const halo = pow(max(toSun, 0), 900)
        .mul(1.6)
        .add(pow(max(toSun, 0), 90).mul(0.16))
        .add(pow(max(toSun, 0), 9).mul(dense.mul(0.09).add(0.007)));
      const sunColor = mix(vec3(1, 0.62, 0.3), vec3(1, 0.93, 0.82), smoothstep(0, 0.3, sun.y));
      color.addAssign(sunColor.mul(halo).mul(glare).mul(shown.mul(0.75).add(0.25)));
      color.addAssign(
        sunColor
          .mul(smoothstep(0.99992, 0.99997, toSun))
          .mul(60)
          .mul(glare)
          .mul(shown),
      );
      return color;
    })() as unknown as V3;
  }

  dispose(): void {
    for (const map of this.textures) map.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicNodeMaterial).dispose();
  }
}

export type { F };
