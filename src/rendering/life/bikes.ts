import {
  abs,
  atan,
  attribute,
  cos,
  float,
  mix,
  normalLocal,
  positionGeometry,
  select,
  sign,
  sin,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import { DoubleSide, type Mesh, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { type Bikes, GEAR } from '../../world/life/traffic.ts';
import { box, pipe } from './craft.ts';
import { foliage } from './foliage.ts';
import type { Vehicle } from './index.ts';
import { Moving, movingPosition, ownValues } from './moving.ts';
import { Weave, type P3, type WeaveMesh } from './weave.ts';

type V3 = Node<'vec3'>;

const TAU = Math.PI * 2;
const KIND = {
  frame: 0,
  tyre: 1,
  disc: 2,
  leather: 3,
  lamp: 4,
  tail: 5,
  wood: 6,
  plant: 7,
} as const;
const SPIN = { none: 0, wheel: 1, crank: 2, pedal: 3 } as const;
const WHEEL = 0.34;
const REAR = -0.56;
const FRONT = 0.76;
const CRANK: readonly [number, number] = [0.235, 0.2];
const ARM = 0.165;

function buildBike(): WeaveMesh {
  const w = new Weave([
    ['kind', 1],
    // Height and place of the axle, and what turns around it.
    ['axle', 3],
  ]);
  const still = (kind: number) => (): number[] => [kind, 0, 0, SPIN.none];
  for (const z of [REAR, FRONT]) {
    const turning = (kind: number) => (): number[] => [kind, WHEEL, z, SPIN.wheel];
    w.tube(
      24,
      5,
      (t) => {
        const a = t * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        return {
          c: [0, WHEEL + c * (WHEEL - 0.022), z + s * (WHEEL - 0.022)],
          u: [0, -c * 0.024, -s * 0.024],
          w: [0.022, 0, 0],
        };
      },
      turning(KIND.tyre),
    );
    w.grid(
      1,
      24,
      (t, s) => [0, WHEEL + Math.cos(s * TAU) * 0.31 * t, z + Math.sin(s * TAU) * 0.31 * t],
      turning(KIND.disc),
      { closed: true },
    );
    w.block([0, WHEEL, z], [0.05, 0.035, 0.035], turning(KIND.frame), 2, 0.8);
  }
  // One flowing line from the rear wheel over the pedals up to the handlebar.
  const spine: P3[] = [
    [0, 0.93, 0.36],
    [0, 0.72, 0.42],
    [0, 0.4, 0.33],
    [0, 0.27, 0.16],
    [0, 0.36, -0.06],
    [0, 0.62, -0.2],
    [0, 0.86, -0.25],
  ];
  pipe(w, spine, 0.032, still(KIND.frame), 22, 7);
  for (const x of [-0.055, 0.055]) {
    pipe(
      w,
      [
        [x * 0.4, 0.3, 0.05],
        [x, 0.31, -0.2],
        [x, WHEEL, REAR],
      ],
      0.016,
      still(KIND.frame),
      6,
      5,
    );
    pipe(
      w,
      [
        [x * 0.3, 0.74, 0.43],
        [x, 0.62, 0.55],
        [x, WHEEL, FRONT],
      ],
      0.017,
      still(KIND.frame),
      6,
      5,
    );
    // Carrier for the box.
    pipe(
      w,
      [
        [x * 0.4, 0.6, -0.2],
        [x * 1.6, 0.71, -0.42],
        [x * 1.6, 0.72, -0.86],
      ],
      0.012,
      still(KIND.frame),
      5,
      4,
    );
  }
  // Handlebar like a pair of horns.
  pipe(
    w,
    [
      [0.25, 0.965, 0.24],
      [0.22, 0.965, 0.33],
      [0, 0.94, 0.38],
      [-0.22, 0.965, 0.33],
      [-0.25, 0.965, 0.24],
    ],
    0.017,
    still(KIND.frame),
    12,
    5,
  );
  for (const x of [-0.236, 0.236])
    w.block([x, 0.965, 0.29], [0.024, 0.024, 0.06], still(KIND.leather), 2, 0.8);
  w.block([0, 0.9, -0.24], [0.085, 0.035, 0.13], still(KIND.leather), 3, 0.8);
  w.block([0, 0.82, 0.47], [0.05, 0.05, 0.035], still(KIND.lamp), 3, 0.8);
  box(w, [0, 0.75, -0.885], [0.075, 0.018, 0.012], still(KIND.tail));
  // Box of thin wood with herbs in it.
  for (const x of [-1, 1]) box(w, [x * 0.17, 0.83, -0.64], [0.01, 0.1, 0.2], still(KIND.wood));
  for (const z of [-1, 1]) box(w, [0, 0.83, -0.64 + z * 0.2], [0.17, 0.1, 0.01], still(KIND.wood));
  box(w, [0, 0.74, -0.64], [0.17, 0.01, 0.2], still(KIND.wood));
  const bushes: P3[] = [
    [0.07, 0.95, -0.55],
    [-0.08, 0.97, -0.63],
    [0.06, 0.94, -0.74],
    [-0.05, 0.92, -0.5],
  ];
  for (const c of bushes) w.block(c, [0.1, 0.09, 0.1], still(KIND.plant), 3, 1);
  // Pedals.
  for (const side of [1, -1]) {
    const y = CRANK[0] + side * ARM;
    pipe(
      w,
      [
        [side * 0.05, CRANK[0], CRANK[1]],
        [side * 0.065, y, CRANK[1]],
      ],
      0.013,
      () => [KIND.frame, CRANK[0], CRANK[1], SPIN.crank],
      1,
      4,
    );
    box(w, [side * 0.115, y, CRANK[1]], [0.05, 0.012, 0.04], () => [
      KIND.leather,
      CRANK[0],
      CRANK[1],
      SPIN.pedal,
    ]);
  }
  w.block([0, CRANK[0], CRANK[1]], [0.045, 0.07, 0.07], still(KIND.frame), 3, 0.8);
  return w.build();
}

function createMaterial(dusk: Node<'float'>): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide });
  const axle = attribute<'vec3'>('axle', 'vec3');
  material.positionNode = movingPosition(() => {
    const p = positionGeometry;
    const crank = step(1.5, axle.z);
    const pedal = step(2.5, axle.z);
    const angle = select(
      crank.greaterThan(0.5),
      ownValues.x.mul(TAU / GEAR),
      ownValues.x.div(WHEEL),
    ).mul(step(0.5, axle.z));
    const c = cos(angle).toVar();
    const s = sin(angle).toVar();
    // Pedals stay level, only their axles go round.
    const centre = vec2(axle.x.add(sign(p.x).mul(ARM).mul(pedal)), axle.y).toVar();
    const arm = mix(vec2(p.y, p.z).sub(axle.xy), centre.sub(axle.xy), pedal).toVar();
    const turned = vec2(arm.x.mul(c).sub(arm.y.mul(s)), arm.x.mul(s).add(arm.y.mul(c)));
    const rest = mix(vec2(0), vec2(p.y, p.z).sub(centre), pedal);
    const n = normalLocal;
    const spun = vec3(n.x, n.y.mul(c).sub(n.z.mul(s)), n.y.mul(s).add(n.z.mul(c)));
    normalLocal.assign(mix(spun, n, pedal));
    const place = axle.xy.add(turned).add(rest);
    return select(axle.z.greaterThan(0.5), vec3(p.x, place.x, place.y), p) as unknown as V3;
  });
  const part = varying(attribute<'float'>('kind', 'float'));
  const spoke = varying(vec2(positionGeometry.y.sub(axle.x), positionGeometry.z.sub(axle.y)));
  const is = (value: number) => part.sub(value).abs().lessThan(0.5);
  const r = spoke.length();
  // The discs show a flower of six thin petals.
  const petals = abs(sin(atan(spoke.x, spoke.y).mul(3).add(r.mul(5)))).mul(0.3);
  const line = smoothstep(0.045, 0.02, abs(r.sub(petals)));
  const ring = smoothstep(0.012, 0.004, abs(r.sub(0.292)));
  const hue = ownValues.y;
  const paint = mix(
    mix(vec3(0.78, 0.74, 0.66), vec3(0.05, 0.34, 0.33), step(0.34, hue)),
    vec3(0.72, 0.29, 0.1),
    step(0.68, hue),
  );
  const colors: [number, Node][] = [
    [KIND.frame, paint],
    [KIND.tyre, vec3(0.035, 0.035, 0.04)],
    [KIND.disc, mix(vec3(0.13, 0.15, 0.15), vec3(0.85, 0.72, 0.5), line.max(ring))],
    [KIND.leather, vec3(0.2, 0.085, 0.04)],
    [KIND.wood, vec3(0.45, 0.25, 0.11)],
    [
      KIND.plant,
      foliage(
        varying(positionGeometry) as unknown as V3,
        38,
        vec3(0.9, 0.6, 0.15) as unknown as V3,
      ),
    ],
  ];
  let color: Node = vec3(0.8, 0.78, 0.72);
  for (const [kind, value] of colors) color = select(is(kind), value as V3, color as V3);
  material.colorNode = color as never;
  material.roughnessNode = select(is(KIND.frame), float(0.25), float(0.62)) as never;
  const light = mix(vec3(0.4, 1, 0.82), vec3(1, 0.7, 0.35), step(0.5, hue));
  material.emissiveNode = select(
    is(KIND.lamp),
    vec3(1, 0.86, 0.62).mul(mix(float(0.8), 7, dusk)),
    select(
      is(KIND.tail),
      vec3(1, 0.1, 0.04).mul(mix(float(0.4), 3, dusk)),
      select(is(KIND.disc), light.mul(ring).mul(dusk).mul(2.4), vec3(0)),
    ),
  ) as never;
  return material;
}

/** Draws the bicycles. Their riders are part of the crowd. */
export class BikeView {
  readonly mesh: Mesh;
  readonly vehicles: Vehicle[];
  private readonly sim: Bikes;
  private readonly moving: Moving;

  constructor(sim: Bikes, dusk: Node<'float'>) {
    this.sim = sim;
    this.moving = new Moving(
      buildBike(),
      createMaterial(dusk),
      Math.max(1, sim.bikes.length),
      'bikes',
    );
    this.mesh = this.moving.mesh;
    this.vehicles = sim.bikes.map(({ x, y, z, yaw, speed }) => ({
      kind: 'bike',
      x,
      y,
      z,
      angle: yaw,
      length: 1.9,
      width: 0.6,
      speed,
    }));
  }

  update(): void {
    this.moving.begin();
    for (let i = 0; i < this.sim.bikes.length; i++) {
      const { x, y, z, yaw, pitch, rolled, hue, near, speed } = this.sim.bikes[i]!;
      // Far away bikes shrink to a point, which costs next to nothing.
      this.moving.put(i, x, y, z, yaw, pitch, 0, near ? 1 : 0, rolled, hue);
      const vehicle = this.vehicles[i]!;
      vehicle.x = x;
      vehicle.y = y;
      vehicle.z = z;
      vehicle.angle = yaw;
      vehicle.speed = speed;
    }
    this.moving.end();
  }

  dispose(): void {
    this.moving.dispose();
  }
}
