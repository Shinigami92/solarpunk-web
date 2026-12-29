import {
  atan,
  cameraPosition,
  cos,
  exp,
  float,
  Fn,
  mix,
  positionWorld,
  select,
  sin,
  smoothstep,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import {
  CircleGeometry,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  RingGeometry,
  Vector3,
  type Material,
} from 'three/webgpu';
import { buildPlate } from '../../world/roots/forms.ts';
import { rideAt } from '../../world/roots/layout.ts';
import { LIFT_PLATE } from '../../world/towers/hall.ts';
import { lay } from '../cistern/head.ts';

/** Metres from the lily at which nobody can see the plate any more. */
const SEEN = 40;
/** The square runs on a little below the floor of the hall. The hole is painted above it. */
const COVER = -0.006;
const { radius } = LIFT_PLATE;

/** The plate in the floor of the lily's hall, and the hole that it leaves behind. */
export class RootsHead {
  readonly group = new Group();
  private readonly plate: Mesh;
  private readonly hole: Mesh;
  private readonly time = uniform(0);
  /** 1 when somebody can go down. */
  private readonly power = uniform(0);
  /** Metres of the plate below the floor. */
  private readonly depth = uniform(0);

  /** `floor` is the height of the floor in the hall of the lily. */
  constructor(floor: number, structures: Material) {
    const { group } = this;
    group.name = 'plate to the roots';
    group.position.set(LIFT_PLATE.x, floor, LIFT_PLATE.z);
    const add = (mesh: Mesh): Mesh => {
      group.add(mesh);
      return mesh;
    };
    this.plate = add(new Mesh(lay(buildPlate()), structures));
    this.plate.receiveShadow = true;
    const breath = sin(this.time.mul(1.1)).mul(0.15).add(0.85);

    // There is no real hole in the square. The disc shows what a look into the shaft would meet.
    const look = Fn(() => {
      const centre = uniform(new Vector3(LIFT_PLATE.x, floor + COVER, LIFT_PLATE.z));
      const from = positionWorld.sub(centre).xz.toVar();
      const ray = positionWorld.sub(cameraPosition).normalize().toVar();
      const fall = ray.y.negate().max(0.02).toVar();
      const plate = from.add(ray.xz.mul(this.depth.div(fall))).toVar();
      const far = plate.length().div(radius).toVar();
      const a = ray.xz.dot(ray.xz).max(1e-5).toVar();
      const b = from.dot(ray.xz).toVar();
      const c = from.dot(from).sub(radius * radius);
      const reach = b.mul(b).sub(a.mul(c)).max(0).sqrt().sub(b).div(a).toVar();
      const wall = from.add(ray.xz.mul(reach)).toVar();
      const down = reach.mul(fall).toVar();
      const onPlate = far.lessThan(1);

      const turn = atan(plate.y, plate.x);
      const petal = far.sub(cos(turn.mul(3)).abs().mul(0.84)).abs();
      const brass = smoothstep(0.03, 0.012, petal).max(smoothstep(0.93, 0.95, far));
      const wood = mix(vec3(0.24, 0.125, 0.065), vec3(0.75, 0.55, 0.28), brass);
      const angle = atan(wall.y, wall.x);
      const vein = smoothstep(0.9, 1, sin(angle.mul(11).add(sin(down.mul(3.1)).mul(1.3))));
      const deep = select(onPlate, this.depth, down).toVar();
      const albedo = select(onPlate, wood, vec3(0.09, 0.068, 0.052)).mul(exp(deep.mul(-0.75)));
      const line = smoothstep(0.03, 0.012, far.sub(0.9).abs());
      const glow = select(onPlate, line, vein.mul(0.9).add(down.mul(0.03)));
      return vec4(albedo, glow);
    })().toVar();
    const inside = new MeshStandardNodeMaterial({ roughness: 0.7, metalness: 0 });
    inside.colorNode = look.rgb as never;
    inside.emissiveNode = vec3(1, 0.52, 0.16).mul(look.a).mul(breath) as never;
    this.hole = add(new Mesh(new CircleGeometry(radius + 0.012, 48).rotateX(-Math.PI / 2), inside));
    this.hole.receiveShadow = true;
    this.hole.position.y = COVER;

    // A thin line of light around the plate
    const line = new MeshStandardNodeMaterial({ roughness: 0.4, metalness: 0 });
    line.colorNode = mix(vec3(0.12, 0.09, 0.05), vec3(0.6, 0.36, 0.14), this.power) as never;
    line.emissiveNode = vec3(1, 0.58, 0.2).mul(this.power).mul(breath).mul(float(1.6)) as never;
    const ring = add(
      new Mesh(new RingGeometry(radius + 0.012, radius + 0.05, 64).rotateX(-Math.PI / 2), line),
    );
    ring.position.y = 0.012;
  }

  /** `metres` is how far the plate has gone down. */
  update(delta: number, eye: { x: number; z: number }, metres: number, awake: boolean): void {
    this.group.visible = Math.hypot(eye.x, eye.z) < SEEN;
    if (!this.group.visible) return;
    this.time.value += delta;
    this.power.value += ((awake ? 1 : 0) - this.power.value) * Math.min(1, delta * 1.5);
    const y = rideAt(metres)[1] - rideAt(0)[1] + 0.012;
    this.plate.position.y = y;
    this.depth.value = Math.max(0, COVER - y);
    this.plate.visible = y >= COVER;
    this.hole.visible = !this.plate.visible;
  }
}
