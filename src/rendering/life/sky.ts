import {
  Fn,
  abs,
  attribute,
  cameraPosition,
  cos,
  float,
  fract,
  fwidth,
  max,
  mix,
  normalLocal,
  normalView,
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
import { buildAirLoops, buildDroneLanes, buildFlocks } from '../../world/life/air.ts';
import { emptySample, sampleRoute, type Route } from '../../world/life/routes.ts';
import type { CityPlan } from '../../world/plan/plan.ts';
import { Random } from '../../world/random.ts';
import { foliage } from './foliage.ts';
import type { Vehicle } from './index.ts';
import { Moving, movingPosition, ownValues } from './moving.ts';
import { toGeometry } from './people.ts';
import { spline, Weave, type P3, type WeaveMesh } from './weave.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

const TAU = Math.PI * 2;
/** Seconds since the start, for everything that only the GPU moves. */
const clock = uniform(0);
const tick = uniform(1 / 60);

const KIND = { skin: 0, belly: 1, fin: 2, deck: 3, garden: 4, lamp: 5, window: 6 } as const;
const AIRSHIP_LENGTH = 54;

/** A flying whale with a back of solar cells and a garden below its belly. */
function buildAirship(): WeaveMesh {
  const w = new Weave([
    ['kind', 1],
    ['soft', 1],
  ]);
  const half = AIRSHIP_LENGTH / 2;
  const put =
    (kind: number, soft = 0) =>
    (): number[] => [kind, soft];
  // From nose to tail: place, half width, back, belly, height of the spine.
  const body = [
    [1, 0.001, 0.001, 0.001, -0.6],
    [0.975, 1.9, 1.4, 1.5, -0.5],
    [0.88, 4.6, 3.1, 3.6, -0.25],
    [0.68, 7.2, 4.6, 5.0, 0],
    [0.4, 8.2, 5.2, 5.3, 0.1],
    [0.08, 7.6, 5.0, 4.6, 0.2],
    [-0.28, 5.5, 3.8, 3.1, 0.6],
    [-0.6, 3.0, 2.2, 1.6, 1.3],
    [-0.84, 1.3, 1.0, 0.75, 2.0],
    [-0.97, 0.55, 0.5, 0.4, 2.5],
    [-1, 0.001, 0.001, 0.001, 2.6],
  ];
  w.grid(
    32,
    36,
    (t, s) => {
      const [z, rx, up, down, y] = spline(body, t) as [number, number, number, number, number];
      const a = s * TAU;
      const c = Math.cos(a);
      const n = Math.sin(a);
      // Long ribs run from the nose to the tail.
      const rib = 1 + 0.012 * Math.cos(a * 16);
      return [c * rx * rib, y + n * (n > 0 ? up : down) * rib, z * half];
    },
    ([, y, z]) => [y > 0.2 + Math.max(0, -z) * 0.05 ? KIND.skin : KIND.belly, 0],
    { closed: true, flip: true },
  );
  // Fins like leaves: two at the sides and the fluke at the tail.
  const leaf = (root: P3, tip: P3, chord: number, sweep: number, soft: number): void => {
    for (const flip of [false, true]) {
      w.grid(
        14,
        8,
        (t, s) => {
          const width = Math.sin(Math.PI * Math.min(0.999, t * 0.86 + 0.13)) ** 0.75 * chord;
          const across = s - 0.5;
          const thick = 0.12 * (1 - Math.abs(across) * 2) * (1 - t) * (flip ? -1 : 1);
          return [
            root[0] + (tip[0] - root[0]) * t,
            root[1] + (tip[1] - root[1]) * t + Math.sin(t * 2.2) * 0.5 + thick,
            root[2] + (tip[2] - root[2]) * t + across * width - sweep * t * t,
          ];
        },
        (_, t) => [KIND.fin, soft * t],
        { flip: flip !== root[0] < 0 },
      );
    }
  };
  for (const side of [1, -1]) {
    leaf([7 * side, -0.8, 9], [16.5 * side, -2.4, 4], 7, 5, 1);
    leaf([0.4 * side, 2.2, -24], [8.5 * side, 3.1, -28], 5, 3.5, 1);
  }
  leaf([0.01, 4.6, -4], [0.02, 9.2, -13], 8, 2, 0.2);

  // Gondola close below the belly: a long hull with windows and a garden around it.
  const deckAt = (t: number): number =>
    Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, t))) ** 0.42;
  const pow = (v: number, k: number): number => Math.sign(v) * Math.abs(v) ** k;
  w.grid(
    30,
    24,
    (t, s) => {
      const wide = deckAt(t);
      const a = s * TAU;
      const y = pow(Math.sin(a), 0.7);
      return [
        pow(Math.cos(a), 0.6) * wide * (y > 0 ? 2.9 : 2.9 + y * 0.9),
        -6.75 + y * (y > 0 ? 0.35 : 0.5 + 1.1 * wide),
        (0.5 - t) * 25 + 3,
      ];
    },
    put(KIND.deck),
    { closed: true, flip: true },
  );
  w.block([0, -5.75, 6], [1.9, 1.25, 7.2], put(KIND.window), 8, 0.5);
  const rng = new Random(9);
  for (let i = 0; i < 72; i++) {
    const t = rng.range(0.03, 0.97);
    const z = (0.5 - t) * 25 + 3;
    const side = i % 2 === 0 ? 1 : -1;
    const wide = deckAt(t) * 2.75;
    const r = rng.range(0.28, 0.8);
    const x = side * (wide - rng.range(0, 0.35));
    w.block(
      [x, -6.45 + r * 0.3, z],
      [r * 0.8, r * rng.range(0.7, 1.1), r * 1.2],
      put(KIND.garden),
      2,
      0.95,
    );
    if (i % 3 === 0) continue;
    // Plants hang over the edge in long, thin veils.
    const drop = rng.range(0.8, 2) * rng.range(0.7, 2.1);
    const breadth = rng.range(0.16, 0.42);
    w.tube(
      4,
      4,
      (k) => ({
        c: [side * (wide + 0.22 - 0.25 * k), -6.6 - drop * k, z + 0.3 * k],
        u: [0.12 * (1 - k * 0.8), 0, 0],
        w: [0, 0, breadth * (1 - k * 0.85)],
      }),
      (_, k) => [KIND.garden, k * 0.2],
    );
  }
  for (const x of [1, -1]) {
    for (const z of [11, 6.5, 2]) {
      w.tube(
        2,
        6,
        (t) => ({
          c: [x * (2.2 + 1.1 * t), -6.6 + 2.6 * t, z],
          u: [-0.08, 0, 0],
          w: [0, 0, 0.08],
        }),
        put(KIND.deck),
      );
    }
    w.block([x * 7.9, -1.6, 9], [0.28, 0.28, 0.5], put(KIND.lamp), 3, 1);
  }
  w.block([0, -0.6, half - 0.35], [0.35, 0.35, 0.5], put(KIND.lamp), 3, 1);
  w.block([0, 2.6, -half + 0.1], [0.22, 0.22, 0.4], put(KIND.lamp), 3, 1);
  return w.build();
}

function airshipMaterial(dusk: Node<'float'>): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide });
  const soft = attribute<'float'>('soft', 'float');
  material.positionNode = movingPosition(() => {
    // The body swims slowly: the tail moves up and down, the fins follow.
    const p = positionGeometry;
    const beat = clock.mul(0.55).add(ownValues.x.mul(3));
    const tail = smoothstep(4, -27, p.z);
    const lift = sin(beat.sub(tail.mul(1.6)))
      .mul(tail.mul(tail))
      .mul(2.1);
    const flap = sin(beat.sub(0.9)).mul(soft).mul(1.5);
    return p.add(vec3(0, lift.add(flap), 0)) as unknown as V3;
  });
  const p = varying(positionGeometry);
  const part = varying(attribute<'float'>('kind', 'float'));
  const is = (value: number) => part.sub(value).abs().lessThan(0.5);
  const tint = ownValues.y;
  const main = mix(vec3(0.8, 0.72, 0.58), vec3(0.72, 0.4, 0.26), step(0.5, tint));
  const cell = vec2(p.x.mul(0.95), p.z.mul(0.95));
  const wide = max(fwidth(cell.x), fwidth(cell.y));
  const near = abs(fract(cell).sub(0.5));
  const gap = smoothstep(float(0.44).sub(wide), 0.47, max(near.x, near.y)).mul(
    smoothstep(0.6, 0.2, wide),
  );
  const rib = smoothstep(0.42, 0.48, abs(fract(p.z.div(4.6)).sub(0.5)));
  const plants = foliage(p as unknown as V3, 3.2, vec3(0.85, 0.35, 0.3) as unknown as V3);
  const pane = abs(fract(p.z.div(1.05)).sub(0.5));
  const glass = step(0.07, pane.mul(-1).add(0.5)).mul(step(abs(p.y.add(5.7)), 0.6));
  material.colorNode = Fn(() => {
    const color = mix(main, main.mul(0.62), rib.mul(0.5)).toVar();
    const solar = mix(vec3(0.012, 0.055, 0.095), vec3(0.4, 0.42, 0.38), gap);
    // The cells follow the back and leave a border of cloth.
    const border = smoothstep(
      0.35,
      0.75,
      p.y.sub(abs(p.x).mul(0.1)).sub(p.z.negate().max(0).mul(0.05)),
    );
    color.assign(select(is(KIND.skin), mix(color, solar, border), color));
    const vein = smoothstep(0.1, 0.04, abs(fract(p.x.mul(0.6)).sub(0.5)));
    color.assign(
      select(is(KIND.fin), mix(vec3(0.66, 0.3, 0.14), vec3(0.85, 0.66, 0.36), vein), color),
    );
    color.assign(select(is(KIND.deck), vec3(0.72, 0.7, 0.64), color));
    color.assign(select(is(KIND.window), mix(vec3(0.5, 0.3, 0.16), vec3(0.02), glass), color));
    return select(is(KIND.garden), plants, color);
  })();
  material.roughnessNode = select(
    is(KIND.skin),
    float(0.24),
    select(is(KIND.window), mix(float(0.6), 0.08, glass), float(0.72)),
  ) as never;
  material.metalnessNode = float(0) as never;
  // In the evening the belly glows like a paper lantern.
  const facing = abs(normalView.z);
  const lantern = smoothstep(-27, 12, p.z)
    .mul(mix(float(0.5), 1, rib.oneMinus()))
    .mul(facing.mul(facing).mul(0.85).add(0.12))
    // The light comes from the windows below.
    .mul(smoothstep(1, -5.5, p.y).mul(0.8).add(0.2));
  const blink = smoothstep(0.93, 0.97, sin(clock.mul(1.6).add(ownValues.x.mul(9))));
  material.emissiveNode = Fn(() => {
    const warm = vec3(1, 0.62, 0.28);
    const glow = select(
      is(KIND.belly),
      vec3(1, 0.5, 0.18).mul(lantern).mul(dusk).mul(0.62).add(main.mul(0.05)),
      vec3(0),
    ).toVar();
    glow.addAssign(
      select(is(KIND.window), warm.mul(glass).mul(mix(float(0.25), 2.6, dusk)), vec3(0)),
    );
    const edge = smoothstep(0.09, 0.03, abs(p.y.add(6.75)));
    glow.addAssign(
      select(is(KIND.deck), vec3(1, 0.8, 0.5).mul(edge).mul(dusk.mul(3.2).add(0.1)), vec3(0)),
    );
    glow.addAssign(
      select(
        is(KIND.lamp),
        vec3(1, 0.7, 0.35)
          .mul(mix(float(0.6), 5, dusk))
          .mul(blink.add(0.35)),
        vec3(0),
      ),
    );
    return glow;
  })();
  return material;
}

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

function createBirds(plan: CityPlan, count: number): Mesh {
  const flocks = buildFlocks(plan, 6);
  const rng = new Random(404);
  const home = new Float32Array(count * 4);
  const flight = new Float32Array(count * 4);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const { x, y, z, radius, phase, turn } = flocks[i % flocks.length]!;
    home.set([x, y, z, radius], i * 4);
    flight.set([phase, turn, rng.next(), rng.range(0.85, 1.25)], i * 4);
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
    const beat = sin(time.mul(17).mul(f.w).add(s.w.mul(60)))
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
  material.colorNode = mix(vec3(0.03, 0.04, 0.07), vec3(0.55, 0.5, 0.44), pale) as never;
  material.roughnessNode = float(0.7) as never;
  const mesh = new Mesh(geometry, material);
  mesh.name = 'birds';
  return mesh;
}

const SPEED = 4.6;

/** Airships, drones and birds. */
export class SkyView {
  readonly group = new Group();
  readonly vehicles: Vehicle[];
  private readonly loops: Route[];
  private readonly ships: Moving;
  private readonly at: number[];
  private readonly sample = emptySample();
  private readonly small: Mesh[];

  constructor(plan: CityPlan, dusk: Node<'float'>, amount: number) {
    this.loops = buildAirLoops(plan);
    this.ships = new Moving(buildAirship(), airshipMaterial(dusk), this.loops.length, 'airships');
    this.at = this.loops.map(({ length }, i) => length * ((i * 0.37 + 0.1) % 1));
    this.small = [
      createDrones(plan, Math.max(1, Math.round(130 * amount)), dusk),
      createBirds(plan, Math.max(1, Math.round(420 * amount))),
    ];
    for (const mesh of this.small) {
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
    }
    this.group.add(this.ships.mesh, ...this.small);
    this.vehicles = this.loops.map(() => ({
      kind: 'airship',
      x: 0,
      y: 0,
      z: 0,
      angle: 0,
      length: AIRSHIP_LENGTH,
      width: 16,
      speed: SPEED,
    }));
  }

  update(delta: number): void {
    clock.value += delta;
    tick.value = delta;
    this.ships.begin();
    this.loops.forEach((loop, i) => {
      this.at[i] = (this.at[i]! + delta * SPEED) % loop.length;
      const at = this.at[i]!;
      const { x, y, z, dx, dz } = sampleRoute(loop, at, this.sample);
      const yaw = Math.atan2(dx, dz);
      const later = sampleRoute(loop, at + 22, this.sample);
      const turn = Math.atan2(later.dx, later.dz) - yaw;
      const bend = Math.sin(turn);
      const rise = clock.value * 0.21 + i * 2;
      const height = y + Math.sin(rise) * 1.8;
      this.ships.put(
        i,
        x,
        height,
        z,
        yaw,
        -Math.cos(rise) * 0.018,
        -bend * 0.22,
        1,
        i * 0.7,
        i % 2,
      );
      const vehicle = this.vehicles[i]!;
      vehicle.x = x;
      vehicle.y = height;
      vehicle.z = z;
      vehicle.angle = yaw;
    });
    this.ships.end();
  }

  dispose(): void {
    this.ships.dispose();
    for (const { geometry } of this.small) geometry.dispose();
  }
}
