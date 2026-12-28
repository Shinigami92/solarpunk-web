import {
  Fn,
  abs,
  attribute,
  cameraPosition,
  cos,
  float,
  fract,
  max,
  min,
  mix,
  normalLocal,
  normalize,
  positionGeometry,
  positionPrevious,
  select,
  sin,
  smoothstep,
  step,
  uniform,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import {
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  type Node,
} from 'three/webgpu';
import { buildAirLoops, buildDroneLanes, buildFlocks, GULLS } from '../../world/life/air.ts';
import type { Airline } from '../../world/life/airline.ts';
import type { CityPlan } from '../../world/plan/plan.ts';
import { Random } from '../../world/random.ts';
import { AirshipView } from './airship.ts';
import type { Vehicle } from './index.ts';
import { toGeometry } from './people.ts';
import { spline, Weave, type P3, type WeaveMesh } from './weave.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

const TAU = Math.PI * 2;
/** Seconds since the start, for everything that only the GPU moves. */
const clock = uniform(0);
const tick = uniform(1 / 60);

/** Runs a function in the vertex stage that also needs to know whether motion is wanted. */
const vertexStage = (body: (moving: boolean) => V3): V3 =>
  (Fn as unknown as (f: (builder: { needsPreviousData(): boolean }) => Node) => () => V3)(
    (builder) => body(builder.needsPreviousData()),
  )();

/** Turns a point and the normal so that +z looks along a direction. */
function face(point: V3, forward: V3, bank: F): V3 {
  const flat = max(vec2(forward.x, forward.z).length(), 0.001);
  const right = vec3(forward.z.div(flat), 0, forward.x.negate().div(flat)).toVar();
  const up = vec3(0, 1, 0)
    .mul(flat)
    .sub(vec3(forward.x, 0, forward.z).mul(forward.y.div(flat)))
    .toVar();
  const c = cos(bank);
  const s = sin(bank);
  const side = right.mul(c).add(up.mul(s)).toVar();
  const top = up.mul(c).sub(right.mul(s)).toVar();
  const turn = (v: V3): V3 =>
    side.mul(v.x).add(top.mul(v.y)).add(forward.mul(v.z)) as unknown as V3;
  normalLocal.assign(normalize(turn(normalLocal as unknown as V3)));
  return turn(point);
}

/** A small carrier with four rings and a parcel below. */
function buildDrone(): WeaveMesh {
  const w = new Weave([['kind', 1]]);
  const put = (kind: number) => (): number[] => [kind];
  w.block([0, 0.06, 0], [0.24, 0.085, 0.4], put(0), 3, 0.85);
  w.block([0, -0.16, 0], [0.17, 0.14, 0.2], put(1), 2, 0.5);
  w.block([0, 0.035, 0.385], [0.09, 0.03, 0.05], put(2), 2, 0.9);
  w.block([0, 0.16, -0.3], [0.03, 0.03, 0.03], put(5), 2, 1);
  for (const x of [1, -1]) {
    for (const z of [1, -1]) {
      const c: P3 = [x * 0.44, 0.1, z * 0.4];
      w.tube(
        10,
        3,
        (t) => {
          const a = t * TAU;
          const d: P3 = [Math.cos(a), 0, Math.sin(a)];
          return {
            c: [c[0] + d[0] * 0.24, c[1], c[2] + d[2] * 0.24],
            u: [d[0] * 0.018, 0, d[2] * 0.018],
            w: [0, 0.035, 0],
          };
        },
        put(3),
      );
      // Blurred rotor.
      w.grid(
        1,
        8,
        (t, s) => [
          c[0] + Math.cos(s * TAU) * 0.225 * t,
          c[1] + 0.004,
          c[2] + Math.sin(s * TAU) * 0.225 * t,
        ],
        put(4),
        { closed: true },
      );
      w.tube(
        1,
        4,
        (t) => ({
          c: [x * (0.16 + 0.12 * t), 0.08, z * (0.18 + 0.1 * t)],
          u: [0, 0.018, 0],
          w: [0.02 * z, 0, -0.02 * x],
        }),
        put(3),
      );
    }
  }
  return w.build();
}

function instanced(
  mesh: WeaveMesh,
  count: number,
  values: Record<string, Float32Array>,
): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  toGeometry(mesh, geometry);
  for (const [name, data] of Object.entries(values)) {
    geometry.setAttribute(name, new InstancedBufferAttribute(data, 4));
  }
  geometry.instanceCount = count;
  return geometry;
}

function createDrones(plan: CityPlan, count: number, dusk: Node<'float'>): Mesh {
  const lanes = buildDroneLanes(plan, count);
  const from = new Float32Array(lanes.length * 4);
  const to = new Float32Array(lanes.length * 4);
  const own = new Float32Array(lanes.length * 4);
  lanes.forEach((lane, i) => {
    from.set([...lane.from, lane.phase], i * 4);
    to.set([...lane.to, lane.period], i * 4);
    own.set([lane.arch, (i * 0.618) % 1, 1.5 + ((i * 0.37) % 1) * 0.8, 0], i * 4);
  });
  const geometry = instanced(buildDrone(), lanes.length, {
    laneStart: from,
    laneEnd: to,
    laneOwn: own,
  });
  const a = attribute<'vec4'>('laneStart', 'vec4');
  const b = attribute<'vec4'>('laneEnd', 'vec4');
  const lane = attribute<'vec4'>('laneOwn', 'vec4');
  /** Share of the way, and whether the drone looks back. */
  const progress = (time: F): F => {
    const u = fract(time.div(b.w).add(a.w)).toVar();
    return smoothstep(0.05, 0.45, u).sub(smoothstep(0.55, 0.95, u)) as unknown as F;
  };
  const placeAt = (time: F): V3 => {
    const s = progress(time).toVar();
    const bob = sin(time.mul(1.3).add(lane.y.mul(40))).mul(0.12);
    return mix(a.xyz, b.xyz, s).add(
      vec3(0, lane.x.mul(4).mul(s).mul(s.oneMinus()).add(bob), 0),
    ) as unknown as V3;
  };
  const material = new MeshStandardNodeMaterial({ side: DoubleSide });
  /** Lamps never get smaller than a few pixels, like real lights in the evening. */
  const shapeAt = (place: V3): V3 => {
    const p = positionGeometry;
    const lamp = step(4.5, attribute<'float'>('kind', 'float')).toVar();
    const grow = cameraPosition
      .distance(place)
      .div(26)
      .clamp(1, 16)
      .mul(dusk.mul(0.75).add(0.25))
      .max(1);
    const centre = vec3(0, 0.16, -0.3);
    return mix(p, p.sub(centre).mul(grow).add(centre), lamp).mul(lane.z) as unknown as V3;
  };
  material.positionNode = vertexStage((moving) => {
    const time = clock as unknown as F;
    const place = placeAt(time).toVar();
    const shape = shapeAt(place as unknown as V3).toVar();
    const u = fract(time.div(b.w).add(a.w));
    // It turns on the spot while it rests.
    const back = smoothstep(0.47, 0.53, u)
      .sub(smoothstep(0.97, 1, u))
      .mul(Math.PI);
    const way = b.xyz.sub(a.xyz);
    const flat = normalize(vec2(way.x, way.z)).toVar();
    const heading = vec3(
      flat.x.mul(cos(back)).add(flat.y.mul(sin(back))),
      0,
      flat.y.mul(cos(back)).sub(flat.x.mul(sin(back))),
    ).toVar();
    const speed = placeAt(time.add(0.05) as unknown as F)
      .sub(place)
      .length()
      .mul(20);
    const lean = speed.mul(0.024);
    const forward = normalize(vec3(heading.x, lean.negate(), heading.z)).toVar();
    const local = face(
      shape as unknown as V3,
      forward as unknown as V3,
      float(0) as unknown as F,
    ).toVar();
    if (moving) positionPrevious.assign(placeAt(time.sub(tick) as unknown as F).add(local));
    return place.add(local) as unknown as V3;
  });
  const part = varying(attribute<'float'>('kind', 'float'));
  const hue = varying(lane.y);
  const is = (value: number) => part.sub(value).abs().lessThan(0.5);
  const parcel = mix(
    vec3(0.62, 0.36, 0.18),
    mix(vec3(0.08, 0.36, 0.34), vec3(0.75, 0.3, 0.16), step(0.7, hue)),
    step(0.4, hue),
  );
  material.colorNode = select(
    is(1),
    parcel,
    select(
      is(4),
      vec3(0.3, 0.32, 0.32),
      select(is(3), vec3(0.16, 0.17, 0.17), vec3(0.82, 0.8, 0.74)),
    ),
  ) as never;
  material.roughnessNode = float(0.35) as never;
  const light = mix(vec3(1, 0.72, 0.4), vec3(0.45, 1, 0.85), step(0.5, hue));
  material.emissiveNode = select(
    is(2).or(is(5)),
    light.mul(mix(float(1.2), 6, dusk)),
    select(is(3), light.mul(dusk).mul(0.9), vec3(0)),
  ) as never;
  const mesh = new Mesh(geometry, material);
  mesh.name = 'drones';
  return mesh;
}

/** A swallow: a slim body and two pointed wings with a joint. */
function buildBird(): WeaveMesh {
  const w = new Weave([['wing', 1]]);
  w.tube(
    5,
    5,
    (t) => {
      const [r, y] = spline(
        [
          [0.001, 0],
          [0.026, 0.004],
          [0.034, 0],
          [0.022, 0],
          [0.001, 0],
        ],
        t,
      ) as [number, number];
      return { c: [0, y, 0.13 - t * 0.27], u: [-r, 0, 0], w: [0, r, 0] };
    },
    () => [0],
  );
  // Forked tail.
  w.grid(
    1,
    2,
    (t, s) => [(s - 0.5) * (0.03 + 0.1 * t), 0, -0.1 - t * (0.07 + 0.09 * Math.abs(s - 0.5) * 2)],
    () => [0],
  );
  for (const side of [1, -1]) {
    w.grid(
      4,
      1,
      (t, s) => [
        side * (0.02 + 0.3 * t),
        0,
        0.065 - 0.05 * t - t * t * 0.12 + (s - 0.5) * -0.11 * (1 - t ** 1.6 * 0.97),
      ],
      (_, t) => [side * t],
      { flip: side < 0 },
    );
  }
  return w.build();
}

function createBirds(plan: CityPlan, small: number, dusk: Node<'float'>): Mesh {
  const flocks = buildFlocks(plan, 6);
  const rng = new Random(404);
  const count = small + Math.ceil(small / 16);
  const home = new Float32Array(count * 4);
  const flight = new Float32Array(count * 4);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    if (i < small) {
      const { x, y, z, radius, phase, turn } = flocks[i % flocks.length]!;
      home.set([x, y, z, radius], i * 4);
      flight.set([phase, turn, rng.next(), rng.range(0.85, 1.25)], i * 4);
    } else {
      // A few gulls, each on a way of its own. Their size tells the shader that they are white.
      const radius = GULLS.radius * rng.range(0.5, 1.3);
      const turn = ((rng.chance(0.5) ? 1 : -1) * 6.5) / radius;
      const x = GULLS.x + rng.range(-34, 34);
      home.set([x, GULLS.up + rng.range(-1, 8), GULLS.z + rng.range(-8, 12), radius], i * 4);
      flight.set([rng.range(0, Math.PI * 2), turn, rng.next(), rng.range(2.1, 2.5)], i * 4);
    }
    seeds.set([rng.next(), rng.next(), rng.next(), rng.next()], i * 4);
  }
  const geometry = instanced(buildBird(), count, { home, flight, seeds });
  const h = attribute<'vec4'>('home', 'vec4');
  const f = attribute<'vec4'>('flight', 'vec4');
  const s = attribute<'vec4'>('seeds', 'vec4');
  const placeAt = (time: F): V3 => {
    // Birds follow each other on a wide, wobbling circle. The flock stretches and gathers again.
    const breathe = sin(time.mul(0.31).add(f.x.mul(3)))
      .mul(0.5)
      .add(0.5)
      .toVar();
    const angle = f.x
      .add(f.y.mul(time))
      .add(s.x.sub(0.5).mul(breathe.mul(0.75).add(0.25)))
      .toVar();
    const wobble = sin(time.mul(0.23).add(f.x.mul(5)))
      .mul(0.24)
      .add(1);
    const spread = breathe.mul(6).add(3.5);
    const own = vec3(
      sin(time.mul(0.9).add(s.y.mul(30)))
        .mul(0.4)
        .add(s.y.mul(2).sub(1)),
      sin(time.mul(0.7).add(s.z.mul(30)))
        .mul(0.4)
        .add(s.z.mul(2).sub(1))
        .mul(0.6),
      sin(time.mul(0.8).add(s.w.mul(30)))
        .mul(0.4)
        .add(s.w.mul(2).sub(1)),
    ).mul(spread);
    return h.xyz
      .add(
        vec3(
          cos(angle).mul(h.w).mul(wobble),
          sin(angle.mul(2).add(f.x))
            .mul(5)
            .add(sin(time.mul(0.17).add(f.x)).mul(6)),
          sin(angle).mul(h.w).mul(0.8),
        ),
      )
      .add(own) as unknown as V3;
  };
  const material = new MeshStandardNodeMaterial({ side: DoubleSide });
  material.positionNode = vertexStage((moving) => {
    const time = clock as unknown as F;
    const place = placeAt(time).toVar();
    const next = placeAt(time.add(0.08) as unknown as F).toVar();
    const after = placeAt(time.add(0.4) as unknown as F);
    const forward = normalize(next.sub(place)).toVar();
    const later = normalize(after.sub(next));
    // They lean into the curve.
    const bank = forward.z.mul(later.x).sub(forward.x.mul(later.z)).mul(-3).clamp(-0.9, 0.9);
    const wing = attribute<'float'>('wing', 'float');
    // Some quick beats, then a glide.
    const active = smoothstep(-0.2, 0.3, sin(time.mul(1.1).add(s.z.mul(40))));
    // Large wings beat slowly.
    const beat = sin(
      time.mul(float(17).mul(min(f.w, 1.3)).div(max(f.w, 1).pow(1.6))).add(s.w.mul(60)),
    )
      .mul(active.mul(0.85).add(0.06))
      .add(0.12);
    const w = abs(wing);
    const lift = beat.mul(w).mul(0.24).sub(beat.mul(w).mul(w).mul(0.07));
    const local = positionGeometry
      .mul(vec3(float(1).sub(beat.abs().mul(0.18).mul(w)), 1, 1))
      .add(vec3(0, lift, 0))
      .mul(f.w.mul(1.35));
    const turned = face(
      local as unknown as V3,
      forward as unknown as V3,
      bank as unknown as F,
    ).toVar();
    if (moving) positionPrevious.assign(placeAt(time.sub(tick) as unknown as F).add(turned));
    return place.add(turned) as unknown as V3;
  });
  const pale = smoothstep(0.004, -0.01, varying(positionGeometry.y));
  const gull = smoothstep(1.6, 1.8, varying(f.w));
  const tip = smoothstep(0.8, 0.93, abs(varying(attribute<'float'>('wing', 'float'))));
  const white = mix(vec3(0.62, 0.66, 0.7), vec3(0.95, 0.94, 0.9), pale);
  material.colorNode = mix(
    mix(vec3(0.03, 0.04, 0.07), vec3(0.55, 0.5, 0.44), pale),
    mix(white, vec3(0.06, 0.06, 0.07), tip),
    gull,
  ) as never;
  // Light shines through white feathers and comes back from the water.
  material.emissiveNode = white
    .mul(gull)
    .mul(tip.oneMinus())
    .mul(mix(float(0.42), float(0.03), dusk)) as never;
  material.roughnessNode = float(0.7) as never;
  const mesh = new Mesh(geometry, material);
  mesh.name = 'birds';
  return mesh;
}

/** Airships, drones and birds. */
export class SkyView {
  readonly group = new Group();
  readonly vehicles: Vehicle[];
  private readonly ships: AirshipView;
  private readonly small: Mesh[];

  constructor(plan: CityPlan, line: Airline, dusk: Node<'float'>, amount: number) {
    this.ships = new AirshipView(
      line,
      buildAirLoops(plan),
      clock as unknown as F,
      tick as unknown as F,
      dusk as unknown as F,
    );
    this.vehicles = this.ships.vehicles;
    this.small = [
      createDrones(plan, Math.max(1, Math.round(130 * amount)), dusk),
      createBirds(plan, Math.max(1, Math.round(420 * amount)), dusk),
    ];
    for (const mesh of this.small) {
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
    }
    this.group.add(this.ships.group, ...this.small);
  }

  /** The ships of the line have to be moved before this. */
  update(delta: number, eye: { x: number; y: number; z: number }): void {
    clock.value += delta;
    tick.value = delta;
    this.ships.update(delta, eye);
  }

  dispose(): void {
    this.ships.dispose();
    for (const { geometry } of this.small) geometry.dispose();
  }
}
