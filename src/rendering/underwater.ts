import {
  Fn,
  If,
  Loop,
  attribute,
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
  getViewPosition,
  interleavedGradientNoise,
  max,
  min,
  mix,
  mod,
  normalLocal,
  normalize,
  perspectiveDepthToViewZ,
  positionGeometry,
  positionLocal,
  positionWorld,
  pow,
  screenCoordinate,
  screenUV,
  sin,
  smoothstep,
  sqrt,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
  viewportSharedTexture,
} from 'three/tsl';
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Node,
  type PerspectiveCamera,
} from 'three/webgpu';
import type { CityPlan } from '../world/plan/plan.ts';
import { hash, Random } from '../world/random.ts';
import type { Atmosphere } from './atmosphere.ts';
import { facing, lightMaterial, softDot, sprites } from './effects.ts';
import { waterNet } from './lamp-light.ts';
import { NEAR_LAYER } from './layers.ts';
import { windTime } from './wind.ts';

type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type F = Node<'float'>;

interface Depth {
  sample(place: V2): Node<'vec4'>;
}

/** 1 while the camera is below the surface. */
export const submerged = uniform(0);

/** Sun and sky that reach the water. */
const daylight = (atmosphere: Atmosphere): V3 =>
  atmosphere.sunColor
    .mul(atmosphere.sunDirection.y)
    .mul(0.16)
    .add(atmosphere.radiance(vec3(0, 1, 0), float(6)).mul(0.6)) as unknown as V3;

/** Colour of water that is too deep to see through. It gets brighter towards the surface. */
const deepWater = (atmosphere: Atmosphere, up: F, awake: F): V3 =>
  mix(
    mix(vec3(0.09, 0.1, 0.055), vec3(0.018, 0.17, 0.19), awake),
    mix(vec3(0.36, 0.36, 0.2), vec3(0.12, 0.72, 0.62), awake),
    smoothstep(-0.7, 0.9, up),
  ).mul(daylight(atmosphere)) as unknown as V3;

/** Puts everything that the diver sees behind water, with rays of sunlight in it. */
export function throughWater(
  color: Node<'vec4'>,
  depth: Depth,
  camera: PerspectiveCamera,
  atmosphere: Atmosphere,
  awake: F,
): Node<'vec4'> {
  // This runs outside of the scene, where the nodes for the camera belong to another one.
  const projectionInverse = uniform(camera.projectionMatrixInverse);
  const world = uniform(camera.matrixWorld);
  return Fn(() => {
    const eye = world.mul(vec4(0, 0, 0, 1)).xyz.toVar();
    const result = color.rgb.toVar();
    If(submerged.greaterThan(0.5), () => {
      const view = getViewPosition(
        screenUV,
        depth.sample(screenUV as unknown as V2).r,
        projectionInverse,
      );
      const ray = world.mul(vec4(view, 1)).xyz.sub(eye).toVar();
      const far = ray.length().toVar();
      const look = ray.div(max(far, 0.001)).toVar();
      // The water ends at its surface.
      const up = look.y.greaterThan(0.001);
      const surface = up.select(eye.y.negate().div(max(look.y, 0.001)), float(1e5));
      const path = min(min(far, surface), 90).toVar();
      const clear = mix(vec3(0.3, 0.22, 0.3), vec3(0.24, 0.082, 0.07), awake);
      const fog = deepWater(atmosphere, look.y as unknown as F, awake).toVar();
      result.assign(mix(fog, result, exp(clear.mul(path).negate())));

      const sun = atmosphere.sunDirection;
      const lean = sun.xz.div(max(sun.y, 0.25)).toVar();
      const noise = fract(
        interleavedGradientNoise(screenCoordinate.xy).add(windTime.mul(7.7)),
      ).toVar();
      const rays = float(0).toVar();
      const reach = min(path, 16).toVar();
      Loop({ start: 0, end: 7, type: 'int', condition: '<' }, ({ i }) => {
        const t = float(i).add(noise).div(7).mul(reach).toVar();
        const place = eye.add(look.mul(t)).toVar();
        const net = waterNet(place.xz.sub(lean.mul(place.y)).mul(0.62) as unknown as V2);
        rays.addAssign(net.mul(exp(t.mul(-0.16).add(place.y.mul(0.3)))));
      });
      const forward = pow(max(dot(look, sun), 0), 3)
        .mul(1.4)
        .add(0.3);
      result.addAssign(
        (atmosphere.sunColor as unknown as V3)
          .mul(mix(vec3(0.5, 0.5, 0.25), vec3(0.42, 0.9, 0.75), awake))
          .mul(rays.mul(reach).mul(forward).mul(0.0042)),
      );
    });
    return vec4(result, 1);
  })() as unknown as Node<'vec4'>;
}

/** The surface seen from below: a round window to the sky, and a mirror around it. */
function createCeiling(atmosphere: Atmosphere, depth: Depth, awake: F): Mesh {
  const material = new MeshBasicNodeMaterial();
  material.transparent = true;
  material.fog = false;
  material.colorNode = Fn(() => {
    const place = positionWorld.xz;
    const t = windTime;
    const wave = (scale: number, x: number, y: number, pace: number): F =>
      sin(place.x.mul(x).add(place.y.mul(y)).mul(scale).add(t.mul(pace))) as unknown as F;
    // Slopes of a few long and short waves.
    const slope = vec2(
      wave(1.1, 0.8, 0.5, 1.3)
        .add(wave(2.7, 0.9, -0.6, 2.2).mul(0.7))
        .add(wave(6.1, 0.7, 0.8, 3.4).mul(0.4)),
      wave(1.3, -0.4, 0.9, 1.1)
        .add(wave(3.1, 0.5, 0.9, 2.5).mul(0.7))
        .add(wave(5.7, -0.8, 0.7, 3.1).mul(0.4)),
    ).mul(0.05);
    const up = normalize(vec3(slope.x, 1, slope.y)).toVar();
    const look = normalize(positionWorld.sub(cameraPosition)).toVar();
    const straight = max(dot(look, up), 0).toVar();
    const inside = float(1)
      .sub(float(1.77).mul(float(1).sub(straight.mul(straight))))
      .toVar();
    const through = normalize(
      look.mul(1.33).add(up.mul(sqrt(max(inside, 0)).sub(straight.mul(1.33)))),
    ).toVar();
    const sky = atmosphere.grade(atmosphere.radiance(through, float(1)), through).toVar();
    // Trees and houses at the bank, bent like the sky.
    const point = cameraViewMatrix.mul(vec4(positionWorld.add(through.mul(14)), 1)).xyz;
    const at = getScreenPosition(point, cameraProjectionMatrix).toVar();
    const seen = perspectiveDepthToViewZ(
      depth.sample(at as unknown as V2).r,
      cameraNear,
      cameraFar,
    ).negate();
    const border = at.sub(0.5).abs().mul(2);
    const above = smoothstep(1, 0.85, max(border.x, border.y))
      .mul(seen.greaterThan(positionWorld.sub(cameraPosition).length()).select(1, 0))
      .mul(point.z.lessThan(0).select(1, 0));
    sky.assign(mix(sky, (viewportSharedTexture(at as unknown as V2) as Node<'vec4'>).rgb, above));
    sky.addAssign(
      atmosphere.sunColor.mul(pow(max(dot(through, atmosphere.sunDirection), 0), 420)).mul(14),
    );
    const mirror = deepWater(atmosphere, float(0.35) as unknown as F, awake)
      .mul(slope.x.add(slope.y).mul(4).add(1))
      .add(daylight(atmosphere).mul(waterNet(place)).mul(0.22));
    return mix(mirror, sky.mul(0.92), smoothstep(0, 0.16, inside));
  })();
  const mesh = new Mesh(new PlaneGeometry(700, 700).rotateX(Math.PI / 2), material);
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  return mesh;
}

/** Tiny things that float in the water and show how fast one swims. */
function createMotes(): Mesh {
  const BOX = 11;
  const seed = attribute<'vec4'>('seed', 'vec4');
  const drift = vec3(time2(seed.x, 0.05), time2(seed.y, 0.04), time2(seed.z, 0.05));
  const centre = mod(seed.xyz.mul(BOX).add(drift).sub(cameraPosition), BOX)
    .sub(BOX / 2)
    .add(cameraPosition)
    .toVar();
  const distance = centre.sub(cameraPosition).length();
  const material = lightMaterial();
  material.vertexNode = facing(centre as unknown as V3, seed.w.mul(0.009).add(0.004) as never);
  const strength = varying(
    smoothstep(BOX / 2, BOX / 4, distance)
      .mul(smoothstep(0.5, 1.6, distance))
      .mul(smoothstep(-0.05, -0.3, centre.y)),
  );
  material.colorNode = vec4(vec3(0.6, 0.95, 0.85).mul(0.3), softDot().mul(strength)) as never;
  const mesh = new Mesh(sprites(520, 77), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 11;
  return mesh;
}

const time2 = (phase: Node<'float'>, pace: number): F =>
  sin(windTime.mul(0.4).add(phase.mul(40)))
    .mul(0.35)
    .add(windTime.mul(pace)) as unknown as F;

/** A tuft of long leaves with rounded tips, one metre high. */
function weedGeometry(): BufferGeometry {
  const random = new Random(6120);
  const position: number[] = [];
  const index: number[] = [];
  const normal: number[] = [];
  const ROWS = 6;
  for (let blade = 0; blade < 9; blade++) {
    const angle = random.range(0, Math.PI * 2);
    const turn = random.range(0, Math.PI);
    const foot = random.range(0.02, 0.13);
    const high = random.range(0.55, 1);
    const wide = random.range(0.018, 0.032);
    const out = random.range(0.05, 0.3);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const start = position.length / 3;
    for (let row = 0; row <= ROWS; row++) {
      const t = row / ROWS;
      const r = foot + out * t * t;
      const half = wide * Math.sin(Math.PI * (0.03 + 0.95 * t)) ** 0.7;
      for (const side of [-1, 1]) {
        position.push(
          c * r + Math.cos(turn) * half * side,
          high * t,
          s * r + Math.sin(turn) * half * side,
        );
        // Bent to both sides, so that the light makes each leaf look round.
        normal.push(
          -Math.sin(turn) * 0.6 + Math.cos(turn) * side * 0.55,
          0.8,
          Math.cos(turn) * 0.6 + Math.sin(turn) * side * 0.55,
        );
      }
      if (row === ROWS) continue;
      const i = start + row * 2;
      index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  return geometry;
}

const WEEDS = 1500;
const WEED_REACH = 34;
const WEED_STEP = 1.1;

/** Water plants on the bed around the player. */
class Weeds {
  readonly mesh: InstancedMesh;
  private readonly plan: CityPlan;
  private readonly at = new Vector3(Infinity, 0, Infinity);
  private readonly tints = new InstancedBufferAttribute(new Float32Array(WEEDS * 3), 3);

  constructor(plan: CityPlan) {
    this.plan = plan;
    const material = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.55 });
    const t = positionGeometry.y;
    const phase = positionWorld.x.mul(0.9).add(positionWorld.z.mul(0.7));
    material.positionNode = positionLocal.add(
      vec3(
        sin(windTime.mul(0.9).add(phase).sub(t.mul(1.6))),
        0,
        sin(windTime.mul(0.7).add(phase.mul(1.3)).sub(t.mul(1.9))),
      ).mul(t.mul(t).mul(0.17)),
    );
    const leaf = varying(t);
    const tint = attribute<'vec3'>('tint', 'vec3');
    material.colorNode = mix(vec3(0.35, 0.4, 0.3), vec3(1.25, 1.2, 0.95), leaf).mul(varying(tint));
    material.emissiveNode = varying(tint).mul(leaf).mul(0.12);
    material.normalNode = cameraViewMatrix.transformDirection(normalize(normalLocal)) as never;
    const geometry = weedGeometry();
    geometry.setAttribute('tint', this.tints);
    this.mesh = new InstancedMesh(geometry, material, WEEDS);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.layers.set(NEAR_LAYER);
  }

  update(x: number, z: number): void {
    if (Math.hypot(x - this.at.x, z - this.at.z) < 5) return;
    this.at.set(x, 0, z);
    const { mesh, plan } = this;
    const matrix = new Matrix4();
    const spot = new Vector3();
    const turn = new Quaternion();
    const size = new Vector3();
    const color = new Color();
    const UP = new Vector3(0, 1, 0);
    const cells = Math.ceil(WEED_REACH / WEED_STEP);
    const [cx, cz] = [Math.round(x / WEED_STEP), Math.round(z / WEED_STEP)];
    let count = 0;
    for (let i = -cells; i <= cells; i++) {
      for (let k = -cells; k <= cells; k++) {
        if (i * i + k * k > cells * cells || count >= WEEDS) continue;
        const random = new Random(hash(cx + i, cz + k, 41));
        const px = (cx + i + random.range(-0.5, 0.5)) * WEED_STEP;
        const pz = (cz + k + random.range(-0.5, 0.5)) * WEED_STEP;
        const bed = plan.height.sample(px, pz);
        if (bed > -0.7 || (pz < 1000 && plan.water.edge.sample(px, pz) > -0.8)) continue;
        // They grow in beds with sand between them.
        const field =
          Math.sin(px * 0.21 + Math.sin(pz * 0.13) * 1.7) + Math.sin(pz * 0.27 + px * 0.08);
        if (field < random.range(0.1, 1.1)) continue;
        const high = Math.min(random.range(0.5, 1.9), -bed - 0.25);
        const wide = random.range(0.8, 1.5);
        turn.setFromAxisAngle(UP, random.range(0, Math.PI * 2));
        matrix.compose(spot.set(px, bed - 0.1, pz), turn, size.set(wide, high, wide));
        mesh.setMatrixAt(count, matrix);
        color.setHSL(random.range(0.2, 0.36), random.range(0.5, 0.75), random.range(0.13, 0.24));
        color.toArray(this.tints.array, count * 3);
        count++;
      }
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    this.tints.needsUpdate = true;
  }
}

/** Everything below the surface that belongs to no chunk of the city. */
export class Underwater {
  readonly group = new Group();
  private readonly weeds: Weeds;
  private readonly inside: Mesh[];

  constructor(plan: CityPlan, atmosphere: Atmosphere, depth: Depth, awake: F) {
    this.weeds = new Weeds(plan);
    this.inside = [createCeiling(atmosphere, depth, awake), createMotes()];
    this.group.add(this.weeds.mesh, ...this.inside);
  }

  update(camera: { x: number; y: number; z: number }, wet: boolean): void {
    submerged.value = wet ? 1 : 0;
    for (const mesh of this.inside) mesh.visible = wet;
    this.inside[0]!.position.set(camera.x, 0, camera.z);
    this.weeds.update(camera.x, camera.z);
  }
}
